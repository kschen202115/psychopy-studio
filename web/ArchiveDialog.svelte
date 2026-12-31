<script>
    import { DialogButton, MessageDialog } from "$lib/ui/dialog";
    import { translate } from "$lib/translation";
    import { archiveFor } from "./archive.svelte.js";
    import { workspace } from "./workspace.svelte.js";
    let { experiment } = $props();
    let state = $derived(archiveFor(experiment));
    let error = $state("");

    async function choose() {
        error = "";
        try {
            const folder = await window.showDirectoryPicker({ mode: "readwrite", id: "studio-results" });
            if (await folder.requestPermission({ mode: "readwrite" }) !== "granted") {
                throw new Error("Allow write access to archive results.");
            }
            state.folder = folder;
            state.status = "";
        } catch (reason) {
            if (reason.name !== "AbortError") error = reason.message;
        }
    }
</script>

<MessageDialog title={translate("Result archive")} bind:shown={workspace.archive} data-testid="archive">
    <strong>{experiment.file.name}</strong>
    <p>{translate("Keep the browser download and save one CSV copy per Pilot or Run. Choose a private folder outside the published experiment.")}</p>
    <p>{translate("Applies to future sessions of this experiment in this tab only.")}</p>
    <p>{state.folder ? translate("Folder") + " · " + (state.folder.name || "/") : translate("Downloads only")}</p>
    {#if state.status}<p role="status">{state.status}</p>{/if}
    {#if error}<p role="alert">{error}</p>{/if}
    {#snippet buttons()}
        <DialogButton label={translate("Choose archive folder")} onclick={choose} />
        {#if state.folder}
            <DialogButton label={translate("Stop archiving")} onclick={() => { state.folder = undefined; state.status = ""; }} />
        {/if}
        <DialogButton action="OK" />
    {/snippet}
</MessageDialog>
<style>
    p { width: 39rem; max-width: 76vw; overflow-wrap: anywhere; }
    [role=alert] { color: var(--red); }
</style>
