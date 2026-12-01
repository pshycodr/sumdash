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
        await page
          .getByRole("button", { name: /Tables/i })
          .last()
          .click();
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

async function measurePlayMetrics(page) {
  return page.evaluate(() => {
    const q = document.querySelector(".sq .question");
    const pad = document.querySelector(".sq .pad");
    const padBtn = document.querySelector(".sq .pad button");
    const bar = document.querySelector(".sq .bar");
    const ans = document.querySelector(".sq .answer");
    const extra = document.querySelector(".sq .pad-extra");
    return {
      barHeight: bar ? Math.round(bar.getBoundingClientRect().height) : 0,
      qFont: q ? getComputedStyle(q).fontFamily : "",
      qSize: q ? getComputedStyle(q).fontSize : "",
      qColor: q ? getComputedStyle(q).color : "",
      ansHeight: ans ? Math.round(ans.getBoundingClientRect().height) : 0,
      padHeight: pad ? Math.round(pad.getBoundingClientRect().height) : 0,
      padTop: pad ? Math.round(pad.getBoundingClientRect().top) : 0,
      padBtnBg: padBtn ? getComputedStyle(padBtn).backgroundColor : "",
      extraCount: extra ? document.querySelectorAll(".sq .pad-extra").length : 0,
    };
  });
}

async function dismissRecoveryIfOpen(page) {
  await page.waitForTimeout(150);
  const discardBtn = page.getByRole("button", { name: "Discard" });
  if (await discardBtn.isVisible().catch(() => false)) {
    await discardBtn.click();
    await page.waitForTimeout(150);
  }
}

