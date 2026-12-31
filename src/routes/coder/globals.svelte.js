import { Script } from "$lib/experiment/script.svelte"
import { openIn } from "$lib/utils/views.svelte"
import { electron, python } from "$lib/globals.svelte"
import { parsePath, mime } from "$lib/utils/files"

export let current = $state({
    pages: [
        new Script({
            file: undefined,
            parent: undefined,
            name: "untitled.py",
            stem: "untitled",
            ext: ".py"
        })
    ],
    tab: 0,
    shelltab: "stdout",
    navigationtab: "outline",
    directory: undefined,
    openFile: async file => {
        if (typeof file === "string") {
            file = parsePath(file)
        }
        // open in other frame if relevant
        if (file.ext === ".psyexp") {
            openIn(file.file, "builder")
            return
        }
        if (file.ext === ".psyrun") {
            openIn(file.file, "runner")
            return
        }
        // convert psydat
        if (python && file.ext === ".psydat") {
            let fileCSV = await python.liaison.send("app", {
                command: "run",
                args: [
                    "psychopy.tools.filetools:psydat2csv",
                    file.file
                ]
            })
            // open new path
            file = parsePath(fileCSV)
        }
        // open non-text files via system
        let mimeType = mime.getType(file.name) || "unknown"
        if (!(
            mimeType.startsWith("text") ||
            [
                "application/json", 
                "application/xml",
                "application/javascript"
            ].includes(mimeType)
        )) {
            electron?.files.openExternal(file.file)
            return
        }
        // Two browser files with the same name can belong to different folders.
        if (!electron) {
            for (const [index, page] of current.pages.entries()) {
                if (page.file.handle?.kind === "file" && file.handle?.kind === "file" &&
                    await page.file.handle.isSameEntry(file.handle)) {
                    current.tab = index
                    return
                }
            }
            const script = new Script(file)
            await script.fromFile(file)
            current.pages.push(script)
            current.tab = current.pages.length - 1
            return
        }
        // if file not already open, open it
        if (!current.pages.some(
            item => item.file.file === file.file
        )) {
            current.pages.push(
                new Script(file)
            )
        }
        // focus
        current.tab = current.pages.findIndex(item => item.file.file === file.file)
        // load content from file
        await current.pages[current.tab].fromFile(file)
    },
    tip: {
        shown: false
    }
})