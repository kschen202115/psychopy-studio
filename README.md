# PsychoPy Studio for the browser and desktop

This fork of [PsychoPy Studio](https://github.com/psychopy/psychopy-studio) uses the
same Builder, Coder and Runner interfaces in Chrome and Electron. In the browser, a Web
Worker runs the official PsychoPy compiler with Pyodide. A static site can serve
the app. Visitors need no Python installation.

[中文使用说明](WEB.md) · [Web roadmap](web/PLAN.md) · [Browser implementation](web/README.md) · [Compiler backend](web/backend/README.md) · [Pyodide build](web/backend/pyodide/README.md)

## Run the web app locally

Use Node.js 22 or 24, npm, Bash, Git, curl, zip and Python 3 with pip. The first
build downloads the runtime, compiler source and Python dependencies.

```sh
npm ci
npm run web:prepare
npm run svelte:dev
```

Open the local address printed by Vite and choose **Builder**, **Coder** or **Runner**.
Builder loads the compiler and component profiles on startup. For ordinary UI
edits, restart with `npm run svelte:dev` and reuse the prepared files.

## Work with an experiment

1. In Builder, open a `.psyexp` or expand **Stimuli** and add a component to the
   default `trial` routine. **Demos** opens an editable copy of a text timing,
   reaction time or Stroop experiment in a new Builder tab.
2. To browse nested images or edit a loop's conditions before running, choose
   **File → Select experiment folder for resources** and select the folder
   containing the experiment. Opening one file grants access to that file only.
   Choose the folder before browsing for a nested file to preserve its relative
   path, for example `stimuli/face 1.png`. Repeat after reopening the experiment.
3. **Save** writes to the selected file when the browser provides a writable
   handle. **Save file as** chooses a new destination. Browsers without the
   native picker use file inputs and downloads. Keep the downloaded copy.
4. **Run → Compile Python** and **Compile JS** each save a single script.
   Choose **Pilot** for a test or **Run** for a local session without a pilot
   token. Click the browser run button. In Chrome, save the
   experiment if prompted and grant access to the folder containing it.
   Builder saves changes and writes `index.html`, the script named after the
   experiment file, a legacy script when available and `lib/` beside the
   `.psyexp`. Existing images and conditions keep their relative paths.
   The experiment opens in a new tab. Look for results in your browser's
   downloads when the experiment finishes. Neither mode publishes to Pavlovia.
5. Choose **Send to Runner** in Builder or **Add file** in Runner to create a
   list of experiments. Set Pilot or Run per item, then launch the selection.
   Save the list as a `.psyrun` file. Reopening the list requires selecting
   the referenced experiments again to grant access.
6. Coder opens, edits and saves text files, including Python and JavaScript.
   Use Electron for local Python execution, hardware configuration,
   plugin management and Pavlovia project operations.

Previews require localhost or HTTPS, a service worker and permission to open
a new tab. Keep the originating Builder or Runner tab open. Closing the experiment
releases its preview URL and leaves the exported files on disk. Browsers without directory
write support can preview the current edits without exporting files.

Serve the experiment folder over HTTP to run the export independently.
Studio downloads missing PsychoJS files from `lib.pavlovia.org`. The official
HTML template also references third-party scripts on jsDelivr. Some stimuli
and the Monaco editor can require network access. Builder and Runner share
the selected experiment’s folder access when sending it between tabs.

## Build and verify the static site

```sh
npm run web:build
npm run test:web
```

`web:build` runs `web:prepare` and then `svelte:build`. If the generated files
under `static/pyodide/` are already current, `npm run svelte:build` alone
refreshes `dist/`. The Chrome tests serve this build on a temporary loopback
port and close it afterwards. They cover file handling, compilation, conditions
and previewing experiments. The browser tests require Chrome and network
access to the preview library and editor. See the [Web roadmap](web/PLAN.md)
for steps to verify Runner, the demos and local results.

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
