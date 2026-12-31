import { files } from "./files.js";
import { experimentFolder, rememberResource, requestExperimentFolder, resetResources, selectResourceFolder } from "./resources.js";
import { compile, send } from "./python.js";
import { preview } from "./preview.js";

// Import only the capabilities implemented in the browser. Studio relies on
// window.electron, window.python and window.git to detect desktop features.
export const electron = {
    files: { ...files, experimentFolder, rememberResource, requestExperimentFolder, resetResources, selectResourceFolder }
};

export const python = {
    compile,
    liaison: { send },
    psychojs: { run: preview }
};
