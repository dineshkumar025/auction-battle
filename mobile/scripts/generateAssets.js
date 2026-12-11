const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Pure-Node RGBA PNG encoder with anti-aliased vector rasterization for AUCTION BATTLE icon & splash
function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    raw[y * stride] = 0; // filter None
    rgba.copy(raw, y * stride + 1, y * width * 4, (y + 1) * width * 4);
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0))
  ]);
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const cx = x1 + t * dx;
  const cy = y1 + t * dy;
  return Math.hypot(px - cx, py - cy);
}

function renderIcon(size, transparentBg = false) {
  const buf = Buffer.alloc(size * size * 4);
  const cx = size / 2;
  const cy = size / 2;
  const scale = size / 512;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = (x - cx) / scale;
      const ny = (y - cy) / scale;
      const r = Math.hypot(nx, ny);

      // Base dark obsidian gradient
      let red = 7;
      let green = 11;
      let blue = 25;
      let alpha = transparentBg ? 0 : 255;

      if (!transparentBg) {
        const radial = Math.max(0, 1 - r / 360);
        red = Math.round(7 + radial * 18);
        green = Math.round(11 + radial * 28);
        blue = Math.round(25 + radial * 62);
      }

      // Outer glowing cyan/gold ring
      const ringDist = Math.abs(r - 178);
      if (ringDist < 12) {
        const glow = 1 - ringDist / 12;
        const mix = (nx + 180) / 360;
        const rr = Math.round(56 + mix * (250 - 56));
        const gg = Math.round(189 + mix * (204 - 189));
        const bb = Math.round(248 + mix * (21 - 248));
        red = Math.round(red * (1 - glow) + rr * glow);
        green = Math.round(green * (1 - glow) + gg * glow);
        blue = Math.round(blue * (1 - glow) + bb * glow);
        alpha = 255;
      }

      // Inner dark medallion
      if (r < 166) {
        const innerGlow = Math.max(0, 1 - r / 166);
        red = Math.round(15 + innerGlow * 20);
        green = Math.round(23 + innerGlow * 32);
        blue = Math.round(48 + innerGlow * 55);
        alpha = 255;
      }

      // Auction Gavel Head (tilted gold bar)
      const gHeadDist = distToSegment(nx, ny, -52, -48, 28, 32);
      if (gHeadDist < 34) {
        const shade = Math.max(0.5, 1 - gHeadDist / 45);
        red = Math.round(250 * shade + 10);
        green = Math.round(204 * shade);
        blue = Math.round(28 * shade);
        alpha = 255;
      }

      // Gavel Handle (cyan-silver diagonal)
      const gHandleDist = distToSegment(nx, ny, -8, -4, -92, 82);
      if (gHandleDist < 13) {
        red = 226;
        green = 232;
        blue = 240;
        alpha = 255;
      }

      // Striking Block / Lightning Base
      const blockDist = distToSegment(nx, ny, -30, 88, 92, 88);
      if (blockDist < 15) {
        red = 56;
        green = 189;
        blue = 248;
        alpha = 255;
      }

      // Impact sparks (cyan & gold)
      const spark1 = distToSegment(nx, ny, 48, 42, 86, 22);
      const spark2 = distToSegment(nx, ny, 56, 58, 98, 56);
      if (spark1 < 6 || spark2 < 6) {
        red = 250;
        green = 204;
        blue = 21;
        alpha = 255;
      }

      buf[idx] = red;
      buf[idx + 1] = green;
      buf[idx + 2] = blue;
      buf[idx + 3] = alpha;
    }
  }
  return encodePng(size, size, buf);
}

const assetsDir = path.join(__dirname, '..', 'assets');
if (!fs.existsSync(assetsDir)) fs.mkdirSync(assetsDir, { recursive: true });

fs.writeFileSync(path.join(assetsDir, 'icon.png'), renderIcon(512, false));
fs.writeFileSync(path.join(assetsDir, 'adaptive-icon.png'), renderIcon(512, true));
fs.writeFileSync(path.join(assetsDir, 'splash-icon.png'), renderIcon(512, true));
fs.writeFileSync(path.join(assetsDir, 'favicon.png'), renderIcon(128, false));

console.log('Generated AUCTION BATTLE PNG assets in:', assetsDir);
