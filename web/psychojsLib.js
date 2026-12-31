// Official PsychoJS library host, as used by psychopy.tools.servertools:getPsychoJS
export const PSYCHOJS_LIB_HOST = "https://lib.pavlovia.org";
// Same extension list as official getPsychoJS, minus source maps (kept out of
// browser storage for size; the experiment runs without them)
export const PSYCHOJS_LIB_EXTENSIONS = ["css", "js", "iife.js", "js.LEGAL.txt"];

/**
 * Read the PsychoJS version out of officially compiled outputs (index.html or
 * the generated experiment JS), e.g. `./lib/psychojs-2026.2.0.js`.
 */
export function parsePsychoJSVersion(...sources) {
    for (const source of sources) {
        const match = String(source || "").match(/\.\/lib\/psychojs-([0-9A-Za-z.\-]+?)\.(?:iife\.)?js/);
        if (match) {
            return match[1];
        }
    }
    return undefined;
}

// Reuse the version installed alongside the experiment, even when offline.
export async function loadPsychoJSLib(folder, ...compiledSources) {
    const version = parsePsychoJSVersion(...compiledSources);
    if (!version) {
        throw new Error("Could not detect the PsychoJS version from the official compiler outputs.");
    }
    const library = new Map();
    await Promise.all(PSYCHOJS_LIB_EXTENSIONS.map(async ext => {
        const name = `psychojs-${version}.${ext}`;
        const key = `lib/${name}`;
        if (folder) {
            try {
                const lib = await folder.getDirectoryHandle("lib");
                const file = await (await lib.getFileHandle(name)).getFile();
                if (file.size) return library.set(key, file);
            } catch (error) {
                if (error.name !== "NotFoundError") throw error;
            }
        }
        const resp = await fetch(`${PSYCHOJS_LIB_HOST}/${name}`, { cache: "force-cache" });
        if (!resp.ok) {
            if (ext === "js.LEGAL.txt") return;
            throw new Error(`Failed to download ${name} (HTTP ${resp.status}).`);
        }
        library.set(key, await resp.blob());
    }));
    return library;
}
