import { projectFiles } from "./resources.js";
import { files, getFile } from "./files.js";

export const workspace = $state({
    preferences: false,
    project: undefined,
    readme: undefined,
    archive: false,
    about: false,
    report: false,
    notice: "",
    zoom: 100
});

export function reportError(error) {
    if (error.name !== "AbortError") workspace.notice = error.message || String(error);
}

export async function showFiles(handle, choose = false) {
    try {
        const project = await projectFiles(handle, choose);
        if (project) workspace.project = project;
    } catch (error) {
        reportError(error);
    }
}

const isReadme = name => /^readme\.(md|txt)$/i.test(name);

export async function showReadme(handle) {
    try {
        const project = await projectFiles(handle);
        if (!project) return;
        const names = [...project.entries.keys()].filter(isReadme);
        if (names.length > 1) {
            workspace.project = project;
            workspace.notice = "Multiple README files found. Choose the one to open.";
            return;
        }
        await readDocument(project, names[0] ?? "README.md");
    } catch (error) {
        reportError(error);
    }
}

export async function readDocument(project, name) {
    const handle = project.entries.get(name);
    const text = handle ? await (await getFile(handle)).text() : "";
    workspace.readme = { name, handle, folder: project.folder, text, original: text };
}

// Recheck both the directory entry and its contents just before writing.
// Opening or cancelling the dialog must never create an empty file.
export async function saveReadme(doc) {
    const { folder, name, original, text } = doc;
    if (!folder) throw new Error("This folder is read-only. Download a copy instead.");
    if (await folder.requestPermission({ mode: "readwrite" }) !== "granted") {
        throw new Error("Write access denied. Your changes are still available to download.");
    }
    if (!doc.handle) {
        for await (const entry of folder.keys()) {
            if (isReadme(entry)) throw new Error("A README now exists. Reopen it before editing.");
        }
    }
    const handle = await folder.getFileHandle(name, { create: !doc.handle });
    if ((doc.handle && !await handle.isSameEntry(doc.handle)) || (await (await handle.getFile()).text()) !== original) {
        throw new Error("The file has changed on disk. Download your edits or reopen the file.");
    }
    doc.handle = handle;
    await files.save({ handle }, text);
    doc.original = text;
    if (workspace.project?.folder === folder) workspace.project.entries.set(name, handle);
}

export function changeZoom(delta) {
    workspace.zoom = delta ? Math.min(150, Math.max(70, workspace.zoom + delta)) : 100;
    document.documentElement.style.zoom = workspace.zoom / 100;
}

// Monaco keeps a selection even after the ribbon takes focus. Other fields
// use their own selection range and input event so Svelte bindings stay in sync.
let lastField;
export function rememberField(event) {
    const field = event.target;
    if ((field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) &&
        field.selectionStart != null && field.type !== "password" && !field.closest(".monaco-editor")) {
        lastField = field;
    }
}

export async function editClipboard(action, page) {
    const editor = page?.editor;
    const field = lastField?.isConnected ? lastField : undefined;
    const model = editor?.getModel();
    const range = editor?.getSelection();
    const selection = model ? model.getValueInRange(range) : field ?
        field.value.slice(field.selectionStart, field.selectionEnd) : window.getSelection()?.toString();
    const shortcut = { cut: "X", copy: "C", paste: "V" }[action];
    const hint = `Select text in an editor and use Ctrl/Cmd+${shortcut}.`;
    if ((action !== "paste" && !selection) ||
        (action !== "copy" && (!model && (!field || field.disabled || field.readOnly)))) {
        workspace.notice = hint;
        return;
    }
    const before = model ? model.getVersionId() : field?.value;
    const start = field?.selectionStart, end = field?.selectionEnd;
    try {
        let text = "";
        if (action === "paste") text = await navigator.clipboard.readText();
        else await navigator.clipboard.writeText(selection);
        if (action === "copy" || (action === "paste" && !text)) return;
        if (model) {
            if (model !== editor.getModel() || model.getVersionId() !== before) return;
            editor.pushUndoStop();
            editor.executeEdits("studio", [{ range, text, forceMoveMarkers: true }]);
            editor.pushUndoStop();
            editor.focus();
        } else if (field.isConnected && field.value === before) {
            field.setRangeText(text, start, end, "end");
            field.dispatchEvent(new Event("input", { bubbles: true }));
            field.focus();
        }
    } catch {
        workspace.notice = "Clipboard access unavailable. " + hint;
    }
}
