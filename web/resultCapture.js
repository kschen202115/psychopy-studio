// Added only to an in-memory session with archiving enabled. PsychoJS still
// performs its normal browser download. Never pass a directory to this page.
document.addEventListener("click", async event => {
    const link = event.target;
    if (!(link instanceof HTMLAnchorElement) || !link.href.startsWith("blob:") ||
        !/\.csv$/i.test(link.download)) return;
    const channel = new BroadcastChannel("studio-csv-" + location.pathname);
    try {
        const response = await fetch(link.href);
        channel.postMessage(await response.blob());
    } catch {
        channel.postMessage(null);
    } finally {
        channel.close();
    }
}, true);
