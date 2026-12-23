# Local Markdown Viewer/Editor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single-laptop, fully offline Docker app that lets an engineer browse, view, and edit markdown files under a mounted `C:\webs` root, in a tabbed editor with live preview, with session state and theme persisted across restarts.

**Architecture:** An Express server exposes a small JSON API (`/api/tree`, `/api/file`, `/api/state`) backed by three small filesystem modules (path-safety + tree listing, file read/write/create with conflict detection, app-state load/save), and serves a static, framework-free frontend (vanilla JS ES modules) that renders a left-rail file explorer, a tab bar, a plain-text editor pane, and a live markdown preview pane. Markdown rendering and syntax highlighting libraries are bundled into a single browser-ready file at image-build time (never fetched at runtime); Pico CSS is vendored the same way for styling with built-in light/dark variables.

**Tech Stack:** Node.js (>=18) + Express; `markdown-it` + `highlight.js` (bundled for the browser via `esbuild` at build time, not used server-side); `@picocss/pico` (vendored CSS); Node's built-in `node:test` runner for backend tests; Docker + docker-compose.

**Spec:** `docs/superpowers/specs/2026-12-23-md-viewer-design.md`

## Global Constraints

- Zero runtime network calls — every browser asset (JS, CSS) is vendored into the Docker image at build time; nothing is fetched from a CDN or any external host at runtime.
- The service must be reachable from loopback only, never the LAN — there is no auth layer, so this is what keeps files private. In Docker, that guarantee comes from docker-compose's `127.0.0.1:` host-side port mapping; the container's internal app binds `0.0.0.0` so Docker's port-forwarding can reach it at all (binding the app itself to `127.0.0.1` inside a container breaks Docker's NAT entirely — confirmed via manual Task 14 verification). Outside Docker, binding the app to `127.0.0.1` directly is correct.
- The markdown root is mounted from the host at `C:\webs`; inside the container its path is configurable via `WEBS_ROOT` (default `/webs`).
- App state (theme, recent folders, open tabs, active tab) persists as a flat JSON file on a separate path from the markdown root, configurable via `STATE_DIR` (default `/appstate`), never inside `WEBS_ROOT`.
- Only folders and `.md` files are ever listed, opened, created, or written — no other file type, and no delete/rename.
- No git integration, no full-text search, no WYSIWYG editor, no frontend build pipeline/framework — vanilla JS ES modules only, with `markdown-it`, `highlight.js`, and Pico CSS as the only vendored browser assets.
- Frontend tasks are verified manually in a browser rather than with an automated UI test framework — adding one (jsdom, Playwright, etc.) would be a new dependency this project's scope doesn't justify. Each such task below ends with an explicit manual-verification checklist instead of an automated test run.

## Review Focus

- Path traversal via the `path` query/body parameter (`../../etc`, an absolute path, URL-encoded `..%2f`) must be rejected with a 400, never resolve outside `WEBS_ROOT` — covered in Task 4 and Task 6.
- Saving a file whose on-disk content changed since it was loaded (stale write) must return a conflict instead of silently overwriting it — covered in Task 5 and Task 10.
- Requesting or creating a non-`.md` path through the API (e.g. `.env`, `.exe`) must be rejected — covered in Task 4, Task 5, and Task 6.
- A missing or hand-corrupted app-state JSON file (first run, or edited by hand) must make the server fall back to defaults, not crash — covered in Task 3.
- Creating a file at a path that already exists must return a clear conflict, never silently truncate the existing file — covered in Task 5 and Task 11.

---

## Task 1: Project scaffolding & server skeleton

**Files:**
- Create: `package.json`
- Create: `server.js`
- Create: `.gitignore`
- Test: `test/server.test.js`

**Interfaces:**
- Produces: a runnable Express app listening on `config.host:config.port` (config comes from Task 2, stubbed here as literals `127.0.0.1`/`7417` until Task 2 lands), exposing `GET /healthz` → `200 { status: 'ok' }`.

- [ ] **Step 1: Initialize `package.json`** with `"type": "commonjs"`, `"engines": { "node": ">=18" }`, scripts `"start": "node server.js"` and `"test": "node --test"`, and dependency `express` (latest 4.x).
- [ ] **Step 2: Write the failing test** in `test/server.test.js`: start the server on an ephemeral port (`listen(0)`), `fetch(`http://127.0.0.1:${port}/healthz`)`, assert status 200 and body `{ status: 'ok' }`, then close the server.
- [ ] **Step 3: Run test to verify it fails**
  Run: `node --test test/server.test.js`
  Expected: FAIL (`server.js` / route not defined)
