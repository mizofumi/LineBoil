/**
 * LINE BOIL STUDIO — 100% Procedural Signal-Processing Engine (Zero AI / Zero Network)
 *
 * Implements:
 * 1. Seeded 2D Simplex Noise (Macro hand-trace drift + Micro pen-nib grain)
 * 2. Sobel + Alpha Silhouette Edge Weighting (prevents interior face/gradient warping)
 * 3. Gradient-aligned Subpixel Stroke Weight Breathing (G-pen ink pressure pulse)
 * 4. Single-image Line/Fill Separation for Retro Cel Misregistration ("手描き色ズレ")
 * 5. Difference-of-Gaussians + Sobel Sketch Extraction ("線画抽出スケッチ")
 * 6. Premultiplied-Alpha Bilinear Sampling (zero dark fringes on transparent PNGs)
 */

// ---------------------------------------------------------------------------
// 1. Deterministic PRNG & 2D Simplex Noise
// ---------------------------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GRAD2 = [
  [1, 1], [-1, 1], [1, -1], [-1, -1],
  [1, 0], [-1, 0], [0, 1], [0, -1],
  [0.70710678, 0.70710678], [-0.70710678, 0.70710678],
  [0.70710678, -0.70710678], [-0.70710678, -0.70710678],
];

const F2 = 0.5 * (Math.sqrt(3.0) - 1.0);
const G2 = (3.0 - Math.sqrt(3.0)) / 6.0;

export function createSimplex2D(seed = 1) {
  const rand = mulberry32(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }
  const perm = new Uint8Array(512);
  const permMod12 = new Uint8Array(512);
  for (let i = 0; i < 512; i++) {
    perm[i] = p[i & 255];
    permMod12[i] = perm[i] % 12;
  }

  return function noise2D(xin, yin) {
    let n0 = 0, n1 = 0, n2 = 0;
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const X0 = i - t;
    const Y0 = j - t;
    const x0 = xin - X0;
    const y0 = yin - Y0;

    let i1, j1;
    if (x0 > y0) {
      i1 = 1;
      j1 = 0;
    } else {
      i1 = 0;
      j1 = 1;
    }

    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1.0 + 2.0 * G2;
    const y2 = y0 - 1.0 + 2.0 * G2;

    const ii = i & 255;
    const jj = j & 255;

    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 >= 0) {
      const gi0 = permMod12[ii + perm[jj]];
      t0 *= t0;
      n0 = t0 * t0 * (GRAD2[gi0][0] * x0 + GRAD2[gi0][1] * y0);
    }

    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 >= 0) {
      const gi1 = permMod12[ii + i1 + perm[jj + j1]];
      t1 *= t1;
      n1 = t1 * t1 * (GRAD2[gi1][0] * x1 + GRAD2[gi1][1] * y1);
    }

    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 >= 0) {
      const gi2 = permMod12[ii + 1 + perm[jj + 1]];
      t2 *= t2;
      n2 = t2 * t2 * (GRAD2[gi2][0] * x2 + GRAD2[gi2][1] * y2);
    }

    return 70.0 * (n0 + n1 + n2); // [-1, 1]
  };
}

// ---------------------------------------------------------------------------
// 2. Fast Separable Box Blur for Float32 Arrays
// ---------------------------------------------------------------------------
function boxBlurFloat32(src, width, height, radius) {
  if (radius <= 0) return new Float32Array(src);
  const tmp = new Float32Array(width * height);
  const dst = new Float32Array(width * height);
  const win = radius * 2 + 1;
  const invWin = 1.0 / win;

  // Horizontal pass
  for (let y = 0; y < height; y++) {
    const rowOffset = y * width;
    let sum = src[rowOffset] * (radius + 1);
    for (let x = 1; x <= radius; x++) {
      sum += src[rowOffset + Math.min(width - 1, x)];
    }
    for (let x = 0; x < width; x++) {
      tmp[rowOffset + x] = sum * invWin;
      const leftIdx = Math.max(0, x - radius);
      const rightIdx = Math.min(width - 1, x + radius + 1);
      sum += src[rowOffset + rightIdx] - src[rowOffset + leftIdx];
    }
  }

  // Vertical pass
  for (let x = 0; x < width; x++) {
    let sum = tmp[x] * (radius + 1);
    for (let y = 1; y <= radius; y++) {
      sum += tmp[Math.min(height - 1, y) * width + x];
    }
    for (let y = 0; y < height; y++) {
      dst[y * width + x] = sum * invWin;
      const topIdx = Math.max(0, y - radius);
      const botIdx = Math.min(height - 1, y + radius + 1);
      sum += tmp[botIdx * width + x] - tmp[topIdx * width + x];
    }
  }

  return dst;
}

