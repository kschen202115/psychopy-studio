import { electron } from "$lib/globals.svelte";
import { HasParams } from "$lib/experiment";


class Preferences extends HasParams {
    ready = undefined;

    // object mapping only params relevant to keyboard shortcuts
    shortcuts = $derived(Object.fromEntries(
        Object.entries(this.params).filter(
            ([name, param]) => param.valType === "keypress")
        )
    )

    constructor() {
        // initialise superclass
        super("Preferences")
        // load prefs from file
        this.ready = this.load()
    }

    /**
     * Preferences are saved to file and aren't part of an experiment, so don't need an id
     */
    toJSON() {
        let output = super.toJSON()
        delete output.id

        return output
    }

    /**
     * Choose appropriate command key for the current OS
     */
    async localizeCmdKey() {
        const isMac = electron ? await electron.platform() === "darwin" : navigator.platform.startsWith("Mac")
        const cmd = isMac ? "META" : "CONTROL"
        for (let param of Object.values(this.params)) {
            if (param.valType === "keypress") {
                for (let [i, value] of Object.entries(param.val)) {
                    param.val[i] = value.replaceAll("{CMD}", cmd)
                }
            }
        }
    }

    reset() {
        // usual reset behaviour
        HasParams.prototype.reset.call(this)
        // localize cmd key
        this.localizeCmdKey()
    }

    loadJSON(data) {
        // usual JSON load behaviour
        HasParams.prototype.loadJSON.call(this, data)
        // localize cmd key
        this.localizeCmdKey()
    }

    async load() {
        let data
        if (electron) {
            // get prefs file
            let file = await electron.paths.prefs()
            // make sure it exists
            if (!(await electron.files.exists(file))) {
                // when testing, override some defaults
                if (await electron.isTest()) {
                    // always install to the user folder, as this is redirected for tests
                    this.params.environmentsFolder.val = "user"
                    // never show startup tips, to save tests dismissing the dlg
                    this.params.showStartupTips.val = false
                }

                await this.save()
            }
            // load data from file
            data = JSON.parse(
                await electron.files.load(file)
            )
        } else {
            // reset() has already applied the browser's default profile.
            return
        }
        // setup params from file content
        this.fromJSON(data)        
    }

    save() {
        if (electron) {
            return electron.paths.prefs()
                .then(
                    // save prefs to file
                    file => electron.files.save(
                        // JSONify first
                        file, JSON.stringify(
                            this.toJSON(), undefined, 4
                        )
                    )
                )
        }
    }
}


export let prefs = new Preferences();

