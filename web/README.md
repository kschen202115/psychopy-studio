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
| [preview.js](preview.js) | Connect each pilot to the Builder tab and release its in-memory files when the pilot closes |
| [pilotFiles.js](pilotFiles.js) | Prepare HTML, scripts and resources for preview and write them to the authorized experiment directory |
| [psychojsLib.js](psychojsLib.js) | Read the compiler's version of PsychoJS from `lib/` and fetch missing files |
| [preview-sw.js](../static/preview-sw.js) | Request individual files from Builder over a message channel for `preview/<id>/` URLs |

The service worker receives only the requested file from the pilot manifest.
Directory handles stay in Builder. Closing a pilot releases its URL and leaves
the folder intact. A browser without native directory pickers uses the same
preview protocol with in-memory files only.

From the repository root, run `npm run web:build` and `npm run test:web`.
See the [root README](../README.md) for prerequisites and subdirectory hosting.