async function runStep3Check(page, baseUrl) {
  const results = [];
  const refUrlBase = `file://${ROOT}/design/squared.html`;

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const theme of ["light", "dark"]) {
      // Reference metrics for question
      await page.goto(`${refUrlBase}?state=question${theme === "dark" ? "&theme=dark" : ""}`, {
        waitUntil: "load",
      });
      await page.waitForTimeout(100);
      const refQ = await measurePlayMetrics(page);

      // Start Tables session via real taps
      await page.goto(baseUrl);
      await seedFixtureData(page);
      await page.evaluate((t) => {
        localStorage.setItem("CapacitorStorage.sumdash.theme", t);
        localStorage.setItem("CapacitorStorage.sumdash.autoAdvance", "false");
      }, theme);
      await page.reload({ waitUntil: "networkidle" });
      await dismissRecoveryIfOpen(page);

      await page.getByRole("tab", { name: "Tables" }).click();
      await page.getByRole("button", { name: /Start sheet/i }).click();
      await page.waitForSelector(".sq .play");
      await page.waitForTimeout(250);

      // 1. question (number keypad)
      {
        const errs = await checkInvariants(page, { checkSquaredFonts: true });
        const appQ = await measurePlayMetrics(page);
        if (Math.abs(appQ.padHeight - refQ.padHeight) > 2) {
          errs.push(`padHeight diff: app=${appQ.padHeight} ref=${refQ.padHeight}`);
        }
        if (Math.abs(appQ.padTop - refQ.padTop) > 2) {
          errs.push(`padTop diff: app=${appQ.padTop} ref=${refQ.padTop}`);
        }
        if (appQ.padBtnBg !== refQ.padBtnBg) {
          errs.push(`padBtnBg diff: app=${appQ.padBtnBg} ref=${refQ.padBtnBg}`);
        }
        if (appQ.qColor !== refQ.qColor) {
          errs.push(`qColor diff: app=${appQ.qColor} ref=${refQ.qColor}`);
        }
        const file = path.join(OUT_DIR, `play-number-${vp.name}-${theme}.png`);
        await page.screenshot({ path: file });
        results.push({ state: `play-number-${vp.name}-${theme}`, file, errs });
      }

      // 2. unreadable + wrong + paused + end (only on 412x915 or both)
      await page.getByRole("button", { name: "Submit" }).click();
      await page.waitForSelector(".sq .unread");
      {
        const errs = await checkInvariants(page, { checkSquaredFonts: true });
        const file = path.join(OUT_DIR, `play-unread-${vp.name}-${theme}.png`);
        await page.screenshot({ path: file });
        results.push({ state: `play-unread-${vp.name}-${theme}`, file, errs });
      }

      await page.locator(".sq .pad button", { hasText: /^9$/ }).click();
      await page.locator(".sq .pad button", { hasText: /^9$/ }).click();
      await page.locator(".sq .pad button", { hasText: /^9$/ }).click();
      await page.getByRole("button", { name: "Submit" }).click();
      await page.waitForSelector(".sq .fix");
      {
        const errs = await checkInvariants(page, { checkSquaredFonts: true });
        const file = path.join(OUT_DIR, `play-wrong-${vp.name}-${theme}.png`);
        await page.screenshot({ path: file });
        results.push({ state: `play-wrong-${vp.name}-${theme}`, file, errs });
      }

      await page.getByRole("button", { name: "Pause" }).click();
      await page.waitForSelector(".sq .cover[data-on]");
      await page.waitForTimeout(260);
      {
        const errs = await checkInvariants(page, { checkSquaredFonts: true });
        const file = path.join(OUT_DIR, `play-paused-${vp.name}-${theme}.png`);
        await page.screenshot({ path: file });
        results.push({ state: `play-paused-${vp.name}-${theme}`, file, errs });
      }
      await page.getByRole("button", { name: "End this sheet" }).click();
      await page.waitForTimeout(150);
      {
        const errs = await checkInvariants(page, { checkSquaredFonts: true });
        const file = path.join(OUT_DIR, `play-end-${vp.name}-${theme}.png`);
        await page.screenshot({ path: file });
        results.push({ state: `play-end-${vp.name}-${theme}`, file, errs });
      }
      await page.locator(".sq .cover .btn").click();
      await page.waitForTimeout(200);

      // 3. Algebra keypads: start Algebra Level 4 "Up to this level" + Endless to capture expression, inequality, roots, pair, completeSquare
      if (vp.name === "412x915") {
        const seen = new Set();
        await page.goto(baseUrl);
        await dismissRecoveryIfOpen(page);
        await page.getByRole("tab", { name: "Algebra" }).click();
        await page.getByRole("button", { name: /Tough/i }).click();
        await page.getByRole("button", { name: /Up to this level/i }).click();
        await page.getByRole("button", { name: /This sheet/i }).click();
        await page.getByRole("button", { name: "Endless" }).click();
        await page.getByRole("button", { name: "Done" }).click();
        await page.getByRole("button", { name: /Start sheet/i }).click();
        await page.waitForSelector(".sq .play");

        for (let step = 0; step < 80 && seen.size < 5; step++) {
          const kind = await page.evaluate(() => {
            if (document.querySelector('[aria-label="Squared"]')) return "expression";
            if (document.querySelector('[aria-label="Greater than"]')) return "inequality";
            if (document.querySelector('[aria-label="Plus or minus"]')) return "roots";
            const pairLabels = [...document.querySelectorAll(".sq .field em")].map((e) =>
              e.textContent?.trim(),
            );
            if (pairLabels.includes("p =")) return "square";
            if (pairLabels.includes("x =")) return "pair";
            return "number";
          });
          if (kind !== "number" && !seen.has(kind)) {
            seen.add(kind);
            await page.waitForTimeout(450);
            const errs = await checkInvariants(page, { checkSquaredFonts: true });
            const file = path.join(OUT_DIR, `play-${kind}-${vp.name}-${theme}.png`);
            await page.screenshot({ path: file });
            results.push({ state: `play-${kind}-${vp.name}-${theme}`, file, errs });
          }
          await page.getByRole("button", { name: /Skip/i }).click();
          await page.waitForTimeout(30);
        }
      }
    }
  }
  return results;
}