- [ ] **Step 4: Implement `server.js`** — export a function `createApp()` returning the configured Express app (no `.listen()` call inside it, so tests can control the port), with a top-level block that calls `app.listen(7417, '127.0.0.1')` only when `server.js` is run directly (`require.main === module`).
- [ ] **Step 5: Run test to verify it passes**
  Run: `node --test test/server.test.js`
  Expected: PASS
- [ ] **Step 6: Commit**
  ```bash
  git init
  git add package.json server.js .gitignore test/server.test.js
  git commit -m "chore: scaffold express server with health check"
  ```

---

## Task 2: Config module

**Files:**
- Create: `lib/config.js`
- Test: `test/config.test.js`

**Interfaces:**
- Produces: `loadConfig(env = process.env) -> { port: number, host: string, websRoot: string, stateDir: string }`, defaults `{ port: 7417, host: '127.0.0.1', websRoot: '/webs', stateDir: '/appstate' }`, each overridable via `PORT`, `HOST`, `WEBS_ROOT`, `STATE_DIR`.
- Consumes: nothing.

- [ ] **Step 1: Write the failing test** in `test/config.test.js`: `loadConfig({})` returns the exact defaults above; `loadConfig({ PORT: '9000', WEBS_ROOT: '/data/webs' })` returns `port: 9000` (as a number) and `websRoot: '/data/webs'` with the other fields still default.
- [ ] **Step 2: Run test to verify it fails**
  Run: `node --test test/config.test.js`
  Expected: FAIL (module not found)
- [ ] **Step 3: Implement `loadConfig` in `lib/config.js`.**
- [ ] **Step 4: Run test to verify it passes**
  Run: `node --test test/config.test.js`
  Expected: PASS
- [ ] **Step 5: Wire it into `server.js`**: replace the Step-4 literals in Task 1 with `const { loadConfig } = require('./lib/config'); const config = loadConfig();` and use `config.port`/`config.host` in the direct-run `listen()` call.
- [ ] **Step 6: Run the full test suite to verify nothing broke**
  Run: `node --test`
  Expected: PASS
- [ ] **Step 7: Commit**
  ```bash
  git add lib/config.js test/config.test.js server.js
  git commit -m "feat: add environment-driven config module"
  ```

---

## Task 3: App-state store (load/save with safe defaults)

**Files:**
- Create: `lib/appState.js`
- Test: `test/appState.test.js`

**Interfaces:**
- Produces: `DEFAULT_STATE = { theme: 'light', recentFolders: [], openTabs: [], activeTab: null }`; `loadState(stateFilePath) -> object` (returns a copy of `DEFAULT_STATE` if the file is missing, unreadable, or not valid JSON — never throws); `saveState(stateFilePath, state) -> void` (writes atomically: write to `${stateFilePath}.tmp` then `fs.renameSync` over the target, creating the parent directory if needed).

- [ ] **Step 1: Write the failing tests** in `test/appState.test.js` (use `fs.mkdtempSync(path.join(os.tmpdir(), 'mdviewer-'))` per test for isolation):
  - `loadState` on a nonexistent path returns a deep-equal copy of `DEFAULT_STATE`.
  - `loadState` on a file containing `"not json"` returns a deep-equal copy of `DEFAULT_STATE` (no throw).
  - `saveState(path, { theme: 'dark', recentFolders: ['foo'], openTabs: [], activeTab: null })` then `loadState(path)` round-trips the same object.
  - `saveState` into a directory that doesn't exist yet still succeeds (parent dir created).
- [ ] **Step 2: Run tests to verify they fail**
  Run: `node --test test/appState.test.js`
  Expected: FAIL (module not found)
- [ ] **Step 3: Implement `lib/appState.js`.**
- [ ] **Step 4: Run tests to verify they pass**
  Run: `node --test test/appState.test.js`
  Expected: PASS
- [ ] **Step 5: Commit**
  ```bash
  git add lib/appState.js test/appState.test.js
  git commit -m "feat: add app-state store with safe defaults"
  ```

---

## Task 4: Path safety & filesystem tree listing

**Files:**
- Create: `lib/fsTree.js`
- Test: `test/fsTree.test.js`

