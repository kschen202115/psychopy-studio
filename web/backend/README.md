# PsychoPy compiler for the browser

Builder runs the official PsychoPy compiler in a Pyodide web worker.
**The browser app needs no Python server.** To build or run the site,
follow the [project README](../../README.md).

## What lives here

| Path | Purpose |
| --- | --- |
| [official_core.py](official_core.py) | Handle Builder commands for component and loop definitions, condition tables, code translation, experiment XML and script compilation. |
| [pyodide/](pyodide/README.md) | Download the browser runtime and package the PsychoPy modules, templates and dependencies needed for compilation. |
| [official_backend.py](official_backend.py) | Expose the same commands over WebSocket for developers comparing browser results with a local Python installation. |

## How Builder compiles an experiment

1. [web/python.js](../python.js) sends the current experiment XML,
   condition table contents and relative media paths to the
   [worker client](../../src/lib/official/backend.js).
2. The [Pyodide worker](../../src/lib/official/pyodideWorker.js) loads the
   bundled source of `official_core.py` and calls
   `handle_command(command, args, kwargs)` in a temporary directory.
3. `compilePsychoPy` returns a Python script. `compilePsychoJS` returns
   JavaScript, HTML and the resource list used by the
   [browser preview](../preview.js). The preview reads the actual
   media files from the selected folder.

After editing `official_core.py`, rebuild the site with `npm run svelte:build`
if the runtime assets are already prepared. After changing the module list
or runtime dependencies, run `npm run web:build`. Run `npm run test:web`
against the resulting build. See the [Pyodide build guide](pyodide/README.md)
for the pinned source revision and generated files.

## Optional local WebSocket server

For local comparisons, use a Python environment with `websockets` and
PsychoPy available. To use a source checkout, set `PSYCHOPY_CORE_SRC` to
the directory containing `psychopy/` and install its dependencies.
From the repository root, run

```sh
npm run web:backend
```

The default endpoint is `ws://127.0.0.1:8002`. To check the connection,
send the following message from a WebSocket client.

```json
{"id": 1, "command": {"command": "ping"}}
```

The server replies with `{"response": "pong", "evt": {"id": 1}}`.
This checks the connection only. Starting the server leaves Builder
connected to its in-browser worker.
