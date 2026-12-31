import { electron, python } from '$lib/globals.svelte.js';
import { current } from './globals.svelte.js';
import { dialogsOpen } from "$lib/ui/dialog";
import path from "path-browserify";
import { newWindow, openIn, showDevTools, focusNextPanel, showBuilder, showCoder, showRunner } from "$lib/utils/views.svelte"
import { browseFileOpen, browseFileSave, parsePath } from "$lib/utils/files.js";
import { Experiment, Routine, StandaloneRoutine, Component, HasParams } from "$lib/experiment"
import { showFiles, showReadme as webReadme } from "$web/workspace.svelte.js";
import { sendExperiment } from "$web/windows.js";
import { captureResources, restoreResources } from "$web/resources.js";
import { electron as web } from "$web/preload.js";
import { prefs } from "$lib/preferences.svelte";
import { translate } from "$lib/translation";
import { Callback } from "$lib/utils/shortcuts";
import { resetPrefs, openUserFolder, reinstallPython, restartPython, gotoHomepage, gotoDocumentation, gotoForum } from "$lib/utils/callbacks.js"


/**
 * Whether each save prompt (shown before an action which would discard unsaved changes) is shown,
 * keyed by the action it precedes.
 */
export const prompts = $state({
    NEW: false,
    OPEN: false
});

/* File */

export function file_new() {
    newWindow("builder")
}

export async function file_open() {
    // open file browser
    let file = await browseFileOpen(
        [
            { description: translate("PsychoPy Experiments"), accept: {"application/xml": [".psyexp"]} }
        ],
        current.experiment.file?.parent || ""
    )
    // abort if no file
    if (file === undefined) {
        return
    }
    // open
    await openFile(file)
}

async function openFile(file, resources) {
    // construct an Experiment object from the file
    if (electron) {
        await current.experiment.fromFile(file)
    } else {
        // Preserve the active experiment and its handles if the new XML fails to load.
        const next = new Experiment()
        await next.fromFile(file)
        current.experiment = next
        restoreResources(resources)
    }
    // choose current routine
    current.tab = current.experiment.routines[0]?.id
    // mark as no longer modified
    current.experiment.history.clear()
    // show readme if there is one
    let readme = await findReadme()
    if (readme) {
        current.readme.script.fromFile(readme)
        if (prefs.params['alwaysShowReadme'].val) {
            current.readme.shown = true
        }
    }

    console.log(`Loaded experiment '${current.experiment.file.name}':`, current.experiment);
}


async function revealFolder() {
    if (electron && current.experiment.file) {
        electron.files.showItemInFolder(current.experiment.file.file)
    }
}


let saving = $state(false)

export async function file_save(saveAs=false) {
    const exp = current.experiment
    if (exp.loading || saving) return
    saving = true
    try {
        let file = exp.file
        if (saveAs || !file.file) {
            file = await browseFileSave(
                [{ description: translate("PsychoPy Experiments"), accept: { "application/xml": [".psyexp"] } }],
                exp.file.file || exp.file.name || "untitled.psyexp"
            )
            if (!file) return
        }
        const lastEdit = exp.history.past.at(-1)
        await exp.toFile(file)
        exp.file = file
        // A write can finish after another edit. Only mark the saved state clean.
        if (exp.history.past.at(-1) === lastEdit) exp.history.clear()
        if (electron && exp.settings.params.exportHTML?.val === "on Save") {
            await exp.writeScript("PsychoJS")
        }
        return file
    } finally {
        saving = false
    }
}

export function file_save_as() {
    return file_save(true)
}

function close() {
    window.close()
}

function quit() {
    if (electron) {
        electron.quit()
    }
}

/* Edit */
function undo() {
    // undo last action in experiment history
    current.experiment.history.undo();
}

function redo() {
    // redo first action in experiment future
    current.experiment.history.redo();
}

/* Experiment */

async function findReadme() {
    if (electron && current.experiment.file?.parent) {
        // iterate through siblings in folder
        for (let sibling of await electron.files.scandir(current.experiment.file.parent)) {
            // if it's a readme file...
            if (["readme.md", "readme.txt"].includes(sibling.toLowerCase())) {
                // ...return it
                return parsePath(path.join(current.experiment.file.parent, sibling))
                
            }
        }
    }
}

