/**
 * LINE BOIL STUDIO — Zero-Dependency Client-Side Exporters
 *
 * Supports:
 * 1. Animated GIF (GIF89a with adaptive Median-Cut 256-color palette + clean transparency)
 * 2. Transparent APNG (32-bit RGBA lossless Animated PNG via Web CompressionStream)
 * 3. Loop Video (MP4 / WebM high-bitrate loop export for X / TikTok / Reels / CapCut / AE)
 * 4. Sequential PNG ZIP (frame_01.png ... frame_0N.png packed in standard PKZIP)
 * 5. Horizontal Sprite Sheet PNG (for game engines / CSS / AE)
 */

// ---------------------------------------------------------------------------
// Shared CRC32 Table (Used by APNG and PKZIP)
// ---------------------------------------------------------------------------
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes, start = 0, length = bytes.length - start) {
  let c = 0xffffffff;
  const end = start + length;
  for (let i = start; i < end; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

// ---------------------------------------------------------------------------
// 1. Lossless 32-bit RGBA APNG Encoder
// ---------------------------------------------------------------------------
async function zlibCompress(rawBytes) {
  const cs = new CompressionStream('deflate'); // RFC 1950 zlib stream required by PNG
  const writer = cs.writable.getWriter();
  writer.write(rawBytes);
  writer.close();
  const buf = await new Response(cs.readable).arrayBuffer();
  return new Uint8Array(buf);
}

function makePNGChunk(typeStr, dataBytes) {
  const len = dataBytes.length;
  const chunk = new Uint8Array(12 + len);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, len, false);
  for (let i = 0; i < 4; i++) {
    chunk[4 + i] = typeStr.charCodeAt(i);
  }
  chunk.set(dataBytes, 8);
  const crc = crc32(chunk, 4, 4 + len);
  view.setUint32(8 + len, crc, false);
  return chunk;
}

function encodePNGScanlinesSubFilter(imageData) {
  const { width, height, data } = imageData;
  const stride = width * 4;
  const raw = new Uint8Array(height * (1 + stride));

  for (let y = 0; y < height; y++) {
    const outRow = y * (1 + stride);
    const inRow = y * stride;
    raw[outRow] = 1; // Filter type 1: Sub (great compression for illustrations)
    for (let b = 0; b < stride; b++) {
      const left = b >= 4 ? data[inRow + b - 4] : 0;
      raw[outRow + 1 + b] = (data[inRow + b] - left) & 0xff;
    }
  }
  return raw;
}

export async function encodeAPNG(frames, fps = 8) {
  if (!frames || frames.length === 0) throw new Error('フレームがありません');
  const { width, height } = frames[0];

  const pngSig = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR
  const ihdr = new Uint8Array(13);
  const ihdrView = new DataView(ihdr.buffer);
  ihdrView.setUint32(0, width, false);
  ihdrView.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth 8
  ihdr[9] = 6; // color type 6: RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  // acTL (Animation Control)
  const actl = new Uint8Array(8);
  const actlView = new DataView(actl.buffer);
  actlView.setUint32(0, frames.length, false);
  actlView.setUint32(4, 0, false); // 0 = infinite loop

  const chunks = [pngSig, makePNGChunk('IHDR', ihdr), makePNGChunk('acTL', actl)];

  let seqNum = 0;
  const delayNum = 1000;
  const delayDen = Math.round(fps * 1000);

  for (let i = 0; i < frames.length; i++) {
    // fcTL (Frame Control)
    const fctl = new Uint8Array(26);
    const fctlView = new DataView(fctl.buffer);
    fctlView.setUint32(0, seqNum++, false);
    fctlView.setUint32(4, width, false);
    fctlView.setUint32(8, height, false);
    fctlView.setUint32(12, 0, false); // x_offset
    fctlView.setUint32(16, 0, false); // y_offset
    fctlView.setUint16(20, delayNum, false);
    fctlView.setUint16(22, delayDen, false);
    fctl[24] = 1; // APNG_DISPOSE_OP_BACKGROUND (clears previous frame cleanly for transparency)
    fctl[25] = 0; // APNG_BLEND_OP_SOURCE
    chunks.push(makePNGChunk('fcTL', fctl));

    const scanlines = encodePNGScanlinesSubFilter(frames[i]);
    const compressed = await zlibCompress(scanlines);

    if (i === 0) {
      chunks.push(makePNGChunk('IDAT', compressed));
    } else {
      const fdat = new Uint8Array(4 + compressed.length);
      const fdatView = new DataView(fdat.buffer);
      fdatView.setUint32(0, seqNum++, false);
      fdat.set(compressed, 4);
      chunks.push(makePNGChunk('fdAT', fdat));
    }
  }

  chunks.push(makePNGChunk('IEND', new Uint8Array(0)));
  return new Blob(chunks, { type: 'image/png' });
}

// ---------------------------------------------------------------------------
// 2. GIF89a Encoder (Median-Cut 256-Color Quantizer + Transparency Support)
// ---------------------------------------------------------------------------
function buildAdaptivePalette255(rgbaData, matteRGB = [248, 244, 234]) {
  // Sample up to ~20,000 opaque pixels to build a fast, accurate 255-color palette
  // Index 255 is reserved for transparent pixels
  const totalPixels = rgbaData.length >>> 2;
  const stride = Math.max(1, Math.floor(totalPixels / 20000));
  const samples = [];

  for (let p = 0; p < totalPixels; p += stride) {
    const idx = p * 4;
    const a = rgbaData[idx + 3];
    if (a < 120) continue;
    const an = a / 255.0;
    const r = Math.round(rgbaData[idx] * an + matteRGB[0] * (1 - an));
    const g = Math.round(rgbaData[idx + 1] * an + matteRGB[1] * (1 - an));
    const b = Math.round(rgbaData[idx + 2] * an + matteRGB[2] * (1 - an));
    samples.push([r, g, b]);
  }

  if (samples.length === 0) {
    const pal = new Uint8Array(256 * 3);
    return { palette: pal, lookupCache: new Int16Array(32768).fill(-1) };
  }

  // Median-cut into up to 255 boxes
  let boxes = [samples];
  while (boxes.length < 255) {
    let bestIdx = -1;
    let bestRange = -1;
    let bestChannel = 0;

    for (let i = 0; i < boxes.length; i++) {
      const box = boxes[i];
      if (box.length <= 1) continue;
      let minR = 255, maxR = 0, minG = 255, maxG = 0, minB = 255, maxB = 0;
      for (let k = 0; k < box.length; k++) {
        const c = box[k];
        if (c[0] < minR) minR = c[0];
        if (c[0] > maxR) maxR = c[0];
        if (c[1] < minG) minG = c[1];
        if (c[1] > maxG) maxG = c[1];
        if (c[2] < minB) minB = c[2];
        if (c[2] > maxB) maxB = c[2];
      }
      const rRange = (maxR - minR) * 1.05;
      const gRange = (maxG - minG) * 1.2; // Green perceptual priority
      const bRange = (maxB - minB) * 0.9;
      const maxSpan = Math.max(rRange, gRange, bRange);
      if (maxSpan <= 0) continue;

      const score = maxSpan * Math.sqrt(box.length);
      if (score > bestRange) {
        bestRange = score;
        bestIdx = i;
        bestChannel = gRange >= rRange && gRange >= bRange ? 1 : rRange >= bRange ? 0 : 2;
      }
    }

    if (bestIdx === -1) break;
    const target = boxes[bestIdx];
    target.sort((a, b) => a[bestChannel] - b[bestChannel]);
    const mid = target.length >>> 1;
    boxes.splice(bestIdx, 1, target.slice(0, mid), target.slice(mid));
  }

  const palette = new Uint8Array(256 * 3);
  const colorCount = Math.min(255, boxes.length);
  for (let i = 0; i < colorCount; i++) {
    const box = boxes[i];
    let sr = 0, sg = 0, sb = 0;
    for (let k = 0; k < box.length; k++) {
      sr += box[k][0];
      sg += box[k][1];
      sb += box[k][2];
    }
    palette[i * 3] = Math.round(sr / box.length);
    palette[i * 3 + 1] = Math.round(sg / box.length);
    palette[i * 3 + 2] = Math.round(sb / box.length);
  }

  return {
    palette,
    colorCount,
    lookupCache: new Int16Array(32768).fill(-1), // 15-bit RGB555 nearest-neighbor cache
  };
}

function quantizeFrameToIndices(imageData, palInfo, matteRGB = [248, 244, 234]) {
  const { width, height, data } = imageData;
  const count = width * height;
  const indices = new Uint8Array(count);
  const { palette, colorCount, lookupCache } = palInfo;
  let hasTransparency = false;

  for (let i = 0; i < count; i++) {
    const idx = i * 4;
    const a = data[idx + 3];
    if (a < 120) {
      indices[i] = 255; // Transparent index
      hasTransparency = true;
      continue;
    }

    const an = a / 255.0;
    const r = Math.round(data[idx] * an + matteRGB[0] * (1 - an));
    const g = Math.round(data[idx + 1] * an + matteRGB[1] * (1 - an));
    const b = Math.round(data[idx + 2] * an + matteRGB[2] * (1 - an));

    const key15 = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    let best = lookupCache[key15];
    if (best === -1) {
      let minDist = Infinity;
      best = 0;
      for (let c = 0; c < colorCount; c++) {
        const dr = r - palette[c * 3];
        const dg = g - palette[c * 3 + 1];
        const db = b - palette[c * 3 + 2];
        const dist = dr * dr * 3 + dg * dg * 4 + db * db * 2;
        if (dist < minDist) {
          minDist = dist;
          best = c;
          if (dist === 0) break;
        }
      }
      lookupCache[key15] = best;
    }
    indices[i] = best;
  }

  return { indices, hasTransparency };
}

function lzwEncodeGIF(indices, minCodeSize = 8) {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;

  const outBytes = [];
  let subBlock = new Uint8Array(255);
  let subLen = 0;

  function pushByte(b) {
    subBlock[subLen++] = b;
    if (subLen === 255) {
      outBytes.push(255);
      for (let i = 0; i < 255; i++) outBytes.push(subBlock[i]);
      subLen = 0;
    }
  }

  let bitBuf = 0;
  let bitCount = 0;
  function writeCode(code, size) {
    bitBuf |= code << bitCount;
    bitCount += size;
    while (bitCount >= 8) {
      pushByte(bitBuf & 0xff);
      bitBuf >>>= 8;
      bitCount -= 8;
    }
  }

  // Dictionary table: key = (prefix << 8) | suffix -> code
  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;
  const dict = new Int32Array(4096 * 256).fill(-1);

  writeCode(clearCode, codeSize);

  let prefix = indices[0];
  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const dictKey = (prefix << 8) | k;
    const hit = dict[dictKey];
    if (hit !== -1) {
      prefix = hit;
    } else {
      writeCode(prefix, codeSize);
      if (nextCode < 4096) {
        dict[dictKey] = nextCode;
        if (nextCode === 1 << codeSize && codeSize < 12) {
          codeSize++;
        }
        nextCode++;
      } else {
        // Dictionary full -> emit Clear Code and reset
        writeCode(clearCode, codeSize);
        dict.fill(-1);
        codeSize = minCodeSize + 1;
        nextCode = endCode + 1;
      }
      prefix = k;
    }
  }

  writeCode(prefix, codeSize);
  writeCode(endCode, codeSize);
  if (bitCount > 0) {
    pushByte(bitBuf & 0xff);
  }
  if (subLen > 0) {
    outBytes.push(subLen);
    for (let i = 0; i < subLen; i++) outBytes.push(subBlock[i]);
  }
  outBytes.push(0); // Block terminator
  return new Uint8Array(outBytes);
}

