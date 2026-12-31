<script>
    import StudioMenu from "$web/StudioMenu.svelte";
    import callbacks from '../callbacks.svelte.js';
    import { getContext } from "svelte";
    import { Menu, MenuItem, MenuSeparator, SubMenu } from '$lib/ui/menu/frameMenu';
    import PrefsDialog from '$lib/dialogs/preferences/PrefsDialog.svelte';
    import { BugReportDlg } from "$lib/dialogs/bugReport";
    import { electron, python } from "$lib/globals.svelte";
    import { status } from "$lib/python";
    import { DeviceManagerDialog } from "$lib/dialogs/deviceManager/index.js";
    import { PluginManagerDlg, PsychoPyBranchDlg } from "$lib/dialogs/environmentManager";
    import semver from "semver";
    import { translate } from "$lib/translation";


    let current = getContext("current");

    let {
        shown=$bindable()
    } = $props()

    let show = $state({
        prefsDlg: false,
        findDlg: false,
        settingsDlg: false,
        bugReport: false,
        psychopyBranchDlg: false,
    })
</script>


<Menu 
    bind:shown={shown}
>
    <SubMenu label={translate("File")} icon="/icons/rbn-file.svg">
        <MenuItem 
            icon="/icons/btn-new.svg" 
            label={electron ? translate("New file") : translate("New configuration")}
            action="new"
        />
        {#if !electron}
            <MenuItem label={translate("Open configuration")} action="openConfiguration" />
        {/if}
        <MenuItem 
            icon="/icons/btn-open.svg" 
            label={electron ? translate("Open file...") : translate("Add file")}
            action="open"
        />
        <MenuItem 
            icon="/icons/btn-save.svg" 
            label={electron ? translate("Save file") : translate("Save configuration")}
            action="save"
        />
        <MenuItem 
            icon="/icons/btn-saveas.svg" 
            label={electron ? translate("Save file as...") : translate("Save configuration as")}
            action="saveAs"
        />

        <MenuSeparator />

        <MenuItem
            icon="/icons/btn-settings.svg"
            label={translate("Preferences...")}
            onclick={(evt) => {show.prefsDlg = true}}
        />
        <MenuItem
            label={translate("Reset preferences")}
            action="resetPrefs"
        />

        {#if electron}
            <MenuSeparator />

            <MenuItem
                label={translate("Minimize window")}
                action="minimize"
            />
            <MenuItem
                label={translate("Close window")}
                action="close"
            />
            <MenuItem
                label={translate("Quit")}
                action="quit"
            />
        {/if}
    </SubMenu>
    
    <SubMenu label={translate("View")} icon="/icons/rbn-windows.svg">
        {#if electron}
            <MenuItem
                label={translate("Reload window")}
                action="reload"
            />
            <MenuItem
                label={translate("Force reload window")}
                action="forceReload"
            />

            <MenuSeparator />

            <MenuItem
                label={translate("Zoom in")}
                action="zoomIn"
            />
            <MenuItem
                label={translate("Zoom out")}
                action="zoomOut"
            />
            <MenuItem
                label={translate("Reset zoom")}
                action="resetZoom"
            />

            <MenuSeparator />
        {:else}
            <StudioMenu section="view" />
        {/if}

        <MenuItem 
            label={translate("Show Builder")}
            action="showBuilder"
        />
        <MenuItem 
            label={translate("Show Coder")}
            action="showCoder"
        />

        {#if electron}
            <MenuSeparator />

            <MenuItem
                label={translate("Show developer tools")}
                action="showDevTools"
            />
        {/if}
    </SubMenu>

    <SubMenu label={translate("Run")} icon="/icons/btn-runpy.svg" disabled={current.selection === undefined}>
        <MenuItem
            label={translate("Toggle pilot mode")}
            action="togglePiloting"
        />

        <MenuSeparator />

        {#if electron}
            <MenuItem
                label={current.runlist[current.selection]?.pilotMode ? translate("Pilot in Python") : translate("Run in Python")}
                icon="/icons/btn-{current.runlist[current.selection]?.pilotMode ? "pilot" : "run"}py.svg"
                action="runPython"
            />
        {/if}
        <MenuItem
            label={current.runlist[current.selection]?.pilotMode ? translate("Pilot in browser") : translate("Run in browser")}
            icon="/icons/btn-{current.runlist[current.selection]?.pilotMode ? "pilot" : "run"}js.svg"
            action="runJS"
        />
    </SubMenu>

    {#if electron}
        <SubMenu label={translate("Tools")} icon="/icons/btn-hamburger.svg">
            <MenuItem
                label={translate("Open device manager...")}
                icon="/icons/btn-devices.svg"
                onclick={evt => show.deviceMgrDlg = true}
            />
            {#if python?.ready}
                <MenuItem
                    label={translate("Manage plugins and packages")}
                    icon="/icons/btn-plugin.svg"
                    onclick={evt => show.pluginMgr = true}
                    disabled={!python?.ready}
                />
            {/if}
            {#if python}
                <MenuSeparator />

                <MenuItem
                    label={translate("Restart Python")}
                    action="restartPython"
                />
                <MenuItem
                    label={translate("Reinstall Python")}
                    action="reinstallPython"
                    disabled={!python?.ready || Object.keys(status.settingUp).length}
                />
                <MenuItem
                    label={translate("Install PsychoPy from Git...")}
                    onclick={evt => show.psychopyBranchDlg = true}
                />
            {/if}
            <MenuSeparator />

            <MenuItem
                label={translate("Open PsychoPy user folder")}
                action="openUserFolder"
            />
        </SubMenu>
    {:else}
        <StudioMenu section="tools" />
    {/if}

    <SubMenu label={translate("Help")}>
        {#if electron}
            <MenuItem
                label={translate("App info")}
                action="about"
            />
        {:else}
            <StudioMenu section="help" />
        {/if}
        <MenuItem 
            label={translate("PsychoPy Homepage")}
            action="gotoHomepage"
        />
        <MenuItem 
            label={translate("Documentation")}
            action="gotoDocumentation"
        />
        <MenuItem 
            label={translate("Help Forum")}
            action="gotoForum"
        />
        {#if electron}
            <MenuSeparator />
            {#await electron.version() then version}
                <MenuItem
                    label="{translate("PsychoPy")} {version}"
                    disabled
                />
                {#if version === "dev" || semver.parse(version).extra}
                    <MenuSeparator />
                    
                    <MenuItem
                        label={translate("Report bug...")}
                        onclick={evt => show.bugReport = true}
                    />
                {/if}
            {/await}
        {/if}
    </SubMenu>
</Menu>


<!-- dialogs need to be outside so they're not hidden when the menu is -->
<PrefsDialog
    bind:shown={show.prefsDlg}
/>
{#if electron}
    <DeviceManagerDialog
        bind:shown={show.deviceMgrDlg}
    />
{/if}
{#if python}
    <PluginManagerDlg 
        bind:shown={show.pluginMgr}
    />
    <PsychoPyBranchDlg 
        bind:shown={show.psychopyBranchDlg}
    />
{/if}
{#if electron}
    <BugReportDlg 
        user={current.user}
        context={current.runlist}
        bind:shown={show.bugReport}
    />
{/if}
