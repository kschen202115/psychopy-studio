import { defineConfig } from "@playwright/test";

export default defineConfig({
    testDir: "./tests",
    outputDir: "../test-results/web",
    timeout: 90_000,
    expect: { timeout: 30_000 },
    use: {
        channel: process.env.CHROME_CHANNEL || "chrome",
        actionTimeout: 18_000,
        locale: "en-US",
        viewport: { width: 1440, height: 900 },
        screenshot: "only-on-failure"
    }
});
