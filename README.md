# PsychoPy Studio for the browser and desktop

This fork of [PsychoPy Studio](https://github.com/psychopy/psychopy-studio) uses the
same Builder and Coder interface in Chrome and Electron. In the browser, a Web
Worker runs the official PsychoPy compiler with Pyodide. A static site can serve
the app. Visitors need no Python installation.

[中文使用说明](WEB.md) · [Browser implementation](web/README.md) · [Compiler backend](web/backend/README.md) · [Pyodide build](web/backend/pyodide/README.md)

## Run the web app locally

Use Node.js 22 or 24, npm, Bash, Git, curl, zip and Python 3 with pip. The first
build downloads the runtime, compiler source and Python dependencies.

```sh
npm ci
npm run web:prepare
npm run svelte:dev
```

Open the local address printed by Vite and choose **Builder** or **Coder**.
Builder loads the compiler and component profiles on startup. For ordinary UI
edits, restart with `npm run svelte:dev` and reuse the prepared files.

## Work with an experiment

1. In Builder, open a `.psyexp` or expand **Stimuli** and add a component to the
   default `trial` routine.
2. For existing experiments with local images or conditions tables, choose
   **File → Select experiment folder for resources** and select the folder
   containing the experiment. Opening one file grants access to that file only.
   Choose the folder before browsing for a nested file to preserve its relative
   path, for example `stimuli/face 1.png`. Repeat after reopening the experiment.
3. **Save** writes to the selected file when the browser provides a writable
   handle. **Save file as** chooses a new destination. Browsers without the
   native picker use file inputs and downloads. Keep the downloaded copy.
4. **Run → Compile Python** and **Compile JS** each save a single script.
   The JavaScript file needs PsychoJS and its resources to run. **Pilot in
   browser** prepares these and opens a temporary preview in a new tab.
5. Coder opens, edits and saves text files, including Python and JavaScript.
   Use Electron for local Python execution, Runner, hardware configuration,
   plugin management and Pavlovia project operations.

Browser previews need localhost or HTTPS, service workers, IndexedDB and
permission to open a new tab. The first preview of a PsychoJS version downloads
its library from `lib.pavlovia.org`. The Monaco editor can also need network
access. Save work before closing or refreshing a tab. Browser file handles
and resource selections are scoped to the current tab.

## Build and verify the static site

```sh
npm run web:build
npm run test:web
```

`web:build` runs `web:prepare` and then `svelte:build`. If the generated files
under `static/pyodide/` are already current, `npm run svelte:build` alone
refreshes `dist/`. The Chrome tests serve this build on a temporary loopback
port and close it afterwards. They exercise the UI, real browser file handles
with automated picker selection, download fallback, compilation, conditions
and a live PsychoJS preview. They require Google Chrome and network access to
the preview library and editor. See [web/tests](web/tests).

Serve `dist/` over HTTPS with directory indexes, JavaScript modules and
`application/wasm` support. Keep `preview-sw.js` at the root of the app.
The included `wrangler.jsonc` serves these static assets. For subdirectory
hosting, set the same base path for the build and tests, for example

```sh
BASE_PATH=/psychopy-studio npm run svelte:build
BASE_PATH=/psychopy-studio npm run test:web
```

## Electron

```sh
npm ci
npm run electron:start
```

The first launch sets up a local Python environment. `npm test` runs the
upstream Electron tests with a separate test profile. See [INSTALL.md](INSTALL.md)
for desktop build instructions.
