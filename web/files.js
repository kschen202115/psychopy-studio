// Native pickers return handles. The input fallback returns read-only File objects.
function inputFiles(types, multiple, directory = false) {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = multiple;
    input.webkitdirectory = directory;
    input.accept = types.flatMap(type => Object.values(type.accept).flat()).join(",");
    return new Promise(resolve => {
        input.onchange = () => resolve(Array.from(input.files));
        input.oncancel = () => resolve([]);
        input.click();
    });
}

async function openDialog({ types, multiple }) {
    if (!window.showOpenFilePicker) return inputFiles(types, multiple);
    try {
        return await window.showOpenFilePicker({ types, multiple });
    } catch (error) {
        if (error.name === "AbortError") return [];
        throw error;
    }
}

async function saveDialog({ types, suggestedName, startIn }) {
    if (!window.showSaveFilePicker) return { name: suggestedName };
    try {
        return await window.showSaveFilePicker({ types, suggestedName, startIn });
    } catch (error) {
        if (error.name !== "AbortError") throw error;
    }
}

export async function getFile(handle) {
    return handle.getFile ? handle.getFile() : handle;
}

async function load(file) {
    return (await getFile(file.handle)).text();
}

export function download(name, content) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

async function save(file, content) {
    if (!file.handle?.createWritable) {
        download(file.name, content);
        return;
    }
    const writable = await file.handle.createWritable();
    try {
        await writable.write(content);
        await writable.close();
    } catch (error) {
        await writable.abort().catch(() => {});
        throw error;
    }
}

export const files = { openDialog, saveDialog, load, save };

// A file picker never grants access to siblings of a .psyexp. Ask for the
// resource folder explicitly and keep nested paths relative to that folder.
export async function collectFolder(folder, entries, prefix = "") {
    for await (const handle of folder.values()) {
        if (handle.name.startsWith(".")) continue;
        const name = prefix + handle.name;
        if (handle.kind === "directory") {
            await collectFolder(handle, entries, name + "/");
        } else {
            entries.set(name, handle);
        }
    }
}

export async function pickFolder(options = {}) {
    const entries = new Map();
    let folder;
    if (window.showDirectoryPicker) {
        try {
            folder = await window.showDirectoryPicker(options);
            if (options.startIn && (await folder.resolve(options.startIn))?.length !== 1) {
                throw new Error(`Select the folder containing ${options.startIn.name}.`);
            }
            await collectFolder(folder, entries);
        } catch (error) {
            if (error.name !== "AbortError") throw error;
            return;
        }
    } else {
        const selected = await inputFiles([], true, true);
        if (!selected.length) return;
        for (const file of selected) {
            entries.set(file.webkitRelativePath.split("/").slice(1).join("/"), file);
        }
    }
    return { folder, entries };
}
