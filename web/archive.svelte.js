import capture from "./resultCapture.js?raw";
import { files } from "./files.js";
import { workspace } from "./workspace.svelte.js";

// A folder choice belongs to one open experiment, not every session in this tab.
const destinations = new WeakMap();

export function archiveFor(experiment) {
    if (!destinations.has(experiment)) {
        const state = $state({ folder: undefined, status: "" });
        destinations.set(experiment, state);
    }
    return destinations.get(experiment);
}

export function shareArchive(source, copy) {
    destinations.set(copy, archiveFor(source));
}

async function saveResult(folder, name, blob) {
    if (!(blob instanceof Blob) || !blob.size) throw new Error("No CSV data received.");
    try {
        await folder.getFileHandle(name);
        throw new Error("A result file with that name already exists.");
    } catch (error) {
        if (error.name !== "NotFoundError") throw error;
    }
    const handle = await folder.getFileHandle(name, { create: true });
    if ((await handle.getFile()).size) throw new Error("Result file already exists.");
    await files.save({ handle }, blob);
}

export async function captureResult(experiment, manifest, url, pilot) {
    const state = archiveFor(experiment);
    const folder = state.folder;
    if (!folder) return () => {};
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const stem = experiment.file.stem.replace(/[^\p{L}\p{N}_-]/gu, "_").slice(0, 48);
    const name = `${stem}_${pilot ? "pilot" : "run"}_${stamp}_${crypto.randomUUID()}.csv`;
    const html = await manifest.get("index.html").text();
    // Modify the served copy only, after the standalone export has been written.
    manifest.set("index.html", new Blob([html.replace("</head>", () => `<script>${capture}</script></head>`)]));
    const channel = new BroadcastChannel("studio-csv-" + url.pathname);
    state.status = "Waiting for the experiment CSV…";
    let received = false;
    channel.onmessage = async event => {
        received = true;
        channel.close();
        try {
            await saveResult(folder, name, event.data);
            state.status = `Saved ${folder.name}/${name}`;
        } catch (error) {
            state.status = `Archive failed. Check browser downloads. ${error.message}`;
            workspace.notice = state.status;
        }
    };
    return () => {
        channel.close();
        if (!received) state.status = "No CSV archived for this session. Check browser downloads.";
    };
}
