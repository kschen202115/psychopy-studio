import { base } from "$app/paths";

const viewPath = view => `${base}/${view}/`;
const isView = (tab, view) => tab?.location.pathname.replace(/\/?$/, "/") === viewPath(view);

// Reuse a related Runner tab without navigating it and discarding its list.
// A Builder opened from Runner always gets its own tab to protect edits.
export function openStudioView(view) {
    const path = viewPath(view);
    const tab = window.open("", view === "runner" ? `studio:${path}` : "_blank");
    if (!tab) throw new Error("Allow pop-ups to open PsychoPy Studio tabs.");
    if (tab.location.href === "about:blank") tab.location.replace(path);
    else if (!isView(tab, view)) throw new Error("The Runner tab has navigated away. Close it and try again.");
    tab.focus();
    return tab;
}

// A new tab may still be loading Svelte. Exchange a private port before sending
// handles, never broadcast them or put file data in a URL.
export function sendExperiment(view, file, resources) {
    const tab = openStudioView(view);
    return new Promise((resolve, reject) => {
        const id = crypto.randomUUID();
        function finish(error) {
            clearInterval(timer);
            clearTimeout(timeout);
            window.removeEventListener("message", ready);
            if (error) reject(error);
            else resolve();
        }
        function ready(event) {
            if (event.source !== tab || event.origin !== location.origin ||
                event.data?.id !== id || !event.ports[0]) return;
            try {
                if (!isView(tab, view)) throw new Error("Unexpected Studio tab.");
                event.ports[0].postMessage({ file, resources });
                event.ports[0].close();
                finish();
            } catch (error) {
                finish(error);
            }
        }
        function connect() {
            if (tab.closed) return finish(new Error("Studio tab closed before the experiment was sent."));
            tab.postMessage({ type: "studio-open", id }, location.origin);
        }
        const timer = setInterval(connect, 150);
        const timeout = setTimeout(() => finish(new Error("Studio tab did not respond.")), 15000);
        window.addEventListener("message", ready);
        connect();
    });
}

export function receiveExperiments(from, receive) {
    if (isView(window, "runner")) window.name = `studio:${viewPath("runner")}`;
    function connect(event) {
        if (event.origin !== location.origin || event.data?.type !== "studio-open" ||
            ![from].flat().some(view => isView(event.source, view))) return;
        const { port1, port2 } = new MessageChannel();
        port1.onmessage = ({ data }) => {
            port1.close();
            receive(data.file, data.resources);
        };
        event.source.postMessage({ id: event.data.id }, location.origin, [port2]);
    }
    window.addEventListener("message", connect);
    return () => window.removeEventListener("message", connect);
}
