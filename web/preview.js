import { captureResult } from "./archive.svelte.js";
import { base } from "$app/paths";
import { compile } from "./python.js";
import { preparePilotFiles } from "./pilotFiles.js";

// Keep only the files declared for each live pilot. Never send a directory
// handle to the experiment or give it access to other files in the project.
const pilots = new Map();

function servePilotFile(event) {
    const { type, id, path } = event.data ?? {};
    if (type === "pilot-file") event.ports[0].postMessage(pilots.get(id)?.get(path));
}

async function connectWorker(root) {
    const service = navigator.serviceWorker;
    const registration = await service.register(new URL("preview-sw.js", root));
    const worker = registration.installing ?? registration.waiting ?? registration.active;
    while (worker && worker.state !== "activated" && worker.state !== "redundant") {
        await new Promise(resolve => worker.addEventListener("statechange", resolve, { once: true }));
    }
    if (worker?.state !== "activated") throw new Error("Could not activate the preview service worker.");
    service.addEventListener("message", servePilotFile);
    // Include the Builder client ID in the URL so a restarted service worker
    // can reconnect to the right tab without storing handles or experiment data.
    const { port1, port2 } = new MessageChannel();
    try {
        return await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error("Reload Builder to update the preview service worker.")), 5000);
            port1.onmessage = event => {
                clearTimeout(timer);
                resolve(event.data);
            };
            worker.postMessage({ type: "pilot-client" }, [port2]);
        });
    } finally {
        port1.close();
    }
}

export async function preview(experiment, folder) {
    if (!navigator.serviceWorker) {
        throw new Error("Browser preview requires HTTPS or localhost and service worker support.");
    }
    // Open after native pickers, before awaiting compilation and network I/O.
    const file = experiment.file;
    const pilot = experiment.pilotMode;
    const root = new URL(`${base}/`, document.baseURI);
    const tab = window.open("about:blank", "_blank");
    if (!tab) throw new Error("Allow pop-ups and try running the experiment again.");
    tab.opener = null;
    tab.document.title = file.name;
    tab.document.body.textContent = "Preparing experiment…";
    try {
        const client = await connectWorker(root);
        const id = `${client}~${crypto.randomUUID()}`;
        const result = await compile(experiment, "PsychoJS");
        const files = await preparePilotFiles(folder, file.stem, result, tab);
        if (!files || tab.closed) return tab.close();
        const url = new URL(`preview/${id}/index.html`, root);
        if (pilot) url.searchParams.set("__pilotToken", "local");
        const stopCapture = await captureResult(experiment, files, url, pilot);
        pilots.set(id, files);
        tab.location.replace(url);
        const timer = setInterval(() => {
            if (tab.closed) {
                clearInterval(timer);
                stopCapture();
                pilots.delete(id);
            }
        }, 1000);
        return true;
    } catch (error) {
        tab.close();
        throw error;
    }
}