export async function encodeAnimatedGIF(frames, fps = 8, matteHex = '#FAF6EE') {
  if (!frames || frames.length === 0) throw new Error('フレームがありません');
  const { width, height } = frames[0];
  const cleanHex = (matteHex || '#FAF6EE').replace('#', '');
  const mNum = parseInt(cleanHex, 16) || 0xfaf6ee;
  const matteRGB = [(mNum >> 16) & 255, (mNum >> 8) & 255, mNum & 255];

  const out = [];
  const pushStr = (s) => {
    for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
  };
  const pushU16LE = (v) => {
    out.push(v & 0xff, (v >>> 8) & 0xff);
  };
  const pushArr = (arr) => {
    for (let i = 0; i < arr.length; i++) out.push(arr[i]);
  };

  // Build global palette from frame 0 (saves file size and prevents palette flicker!)
  const globalPalInfo = buildAdaptivePalette255(frames[0].data, matteRGB);

  // Header + Logical Screen Descriptor
  pushStr('GIF89a');
  pushU16LE(width);
  pushU16LE(height);
  out.push(0xf7); // Global Color Table Flag (1) | Color Res (7) | Sort (0) | Size 256 (7)
  out.push(255); // Background Color Index
  out.push(0); // Pixel Aspect Ratio
  pushArr(globalPalInfo.palette);

  // NETSCAPE2.0 Infinite Loop Application Extension
  out.push(0x21, 0xff, 0x0b);
  pushStr('NETSCAPE2.0');
  out.push(0x03, 0x01, 0x00, 0x00, 0x00);

  // GIF delay is in 1/100s (centiseconds); minimum reliable delay across browsers is 2 (20ms)
  const delayCs = Math.max(2, Math.round(100 / fps));

  for (let i = 0; i < frames.length; i++) {
    // Yield briefly to keep UI responsive
    if (i > 0) await new Promise((r) => setTimeout(r, 0));

    const { indices, hasTransparency } = quantizeFrameToIndices(
      frames[i],
      globalPalInfo,
      matteRGB
    );

    // Graphic Control Extension
    // Disposal 2 (Restore to Background) ensures transparent frames never ghost over previous frames!
    const disposal = hasTransparency ? 2 : 1;
    const packedGCE = (disposal << 2) | (hasTransparency ? 0x01 : 0x00);
    out.push(0x21, 0xf9, 0x04, packedGCE);
    pushU16LE(delayCs);
    out.push(255); // Transparent color index
    out.push(0x00);

    // Image Descriptor
    out.push(0x2c);
    pushU16LE(0);
    pushU16LE(0);
    pushU16LE(width);
    pushU16LE(height);
    out.push(0x00); // Use Global Color Table

    // LZW Image Data
    out.push(8); // LZW Minimum Code Size
    const lzw = lzwEncodeGIF(indices, 8);
    pushArr(lzw);
  }

  out.push(0x3b); // GIF Trailer
  return new Blob([new Uint8Array(out)], { type: 'image/gif' });
}