// ---------------------------------------------------------------------------
// 3. Source Image Pre-Analysis (Computed once on image upload / resize)
// ---------------------------------------------------------------------------
export function analyzeSourceImage(imageData) {
  const { width, height, data } = imageData;
  const count = width * height;

  // Premultiplied RGBA channels (0..255 scale for R,G,B premultiplied by alpha 0..1)
  const pmR = new Float32Array(count);
  const pmG = new Float32Array(count);
  const pmB = new Float32Array(count);
  const pmA = new Float32Array(count); // 0..255

  // Effective luminance (white=1 for transparent areas so dark strokes stand out cleanly)
  const lum = new Float32Array(count);
  const alphaNorm = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const idx = i * 4;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const a = data[idx + 3];
    const an = a / 255.0;

    pmR[i] = r * an;
    pmG[i] = g * an;
    pmB[i] = b * an;
    pmA[i] = a;
    alphaNorm[i] = an;

    const rawLum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0;
    // Composite over virtual white paper for consistent luminance analysis
    lum[i] = rawLum * an + 1.0 * (1.0 - an);
  }

  // Blurred luminance for Difference-of-Gaussians (local line ink detection)
  const blurLumSmall = boxBlurFloat32(lum, width, height, 2);
  const blurLumWide = boxBlurFloat32(boxBlurFloat32(lum, width, height, 5), width, height, 5);

  // Sobel gradient on luminance + alpha silhouette
  const normGX = new Float32Array(count);
  const normGY = new Float32Array(count);
  const rawEdge = new Float32Array(count);
  const sketchSignal = new Float32Array(count);
  const inkWeight = new Float32Array(count);

  for (let y = 0; y < height; y++) {
    const ym1 = Math.max(0, y - 1);
    const yp1 = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x++) {
      const xm1 = Math.max(0, x - 1);
      const xp1 = Math.min(width - 1, x + 1);
      const i = y * width + x;

      // Luminance Sobel
      const tl = lum[ym1 * width + xm1];
      const tc = lum[ym1 * width + x];
      const tr = lum[ym1 * width + xp1];
      const ml = lum[y * width + xm1];
      const mr = lum[y * width + xp1];
      const bl = lum[yp1 * width + xm1];
      const bc = lum[yp1 * width + x];
      const br = lum[yp1 * width + xp1];

      const gxL = -tl + tr - 2.0 * ml + 2.0 * mr - bl + br;
      const gyL = -tl - 2.0 * tc - tr + bl + 2.0 * bc + br;

      // Alpha Sobel (for transparent sticker/character silhouettes!)
      const atl = alphaNorm[ym1 * width + xm1];
      const atc = alphaNorm[ym1 * width + x];
      const atr = alphaNorm[ym1 * width + xp1];
      const aml = alphaNorm[y * width + xm1];
      const amr = alphaNorm[y * width + xp1];
      const abl = alphaNorm[yp1 * width + xm1];
      const abc = alphaNorm[yp1 * width + x];
      const abr = alphaNorm[yp1 * width + xp1];

      const gxA = -atl + atr - 2.0 * aml + 2.0 * amr - abl + abr;
      const gyA = -atl - 2.0 * atc - atr + abl + 2.0 * abc + abr;

      const magL = Math.hypot(gxL, gyL);
      const magA = Math.hypot(gxA, gyA);

      // Gradient direction pointing from dark stroke toward brighter exterior (or inside->outside alpha)
      let gx = gxL;
      let gy = gyL;
      if (magA * 0.85 > magL) {
        gx = -gxA;
        gy = -gyA;
      }
      const mag = Math.hypot(gx, gy);
      if (mag > 1e-4) {
        normGX[i] = gx / mag;
        normGY[i] = gy / mag;
      }

      const combinedEdge = Math.min(1.0, Math.max(magL * 0.65, magA * 0.75));
      rawEdge[i] = combinedEdge;

      // Local dark stroke detection (DoG)
      const dog = Math.max(0.0, blurLumWide[i] - lum[i]);
      const localContrast = Math.max(0.0, blurLumWide[i] - blurLumSmall[i]);
      sketchSignal[i] = Math.min(1.0, combinedEdge * 0.72 + dog * 2.6 + localContrast * 1.2);

      // Ink weight for Cel Misregistration mode (separates dark outlines from flat color fills)
      const an = alphaNorm[i];
      const darkLineScore = Math.min(1.0, Math.max(0.0, (dog - 0.035) * 5.2 + (magL - 0.25) * 0.55));
      inkWeight[i] = darkLineScore * an;
    }
  }

  // Smooth & dilate rawEdge into a gentle halo around strokes so lines boil freely without tearing
  const blurredEdge1 = boxBlurFloat32(rawEdge, width, height, 4);
  const blurredEdge2 = boxBlurFloat32(blurredEdge1, width, height, 6);
  const edgeWeight = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    edgeWeight[i] = Math.min(1.0, Math.max(rawEdge[i], blurredEdge2[i] * 2.8));
  }

  // Build an inpainted "Color Fill Only" layer (dilates non-ink fill colors under dark lines)
  // Used by Mode 3 ("手描き色ズレ") so shifting the fill doesn't duplicate black ink lines!
  let fillR = new Float32Array(pmR);
  let fillG = new Float32Array(pmG);
  let fillB = new Float32Array(pmB);
  let fillA = new Float32Array(pmA);
  let fillInk = new Float32Array(inkWeight);

  // 3 passes of 3x3 morphological fill propagation into high-ink pixels
  for (let pass = 0; pass < 3; pass++) {
    const nextR = new Float32Array(fillR);
    const nextG = new Float32Array(fillG);
    const nextB = new Float32Array(fillB);
    const nextA = new Float32Array(fillA);
    const nextInk = new Float32Array(fillInk);

    for (let y = 0; y < height; y++) {
      const ym1 = Math.max(0, y - 1);
      const yp1 = Math.min(height - 1, y + 1);
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        if (fillInk[i] < 0.22) continue;

        let bestScore = -1;
        let bestIdx = i;
        const xm1 = Math.max(0, x - 1);
        const xp1 = Math.min(width - 1, x + 1);

        const neighbors = [
          ym1 * width + x,
          yp1 * width + x,
          y * width + xm1,
          y * width + xp1,
          ym1 * width + xm1,
          ym1 * width + xp1,
          yp1 * width + xm1,
          yp1 * width + xp1,
        ];

        for (let k = 0; k < 8; k++) {
          const ni = neighbors[k];
          if (fillA[ni] < 16) continue;
          // Prefer neighbor with low inkWeight and high alpha
          const score = (1.0 - fillInk[ni]) * 2.0 + (fillA[ni] / 255.0) * 0.5;
          if (score > bestScore) {
            bestScore = score;
            bestIdx = ni;
          }
        }

        if (bestIdx !== i && bestScore > (1.0 - fillInk[i]) * 2.0) {
          const blend = Math.min(0.92, fillInk[i]);
          nextR[i] = fillR[i] * (1 - blend) + fillR[bestIdx] * blend;
          nextG[i] = fillG[i] * (1 - blend) + fillG[bestIdx] * blend;
          nextB[i] = fillB[i] * (1 - blend) + fillB[bestIdx] * blend;
          nextA[i] = Math.max(fillA[i], fillA[bestIdx] * blend);
          nextInk[i] = fillInk[bestIdx] * 0.7;
        }
      }
    }

    fillR = nextR;
    fillG = nextG;
    fillB = nextB;
    fillA = nextA;
    fillInk = nextInk;
  }

  return {
    width,
    height,
    pmR,
    pmG,
    pmB,
    pmA,
    lum,
    normGX,
    normGY,
    edgeWeight,
    sketchSignal,
    inkWeight,
    fillR,
    fillG,
    fillB,
    fillA,
  };
}