async function runStep4Check(page, baseUrl) {
  const results = [];
  const sqUrl = `file://${path.join(ROOT, "design/squared.html")}`;

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const theme of ["light", "dark"]) {
      await page.goto(`${sqUrl}?state=results${theme === "dark" ? "&theme=dark" : ""}`, {
        waitUntil: "load",
      });
      await page.waitForTimeout(150);
      const refRes = await page.evaluate(() => {
        const bar = document.querySelector(".sq .bar--results");
        const score = document.querySelector(".sq .score > div");
        const bars = document.querySelector(".sq .bars");
        const btn = document.querySelector(".sq .actions .btn");
        return {
          barHeight: bar ? Math.round(bar.getBoundingClientRect().height) : 0,
          scoreColor: score ? getComputedStyle(score).color : "",
          barsHeight: bars ? Math.round(bars.getBoundingClientRect().height) : 0,
          btnHeight: btn ? Math.round(btn.getBoundingClientRect().height) : 0,
        };
      });

      await page.goto(baseUrl);
      await seedFixtureData(page);
      await page.evaluate((t) => {
        localStorage.setItem("CapacitorStorage.sumdash.theme", t);
        localStorage.setItem("CapacitorStorage.sumdash.autoAdvance", "false");
      }, theme);
      await page.reload({ waitUntil: "networkidle" });
      await dismissRecoveryIfOpen(page);

      // Start Tables and create 1 right, 1 wrong, 1 skipped
      await page.getByRole("tab", { name: "Tables" }).click();
      await page.getByRole("button", { name: /Start sheet/i }).click();
      await page.waitForSelector(".sq .play");

      const qText = (await page.locator(".sq .question").textContent()) ?? "";
      const parts = qText.split("×").map((s) => Number.parseInt(s.trim(), 10));
      const prod = String((parts[0] || 2) * (parts[1] || 2));
      for (const ch of prod) {
        await page.locator(".sq .pad button", { hasText: new RegExp(`^${ch}$`) }).click();
      }
      await page.getByRole("button", { name: "Submit" }).click();
      await page.waitForTimeout(100);
      await page.getByRole("button", { name: "Submit" }).click(); // Next

      await page.locator(".sq .pad button", { hasText: /^9$/ }).click();
      await page.locator(".sq .pad button", { hasText: /^9$/ }).click();
      await page.locator(".sq .pad button", { hasText: /^9$/ }).click();
      await page.getByRole("button", { name: "Submit" }).click();
      await page.waitForTimeout(100);
      await page.getByRole("button", { name: "Submit" }).click(); // Next

      await page.getByRole("button", { name: /Skip/i }).click();
      await page.getByRole("button", { name: "End sheet" }).click();
      await page.locator(".sq .cover .btn").click();
      await page.waitForSelector(".sq .score");
      await page.waitForTimeout(650);

      const errs = await checkInvariants(page, { checkSquaredFonts: true });
      const appRes = await page.evaluate(() => {
        const bar = document.querySelector(".sq .bar--results");
        const score = document.querySelector(".sq .score > div");
        const bars = document.querySelector(".sq .bars");
        const btn = document.querySelector(".sq .actions .btn");
        return {
          barHeight: bar ? Math.round(bar.getBoundingClientRect().height) : 0,
          scoreColor: score ? getComputedStyle(score).color : "",
          barsHeight: bars ? Math.round(bars.getBoundingClientRect().height) : 0,
          btnHeight: btn ? Math.round(btn.getBoundingClientRect().height) : 0,
        };
      });
      if (Math.abs(appRes.barHeight - refRes.barHeight) > 2) {
        errs.push(`barHeight diff: app=${appRes.barHeight} ref=${refRes.barHeight}`);
      }
      if (Math.abs(appRes.barsHeight - refRes.barsHeight) > 2) {
        errs.push(`barsHeight diff: app=${appRes.barsHeight} ref=${refRes.barsHeight}`);
      }
      if (appRes.scoreColor !== refRes.scoreColor) {
        errs.push(`scoreColor diff: app=${appRes.scoreColor} ref=${refRes.scoreColor}`);
      }
      if (Math.abs(appRes.btnHeight - refRes.btnHeight) > 2) {
        errs.push(`btnHeight diff: app=${appRes.btnHeight} ref=${refRes.btnHeight}`);
      }

      const file = path.join(OUT_DIR, `results-${vp.name}-${theme}.png`);
      await page.screenshot({ path: file });
      results.push({ state: `results-${vp.name}-${theme}`, file, errs });

      // Test Mistakes filter tap
      await page.getByRole("button", { name: /Mistakes 1/i }).click();
      await page.waitForTimeout(100);
      const rows = await page.locator(".sq .marked li").count();
      if (rows !== 1) {
        results[results.length - 1].errs.push(`Mistakes filter expected 1 row, got ${rows}`);
      }
    }
  }
  return results;
}

