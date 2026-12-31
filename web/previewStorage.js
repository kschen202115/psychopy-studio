// Match preview-sw.js and reuse the PsychoJS cache from earlier versions.
const DB_NAME = "PsychoPyWebFS";
const STORE_NAME = "files";

function requireIndexedDB() {
    if (typeof indexedDB === "undefined") {
        throw new Error("Browser preview requires IndexedDB.");
    }
    return indexedDB;
}

function normalizeKey(file) {
    file = String(file || "").replaceAll("\\", "/").trim();
    return file.split("/").filter(part => part && part !== "." && part !== "..").join("/");
}

async function openPreviewDB() {
    const idb = requireIndexedDB();
    return await new Promise((resolve, reject) => {
        const request = idb.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
            if (!request.result.objectStoreNames.contains(STORE_NAME)) {
                request.result.createObjectStore(STORE_NAME);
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
        tx.onabort = () => reject(tx.error || new Error("Preview storage transaction was aborted."));
    });
}

export async function writePreviewFile(file, content) {
    const key = normalizeKey(file);
    if (!key) throw new Error("Cannot write preview content without a file path.");
    const db = await openPreviewDB();
    try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(content, key);
        await waitForTransaction(tx);
        return key;
    } finally {
        db.close?.();
    }
}

export async function readPreviewFile(file) {
    const key = normalizeKey(file);
    if (!key) throw new Error("Cannot read preview content without a file path.");
    const db = await openPreviewDB();
    try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const request = tx.objectStore(STORE_NAME).get(key);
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
export async function clearPreview(folder) {
    if (!folder.startsWith("previews/")) throw new Error("Invalid preview folder.");
    const db = await openPreviewDB();
    try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const range = IDBKeyRange.bound(folder + "/", folder + "/\uffff");
        tx.objectStore(STORE_NAME).delete(range);
        await waitForTransaction(tx);
    } finally {
        db.close();
    }
}
