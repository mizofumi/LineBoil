import {
  analyzeSourceImage,
  generateAllBoilFrames,
  BOIL_PRESETS,
} from './boil-engine.js';
import {
  encodeAPNG,
  encodeAnimatedGIF,
  encodePNGZip,
  encodeSpriteSheetPNG,
  encodeLoopVideo,
} from './exporters.js';
import {
  I18N,
  SUPPORTED_LANGS,
  detectInitialLang,
  formatStr,
} from './i18n.js';

// ---------------------------------------------------------------------------
// Application State
// ---------------------------------------------------------------------------
const state = {
  lang: 'ja',
  sourceImage: null, // HTMLImageElement or HTMLCanvasElement
  sourceName: 'china_girl',
  maxSize: 800,

  // Working resolution buffers
  workWidth: 0,
  workHeight: 0,
  originalImageData: null,
  analysis: null,
  protectionMask: null, // Uint8Array(w * h), 0 = boil, 255 = locked

  // Generated cel frames
  frames: [], // ImageData[]
  frameCanvases: [], // Offscreen/DOM Canvas per frame for fast compositing & onion skin
  currentFrameIdx: 0,
  isPlaying: true,
  onionSkin: false,
  comparingOriginal: false,

  // Protection brush state
  brushActive: false,
  brushErase: false,
  brushSize: 42,
  isPainting: false,

  // Boil parameters
  activePresetId: 'indie-mv',
  params: {
    mode: 'edge-focus',
    frameCount: 3,
    fps: 8,
    boilAmount: 2.3,
    boilScale: 36,
    roughAmount: 0.75,
    roughScale: 5.5,
    edgeFocus: 0.8,
    strokePulse: 0.35,
    paperJitter: 0.25,
    celOffset: 3.4,
    sketchInkColor: '#1F1E1C',
    sketchThreshold: 0.24,
    sketchColorWash: 0.16,
    bgMode: 'transparent',
    bgColor: '#FAF6EE',
    seed: 2026,
  },
};