// ---------------------------------------------------------------------------
// 4. Premultiplied Bilinear Sampler Helper
// ---------------------------------------------------------------------------
function samplePremulBilinear(chR, chG, chB, chA, width, height, sx, sy, out) {
  // Clamp to valid range with 0.5px transparent border tolerance
  if (sx < -0.5 || sy < -0.5 || sx > width - 0.5 || sy > height - 0.5) {
    out[0] = 0;
    out[1] = 0;
    out[2] = 0;
    out[3] = 0;
    return;
  }
  const cx = Math.max(0, Math.min(width - 1.0001, sx));
  const cy = Math.max(0, Math.min(height - 1.0001, sy));
  const x0 = cx | 0;
  const y0 = cy | 0;
  const x1 = Math.min(width - 1, x0 + 1);
  const y1 = Math.min(height - 1, y0 + 1);
  const fx = cx - x0;
  const fy = cy - y0;
  const ifx = 1.0 - fx;
  const ify = 1.0 - fy;

  const w00 = ifx * ify;
  const w10 = fx * ify;
  const w01 = ifx * fy;
  const w11 = fx * fy;

  const i00 = y0 * width + x0;
  const i10 = y0 * width + x1;
  const i01 = y1 * width + x0;
  const i11 = y1 * width + x1;

  out[0] = chR[i00] * w00 + chR[i10] * w10 + chR[i01] * w01 + chR[i11] * w11;
  out[1] = chG[i00] * w00 + chG[i10] * w10 + chG[i01] * w01 + chG[i11] * w11;
  out[2] = chB[i00] * w00 + chB[i10] * w10 + chB[i01] * w01 + chB[i11] * w11;
  out[3] = chA[i00] * w00 + chA[i10] * w10 + chA[i01] * w01 + chA[i11] * w11;
}