async function runStep5Check(page, baseUrl) {
  const results = [];
  const sqUrl = `file://${path.join(ROOT, "design/squared.html")}`;

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const theme of ["light", "dark"]) {
      await page.goto(`${sqUrl}?state=home${theme === "dark" ? "&theme=dark" : ""}`, {
        waitUntil: "load",
      });
      await page.waitForTimeout(150);
      const refHome = await page.evaluate(() => {
        const top = document.querySelector(".sq .top");
        const subs = document.querySelector(".sq .subjects");
        const start = document.querySelector(".sq .start");
        const facts = document.querySelector(".sq .facts");
        return {
          topHeight: top ? Math.round(top.getBoundingClientRect().height) : 0,
          subsHeight: subs ? Math.round(subs.getBoundingClientRect().height) : 0,
          startHeight: start ? Math.round(start.getBoundingClientRect().height) : 0,
          factsRowCount: facts ? facts.querySelectorAll(".facts__rows b").length : 0,
        };
      });

      // Empty profile -> welcome cover
      if (vp.name === "412x915" && theme === "light") {
        await page.goto(baseUrl);
        await page.evaluate(() => localStorage.clear());
        await page.reload({ waitUntil: "networkidle" });
        await page.waitForSelector(".sq .cover[data-on]");
        const errs = await checkInvariants(page, { checkSquaredFonts: true });
        const file = path.join(OUT_DIR, `welcome-${vp.name}-${theme}.png`);
        await page.screenshot({ path: file });
        results.push({ state: `welcome-${vp.name}-${theme}`, file, errs });
        await page.getByRole("button", { name: "Next" }).click();
        await page.getByRole("button", { name: "Get started" }).click();
      }

      await page.goto(baseUrl);
      await seedFixtureData(page);
      await page.evaluate((t) => {
        localStorage.setItem("CapacitorStorage.sumdash.theme", t);
      }, theme);
      await page.reload({ waitUntil: "networkidle" });
      await dismissRecoveryIfOpen(page);
      await page.waitForTimeout(450);

      // 1. Home (Tables 2..10)
      {
        const errs = await checkInvariants(page, { checkSquaredFonts: true });
        const appHome = await page.evaluate(() => {
          const top = document.querySelector(".sq .top");
          const subs = document.querySelector(".sq .subjects");
          const start = document.querySelector(".sq .start");
          const facts = document.querySelector(".sq .facts");
          return {
            topHeight: top ? Math.round(top.getBoundingClientRect().height) : 0,
            subsHeight: subs ? Math.round(subs.getBoundingClientRect().height) : 0,
            startHeight: start ? Math.round(start.getBoundingClientRect().height) : 0,
            factsRowCount: facts ? facts.querySelectorAll(".facts__rows b").length : 0,
          };
        });
        if (Math.abs(appHome.subsHeight - refHome.subsHeight) > 2) {
          errs.push(`subsHeight diff: app=${appHome.subsHeight} ref=${refHome.subsHeight}`);
        }
        if (Math.abs(appHome.startHeight - refHome.startHeight) > 2) {
          errs.push(`startHeight diff: app=${appHome.startHeight} ref=${refHome.startHeight}`);
        }
        if (appHome.factsRowCount !== refHome.factsRowCount) {
          errs.push(
            `factsRowCount diff: app=${appHome.factsRowCount} ref=${refHome.factsRowCount}`,
          );
        }
        const file = path.join(OUT_DIR, `home-${vp.name}-${theme}.png`);
        await page.screenshot({ path: file });
        results.push({ state: `home-${vp.name}-${theme}`, file, errs });
      }

      // 2. Options drawer ("This sheet")
      await page.getByRole("button", { name: /This sheet/i }).click();
      await page.waitForTimeout(450);
      {
        const errs = await checkInvariants(page, { checkSquaredFonts: true });
        const file = path.join(OUT_DIR, `options-${vp.name}-${theme}.png`);
        await page.screenshot({ path: file });
        results.push({ state: `options-${vp.name}-${theme}`, file, errs });
      }
      await page.getByRole("button", { name: "Done" }).click();
      await page.waitForTimeout(350);

      // 3. Mixed & BODMAS on 412x915
      if (vp.name === "412x915") {
        for (const tabName of ["Mixed", "BODMAS"]) {
          await page.getByRole("tab", { name: tabName }).click();
          await page.waitForTimeout(350);
          const errs = await checkInvariants(page, { checkSquaredFonts: true });
          const file = path.join(OUT_DIR, `home-${tabName.toLowerCase()}-${vp.name}-${theme}.png`);
          await page.screenshot({ path: file });
          results.push({ state: `home-${tabName.toLowerCase()}-${vp.name}-${theme}`, file, errs });
        }
        await page.getByRole("tab", { name: "Tables" }).click();
      }
    }
  }
  return results;
}

