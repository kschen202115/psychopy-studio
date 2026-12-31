# Browser integration

Shared Svelte components use the desktop globals from Electron when present.
Browser code imports the supported equivalents from [preload.js](preload.js)
through the `$web` alias. Keep desktop-only operations behind the existing
`electron`, `python` or `git` checks. Setting those globals in a browser
would enable commands that require desktop services.

| Module | Responsibility |
| --- | --- |
| [files.js](files.js) | Native file pickers, read/write handles and input/download fallback |
| [resources.js](resources.js) | Tab-local file references, directory-relative paths and conditions data |
| [python.js](python.js) | Builder liaison messages and compilation through the [Pyodide worker](../src/lib/official/pyodideWorker.js) |
| [backend/](backend/README.md) | PsychoPy compiler commands, Pyodide build scripts and an optional local WebSocket server |
| [preview.js](preview.js) | Open the pilot tab during the user gesture, compile, prepare its files and clean them up after the tab closes |
| [psychojsLib.js](psychojsLib.js) | Resolve the version named by the compiler and fetch the shared PsychoJS library |
| [previewStorage.js](previewStorage.js) | IndexedDB storage for temporary previews and versioned libraries |
| [preview-sw.js](../static/preview-sw.js) | Serve each pilot at `preview/<id>/` under the app root, including shared library references |

The database name remains compatible with earlier versions. Preview cleanup
deletes only the current pilot's prefix. Experiment files and resource folder
permissions stay outside the preview store.

From the repository root, run `npm run web:build` and `npm run test:web`.
See the [root README](../README.md) for prerequisites and subdirectory hosting.