// ---------------------------------------------------------------------------
// DOM Elements
// ---------------------------------------------------------------------------
const els = {
  dropOverlay: document.getElementById('dropOverlay'),
  langSelect: document.getElementById('langSelect'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeToggleLabel: document.getElementById('themeToggleLabel'),
  fileInput: document.getElementById('fileInput'),
  maxSizeSelect: document.getElementById('maxSizeSelect'),
  viewportWrap: document.getElementById('viewportWrap'),
  canvasStack: document.getElementById('canvasStack'),
  previewCanvas: document.getElementById('previewCanvas'),
  maskOverlayCanvas: document.getElementById('maskOverlayCanvas'),
  brushCursor: document.getElementById('brushCursor'),

  celIndicator: document.getElementById('celIndicator'),
  fpsIndicator: document.getElementById('fpsIndicator'),
  sizeIndicator: document.getElementById('sizeIndicator'),
  renderTimeIndicator: document.getElementById('renderTimeIndicator'),

  playPauseBtn: document.getElementById('playPauseBtn'),
  celTabs: document.getElementById('celTabs'),
  onionSkinBtn: document.getElementById('onionSkinBtn'),
  compareOrigBtn: document.getElementById('compareOrigBtn'),
  protectBrushBtn: document.getElementById('protectBrushBtn'),

  brushDrawer: document.getElementById('brushDrawer'),
  brushModePaint: document.getElementById('brushModePaint'),
  brushModeErase: document.getElementById('brushModeErase'),
  brushSizeInput: document.getElementById('brushSizeInput'),
  brushSizeVal: document.getElementById('brushSizeVal'),
  clearMaskBtn: document.getElementById('clearMaskBtn'),

  presetGrid: document.getElementById('presetGrid'),
  rerollSeedBtn: document.getElementById('rerollSeedBtn'),
  seedLabel: document.getElementById('seedLabel'),
  resetParamsBtn: document.getElementById('resetParamsBtn'),

  modeTabs: document.getElementById('modeTabs'),
  frameCountInput: document.getElementById('frameCountInput'),
  frameCountVal: document.getElementById('frameCountVal'),
  fpsInput: document.getElementById('fpsInput'),
  fpsVal: document.getElementById('fpsVal'),

  boilAmountInput: document.getElementById('boilAmountInput'),
  boilAmountVal: document.getElementById('boilAmountVal'),
  boilScaleInput: document.getElementById('boilScaleInput'),
  boilScaleVal: document.getElementById('boilScaleVal'),
  roughAmountInput: document.getElementById('roughAmountInput'),
  roughAmountVal: document.getElementById('roughAmountVal'),
  strokePulseInput: document.getElementById('strokePulseInput'),
  strokePulseVal: document.getElementById('strokePulseVal'),
  paperJitterInput: document.getElementById('paperJitterInput'),
  paperJitterVal: document.getElementById('paperJitterVal'),

  edgeFocusBox: document.getElementById('edgeFocusBox'),
  edgeFocusInput: document.getElementById('edgeFocusInput'),
  edgeFocusVal: document.getElementById('edgeFocusVal'),

  celOffsetBox: document.getElementById('celOffsetBox'),
  celOffsetInput: document.getElementById('celOffsetInput'),
  celOffsetVal: document.getElementById('celOffsetVal'),

  sketchOptionsBox: document.getElementById('sketchOptionsBox'),
  sketchInkPicker: document.getElementById('sketchInkPicker'),
  sketchThresholdInput: document.getElementById('sketchThresholdInput'),
  sketchThresholdVal: document.getElementById('sketchThresholdVal'),
  sketchWashInput: document.getElementById('sketchWashInput'),
  sketchWashVal: document.getElementById('sketchWashVal'),

  bgModeGroup: document.getElementById('bgModeGroup'),
  bgColorPicker: document.getElementById('bgColorPicker'),

  videoSecSelect: document.getElementById('videoSecSelect'),
  exportGifBtn: document.getElementById('exportGifBtn'),
  exportApngBtn: document.getElementById('exportApngBtn'),
  exportVideoBtn: document.getElementById('exportVideoBtn'),
  exportZipBtn: document.getElementById('exportZipBtn'),
  exportSheetBtn: document.getElementById('exportSheetBtn'),
  exportStatus: document.getElementById('exportStatus'),
  exportResultBox: document.getElementById('exportResultBox'),
  exportResultMedia: document.getElementById('exportResultMedia'),
  exportResultTitle: document.getElementById('exportResultTitle'),
  exportResultHint: document.getElementById('exportResultHint'),
  shareFileBtn: document.getElementById('shareFileBtn'),
  directDownloadLink: document.getElementById('directDownloadLink'),
  closeResultBtn: document.getElementById('closeResultBtn'),
};

const previewCtx = els.previewCanvas.getContext('2d');
const maskOverlayCtx = els.maskOverlayCanvas.getContext('2d');

// Hidden grayscale canvas for smooth feathered protection brush strokes
const maskWorkCanvas = document.createElement('canvas');
const maskWorkCtx = maskWorkCanvas.getContext('2d', { willReadFrequently: true });

// ---------------------------------------------------------------------------
// i18n Helpers
// ---------------------------------------------------------------------------
function t(key, vars = {}) {
  const dict = I18N[state.lang] || I18N.ja;
  const raw = dict[key] !== undefined ? dict[key] : I18N.ja[key];
  return formatStr(raw, vars);
}

function applyLanguage(lang) {
  const nextLang = SUPPORTED_LANGS.includes(lang) ? lang : 'ja';
  state.lang = nextLang;
  try {
    localStorage.setItem('lineboil_lang', nextLang);
  } catch {
    // ignore storage errors
  }

  const htmlLangMap = { ja: 'ja', en: 'en', zh: 'zh-CN', ko: 'ko' };
  document.documentElement.lang = htmlLangMap[nextLang] || 'ja';
  document.title = t('pageTitle');

  if (els.langSelect) {
    els.langSelect.value = nextLang;
  }

  // Update all [data-i18n], [data-i18n-html], [data-i18n-title]
  document.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = t(key);
  });
  document.querySelectorAll('[data-i18n-html]').forEach((el) => {
    const key = el.getAttribute('data-i18n-html');
    if (key) el.innerHTML = t(key);
  });
  document.querySelectorAll('[data-i18n-title]').forEach((el) => {
    const key = el.getAttribute('data-i18n-title');
    if (key) el.setAttribute('title', t(key));
  });

  // Update video duration options (3s / 5s / 8s / 10s)
  Array.from(els.videoSecSelect.options).forEach((opt) => {
    opt.textContent = t('secUnit', { n: opt.value });
  });

  // Rebuild dynamic components (Presets, Cel tabs, Play/Pause, Slider outputs)
  buildPresetButtons();
  syncUIFromParams();
  updatePlayPauseUI();
  rebuildCelTabs();
  if (state.comparingOriginal) {
    els.celIndicator.textContent = t('celOriginal');
  }

  // Refresh export result card text if currently visible
  if (!els.exportResultBox.hidden && lastResultMeta) {
    refreshResultCardText();
  }
}

// ---------------------------------------------------------------------------
// Source Image Loading & Analysis Pipeline
// ---------------------------------------------------------------------------
const SAMPLE_URLS = {
  midori_01: './samples/midori_01.png',
  china_girl: './samples/china_girl.jpg',
};

async function loadSample(sampleId) {
  document.querySelectorAll('[data-sample]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.sample === sampleId);
  });

  const url = SAMPLE_URLS[sampleId] || `./samples/${sampleId}.png`;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
    img.src = url;
  });
  setSourceGraphic(img, sampleId);
}

function loadUserImageFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  document.querySelectorAll('[data-sample]').forEach((btn) => btn.classList.remove('active'));

  const baseName = file.name ? file.name.replace(/\.[^.]+$/, '') : 'image';
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    setSourceGraphic(img, baseName);
  };
  img.src = url;
}

function setSourceGraphic(graphic, name = 'image') {
  state.sourceImage = graphic;
  state.sourceName = name;
  rebuildSourceAnalysis(true);
}