**Interfaces:**
- Produces: `class PathTraversalError extends Error {}`; `resolveSafePath(root, relPath) -> string` (absolute path; throws `PathTraversalError` if the resolved path is not `root` itself or inside it); `listChildren(root, relPath) -> Array<{ name: string, path: string, type: 'folder' | 'file' }>` where `path` is POSIX-style relative to `root`, entries are folders and `.md` files only (all other file types filtered out), folders sorted before files, each group alphabetical (case-insensitive).
- Consumes: nothing.

- [ ] **Step 1: Write the failing tests** in `test/fsTree.test.js`, using a temp dir fixture with: `notes.md`, `image.png`, `sub/` containing `a.md` and `b.txt`.
  - `resolveSafePath(root, 'sub/a.md')` returns the correct absolute path.
  - `resolveSafePath(root, '../../etc/passwd')` throws `PathTraversalError`.
  - `resolveSafePath(root, '/etc/passwd')` throws `PathTraversalError`.
  - `resolveSafePath(root, 'sub/..%2f..%2fetc')` (literal encoded string, decoded by the caller before reaching this function — assert decoding happens in the API layer, not here; this test passes the already-decoded `'sub/../../etc'` and expects `PathTraversalError`).
  - `listChildren(root, '')` returns `[{name:'sub', path:'sub', type:'folder'}, {name:'notes.md', path:'notes.md', type:'file'}]` (image.png excluded).
  - `listChildren(root, 'sub')` returns `[{name:'a.md', path:'sub/a.md', type:'file'}]` (b.txt excluded).
  - `listChildren(root, 'does-not-exist')` throws an `ENOENT`-coded error.
- [ ] **Step 2: Run tests to verify they fail**
  Run: `node --test test/fsTree.test.js`
  Expected: FAIL (module not found)
- [ ] **Step 3: Implement `lib/fsTree.js`** using `path.resolve` + a prefix check (`resolvedPath === root || resolvedPath.startsWith(root + path.sep)`) for `resolveSafePath`, and `fs.readdirSync(..., { withFileTypes: true })` filtered/sorted for `listChildren`.
- [ ] **Step 4: Run tests to verify they pass**
  Run: `node --test test/fsTree.test.js`
  Expected: PASS
- [ ] **Step 5: Commit**
  ```bash
  git add lib/fsTree.js test/fsTree.test.js
  git commit -m "feat: add path-safe filesystem tree listing"
  ```

---

## Task 5: File read/write/create operations

**Files:**
- Create: `lib/fileOps.js`
- Test: `test/fileOps.test.js`

**Interfaces:**
- Consumes: `resolveSafePath` from `lib/fsTree.js` (Task 4).
- Produces: `class NotMarkdownError extends Error {}`; `class ConflictError extends Error {}`; `class AlreadyExistsError extends Error {}`; `readFile(root, relPath) -> { content: string, mtimeMs: number }`; `writeFile(root, relPath, content, expectedMtimeMs) -> { mtimeMs: number }` (throws `ConflictError` if `expectedMtimeMs` is not `null`/`undefined` and doesn't match the file's current `mtimeMs`); `createFile(root, relPath) -> { mtimeMs: number }` (throws `AlreadyExistsError` if the path already exists, otherwise writes an empty file). All three throw `NotMarkdownError` if `relPath` doesn't end in `.md`, and propagate `PathTraversalError` from `resolveSafePath`.

- [ ] **Step 1: Write the failing tests** in `test/fileOps.test.js`, using a temp dir fixture:
  - `readFile(root, 'a.md')` (pre-seeded with content `'# Hi'`) returns `{ content: '# Hi', mtimeMs: <number matching fs.statSync> }`.
  - `readFile(root, 'a.png')` throws `NotMarkdownError`.
  - `writeFile(root, 'a.md', 'new content', <the mtimeMs from readFile>)` succeeds, and a subsequent `readFile` returns `'new content'`.
  - `writeFile(root, 'a.md', 'new content', <a stale/wrong mtimeMs>)` throws `ConflictError`.
  - `writeFile(root, 'a.md', 'new content', null)` succeeds regardless of current mtime (force-overwrite path).
  - `createFile(root, 'new.md')` succeeds, file exists afterward with empty content, returns a numeric `mtimeMs`.
  - `createFile(root, 'a.md')` (already exists) throws `AlreadyExistsError`.
  - `createFile(root, 'new.txt')` throws `NotMarkdownError`.
- [ ] **Step 2: Run tests to verify they fail**
  Run: `node --test test/fileOps.test.js`
  Expected: FAIL (module not found)
