/**
 * The browser for the QA suites (T39 matrix): QA_BROWSER = chrome (default), msedge, chromium, firefox or webkit.
 * chrome/msedge use the installed channel; firefox/webkit need `npx playwright install firefox webkit`.
 */
const playwright = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
export const browserName = process.env.QA_BROWSER || "chrome";
const engine = browserName === "firefox" || browserName === "webkit" ? browserName : "chromium";
export const { devices } = playwright;
export const launchBrowser = () =>
  playwright[engine].launch({ headless: true, ...(engine === "chromium" && browserName !== "chromium" ? { channel: browserName } : {}) });
