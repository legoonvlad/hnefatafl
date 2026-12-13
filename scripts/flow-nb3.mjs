import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, statSync, openSync, readSync, closeSync, unlinkSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, extname, join } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = await import(
  pathToFileURL("D:/AI Agents/Codex/integrations/flow-mcp/node_modules/playwright-core/index.mjs").href
);

function getFlowBridgeCdpUrl() {
  const pidFile = join(process.env.LOCALAPPDATA || "", "FlowBridge", "runtime", "session.pid");
  if (!existsSync(pidFile)) {
    throw new Error("FlowBridge session.pid not found. Start FlowBridge first.");
  }
  const meta = JSON.parse(readFileSync(pidFile, "utf8"));
  if (!meta.cdp_port) throw new Error("No cdp_port in FlowBridge session.pid");
  return `http://127.0.0.1:${meta.cdp_port}`;
}

const pause = (page, ms) => page.waitForTimeout(ms);

async function scrollToTop(page) {
  await page.evaluate(() => document.querySelectorAll(".page-container").forEach((e) => (e.scrollTop = 0)));
  await pause(page, 350);
}

async function dismissOverlays(page) {
  await page.keyboard.press("Escape").catch(() => {});
  await pause(page, 200);
}

async function ensureSettingsOpen(page) {
  const imgRadio = page.getByRole("radio", { name: /Изображение|Image/i }).first();
  if (await imgRadio.isVisible().catch(() => false)) return;
  await page.locator(".settings-trigger-button").first().click({ timeout: 5000 });
  await imgRadio.waitFor({ state: "visible", timeout: 4000 });
}

async function pickRadio(page, pattern) {
  const radio = page.getByRole("radio", { name: pattern }).first();
  await radio.waitFor({ state: "visible", timeout: 4000 });
  const checked = await radio.getAttribute("aria-checked");
  const isChecked = checked === "true" || (await radio.isChecked().catch(() => false));
  if (!isChecked) {
    await radio.click({ timeout: 4000 });
    await pause(page, 350);
  }
}

async function configureNanoBanana3(page, { aspect = "16:9", resolution = "2K", thinking = "Высокий", variants = "x1" }) {
  await ensureSettingsOpen(page);
  await pickRadio(page, /^Изображение$|^Image$/i);

  // Model family -> Nano Banana 3
  const modelBtn = page.locator('[aria-label*="семейство моделей" i], [aria-label*="model family" i]').first();
  const modelText = (await modelBtn.innerText().catch(() => "")).trim();
  if (!/Nano Banana 3/i.test(modelText)) {
    await modelBtn.click({ timeout: 4000 });
    await pause(page, 300);
    const nb3 = page.locator(".mat-mdc-menu-item").filter({ hasText: /Nano Banana 3/i }).first();
    await nb3.waitFor({ state: "visible", timeout: 4000 });
    await nb3.click({ timeout: 4000 });
    await pause(page, 400);
  }

  // Aspect ratio
  const arBtn = page.locator(".aspect-ratio-menu-trigger").first();
  const arText = (await arBtn.innerText().catch(() => "")).trim();
  if (!new RegExp(`\\b${aspect}\\b`).test(arText)) {
    await arBtn.click({ timeout: 4000 });
    await pause(page, 300);
    const arItem = page.locator(".mat-mdc-menu-item").filter({ hasText: new RegExp(`^${aspect}\\b`) }).first();
    await arItem.waitFor({ state: "visible", timeout: 4000 });
    await arItem.click({ timeout: 4000 });
    await pause(page, 350);
  }

  // Resolution 2K, Thinking Высокий, Variants x1
  await pickRadio(page, new RegExp(`^${resolution}$`, "i"));
  await pickRadio(page, new RegExp(`^${thinking}$|^High$`, "i"));
  await pickRadio(page, new RegExp(`^${variants}$`, "i"));
  await pause(page, 400);

  // Verify credit cost is 0
  const costText = await page.locator('a[href*="g1_ai_credit_menu"]').first().innerText().catch(() => "0");
  const cost = Number(costText.replace(/[^\d]/g, "") || "0");
  if (cost > 0) {
    throw new Error(`Flow quoted ${cost} credits (expected 0). Aborting to protect user credits.`);
  }

  // Close settings popover cleanly
  await page.keyboard.press("Escape");
  await pause(page, 300);
}

