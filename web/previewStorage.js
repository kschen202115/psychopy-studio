export const WEBFS_ROOT = "/webfs";
export const WEBFS_DB = "PsychoPyWebFS";
export const WEBFS_STORE = "files";

function requireIndexedDB() {
    if (typeof indexedDB === "undefined") {
        throw new Error("PsychoPy WebFS requires IndexedDB, but IndexedDB is not available in this context.");
    }
    return indexedDB;
}

export function normalizeWebPath(file="") {
    file = String(file || "").replaceAll("\\", "/").trim();
    try {
        if (/^https?:\/\//i.test(file) && typeof URL !== "undefined") {
            file = new URL(file).pathname;
        }
    } catch {}
    if (file === WEBFS_ROOT) file = "";
    if (file.startsWith(WEBFS_ROOT + "/")) file = file.slice(WEBFS_ROOT.length + 1);
    if (file.startsWith("/")) file = file.slice(1);
    return file.split("/").filter(part => part && part !== "." && part !== "..").join("/");
}

async function openWebFS() {
    const idb = requireIndexedDB();
    return await new Promise((resolve, reject) => {
        const request = idb.open(WEBFS_DB, 1);
        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(WEBFS_STORE)) {
                request.result.createObjectStore(WEBFS_STORE);
            }
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

function waitForTransaction(tx) {
    return new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error || new Error("WebFS transaction was aborted."));
    });
}

export async function writeWebFS(file, content) {
    const key = normalizeWebPath(file);
    if (!key) throw new Error("Cannot write WebFS content without a file path.");
    const db = await openWebFS();
    try {
        const tx = db.transaction(WEBFS_STORE, "readwrite");
        tx.objectStore(WEBFS_STORE).put(content, key);
        await waitForTransaction(tx);
        return key;
    } finally {
        db.close?.();
    }
}

export async function readWebFS(file) {
    const key = normalizeWebPath(file);
    if (!key) throw new Error("Cannot read WebFS content without a file path.");
    const db = await openWebFS();
    try {
        const tx = db.transaction(WEBFS_STORE, "readonly");
        const request = tx.objectStore(WEBFS_STORE).get(key);
        return await new Promise((resolve, reject) => {
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    } finally {
        db.close?.();
    }
}

// Delete one pilot in a single transaction. Restrict the range so this
// cannot clear cached libraries or files saved by older Studio versions.
export async function clearWebFS(folder) {
    if (!folder.startsWith("previews/")) throw new Error("Invalid preview folder.");
    const db = await openWebFS();
    try {
        const tx = db.transaction(WEBFS_STORE, "readwrite");
        const range = IDBKeyRange.bound(folder + "/", folder + "/\uffff");
        tx.objectStore(WEBFS_STORE).delete(range);
        await waitForTransaction(tx);
    } finally {
        db.close();
    }
}
