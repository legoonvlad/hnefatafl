import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import { encodePosition, GUARD, KING, RAIDER } from "../src/engine.js";

const { chromium } = await import(
  pathToFileURL("D:/AI Agents/Codex/integrations/flow-mcp/node_modules/playwright-core/index.mjs").href
);

const OUT = "d:/AI Agents/Codex/Hnefatafl/v6/output";
mkdirSync(OUT, { recursive: true });

const URL_PREVIEW = "http://localhost:4177/";
const URL_STANDALONE = "file:///d:/AI%20Agents/Codex/Hnefatafl/%D0%98%D0%B3%D1%80%D0%B0%D1%82%D1%8C-v6.html";

const browser = await chromium.launch({ channel: "chrome", headless: true });

function boxesOverlap(a, b, pad = 0) {
  return !(
    a.x + a.width - pad <= b.x ||
    b.x + b.width - pad <= a.x ||
    a.y + a.height - pad <= b.y ||
    b.y + b.height - pad <= a.y
  );
}

try {
  // 1. Real 1080p browser viewport (1920x940 — tabs/address bar accounted for!)
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 940 } });
  const page = await ctx.newPage();
  const errors = [];
  const failed = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(String(err)));
  page.on("requestfailed", (req) => failed.push(`${req.url()} (${req.failure()?.errorText})`));

  await page.goto(URL_PREVIEW, { waitUntil: "networkidle" });
  await page.waitForFunction(() => {
    const v = document.getElementById("voyage");
    return !v || v.classList.contains("arrived") || getComputedStyle(v).visibility === "hidden";
  }, { timeout: 10000 });
  await page.waitForTimeout(450);

  // Check 1: Staged opening board & centered "НАЧАТЬ ПАРТИЮ" CTA (NO auto-opened modal!)
  const welcomeCheck = await page.evaluate(() => {
    const openDialogs = document.querySelectorAll("dialog[open]").length;
    const pieces = document.querySelectorAll(".grid .medallion").length;
    const stone = document.querySelector(".stone-field")?.getBoundingClientRect();
    const btn = document.querySelector(".start-match-btn")?.getBoundingClientRect();
    const label = document.querySelector(".start-match-btn .rune-cta-label");
    const labelRect = label?.getBoundingClientRect();
    const labelSvgs = label ? label.querySelectorAll("svg").length : -1;
    const tornMask = !!document.querySelector("#world-torn-mask");
    return {
      openDialogs,
      pieces,
      tornMask,
      labelSvgs,
      labelText: label?.innerText?.trim() || "",
      btnCenterDx: stone && btn ? Math.abs((btn.x + btn.width / 2) - (stone.x + stone.width / 2)) : 999,
      btnCenterDy: stone && btn ? Math.abs((btn.y + btn.height / 2) - (stone.y + stone.height / 2)) : 999,
      labelCenterDx: btn && labelRect ? Math.abs((labelRect.x + labelRect.width / 2) - (btn.x + btn.width / 2)) : 999,
    };
  });
  console.log("Check 1 (Welcome staged board):", JSON.stringify(welcomeCheck));
  if (
    welcomeCheck.openDialogs !== 0 ||
    welcomeCheck.pieces !== 37 ||
    welcomeCheck.tornMask ||
    welcomeCheck.labelSvgs !== 0 ||
    welcomeCheck.btnCenterDx > 2 ||
    welcomeCheck.btnCenterDy > 2 ||
    welcomeCheck.labelCenterDx > 2.5
  ) {
    throw new Error("Check 1 failed: " + JSON.stringify(welcomeCheck));
  }
  await page.screenshot({ path: `${OUT}/verify-welcome-v6.png` });

  // Check 2: Click centered "НАЧАТЬ ПАРТИЮ" -> opens "Новая сага", verify button label centered & zero arrows
  await page.locator(".start-match-btn").click();
  await page.waitForSelector("dialog.dialog[open]", { timeout: 4000 });
  await page.waitForTimeout(300);

  const modalBtnCheck = await page.evaluate(() => {
    const title = document.querySelector("dialog.dialog[open] #dialog-title")?.innerText?.trim() || "";
    const btn = document.querySelector("dialog.dialog[open] .rune-cta-btn");
    const label = btn?.querySelector(".rune-cta-label");
    const btnRect = btn?.getBoundingClientRect();
    const labelRect = label?.getBoundingClientRect();
    const body = document.querySelector("dialog.dialog[open] .dialog-body");
    return {
      title,
      labelText: label?.innerText?.trim() || "",
      labelSvgs: label ? label.querySelectorAll("svg").length : -1,
      centerDx: btnRect && labelRect ? Math.abs((labelRect.x + labelRect.width / 2) - (btnRect.x + btnRect.width / 2)) : 999,
      vOverflow: body ? body.scrollHeight > body.clientHeight + 1 : true,
      hOverflow: body ? body.scrollWidth > body.clientWidth + 1 : true,
    };
  });
  console.log("Check 2 (New Game modal CTA):", JSON.stringify(modalBtnCheck));
  if (
    modalBtnCheck.title !== "Новая сага" ||
    modalBtnCheck.labelSvgs !== 0 ||
    modalBtnCheck.centerDx > 2.5 ||
    modalBtnCheck.vOverflow ||
    modalBtnCheck.hOverflow
  ) {
    throw new Error("Check 2 failed: " + JSON.stringify(modalBtnCheck));
  }
  await page.screenshot({ path: `${OUT}/verify-newgame-v6.png` });
  await page.locator("dialog.dialog[open] .sigil-levels").screenshot({ path: `${OUT}/verify-sigils-v6.png` });

  // Start match from modal -> verify overlay dismissed & opening move works
  await page.locator("dialog.dialog[open] .rune-cta-btn").click();
  await page.waitForTimeout(350);
  const startedCheck = await page.evaluate(() => ({
    openDialogs: document.querySelectorAll("dialog[open]").length,
    hasStartOverlay: !!document.querySelector(".start-match-overlay"),
  }));
  if (startedCheck.openDialogs !== 0 || startedCheck.hasStartOverlay) {
    throw new Error("Match did not start cleanly: " + JSON.stringify(startedCheck));
  }

  // Make an opening move
  await page.locator('[data-square="3"]').click();
  await page.waitForTimeout(160);
  await page.locator('[data-square="36"]').click();
  await page.waitForTimeout(750);
  const hasLastMove = await page.evaluate(() => !!document.querySelector(".last-move-overlay .last-move-line"));
  if (!hasLastMove) throw new Error("Opening move did not register after starting match");

  // Capture 1920x940 gameplay web layout
  await page.screenshot({ path: `${OUT}/verify-web-1920x940-v6.png` });

  // Check 4: Rules full-width centered intro + uppercase card headings + ancient board backdrop + back-to-top
  await page.evaluate(() => {
    const el = document.querySelector("#rules");
    if (el) window.scrollTo({ top: el.offsetTop - 60, behavior: "instant" });
  });
  await page.waitForTimeout(500);
  const rulesCheck = await page.evaluate(() => {
    const rulesEl = document.querySelector("#rules");
    const intro = document.querySelector(".rules-intro");
    const introRect = intro?.getBoundingClientRect();
    const gridRect = document.querySelector(".rules-folio-grid")?.getBoundingClientRect();
    const bgImg = document.querySelector(".rules-hero-art img");
    const codexImg = document.querySelector(".extended-rules-art img");
    const sealCount = document.querySelectorAll(".rule-folio-seal").length;
    const h3 = document.querySelector(".rule-folio-head h3");
    return {
      introWidth: introRect ? Math.round(introRect.width) : 0,
      gridWidth: gridRect ? Math.round(gridRect.width) : 0,
      widthDiff: introRect && gridRect ? Math.abs(introRect.width - gridRect.width) : 999,
      leftDiff: introRect && gridRect ? Math.abs(introRect.x - gridRect.x) : 999,
      introTextAlign: intro ? getComputedStyle(intro).textAlign : "",
      h3Transform: h3 ? getComputedStyle(h3).textTransform : "",
      sealCount,
      bgLoaded: !!(bgImg && bgImg.complete && bgImg.naturalWidth > 0),
      bgNatural: bgImg ? `${bgImg.naturalWidth}x${bgImg.naturalHeight}` : "none",
      codexLoaded: !!(codexImg && codexImg.complete && codexImg.naturalWidth > 0),
      codexNatural: codexImg ? `${codexImg.naturalWidth}x${codexImg.naturalHeight}` : "none",
    };
  });
  console.log("Check 4 (Rules hero, cards & codex runestone):", JSON.stringify(rulesCheck));
  if (
    rulesCheck.widthDiff > 2 ||
    rulesCheck.leftDiff > 2 ||
    rulesCheck.introTextAlign !== "center" ||
    rulesCheck.h3Transform !== "uppercase" ||
    rulesCheck.sealCount !== 0 ||
    !rulesCheck.bgLoaded ||
    !rulesCheck.codexLoaded
  ) {
    throw new Error("Check 4 failed: " + JSON.stringify(rulesCheck));
  }
  await page.screenshot({ path: `${OUT}/verify-rules-top-v6.png` });
  await page.locator(".rules-folio-grid").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${OUT}/verify-rules-cards-v6.png` });
  await page.locator(".extended-rules-block").scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  await page.locator(".extended-rules-block").screenshot({ path: `${OUT}/verify-extended-codex-v6.png` });

  // Verify back-to-top
  const scrollBefore = await page.evaluate(() => window.scrollY);
  await page.locator(".back-to-top").click();
  await page.waitForTimeout(800);
  const scrollAfter = await page.evaluate(() => window.scrollY);
  if (scrollBefore < 300 || scrollAfter > 10) {
    throw new Error(`Back-to-top failed: before=${scrollBefore}, after=${scrollAfter}`);
  }

  // Check 3: Multi-viewport web layout checks across 6 viewports
  const viewports = [
    { name: "2560x1080", width: 2560, height: 1080, shot: "verify-web-2560x1080-v6.png" },
    { name: "1920x940", width: 1920, height: 940, shot: null },
    { name: "1440x900", width: 1440, height: 900, shot: null },
    { name: "1280x800", width: 1280, height: 800, shot: "verify-web-1280x800-v6.png" },
    { name: "900x1024", width: 900, height: 1024, shot: "verify-web-tablet-v6.png" },
    { name: "390x844", width: 390, height: 844, shot: null },
  ];

  for (const vp of viewports) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(250);

    const layout = await page.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth;
      const mast = document.querySelector(".mast")?.getBoundingClientRect();
      const dock = document.querySelector(".arena-hud-dock")?.getBoundingClientRect();
      const stone = document.querySelector(".stone-field")?.getBoundingClientRect();
      const leftPlaque = document.querySelector(".hud-plaque.hud-factions")?.getBoundingClientRect();
      const rightStack = document.querySelector(".hud-right-stack")?.getBoundingClientRect();
      const factionCards = [...document.querySelectorAll(".faction-card")].map((card) => {
        const b = card.querySelector(".faction-meta b")?.getBoundingClientRect();
        const s = card.querySelector(".shield-counter")?.getBoundingClientRect();
        return {
          text: card.querySelector(".faction-meta b")?.innerText?.trim() || "",
          overlapShield: b && s ? b.right > s.left + 1 : false,
        };
      });
      return { overflow, mast, dock, stone, leftPlaque, rightStack, factionCards };
    });

    if (layout.overflow) {
      throw new Error(`Horizontal overflow at ${vp.name}!`);
    }

    if (vp.width >= 1120) {
      const mastLeftDiff = Math.abs(layout.mast.x - layout.dock.x);
      const mastRightDiff = Math.abs((layout.mast.x + layout.mast.width) - (layout.dock.x + layout.dock.width));
      const leftHitsBoard = boxesOverlap(layout.leftPlaque, layout.stone, 2);
      const rightHitsBoard = boxesOverlap(layout.rightStack, layout.stone, 2);
      const textHitsShield = layout.factionCards.some((c) => c.overlapShield);
      console.log(`Viewport ${vp.name}:`, JSON.stringify({ mastLeftDiff, mastRightDiff, leftHitsBoard, rightHitsBoard, textHitsShield }));
      if (mastLeftDiff > 2 || mastRightDiff > 2 || leftHitsBoard || rightHitsBoard || textHitsShield) {
        throw new Error(`Desktop layout issue at ${vp.name}: ` + JSON.stringify({ mastLeftDiff, mastRightDiff, leftHitsBoard, rightHitsBoard, textHitsShield }));
      }
    } else {
      console.log(`Viewport ${vp.name}: overflow=${layout.overflow}, cards=${JSON.stringify(layout.factionCards)}`);
    }

    if (vp.shot) {
      await page.screenshot({ path: `${OUT}/${vp.shot}` });
    }
  }

  // Check 4b: Trigger King Escape victory via #saga= hash to inspect new FinaleOverlay highlight showcase
  const winBoard = new Uint8Array(121);
  winBoard[1] = KING;
  [3, 4, 5, 6, 7, 16, 33, 44, 55, 66, 77, 56, 43, 54, 65, 76, 87, 64, 104, 113, 114, 115, 116].forEach((sq) => {
    winBoard[sq] = RAIDER;
  });
  [38, 48, 49, 50, 59, 61, 70, 71].forEach((sq) => {
    winBoard[sq] = GUARD;
  });
  const encodedPos = encodePosition({ board: winBoard, turn: GUARD }, GUARD, "easy", "ai");
  await page.setViewportSize({ width: 1920, height: 940 });
  await page.goto(`${URL_PREVIEW}#saga=${encodedPos}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await page.locator('[data-square="1"]').click();
  await page.waitForTimeout(150);
  await page.locator('[data-square="0"]').click();
  await page.waitForSelector(".finale-overlay.is-stage-summary", { timeout: 6000 });
  await page.waitForTimeout(550);

  const finaleCheck = await page.evaluate(() => {
    const bigNums = [...document.querySelectorAll(".finale-big-num")];
    const sizes = bigNums.map((el) => parseFloat(getComputedStyle(el).fontSize));
    const oldStatCells = document.querySelectorAll(".finale-stat-cell").length;
    const oldPlyBadge = document.querySelectorAll(".finale-ply-badge").length;
    return {
      bigNumCount: bigNums.length,
      minBigNumPx: sizes.length ? Math.min(...sizes) : 0,
      oldStatCells,
      oldPlyBadge,
    };
  });
  console.log("Check 4b (FinaleOverlay highlight showcase):", JSON.stringify(finaleCheck));
  if (finaleCheck.bigNumCount < 2 || finaleCheck.minBigNumPx < 28 || finaleCheck.oldStatCells !== 0 || finaleCheck.oldPlyBadge !== 0) {
    throw new Error("FinaleOverlay check failed: " + JSON.stringify(finaleCheck));
  }
  await page.screenshot({ path: `${OUT}/verify-finale-v6.png` });

  // Check 4c: Mobile Portrait (390x740 Telegram WebView & 360x680 compact Android) + Mobile Landscape (844x390 & 740x360)
  const mpCtx = await browser.newContext({ viewport: { width: 390, height: 740 }, hasTouch: true, isMobile: true });
  const mp = await mpCtx.newPage();
  const mpErrs = [];
  mp.on("console", (m) => { if (m.type() === "error") mpErrs.push(m.text()); });
  mp.on("pageerror", (e) => mpErrs.push(String(e)));

  await mp.goto(URL_PREVIEW, { waitUntil: "networkidle" });
  await mp.waitForFunction(() => {
    const v = document.getElementById("voyage");
    return !v || v.classList.contains("arrived") || getComputedStyle(v).visibility === "hidden";
  }, { timeout: 10000 });
  await mp.waitForTimeout(450);

  const mpWelcome = await mp.evaluate(() => {
    const overflow = document.documentElement.scrollWidth > window.innerWidth;
    const menu = document.querySelector(".mobile-menu")?.getBoundingClientRect();
    const topHud = document.querySelector(".mobile-hud-top")?.getBoundingClientRect();
    const stone = document.querySelector(".stone-field")?.getBoundingClientRect();
    const actionRow = document.querySelector(".mob-action-row")?.getBoundingClientRect();
    const btn = document.querySelector(".start-match-btn")?.getBoundingClientRect();
    const label = document.querySelector(".start-match-btn .rune-cta-label")?.getBoundingClientRect();
    return {
      overflow,
      menuRight: menu ? Math.round(menu.right) : 999,
      stoneW: stone ? Math.round(stone.width) : 0,
      stoneCenterDx: stone ? Math.abs((stone.x + stone.width / 2) - window.innerWidth / 2) : 999,
      labelHeight: label ? Math.round(label.height) : 999,
      btnInsideStone: !!(btn && stone && btn.left >= stone.left - 4 && btn.right <= stone.right + 4),
      topVisible: !!(topHud && topHud.height > 20),
      fitsInOneScreen: !!(actionRow && actionRow.bottom <= window.innerHeight + 2),
      actionBottom: actionRow ? Math.round(actionRow.bottom) : 999,
    };
  });
  console.log("Check 4c (Mobile Portrait 390x740 welcome):", JSON.stringify(mpWelcome));
  if (
    mpWelcome.overflow ||
    mpWelcome.menuRight > 382 ||
    mpWelcome.stoneW < 330 ||
    mpWelcome.stoneCenterDx > 2.5 ||
    mpWelcome.labelHeight > 24 ||
    !mpWelcome.btnInsideStone ||
    !mpWelcome.topVisible ||
    !mpWelcome.fitsInOneScreen
  ) {
    throw new Error("Mobile Portrait 390x740 failed: " + JSON.stringify(mpWelcome));
  }
  await mp.screenshot({ path: `${OUT}/verify-mobile-portrait-welcome.png` });

  // Open New Saga modal on mobile portrait
  await mp.locator(".start-match-btn").click();
  await mp.waitForSelector("dialog.dialog[open]", { timeout: 4000 });
  await mp.waitForTimeout(300);
  await mp.screenshot({ path: `${OUT}/verify-mobile-portrait-modal.png` });
  await mp.locator("dialog.dialog[open] .rune-cta-btn").click();
  await mp.waitForTimeout(350);
  await mp.screenshot({ path: `${OUT}/verify-mobile-portrait-game.png` });

  // Check compact 360x680 Android portrait
  await mp.setViewportSize({ width: 360, height: 680 });
  await mp.waitForTimeout(250);
  const mp360 = await mp.evaluate(() => ({
    overflow: document.documentElement.scrollWidth > window.innerWidth,
    stoneW: Math.round(document.querySelector(".stone-field")?.getBoundingClientRect().width || 0),
    actionBottom: Math.round(document.querySelector(".mob-action-row")?.getBoundingClientRect().bottom || 999),
  }));
  console.log("Check 4c (Mobile Portrait 360x680):", JSON.stringify(mp360));
  if (mp360.overflow || mp360.stoneW < 305 || mp360.actionBottom > 682) {
    throw new Error("Mobile Portrait 360x680 failed: " + JSON.stringify(mp360));
  }

  // Mobile Landscape 844x390 & 740x360
  for (const lvp of [
    { name: "844x390", width: 844, height: 390, shot: "verify-mobile-landscape-game.png" },
    { name: "740x360", width: 740, height: 360, shot: null },
  ]) {
    await mp.setViewportSize({ width: lvp.width, height: lvp.height });
    await mp.evaluate(() => window.scrollTo(0, 0));
    await mp.waitForTimeout(250);
    const ml = await mp.evaluate(() => {
      const overflow = document.documentElement.scrollWidth > window.innerWidth;
      const stone = document.querySelector(".stone-field")?.getBoundingClientRect();
      const leftP = document.querySelector(".hud-plaque.hud-factions")?.getBoundingClientRect();
      const rightS = document.querySelector(".hud-right-stack")?.getBoundingClientRect();
      const mobTopDisp = getComputedStyle(document.querySelector(".mobile-hud-top")).display;
      return { overflow, stone, leftP, rightS, mobTopDisp, ih: window.innerHeight };
    });
    const leftHits = boxesOverlap(ml.leftP, ml.stone, 1);
    const rightHits = boxesOverlap(ml.rightS, ml.stone, 1);
    const stoneFitsV = ml.stone.top >= 34 && ml.stone.bottom <= ml.ih + 2;
    console.log(`Check 4c (Mobile Landscape ${lvp.name}):`, JSON.stringify({ overflow: ml.overflow, stoneFitsV, leftHits, rightHits, mobTopDisp: ml.mobTopDisp }));
    if (ml.overflow || !stoneFitsV || leftHits || rightHits || ml.mobTopDisp !== "none") {
      throw new Error(`Mobile Landscape ${lvp.name} failed: ` + JSON.stringify({ overflow: ml.overflow, stoneFitsV, leftHits, rightHits, mobTopDisp: ml.mobTopDisp }));
    }
    if (lvp.shot) {
      await mp.screenshot({ path: `${OUT}/${lvp.shot}` });
      // Also capture landscape New Saga modal
      await mp.getByRole("button", { name: "Новая сага" }).click();
      await mp.waitForSelector("dialog.dialog[open]", { timeout: 4000 });
      await mp.waitForTimeout(250);
      await mp.screenshot({ path: `${OUT}/verify-mobile-landscape-modal.png` });
      await mp.getByRole("button", { name: "Закрыть окно" }).click();
      await mp.waitForTimeout(200);
    }
  }
  if (mpErrs.length) throw new Error("Mobile errors: " + mpErrs.join("; "));
  await mpCtx.close();

  if (errors.length || failed.length) {
    throw new Error(`Preview errors: ${JSON.stringify({ errors, failed })}`);
  }
  await ctx.close();

  // Check 5: Standalone offline HTML
  const sCtx = await browser.newContext({ viewport: { width: 1920, height: 940 } });
  const sPage = await sCtx.newPage();
  const sErrors = [];
  sPage.on("console", (m) => {
    if (m.type() === "error") sErrors.push(m.text());
  });
  sPage.on("pageerror", (e) => sErrors.push(String(e)));

  await sPage.goto(URL_STANDALONE, { waitUntil: "load" });
  await sPage.waitForFunction(() => {
    const v = document.getElementById("voyage");
    return !v || v.classList.contains("arrived") || getComputedStyle(v).visibility === "hidden";
  }, { timeout: 10000 });
  await sPage.waitForTimeout(450);

  const standaloneCheck = await sPage.evaluate(() => {
    const relic = document.querySelector(".rules-hero-art img");
    const codex = document.querySelector(".extended-rules-art img");
    return {
      openDialogs: document.querySelectorAll("dialog[open]").length,
      pieces: document.querySelectorAll(".grid .medallion").length,
      hasStartBtn: !!document.querySelector(".start-match-btn"),
      relicDataUrl: relic?.getAttribute("src")?.startsWith("data:image/webp;base64,") || false,
      codexDataUrl: codex?.getAttribute("src")?.startsWith("data:image/webp;base64,") || false,
    };
  });
  console.log("Check 5 (Standalone HTML):", JSON.stringify(standaloneCheck));
  if (
    standaloneCheck.openDialogs !== 0 ||
    standaloneCheck.pieces !== 37 ||
    !standaloneCheck.hasStartBtn ||
    !standaloneCheck.relicDataUrl ||
    !standaloneCheck.codexDataUrl ||
    sErrors.length > 0
  ) {
    throw new Error("Standalone check failed: " + JSON.stringify({ standaloneCheck, sErrors }));
  }
  await sCtx.close();
  console.log("ALL VERIFICATIONS PASSED!");
} finally {
  await browser.close();
}