async function showReadme() {
    if (!electron) return webReadme(current.experiment.file.handle)
    // find readme file
    let readme = await findReadme()
    // if there is one, load it
    if (readme) {
        current.readme.script.fromFile(readme)
    } else if (current.experiment.file?.parent) {
        // if we have a folder but no readme, make a readme
        current.readme.script.file = parsePath(path.join(current.experiment.file.parent, "readme.md"))
        current.readme.script.content = ""
        current.readme.script.toFile(current.readme.script.file)
    } else {
        // otherwise, clear
        current.readme.script.file = parsePath("readme.md")
        current.readme.script.content = ""
    }
    // show the readme dlg
    current.readme.shown = true
}

function copyRoutine(routine=undefined) {
    // use current routine if none given
    if (!routine) {
        routine = current.routine
    }
    // store JSON representation in clipboard
    current.clipboard.set(routine.toJSON())
}

async function pasteRoutine() {
    let clipboard = await current.clipboard.get()
    // abort if nothing is in the clipboard
    if (!clipboard) {
        return
    }
    // create element from clipboard
    let element
    if (clipboard.tag === "Routine") {
        element = new Routine()
    } else {
        element = new StandaloneRoutine(clipboard.tag)
    }
    element.fromJSON(clipboard)
    // it's a copy, so needs its own ids
    element.regenerateIds()
    // if element isn't a Routine, abort
    if (![Routine, HasParams].some(cls => element instanceof cls)) {
        return
    }
    // add to experiment
    current.experiment.addRoutine(element)
    // select
    current.tab = element.id

    return element
}

/**
 * Copy the given Component to the app's (inter-window) clipboard
 * 
 * @param {HasParams} component Component to copy
 */
function copyComponent(component) {
    // store JSON representation in clipboard
    current.clipboard.set(component.toJSON())
}

/**
 * Paste a Component from the (inter-window) clipboard into the given Routine at the given position
 * 
 * @param {Routine} routine Routine to paste into
 * @param {integer} index Index in the Routine to insert the Component
 */
async function pasteComponent(routine, index) {
    let clipboard = await current.clipboard.get()
    // abort if nothing is in the clipboard
    if (!clipboard) {
        return
    }
    // create element from clipboard
    let element = new Component(clipboard.tag)
    element.fromJSON(clipboard)
    // it's a copy, so needs its own id
    element.regenerateIds()
    // make name valid
    let name = current.experiment.resolveNameConflict(element.name)
    // set name
    if (element.params['name']) {
        element.params['name'].val = name
    }
    // add to Routine
    routine.insertComponent(element, index)
}

/* Run */


export async function togglePiloting() {
    // wait for settings
    await current.experiment.ready
    // update history
    current.experiment.history.update(`toggle pilot mode`)
    // toggle pilot mode
    current.experiment.setPilotMode(!current.experiment.pilotMode)
}


async function sendToRunner() {
    const experiment = current.experiment
    if (electron) return openIn(experiment.file.file, "runner")
    let file = { ...experiment.file }
    if (!window.showSaveFilePicker) {
        const xml = new XMLSerializer().serializeToString(experiment.toXML())
        file.snapshotId = experiment.settings.id
        file.handle = new File([xml], file.name, { type: "application/xml" })
    } else if (!file.handle?.createWritable || experiment.history.past.length) {
        if (!await file_save(!file.handle?.createWritable)) return
        if (current.experiment !== experiment || experiment.history.past.length) return
        file = { ...experiment.file }
    }
    return sendExperiment("runner", file, captureResources())
}

async function compileScript(target, focus=true) {
    if (electron && !current.experiment.file.file) {
        const saved = await file_save_as()
        if (!saved) return
    }
    const file = await current.experiment.writeScript(target)
    if (electron && file) openIn(file, "coder", focus)
    return file
}

async function runPython() {
    if (!python) {
        return
    }
    // if no file, save as
    if (current.experiment.file?.file === undefined) {
        await file_save_as()
        // if cancelled save, cancel run
        if (current.experiment.file?.file === undefined) {
            return
        }
    }
    await compileScript("PsychoPy", false)
    // send to runner
    await sendToRunner()
    // mute error popups (errors will be shown in Runner)
    current.errorPopups = false
    // run script
    await current.experiment.runPython(false)
    // re-enable error popups
    current.errorPopups = true

    return true
}

async function stopPython(executable) {
    // cancel running
    await current.experiment.stopPython()
    // re-enable error popups
    current.errorPopups = true
}