function rebuildSourceAnalysis(resetProtection = false) {
  const src = state.sourceImage;
  if (!src) return;

  const rawW = src.naturalWidth || src.width;
  const rawH = src.naturalHeight || src.height;
  if (!rawW || !rawH) return;

  let targetW = rawW;
  let targetH = rawH;
  const cap = Number(state.maxSize);
  if (cap > 0 && Math.max(rawW, rawH) > cap) {
    const ratio = cap / Math.max(rawW, rawH);
    targetW = Math.max(16, Math.round(rawW * ratio));
    targetH = Math.max(16, Math.round(rawH * ratio));
  }

  // Probe edges on a small temp canvas to check if transparent sticker (needs 12px boil margin)
  const temp = document.createElement('canvas');
  temp.width = targetW;
  temp.height = targetH;
  const tctx = temp.getContext('2d');
  tctx.drawImage(src, 0, 0, targetW, targetH);
  const rawData = tctx.getImageData(0, 0, targetW, targetH).data;

  // Check if border has transparent pixels AND non-transparent content touching near edges
  let transparentBorderCount = 0;
  let borderSamples = 0;
  for (let x = 0; x < targetW; x += 4) {
    borderSamples += 2;
    if (rawData[x * 4 + 3] < 32) transparentBorderCount++;
    if (rawData[((targetH - 1) * targetW + x) * 4 + 3] < 32) transparentBorderCount++;
  }
  for (let y = 0; y < targetH; y += 4) {
    borderSamples += 2;
    if (rawData[y * targetW * 4 + 3] < 32) transparentBorderCount++;
    if (rawData[(y * targetW + (targetW - 1)) * 4 + 3] < 32) transparentBorderCount++;
  }

  const isTransparentCutout = transparentBorderCount > borderSamples * 0.25;
  const pad = isTransparentCutout ? 12 : 0;

  const finalW = targetW + pad * 2;
  const finalH = targetH + pad * 2;

  const workCanvas = document.createElement('canvas');
  workCanvas.width = finalW;
  workCanvas.height = finalH;
  const wctx = workCanvas.getContext('2d');
  wctx.clearRect(0, 0, finalW, finalH);
  wctx.drawImage(src, pad, pad, targetW, targetH);

  const imgData = wctx.getImageData(0, 0, finalW, finalH);

  // Preserve or reset protection mask
  if (resetProtection || !state.protectionMask) {
    maskWorkCanvas.width = finalW;
    maskWorkCanvas.height = finalH;
    maskWorkCtx.clearRect(0, 0, finalW, finalH);
    state.protectionMask = new Uint8Array(finalW * finalH);
  } else if (maskWorkCanvas.width !== finalW || maskWorkCanvas.height !== finalH) {
    const prevMask = document.createElement('canvas');
    prevMask.width = maskWorkCanvas.width;
    prevMask.height = maskWorkCanvas.height;
    prevMask.getContext('2d').drawImage(maskWorkCanvas, 0, 0);

    maskWorkCanvas.width = finalW;
    maskWorkCanvas.height = finalH;
    maskWorkCtx.clearRect(0, 0, finalW, finalH);
    maskWorkCtx.drawImage(prevMask, 0, 0, finalW, finalH);
    syncProtectionMaskFromCanvas();
  }

  state.workWidth = finalW;
  state.workHeight = finalH;
  state.originalImageData = imgData;
  state.analysis = analyzeSourceImage(imgData);

  els.previewCanvas.width = finalW;
  els.previewCanvas.height = finalH;
  els.maskOverlayCanvas.width = finalW;
  els.maskOverlayCanvas.height = finalH;
  els.sizeIndicator.textContent = `${finalW} × ${finalH} px`;

  renderMaskOverlay();
  regenerateFramesNow();
}

// ---------------------------------------------------------------------------
// Boil Frame Generation & Throttling
// ---------------------------------------------------------------------------
let regenPending = false;

function scheduleRegenerate() {
  if (regenPending) return;
  regenPending = true;
  requestAnimationFrame(() => {
    regenPending = false;
    regenerateFramesNow();
  });
}

function regenerateFramesNow() {
  if (!state.analysis) return;
  const t0 = performance.now();

  state.frames = generateAllBoilFrames(state.analysis, state.protectionMask, state.params);

  // Cache each frame into its own canvas for instant 60fps playback & onion-skin tinting
  state.frameCanvases = state.frames.map((imgData) => {
    const c = document.createElement('canvas');
    c.width = imgData.width;
    c.height = imgData.height;
    c.getContext('2d').putImageData(imgData, 0, 0);
    return c;
  });

  if (state.currentFrameIdx >= state.frames.length) {
    state.currentFrameIdx = 0;
  }

  const elapsed = Math.round(performance.now() - t0);
  els.renderTimeIndicator.textContent = `${elapsed} ms`;
  els.fpsIndicator.textContent = `${state.params.fps} FPS`;

  rebuildCelTabs();
  drawCurrentPreview();
}

