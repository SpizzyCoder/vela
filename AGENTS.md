# AGENTS.md

Rules for coding agents working on Vela.

## Project

Vela is a file manager for Linux and Windows. It takes part of its layout from
the Windows 11 Explorer and uses the look of the Glyph rice (black, white dots,
one red). It is a fork of [Sigma File Manager](https://github.com/aleksey-hoffman/sigma-file-manager)
by Aleksey Hoffman (Tauri v2, Vue 3, Rust), licensed GPL-3.0-or-later.

- Product decisions: `docs/DECISIONS.md`. Do not change them without a reason
  written down there.
- Status per feature: `docs/ROADMAP.md`. Update it in the same PR as the feature.

## Build and test

- Dev shell: `nix-shell` (NixOS). Other distros: Tauri v2 prerequisites.
- Frontend tests: `npm run test:unit:run`. Types: `npm run ts`. Lint: `npm run lint:check`.
- Rust tests: `cd src-tauri && cargo test`.
- Debug build: `npx tauri build --debug --no-bundle`, binary in `src-tauri/target/debug/`.
- Never set `WEBKIT_DISABLE_DMABUF_RENDERER=1`. With WebKitGTK 2.54 on
  NVIDIA it leaves the window mostly white.

## Rules

- Simple solutions, no duplicate code. Reuse existing Sigma helpers.
- Keep the GPL-3 headers and the credit to Sigma File Manager and Aleksey Hoffman.
- Every visible feature is checked in the running app with a screenshot, not only by tests.
- New UI text goes into `src/localization/messages/en.json` and all other locales
  (run `npm run sync-i18n`).
- Commits, branches, PRs and releases never mention AI tools or assistants, and
  have no co-author lines for them.
- Work on a branch and open a PR to `main`; CI must be green before merge.
