#!/usr/bin/env node
// UI-5 visual-state capture harness.
//
// Drives the renderer through the development-only preview bridge using the
// `?scenario=` param added in src/platform/preview-bridge.ts, and screenshots
// each state at the required viewports. NOT runtime acceptance — the preview
// bridge is a simulator; native-window capture is done later behind the G1 gate.
//
// Usage:
//   1. In one terminal:  npm run dev -- --host 127.0.0.1 --port 5199
//   2. In another:       node scripts/capture-ui-states.mjs [baseURL]
//                        (default baseURL http://127.0.0.1:5199)
//
// Requires Playwright. If it is not installed the script prints install
// guidance and exits non-zero without failing the build.
//
// Output: artifacts/ui-states/<viewport>/<scenario>.png

import { mkdir } from "node:fs/promises";
import { join } from "node:path";

const BASE_URL = process.argv[2] || "http://127.0.0.1:5199";
const OUT_DIR = join(process.cwd(), "artifacts", "ui-states");

// Viewports required by the UI build plan.
const VIEWPORTS = [
  { name: "wide-1180x760", width: 1180, height: 760, dsf: 1 },
  { name: "min-760x540", width: 760, height: 540, dsf: 1 },
  { name: "narrow-390x844", width: 390, height: 844, dsf: 1 },
];

// Scenarios the preview bridge can drive (see preview-bridge playScenario).
// zoom / reduced-motion are captured as variants of the `ready` scenario.
const SCENARIOS = [
  "no-project",
  "stopped",
  "starting",
  "ready",
  "streaming",
  "approval",
  "error",
  "recovery",
];

const SETTLE_MS = 900; // let the scenario's timed emits land before capture

async function main() {
  let chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    console.error(
      [
        "Playwright is not installed — the UI-5 capture harness needs it.",
        "Install it in the project, then re-run:",
        "  npm i -D playwright && npx playwright install chromium",
        "  node scripts/capture-ui-states.mjs",
        "",
        "The scenarios are wired and ready; only the capture backend is missing.",
      ].join("\n"),
    );
    process.exit(2);
  }

  const browser = await chromium.launch();
  const shots = [];

  for (const vp of VIEWPORTS) {
    await mkdir(join(OUT_DIR, vp.name), { recursive: true });
    for (const scenario of SCENARIOS) {
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        deviceScaleFactor: vp.dsf,
        reducedMotion: "no-preference",
      });
      const page = await context.newPage();
      await page.goto(`${BASE_URL}/?scenario=${scenario}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(SETTLE_MS);
      const out = join(OUT_DIR, vp.name, `${scenario}.png`);
      await page.screenshot({ path: out });
      shots.push(out);
      await context.close();
    }
  }

  // Accessibility variants on the ready state: 200% zoom + reduced motion.
  const zoomCtx = await browser.newContext({ viewport: { width: 1180, height: 760 }, deviceScaleFactor: 2 });
  const zoomPage = await zoomCtx.newPage();
  await zoomPage.goto(`${BASE_URL}/?scenario=ready`, { waitUntil: "networkidle" });
  await zoomPage.waitForTimeout(SETTLE_MS);
  await zoomPage.screenshot({ path: join(OUT_DIR, "wide-1180x760", "ready-zoom200.png") });
  shots.push(join(OUT_DIR, "wide-1180x760", "ready-zoom200.png"));
  await zoomCtx.close();

  const rmCtx = await browser.newContext({ viewport: { width: 1180, height: 760 }, reducedMotion: "reduce" });
  const rmPage = await rmCtx.newPage();
  await rmPage.goto(`${BASE_URL}/?scenario=streaming`, { waitUntil: "networkidle" });
  await rmPage.waitForTimeout(SETTLE_MS);
  await rmPage.screenshot({ path: join(OUT_DIR, "wide-1180x760", "streaming-reduced-motion.png") });
  shots.push(join(OUT_DIR, "wide-1180x760", "streaming-reduced-motion.png"));
  await rmCtx.close();

  await browser.close();
  console.log(`Captured ${shots.length} screenshots under ${OUT_DIR}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