async function runStep6Check(page, baseUrl) {
  const results = [];
  const sqUrl = `file://${path.join(ROOT, "design/squared.html")}`;

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const theme of ["light", "dark"]) {
      await page.goto(`${sqUrl}?state=stats${theme === "dark" ? "&theme=dark" : ""}`, {
        waitUntil: "load",
      });
      await page.waitForTimeout(150);
      const refStats = await page.evaluate(() => {
        const fig = document.querySelector(".sq .figures");
        const cal = document.querySelector(".sq .calendar");
        return {
          figHeight: fig ? Math.round(fig.getBoundingClientRect().height) : 0,
          calCount: cal ? cal.querySelectorAll("button").length : 0,
        };
      });

      // Empty profile on 412x915 light
      if (vp.name === "412x915" && theme === "light") {
        await page.goto(baseUrl);
        await page.evaluate(() => {
          localStorage.setItem("CapacitorStorage.sumdash.onboardingDone", "true");
        });
        await page.reload({ waitUntil: "networkidle" });
        await page.locator('[data-id="tab-stats"]').click();
        await page.waitForSelector(".sq .blank");
        await page.waitForTimeout(250);
        const errs = await checkInvariants(page, { checkSquaredFonts: true });
        const file = path.join(OUT_DIR, `stats-empty-${vp.name}-${theme}.png`);
        await page.screenshot({ path: file });
        results.push({ state: `stats-empty-${vp.name}-${theme}`, file, errs });
      }

      // Seeded profile
      await page.goto(baseUrl);
      await seedFixtureData(page);
      await page.evaluate((t) => {
        localStorage.setItem("CapacitorStorage.sumdash.theme", t);
      }, theme);
      await page.reload({ waitUntil: "networkidle" });
      await dismissRecoveryIfOpen(page);

      await page.locator('[data-id="tab-stats"]').click();
      await page.waitForSelector(".sq .calendar button");
      await page.waitForTimeout(350);

      // Tap a calendar square
      await page.locator(".sq .calendar button").last().click();
      await page.waitForSelector(".sq .daynote");

      const errs = await checkInvariants(page, { checkSquaredFonts: true });
      const appStats = await page.evaluate(() => {
        const fig = document.querySelector(".sq .figures");
        const cal = document.querySelector(".sq .calendar");
        return {
          figHeight: fig ? Math.round(fig.getBoundingClientRect().height) : 0,
          calCount: cal ? cal.querySelectorAll("button").length : 0,
        };
      });
      if (Math.abs(appStats.figHeight - refStats.figHeight) > 2) {
        errs.push(`figHeight diff: app=${appStats.figHeight} ref=${refStats.figHeight}`);
      }
      if (appStats.calCount !== 84) {
        errs.push(`calCount expected 84, got ${appStats.calCount}`);
      }
      const file = path.join(OUT_DIR, `stats-${vp.name}-${theme}.png`);
      await page.screenshot({ path: file });
      results.push({ state: `stats-${vp.name}-${theme}`, file, errs });
    }
  }
  return results;
}

