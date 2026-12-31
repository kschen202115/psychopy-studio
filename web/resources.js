import { SvelteMap } from "svelte/reactivity";
import { getFile, pickFolder } from "./files.js";

// File handles stay in the current Builder tab. Only relative names go in XML.
const resources = new SvelteMap();
let directory;

export function resetResources() {
    directory = undefined;
    resources.clear();
}

export async function rememberResource(file) {
    const parts = directory && file.handle.kind === "file" ? await directory.resolve(file.handle) : null;
    const path = parts ? parts.join("/") : file.name;
    resources.set(path, file.handle);
    return path;
}

export async function selectResourceFolder() {
    const selected = await pickFolder();
    if (!selected) return;
    const { folder, entries } = selected;
    directory = folder;
    resources.clear();
    for (const [path, handle] of entries) {
        if (path.split("/").some(part => part.startsWith("."))) continue;
        if (/\.(psyexp|psyrun|zip|html|js|py)$/i.test(path)) continue;
        resources.set(path, handle);
    }
}

export async function readResource(path) {
    const handle = resources.get(path.replaceAll("\\", "/").replace(/^\.\//, ""));
    if (!handle) throw new Error(`Select the experiment folder to read ${path}.`);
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