async function clearComposer(page) {
  // Remove any attached ingredient chips
  for (let i = 0; i < 8; i++) {
    const removeChip = page
      .locator('[aria-label*="Удалить" i], [aria-label*="Remove" i]')
      .filter({ hasText: /close|cancel|clear/i })
      .first();
    // Specifically target chips inside the prompt area (above/near .ProseMirror)
    const chipClose = page.locator("flow-ingredient-chip button, .ingredient-chip button, [class*=ingredient] button[aria-label]").first();
    if (await chipClose.isVisible().catch(() => false)) {
      await chipClose.click({ timeout: 2000 }).catch(() => {});
      await pause(page, 200);
    } else if (await removeChip.isVisible().catch(() => false)) {
      await removeChip.click({ timeout: 2000 }).catch(() => {});
      await pause(page, 200);
    } else {
      break;
    }
  }
  const clearBtn = page.locator('[aria-label*="Очистить" i], [aria-label*="Clear prompt" i]').first();
  if (await clearBtn.isVisible().catch(() => false)) {
    await clearBtn.click({ timeout: 2000 }).catch(() => {});
    await pause(page, 250);
  }
}

async function uploadAndAttachReference(page, filePath, tag) {
  if (!existsSync(filePath)) throw new Error(`Reference file not found: ${filePath}`);
  const uniqueName = `nb3-${tag}-${Date.now().toString(36)}${extname(filePath).toLowerCase()}`;
  const staged = join(mkdtempSync(join(tmpdir(), "nb3-ref-")), uniqueName);
  copyFileSync(filePath, staged);

  await scrollToTop(page);
  await page.locator('[aria-label*="Меню добавления медиаконтента" i], [aria-label="Add media menu" i]').first().click({ timeout: 5000 });
  await pause(page, 350);

  const chooserPromise = page.waitForEvent("filechooser", { timeout: 10000 });
  const uploadItem = page.locator('.mat-mdc-menu-item, [role="menuitem"]').filter({ hasText: /Загрузить|Upload/i }).first();
  await uploadItem.waitFor({ state: "visible", timeout: 4000 });
  await uploadItem.click({ timeout: 5000 });
  const chooser = await chooserPromise;
  await chooser.setFiles(staged);

  // Wait for upload tile to appear with data-media-id
  const tile = page.locator(`flow-grid-tile-container[aria-label="${uniqueName}"]:has([data-media-id])`).first();
  await tile.waitFor({ state: "attached", timeout: 60000 });
  await pause(page, 900);

  // Open ingredients picker and attach it
  await page.locator('[aria-label*="Добавить ингредиенты" i], [aria-label*="Add ingredients" i]').first().click({ timeout: 5000 });
  const list = page.locator('[role="listbox"]').first();
  await list.waitFor({ state: "visible", timeout: 6000 });
  await pause(page, 400);

  const option = list.locator('[role="option"]').filter({ hasText: new RegExp(uniqueName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") }).first();
  await option.waitFor({ state: "visible", timeout: 6000 });
  await option.click({ timeout: 4000 });
  await pause(page, 350);

  const addBtn = page.getByRole("button", { name: /Добавить в запрос|Add to prompt/i }).first();
  if (await addBtn.isVisible().catch(() => false)) {
    await addBtn.click({ timeout: 3000 });
  }
  await list.waitFor({ state: "hidden", timeout: 6000 }).catch(() => {});
  await pause(page, 400);
}

const TILE_ID_JS = `(tile) => {
  const mediaEl = tile.querySelector("[data-media-id]") || tile.querySelector("img[src]");
  const id = mediaEl && (mediaEl.getAttribute("data-media-id") || mediaEl.getAttribute("src")?.match(/[0-9a-f]{8}-[0-9a-f-]{27}/)?.[0]);
  if (id) return id;
  const title = tile.getAttribute("aria-label");
  return title ? "title:" + title : undefined;
}`;

async function snapshotTileIds(page) {
  return page.evaluate((js) => {
    const fn = eval(js);
    return [...document.querySelectorAll("flow-grid-tile-container")].map(fn).filter(Boolean);
  }, TILE_ID_JS);
}

function extensionOf(file) {
  const head = Buffer.alloc(12);
  const fd = openSync(file, "r");
  try {
    readSync(fd, head, 0, 12, 0);
  } finally {
    closeSync(fd);
  }
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return ".jpeg";
  if (head[0] === 0x89 && head.subarray(1, 4).toString("latin1") === "PNG") return ".png";
  if (head.subarray(0, 4).toString("latin1") === "RIFF" && head.subarray(8, 12).toString("latin1") === "WEBP") return ".webp";
  return ".png";
}

function downloadsNow(dlDir) {
  const seen = new Set();
  for (const dir of [dlDir, join(homedir(), "Downloads")]) {
    if (existsSync(dir)) {
      for (const f of readdirSync(dir)) seen.add(`${dir}/${f}`);
    }
  }
  return seen;
}

async function waitForDownloadedFile(page, dlDir, before, timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs;
  let stable;
  while (Date.now() < deadline) {
    await pause(page, 900);
    for (const dir of [dlDir, join(homedir(), "Downloads")]) {
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir)) {
        if (before.has(`${dir}/${f}`) || f.endsWith(".crdownload") || f.startsWith(".")) continue;
        const p = join(dir, f);
        const size = statSync(p).size;
        if (stable?.path === p && stable.size === size && size > 0) return p;
        stable = { path: p, size };
      }
    }
  }
  throw new Error("Timed out waiting for downloaded file from Flow.");
}

async function downloadTileById(page, mediaId, outBasePath) {
  const dlDir = mkdtempSync(join(tmpdir(), "nb3-dl-"));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Browser.setDownloadBehavior", { behavior: "allowAndName", downloadPath: dlDir, eventsEnabled: true }).catch(() => {});

  await scrollToTop(page);
  await pause(page, 1200);

  let tile;
  if (mediaId.startsWith("title:")) {
    const prefix = mediaId.slice(6, 36).replace(/"/g, '\\"');
    tile = page.locator(`flow-grid-tile-container[aria-label^="${prefix}"]:has(img)`).first();
  } else {
    tile = page.locator(`flow-grid-tile-container:has([data-media-id="${mediaId}"]), flow-grid-tile-container:has([src*="${mediaId}"])`).first();
  }
  if (!(await tile.count())) {
    tile = page.locator("flow-grid-tile-container:has(img)").first();
  }
  await tile.waitFor({ state: "visible", timeout: 15000 });
  await tile.scrollIntoViewIfNeeded();
  const box = await tile.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await pause(page, 700);
  }

  const before = downloadsNow(dlDir);
  const more = tile.locator('[aria-label*="Дополнительные параметры" i], [aria-label="More options" i]').first();
  if (await more.isVisible().catch(() => false)) {
    await more.click({ timeout: 4000 });
  } else {
    await tile.click({ button: "right" });
  }
  await pause(page, 350);

  const dlItem = page.locator('.mat-mdc-menu-item, [role="menuitem"]').filter({ hasText: /Скачать|Download/i }).first();
  await dlItem.waitFor({ state: "visible", timeout: 5000 });
  await dlItem.click({ timeout: 4000 });
  await pause(page, 400);

  // Check if a resolution submenu appeared (e.g., 2K / Исходный / Original / 4K)
  const subItem = page
    .locator('.mat-mdc-menu-item:not([aria-disabled="true"]), [role="menuitem"]:not([aria-disabled="true"])')
    .filter({ hasText: /2K|Исходн|Original/i })
    .first();
  if (await subItem.isVisible().catch(() => false)) {
    await subItem.click({ timeout: 4000 });
  }

  const downloaded = await waitForDownloadedFile(page, dlDir, before);
  const ext = extensionOf(downloaded);
  const finalPath = `${outBasePath}${ext}`;
  mkdirSync(join(finalPath, ".."), { recursive: true });
  copyFileSync(downloaded, finalPath);
  try { unlinkSync(downloaded); } catch {}
  await page.keyboard.press("Escape").catch(() => {});
  return finalPath;
}

export async function runNanoBanana3Job({
  name,
  aspect = "16:9",
  resolution = "2K",
  thinking = "Высокий",
  references = [],
  prompt,
  outBasePath,
}) {
  const cdpUrl = getFlowBridgeCdpUrl();
  const browser = await chromium.connectOverCDP(cdpUrl);
  try {
    const context = browser.contexts()[0];
    const page = context.pages().find((p) => /flow\.google\.com/.test(p.url())) || context.pages()[0];
    if (!page) throw new Error("No open Flow tab found in FlowBridge.");

    // If Flow is on the project list home page, open the first project
    if (!(await page.locator(".ProseMirror").first().isVisible().catch(() => false))) {
      const openProj = page
        .locator('a[aria-label*="Открыть проект" i], a[aria-label*="Open project" i], button[aria-label*="Открыть проект" i], button[aria-label*="Open project" i]')
        .first();
      await openProj.waitFor({ state: "visible", timeout: 10000 });
      await openProj.click({ timeout: 8000 });
      await page.locator(".ProseMirror").first().waitFor({ state: "visible", timeout: 25000 });
      await pause(page, 1000);
    }

    await dismissOverlays(page);
    await clearComposer(page);
    await configureNanoBanana3(page, { aspect, resolution, thinking, variants: "x1" });

    for (let i = 0; i < references.length; i++) {
      await uploadAndAttachReference(page, references[i], `${name}-r${i + 1}`);
    }

    // Type flattened prompt into ProseMirror
    const box = page.locator(".ProseMirror").first();
    await box.click({ timeout: 5000 });
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.press("Backspace");
    const singleLine = prompt.replace(/\s*\n+\s*/g, " ").trim();
    await page.keyboard.insertText(singleLine);
    await pause(page, 500);

    await scrollToTop(page);
    const beforeIds = await snapshotTileIds(page);

    const startBtn = page.locator('[aria-label="Начать генерацию"], [aria-label="Start generation"]').first();
    await startBtn.waitFor({ state: "visible", timeout: 5000 });
    if (!(await startBtn.isEnabled())) {
      throw new Error(`Start generation button stayed disabled for job "${name}"`);
    }
    await startBtn.click({ timeout: 5000 });
    console.log(`[nb3] Started job "${name}" (${aspect}, ${resolution}, ${thinking})...`);
    await pause(page, 2000);

    const deadline = Date.now() + 210_000;
    let newId = null;
    while (Date.now() < deadline) {
      await pause(page, 2500);
      const tiles = await page.evaluate((js) => {
        const fn = eval(js);
        return [...document.querySelectorAll("flow-grid-tile-container")].slice(0, 6).map((t) => ({
          id: fn(t),
          mediaId: t.querySelector("[data-media-id]")?.getAttribute("data-media-id") || null,
          kind: t.querySelector("flow-image-tile") ? "image" : "other",
          label: t.getAttribute("aria-label") || "",
          busy: /\d+%/.test(t.innerText || ""),
          err: !!t.querySelector("flow-error-tile"),
        }));
      }, TILE_ID_JS);

      const candidate = tiles.find(
        (t) =>
          (t.mediaId || t.id) &&
          !beforeIds.includes(t.id) &&
          !beforeIds.includes(t.mediaId) &&
          !t.label.startsWith("nb3-") &&
          !t.busy &&
          !t.err &&
          t.kind === "image"
      );
      if (candidate) {
        newId = candidate.mediaId || candidate.id;
        break;
      }
      const errTile = tiles.find((t) => t.id && !beforeIds.includes(t.id) && t.err);
      if (errTile) {
        throw new Error(`Flow reported generation error on job "${name}".`);
      }
    }

    if (!newId) throw new Error(`Timed out waiting for Nano Banana 3 result for "${name}".`);
    const saved = await downloadTileById(page, newId, outBasePath);
    console.log(`[nb3] Saved "${name}" -> ${saved}`);
    await clearComposer(page);
    return saved;
  } finally {
    await browser.close();
  }
}

// CLI entry: node flow-nb3.mjs <manifest.json> [jobName] | --download-id <mediaId> <outBasePath>
if (process.argv[1] && process.argv[1].endsWith("flow-nb3.mjs") && process.argv[2] === "--download-id") {
  const browser = await chromium.connectOverCDP(getFlowBridgeCdpUrl());
  try {
    const page = browser.contexts()[0].pages().find((p) => /flow\.google\.com/.test(p.url())) || browser.contexts()[0].pages()[0];
    const saved = await downloadTileById(page, process.argv[3], process.argv[4]);
    console.log("[nb3] Downloaded id ->", saved);
  } finally {
    await browser.close();
  }
} else if (process.argv[1] && process.argv[1].endsWith("flow-nb3.mjs") && process.argv[2] === "--download-latest") {
  const browser = await chromium.connectOverCDP(getFlowBridgeCdpUrl());
  try {
    const page = browser.contexts()[0].pages().find((p) => /flow\.google\.com/.test(p.url())) || browser.contexts()[0].pages()[0];
    await scrollToTop(page);
    const ids = await snapshotTileIds(page);
    if (!ids.length) throw new Error("No tiles found.");
    const saved = await downloadTileById(page, ids[0], process.argv[3]);
    console.log("[nb3] Downloaded latest ->", saved);
    await clearComposer(page);
  } finally {
    await browser.close();
  }
} else if (process.argv[1] && process.argv[1].endsWith("flow-nb3.mjs") && process.argv[2]) {
  const jobs = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const filter = process.argv[3];
  for (const job of jobs) {
    if (filter && job.name !== filter) continue;
    await runNanoBanana3Job(job);
  }
}