async function runStep7Check(page, baseUrl) {
  const results = [];
  const sqUrl = `file://${path.join(ROOT, "design/squared.html")}`;

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    for (const theme of ["light", "dark"]) {
      await page.goto(`${sqUrl}?state=settings${theme === "dark" ? "&theme=dark" : ""}`, {
        waitUntil: "load",
      });
      await page.waitForTimeout(150);
      const refSet = await page.evaluate(() => {
        const erase = document.querySelector(".sq .erase");
        const row = document.querySelector(".sq .row");
        return {
          eraseHeight: erase ? Math.round(erase.getBoundingClientRect().height) : 0,
          eraseColor: erase ? getComputedStyle(erase).color : "",
          rowMinHeight: row ? Math.round(row.getBoundingClientRect().height) : 0,
        };
      });

      await page.goto(baseUrl);
      await seedFixtureData(page);
      await page.evaluate((t) => {
        localStorage.setItem("CapacitorStorage.sumdash.theme", t);
      }, theme);
      await page.reload({ waitUntil: "networkidle" });
      await dismissRecoveryIfOpen(page);

      await page.locator('[data-id="tab-settings"]').click();
      await page.waitForSelector(".sq .erase");
      await page.waitForTimeout(250);

      // Test White/Night toggle & Import backup with v1-backup.json on 412x915 light
      if (vp.name === "412x915" && theme === "light") {
        await page
          .locator('[aria-label="Import backup file"]')
          .setInputFiles(path.join(ROOT, "src/db/__tests__/fixtures/v1-backup.json"));
        await page.waitForTimeout(250);
      }

      const errs = await checkInvariants(page, { checkSquaredFonts: true });
      const appSet = await page.evaluate(() => {
        const erase = document.querySelector(".sq .erase");
        return {
          eraseHeight: erase ? Math.round(erase.getBoundingClientRect().height) : 0,
          eraseColor: erase ? getComputedStyle(erase).color : "",
        };
      });
      if (Math.abs(appSet.eraseHeight - refSet.eraseHeight) > 2) {
        errs.push(`eraseHeight diff: app=${appSet.eraseHeight} ref=${refSet.eraseHeight}`);
      }
      if (appSet.eraseColor !== refSet.eraseColor) {
        errs.push(`eraseColor diff: app=${appSet.eraseColor} ref=${refSet.eraseColor}`);
      }
      const file = path.join(OUT_DIR, `settings-${vp.name}-${theme}.png`);
      await page.screenshot({ path: file });
      results.push({ state: `settings-${vp.name}-${theme}`, file, errs });
    }
  }
  return results;
}

async function runStep8Check(page, baseUrl) {
  const results = [];
  await page.emulateMedia({ reducedMotion: "reduce" });

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(baseUrl);
    await seedFixtureData(page);
    await page.reload({ waitUntil: "networkidle" });
    await dismissRecoveryIfOpen(page);

    // Home under reduced motion
    const errsHome = await checkInvariants(page, { checkSquaredFonts: true });
    const homeFile = path.join(OUT_DIR, `reduced-home-${vp.name}.png`);
    await page.screenshot({ path: homeFile });
    results.push({ state: `reduced-home-${vp.name}`, file: homeFile, errs: errsHome });

    // Settings under reduced motion — verify HoldButton keeps 1.2s fill transition
    await page.locator('[data-id="tab-settings"]').click();
    await page.waitForSelector(".sq .erase");
    const errsSet = await checkInvariants(page, { checkSquaredFonts: true });
    const motionCheck = await page.evaluate(() => {
      const btn = document.querySelector(".sq .erase");
      if (!btn) return { animDur: "", eraseHoldDur: "" };
      btn.setAttribute("data-holding", "");
      const bar = btn.querySelector("i");
      const animDur = getComputedStyle(document.querySelector(".sq .scroll")).animationDuration;
      const eraseHoldDur = bar ? getComputedStyle(bar).transitionDuration : "";
      btn.removeAttribute("data-holding");
      return { animDur, eraseHoldDur };
    });
    if (motionCheck.eraseHoldDur !== "1.2s") {
      errsSet.push(
        `Expected eraseHoldDur=1.2s under reduced-motion, got ${motionCheck.eraseHoldDur}`,
      );
    }
    const setFile = path.join(OUT_DIR, `reduced-settings-${vp.name}.png`);
    await page.screenshot({ path: setFile });
    results.push({ state: `reduced-settings-${vp.name}`, file: setFile, errs: errsSet });
  }

  await page.emulateMedia({ reducedMotion: null });
  return results;
}

