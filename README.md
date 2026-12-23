# Markdown Viewer

A local, single-laptop markdown browser and editor. Point it at a folder
under `C:\webs`, browse, open, and edit `.md` files in a tabbed editor
with a live preview, and it remembers your open folders, tabs, and theme
between restarts.

## Security model

- The container is only reachable from your own machine (loopback),
  never from the network — enforced by the `127.0.0.1:7417:7417` port
  mapping in `docker-compose.yml`. This matters because there is no
  login or authentication: it's designed to run as a single instance on
  a single engineer's own laptop. (The container listens on `0.0.0.0`
  internally — that's expected and required for Docker's port-forwarding
  to reach it at all; the loopback-only guarantee comes from the host
  side port mapping, not the in-container bind address.)
- Every browser asset (JS, CSS) is vendored into the Docker image at
  build time. Nothing is fetched from a CDN or any external host at
  runtime, so your markdown files never leave the machine and nothing
  the app loads could be tampered with in transit.
- Only folders and `.md` files under the mounted root are ever listed,
  opened, created, or written.

## Running it

```bash
docker compose up --build
```

Then open `http://127.0.0.1:7417/` in your browser. The compose file
mounts your host `C:\webs` folder read/write into the container, so any
subfolder under it is browsable and editable from the app.

To use a different port, edit the `ports:` line in `docker-compose.yml`
(both the host and container side, and the `PORT` environment variable
if you want the container's internal port to change too) — keep the
`127.0.0.1:` prefix so it stays loopback-only.

## Features

- **Browse** — a left-rail file tree scoped to `C:\webs`, with folders
  expanding lazily.
- **Tabs** — open several files at once in a tab bar; each tracks its
  own unsaved changes independently.
- **Edit with conflict handling** — a plain-text source editor with a
  live rendered preview; saving while the file changed on disk (e.g.
  edited elsewhere) prompts to overwrite or reload instead of silently
  clobbering it.
- **New-file creation** — create a new `.md` file directly from the
  tree, in any folder.
- **Theme toggle** — switch between light and dark, remembered across
  restarts.
- **Cheatsheet** — a quick-reference modal for common markdown syntax.
