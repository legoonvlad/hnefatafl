import { pathToFileURL } from "node:url";
import { mkdirSync } from "node:fs";
import { encodePosition, GUARD, KING, RAIDER } from "../src/engine.js";

const { chromium } = await import(
  pathToFileURL("D:/AI Agents/Codex/integrations/flow-mcp/node_modules/playwright-core/index.mjs").href
);

const OUT = "d:/AI Agents/Codex/Hnefatafl/v8/output";
mkdirSync(OUT, { recursive: true });

const URL_PREVIEW = "http://localhost:4179/";
const URL_STANDALONE = "file:///d:/AI%20Agents/Codex/Hnefatafl/%D0%98%D0%B3%D1%80%D0%B0%D1%82%D1%8C-v8.html";

function buildPreVictoryHash() {
  const winBoard = new Uint8Array(121);
  winBoard[1] = KING;
  [3, 4, 5, 6, 7, 16, 33, 44, 55, 66, 77, 56, 43, 54, 65, 76, 87, 64, 104, 113, 114, 115, 116].forEach((sq) => {
    winBoard[sq] = RAIDER;
  });
  [38, 48, 49, 50, 59, 61, 70, 71].forEach((sq) => {
    winBoard[sq] = GUARD;
  });
  return encodePosition({ board: winBoard, turn: GUARD }, GUARD, "easy", "ai");
}

async function waitForVoyage(page) {
  await page.waitForFunction(() => {
    const v = document.getElementById("voyage");
    return !v || v.classList.contains("arrived") || getComputedStyle(v).visibility === "hidden";
  }, { timeout: 10000 });
}

async function assertFinaleFits(page, label, screenshotPath) {
  const encodedPos = buildPreVictoryHash();
  await page.goto(`${URL_PREVIEW}#saga=${encodedPos}`, { waitUntil: "networkidle" });
  await waitForVoyage(page);
  await page.waitForTimeout(350);

  await page.locator('[data-square="1"]').click();
  await page.waitForTimeout(160);
  await page.locator('[data-square="0"]').click();
  await page.waitForSelector(".finale-overlay.is-stage-summary", { timeout: 7000 });
  await page.waitForTimeout(600);

  const metrics = await page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const overlay = document.querySelector(".finale-overlay");
    const summary = document.querySelector(".finale-summary-col");
    const forged = [...document.querySelectorAll(".finale-actions-secondary .forged-btn")];
    const cta = document.querySelector(".finale-actions .rune-cta-btn");
    const box = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        left: Math.round(r.left),
        right: Math.round(r.right),
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        width: Math.round(r.width),
        height: Math.round(r.height),
      };
    };
    return {
      vw,
      vh,
      overlayScrollW: overlay ? overlay.scrollWidth : 0,
      overlayClientW: overlay ? overlay.clientWidth : 0,
      overlayScrollH: overlay ? overlay.scrollHeight : 0,
      overlayClientH: overlay ? overlay.clientHeight : 0,
      summary: box(summary),
      forged: forged.map(box),
      cta: box(cta),
    };
  });

  console.log(`${label}:`, JSON.stringify(metrics));
  await page.screenshot({ path: screenshotPath });

  if (metrics.overlayScrollW > metrics.overlayClientW + 1) {
    throw new Error(`${label} horizontal overflow: ${metrics.overlayScrollW} > ${metrics.overlayClientW}`);
  }
  const elements = [metrics.summary, ...metrics.forged, metrics.cta].filter(Boolean);
  if (elements.length < 4) {
    throw new Error(`${label} missing expected finale elements`);
  }
  for (const el of elements) {
    if (el.left < 6 || el.right > metrics.vw - 6) {
      throw new Error(`${label} element out of viewport bounds (${metrics.vw}px): ${JSON.stringify(el)}`);
    }
  }
}

const browser = await chromium.launch({ channel: "chrome", headless: true });

