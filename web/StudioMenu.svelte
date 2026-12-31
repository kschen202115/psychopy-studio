<script>
    import { getContext } from "svelte";
    import { MenuItem, MenuSeparator, SubMenu } from "$lib/ui/menu/frameMenu";
    import { translate } from "$lib/translation";
    import { prefs } from "$lib/preferences.svelte";
    import { changeZoom, editClipboard, showFiles, showReadme, workspace } from "./workspace.svelte.js";

    let { section } = $props();
    const current = getContext("current");
    let selected = $derived(current.experiment ?? current.runlist?.[current.selection]);

    function clipboard(action) {
        if (action !== "copy" && current.pages && prefs.params.readonly.val) {
            workspace.notice = translate("The editor is read-only.");
            return;
        }
        return editClipboard(action, current.pages?.[current.tab]);
    }
</script>

{#if section === "view"}
    <MenuItem label={translate("Reload window")} action="reload" onclick={() => location.reload()} />
    <MenuSeparator />
    <MenuItem label={translate("Zoom in")} action="zoomIn" disabled={workspace.zoom >= 150} onclick={() => changeZoom(10)} />
    <MenuItem label={translate("Zoom out")} action="zoomOut" disabled={workspace.zoom <= 70} onclick={() => changeZoom(-10)} />
    <MenuItem label={translate("Reset zoom") + " · " + workspace.zoom + "%"} action="resetZoom" onclick={() => changeZoom(0)} />
    <MenuSeparator />
{:else if section === "edit"}
    <MenuSeparator />
    <MenuItem label={translate("Cut text")} action="cut" icon="/icons/btn-cut.svg" onclick={() => clipboard("cut")} />
    <MenuItem label={translate("Copy text")} action="copy" icon="/icons/btn-copy.svg" onclick={() => clipboard("copy")} />
    <MenuItem label={translate("Paste text")} action="paste" icon="/icons/btn-paste.svg" onclick={() => clipboard("paste")} />
{:else if section === "tools"}
    <SubMenu label={translate("Tools")} icon="/icons/btn-hamburger.svg">
        {#if !current.runlist}
            <MenuItem label={translate("Browse files...")} icon="/icons/rbn-file.svg"
                action="toolsFiles" onclick={() => showFiles(current.experiment?.file.handle)} />
            <MenuItem label={translate("Show readme")} icon="/icons/filetypes/info.svg"
                onclick={() => showReadme(current.experiment?.file.handle)} />
        {/if}
        {#if !current.pages && window.showDirectoryPicker && window.BroadcastChannel}
            <MenuItem label={translate("Result archive...")} icon="/icons/btn-save.svg" action="archive"
                disabled={!selected || current.busy} onclick={() => workspace.archive = true} />
        {/if}
        <MenuItem label={translate("Preferences...")} icon="/icons/btn-settings.svg" action="toolsPrefs"
            onclick={() => workspace.preferences = true} />
    </SubMenu>
{:else if section === "help"}
    <MenuItem label={translate("App info")} action="about" onclick={() => workspace.about = true} />
    <MenuItem label={translate("Report bug...")} action="webReport" onclick={() => workspace.report = true} />
    <MenuSeparator />
{/if}
