<script>
    import { getContext } from "svelte";
    import { Dialog, DialogButton } from "$lib/ui/dialog";
    import { Button } from "$lib/ui/button";
    import { Icon } from "$lib/ui/icon";
    import { parsePath, mime } from "$lib/utils/files.js";
    import { sendExperiment } from "./windows.js";
    import { download, getFile } from "./files.js";
    import { captureResources } from "./resources.js";
    import { workspace, readDocument, showFiles, reportError } from "./workspace.svelte.js";
    import { translate } from "$lib/translation";

    const current = getContext("current");
    let query = $state("");
    let project = $derived(workspace.project);
    let paths = $derived([...project.entries.keys()]
        .filter(path => path.toLowerCase().includes(query.trim().toLowerCase()))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })));

    function target(path) {
        if (/^readme\.(md|txt)$/i.test(path)) return "README";
        if (/\.psyexp$/i.test(path)) return "Builder";
        if (mime.getType(path)?.startsWith("text/") || /\.(json|xml|js)$/i.test(path)) return "Coder";
        return "Download";
    }

    async function open(path) {
        const file = { ...parsePath(path), handle: project.entries.get(path) };
        try {
            switch (target(path)) {
                case "README":
                    await readDocument(project, path);
                    break;
                case "Builder":
                    await sendExperiment("builder", file, file.parent ? undefined : captureResources());
                    break;
                case "Coder":
                    if (current.pages) {
                        await current.openFile(file);
                        workspace.project = undefined;
                    } else {
                        await sendExperiment("coder", file);
                    }
                    break;
                default:
                    download(file.name, await getFile(file.handle));
            }
        } catch (error) {
            reportError(error);
        }
    }
</script>

<Dialog title={project.folder?.name || translate("Project files")} shrink
    shown={true} onclose={() => workspace.project = undefined} data-testid="project-files">
    <section>
        <header>
            <input type="search" aria-label="Filter files" placeholder={translate("Filter files")} bind:value={query} />
            <Button icon="/icons/btn-refresh.svg" tooltip={translate("Refresh")}
                onclick={() => showFiles(current.experiment?.file.handle, !project.folder)} small />
        </header>
        <div class="list">
            {#each paths as path}
                <button class="entry" onclick={() => open(path)}>
                    <Icon src={target(path) === "Builder" ? "/icons/filetypes/psyexp.svg" : "/icons/filetypes/text.svg"} size="1.2rem" />
                    <span>{path}</span>
                    <small>{translate(target(path))}</small>
                </button>
            {:else}
                <p>{query ? translate("No matching files.") : translate("This folder is empty.")}</p>
            {/each}
        </div>
    </section>
    {#snippet buttons()}
        <DialogButton label={translate("Choose folder")} onclick={() => showFiles(current.experiment?.file.handle, true)} />
        <DialogButton action="OK" />
    {/snippet}
</Dialog>

<style>
    section { width: min(45rem, 78vw); padding: 1rem; }
    header { display: flex; gap: .5rem; margin-bottom: .6rem; }
    input { flex: 1; min-width: 0; }
    .list { height: min(24rem, 45vh); overflow: auto; background: var(--base); }
    .entry { display: grid; grid-template-columns: auto 1fr auto; align-items: center; gap: .6rem;
        width: 100%; text-align: left; padding: .55rem .75rem; border: none; background: transparent; }
    .entry:is(:hover,:focus-visible) { background: var(--overlay); color: var(--text-on-overlay); }
    span { overflow-wrap: anywhere; white-space: pre-wrap; }
    small { font-size: .85em; }
    p { padding: 1rem; text-align: center; }
</style>