// ---------------------------------------------------------------------------
// 3. Sequential PNG ZIP Exporter (Store PKZIP — PNGs are already compressed)
// ---------------------------------------------------------------------------
async function imageDataToPNGBytes(imageData) {
  const canvas = document.createElement('canvas');
  canvas.width = imageData.width;
  canvas.height = imageData.height;
  const ctx = canvas.getContext('2d');
  ctx.putImageData(imageData, 0, 0);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  const buf = await blob.arrayBuffer();
  return new Uint8Array(buf);
}

export async function encodePNGZip(frames, prefix = 'lineboil') {
  const encoder = new TextEncoder();
  const files = [];

  for (let i = 0; i < frames.length; i++) {
    const num = String(i + 1).padStart(2, '0');
    const nameBytes = encoder.encode(`${prefix}_frame_${num}.png`);
    const dataBytes = await imageDataToPNGBytes(frames[i]);
    files.push({ nameBytes, dataBytes, crc: crc32(dataBytes) });
  }

  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const file of files) {
    const nameLen = file.nameBytes.length;
    const dataLen = file.dataBytes.length;

    // Local file header (30 bytes + filename)
    const lfh = new Uint8Array(30 + nameLen);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // method 0: Store
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, file.crc, true);
    lv.setUint32(18, dataLen, true);
    lv.setUint32(22, dataLen, true);
    lv.setUint16(26, nameLen, true);
    lv.setUint16(28, 0, true);
    lfh.set(file.nameBytes, 30);

    localParts.push(lfh, file.dataBytes);

    // Central directory header (46 bytes + filename)
    const cdh = new Uint8Array(46 + nameLen);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, file.crc, true);
    cv.setUint32(20, dataLen, true);
    cv.setUint32(24, dataLen, true);
    cv.setUint16(28, nameLen, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    cdh.set(file.nameBytes, 46);

    centralParts.push(cdh);
    offset += lfh.length + dataLen;
  }

  let cdSize = 0;
  for (const c of centralParts) cdSize += c.length;

  // End of Central Directory Record (22 bytes)
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd], { type: 'application/zip' });
}

