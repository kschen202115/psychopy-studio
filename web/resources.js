import { SvelteMap } from "svelte/reactivity";
import { collectFolder, getFile, pickFolder } from "./files.js";

// Handles belong to the active experiment in Builder or Runner. Only relative names go in XML.
const resources = new SvelteMap();
const picked = new Map();
let directory;
let fallbackEntries;

export function resetResources() {
    directory = undefined;
    fallbackEntries = undefined;
    resources.clear();
    picked.clear();
}

// Each Runner entry has its own directory and individually picked files.
export function captureResources() {
    return { directory, fallbackEntries, resources: new Map(resources), picked: new Map(picked) };
}

export function restoreResources(snapshot) {
    resetResources();
    if (!snapshot) return;
    directory = snapshot.directory;
    fallbackEntries = snapshot.fallbackEntries;
    for (const [path, handle] of snapshot.resources) resources.set(path, handle);
    for (const [path, handle] of snapshot.picked) picked.set(path, handle);
}

export function experimentFolder() {
    return directory;
}

export async function rememberResource(file) {
    const parts = directory && file.handle.kind === "file" ? await directory.resolve(file.handle) : null;
    const path = parts ? parts.join("/") : file.name;
    resources.set(path, file.handle);
    picked.set(path, file.handle);
    return path;
}

export async function selectResourceFolder(options) {
    const selected = await pickFolder(options);
    if (!selected) return;
    return useResourceFolder(selected);
}

function useResourceFolder({ folder, entries }) {
    directory = folder;
    fallbackEntries = folder ? undefined : entries;
    resources.clear();
    for (const [path, handle] of entries) {
        if (path.split("/").some(part => part.startsWith("."))) continue;
        if (/\.(psyexp|psyrun|zip|html|js|py)$/i.test(path)) continue;
        resources.set(path, handle);
    }
    // Files picked individually before the first pilot may live outside the project.
    for (const [path, handle] of picked) resources.set(path, handle);
    return folder;
}

// Listing files never adds scripts or experiment XML to the compiler manifest.
// Refresh the directory on demand so newly exported files are visible.
export async function projectFiles(file, choose = false) {
    const startIn = file?.kind === "file" ? file : undefined;
    if (!choose && directory && (!startIn || (await directory.resolve(startIn))?.length === 1)) {
        const entries = new Map();
        await collectFolder(directory, entries);
        useResourceFolder({ folder: directory, entries });
        return { folder: directory, entries };
    }
    if (!choose && fallbackEntries) return { entries: fallbackEntries };
    const selected = await pickFolder({ mode: "read", startIn });
    if (selected) useResourceFolder(selected);
    return selected;
}

export async function requestExperimentFolder(file) {
    // A file handle alone gives no access to its parent. Save As may also have
    // moved the experiment out of the previously selected directory.
    if (directory && (await directory.resolve(file))?.length === 1) {
        const permission = await directory.requestPermission({ mode: "readwrite" });
        if (permission !== "granted") throw new Error("Allow writing to the experiment folder to run the experiment.");
        return directory;
    }
    return selectResourceFolder({ mode: "readwrite", startIn: file });
}

export async function readResource(path, destination) {
    const handle = resources.get(path.replaceAll("\\", "/").replace(/^\.\//, ""));
    if (!handle) throw new Error(`Select the experiment folder to read ${path}.`);
    if (destination && handle.kind === "file" && !await destination.isSameEntry(handle)) {
        throw new Error(`A different file already exists at ${path}. Choose the project's file or rename the resource.`);
    }
    return getFile(handle);
}

export async function conditionResource(path) {
    const file = await readResource(path);
    const bytes = new Uint8Array(await file.arrayBuffer());
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return { path, base64: btoa(binary) };
}

// PsychoPy reads conditions during compilation. Media files only need to
// exist for getResourceFiles(), so avoid copying their bytes into WASM.
export async function collectExperimentResources() {
    const result = [];
    for (const path of resources.keys()) {
        if (/\.(csv|tsv|xlsx?|json)$/i.test(path)) {
            result.push(await conditionResource(path));
        } else {
            result.push({ path });
        }
    }
    return result;
}