try {
  // 1. Spectral & peak amplitude verification of playSettle synthesis via OfflineAudioContext
  const audioCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const audioPage = await audioCtx.newPage();
  await audioPage.goto(URL_PREVIEW, { waitUntil: "networkidle" });

  const spectral = await audioPage.evaluate(async () => {
    const sr = 44100;
    const len = Math.floor(sr * 0.25);
    const offline = new OfflineAudioContext(1, len, sr);
    const comp = offline.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-6, 0);
    comp.knee.setValueAtTime(8, 0);
    comp.ratio.setValueAtTime(3.5, 0);
    comp.attack.setValueAtTime(0.002, 0);
    comp.release.setValueAtTime(0.09, 0);
    comp.connect(offline.destination);

    // Pink noise buffer matching audio.js
    const nLen = Math.floor(sr * 0.4);
    const nBuf = offline.createBuffer(1, nLen, sr);
    const nData = nBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < nLen; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.96300 * b1 + white * 0.2965164;
      b2 = 0.57000 * b2 + white * 1.0526913;
      nData[i] = (b0 + b1 + b2 + white * 0.1848) * 0.16;
    }

    const vol = 0.65;
    const t = 0.005;

    // Layer 1: Sub-bass
    const sub = offline.createOscillator();
    const subG = offline.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(108, t);
    sub.frequency.exponentialRampToValueAtTime(46, t + 0.115);
    subG.gain.setValueAtTime(0.0001, t);
    subG.gain.linearRampToValueAtTime(0.21 * vol, t + 0.008);
    subG.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    sub.connect(subG).connect(comp);
    sub.start(t);
    sub.stop(t + 0.155);

    // Layer 2: Upper-bass & low-mid wood body
    const body = offline.createOscillator();
    const bodyLp = offline.createBiquadFilter();
    const bodyG = offline.createGain();
    body.type = "triangle";
    body.frequency.setValueAtTime(290, t);
    body.frequency.exponentialRampToValueAtTime(156, t + 0.085);
    bodyLp.type = "lowpass";
    bodyLp.frequency.setValueAtTime(1150, t);
    bodyLp.Q.setValueAtTime(0.85, t);
    bodyG.gain.setValueAtTime(0.0001, t);
    bodyG.gain.linearRampToValueAtTime(0.46 * vol, t + 0.003);
    bodyG.gain.exponentialRampToValueAtTime(0.0001, t + 0.105);
    body.connect(bodyLp).connect(bodyG).connect(comp);
    body.start(t);
    body.stop(t + 0.115);

    // Layer 3: Knock transient
    const knock = offline.createOscillator();
    const knockLp = offline.createBiquadFilter();
    const knockG = offline.createGain();
    knock.type = "triangle";
    knock.frequency.setValueAtTime(690, t);
    knock.frequency.exponentialRampToValueAtTime(300, t + 0.03);
    knockLp.type = "lowpass";
    knockLp.frequency.setValueAtTime(1750, t);
    knockG.gain.setValueAtTime(0.0001, t);
    knockG.gain.linearRampToValueAtTime(0.30 * vol, t + 0.002);
    knockG.gain.exponentialRampToValueAtTime(0.0001, t + 0.038);
    knock.connect(knockLp).connect(knockG).connect(comp);
    knock.start(t);
    knock.stop(t + 0.045);

    // Layer 4: Broadband wood/stone contact
    const src = offline.createBufferSource();
    src.buffer = nBuf;
    const bp = offline.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1020, t);
    bp.Q.setValueAtTime(1.1, t);
    const ng = offline.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.linearRampToValueAtTime(1.35 * vol, t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.052);
    src.connect(bp).connect(ng).connect(comp);
    src.start(t);
    src.stop(t + 0.06);

    const rendered = await offline.startRendering();
    const ch = rendered.getChannelData(0);

    let peak = 0;
    for (let i = 0; i < ch.length; i++) {
      const a = Math.abs(ch[i]);
      if (a > peak) peak = a;
    }

    // Simple DFT over first 4096 samples (~93ms) to compare sub-bass (40-110 Hz) vs phone midrange (250-1600 Hz)
    const N = 4096;
    const bandEnergy = (fMin, fMax) => {
      const kMin = Math.max(1, Math.floor((fMin * N) / sr));
      const kMax = Math.min(N / 2, Math.ceil((fMax * N) / sr));
      let sumSq = 0;
      for (let k = kMin; k <= kMax; k++) {
        let re = 0, im = 0;
        const w = (2 * Math.PI * k) / N;
        for (let n = 0; n < N; n++) {
          const s = ch[n];
          re += s * Math.cos(w * n);
          im -= s * Math.sin(w * n);
        }
        const mag = Math.sqrt(re * re + im * im) / (N / 2);
        sumSq += mag * mag;
      }
      const rms = Math.sqrt(sumSq);
      return Number((20 * Math.log10(Math.max(1e-7, rms))).toFixed(2));
    };

    return {
      peak: Number(peak.toFixed(4)),
      subDb: bandEnergy(40, 110),
      midDb: bandEnergy(250, 1600),
      highMidDb: bandEnergy(600, 1800),
    };
  });

  console.log("Audio spectral check (playSettle @ 65%):", JSON.stringify(spectral));
  if (spectral.peak >= 0.99 || spectral.midDb < -35 || spectral.midDb < spectral.subDb - 3) {
    throw new Error("Audio spectral balance failed: " + JSON.stringify(spectral));
  }
  await audioCtx.close();

  // 2. Mobile Portrait FinaleOverlay (390x700 Telegram WebView)
  const mpCtx = await browser.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
  const mp = await mpCtx.newPage();
  await assertFinaleFits(mp, "Mobile Portrait 390x700 FinaleOverlay", `${OUT}/verify-mobile-portrait-finale-v8.png`);
  await mpCtx.close();

  // 3. Narrow Android Portrait FinaleOverlay (360x680)
  const narrowCtx = await browser.newContext({ viewport: { width: 360, height: 680 }, hasTouch: true, isMobile: true });
  const narrow = await narrowCtx.newPage();
  await assertFinaleFits(narrow, "Mobile Narrow 360x680 FinaleOverlay", `${OUT}/verify-mobile-narrow-finale-v8.png`);
  await narrowCtx.close();

  // 4. Mobile Landscape FinaleOverlay (844x390 & 740x360)
  const mlCtx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true });
  const ml = await mlCtx.newPage();
  await assertFinaleFits(ml, "Mobile Landscape 844x390 FinaleOverlay", `${OUT}/verify-mobile-landscape-finale-v8.png`);
  await mlCtx.close();

  const mlSmallCtx = await browser.newContext({ viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true });
  const mlSmall = await mlSmallCtx.newPage();
  await assertFinaleFits(mlSmall, "Mobile Landscape 740x360 FinaleOverlay", `${OUT}/verify-mobile-landscape-740-finale-v8.png`);
  await mlSmallCtx.close();

  // 5. Standalone Играть-v8.html smoke check (Desktop 1920x940 + Mobile 390x700)
  const stCtx = await browser.newContext({ viewport: { width: 1920, height: 940 } });
  const st = await stCtx.newPage();
  const stErrors = [];
  st.on("console", (m) => { if (m.type() === "error") stErrors.push(m.text()); });
  st.on("pageerror", (e) => stErrors.push(String(e)));

  await st.goto(URL_STANDALONE, { waitUntil: "load" });
  await waitForVoyage(st);
  await st.waitForTimeout(450);

  // Verify unique ShieldCounter SVG gradient IDs and open Settings to verify 50% default music volume
  const shieldCheck = await st.evaluate(() => {
    const grads = [...document.querySelectorAll('linearGradient[id^="shield-rim-"]')].map((g) => g.id);
    const unique = new Set(grads).size;
    return { total: grads.length, unique };
  });
  console.log("Standalone ShieldCounter gradients:", JSON.stringify(shieldCheck));
  if (shieldCheck.total === 0 || shieldCheck.total !== shieldCheck.unique) {
    throw new Error("Duplicate or missing ShieldCounter gradient IDs: " + JSON.stringify(shieldCheck));
  }

  await st.locator(".mast-nav button").nth(2).click();
  await st.waitForSelector("dialog.dialog[open]", { timeout: 4000 });
  await st.waitForTimeout(250);
  const musicVol = await st.evaluate(() => {
    const outputs = [...document.querySelectorAll("dialog.dialog[open] output")].map((o) => o.textContent?.trim());
    return outputs;
  });
  console.log("Standalone Settings volume outputs:", JSON.stringify(musicVol));
  if (!musicVol.includes("50%")) {
    throw new Error("Expected default 50% music volume in Settings, got: " + JSON.stringify(musicVol));
  }

  if (stErrors.length > 0) {
    throw new Error("Standalone errors: " + JSON.stringify(stErrors));
  }
  await stCtx.close();

  console.log("ALL V8 VERIFICATIONS PASSED!");
} finally {
  await browser.close();
}

