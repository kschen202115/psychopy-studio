# Desktop development

Install Node.js 22 or 24 and npm. From the repository root run

```sh
npm ci
npm run electron:start
```

The first launch sets up a Python environment. Allow time for the download
and installation to complete.

## Tests

`npm test` runs the Electron Playwright suite using a separate
`psychopy4.tests` profile. For a fresh test profile, the CI workflow uses
`PSYCHOPY_TEST_CLEAN=1`. That flag clears the test profile and reinstalls
its Python environment.

## Packaging

`npm run build` builds the Svelte UI and invokes electron-builder.
See the platform targets and signing settings in [package.json](package.json).
The output directory is `out/`.

For the static browser build and Chrome tests, see [README.md](README.md)
or [WEB.md](WEB.md).