- [ ] **Step 3: Implement `lib/fileOps.js`.**
- [ ] **Step 4: Run tests to verify they pass**
  Run: `node --test test/fileOps.test.js`
  Expected: PASS
- [ ] **Step 5: Commit**
  ```bash
  git add lib/fileOps.js test/fileOps.test.js
  git commit -m "feat: add conflict-aware file read/write/create"
  ```

---

## Task 6: API routes

**Files:**
- Create: `routes/api.js`
- Modify: `server.js`
- Test: `test/api.test.js`

**Interfaces:**
- Consumes: `resolveSafePath`/`listChildren`/`PathTraversalError` (Task 4); `readFile`/`writeFile`/`createFile`/`NotMarkdownError`/`ConflictError`/`AlreadyExistsError` (Task 5); `loadState`/`saveState` (Task 3); `config.websRoot`/`config.stateDir` (Task 2, joined with a fixed filename `state.json` for the state file path).
- Produces: `createApiRouter({ websRoot, stateFilePath }) -> express.Router`, mounted at `/api` in `server.js`, with:
  - `GET /api/tree?path=<rel>` → `200 { entries: [...] }` | `400` (traversal or non-UTF8-decodable path) | `404` (`ENOENT`)
  - `GET /api/file?path=<rel>` → `200 { content, mtimeMs }` | `400` (traversal/not-.md) | `404`
  - `PUT /api/file` body `{ path, content, expectedMtimeMs }` → `200 { mtimeMs }` | `409 { currentContent, currentMtimeMs }` on conflict | `400`
  - `POST /api/file` body `{ path }` → `201 { mtimeMs }` | `409` if exists | `400`
  - `GET /api/state` → `200 <state object>`
  - `PUT /api/state` body `<state object>` → `200 { ok: true }`
  All `path`/body `path` values are `decodeURIComponent`-ed before being passed to `resolveSafePath`.

- [ ] **Step 1: Write the failing tests** in `test/api.test.js`: build a temp `websRoot` fixture (reuse the Task 4 layout: `notes.md`, `sub/a.md`, etc.) and a temp `stateFilePath`; start `createApp()` (Task 1, now wired with the router) on an ephemeral port per test; use `fetch` for each case:
  - `GET /api/tree?path=` → 200, entries match the fixture.
  - `GET /api/tree?path=..%2F..%2Fetc` → 400.
  - `GET /api/file?path=notes.md` → 200 with content + mtimeMs.
  - `GET /api/file?path=image.png` → 400.
  - `PUT /api/file` with correct `expectedMtimeMs` → 200; a follow-up `GET` shows the new content.
  - `PUT /api/file` with a stale `expectedMtimeMs` → 409 with `currentContent` present.
  - `POST /api/file` with a new path → 201; `POST` again on the same path → 409.
  - `GET /api/state` on first run (no state file yet) → 200, deep-equals `DEFAULT_STATE`.
  - `PUT /api/state` with `{ theme: 'dark', recentFolders: [], openTabs: [], activeTab: null }` then `GET /api/state` → reflects the change.
- [ ] **Step 2: Run tests to verify they fail**
  Run: `node --test test/api.test.js`
  Expected: FAIL (route not found / 404 on all)
- [ ] **Step 3: Implement `routes/api.js`**, mapping each thrown error type to its HTTP status as specified above; **modify `server.js`** to construct `stateFilePath = path.join(config.stateDir, 'state.json')` and mount `app.use('/api', createApiRouter({ websRoot: config.websRoot, stateFilePath }))`.
- [ ] **Step 4: Run tests to verify they pass**
  Run: `node --test test/api.test.js`
  Expected: PASS
- [ ] **Step 5: Run the full suite**
  Run: `node --test`
  Expected: PASS
- [ ] **Step 6: Commit**
  ```bash
  git add routes/api.js server.js test/api.test.js
  git commit -m "feat: wire tree/file/state API routes"
  ```

---

## Task 7: Vendor asset bundling

**Files:**
- Create: `scripts/build-vendor.js`
- Modify: `package.json`
- Test: `test/vendorBundle.test.js`

**Interfaces:**
- Produces: `npm run build:vendor` runs `scripts/build-vendor.js`, which (a) uses `esbuild` to bundle `markdown-it` and `highlight.js` into a single IIFE at `public/vendor/libs.bundle.js` exposing `window.markdownit` and `window.hljs`, and (b) copies `node_modules/@picocss/pico/css/pico.min.css` to `public/vendor/pico.min.css`. Nothing in this task touches server runtime code.