function sampleScalarBilinear(arr, width, height, sx, sy) {
  const cx = Math.max(0, Math.min(width - 1.0001, sx));
  const cy = Math.max(0, Math.min(height - 1.0001, sy));
  const x0 = cx | 0;
  const y0 = cy | 0;
  const x1 = Math.min(width - 1, x0 + 1);
  const y1 = Math.min(height - 1, y0 + 1);
  const fx = cx - x0;
  const fy = cy - y0;

  const i00 = y0 * width + x0;
  const i10 = y0 * width + x1;
  const i01 = y1 * width + x0;
  const i11 = y1 * width + x1;

  return (
    arr[i00] * (1 - fx) * (1 - fy) +
    arr[i10] * fx * (1 - fy) +
    arr[i01] * (1 - fx) * fy +
    arr[i11] * fx * fy
  );
}

function parseHexColor(hex) {
  const clean = (hex || '#1f1e1c').replace('#', '');
  const num = parseInt(clean, 16);
  if (Number.isNaN(num)) return [31, 30, 28];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

// ---------------------------------------------------------------------------
// 5. Coarse Macro Displacement Grid Builder (Fast & Artifact-Free)
// ---------------------------------------------------------------------------
function buildCoarseNoiseGrid(width, height, step, scale, seedOffset) {
  const gw = Math.ceil(width / step) + 2;
  const gh = Math.ceil(height / step) + 2;
  const noiseX = createSimplex2D(seedOffset);
  const noiseY = createSimplex2D(seedOffset + 7919);
  const noiseW = createSimplex2D(seedOffset + 15485); // Stroke pulse modulation

  const gridX = new Float32Array(gw * gh);
  const gridY = new Float32Array(gw * gh);
  const gridW = new Float32Array(gw * gh);

  const invScale = 1.0 / Math.max(4.0, scale);
  const invPulseScale = 1.0 / Math.max(8.0, scale * 0.75);

  for (let gy = 0; gy < gh; gy++) {
    const py = gy * step;
    for (let gx = 0; gx < gw; gx++) {
      const px = gx * step;
      const idx = gy * gw + gx;
      // 2-octave smooth hand-drift
      const nx =
        noiseX(px * invScale, py * invScale) * 0.75 +
        noiseX(px * invScale * 2.1 + 31.7, py * invScale * 2.1 + 19.3) * 0.25;
      const ny =
        noiseY(px * invScale, py * invScale) * 0.75 +
        noiseY(px * invScale * 2.1 + 11.1, py * invScale * 2.1 + 47.9) * 0.25;
      gridX[idx] = nx;
      gridY[idx] = ny;
      gridW[idx] = noiseW(px * invPulseScale, py * invPulseScale);
    }
  }

  return { gw, gh, step, gridX, gridY, gridW };
}

// Fast 256x256 Micro-Roughness Tile Table (Pen-nib high-frequency jitter)
function buildMicroTable(roughScale, seedOffset) {
  const SIZE = 256;
  const noiseX = createSimplex2D(seedOffset + 31337);
  const noiseY = createSimplex2D(seedOffset + 65521);
  const tabX = new Float32Array(SIZE * SIZE);
  const tabY = new Float32Array(SIZE * SIZE);

  // Use quantized integer harmonic frequency for seamless 256px wrapping
  const freq = Math.max(4, Math.round(SIZE / Math.max(2.0, roughScale)));
  const twoPiOverSize = (Math.PI * 2.0) / SIZE;

  // Seamless 2D torus mapping or multi-frequency blend
  const invScale = 1.0 / Math.max(1.8, roughScale);
  for (let y = 0; y < SIZE; y++) {
    const uy = y / SIZE;
    for (let x = 0; x < SIZE; x++) {
      const ux = x / SIZE;
      // Smooth edge blend for seamless tiling
      const n1x = noiseX(x * invScale, y * invScale);
      const n2x = noiseX((x - SIZE) * invScale, y * invScale);
      const n3x = noiseX(x * invScale, (y - SIZE) * invScale);
      const n4x = noiseX((x - SIZE) * invScale, (y - SIZE) * invScale);
      const bx =
        n1x * (1 - ux) * (1 - uy) +
        n2x * ux * (1 - uy) +
        n3x * (1 - ux) * uy +
        n4x * ux * uy;

      const n1y = noiseY(x * invScale, y * invScale);
      const n2y = noiseY((x - SIZE) * invScale, y * invScale);
      const n3y = noiseY(x * invScale, (y - SIZE) * invScale);
      const n4y = noiseY((x - SIZE) * invScale, (y - SIZE) * invScale);
      const by =
        n1y * (1 - ux) * (1 - uy) +
        n2y * ux * (1 - uy) +
        n3y * (1 - ux) * uy +
        n4y * ux * uy;

      // Normalize blend variance boost (variance drops slightly in middle of bilinear blend)
      const normFactor = 1.0 / Math.hypot((1 - ux) * (1 - uy) + ux * uy, ux * (1 - uy) + (1 - ux) * uy + 0.35);
      const idx = y * SIZE + x;
      tabX[idx] = bx * Math.min(1.45, normFactor) + 0.12 * Math.sin(freq * x * twoPiOverSize);
      tabY[idx] = by * Math.min(1.45, normFactor) + 0.12 * Math.cos(freq * y * twoPiOverSize);
    }
  }
  return { tabX, tabY };
}

// ---------------------------------------------------------------------------
// 6. Generate Single Boiled Cel Frame
// ---------------------------------------------------------------------------
export function renderBoilFrame(analysis, protectionMask, params, frameIndex) {
  const {
    width,
    height,
    pmR,
    pmG,
    pmB,
    pmA,
    normGX,
    normGY,
    edgeWeight,
    sketchSignal,
    inkWeight,
    fillR,
    fillG,
    fillB,
    fillA,
  } = analysis;

  const {
    mode = 'edge-focus',
    boilAmount = 2.4,
    boilScale = 38,
    roughAmount = 0.8,
    roughScale = 5.5,
    edgeFocus = 0.75,
    strokePulse = 0.35,
    paperJitter = 0.35,
    celOffset = 2.8,
    sketchInkColor = '#1F1E1C',
    sketchThreshold = 0.25,
    sketchColorWash = 0.18,
    bgMode = 'transparent',
    bgColor = '#FAF6EE',
    seed = 2026,
  } = params;

  const frameSeed = (seed * 1009 + frameIndex * 7919 + 17) >>> 0;
  const rand = mulberry32(frameSeed);

  // Optional peg-bar cel registration micro-jitter (translation + tiny rotation)
  const shiftX = paperJitter > 0 ? (rand() * 2 - 1) * paperJitter : 0;
  const shiftY = paperJitter > 0 ? (rand() * 2 - 1) * paperJitter : 0;
  const rotRad = paperJitter > 0 ? ((rand() * 2 - 1) * paperJitter * 0.12 * Math.PI) / 180.0 : 0;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);
  const cxCenter = width * 0.5;
  const cyCenter = height * 0.5;

  // Coarse grid for Macro wobble & Stroke pulse
  const STEP = 6;
  const invStep = 1.0 / STEP;
  const macro = buildCoarseNoiseGrid(width, height, STEP, boilScale, frameSeed);
  const micro = buildMicroTable(roughScale, frameSeed);

  // Separate fill displacement grid for Mode 3 ("cel-offset")
  const isCelOffset = mode === 'cel-offset';
  const isSketch = mode === 'sketch';
  const effectiveEdgeFocus =
    mode === 'edge-focus' ? edgeFocus : mode === 'standard' ? 0.0 : edgeFocus * 0.45;

  let fillMacro = null;
  let fillBiasX = 0;
  let fillBiasY = 0;
  if (isCelOffset) {
    fillMacro = buildCoarseNoiseGrid(width, height, STEP, boilScale * 1.15, frameSeed + 50021);
    const angle = rand() * Math.PI * 2.0;
    fillBiasX = Math.cos(angle) * celOffset * 0.65;
    fillBiasY = Math.sin(angle) * celOffset * 0.65;
  }

  const [inkR, inkG, inkB] = parseHexColor(sketchInkColor);
  const useOpaqueBg = bgMode !== 'transparent';
  const [bgR, bgG, bgB] =
    bgMode === 'white'
      ? [255, 255, 255]
      : bgMode === 'paper'
      ? [248, 244, 234]
      : parseHexColor(bgColor);

  const outData = new Uint8ClampedArray(width * height * 4);
  const samp = new Float32Array(4);
  const sampFill = new Float32Array(4);

  const gw = macro.gw;
  const gridX = macro.gridX;
  const gridY = macro.gridY;
  const gridW = macro.gridW;
  const tabX = micro.tabX;
  const tabY = micro.tabY;
  const hasProtection = protectionMask && protectionMask.length === width * height;

  for (let y = 0; y < height; y++) {
    const gyFull = y * invStep;
    const gy0 = gyFull | 0;
    const fy = gyFull - gy0;
    const ify = 1.0 - fy;
    const rowG0 = gy0 * gw;
    const rowG1 = (gy0 + 1) * gw;
    const microRow = (y & 255) << 8;
    const dyCenter = y - cyCenter;
    const rowPix = y * width;

    for (let x = 0; x < width; x++) {
      const i = rowPix + x;

      // Protection brush attenuation (0 = normal boil, 255 = completely locked/protected)
      const protect = hasProtection ? 1.0 - protectionMask[i] / 255.0 : 1.0;

      // Edge-focus weight: smoothly blends between full-image boil and stroke-concentrated boil
      const ew = edgeWeight[i];
      const localWeight = (1.0 - effectiveEdgeFocus + effectiveEdgeFocus * (0.12 + 0.88 * ew)) * protect;

      // Bilinear lookup in coarse macro noise grid
      const gxFull = x * invStep;
      const gx0 = gxFull | 0;
      const fx = gxFull - gx0;
      const ifx = 1.0 - fx;

      const w00 = ifx * ify;
      const w10 = fx * ify;
      const w01 = ifx * fy;
      const w11 = fx * fy;

      const idx00 = rowG0 + gx0;
      const idx10 = idx00 + 1;
      const idx01 = rowG1 + gx0;
      const idx11 = idx01 + 1;

      const mnx =
        gridX[idx00] * w00 + gridX[idx10] * w10 + gridX[idx01] * w01 + gridX[idx11] * w11;
      const mny =
        gridY[idx00] * w00 + gridY[idx10] * w10 + gridY[idx01] * w01 + gridY[idx11] * w11;
      const mnw =
        gridW[idx00] * w00 + gridW[idx10] * w10 + gridW[idx01] * w01 + gridW[idx11] * w11;

      // High-frequency pen-nib micro jitter (concentrated slightly more on edges)
      const mIdx = microRow | (x & 255);
      const nibWeight = (0.35 + 0.65 * ew) * protect;
      const rnx = tabX[mIdx] * roughAmount * nibWeight;
      const rny = tabY[mIdx] * roughAmount * nibWeight;

      // Stroke thickness breathing along image gradient
      const pulse = mnw * strokePulse * ew * protect;
      const pxGrad = normGX[i] * pulse;
      const pyGrad = normGY[i] * pulse;

      // Peg-bar cel registration transform
      const dxCenter = x - cxCenter;
      const baseX = paperJitter > 0
        ? cxCenter + dxCenter * cosR - dyCenter * sinR + shiftX * protect
        : x;
      const baseY = paperJitter > 0
        ? cyCenter + dxCenter * sinR + dyCenter * cosR + shiftY * protect
        : y;

      const sx = baseX + mnx * boilAmount * localWeight + rnx + pxGrad;
      const sy = baseY + mny * boilAmount * localWeight + rny + pyGrad;

      const outIdx = i * 4;
      let finalPMR = 0;
      let finalPMG = 0;
      let finalPMB = 0;
      let finalA = 0;

      if (isSketch) {
        // Mode 4: Hand-drawn Line Art Extraction + Optional Watercolor Wash
        const sig = sampleScalarBilinear(sketchSignal, width, height, sx, sy);
        samplePremulBilinear(pmR, pmG, pmB, pmA, width, height, sx, sy, samp);

        // Soft ink curve around threshold
        const thresh = Math.max(0.04, sketchThreshold);
        const lineAlpha = Math.min(1.0, Math.max(0.0, (sig - thresh * 0.55) / (thresh * 0.95)));
        const shapedInk = lineAlpha * lineAlpha * (3.0 - 2.0 * lineAlpha); // smoothstep

        // Optional original color wash
        const wash = sketchColorWash;
        const srcAn = samp[3] / 255.0;
        const washA = srcAn * wash;

        // Composite ink over wash (both premultiplied)
        const outAn = shapedInk + washA * (1.0 - shapedInk);
        finalA = outAn * 255.0;
        finalPMR = inkR * shapedInk + samp[0] * wash * (1.0 - shapedInk);
        finalPMG = inkG * shapedInk + samp[1] * wash * (1.0 - shapedInk);
        finalPMB = inkB * shapedInk + samp[2] * wash * (1.0 - shapedInk);
      } else if (isCelOffset && fillMacro) {
        // Mode 3: Hand-painted Cel Misregistration (Line layer + independently shifted Fill layer)
        const fGridX = fillMacro.gridX;
        const fGridY = fillMacro.gridY;
        const fnx =
          fGridX[idx00] * w00 + fGridX[idx10] * w10 + fGridX[idx01] * w01 + fGridX[idx11] * w11;
        const fny =
          fGridY[idx00] * w00 + fGridY[idx10] * w10 + fGridY[idx01] * w01 + fGridY[idx11] * w11;

        const fsx = baseX + (fnx * (boilAmount + celOffset * 0.55) + fillBiasX) * protect + rnx * 0.4;
        const fsy = baseY + (fny * (boilAmount + celOffset * 0.55) + fillBiasY) * protect + rny * 0.4;

        // Sample inpainted fill layer at shifted coordinates
        samplePremulBilinear(fillR, fillG, fillB, fillA, width, height, fsx, fsy, sampFill);
        // Sample original line+color at line-boil coordinates + inkWeight
        samplePremulBilinear(pmR, pmG, pmB, pmA, width, height, sx, sy, samp);
        const lineInk = Math.min(1.0, sampleScalarBilinear(inkWeight, width, height, sx, sy) * 1.35);

        // Alpha-over: Line ink sits on top of shifted Fill
        const lineAn = (samp[3] / 255.0) * lineInk;
        const fillAn = sampFill[3] / 255.0;
        const outAn = lineAn + fillAn * (1.0 - lineAn);

        finalA = outAn * 255.0;
        finalPMR = samp[0] * lineInk + sampFill[0] * (1.0 - lineAn);
        finalPMG = samp[1] * lineInk + sampFill[1] * (1.0 - lineAn);
        finalPMB = samp[2] * lineInk + sampFill[2] * (1.0 - lineAn);
      } else {
        // Mode 1 (Standard) & Mode 2 (Edge-Focus)
        samplePremulBilinear(pmR, pmG, pmB, pmA, width, height, sx, sy, samp);
        finalPMR = samp[0];
        finalPMG = samp[1];
        finalPMB = samp[2];
        finalA = samp[3];
      }

      if (useOpaqueBg) {
        const an = Math.min(1.0, Math.max(0.0, finalA / 255.0));
        const invAn = 1.0 - an;
        outData[outIdx] = Math.round(finalPMR + bgR * invAn);
        outData[outIdx + 1] = Math.round(finalPMG + bgG * invAn);
        outData[outIdx + 2] = Math.round(finalPMB + bgB * invAn);
        outData[outIdx + 3] = 255;
      } else {
        if (finalA <= 0.5) {
          outData[outIdx] = 0;
          outData[outIdx + 1] = 0;
          outData[outIdx + 2] = 0;
          outData[outIdx + 3] = 0;
        } else {
          const invAn = 255.0 / finalA;
          outData[outIdx] = Math.round(finalPMR * invAn);
          outData[outIdx + 1] = Math.round(finalPMG * invAn);
          outData[outIdx + 2] = Math.round(finalPMB * invAn);
          outData[outIdx + 3] = Math.round(finalA);
        }
      }
    }
  }

  return new ImageData(outData, width, height);
}

