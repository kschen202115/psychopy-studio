<script>
    import { MessageDialog, DialogButton } from "$lib/ui/dialog";
    import { browseFileOpen } from "$lib/utils/files.js";
    import { translate } from "$lib/translation";

    let { request } = $props();
    let shown = $state(true);
    let files = $state([]);
    let error = $state("");

    // The native picker only selects files in one directory at a time.
    // Match each selection to one still-missing slot, in configuration order.
    async function chooseFiles() {
        const selection = await browseFileOpen([
            { description: translate("PsychoPy Experiments"), accept: { "application/xml": [".psyexp"] } }
        ], "", true);
        if (!selection) return;
        error = "";
        for (const file of selection) {
            const index = request.entries.findIndex((entry, i) => !files[i] && entry.file === file.name);
            if (index < 0) {
                error = translate("File not in the remaining list") + " · " + file.name;
                continue;
            }
            files[index] = file;
        }
        if (request.entries.every((_, i) => files[i])) request.resolve(files);
    }
</script>

<MessageDialog
    title={translate("Open configuration")}
    bind:shown
    onclose={() => request.resolve()}
>
    {translate("Select the experiment files for this list. You can choose files from one folder at a time.")}
    <ol>
        {#each request.entries as entry, index}
            <li>{entry.file} {files[index] ? "✓" : ""}</li>
        {/each}
    </ol>
    {#if error}<p role="alert">{error}</p>{/if}
    {#snippet buttons()}
        <DialogButton action="APPLY" label={translate("Choose files")} onclick={chooseFiles} />
        <DialogButton action="CANCEL" />
    {/snippet}
</MessageDialog>