- [ ] **Step 1: Add devDependencies** to `package.json`: `esbuild`, `markdown-it`, `highlight.js`, `@picocss/pico`; add script `"build:vendor": "node scripts/build-vendor.js"`.
- [ ] **Step 2: Write the failing test** in `test/vendorBundle.test.js`: delete `public/vendor/` if present, run `child_process.execSync('npm run build:vendor')`, then assert `public/vendor/libs.bundle.js` and `public/vendor/pico.min.css` both exist and are non-empty; load the bundle in a bare `vm.Script` with a stubbed `window = globalThis` context and assert `typeof window.markdownit === 'function'` and `typeof window.hljs === 'object'`.
- [ ] **Step 3: Run test to verify it fails**
  Run: `node --test test/vendorBundle.test.js`
  Expected: FAIL (script not found)
- [ ] **Step 4: Implement `scripts/build-vendor.js`** — use `esbuild.buildSync` with `entryPoints` set to a small local entry module that does `import markdownit from 'markdown-it'; import hljs from 'highlight.js'; window.markdownit = markdownit; window.hljs = hljs;`, `bundle: true`, `format: 'iife'`, `outfile: 'public/vendor/libs.bundle.js'`; then `fs.copyFileSync` for the Pico CSS file.
- [ ] **Step 5: Run test to verify it passes**
  Run: `node --test test/vendorBundle.test.js`
  Expected: PASS