export function generateAllBoilFrames(analysis, protectionMask, params) {
  const count = Math.max(2, Math.min(12, Math.round(params.frameCount || 3)));
  const frames = [];
  for (let i = 0; i < count; i++) {
    frames.push(renderBoilFrame(analysis, protectionMask, params, i));
  }
  return frames;
}

// ---------------------------------------------------------------------------
// 7. Curated Presets (アニメ・MV・スタンプ定番プリセット)
// ---------------------------------------------------------------------------
export const BOIL_PRESETS = [
  {
    id: 'indie-mv',
    name: '王道インディーMV',
    desc: '輪郭だけ気持ちよく揺れる定番3枚ループ',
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
      celOffset: 2.5,
    },
  },
  {
    id: 'yuru-stamp',
    name: 'ぷるぷるスタンプ',
    desc: 'ゆるキャラ・LINE絵文字向けの大きめ揺れ',
    params: {
      mode: 'standard',
      frameCount: 3,
      fps: 6,
      boilAmount: 3.6,
      boilScale: 44,
      roughAmount: 0.55,
      roughScale: 6.0,
      edgeFocus: 0.3,
      strokePulse: 0.45,
      paperJitter: 0.6,
      celOffset: 2.5,
    },
  },
  {
    id: 'fine-pen',
    name: '繊細ペン画・立ち絵',
    desc: '顔を崩さず線先に手描きの呼吸を宿す',
    params: {
      mode: 'edge-focus',
      frameCount: 4,
      fps: 10,
      boilAmount: 1.3,
      boilScale: 28,
      roughAmount: 0.95,
      roughScale: 4.2,
      edgeFocus: 0.92,
      strokePulse: 0.4,
      paperJitter: 0.15,
      celOffset: 2.0,
    },
  },
  {
    id: 'retro-cel',
    name: 'レトロ色ズレ作画',
    desc: '線と塗りが別々に揺れる手塗りセル・リソグラフ風',
    params: {
      mode: 'cel-offset',
      frameCount: 3,
      fps: 8,
      boilAmount: 2.1,
      boilScale: 40,
      roughAmount: 0.7,
      roughScale: 5.0,
      edgeFocus: 0.7,
      strokePulse: 0.35,
      paperJitter: 0.4,
      celOffset: 3.4,
    },
  },
  {
    id: 'genga-sketch',
    name: '原画鉛筆スケッチ化',
    desc: '写真やイラストを手描き原画の線画ボイルに変換',
    params: {
      mode: 'sketch',
      frameCount: 4,
      fps: 8,
      boilAmount: 2.4,
      boilScale: 34,
      roughAmount: 1.1,
      roughScale: 4.5,
      edgeFocus: 0.5,
      strokePulse: 0.5,
      paperJitter: 0.45,
      sketchInkColor: '#243B6B',
      sketchThreshold: 0.24,
      sketchColorWash: 0.16,
      bgMode: 'paper',
    },
  },
  {
    id: 'emo-rock',
    name: '感情エモ・激しめ',
    desc: 'サビや叫びカット用の荒々しいインク揺れ',
    params: {
      mode: 'edge-focus',
      frameCount: 4,
      fps: 12,
      boilAmount: 4.8,
      boilScale: 26,
      roughAmount: 1.65,
      roughScale: 4.0,
      edgeFocus: 0.72,
      strokePulse: 0.85,
      paperJitter: 0.9,
      celOffset: 3.0,
    },
  },
];
