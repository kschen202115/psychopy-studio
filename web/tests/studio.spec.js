import { test, expect } from "@playwright/test";
import { once } from "node:events";
import { readFile } from "node:fs/promises";
import express from "express";

let server, root;
test.beforeAll(async () => {
    const base = process.env.BASE_PATH || "";
    server = express().use(base || "/", express.static("dist")).listen(0, "127.0.0.1");
    await once(server, "listening");
    root = `http://127.0.0.1:${server.address().port}${base}`;
});
test.afterAll(() => server?.close());

test.afterEach(async ({ page }) => {
    expect(await page.pageErrors()).toEqual([]);
});

const action = (page, name) => page.locator(`#ribbon button[data-action="${name}"]`);

async function builder(page) {
    await page.goto(root + "/builder/");
    await expect(page.locator("#routines-notebook [data-testid=trial]")).toBeVisible();
    await page.getByRole("button", { name: "Stimuli", exact: true }).click();
}

// Only replace the operating system picker UI. Reads and writes use actual
// FileSystemFileHandles in this test's origin-private file system.
async function useHandles(page) {
    await page.evaluate(async () => {
        const dir = await navigator.storage.getDirectory();
        window.showSaveFilePicker = ({ suggestedName }) =>
            dir.getFileHandle(suggestedName.replace("untitled", "中文实验"), { create: true });
        window.showOpenFilePicker = async () => [await dir.getFileHandle("中文实验.psyexp")];
        window.showDirectoryPicker = async () => dir;
    });
}

function content(page, name) {
    return page.evaluate(async name => {
        const dir = await navigator.storage.getDirectory();
        try {
            const file = await dir.getFileHandle(name);
            return await (await file.getFile()).text();
        } catch (error) {
            // A save may atomically replace a file between getFile() and text().
            if (error.name === "NotFoundError" || error.name === "NotReadableError") return "";
            throw error;
        }
    }, name);
}

async function addText(page, text) {
    await page.locator("button[data-tag=TextComponent]").first().click();
    const dialog = page.getByTestId("new-component").filter({ visible: true });
    await dialog.locator("textarea#text").fill(text);
    await dialog.locator("button[data-action=OK]").click();
}

test("Browser menus offer file actions and omit desktop commands", async ({ page }) => {
    const failedAssets = [];
    page.on("response", response => {
        const url = new URL(response.url());
        if (url.origin === new URL(root).origin && response.status() >= 400) failedAssets.push(url.pathname);
    });
    for (const view of ["builder", "coder"]) {
        await page.goto(root + "/" + view + "/");
        await expect.poll(() => page.evaluate(() =>
            getComputedStyle(document.documentElement).getPropertyValue("--base").trim()
        )).not.toBe("");
        await page.locator('#ribbon button[aria-label="Menu"]').click();
        const menu = page.locator(".menu-item");
        await expect(menu.filter({ hasText: /Tools|Pavlovia|Demos/ })).toHaveCount(0);
        await menu.filter({ hasText: "File" }).first().hover();
        await expect(page.locator('.menu-item[data-action="saveAs"]')).toBeVisible();
        await expect(menu.filter({ hasText: /Quit|Minimize window|Close window/ })).toHaveCount(0);
        await expect(action(page, "showRunner")).toHaveCount(0);
        await expect(action(page, "runPython")).toHaveCount(0);
    }
    expect(failedAssets).toEqual([]);
});

test("Builder saves, reopens, undoes, writes back and compiles both scripts", async ({ page }) => {
    await builder(page);
    await useHandles(page);
    await addText(page, "中文刺激");
    await action(page, "save").click();
    await expect.poll(() => content(page, "中文实验.psyexp")).toContain("中文刺激");
    await page.reload();
    await useHandles(page);
    await action(page, "open").click();
    await expect(page).toHaveTitle(/中文实验\.psyexp/);
    await page.locator(".routine-canvas button.comp-name").first().click();
    await page.locator("dialog[open] textarea#text").fill("第二次编辑");
    await page.locator("dialog[open] button[data-action=OK]").click();
    await action(page, "undo").click();
    await expect(action(page, "save")).toBeDisabled();
    await action(page, "redo").click();
    await action(page, "save").click();
    await expect.poll(() => content(page, "中文实验.psyexp")).toContain("第二次编辑");
    for (const [button, ext] of [["compilePython", ".py"], ["compileJS", ".js"]]) {
        await action(page, button).click();
        await expect.poll(() => content(page, "中文实验" + ext)).toContain("第二次编辑");
    }
});