async function runStep9Check(page, baseUrl) {
  const results = [];
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(baseUrl);
    await seedFixtureData(page);
    await page.evaluate(() => {
      localStorage.setItem("CapacitorStorage.sumdash.theme", "light");
      localStorage.setItem("CapacitorStorage.sumdash.instantCheck", "true");
    });
    await page.reload({ waitUntil: "networkidle" });
    await dismissRecoveryIfOpen(page);

    // 1. Check 12-week SVG chart on Progress
    await page.locator('[data-id="tab-stats"]').click();
    await page.waitForSelector(".sq .chart");
    await page.waitForTimeout(300);
    const errsStats = await checkInvariants(page, { checkSquaredFonts: true });
    const statsFile = path.join(OUT_DIR, `stats-chart-${vp.name}.png`);
    await page.screenshot({ path: statsFile });
    results.push({ state: `stats-chart-${vp.name}`, file: statsFile, errs: errsStats });

    // 2. Check worked steps on wrong answer in Play
    await page.locator('[data-id="tab-home"]').click();
    await page.getByRole("button", { name: /Start sheet/i }).click();
    await page.waitForSelector(".sq .play");
    await page.locator(".sq .pad button", { hasText: /^9$/ }).click();
    await page.locator(".sq .pad button", { hasText: /^9$/ }).click();
    await page.locator(".sq .pad button", { hasText: /^9$/ }).click();
    await page.getByRole("button", { name: "Submit" }).click();
    await page.waitForSelector(".sq .fix p span");
    await page.waitForTimeout(300);
    const errsPlay = await checkInvariants(page, { checkSquaredFonts: true });
    const playFile = path.join(OUT_DIR, `play-steps-${vp.name}.png`);
    await page.screenshot({ path: playFile });
    results.push({ state: `play-steps-${vp.name}`, file: playFile, errs: errsPlay });
  }
  return results;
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
    } else if (STEP === 3) {
      const results = await runStep3Check(page, baseUrl);
      console.log(JSON.stringify({ step: 3, consoleErrors, externalRequests, results }, null, 2));
      const failed =
        consoleErrors.length > 0 ||
        externalRequests.length > 0 ||
        results.some((r) => r.errs.length > 0);
      if (failed) process.exitCode = 1;
    } else if (STEP === 4) {
      const results = await runStep4Check(page, baseUrl);
      console.log(JSON.stringify({ step: 4, consoleErrors, externalRequests, results }, null, 2));
      const failed =
        consoleErrors.length > 0 ||
        externalRequests.length > 0 ||
        results.some((r) => r.errs.length > 0);
      if (failed) process.exitCode = 1;
    } else if (STEP === 5) {
      const results = await runStep5Check(page, baseUrl);
      console.log(JSON.stringify({ step: 5, consoleErrors, externalRequests, results }, null, 2));
      const failed =
        consoleErrors.length > 0 ||
        externalRequests.length > 0 ||
        results.some((r) => r.errs.length > 0);
      if (failed) process.exitCode = 1;
    } else if (STEP === 6) {
      const results = await runStep6Check(page, baseUrl);
      console.log(JSON.stringify({ step: 6, consoleErrors, externalRequests, results }, null, 2));
      const failed =
        consoleErrors.length > 0 ||
        externalRequests.length > 0 ||
        results.some((r) => r.errs.length > 0);
      if (failed) process.exitCode = 1;
    } else if (STEP === 7) {
      const results = await runStep7Check(page, baseUrl);
      console.log(JSON.stringify({ step: 7, consoleErrors, externalRequests, results }, null, 2));
      const failed =
        consoleErrors.length > 0 ||
        externalRequests.length > 0 ||
        results.some((r) => r.errs.length > 0);
      if (failed) process.exitCode = 1;
    } else if (STEP === 8) {
      const results = await runStep8Check(page, baseUrl);
      console.log(JSON.stringify({ step: 8, consoleErrors, externalRequests, results }, null, 2));
      const failed =
        consoleErrors.length > 0 ||
        externalRequests.length > 0 ||
        results.some((r) => r.errs.length > 0);
      if (failed) process.exitCode = 1;
    } else if (STEP === 9) {
      const results = await runStep9Check(page, baseUrl);
      console.log(JSON.stringify({ step: 9, consoleErrors, externalRequests, results }, null, 2));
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
