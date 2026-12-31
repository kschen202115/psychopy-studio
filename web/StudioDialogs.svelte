<script>
    import { getContext, onMount } from "svelte";
    import { MessageDialog, DialogButton } from "$lib/ui/dialog";
    import { translate } from "$lib/translation";
    import PrefsDialog from "$lib/dialogs/preferences/PrefsDialog.svelte";
    import { version } from "../package.json";
    import { workspace, rememberField } from "./workspace.svelte.js";
    import { download } from "./files.js";
    import ProjectFiles from "./ProjectFiles.svelte";
    import Readme from "./Readme.svelte";
    import ArchiveDialog from "./ArchiveDialog.svelte";

    const current = getContext("current");
    let experiment = $derived(current.experiment ?? current.runlist?.[current.selection]);
    let title = $state("");
    let details = $state("");
    let report = $derived(`# ${title}\n\nPsychoPy Studio Web ${version}\n\n${details}\n`);
    let modified = $derived(current.experiment?.history.past.length || current.pages?.some(page => page.modified) ||
        current.modified || workspace.readme?.text !== workspace.readme?.original || title || details);

    $effect(() => {
        if (!modified) return;
        function protect(event) {
            event.preventDefault();
            event.returnValue = true;
        }
        window.addEventListener("beforeunload", protect);
        return () => window.removeEventListener("beforeunload", protect);
    });

    onMount(() => {
        document.addEventListener("focusin", rememberField);
        return () => document.removeEventListener("focusin", rememberField);
    });

    function saveReport() {
        download("psychopy-report.md", report);
        title = details = "";
        workspace.report = false;
    }
</script>

{#if workspace.project}<ProjectFiles />{/if}
{#if workspace.readme}<Readme />{/if}
{#if workspace.archive && experiment}<ArchiveDialog {experiment} />{/if}
{#if workspace.preferences}
    <PrefsDialog bind:shown={workspace.preferences} />
{/if}

<MessageDialog title={translate("App info")} bind:shown={workspace.about} buttons={["OK"]}>
    <strong>PsychoPy Studio Web {version}</strong>
    <p>Pyodide · PsychoJS</p>
    <p>{translate("Experiments run locally in this browser. Results are saved by your browser.")}</p>
</MessageDialog>

<MessageDialog title={translate("Report bug...")} bind:shown={workspace.report} data-testid="web-report">
    <label>{translate("Summary")}<input bind:value={title} maxlength="140" /></label>
    <label>{translate("Steps to reproduce and expected behaviour")}<textarea bind:value={details} rows="7" /></label>
    <p>{translate("The report includes these fields and the app version only. Review the downloaded file before sharing it.")}</p>
    {#snippet buttons()}
        <DialogButton label={translate("Download report")} onclick={saveReport} disabled={!title.trim()} primary />
        <DialogButton label={translate("Open GitHub Issues")} onclick={() => {
            if (confirm(translate("Open GitHub in a new tab? You can review and submit your report there. No report is sent automatically."))) {
                window.open("https://github.com/kschen202115/psychopy-studio/issues/new", "_blank", "noopener,noreferrer");
            }
        }} />
        <DialogButton action="CANCEL" onclick={() => { title = details = ""; }} />
    {/snippet}
</MessageDialog>

{#if workspace.notice}
    <MessageDialog title={translate("PsychoPy Studio")} shown={true} buttons={["OK"]} onclose={() => workspace.notice = ""}>
        {workspace.notice}
    </MessageDialog>
{/if}

<style>
    label { display: grid; gap: .4rem; margin-bottom: 1rem; }
    input, textarea { box-sizing: border-box; width: 100%; }
    p { width: 40rem; max-width: 75vw; }
</style>