// ---------------------------------------------------------------------------
// 4. Horizontal Sprite Sheet PNG Exporter
// ---------------------------------------------------------------------------
export async function encodeSpriteSheetPNG(frames) {
  if (!frames || frames.length === 0) throw new Error('フレームがありません');
  const { width, height } = frames[0];
  const sheet = document.createElement('canvas');
  sheet.width = width * frames.length;
  sheet.height = height;
  const ctx = sheet.getContext('2d');
  for (let i = 0; i < frames.length; i++) {
    ctx.putImageData(frames[i], i * width, 0);
  }
  return new Promise((resolve) => sheet.toBlob(resolve, 'image/png'));
}

// ---------------------------------------------------------------------------
// 5. Loop Video Exporter (MP4 / WebM via MediaRecorder)
// ---------------------------------------------------------------------------
export async function encodeLoopVideo(frames, fps = 8, durationSec = 4, fallbackBg = '#FAF6EE', onProgress = null) {
  if (!frames || frames.length === 0) throw new Error('フレームがありません');
  const srcW = frames[0].width;
  const srcH = frames[0].height;
  // Even dimensions required by H.264 / MP4 encoders
  const outW = Math.max(2, srcW & ~1);
  const outH = Math.max(2, srcH & ~1);

  const recCanvas = document.createElement('canvas');
  recCanvas.width = outW;
  recCanvas.height = outH;
  // Attach invisibly to DOM so iOS Safari WebKit never pauses off-DOM captureStream()
  recCanvas.style.cssText =
    'position:fixed;left:-9999px;top:0;width:1px;height:1px;opacity:0.01;pointer-events:none;';
  document.body.appendChild(recCanvas);
  const ctx = recCanvas.getContext('2d');

  // Pre-build ImageBitmaps so each frame draw is clean & composited over paper if transparent
  const bitmaps = await Promise.all(frames.map((f) => createImageBitmap(f)));

  const candidates = [
    { mime: 'video/mp4', cleanMime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1.42E01E', cleanMime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/mp4;codecs=avc1', cleanMime: 'video/mp4', ext: 'mp4' },
    { mime: 'video/webm;codecs=vp9', cleanMime: 'video/webm', ext: 'webm' },
    { mime: 'video/webm;codecs=vp8', cleanMime: 'video/webm', ext: 'webm' },
    { mime: 'video/webm', cleanMime: 'video/webm', ext: 'webm' },
  ];

  const stream = recCanvas.captureStream(30);
  const track = stream.getVideoTracks()[0];

  let recorder = null;
  let chosen = candidates[candidates.length - 1];
  for (const c of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)) {
      try {
        recorder = new MediaRecorder(stream, {
          mimeType: c.mime,
          videoBitsPerSecond: 6_000_000,
        });
        chosen = c;
        break;
      } catch {
        // Try next candidate
      }
    }
  }
  if (!recorder) {
    recCanvas.remove();
    for (const bm of bitmaps) bm.close();
    throw new Error('お使いのブラウザは動画録画（MediaRecorder）に対応していません。GIFまたはAPNGをご利用ください。');
  }

  const chunks = [];
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const cleanup = () => {
    recCanvas.remove();
    for (const bm of bitmaps) bm.close();
    stream.getTracks().forEach((t) => t.stop());
  };

  const donePromise = new Promise((resolve, reject) => {
    recorder.onstop = () => {
      cleanup();
      resolve({
        // Use clean MIME without ';codecs=...' so iOS navigator.canShare({ files }) accepts it!
        blob: new Blob(chunks, { type: chosen.cleanMime }),
        ext: chosen.ext,
        mime: chosen.cleanMime,
      });
    };
    recorder.onerror = (err) => {
      cleanup();
      reject(err);
    };
  });

  const drawFrameIdx = (idx) => {
    ctx.fillStyle = fallbackBg || '#FAF6EE';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(bitmaps[idx % bitmaps.length], 0, 0, outW, outH);
    if (track && typeof track.requestFrame === 'function') {
      track.requestFrame();
    }
  };

  drawFrameIdx(0);
  recorder.start(100);

  const totalSteps = Math.max(2, Math.round(durationSec * fps));
  const frameIntervalMs = 1000 / fps;
  const startTime = performance.now();

  for (let step = 0; step < totalSteps; step++) {
    drawFrameIdx(step % bitmaps.length);
    if (onProgress) onProgress((step + 1) / totalSteps);
    const targetNext = startTime + (step + 1) * frameIntervalMs;
    const wait = Math.max(10, targetNext - performance.now());
    await new Promise((r) => setTimeout(r, wait));
  }

  recorder.stop();
  return donePromise;
}
