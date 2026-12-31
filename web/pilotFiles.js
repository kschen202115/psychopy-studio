import { files } from "./files.js";
import { readResource, rememberResource } from "./resources.js";
import { loadPsychoJSLib } from "./psychojsLib.js";

// Only descend through child handles. Never accept absolute or parent paths
// from a condition table, a script or a compiler manifest.
async function outputFile(folder, path, create = false) {
    const parts = path.split("/");
    if (parts.some(part => !part || part === "." || part === ".." || /[\\:\0]/.test(part))) {
        throw new Error(`Invalid experiment file path: ${path}`);
    }
    const name = parts.pop();
    try {
        for (const part of parts) folder = await folder.getDirectoryHandle(part, { create });
        return await folder.getFileHandle(name, { create });
    } catch (error) {
        if (!create && error.name === "NotFoundError") return;
        throw error;
    }
}

function scripts(stem, result) {
    const output = new Map();
    const html = new DOMParser().parseFromString(result.html, "text/html");
    // The experiment name in Settings can differ from the filename after Save As.
    html.querySelector('script[type="module"]').setAttribute("src", `./${encodeURIComponent(stem)}.js`);
    output.set(`${stem}.js`, result.script);
    const legacy = html.querySelector('script[nomodule]:not([src^="./lib/"])');
    if (result.legacyScript) {
        const name = `${stem}-legacy-browsers.js`;
        legacy?.setAttribute("src", "./" + encodeURIComponent(name));
        output.set(name, result.legacyScript);
    } else {
        legacy?.remove();
    }
    output.set("index.html", "<!doctype html>\n" + html.documentElement.outerHTML);
    return output;
}

// Only replace a previous output silently if it still contains our last write.
const previousOutputs = new WeakMap();

export async function preparePilotFiles(folder, stem, result, tab) {
    if (!result.html) throw new Error("The compiler did not produce index.html.");
    const output = scripts(stem, result);
    const previous = previousOutputs.get(folder) ?? new Map();
    const conflicts = [];
    const pending = new Map();
    const pilot = new Map();

    for (const { rel } of result.requiredResources) {
        if (pilot.has(rel)) continue;
        if (output.has(rel)) throw new Error(`Resource conflicts with a generated file: ${rel}`);
        const destination = folder && await outputFile(folder, rel);
        const resource = await readResource(rel, destination);
        pilot.set(rel, resource);
        // Existing media and conditions stay in place. Copy a file picked
        // outside the project only if its relative path is missing.
        if (folder && !destination) pending.set(rel, resource);
    }
    const library = await loadPsychoJSLib(folder, result.html, result.script);
    for (const [path, file] of library) {
        pilot.set(path, file);
        if (folder && !(file instanceof File)) pending.set(path, file);
    }
    for (const [path, text] of output) {
        pilot.set(path, new Blob([text]));
        if (!folder) continue;
        const handle = await outputFile(folder, path);
        if (handle) {
            const existing = await (await handle.getFile()).text();
            if (existing === text) continue;
            if (existing && existing !== previous.get(path)) conflicts.push(path);
        }
        pending.set(path, text);
    }
    if (tab.closed) return;
    if (conflicts.length && !tab.confirm(`Replace these files in "${folder.name}"?\n\n${conflicts.join("\n")}`)) return;

    // Publish index.html last, once all the files it references are ready.
    for (const [path, content] of pending) {
        const handle = await outputFile(folder, path, true);
        await files.save({ handle }, content);
        if (content instanceof File) await rememberResource({ name: path, handle });
    }
    if (folder) previousOutputs.set(folder, output);
    return pilot;
}
