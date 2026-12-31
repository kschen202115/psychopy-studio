<script>
    import { MessageDialog, DialogButton } from "$lib/ui/dialog";
    import { getContext } from "svelte";
    import callbacks from "../callbacks.svelte.js";
    import { translate } from "$lib/translation";

    let current = getContext("current")

    let {
        /** @prop @type {Function} Function to call after YES or NO is clicked (so after saving, if YES) */
        action=(evt) => {},
        /** @bindable @type {Boolean} State controlling whether this dialog is shown */
        shown=$bindable()
    } = $props()

</script>

{#if current.experiment.history.past.length}
    <MessageDialog
        data-testid=save-prompt
        bind:shown={shown}
    >
        {translate("'{}' has unsaved changes, save now?").replace("{}", current.experiment.file.name)}
        {#snippet buttons()}
            <DialogButton
                action=YES
                onclick={async (evt) => {
                    shown = false
                    const saved = await callbacks.save.fcn()
                    if (saved && !current.experiment.history.past.length) await action(evt)
                }}
            />
            <DialogButton
                action=NO
                onclick={action}
            />
            <DialogButton action=CANCEL />
        {/snippet}
    </MessageDialog>
{/if}