test("Builder preserves edits on cancel or write failure and supports download fallback", async ({ page }) => {
    await builder(page);
    await addText(page, "未保存");
    await page.evaluate(() => {
        window.showSaveFilePicker = async () => { throw new DOMException("Cancelled", "AbortError"); };
    });
    await action(page, "open").click();
    await page.locator("dialog[open] button[data-action=YES]").click();
    await expect(page.locator("dialog[open]")).toHaveCount(0);
    await expect(action(page, "undo")).toBeEnabled();
    await page.evaluate(() => {
        window.showSaveFilePicker = async () => ({
            name: "failed.psyexp",
            createWritable: async () => { throw new DOMException("Write denied", "NotAllowedError"); }
        });
    });
    await action(page, "saveAs").click();
    await page.getByText("Error, click to show", { exact: true }).click();
    await expect(page.locator("dialog[open]")).toContainText("Write denied");
    await page.locator("dialog[open] button[data-action=OK]").click();
    await expect(page).toHaveTitle(/untitled\.psyexp/);
    await expect(action(page, "undo")).toBeEnabled();
    await page.evaluate(() => { delete window.showSaveFilePicker; });
    const download = page.waitForEvent("download");
    await action(page, "save").click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("untitled.psyexp");
    expect(await readFile(await file.path(), "utf8")).toContain("未保存");
});

test("Coder opens a Python file, edits it in Monaco and saves to the same handle", async ({ page }) => {
    await page.goto(root + "/coder/");
    await page.evaluate(async () => {
        const dir = await navigator.storage.getDirectory();
        const file = await dir.getFileHandle("脚本.py", { create: true });
        const writer = await file.createWritable();
        await writer.write("print(123)");
        await writer.close();
        window.showOpenFilePicker = async () => [file];
    });
    await action(page, "open").click();
    await expect(page.locator(".view-lines").first()).toContainText("print(123)");
    await page.locator(".view-lines").first().click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.insertText("print('中文')");
    await action(page, "save").click();
    await expect.poll(() => content(page, "脚本.py")).toBe("print('中文')");
});

test("Builder translates Python to JavaScript in the Code component", async ({ page }) => {
    await builder(page);
    await page.getByRole("button", { name: "Custom", exact: true }).click();
    await page.locator("button[data-tag=CodeComponent]").first().click();
    const dialog = page.getByTestId("new-component").filter({ visible: true });
    await dialog.locator('select[id="Code Type"]').selectOption({ label: "Auto->JS" });
    const editors = dialog.locator(".view-lines");
    await expect(editors).toHaveCount(2);
    await editors.first().click();
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.insertText('print("hello")');
    await expect(editors.last()).toContainText('console.log("hello")');
});

test("Builder reads a conditions table through the loop dialog", async ({ page }) => {
    await builder(page);
    await page.evaluate(() => { delete window.showOpenFilePicker; });
    await page.getByRole("button", { name: "Add Loop", exact: true }).click();
    await page.locator(".menu-item").filter({ hasText: "New loop..." }).click();
    const dialog = page.getByTestId("new-loop");
    const chooser = page.waitForEvent("filechooser");
    await dialog.getByTestId("browse-file").click();
    await (await chooser).setFiles({
        name: "条件.csv", mimeType: "text/csv", buffer: Buffer.from("word,score\n蓝,1\n红,2\n")
    });
    await expect(dialog).toContainText("2 conditions, with 2 parameters");
});

test("PsychoJS pilot loads a nested image and releases its temporary files", async ({ page, context }) => {
    await builder(page);
    await useHandles(page);
    await page.evaluate(async () => {
        const dir = await navigator.storage.getDirectory();
        const subdir = await dir.getDirectoryHandle("素材", { create: true });
        const file = await subdir.getFileHandle("图片 1.png", { create: true });
        const writer = await file.createWritable();
        const canvas = new OffscreenCanvas(32, 32);
        canvas.getContext("2d").fillRect(0, 0, 32, 32);
        await writer.write(await canvas.convertToBlob());
        await writer.close();
        window.showOpenFilePicker = async () => [file];
    });
    await action(page, "selectFolder").click();
    await page.locator("button[data-tag=ImageComponent]").first().click();
    const dialog = page.getByTestId("new-component").filter({ visible: true });
    await dialog.getByTestId("browse-file").click();
    await expect(dialog.locator("input#image")).toHaveValue("素材/图片 1.png");
    await dialog.locator("button[data-action=OK]").click();

    const popup = page.waitForEvent("popup");
    const image = context.waitForEvent("response", response =>
        decodeURIComponent(response.url()).endsWith("/素材/图片 1.png"));
    await action(page, "runJS").click();
    const pilot = await popup;
    await expect(pilot).toHaveURL(url => url.href.startsWith(root + "/preview/") &&
        /\/preview\/[^/]+\/index\.html\?__pilotToken=local$/.test(url.href));
    const response = await image;
    expect(response.ok()).toBe(true);
    expect(response.fromServiceWorker()).toBe(true);
    expect(await pilot.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toBe(root + "/preview-sw.js");
    await expect(pilot.locator("body")).toContainText(/all resources downloaded/i);
    await pilot.locator("#dialogOK").click();
    await expect(pilot.locator("canvas").first()).toBeVisible();
    expect(await pilot.pageErrors()).toEqual([]);
    const url = pilot.url();
    await pilot.close();
    await expect.poll(() => page.evaluate(async url => (await fetch(url)).status, url)).toBe(404);
});
