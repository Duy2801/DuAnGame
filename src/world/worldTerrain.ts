import { mulberry32 } from '../game/utils';
import type { MapData } from './map';
import { TILE, isWaterTile } from './textures';

// ============================================================
// BỘ VẼ ĐỊA HÌNH HỮU CƠ VẼ TAY 2× HD (Studio Ghibli × Webfishing × Animal Crossing)
// Vẽ toàn bộ bản đồ 72×52 lên một canvas HD liên tục (2304×1664px):
// - Mặt hồ màu nước 6 vùng hòa sắc xuyên suốt (KHÔNG đường cắt thẳng giữa các vùng!)
// - Đường bờ uốn lượn mềm mại đa lớp (KHÔNG bậc thang ô vuông 90°!)
// - Quảng trường đá sa thạch Trăng Khuyết + La Bàn Nắng trung tâm Làng
// - Cầu gỗ tuyết tùng mật ong vẽ tay có bóng nước, cọc gỗ, vòng bọt & đinh đồng!
// ============================================================

const IS_COMPACT_TERRAIN =
  typeof window !== 'undefined' &&
  (window.innerWidth <= 900 ||
    (typeof navigator !== 'undefined' &&
      (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
        (typeof (navigator as any).deviceMemory === 'number' && (navigator as any).deviceMemory <= 4))));

// Mobile dùng 20px/tile (1440×1040 = ~5.7MB, giảm >62% VRAM so với 2304×1664 = 15.3MB)
const TILE_HD = IS_COMPACT_TERRAIN ? 20 : 32;
const SUB = 4; // Lưới trường độ cao mịn 4× mỗi ô

/** Theo dõi mọi canvas tạm trong quá trình dựng địa hình để giải phóng bộ nhớ (width=0, height=0) ngay khi xong! */
let activeTempCanvases: HTMLCanvasElement[] | null = null;
function makeTempCanvas(): HTMLCanvasElement {
  const cv = document.createElement('canvas');
  if (activeTempCanvases) activeTempCanvases.push(cv);
  return cv;
}

type Ctx = CanvasRenderingContext2D;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Làm mượt trường vô hướng 2D bằng box blur tách trục nhiều lượt (xấp xỉ Gaussian C² cực nhanh) */
function blurField(src: Float32Array, w: number, h: number, radius: number, passes: number): Float32Array {
  let cur = new Float32Array(src);
  let tmp = new Float32Array(w * h);
  const diam = radius * 2 + 1;
  const inv = 1 / diam;

  for (let p = 0; p < passes; p++) {
    // Quét ngang
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        sum += cur[row + clamp(k, 0, w - 1)];
      }
      for (let x = 0; x < w; x++) {
        tmp[row + x] = sum * inv;
        const outIdx = clamp(x - radius, 0, w - 1);
        const inIdx = clamp(x + radius + 1, 0, w - 1);
        sum += cur[row + inIdx] - cur[row + outIdx];
      }
    }
    // Quét dọc
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        sum += tmp[clamp(k, 0, h - 1) * w + x];
      }
      for (let y = 0; y < h; y++) {
        cur[y * w + x] = sum * inv;
        const outIdx = clamp(y - radius, 0, h - 1);
        const inIdx = clamp(y + radius + 1, 0, h - 1);
        sum += tmp[inIdx * w + x] - tmp[outIdx * w + x];
      }
    }
  }
  return cur;
}

/** Nội suy song tuyến trường độ cao tại tọa độ chuẩn hóa [0..fw-1, 0..fh-1] */
function sampleBilinear(field: Float32Array, fw: number, fh: number, fx: number, fy: number): number {
  const x = clamp(fx, 0, fw - 1.0001);
  const y = clamp(fy, 0, fh - 1.0001);
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(fw - 1, x0 + 1);
  const y1 = Math.min(fh - 1, y0 + 1);
  const tx = x - x0;
  const ty = y - y0;
  const a = field[y0 * fw + x0];
  const b = field[y0 * fw + x1];
  const c = field[y1 * fw + x0];
  const d = field[y1 * fw + x1];
  return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
}

/** Tạo mặt nạ alpha mượt chống răng cưa từ trường độ cao */
function buildMaskCanvas(
  field: Float32Array,
  fw: number,
  fh: number,
  mw: number,
  mh: number,
  alphaFn: (v: number, tx: number, ty: number) => number,
  color: [number, number, number] = [255, 255, 255],
  tileW = fw / SUB,
  tileH = fh / SUB,
): HTMLCanvasElement {
  const cv = makeTempCanvas();
  cv.width = mw;
  cv.height = mh;
  const ctx = cv.getContext('2d')!;
  const img = ctx.createImageData(mw, mh);
  const d = img.data;
  const [cr, cg, cb] = color;

  for (let y = 0; y < mh; y++) {
    const fy = ((y + 0.5) / mh) * fh - 0.5;
    const ty = ((y + 0.5) / mh) * tileH;
    for (let x = 0; x < mw; x++) {
      const fx = ((x + 0.5) / mw) * fw - 0.5;
      const tx = ((x + 0.5) / mw) * tileW;
      const v = sampleBilinear(field, fw, fh, fx, fy);
      const a = alphaFn(v, tx, ty);
      if (a <= 0.003) continue;
      const i = (y * mw + x) * 4;
      d[i] = cr;
      d[i + 1] = cg;
      d[i + 2] = cb;
      d[i + 3] = Math.round(clamp(a, 0, 1) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

/** Vẽ hình chữ nhật bo góc riêng lẻ từng góc (giúp mép ngoài cầu gỗ bo tròn tự nhiên) */
function roundRectCorners(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  tl: number,
  tr: number,
  br: number,
  bl: number,
) {
  c.beginPath();
  c.moveTo(x + tl, y);
  c.lineTo(x + w - tr, y);
  if (tr > 0) c.quadraticCurveTo(x + w, y, x + w, y + tr);
  c.lineTo(x + w, y + h - br);
  if (br > 0) c.quadraticCurveTo(x + w, y + h, x + w - br, y + h);
  c.lineTo(x + bl, y + h);
  if (bl > 0) c.quadraticCurveTo(x, y + h, x, y + h - bl);
  c.lineTo(x, y + tl);
  if (tl > 0) c.quadraticCurveTo(x, y, x + tl, y);
  c.closePath();
}

/** Vẽ vòng tròn nắng màu nước mềm mại */
function radialWash(c: Ctx, cx: number, cy: number, r: number, stops: [number, string][]) {
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, r);
  for (const [o, col] of stops) g.addColorStop(o, col);
  c.fillStyle = g;
  c.beginPath();
  c.arc(cx, cy, r, 0, Math.PI * 2);
  c.fill();
}

/** Xác định bảng màu bờ đất 2.5D theo sinh thái tại vị trí (tx, ty) */
function embankmentRgbAt(tx: number, ty: number): [number, number, number] {
  // Vùng 6: Tuyết & đá băng Đông Bắc
  if (tx >= 50 && ty < 26) return [134, 178, 206];
  // Vùng 5: Cát vàng ấm Đông Nam
  if (tx >= 46 && ty >= 26) return [214, 177, 114];
  // Vùng 4: Đầm sương Tây Nam
  if (tx <= 23 && ty >= 31) return [92, 110, 124];
  // Vùng 2: Bờ rêu Đầm Sen
  if (tx <= 22 && ty >= 12 && ty < 31) return [124, 152, 102];
  // Vịnh Làng & Đảo Ngọc: bờ đất cát mật ong nắng ấm
  return [196, 156, 108];
}

/** Vẽ La Bàn Nắng Sa Thạch trung tâm Quảng Trường Trăng Khuyết (x: 35.5, y: 10.0) */
function drawHarborCompassMedallion(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);

  // Vòng bóng ấm rất dịu quanh viền đá
  c.fillStyle = 'rgba(138, 106, 72, 0.16)';
  c.beginPath();
  c.arc(0, 2.5, radius + 3.5, 0, Math.PI * 2);
  c.fill();

  // Đĩa đá sa thạch kem ngoài cùng
  const outerG = c.createRadialGradient(-radius * 0.25, -radius * 0.25, radius * 0.1, 0, 0, radius);
  outerG.addColorStop(0, '#fbf4e4');
  outerG.addColorStop(0.75, '#f0e2c6');
  outerG.addColorStop(1, '#dfd0b0');
  c.fillStyle = outerG;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(132, 98, 66, 0.55)';
  c.lineWidth = 2.0;
  c.stroke();

  // 16 đường chia viên đá vòng ngoài
  c.strokeStyle = 'rgba(154, 122, 86, 0.42)';
  c.lineWidth = 1.1;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    c.beginPath();
    c.moveTo(Math.cos(a) * (radius * 0.76), Math.sin(a) * (radius * 0.76));
    c.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    c.stroke();
  }

  // Vòng khảm xanh ngọc biển dịu mắt
  c.fillStyle = '#6ec2d4';
  c.beginPath();
  c.arc(0, 0, radius * 0.76, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(72, 118, 134, 0.5)';
  c.lineWidth = 1.4;
  c.stroke();

  // Lòng đá kem bên trong
  c.fillStyle = '#f8f0dc';
  c.beginPath();
  c.arc(0, 0, radius * 0.62, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(156, 122, 82, 0.45)';
  c.lineWidth = 1.2;
  c.stroke();

  // 4 mũi kim phụ (Đông Bắc - Đông Nam - Tây Nam - Tây Bắc) màu vàng đồng dịu
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    c.save();
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, -radius * 0.56);
    c.lineTo(radius * 0.11, 0);
    c.lineTo(-radius * 0.11, 0);
    c.closePath();
    c.fillStyle = '#d9b578';
    c.fill();
    c.strokeStyle = 'rgba(116, 82, 48, 0.42)';
    c.lineWidth = 0.9;
    c.stroke();
    c.restore();
  }

  // 4 mũi kim chính (Bắc - Đông - Nam - Tây) hai sắc xanh biển & vàng nắng
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    c.save();
    c.rotate(a);
    // Nửa phải sáng vàng nắng
    c.beginPath();
    c.moveTo(0, -radius * 0.72);
    c.lineTo(radius * 0.15, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fillStyle = i === 0 ? '#ef906b' : '#f1c25a';
    c.fill();
    // Nửa trái đậm hơn tạo nổi khối 3D nhẹ
    c.beginPath();
    c.moveTo(0, -radius * 0.72);
    c.lineTo(-radius * 0.15, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fillStyle = i === 0 ? '#cf694a' : '#d29b3e';
    c.fill();

    c.beginPath();
    c.moveTo(0, -radius * 0.72);
    c.lineTo(radius * 0.15, 0);
    c.lineTo(0, radius * 0.15);
    c.lineTo(-radius * 0.15, 0);
    c.closePath();
    c.strokeStyle = 'rgba(92, 57, 34, 0.5)';
    c.lineWidth = 1.0;
    c.stroke();
    c.restore();
  }

  // Tâm Mặt Trời đồng ấm
  c.fillStyle = '#f8d568';
  c.beginPath();
  c.arc(0, 0, radius * 0.19, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(118, 76, 38, 0.6)';
  c.lineWidth = 1.2;
  c.stroke();
  c.fillStyle = '#fff9de';
  c.beginPath();
  c.arc(-radius * 0.04, -radius * 0.04, radius * 0.08, 0, Math.PI * 2);
  c.fill();

  c.restore();
}

/** Vẽ vòng đá ấm quanh lửa trại Đảo Ngọc Trung Tâm */
function drawIslandHearthRing(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);
  const count = 14;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const sx = Math.cos(a) * radius;
    const sy = Math.sin(a) * radius * 0.84;
    c.save();
    c.translate(sx, sy);
    c.rotate(a + Math.PI / 2);
    c.fillStyle = i % 2 === 0 ? '#f4e9d3' : '#e6d3b4';
    c.strokeStyle = 'rgba(140, 108, 76, 0.5)';
    c.lineWidth = 1.1;
    roundRectCorners(c, -8.5, -5.0, 17, 10, 4, 4, 4, 4);
    c.fill();
    c.stroke();
    c.restore();
  }
  c.restore();
}

/**
 * Dựng toàn bộ địa hình 2× HD vẽ tay liên tục cho bản đồ Quần Đảo Vịnh Thanh Bình (`lake`),
 * Quần Đảo San Hô Hoàng Hôn (`coral_island`), Cổ Trấn Hoa Đăng Ven Sông (`lantern_town`)
 * hoặc Vịnh Cực Quang Bắc Cực (`aurora_fjord`).
 * Tỷ lệ chuẩn: 32px / tile (WorldScene hiển thị với setScale(T / 32) = 0.5).
 */
export function renderOrganicTerrainCanvas(m: MapData): HTMLCanvasElement {
  const prevBag = activeTempCanvases;
  const bag: HTMLCanvasElement[] = [];
  activeTempCanvases = bag;
  try {
    return renderOrganicTerrainCanvasInner(m);
  } finally {
    activeTempCanvases = prevBag;
    for (const cv of bag) {
      cv.width = 0;
      cv.height = 0;
    }
    bag.length = 0;
  }
}

function renderOrganicTerrainCanvasInner(m: MapData): HTMLCanvasElement {
  if (m.info.id === 'coral_island') {
    return renderCoralIslandTerrainCanvas(m);
  }
  if (m.info.id === 'lantern_town') {
    return renderLanternTownTerrainCanvas(m);
  }
  if (m.info.id === 'aurora_fjord') {
    return renderAuroraFjordTerrainCanvas(m);
  }
  if (m.info.id === 'sunset_mirage') {
    return renderSunsetMirageTerrainCanvas(m);
  }
  if (m.info.id === 'starfall_abyss') {
    return renderStarfallAbyssTerrainCanvas(m);
  }
  const { w, h } = m.info;
  const W = w * TILE_HD;
  const H = h * TILE_HD;
  const rnd = mulberry32(884217);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = true;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // ---------------- 0. NHẬN DIỆN Ô CẦU ĐÁ (KHÔNG tính là đất liền để nước chảy qua gầm cầu!) ----------------
  const bridgeMask = new Uint8Array(w * h);
  const bridgeFootprints: { x0: number; y0: number; x1: number; y1: number; horiz: boolean }[] = [];
  for (const p of m.props) {
    if (p.tex === 'bridge_stone_v') {
      const bx = Math.floor(p.x / 16);
      const by = Math.floor((p.y - 16) / 16);
      const x0 = Math.max(0, bx - 1);
      const x1 = Math.min(w - 1, bx + 1);
      const y0 = Math.max(0, by - 5);
      const y1 = Math.min(h - 1, by);
      bridgeFootprints.push({ x0, y0, x1, y1, horiz: false });
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) bridgeMask[y * w + x] = 1;
    } else if (p.tex === 'bridge_stone_h') {
      const bx = Math.floor(p.x / 16);
      const by = Math.floor((p.y - 16) / 16);
      const x0 = Math.max(0, bx - 3);
      const x1 = Math.min(w - 1, bx + 3);
      const y0 = Math.max(0, by - 2);
      const y1 = Math.min(h - 1, by);
      bridgeFootprints.push({ x0, y0, x1, y1, horiz: true });
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) bridgeMask[y * w + x] = 1;
    }
  }

  const isDockAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const t = m.ground[y][x];
    return t === TILE.DOCK || t === TILE.DOCK_EDGE;
  };

  const isNaturalLandAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return true;
    if (bridgeMask[y * w + x]) return false;
    const t = m.ground[y][x];
    return !isWaterTile(t) && t !== TILE.DOCK && t !== TILE.DOCK_EDGE;
  };

  // Xây dựng trường độ cao mượt 4× sub-tile cho đất liền, đường mòn & quảng trường đá
  const fw = w * SUB;
  const fh = h * SUB;
  const rawLand = new Float32Array(fw * fh);
  const rawPath = new Float32Array(fw * fh);
  const rawPlaza = new Float32Array(fw * fh);

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      const isL = isNaturalLandAt(tx, ty) ? 1 : 0;
      const isBr = bridgeMask[ty * w + tx] === 1;
      const isPlz = !isBr && (t === TILE.PLAZA || t === TILE.STONE || t === TILE.STONE2) ? 1 : 0;
      const isPth = !isBr && (isPlz || t === TILE.PATH) ? 1 : 0;

      for (let sy = 0; sy < SUB; sy++) {
        const row = (ty * SUB + sy) * fw + tx * SUB;
        for (let sx = 0; sx < SUB; sx++) {
          rawLand[row + sx] = isL;
          rawPath[row + sx] = isPth;
          rawPlaza[row + sx] = isPlz;
        }
      }
    }
  }

  const landField = blurField(rawLand, fw, fh, 4, 3);
  // Thêm nét uốn tự nhiên rất dịu cho bờ hồ (tránh đường thẳng nhân tạo mà vẫn khớp sát va chạm!)
  for (let y = 0; y < fh; y++) {
    const ty = y / SUB;
    for (let x = 0; x < fw; x++) {
      const idx = y * fw + x;
      const v = landField[idx];
      if (v > 0.08 && v < 0.92) {
        const tx = x / SUB;
        const wob =
          Math.sin(tx * 0.52 + ty * 0.31) * 0.028 +
          Math.cos(tx * 0.27 - ty * 0.58) * 0.022 +
          Math.sin((tx + ty) * 0.95) * 0.012;
        landField[idx] = clamp(v + wob, 0, 1);
      }
    }
  }

  const pathField = blurField(rawPath, fw, fh, 3, 2);
  const plazaField = blurField(rawPlaza, fw, fh, 3, 2);

  // =========================================================================
  // LỚP 1: MẶT HỒ MÀU NƯỚC GHIBLI 6 VÙNG HÒA SẮC LIỀN MẠCH (KHÔNG CẮT THẲNG!)
  // =========================================================================
  c.fillStyle = '#48bfd9';
  c.fillRect(0, 0, W, H);

  // Những mảng loang màu nước khổng lồ giao thoa mềm mại giữa 6 vịnh sinh thái
  // Zone 1: Vịnh Làng Thanh Bình — xanh ngọc nắng sáng rạng rỡ
  radialWash(c, 35 * TILE_HD, 16.5 * TILE_HD, 16 * TILE_HD, [
    [0, 'rgba(92, 214, 234, 0.78)'],
    [0.55, 'rgba(78, 198, 224, 0.42)'],
    [1, 'rgba(72, 191, 217, 0)'],
  ]);
  // Zone 2: Đầm Sen Cổ Thụ — xanh lục bảo ngọc dịu êm
  radialWash(c, 13.5 * TILE_HD, 21.5 * TILE_HD, 17 * TILE_HD, [
    [0, 'rgba(46, 166, 144, 0.92)'],
    [0.52, 'rgba(56, 176, 154, 0.65)'],
    [0.82, 'rgba(64, 184, 166, 0.22)'],
    [1, 'rgba(64, 184, 166, 0)'],
  ]);
  // Zone 3: Vực Thẳm Lòng Hồ & quanh Đảo Ngọc — xanh lam sapphire sâu thẳm trong veo
  radialWash(c, 35 * TILE_HD, 32.5 * TILE_HD, 18.5 * TILE_HD, [
    [0, 'rgba(34, 102, 176, 0.92)'],
    [0.52, 'rgba(42, 118, 192, 0.66)'],
    [0.82, 'rgba(52, 144, 206, 0.24)'],
    [1, 'rgba(52, 144, 206, 0)'],
  ]);
  radialWash(c, 28 * TILE_HD, 34 * TILE_HD, 11 * TILE_HD, [
    [0, 'rgba(26, 84, 156, 0.52)'],
    [0.65, 'rgba(32, 96, 168, 0.22)'],
    [1, 'rgba(32, 96, 168, 0)'],
  ]);
  // Zone 4: Đầm Sương Đom Đóm — xanh tím hoa oải hương chạng vạng thơ mộng
  radialWash(c, 14.5 * TILE_HD, 39.5 * TILE_HD, 16.5 * TILE_HD, [
    [0, 'rgba(72, 90, 158, 0.92)'],
    [0.52, 'rgba(82, 102, 170, 0.64)'],
    [0.82, 'rgba(86, 114, 178, 0.22)'],
    [1, 'rgba(86, 114, 178, 0)'],
  ]);
  // Zone 5: Vịnh Biển San Hô — xanh ngọc nhiệt đới rực rỡ trong thấu đáy
  radialWash(c, 53.5 * TILE_HD, 37.0 * TILE_HD, 17.5 * TILE_HD, [
    [0, 'rgba(34, 204, 214, 0.92)'],
    [0.52, 'rgba(52, 214, 222, 0.65)'],
    [0.84, 'rgba(62, 212, 224, 0.22)'],
    [1, 'rgba(62, 212, 224, 0)'],
  ]);
  // Zone 6: Vịnh Thác Băng Bắc Cực — xanh băng pha lê tinh khiết
  radialWash(c, 58.5 * TILE_HD, 14.5 * TILE_HD, 15.5 * TILE_HD, [
    [0, 'rgba(116, 208, 244, 0.92)'],
    [0.55, 'rgba(104, 198, 238, 0.62)'],
    [0.85, 'rgba(98, 192, 234, 0.20)'],
    [1, 'rgba(98, 192, 234, 0)'],
  ]);

  // Chi tiết đáy hồ dịu nhẹ dưới làn nước (bãi cát ngầm, sỏi sông rêu, rong biển mềm & dải sóng màu nước)
  // Bãi cát ngầm sáng trong Vịnh San Hô & Vịnh Làng + ánh bình minh mặt nước trước Cầu Trung Tâm
  radialWash(c, 35.0 * TILE_HD, 21.8 * TILE_HD, 8.2 * TILE_HD, [
    [0, 'rgba(255, 244, 198, 0.20)'],
    [0.52, 'rgba(130, 232, 246, 0.14)'],
    [1, 'rgba(130, 232, 246, 0)'],
  ]);
  // Vòng xoáy vực sâu sapphire mờ dịu quanh Vực Thẳm Lòng Hồ (Vùng 3)
  c.save();
  for (const [ax, ay, rx, ry] of [
    [28.0, 34.5, 4.6, 2.8],
    [43.5, 34.0, 4.0, 2.5],
  ] as const) {
    c.strokeStyle = 'rgba(16, 56, 118, 0.24)';
    c.lineWidth = 5.5;
    c.beginPath();
    c.ellipse(ax * TILE_HD, ay * TILE_HD, rx * TILE_HD, ry * TILE_HD, -0.15, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(96, 186, 242, 0.16)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.ellipse(ax * TILE_HD, ay * TILE_HD, rx * 0.68 * TILE_HD, ry * 0.68 * TILE_HD, -0.15, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();

  for (const [sx, sy, rx, ry, col] of [
    [53, 39, 130, 74, 'rgba(255, 244, 206, 0.16)'],
    [56, 33, 96, 62, 'rgba(255, 244, 206, 0.15)'],
    [49, 34, 88, 54, 'rgba(148, 246, 242, 0.16)'],
    [35, 16, 140, 56, 'rgba(170, 244, 252, 0.14)'],
    [60, 12, 110, 62, 'rgba(218, 248, 255, 0.20)'],
  ] as const) {
    const g = c.createRadialGradient(sx * TILE_HD, sy * TILE_HD, 6, sx * TILE_HD, sy * TILE_HD, rx);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.save();
    c.translate(sx * TILE_HD, sy * TILE_HD);
    c.scale(1, ry / rx);
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, rx, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // Cuội sông & tảng rong biển mềm ẩn thoáng dưới mặt nước (trải tự nhiên, không theo lưới ô)
  for (let i = 0; i < 165; i++) {
    const tx = 7 + rnd() * (w - 14);
    const ty = 10 + rnd() * (h - 15);
    const ix = Math.floor(tx);
    const iy = Math.floor(ty);
    if (!isWaterTile(m.ground[iy]?.[ix])) continue;
    const px = tx * TILE_HD;
    const py = ty * TILE_HD;
    const t = m.ground[iy][ix];

    if (t === TILE.WATER_LOTUS || t === TILE.WATER_DEEP || t === TILE.WATER_MIST) {
      // Mảng rong nước mềm uốn nhẹ dưới đáy sâu
      c.fillStyle =
        t === TILE.WATER_LOTUS
          ? 'rgba(22, 112, 92, 0.18)'
          : t === TILE.WATER_MIST
            ? 'rgba(44, 52, 108, 0.22)'
            : 'rgba(18, 62, 122, 0.20)';
      c.beginPath();
      c.ellipse(px, py, 10 + rnd() * 14, 5 + rnd() * 7, rnd() * Math.PI, 0, Math.PI * 2);
      c.fill();
    } else {
      // Đá cuội tròn mờ dịu dưới làn nước nông
      c.fillStyle =
        t === TILE.WATER_CORAL
          ? 'rgba(248, 232, 188, 0.20)'
          : t === TILE.WATER_GLACIER
            ? 'rgba(220, 246, 255, 0.22)'
            : 'rgba(42, 134, 162, 0.16)';
      c.beginPath();
      c.ellipse(px, py, 4 + rnd() * 6, 2.5 + rnd() * 3.8, rnd() * 0.6, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Gợn sóng ánh nắng vẽ tay rải tự do khắp mặt hồ (không lặp kiểu ô vuông!)
  for (let i = 0; i < 240; i++) {
    const tx = 6.5 + rnd() * (w - 13);
    const ty = 9.5 + rnd() * (h - 14);
    const ix = Math.floor(tx);
    const iy = Math.floor(ty);
    if (!isWaterTile(m.ground[iy]?.[ix])) continue;
    const px = tx * TILE_HD;
    const py = ty * TILE_HD;
    const span = 12 + rnd() * 20;
    c.strokeStyle = i % 3 === 0 ? 'rgba(235, 252, 255, 0.24)' : 'rgba(186, 242, 252, 0.16)';
    c.lineWidth = 1.4 + rnd() * 0.8;
    c.beginPath();
    c.moveTo(px - span * 0.5, py);
    c.quadraticCurveTo(px, py - 2.2 - rnd() * 1.4, px + span * 0.5, py);
    c.stroke();
  }

  // =========================================================================
  // LỚP 2: DẢI NƯỚC NÔNG PHÁT SÁNG & BỌT SÓNG ÔM MỀM QUANH MỌI BỜ ĐẤT VÀ ĐẢO
  // =========================================================================
  const maskW = w * 8; // 576px (1px = 4px trên HD canvas -> làm mượt bicubic cực mịn!)
  const maskH = h * 8; // 416px

  // Lớp 2A: Dải nước nông xanh ngọc-kem dịu tỏa ~16px ra ngoài bờ đất
  const shallowMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => {
      if (v >= 0.52) return 0;
      const outer = smoothstep(0.10, 0.44, v);
      return outer * 0.34;
    },
    [194, 248, 252],
    w,
    h,
  );
  c.drawImage(shallowMask, 0, 0, W, H);

  // Lớp 2B: Vệt bọt sóng mảnh màu trắng sữa ôm mềm sát đường bờ cong
  const foamRimMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => {
      const band = Math.exp(-Math.pow((v - 0.41) / 0.055, 2));
      return band * 0.48;
    },
    [244, 253, 255],
    w,
    h,
  );
  c.drawImage(foamRimMask, 0, 0, W, H);

  // =========================================================================
  // LỚP 3: GỜ BỜ ĐẤT 2.5D NỔI KHỐI (BÓNG NƯỚC + BỜ CÁT ẨM / VÁCH CỎ DỊU)
  // =========================================================================
  // Bóng đổ mềm của gờ bờ đất xuống mặt nước (lệch +8px về phía Nam)
  const dropShadowMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.42, 0.54, v) * 0.22,
    [14, 52, 74],
    w,
    h,
  );
  c.drawImage(dropShadowMask, 0, 9, W, H);

  // Gờ bờ đất 2.5D tô màu theo sinh thái từng vịnh (lệch +5.5px về phía Nam)
  const bankCv = makeTempCanvas();
  bankCv.width = maskW;
  bankCv.height = maskH;
  const bCtx = bankCv.getContext('2d')!;
  const bImg = bCtx.createImageData(maskW, maskH);
  const bd = bImg.data;
  for (let y = 0; y < maskH; y++) {
    const fy = ((y + 0.5) / maskH) * fh - 0.5;
    const ty = ((y + 0.5) / maskH) * h;
    for (let x = 0; x < maskW; x++) {
      const fx = ((x + 0.5) / maskW) * fw - 0.5;
      const tx = ((x + 0.5) / maskW) * w;
      const v = sampleBilinear(landField, fw, fh, fx, fy);
      const a = smoothstep(0.45, 0.53, v);
      if (a <= 0.004) continue;
      const [r, g, b] = embankmentRgbAt(tx, ty);
      const idx = (y * maskW + x) * 4;
      bd[idx] = r;
      bd[idx + 1] = g;
      bd[idx + 2] = b;
      bd[idx + 3] = Math.round(a * 255);
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  c.drawImage(bankCv, 0, 5.5, W, H);

  // =========================================================================
  // LỚP 4: BỀ MẶT ĐẤT LIỀN VẼ TAY HÒA SẮC SINH THÁI (KHÔNG RĂNG CƯA Ô VUÔNG!)
  // =========================================================================
  const landCv = makeTempCanvas();
  landCv.width = W;
  landCv.height = H;
  const lc = landCv.getContext('2d')!;
  lc.imageSmoothingEnabled = true;
  lc.lineCap = 'round';
  lc.lineJoin = 'round';

  // 4A. Nền thảo nguyên cỏ ba lá nắng sớm Studio Ghibli
  lc.fillStyle = '#7ac868';
  lc.fillRect(0, 0, W, H);

  // Những mảng loang nắng & bóng mây mềm mại khắp đồng cỏ (hữu cơ, không bao giờ lặp ô)
  for (let i = 0; i < 360; i++) {
    const px = rnd() * W;
    const py = rnd() * H;
    const rx = 26 + rnd() * 58;
    const ry = 18 + rnd() * 38;
    lc.fillStyle =
      i % 3 === 0
        ? 'rgba(156, 224, 118, 0.28)'
        : i % 3 === 1
          ? 'rgba(94, 176, 86, 0.22)'
          : 'rgba(182, 236, 132, 0.22)';
    lc.beginPath();
    lc.ellipse(px, py, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
    lc.fill();
  }

  // 4B. Hòa sắc sinh thái đất liền bằng cọ tròn khổng lồ (KHÔNG đường cắt vuông!)
  // Vùng 2 Tây: rêu xanh ngọc Đầm Sen & hơi ấm hoa anh đào
  radialWash(lc, 10 * TILE_HD, 21 * TILE_HD, 18 * TILE_HD, [
    [0, 'rgba(102, 188, 114, 0.85)'],
    [0.6, 'rgba(108, 194, 116, 0.48)'],
    [1, 'rgba(108, 194, 116, 0)'],
  ]);
  // Vùng 4 Tây Nam: thảm rêu sương chạng vạng mơ màng
  radialWash(lc, 10 * TILE_HD, 42 * TILE_HD, 19 * TILE_HD, [
    [0, 'rgba(106, 128, 146, 0.94)'],
    [0.52, 'rgba(114, 126, 160, 0.72)'],
    [0.82, 'rgba(112, 146, 142, 0.28)'],
    [1, 'rgba(112, 146, 142, 0)'],
  ]);
  // Vùng 5 Đông Nam: bãi cát kem vàng nhiệt đới nắng ấm (cả bờ Nam, Mũi Hải Đăng & bờ Đông)
  radialWash(lc, 62 * TILE_HD, 38 * TILE_HD, 18 * TILE_HD, [
    [0, 'rgba(246, 226, 180, 0.98)'],
    [0.62, 'rgba(242, 218, 166, 0.84)'],
    [0.86, 'rgba(236, 214, 158, 0.32)'],
    [1, 'rgba(236, 214, 158, 0)'],
  ]);
  radialWash(lc, 53 * TILE_HD, 47 * TILE_HD, 13 * TILE_HD, [
    [0, 'rgba(245, 225, 178, 0.95)'],
    [0.65, 'rgba(240, 216, 164, 0.58)'],
    [1, 'rgba(240, 216, 164, 0)'],
  ]);
  // Vùng 6 Đông Bắc: tuyết núi cao pastel tinh khôi & sườn đá tuyết quanh Thác Băng
  radialWash(lc, 62 * TILE_HD, 11 * TILE_HD, 17 * TILE_HD, [
    [0, 'rgba(244, 250, 255, 0.98)'],
    [0.65, 'rgba(236, 246, 254, 0.88)'],
    [0.88, 'rgba(224, 240, 252, 0.35)'],
    [1, 'rgba(224, 240, 252, 0)'],
  ]);
  radialWash(lc, 66 * TILE_HD, 21 * TILE_HD, 11 * TILE_HD, [
    [0, 'rgba(242, 249, 255, 0.95)'],
    [0.62, 'rgba(228, 242, 252, 0.56)'],
    [1, 'rgba(228, 242, 252, 0)'],
  ]);

  // Dải cát kem nắng ấm dịu dàng ôm theo vòng cung Vịnh Làng Trăng Khuyết
  for (let tx = 20; tx <= 49; tx++) {
    for (let ty = 10; ty <= 15; ty++) {
      if (m.ground[ty]?.[tx] === TILE.SAND || m.ground[ty]?.[tx] === TILE.SAND2) {
        radialWash(lc, (tx + 0.5) * TILE_HD, (ty + 0.5) * TILE_HD, 32, [
          [0, 'rgba(246, 227, 182, 0.88)'],
          [0.6, 'rgba(242, 220, 172, 0.45)'],
          [1, 'rgba(242, 220, 172, 0)'],
        ]);
      }
    }
  }

  // Khối đá núi tuyết & viền băng pha lê quanh Thác Băng Cực Phong
  for (let ty = 3; ty <= 25; ty++) {
    for (let tx = 50; tx <= 67; tx++) {
      const t = m.ground[ty]?.[tx];
      const cx = (tx + 0.5) * TILE_HD;
      const cy = (ty + 0.5) * TILE_HD;
      if (t === TILE.ROCK) {
        radialWash(lc, cx, cy, 30, [
          [0, 'rgba(154, 170, 186, 0.94)'],
          [0.7, 'rgba(140, 156, 174, 0.65)'],
          [1, 'rgba(140, 156, 174, 0)'],
        ]);
      } else if (t === TILE.ICE || t === TILE.ICE2) {
        radialWash(lc, cx, cy, 28, [
          [0, 'rgba(182, 232, 252, 0.88)'],
          [0.65, 'rgba(164, 222, 248, 0.48)'],
          [1, 'rgba(164, 222, 248, 0)'],
        ]);
      }
    }
  }

  // 4C. Vẽ chi tiết bề mặt tinh tế theo từng sinh thái (khóm cỏ, hoa dại, cánh đào, gợn cát, đốm sương, tuyết!)
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isNaturalLandAt(tx, ty)) continue;
      const t = m.ground[ty][tx];
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;

      if (t === TILE.GRASS || t === TILE.GRASS2 || t === TILE.MOSS || t === TILE.FLOWERS || t === TILE.PETALS) {
        // 2 cụm cỏ mềm + cỏ ba lá đón nắng
        const tufts = t === TILE.GRASS2 ? 3 : 2;
        lc.lineWidth = 1.2;
        for (let k = 0; k < tufts; k++) {
          const gx = bx + 5 + rnd() * 22;
          const gy = by + 8 + rnd() * 20;
          const lean = (rnd() - 0.5) * 3.2;
          lc.strokeStyle = k % 2 === 0 ? 'rgba(92, 166, 84, 0.68)' : 'rgba(178, 232, 128, 0.72)';
          lc.beginPath();
          lc.moveTo(gx, gy);
          lc.quadraticCurveTo(gx - 0.8, gy - 2.6, gx + lean - 1.5, gy - 4.4);
          lc.moveTo(gx + 1.4, gy + 0.4);
          lc.quadraticCurveTo(gx + 2.2, gy - 2.2, gx + lean + 2.4, gy - 3.8);
          lc.stroke();
        }
        // Hoa dại đồng quê dịu mắt
        if (t === TILE.FLOWERS) {
          const palette: [string, string][] = [
            ['#fffdf4', '#f3b744'],
            ['#ffe26e', '#e5942e'],
            ['#a8e0fc', '#fff6cc'],
            ['#ffc8dc', '#f5c34c'],
          ];
          const nFl = 2 + Math.floor(rnd() * 2);
          for (let f = 0; f < nFl; f++) {
            const fx = bx + 6 + rnd() * 20;
            const fy = by + 6 + rnd() * 20;
            const [pet, mid] = palette[(tx + ty + f) % palette.length];
            for (let p = 0; p < 5; p++) {
              const a = (p / 5) * Math.PI * 2;
              lc.fillStyle = pet;
              lc.beginPath();
              lc.arc(fx + Math.cos(a) * 1.9, fy + Math.sin(a) * 1.8, 1.2, 0, Math.PI * 2);
              lc.fill();
            }
            lc.fillStyle = mid;
            lc.beginPath();
            lc.arc(fx, fy, 1.0, 0, Math.PI * 2);
            lc.fill();
          }
        }
        // Cánh hoa anh đào rụng mềm mại
        if (t === TILE.PETALS) {
          const cols = ['#fff2f7', '#ffc8dc', '#f9a8c5', '#ffe1ec'];
          for (let p = 0; p < 5; p++) {
            const px = bx + 4 + rnd() * 24;
            const py = by + 4 + rnd() * 24;
            lc.save();
            lc.translate(px, py);
            lc.rotate(rnd() * Math.PI);
            lc.fillStyle = cols[p % cols.length];
            lc.beginPath();
            lc.ellipse(0, 0, 2.2, 1.25, 0, 0, Math.PI * 2);
            lc.fill();
            lc.restore();
          }
        }
      } else if (t === TILE.SAND || t === TILE.SAND2) {
        // Gợn gió mềm & hạt cát lấp lánh trên bãi biển Vịnh San Hô
        if ((tx + ty) % 2 === 0) {
          lc.strokeStyle = 'rgba(216, 178, 114, 0.34)';
          lc.lineWidth = 1.3;
          const sy = by + 10 + rnd() * 14;
          lc.beginPath();
          lc.moveTo(bx + 3, sy);
          lc.quadraticCurveTo(bx + 16, sy - 2.6, bx + 29, sy + 0.6);
          lc.stroke();
        }
        for (let k = 0; k < 3; k++) {
          lc.fillStyle = k === 0 ? 'rgba(255, 251, 240, 0.72)' : 'rgba(212, 178, 120, 0.45)';
          lc.beginPath();
          lc.arc(bx + 4 + rnd() * 24, by + 4 + rnd() * 24, 0.9, 0, Math.PI * 2);
          lc.fill();
        }
      } else if (t === TILE.SWAMP || t === TILE.SWAMP2) {
        // Ngọn cỏ sương & đốm bào tử dạ quang thơ mộng
        lc.strokeStyle = 'rgba(166, 210, 200, 0.48)';
        lc.lineWidth = 1.1;
        const gx = bx + 6 + rnd() * 20;
        const gy = by + 10 + rnd() * 18;
        lc.beginPath();
        lc.moveTo(gx, gy);
        lc.quadraticCurveTo(gx - 1.2, gy - 2.5, gx + 1.5, gy - 4.2);
        lc.stroke();
        if (t === TILE.SWAMP2 && rnd() < 0.75) {
          const fx = bx + 6 + rnd() * 20;
          const fy = by + 6 + rnd() * 20;
          lc.fillStyle = 'rgba(168, 248, 218, 0.30)';
          lc.beginPath();
          lc.arc(fx, fy, 2.8, 0, Math.PI * 2);
          lc.fill();
          lc.fillStyle = 'rgba(216, 255, 236, 0.82)';
          lc.beginPath();
          lc.arc(fx, fy, 1.1, 0, Math.PI * 2);
          lc.fill();
        }
      } else if (t === TILE.SNOW || t === TILE.SNOW2) {
        // Sóng tuyết pastel & hạt tuyết lấp lánh
        if ((tx + ty) % 2 === 0) {
          lc.fillStyle = 'rgba(196, 222, 246, 0.34)';
          lc.beginPath();
          lc.ellipse(bx + 16, by + 18, 12, 4.5, (rnd() - 0.5) * 0.3, 0, Math.PI * 2);
          lc.fill();
        }
        lc.fillStyle = 'rgba(255, 255, 255, 0.92)';
        lc.beginPath();
        lc.arc(bx + 6 + rnd() * 20, by + 6 + rnd() * 20, 1.0, 0, Math.PI * 2);
        lc.fill();
      } else if (t === TILE.ICE || t === TILE.ICE2) {
        // Vệt sáng pha lê trên rìa băng
        lc.strokeStyle = 'rgba(255, 255, 255, 0.65)';
        lc.lineWidth = 1.3;
        lc.beginPath();
        lc.moveTo(bx + 6, by + 13);
        lc.lineTo(bx + 18, by + 6);
        lc.stroke();
      }
    }
  }

  // Cắt gọn mặt đất theo mặt nạ đường bờ hữu cơ siêu mượt (threshold = 0.50)
  const landMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.475, 0.525, v),
    [255, 255, 255],
    w,
    h,
  );
  lc.globalCompositeOperation = 'destination-in';
  lc.drawImage(landMask, 0, 0, W, H);
  lc.globalCompositeOperation = 'source-over';
  c.drawImage(landCv, 0, 0);

  // =========================================================================
  // LỚP 5: NÉT VIỀN BỜ SÁCH TRANH MÀU NÂU HẠT DẺ ẤM & VIỀN NẮNG MỊN (1152×832)
  // =========================================================================
  const rimW = w * 16; // 1152px (1px = 2px trên canvas HD = 1px logic cực sắc nét!)
  const rimH = h * 16; // 832px
  const rimCv = makeTempCanvas();
  rimCv.width = rimW;
  rimCv.height = rimH;
  const rCtx = rimCv.getContext('2d')!;
  const rImg = rCtx.createImageData(rimW, rimH);
  const rd = rImg.data;
  for (let y = 0; y < rimH; y++) {
    const fy = ((y + 0.5) / rimH) * fh - 0.5;
    for (let x = 0; x < rimW; x++) {
      const fx = ((x + 0.5) / rimW) * fw - 0.5;
      const v = sampleBilinear(landField, fw, fh, fx, fy);
      if (v < 0.42 || v > 0.62) continue;
      // Nét viền nâu hạt dẻ mảnh đúng chuẩn minh họa Ghibli (#5c3922 @ 0.28)
      const ink = Math.exp(-Math.pow((v - 0.5) / 0.026, 2)) * 0.28;
      // Dải sáng nắng kem nhẹ sát mép trong cỏ
      const sun = Math.exp(-Math.pow((v - 0.555) / 0.028, 2)) * 0.20;
      const idx = (y * rimW + x) * 4;
      if (ink >= sun) {
        rd[idx] = 92;
        rd[idx + 1] = 57;
        rd[idx + 2] = 34;
        rd[idx + 3] = Math.round(ink * 255);
      } else {
        rd[idx] = 255;
        rd[idx + 1] = 252;
        rd[idx + 2] = 232;
        rd[idx + 3] = Math.round(sun * 255);
      }
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  c.drawImage(rimCv, 0, 0, W, H);

  // =========================================================================
  // LỚP 6: ĐƯỜNG MÒN CÁT VÀNG UỐN LƯỢN, QUẢNG TRƯỜNG ĐÁ SA THẠCH & LA BÀN NẮNG
  // =========================================================================
  // 6A. Đường mòn cát vàng nắng ấm bo tròn hữu cơ (cắt gọn bên trong landMask để không bao giờ tràn ra nước!)
  const pathCv = makeTempCanvas();
  pathCv.width = W;
  pathCv.height = H;
  const pc = pathCv.getContext('2d')!;
  pc.fillStyle = '#ead2a7';
  pc.fillRect(0, 0, W, H);
  // Loang sáng cát & sỏi cuội mịn trên lối đi
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      if (t !== TILE.PATH && t !== TILE.PLAZA && t !== TILE.STONE && t !== TILE.STONE2) continue;
      if (bridgeMask[ty * w + tx]) continue;
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      pc.fillStyle = (tx + ty) % 2 === 0 ? 'rgba(252, 241, 216, 0.44)' : 'rgba(214, 178, 126, 0.26)';
      pc.beginPath();
      pc.ellipse(bx + 16, by + 16, 15, 11, (rnd() - 0.5) * 0.6, 0, Math.PI * 2);
      pc.fill();
      for (let k = 0; k < 2; k++) {
        const px = bx + 5 + rnd() * 22;
        const py = by + 5 + rnd() * 22;
        pc.fillStyle = k === 0 ? '#f6ecd4' : '#d9bc90';
        pc.beginPath();
        pc.ellipse(px, py, 2.2 + rnd() * 1.2, 1.5 + rnd() * 0.8, rnd(), 0, Math.PI * 2);
        pc.fill();
      }
    }
  }
  const pathMask = buildMaskCanvas(
    pathField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return smoothstep(0.42, 0.56, v) * smoothstep(0.50, 0.56, lv);
    },
    [255, 255, 255],
    w,
    h,
  );
  pc.globalCompositeOperation = 'destination-in';
  pc.drawImage(pathMask, 0, 0, W, H);
  pc.globalCompositeOperation = 'source-over';
  c.drawImage(pathCv, 0, 0);

  // Viền đất nâu mềm dọc mép đường mòn
  const pathRimMask = buildMaskCanvas(
    pathField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return Math.exp(-Math.pow((v - 0.48) / 0.045, 2)) * smoothstep(0.52, 0.58, lv) * 0.26;
    },
    [146, 108, 66],
    w,
    h,
  );
  c.drawImage(pathRimMask, 0, 0, W, H);

  // 6B. Quảng trường đá sa thạch Trăng Khuyết & phiến đá vườn bo tròn hữu cơ
  const plazaCv = makeTempCanvas();
  plazaCv.width = W;
  plazaCv.height = H;
  const plc = plazaCv.getContext('2d')!;
  plc.fillStyle = '#e7d6b8';
  plc.fillRect(0, 0, W, H);

  const stoneColors = ['#f6edd9', '#ecd8b8', '#f2e4cb', '#e7ceb2', '#f5ebd6'];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      if (bridgeMask[ty * w + tx]) continue;
      if (t !== TILE.PLAZA && t !== TILE.STONE && t !== TILE.STONE2) continue;
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      const isCool = t === TILE.STONE || t === TILE.STONE2;

      // Vẽ phiến đá cuội bo tròn xếp xen kẽ tự nhiên trong từng cụm ô
      const pavers: [number, number, number, number, number][] = [
        [1.5, 1.5, 13.5, 9.2, 3.8],
        [16.5, 1.5, 14.0, 9.2, 3.8],
        [1.5, 12.2, 9.5, 8.6, 3.4],
        [12.5, 12.0, 12.0, 8.8, 3.8],
        [25.8, 12.2, 5.0, 8.6, 2.4],
        [1.5, 22.2, 14.8, 8.4, 3.6],
        [17.8, 22.2, 12.8, 8.4, 3.6],
      ];
      for (let k = 0; k < pavers.length; k++) {
        const [ox, oy, pw, ph, rr] = pavers[k];
        const col = isCool
          ? k % 2 === 0
            ? '#d9e2e4'
            : '#cbd6da'
          : stoneColors[(tx * 5 + ty * 3 + k) % stoneColors.length];
        plc.fillStyle = isCool ? 'rgba(116, 132, 140, 0.22)' : 'rgba(166, 136, 102, 0.24)';
        roundRectCorners(plc, bx + ox, by + oy + 0.8, pw, ph, rr, rr, rr, rr);
        plc.fill();

        plc.fillStyle = col;
        plc.strokeStyle = isCool ? 'rgba(142, 158, 166, 0.58)' : 'rgba(176, 146, 114, 0.55)';
        plc.lineWidth = 0.9;
        roundRectCorners(plc, bx + ox, by + oy, pw, ph, rr, rr, rr, rr);
        plc.fill();
        plc.stroke();

        // Viền sáng nắng dịu mặt trên phiến đá
        plc.fillStyle = 'rgba(255, 253, 245, 0.52)';
        roundRectCorners(plc, bx + ox + 1.4, by + oy + 1.0, Math.max(2, pw - 2.8), 2.0, 1.0, 1.0, 1.0, 1.0);
        plc.fill();
      }
      // Khóm rêu cỏ mềm mọc len kẽ đá
      if ((tx + ty) % 2 === 0 || t === TILE.STONE2) {
        plc.fillStyle = 'rgba(118, 198, 104, 0.72)';
        plc.beginPath();
        plc.ellipse(bx + 15.5, by + 11.2, 2.4, 1.2, 0, 0, Math.PI * 2);
        plc.fill();
        plc.fillStyle = 'rgba(168, 228, 132, 0.76)';
        plc.beginPath();
        plc.arc(bx + 15.0, by + 10.9, 0.9, 0, Math.PI * 2);
        plc.fill();
      }
    }
  }
  const plazaMask = buildMaskCanvas(
    plazaField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return smoothstep(0.42, 0.56, v) * smoothstep(0.51, 0.57, lv);
    },
    [255, 255, 255],
    w,
    h,
  );
  plc.globalCompositeOperation = 'destination-in';
  plc.drawImage(plazaMask, 0, 0, W, H);
  plc.globalCompositeOperation = 'source-over';
  c.drawImage(plazaCv, 0, 0);

  // 6C. ĐIỂM NHẤN CHÍNH: La Bàn Nắng Sa Thạch trung tâm Vịnh Làng Thanh Bình (35.5, 10.0)
  drawHarborCompassMedallion(c, 35.5 * TILE_HD, 10.0 * TILE_HD, 52);

  // 6D. Vòng đá quây quần quanh Lửa Trại Đảo Ngọc Trung Tâm (35.5, 32.5)
  drawIslandHearthRing(c, 35.5 * TILE_HD, 32.5 * TILE_HD, 38);

  // =========================================================================
  // LỚP 7: BÓNG NƯỚC CẦU ĐÁ & CẦU GỖ TUYẾT TÙNG MẬT ONG VẼ TAY (DOCK)
  // =========================================================================
  // 7A. Bóng nước mềm dưới gầm các cây Cầu Đá Vòm
  for (const bf of bridgeFootprints) {
    const bx = bf.x0 * TILE_HD;
    const by = bf.y0 * TILE_HD;
    const bw = (bf.x1 - bf.x0 + 1) * TILE_HD;
    const bh = (bf.y1 - bf.y0 + 1) * TILE_HD;
    c.fillStyle = 'rgba(12, 46, 68, 0.20)';
    roundRectCorners(c, bx + 4, by + 8, bw - 4, bh, 12, 12, 12, 12);
    c.fill();
  }

  // 7B. Bóng nước mềm dưới gầm toàn bộ các Cầu Gỗ & Sàn Câu
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const sW = isWaterTile(m.ground[ty + 1]?.[tx]);
      const eW = isWaterTile(m.ground[ty]?.[tx + 1]);
      const wW = isWaterTile(m.ground[ty]?.[tx - 1]);

      if (sW) {
        c.fillStyle = 'rgba(10, 42, 64, 0.25)';
        roundRectCorners(c, px - 2, py + TILE_HD - 2, TILE_HD + 4, 18, 6, 6, 8, 8);
        c.fill();
      }
      if (eW) {
        c.fillStyle = 'rgba(10, 42, 64, 0.18)';
        roundRectCorners(c, px + TILE_HD - 2, py + 2, 10, TILE_HD + 4, 4, 5, 5, 4);
        c.fill();
      }
      if (wW) {
        c.fillStyle = 'rgba(10, 42, 64, 0.16)';
        roundRectCorners(c, px - 7, py + 2, 9, TILE_HD + 4, 5, 4, 4, 5);
        c.fill();
      }
    }
  }

  // 7C. Cọc gỗ tròn cắm xuống nước + vòng bọt sóng trắng & dầm mặt đứng cầu gỗ
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const sDock = isDockAt(tx, ty + 1);
      const sWater = isWaterTile(m.ground[ty + 1]?.[tx]);

      if (!sDock && sWater) {
        // 2 cọc gỗ tròn vững chãi cắm xuống mặt nước ngọc
        for (const ox of [5.5, 22.5]) {
          const pg = c.createLinearGradient(px + ox, py + TILE_HD, px + ox + 4.4, py + TILE_HD);
          pg.addColorStop(0, '#c88e56');
          pg.addColorStop(0.55, '#9d6636');
          pg.addColorStop(1, '#714320');
          c.fillStyle = pg;
          c.strokeStyle = '#5c3922';
          c.lineWidth = 1.0;
          roundRectCorners(c, px + ox, py + TILE_HD + 2, 4.4, 12, 1.5, 1.5, 2.0, 2.0);
          c.fill();
          c.stroke();

          // Vòng bọt sóng trắng nhỏ xinh vỗ quanh chân cọc gỗ
          c.strokeStyle = 'rgba(236, 253, 255, 0.78)';
          c.lineWidth = 1.3;
          c.beginPath();
          c.ellipse(px + ox + 2.2, py + TILE_HD + 13.4, 5.2, 1.8, 0, 0, Math.PI * 2);
          c.stroke();
        }

        // Dầm gỗ mặt đứng (fascia beam) tạo độ dày 2.5D ấm áp
        const fg = c.createLinearGradient(0, py + TILE_HD - 2, 0, py + TILE_HD + 8);
        fg.addColorStop(0, '#dfa96f');
        fg.addColorStop(0.3, '#ba7e47');
        fg.addColorStop(1, '#8c582d');
        c.fillStyle = fg;
        c.strokeStyle = '#5c3922';
        c.lineWidth = 1.05;
        roundRectCorners(c, px, py + TILE_HD - 2, TILE_HD, 9.5, 0, 0, 2.5, 2.5);
        c.fill();
        c.stroke();
        c.fillStyle = 'rgba(255, 245, 222, 0.36)';
        c.fillRect(px + 1, py + TILE_HD - 1, TILE_HD - 2, 1.5);
      }
    }
  }

  // 7D. Mặt sàn ván gỗ tuyết tùng mật ong vẽ tay (vân gỗ, đinh đồng, góc bo tròn & cọc buộc dây!)
  const cornerBollards: [number, number][] = [];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const nD = isDockAt(tx, ty - 1);
      const sD = isDockAt(tx, ty + 1);
      const wD = isDockAt(tx - 1, ty);
      const eD = isDockAt(tx + 1, ty);

      const nW = isWaterTile(m.ground[ty - 1]?.[tx]);
      const sW = isWaterTile(m.ground[ty + 1]?.[tx]);
      const wW = isWaterTile(m.ground[ty]?.[tx - 1]);
      const eW = isWaterTile(m.ground[ty]?.[tx + 1]);

      const tl = !nD && !wD ? 5.5 : 0;
      const tr = !nD && !eD ? 5.5 : 0;
      const br = !sD && !eD ? 5.5 : 0;
      const bl = !sD && !wD ? 5.5 : 0;

      // Đánh dấu góc ngoài vươn ra mặt nước để vẽ trụ neo gỗ quấn dây thừng trang trí
      if (!nD && !wD && (nW || wW)) cornerBollards.push([px + 5.5, py + 5.5]);
      if (!nD && !eD && (nW || eW)) cornerBollards.push([px + TILE_HD - 5.5, py + 5.5]);
      if (!sD && !wD && (sW || wW)) cornerBollards.push([px + 5.5, py + TILE_HD - 5.5]);
      if (!sD && !eD && (sW || eW)) cornerBollards.push([px + TILE_HD - 5.5, py + TILE_HD - 5.5]);

      c.save();
      roundRectCorners(c, px, py, TILE_HD, TILE_HD, tl, tr, br, bl);
      c.clip();

      // Nền khe ván nâu mật ong
      c.fillStyle = '#996538';
      c.fillRect(px, py, TILE_HD, TILE_HD);

      // 4 thanh ván gỗ tuyết tùng mật ong nằm ngang mỗi ô
      const jointOffsets = [19, 8, 24, 13];
      for (let row = 0; row < 4; row++) {
        const y0 = py + row * 8;
        const warm = (row + tx + ty) % 2 === 0;
        const pg = c.createLinearGradient(0, y0, 0, y0 + 7.4);
        pg.addColorStop(0, warm ? '#efc692' : '#e6b880');
        pg.addColorStop(0.26, warm ? '#d8a268' : '#cf965c');
        pg.addColorStop(0.84, warm ? '#c78d54' : '#be834b');
        pg.addColorStop(1, '#aa713d');

        c.fillStyle = pg;
        roundRectCorners(c, px + 0.3, y0 + 0.35, TILE_HD - 0.6, 7.1, 1.3, 1.3, 1.3, 1.3);
        c.fill();

        // Viền nắng mịn dọc mép trên thanh gỗ
        c.fillStyle = 'rgba(255, 246, 224, 0.45)';
        c.fillRect(px + 1.2, y0 + 0.9, TILE_HD - 2.4, 1.05);

        // Đường vân gỗ mềm uyển chuyển
        c.strokeStyle = 'rgba(134, 86, 48, 0.22)';
        c.lineWidth = 0.85;
        const waveY = ((tx * 7 + ty * 13 + row * 5) % 5) * 0.22;
        c.beginPath();
        c.moveTo(px + 2, y0 + 3.8 + waveY);
        c.quadraticCurveTo(px + 16, y0 + 4.9 - waveY, px + TILE_HD - 2, y0 + 3.9);
        c.stroke();

        // Khớp nối ván so le + 2 chốt đinh đồng ấm
        const jx = px + ((jointOffsets[row] + (tx * 5 + ty * 3)) % 22) + 5;
        c.strokeStyle = 'rgba(128, 80, 42, 0.48)';
        c.lineWidth = 0.85;
        c.beginPath();
        c.moveTo(jx, y0 + 0.6);
        c.lineTo(jx, y0 + 7.2);
        c.stroke();

        for (const nx of [jx - 2.4, jx + 2.4]) {
          c.fillStyle = '#7e4e2a';
          c.beginPath();
          c.arc(nx, y0 + 3.9, 0.85, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = 'rgba(255, 236, 198, 0.62)';
          c.beginPath();
          c.arc(nx - 0.25, y0 + 3.6, 0.32, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Thanh nẹp viền biên dọc mép cầu lộ ra mặt nước (tạo dáng thủ công tinh tế!)
      c.fillStyle = 'rgba(246, 208, 156, 0.52)';
      if (!nD && nW) c.fillRect(px, py, TILE_HD, 2.8);
      if (!sD && sW) c.fillRect(px, py + TILE_HD - 2.8, TILE_HD, 2.8);
      if (!wD && wW) c.fillRect(px, py, 2.8, TILE_HD);
      if (!eD && eW) c.fillRect(px + TILE_HD - 2.8, py, 2.8, TILE_HD);

      c.restore();

      // Viền nâu hạt dẻ ấm ôm sát các cạnh cầu tiếp giáp nước hoặc đất
      c.strokeStyle = 'rgba(92, 57, 34, 0.56)';
      c.lineWidth = 1.25;
      if (!nD) {
        c.beginPath();
        c.moveTo(px + tl, py + 0.5);
        c.lineTo(px + TILE_HD - tr, py + 0.5);
        c.stroke();
      }
      if (!sD) {
        c.beginPath();
        c.moveTo(px + bl, py + TILE_HD - 0.5);
        c.lineTo(px + TILE_HD - br, py + TILE_HD - 0.5);
        c.stroke();
      }
      if (!wD) {
        c.beginPath();
        c.moveTo(px + 0.5, py + tl);
        c.lineTo(px + 0.5, py + TILE_HD - bl);
        c.stroke();
      }
      if (!eD) {
        c.beginPath();
        c.moveTo(px + TILE_HD - 0.5, py + tr);
        c.lineTo(px + TILE_HD - 0.5, py + TILE_HD - br);
        c.stroke();
      }
    }
  }

  // 7E. Cọc neo gỗ đầu tròn quấn dây thừng trang trí tại các góc mũi cầu gỗ
  for (const [bx, by] of cornerBollards) {
    // Bóng tròn nhẹ trên sàn ván
    c.fillStyle = 'rgba(92, 57, 34, 0.24)';
    c.beginPath();
    c.ellipse(bx + 0.8, by + 2.2, 4.4, 3.2, 0, 0, Math.PI * 2);
    c.fill();
    // Vòng dây thừng kem quấn sát chân cọc
    c.strokeStyle = '#f4e6c6';
    c.lineWidth = 2.0;
    c.beginPath();
    c.arc(bx, by + 0.8, 3.6, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(138, 102, 66, 0.65)';
    c.lineWidth = 0.7;
    c.stroke();
    // Chỏm gỗ mật ong đánh bóng
    c.fillStyle = '#e5b278';
    c.strokeStyle = '#5c3922';
    c.lineWidth = 0.95;
    c.beginPath();
    c.arc(bx, by, 2.7, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = 'rgba(255, 246, 224, 0.65)';
    c.beginPath();
    c.arc(bx - 0.8, by - 0.8, 0.9, 0, Math.PI * 2);
    c.fill();
  }

  return canvas;
}

// =========================================================================
// BỘ VẼ MÀU NƯỚC ĐẠI DƯƠNG NHIỆT ĐỚI 2× HD CHO MAP #2: QUẦN ĐẢO SAN HÔ HOÀNG HÔN
// =========================================================================

/** Xác định bảng màu gờ bờ 2.5D theo sinh thái tại (tx, ty) trên Quần Đảo San Hô (Bố cục Vòng Đảo) */
function coralEmbankmentRgbAt(tx: number, ty: number): [number, number, number] {
  // Vùng 10: Vành đai đá núi lửa Obsidian phía Nam
  if (ty >= 36 && tx >= 19 && tx <= 54) return [72, 58, 78];
  // Vùng 9: Bờ cát ngọc trai pastel Đảo Viễn Đông
  if (tx >= 50 && ty >= 15 && ty <= 35) return [224, 202, 186];
  // Vùng 8: Cát vàng mật ong Đảo Cướp Biển Bờ Bắc
  if (ty <= 20 && tx >= 24 && tx <= 49) return [218, 174, 110];
  // Vùng 7: Cát san hô kem-vàng Bán Đảo Tây & Cồn Dâm Bụt
  return [228, 188, 128];
}

/**
 * Vẽ Đĩa La Bàn Sao Biển chạm khắc thủ công tại trung tâm Quảng Trường Bán Đảo Tây (12.8, 25.0)
 */
function drawStarfishCompassMedallion(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);

  // Bóng cát ấm rất dịu quanh đĩa đá chạm khắc
  c.fillStyle = 'rgba(132, 92, 52, 0.18)';
  c.beginPath();
  c.arc(0, 2.8, radius + 4.2, 0, Math.PI * 2);
  c.fill();

  // Viền vỏ sò chạm lượn 16 múi ngoài cùng
  const scallopR = radius + 2.2;
  c.fillStyle = '#efe0be';
  c.strokeStyle = 'rgba(138, 96, 58, 0.56)';
  c.lineWidth = 1.6;
  c.beginPath();
  const scallops = 16;
  for (let i = 0; i < scallops; i++) {
    const a0 = (i / scallops) * Math.PI * 2;
    const aMid = ((i + 0.5) / scallops) * Math.PI * 2;
    const a1 = ((i + 1) / scallops) * Math.PI * 2;
    if (i === 0) c.moveTo(Math.cos(a0) * (radius - 1), Math.sin(a0) * (radius - 1));
    c.quadraticCurveTo(
      Math.cos(aMid) * (scallopR + 2.6),
      Math.sin(aMid) * (scallopR + 2.6),
      Math.cos(a1) * (radius - 1),
      Math.sin(a1) * (radius - 1),
    );
  }
  c.closePath();
  c.fill();
  c.stroke();

  // Đĩa đá san hô kem nắng ấm
  const outerG = c.createRadialGradient(-radius * 0.25, -radius * 0.28, radius * 0.1, 0, 0, radius);
  outerG.addColorStop(0, '#fff9eb');
  outerG.addColorStop(0.74, '#f3e3c2');
  outerG.addColorStop(1, '#dfc89f');
  c.fillStyle = outerG;
  c.beginPath();
  c.arc(0, 0, radius * 0.94, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(132, 94, 58, 0.5)';
  c.lineWidth = 1.5;
  c.stroke();

  // Vòng khảm xanh ngọc Caribe phát sáng
  const aquaG = c.createRadialGradient(0, 0, radius * 0.55, 0, 0, radius * 0.78);
  aquaG.addColorStop(0, '#38d9e8');
  aquaG.addColorStop(0.7, '#06b6d4');
  aquaG.addColorStop(1, '#0e7490');
  c.fillStyle = aquaG;
  c.beginPath();
  c.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(14, 116, 144, 0.58)';
  c.lineWidth = 1.3;
  c.stroke();

  // 16 chấm khảm xà cừ trắng li ti dọc vòng xanh ngọc
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    c.fillStyle = i % 2 === 0 ? '#fffbeb' : '#a5f3fc';
    c.beginPath();
    c.arc(Math.cos(a) * radius * 0.71, Math.sin(a) * radius * 0.71, i % 2 === 0 ? 1.7 : 1.15, 0, Math.PI * 2);
    c.fill();
  }

  // Lòng đá xà cừ ấm bên trong
  const innerG = c.createRadialGradient(-radius * 0.14, -radius * 0.14, 2, 0, 0, radius * 0.63);
  innerG.addColorStop(0, '#fffdf5');
  innerG.addColorStop(0.8, '#f8edd6');
  innerG.addColorStop(1, '#ead7b4');
  c.fillStyle = innerG;
  c.beginPath();
  c.arc(0, 0, radius * 0.63, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(156, 116, 74, 0.45)';
  c.lineWidth = 1.1;
  c.stroke();

  // 8 mũi kim La Bàn hàng hải bằng đồng vàng phía sau Sao Biển
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const major = i % 2 === 0;
    const len = major ? radius * 0.74 : radius * 0.54;
    const halfW = major ? radius * 0.11 : radius * 0.08;
    c.save();
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, -len);
    c.lineTo(halfW, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fillStyle = major ? '#f5c453' : '#e0b86e';
    c.fill();
    c.beginPath();
    c.moveTo(0, -len);
    c.lineTo(-halfW, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fillStyle = major ? '#cf9434' : '#be9046';
    c.fill();
    c.restore();
  }

  // SAO BIỂN SAN HÔ 5 CÁNH NỔI KHỐI Ở TRUNG TÂM!
  const arms = 5;
  const outerArmR = radius * 0.56;
  const innerValleyR = radius * 0.24;

  // Bóng đổ mềm dưới sao biển
  c.save();
  c.translate(1.2, 2.2);
  c.beginPath();
  for (let i = 0; i < arms; i++) {
    const aTip = (i / arms) * Math.PI * 2 - Math.PI / 2;
    const aMid = ((i + 0.5) / arms) * Math.PI * 2 - Math.PI / 2;
    const tx = Math.cos(aTip) * outerArmR;
    const ty = Math.sin(aTip) * outerArmR;
    const vx = Math.cos(aMid) * innerValleyR;
    const vy = Math.sin(aMid) * innerValleyR;
    if (i === 0) c.moveTo(tx, ty);
    else c.lineTo(tx, ty);
    c.lineTo(vx, vy);
  }
  c.closePath();
  c.fillStyle = 'rgba(124, 62, 34, 0.25)';
  c.fill();
  c.restore();

  // Thân sao biển san hô cam-hồng ấm áp
  const starG = c.createRadialGradient(-4, -5, 2, 0, 0, outerArmR);
  starG.addColorStop(0, '#ff9a76');
  starG.addColorStop(0.55, '#f97066');
  starG.addColorStop(1, '#d94854');
  c.beginPath();
  for (let i = 0; i < arms; i++) {
    const aTip = (i / arms) * Math.PI * 2 - Math.PI / 2;
    const aMid = ((i + 0.5) / arms) * Math.PI * 2 - Math.PI / 2;
    const tx = Math.cos(aTip) * outerArmR;
    const ty = Math.sin(aTip) * outerArmR;
    const vx = Math.cos(aMid) * innerValleyR;
    const vy = Math.sin(aMid) * innerValleyR;
    if (i === 0) c.moveTo(tx, ty);
    else c.lineTo(tx, ty);
    c.lineTo(vx, vy);
  }
  c.closePath();
  c.fillStyle = starG;
  c.fill();
  c.strokeStyle = 'rgba(122, 42, 38, 0.62)';
  c.lineWidth = 1.25;
  c.stroke();

  // Sống lưng ánh nắng & chấm ngọc trai li ti dọc 5 cánh sao biển
  for (let i = 0; i < arms; i++) {
    const aTip = (i / arms) * Math.PI * 2 - Math.PI / 2;
    c.strokeStyle = 'rgba(255, 232, 206, 0.62)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.moveTo(Math.cos(aTip) * 5, Math.sin(aTip) * 5);
    c.lineTo(Math.cos(aTip) * (outerArmR * 0.78), Math.sin(aTip) * (outerArmR * 0.78));
    c.stroke();

    for (const k of [0.34, 0.54, 0.72]) {
      c.fillStyle = '#fff5e4';
      c.beginPath();
      c.arc(Math.cos(aTip) * outerArmR * k, Math.sin(aTip) * outerArmR * k, 1.35 - k * 0.5, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Viên ngọc trai xanh biển lấp lánh ở trái tim Sao Biển
  const pearlG = c.createRadialGradient(-2.2, -2.2, 0.8, 0, 0, radius * 0.16);
  pearlG.addColorStop(0, '#ffffff');
  pearlG.addColorStop(0.45, '#a5f3fc');
  pearlG.addColorStop(1, '#0891b2');
  c.fillStyle = pearlG;
  c.beginPath();
  c.arc(0, 0, radius * 0.15, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(116, 62, 36, 0.55)';
  c.lineWidth = 1.1;
  c.stroke();

  c.restore();
}

/** Vẽ vòng đá xà cừ dạ quang bao quanh Đền Ngọc Trai Huyền Ảo (Vùng 9) */
function drawPearlSanctuaryHalo(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);

  radialWash(c, 0, 0, radius * 1.45, [
    [0, 'rgba(232, 121, 249, 0.22)'],
    [0.55, 'rgba(56, 189, 248, 0.16)'],
    [1, 'rgba(56, 189, 248, 0)'],
  ]);

  c.strokeStyle = 'rgba(192, 132, 252, 0.42)';
  c.lineWidth = 2.0;
  c.beginPath();
  c.ellipse(0, 0, radius, radius * 0.78, 0, 0, Math.PI * 2);
  c.stroke();

  const stones = 16;
  for (let i = 0; i < stones; i++) {
    const a = (i / stones) * Math.PI * 2;
    const sx = Math.cos(a) * radius;
    const sy = Math.sin(a) * radius * 0.78;
    c.save();
    c.translate(sx, sy);
    c.rotate(a + Math.PI / 2);
    c.fillStyle = i % 2 === 0 ? '#faf5ff' : '#e0f2fe';
    c.strokeStyle = 'rgba(147, 112, 188, 0.52)';
    c.lineWidth = 1.0;
    roundRectCorners(c, -8.5, -4.6, 17, 9.2, 4, 4, 4, 4);
    c.fill();
    c.stroke();
    c.fillStyle = i % 2 === 0 ? 'rgba(232, 121, 249, 0.45)' : 'rgba(34, 211, 238, 0.45)';
    c.beginPath();
    c.arc(0, 0, 1.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  c.restore();
}

/** Vẽ vòng đá núi lửa Obsidian có vân nhiệt ấm quanh lửa trại Vùng 10 */
function drawVolcanicHearthRing(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);
  radialWash(c, 0, 0, radius * 1.4, [
    [0, 'rgba(251, 113, 133, 0.26)'],
    [0.55, 'rgba(249, 115, 22, 0.14)'],
    [1, 'rgba(249, 115, 22, 0)'],
  ]);
  const count = 12;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const sx = Math.cos(a) * radius;
    const sy = Math.sin(a) * radius * 0.84;
    c.save();
    c.translate(sx, sy);
    c.rotate(a + Math.PI / 2);
    c.fillStyle = i % 2 === 0 ? '#4e4158' : '#3d3347';
    c.strokeStyle = 'rgba(251, 113, 133, 0.42)';
    c.lineWidth = 1.05;
    roundRectCorners(c, -8, -4.8, 16, 9.6, 3.5, 3.5, 3.5, 3.5);
    c.fill();
    c.stroke();
    c.restore();
  }
  c.restore();
}

/**
 * Dựng địa hình 2× HD màu nước đại dương nhiệt đới vẽ tay cho Map #2 (`coral_island`).
 */
function renderCoralIslandTerrainCanvas(m: MapData): HTMLCanvasElement {
  const { w, h } = m.info;
  const W = w * TILE_HD;
  const H = h * TILE_HD;
  const rnd = mulberry32(991731);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = true;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // ---------------- 0. NHẬN DIỆN Ô CẦU ĐÁ (để biển chảy liền mạch dưới gầm cầu!) ----------------
  const bridgeMask = new Uint8Array(w * h);
  const bridgeFootprints: { x0: number; y0: number; x1: number; y1: number; horiz: boolean }[] = [];
  for (const p of m.props) {
    if (p.tex === 'bridge_stone_v') {
      const bx = Math.floor(p.x / 16);
      const by = Math.floor((p.y - 16) / 16);
      const x0 = Math.max(0, bx - 1);
      const x1 = Math.min(w - 1, bx + 1);
      const y0 = Math.max(0, by - 5);
      const y1 = Math.min(h - 1, by);
      bridgeFootprints.push({ x0, y0, x1, y1, horiz: false });
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) bridgeMask[y * w + x] = 1;
    } else if (p.tex === 'bridge_stone_h') {
      const bx = Math.floor(p.x / 16);
      const by = Math.floor((p.y - 16) / 16);
      const x0 = Math.max(0, bx - 3);
      const x1 = Math.min(w - 1, bx + 3);
      const y0 = Math.max(0, by - 2);
      const y1 = Math.min(h - 1, by);
      bridgeFootprints.push({ x0, y0, x1, y1, horiz: true });
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) bridgeMask[y * w + x] = 1;
    }
  }

  const isDockAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const t = m.ground[y][x];
    return t === TILE.DOCK || t === TILE.DOCK_EDGE;
  };

  const isNaturalLandAt = (x: number, y: number): boolean => {
    // Ngoài biên bản đồ của quần đảo là ĐẠI DƯƠNG (false), không phải đất liền!
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    if (bridgeMask[y * w + x]) return false;
    const t = m.ground[y][x];
    return !isWaterTile(t) && t !== TILE.DOCK && t !== TILE.DOCK_EDGE;
  };

  // Xây dựng trường độ cao mượt 4× sub-tile (làm mượt 3 lượt tạo bờ cát cong hữu cơ!)
  const fw = w * SUB;
  const fh = h * SUB;
  const rawLand = new Float32Array(fw * fh);
  const rawPath = new Float32Array(fw * fh);
  const rawPlaza = new Float32Array(fw * fh);

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      const isL = isNaturalLandAt(tx, ty) ? 1 : 0;
      const isBr = bridgeMask[ty * w + tx] === 1;
      const isPlz = !isBr && (t === TILE.PLAZA || t === TILE.STONE || t === TILE.STONE2) ? 1 : 0;
      const isPth = !isBr && (isPlz || t === TILE.PATH) ? 1 : 0;

      for (let sy = 0; sy < SUB; sy++) {
        const row = (ty * SUB + sy) * fw + tx * SUB;
        for (let sx = 0; sx < SUB; sx++) {
          rawLand[row + sx] = isL;
          rawPath[row + sx] = isPth;
          rawPlaza[row + sx] = isPlz;
        }
      }
    }
  }

  const landField = blurField(rawLand, fw, fh, 4, 3);
  for (let y = 0; y < fh; y++) {
    const ty = y / SUB;
    for (let x = 0; x < fw; x++) {
      const idx = y * fw + x;
      const v = landField[idx];
      if (v > 0.08 && v < 0.92) {
        const tx = x / SUB;
        const wob =
          Math.sin(tx * 0.54 + ty * 0.33) * 0.028 +
          Math.cos(tx * 0.29 - ty * 0.56) * 0.022 +
          Math.sin((tx + ty) * 0.92) * 0.011;
        landField[idx] = clamp(v + wob, 0, 1);
      }
    }
  }

  const pathField = blurField(rawPath, fw, fh, 3, 2);
  const plazaField = blurField(rawPlaza, fw, fh, 3, 2);

  // =========================================================================
  // LỚP 1: ĐẠI DƯƠNG NHIỆT ĐỚI MÀU NƯỚC 4 VÙNG SINH THÁI CHỒNG LỚP RỰC RỠ!
  // =========================================================================
  // Nền đại dương chuyển sắc từ xanh ngọc Caribe bình minh (Tây-Trung Tâm) → đại dương chàm thẳm (Nam & Rìa Đông)
  const oceanGrad = c.createLinearGradient(0, 0, W, H);
  oceanGrad.addColorStop(0, '#0ea5c6');
  oceanGrad.addColorStop(0.42, '#0891b2');
  oceanGrad.addColorStop(0.78, '#164e8c');
  oceanGrad.addColorStop(1, '#172554');
  c.fillStyle = oceanGrad;
  c.fillRect(0, 0, W, H);

  // Vùng 7: Đầm Phá Bình Minh quanh Bán Đảo Tây & Đại Cầu Gỗ Tiki — xanh ngọc pha lê Caribe (#22d3ee → #06b6d4)
  radialWash(c, 22 * TILE_HD, 25.0 * TILE_HD, 20 * TILE_HD, [
    [0, 'rgba(34, 211, 238, 0.94)'],
    [0.45, 'rgba(6, 182, 212, 0.72)'],
    [0.78, 'rgba(14, 165, 200, 0.28)'],
    [1, 'rgba(14, 165, 200, 0)'],
  ]);
  radialWash(c, 36 * TILE_HD, 25.0 * TILE_HD, 14 * TILE_HD, [
    [0, 'rgba(56, 224, 240, 0.62)'],
    [0.6, 'rgba(6, 182, 212, 0.28)'],
    [1, 'rgba(6, 182, 212, 0)'],
  ]);

  // Vùng 8: Đầm Ngọc Bích Đảo Cướp Biển Bờ Bắc — xanh lục bảo sâu lắng (#0d9488 → #1e3a8a)
  radialWash(c, 36.5 * TILE_HD, 13.5 * TILE_HD, 19 * TILE_HD, [
    [0, 'rgba(13, 148, 136, 0.92)'],
    [0.48, 'rgba(15, 118, 110, 0.70)'],
    [0.78, 'rgba(30, 58, 138, 0.34)'],
    [1, 'rgba(30, 58, 138, 0)'],
  ]);
  // Vệt nước nông ngọc bích & ánh vàng kho báu lờ mờ tỏa sáng quanh Xác Tàu Hải Tặc Cổ tại (41.5, 15.0)
  radialWash(c, 41.5 * TILE_HD, 15.0 * TILE_HD, 6.5 * TILE_HD, [
    [0, 'rgba(45, 212, 191, 0.48)'],
    [0.55, 'rgba(20, 184, 166, 0.24)'],
    [1, 'rgba(20, 184, 166, 0)'],
  ]);
  c.save();
  c.strokeStyle = 'rgba(153, 246, 228, 0.22)';
  c.lineWidth = 2.0;
  c.beginPath();
  c.ellipse(41.5 * TILE_HD, 15.3 * TILE_HD, 3.6 * TILE_HD, 2.0 * TILE_HD, -0.12, 0, Math.PI * 2);
  c.stroke();
  for (const [gx, gy] of [[39.8, 16.0], [42.6, 16.2], [43.2, 14.3], [40.4, 13.9]] as const) {
    c.fillStyle = 'rgba(253, 224, 71, 0.34)';
    c.beginPath();
    c.arc(gx * TILE_HD, gy * TILE_HD, 3.2, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();

  // Vùng 9: Đầm Dạ Quang Đền Ngọc Trai Viễn Đông — tím oải hương phát quang hòa xanh ngọc (#6d28d9 → #06b6d4)
  radialWash(c, 58.5 * TILE_HD, 25.0 * TILE_HD, 18.5 * TILE_HD, [
    [0, 'rgba(109, 40, 217, 0.86)'],
    [0.44, 'rgba(124, 58, 237, 0.56)'],
    [0.74, 'rgba(6, 182, 212, 0.34)'],
    [1, 'rgba(6, 182, 212, 0)'],
  ]);
  // Các quầng sáng caustic dạ quang mềm lung linh dưới đáy Đầm Ngọc Trai Viễn Đông
  for (const [bx, by, br, col] of [
    [51.5, 21.0, 5.2, 'rgba(232, 121, 249, 0.28)'],
    [51.5, 29.0, 4.8, 'rgba(34, 211, 238, 0.30)'],
    [66.5, 25.0, 4.8, 'rgba(192, 132, 252, 0.26)'],
    [57.0, 16.0, 4.4, 'rgba(56, 189, 248, 0.26)'],
    [57.0, 34.0, 4.4, 'rgba(216, 180, 254, 0.24)'],
  ] as const) {
    radialWash(c, bx * TILE_HD, by * TILE_HD, br * TILE_HD, [
      [0, col],
      [0.6, 'rgba(103, 232, 249, 0.08)'],
      [1, 'rgba(103, 232, 249, 0)'],
    ]);
  }

  // Vùng 10: Hố Sâu Núi Lửa Biển Phía Nam — đại dương chàm tím thẳm + ánh thủy nhiệt đỏ hồng-cam
  radialWash(c, 39.0 * TILE_HD, 41.0 * TILE_HD, 20.5 * TILE_HD, [
    [0, 'rgba(23, 37, 84, 0.96)'],
    [0.48, 'rgba(49, 46, 129, 0.76)'],
    [0.80, 'rgba(76, 29, 149, 0.46)'],
    [1, 'rgba(76, 29, 149, 0)'],
  ]);
  // Các miệng phun thủy nhiệt hắt ánh hồng san hô & hổ phách huyền bí từ Hố Sâu phía Bắc vành đai Obsidian!
  for (const [vx, vy, vr] of [
    [39.0, 36.2, 6.2],
    [34.8, 37.5, 4.5],
    [43.5, 37.8, 4.5],
    [39.0, 47.5, 4.4],
  ] as const) {
    radialWash(c, vx * TILE_HD, vy * TILE_HD, vr * TILE_HD, [
      [0, 'rgba(251, 113, 133, 0.44)'],
      [0.42, 'rgba(251, 146, 60, 0.26)'],
      [0.75, 'rgba(168, 85, 247, 0.14)'],
      [1, 'rgba(168, 85, 247, 0)'],
    ]);
  }
  // Vành miệng núi lửa ngầm & khe dung nham phát sáng chìm dưới Hố Sâu Núi Lửa Biển (Vùng 10)
  c.save();
  for (const [cx, cy, rx, ry] of [
    [39.0, 36.2, 3.4, 2.0],
    [34.8, 37.5, 2.2, 1.4],
    [43.5, 37.8, 2.2, 1.4],
  ] as const) {
    c.strokeStyle = 'rgba(15, 14, 42, 0.46)';
    c.lineWidth = 6.0;
    c.beginPath();
    c.ellipse(cx * TILE_HD, cy * TILE_HD, rx * TILE_HD, ry * TILE_HD, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(251, 113, 133, 0.42)';
    c.lineWidth = 2.0;
    c.beginPath();
    c.ellipse(cx * TILE_HD, cy * TILE_HD, rx * 0.72 * TILE_HD, ry * 0.72 * TILE_HD, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(253, 186, 116, 0.48)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo((cx - rx * 0.45) * TILE_HD, cy * TILE_HD);
    c.quadraticCurveTo(cx * TILE_HD, (cy - ry * 0.26) * TILE_HD, (cx + rx * 0.42) * TILE_HD, (cy + ry * 0.14) * TILE_HD);
    c.stroke();
  }
  c.restore();

  // Bãi cát ngầm sáng trong dưới làn nước pha lê quanh Cầu Tiki, Đảo Cát Giữa Đầm & Xác Tàu
  for (const [sx, sy, rx, ry, col] of [
    [22.5, 25.0, 160, 82, 'rgba(255, 248, 214, 0.20)'],
    [39.5, 25.0, 124, 62, 'rgba(186, 252, 255, 0.18)'],
    [20.5, 13.5, 96, 54, 'rgba(186, 252, 255, 0.18)'],
    [41.5, 15.0, 108, 62, 'rgba(153, 246, 228, 0.18)'],
    [54.0, 25.0, 106, 60, 'rgba(232, 121, 249, 0.16)'],
  ] as const) {
    const g = c.createRadialGradient(sx * TILE_HD, sy * TILE_HD, 6, sx * TILE_HD, sy * TILE_HD, rx);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.save();
    c.translate(sx * TILE_HD, sy * TILE_HD);
    c.scale(1, ry / rx);
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, rx, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // Tảng san hô ngầm, dải rong biển & cát đáy uốn mềm dưới làn nước
  for (let i = 0; i < 210; i++) {
    const tx = 1.5 + rnd() * (w - 3);
    const ty = 1.5 + rnd() * (h - 3);
    const ix = Math.floor(tx);
    const iy = Math.floor(ty);
    if (!isWaterTile(m.ground[iy]?.[ix])) continue;
    const px = tx * TILE_HD;
    const py = ty * TILE_HD;
    const t = m.ground[iy][ix];

    if (t === TILE.WATER_LOTUS || t === TILE.WATER_DEEP) {
      c.fillStyle = t === TILE.WATER_LOTUS ? 'rgba(10, 96, 88, 0.22)' : 'rgba(15, 23, 68, 0.26)';
      c.beginPath();
      c.ellipse(px, py, 11 + rnd() * 16, 5 + rnd() * 8, rnd() * Math.PI, 0, Math.PI * 2);
      c.fill();
    } else if (t === TILE.WATER_MIST) {
      // Mạng lưới caustic dạ quang mờ dịu dưới Đầm Ngọc Trai & Hố Sâu
      c.strokeStyle = i % 2 === 0 ? 'rgba(232, 121, 249, 0.20)' : 'rgba(103, 232, 249, 0.22)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(px, py, 8 + rnd() * 14, 4.5 + rnd() * 7, rnd() * Math.PI, 0, Math.PI * 2);
      c.stroke();
    } else {
      c.fillStyle = i % 2 === 0 ? 'rgba(255, 244, 204, 0.20)' : 'rgba(125, 246, 255, 0.18)';
      c.beginPath();
      c.ellipse(px, py, 5 + rnd() * 9, 3 + rnd() * 4.8, rnd() * 0.8, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Gợn sóng nắng đại dương vẽ tay rải tự do khắp biển khơi
  for (let i = 0; i < 290; i++) {
    const tx = 1.5 + rnd() * (w - 3);
    const ty = 1.5 + rnd() * (h - 3);
    const ix = Math.floor(tx);
    const iy = Math.floor(ty);
    if (!isWaterTile(m.ground[iy]?.[ix])) continue;
    const px = tx * TILE_HD;
    const py = ty * TILE_HD;
    const t = m.ground[iy][ix];
    const span = 12 + rnd() * 22;
    c.strokeStyle =
      t === TILE.WATER_MIST
        ? 'rgba(240, 214, 255, 0.26)'
        : t === TILE.WATER_DEEP
          ? 'rgba(186, 220, 255, 0.18)'
          : i % 3 === 0
            ? 'rgba(255, 253, 240, 0.28)'
            : 'rgba(165, 248, 255, 0.22)';
    c.lineWidth = 1.4 + rnd() * 0.8;
    c.beginPath();
    c.moveTo(px - span * 0.5, py);
    c.quadraticCurveTo(px, py - 2.3 - rnd() * 1.4, px + span * 0.5, py);
    c.stroke();
  }

  // =========================================================================
  // LỚP 2: THỀM SAN HÔ NƯỚC NÔNG PHA LÊ PHÁT SÁNG & BỌT SÓNG TRẮNG SẮC NÉT
  // =========================================================================
  const maskW = w * 8;
  const maskH = h * 8;

  // 2A. Thềm nước nông xanh ngọc pha lê tỏa rộng mềm quanh mọi hòn đảo
  const outerReefShelf = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => {
      if (v >= 0.52) return 0;
      return smoothstep(0.06, 0.44, v) * 0.40;
    },
    [108, 244, 250],
    w,
    h,
  );
  c.drawImage(outerReefShelf, 0, 0, W, H);

  // 2B. Dải nước cực nông sáng trong sát mép cát
  const innerShallowGlow = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => {
      if (v >= 0.52) return 0;
      return smoothstep(0.24, 0.48, v) * 0.32;
    },
    [224, 254, 255],
    w,
    h,
  );
  c.drawImage(innerShallowGlow, 0, 0, W, H);

  // 2C. Đôi vòng bọt sóng biển nhiệt đới trắng tinh khôi ôm sát đường bờ uốn cong
  const surfContour = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => {
      const innerFoam = Math.exp(-Math.pow((v - 0.415) / 0.048, 2)) * 0.62;
      const outerRipple = Math.exp(-Math.pow((v - 0.275) / 0.036, 2)) * 0.24;
      return Math.min(1, innerFoam + outerRipple);
    },
    [250, 254, 255],
    w,
    h,
  );
  c.drawImage(surfContour, 0, 0, W, H);

  // =========================================================================
  // LỚP 3: BÓNG NƯỚC & GỜ BỜ ĐẢO 2.5D THEO SINH THÁI (CÁT SAN HÔ / OBSIDIAN)
  // =========================================================================
  const dropShadowMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.42, 0.54, v) * 0.24,
    [10, 44, 68],
    w,
    h,
  );
  c.drawImage(dropShadowMask, 0, 9, W, H);

  const bankCv = makeTempCanvas();
  bankCv.width = maskW;
  bankCv.height = maskH;
  const bCtx = bankCv.getContext('2d')!;
  const bImg = bCtx.createImageData(maskW, maskH);
  const bd = bImg.data;
  for (let y = 0; y < maskH; y++) {
    const fy = ((y + 0.5) / maskH) * fh - 0.5;
    const ty = ((y + 0.5) / maskH) * h;
    for (let x = 0; x < maskW; x++) {
      const fx = ((x + 0.5) / maskW) * fw - 0.5;
      const tx = ((x + 0.5) / maskW) * w;
      const v = sampleBilinear(landField, fw, fh, fx, fy);
      const a = smoothstep(0.45, 0.53, v);
      if (a <= 0.004) continue;
      const [r, g, b] = coralEmbankmentRgbAt(tx, ty);
      const idx = (y * maskW + x) * 4;
      bd[idx] = r;
      bd[idx + 1] = g;
      bd[idx + 2] = b;
      bd[idx + 3] = Math.round(a * 255);
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  c.drawImage(bankCv, 0, 5.5, W, H);

  // =========================================================================
  // LỚP 4: BỀ MẶT CÁC ĐẢO CÁT VÀNG SAN HÔ, ĐỒI CỎ RESORT, NGỌC TRAI & ĐÁ NÚI LỬA
  // =========================================================================
  const landCv = makeTempCanvas();
  landCv.width = W;
  landCv.height = H;
  const lc = landCv.getContext('2d')!;
  lc.imageSmoothingEnabled = true;
  lc.lineCap = 'round';
  lc.lineJoin = 'round';

  // 4A. Nền cát san hô kem-vàng nắng ấm (#f7e5be)
  lc.fillStyle = '#f7e5be';
  lc.fillRect(0, 0, W, H);

  // Loang nắng cát kem & vàng mật ong hữu cơ khắp các bãi biển
  for (let i = 0; i < 340; i++) {
    const px = rnd() * W;
    const py = rnd() * H;
    const rx = 24 + rnd() * 54;
    const ry = 16 + rnd() * 34;
    lc.fillStyle =
      i % 3 === 0
        ? 'rgba(255, 250, 232, 0.34)'
        : i % 3 === 1
          ? 'rgba(234, 198, 138, 0.24)'
          : 'rgba(252, 224, 174, 0.26)';
    lc.beginPath();
    lc.ellipse(px, py, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
    lc.fill();
  }

  // 4B. Hòa sắc sinh thái từng đảo bằng cọ tròn khổng lồ (Bố cục Vòng Đảo!)
  // Bán Đảo Làng Tiki Bờ Tây (Vùng 7): thảm cỏ ngọc nhiệt đới vùng lưng Tây, giữ dải cát vàng ven biển Đông
  radialWash(lc, 7.2 * TILE_HD, 25.0 * TILE_HD, 11.5 * TILE_HD, [
    [0, 'rgba(110, 204, 108, 0.92)'],
    [0.58, 'rgba(124, 212, 114, 0.72)'],
    [0.86, 'rgba(154, 220, 128, 0.22)'],
    [1, 'rgba(154, 220, 128, 0)'],
  ]);
  // Cồn Hoa Dâm Bụt Tây Bắc (20.5, 13.0) & Đảo Cát Giữa Đầm (39.5, 25.0)
  radialWash(lc, 20.5 * TILE_HD, 13.0 * TILE_HD, 2.8 * TILE_HD, [
    [0, 'rgba(120, 210, 112, 0.85)'],
    [0.68, 'rgba(138, 216, 124, 0.40)'],
    [1, 'rgba(138, 216, 124, 0)'],
  ]);
  radialWash(lc, 39.5 * TILE_HD, 25.0 * TILE_HD, 3.2 * TILE_HD, [
    [0, 'rgba(120, 210, 112, 0.82)'],
    [0.68, 'rgba(138, 216, 124, 0.36)'],
    [1, 'rgba(138, 216, 124, 0)'],
  ]);

  // Đảo Cướp Biển Bờ Bắc (Vùng 8): lõi rêu rừng nhiệt đới + cát vàng mật ong ấm
  radialWash(lc, 34.5 * TILE_HD, 12.2 * TILE_HD, 7.5 * TILE_HD, [
    [0, 'rgba(98, 184, 106, 0.88)'],
    [0.58, 'rgba(116, 194, 112, 0.56)'],
    [1, 'rgba(116, 194, 112, 0)'],
  ]);

  // Đảo Đền Ngọc Trai Viễn Đông (Vùng 9): cát ngọc trai hồng-kem pastel & rêu ngọc dạ quang!
  radialWash(lc, 59.0 * TILE_HD, 25.0 * TILE_HD, 9.8 * TILE_HD, [
    [0, 'rgba(248, 236, 246, 0.94)'],
    [0.65, 'rgba(246, 228, 234, 0.72)'],
    [1, 'rgba(246, 228, 234, 0)'],
  ]);
  radialWash(lc, 59.0 * TILE_HD, 25.0 * TILE_HD, 5.8 * TILE_HD, [
    [0, 'rgba(110, 202, 166, 0.78)'],
    [0.62, 'rgba(126, 210, 178, 0.46)'],
    [1, 'rgba(126, 210, 178, 0)'],
  ]);

  // Vành Đai Đá Núi Lửa Obsidian Phía Nam (Vùng 10): đá bazan chàm xám sẫm + phớt tro ấm
  radialWash(lc, 39.0 * TILE_HD, 42.5 * TILE_HD, 13.5 * TILE_HD, [
    [0, 'rgba(64, 52, 74, 0.98)'],
    [0.62, 'rgba(84, 68, 92, 0.92)'],
    [0.88, 'rgba(116, 94, 108, 0.62)'],
    [1, 'rgba(116, 94, 108, 0)'],
  ]);
  radialWash(lc, 21.5 * TILE_HD, 38.5 * TILE_HD, 4.0 * TILE_HD, [
    [0, 'rgba(64, 52, 74, 0.92)'],
    [0.7, 'rgba(84, 68, 92, 0.58)'],
    [1, 'rgba(84, 68, 92, 0)'],
  ]);

  // Phủ cọ cát/cỏ/đá tinh chỉnh theo đúng ô sinh thái nền
  for (let ty = 2; ty < h - 2; ty++) {
    for (let tx = 3; tx < w - 3; tx++) {
      if (!isNaturalLandAt(tx, ty)) continue;
      const t = m.ground[ty][tx];
      const cx = (tx + 0.5) * TILE_HD;
      const cy = (ty + 0.5) * TILE_HD;
      if (t === TILE.SAND || t === TILE.SAND2) {
        const isVolc = ty >= 36 && tx >= 19 && tx <= 54;
        const isPearl = tx >= 50 && ty >= 15 && ty <= 35;
        radialWash(lc, cx, cy, 28, [
          [0, isVolc ? 'rgba(118, 98, 106, 0.78)' : isPearl ? 'rgba(250, 238, 244, 0.85)' : 'rgba(248, 228, 182, 0.82)'],
          [0.7, isVolc ? 'rgba(98, 82, 92, 0.38)' : isPearl ? 'rgba(244, 224, 232, 0.40)' : 'rgba(244, 218, 166, 0.36)'],
          [1, 'rgba(244, 218, 166, 0)'],
        ]);
      } else if (t === TILE.ROCK) {
        radialWash(lc, cx, cy, 28, [
          [0, 'rgba(58, 48, 68, 0.92)'],
          [0.7, 'rgba(76, 62, 86, 0.58)'],
          [1, 'rgba(76, 62, 86, 0)'],
        ]);
      }
    }
  }

  // 4C. Chi tiết bề mặt vẽ tay: cánh hoa dâm bụt, vụn vỏ sò pastel, khóm cỏ nhiệt đới & vân đá Obsidian!
  const hibiscusCols = ['#fb7185', '#fb923c', '#fde047', '#fda4af', '#fff1f2'];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isNaturalLandAt(tx, ty)) continue;
      const t = m.ground[ty][tx];
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      const isVolc = ty >= 36 && tx >= 19 && tx <= 54;
      const isPearl = tx >= 50 && ty >= 15 && ty <= 35;

      if (t === TILE.SAND || t === TILE.SAND2) {
        // Gợn gió mềm trên cát biển
        if ((tx + ty) % 2 === 0) {
          lc.strokeStyle = isVolc
            ? 'rgba(64, 52, 70, 0.36)'
            : isPearl
              ? 'rgba(216, 186, 206, 0.38)'
              : 'rgba(216, 176, 112, 0.36)';
          lc.lineWidth = 1.3;
          const sy = by + 9 + rnd() * 14;
          lc.beginPath();
          lc.moveTo(bx + 3, sy);
          lc.quadraticCurveTo(bx + 16, sy - 2.6, bx + 29, sy + 0.6);
          lc.stroke();
        }
        // Vụn vỏ sò nhỏ & hạt cát nắng lấp lánh
        for (let k = 0; k < 4; k++) {
          const sx = bx + 4 + rnd() * 24;
          const sy = by + 4 + rnd() * 24;
          lc.fillStyle = isVolc
            ? k === 0
              ? 'rgba(251, 146, 60, 0.34)'
              : 'rgba(42, 34, 52, 0.45)'
            : k === 0
              ? 'rgba(255, 252, 242, 0.82)'
              : k === 1
                ? 'rgba(252, 204, 214, 0.65)'
                : 'rgba(214, 176, 118, 0.48)';
          lc.beginPath();
          lc.ellipse(sx, sy, k === 1 ? 1.6 : 1.0, k === 1 ? 1.1 : 0.9, rnd() * Math.PI, 0, Math.PI * 2);
          lc.fill();
        }
        // Cánh hoa dâm bụt rụng điểm xuyết mềm mại trên bãi cát nhiệt đới
        if (!isVolc && rnd() < 0.36) {
          const nPet = 1 + Math.floor(rnd() * 2);
          for (let p = 0; p < nPet; p++) {
            const px = bx + 5 + rnd() * 22;
            const py = by + 5 + rnd() * 22;
            lc.save();
            lc.translate(px, py);
            lc.rotate(rnd() * Math.PI);
            lc.fillStyle = hibiscusCols[(tx + ty + p) % hibiscusCols.length];
            lc.beginPath();
            lc.ellipse(0, 0, 2.3, 1.35, 0, 0, Math.PI * 2);
            lc.fill();
            lc.restore();
          }
        }
      } else if (t === TILE.GRASS || t === TILE.GRASS2 || t === TILE.MOSS || t === TILE.FLOWERS || t === TILE.PETALS) {
        // Ngọn cỏ xanh nhiệt đới tươi tắn
        lc.lineWidth = 1.25;
        for (let k = 0; k < 2; k++) {
          const gx = bx + 5 + rnd() * 22;
          const gy = by + 8 + rnd() * 20;
          const lean = (rnd() - 0.5) * 3.0;
          lc.strokeStyle = isPearl
            ? k % 2 === 0
              ? 'rgba(72, 168, 146, 0.66)'
              : 'rgba(167, 243, 208, 0.72)'
            : k % 2 === 0
              ? 'rgba(76, 164, 78, 0.68)'
              : 'rgba(176, 236, 126, 0.74)';
          lc.beginPath();
          lc.moveTo(gx, gy);
          lc.quadraticCurveTo(gx - 0.8, gy - 2.6, gx + lean - 1.5, gy - 4.4);
          lc.moveTo(gx + 1.4, gy + 0.4);
          lc.quadraticCurveTo(gx + 2.2, gy - 2.2, gx + lean + 2.4, gy - 3.8);
          lc.stroke();
        }
        // Hoa dâm bụt nhiệt đới & cánh hoa rực rỡ
        if (t === TILE.FLOWERS) {
          const palette: [string, string][] = isPearl
            ? [
                ['#f5d0fe', '#fde047'],
                ['#a5f3fc', '#fffbeb'],
                ['#fbcfe8', '#f472b6'],
              ]
            : [
                ['#fb7185', '#fde047'],
                ['#fb923c', '#fff7ed'],
                ['#fde047', '#f97316'],
                ['#fff1f2', '#fb7185'],
              ];
          const nFl = 2 + Math.floor(rnd() * 2);
          for (let f = 0; f < nFl; f++) {
            const fx = bx + 6 + rnd() * 20;
            const fy = by + 6 + rnd() * 20;
            const [pet, mid] = palette[(tx + ty + f) % palette.length];
            for (let p = 0; p < 5; p++) {
              const a = (p / 5) * Math.PI * 2;
              lc.fillStyle = pet;
              lc.beginPath();
              lc.arc(fx + Math.cos(a) * 2.0, fy + Math.sin(a) * 1.9, 1.25, 0, Math.PI * 2);
              lc.fill();
            }
            lc.fillStyle = mid;
            lc.beginPath();
            lc.arc(fx, fy, 1.05, 0, Math.PI * 2);
            lc.fill();
          }
        }
        if (t === TILE.PETALS) {
          const cols = isPearl ? ['#f5d0fe', '#e879f9', '#a5f3fc', '#fff1f2'] : hibiscusCols;
          for (let p = 0; p < 5; p++) {
            const px = bx + 4 + rnd() * 24;
            const py = by + 4 + rnd() * 24;
            lc.save();
            lc.translate(px, py);
            lc.rotate(rnd() * Math.PI);
            lc.fillStyle = cols[p % cols.length];
            lc.beginPath();
            lc.ellipse(0, 0, 2.3, 1.3, 0, 0, Math.PI * 2);
            lc.fill();
            lc.restore();
          }
        }
      } else if (t === TILE.ROCK) {
        // Vân đá bazan Obsidian sắc nét & khe khoáng thạch ấm nhẹ (Vùng 10)
        lc.fillStyle = 'rgba(34, 26, 44, 0.36)';
        lc.beginPath();
        lc.ellipse(bx + 15, by + 17, 10 + rnd() * 4, 6 + rnd() * 3, rnd() * 0.8, 0, Math.PI * 2);
        lc.fill();
        lc.strokeStyle = 'rgba(148, 128, 166, 0.30)';
        lc.lineWidth = 1.1;
        lc.beginPath();
        lc.moveTo(bx + 6, by + 11);
        lc.lineTo(bx + 16, by + 8);
        lc.lineTo(bx + 24, by + 14);
        lc.stroke();
        if (rnd() < 0.28) {
          // Khe khoáng nhiệt hồng-cam nhẹ trên đá núi lửa
          lc.strokeStyle = 'rgba(251, 113, 133, 0.42)';
          lc.lineWidth = 1.0;
          lc.beginPath();
          lc.moveTo(bx + 8 + rnd() * 8, by + 18);
          lc.lineTo(bx + 14 + rnd() * 10, by + 23);
          lc.stroke();
        }
      }
    }
  }

  // Cắt gọn mặt đảo theo mặt nạ đường bờ hữu cơ siêu mượt
  const landMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.475, 0.525, v),
    [255, 255, 255],
    w,
    h,
  );
  lc.globalCompositeOperation = 'destination-in';
  lc.drawImage(landMask, 0, 0, W, H);
  lc.globalCompositeOperation = 'source-over';
  c.drawImage(landCv, 0, 0);

  // =========================================================================
  // LỚP 5: NÉT VIỀN BỜ MINH HỌA MÀU NÂU ẤM & VIỀN NẮNG SÁNG BÃI BIỂN
  // =========================================================================
  const rimW = w * 16;
  const rimH = h * 16;
  const rimCv = makeTempCanvas();
  rimCv.width = rimW;
  rimCv.height = rimH;
  const rCtx = rimCv.getContext('2d')!;
  const rImg = rCtx.createImageData(rimW, rimH);
  const rd = rImg.data;
  for (let y = 0; y < rimH; y++) {
    const fy = ((y + 0.5) / rimH) * fh - 0.5;
    for (let x = 0; x < rimW; x++) {
      const fx = ((x + 0.5) / rimW) * fw - 0.5;
      const v = sampleBilinear(landField, fw, fh, fx, fy);
      if (v < 0.42 || v > 0.62) continue;
      const ink = Math.exp(-Math.pow((v - 0.5) / 0.025, 2)) * 0.28;
      const sun = Math.exp(-Math.pow((v - 0.555) / 0.028, 2)) * 0.24;
      const idx = (y * rimW + x) * 4;
      if (ink >= sun) {
        rd[idx] = 94;
        rd[idx + 1] = 58;
        rd[idx + 2] = 36;
        rd[idx + 3] = Math.round(ink * 255);
      } else {
        rd[idx] = 255;
        rd[idx + 1] = 252;
        rd[idx + 2] = 230;
        rd[idx + 3] = Math.round(sun * 255);
      }
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  c.drawImage(rimCv, 0, 0, W, H);

  // =========================================================================
  // LỚP 6: ĐƯỜNG DẠO CÁT SAN HÔ, QUẢNG TRƯỜNG ĐÁ & LA BÀN SAO BIỂN (12.8, 25.0)
  // =========================================================================
  const pathCv = makeTempCanvas();
  pathCv.width = W;
  pathCv.height = H;
  const pc = pathCv.getContext('2d')!;
  pc.fillStyle = '#f2daaa';
  pc.fillRect(0, 0, W, H);

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      if (t !== TILE.PATH && t !== TILE.PLAZA && t !== TILE.STONE && t !== TILE.STONE2) continue;
      if (bridgeMask[ty * w + tx]) continue;
      const isVolc = ty >= 36 && tx >= 19 && tx <= 54;
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      pc.fillStyle = isVolc
        ? 'rgba(84, 72, 96, 0.85)'
        : (tx + ty) % 2 === 0
          ? 'rgba(255, 246, 224, 0.48)'
          : 'rgba(222, 184, 128, 0.26)';
      pc.beginPath();
      pc.ellipse(bx + 16, by + 16, 15, 11, (rnd() - 0.5) * 0.6, 0, Math.PI * 2);
      pc.fill();
      for (let k = 0; k < 2; k++) {
        const px = bx + 5 + rnd() * 22;
        const py = by + 5 + rnd() * 22;
        pc.fillStyle = isVolc ? '#6b5b7a' : k === 0 ? '#fff7e6' : '#f4cad2';
        pc.beginPath();
        pc.ellipse(px, py, 2.1 + rnd() * 1.1, 1.4 + rnd() * 0.8, rnd(), 0, Math.PI * 2);
        pc.fill();
      }
    }
  }
  const pathMask = buildMaskCanvas(
    pathField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return smoothstep(0.42, 0.56, v) * smoothstep(0.50, 0.56, lv);
    },
    [255, 255, 255],
    w,
    h,
  );
  pc.globalCompositeOperation = 'destination-in';
  pc.drawImage(pathMask, 0, 0, W, H);
  pc.globalCompositeOperation = 'source-over';
  c.drawImage(pathCv, 0, 0);

  const pathRimMask = buildMaskCanvas(
    pathField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return Math.exp(-Math.pow((v - 0.48) / 0.045, 2)) * smoothstep(0.52, 0.58, lv) * 0.24;
    },
    [156, 112, 68],
    w,
    h,
  );
  c.drawImage(pathRimMask, 0, 0, W, H);

  // 6B. Phiến đá quảng trường cát vàng / xà cừ / đá bazan núi lửa bo tròn hữu cơ
  const plazaCv = makeTempCanvas();
  plazaCv.width = W;
  plazaCv.height = H;
  const plc = plazaCv.getContext('2d')!;
  plc.fillStyle = '#ecdbb8';
  plc.fillRect(0, 0, W, H);
  // Phủ nền đá xà cừ vùng Đền Ngọc Trai Viễn Đông & nền bazan sẫm vùng Hố Sâu Núi Lửa Phía Nam
  plc.fillStyle = '#e4d4f4';
  plc.fillRect(50 * TILE_HD, 15 * TILE_HD, (w - 50) * TILE_HD, 20 * TILE_HD);
  plc.fillStyle = '#362d42';
  plc.fillRect(19 * TILE_HD, 36 * TILE_HD, 36 * TILE_HD, (h - 36) * TILE_HD);

  const coralStoneColors = ['#fbf2dd', '#f2dfc0', '#f6e7cb', '#ecd4b2', '#faefda'];
  const pearlStoneColors = ['#faf5ff', '#f3e8ff', '#e0f2fe', '#fce7f3', '#f5f3ff'];
  const basaltStoneColors = ['#544762', '#473c54', '#5f506e', '#4d405c', '#584b66'];

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      if (bridgeMask[ty * w + tx]) continue;
      if (t !== TILE.PLAZA && t !== TILE.STONE && t !== TILE.STONE2) continue;
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      const isVolc = ty >= 36 && tx >= 19 && tx <= 54;
      const isPearl = tx >= 50 && ty >= 15 && ty <= 35;
      const palette = isVolc ? basaltStoneColors : isPearl ? pearlStoneColors : coralStoneColors;

      if (isVolc) {
        plc.fillStyle = '#362d42';
        plc.fillRect(bx, by, TILE_HD, TILE_HD);
      } else if (isPearl) {
        plc.fillStyle = '#e4d4f4';
        plc.fillRect(bx, by, TILE_HD, TILE_HD);
      }

      const pavers: [number, number, number, number, number][] = [
        [1.5, 1.5, 13.5, 9.2, 3.8],
        [16.5, 1.5, 14.0, 9.2, 3.8],
        [1.5, 12.2, 9.5, 8.6, 3.4],
        [12.5, 12.0, 12.0, 8.8, 3.8],
        [25.8, 12.2, 5.0, 8.6, 2.4],
        [1.5, 22.2, 14.8, 8.4, 3.6],
        [17.8, 22.2, 12.8, 8.4, 3.6],
      ];
      for (let k = 0; k < pavers.length; k++) {
        const [ox, oy, pw, ph, rr] = pavers[k];
        const col = palette[(tx * 5 + ty * 3 + k) % palette.length];
        plc.fillStyle = isVolc ? 'rgba(24, 18, 34, 0.36)' : isPearl ? 'rgba(147, 112, 188, 0.22)' : 'rgba(168, 134, 96, 0.24)';
        roundRectCorners(plc, bx + ox, by + oy + 0.8, pw, ph, rr, rr, rr, rr);
        plc.fill();

        plc.fillStyle = col;
        plc.strokeStyle = isVolc ? 'rgba(130, 108, 148, 0.45)' : isPearl ? 'rgba(168, 134, 212, 0.52)' : 'rgba(176, 142, 106, 0.52)';
        plc.lineWidth = 0.9;
        roundRectCorners(plc, bx + ox, by + oy, pw, ph, rr, rr, rr, rr);
        plc.fill();
        plc.stroke();

        plc.fillStyle = isVolc ? 'rgba(251, 182, 206, 0.14)' : 'rgba(255, 254, 248, 0.56)';
        roundRectCorners(plc, bx + ox + 1.4, by + oy + 1.0, Math.max(2, pw - 2.8), 2.0, 1.0, 1.0, 1.0, 1.0);
        plc.fill();
      }
    }
  }
  const plazaMask = buildMaskCanvas(
    plazaField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return smoothstep(0.42, 0.56, v) * smoothstep(0.51, 0.57, lv);
    },
    [255, 255, 255],
    w,
    h,
  );
  plc.globalCompositeOperation = 'destination-in';
  plc.drawImage(plazaMask, 0, 0, W, H);
  plc.globalCompositeOperation = 'source-over';
  c.drawImage(plazaCv, 0, 0);

  // 6C. ĐIỂM NHẤN CHÍNH: Đĩa La Bàn Sao Biển chạm khắc tại Quảng Trường Bán Đảo Tây (12.8, 25.0)!
  drawStarfishCompassMedallion(c, 12.8 * TILE_HD, 25.0 * TILE_HD, 46);

  // 6D. Vòng đá xà cừ Đền Ngọc Trai Viễn Đông (60.5, 25.5), vòng lửa Cướp Biển (32.5, 12.5) & Núi Lửa (44.5, 43.5)!
  drawPearlSanctuaryHalo(c, 60.5 * TILE_HD, 25.5 * TILE_HD, 46);
  drawIslandHearthRing(c, 32.5 * TILE_HD, 12.5 * TILE_HD, 32);
  drawVolcanicHearthRing(c, 44.5 * TILE_HD, 43.5 * TILE_HD, 34);

  // =========================================================================
  // LỚP 7: BÓNG NƯỚC CẦU ĐÁ & CẦU GỖ TRE-TUYẾT TÙNG TIKI VÀNG ÓNG + CỌC QUẤN DÂY
  // =========================================================================
  // 7A. Bóng nước dưới gầm Cầu Đá Vòm
  for (const bf of bridgeFootprints) {
    const bx = bf.x0 * TILE_HD;
    const by = bf.y0 * TILE_HD;
    const bw = (bf.x1 - bf.x0 + 1) * TILE_HD;
    const bh = (bf.y1 - bf.y0 + 1) * TILE_HD;
    c.fillStyle = 'rgba(10, 42, 68, 0.22)';
    roundRectCorners(c, bx + 4, by + 8, bw - 4, bh, 12, 12, 12, 12);
    c.fill();
  }

  // 7B. Bóng nước mềm dưới gầm toàn bộ Cầu Gỗ Tiki & Cầu Quan Sát
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const sW = isWaterTile(m.ground[ty + 1]?.[tx]);
      const eW = isWaterTile(m.ground[ty]?.[tx + 1]);
      const wW = isWaterTile(m.ground[ty]?.[tx - 1]);

      if (sW) {
        c.fillStyle = 'rgba(8, 38, 62, 0.26)';
        roundRectCorners(c, px - 2, py + TILE_HD - 2, TILE_HD + 4, 18, 6, 6, 8, 8);
        c.fill();
      }
      if (eW) {
        c.fillStyle = 'rgba(8, 38, 62, 0.18)';
        roundRectCorners(c, px + TILE_HD - 2, py + 2, 10, TILE_HD + 4, 4, 5, 5, 4);
        c.fill();
      }
      if (wW) {
        c.fillStyle = 'rgba(8, 38, 62, 0.16)';
        roundRectCorners(c, px - 7, py + 2, 9, TILE_HD + 4, 5, 4, 4, 5);
        c.fill();
      }
    }
  }

  // 7C. Cọc tre-gỗ tuyết tùng cắm xuống biển + vòng bọt sóng trắng & dầm mặt đứng cầu Tiki
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const sDock = isDockAt(tx, ty + 1);
      const sWater = isWaterTile(m.ground[ty + 1]?.[tx]);

      if (!sDock && sWater) {
        for (const ox of [5.5, 22.5]) {
          const pg = c.createLinearGradient(px + ox, py + TILE_HD, px + ox + 4.4, py + TILE_HD);
          pg.addColorStop(0, '#dfb06d');
          pg.addColorStop(0.55, '#b67d40');
          pg.addColorStop(1, '#7f4f22');
          c.fillStyle = pg;
          c.strokeStyle = '#5c3922';
          c.lineWidth = 1.0;
          roundRectCorners(c, px + ox, py + TILE_HD + 2, 4.4, 12, 1.5, 1.5, 2.0, 2.0);
          c.fill();
          c.stroke();

          // Đai dây mây buộc quanh cọc tre Tiki
          c.fillStyle = '#f5e2ba';
          c.fillRect(px + ox - 0.3, py + TILE_HD + 6.5, 5.0, 1.8);

          // Vòng bọt sóng trắng vỗ quanh chân cọc
          c.strokeStyle = 'rgba(244, 254, 255, 0.84)';
          c.lineWidth = 1.35;
          c.beginPath();
          c.ellipse(px + ox + 2.2, py + TILE_HD + 13.4, 5.4, 1.9, 0, 0, Math.PI * 2);
          c.stroke();
        }

        const fg = c.createLinearGradient(0, py + TILE_HD - 2, 0, py + TILE_HD + 8);
        fg.addColorStop(0, '#ecc07d');
        fg.addColorStop(0.3, '#c88d4b');
        fg.addColorStop(1, '#96602e');
        c.fillStyle = fg;
        c.strokeStyle = '#5c3922';
        c.lineWidth = 1.05;
        roundRectCorners(c, px, py + TILE_HD - 2, TILE_HD, 9.5, 0, 0, 2.5, 2.5);
        c.fill();
        c.stroke();
        c.fillStyle = 'rgba(255, 248, 224, 0.42)';
        c.fillRect(px + 1, py + TILE_HD - 1, TILE_HD - 2, 1.6);
      }
    }
  }

  // 7D. Mặt sàn Cầu Gỗ Tre-Tuyết Tùng Tiki vàng nắng (vân tre mật ong, đai mây & đinh đồng!)
  const cornerBollards: [number, number][] = [];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const nD = isDockAt(tx, ty - 1);
      const sD = isDockAt(tx, ty + 1);
      const wD = isDockAt(tx - 1, ty);
      const eD = isDockAt(tx + 1, ty);

      const nW = isWaterTile(m.ground[ty - 1]?.[tx]);
      const sW = isWaterTile(m.ground[ty + 1]?.[tx]);
      const wW = isWaterTile(m.ground[ty]?.[tx - 1]);
      const eW = isWaterTile(m.ground[ty]?.[tx + 1]);

      const tl = !nD && !wD ? 5.5 : 0;
      const tr = !nD && !eD ? 5.5 : 0;
      const br = !sD && !eD ? 5.5 : 0;
      const bl = !sD && !wD ? 5.5 : 0;

      if (!nD && !wD && (nW || wW)) cornerBollards.push([px + 5.5, py + 5.5]);
      if (!nD && !eD && (nW || eW)) cornerBollards.push([px + TILE_HD - 5.5, py + 5.5]);
      if (!sD && !wD && (sW || wW)) cornerBollards.push([px + 5.5, py + TILE_HD - 5.5]);
      if (!sD && !eD && (sW || eW)) cornerBollards.push([px + TILE_HD - 5.5, py + TILE_HD - 5.5]);

      c.save();
      roundRectCorners(c, px, py, TILE_HD, TILE_HD, tl, tr, br, bl);
      c.clip();

      c.fillStyle = '#a36f38';
      c.fillRect(px, py, TILE_HD, TILE_HD);

      const jointOffsets = [19, 8, 24, 13];
      for (let row = 0; row < 4; row++) {
        const y0 = py + row * 8;
        const warm = (row + tx + ty) % 2 === 0;
        const pg = c.createLinearGradient(0, y0, 0, y0 + 7.4);
        pg.addColorStop(0, warm ? '#f7d598' : '#eec380');
        pg.addColorStop(0.28, warm ? '#e2b16b' : '#d8a35c');
        pg.addColorStop(0.84, warm ? '#cf9752' : '#c58b47');
        pg.addColorStop(1, '#b1783a');

        c.fillStyle = pg;
        roundRectCorners(c, px + 0.3, y0 + 0.35, TILE_HD - 0.6, 7.1, 1.4, 1.4, 1.4, 1.4);
        c.fill();

        c.fillStyle = 'rgba(255, 250, 228, 0.48)';
        c.fillRect(px + 1.2, y0 + 0.9, TILE_HD - 2.4, 1.05);

        // Vân tre-gỗ tuyết tùng ấm áp
        c.strokeStyle = 'rgba(144, 92, 46, 0.22)';
        c.lineWidth = 0.85;
        const waveY = ((tx * 7 + ty * 13 + row * 5) % 5) * 0.22;
        c.beginPath();
        c.moveTo(px + 2, y0 + 3.8 + waveY);
        c.quadraticCurveTo(px + 16, y0 + 4.9 - waveY, px + TILE_HD - 2, y0 + 3.9);
        c.stroke();

        // Khớp đốt tre / nối ván so le + 2 đinh đồng vàng
        const jx = px + ((jointOffsets[row] + (tx * 5 + ty * 3)) % 22) + 5;
        c.strokeStyle = 'rgba(136, 84, 38, 0.48)';
        c.lineWidth = 0.85;
        c.beginPath();
        c.moveTo(jx, y0 + 0.6);
        c.lineTo(jx, y0 + 7.2);
        c.stroke();

        for (const nx of [jx - 2.4, jx + 2.4]) {
          c.fillStyle = '#855328';
          c.beginPath();
          c.arc(nx, y0 + 3.9, 0.85, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = 'rgba(255, 242, 204, 0.68)';
          c.beginPath();
          c.arc(nx - 0.25, y0 + 3.6, 0.32, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Thanh nẹp tre buộc mây dọc mép cầu lộ ra mặt biển
      c.fillStyle = 'rgba(252, 224, 168, 0.56)';
      if (!nD && nW) c.fillRect(px, py, TILE_HD, 2.8);
      if (!sD && sW) c.fillRect(px, py + TILE_HD - 2.8, TILE_HD, 2.8);
      if (!wD && wW) c.fillRect(px, py, 2.8, TILE_HD);
      if (!eD && eW) c.fillRect(px + TILE_HD - 2.8, py, 2.8, TILE_HD);

      c.restore();

      c.strokeStyle = 'rgba(92, 57, 34, 0.56)';
      c.lineWidth = 1.25;
      if (!nD) {
        c.beginPath();
        c.moveTo(px + tl, py + 0.5);
        c.lineTo(px + TILE_HD - tr, py + 0.5);
        c.stroke();
      }
      if (!sD) {
        c.beginPath();
        c.moveTo(px + bl, py + TILE_HD - 0.5);
        c.lineTo(px + TILE_HD - br, py + TILE_HD - 0.5);
        c.stroke();
      }
      if (!wD) {
        c.beginPath();
        c.moveTo(px + 0.5, py + tl);
        c.lineTo(px + 0.5, py + TILE_HD - bl);
        c.stroke();
      }
      if (!eD) {
        c.beginPath();
        c.moveTo(px + TILE_HD - 0.5, py + tr);
        c.lineTo(px + TILE_HD - 0.5, py + TILE_HD - br);
        c.stroke();
      }
    }
  }

  // 7E. Cọc neo tre-gỗ đầu tròn quấn dây thừng hàng hải tại các góc cầu Tiki
  for (const [bx, by] of cornerBollards) {
    c.fillStyle = 'rgba(92, 57, 34, 0.24)';
    c.beginPath();
    c.ellipse(bx + 0.8, by + 2.2, 4.6, 3.3, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#f8ebd0';
    c.lineWidth = 2.2;
    c.beginPath();
    c.arc(bx, by + 0.8, 3.8, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(148, 106, 62, 0.65)';
    c.lineWidth = 0.75;
    c.stroke();
    c.fillStyle = '#efc078';
    c.strokeStyle = '#5c3922';
    c.lineWidth = 0.95;
    c.beginPath();
    c.arc(bx, by, 2.75, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = 'rgba(255, 250, 228, 0.72)';
    c.beginPath();
    c.arc(bx - 0.8, by - 0.8, 0.95, 0, Math.PI * 2);
    c.fill();
  }

  return canvas;
}

// =========================================================================
// BỘ VẼ MÀU NƯỚC SÔNG HOA ĐĂNG 2× HD CHO MAP #3: CỔ TRẤN HOA ĐĂNG VEN SÔNG
// Phong cách Hội An × Spirited Away vẽ tay:
// - 4 vùng sông màu nước hòa sắc mượt: Bến Hoa Đăng Phố Cổ ánh vàng (V11), Rừng Trúc ngọc bích (V12),
//   Đảo Hoa Sen & Cổ Tự Chùa Son hoàng hôn chàm-son (V13) & Sông Ngân Hà Hoa Đăng ánh trăng bạc (V14)
// - Phố cổ đá vàng sa thạch ấm, bờ kè đá cổ uốn cong & Đĩa Hoa Sen Đèn Lồng (24.0, 39.0)
// - Đôi Cầu Gỗ Đỏ sơn son-vàng kim bắc qua sông chữ S, chốt đồng cổ & vòng sóng vàng dịu!
// =========================================================================

/** Xác định bảng màu kè bờ đá 2.5D theo sinh thái tại (tx, ty) trên Cổ Trấn Hoa Đăng (Bố cục Sông Chữ S Song Ngạn) */
function lanternEmbankmentRgbAt(tx: number, ty: number): [number, number, number] {
  // Vùng 14: Bến Liễu Nguyệt Quang Đông Nam — đá phiến rêu bạc mát dịu
  if (tx >= 52 && ty >= 36) return [98, 122, 138];
  // Vùng 13: Đảo Hoa Sen Cổ Trấn & Cổ Tự Chùa Son Bờ Bắc — kè đá son ấm cổ kính
  if ((tx >= 29 && tx <= 57 && ty <= 17) || (tx >= 30 && tx <= 42 && ty >= 21 && ty <= 29)) return [174, 128, 110];
  // Vùng 12: Đồi Rừng Trúc Sương Mù Tây Bắc — bờ đá phủ rêu ngọc bích
  if (tx <= 26 && ty <= 21) return [82, 118, 94];
  // Vùng 11: Kè bờ đá sa thạch vàng Hội An Phố Cổ Bờ Nam
  return [178, 140, 92];
}

/**
 * Vẽ Đĩa Hoa Sen Đèn Lồng chạm khắc bằng đá cổ Hội An tại trung tâm Phố Cổ Bờ Nam (24.0, 39.0)
 */
function drawGoldenLotusMedallion(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);

  // Vòng bóng ấm rất dịu quanh đĩa đá chạm khắc
  c.fillStyle = 'rgba(116, 78, 42, 0.20)';
  c.beginPath();
  c.arc(0, 2.8, radius + 4.4, 0, Math.PI * 2);
  c.fill();

  // Viền đá sa thạch chạm 16 cánh sen tròn ngoài cùng
  const outerRim = radius + 2.4;
  c.fillStyle = '#e6d3ac';
  c.strokeStyle = 'rgba(124, 86, 48, 0.58)';
  c.lineWidth = 1.6;
  c.beginPath();
  const petalsRim = 16;
  for (let i = 0; i < petalsRim; i++) {
    const a0 = (i / petalsRim) * Math.PI * 2;
    const aMid = ((i + 0.5) / petalsRim) * Math.PI * 2;
    const a1 = ((i + 1) / petalsRim) * Math.PI * 2;
    if (i === 0) c.moveTo(Math.cos(a0) * (radius - 1), Math.sin(a0) * (radius - 1));
    c.quadraticCurveTo(
      Math.cos(aMid) * (outerRim + 2.4),
      Math.sin(aMid) * (outerRim + 2.4),
      Math.cos(a1) * (radius - 1),
      Math.sin(a1) * (radius - 1),
    );
  }
  c.closePath();
  c.fill();
  c.stroke();

  // Đĩa đá vàng cổ trấn Hội An
  const stoneG = c.createRadialGradient(-radius * 0.22, -radius * 0.25, radius * 0.1, 0, 0, radius);
  stoneG.addColorStop(0, '#fdf3d8');
  stoneG.addColorStop(0.72, '#ead6ae');
  stoneG.addColorStop(1, '#d3b888');
  c.fillStyle = stoneG;
  c.beginPath();
  c.arc(0, 0, radius * 0.94, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(120, 82, 46, 0.52)';
  c.lineWidth = 1.4;
  c.stroke();

  // 16 đường chia phiến đá cổ vòng ngoài
  c.strokeStyle = 'rgba(136, 98, 60, 0.36)';
  c.lineWidth = 1.0;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    c.beginPath();
    c.moveTo(Math.cos(a) * radius * 0.78, Math.sin(a) * radius * 0.78);
    c.lineTo(Math.cos(a) * radius * 0.94, Math.sin(a) * radius * 0.94);
    c.stroke();
  }

  // Vòng khảm men ngọc bích sông Hội An (#0f766e → #14b8a6)
  const jadeG = c.createRadialGradient(0, 0, radius * 0.56, 0, 0, radius * 0.78);
  jadeG.addColorStop(0, '#2dd4bf');
  jadeG.addColorStop(0.65, '#0f766e');
  jadeG.addColorStop(1, '#115e59');
  c.fillStyle = jadeG;
  c.beginPath();
  c.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(17, 94, 89, 0.62)';
  c.lineWidth = 1.3;
  c.stroke();

  // 16 hạt đồng vàng đèn lồng nạm dọc vòng ngọc bích
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    c.fillStyle = i % 2 === 0 ? '#fde047' : '#fbbf24';
    c.beginPath();
    c.arc(Math.cos(a) * radius * 0.71, Math.sin(a) * radius * 0.71, i % 2 === 0 ? 1.8 : 1.15, 0, Math.PI * 2);
    c.fill();
  }

  // Lòng đá kem-hổ phách bên trong
  const innerG = c.createRadialGradient(-radius * 0.14, -radius * 0.14, 2, 0, 0, radius * 0.63);
  innerG.addColorStop(0, '#fffbeb');
  innerG.addColorStop(0.76, '#f6e7c4');
  innerG.addColorStop(1, '#e4cb9e');
  c.fillStyle = innerG;
  c.beginPath();
  c.arc(0, 0, radius * 0.63, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(154, 108, 60, 0.48)';
  c.lineWidth = 1.1;
  c.stroke();

  // Đóa Hoa Sen 8 cánh ngoài sơn son-cam vàng nổi khối
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    c.save();
    c.rotate(a);
    const pg = c.createLinearGradient(0, -radius * 0.56, 0, -radius * 0.12);
    pg.addColorStop(0, '#f43f5e');
    pg.addColorStop(0.55, '#fb923c');
    pg.addColorStop(1, '#f59e0b');
    c.fillStyle = pg;
    c.beginPath();
    c.moveTo(0, -radius * 0.57);
    c.quadraticCurveTo(radius * 0.16, -radius * 0.34, 0, -radius * 0.12);
    c.quadraticCurveTo(-radius * 0.16, -radius * 0.34, 0, -radius * 0.57);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(124, 45, 28, 0.55)';
    c.lineWidth = 0.95;
    c.stroke();
    c.restore();
  }

  // Đóa Hoa Sen 8 cánh trong vàng kim lấp lánh
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    c.save();
    c.rotate(a);
    const ig = c.createLinearGradient(0, -radius * 0.46, 0, -radius * 0.1);
    ig.addColorStop(0, '#fef08a');
    ig.addColorStop(0.55, '#fbbf24');
    ig.addColorStop(1, '#d97706');
    c.fillStyle = ig;
    c.beginPath();
    c.moveTo(0, -radius * 0.47);
    c.quadraticCurveTo(radius * 0.14, -radius * 0.28, 0, -radius * 0.1);
    c.quadraticCurveTo(-radius * 0.14, -radius * 0.28, 0, -radius * 0.47);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(124, 68, 22, 0.52)';
    c.lineWidth = 0.9;
    c.stroke();
    c.restore();
  }

  // Trái tim Đèn Hoa Đăng vàng rực giữa đài sen
  const coreG = c.createRadialGradient(-2.0, -2.0, 0.8, 0, 0, radius * 0.18);
  coreG.addColorStop(0, '#ffffff');
  coreG.addColorStop(0.38, '#fef08a');
  coreG.addColorStop(0.75, '#f59e0b');
  coreG.addColorStop(1, '#b45309');
  c.fillStyle = coreG;
  c.beginPath();
  c.arc(0, 0, radius * 0.17, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(116, 56, 20, 0.62)';
  c.lineWidth = 1.1;
  c.stroke();

  c.restore();
}

/** Vẽ vòng đá hoa sen sơn son-vàng kim quanh Thủy Cung Cổ Tự (Vùng 13) */
function drawPagodaLotusRing(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);

  radialWash(c, 0, 0, radius * 1.48, [
    [0, 'rgba(245, 158, 11, 0.24)'],
    [0.52, 'rgba(244, 63, 94, 0.16)'],
    [1, 'rgba(244, 63, 94, 0)'],
  ]);

  c.strokeStyle = 'rgba(225, 29, 72, 0.36)';
  c.lineWidth = 2.0;
  c.beginPath();
  c.ellipse(0, 0, radius, radius * 0.78, 0, 0, Math.PI * 2);
  c.stroke();

  c.strokeStyle = 'rgba(245, 158, 11, 0.34)';
  c.lineWidth = 1.1;
  c.beginPath();
  c.ellipse(0, 0, radius * 0.84, radius * 0.65, 0, 0, Math.PI * 2);
  c.stroke();

  const stones = 16;
  for (let i = 0; i < stones; i++) {
    const a = (i / stones) * Math.PI * 2;
    const sx = Math.cos(a) * radius;
    const sy = Math.sin(a) * radius * 0.78;
    c.save();
    c.translate(sx, sy);
    c.rotate(a + Math.PI / 2);
    c.fillStyle = i % 2 === 0 ? '#f6e4d6' : '#ebd0be';
    c.strokeStyle = 'rgba(154, 88, 68, 0.54)';
    c.lineWidth = 1.0;
    roundRectCorners(c, -8.5, -4.6, 17, 9.2, 4, 4, 4, 4);
    c.fill();
    c.stroke();
    c.fillStyle = i % 2 === 0 ? 'rgba(245, 158, 11, 0.58)' : 'rgba(225, 29, 72, 0.48)';
    c.beginPath();
    c.arc(0, 0, 1.55, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  c.restore();
}

/** Vẽ vòng đá bạc ánh trăng & vân ngọc phát sáng tại Động Ngọc Nguyệt Hồ (Vùng 14) */
function drawMoonlitGrottoRing(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);

  radialWash(c, 0, 0, radius * 1.5, [
    [0, 'rgba(165, 180, 252, 0.28)'],
    [0.52, 'rgba(94, 234, 212, 0.18)'],
    [1, 'rgba(94, 234, 212, 0)'],
  ]);

  // Vòng trăng khuyết bạc khắc chìm trên nền đá
  c.strokeStyle = 'rgba(165, 180, 252, 0.44)';
  c.lineWidth = 1.8;
  c.beginPath();
  c.ellipse(0, 0, radius, radius * 0.82, 0, 0, Math.PI * 2);
  c.stroke();

  const count = 14;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const sx = Math.cos(a) * radius;
    const sy = Math.sin(a) * radius * 0.82;
    c.save();
    c.translate(sx, sy);
    c.rotate(a + Math.PI / 2);
    c.fillStyle = i % 2 === 0 ? '#dce8ee' : '#c6dae0';
    c.strokeStyle = 'rgba(104, 128, 154, 0.54)';
    c.lineWidth = 1.05;
    roundRectCorners(c, -8, -4.8, 16, 9.6, 3.8, 3.8, 3.8, 3.8);
    c.fill();
    c.stroke();
    c.fillStyle = i % 2 === 0 ? 'rgba(165, 180, 252, 0.65)' : 'rgba(94, 234, 212, 0.65)';
    c.beginPath();
    c.arc(0, 0, 1.45, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  c.restore();
}

/** Vẽ vòng đá sông rêu xanh quanh lửa trại ấm Đảo Rừng Trúc (Vùng 12) */
function drawBambooHearthRing(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);
  radialWash(c, 0, 0, radius * 1.35, [
    [0, 'rgba(251, 191, 36, 0.20)'],
    [0.6, 'rgba(52, 211, 153, 0.12)'],
    [1, 'rgba(52, 211, 153, 0)'],
  ]);
  const count = 12;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const sx = Math.cos(a) * radius;
    const sy = Math.sin(a) * radius * 0.84;
    c.save();
    c.translate(sx, sy);
    c.rotate(a + Math.PI / 2);
    c.fillStyle = i % 2 === 0 ? '#d2e0d2' : '#bed2c0';
    c.strokeStyle = 'rgba(76, 114, 86, 0.52)';
    c.lineWidth = 1.05;
    roundRectCorners(c, -8.2, -4.8, 16.4, 9.6, 4, 4, 4, 4);
    c.fill();
    c.stroke();
    c.restore();
  }
  c.restore();
}

/**
 * Dựng địa hình 2× HD màu nước Sông Hoa Đăng Hội An × Spirited Away cho Map #3 (`lantern_town`).
 */
function renderLanternTownTerrainCanvas(m: MapData): HTMLCanvasElement {
  const { w, h } = m.info;
  const W = w * TILE_HD;
  const H = h * TILE_HD;
  const rnd = mulberry32(2026991);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = true;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // ---------------- 0. NHẬN DIỆN Ô CẦU ĐÁ VÒM (để dòng sông chảy liền mạch dưới gầm cầu!) ----------------
  const bridgeMask = new Uint8Array(w * h);
  const bridgeFootprints: { x0: number; y0: number; x1: number; y1: number; horiz: boolean }[] = [];
  for (const p of m.props) {
    if (p.tex === 'bridge_stone_v') {
      const bx = Math.floor(p.x / 16);
      const by = Math.floor((p.y - 16) / 16);
      const x0 = Math.max(0, bx - 1);
      const x1 = Math.min(w - 1, bx + 1);
      const y0 = Math.max(0, by - 5);
      const y1 = Math.min(h - 1, by);
      bridgeFootprints.push({ x0, y0, x1, y1, horiz: false });
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) bridgeMask[y * w + x] = 1;
    } else if (p.tex === 'bridge_stone_h') {
      const bx = Math.floor(p.x / 16);
      const by = Math.floor((p.y - 16) / 16);
      const x0 = Math.max(0, bx - 3);
      const x1 = Math.min(w - 1, bx + 3);
      const y0 = Math.max(0, by - 2);
      const y1 = Math.min(h - 1, by);
      bridgeFootprints.push({ x0, y0, x1, y1, horiz: true });
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) bridgeMask[y * w + x] = 1;
    }
  }

  const isDockAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const t = m.ground[y][x];
    return t === TILE.DOCK || t === TILE.DOCK_EDGE;
  };

  const isNaturalLandAt = (x: number, y: number): boolean => {
    // Kẹp tọa độ ra biên bản đồ để đôi vách núi tuyết Tây/Đông và thung lũng Cảng Nam nối dài liền mạch ra ngoài khung hình,
    // còn rìa Bắc (y < 0) vẫn là Biển Băng Cực Bắc mở vô tận (hàng y = 0 là nước)!
    const cx = clamp(x, 0, w - 1);
    const cy = clamp(y, 0, h - 1);
    if (bridgeMask[cy * w + cx]) return false;
    const t = m.ground[cy][cx];
    return !isWaterTile(t) && t !== TILE.DOCK && t !== TILE.DOCK_EDGE;
  };

  // Trường độ cao mịn 4× sub-tile cho kè bờ đá cong hữu cơ, đường đi & quảng trường đá
  const fw = w * SUB;
  const fh = h * SUB;
  const rawLand = new Float32Array(fw * fh);
  const rawPath = new Float32Array(fw * fh);
  const rawPlaza = new Float32Array(fw * fh);

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      const isL = isNaturalLandAt(tx, ty) ? 1 : 0;
      const isBr = bridgeMask[ty * w + tx] === 1;
      const isPlz = !isBr && (t === TILE.PLAZA || t === TILE.STONE || t === TILE.STONE2) ? 1 : 0;
      const isPth = !isBr && (isPlz || t === TILE.PATH) ? 1 : 0;

      for (let sy = 0; sy < SUB; sy++) {
        const row = (ty * SUB + sy) * fw + tx * SUB;
        for (let sx = 0; sx < SUB; sx++) {
          rawLand[row + sx] = isL;
          rawPath[row + sx] = isPth;
          rawPlaza[row + sx] = isPlz;
        }
      }
    }
  }

  const landField = blurField(rawLand, fw, fh, 4, 3);
  for (let y = 0; y < fh; y++) {
    const ty = y / SUB;
    for (let x = 0; x < fw; x++) {
      const idx = y * fw + x;
      const v = landField[idx];
      if (v > 0.08 && v < 0.92) {
        const tx = x / SUB;
        const wob =
          Math.sin(tx * 0.50 + ty * 0.34) * 0.025 +
          Math.cos(tx * 0.28 - ty * 0.54) * 0.020 +
          Math.sin((tx + ty) * 0.90) * 0.010;
        landField[idx] = clamp(v + wob, 0, 1);
      }
    }
  }

  const pathField = blurField(rawPath, fw, fh, 3, 2);
  const plazaField = blurField(rawPlaza, fw, fh, 3, 2);

  // =========================================================================
  // LỚP 1: MÀU NƯỚC ĐẠI KÊNH ĐÀO CHỮ S 4 VÙNG CHỒNG LỚP HUYỀN ẢO!
  // =========================================================================
  const riverGrad = c.createLinearGradient(0, 0, W, 0);
  riverGrad.addColorStop(0, '#0f766e');
  riverGrad.addColorStop(0.35, '#0e7490');
  riverGrad.addColorStop(0.70, '#1e3a6e');
  riverGrad.addColorStop(1, '#1e1b4b');
  c.fillStyle = riverGrad;
  c.fillRect(0, 0, W, H);

  // Vùng 11: Sông Hoa Đăng Phố Cổ (Bờ Nam & Tây) — xanh lam-ngọc ấm phản chiếu ánh đèn lồng
  radialWash(c, 22 * TILE_HD, 29.0 * TILE_HD, 20 * TILE_HD, [
    [0, 'rgba(14, 116, 144, 0.92)'],
    [0.48, 'rgba(15, 118, 110, 0.72)'],
    [0.80, 'rgba(17, 94, 89, 0.28)'],
    [1, 'rgba(17, 94, 89, 0)'],
  ]);
  // Các hồ phản chiếu ánh đèn lồng hổ phách-vàng kim dọc Bờ Nam & Cầu Đỏ Tây!
  for (const [gx, gy, gr, col0, col1] of [
    [25.5, 31.5, 8.8, 'rgba(251, 191, 36, 0.34)', 'rgba(245, 158, 11, 0.14)'],
    [14.0, 29.5, 7.2, 'rgba(251, 191, 36, 0.28)', 'rgba(245, 158, 11, 0.12)'],
    [20.5, 26.0, 6.2, 'rgba(251, 146, 60, 0.24)', 'rgba(251, 191, 36, 0.08)'],
    [45.5, 31.0, 6.8, 'rgba(253, 224, 71, 0.24)', 'rgba(245, 158, 11, 0.08)'],
  ] as const) {
    radialWash(c, gx * TILE_HD, gy * TILE_HD, gr * TILE_HD, [
      [0, col0],
      [0.52, col1],
      [1, 'rgba(245, 158, 11, 0)'],
    ]);
  }

  // Vùng 12: Vịnh Trúc Sương Mù & Eo Trúc Tây Bắc — xanh ngọc bích lục bảo sương mờ (#047857 → #115e59)
  radialWash(c, 19 * TILE_HD, 13 * TILE_HD, 17 * TILE_HD, [
    [0, 'rgba(4, 120, 87, 0.94)'],
    [0.50, 'rgba(17, 94, 89, 0.74)'],
    [0.82, 'rgba(19, 78, 74, 0.36)'],
    [1, 'rgba(19, 78, 74, 0)'],
  ]);
  radialWash(c, 26.5 * TILE_HD, 14.0 * TILE_HD, 9.0 * TILE_HD, [
    [0, 'rgba(52, 211, 153, 0.26)'],
    [0.58, 'rgba(16, 185, 129, 0.12)'],
    [1, 'rgba(16, 185, 129, 0)'],
  ]);

  // Vùng 13: Kênh Sông Quanh Đảo Hoa Sen & Cổ Tự Bờ Bắc — chàm tím hoàng hôn soi bóng chùa son!
  radialWash(c, 38.5 * TILE_HD, 21.5 * TILE_HD, 15.0 * TILE_HD, [
    [0, 'rgba(30, 58, 138, 0.88)'],
    [0.48, 'rgba(49, 46, 129, 0.68)'],
    [0.80, 'rgba(30, 41, 108, 0.30)'],
    [1, 'rgba(30, 41, 108, 0)'],
  ]);
  for (const [bx, by, br, col] of [
    [36.0, 20.0, 6.2, 'rgba(244, 63, 94, 0.24)'],
    [42.0, 17.5, 5.8, 'rgba(245, 158, 11, 0.26)'],
    [31.5, 25.5, 4.8, 'rgba(251, 146, 60, 0.22)'],
    [42.5, 26.5, 5.0, 'rgba(244, 63, 94, 0.20)'],
  ] as const) {
    radialWash(c, bx * TILE_HD, by * TILE_HD, br * TILE_HD, [
      [0, col],
      [0.58, 'rgba(245, 158, 11, 0.08)'],
      [1, 'rgba(245, 158, 11, 0)'],
    ]);
  }

  // Vùng 14: Sông Ngân Hà Hoa Đăng Phía Đông — vịnh đêm ánh trăng bạc hòa đèn hoa đăng rực rỡ!
  radialWash(c, 61.5 * TILE_HD, 26.0 * TILE_HD, 19.5 * TILE_HD, [
    [0, 'rgba(30, 27, 75, 0.94)'],
    [0.48, 'rgba(26, 56, 98, 0.74)'],
    [0.78, 'rgba(15, 118, 110, 0.44)'],
    [1, 'rgba(15, 118, 110, 0)'],
  ]);
  for (const [mx, my, mr, col0, col1] of [
    [59.5, 24.5, 7.0, 'rgba(251, 191, 36, 0.32)', 'rgba(165, 180, 252, 0.16)'],
    [63.5, 32.5, 5.8, 'rgba(165, 180, 252, 0.34)', 'rgba(94, 234, 212, 0.16)'],
    [57.5, 17.5, 5.4, 'rgba(253, 224, 71, 0.26)', 'rgba(94, 234, 212, 0.10)'],
    [65.5, 22.0, 5.2, 'rgba(94, 234, 212, 0.26)', 'rgba(165, 180, 252, 0.12)'],
  ] as const) {
    radialWash(c, mx * TILE_HD, my * TILE_HD, mr * TILE_HD, [
      [0, col0],
      [0.52, col1],
      [1, 'rgba(94, 234, 212, 0)'],
    ]);
  }
  // Vầng phản chiếu trăng rằm & dải ngân hà lấp lánh trên mặt Vịnh Ngân Hà Hoa Đăng (Vùng 14)
  c.save();
  const moonCx = 63.2 * TILE_HD;
  const moonCy = 24.2 * TILE_HD;
  radialWash(c, moonCx, moonCy, 3.8 * TILE_HD, [
    [0, 'rgba(254, 249, 195, 0.28)'],
    [0.45, 'rgba(199, 210, 254, 0.14)'],
    [1, 'rgba(199, 210, 254, 0)'],
  ]);
  for (let row = 0; row < 6; row++) {
    const ry = moonCy - 24 + row * 12;
    const rw = 44 - Math.abs(row - 2.5) * 11;
    c.strokeStyle = row % 2 === 0 ? 'rgba(254, 249, 195, 0.28)' : 'rgba(199, 210, 254, 0.22)';
    c.lineWidth = 2.0 - row * 0.14;
    c.beginPath();
    c.moveTo(moonCx - rw, ry);
    c.quadraticCurveTo(moonCx, ry - 2.2, moonCx + rw, ry);
    c.stroke();
  }
  c.restore();

  // Vệt phản quang vàng ấm & gợn sóng nhỏ ngay bên dưới từng chiếc Đèn Hoa Đăng trôi sông!
  for (const p of m.props) {
    if (p.tex !== 'river_lantern') continue;
    const lx = (p.x / 16) * TILE_HD;
    const ly = ((p.y - 8) / 16) * TILE_HD;
    radialWash(c, lx, ly + 4, 34, [
      [0, 'rgba(253, 224, 71, 0.34)'],
      [0.45, 'rgba(251, 191, 36, 0.16)'],
      [1, 'rgba(245, 158, 11, 0)'],
    ]);
    c.strokeStyle = 'rgba(254, 240, 138, 0.34)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(lx, ly + 8, 12, 3.6, 0, 0, Math.PI * 2);
    c.stroke();
  }

  // Cuội đáy sông, dải rong ngọc bích & ánh sáng nước màu nước tự do
  for (let i = 0; i < 205; i++) {
    const tx = 1.5 + rnd() * (w - 3);
    const ty = 1.5 + rnd() * (h - 3);
    const ix = Math.floor(tx);
    const iy = Math.floor(ty);
    if (!isWaterTile(m.ground[iy]?.[ix])) continue;
    const px = tx * TILE_HD;
    const py = ty * TILE_HD;
    const t = m.ground[iy][ix];

    if (t === TILE.WATER_LOTUS || t === TILE.WATER_DEEP) {
      c.fillStyle = t === TILE.WATER_LOTUS ? 'rgba(6, 78, 59, 0.24)' : 'rgba(18, 22, 64, 0.26)';
      c.beginPath();
      c.ellipse(px, py, 11 + rnd() * 15, 5 + rnd() * 7.5, rnd() * Math.PI, 0, Math.PI * 2);
      c.fill();
    } else if (t === TILE.WATER_MIST) {
      c.strokeStyle = tx >= 51 ? 'rgba(165, 180, 252, 0.22)' : 'rgba(251, 146, 60, 0.20)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(px, py, 8 + rnd() * 14, 4.2 + rnd() * 6.5, rnd() * Math.PI, 0, Math.PI * 2);
      c.stroke();
    } else {
      c.fillStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.16)' : 'rgba(94, 234, 212, 0.15)';
      c.beginPath();
      c.ellipse(px, py, 5 + rnd() * 9, 3 + rnd() * 4.5, rnd() * 0.8, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Gợn sóng phản chiếu ánh đèn lồng & ánh trăng vẽ tay khắp các con kênh
  for (let i = 0; i < 290; i++) {
    const tx = 1.5 + rnd() * (w - 3);
    const ty = 1.5 + rnd() * (h - 3);
    const ix = Math.floor(tx);
    const iy = Math.floor(ty);
    if (!isWaterTile(m.ground[iy]?.[ix])) continue;
    const px = tx * TILE_HD;
    const py = ty * TILE_HD;
    const t = m.ground[iy][ix];
    const span = 13 + rnd() * 22;
    c.strokeStyle =
      t === TILE.WATER_MIST
        ? tx >= 51
          ? 'rgba(224, 231, 255, 0.26)'
          : i % 2 === 0
            ? 'rgba(253, 186, 116, 0.24)'
            : 'rgba(251, 113, 133, 0.20)'
        : t === TILE.WATER_DEEP
          ? 'rgba(165, 226, 245, 0.20)'
          : t === TILE.WATER_LOTUS
            ? 'rgba(167, 243, 208, 0.22)'
            : i % 2 === 0
              ? 'rgba(254, 240, 138, 0.28)'
              : 'rgba(153, 246, 228, 0.22)';
    c.lineWidth = 1.35 + rnd() * 0.75;
    c.beginPath();
    c.moveTo(px - span * 0.5, py);
    c.quadraticCurveTo(px, py - 2.1 - rnd() * 1.3, px + span * 0.5, py);
    c.stroke();
  }

  // =========================================================================
  // LỚP 2: DẢI NƯỚC NÔNG PHẢN QUANG VEN KÈ ĐÁ & VỆT SÓNG MỎNG THANH TAO
  // =========================================================================
  const maskW = w * 8;
  const maskH = h * 8;

  // 2A. Dải nước nông ngọc-vàng dịu tỏa quanh kè đá bờ sông & các đảo
  const outerRiverGlow = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => {
      if (v >= 0.52) return 0;
      return smoothstep(0.08, 0.44, v) * 0.30;
    },
    [138, 230, 218],
    w,
    h,
  );
  c.drawImage(outerRiverGlow, 0, 0, W, H);

  // 2B. Đường gợn nước kem-trắng tinh tế ôm sát chân kè đá cổ
  const riverFoamContour = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => {
      const innerFoam = Math.exp(-Math.pow((v - 0.42) / 0.048, 2)) * 0.48;
      const outerRipple = Math.exp(-Math.pow((v - 0.28) / 0.036, 2)) * 0.18;
      return Math.min(1, innerFoam + outerRipple);
    },
    [244, 248, 238],
    w,
    h,
  );
  c.drawImage(riverFoamContour, 0, 0, W, H);

  // =========================================================================
  // LỚP 3: BÓNG NƯỚC & KÈ BỜ ĐÁ CỔ 2.5D THEO TỪNG KHU VỰC
  // =========================================================================
  const dropShadowMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.42, 0.54, v) * 0.28,
    [10, 32, 48],
    w,
    h,
  );
  c.drawImage(dropShadowMask, 0, 9.5, W, H);

  const bankCv = makeTempCanvas();
  bankCv.width = maskW;
  bankCv.height = maskH;
  const bCtx = bankCv.getContext('2d')!;
  const bImg = bCtx.createImageData(maskW, maskH);
  const bd = bImg.data;
  for (let y = 0; y < maskH; y++) {
    const fy = ((y + 0.5) / maskH) * fh - 0.5;
    const ty = ((y + 0.5) / maskH) * h;
    for (let x = 0; x < maskW; x++) {
      const fx = ((x + 0.5) / maskW) * fw - 0.5;
      const tx = ((x + 0.5) / maskW) * w;
      const v = sampleBilinear(landField, fw, fh, fx, fy);
      const a = smoothstep(0.45, 0.53, v);
      if (a <= 0.004) continue;
      const [r, g, b] = lanternEmbankmentRgbAt(tx, ty);
      const idx = (y * maskW + x) * 4;
      bd[idx] = r;
      bd[idx + 1] = g;
      bd[idx + 2] = b;
      bd[idx + 3] = Math.round(a * 255);
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  c.drawImage(bankCv, 0, 6.0, W, H);

  // =========================================================================
  // LỚP 4: BỀ MẶT PHỐ CỔ SA THẠCH VÀNG, RỪNG TRÚC RÊU XANH, CHÙA SON & ĐỘNG TRĂNG BẠC
  // =========================================================================
  const landCv = makeTempCanvas();
  landCv.width = W;
  landCv.height = H;
  const lc = landCv.getContext('2d')!;
  lc.imageSmoothingEnabled = true;
  lc.lineCap = 'round';
  lc.lineJoin = 'round';

  // 4A. Nền đất vườn cổ trấn ấm áp (#82b470)
  lc.fillStyle = '#82b470';
  lc.fillRect(0, 0, W, H);

  // Loang nắng ấm & bóng lá mềm mại tự nhiên
  for (let i = 0; i < 340; i++) {
    const px = rnd() * W;
    const py = rnd() * H;
    const rx = 24 + rnd() * 54;
    const ry = 16 + rnd() * 34;
    lc.fillStyle =
      i % 3 === 0
        ? 'rgba(176, 214, 132, 0.24)'
        : i % 3 === 1
          ? 'rgba(92, 152, 86, 0.22)'
          : 'rgba(218, 198, 146, 0.20)';
    lc.beginPath();
    lc.ellipse(px, py, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
    lc.fill();
  }

  // 4B. Hòa sắc địa hình 4 vùng Song Ngạn bằng cọ màu nước khổng lồ
  // Phố Cổ Chợ Đêm Bờ Nam (Vùng 11): bờ kè đá sa thạch vàng ấm Hội An dọc suốt bờ Nam
  radialWash(lc, 25 * TILE_HD, 39.5 * TILE_HD, 18.0 * TILE_HD, [
    [0, 'rgba(226, 202, 156, 0.88)'],
    [0.58, 'rgba(214, 192, 148, 0.56)'],
    [0.86, 'rgba(176, 186, 130, 0.22)'],
    [1, 'rgba(176, 186, 130, 0)'],
  ]);
  radialWash(lc, 43 * TILE_HD, 40.0 * TILE_HD, 12.0 * TILE_HD, [
    [0, 'rgba(218, 194, 148, 0.78)'],
    [0.65, 'rgba(164, 184, 122, 0.36)'],
    [1, 'rgba(164, 184, 122, 0)'],
  ]);

  // Đồi Rừng Trúc Sương Mù Tây Bắc (Vùng 12): thảm rêu ngọc trúc xanh mượt mát mắt
  radialWash(lc, 12.5 * TILE_HD, 12.0 * TILE_HD, 12.0 * TILE_HD, [
    [0, 'rgba(84, 158, 104, 0.94)'],
    [0.58, 'rgba(98, 172, 116, 0.72)'],
    [0.86, 'rgba(116, 182, 130, 0.28)'],
    [1, 'rgba(116, 182, 130, 0)'],
  ]);

  // Đảo Hoa Sen Cổ Trấn (36, 25) & Cổ Tự Chùa Son Bờ Bắc (42, 11) (Vùng 13): đá hồng-kem cổ tự & rêu anh đào
  radialWash(lc, 42.5 * TILE_HD, 11.0 * TILE_HD, 12.5 * TILE_HD, [
    [0, 'rgba(232, 204, 186, 0.92)'],
    [0.62, 'rgba(222, 192, 176, 0.72)'],
    [1, 'rgba(222, 192, 176, 0)'],
  ]);
  radialWash(lc, 36.0 * TILE_HD, 25.0 * TILE_HD, 5.5 * TILE_HD, [
    [0, 'rgba(236, 210, 194, 0.90)'],
    [0.65, 'rgba(148, 190, 142, 0.45)'],
    [1, 'rgba(148, 190, 142, 0)'],
  ]);

  // Bến Liễu Nguyệt Quang Đông Nam (Vùng 14): thảm rêu ngọc ánh trăng & đá bạc mát lành
  radialWash(lc, 58.5 * TILE_HD, 42.5 * TILE_HD, 8.8 * TILE_HD, [
    [0, 'rgba(110, 154, 148, 0.96)'],
    [0.58, 'rgba(128, 168, 166, 0.84)'],
    [0.88, 'rgba(154, 182, 188, 0.52)'],
    [1, 'rgba(154, 182, 188, 0)'],
  ]);

  // 4C. Chi tiết bề mặt vẽ tay: cụm cỏ trúc, hoa giấy cổ trấn, cánh anh đào & sương trăng bạc!
  const townFlowerCols: [string, string][] = [
    ['#fbbf24', '#b45309'],
    ['#fb7185', '#fef08a'],
    ['#fde047', '#f59e0b'],
    ['#fff1f2', '#f43f5e'],
  ];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isNaturalLandAt(tx, ty)) continue;
      const t = m.ground[ty][tx];
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      const isMoon = tx >= 52 && ty >= 36;
      const isPagoda = (tx >= 29 && tx <= 57 && ty <= 17) || (tx >= 30 && tx <= 42 && ty >= 21 && ty <= 29);
      const isBamboo = tx <= 26 && ty <= 21;

      if (t === TILE.GRASS || t === TILE.GRASS2 || t === TILE.MOSS || t === TILE.FLOWERS || t === TILE.PETALS) {
        // Cụm cỏ mềm & lá trúc nhỏ
        lc.lineWidth = 1.2;
        for (let k = 0; k < 2; k++) {
          const gx = bx + 5 + rnd() * 22;
          const gy = by + 8 + rnd() * 20;
          const lean = (rnd() - 0.5) * 3.0;
          lc.strokeStyle = isMoon
            ? k % 2 === 0
              ? 'rgba(84, 134, 132, 0.68)'
              : 'rgba(174, 232, 224, 0.72)'
            : isBamboo
              ? k % 2 === 0
                ? 'rgba(54, 128, 76, 0.70)'
                : 'rgba(148, 218, 146, 0.72)'
              : k % 2 === 0
                ? 'rgba(78, 148, 76, 0.66)'
                : 'rgba(176, 220, 128, 0.70)';
          lc.beginPath();
          lc.moveTo(gx, gy);
          lc.quadraticCurveTo(gx - 0.8, gy - 2.6, gx + lean - 1.5, gy - 4.4);
          lc.moveTo(gx + 1.4, gy + 0.4);
          lc.quadraticCurveTo(gx + 2.2, gy - 2.2, gx + lean + 2.4, gy - 3.8);
          lc.stroke();
        }
        // Lá trúc mảnh rụng mềm trên Đảo Rừng Trúc
        if (isBamboo && rnd() < 0.42) {
          lc.save();
          lc.translate(bx + 6 + rnd() * 20, by + 6 + rnd() * 20);
          lc.rotate(rnd() * Math.PI);
          lc.fillStyle = 'rgba(166, 224, 134, 0.55)';
          lc.beginPath();
          lc.ellipse(0, 0, 3.4, 1.0, 0, 0, Math.PI * 2);
          lc.fill();
          lc.restore();
        }
        // Đốm sương trăng bạc & ánh ngọc trên Động Ngọc Trăng Bạc (Vùng 14)
        if (isMoon && rnd() < 0.55) {
          const mx = bx + 5 + rnd() * 22;
          const my = by + 5 + rnd() * 22;
          lc.fillStyle = (tx + ty) % 2 === 0 ? 'rgba(165, 180, 252, 0.34)' : 'rgba(94, 234, 212, 0.34)';
          lc.beginPath();
          lc.arc(mx, my, 2.6, 0, Math.PI * 2);
          lc.fill();
          lc.fillStyle = 'rgba(238, 242, 255, 0.86)';
          lc.beginPath();
          lc.arc(mx, my, 0.95, 0, Math.PI * 2);
          lc.fill();
        }
        if (t === TILE.FLOWERS) {
          const palette: [string, string][] = isPagoda
            ? [
                ['#fda4af', '#fef08a'],
                ['#fff1f2', '#f43f5e'],
                ['#fde047', '#f59e0b'],
              ]
            : townFlowerCols;
          const nFl = 2 + Math.floor(rnd() * 2);
          for (let f = 0; f < nFl; f++) {
            const fx = bx + 6 + rnd() * 20;
            const fy = by + 6 + rnd() * 20;
            const [pet, mid] = palette[(tx + ty + f) % palette.length];
            for (let p = 0; p < 5; p++) {
              const a = (p / 5) * Math.PI * 2;
              lc.fillStyle = pet;
              lc.beginPath();
              lc.arc(fx + Math.cos(a) * 1.9, fy + Math.sin(a) * 1.8, 1.2, 0, Math.PI * 2);
              lc.fill();
            }
            lc.fillStyle = mid;
            lc.beginPath();
            lc.arc(fx, fy, 1.0, 0, Math.PI * 2);
            lc.fill();
          }
        }
        if (t === TILE.PETALS) {
          const cols = ['#fff2f7', '#ffc8dc', '#fda4af', '#ffe4e6'];
          for (let p = 0; p < 5; p++) {
            const px = bx + 4 + rnd() * 24;
            const py = by + 4 + rnd() * 24;
            lc.save();
            lc.translate(px, py);
            lc.rotate(rnd() * Math.PI);
            lc.fillStyle = cols[p % cols.length];
            lc.beginPath();
            lc.ellipse(0, 0, 2.2, 1.25, 0, 0, Math.PI * 2);
            lc.fill();
            lc.restore();
          }
        }
      }
    }
  }

  // Cắt gọn mặt đất theo mặt nạ đường bờ hữu cơ siêu mượt
  const landMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.475, 0.525, v),
    [255, 255, 255],
    w,
    h,
  );
  lc.globalCompositeOperation = 'destination-in';
  lc.drawImage(landMask, 0, 0, W, H);
  lc.globalCompositeOperation = 'source-over';
  c.drawImage(landCv, 0, 0);

  // =========================================================================
  // LỚP 5: NÉT VIỀN KÈ BỜ SÁCH TRANH MÀU NÂU ẤM & VIỀN NẮNG VÀNG MỊN
  // =========================================================================
  const rimW = w * 16;
  const rimH = h * 16;
  const rimCv = makeTempCanvas();
  rimCv.width = rimW;
  rimCv.height = rimH;
  const rCtx = rimCv.getContext('2d')!;
  const rImg = rCtx.createImageData(rimW, rimH);
  const rd = rImg.data;
  for (let y = 0; y < rimH; y++) {
    const fy = ((y + 0.5) / rimH) * fh - 0.5;
    for (let x = 0; x < rimW; x++) {
      const fx = ((x + 0.5) / rimW) * fw - 0.5;
      const v = sampleBilinear(landField, fw, fh, fx, fy);
      if (v < 0.42 || v > 0.62) continue;
      const ink = Math.exp(-Math.pow((v - 0.5) / 0.025, 2)) * 0.30;
      const sun = Math.exp(-Math.pow((v - 0.555) / 0.028, 2)) * 0.22;
      const idx = (y * rimW + x) * 4;
      if (ink >= sun) {
        rd[idx] = 86;
        rd[idx + 1] = 56;
        rd[idx + 2] = 36;
        rd[idx + 3] = Math.round(ink * 255);
      } else {
        rd[idx] = 255;
        rd[idx + 1] = 248;
        rd[idx + 2] = 220;
        rd[idx + 3] = Math.round(sun * 255);
      }
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  c.drawImage(rimCv, 0, 0, W, H);

  // =========================================================================
  // LỚP 6: ĐƯỜNG DẠO ĐÁ CỔ HỘI AN, QUẢNG TRƯỜNG ĐÁ & CÁC VÒNG HOA SEN TRĂNG BẠC
  // =========================================================================
  // 6A. Đường đi lát sỏi sa thạch vàng / đá rêu / đá chùa (phủ sẵn màu nền theo vùng!)
  const pathCv = makeTempCanvas();
  pathCv.width = W;
  pathCv.height = H;
  const pc = pathCv.getContext('2d')!;
  pc.fillStyle = '#dec79b'; // Phố Cổ Bờ Nam: đá sa thạch vàng ấm Hội An
  pc.fillRect(0, 0, W, H);
  pc.fillStyle = '#b8ccb8'; // Vùng 12 Rừng Trúc Tây Bắc: đá rêu ngọc
  pc.fillRect(0, 0, 27 * TILE_HD, 22 * TILE_HD);
  pc.fillStyle = '#e3cab8'; // Vùng 13 Cổ Tự Bờ Bắc & Đảo Hoa Sen: đường đá chùa ấm
  pc.fillRect(29 * TILE_HD, 0, 29 * TILE_HD, 18 * TILE_HD);
  pc.fillRect(30 * TILE_HD, 21 * TILE_HD, 13 * TILE_HD, 9 * TILE_HD);
  pc.fillStyle = '#b4c7ca'; // Vùng 14 Bến Liễu Đông Nam: đá bạc rêu mát
  pc.fillRect(52 * TILE_HD, 36 * TILE_HD, (w - 52) * TILE_HD, (h - 36) * TILE_HD);

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      if (t !== TILE.PATH && t !== TILE.PLAZA && t !== TILE.STONE && t !== TILE.STONE2) continue;
      if (bridgeMask[ty * w + tx]) continue;
      const isBamboo = tx <= 26 && ty <= 21;
      const isPagoda = (tx >= 29 && tx <= 57 && ty <= 17) || (tx >= 30 && tx <= 42 && ty >= 21 && ty <= 29);
      const isMoon = tx >= 52 && ty >= 36;
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      pc.fillStyle = isMoon
        ? 'rgba(202, 222, 228, 0.44)'
        : isBamboo
          ? 'rgba(196, 220, 198, 0.42)'
          : isPagoda
            ? 'rgba(246, 224, 210, 0.46)'
            : (tx + ty) % 2 === 0
              ? 'rgba(248, 234, 200, 0.46)'
              : 'rgba(206, 174, 124, 0.26)';
      pc.beginPath();
      pc.ellipse(bx + 16, by + 16, 15, 11, (rnd() - 0.5) * 0.6, 0, Math.PI * 2);
      pc.fill();
      for (let k = 0; k < 2; k++) {
        const px = bx + 5 + rnd() * 22;
        const py = by + 5 + rnd() * 22;
        pc.fillStyle = isMoon
          ? k === 0
            ? '#dde9ee'
            : '#9fb8c0'
          : isBamboo
            ? k === 0
              ? '#d4e2d5'
              : '#9ab69e'
            : isPagoda
              ? k === 0
                ? '#f7e6da'
                : '#d4b4a2'
              : k === 0
                ? '#f6ebd0'
                : '#cdb284';
        pc.beginPath();
        pc.ellipse(px, py, 2.1 + rnd() * 1.1, 1.4 + rnd() * 0.8, rnd(), 0, Math.PI * 2);
        pc.fill();
      }
    }
  }
  const pathMask = buildMaskCanvas(
    pathField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return smoothstep(0.42, 0.56, v) * smoothstep(0.50, 0.56, lv);
    },
    [255, 255, 255],
    w,
    h,
  );
  pc.globalCompositeOperation = 'destination-in';
  pc.drawImage(pathMask, 0, 0, W, H);
  pc.globalCompositeOperation = 'source-over';
  c.drawImage(pathCv, 0, 0);

  const pathRimMask = buildMaskCanvas(
    pathField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return Math.exp(-Math.pow((v - 0.48) / 0.045, 2)) * smoothstep(0.52, 0.58, lv) * 0.25;
    },
    [134, 98, 62],
    w,
    h,
  );
  c.drawImage(pathRimMask, 0, 0, W, H);

  // 6B. Quảng trường đá cổ Hội An / đá rêu ngọc Rừng Trúc & Nguyệt Hồ / đá Chùa Son
  // Phủ sẵn màu nền chuẩn từng vùng trên plazaCv để TUYỆT ĐỐI không bao giờ lọt góc vuông lệch màu!
  const plazaCv = makeTempCanvas();
  plazaCv.width = W;
  plazaCv.height = H;
  const plc = plazaCv.getContext('2d')!;
  plc.fillStyle = '#d6c39c'; // Phố Cổ Bờ Nam: đá vàng sa thạch ấm
  plc.fillRect(0, 0, W, H);
  plc.fillStyle = '#c2d6c4'; // Vùng 12 Rừng Trúc Tây Bắc: đá rêu ngọc
  plc.fillRect(0, 0, 27 * TILE_HD, 22 * TILE_HD);
  plc.fillStyle = '#e2c8b8'; // Vùng 13 Cổ Tự Bờ Bắc & Đảo Hoa Sen: đá cổ tự ấm
  plc.fillRect(29 * TILE_HD, 0, 29 * TILE_HD, 18 * TILE_HD);
  plc.fillRect(30 * TILE_HD, 21 * TILE_HD, 13 * TILE_HD, 9 * TILE_HD);
  plc.fillStyle = '#c2d6c4'; // Vùng 14 Bến Liễu Đông Nam: đá rêu bạc mát dịu
  plc.fillRect(52 * TILE_HD, 36 * TILE_HD, (w - 52) * TILE_HD, (h - 36) * TILE_HD);

  const oldTownStoneColors = ['#ead9b4', '#e0ca9f', '#f0e2c2', '#d8bf92', '#e7d4ad'];
  const bambooStoneColors = ['#cfdfd0', '#c1d4c4', '#d8e5d7', '#b8ccb9', '#cadbcb'];
  const pagodaStoneColors = ['#f2ddd0', '#e8cfc0', '#f5e5da', '#dfc2b0', '#edd7c8'];
  const moonStoneColors = ['#d2e0e4', '#c3d6dc', '#dde8eb', '#b8cdd4', '#cadce0'];

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      if (bridgeMask[ty * w + tx]) continue;
      if (t !== TILE.PLAZA && t !== TILE.STONE && t !== TILE.STONE2) continue;
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      const isBamboo = tx <= 26 && ty <= 21;
      const isPagoda = (tx >= 29 && tx <= 57 && ty <= 17) || (tx >= 30 && tx <= 42 && ty >= 21 && ty <= 29);
      const isMoon = tx >= 52 && ty >= 36;
      const palette = isMoon
        ? moonStoneColors
        : isPagoda
          ? pagodaStoneColors
          : isBamboo
            ? bambooStoneColors
            : oldTownStoneColors;

      plc.fillStyle = isPagoda ? '#e2c8b8' : isBamboo || isMoon ? '#c2d6c4' : '#d6c39c';
      plc.fillRect(bx, by, TILE_HD, TILE_HD);

      const pavers: [number, number, number, number, number][] = [
        [1.5, 1.5, 13.5, 9.2, 3.8],
        [16.5, 1.5, 14.0, 9.2, 3.8],
        [1.5, 12.2, 9.5, 8.6, 3.4],
        [12.5, 12.0, 12.0, 8.8, 3.8],
        [25.8, 12.2, 5.0, 8.6, 2.4],
        [1.5, 22.2, 14.8, 8.4, 3.6],
        [17.8, 22.2, 12.8, 8.4, 3.6],
      ];
      for (let k = 0; k < pavers.length; k++) {
        const [ox, oy, pw, ph, rr] = pavers[k];
        const col = palette[(tx * 5 + ty * 3 + k) % palette.length];
        plc.fillStyle = isMoon
          ? 'rgba(84, 114, 126, 0.24)'
          : isBamboo
            ? 'rgba(74, 112, 82, 0.24)'
            : isPagoda
              ? 'rgba(148, 96, 76, 0.24)'
              : 'rgba(142, 108, 70, 0.26)';
        roundRectCorners(plc, bx + ox, by + oy + 0.8, pw, ph, rr, rr, rr, rr);
        plc.fill();

        plc.fillStyle = col;
        plc.strokeStyle = isMoon
          ? 'rgba(112, 144, 158, 0.54)'
          : isBamboo
            ? 'rgba(98, 138, 106, 0.54)'
            : isPagoda
              ? 'rgba(164, 114, 94, 0.52)'
              : 'rgba(154, 120, 82, 0.54)';
        plc.lineWidth = 0.9;
        roundRectCorners(plc, bx + ox, by + oy, pw, ph, rr, rr, rr, rr);
        plc.fill();
        plc.stroke();

        plc.fillStyle = isMoon ? 'rgba(238, 246, 255, 0.52)' : 'rgba(255, 252, 238, 0.48)';
        roundRectCorners(plc, bx + ox + 1.4, by + oy + 1.0, Math.max(2, pw - 2.8), 2.0, 1.0, 1.0, 1.0, 1.0);
        plc.fill();
      }
      // Khóm rêu xanh dịu len giữa kẽ phiến đá cổ Rừng Trúc & Động Ngọc
      if (isBamboo || isMoon || t === TILE.STONE2) {
        plc.fillStyle = isMoon ? 'rgba(94, 212, 192, 0.58)' : 'rgba(96, 174, 106, 0.68)';
        plc.beginPath();
        plc.ellipse(bx + 15.5, by + 11.2, 2.5, 1.25, 0, 0, Math.PI * 2);
        plc.fill();
        plc.fillStyle = isMoon ? 'rgba(196, 242, 236, 0.72)' : 'rgba(156, 216, 138, 0.72)';
        plc.beginPath();
        plc.arc(bx + 15.0, by + 10.9, 0.9, 0, Math.PI * 2);
        plc.fill();
      }
    }
  }
  const plazaMask = buildMaskCanvas(
    plazaField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return smoothstep(0.42, 0.56, v) * smoothstep(0.51, 0.57, lv);
    },
    [255, 255, 255],
    w,
    h,
  );
  plc.globalCompositeOperation = 'destination-in';
  plc.drawImage(plazaMask, 0, 0, W, H);
  plc.globalCompositeOperation = 'source-over';
  c.drawImage(plazaCv, 0, 0);

  // 6C. ĐIỂM NHẤN CHÍNH: Đĩa Hoa Sen Đèn Lồng chạm khắc tại Phố Đi Bộ Bờ Nam (24.0, 39.0)!
  drawGoldenLotusMedallion(c, 24.0 * TILE_HD, 39.0 * TILE_HD, 48);

  // 6D. Vòng Hoa Sen Đảo Giữa Sông (36.5, 25.5), Cổ Tự Bờ Bắc (42.0, 12.0), Bến Liễu Đông Nam (58.5, 42.5) & Rừng Trúc (10.5, 16.5)!
  drawPagodaLotusRing(c, 36.5 * TILE_HD, 25.5 * TILE_HD, 40);
  drawPagodaLotusRing(c, 42.0 * TILE_HD, 12.0 * TILE_HD, 44);
  drawMoonlitGrottoRing(c, 58.5 * TILE_HD, 42.5 * TILE_HD, 36);
  drawBambooHearthRing(c, 10.5 * TILE_HD, 16.5 * TILE_HD, 30);

  // =========================================================================
  // LỚP 7: BÓNG NƯỚC CẦU ĐÁ VÒM & BẾN GỖ GỤ SƠN SON-TUYẾT TÙNG CỔ TRẤN
  // =========================================================================
  // 7A. Bóng nước mềm dưới gầm 3 cây Cầu Đá Vòm
  for (const bf of bridgeFootprints) {
    const bx = bf.x0 * TILE_HD;
    const by = bf.y0 * TILE_HD;
    const bw = (bf.x1 - bf.x0 + 1) * TILE_HD;
    const bh = (bf.y1 - bf.y0 + 1) * TILE_HD;
    c.fillStyle = 'rgba(10, 34, 54, 0.24)';
    roundRectCorners(c, bx + 4, by + 8, bw - 4, bh, 12, 12, 12, 12);
    c.fill();
  }

  // 7B. Bóng nước mềm dưới gầm toàn bộ Đại Bến Hoa Đăng & các bến sông
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const sW = isWaterTile(m.ground[ty + 1]?.[tx]);
      const eW = isWaterTile(m.ground[ty]?.[tx + 1]);
      const wW = isWaterTile(m.ground[ty]?.[tx - 1]);

      if (sW) {
        c.fillStyle = 'rgba(8, 30, 48, 0.30)';
        roundRectCorners(c, px - 2, py + TILE_HD - 2, TILE_HD + 4, 18, 6, 6, 8, 8);
        c.fill();
      }
      if (eW) {
        c.fillStyle = 'rgba(8, 30, 48, 0.20)';
        roundRectCorners(c, px + TILE_HD - 2, py + 2, 10, TILE_HD + 4, 4, 5, 5, 4);
        c.fill();
      }
      if (wW) {
        c.fillStyle = 'rgba(8, 30, 48, 0.18)';
        roundRectCorners(c, px - 7, py + 2, 9, TILE_HD + 4, 5, 4, 4, 5);
        c.fill();
      }
    }
  }

  // 7C. Cọc gỗ gụ sơn mài nẹp đồng cắm xuống lòng sông + vòng sóng ánh vàng & dầm mặt đứng bến gỗ
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const sDock = isDockAt(tx, ty + 1);
      const sWater = isWaterTile(m.ground[ty + 1]?.[tx]);

      if (!sDock && sWater) {
        for (const ox of [5.5, 22.5]) {
          const pg = c.createLinearGradient(px + ox, py + TILE_HD, px + ox + 4.4, py + TILE_HD);
          pg.addColorStop(0, '#9c4c34');
          pg.addColorStop(0.55, '#763422');
          pg.addColorStop(1, '#4f1f14');
          c.fillStyle = pg;
          c.strokeStyle = '#3d1910';
          c.lineWidth = 1.0;
          roundRectCorners(c, px + ox, py + TILE_HD + 2, 4.4, 12, 1.5, 1.5, 2.0, 2.0);
          c.fill();
          c.stroke();

          // Đai đồng cổ ôm quanh chân cọc gỗ gụ
          c.fillStyle = '#e5b869';
          c.fillRect(px + ox - 0.3, py + TILE_HD + 6.5, 5.0, 1.7);

          // Vòng sóng kem-vàng dịu vỗ quanh chân cọc
          c.strokeStyle = 'rgba(254, 243, 199, 0.72)';
          c.lineWidth = 1.3;
          c.beginPath();
          c.ellipse(px + ox + 2.2, py + TILE_HD + 13.4, 5.4, 1.85, 0, 0, Math.PI * 2);
          c.stroke();
        }

        const fg = c.createLinearGradient(0, py + TILE_HD - 2, 0, py + TILE_HD + 8);
        fg.addColorStop(0, '#b2563c');
        fg.addColorStop(0.32, '#8b3b27');
        fg.addColorStop(1, '#5d2316');
        c.fillStyle = fg;
        c.strokeStyle = '#3d1910';
        c.lineWidth = 1.05;
        roundRectCorners(c, px, py + TILE_HD - 2, TILE_HD, 9.5, 0, 0, 2.5, 2.5);
        c.fill();
        c.stroke();
        c.fillStyle = 'rgba(253, 224, 168, 0.34)';
        c.fillRect(px + 1, py + TILE_HD - 1, TILE_HD - 2, 1.5);
      }
    }
  }

  // 7D. Mặt sàn bến gỗ gụ sơn son-tuyết tùng trầm ấm (vân gỗ sơn mài, viền son & chốt đồng vàng cổ!)
  const cornerBollards: [number, number][] = [];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const nD = isDockAt(tx, ty - 1);
      const sD = isDockAt(tx, ty + 1);
      const wD = isDockAt(tx - 1, ty);
      const eD = isDockAt(tx + 1, ty);

      const nW = isWaterTile(m.ground[ty - 1]?.[tx]);
      const sW = isWaterTile(m.ground[ty + 1]?.[tx]);
      const wW = isWaterTile(m.ground[ty]?.[tx - 1]);
      const eW = isWaterTile(m.ground[ty]?.[tx + 1]);

      const tl = !nD && !wD ? 5.5 : 0;
      const tr = !nD && !eD ? 5.5 : 0;
      const br = !sD && !eD ? 5.5 : 0;
      const bl = !sD && !wD ? 5.5 : 0;

      if (!nD && !wD && (nW || wW)) cornerBollards.push([px + 5.5, py + 5.5]);
      if (!nD && !eD && (nW || eW)) cornerBollards.push([px + TILE_HD - 5.5, py + 5.5]);
      if (!sD && !wD && (sW || wW)) cornerBollards.push([px + 5.5, py + TILE_HD - 5.5]);
      if (!sD && !eD && (sW || eW)) cornerBollards.push([px + TILE_HD - 5.5, py + TILE_HD - 5.5]);

      c.save();
      roundRectCorners(c, px, py, TILE_HD, TILE_HD, tl, tr, br, bl);
      c.clip();

      // Khe ván sơn mài sẫm
      c.fillStyle = '#5c2418';
      c.fillRect(px, py, TILE_HD, TILE_HD);

      const jointOffsets = [19, 8, 24, 13];
      for (let row = 0; row < 4; row++) {
        const y0 = py + row * 8;
        const warm = (row + tx + ty) % 2 === 0;
        const pg = c.createLinearGradient(0, y0, 0, y0 + 7.4);
        pg.addColorStop(0, warm ? '#c77452' : '#bc6747');
        pg.addColorStop(0.28, warm ? '#a65338' : '#9b4a31');
        pg.addColorStop(0.84, warm ? '#8c402a' : '#813824');
        pg.addColorStop(1, '#6b2c1c');

        c.fillStyle = pg;
        roundRectCorners(c, px + 0.3, y0 + 0.35, TILE_HD - 0.6, 7.1, 1.35, 1.35, 1.35, 1.35);
        c.fill();

        // Ánh bóng dầu sơn mài ấm dọc mép trên thanh gỗ gụ
        c.fillStyle = 'rgba(254, 232, 196, 0.36)';
        c.fillRect(px + 1.2, y0 + 0.9, TILE_HD - 2.4, 1.05);

        // Đường vân gỗ gụ-tuyết tùng mềm mại
        c.strokeStyle = 'rgba(84, 30, 18, 0.26)';
        c.lineWidth = 0.85;
        const waveY = ((tx * 7 + ty * 13 + row * 5) % 5) * 0.22;
        c.beginPath();
        c.moveTo(px + 2, y0 + 3.8 + waveY);
        c.quadraticCurveTo(px + 16, y0 + 4.9 - waveY, px + TILE_HD - 2, y0 + 3.9);
        c.stroke();

        // Khớp nối ván so le + 2 chốt đinh đồng vàng cổ
        const jx = px + ((jointOffsets[row] + (tx * 5 + ty * 3)) % 22) + 5;
        c.strokeStyle = 'rgba(72, 24, 16, 0.52)';
        c.lineWidth = 0.85;
        c.beginPath();
        c.moveTo(jx, y0 + 0.6);
        c.lineTo(jx, y0 + 7.2);
        c.stroke();

        for (const nx of [jx - 2.4, jx + 2.4]) {
          c.fillStyle = '#c8943e';
          c.beginPath();
          c.arc(nx, y0 + 3.9, 0.9, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = 'rgba(255, 246, 206, 0.76)';
          c.beginPath();
          c.arc(nx - 0.25, y0 + 3.6, 0.35, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Lan can gỗ sơn son đỏ chu sa & trụ chỏm đồng vàng dọc Đôi Cầu Gỗ Đỏ (Cầu Tây x:19..21, Cầu Đông x:50..52, Cầu Đảo Sen x:35..37)
      const onRedBridgeSpan =
        (tx >= 19 && tx <= 21 && ty >= 19 && ty <= 34) ||
        (tx >= 50 && tx <= 52 && ty >= 16 && ty <= 34) ||
        (tx >= 35 && tx <= 37 && ty >= 29 && ty <= 34);
      if (onRedBridgeSpan) {
        if (!wD && wW) {
          c.fillStyle = '#c8332b';
          c.fillRect(px + 0.5, py, 3.6, TILE_HD);
          c.fillStyle = 'rgba(254, 226, 178, 0.55)';
          c.fillRect(px + 1.2, py, 1.0, TILE_HD);
          if (ty % 2 === 0) {
            c.fillStyle = '#f5c24c';
            c.strokeStyle = '#5c1f16';
            c.lineWidth = 0.85;
            c.beginPath();
            c.arc(px + 2.4, py + TILE_HD * 0.5, 2.3, 0, Math.PI * 2);
            c.fill();
            c.stroke();
          }
        }
        if (!eD && eW) {
          c.fillStyle = '#c8332b';
          c.fillRect(px + TILE_HD - 4.1, py, 3.6, TILE_HD);
          c.fillStyle = 'rgba(254, 226, 178, 0.55)';
          c.fillRect(px + TILE_HD - 2.3, py, 1.0, TILE_HD);
          if (ty % 2 === 0) {
            c.fillStyle = '#f5c24c';
            c.strokeStyle = '#5c1f16';
            c.lineWidth = 0.85;
            c.beginPath();
            c.arc(px + TILE_HD - 2.4, py + TILE_HD * 0.5, 2.3, 0, Math.PI * 2);
            c.fill();
            c.stroke();
          }
        }
      } else {
        // Nẹp viền sơn son-vàng ấm dọc mép bến tiếp giáp mặt sông
        c.fillStyle = 'rgba(224, 128, 86, 0.52)';
        if (!nD && nW) c.fillRect(px, py, TILE_HD, 2.8);
        if (!sD && sW) c.fillRect(px, py + TILE_HD - 2.8, TILE_HD, 2.8);
        if (!wD && wW) c.fillRect(px, py, 2.8, TILE_HD);
        if (!eD && eW) c.fillRect(px + TILE_HD - 2.8, py, 2.8, TILE_HD);
      }

      c.restore();

      c.strokeStyle = 'rgba(62, 24, 16, 0.62)';
      c.lineWidth = 1.25;
      if (!nD) {
        c.beginPath();
        c.moveTo(px + tl, py + 0.5);
        c.lineTo(px + TILE_HD - tr, py + 0.5);
        c.stroke();
      }
      if (!sD) {
        c.beginPath();
        c.moveTo(px + bl, py + TILE_HD - 0.5);
        c.lineTo(px + TILE_HD - br, py + TILE_HD - 0.5);
        c.stroke();
      }
      if (!wD) {
        c.beginPath();
        c.moveTo(px + 0.5, py + tl);
        c.lineTo(px + 0.5, py + TILE_HD - bl);
        c.stroke();
      }
      if (!eD) {
        c.beginPath();
        c.moveTo(px + TILE_HD - 0.5, py + tr);
        c.lineTo(px + TILE_HD - 0.5, py + TILE_HD - br);
        c.stroke();
      }
    }
  }

  // 7E. Trụ neo gỗ gụ sơn son bịt chỏm đồng vàng quấn dây thừng lụa tại các góc mũi bến
  for (const [bx, by] of cornerBollards) {
    c.fillStyle = 'rgba(54, 20, 14, 0.30)';
    c.beginPath();
    c.ellipse(bx + 0.8, by + 2.2, 4.6, 3.3, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#f5e4c2';
    c.lineWidth = 2.1;
    c.beginPath();
    c.arc(bx, by + 0.8, 3.8, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(128, 86, 48, 0.65)';
    c.lineWidth = 0.75;
    c.stroke();
    c.fillStyle = '#e5b254';
    c.strokeStyle = '#4a1f14';
    c.lineWidth = 0.95;
    c.beginPath();
    c.arc(bx, by, 2.8, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = 'rgba(255, 250, 224, 0.82)';
    c.beginPath();
    c.arc(bx - 0.8, by - 0.8, 0.95, 0, Math.PI * 2);
    c.fill();
  }

  return canvas;
}

// =========================================================================
// BỘ VẼ MÀU NƯỚC VỊNH BĂNG CỰC QUANG & SUỐI NÓNG ONSEN 2× HD CHO MAP #4:
// VỊNH CỰC QUANG BẮC CỰC (`aurora_fjord`)
// - Mặt vịnh băng đêm Bắc Cực (#0b2e4d → #164e63 → #1e1b4b) phản chiếu dải Bắc Cực Quang
//   lục bảo (#34d399), xanh băng (#38bdf8) & tím tinh vân (#a78bfa) uốn lượn mềm mại!
// - Đầm nhiệt suối nóng Onsen ngọc bích-hổ phách bốc khói ấm quanh Vùng 17
// - Các đảo tuyết nắng sáng mát lành, gờ băng xanh ngọc, bọt sóng sương giá 2 lớp,
//   đá phiến tuyết đồng bộ từng vùng (0 góc vuông lệch màu!) & La Bàn Hoa Tuyết Bắc Âu (36.0, 40.5)
// - Bến gỗ tuyết tùng Bắc Âu phủ tuyết trắng mịn & trụ neo dây thừng đóng băng!
// =========================================================================

/** Xác định bảng màu gờ bờ 2.5D theo sinh thái tại (tx, ty) trên Vịnh Cực Quang Bắc Cực (Hẻm Vịnh Chữ V) */
function auroraEmbankmentRgbAt(tx: number, ty: number): [number, number, number] {
  // Vùng 18: Vòm Sông Băng Cực Bắc — đá băng pha lê chàm lạnh
  if (ty <= 16 && tx >= 14 && tx <= 58) return [104, 140, 186];
  // Vùng 17: Đảo Suối Nóng Onsen Tuyết Trung Đông — đá khoáng bazan ấm phủ rêu
  if (tx >= 45 && tx <= 60 && ty >= 18 && ty <= 32) return [148, 134, 118];
  // Vùng 16: Mỏm Rồng Viking & Vách Tây — đá hoa cương Bắc Âu & băng xanh
  if (tx <= 24 && ty >= 15 && ty <= 35) return [114, 152, 184];
  // Vùng 15: Bờ sông băng xanh ngọc Làng Cảng Nam & Đôi Dãy Núi Tuyết
  return [146, 190, 222];
}

/** Vẽ một dải phản chiếu Bắc Cực Quang màu nước uốn lượn mềm mại trên mặt vịnh băng */
function drawAuroraWaterRibbon(
  c: Ctx,
  pts: [number, number][],
  outerCol: string,
  midCol: string,
  coreCol: string,
  widthScale = 1,
) {
  if (pts.length < 3) return;
  const traceCurve = () => {
    c.beginPath();
    c.moveTo(pts[0][0] * TILE_HD, pts[0][1] * TILE_HD);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = ((pts[i][0] + pts[i + 1][0]) * 0.5) * TILE_HD;
      const my = ((pts[i][1] + pts[i + 1][1]) * 0.5) * TILE_HD;
      c.quadraticCurveTo(pts[i][0] * TILE_HD, pts[i][1] * TILE_HD, mx, my);
    }
    const last = pts[pts.length - 1];
    c.lineTo(last[0] * TILE_HD, last[1] * TILE_HD);
  };

  c.save();
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // Lớp khuếch tán cực quang ngoài cùng siêu mịn
  c.strokeStyle = outerCol;
  c.lineWidth = 104 * widthScale;
  traceCurve();
  c.stroke();

  // Lớp ánh băng trung gian
  c.strokeStyle = midCol;
  c.lineWidth = 54 * widthScale;
  traceCurve();
  c.stroke();

  // Lõi dải lụa cực quang phản chiếu sáng lấp lánh
  c.strokeStyle = coreCol;
  c.lineWidth = 18 * widthScale;
  traceCurve();
  c.stroke();

  // Những vệt gợn phản chiếu ngang mảnh tan nhẹ theo mặt nước dọc theo thân dải cực quang
  c.strokeStyle = coreCol;
  c.lineWidth = 2.0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const steps = 6;
    for (let s = 1; s < steps; s++) {
      const k = s / steps;
      const px = (x0 + (x1 - x0) * k) * TILE_HD;
      const py = (y0 + (y1 - y0) * k) * TILE_HD;
      const rippleW = (24 + ((i * 7 + s * 11) % 24)) * widthScale;
      const dy = (((i + s) % 3) - 1) * 14 * widthScale;
      c.beginPath();
      c.moveTo(px - rippleW * 0.5, py + dy);
      c.quadraticCurveTo(px, py + dy - 2.6, px + rippleW * 0.5, py + dy);
      c.stroke();
    }
  }
  c.restore();
}

/**
 * Vẽ Đĩa La Bàn Hoa Tuyết Bắc Âu chạm khắc trên nền đá phiến lạnh tại Quảng Trường Cảng Nam (36.0, 40.5)
 */
function drawNordicSnowflakeCompassMedallion(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);

  // Vòng bóng băng dịu quanh viền đĩa đá phiến
  c.fillStyle = 'rgba(30, 64, 104, 0.18)';
  c.beginPath();
  c.arc(0, 2.8, radius + 4.4, 0, Math.PI * 2);
  c.fill();

  // Đĩa đá phiến tuyết Bắc Âu vòng ngoài
  const outerG = c.createRadialGradient(-radius * 0.25, -radius * 0.25, radius * 0.1, 0, 0, radius);
  outerG.addColorStop(0, '#f4f9fe');
  outerG.addColorStop(0.74, '#d9e8f5');
  outerG.addColorStop(1, '#b6cfe4');
  c.fillStyle = outerG;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(72, 108, 146, 0.56)';
  c.lineWidth = 1.9;
  c.stroke();

  // 16 nét khắc cổ ngữ chia phiến đá quanh viền ngoài
  c.strokeStyle = 'rgba(86, 124, 162, 0.40)';
  c.lineWidth = 1.05;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    c.beginPath();
    c.moveTo(Math.cos(a) * (radius * 0.77), Math.sin(a) * (radius * 0.77));
    c.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    c.stroke();
  }

  // Vòng khảm Bắc Cực Quang chuyển sắc xanh ngọc - băng thanh - lam sapphire
  const auroraRingG = c.createLinearGradient(-radius * 0.78, -radius * 0.6, radius * 0.78, radius * 0.6);
  auroraRingG.addColorStop(0, '#34d399');
  auroraRingG.addColorStop(0.45, '#38bdf8');
  auroraRingG.addColorStop(0.78, '#6366f1');
  auroraRingG.addColorStop(1, '#a78bfa');
  c.fillStyle = auroraRingG;
  c.beginPath();
  c.arc(0, 0, radius * 0.77, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(30, 74, 118, 0.56)';
  c.lineWidth = 1.3;
  c.stroke();

  // 16 chấm sao băng bạc & vàng nhạt nạm quanh vòng cực quang
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    c.fillStyle = i % 2 === 0 ? '#f0fdf4' : '#bae6fd';
    c.beginPath();
    c.arc(Math.cos(a) * radius * 0.70, Math.sin(a) * radius * 0.70, i % 2 === 0 ? 1.85 : 1.15, 0, Math.PI * 2);
    c.fill();
  }

  // Lòng đá cẩm thạch tuyết trắng bên trong
  const innerG = c.createRadialGradient(-radius * 0.16, -radius * 0.16, 2, 0, 0, radius * 0.63);
  innerG.addColorStop(0, '#ffffff');
  innerG.addColorStop(0.72, '#ebf4fc');
  innerG.addColorStop(1, '#cce0f2');
  c.fillStyle = innerG;
  c.beginPath();
  c.arc(0, 0, radius * 0.63, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(84, 128, 168, 0.48)';
  c.lineWidth = 1.15;
  c.stroke();

  // Hoa Tuyết Bắc Âu 6 cánh pha lê khắc chìm sắc nét
  c.strokeStyle = 'rgba(56, 189, 248, 0.72)';
  c.lineWidth = 1.65;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
    c.save();
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(0, -radius * 0.54);
    // Nhánh hoa tuyết đôi
    c.moveTo(0, -radius * 0.30);
    c.lineTo(radius * 0.11, -radius * 0.40);
    c.moveTo(0, -radius * 0.30);
    c.lineTo(-radius * 0.11, -radius * 0.40);
    c.moveTo(0, -radius * 0.44);
    c.lineTo(radius * 0.08, -radius * 0.51);
    c.moveTo(0, -radius * 0.44);
    c.lineTo(-radius * 0.08, -radius * 0.51);
    c.stroke();
    c.restore();
  }

  // 4 mũi kim phụ (Đông Bắc - Đông Nam - Tây Nam - Tây Bắc) ánh bạc-băng thanh
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    c.save();
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, -radius * 0.50);
    c.lineTo(radius * 0.10, 0);
    c.lineTo(-radius * 0.10, 0);
    c.closePath();
    c.fillStyle = '#93c5fd';
    c.fill();
    c.strokeStyle = 'rgba(48, 86, 134, 0.46)';
    c.lineWidth = 0.85;
    c.stroke();
    c.restore();
  }

  // 4 mũi kim chính La Bàn Bắc Âu (mũi Bắc ánh ngọc lục bảo cực quang, 3 mũi còn lại ánh vàng Bắc Âu)
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    c.save();
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, -radius * 0.68);
    c.lineTo(radius * 0.14, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fillStyle = i === 0 ? '#34d399' : '#fde68a';
    c.fill();

    c.beginPath();
    c.moveTo(0, -radius * 0.68);
    c.lineTo(-radius * 0.14, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fillStyle = i === 0 ? '#059669' : '#d97706';
    c.fill();

    c.beginPath();
    c.moveTo(0, -radius * 0.68);
    c.lineTo(radius * 0.14, 0);
    c.lineTo(0, radius * 0.14);
    c.lineTo(-radius * 0.14, 0);
    c.closePath();
    c.strokeStyle = 'rgba(30, 58, 92, 0.52)';
    c.lineWidth = 0.95;
    c.stroke();
    c.restore();
  }

  // Tâm Tinh Thể Cực Quang lấp lánh
  const coreG = c.createRadialGradient(-2.0, -2.0, 0.8, 0, 0, radius * 0.19);
  coreG.addColorStop(0, '#ffffff');
  coreG.addColorStop(0.38, '#a7f3d0');
  coreG.addColorStop(0.72, '#38bdf8');
  coreG.addColorStop(1, '#4f46e5');
  c.fillStyle = coreG;
  c.beginPath();
  c.arc(0, 0, radius * 0.18, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(30, 58, 96, 0.62)';
  c.lineWidth = 1.1;
  c.stroke();

  c.restore();
}

/** Vẽ vòng đá khoáng Suối Nóng Onsen bốc hơi ấm áp tại Đảo Suối Nóng (55.5, 24.5) */
function drawOnsenStoneRing(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);

  // Vầng hơi nước khoáng ngọc bích - hổ phách lan tỏa ấm áp
  radialWash(c, 0, 0, radius * 1.56, [
    [0, 'rgba(45, 212, 191, 0.30)'],
    [0.52, 'rgba(251, 146, 60, 0.18)'],
    [1, 'rgba(45, 212, 191, 0)'],
  ]);

  // Vành nước suối nóng màu ngọc bích trong vắt
  c.fillStyle = 'rgba(45, 212, 191, 0.24)';
  c.beginPath();
  c.ellipse(0, 0, radius * 0.96, radius * 0.76, 0, 0, Math.PI * 2);
  c.fill();

  c.strokeStyle = 'rgba(20, 184, 166, 0.44)';
  c.lineWidth = 2.0;
  c.beginPath();
  c.ellipse(0, 0, radius, radius * 0.78, 0, 0, Math.PI * 2);
  c.stroke();

  // Gợn hơi nước trắng dịu bay lên trên mặt đá khoáng
  c.strokeStyle = 'rgba(240, 253, 250, 0.44)';
  c.lineWidth = 1.3;
  c.beginPath();
  c.ellipse(0, -2, radius * 0.76, radius * 0.58, 0, 0, Math.PI * 2);
  c.stroke();

  // 16 tảng đá khoáng Onsen bo tròn màu kem-bazan ấm điểm rêu xanh
  const stones = 16;
  for (let i = 0; i < stones; i++) {
    const a = (i / stones) * Math.PI * 2;
    const sx = Math.cos(a) * radius;
    const sy = Math.sin(a) * radius * 0.78;
    c.save();
    c.translate(sx, sy);
    c.rotate(a + Math.PI / 2);
    c.fillStyle = i % 2 === 0 ? '#ede4d8' : '#d8cab8';
    c.strokeStyle = 'rgba(116, 98, 82, 0.56)';
    c.lineWidth = 1.05;
    roundRectCorners(c, -8.8, -5.0, 17.6, 10.0, 4.5, 4.5, 4.5, 4.5);
    c.fill();
    c.stroke();
    // Điểm khóm rêu khoáng ấm & ánh nước ngọc bích
    c.fillStyle = i % 3 === 0 ? 'rgba(52, 168, 126, 0.58)' : 'rgba(251, 146, 60, 0.42)';
    c.beginPath();
    c.arc(2.5, -1.2, 1.5, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }
  c.restore();
}

/** Vẽ vòng đá pha lê băng giá phát sáng lục bảo & tím tinh vân tại Vòm Sông Băng Cực Bắc (41.5, 10.5) */
function drawFrostCrystalRing(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);

  radialWash(c, 0, 0, radius * 1.54, [
    [0, 'rgba(52, 211, 153, 0.28)'],
    [0.52, 'rgba(167, 139, 250, 0.22)'],
    [1, 'rgba(167, 139, 250, 0)'],
  ]);

  // Vòng cổ ngữ băng phát sáng lục bảo & tím tinh vân
  c.strokeStyle = 'rgba(52, 211, 153, 0.48)';
  c.lineWidth = 1.9;
  c.beginPath();
  c.ellipse(0, 0, radius, radius * 0.82, 0, 0, Math.PI * 2);
  c.stroke();

  c.strokeStyle = 'rgba(167, 139, 250, 0.38)';
  c.lineWidth = 1.1;
  c.beginPath();
  c.ellipse(0, 0, radius * 0.80, radius * 0.65, 0, 0, Math.PI * 2);
  c.stroke();

  const count = 14;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const sx = Math.cos(a) * radius;
    const sy = Math.sin(a) * radius * 0.82;
    c.save();
    c.translate(sx, sy);
    c.rotate(a + Math.PI / 2);
    c.fillStyle = i % 2 === 0 ? '#d8e9fa' : '#c0d7f2';
    c.strokeStyle = 'rgba(84, 114, 162, 0.56)';
    c.lineWidth = 1.05;
    roundRectCorners(c, -8.2, -4.8, 16.4, 9.6, 3.2, 3.2, 3.2, 3.2);
    c.fill();
    c.stroke();
    // Mảnh tinh thể cực quang xanh ngọc / tím tinh vân khảm trên mặt đá
    c.fillStyle = i % 2 === 0 ? 'rgba(52, 211, 153, 0.78)' : 'rgba(167, 139, 250, 0.78)';
    c.beginPath();
    c.moveTo(0, -2.4);
    c.lineTo(2.0, 0);
    c.lineTo(0, 2.4);
    c.lineTo(-2.0, 0);
    c.closePath();
    c.fill();
    c.restore();
  }
  c.restore();
}

/** Vẽ vòng đá hoa cương Bắc Âu quanh lửa trại ấm Mỏm Đá Rồng Viking (15.5, 27.5) */
function drawVikingHearthRing(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);
  radialWash(c, 0, 0, radius * 1.38, [
    [0, 'rgba(251, 146, 60, 0.24)'],
    [0.58, 'rgba(253, 224, 71, 0.12)'],
    [1, 'rgba(251, 146, 60, 0)'],
  ]);
  const count = 12;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const sx = Math.cos(a) * radius;
    const sy = Math.sin(a) * radius * 0.84;
    c.save();
    c.translate(sx, sy);
    c.rotate(a + Math.PI / 2);
    c.fillStyle = i % 2 === 0 ? '#d8e4ef' : '#bfd0e0';
    c.strokeStyle = 'rgba(72, 98, 128, 0.56)';
    c.lineWidth = 1.05;
    roundRectCorners(c, -8.2, -4.8, 16.4, 9.6, 3.8, 3.8, 3.8, 3.8);
    c.fill();
    c.stroke();
    c.restore();
  }
  c.restore();
}

/**
 * Dựng địa hình 2× HD màu nước Vịnh Cực Quang Bắc Cực & Suối Nóng Onsen Tuyết cho Map #4 (`aurora_fjord`).
 */
function renderAuroraFjordTerrainCanvas(m: MapData): HTMLCanvasElement {
  const { w, h } = m.info;
  const W = w * TILE_HD;
  const H = h * TILE_HD;
  const rnd = mulberry32(20261224);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = true;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  // ---------------- 0. NHẬN DIỆN Ô CẦU ĐÁ VÒM (để mặt vịnh băng chảy liền mạch dưới gầm cầu!) ----------------
  const bridgeMask = new Uint8Array(w * h);
  const bridgeFootprints: { x0: number; y0: number; x1: number; y1: number; horiz: boolean }[] = [];
  for (const p of m.props) {
    if (p.tex === 'bridge_stone_v') {
      const bx = Math.floor(p.x / 16);
      const by = Math.floor((p.y - 16) / 16);
      const x0 = Math.max(0, bx - 1);
      const x1 = Math.min(w - 1, bx + 1);
      const y0 = Math.max(0, by - 5);
      const y1 = Math.min(h - 1, by);
      bridgeFootprints.push({ x0, y0, x1, y1, horiz: false });
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) bridgeMask[y * w + x] = 1;
    } else if (p.tex === 'bridge_stone_h') {
      const bx = Math.floor(p.x / 16);
      const by = Math.floor((p.y - 16) / 16);
      const x0 = Math.max(0, bx - 3);
      const x1 = Math.min(w - 1, bx + 3);
      const y0 = Math.max(0, by - 2);
      const y1 = Math.min(h - 1, by);
      bridgeFootprints.push({ x0, y0, x1, y1, horiz: true });
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) bridgeMask[y * w + x] = 1;
    }
  }

  const isDockAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const t = m.ground[y][x];
    return t === TILE.DOCK || t === TILE.DOCK_EDGE;
  };

  const isNaturalLandAt = (x: number, y: number): boolean => {
    // Kẹp tọa độ ra biên bản đồ để đôi vách núi tuyết Tây/Đông và thung lũng Cảng Nam nối dài liền mạch ra ngoài khung hình,
    // còn rìa Bắc (y < 0) vẫn là Biển Băng Cực Bắc mở vô tận (hàng y = 0 là nước)!
    const cx = clamp(x, 0, w - 1);
    const cy = clamp(y, 0, h - 1);
    if (bridgeMask[cy * w + cx]) return false;
    const t = m.ground[cy][cx];
    return !isWaterTile(t) && t !== TILE.DOCK && t !== TILE.DOCK_EDGE;
  };

  // Trường độ cao mịn 4× sub-tile cho bờ tuyết sông băng hữu cơ, lối đá phiến & quảng trường
  const fw = w * SUB;
  const fh = h * SUB;
  const rawLand = new Float32Array(fw * fh);
  const rawPath = new Float32Array(fw * fh);
  const rawPlaza = new Float32Array(fw * fh);

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      const isL = isNaturalLandAt(tx, ty) ? 1 : 0;
      const isBr = bridgeMask[ty * w + tx] === 1;
      const isPlz = !isBr && (t === TILE.PLAZA || t === TILE.STONE || t === TILE.STONE2) ? 1 : 0;
      const isPth = !isBr && (isPlz || t === TILE.PATH) ? 1 : 0;

      for (let sy = 0; sy < SUB; sy++) {
        const row = (ty * SUB + sy) * fw + tx * SUB;
        for (let sx = 0; sx < SUB; sx++) {
          rawLand[row + sx] = isL;
          rawPath[row + sx] = isPth;
          rawPlaza[row + sx] = isPlz;
        }
      }
    }
  }

  const landField = blurField(rawLand, fw, fh, 4, 3);
  for (let y = 0; y < fh; y++) {
    const ty = y / SUB;
    for (let x = 0; x < fw; x++) {
      const idx = y * fw + x;
      const v = landField[idx];
      if (v > 0.08 && v < 0.92) {
        const tx = x / SUB;
        const wob =
          Math.sin(tx * 0.50 + ty * 0.34) * 0.025 +
          Math.cos(tx * 0.28 - ty * 0.54) * 0.020 +
          Math.sin((tx + ty) * 0.90) * 0.010;
        landField[idx] = clamp(v + wob, 0, 1);
      }
    }
  }

  const pathField = blurField(rawPath, fw, fh, 3, 2);
  const plazaField = blurField(rawPlaza, fw, fh, 3, 2);

  // =========================================================================
  // LỚP 1: MẶT HẺM VỊNH BĂNG CHỮ V PHẢN CHIẾU BẮC CỰC QUANG & ĐẦM NHIỆT ONSEN!
  // =========================================================================
  // Chuyển sắc dọc ngược từ Vực Thẳm Cực Bắc (đêm tinh tú sâu thẳm) → Cảng Nam (băng xanh trong)
  const fjordGrad = c.createLinearGradient(0, 0, 0, H);
  fjordGrad.addColorStop(0, '#181444');
  fjordGrad.addColorStop(0.28, '#13315c');
  fjordGrad.addColorStop(0.65, '#134e63');
  fjordGrad.addColorStop(1, '#0b2e4d');
  c.fillStyle = fjordGrad;
  c.fillRect(0, 0, W, H);

  // Vùng 18: Vực Thẳm Sông Băng Vĩnh Cửu (Cực Bắc) — hố sâu tinh tú tím-chàm hòa cực quang lục bảo!
  radialWash(c, 36.0 * TILE_HD, 14.5 * TILE_HD, 21 * TILE_HD, [
    [0, 'rgba(30, 27, 75, 0.94)'],
    [0.48, 'rgba(24, 42, 94, 0.78)'],
    [0.80, 'rgba(17, 56, 92, 0.36)'],
    [1, 'rgba(17, 56, 92, 0)'],
  ]);
  for (const [ax, ay, ar, col0, col1] of [
    [36.0, 16.5, 8.0, 'rgba(167, 139, 250, 0.38)', 'rgba(52, 211, 153, 0.20)'],
    [36.0, 4.0, 7.2, 'rgba(52, 211, 153, 0.36)', 'rgba(56, 189, 248, 0.16)'],
    [25.0, 15.0, 5.4, 'rgba(139, 92, 246, 0.28)', 'rgba(56, 189, 248, 0.12)'],
    [52.0, 12.0, 6.0, 'rgba(52, 211, 153, 0.28)', 'rgba(167, 139, 250, 0.14)'],
  ] as const) {
    radialWash(c, ax * TILE_HD, ay * TILE_HD, ar * TILE_HD, [
      [0, col0],
      [0.52, col1],
      [1, 'rgba(167, 139, 250, 0)'],
    ]);
  }
  // Vành hố sâu pha lê tinh tú mờ dịu giữa Vực Thẳm Sông Băng Vĩnh Cửu (Vùng 18)
  c.save();
  for (const [gx, gy, rx, ry] of [
    [36.0, 16.5, 4.2, 2.2],
    [36.0, 3.6, 3.8, 1.8],
  ] as const) {
    c.strokeStyle = 'rgba(14, 16, 56, 0.44)';
    c.lineWidth = 6.5;
    c.beginPath();
    c.ellipse(gx * TILE_HD, gy * TILE_HD, rx * TILE_HD, ry * TILE_HD, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(167, 139, 250, 0.34)';
    c.lineWidth = 1.8;
    c.beginPath();
    c.ellipse(gx * TILE_HD, gy * TILE_HD, rx * 0.72 * TILE_HD, ry * 0.72 * TILE_HD, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(52, 211, 153, 0.30)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(gx * TILE_HD, gy * TILE_HD, rx * 0.44 * TILE_HD, ry * 0.44 * TILE_HD, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();

  // Vùng 15: Bến Cảng Cực Quang Phía Nam — xanh băng soi bóng cực quang rực rỡ
  radialWash(c, 36.0 * TILE_HD, 33.5 * TILE_HD, 19 * TILE_HD, [
    [0, 'rgba(14, 78, 108, 0.88)'],
    [0.50, 'rgba(18, 66, 98, 0.64)'],
    [0.84, 'rgba(11, 46, 77, 0.24)'],
    [1, 'rgba(11, 46, 77, 0)'],
  ]);

  // Vùng 16: Vịnh Chiến Thuyền Viking (Trung Tây) — vịnh băng pha lê trong xanh
  radialWash(c, 21.5 * TILE_HD, 25.0 * TILE_HD, 16 * TILE_HD, [
    [0, 'rgba(21, 94, 117, 0.92)'],
    [0.48, 'rgba(14, 74, 104, 0.72)'],
    [0.82, 'rgba(12, 52, 84, 0.30)'],
    [1, 'rgba(12, 52, 84, 0)'],
  ]);
  // Vũng băng trong veo ôm quanh Chiến Thuyền Viking tại (24.5, 24.0)
  radialWash(c, 24.5 * TILE_HD, 24.0 * TILE_HD, 6.2 * TILE_HD, [
    [0, 'rgba(56, 189, 248, 0.36)'],
    [0.52, 'rgba(45, 212, 191, 0.18)'],
    [1, 'rgba(56, 189, 248, 0)'],
  ]);

  // Vùng 17: Đầm Nhiệt Suối Nóng Onsen Tuyết (Trung Đông) — vầng nhiệt ngọc bích-hổ phách bốc khói ấm áp!
  radialWash(c, 52.0 * TILE_HD, 25.0 * TILE_HD, 16.5 * TILE_HD, [
    [0, 'rgba(13, 148, 136, 0.92)'],
    [0.48, 'rgba(15, 118, 110, 0.72)'],
    [0.80, 'rgba(22, 78, 99, 0.28)'],
    [1, 'rgba(22, 78, 99, 0)'],
  ]);
  for (const [ox, oy, or, col0, col1] of [
    [53.0, 25.0, 9.8, 'rgba(45, 212, 191, 0.44)', 'rgba(20, 184, 166, 0.20)'],
    [45.5, 25.0, 6.0, 'rgba(45, 212, 191, 0.38)', 'rgba(251, 146, 60, 0.18)'],
    [51.5, 19.0, 5.2, 'rgba(251, 146, 60, 0.26)', 'rgba(45, 212, 191, 0.14)'],
    [51.5, 31.0, 5.2, 'rgba(253, 186, 116, 0.24)', 'rgba(45, 212, 191, 0.12)'],
  ] as const) {
    radialWash(c, ox * TILE_HD, oy * TILE_HD, or * TILE_HD, [
      [0, col0],
      [0.54, col1],
      [1, 'rgba(45, 212, 191, 0)'],
    ]);
  }

  // DẢI LỤA BẮC CỰC QUANG PHẢN CHIẾU QUÉT DỌC HẺM VỊNH CHỮ V TỪ CỰC BẮC XUỐNG CẢNG NAM!
  drawAuroraWaterRibbon(
    c,
    [
      [20, 3],
      [28, 15],
      [33, 24],
      [30, 34],
    ],
    'rgba(52, 211, 153, 0.11)',
    'rgba(52, 211, 153, 0.17)',
    'rgba(110, 231, 183, 0.23)',
    1.05,
  );
  drawAuroraWaterRibbon(
    c,
    [
      [36, 2],
      [39, 16],
      [36, 25],
      [38, 35],
    ],
    'rgba(56, 189, 248, 0.10)',
    'rgba(56, 189, 248, 0.16)',
    'rgba(125, 211, 252, 0.22)',
    0.96,
  );
  drawAuroraWaterRibbon(
    c,
    [
      [54, 4],
      [51, 15],
      [43, 23],
      [44, 34],
    ],
    'rgba(167, 139, 250, 0.11)',
    'rgba(167, 139, 250, 0.17)',
    'rgba(196, 181, 253, 0.23)',
    0.98,
  );
  drawAuroraWaterRibbon(
    c,
    [
      [12, 5],
      [24, 18],
      [38, 17],
      [57, 14],
    ],
    'rgba(52, 211, 153, 0.09)',
    'rgba(45, 212, 191, 0.15)',
    'rgba(110, 231, 183, 0.20)',
    0.88,
  );

  // Thềm băng ngầm, sao phản chiếu & làn hơi khoáng ẩn hiện dưới mặt vịnh
  for (let i = 0; i < 210; i++) {
    const tx = 1.5 + rnd() * (w - 3);
    const ty = 1.5 + rnd() * (h - 3);
    const ix = Math.floor(tx);
    const iy = Math.floor(ty);
    if (!isWaterTile(m.ground[iy]?.[ix])) continue;
    const px = tx * TILE_HD;
    const py = ty * TILE_HD;
    const t = m.ground[iy][ix];

    if (t === TILE.WATER_DEEP || t === TILE.WATER_MIST) {
      // Đốm tinh tú phản chiếu lung linh trên vực sâu sông băng
      c.fillStyle =
        i % 3 === 0
          ? 'rgba(167, 139, 250, 0.24)'
          : i % 3 === 1
            ? 'rgba(52, 211, 153, 0.22)'
            : 'rgba(224, 242, 254, 0.28)';
      c.beginPath();
      c.arc(px, py, 1.4 + rnd() * 2.2, 0, Math.PI * 2);
      c.fill();
    } else if (t === TILE.WATER_CORAL) {
      // Làn hơi nước khoáng trắng ngọc xoáy nhẹ trên Đầm Nhiệt Onsen
      c.strokeStyle = i % 2 === 0 ? 'rgba(204, 251, 241, 0.22)' : 'rgba(254, 215, 170, 0.18)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(px, py, 9 + rnd() * 14, 4 + rnd() * 6, rnd() * Math.PI, 0, Math.PI * 2);
      c.stroke();
    } else {
      // Mảng băng ngầm lờ mờ dưới vịnh Bắc Cực
      c.fillStyle = i % 2 === 0 ? 'rgba(125, 211, 252, 0.14)' : 'rgba(52, 211, 153, 0.11)';
      c.beginPath();
      c.ellipse(px, py, 8 + rnd() * 13, 3.8 + rnd() * 5.8, rnd() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }
  }

  // Gợn sóng phản chiếu cực quang & hơi ấm suối nóng vẽ tay khắp mặt vịnh
  for (let i = 0; i < 300; i++) {
    const tx = 1.5 + rnd() * (w - 3);
    const ty = 1.5 + rnd() * (h - 3);
    const ix = Math.floor(tx);
    const iy = Math.floor(ty);
    if (!isWaterTile(m.ground[iy]?.[ix])) continue;
    const px = tx * TILE_HD;
    const py = ty * TILE_HD;
    const t = m.ground[iy][ix];
    const span = 13 + rnd() * 22;
    c.strokeStyle =
      t === TILE.WATER_MIST
        ? i % 2 === 0
          ? 'rgba(196, 181, 253, 0.30)'
          : 'rgba(110, 231, 183, 0.26)'
        : t === TILE.WATER_DEEP
          ? i % 2 === 0
            ? 'rgba(125, 211, 252, 0.22)'
            : 'rgba(167, 139, 250, 0.22)'
          : t === TILE.WATER_CORAL
            ? i % 2 === 0
              ? 'rgba(153, 246, 228, 0.28)'
              : 'rgba(253, 186, 116, 0.22)'
            : i % 3 === 0
              ? 'rgba(110, 231, 183, 0.26)'
              : i % 3 === 1
                ? 'rgba(186, 230, 253, 0.26)'
                : 'rgba(196, 181, 253, 0.20)';
    c.lineWidth = 1.35 + rnd() * 0.75;
    c.beginPath();
    c.moveTo(px - span * 0.5, py);
    c.quadraticCurveTo(px, py - 2.1 - rnd() * 1.3, px + span * 0.5, py);
    c.stroke();
  }

  // =========================================================================
  // LỚP 2: DẢI THỀM BĂNG NÔNG XANH NGỌC & BỌT SÓNG SƯƠNG GIÁ 2 LỚP ÔM BỜ TUYẾT
  // =========================================================================
  const maskW = w * 8;
  const maskH = h * 8;

  // 2A. Dải thềm băng xanh thanh tỏa dịu quanh mọi bờ đảo tuyết
  const outerIceShelfGlow = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => {
      if (v >= 0.52) return 0;
      return smoothstep(0.08, 0.44, v) * 0.36;
    },
    [164, 232, 252],
    w,
    h,
  );
  c.drawImage(outerIceShelfGlow, 0, 0, W, H);

  // 2B. Bọt sóng sương giá 2 dải sắc nét ôm mềm sát đường bờ sông băng
  const frostSurfContour = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => {
      const innerFoam = Math.exp(-Math.pow((v - 0.42) / 0.046, 2)) * 0.56;
      const outerRipple = Math.exp(-Math.pow((v - 0.28) / 0.036, 2)) * 0.24;
      return Math.min(1, innerFoam + outerRipple);
    },
    [240, 251, 255],
    w,
    h,
  );
  c.drawImage(frostSurfContour, 0, 0, W, H);

  // =========================================================================
  // LỚP 3: BÓNG NƯỚC VỊNH BĂNG & GỜ SÔNG BĂNG / BAZAN ONSEN 2.5D
  // =========================================================================
  const dropShadowMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.42, 0.54, v) * 0.30,
    [7, 24, 46],
    w,
    h,
  );
  c.drawImage(dropShadowMask, 0, 9.5, W, H);

  const bankCv = makeTempCanvas();
  bankCv.width = maskW;
  bankCv.height = maskH;
  const bCtx = bankCv.getContext('2d')!;
  const bImg = bCtx.createImageData(maskW, maskH);
  const bd = bImg.data;
  for (let y = 0; y < maskH; y++) {
    const fy = ((y + 0.5) / maskH) * fh - 0.5;
    const ty = ((y + 0.5) / maskH) * h;
    for (let x = 0; x < maskW; x++) {
      const fx = ((x + 0.5) / maskW) * fw - 0.5;
      const tx = ((x + 0.5) / maskW) * w;
      const v = sampleBilinear(landField, fw, fh, fx, fy);
      const a = smoothstep(0.45, 0.53, v);
      if (a <= 0.004) continue;
      const [r, g, b] = auroraEmbankmentRgbAt(tx, ty);
      const idx = (y * maskW + x) * 4;
      bd[idx] = r;
      bd[idx + 1] = g;
      bd[idx + 2] = b;
      bd[idx + 3] = Math.round(a * 255);
    }
  }
  bCtx.putImageData(bImg, 0, 0);
  c.drawImage(bankCv, 0, 6.0, W, H);

  // =========================================================================
  // LỚP 4: BỀ MẶT CÁC ĐẢO TUYẾT NẮNG SÁNG, SUỐI NÓNG ONSEN & THỀM BĂNG PHA LÊ
  // =========================================================================
  const landCv = makeTempCanvas();
  landCv.width = W;
  landCv.height = H;
  const lc = landCv.getContext('2d')!;
  lc.imageSmoothingEnabled = true;
  lc.lineCap = 'round';
  lc.lineJoin = 'round';

  // 4A. Nền tuyết trắng sáng trong lành ánh xanh băng nhẹ (#eef6fd)
  lc.fillStyle = '#eef6fd';
  lc.fillRect(0, 0, W, H);

  // Những cồn tuyết đổ bóng xanh băng dịu mắt & sống tuyết đón nắng tinh khôi
  for (let i = 0; i < 360; i++) {
    const px = rnd() * W;
    const py = rnd() * H;
    const rx = 24 + rnd() * 56;
    const ry = 15 + rnd() * 34;
    lc.fillStyle =
      i % 3 === 0
        ? 'rgba(255, 255, 255, 0.44)'
        : i % 3 === 1
          ? 'rgba(196, 222, 245, 0.34)'
          : 'rgba(176, 208, 236, 0.24)';
    lc.beginPath();
    lc.ellipse(px, py, rx, ry, rnd() * Math.PI, 0, Math.PI * 2);
    lc.fill();
  }

  // 4B. Hòa sắc địa hình Hẻm Vịnh Chữ V 4 vùng bằng cọ màu nước khổng lồ
  // Vùng 15 Làng Cảng Cực Quang Bờ Nam: nắng sáng khu quảng trường & bóng tuyết xanh băng dọc sườn núi Nam
  radialWash(lc, 36 * TILE_HD, 42.0 * TILE_HD, 18 * TILE_HD, [
    [0, 'rgba(248, 252, 255, 0.90)'],
    [0.58, 'rgba(232, 244, 253, 0.58)'],
    [1, 'rgba(216, 234, 248, 0)'],
  ]);
  // Bóng núi tuyết lam lạnh dọc Vách Tây & Vách Đông tạo chiều sâu Hẻm Vịnh Chữ V!
  radialWash(lc, 4.5 * TILE_HD, 24.0 * TILE_HD, 14 * TILE_HD, [
    [0, 'rgba(174, 206, 234, 0.72)'],
    [0.65, 'rgba(202, 226, 246, 0.36)'],
    [1, 'rgba(202, 226, 246, 0)'],
  ]);
  radialWash(lc, 67.5 * TILE_HD, 24.0 * TILE_HD, 14 * TILE_HD, [
    [0, 'rgba(174, 206, 234, 0.72)'],
    [0.65, 'rgba(202, 226, 246, 0.36)'],
    [1, 'rgba(202, 226, 246, 0)'],
  ]);

  // Vùng 16 Mỏm Đá Rồng Viking Trung Tây: tuyết xanh băng pha đá Bắc Âu
  radialWash(lc, 16.0 * TILE_HD, 25.0 * TILE_HD, 6.2 * TILE_HD, [
    [0, 'rgba(232, 244, 254, 0.92)'],
    [0.66, 'rgba(190, 222, 248, 0.56)'],
    [1, 'rgba(190, 222, 248, 0)'],
  ]);

  // Vùng 17 Đảo Suối Nóng Onsen Tuyết Trung Đông: vành tuyết ngoài ôm sân đá khoáng ấm & rêu xanh ngọc!
  radialWash(lc, 53.5 * TILE_HD, 25.0 * TILE_HD, 8.2 * TILE_HD, [
    [0, 'rgba(232, 224, 210, 0.94)'],
    [0.55, 'rgba(218, 212, 198, 0.76)'],
    [0.82, 'rgba(234, 244, 252, 0.42)'],
    [1, 'rgba(234, 244, 252, 0)'],
  ]);
  radialWash(lc, 54.5 * TILE_HD, 24.8 * TILE_HD, 5.2 * TILE_HD, [
    [0, 'rgba(118, 178, 146, 0.58)'],
    [0.58, 'rgba(164, 196, 168, 0.30)'],
    [1, 'rgba(164, 196, 168, 0)'],
  ]);

  // Vùng 18 Vòm Sông Băng Cực Bắc: thềm băng pha lê xanh lấp lánh ánh cực quang ngọc-tím!
  radialWash(lc, 36.0 * TILE_HD, 10.0 * TILE_HD, 13.5 * TILE_HD, [
    [0, 'rgba(196, 228, 252, 0.96)'],
    [0.58, 'rgba(176, 214, 246, 0.86)'],
    [0.88, 'rgba(186, 218, 248, 0.52)'],
    [1, 'rgba(186, 218, 248, 0)'],
  ]);
  radialWash(lc, 39.0 * TILE_HD, 10.2 * TILE_HD, 6.2 * TILE_HD, [
    [0, 'rgba(167, 243, 208, 0.34)'],
    [0.55, 'rgba(196, 181, 253, 0.24)'],
    [1, 'rgba(196, 181, 253, 0)'],
  ]);

  // 4C. Chi tiết bề mặt vẽ tay: gợn gió tuyết, vết nứt băng pha lê, rêu suối nóng & tia lấp lánh cực quang
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isNaturalLandAt(tx, ty)) continue;
      const t = m.ground[ty][tx];
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      const isAbyss = ty <= 16 && tx >= 14 && tx <= 58;
      const isOnsen = tx >= 45 && tx <= 60 && ty >= 18 && ty <= 32;

      if (t === TILE.SNOW || t === TILE.SNOW2) {
        // Sóng tuyết uốn cong dịu nhẹ dưới gió Bắc Âu
        lc.strokeStyle = 'rgba(164, 198, 228, 0.44)';
        lc.lineWidth = 1.25;
        const sx = bx + 4 + rnd() * 8;
        const sy = by + 10 + rnd() * 14;
        lc.beginPath();
        lc.moveTo(sx, sy);
        lc.quadraticCurveTo(sx + 8, sy - 2.6, sx + 16, sy + 0.6);
        lc.stroke();

        // Hạt tuyết tinh thể bắt sáng lấp lánh
        if (rnd() < 0.65) {
          const gx = bx + 6 + rnd() * 20;
          const gy = by + 6 + rnd() * 20;
          lc.fillStyle = 'rgba(255, 255, 255, 0.92)';
          lc.beginPath();
          lc.arc(gx, gy, 1.15, 0, Math.PI * 2);
          lc.fill();
        }
      } else if (t === TILE.ICE || t === TILE.ICE2) {
        // Mảng băng pha lê trong mờ có vệt ánh sáng phản chiếu chéo
        lc.fillStyle = isAbyss ? 'rgba(168, 224, 252, 0.56)' : 'rgba(182, 232, 254, 0.52)';
        lc.beginPath();
        lc.ellipse(bx + 16, by + 16, 14, 10, (rnd() - 0.5) * 0.5, 0, Math.PI * 2);
        lc.fill();

        lc.strokeStyle = 'rgba(240, 250, 255, 0.72)';
        lc.lineWidth = 1.1;
        lc.beginPath();
        lc.moveTo(bx + 7, by + 10 + rnd() * 6);
        lc.lineTo(bx + 15 + rnd() * 5, by + 16);
        lc.lineTo(bx + 24, by + 11 + rnd() * 8);
        lc.stroke();

        if (isAbyss && rnd() < 0.6) {
          const mx = bx + 6 + rnd() * 20;
          const my = by + 6 + rnd() * 20;
          lc.fillStyle = (tx + ty) % 2 === 0 ? 'rgba(52, 211, 153, 0.40)' : 'rgba(167, 139, 250, 0.40)';
          lc.beginPath();
          lc.arc(mx, my, 2.5, 0, Math.PI * 2);
          lc.fill();
          lc.fillStyle = 'rgba(244, 252, 255, 0.90)';
          lc.beginPath();
          lc.arc(mx, my, 0.9, 0, Math.PI * 2);
          lc.fill();
        }
      } else if (t === TILE.ROCK) {
        // Sườn đá hoa cương Bắc Âu phủ sương giá
        lc.fillStyle = 'rgba(132, 156, 180, 0.68)';
        lc.beginPath();
        lc.ellipse(bx + 16, by + 16, 13, 9, rnd() * 0.6, 0, Math.PI * 2);
        lc.fill();
        lc.fillStyle = 'rgba(232, 244, 254, 0.58)';
        lc.beginPath();
        lc.ellipse(bx + 14, by + 12, 8, 3.6, -0.2, 0, Math.PI * 2);
        lc.fill();
      } else if (t === TILE.MOSS || t === TILE.PETALS) {
        // Thảm rêu khoáng ấm & cánh hoa anh đào rơi trên Đảo Suối Nóng Onsen
        if (isOnsen) {
          lc.lineWidth = 1.2;
          for (let k = 0; k < 2; k++) {
            const gx = bx + 5 + rnd() * 22;
            const gy = by + 8 + rnd() * 20;
            lc.strokeStyle = k % 2 === 0 ? 'rgba(72, 148, 114, 0.66)' : 'rgba(146, 208, 166, 0.70)';
            lc.beginPath();
            lc.moveTo(gx, gy);
            lc.quadraticCurveTo(gx - 0.8, gy - 2.4, gx - 1.4, gy - 4.0);
            lc.moveTo(gx + 1.4, gy + 0.4);
            lc.quadraticCurveTo(gx + 2.2, gy - 2.0, gx + 2.3, gy - 3.6);
            lc.stroke();
          }
          if (t === TILE.PETALS) {
            const cols = ['#fff1f2', '#fecdd3', '#fda4af', '#ffe4e6'];
            for (let p = 0; p < 5; p++) {
              lc.save();
              lc.translate(bx + 4 + rnd() * 24, by + 4 + rnd() * 24);
              lc.rotate(rnd() * Math.PI);
              lc.fillStyle = cols[p % cols.length];
              lc.beginPath();
              lc.ellipse(0, 0, 2.2, 1.25, 0, 0, Math.PI * 2);
              lc.fill();
              lc.restore();
            }
          }
        }
      }
    }
  }

  // Cắt gọn mặt đất theo mặt nạ bờ tuyết hữu cơ siêu mượt
  const landMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.475, 0.525, v),
    [255, 255, 255],
    w,
    h,
  );
  lc.globalCompositeOperation = 'destination-in';
  lc.drawImage(landMask, 0, 0, W, H);
  lc.globalCompositeOperation = 'source-over';
  c.drawImage(landCv, 0, 0);

  // =========================================================================
  // LỚP 5: VIỀN BỜ SÔNG BĂNG XANH SẮC NÉT & ÁNH TUYẾT SÁNG MỊN
  // =========================================================================
  const rimW = w * 16;
  const rimH = h * 16;
  const rimCv = makeTempCanvas();
  rimCv.width = rimW;
  rimCv.height = rimH;
  const rCtx = rimCv.getContext('2d')!;
  const rImg = rCtx.createImageData(rimW, rimH);
  const rd = rImg.data;
  for (let y = 0; y < rimH; y++) {
    const fy = ((y + 0.5) / rimH) * fh - 0.5;
    for (let x = 0; x < rimW; x++) {
      const fx = ((x + 0.5) / rimW) * fw - 0.5;
      const v = sampleBilinear(landField, fw, fh, fx, fy);
      if (v < 0.42 || v > 0.62) continue;
      const iceEdge = Math.exp(-Math.pow((v - 0.5) / 0.024, 2)) * 0.36;
      const snowCrest = Math.exp(-Math.pow((v - 0.555) / 0.028, 2)) * 0.28;
      const idx = (y * rimW + x) * 4;
      if (iceEdge >= snowCrest) {
        rd[idx] = 62;
        rd[idx + 1] = 114;
        rd[idx + 2] = 158;
        rd[idx + 3] = Math.round(iceEdge * 255);
      } else {
        rd[idx] = 248;
        rd[idx + 1] = 253;
        rd[idx + 2] = 255;
        rd[idx + 3] = Math.round(snowCrest * 255);
      }
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  c.drawImage(rimCv, 0, 0, W, H);

  // =========================================================================
  // LỚP 6: LỐI ĐÁ PHIẾN TUYẾT, QUẢNG TRƯỜNG ĐÁ ĐỒNG BỘ TỪNG VÙNG & LA BÀN HOA TUYẾT
  // =========================================================================
  // 6A. Đường đi lát đá phiến lạnh / đá khoáng Onsen / đá pha lê băng (phủ sẵn màu nền theo vùng!)
  const pathCv = makeTempCanvas();
  pathCv.width = W;
  pathCv.height = H;
  const pc = pathCv.getContext('2d')!;
  pc.fillStyle = '#d0e2f2'; // Vùng 15 & 16: lối đá phiến tuyết Bắc Âu
  pc.fillRect(0, 0, W, H);
  pc.fillStyle = '#dfd4c4'; // Vùng 17 Đảo Suối Nóng Onsen Trung Đông: lối đá khoáng ấm
  pc.fillRect(45 * TILE_HD, 18 * TILE_HD, 16 * TILE_HD, 15 * TILE_HD);
  pc.fillStyle = '#bfd4ee'; // Vùng 18 Vòm Sông Băng Cực Bắc: lối đá pha lê băng giá
  pc.fillRect(14 * TILE_HD, 0, 45 * TILE_HD, 17 * TILE_HD);

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      if (t !== TILE.PATH && t !== TILE.PLAZA && t !== TILE.STONE && t !== TILE.STONE2) continue;
      if (bridgeMask[ty * w + tx]) continue;
      const isOnsen = tx >= 45 && tx <= 60 && ty >= 18 && ty <= 32;
      const isAbyss = ty <= 16 && tx >= 14 && tx <= 58;
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      pc.fillStyle = isAbyss
        ? 'rgba(204, 226, 250, 0.44)'
        : isOnsen
          ? 'rgba(242, 232, 218, 0.46)'
          : (tx + ty) % 2 === 0
            ? 'rgba(232, 244, 254, 0.48)'
            : 'rgba(176, 204, 228, 0.28)';
      pc.beginPath();
      pc.ellipse(bx + 16, by + 16, 15, 11, (rnd() - 0.5) * 0.6, 0, Math.PI * 2);
      pc.fill();
      for (let k = 0; k < 2; k++) {
        const px = bx + 5 + rnd() * 22;
        const py = by + 5 + rnd() * 22;
        pc.fillStyle = isAbyss
          ? k === 0
            ? '#dcecfb'
            : '#94b2d6'
          : isOnsen
            ? k === 0
              ? '#f2eadf'
              : '#bfb09c'
            : k === 0
              ? '#edf5fc'
              : '#a9c2d9';
        pc.beginPath();
        pc.ellipse(px, py, 2.1 + rnd() * 1.1, 1.4 + rnd() * 0.8, rnd(), 0, Math.PI * 2);
        pc.fill();
      }
    }
  }
  const pathMask = buildMaskCanvas(
    pathField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return smoothstep(0.42, 0.56, v) * smoothstep(0.50, 0.56, lv);
    },
    [255, 255, 255],
    w,
    h,
  );
  pc.globalCompositeOperation = 'destination-in';
  pc.drawImage(pathMask, 0, 0, W, H);
  pc.globalCompositeOperation = 'source-over';
  c.drawImage(pathCv, 0, 0);

  const pathRimMask = buildMaskCanvas(
    pathField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return Math.exp(-Math.pow((v - 0.48) / 0.045, 2)) * smoothstep(0.52, 0.58, lv) * 0.24;
    },
    [94, 128, 162],
    w,
    h,
  );
  c.drawImage(pathRimMask, 0, 0, W, H);

  // 6B. Quảng trường đá phiến tuyết Bắc Âu / đá khoáng Onsen / đá pha lê sông băng
  // Phủ sẵn màu nền chuẩn xác từng vùng trên plazaCv để TUYỆT ĐỐI không bao giờ lọt góc vuông lệch màu!
  const plazaCv = makeTempCanvas();
  plazaCv.width = W;
  plazaCv.height = H;
  const plc = plazaCv.getContext('2d')!;
  plc.fillStyle = '#d9e8f5'; // Vùng 15 & 16: đá phiến tuyết Bắc Âu
  plc.fillRect(0, 0, W, H);
  plc.fillStyle = '#e6ded2'; // Vùng 17 Trung Đông: đá khoáng Suối Nóng Onsen ấm
  plc.fillRect(45 * TILE_HD, 18 * TILE_HD, 16 * TILE_HD, 15 * TILE_HD);
  plc.fillStyle = '#c7d8f0'; // Vùng 18 Cực Bắc: đá pha lê băng giá Vĩnh Cửu
  plc.fillRect(14 * TILE_HD, 0, 45 * TILE_HD, 17 * TILE_HD);

  const nordicFrostStoneColors = ['#e6f0f9', '#d6e5f3', '#eef6fd', '#c8dcf0', '#ddebf7'];
  const onsenStoneColors = ['#efe8dd', '#e3d8c9', '#f4efe6', '#d8cab8', '#eae1d4'];
  const abyssCrystalStoneColors = ['#d5e4f7', '#c2d6f0', '#e0ecfb', '#b5cceb', '#ccdef4'];

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      if (bridgeMask[ty * w + tx]) continue;
      if (t !== TILE.PLAZA && t !== TILE.STONE && t !== TILE.STONE2) continue;
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      const isOnsen = tx >= 45 && tx <= 60 && ty >= 18 && ty <= 32;
      const isAbyss = ty <= 16 && tx >= 14 && tx <= 58;
      const palette = isAbyss
        ? abyssCrystalStoneColors
        : isOnsen
          ? onsenStoneColors
          : nordicFrostStoneColors;

      plc.fillStyle = isAbyss ? '#c7d8f0' : isOnsen ? '#e6ded2' : '#d9e8f5';
      plc.fillRect(bx, by, TILE_HD, TILE_HD);

      const pavers: [number, number, number, number, number][] = [
        [1.5, 1.5, 13.5, 9.2, 3.8],
        [16.5, 1.5, 14.0, 9.2, 3.8],
        [1.5, 12.2, 9.5, 8.6, 3.4],
        [12.5, 12.0, 12.0, 8.8, 3.8],
        [25.8, 12.2, 5.0, 8.6, 2.4],
        [1.5, 22.2, 14.8, 8.4, 3.6],
        [17.8, 22.2, 12.8, 8.4, 3.6],
      ];
      for (let k = 0; k < pavers.length; k++) {
        const [ox, oy, pw, ph, rr] = pavers[k];
        const col = palette[(tx * 5 + ty * 3 + k) % palette.length];
        plc.fillStyle = isAbyss
          ? 'rgba(72, 96, 144, 0.24)'
          : isOnsen
            ? 'rgba(116, 102, 86, 0.24)'
            : 'rgba(84, 118, 152, 0.24)';
        roundRectCorners(plc, bx + ox, by + oy + 0.8, pw, ph, rr, rr, rr, rr);
        plc.fill();

        plc.fillStyle = col;
        plc.strokeStyle = isAbyss
          ? 'rgba(98, 128, 174, 0.54)'
          : isOnsen
            ? 'rgba(136, 120, 102, 0.52)'
            : 'rgba(108, 142, 174, 0.52)';
        plc.lineWidth = 0.9;
        roundRectCorners(plc, bx + ox, by + oy, pw, ph, rr, rr, rr, rr);
        plc.fill();
        plc.stroke();

        // Vệt tuyết mỏng / ánh bóng băng mịn dọc mép trên phiến đá
        plc.fillStyle = isOnsen ? 'rgba(255, 252, 244, 0.52)' : 'rgba(255, 255, 255, 0.64)';
        roundRectCorners(plc, bx + ox + 1.4, by + oy + 1.0, Math.max(2, pw - 2.8), 2.0, 1.0, 1.0, 1.0, 1.0);
        plc.fill();
      }
      // Kẽ đá điểm rêu khoáng (Onsen), tinh thể cực quang (Vực Thẳm) hoặc sương tuyết (Làng Bắc Âu)
      if (isOnsen && t === TILE.STONE2) {
        plc.fillStyle = 'rgba(72, 168, 124, 0.62)';
        plc.beginPath();
        plc.ellipse(bx + 15.5, by + 11.2, 2.5, 1.25, 0, 0, Math.PI * 2);
        plc.fill();
      } else if (isAbyss) {
        plc.fillStyle = (tx + ty) % 2 === 0 ? 'rgba(52, 211, 153, 0.56)' : 'rgba(167, 139, 250, 0.56)';
        plc.beginPath();
        plc.arc(bx + 15.5, by + 11.2, 1.2, 0, Math.PI * 2);
        plc.fill();
      }
    }
  }
  const plazaMask = buildMaskCanvas(
    plazaField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return smoothstep(0.42, 0.56, v) * smoothstep(0.51, 0.57, lv);
    },
    [255, 255, 255],
    w,
    h,
  );
  plc.globalCompositeOperation = 'destination-in';
  plc.drawImage(plazaMask, 0, 0, W, H);
  plc.globalCompositeOperation = 'source-over';
  c.drawImage(plazaCv, 0, 0);

  // 6C. ĐIỂM NHẤN CHÍNH: Đĩa La Bàn Hoa Tuyết Bắc Âu chạm khắc tại Quảng Trường Cảng Nam (36.0, 40.5)!
  drawNordicSnowflakeCompassMedallion(c, 36.0 * TILE_HD, 40.5 * TILE_HD, 48);

  // 6D. Vòng đá Suối Nóng Onsen (55.5, 24.5), vòng pha lê Vòm Băng Cực Bắc (41.5, 10.5) & vòng lửa Viking (15.5, 27.5)!
  drawOnsenStoneRing(c, 55.5 * TILE_HD, 24.5 * TILE_HD, 42);
  drawFrostCrystalRing(c, 41.5 * TILE_HD, 10.5 * TILE_HD, 36);
  drawVikingHearthRing(c, 15.5 * TILE_HD, 27.5 * TILE_HD, 30);

  // =========================================================================
  // LỚP 7: BÓNG NƯỚC CẦU ĐÁ VÒM & BẾN GỖ TUYẾT TÙNG BẮC ÂU PHỦ TUYẾT MỊN
  // =========================================================================
  // 7A. Bóng nước lạnh dưới gầm các cây Cầu Đá Vòm
  for (const bf of bridgeFootprints) {
    const bx = bf.x0 * TILE_HD;
    const by = bf.y0 * TILE_HD;
    const bw = (bf.x1 - bf.x0 + 1) * TILE_HD;
    const bh = (bf.y1 - bf.y0 + 1) * TILE_HD;
    c.fillStyle = 'rgba(7, 26, 48, 0.28)';
    roundRectCorners(c, bx + 4, by + 8, bw - 4, bh, 12, 12, 12, 12);
    c.fill();
  }

  // 7B. Bóng nước mềm dưới gầm toàn bộ Đại Bến Gỗ Tuyết & các bến băng
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const sW = isWaterTile(m.ground[ty + 1]?.[tx]);
      const eW = isWaterTile(m.ground[ty]?.[tx + 1]);
      const wW = isWaterTile(m.ground[ty]?.[tx - 1]);

      if (sW) {
        c.fillStyle = 'rgba(7, 24, 46, 0.34)';
        roundRectCorners(c, px - 2, py + TILE_HD - 2, TILE_HD + 4, 18, 6, 6, 8, 8);
        c.fill();
      }
      if (eW) {
        c.fillStyle = 'rgba(7, 24, 46, 0.22)';
        roundRectCorners(c, px + TILE_HD - 2, py + 2, 10, TILE_HD + 4, 4, 5, 5, 4);
        c.fill();
      }
      if (wW) {
        c.fillStyle = 'rgba(7, 24, 46, 0.20)';
        roundRectCorners(c, px - 7, py + 2, 9, TILE_HD + 4, 5, 4, 4, 5);
        c.fill();
      }
    }
  }

  // 7C. Cọc gỗ tuyết tùng Bắc Âu đai sắt rèn cắm xuống vịnh băng + vòng sóng băng thanh & dầm phủ tuyết
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const sDock = isDockAt(tx, ty + 1);
      const sWater = isWaterTile(m.ground[ty + 1]?.[tx]);

      if (!sDock && sWater) {
        for (const ox of [5.5, 22.5]) {
          const pg = c.createLinearGradient(px + ox, py + TILE_HD, px + ox + 4.4, py + TILE_HD);
          pg.addColorStop(0, '#8d6448');
          pg.addColorStop(0.55, '#684732');
          pg.addColorStop(1, '#432d1f');
          c.fillStyle = pg;
          c.strokeStyle = '#2d1e15';
          c.lineWidth = 1.0;
          roundRectCorners(c, px + ox, py + TILE_HD + 2, 4.4, 12, 1.5, 1.5, 2.0, 2.0);
          c.fill();
          c.stroke();

          // Đai sắt lạnh đóng sương giá quanh chân cọc gỗ
          c.fillStyle = '#9bb8cc';
          c.fillRect(px + ox - 0.3, py + TILE_HD + 6.5, 5.0, 1.7);

          // Vòng sóng băng xanh dịu vỗ quanh chân cọc
          c.strokeStyle = 'rgba(186, 238, 255, 0.74)';
          c.lineWidth = 1.3;
          c.beginPath();
          c.ellipse(px + ox + 2.2, py + TILE_HD + 13.4, 5.4, 1.85, 0, 0, Math.PI * 2);
          c.stroke();
        }

        const fg = c.createLinearGradient(0, py + TILE_HD - 2, 0, py + TILE_HD + 8);
        fg.addColorStop(0, '#966b4e');
        fg.addColorStop(0.32, '#724f38');
        fg.addColorStop(1, '#493122');
        c.fillStyle = fg;
        c.strokeStyle = '#2e1f16';
        c.lineWidth = 1.05;
        roundRectCorners(c, px, py + TILE_HD - 2, TILE_HD, 9.5, 0, 0, 2.5, 2.5);
        c.fill();
        c.stroke();
        // Mép sương tuyết trắng đọng nhẹ dưới gờ bến gỗ
        c.fillStyle = 'rgba(236, 248, 255, 0.56)';
        c.fillRect(px + 1, py + TILE_HD - 1, TILE_HD - 2, 1.8);
      }
    }
  }

  // 7D. Mặt sàn bến gỗ tuyết tùng Bắc Âu phủ tuyết mịn, chốt sắt rèn & viền tuyết ven mép nước!
  const cornerBollards: [number, number][] = [];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const nD = isDockAt(tx, ty - 1);
      const sD = isDockAt(tx, ty + 1);
      const wD = isDockAt(tx - 1, ty);
      const eD = isDockAt(tx + 1, ty);

      const nW = isWaterTile(m.ground[ty - 1]?.[tx]);
      const sW = isWaterTile(m.ground[ty + 1]?.[tx]);
      const wW = isWaterTile(m.ground[ty]?.[tx - 1]);
      const eW = isWaterTile(m.ground[ty]?.[tx + 1]);

      const tl = !nD && !wD ? 5.5 : 0;
      const tr = !nD && !eD ? 5.5 : 0;
      const br = !sD && !eD ? 5.5 : 0;
      const bl = !sD && !wD ? 5.5 : 0;

      if (!nD && !wD && (nW || wW)) cornerBollards.push([px + 5.5, py + 5.5]);
      if (!nD && !eD && (nW || eW)) cornerBollards.push([px + TILE_HD - 5.5, py + 5.5]);
      if (!sD && !wD && (sW || wW)) cornerBollards.push([px + 5.5, py + TILE_HD - 5.5]);
      if (!sD && !eD && (sW || eW)) cornerBollards.push([px + TILE_HD - 5.5, py + TILE_HD - 5.5]);

      c.save();
      roundRectCorners(c, px, py, TILE_HD, TILE_HD, tl, tr, br, bl);
      c.clip();

      // Khe ván gỗ tuyết tùng Bắc Âu sẫm
      c.fillStyle = '#473022';
      c.fillRect(px, py, TILE_HD, TILE_HD);

      const jointOffsets = [19, 8, 24, 13];
      for (let row = 0; row < 4; row++) {
        const y0 = py + row * 8;
        const warm = (row + tx + ty) % 2 === 0;
        const pg = c.createLinearGradient(0, y0, 0, y0 + 7.4);
        pg.addColorStop(0, warm ? '#ad8061' : '#a17456');
        pg.addColorStop(0.28, warm ? '#91674b' : '#855d43');
        pg.addColorStop(0.84, warm ? '#78533b' : '#6d4a34');
        pg.addColorStop(1, '#583a28');

        c.fillStyle = pg;
        roundRectCorners(c, px + 0.3, y0 + 0.35, TILE_HD - 0.6, 7.1, 1.35, 1.35, 1.35, 1.35);
        c.fill();

        // Lớp sương tuyết mảnh phản sáng mát dọc mép trên thanh gỗ tuyết tùng
        c.fillStyle = 'rgba(236, 248, 255, 0.42)';
        c.fillRect(px + 1.2, y0 + 0.85, TILE_HD - 2.4, 1.15);

        // Đường vân gỗ tuyết tùng Bắc Âu mềm mại
        c.strokeStyle = 'rgba(62, 38, 24, 0.26)';
        c.lineWidth = 0.85;
        const waveY = ((tx * 7 + ty * 13 + row * 5) % 5) * 0.22;
        c.beginPath();
        c.moveTo(px + 2, y0 + 3.8 + waveY);
        c.quadraticCurveTo(px + 16, y0 + 4.9 - waveY, px + TILE_HD - 2, y0 + 3.9);
        c.stroke();

        // Khớp nối ván so le + 2 chốt đinh sắt rèn ánh băng
        const jx = px + ((jointOffsets[row] + (tx * 5 + ty * 3)) % 22) + 5;
        c.strokeStyle = 'rgba(54, 34, 22, 0.54)';
        c.lineWidth = 0.85;
        c.beginPath();
        c.moveTo(jx, y0 + 0.6);
        c.lineTo(jx, y0 + 7.2);
        c.stroke();

        for (const nx of [jx - 2.4, jx + 2.4]) {
          c.fillStyle = '#748da2';
          c.beginPath();
          c.arc(nx, y0 + 3.9, 0.9, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = 'rgba(240, 250, 255, 0.78)';
          c.beginPath();
          c.arc(nx - 0.25, y0 + 3.6, 0.35, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Tuyết phấn mịn đọng nhẹ dọc mép ngoài các thanh ván sát mặt vịnh
      c.fillStyle = 'rgba(240, 249, 255, 0.72)';
      if (!nD && nW) c.fillRect(px, py, TILE_HD, 3.1);
      if (!sD && sW) c.fillRect(px, py + TILE_HD - 3.1, TILE_HD, 3.1);
      if (!wD && wW) c.fillRect(px, py, 3.1, TILE_HD);
      if (!eD && eW) c.fillRect(px + TILE_HD - 3.1, py, 3.1, TILE_HD);

      // Làn tuyết mỏng lất phất ở một vài góc ván cho cảm giác mùa đông sống động
      if ((tx * 11 + ty * 7) % 5 === 0) {
        c.fillStyle = 'rgba(244, 251, 255, 0.40)';
        c.beginPath();
        c.ellipse(px + 9, py + 7, 7, 2.6, -0.15, 0, Math.PI * 2);
        c.fill();
      }

      c.restore();

      c.strokeStyle = 'rgba(46, 32, 24, 0.60)';
      c.lineWidth = 1.25;
      if (!nD) {
        c.beginPath();
        c.moveTo(px + tl, py + 0.5);
        c.lineTo(px + TILE_HD - tr, py + 0.5);
        c.stroke();
      }
      if (!sD) {
        c.beginPath();
        c.moveTo(px + bl, py + TILE_HD - 0.5);
        c.lineTo(px + TILE_HD - br, py + TILE_HD - 0.5);
        c.stroke();
      }
      if (!wD) {
        c.beginPath();
        c.moveTo(px + 0.5, py + tl);
        c.lineTo(px + 0.5, py + TILE_HD - bl);
        c.stroke();
      }
      if (!eD) {
        c.beginPath();
        c.moveTo(px + TILE_HD - 0.5, py + tr);
        c.lineTo(px + TILE_HD - 0.5, py + TILE_HD - br);
        c.stroke();
      }
    }
  }

  // 7E. Trụ neo gỗ tuyết tùng phủ chỏm tuyết trắng quấn dây thừng tại các góc mũi bến
  for (const [bx, by] of cornerBollards) {
    c.fillStyle = 'rgba(28, 36, 48, 0.34)';
    c.beginPath();
    c.ellipse(bx + 0.8, by + 2.2, 4.6, 3.3, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#dbe7f0';
    c.lineWidth = 2.1;
    c.beginPath();
    c.arc(bx, by + 0.8, 3.8, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(92, 114, 134, 0.65)';
    c.lineWidth = 0.75;
    c.stroke();
    c.fillStyle = '#9e7556';
    c.strokeStyle = '#3d281b';
    c.lineWidth = 0.95;
    c.beginPath();
    c.arc(bx, by, 2.8, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // Chỏm tuyết trắng nhỏ phủ trên đỉnh trụ neo
    c.fillStyle = 'rgba(248, 253, 255, 0.94)';
    c.beginPath();
    c.arc(bx - 0.5, by - 0.6, 1.45, 0, Math.PI * 2);
    c.fill();
  }

  return canvas;
}

// ============================================================
// MAP #5: ĐẢO ẢO ẢNH HOÀNG HÔN (`sunset_mirage` — 2× HD 2304×1664)
// Biển gương hoàng hôn phong cách Studio Ghibli: vàng hồng, đào san hô, tím oải hương,
// phản chiếu mây chiều & trụ nắng vàng, cồn cát ngầm, khảm Cổng Mặt Trời Chìm (V20)!
// ============================================================

function drawSolarCompassMedallion(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);

  radialWash(c, 0, 0, radius * 1.45, [
    [0, 'rgba(253, 224, 130, 0.32)'],
    [0.6, 'rgba(244, 114, 182, 0.16)'],
    [1, 'rgba(244, 114, 182, 0)'],
  ]);

  const outerG = c.createRadialGradient(-radius * 0.25, -radius * 0.25, radius * 0.1, 0, 0, radius);
  outerG.addColorStop(0, '#fffaf0');
  outerG.addColorStop(0.7, '#fbe4c4');
  outerG.addColorStop(1, '#e8b694');
  c.fillStyle = outerG;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(164, 86, 68, 0.62)';
  c.lineWidth = 2.0;
  c.stroke();

  // 16 tia phân múi đá vàng hồng
  c.strokeStyle = 'rgba(186, 108, 78, 0.45)';
  c.lineWidth = 1.05;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    c.beginPath();
    c.moveTo(Math.cos(a) * radius * 0.74, Math.sin(a) * radius * 0.74);
    c.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
    c.stroke();
  }

  // Vòng khảm vàng hồng – san hô
  const ringG = c.createLinearGradient(-radius, -radius, radius, radius);
  ringG.addColorStop(0, '#fbbf24');
  ringG.addColorStop(0.5, '#fb7185');
  ringG.addColorStop(1, '#f59e0b');
  c.fillStyle = ringG;
  c.beginPath();
  c.arc(0, 0, radius * 0.74, 0, Math.PI * 2);
  c.fill();

  c.fillStyle = '#fff5e6';
  c.beginPath();
  c.arc(0, 0, radius * 0.60, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(180, 92, 66, 0.45)';
  c.lineWidth = 1.1;
  c.stroke();

  // 8 cánh mặt trời hoàng kim
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const len = radius * (isMajor ? 0.56 : 0.44);
    const wid = radius * (isMajor ? 0.13 : 0.095);
    c.save();
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, -len);
    c.lineTo(wid, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fillStyle = isMajor ? '#f59e0b' : '#fda4af';
    c.fill();
    c.beginPath();
    c.moveTo(0, -len);
    c.lineTo(-wid, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fillStyle = isMajor ? '#fde68a' : '#f472b6';
    c.fill();
    c.restore();
  }

  c.fillStyle = '#fde047';
  c.strokeStyle = '#9a3412';
  c.lineWidth = 1.15;
  c.beginPath();
  c.arc(0, 0, radius * 0.16, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.fillStyle = '#fffef5';
  c.beginPath();
  c.arc(-radius * 0.04, -radius * 0.04, radius * 0.06, 0, Math.PI * 2);
  c.fill();

  c.restore();
}

function drawSubmergedSunGateMosaic(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);

  radialWash(c, 0, 0, radius * 1.45, [
    [0, 'rgba(255, 240, 178, 0.56)'],
    [0.45, 'rgba(251, 182, 122, 0.34)'],
    [0.78, 'rgba(244, 114, 182, 0.16)'],
    [1, 'rgba(244, 114, 182, 0)'],
  ]);

  // Các vòng khảm cổ đồng tâm chìm dưới làn nước gương nông
  for (const [r, lw, col, dash] of [
    [radius * 1.0, 5.5, 'rgba(255, 232, 175, 0.42)', []],
    [radius * 0.86, 2.2, 'rgba(254, 249, 195, 0.58)', [10, 8]],
    [radius * 0.68, 4.0, 'rgba(251, 168, 122, 0.38)', []],
    [radius * 0.48, 2.0, 'rgba(255, 244, 210, 0.62)', [6, 6]],
    [radius * 0.28, 3.0, 'rgba(253, 224, 71, 0.54)', []],
  ] as [number, number, string, number[]][]) {
    c.save();
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.setLineDash(dash);
    c.beginPath();
    c.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  // 16 tia nắng khảm vàng lan từ trung tâm Cổng Mặt Trời Chìm
  c.strokeStyle = 'rgba(255, 242, 194, 0.38)';
  c.lineWidth = 2.0;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    c.beginPath();
    c.moveTo(Math.cos(a) * radius * 0.30, Math.sin(a) * radius * 0.22);
    c.lineTo(Math.cos(a) * radius * 0.96, Math.sin(a) * radius * 0.69);
    c.stroke();
  }

  c.restore();
}

export function renderSunsetMirageTerrainCanvas(m: MapData): HTMLCanvasElement {
  const { w, h } = m.info;
  const W = w * TILE_HD;
  const H = h * TILE_HD;
  const rnd = mulberry32(20260819);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = true;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  const isDockAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const t = m.ground[y][x];
    return t === TILE.DOCK || t === TILE.DOCK_EDGE;
  };
  const isNaturalLandAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const t = m.ground[y][x];
    return !isWaterTile(t) && t !== TILE.DOCK && t !== TILE.DOCK_EDGE;
  };

  const fw = w * SUB;
  const fh = h * SUB;
  const rawLand = new Float32Array(fw * fh);
  const rawPath = new Float32Array(fw * fh);
  const rawPlaza = new Float32Array(fw * fh);

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      const isL = isNaturalLandAt(tx, ty) ? 1 : 0;
      const isPlz = t === TILE.PLAZA || t === TILE.STONE || t === TILE.STONE2 ? 1 : 0;
      const isPth = isPlz || t === TILE.PATH ? 1 : 0;
      for (let sy = 0; sy < SUB; sy++) {
        const row = (ty * SUB + sy) * fw + tx * SUB;
        for (let sx = 0; sx < SUB; sx++) {
          rawLand[row + sx] = isL;
          rawPath[row + sx] = isPth;
          rawPlaza[row + sx] = isPlz;
        }
      }
    }
  }

  const landField = blurField(rawLand, fw, fh, 4, 3);
  for (let y = 0; y < fh; y++) {
    const ty = y / SUB;
    for (let x = 0; x < fw; x++) {
      const idx = y * fw + x;
      const v = landField[idx];
      if (v > 0.08 && v < 0.92) {
        const tx = x / SUB;
        const wob =
          Math.sin(tx * 0.46 + ty * 0.36) * 0.024 +
          Math.cos(tx * 0.30 - ty * 0.50) * 0.018;
        landField[idx] = clamp(v + wob, 0, 1);
      }
    }
  }
  const pathField = blurField(rawPath, fw, fh, 3, 2);
  const plazaField = blurField(rawPlaza, fw, fh, 3, 2);

  // =========================================================================
  // LỚP 1: MẶT BIỂN GƯƠNG HOÀNG HÔN STUDIO GHIBLI (ĐÀO · VÀNG HỒNG · HỔ PHÁCH · TÍM CHIỀU)
  // =========================================================================
  const skyMirror = c.createLinearGradient(0, H, W, 0);
  skyMirror.addColorStop(0, '#4f447a');
  skyMirror.addColorStop(0.22, '#9d628c');
  skyMirror.addColorStop(0.46, '#df828c');
  skyMirror.addColorStop(0.68, '#f5a882');
  skyMirror.addColorStop(0.86, '#fdd095');
  skyMirror.addColorStop(1, '#f9c28a');
  c.fillStyle = skyMirror;
  c.fillRect(0, 0, W, H);

  // Chuyển sắc tím hoàng hôn êm dịu ở góc Tây Bắc & Đông Nam tạo chiều sâu viễn dương
  radialWash(c, 8 * TILE_HD, 8 * TILE_HD, 24 * TILE_HD, [
    [0, 'rgba(66, 56, 118, 0.72)'],
    [0.55, 'rgba(126, 78, 128, 0.34)'],
    [1, 'rgba(126, 78, 128, 0)'],
  ]);
  radialWash(c, 64 * TILE_HD, 45 * TILE_HD, 22 * TILE_HD, [
    [0, 'rgba(78, 54, 114, 0.68)'],
    [0.55, 'rgba(164, 88, 120, 0.30)'],
    [1, 'rgba(164, 88, 120, 0)'],
  ]);

  // Vầng phản chiếu Mặt Trời Hoàng Kim khổng lồ phía sau Cổng Mặt Trời Chìm (V20)
  radialWash(c, 50.5 * TILE_HD, 8.5 * TILE_HD, 26 * TILE_HD, [
    [0, 'rgba(255, 250, 218, 0.72)'],
    [0.24, 'rgba(254, 218, 138, 0.52)'],
    [0.56, 'rgba(251, 146, 118, 0.24)'],
    [1, 'rgba(251, 146, 118, 0)'],
  ]);
  // Đĩa mặt trời phản chiếu mềm trên mặt gương nước Bắc
  radialWash(c, 48.0 * TILE_HD, 6.2 * TILE_HD, 6.2 * TILE_HD, [
    [0, 'rgba(255, 254, 240, 0.85)'],
    [0.65, 'rgba(254, 224, 140, 0.48)'],
    [1, 'rgba(254, 224, 140, 0)'],
  ]);

  // Mây chiều pastel Ghibli phản chiếu trực tiếp lên mặt biển phẳng như gương
  const drawMirroredCloud = (cx: number, cy: number, scale: number, alpha: number) => {
    c.save();
    c.translate(cx * TILE_HD, cy * TILE_HD);
    const puffs: [number, number, number, number][] = [
      [-58, 6, 46, 18],
      [-18, -8, 58, 24],
      [26, -4, 52, 22],
      [64, 8, 40, 16],
      [4, 10, 68, 18],
    ];
    for (const [ox, oy, rx, ry] of puffs) {
      c.fillStyle = `rgba(232, 120, 142, ${alpha * 0.55})`;
      c.beginPath();
      c.ellipse(ox * scale, (oy + 7) * scale, rx * scale, ry * scale, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = `rgba(255, 232, 206, ${alpha})`;
      c.beginPath();
      c.ellipse(ox * scale, oy * scale, rx * scale * 0.96, ry * scale * 0.88, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = `rgba(255, 250, 232, ${alpha * 0.72})`;
      c.beginPath();
      c.ellipse(ox * scale + 4, (oy - 4) * scale, rx * scale * 0.58, ry * scale * 0.44, 0, 0, Math.PI * 2);
      c.fill();
    }
    c.restore();
  };
  drawMirroredCloud(18, 12, 1.35, 0.24);
  drawMirroredCloud(34, 9, 1.15, 0.28);
  drawMirroredCloud(11, 20, 0.95, 0.20);
  drawMirroredCloud(29, 20, 1.05, 0.25);
  drawMirroredCloud(56, 33, 1.45, 0.24);
  drawMirroredCloud(45, 44, 1.25, 0.20);
  drawMirroredCloud(26, 46, 0.95, 0.18);
  drawMirroredCloud(62, 6, 1.0, 0.26);

  // Trụ nắng phản chiếu lấp lánh chạy chéo xuyên qua Trạm Ngắm Gương Trời (36, 26)!
  c.save();
  const pillarG = c.createLinearGradient(50 * TILE_HD, 4 * TILE_HD, 28 * TILE_HD, 49 * TILE_HD);
  pillarG.addColorStop(0, 'rgba(255, 250, 220, 0.44)');
  pillarG.addColorStop(0.45, 'rgba(254, 218, 146, 0.34)');
  pillarG.addColorStop(0.8, 'rgba(253, 164, 140, 0.18)');
  pillarG.addColorStop(1, 'rgba(253, 164, 140, 0)');
  c.fillStyle = pillarG;
  c.beginPath();
  c.moveTo(43 * TILE_HD, 0);
  c.lineTo(56 * TILE_HD, 0);
  c.lineTo(39 * TILE_HD, H);
  c.lineTo(22 * TILE_HD, H);
  c.closePath();
  c.fill();
  for (let i = 0; i < 95; i++) {
    const k = rnd();
    const py = k * H;
    const centerX = (49.5 - k * 19.0) * TILE_HD + (rnd() - 0.5) * (110 + k * 150);
    const barW = 24 + rnd() * (68 + k * 40);
    const barH = 2.0 + rnd() * 2.4;
    c.fillStyle = i % 3 === 0 ? 'rgba(255, 254, 236, 0.52)' : 'rgba(254, 224, 152, 0.36)';
    roundRectCorners(c, centerX - barW / 2, py, barW, barH, 1.5, 1.5, 1.5, 1.5);
    c.fill();
  }
  c.restore();

  // Cồn cát ngầm ánh vàng lấp lánh dưới mặt nước gương (thuyền lướt qua tự do!)
  for (const [sx, sy, rx, ry, rot] of [
    [17, 13, 5.2, 2.5, -0.22],
    [29, 13, 4.4, 2.0, 0.18],
    [57, 36, 6.2, 2.8, -0.35],
    [47, 45, 5.0, 2.2, 0.14],
    [26, 44, 3.8, 1.8, -0.18],
    [65, 24, 3.6, 2.1, 0.3],
  ] as const) {
    c.save();
    c.translate(sx * TILE_HD, sy * TILE_HD);
    c.rotate(rot);
    const sg = c.createRadialGradient(0, 0, 8, 0, 0, rx * TILE_HD);
    sg.addColorStop(0, 'rgba(254, 226, 168, 0.44)');
    sg.addColorStop(0.55, 'rgba(250, 190, 140, 0.22)');
    sg.addColorStop(1, 'rgba(250, 190, 140, 0)');
    c.fillStyle = sg;
    c.beginPath();
    c.ellipse(0, 0, rx * TILE_HD, ry * TILE_HD, 0, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  // Khảm đá Cổng Mặt Trời Chìm đồng tâm phát sáng tại V20 (52.0, 13.8)!
  drawSubmergedSunGateMosaic(c, 52.0 * TILE_HD, 13.8 * TILE_HD, 4.9 * TILE_HD);

  // Gợn sóng phản chiếu hoàng hôn vẽ tay khắp mặt biển gương
  for (let i = 0; i < 310; i++) {
    const tx = 1.5 + rnd() * (w - 3);
    const ty = 1.5 + rnd() * (h - 3);
    if (!isWaterTile(m.ground[Math.floor(ty)]?.[Math.floor(tx)])) continue;
    const px = tx * TILE_HD;
    const py = ty * TILE_HD;
    const span = 16 + rnd() * 28;
    c.strokeStyle =
      i % 3 === 0
        ? 'rgba(255, 250, 232, 0.34)'
        : i % 3 === 1
          ? 'rgba(254, 215, 170, 0.28)'
          : 'rgba(251, 182, 206, 0.24)';
    c.lineWidth = 1.2 + rnd() * 0.7;
    c.beginPath();
    c.moveTo(px - span * 0.5, py);
    c.quadraticCurveTo(px, py - 1.6 - rnd() * 1.1, px + span * 0.5, py);
    c.stroke();
  }

  // =========================================================================
  // LỚP 2: DẢI NƯỚC NÔNG ÁNH NGỌC TRAI & BỌT SÓNG MỊN 2 LỚP
  // =========================================================================
  const maskW = w * 8;
  const maskH = h * 8;
  const shallowGlow = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => (v >= 0.52 ? 0 : smoothstep(0.08, 0.45, v) * 0.42),
    [255, 236, 198],
    w,
    h,
  );
  c.drawImage(shallowGlow, 0, 0, W, H);

  const pearlFoam = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => {
      const inner = Math.exp(-Math.pow((v - 0.425) / 0.044, 2)) * 0.62;
      const outer = Math.exp(-Math.pow((v - 0.28) / 0.036, 2)) * 0.26;
      return Math.min(1, inner + outer);
    },
    [255, 249, 238],
    w,
    h,
  );
  c.drawImage(pearlFoam, 0, 0, W, H);

  // =========================================================================
  // LỚP 3: BÓNG NƯỚC ẤM & GỜ CỒN CÁT VÀNG HỒNG 2.5D
  // =========================================================================
  const dropShadow = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.42, 0.54, v) * 0.26,
    [118, 48, 66],
    w,
    h,
  );
  c.drawImage(dropShadow, 0, 9.5, W, H);

  const bankMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.46, 0.54, v),
    [208, 144, 118],
    w,
    h,
  );
  c.drawImage(bankMask, 0, 5.5, W, H);

  // =========================================================================
  // LỚP 4: BÃI CÁT VÀNG HỒNG – KEM ĐÀO HỮU CƠ & CÁNH HOA HOÀNG HÔN
  // =========================================================================
  const landCv = makeTempCanvas();
  landCv.width = W;
  landCv.height = H;
  const lc = landCv.getContext('2d')!;
  const sandGrad = lc.createLinearGradient(0, H, W, 0);
  sandGrad.addColorStop(0, '#f3cbb3');
  sandGrad.addColorStop(0.5, '#fae0c4');
  sandGrad.addColorStop(1, '#fdead0');
  lc.fillStyle = sandGrad;
  lc.fillRect(0, 0, W, H);

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isNaturalLandAt(tx, ty)) continue;
      const t = m.ground[ty][tx];
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      if (t === TILE.SAND || t === TILE.SAND2 || t === TILE.PETALS) {
        lc.fillStyle =
          (tx + ty) % 2 === 0 ? 'rgba(255, 248, 232, 0.36)' : 'rgba(234, 166, 142, 0.22)';
        lc.beginPath();
        lc.ellipse(bx + 16, by + 16, 15, 10, (rnd() - 0.5) * 0.5, 0, Math.PI * 2);
        lc.fill();
        // Vân sóng cát gió chiều mảnh dịu
        if ((tx * 7 + ty * 11) % 3 === 0) {
          lc.strokeStyle = 'rgba(204, 138, 112, 0.28)';
          lc.lineWidth = 1.1;
          lc.beginPath();
          lc.moveTo(bx + 4, by + 16);
          lc.quadraticCurveTo(bx + 16, by + 12.5, bx + 28, by + 16.5);
          lc.stroke();
        }
        // Hạt cát ánh vàng lấp lánh
        if (rnd() < 0.65) {
          lc.fillStyle = 'rgba(255, 250, 224, 0.78)';
          lc.beginPath();
          lc.arc(bx + 5 + rnd() * 22, by + 5 + rnd() * 22, 1.0, 0, Math.PI * 2);
          lc.fill();
        }
        if (t === TILE.PETALS) {
          const pCols = ['#fff1f2', '#fecdd3', '#fda4af', '#fed7aa'];
          for (let p = 0; p < 5; p++) {
            lc.save();
            lc.translate(bx + 4 + rnd() * 24, by + 4 + rnd() * 24);
            lc.rotate(rnd() * Math.PI);
            lc.fillStyle = pCols[p % pCols.length];
            lc.beginPath();
            lc.ellipse(0, 0, 2.3, 1.3, 0, 0, Math.PI * 2);
            lc.fill();
            lc.restore();
          }
        }
      }
    }
  }

  const landMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.475, 0.525, v),
    [255, 255, 255],
    w,
    h,
  );
  lc.globalCompositeOperation = 'destination-in';
  lc.drawImage(landMask, 0, 0, W, H);
  lc.globalCompositeOperation = 'source-over';
  c.drawImage(landCv, 0, 0);

  // =========================================================================
  // LỚP 5: VIỀN BỜ CÁT VÀNG HỒNG & ÁNH NẮNG SÁNG MỊN
  // =========================================================================
  const rimW = w * 16;
  const rimH = h * 16;
  const rimCv = makeTempCanvas();
  rimCv.width = rimW;
  rimCv.height = rimH;
  const rCtx = rimCv.getContext('2d')!;
  const rImg = rCtx.createImageData(rimW, rimH);
  const rd = rImg.data;
  for (let y = 0; y < rimH; y++) {
    const fy = ((y + 0.5) / rimH) * fh - 0.5;
    for (let x = 0; x < rimW; x++) {
      const fx = ((x + 0.5) / rimW) * fw - 0.5;
      const v = sampleBilinear(landField, fw, fh, fx, fy);
      if (v < 0.42 || v > 0.62) continue;
      const edge = Math.exp(-Math.pow((v - 0.5) / 0.024, 2)) * 0.34;
      const crest = Math.exp(-Math.pow((v - 0.555) / 0.028, 2)) * 0.30;
      const idx = (y * rimW + x) * 4;
      if (edge >= crest) {
        rd[idx] = 158;
        rd[idx + 1] = 88;
        rd[idx + 2] = 74;
        rd[idx + 3] = Math.round(edge * 255);
      } else {
        rd[idx] = 255;
        rd[idx + 1] = 248;
        rd[idx + 2] = 230;
        rd[idx + 3] = Math.round(crest * 255);
      }
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  c.drawImage(rimCv, 0, 0, W, H);

  // =========================================================================
  // LỚP 6: LỐI ĐÁ SA THẠCH NGÀ, QUẢNG TRƯỜNG & LA BÀN MẶT TRỜI
  // =========================================================================
  const pathCv = makeTempCanvas();
  pathCv.width = W;
  pathCv.height = H;
  const pc = pathCv.getContext('2d')!;
  pc.fillStyle = '#f8e6ce';
  pc.fillRect(0, 0, W, H);
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      if (t !== TILE.PATH && t !== TILE.PLAZA) continue;
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      pc.fillStyle = (tx + ty) % 2 === 0 ? 'rgba(255, 250, 240, 0.52)' : 'rgba(242, 198, 168, 0.30)';
      pc.beginPath();
      pc.ellipse(bx + 16, by + 16, 14.5, 10.5, (rnd() - 0.5) * 0.5, 0, Math.PI * 2);
      pc.fill();
    }
  }
  const pathMask = buildMaskCanvas(
    pathField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return smoothstep(0.42, 0.56, v) * smoothstep(0.50, 0.56, lv);
    },
    [255, 255, 255],
    w,
    h,
  );
  pc.globalCompositeOperation = 'destination-in';
  pc.drawImage(pathMask, 0, 0, W, H);
  pc.globalCompositeOperation = 'source-over';
  c.drawImage(pathCv, 0, 0);

  const plazaCv = makeTempCanvas();
  plazaCv.width = W;
  plazaCv.height = H;
  const plc = plazaCv.getContext('2d')!;
  plc.fillStyle = '#f7e4cc';
  plc.fillRect(0, 0, W, H);
  const ivoryPavers = ['#fff6e8', '#fae8d2', '#f6dbc2', '#fdf2e0', '#f4d3b8'];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (m.ground[ty][tx] !== TILE.PLAZA) continue;
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      const pavers: [number, number, number, number, number][] = [
        [1.5, 1.5, 13.5, 9.2, 3.8],
        [16.5, 1.5, 14.0, 9.2, 3.8],
        [1.5, 12.2, 9.5, 8.6, 3.4],
        [12.5, 12.0, 12.0, 8.8, 3.8],
        [25.8, 12.2, 5.0, 8.6, 2.4],
        [1.5, 22.2, 14.8, 8.4, 3.6],
        [17.8, 22.2, 12.8, 8.4, 3.6],
      ];
      for (let k = 0; k < pavers.length; k++) {
        const [ox, oy, pw, ph, rr] = pavers[k];
        plc.fillStyle = ivoryPavers[(tx * 5 + ty * 3 + k) % ivoryPavers.length];
        plc.strokeStyle = 'rgba(182, 116, 94, 0.44)';
        plc.lineWidth = 0.85;
        roundRectCorners(plc, bx + ox, by + oy, pw, ph, rr, rr, rr, rr);
        plc.fill();
        plc.stroke();
        plc.fillStyle = 'rgba(255, 254, 246, 0.62)';
        roundRectCorners(plc, bx + ox + 1.4, by + oy + 1.0, Math.max(2, pw - 2.8), 1.9, 1, 1, 1, 1);
        plc.fill();
      }
    }
  }
  const plazaMask = buildMaskCanvas(
    plazaField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return smoothstep(0.42, 0.56, v) * smoothstep(0.51, 0.57, lv);
    },
    [255, 255, 255],
    w,
    h,
  );
  plc.globalCompositeOperation = 'destination-in';
  plc.drawImage(plazaMask, 0, 0, W, H);
  plc.globalCompositeOperation = 'source-over';
  c.drawImage(plazaCv, 0, 0);

  // La Bàn Mặt Trời tại Bến Gương Vàng (18.0, 35.5) + đĩa nắng nhỏ tại V19 (35.5, 38.0) & V20 (60.0, 16.5)
  drawSolarCompassMedallion(c, 18.0 * TILE_HD, 35.5 * TILE_HD, 46);
  drawSolarCompassMedallion(c, 35.5 * TILE_HD, 38.0 * TILE_HD, 28);
  drawSolarCompassMedallion(c, 60.0 * TILE_HD, 16.5 * TILE_HD, 34);

  // =========================================================================
  // LỚP 7: CẦU GỖ KEM–HỔ PHÁCH PHẢN CHIẾU TRÊN BIỂN GƯƠNG
  // =========================================================================
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      if (isWaterTile(m.ground[ty + 1]?.[tx])) {
        c.fillStyle = 'rgba(116, 48, 66, 0.28)';
        roundRectCorners(c, px - 2, py + TILE_HD - 2, TILE_HD + 4, 18, 6, 6, 8, 8);
        c.fill();
      }
      if (isWaterTile(m.ground[ty]?.[tx + 1])) {
        c.fillStyle = 'rgba(116, 48, 66, 0.18)';
        roundRectCorners(c, px + TILE_HD - 2, py + 2, 9, TILE_HD + 4, 4, 5, 5, 4);
        c.fill();
      }
      if (isWaterTile(m.ground[ty]?.[tx - 1])) {
        c.fillStyle = 'rgba(116, 48, 66, 0.16)';
        roundRectCorners(c, px - 7, py + 2, 9, TILE_HD + 4, 5, 4, 4, 5);
        c.fill();
      }
    }
  }

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      if (!isDockAt(tx, ty + 1) && isWaterTile(m.ground[ty + 1]?.[tx])) {
        for (const ox of [5.5, 22.5]) {
          const pg = c.createLinearGradient(px + ox, py + TILE_HD, px + ox + 4.4, py + TILE_HD);
          pg.addColorStop(0, '#deb07e');
          pg.addColorStop(0.55, '#b67d54');
          pg.addColorStop(1, '#845238');
          c.fillStyle = pg;
          c.strokeStyle = '#5a3424';
          c.lineWidth = 0.95;
          roundRectCorners(c, px + ox, py + TILE_HD + 2, 4.4, 12, 1.5, 1.5, 2.0, 2.0);
          c.fill();
          c.stroke();
          // Đai vàng đồng ánh nắng
          c.fillStyle = '#fde078';
          c.fillRect(px + ox - 0.3, py + TILE_HD + 6.5, 5.0, 1.7);
          // Vòng sóng ngọc trai
          c.strokeStyle = 'rgba(255, 248, 232, 0.80)';
          c.lineWidth = 1.25;
          c.beginPath();
          c.ellipse(px + ox + 2.2, py + TILE_HD + 13.4, 5.6, 1.9, 0, 0, Math.PI * 2);
          c.stroke();
        }
        const fg = c.createLinearGradient(0, py + TILE_HD - 2, 0, py + TILE_HD + 8);
        fg.addColorStop(0, '#e3b27e');
        fg.addColorStop(0.4, '#bd8358');
        fg.addColorStop(1, '#8a553c');
        c.fillStyle = fg;
        c.strokeStyle = '#5c3526';
        c.lineWidth = 1.0;
        roundRectCorners(c, px, py + TILE_HD - 2, TILE_HD, 9.2, 0, 0, 2.5, 2.5);
        c.fill();
        c.stroke();
      }
    }
  }

  const cornerBollards: [number, number][] = [];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const nD = isDockAt(tx, ty - 1);
      const sD = isDockAt(tx, ty + 1);
      const wD = isDockAt(tx - 1, ty);
      const eD = isDockAt(tx + 1, ty);
      const nW = isWaterTile(m.ground[ty - 1]?.[tx]);
      const sW = isWaterTile(m.ground[ty + 1]?.[tx]);
      const wW = isWaterTile(m.ground[ty]?.[tx - 1]);
      const eW = isWaterTile(m.ground[ty]?.[tx + 1]);

      const tl = !nD && !wD ? 5.5 : 0;
      const tr = !nD && !eD ? 5.5 : 0;
      const br = !sD && !eD ? 5.5 : 0;
      const bl = !sD && !wD ? 5.5 : 0;
      if (!nD && !wD && (nW || wW)) cornerBollards.push([px + 5.5, py + 5.5]);
      if (!nD && !eD && (nW || eW)) cornerBollards.push([px + TILE_HD - 5.5, py + 5.5]);
      if (!sD && !wD && (sW || wW)) cornerBollards.push([px + 5.5, py + TILE_HD - 5.5]);
      if (!sD && !eD && (sW || eW)) cornerBollards.push([px + TILE_HD - 5.5, py + TILE_HD - 5.5]);

      c.save();
      roundRectCorners(c, px, py, TILE_HD, TILE_HD, tl, tr, br, bl);
      c.clip();
      c.fillStyle = '#925b42';
      c.fillRect(px, py, TILE_HD, TILE_HD);

      const jointOffsets = [18, 7, 23, 12];
      for (let row = 0; row < 4; row++) {
        const y0 = py + row * 8;
        const warm = (row + tx + ty) % 2 === 0;
        const pg = c.createLinearGradient(0, y0, 0, y0 + 7.4);
        pg.addColorStop(0, warm ? '#fce5c2' : '#f7d8b2');
        pg.addColorStop(0.32, warm ? '#f0c796' : '#e8b988');
        pg.addColorStop(0.86, warm ? '#d9a472' : '#cf9666');
        pg.addColorStop(1, '#b67d52');
        c.fillStyle = pg;
        roundRectCorners(c, px + 0.3, y0 + 0.35, TILE_HD - 0.6, 7.1, 1.35, 1.35, 1.35, 1.35);
        c.fill();

        c.fillStyle = 'rgba(255, 252, 240, 0.56)';
        c.fillRect(px + 1.2, y0 + 0.85, TILE_HD - 2.4, 1.15);

        const jx = px + ((jointOffsets[row] + (tx * 5 + ty * 3)) % 22) + 5;
        c.strokeStyle = 'rgba(132, 78, 52, 0.44)';
        c.lineWidth = 0.8;
        c.beginPath();
        c.moveTo(jx, y0 + 0.6);
        c.lineTo(jx, y0 + 7.2);
        c.stroke();
        for (const nx of [jx - 2.3, jx + 2.3]) {
          c.fillStyle = '#d97706';
          c.beginPath();
          c.arc(nx, y0 + 3.9, 0.82, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Viền nắng vàng ròng dọc mép ngoài sàn cầu
      c.fillStyle = 'rgba(254, 243, 199, 0.65)';
      if (!nD && nW) c.fillRect(px, py, TILE_HD, 2.4);
      if (!sD && sW) c.fillRect(px, py + TILE_HD - 2.4, TILE_HD, 2.4);
      if (!wD && wW) c.fillRect(px, py, 2.4, TILE_HD);
      if (!eD && eW) c.fillRect(px + TILE_HD - 2.4, py, 2.4, TILE_HD);
      c.restore();

      c.strokeStyle = 'rgba(116, 62, 46, 0.58)';
      c.lineWidth = 1.2;
      if (!nD) { c.beginPath(); c.moveTo(px + tl, py + 0.5); c.lineTo(px + TILE_HD - tr, py + 0.5); c.stroke(); }
      if (!sD) { c.beginPath(); c.moveTo(px + bl, py + TILE_HD - 0.5); c.lineTo(px + TILE_HD - br, py + TILE_HD - 0.5); c.stroke(); }
      if (!wD) { c.beginPath(); c.moveTo(px + 0.5, py + tl); c.lineTo(px + 0.5, py + TILE_HD - bl); c.stroke(); }
      if (!eD) { c.beginPath(); c.moveTo(px + TILE_HD - 0.5, py + tr); c.lineTo(px + TILE_HD - 0.5, py + TILE_HD - br); c.stroke(); }
    }
  }

  for (const [bx, by] of cornerBollards) {
    c.fillStyle = 'rgba(104, 48, 56, 0.28)';
    c.beginPath();
    c.ellipse(bx + 0.8, by + 2.2, 4.5, 3.2, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = '#fef3c7';
    c.lineWidth = 2.0;
    c.beginPath();
    c.arc(bx, by + 0.8, 3.7, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#e4ad74';
    c.strokeStyle = '#6c3c28';
    c.lineWidth = 0.9;
    c.beginPath();
    c.arc(bx, by, 2.7, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#fef08a';
    c.beginPath();
    c.arc(bx - 0.4, by - 0.5, 1.2, 0, Math.PI * 2);
    c.fill();
  }

  return canvas;
}

// ============================================================
// MAP #6: ĐẦM TINH VÂN SAO BĂNG (`starfall_abyss` — 2× HD 2304×1664)
// Đầm vũ trụ chàm-tím phản chiếu dải tinh vân lam/hồng/ngọc, sao trời lấp lánh,
// vòng miệng thiên thạch phát sáng tại V22, đảo đá obsidian viền pha lê & la bàn đá mặt trăng!
// ============================================================

function drawMoonstoneCompassMedallion(c: Ctx, cx: number, cy: number, radius: number, showInnerGalaxy = false) {
  c.save();
  c.translate(cx, cy);

  radialWash(c, 0, 0, radius * 1.55, [
    [0, 'rgba(34, 211, 238, 0.34)'],
    [0.52, 'rgba(168, 85, 247, 0.22)'],
    [1, 'rgba(79, 70, 229, 0)'],
  ]);

  // Đĩa đá mặt trăng bạc-oải hương ngoài cùng
  const rimG = c.createRadialGradient(-radius * 0.2, -radius * 0.2, radius * 0.1, 0, 0, radius);
  rimG.addColorStop(0, '#eef2ff');
  rimG.addColorStop(0.75, '#c7d2fe');
  rimG.addColorStop(1, '#818cf8');
  c.fillStyle = rimG;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(103, 232, 249, 0.85)';
  c.lineWidth = 2.0;
  c.stroke();

  // 12 vạch chia cung hoàng đạo
  c.strokeStyle = 'rgba(49, 46, 129, 0.58)';
  c.lineWidth = 1.25;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    c.beginPath();
    c.moveTo(Math.cos(a) * radius * 0.78, Math.sin(a) * radius * 0.78);
    c.lineTo(Math.cos(a) * radius * 0.98, Math.sin(a) * radius * 0.98);
    c.stroke();
  }

  // Lòng thiên văn màu chàm đêm sâu
  const coreG = c.createRadialGradient(0, 0, 2, 0, 0, radius * 0.78);
  coreG.addColorStop(0, '#312e81');
  coreG.addColorStop(0.6, '#1e1b4b');
  coreG.addColorStop(1, '#0f102e');
  c.fillStyle = coreG;
  c.beginPath();
  c.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(232, 121, 249, 0.65)';
  c.lineWidth = 1.4;
  c.stroke();

  // Vòng quỹ đạo tinh tú đứt nét
  c.save();
  c.strokeStyle = 'rgba(165, 243, 252, 0.58)';
  c.lineWidth = 1.1;
  c.setLineDash([5, 5]);
  c.beginPath();
  c.arc(0, 0, radius * 0.56, 0, Math.PI * 2);
  c.stroke();
  c.restore();

  if (showInnerGalaxy) {
    for (let s = 0; s < 3; s++) {
      c.save();
      c.rotate((s * Math.PI * 2) / 3);
      c.strokeStyle = s % 2 === 0 ? 'rgba(34, 211, 238, 0.52)' : 'rgba(232, 121, 249, 0.48)';
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(radius * 0.22, 0, radius * 0.34, 0.2, Math.PI * 1.05);
      c.stroke();
      c.restore();
    }
  }

  // Ngôi sao la bàn 8 cánh ánh trăng – lục lam – tím hồng
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const len = radius * (isMajor ? 0.68 : 0.46);
    const wid = radius * (isMajor ? 0.13 : 0.085);
    c.save();
    c.rotate(a);
    c.beginPath();
    c.moveTo(0, -len);
    c.lineTo(wid, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fillStyle = isMajor ? '#22d3ee' : '#e879f9';
    c.fill();
    c.beginPath();
    c.moveTo(0, -len);
    c.lineTo(-wid, 0);
    c.lineTo(0, 0);
    c.closePath();
    c.fillStyle = isMajor ? '#e0f2fe' : '#c4b5fd';
    c.fill();
    c.restore();
  }

  // 4 chấm ngọc quỹ đạo
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    c.fillStyle = i % 2 === 0 ? '#67e8f9' : '#f0abfc';
    c.beginPath();
    c.arc(Math.cos(a) * radius * 0.56, Math.sin(a) * radius * 0.56, 2.6, 0, Math.PI * 2);
    c.fill();
  }

  c.fillStyle = '#fef9c3';
  c.beginPath();
  c.arc(0, 0, radius * 0.13, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(0, 0, radius * 0.06, 0, Math.PI * 2);
  c.fill();

  c.restore();
}

function drawMeteoriteCraterAbyss(c: Ctx, cx: number, cy: number, radius: number) {
  c.save();
  c.translate(cx, cy);

  radialWash(c, 0, 0, radius * 1.48, [
    [0, 'rgba(3, 2, 18, 0.96)'],
    [0.28, 'rgba(76, 29, 149, 0.62)'],
    [0.54, 'rgba(34, 211, 238, 0.36)'],
    [0.78, 'rgba(217, 70, 239, 0.22)'],
    [1, 'rgba(15, 23, 42, 0)'],
  ]);

  // Các vòng sóng xung kích thiên thạch đồng tâm phát sáng
  for (const [rx, ry, lw, col, dash] of [
    [radius * 1.18, radius * 0.72, 2.2, 'rgba(167, 139, 250, 0.42)', [12, 10]],
    [radius * 0.96, radius * 0.58, 4.5, 'rgba(34, 211, 238, 0.48)', []],
    [radius * 0.76, radius * 0.46, 2.4, 'rgba(232, 121, 249, 0.58)', [8, 7]],
    [radius * 0.56, radius * 0.34, 3.8, 'rgba(103, 232, 249, 0.68)', []],
    [radius * 0.36, radius * 0.22, 2.2, 'rgba(240, 171, 252, 0.80)', []],
    [radius * 0.20, radius * 0.12, 2.0, 'rgba(255, 255, 255, 0.88)', []],
  ] as [number, number, number, string, number[]][]) {
    c.save();
    c.strokeStyle = col;
    c.lineWidth = lw;
    c.setLineDash(dash);
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    c.stroke();
    c.restore();
  }

  // Vết nứt pha lê tỏa tròn quanh miệng hố sao băng
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + 0.12;
    c.strokeStyle = i % 2 === 0 ? 'rgba(103, 232, 249, 0.36)' : 'rgba(232, 121, 249, 0.30)';
    c.lineWidth = 1.6;
    c.beginPath();
    c.moveTo(Math.cos(a) * radius * 0.24, Math.sin(a) * radius * 0.15);
    c.lineTo(Math.cos(a) * radius * 1.04, Math.sin(a) * radius * 0.63);
    c.stroke();
  }

  c.restore();
}

export function renderStarfallAbyssTerrainCanvas(m: MapData): HTMLCanvasElement {
  const { w, h } = m.info;
  const W = w * TILE_HD;
  const H = h * TILE_HD;
  const rnd = mulberry32(20261122);

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = true;
  c.lineCap = 'round';
  c.lineJoin = 'round';

  const isDockAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const t = m.ground[y][x];
    return t === TILE.DOCK || t === TILE.DOCK_EDGE;
  };
  const isNaturalLandAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const t = m.ground[y][x];
    return !isWaterTile(t) && t !== TILE.DOCK && t !== TILE.DOCK_EDGE;
  };

  const fw = w * SUB;
  const fh = h * SUB;
  const rawLand = new Float32Array(fw * fh);
  const rawPath = new Float32Array(fw * fh);
  const rawPlaza = new Float32Array(fw * fh);

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      const isL = isNaturalLandAt(tx, ty) ? 1 : 0;
      const isPlz = t === TILE.PLAZA ? 1 : 0;
      const isPth = isPlz || t === TILE.PATH ? 1 : 0;
      for (let sy = 0; sy < SUB; sy++) {
        const row = (ty * SUB + sy) * fw + tx * SUB;
        for (let sx = 0; sx < SUB; sx++) {
          rawLand[row + sx] = isL;
          rawPath[row + sx] = isPth;
          rawPlaza[row + sx] = isPlz;
        }
      }
    }
  }

  const landField = blurField(rawLand, fw, fh, 4, 3);
  for (let y = 0; y < fh; y++) {
    const ty = y / SUB;
    for (let x = 0; x < fw; x++) {
      const idx = y * fw + x;
      const v = landField[idx];
      if (v > 0.08 && v < 0.92) {
        const tx = x / SUB;
        const wob =
          Math.sin(tx * 0.52 + ty * 0.38) * 0.025 +
          Math.cos(tx * 0.32 - ty * 0.54) * 0.020;
        landField[idx] = clamp(v + wob, 0, 1);
      }
    }
  }
  const pathField = blurField(rawPath, fw, fh, 3, 2);
  const plazaField = blurField(rawPlaza, fw, fh, 3, 2);

  // =========================================================================
  // LỚP 1: ĐẦM TINH VÂN VŨ TRỤ SÂU THẲM (CHÀM ĐÊM · TÍM · LAM NGỌC · HỒNG TINH VÂN)
  // =========================================================================
  const spaceGrad = c.createLinearGradient(0, 0, 0, H);
  spaceGrad.addColorStop(0, '#070720');
  spaceGrad.addColorStop(0.28, '#12113a');
  spaceGrad.addColorStop(0.58, '#191a4e');
  spaceGrad.addColorStop(1, '#0c0f30');
  c.fillStyle = spaceGrad;
  c.fillRect(0, 0, W, H);

  // Dải mây tinh vân phát sáng uốn chéo phản chiếu dưới làn nước
  const drawNebulaRibbon = (pts: [number, number][], w0: number, col0: string, col1: string) => {
    c.save();
    for (const [mul, col] of [
      [1.75, col0],
      [0.88, col1],
    ] as [number, string][]) {
      c.strokeStyle = col;
      c.lineWidth = w0 * mul;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(pts[0][0] * TILE_HD, pts[0][1] * TILE_HD);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = ((pts[i][0] + pts[i + 1][0]) * 0.5) * TILE_HD;
        const my = ((pts[i][1] + pts[i + 1][1]) * 0.5) * TILE_HD;
        c.quadraticCurveTo(pts[i][0] * TILE_HD, pts[i][1] * TILE_HD, mx, my);
      }
      const last = pts[pts.length - 1];
      c.lineTo(last[0] * TILE_HD, last[1] * TILE_HD);
      c.stroke();
    }
    c.restore();
  };
  drawNebulaRibbon(
    [
      [3, 46],
      [16, 35],
      [36, 27],
      [54, 17],
      [69, 6],
    ],
    130,
    'rgba(34, 211, 238, 0.09)',
    'rgba(45, 212, 191, 0.14)',
  );
  drawNebulaRibbon(
    [
      [4, 10],
      [20, 18],
      [36, 28],
      [53, 35],
      [68, 45],
    ],
    120,
    'rgba(192, 132, 252, 0.09)',
    'rgba(217, 70, 239, 0.13)',
  );

  // Các đám mây tinh vân màu nước rực rỡ phân tầng
  for (const [nx, ny, nr, c0, c1] of [
    [14, 14, 13, 'rgba(34, 211, 238, 0.24)', 'rgba(99, 102, 241, 0.10)'],
    [58, 14, 13, 'rgba(217, 70, 239, 0.24)', 'rgba(139, 92, 246, 0.10)'],
    [13, 36, 12, 'rgba(168, 85, 247, 0.24)', 'rgba(34, 211, 238, 0.10)'],
    [60, 36, 12, 'rgba(45, 212, 191, 0.24)', 'rgba(99, 102, 241, 0.10)'],
    [36, 27, 15, 'rgba(56, 189, 248, 0.26)', 'rgba(192, 132, 252, 0.12)'],
    [24, 34, 9, 'rgba(232, 121, 249, 0.18)', 'rgba(56, 189, 248, 0.08)'],
    [48, 34, 9, 'rgba(52, 211, 153, 0.18)', 'rgba(167, 139, 250, 0.08)'],
  ] as const) {
    radialWash(c, nx * TILE_HD, ny * TILE_HD, nr * TILE_HD, [
      [0, c0],
      [0.52, c1],
      [1, 'rgba(15, 23, 42, 0)'],
    ]);
  }

  // Vòng xoáy ngân hà mờ bao quanh Đảo Thiên Hà Trôi (V21: 36.0, 27.0)
  c.save();
  c.translate(36.0 * TILE_HD, 27.0 * TILE_HD);
  for (const [rx, ry, col] of [
    [11.2 * TILE_HD, 7.2 * TILE_HD, 'rgba(103, 232, 249, 0.22)'],
    [9.4 * TILE_HD, 6.0 * TILE_HD, 'rgba(232, 121, 249, 0.24)'],
  ] as [number, number, string][]) {
    c.strokeStyle = col;
    c.lineWidth = 2.0;
    c.setLineDash([12, 10]);
    c.beginPath();
    c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();

  // Hố Đen Pha Lê Sao Băng đồng tâm phát sáng tại V22 (36.0, 8.2)!
  drawMeteoriteCraterAbyss(c, 36.0 * TILE_HD, 8.2 * TILE_HD, 7.2 * TILE_HD);

  // Đường chòm sao mảnh phản chiếu trên mặt đầm Tây & Đông
  c.save();
  c.strokeStyle = 'rgba(165, 243, 252, 0.18)';
  c.lineWidth = 1.1;
  c.setLineDash([4, 6]);
  for (const chain of [
    [[7, 14], [12, 10], [18, 12], [21, 7]],
    [[51, 8], [56, 13], [62, 10], [66, 16]],
    [[6, 35], [11, 41], [15, 37]],
    [[57, 38], [62, 43], [67, 36]],
  ]) {
    c.beginPath();
    c.moveTo(chain[0][0] * TILE_HD, chain[0][1] * TILE_HD);
    for (let i = 1; i < chain.length; i++) c.lineTo(chain[i][0] * TILE_HD, chain[i][1] * TILE_HD);
    c.stroke();
  }
  c.restore();

  // Hàng trăm đốm sao trời lấp lánh phản chiếu dưới mặt nước
  const starPalette = ['#ffffff', '#a5f3fc', '#f0abfc', '#c4b5fd', '#fef08a', '#99f6e4'];
  for (let i = 0; i < 420; i++) {
    const px = (1 + rnd() * (w - 2)) * TILE_HD;
    const py = (1 + rnd() * (h - 2)) * TILE_HD;
    const col = starPalette[i % starPalette.length];
    const r = i % 14 === 0 ? 2.6 + rnd() * 1.4 : 0.9 + rnd() * 1.4;
    c.fillStyle = col;
    c.globalAlpha = i % 14 === 0 ? 0.78 : 0.25 + rnd() * 0.45;
    if (i % 14 === 0) {
      c.beginPath();
      c.moveTo(px, py - r * 2.1);
      c.quadraticCurveTo(px, py, px + r * 2.1, py);
      c.quadraticCurveTo(px, py, px, py + r * 2.1);
      c.quadraticCurveTo(px, py, px - r * 2.1, py);
      c.quadraticCurveTo(px, py, px, py - r * 2.1);
      c.fill();
    } else {
      c.beginPath();
      c.arc(px, py, r, 0, Math.PI * 2);
      c.fill();
    }
  }
  c.globalAlpha = 1;

  // Gợn sóng phản chiếu ánh sao
  for (let i = 0; i < 240; i++) {
    const tx = 1.5 + rnd() * (w - 3);
    const ty = 1.5 + rnd() * (h - 3);
    if (!isWaterTile(m.ground[Math.floor(ty)]?.[Math.floor(tx)])) continue;
    const px = tx * TILE_HD;
    const py = ty * TILE_HD;
    const span = 14 + rnd() * 24;
    c.strokeStyle =
      i % 3 === 0
        ? 'rgba(103, 232, 249, 0.24)'
        : i % 3 === 1
          ? 'rgba(232, 121, 249, 0.22)'
          : 'rgba(196, 181, 253, 0.22)';
    c.lineWidth = 1.15 + rnd() * 0.65;
    c.beginPath();
    c.moveTo(px - span * 0.5, py);
    c.quadraticCurveTo(px, py - 1.7, px + span * 0.5, py);
    c.stroke();
  }

  // =========================================================================
  // LỚP 2: HÀO QUANG NƯỚC DẠ QUANG & BỌT SÓNG ÁNH SAO 2 LỚP
  // =========================================================================
  const maskW = w * 8;
  const maskH = h * 8;
  const astralShallow = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => (v >= 0.52 ? 0 : smoothstep(0.08, 0.46, v) * 0.36),
    [88, 220, 248],
    w,
    h,
  );
  c.drawImage(astralShallow, 0, 0, W, H);

  const starFoam = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => {
      const inner = Math.exp(-Math.pow((v - 0.425) / 0.044, 2)) * 0.62;
      const outer = Math.exp(-Math.pow((v - 0.28) / 0.036, 2)) * 0.28;
      return Math.min(1, inner + outer);
    },
    [214, 246, 255],
    w,
    h,
  );
  c.drawImage(starFoam, 0, 0, W, H);

  // =========================================================================
  // LỚP 3: BÓNG NƯỚC VŨ TRỤ & GỜ ĐÁ OBSIDIAN 2.5D
  // =========================================================================
  const dropShadow = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.42, 0.54, v) * 0.44,
    [4, 4, 20],
    w,
    h,
  );
  c.drawImage(dropShadow, 0, 10, W, H);

  const bankMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.46, 0.54, v),
    [36, 38, 82],
    w,
    h,
  );
  c.drawImage(bankMask, 0, 6, W, H);

  // =========================================================================
  // LỚP 4: ĐẢO ĐÁ OBSIDIAN XÁM-CHÀM VIỀN PHA LÊ TINH TÚ
  // =========================================================================
  const landCv = makeTempCanvas();
  landCv.width = W;
  landCv.height = H;
  const lc = landCv.getContext('2d')!;
  const obsGrad = lc.createLinearGradient(0, 0, W, H);
  obsGrad.addColorStop(0, '#1e2144');
  obsGrad.addColorStop(0.5, '#2a2e5c');
  obsGrad.addColorStop(1, '#20244a');
  lc.fillStyle = obsGrad;
  lc.fillRect(0, 0, W, H);

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isNaturalLandAt(tx, ty)) continue;
      const t = m.ground[ty][tx];
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      if (t === TILE.ICE) {
        // Viền pha lê thiên thạch lấp lánh xanh lam – tím
        lc.fillStyle = (tx + ty) % 2 === 0 ? 'rgba(56, 189, 248, 0.28)' : 'rgba(192, 132, 252, 0.26)';
        lc.beginPath();
        lc.ellipse(bx + 16, by + 16, 14, 11, rnd() * 0.6, 0, Math.PI * 2);
        lc.fill();
      } else {
        lc.fillStyle = (tx + ty) % 2 === 0 ? 'rgba(71, 85, 135, 0.30)' : 'rgba(20, 22, 48, 0.34)';
        lc.beginPath();
        lc.ellipse(bx + 16, by + 16, 14, 10, rnd() * 0.8, 0, Math.PI * 2);
        lc.fill();
      }
      // Hạt bụi sao & mạch khoáng thạch anh phát sáng trên nền đá obsidian
      if (rnd() < 0.72) {
        lc.fillStyle = (tx + ty) % 2 === 0 ? 'rgba(103, 232, 249, 0.72)' : 'rgba(240, 171, 252, 0.68)';
        lc.beginPath();
        lc.arc(bx + 4 + rnd() * 24, by + 4 + rnd() * 24, 1.05, 0, Math.PI * 2);
        lc.fill();
      }
      if ((tx * 13 + ty * 7) % 5 === 0) {
        lc.strokeStyle = 'rgba(129, 140, 248, 0.34)';
        lc.lineWidth = 1.0;
        lc.beginPath();
        lc.moveTo(bx + 5, by + 10);
        lc.lineTo(bx + 15, by + 17);
        lc.lineTo(bx + 26, by + 14);
        lc.stroke();
      }
    }
  }

  const landMask = buildMaskCanvas(
    landField,
    fw,
    fh,
    maskW,
    maskH,
    (v) => smoothstep(0.475, 0.525, v),
    [255, 255, 255],
    w,
    h,
  );
  lc.globalCompositeOperation = 'destination-in';
  lc.drawImage(landMask, 0, 0, W, H);
  lc.globalCompositeOperation = 'source-over';
  c.drawImage(landCv, 0, 0);

  // =========================================================================
  // LỚP 5: VIỀN PHA LÊ LAM–TÍM PHÁT SÁNG ÔM BỜ ĐẢO OBSIDIAN
  // =========================================================================
  const rimW = w * 16;
  const rimH = h * 16;
  const rimCv = makeTempCanvas();
  rimCv.width = rimW;
  rimCv.height = rimH;
  const rCtx = rimCv.getContext('2d')!;
  const rImg = rCtx.createImageData(rimW, rimH);
  const rd = rImg.data;
  for (let y = 0; y < rimH; y++) {
    const fy = ((y + 0.5) / rimH) * fh - 0.5;
    for (let x = 0; x < rimW; x++) {
      const fx = ((x + 0.5) / rimW) * fw - 0.5;
      const v = sampleBilinear(landField, fw, fh, fx, fy);
      if (v < 0.42 || v > 0.62) continue;
      const edge = Math.exp(-Math.pow((v - 0.5) / 0.024, 2)) * 0.52;
      const crest = Math.exp(-Math.pow((v - 0.555) / 0.028, 2)) * 0.42;
      const idx = (y * rimW + x) * 4;
      if (edge >= crest) {
        rd[idx] = 56;
        rd[idx + 1] = 189;
        rd[idx + 2] = 248;
        rd[idx + 3] = Math.round(edge * 255);
      } else {
        rd[idx] = 216;
        rd[idx + 1] = 180;
        rd[idx + 2] = 254;
        rd[idx + 3] = Math.round(crest * 255);
      }
    }
  }
  rCtx.putImageData(rImg, 0, 0);
  c.drawImage(rimCv, 0, 0, W, H);

  // =========================================================================
  // LỚP 6: LỐI ĐÁ MẶT TRĂNG PHÁT SÁNG, SÂN THIÊN VĂN & LA BÀN TINH TÚ
  // =========================================================================
  const pathCv = makeTempCanvas();
  pathCv.width = W;
  pathCv.height = H;
  const pc = pathCv.getContext('2d')!;
  pc.fillStyle = '#474f82';
  pc.fillRect(0, 0, W, H);
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      const t = m.ground[ty][tx];
      if (t !== TILE.PATH && t !== TILE.PLAZA) continue;
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      pc.fillStyle = (tx + ty) % 2 === 0 ? 'rgba(199, 210, 254, 0.34)' : 'rgba(103, 232, 249, 0.16)';
      pc.beginPath();
      pc.ellipse(bx + 16, by + 16, 14, 10, (rnd() - 0.5) * 0.5, 0, Math.PI * 2);
      pc.fill();
    }
  }
  const pathMask = buildMaskCanvas(
    pathField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return smoothstep(0.42, 0.56, v) * smoothstep(0.50, 0.56, lv);
    },
    [255, 255, 255],
    w,
    h,
  );
  pc.globalCompositeOperation = 'destination-in';
  pc.drawImage(pathMask, 0, 0, W, H);
  pc.globalCompositeOperation = 'source-over';
  c.drawImage(pathCv, 0, 0);

  const plazaCv = makeTempCanvas();
  plazaCv.width = W;
  plazaCv.height = H;
  const plc = plazaCv.getContext('2d')!;
  plc.fillStyle = '#3b4274';
  plc.fillRect(0, 0, W, H);
  const moonPavers = ['#8b97cf', '#7985bf', '#9aa6dc', '#6c77b2', '#828fc8'];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (m.ground[ty][tx] !== TILE.PLAZA) continue;
      const bx = tx * TILE_HD;
      const by = ty * TILE_HD;
      const pavers: [number, number, number, number, number][] = [
        [1.5, 1.5, 13.5, 9.2, 3.6],
        [16.5, 1.5, 14.0, 9.2, 3.6],
        [1.5, 12.2, 9.5, 8.6, 3.2],
        [12.5, 12.0, 12.0, 8.8, 3.6],
        [25.8, 12.2, 5.0, 8.6, 2.2],
        [1.5, 22.2, 14.8, 8.4, 3.4],
        [17.8, 22.2, 12.8, 8.4, 3.4],
      ];
      for (let k = 0; k < pavers.length; k++) {
        const [ox, oy, pw, ph, rr] = pavers[k];
        plc.fillStyle = moonPavers[(tx * 5 + ty * 3 + k) % moonPavers.length];
        plc.strokeStyle = 'rgba(103, 232, 249, 0.34)';
        plc.lineWidth = 0.85;
        roundRectCorners(plc, bx + ox, by + oy, pw, ph, rr, rr, rr, rr);
        plc.fill();
        plc.stroke();
        plc.fillStyle = 'rgba(238, 242, 255, 0.42)';
        roundRectCorners(plc, bx + ox + 1.4, by + oy + 1.0, Math.max(2, pw - 2.8), 1.8, 1, 1, 1, 1);
        plc.fill();
      }
      if ((tx + ty) % 2 === 0) {
        plc.fillStyle = (tx * 3 + ty) % 4 === 0 ? 'rgba(103, 232, 249, 0.72)' : 'rgba(232, 121, 249, 0.68)';
        plc.beginPath();
        plc.arc(bx + 15.5, by + 11.2, 1.25, 0, Math.PI * 2);
        plc.fill();
      }
    }
  }
  const plazaMask = buildMaskCanvas(
    plazaField,
    fw,
    fh,
    maskW,
    maskH,
    (v, tx, ty) => {
      const lv = sampleBilinear(landField, fw, fh, tx * SUB - 0.5, ty * SUB - 0.5);
      return smoothstep(0.42, 0.56, v) * smoothstep(0.51, 0.57, lv);
    },
    [255, 255, 255],
    w,
    h,
  );
  plc.globalCompositeOperation = 'destination-in';
  plc.drawImage(plazaMask, 0, 0, W, H);
  plc.globalCompositeOperation = 'source-over';
  c.drawImage(plazaCv, 0, 0);

  // La Bàn Đá Mặt Trăng tại Bến Đài Thiên Văn (36.0, 40.5) & Đĩa Thiên Hà tại V21 (36.0, 27.0) + 2 Đảo Sao Rơi!
  drawMoonstoneCompassMedallion(c, 36.0 * TILE_HD, 40.5 * TILE_HD, 50, false);
  drawMoonstoneCompassMedallion(c, 36.0 * TILE_HD, 27.0 * TILE_HD, 56, true);
  drawMoonstoneCompassMedallion(c, 14.8 * TILE_HD, 25.8 * TILE_HD, 28, false);
  drawMoonstoneCompassMedallion(c, 57.2 * TILE_HD, 25.8 * TILE_HD, 28, false);

  // =========================================================================
  // LỚP 7: CẦU ÁNH SAO ĐÁ MẶT TRĂNG – PHA LÊ DẠ QUANG
  // =========================================================================
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      if (isWaterTile(m.ground[ty + 1]?.[tx])) {
        c.fillStyle = 'rgba(4, 4, 24, 0.42)';
        roundRectCorners(c, px - 2, py + TILE_HD - 2, TILE_HD + 4, 18, 6, 6, 8, 8);
        c.fill();
      }
    }
  }

  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      if (!isDockAt(tx, ty + 1) && isWaterTile(m.ground[ty + 1]?.[tx])) {
        for (const ox of [5.5, 22.5]) {
          c.fillStyle = '#292e58';
          c.strokeStyle = '#67e8f9';
          c.lineWidth = 0.75;
          roundRectCorners(c, px + ox, py + TILE_HD + 2, 4.4, 12, 1.5, 1.5, 2.0, 2.0);
          c.fill();
          c.stroke();
          // Vòng năng lượng tinh vân
          c.fillStyle = '#e879f9';
          c.fillRect(px + ox - 0.3, py + TILE_HD + 6.4, 5.0, 1.6);
          c.strokeStyle = 'rgba(103, 232, 249, 0.78)';
          c.lineWidth = 1.25;
          c.beginPath();
          c.ellipse(px + ox + 2.2, py + TILE_HD + 13.4, 5.6, 1.85, 0, 0, Math.PI * 2);
          c.stroke();
        }
        const fg = c.createLinearGradient(0, py + TILE_HD - 2, 0, py + TILE_HD + 8);
        fg.addColorStop(0, '#4f5a94');
        fg.addColorStop(0.45, '#303766');
        fg.addColorStop(1, '#181b3a');
        c.fillStyle = fg;
        c.strokeStyle = '#0f1128';
        c.lineWidth = 1.0;
        roundRectCorners(c, px, py + TILE_HD - 2, TILE_HD, 9.2, 0, 0, 2.5, 2.5);
        c.fill();
        c.stroke();
        c.fillStyle = 'rgba(103, 232, 249, 0.55)';
        c.fillRect(px + 1, py + TILE_HD - 1, TILE_HD - 2, 1.6);
      }
    }
  }

  const cornerBollards: [number, number][] = [];
  for (let ty = 0; ty < h; ty++) {
    for (let tx = 0; tx < w; tx++) {
      if (!isDockAt(tx, ty)) continue;
      const px = tx * TILE_HD;
      const py = ty * TILE_HD;
      const nD = isDockAt(tx, ty - 1);
      const sD = isDockAt(tx, ty + 1);
      const wD = isDockAt(tx - 1, ty);
      const eD = isDockAt(tx + 1, ty);
      const nW = isWaterTile(m.ground[ty - 1]?.[tx]);
      const sW = isWaterTile(m.ground[ty + 1]?.[tx]);
      const wW = isWaterTile(m.ground[ty]?.[tx - 1]);
      const eW = isWaterTile(m.ground[ty]?.[tx + 1]);

      const tl = !nD && !wD ? 5.5 : 0;
      const tr = !nD && !eD ? 5.5 : 0;
      const br = !sD && !eD ? 5.5 : 0;
      const bl = !sD && !wD ? 5.5 : 0;
      if (!nD && !wD && (nW || wW)) cornerBollards.push([px + 5.5, py + 5.5]);
      if (!nD && !eD && (nW || eW)) cornerBollards.push([px + TILE_HD - 5.5, py + 5.5]);
      if (!sD && !wD && (sW || wW)) cornerBollards.push([px + 5.5, py + TILE_HD - 5.5]);
      if (!sD && !eD && (sW || eW)) cornerBollards.push([px + TILE_HD - 5.5, py + TILE_HD - 5.5]);

      c.save();
      roundRectCorners(c, px, py, TILE_HD, TILE_HD, tl, tr, br, bl);
      c.clip();
      c.fillStyle = '#1b1f42';
      c.fillRect(px, py, TILE_HD, TILE_HD);

      for (let row = 0; row < 4; row++) {
        const y0 = py + row * 8;
        const cool = (row + tx + ty) % 2 === 0;
        const pg = c.createLinearGradient(0, y0, 0, y0 + 7.4);
        pg.addColorStop(0, cool ? '#6470ad' : '#5864a0');
        pg.addColorStop(0.32, cool ? '#4c5791' : '#434d84');
        pg.addColorStop(0.86, cool ? '#374070' : '#313965');
        pg.addColorStop(1, '#23284d');
        c.fillStyle = pg;
        roundRectCorners(c, px + 0.3, y0 + 0.35, TILE_HD - 0.6, 7.1, 1.35, 1.35, 1.35, 1.35);
        c.fill();

        c.fillStyle = 'rgba(207, 250, 254, 0.34)';
        c.fillRect(px + 1.2, y0 + 0.85, TILE_HD - 2.4, 1.1);

        // Đinh sao ánh bạc–tím
        const jx = px + (((row * 7 + tx * 5 + ty * 3) % 20) + 6);
        c.fillStyle = row % 2 === 0 ? '#67e8f9' : '#f0abfc';
        c.beginPath();
        c.arc(jx, y0 + 3.9, 0.85, 0, Math.PI * 2);
        c.fill();
      }

      // Dải viền pha lê phát sáng dọc mép cầu giáp nước
      c.fillStyle = 'rgba(103, 232, 249, 0.72)';
      if (!nD && nW) c.fillRect(px, py, TILE_HD, 2.8);
      if (!sD && sW) c.fillRect(px, py + TILE_HD - 2.8, TILE_HD, 2.8);
      if (!wD && wW) c.fillRect(px, py, 2.8, TILE_HD);
      if (!eD && eW) c.fillRect(px + TILE_HD - 2.8, py, 2.8, TILE_HD);
      c.restore();

      c.strokeStyle = 'rgba(165, 243, 252, 0.56)';
      c.lineWidth = 1.15;
      if (!nD) { c.beginPath(); c.moveTo(px + tl, py + 0.5); c.lineTo(px + TILE_HD - tr, py + 0.5); c.stroke(); }
      if (!sD) { c.beginPath(); c.moveTo(px + bl, py + TILE_HD - 0.5); c.lineTo(px + TILE_HD - br, py + TILE_HD - 0.5); c.stroke(); }
      if (!wD) { c.beginPath(); c.moveTo(px + 0.5, py + tl); c.lineTo(px + 0.5, py + TILE_HD - bl); c.stroke(); }
      if (!eD) { c.beginPath(); c.moveTo(px + TILE_HD - 0.5, py + tr); c.lineTo(px + TILE_HD - 0.5, py + TILE_HD - br); c.stroke(); }
    }
  }

  for (const [bx, by] of cornerBollards) {
    radialWash(c, bx, by, 8.5, [
      [0, 'rgba(103, 232, 249, 0.55)'],
      [1, 'rgba(103, 232, 249, 0)'],
    ]);
    c.fillStyle = '#312e81';
    c.strokeStyle = '#67e8f9';
    c.lineWidth = 1.0;
    c.beginPath();
    c.arc(bx, by, 3.0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.fillStyle = '#f0abfc';
    c.beginPath();
    c.arc(bx - 0.3, by - 0.3, 1.35, 0, Math.PI * 2);
    c.fill();
  }

  return canvas;
}