async function runJS() {
    if (!python) {
        const experiment = current.experiment
        if (!window.showDirectoryPicker || !window.showSaveFilePicker) return experiment.runJS()
        if (!experiment.file.handle?.createWritable && !(await file_save_as())) return
        // Request the folder before opening a tab or saving edits to an existing file.
        const folder = await web.files.requestExperimentFolder(experiment.file.handle)
        if (!folder || experiment !== current.experiment) return
        if (experiment.history.past.length && !(await file_save())) return
        if (experiment.history.past.length || experiment !== current.experiment) return
        return experiment.runJS(true, folder)
    }
    // if no file, save as
    if (current.experiment.file?.file === undefined) {
        await file_save_as()
        // if cancelled save, cancel run
        if (current.experiment.file?.file === undefined) {
            return
        }
    }
    await compileScript("PsychoJS", false)
    // run
    if (current.experiment.pilotMode) {
        await current.experiment.runJS(false)
    } else {
        await window.open(`https://run.pavlovia.org/${current.project.namespace?.path}/${current.project.path}`)
    }
}


export default {
    // show the save prompt, which calls file_new/file_open once unsaved changes are dealt with
    new: new Callback(() => {
        if (!current.experiment.history.past.length) return file_new()
        prompts.NEW = true
    }, () => saving, "new"),
    open: new Callback(
        () => {
            if (!current.experiment.history.past.length) return file_open()
            prompts.OPEN = true
        },
        () => saving || current.experiment.loading,
        "open"
    ),
    selectFolder: new Callback(web.files.selectResourceFolder, () => Boolean(electron || current.experiment.loading)),
    revealFolder: new Callback(
        revealFolder,
        () => current.experiment.file?.parent === undefined,
        "revealFolder"
    ),
    save: new Callback(
        file_save,
        () => saving || !current.experiment.settings || current.experiment.loading ||
            !current.experiment.valid || (!current.experiment.history.past.length && current.experiment.file.file),
        "save"
    ),
    saveAs: new Callback(
        file_save_as,
        () => saving || !current.experiment.settings || current.experiment.loading || !current.experiment.valid,
        "saveAs"
    ),
    close: new Callback(close, undefined, "close"),
    quit: new Callback(quit, undefined, "quit"),
    undo: new Callback(
        undo,
        // disabled if a dialog is open, so that Electron's native undo is used instead
        () => Object.values(dialogsOpen).some(val => val) || !current.experiment.history.past.length,
        "undo"
    ),
    redo: new Callback(
        redo,
        // disabled if a dialog is open, so that Electron's native redo is used instead
        () => Object.values(dialogsOpen).some(val => val) || !current.experiment.history.future.length,
        "redo"
    ),
    togglePiloting: new Callback(
        togglePiloting,
        () => !current.experiment?.settings,
        "togglePiloting"
    ),
    sendToRunner: new Callback(
        sendToRunner,
        () => !current.experiment.valid || (electron ? !current.experiment.file.file :
            saving || !current.experiment.settings || current.experiment.loading),
        "sendToRunner"
    ),
    compilePython: new Callback(
        () => compileScript("PsychoPy"),
        () => !current.experiment.settings || !current.experiment.valid,
        "compilePython"
    ),
    runPython: new Callback(
        runPython,
        () => !python || !current.experiment.valid,
        "runPython"
    ),
    stopPython: new Callback(stopPython, undefined, "stopPython"),
    compileJS: new Callback(
        () => compileScript("PsychoJS"),
        () => !current.experiment.settings || !current.experiment.valid,
        "compileJS"
    ),
    runJS: new Callback(
        runJS,
        () => !current.experiment.settings || !current.experiment.valid || (electron && !current.experiment.pilotMode && !current.project),
        "runJS"
    ),
    showDevTools: new Callback(showDevTools, undefined, "showDevTools"),
    focusNextPanel: new Callback(focusNextPanel, undefined, "focusNextPanel"),
    openFile: new Callback(openFile),
    pasteRoutine: new Callback(pasteRoutine),
    copyRoutine: new Callback(copyRoutine),
    showCoder: new Callback(showCoder),
    showRunner: new Callback(showRunner),
    showReadme: new Callback(showReadme),
    browseFiles: new Callback(() => showFiles(current.experiment.file.handle)),
    resetPrefs: new Callback(resetPrefs),
    openUserFolder: new Callback(openUserFolder),
    restartPython: new Callback(restartPython),
    reinstallPython: new Callback(reinstallPython),
    gotoHomepage: new Callback(gotoHomepage),
    gotoDocumentation: new Callback(gotoDocumentation),
    gotoForum: new Callback(gotoForum),
    showBuilder: new Callback(showBuilder),
    pasteComponent: new Callback(pasteComponent),
    copyComponent: new Callback(copyComponent)
}
