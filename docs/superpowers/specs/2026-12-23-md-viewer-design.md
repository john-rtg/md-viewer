# Local Markdown Viewer/Editor — Design

## Intent and why

Engineers on the team need a quick way to browse, read, and lightly edit
markdown files that live in project folders under `C:\webs` on their own
laptop — without installing a markdown editor, without any cloud/SaaS
tool touching potentially sensitive docs, and without needing to remember
which folders they'd previously opened.

The tool runs entirely inside a single Docker container per laptop
(one engineer, one running instance — never a shared/multi-tenant
server), bound to a non-standard local port, with every asset (JS, CSS,
fonts, markdown/highlighting libraries) baked into the image at build
time. At runtime the container makes no outbound network calls and
needs none — this is the core security property: the files it reads
never leave the machine, and nothing it loads could be tampered with or
intercepted in transit, because nothing is fetched after the image is
built.

## Goals

- Browse a folder tree (under the mounted root) and open `.md` files.
- Render markdown to HTML (tables, lists, task-list checkboxes, fenced
  code blocks with syntax highlighting, images via relative paths).
- Edit the raw markdown in a plain-text editor pane, with a live
  rendered preview alongside, and save back to the file on disk.
- Layout: a left-rail file explorer (folder tree) alongside a tabbed
  editor area — multiple files can be open at once as tabs, each
  tracking its own unsaved/dirty state independently.
- Create new `.md` files from within the file tree (name it, choose
  the folder, start editing).
- A modal "markdown cheatsheet" summarizing common syntax, for people
  who don't write markdown daily.
- Remember session state across container restarts: a recents list of
  folders the user has opened, and the exact set of open tabs (and
  ideally scroll position / which tab was active) restored
  automatically on reload — not just "you can find your way back to
  the folder."
- If the file on disk has changed since it was opened (edited by
  another tool, `git pull`, etc.) and the user tries to save, warn
  before overwriting and offer to reload the on-disk version instead of
  silently clobbering it.
- Light/dark theme toggle, remembered across sessions.
- Zero runtime dependency on the public internet — everything the
  browser loads ships inside the Docker image.
- Reachable from loopback only — not from the LAN. There is no
  login/auth (by design, single-user-per-laptop), so this is load-bearing
  for the "no chance of leakage" goal, not a detail. In the Docker
  deployment this guarantee comes from the docker-compose port mapping
  (`127.0.0.1:7417:7417` on the host side), not from the app's own bind
  address: the container's internal server must bind `0.0.0.0` (so
  Docker's port-forwarding, which reaches the container via its bridge
  interface, can deliver traffic to it at all — binding the app itself
  to `127.0.0.1` inside the container makes it unreachable through
  Docker's NAT and breaks the whole thing). Outside Docker (e.g. running
  `npm start` directly on a laptop), binding the app to `127.0.0.1` is
  the correct and safe default, since there's no NAT layer to traverse.

## Non-goals

- Multi-user collaboration, accounts, or auth (single engineer, single
  laptop, single running instance — the container is already scoped to
  one person by virtue of running on their machine, and further
  enforced by loopback-only binding, see Goals).
- Editing non-markdown files.
- Deleting or renaming files/folders from within the app — v1 is
  create + edit + save only; deletion deferred as a cheap future add
  if it turns out to be wanted.
- Rich/WYSIWYG editing — plain text source editor only.
- Git integration (diffing, committing, history, status) — out of
  scope for v1. The team already has normal git tooling (VSCode, CLI)
  for that; duplicating it here is scope creep this tool doesn't need.
  A later read-only "uncommitted changes" indicator is a reasonable,
  cheap future add, not a v1 requirement.
- Full-text search across all files — out of scope for v1 (noted as a
  natural future addition).
- Mermaid or other diagram rendering — not requested; can be added
  later behind the same highlight.js-style vendoring approach.

## Anti-goals (would make this a failure even if "working")

- Any runtime fetch to a CDN or external host for fonts/JS/CSS — defeats
  the entire security premise.
- Requiring a restart to add/access a new folder that's already under
  the mounted root.
- Losing unsaved edits silently (e.g. switching files without warning
  about unsaved changes).

## Constraints

- Docker can only read/write host paths mounted as volumes at container
  start. The chosen fix: mount `C:\webs` (the host root) into the
  container once; all in-app folder browsing and "remembered folders"
  are scoped to paths under that mount. Adding a new project folder
  under `C:\webs` requires no restart and no re-attaching — it just
  shows up in the picker.