// ---------------------------------------------------------------------------
// Light-Table Canvas Renderer (with Onion Skin & Compare Original)
// ---------------------------------------------------------------------------
function makeTintedOnionCanvas(srcCanvas, tintHex) {
  const c = document.createElement('canvas');
  c.width = srcCanvas.width;
  c.height = srcCanvas.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(srcCanvas, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = tintHex;
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

function drawCurrentPreview() {
  const { workWidth: w, workHeight: h } = state;
  if (!w || !h || state.frameCanvases.length === 0) return;

  previewCtx.clearRect(0, 0, w, h);

  if (state.comparingOriginal && state.originalImageData) {
    previewCtx.putImageData(state.originalImageData, 0, 0);
    els.celIndicator.textContent = t('celOriginal');
    return;
  }

  const count = state.frameCanvases.length;
  const idx = state.currentFrameIdx % count;

  if (state.onionSkin && count >= 2) {
    const prevIdx = (idx - 1 + count) % count;
    const nextIdx = (idx + 1) % count;

    const redPrev = makeTintedOnionCanvas(state.frameCanvases[prevIdx], '#D94325');
    const blueNext = makeTintedOnionCanvas(state.frameCanvases[nextIdx], '#2258B8');

    previewCtx.save();
    previewCtx.globalAlpha = 0.28;
    previewCtx.drawImage(redPrev, 0, 0);
    previewCtx.drawImage(blueNext, 0, 0);
    previewCtx.restore();
  }

  previewCtx.drawImage(state.frameCanvases[idx], 0, 0);

  const curStr = String(idx + 1).padStart(2, '0');
  const totStr = String(count).padStart(2, '0');
  els.celIndicator.textContent = `CEL ${curStr} / ${totStr}`;

  document.querySelectorAll('.cel-tab').forEach((btn, i) => {
    btn.classList.toggle('active', i === idx);
  });
}

function rebuildCelTabs() {
  const count = state.frames.length;
  els.celTabs.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cel-tab${i === state.currentFrameIdx ? ' active' : ''}`;
    btn.textContent = String(i + 1);
    btn.title = t('celTabTitle', { n: i + 1 });
    btn.addEventListener('click', () => {
      state.isPlaying = false;
      updatePlayPauseUI();
      state.currentFrameIdx = i;
      drawCurrentPreview();
    });
    els.celTabs.appendChild(btn);
  }
}

// ---------------------------------------------------------------------------
// Animation Playback Loop
// ---------------------------------------------------------------------------
let lastTickTime = performance.now();

function animationLoop(now) {
  if (state.isPlaying && !state.comparingOriginal && state.frameCanvases.length > 0) {
    const interval = 1000 / Math.max(1, state.params.fps);
    if (now - lastTickTime >= interval) {
      lastTickTime = now - ((now - lastTickTime) % interval);
      state.currentFrameIdx = (state.currentFrameIdx + 1) % state.frameCanvases.length;
      drawCurrentPreview();
    }
  }
  requestAnimationFrame(animationLoop);
}

function updatePlayPauseUI() {
  els.playPauseBtn.textContent = state.isPlaying ? t('playBtnPause') : t('playBtnPlay');
}

// ---------------------------------------------------------------------------
// Protection Brush (揺れ保護マスク)
// ---------------------------------------------------------------------------
function syncProtectionMaskFromCanvas() {
  const { workWidth: w, workHeight: h } = state;
  if (!w || !h) return;
  const data = maskWorkCtx.getImageData(0, 0, w, h).data;
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    mask[i] = data[i * 4 + 3]; // Alpha channel encodes protection strength 0..255
  }
  state.protectionMask = mask;
}

function renderMaskOverlay() {
  const { workWidth: w, workHeight: h } = state;
  if (!w || !h) return;
  maskOverlayCtx.clearRect(0, 0, w, h);
  maskOverlayCtx.save();
  maskOverlayCtx.drawImage(maskWorkCanvas, 0, 0);
  maskOverlayCtx.globalCompositeOperation = 'source-in';
  maskOverlayCtx.fillStyle = 'rgba(34, 88, 184, 0.45)';
  maskOverlayCtx.fillRect(0, 0, w, h);
  maskOverlayCtx.restore();
}

function paintMaskAtClientPos(clientX, clientY) {
  const rect = els.previewCanvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const scaleX = state.workWidth / rect.width;
  const scaleY = state.workHeight / rect.height;
  const cx = (clientX - rect.left) * scaleX;
  const cy = (clientY - rect.top) * scaleY;
  const rad = (state.brushSize * scaleX) * 0.5;

  maskWorkCtx.save();
  if (state.brushErase) {
    maskWorkCtx.globalCompositeOperation = 'destination-out';
  } else {
    maskWorkCtx.globalCompositeOperation = 'source-over';
  }

  // Soft feathered radial brush so transition between protected eyes & boiling hair is seamless
  const grad = maskWorkCtx.createRadialGradient(cx, cy, rad * 0.25, cx, cy, rad);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.65, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');

  maskWorkCtx.fillStyle = grad;
  maskWorkCtx.beginPath();
  maskWorkCtx.arc(cx, cy, rad, 0, Math.PI * 2);
  maskWorkCtx.fill();
  maskWorkCtx.restore();

  renderMaskOverlay();
}

// ---------------------------------------------------------------------------
// UI Binding & Parameter Sync
// ---------------------------------------------------------------------------
function syncUIFromParams() {
  const p = state.params;

  document.querySelectorAll('.mode-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === p.mode);
  });

  document.querySelectorAll('.preset-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.preset === state.activePresetId);
  });

  els.seedLabel.textContent = String(p.seed);

  els.frameCountInput.value = p.frameCount;
  els.frameCountVal.textContent = t('frameCountUnit', { n: p.frameCount });

  els.fpsInput.value = p.fps;
  els.fpsVal.textContent = `${p.fps} fps`;

  els.boilAmountInput.value = p.boilAmount;
  els.boilAmountVal.textContent = `${Number(p.boilAmount).toFixed(1)} px`;

  els.boilScaleInput.value = p.boilScale;
  els.boilScaleVal.textContent = `${Math.round(p.boilScale)} px`;

  els.roughAmountInput.value = p.roughAmount;
  els.roughAmountVal.textContent = `${Number(p.roughAmount).toFixed(2)} px`;

  els.strokePulseInput.value = p.strokePulse;
  els.strokePulseVal.textContent = `${Number(p.strokePulse).toFixed(2)} px`;

  els.paperJitterInput.value = p.paperJitter;
  els.paperJitterVal.textContent = `${Number(p.paperJitter).toFixed(2)} px`;

  els.edgeFocusInput.value = p.edgeFocus;
  els.edgeFocusVal.textContent = `${Math.round(p.edgeFocus * 100)}%`;

  els.celOffsetInput.value = p.celOffset;
  els.celOffsetVal.textContent = `${Number(p.celOffset).toFixed(1)} px`;

  els.sketchInkPicker.value = p.sketchInkColor;
  document.querySelectorAll('.ink-swatch').forEach((sw) => {
    sw.classList.toggle('active', sw.dataset.ink.toLowerCase() === p.sketchInkColor.toLowerCase());
  });
  els.sketchThresholdInput.value = p.sketchThreshold;
  els.sketchThresholdVal.textContent = Number(p.sketchThreshold).toFixed(2);
  els.sketchWashInput.value = p.sketchColorWash;
  els.sketchWashVal.textContent = `${Math.round(p.sketchColorWash * 100)}%`;

  // Conditional mode boxes
  els.edgeFocusBox.hidden = p.mode !== 'edge-focus';
  els.celOffsetBox.hidden = p.mode !== 'cel-offset';
  els.sketchOptionsBox.hidden = p.mode !== 'sketch';

  // Background controls
  document.querySelectorAll('#bgModeGroup .seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.bg === p.bgMode);
  });
  els.bgColorPicker.hidden = p.bgMode !== 'custom';
  els.bgColorPicker.value = p.bgColor;
}

function buildPresetButtons() {
  els.presetGrid.innerHTML = '';
  const dictPresets = (I18N[state.lang] && I18N[state.lang].presets) || I18N.ja.presets;
  for (const preset of BOIL_PRESETS) {
    const loc = dictPresets[preset.id] || preset;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `preset-btn${preset.id === state.activePresetId ? ' active' : ''}`;
    btn.dataset.preset = preset.id;
    btn.innerHTML = `<strong>${loc.name}</strong><small>${loc.desc}</small>`;
    btn.addEventListener('click', () => {
      state.activePresetId = preset.id;
      const keepBg = preset.params.bgMode ? preset.params.bgMode : 'transparent';
      Object.assign(state.params, preset.params, { bgMode: keepBg });
      syncUIFromParams();
      scheduleRegenerate();
    });
    els.presetGrid.appendChild(btn);
  }
}

// ---------------------------------------------------------------------------
// Export Helpers
// ---------------------------------------------------------------------------
function showStatus(msg, autoHideMs = 4500) {
  els.exportStatus.hidden = false;
  els.exportStatus.textContent = msg;
  if (autoHideMs > 0) {
    clearTimeout(showStatus._timer);
    showStatus._timer = setTimeout(() => {
      els.exportStatus.hidden = true;
    }, autoHideMs);
  }
}

let activeResultUrl = null;
let activeShareFile = null;
let lastResultMeta = null;

function isMobileOrTablet() {
  return (
    /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && window.innerWidth < 1024)
  );
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 15000);
}

function refreshResultCardText() {
  if (!lastResultMeta) return;
  const { labelKey, labelVars, kb, filename, canNativeShare } = lastResultMeta;
  const label = t(labelKey, labelVars);
  els.exportResultTitle.textContent = t('resultDoneTitle', { label, kb });
  if (isMobileOrTablet()) {
    els.exportResultHint.textContent = canNativeShare
      ? t('resultHintMobileShare')
      : t('resultHintMobileFallback');
  } else {
    els.exportResultHint.textContent = t('resultHintDesktop', { fname: filename });
  }
}

function presentExportResult(blob, filename, labelKey, labelVars = {}) {
  if (activeResultUrl) {
    URL.revokeObjectURL(activeResultUrl);
    activeResultUrl = null;
  }
  activeResultUrl = URL.createObjectURL(blob);
  const kb = Math.max(1, Math.round(blob.size / 1024));
  const mime = blob.type || 'application/octet-stream';

  // Build preview element (long-pressable on iPhone/Android!)
  els.exportResultMedia.innerHTML = '';
  if (mime.startsWith('image/')) {
    const img = document.createElement('img');
    img.src = activeResultUrl;
    img.alt = filename;
    els.exportResultMedia.appendChild(img);
  } else if (mime.startsWith('video/')) {
    const vid = document.createElement('video');
    vid.src = activeResultUrl;
    vid.autoplay = true;
    vid.loop = true;
    vid.muted = true;
    vid.playsInline = true;
    vid.controls = true;
    els.exportResultMedia.appendChild(vid);
  } else {
    const span = document.createElement('span');
    span.className = 'zip-icon';
    span.textContent = 'ZIP';
    els.exportResultMedia.appendChild(span);
  }

  // Configure Web Share API (saves directly to iPhone/Android Photos Camera Roll!)
  activeShareFile = null;
  let canNativeShare = false;
  try {
    const f = new File([blob], filename, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [f] })) {
      activeShareFile = f;
      canNativeShare = true;
    }
  } catch {
    canNativeShare = false;
  }

  els.shareFileBtn.hidden = !canNativeShare;
  els.directDownloadLink.href = activeResultUrl;
  els.directDownloadLink.download = filename;

  lastResultMeta = { labelKey, labelVars, kb, filename, canNativeShare };
  refreshResultCardText();

  if (!isMobileOrTablet()) {
    triggerDownload(blob, filename);
  }

  els.exportStatus.hidden = true;
  els.exportResultBox.hidden = false;
}

function setExportBusy(busy) {
  [
    els.exportGifBtn,
    els.exportApngBtn,
    els.exportVideoBtn,
    els.exportZipBtn,
    els.exportSheetBtn,
  ].forEach((b) => {
    b.disabled = busy;
  });
}

// ---------------------------------------------------------------------------
// Theme Toggle (Dark / Light)
// ---------------------------------------------------------------------------
function applyTheme(theme) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  if (els.themeToggleLabel) {
    els.themeToggleLabel.textContent = next === 'dark' ? 'Light' : 'Dark';
  }
  try {
    localStorage.setItem('lineboil_theme', next);
  } catch {
    // ignore storage errors
  }
}

// ---------------------------------------------------------------------------
// Wire Event Listeners
// ---------------------------------------------------------------------------
function initEvents() {
  // Theme switcher
  if (els.themeToggleBtn) {
    els.themeToggleBtn.addEventListener('click', () => {
      const current = document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
  }

  // Language switcher select
  if (els.langSelect) {
    els.langSelect.addEventListener('change', () => applyLanguage(els.langSelect.value));
  }

  // Sample buttons
  document.querySelectorAll('[data-sample]').forEach((btn) => {
    btn.addEventListener('click', () => loadSample(btn.dataset.sample));
  });

  // File input
  els.fileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) loadUserImageFile(file);
    els.fileInput.value = '';
  });

  // Drag & Drop anywhere on window
  let dragDepth = 0;
  window.addEventListener('dragenter', (e) => {
    e.preventDefault();
    dragDepth++;
    els.dropOverlay.hidden = false;
  });
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
  });
  window.addEventListener('dragleave', (e) => {
    e.preventDefault();
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) els.dropOverlay.hidden = true;
  });
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    els.dropOverlay.hidden = true;
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) loadUserImageFile(file);
  });

  // Clipboard Paste (Cmd+V / Ctrl+V)
  window.addEventListener('paste', (e) => {
    const items = e.clipboardData && e.clipboardData.items;
    if (!items) return;
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          loadUserImageFile(file);
          showStatus(t('msgPasted'));
          break;
        }
      }
    }
  });

  // Max size selector
  els.maxSizeSelect.addEventListener('change', () => {
    state.maxSize = Number(els.maxSizeSelect.value);
    rebuildSourceAnalysis(false);
  });

  // Play / Pause + Spacebar
  els.playPauseBtn.addEventListener('click', () => {
    state.isPlaying = !state.isPlaying;
    updatePlayPauseUI();
  });

  window.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
    if (e.code === 'Space') {
      e.preventDefault();
      state.isPlaying = !state.isPlaying;
      updatePlayPauseUI();
    }
  });

  // Onion Skin
  els.onionSkinBtn.addEventListener('click', () => {
    state.onionSkin = !state.onionSkin;
    els.onionSkinBtn.classList.toggle('active', state.onionSkin);
    drawCurrentPreview();
  });

  // Hold to Compare Original
  const startCompare = () => {
    state.comparingOriginal = true;
    els.compareOrigBtn.classList.add('active');
    drawCurrentPreview();
  };
  const stopCompare = () => {
    if (!state.comparingOriginal) return;
    state.comparingOriginal = false;
    els.compareOrigBtn.classList.remove('active');
    drawCurrentPreview();
  };
  els.compareOrigBtn.addEventListener('pointerdown', startCompare);
  window.addEventListener('pointerup', stopCompare);
  els.compareOrigBtn.addEventListener('pointerleave', stopCompare);

  // Protection Brush Toggle & Controls
  els.protectBrushBtn.addEventListener('click', () => {
    state.brushActive = !state.brushActive;
    els.protectBrushBtn.classList.toggle('active', state.brushActive);
    els.brushDrawer.hidden = !state.brushActive;
    els.viewportWrap.classList.toggle('brush-active', state.brushActive);
    if (!state.brushActive) els.brushCursor.hidden = true;
  });

  els.brushModePaint.addEventListener('click', () => {
    state.brushErase = false;
    els.brushModePaint.classList.add('active');
    els.brushModeErase.classList.remove('active');
  });

  els.brushModeErase.addEventListener('click', () => {
    state.brushErase = true;
    els.brushModeErase.classList.add('active');
    els.brushModePaint.classList.remove('active');
  });

  els.brushSizeInput.addEventListener('input', () => {
    state.brushSize = Number(els.brushSizeInput.value);
    els.brushSizeVal.textContent = `${state.brushSize}px`;
  });

  els.clearMaskBtn.addEventListener('click', () => {
    maskWorkCtx.clearRect(0, 0, state.workWidth, state.workHeight);
    state.protectionMask = new Uint8Array(state.workWidth * state.workHeight);
    renderMaskOverlay();
    scheduleRegenerate();
  });

  // Brush Painting on Preview Canvas
  els.viewportWrap.addEventListener('pointermove', (e) => {
    if (!state.brushActive) return;
    els.brushCursor.hidden = false;
    els.brushCursor.style.width = `${state.brushSize}px`;
    els.brushCursor.style.height = `${state.brushSize}px`;
    els.brushCursor.style.left = `${e.clientX}px`;
    els.brushCursor.style.top = `${e.clientY}px`;

    if (state.isPainting) {
      paintMaskAtClientPos(e.clientX, e.clientY);
    }
  });

  els.viewportWrap.addEventListener('pointerleave', () => {
    els.brushCursor.hidden = true;
  });

  els.previewCanvas.addEventListener('pointerdown', (e) => {
    if (!state.brushActive) return;
    e.preventDefault();
    state.isPainting = true;
    paintMaskAtClientPos(e.clientX, e.clientY);
  });

  window.addEventListener('pointerup', () => {
    if (!state.isPainting) return;
    state.isPainting = false;
    syncProtectionMaskFromCanvas();
    scheduleRegenerate();
  });

  // Seed Reroll & Reset
  els.rerollSeedBtn.addEventListener('click', () => {
    state.params.seed = Math.floor(1000 + Math.random() * 9000);
    els.seedLabel.textContent = String(state.params.seed);
    scheduleRegenerate();
  });

  els.resetParamsBtn.addEventListener('click', () => {
    const def = BOIL_PRESETS[0];
    state.activePresetId = def.id;
    Object.assign(state.params, def.params, { bgMode: 'transparent', seed: 2026 });
    syncUIFromParams();
    scheduleRegenerate();
  });

  // Mode Tabs
  els.modeTabs.querySelectorAll('.mode-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.activePresetId = '';
      state.params.mode = btn.dataset.mode;
      syncUIFromParams();
      scheduleRegenerate();
    });
  });

  // Sliders Binding Helper
  const bindSlider = (inputEl, key, transform = Number) => {
    inputEl.addEventListener('input', () => {
      state.activePresetId = '';
      state.params[key] = transform(inputEl.value);
      syncUIFromParams();
      if (key === 'fps') {
        els.fpsIndicator.textContent = `${state.params.fps} FPS`;
        return; // FPS change doesn't even need pixel recomputation!
      }
      scheduleRegenerate();
    });
  };

  bindSlider(els.frameCountInput, 'frameCount', (v) => Math.round(Number(v)));
  bindSlider(els.fpsInput, 'fps', (v) => Math.round(Number(v)));
  bindSlider(els.boilAmountInput, 'boilAmount');
  bindSlider(els.boilScaleInput, 'boilScale');
  bindSlider(els.roughAmountInput, 'roughAmount');
  bindSlider(els.strokePulseInput, 'strokePulse');
  bindSlider(els.paperJitterInput, 'paperJitter');
  bindSlider(els.edgeFocusInput, 'edgeFocus');
  bindSlider(els.celOffsetInput, 'celOffset');
  bindSlider(els.sketchThresholdInput, 'sketchThreshold');
  bindSlider(els.sketchWashInput, 'sketchColorWash');

  // Sketch Ink Swatches & Picker
  document.querySelectorAll('.ink-swatch').forEach((sw) => {
    sw.addEventListener('click', () => {
      state.params.sketchInkColor = sw.dataset.ink;
      syncUIFromParams();
      scheduleRegenerate();
    });
  });
  els.sketchInkPicker.addEventListener('input', () => {
    state.params.sketchInkColor = els.sketchInkPicker.value;
    syncUIFromParams();
    scheduleRegenerate();
  });

  // Background Mode
  els.bgModeGroup.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.params.bgMode = btn.dataset.bg;
      syncUIFromParams();
      scheduleRegenerate();
    });
  });
  els.bgColorPicker.addEventListener('input', () => {
    state.params.bgColor = els.bgColorPicker.value;
    scheduleRegenerate();
  });

  // Result box Share & Close buttons
  els.shareFileBtn.addEventListener('click', async () => {
    if (!activeShareFile || !navigator.share) return;
    try {
      await navigator.share({
        files: [activeShareFile],
        title: 'LINE BOIL STUDIO',
      });
    } catch (err) {
      if (err && err.name !== 'AbortError') {
        showStatus(t('msgShareError', { err: err.message }));
      }
    }
  });

  els.closeResultBtn.addEventListener('click', () => {
    els.exportResultBox.hidden = true;
  });

  // -------------------------------------------------------------------------
  // Export Buttons
  // -------------------------------------------------------------------------
  els.exportGifBtn.addEventListener('click', async () => {
    if (!state.frames.length) return;
    try {
      setExportBusy(true);
      showStatus(t('msgEncodingGif'), 0);
      await new Promise((r) => setTimeout(r, 20));
      const matte = state.params.bgMode === 'white' ? '#FFFFFF' : state.params.bgColor || '#FAF6EE';
      const blob = await encodeAnimatedGIF(state.frames, state.params.fps, matte);
      const fname = `${state.sourceName}_lineboil_${state.params.fps}fps.gif`;
      presentExportResult(blob, fname, 'labelGif');
    } catch (err) {
      showStatus(t('msgError', { err: err.message }));
    } finally {
      setExportBusy(false);
    }
  });

  els.exportApngBtn.addEventListener('click', async () => {
    if (!state.frames.length) return;
    try {
      setExportBusy(true);
      showStatus(t('msgEncodingApng'), 0);
      await new Promise((r) => setTimeout(r, 20));
      const blob = await encodeAPNG(state.frames, state.params.fps);
      const fname = `${state.sourceName}_lineboil_${state.params.fps}fps.png`;
      presentExportResult(blob, fname, 'labelApng');
    } catch (err) {
      showStatus(t('msgError', { err: err.message }));
    } finally {
      setExportBusy(false);
    }
  });

  els.exportVideoBtn.addEventListener('click', async () => {
    if (!state.frames.length) return;
    try {
      setExportBusy(true);
      const sec = Number(els.videoSecSelect.value) || 5;
      showStatus(t('msgEncodingVideo', { sec, pct: 0 }), 0);
      const fallbackBg =
        state.params.bgMode === 'white'
          ? '#FFFFFF'
          : state.params.bgMode === 'custom'
          ? state.params.bgColor
          : '#FAF6EE';
      const { blob, ext } = await encodeLoopVideo(
        state.frames,
        state.params.fps,
        sec,
        fallbackBg,
        (prog) => {
          showStatus(t('msgEncodingVideo', { sec, pct: Math.round(prog * 100) }), 0);
        }
      );
      const fname = `${state.sourceName}_lineboil_${sec}s.${ext}`;
      presentExportResult(blob, fname, 'labelVideo', { ext: ext.toUpperCase() });
    } catch (err) {
      showStatus(t('msgError', { err: err.message }));
    } finally {
      setExportBusy(false);
    }
  });

  els.exportZipBtn.addEventListener('click', async () => {
    if (!state.frames.length) return;
    try {
      setExportBusy(true);
      showStatus(t('msgEncodingZip'), 0);
      const blob = await encodePNGZip(state.frames, state.sourceName);
      const fname = `${state.sourceName}_lineboil_${state.frames.length}frames.zip`;
      presentExportResult(blob, fname, 'labelZip', { n: state.frames.length });
    } catch (err) {
      showStatus(t('msgError', { err: err.message }));
    } finally {
      setExportBusy(false);
    }
  });

  els.exportSheetBtn.addEventListener('click', async () => {
    if (!state.frames.length) return;
    try {
      setExportBusy(true);
      showStatus(t('msgEncodingSheet'), 0);
      const blob = await encodeSpriteSheetPNG(state.frames);
      const fname = `${state.sourceName}_spritesheet_${state.frames.length}f.png`;
      presentExportResult(blob, fname, 'labelSheet');
    } catch (err) {
      showStatus(t('msgError', { err: err.message }));
    } finally {
      setExportBusy(false);
    }
  });
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
async function boot() {
  const urlLang = new URLSearchParams(window.location.search).get('lang');
  const initLang = urlLang && SUPPORTED_LANGS.includes(urlLang) ? urlLang : detectInitialLang();
  applyTheme(document.documentElement.dataset.theme || 'dark');
  initEvents();
  applyLanguage(initLang);
  await loadSample('china_girl');
  requestAnimationFrame(animationLoop);
}

boot();
