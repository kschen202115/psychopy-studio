import { Experiment } from "$lib/experiment";
import { browseFileOpen, browseFileSave, readFile, writeFile } from "$lib/utils/files.js";
import { Callback } from "$lib/utils/shortcuts";
import { captureResources, restoreResources, requestExperimentFolder, resetResources } from "$web/resources.js";
import { shareArchive } from "$web/archive.svelte.js";
import { sendExperiment } from "$web/windows.js";
import { current } from "./globals.svelte.js";

const experiments = [{ description: "PsychoPy Experiments", accept: { "application/xml": [".psyexp"] } }];
const configurations = [{ description: "PsychoPy Runner Configurations", accept: { "application/json": [".psyrun"] } }];
const resources = new WeakMap();
const selected = () => current.runlist[current.selection];

function log(message) {
    current.output.stdout += message + "\n";
}

// Serialize operations that use the tab's active compiler resources. All entry
// points (including menus, shortcuts and messages) report failures in Output.
async function perform(operation) {
    if (current.busy) {
        log("Runner is busy. Please try again when the current operation has finished.");
        return;
    }
    current.busy = true;
    try {
        return await operation();
    } catch (error) {
        log(`Error: ${error.message}`);
    } finally {
        current.busy = false;
    }
}

async function load(file, snapshot) {
    if (file.ext.toLowerCase() !== ".psyexp") throw new Error("Select a .psyexp experiment.");
    const item = new Experiment();
    await item.fromFile(file);
    if (snapshot) resources.set(item, snapshot);
    return item;
}

async function addFile(file, snapshot) {
    log(`Loading ${file.name}…`);
    const item = await load(file, snapshot);
    // Equal basenames in different folders are independent experiments.
    const handle = file.handle;
    for (const [index, existing] of current.runlist.entries()) {
        const other = existing.file.handle;
        const sameSnapshot = file.snapshotId && existing.file.snapshotId === file.snapshotId;
        if (sameSnapshot || handle === other || (other.kind && await handle.isSameEntry?.(other))) {
            if (!snapshot?.directory && !snapshot?.resources.size && resources.has(existing)) {
                resources.set(item, resources.get(existing));
            }
            shareArchive(existing, item);
            if (existing.pilotMode !== item.pilotMode) current.modified = true;
            current.runlist[index] = item;
            current.selection = index;
            log(`Updated ${file.name}`);
            return;
        }
    }
    current.modified = true;
    current.runlist.push(item);
    current.selection = current.runlist.length - 1;
    log(`Added ${file.name}`);
}

function removeFile(index) {
    current.modified = true;
    current.runlist.splice(index, 1);
    if (!current.runlist.length) current.selection = undefined;
    else if (current.selection > index) current.selection--;
    else current.selection = Math.min(current.selection, current.runlist.length - 1);
}

async function openConfiguration() {
    const file = await browseFileOpen(configurations);
    if (!file) return;
    if (file.ext.toLowerCase() !== ".psyrun") throw new Error("Choose a .psyrun configuration.");
    const entries = JSON.parse(await readFile(file));
    if (!Array.isArray(entries) || entries.some(entry =>
        typeof entry?.file !== "string" || !/^[^/\\]+\.psyexp$/i.test(entry.file)
    )) throw new Error("Select a .psyrun list of PsychoPy experiments.");

    // Paths in a configuration confer no read permission. Ask for explicit
    // handles, then replace the list only once every entry has loaded.
    const items = [];
    if (entries.length) {
        const files = await new Promise(resolve => {
            current.relink = { entries, resolve };
        });
        current.relink = undefined;
        if (!files) return;
        for (const [index, entry] of entries.entries()) {
            const item = await load(files[index]);
            if (typeof entry.pilotMode === "boolean") item.setPilotMode(entry.pilotMode);
            else if (["run", "pilot"].includes(entry.runMode)) item.setPilotMode(entry.runMode === "pilot");
            items.push(item);
        }
    }
    current.runlist = items;
    current.selection = items.length ? 0 : undefined;
    current.file = file;
    current.modified = false;
    log(`Opened ${file.name}`);
}

async function saveConfiguration(saveAs = false) {
    const config = current.file;
    const file = !saveAs && config?.handle?.createWritable ? config :
        await browseFileSave(configurations, config?.name || "untitled.psyrun");
    if (!file) return;
    if (file.ext.toLowerCase() !== ".psyrun") throw new Error("Save the configuration as a .psyrun file.");
    const entries = current.runlist.map(item => ({
        path: "", file: item.file.name, runMode: item.pilotMode ? "pilot" : "run"
    }));
    await writeFile(file, JSON.stringify(entries, null, 4));
    current.file = file;
    current.modified = false;
    log(`Saved ${file.name}`);
}

async function run() {
    const item = selected();
    const { name, handle } = item.file;
    const mode = item.pilotMode ? "Pilot" : "Run";
    restoreResources(resources.get(item));
    try {
        let folder;
        if (handle.kind === "file" && window.showDirectoryPicker) {
            folder = await requestExperimentFolder(handle);
            if (!folder) return log(`Cancelled ${name}`);
        }
        // Read the latest saved edits without writing the list's mode into the source.
        const experiment = await load(item.file);
        experiment.setPilotMode(item.pilotMode);
        shareArchive(item, experiment);
        log(`${mode}: compiling ${name}…`);
        const started = await experiment.runJS(true, folder);
        log(started ? `${mode}: opened ${name} in a browser tab.` : `Cancelled ${name}`);
    } finally {
        resources.set(item, captureResources());
        resetResources();
    }
}

export function browserCallbacks() {
    const busy = () => current.busy;
    const unavailable = () => current.busy || !selected();
    return {
        new: new Callback(() => {
            current.modified = false;
            current.runlist = [];
            current.selection = undefined;
            current.file = undefined;
            log("New configuration");
        }, busy, "new"),
        open: new Callback(() => perform(async () => {
            const files = await browseFileOpen(experiments, "", true);
            for (const file of files ?? []) await addFile(file);
        }), busy),
        addFile: new Callback((file, snapshot) => perform(() => addFile(file, snapshot)), busy),
        removeFile: new Callback(removeFile, busy),
        openConfiguration: new Callback(() => perform(openConfiguration), busy, "open"),
        save: new Callback(() => perform(saveConfiguration), busy, "save"),
        saveAs: new Callback(() => perform(() => saveConfiguration(true)), busy, "saveAs"),
        togglePiloting: new Callback(() => {
            selected().setPilotMode(!selected().pilotMode);
            current.modified = true;
        }, unavailable, "togglePiloting"),
        openSelection: new Callback(() => perform(() =>
            sendExperiment("builder", { ...selected().file }, resources.get(selected()))
        ), unavailable),
        runJS: new Callback(() => perform(run), unavailable, "runJS"),
        runPython: new Callback(() => {}, () => true)
    };
}
