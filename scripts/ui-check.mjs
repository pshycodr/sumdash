import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const stepArg = args.find((a) => a.startsWith("--step="))?.split("=")[1] ?? "1";
const STEP = Number(stepArg);
const OUT_DIR = path.join(ROOT, "design-qa", `step-${STEP}`);
fs.mkdirSync(OUT_DIR, { recursive: true });

const VIEWPORTS = [
  { name: "412x915", width: 412, height: 915 },
  { name: "360x740", width: 360, height: 740 },
];

function startServer(port) {
  return new Promise((resolve, reject) => {
    const proc = spawn(
      "bunx",
      ["vite", "preview", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
      {
        cwd: ROOT,
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    const timer = setTimeout(() => reject(new Error("Preview server timeout")), 15000);
    proc.stdout.on("data", (d) => {
      if (d.toString().includes(String(port))) {
        clearTimeout(timer);
        resolve(proc);
      }
    });
    proc.stderr.on("data", (d) => {
      const s = d.toString();
      if (s.includes("Error")) {
        clearTimeout(timer);
        reject(new Error(s));
      }
    });
  });
}

async function checkInvariants(
  page,
  {
    checkSquaredFonts = false,
    requireKalam = true,
    tapTargetSelector = 'button, a[href], [role="tab"], [role="switch"]',
  } = {},
) {
  return page.evaluate(
    async ({ checkSq, reqKalam, targetSel }) => {
      await document.fonts.ready;
      const errors = [];

      // 1. Horizontal overflow
      if (document.documentElement.scrollWidth > window.innerWidth + 1) {
        errors.push(
          `Horizontal overflow: scrollWidth=${document.documentElement.scrollWidth} > innerWidth=${window.innerWidth}`,
        );
      }

      // 2. Fonts loaded
      if (checkSq) {
        const loaded = new Set();
        for (const f of document.fonts) {
          if (f.status === "loaded") loaded.add(f.family.replaceAll('"', ""));
        }
        if (reqKalam && !loaded.has("Kalam")) errors.push("Kalam font not loaded");
        if (!loaded.has("Schibsted Grotesk")) errors.push("Schibsted Grotesk font not loaded");

        // 3. Maths text in Kalam
        for (const el of document.querySelectorAll(".sq .hand")) {
          const ff = getComputedStyle(el).fontFamily;
          if (!ff.includes("Kalam")) {
            errors.push(`.hand element not using Kalam: "${el.textContent?.slice(0, 20)}" (${ff})`);
          }
        }
      }

      // 4. Tap targets >= 48px (except Section 10: .facts__col, .calendar button)
      for (const btn of document.querySelectorAll(targetSel)) {
        const style = getComputedStyle(btn);
        if (style.display === "none" || style.visibility === "hidden") continue;
        const rect = btn.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        if (
          btn.classList.contains("facts__col") ||
          btn.closest(".calendar") ||
          btn.closest("[data-radix-popper-content-wrapper]")
        ) {
          continue;
        }
        if (rect.width < 47.5 || rect.height < 47.5) {
          const label =
            btn.getAttribute("aria-label") || btn.textContent?.trim().slice(0, 24) || btn.className;
          errors.push(
            `Small tap target (${Math.round(rect.width)}x${Math.round(rect.height)}): ${label}`,
          );
        }
      }

      return errors;
    },
    { checkSq: checkSquaredFonts, reqKalam: requireKalam, targetSel: tapTargetSelector },
  );
}

async function seedFixtureData(page) {
  const fixturePath = path.join(ROOT, "src/db/__tests__/fixtures/v1-backup.json");
  const fixture = JSON.parse(fs.readFileSync(fixturePath, "utf8"));
  await page.evaluate(async (data) => {
    localStorage.setItem("CapacitorStorage.sumdash.onboardingDone", "true");
    localStorage.setItem("CapacitorStorage.sumdash.theme", "dark");
    localStorage.setItem("CapacitorStorage.sumdash.dailyGoal", "20");
    localStorage.setItem("CapacitorStorage.sumdash.haptics", "true");

    await new Promise((resolve, reject) => {
      const req = indexedDB.open("sumdash-db");
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(["sessions", "attempts"], "readwrite");
        for (const s of data.sessions) tx.objectStore("sessions").put(s);
        for (const a of data.attempts) tx.objectStore("attempts").put(a);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      };
      req.onerror = () => reject(req.error);
    });
  }, fixture);
}

async function runStep1Smoke(page, baseUrl) {
  const report = [];
  await page.setViewportSize({ width: 412, height: 915 });
  await page.goto(baseUrl);
  await seedFixtureData(page);
  await page.reload({ waitUntil: "networkidle" });

  const shots = [
    { name: "home", action: async () => {} },
    {
      name: "setup-tables",
      action: async () => {
        await page.getByText("Tables").first().click();
      },
    },
    {
      name: "play-number",
      action: async () => {
        await page.getByRole("button", { name: /Start Practice/i }).click();
      },
    },
    {
      name: "report",
      action: async () => {
        await page.getByRole("button", { name: "End session" }).click();
        await page.getByRole("button", { name: /End & Report/i }).click();
      },
    },
    {
      name: "stats",
      action: async () => {
        await page.goto(`${baseUrl}#/stats`);
      },
    },
    {
      name: "settings",
      action: async () => {
        await page.goto(`${baseUrl}#/settings`);
      },
    },
  ];

  for (const s of shots) {
    await s.action();
    await page.waitForTimeout(250);
    const errs = await checkInvariants(page, { checkSquaredFonts: false });
    const file = path.join(OUT_DIR, `${s.name}.png`);
    await page.screenshot({ path: file });
    report.push({ state: s.name, file, errs });
  }
  return report;
}

async function runStep2Check(page, baseUrl) {
  const results = [];
  const sqUrl = `file://${path.join(ROOT, "design/squared.html")}`;

  for (const vp of VIEWPORTS) {
    for (const theme of ["light", "dark"]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto(baseUrl);
      await seedFixtureData(page);
      await page.evaluate((t) => {
        localStorage.setItem("CapacitorStorage.sumdash.theme", t);
      }, theme);
      await page.reload({ waitUntil: "networkidle" });

      // Compare .nav metrics against squared.html
      const refPage = await page.context().newPage();
      await refPage.setViewportSize({ width: vp.width, height: vp.height });
      await refPage.goto(`${sqUrl}?state=home${theme === "dark" ? "&theme=dark" : ""}`);
      await refPage.evaluate(() => document.fonts.ready);
      const refNav = await refPage.evaluate(() => {
        const nav = document.querySelector(".sq .nav");
        const btn = document.querySelector(".sq .nav button");
        const span = document.querySelector(".sq .nav [aria-current] span");
        return {
          navHeight: nav ? Math.round(nav.getBoundingClientRect().height) : 0,
          btnHeight: btn ? Math.round(btn.getBoundingClientRect().height) : 0,
          fontSize: btn ? getComputedStyle(btn).fontSize : "",
          fontFamily: btn ? getComputedStyle(btn).fontFamily : "",
          markBg: span ? getComputedStyle(span).backgroundColor : "",
        };
      });
      await refPage.close();

      for (const tab of [
        { id: "home", sel: '[data-id="tab-home"]' },
        { id: "stats", sel: '[data-id="tab-stats"]' },
        { id: "settings", sel: '[data-id="tab-settings"]' },
      ]) {
        await page.locator(tab.sel).click();
        await page.waitForTimeout(200);
        const errs = await checkInvariants(page, {
          checkSquaredFonts: true,
          requireKalam: false,
          tapTargetSelector: ".sq .nav button",
        });
        const appNav = await page.evaluate(() => {
          const nav = document.querySelector(".sq .nav");
          const btn = document.querySelector(".sq .nav button");
          const span = document.querySelector(".sq .nav [aria-current] span");
          return {
            navHeight: nav ? Math.round(nav.getBoundingClientRect().height) : 0,
            btnHeight: btn ? Math.round(btn.getBoundingClientRect().height) : 0,
            fontSize: btn ? getComputedStyle(btn).fontSize : "",
            fontFamily: btn ? getComputedStyle(btn).fontFamily : "",
            markBg: span ? getComputedStyle(span).backgroundColor : "",
          };
        });
        if (Math.abs(appNav.navHeight - refNav.navHeight) > 2) {
          errs.push(`navHeight diff: app=${appNav.navHeight} ref=${refNav.navHeight}`);
        }
        if (appNav.markBg !== refNav.markBg) {
          errs.push(`nav markBg diff: app=${appNav.markBg} ref=${refNav.markBg}`);
        }
        const file = path.join(OUT_DIR, `${tab.id}-${vp.name}-${theme}.png`);
        await page.screenshot({ path: file });
        results.push({ state: `${tab.id}-${vp.name}-${theme}`, file, errs });
      }
    }
  }
  return results;
}

async function main() {
  const port = 4179;
  const server = await startServer(port);
  const baseUrl = `http://127.0.0.1:${port}/`;
  const browser = await chromium.launch();

  const consoleErrors = [];
  const externalRequests = [];

  try {
    const context = await browser.newContext({ viewport: { width: 412, height: 915 } });
    const page = await context.newPage();
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });
    page.on("pageerror", (err) => consoleErrors.push(err.message));
    page.on("request", (req) => {
      const url = req.url();
      if (
        !url.startsWith("http://127.0.0.1") &&
        !url.startsWith("http://localhost") &&
        !url.startsWith("file://") &&
        !url.startsWith("data:") &&
        !url.startsWith("blob:")
      ) {
        externalRequests.push(url);
      }
    });

    if (STEP === 1) {
      const results = await runStep1Smoke(page, baseUrl);
      console.log(JSON.stringify({ step: 1, consoleErrors, externalRequests, results }, null, 2));
      const failed =
        consoleErrors.length > 0 ||
        externalRequests.length > 0 ||
        results.some((r) => r.errs.length > 0);
      if (failed) process.exitCode = 1;
    } else if (STEP === 2) {
      const results = await runStep2Check(page, baseUrl);
      console.log(JSON.stringify({ step: 2, consoleErrors, externalRequests, results }, null, 2));
      const failed =
        consoleErrors.length > 0 ||
        externalRequests.length > 0 ||
        results.some((r) => r.errs.length > 0);
      if (failed) process.exitCode = 1;
    } else {
      console.log(
        `Step ${STEP} runner placeholder — viewports configured: ${VIEWPORTS.map((v) => v.name).join(", ")}`,
      );
    }
  } finally {
    await browser.close();
    server.kill("SIGTERM");
  }
}

await main();
