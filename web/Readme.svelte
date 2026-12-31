<script>
    import { marked } from "marked";
    import DOMPurify from "dompurify";
    import { Dialog, DialogButton } from "$lib/ui/dialog";
    import { translate } from "$lib/translation";
    import { download } from "./files.js";
    import { saveReadme, workspace } from "./workspace.svelte.js";

    let doc = $derived(workspace.readme);
    let editing = $state(!workspace.readme.handle);
    let error = $state("");
    let busy = $state(false);
    let changed = $derived(doc.text !== doc.original);

    async function save() {
        busy = true;
        error = "";
        try {
            await saveReadme(doc);
            editing = false;
        } catch (reason) {
            error = reason.message;
        } finally {
            busy = false;
        }
    }

    function close() {
        if (!changed || confirm(translate("Discard unsaved README changes?"))) workspace.readme = undefined;
    }
</script>

<Dialog title={doc.name} shown={true} closable={false} shrink data-testid="web-readme">
    <section>
        {#if !doc.folder}<p>{translate("Read-only folder. You can download an edited copy.")}</p>{/if}
        {#if editing}
            <textarea aria-label="README" bind:value={doc.text} disabled={busy} placeholder="# Experiment" />
        {:else if /\.md$/i.test(doc.name)}
            <article>
                {@html DOMPurify.sanitize(marked.parse(doc.text), {
                    ALLOWED_TAGS: ["p", "h1", "h2", "h3", "h4", "h5", "h6", "strong", "em", "ul", "ol", "li", "code", "pre", "br", "hr", "blockquote", "table", "thead", "tbody", "tr", "td", "th", "del"],
                    ALLOWED_ATTR: []
                })}
            </article>
        {:else}
            <pre>{doc.text}</pre>
        {/if}
        {#if error}<p role="alert">{error}</p>{/if}
    </section>
    {#snippet buttons()}
        <DialogButton label={editing ? translate("Preview") : translate("Edit")} onclick={() => editing = !editing} disabled={busy} />
        <DialogButton label={translate("Download")} onclick={() => download(doc.name, doc.text)} />
        <DialogButton label={translate("Save")} onclick={save} disabled={busy || !doc.folder || (!changed && !!doc.handle)} primary />
        <DialogButton label={translate("Close")} onclick={close} disabled={busy} />
    {/snippet}
</Dialog>

<style>
    section { width: min(50rem, 78vw); padding: 1rem; }
    textarea, article, pre { background: var(--base); color: var(--text); box-sizing: border-box; width: 100%;
        padding: 1rem; height: min(28rem, 50vh); overflow: auto; overflow-wrap: anywhere; user-select: text; }
    textarea, pre, article :global(pre) { white-space: pre-wrap; font-family: var(--mono); }
    [role=alert] { color: var(--red); }
</style>
