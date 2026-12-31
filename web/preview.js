import { base } from "$app/paths";
import { compile } from "./python.js";
import { readResource } from "./resources.js";
import { ensurePsychoJSLib } from "./psychojsLib.js";
import { clearPreview, writePreviewFile } from "./previewStorage.js";

async function preparePreview(root, folder, experiment) {
    if (!navigator.serviceWorker) {
        throw new Error("Browser preview requires HTTPS or localhost and service worker support.");
    }
    const registration = await navigator.serviceWorker.register(new URL("preview-sw.js", root));
    // During an upgrade, serviceWorker.ready can still refer to the previous worker.
    const worker = registration.installing ?? registration.waiting ?? registration.active;
    while (worker && worker.state !== "activated" && worker.state !== "redundant") {
        await new Promise(resolve => worker.addEventListener("statechange", resolve, { once: true }));
    }
    if (worker?.state !== "activated") throw new Error("Could not activate the preview service worker.");
    const result = await compile(experiment, "PsychoJS");
    if (!result.html) throw new Error("The compiler did not produce index.html.");
    await ensurePsychoJSLib(result.html, result.script);
    for (const { rel } of result.requiredResources) {
        await writePreviewFile(`${folder}/${rel}`, await readResource(rel));
    }
    await writePreviewFile(`${folder}/experiment.js`, result.script);
    if (result.legacyScript) {
        await writePreviewFile(`${folder}/experiment-legacy-browsers.js`, result.legacyScript);
    }
    // PsychoPy names these links after expName, which can differ from the
    // output file (e.g. after Save As). Keep the URLs local to this pilot.
    const html = new DOMParser().parseFromString(result.html, "text/html");
    const icon = html.createElement("link");
    icon.rel = "icon";
    icon.href = new URL("branding/favicon.svg", root).href;
    html.head.append(icon);
    html.querySelector('script[type="module"]').setAttribute("src", "./experiment.js");
    const legacy = html.querySelector('script[nomodule]:not([src^="./lib/"])');
    legacy?.setAttribute("src", "./experiment-legacy-browsers.js");
    await writePreviewFile(`${folder}/index.html`, "<!doctype html>\n" + html.documentElement.outerHTML);
}

// Open during the click, before awaiting the compiler or network. Each pilot
// has a separate URL, even if two experiments have the same filename.
export async function preview(experiment) {
    const root = new URL(`${base}/`, document.baseURI);
    const id = crypto.randomUUID();
    const folder = `previews/${id}`;
    const tab = window.open("about:blank", "_blank");
    if (!tab) throw new Error("Allow pop-ups to preview this experiment.");
    tab.opener = null;
    tab.document.title = experiment.file.name;
    tab.document.body.textContent = "Preparing experiment preview…";
    try {
        await preparePreview(root, folder, experiment);
        if (tab.closed) return await clearPreview(folder);
        tab.location.replace(new URL(`preview/${id}/index.html?__pilotToken=local`, root));
        const timer = setInterval(() => {
            if (tab.closed) {
                clearInterval(timer);
                clearPreview(folder).catch(console.error);
            }
        }, 2000);
    } catch (error) {
        tab.close();
        await clearPreview(folder).catch(console.error);
        throw error;
    }
}
