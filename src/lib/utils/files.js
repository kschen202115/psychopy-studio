import { electron as web } from "$web/preload.js";
import path from "path-browserify";
import { electron } from "$lib/globals.svelte"
import { Mime } from 'mime/lite';
import standardTypes from 'mime/types/standard.js';
import otherTypes from 'mime/types/other.js';

/** Export a custom mime instance with some custom mappings */
export const mime = new Mime(standardTypes, otherTypes)
mime.define({
    "application/xml": ["psyexp"],
    "text/json": ["psyrun"],
    "application/psydat": ["psydat"],
    "text/python": ["py"],
    "text/config": ["cfg"],
})


/**
 * path-browserify is fine, but it's no pathlib.Path
 */
export function parsePath(file) {
    // replace \ (path hates this for some reason)
    file = file.replaceAll("\\", "/")
    // parse
    let parsed = path.parse(file)
    // transform to a more sensible format
    return {
        file: file,
        parent: parsed.dir,
        name: parsed.base,
        stem: parsed.name,
        ext: parsed.ext
    }
}


/**
 * Get a file path relative to a folder, if the file is inside that folder.
 *
 * @param {string} file Absolute path to the file
 * @param {string|undefined} folder Folder to make the path relative to (e.g. the experiment's folder)
 * @returns {string} Path relative to `folder` if the file is inside it, otherwise `file` unchanged
 */
export function relativeIfInside(file, folder) {
    // nothing to be relative to
    if (!folder) {
        return file
    }
    // handle Windows-style separators
    let posixFile = file.replaceAll("\\", "/")
    let posixFolder = folder.replaceAll("\\", "/")
    // get relative path
    let rel = path.relative(posixFolder, posixFile)
    // if outside the folder (or on another drive), keep it absolute
    if (rel === ".." || rel.startsWith("../") || path.isAbsolute(rel)) {
        return file
    }

    return rel
}


/**
 * Convert a flat list of file paths into a nested tree reflecting the folder structure. Folders
 * are represented as `{name, children}` objects and files as strings, e.g.
 *
 *     ["a/b.png", "c/a/d.csv"]
 *
 * becomes
 *
 *     [{name: "a", children: ["b.png"]}, {name: "c", children: [{name: "a", children: ["d.csv"]}]}]
 */
export function pathsToTree(paths) {
    let root = []
    for (let file of paths) {
        // split into parts (handling \ as well as /), ignoring empty segments
        let parts = file.replaceAll("\\", "/").split("/").filter(Boolean)
        // start at the top level
        let level = root
        // descend through folders, creating as needed
        for (let name of parts.slice(0, -1)) {
            let folder = level.find(
                item => typeof item === "object" && item.name === name
            )
            if (folder === undefined) {
                folder = {name: name, children: []}
                level.push(folder)
            }
            level = folder.children
        }
        // add file at the bottom
        let name = parts.at(-1)
        if (name !== undefined && !level.includes(name)) {
            level.push(name)
        }
    }

    return root
}


/**
 * Convert a filters list in the JS style (as in e.g. `window.showOpenFilePicker`) to the Electron 
 * style (as in e.g. `electron.files.openDialog`)
 */
export function electronFilters(filters) {
    let parsed = []
    // iterate through filters
    for (let item of filters) {
        // transform and append
        parsed.push({
            name: item.description, 
            extensions: Object.values(item.accept).flat().map(ext => ext.slice(1))
        })
    }
    // add flag for all files
    parsed.push(
        { name: "All Files", extensions: ["*"]}
    )

    return parsed
}


export async function browseFileOpen(
    filters=[],
    defaultPath="",
    selectMultiple=false
) {
    let output
    if (electron) {
        // sanitize filepath if on Windows (surprised that electron doesn't do this for us...)
        if (await electron.platform() === "win32") {
            defaultPath = defaultPath.replaceAll("/", "\\")
        }
        // work out properties for dialog
        let properties = ["openFile", "createDirectory"]
        if (selectMultiple) {
            properties.push("multiSelections")
        }
        // get file path from electron dialog
        let files = await electron.files.openDialog({
            properties: properties,
            defaultPath: defaultPath,
            filters: electronFilters(filters)
        })
        // abort if no file
        if (files === undefined) {
            return
        }
        // convert if array has been objectified (bug in electron-playwright-helpers==3.1.2 causes this in tests)
        if (typeof files === "object" && !Array.isArray(files)) {
            files = Object.values(files)
        }
        // parse
        output = files.map(
            file => parsePath(file)
        )
    } else {
        const handles = await web.files.openDialog({ types: filters, multiple: selectMultiple })
        if (!handles.length) return
        output = handles.map(handle => ({ ...parsePath(handle.name), handle }))
    }

    // reduce to a single file if multiselect not enabled
    if (!selectMultiple) {
        output = output[0]
    }

    return output
}


export async function browseFileSave(
    filters=[],
    defaultFile="untitled.psyexp"
) {
    let output;
    if (electron) {
        // get file path from electron dialog
        let file = await electron.files.saveDialog({
            properties: ["createDirectory"],
            defaultPath: defaultFile,
            filters: electronFilters(filters)
        })
        // abort if no file
        if (file === undefined) {
            return
        }
        // parse path
        output = parsePath(file)
    } else {
        const handle = await web.files.saveDialog({
            types: filters,
            suggestedName: parsePath(defaultFile).name,
            startIn: web.files.experimentFolder()
        })
        if (!handle) return
        output = { ...parsePath(handle.name), handle }
    }

    return output
}


export async function readFile(file) {
    // parse to object if needed
    if (typeof file === "string") {
        file = parsePath(file)
    }
    // load content from file
    if (electron) {
         return await electron.files.load(file.file)
    } else {
        return await web.files.load(file)
    }
}


export async function writeFile(file, content) {
    // parse to object if needed
    if (typeof file === "string") {
        file = parsePath(file)
    }
    // write content to file
    if (electron) {
        await electron.files.save(file.file, content)
    } else {
        await web.files.save(file, content)
    }
}
