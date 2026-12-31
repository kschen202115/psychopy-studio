# PsychoPy compiler in Pyodide

Opening Builder starts a [module worker](../../../src/lib/official/pyodideWorker.js).
It loads Pyodide, NumPy, pandas and a trimmed copy of PsychoPy from the site.
The worker imports [official_core.py](../official_core.py) and dispatches
commands through `handle_command(command, args, kwargs)`. Each command has a
temporary directory that is removed after its result has been read.

## Build the assets

From the repository root run `npm run web:prepare` before the first
`npm run svelte:dev` or `npm run svelte:build`. The combined production
command is `npm run web:build`. Both outputs below are generated and ignored
by Git.

| Script | Output and inputs |
| --- | --- |
| [fetch_runtime.sh](fetch_runtime.sh) | `static/pyodide/runtime/` contains Pyodide 0.26.4, NumPy 1.26.4, pandas 2.2.0 and required wheels from jsDelivr. |
| [build_archive.sh](build_archive.sh) | `static/pyodide/psychopy-core.zip` contains PsychoPy modules and their pure Python dependencies, including openpyxl. |

The archive script checks out the PsychoPy commit specified by `CORE_REV`
in a temporary directory. To reuse an existing checkout, set
`PSYCHOPY_CORE_SRC` to the directory containing `psychopy/`. This override
uses that checkout as supplied. Match its revision to `CORE_REV` when
reproducing a build.

[prune_psychopy.py](prune_psychopy.py) copies the package, then keeps the
modules in [core_modules.txt](core_modules.txt), associated data such as
component icons, and the bundled JavaScript translator when available. Older
source overrides may need the separate javascripthon package. If a new
component needs additional imports, update the manifest, rebuild and test it.

## Commands and limitations

- `getElementProfiles` and `getLoopProfiles` populate Builder. Browser hardware
  profiles are empty. The worker supplies compatibility stubs for SciPy,
  dukpy and serial and selects the Linux preferences template.
- `importConditions` reads tables from the selected files. NumPy and pandas
  load before the first command because compilation can also read conditions.
- Code components call the official Python-to-JavaScript translator.
- `roundtripPsyexp`, `compilePsychoJS` and `compilePsychoPy` use the official
  experiment and compiler APIs. The UI sends XML and relative resource names.
  It includes the bytes of data tables and uses placeholders for media during
  compilation. Preview reads the actual media listed by the compiler.
- The browser clears the HTML output directory on the compiler's temporary
  copy so PsychoJS includes a local resource manifest. The saved experiment
  retains its settings.
- [official_backend.py](../official_backend.py) is an optional local WebSocket
  harness for developers comparing output against a Python installation with
  PsychoPy and websockets. The browser app does not connect to it.

The worker generates scripts. PsychoJS runs the browser preview. Desktop
Python experiments require the desktop environment.