- [ ] **Step 6: Add `public/vendor/` to `.gitignore`** (it's a build artifact, regenerated in the Docker build and by `npm run build:vendor` locally).
- [ ] **Step 7: Commit**
  ```bash
  git add package.json scripts/build-vendor.js test/vendorBundle.test.js .gitignore
  git commit -m "feat: bundle markdown-it/highlight.js/pico css as vendored browser assets"
  ```

---

## Task 8: Static shell (layout skeleton)

**Files:**
- Create: `public/index.html`
- Create: `public/css/app.css`
- Modify: `server.js`
- Test: `test/staticShell.test.js`

**Interfaces:**
- Consumes: `public/vendor/libs.bundle.js` and `public/vendor/pico.min.css` (Task 7, assumed already built before the server runs).
- Produces: `server.js` serves `public/` via `express.static`; `public/index.html` contains, at minimum, these element ids referenced by later tasks: `#file-tree` (left rail), `#tab-bar`, `#editor` (a `<textarea>`), `#preview`, `#theme-toggle` (button), `#new-file-btn` (button), `#cheatsheet-trigger` (button), `#cheatsheet-modal`.

- [ ] **Step 1: Write the failing test** in `test/staticShell.test.js`: start the app, `fetch('/')`, assert 200 and that the HTML body contains each of the ids listed above (simple substring checks, e.g. `id="file-tree"`).
- [ ] **Step 2: Run test to verify it fails**
  Run: `node --test test/staticShell.test.js`
  Expected: FAIL
- [ ] **Step 3: Implement `public/index.html`** with a two-column layout (left rail + main area split into tab-bar/editor/preview), linking `vendor/pico.min.css`, `css/app.css`, and `vendor/libs.bundle.js` via `<script>` (not yet the app's own JS — that's wired in later tasks); **implement `public/css/app.css`** with the grid/flex layout only (left rail fixed width ~250px, main area splitting editor/preview 50/50), using Pico's CSS custom properties for colors so it inherits light/dark automatically; **modify `server.js`** to add `app.use(express.static(path.join(__dirname, 'public')))`.
- [ ] **Step 4: Run test to verify it passes**
  Run: `node --test test/staticShell.test.js`
  Expected: PASS
- [ ] **Step 5: Manual verification**: run `npm run build:vendor && npm start`, open `http://127.0.0.1:7417/` in a browser, confirm the left rail / tab bar / editor / preview regions are visible and Pico's default styling is applied.
- [ ] **Step 6: Commit**
  ```bash
  git add public/index.html public/css/app.css server.js test/staticShell.test.js
  git commit -m "feat: add static layout shell"
  ```

---

## Task 9: File explorer + tabs + read-only preview

**Files:**
- Create: `public/js/api.js`
- Create: `public/js/tree.js`
- Create: `public/js/tabs.js`
- Create: `public/js/app.js`
- Modify: `public/index.html` (add `<script type="module" src="js/app.js">`)

**Interfaces:**
- Consumes: `/api/tree`, `/api/file` (Task 6); `window.markdownit`, `window.hljs` (Task 7); DOM ids from Task 8.
- Produces (for later tasks to build on):
  - `public/js/api.js` exports `getTree(relPath)`, `getFile(relPath)`, `saveFile(relPath, content, expectedMtimeMs)`, `createFile(relPath)`, `getState()`, `saveState(state)` — each an `async function` wrapping `fetch` to the matching Task 6 endpoint and returning the parsed JSON body (throwing on non-2xx, with a `status` property on the thrown error).
  - `public/js/tabs.js` exports `createTabManager(tabBarEl, { onActivate })` returning `{ openTab(relPath, content, mtimeMs), closeTab(relPath), setDirty(relPath, isDirty), getActive(), getAllPaths() }`. Opening a path already open just activates its existing tab.
  - `public/js/tree.js` exports `renderTree(containerEl, { onOpenFile })`, where `onOpenFile(relPath)` is called when a `.md` file node is clicked; folders render collapsed and fetch their children lazily on first expand via `getTree`.
  - `public/js/app.js` wires it together: on `DOMContentLoaded`, render the tree rooted at `''`, and on `onOpenFile(relPath)`: `getFile(relPath)` → `tabManager.openTab(relPath, content, mtimeMs)` → render markdown via `window.markdownit({ html: false, highlight: ... }).render(content)` into `#preview`, using `window.hljs.highlightAuto` for fenced code blocks.

- [ ] **Step 1: Implement `public/js/api.js`.**
- [ ] **Step 2: Implement `public/js/tabs.js`** (DOM-rendered tab bar: one `<button class="tab">` per open path with the file's basename as label, a close `×` control, active tab highlighted).
- [ ] **Step 3: Implement `public/js/tree.js`** (nested `<ul>`/`<li>` tree, folder nodes toggle a `data-expanded` attribute and lazy-fetch children).
- [ ] **Step 4: Implement `public/js/app.js`** wiring tree → tab open → preview render, and **modify `public/index.html`** to load it as a module script.
- [ ] **Step 5: Manual verification**: seed a sample folder under the configured `WEBS_ROOT` (e.g. a temp dir with a few `.md` files and a subfolder) with content like:
  ```markdown
  # Title
  Some **bold** text and a list:
  - one
  - two

  ```js
  const x = 1;
  ```
  ```
  Run `npm run build:vendor && WEBS_ROOT=<that temp dir> npm start`, open the browser, confirm: (a) the tree shows the folder and files, (b) clicking a file opens a new tab and renders the preview with bold text, the list, and highlighted code, (c) clicking the same file again doesn't open a duplicate tab, (d) clicking a different file opens a second tab and switches the preview.
- [ ] **Step 6: Commit**
  ```bash
  git add public/js/api.js public/js/tabs.js public/js/tree.js public/js/app.js public/index.html
  git commit -m "feat: add file explorer, tabs, and markdown preview rendering"
  ```

---

## Task 10: Editable source pane + save + conflict handling + unsaved-change guard

**Files:**
- Create: `public/js/editor.js`
- Modify: `public/js/app.js`
- Modify: `public/js/tabs.js` (add dirty-state indicator + close guard)

**Interfaces:**
- Consumes: `#editor` textarea (Task 8); `getFile`/`saveFile` (Task 9's `api.js`); `tabManager.setDirty`/`closeTab` (Task 9's `tabs.js`).
- Produces: `public/js/editor.js` exports `createEditor(editorEl, previewEl, { onDirtyChange })` returning `{ loadContent(relPath, content, mtimeMs), getCurrentContent(), save() }`. `save()` calls `saveFile(relPath, currentContent, loadedMtimeMs)`; on success it updates the tab's stored `mtimeMs` and clears dirty state; on a thrown error with `status === 409`, it surfaces a confirm-style prompt offering "Overwrite" (re-save with `expectedMtimeMs: null`, i.e. force) or "Reload" (replace the editor content with the server's `currentContent`/`currentMtimeMs` from the error body, discarding local edits).

- [ ] **Step 1: Implement `public/js/editor.js`**, wiring the textarea's `input` event to a debounced (~150ms) re-render of `#preview` via `markdown-it`, and marking the active tab dirty (`onDirtyChange(true)`) on any edit since the last load/save.
- [ ] **Step 2: Modify `public/js/tabs.js`**: tabs show a dot/asterisk indicator when dirty; `closeTab(relPath)` on a dirty tab triggers a `confirm()`-style guard ("Discard unsaved changes to <name>?") before actually removing it; navigating to a different tab does not require this guard (content stays in memory per open tab), only closing does.
- [ ] **Step 3: Modify `public/js/app.js`**: wire a save action (e.g. a toolbar "Save" button plus `Ctrl+S`/`Cmd+S`) to `editor.save()`; wire `onOpenFile` to pass loaded content into `createEditor(...).loadContent(...)` as well as the preview.
- [ ] **Step 4: Manual verification**: open a file, edit it, confirm the preview updates live and the tab shows a dirty indicator; save, confirm the indicator clears; edit the same file's content directly on disk (outside the app) to a different value, then edit it again in the browser and hit save — confirm a conflict prompt appears, and that choosing "Reload" replaces the editor content with the on-disk version while choosing "Overwrite" persists the browser's version; attempt to close a dirty tab and confirm the guard appears.
- [ ] **Step 5: Commit**
  ```bash
  git add public/js/editor.js public/js/app.js public/js/tabs.js
  git commit -m "feat: add editable source pane with save conflict handling"
  ```

---

## Task 11: New-file creation flow

**Files:**
- Modify: `public/js/tree.js` (add a "new file" affordance per folder, plus a root-level one)
- Modify: `public/js/app.js`

**Interfaces:**
- Consumes: `createFile` (Task 9's `api.js`); `tabManager.openTab` (Task 9's `tabs.js`); `renderTree`'s folder nodes (Task 9).
- Produces: each folder node (and the tree root) gets a small "+" control that prompts for a filename (appending `.md` if the user omitted it), calls `createFile(relPath)`, and on success refreshes that folder's listing and opens the new file as an empty tab via the same `onOpenFile` path used for existing files. On a 409 (already exists), shows an inline error instead of navigating away.

- [ ] **Step 1: Modify `public/js/tree.js`** to render the "+" control per folder/root and emit an `onCreateFile(parentRelPath, filename)` callback.
- [ ] **Step 2: Modify `public/js/app.js`** to implement `onCreateFile`: normalize the filename (ensure `.md` suffix), call `createFile`, handle the 409 case with a visible error message near the input, and on success call the existing open-file path with empty content and the returned `mtimeMs`.
- [ ] **Step 3: Manual verification**: create a new file in the root and inside a subfolder, confirm each appears in the tree immediately and opens as an empty, editable tab; attempt to create a file with a name that already exists and confirm a clear error appears without losing the dialog's entered name.
- [ ] **Step 4: Commit**
  ```bash
  git add public/js/tree.js public/js/app.js
  git commit -m "feat: add new markdown file creation from the file tree"
  ```

---

## Task 12: Persisted session state (recent folders, tab restore, theme)

**Files:**
- Create: `public/js/theme.js`
- Modify: `public/js/app.js`
- Modify: `public/js/tabs.js` (expose enough to serialize/restore open tabs)

**Interfaces:**
- Consumes: `getState`/`saveState` (Task 9's `api.js`); `tabManager.getAllPaths()`/`getActive()` (Task 9/10's `tabs.js`); `getFile` (for restoring tab contents on load).
- Produces: `public/js/theme.js` exports `initTheme({ getInitialTheme, onToggle })` wiring `#theme-toggle` to flip a `data-theme="light"|"dark"` attribute on `<html>` (the attribute Pico's CSS reads for its dark-mode variables) and calling `onToggle(newTheme)` on each flip. `public/js/app.js` on load: calls `getState()`, restores `theme` via `theme.js`, re-opens each path in `openTabs` (fetching each via `getFile`) and activates `activeTab`, and renders a "recent folders" list (derived from `recentFolders`, the top-level folder of each previously-opened file) in the left rail above the tree for quick navigation. On any tab open/close/activate or theme change, debounced (~500ms) `saveState({ theme, recentFolders, openTabs: tabManager.getAllPaths(), activeTab: tabManager.getActive() })` call, with `recentFolders` updated (de-duplicated, most-recent-first, capped at e.g. 10) whenever a file is opened from a folder not already at the top of that list.

- [ ] **Step 1: Implement `public/js/theme.js`.**
- [ ] **Step 2: Modify `public/js/app.js`**: wire theme init, startup session restore (tabs + active tab + recent folders), and the debounced state-save on every relevant change.
- [ ] **Step 3: Modify `public/js/tabs.js`** if needed so `getAllPaths()`/`getActive()` give app.js everything it needs to serialize state (no change expected beyond what Task 9 already produced, confirm and adjust only if a gap is found).
- [ ] **Step 4: Manual verification**: open two files, pick the dark theme, restart the container (`docker compose restart` or re-run `npm start` locally), reload the page, and confirm: the same two tabs reopen with the previously active one selected, the editor/preview show correct content, dark theme is still active, and the recent-folders list shows the folders those files came from.
- [ ] **Step 5: Commit**
  ```bash
  git add public/js/theme.js public/js/app.js public/js/tabs.js
  git commit -m "feat: persist and restore theme, open tabs, and recent folders"
  ```

---

## Task 13: Markdown cheatsheet modal

**Files:**
- Create: `public/js/cheatsheet.js`
- Modify: `public/index.html` (fill in `#cheatsheet-modal` content)

**Interfaces:**
- Consumes: `#cheatsheet-trigger`, `#cheatsheet-modal` (Task 8).
- Produces: `public/js/cheatsheet.js` exports `initCheatsheet(triggerEl, modalEl)` toggling the modal's visibility on trigger click and on a close control inside the modal, plus closing on `Escape` or a backdrop click.

- [ ] **Step 1: Fill in `#cheatsheet-modal` in `public/index.html`** with a short reference table of common markdown syntax (headings, bold/italic, lists, links, images, code fences, tables, task-list checkboxes) and a visible close control.
- [ ] **Step 2: Implement `public/js/cheatsheet.js`.**
- [ ] **Step 3: Modify `public/js/app.js`** to call `initCheatsheet(...)` on load.
- [ ] **Step 4: Manual verification**: open the cheatsheet from the toolbar, confirm it displays over the current content, and that Escape/backdrop-click/close-button all dismiss it.
- [ ] **Step 5: Commit**
  ```bash
  git add public/js/cheatsheet.js public/index.html public/js/app.js
  git commit -m "feat: add markdown syntax cheatsheet modal"
  ```

---

## Task 14: Dockerization

**Files:**
- Create: `Dockerfile`
- Create: `docker-compose.yml`
- Create: `.dockerignore`
- Create: `README.md`

**Interfaces:**
- Consumes: `npm run build:vendor` (Task 7), `npm start` (Task 1/2), all `WEBS_ROOT`/`STATE_DIR`/`PORT`/`HOST` env vars (Task 2).

- [ ] **Step 1: Write a multi-stage `Dockerfile`**: a `build` stage (`node:20-alpine`) that `npm ci` (including devDependencies) and runs `npm run build:vendor`; a final stage (`node:20-alpine`) that `npm ci --omit=dev`, copies application source plus the `public/vendor/` output from the build stage, sets `ENV HOST=127.0.0.1 PORT=7417 WEBS_ROOT=/webs STATE_DIR=/appstate`, `EXPOSE 7417`, and `CMD ["node", "server.js"]`.
- [ ] **Step 2: Write `docker-compose.yml`** with one service, `ports: ["127.0.0.1:7417:7417"]` (loopback-only, per the Global Constraints — never a bare `"7417:7417"`), `volumes:` mounting the host `C:\webs` to `/webs` (read-write) and a named volume (e.g. `mdviewer-state`) to `/appstate`.
- [ ] **Step 3: Write `.dockerignore`** excluding `node_modules`, `public/vendor`, `.git`, and the `docs/` folder (not needed at runtime).
- [ ] **Step 4: Write `README.md`** covering: what the tool is, the security model (loopback-only, no runtime network calls), how to run it (`docker compose up`), how to change the port (`PORT` env var in `docker-compose.yml`), and a one-line description of each feature (browsing, tabs, editing with conflict handling, new-file creation, theme toggle, cheatsheet).
- [ ] **Step 5: Manual verification**: `docker compose up --build`, confirm the container starts, `curl http://127.0.0.1:7417/healthz` returns `{"status":"ok"}`, the browser UI loads and can browse/open/edit/save a file under a real subfolder of `C:\webs`, and `curl` from the container's mapped port on a *different* network interface (or simply confirm the compose file does not expose `0.0.0.0`) shows it is not reachable beyond loopback.
- [ ] **Step 6: Commit**
  ```bash
  git add Dockerfile docker-compose.yml .dockerignore README.md
  git commit -m "chore: add Docker packaging and documentation"
  ```