- Remembered folders and theme preference must survive container
  recreation (not just container restart), so they're stored on a
  separate persisted Docker volume — not inside `C:\webs` itself, since
  that's the engineer's actual project content, not app state.
- The container's port mapping must bind to `127.0.0.1` specifically
  (e.g. `127.0.0.1:7417:7417` in docker-compose), not a bare port
  publish, which would be reachable from other devices on the network.

## Approaches considered

1. **Node.js + Express + vanilla JS frontend** (chosen) — no build step,
   `markdown-it` for rendering, `highlight.js` for code highlighting,
   `Blades CSS` (vendored, single file) for modern baseline styling with
   built-in light/dark CSS variables. JSON file on a persisted volume
   for app state (recent folders, theme).
2. **Python + Flask + server-rendered pages (htmx)** — same shape,
   `Python-Markdown` + `Pygments`, SQLite for app state. Rejected in
   favor of (1): markdown-it/highlight.js is the standard pairing for
   this exact use case, and keeping one language end-to-end makes the
   small codebase easier for teammates to read later.
3. **Node.js + React/Vite + CodeMirror** — nicer editor affordances
   (in-editor markdown syntax highlighting, line numbers) but adds a
   build pipeline and a larger dependency surface to vet for the
   "everything vendored, nothing external" requirement. Rejected as
   more complexity than a plain-text editor + preview pane needs.

## Decisions made

- Backend: Node.js + Express.
- Markdown rendering: `markdown-it`.
- Code syntax highlighting: `highlight.js`.
- Styling: vendored `Blades CSS` (`@sveti/blades`, MIT-licensed, the
  maintained successor to Pico CSS after Pico's discontinuation — same
  `--pico-*` CSS variables and `data-theme` attribute, so it's a true
  drop-in) as a base layer, with custom CSS on top for the file tree /
  split-pane / modal; light + dark theme toggle backed by those CSS
  variables, preference persisted in the app-state file (not just
  browser local storage, so it's consistent if opened from a different
  browser on the same machine — browser local storage as a fast-path
  default is fine too, builder's call).
- Root mount: `C:\webs` (host) → read/write into the container.
- App state (recent folders, theme) persisted via a separate named
  Docker volume, as a small JSON file — not SQLite, since the data is
  tiny and simple (a list of paths + a theme string) and a flat file is
  easier for the user to inspect/edit by hand if needed.
- File tree shows folders and `.md` files only under the mounted root.
- Editor: plain `<textarea>`-based source editor (no CodeMirror), split
  pane with live preview, debounced re-render on keystroke.
- Multi-file editing: a tab bar above the editor pane, one tab per open
  file, each independently tracking dirty state; closing a tab with
  unsaved edits triggers the same unsaved-changes guard as navigating
  away. The backend API stays single-file-at-a-time (read/write one
  path per call) — tabs are purely a frontend concept.
- Unsaved-changes guard: warn before navigating away from or closing a
  tab with unsaved edits.
- Conflict handling: on save, compare the file's on-disk last-modified
  time/hash against what was loaded; if it changed, show a warning with
  the choice to overwrite anyway or reload the on-disk version
  (discarding in-browser edits) before saving.
- New-file flow: a simple "new file" action in the tree, scoped to a
  folder, asking for a filename (`.md` appended if omitted), then
  opening it empty in the editor.
- Session restore: on load, reopen the last set of open tabs (and
  active tab) automatically; left-rail explorer also shows a recents
  list of opened folders for quickly switching between projects.
- Port: container listens on a non-standard port (builder's call on
  the exact number, e.g. `7417`), exposed via docker-compose, with the
  port configurable via an environment variable so it's easy to change
  if it collides with something else on a given laptop.
- Distribution: a `docker-compose.yml` is the primary way this is run,
  with the `C:\webs` mount and app-state volume pre-wired, so an
  engineer just runs `docker compose up`.

## What's left to the builder

- Exact JSON shape of the app-state file and its default values.
- Exact UI layout details (sidebar width, modal styling specifics)
  within the "modern, clean, light/dark" brief.
- Choice of default port number and env var name.
- Whether theme preference reads `prefers-color-scheme` as the initial
  default before any explicit toggle.
- Error handling details (e.g. file disappeared on disk after being
  opened, permission errors on save) — should surface a clear in-app
  message, not a crash.
