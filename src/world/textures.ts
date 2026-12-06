import Phaser from 'phaser';
import { mulberry32 } from '../game/utils';
import { AVATAR_KEYS, FRAME_H, FRAME_W, avatarFrames, drawAvatarSheet, type AvatarLook } from '../art/avatar';
import { ANIM2_KEYS, drawWorld2 } from './textures2';
import { drawLake } from './lakeArt';
import { registerBoatFxTextures } from './boatFxTextures';

// Hệ thống hình ảnh vẽ hoàn toàn bằng Canvas2D HD (2×–4×) phong cách ấm áp (Cast n Chill / Stardew / Animal Crossing).
// Khi có bộ asset ngoài trong public/assets trùng key thì tự ưu tiên ảnh ngoài.

export type Ctx = CanvasRenderingContext2D;
/** Kích thước ô lưới logic trong thế giới (16px) */
export const T = 16;
/** Kích thước mỗi ô trong tileset HD (32px = 2× độ nét) */
export const TILE_PX = 32;
/** Viền đùn 1px chống hở mép khi lọc LINEAR */
export const TILE_MARGIN = 1;
export const TILE_SPACING = 2;

const OUTLINE = '#5c3922';
const INK = '#5c3922';
const INK_SOFT = '#7a4f32';
const SKIP_MONSTER_AVATARS = new Set(['goblin', 'skeleton', 'orc', 'dark_knight']);

/**
 * Thu khung hình vẽ ở độ phân giải cao `res` về kích thước logic trong thế giới,
 * giữ nguyên UV sắc nét trên WebGL và resolution trên Canvas.
 */
export function shrinkFrame(fr: Phaser.Textures.Frame, res: number, canvasMode: boolean) {
  const f = fr as unknown as Record<string, number> & { data: any; source: { resolution: number } };
  const w = fr.cutWidth / res;
  const h = fr.cutHeight / res;
  if (canvasMode) f.source.resolution = res;
  else {
    f.cutWidth = w;
    f.cutHeight = h;
  }
  f.width = w;
  f.height = h;
  f.halfWidth = w / 2;
  f.halfHeight = h / 2;
  f.centerX = Math.floor(w / 2);
  f.centerY = Math.floor(h / 2);
  const d = f.data;
  d.sourceSize.w = w;
  d.sourceSize.h = h;
  d.spriteSourceSize.w = w;
  d.spriteSourceSize.h = h;
  d.spriteSourceSize.r = w;
  d.spriteSourceSize.b = h;
  d.radius = 0.5 * Math.sqrt(w * w + h * h);
}

/** Tạo texture pixel-art 1× (giữ tương thích cho rodArt / icon nhỏ) */
export function canvas(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (c: Ctx) => void,
  frames?: { name: string; x: number; y: number; w: number; h: number }[],
) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, w, h)!;
  const c = tex.getContext();
  c.imageSmoothingEnabled = false;
  draw(c);
  frames?.forEach((f) => tex.add(f.name, 0, f.x, f.y, f.w, f.h));
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  tex.refresh();
}

/** Tạo texture HD vẽ mượt bằng Canvas2D ở tỷ lệ `res` (2× hoặc 3×) rồi thu khung về w×h logic */
export function hdCanvas(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  res: number,
  draw: (c: Ctx) => void,
  frames?: { name: string; x: number; y: number; w: number; h: number }[],
) {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, Math.round(w * res), Math.round(h * res))!;
  const c = tex.getContext();
  c.save();
  c.scale(res, res);
  c.imageSmoothingEnabled = true;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  draw(c);
  c.restore();
  const canvasMode = scene.sys.renderer.type === Phaser.CANVAS;
  if (frames) {
    for (const f of frames) {
      const fr = tex.add(f.name, 0, Math.round(f.x * res), Math.round(f.y * res), Math.round(f.w * res), Math.round(f.h * res));
      if (fr) shrinkFrame(fr, res, canvasMode);
    }
  } else {
    shrinkFrame(tex.get('__BASE'), res, canvasMode);
  }
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  tex.refresh();
}

export const R = (c: Ctx, x: number, y: number, w: number, h: number, col: string) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

export function ellipse(c: Ctx, cx: number, cy: number, rx: number, ry: number, col: string) {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  c.fill();
}

export function softEllipse(c: Ctx, cx: number, cy: number, rx: number, ry: number, fill: string | CanvasGradient, stroke?: string, lw = 0.8) {
  c.beginPath();
  c.ellipse(cx, cy, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke();
  }
}

export function softCircle(c: Ctx, cx: number, cy: number, r: number, fill: string | CanvasGradient, stroke?: string, lw = 0.8) {
  softEllipse(c, cx, cy, r, r, fill, stroke, lw);
}

export function fillRoundRect(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string | CanvasGradient,
  stroke?: string,
  lw = 0.8,
) {
  const rr = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.lineTo(x + w - rr, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rr);
  c.lineTo(x + w, y + h - rr);
  c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  c.lineTo(x + rr, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rr);
  c.lineTo(x, y + rr);
  c.quadraticCurveTo(x, y, x + rr, y);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = lw;
    c.stroke();
  }
}

export function linGrad(c: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (const [o, col] of stops) g.addColorStop(o, col);
  return g;
}

export function outline(c: Ctx, w: number, h: number, col = OUTLINE) {
  const img = c.getImageData(0, 0, w, h);
  const d = img.data;
  const out = new Uint8ClampedArray(d);
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(col.slice(i, i + 2), 16));
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 40;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] > 40) continue;
      if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) {
        out[i] = r;
        out[i + 1] = g;
        out[i + 2] = b;
        out[i + 3] = 255;
      }
    }
  }
  c.putImageData(new ImageData(out, w, h), 0, 0);
}

export function speckle(c: Ctx, ox: number, oy: number, w: number, h: number, cols: string[], n: number, rnd: () => number, size: [number, number] = [1, 1]) {
  for (let i = 0; i < n; i++) {
    R(c, ox + Math.floor(rnd() * (w - size[0] + 1)), oy + Math.floor(rnd() * (h - size[1] + 1)), size[0], size[1], cols[Math.floor(rnd() * cols.length)]);
  }
}

// ---------------------------------------------------------------- Hệ thống ô nền đa sinh thái (6 vùng nước riêng biệt!)

export const TILE = {
  GRASS: 0,
  GRASS2: 1,
  FLOWERS: 2,
  PETALS: 3,
  PATH: 4,
  PLAZA: 5,
  STONE: 6,
  STONE2: 7,
  DOCK: 8,
  DOCK_EDGE: 9,
  SAND: 10,
  SAND2: 11,
  MOSS: 12,
  SWAMP: 13,
  SWAMP2: 14,
  SNOW: 15,
  SNOW2: 16,
  ICE: 17,
  ICE2: 18,
  ROCK: 19,

  // 6 sinh thái mặt nước (mỗi loại 2 khung sóng chẵn/lẻ — KHÔNG BAO GIỜ bị tô đè thành 1 màu!)
  WATER_SHALLOW: 20,
  WATER_SHALLOW2: 21,
  WATER_DEEP: 22,
  WATER_DEEP2: 23,
  WATER_LOTUS: 24,
  WATER_LOTUS2: 25,
  WATER_MIST: 26,
  WATER_MIST2: 27,
  WATER_CORAL: 28,
  WATER_CORAL2: 29,
  WATER_GLACIER: 30,
  WATER_GLACIER2: 31,

  // Alias tương thích
  WATER: 20,
  WATER2: 21,
} as const;

export const TILE_COUNT = 32;

export const isWaterTile = (t: number): boolean => t >= TILE.WATER_SHALLOW && t <= TILE.WATER_GLACIER2;
export const waterBaseTile = (t: number): number => (isWaterTile(t) ? t - (t % 2) : TILE.WATER_SHALLOW);

/** Vẽ từng ô gạch 32×32 HD phong cách Studio Ghibli pastel nắng ấm, đùn biên 1px mượt mà tuyệt đối không đường kẻ ô */
function drawTiles(scene: Phaser.Scene) {
  if (scene.textures.exists('tiles')) return;
  const step = TILE_PX + TILE_SPACING;
  const tex = scene.textures.createCanvas('tiles', step * TILE_COUNT, TILE_PX + TILE_MARGIN * 2)!;
  const out = tex.getContext();
  out.imageSmoothingEnabled = true;

  const scratch = document.createElement('canvas');
  scratch.width = TILE_PX;
  scratch.height = TILE_PX;
  const sc = scratch.getContext('2d')!;

  const putTile = (idx: number, drawFn: (c: Ctx, rnd: () => number) => void) => {
    sc.clearRect(0, 0, TILE_PX, TILE_PX);
    sc.save();
    sc.lineCap = 'round';
    sc.lineJoin = 'round';
    drawFn(sc, mulberry32(107 + idx * 919));
    sc.restore();
    const dx = TILE_MARGIN + idx * step;
    const dy = TILE_MARGIN;
    // thân ô chính
    out.drawImage(scratch, 0, 0, TILE_PX, TILE_PX, dx, dy, TILE_PX, TILE_PX);
    // đùn biên 4 cạnh + 4 góc 1px chống hở mép LINEAR
    out.drawImage(scratch, 0, 0, TILE_PX, 1, dx, dy - 1, TILE_PX, 1);
    out.drawImage(scratch, 0, TILE_PX - 1, TILE_PX, 1, dx, dy + TILE_PX, TILE_PX, 1);
    out.drawImage(scratch, 0, 0, 1, TILE_PX, dx - 1, dy, 1, TILE_PX);
    out.drawImage(scratch, TILE_PX - 1, 0, 1, TILE_PX, dx + TILE_PX, dy, 1, TILE_PX);
    out.drawImage(scratch, 0, 0, 1, 1, dx - 1, dy - 1, 1, 1);
    out.drawImage(scratch, TILE_PX - 1, 0, 1, 1, dx + TILE_PX, dy - 1, 1, 1);
    out.drawImage(scratch, 0, TILE_PX - 1, 1, 1, dx - 1, dy + TILE_PX, 1, 1);
    out.drawImage(scratch, TILE_PX - 1, TILE_PX - 1, 1, 1, dx + TILE_PX, dy + TILE_PX, 1, 1);
  };

  /** Vẽ elip quấn biên 32×32 liền mạch (tuyệt đối không tạo vết cắt lưới khi lặp ô!) */
  const wrapEllipse = (c: Ctx, x: number, y: number, rx: number, ry: number, fill: string) => {
    for (const ox of [-32, 0, 32]) {
      for (const oy of [-32, 0, 32]) {
        if (x + ox + rx < -1 || x + ox - rx > 33 || y + oy + ry < -1 || y + oy - ry > 33) continue;
        softEllipse(c, x + ox, y + oy, rx, ry, fill);
      }
    }
  };

  /** Vẽ cụm cỏ ba lá mềm mại đón nắng */
  const drawClover = (c: Ctx, cx: number, cy: number, col: string, hi: string) => {
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3 - Math.PI / 2;
      softCircle(c, cx + Math.cos(a) * 1.15, cy + Math.sin(a) * 1.0, 0.95, col);
    }
    softCircle(c, cx - 0.3, cy - 0.4, 0.5, hi);
  };

  /** Thảm cỏ đồng quê Ghibli mịn mượt liền mạch (KHÔNG đường lưới) */
  const paintMeadow = (
    c: Ctx,
    rnd: () => number,
    base: string,
    shade: string,
    sun: string,
    bladeDark: string,
    bladeHi: string,
    tufts: number,
    clovers: number,
  ) => {
    c.fillStyle = base;
    c.fillRect(0, 0, 32, 32);
    // Mảng nắng & bóng cỏ mềm quấn biên liền mạch
    for (let i = 0; i < 6; i++) {
      wrapEllipse(c, rnd() * 32, rnd() * 32, 6 + rnd() * 5, 4.5 + rnd() * 3.5, i % 2 === 0 ? sun : shade);
    }
    // Khóm cỏ ba lá dịu mắt
    for (let i = 0; i < clovers; i++) {
      drawClover(c, 3 + rnd() * 26, 3 + rnd() * 26, bladeDark, bladeHi);
    }
    // Cụm ngọn cỏ mảnh cong nhẹ đón nắng
    c.lineWidth = 1.05;
    for (let i = 0; i < tufts; i++) {
      const bx = 3 + rnd() * 26;
      const by = 6 + rnd() * 23;
      const lean = (rnd() - 0.5) * 2.4;
      c.strokeStyle = i % 2 === 0 ? bladeHi : bladeDark;
      c.beginPath();
      c.moveTo(bx, by);
      c.quadraticCurveTo(bx - 0.7, by - 2.1, bx + lean - 1.2, by - 3.6);
      c.moveTo(bx + 0.9, by + 0.3);
      c.quadraticCurveTo(bx + 1.5, by - 1.7, bx + lean + 1.8, by - 3.1);
      c.stroke();
    }
  };

  // 0 & 1: Thảo nguyên nắng sớm Ghibli mượt mà (#79c868 / #84d271)
  putTile(TILE.GRASS, (c, rnd) =>
    paintMeadow(c, rnd, '#79c868', 'rgba(90,170,84,0.28)', 'rgba(176,232,122,0.32)', '#63b45b', '#a8e37f', 5, 3),
  );
  putTile(TILE.GRASS2, (c, rnd) =>
    paintMeadow(c, rnd, '#84d271', 'rgba(96,178,88,0.26)', 'rgba(196,242,136,0.34)', '#6bbd62', '#b8eb8b', 6, 4),
  );

  // 2: Thảm cỏ hoa dại mùa xuân (cúc trắng, mao lương vàng, lưu ly xanh trời)
  putTile(TILE.FLOWERS, (c, rnd) => {
    paintMeadow(c, rnd, '#7dca6b', 'rgba(92,172,84,0.25)', 'rgba(182,236,126,0.32)', '#65b75d', '#aee684', 4, 2);
    const blossoms: [number, number, string, string, number][] = [
      [7.5, 8.5, '#fffdf4', '#f3b744', 5],   // cúc trắng
      [22.5, 11.5, '#ffe169', '#e3922c', 5], // mao lương vàng
      [13.5, 22.5, '#a4defa', '#fff6cc', 5], // lưu ly xanh trời
      [25.5, 24.5, '#fffcf2', '#f3b744', 5], // cúc trắng nhỏ
      [16.5, 6.2, '#ffc6da', '#f5c34c', 5],  // hoa hồng phấn
    ];
    for (const [fx, fy, petalCol, centerCol, n] of blossoms) {
      // hai chiếc lá xanh nhỏ dưới hoa
      softEllipse(c, fx - 2.1, fy + 1.5, 1.5, 0.85, '#58a852');
      softEllipse(c, fx + 2.1, fy + 1.5, 1.5, 0.85, '#58a852');
      for (let a = 0; a < n; a++) {
        const ang = (a / n) * Math.PI * 2 - Math.PI / 2;
        softCircle(c, fx + Math.cos(ang) * 1.85, fy + Math.sin(ang) * 1.75, 1.15, petalCol);
      }
      softCircle(c, fx, fy, 1.0, centerCol);
    }
  });

  // 3: Thảm cỏ ba lá rải cánh hoa anh đào bay phất phơ
  putTile(TILE.PETALS, (c, rnd) => {
    paintMeadow(c, rnd, '#7eca6c', 'rgba(94,174,86,0.24)', 'rgba(186,236,130,0.32)', '#66b85e', '#b0e686', 4, 3);
    const petalCols = ['#fff2f7', '#ffc8dc', '#f9a8c5', '#ffe1ec'];
    for (let i = 0; i < 10; i++) {
      const px = 3 + rnd() * 26;
      const py = 3 + rnd() * 26;
      c.save();
      c.translate(px, py);
      c.rotate(rnd() * Math.PI);
      softEllipse(c, 0, 0, 2.0, 1.15, petalCols[i % petalCols.length]);
      softCircle(c, -0.5, -0.2, 0.45, 'rgba(255,255,255,0.65)');
      c.restore();
    }
  });

  // 4: Đường mòn vườn cát vàng nắng ấm (#e8cfa3) với sỏi tròn mịn
  putTile(TILE.PATH, (c, rnd) => {
    c.fillStyle = '#e8cfa3';
    c.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 7; i++) {
      wrapEllipse(
        c,
        rnd() * 32,
        rnd() * 32,
        5 + rnd() * 5,
        3.5 + rnd() * 3,
        i % 2 === 0 ? 'rgba(250,239,212,0.48)' : 'rgba(210,174,122,0.32)',
      );
    }
    // Viên sỏi tròn mịn ấm áp & đốm nắng cát
    const pebbles: [number, number, number, number, string][] = [
      [7, 9, 2.2, 1.5, '#f6ebd2'],
      [21, 7, 1.9, 1.3, '#dcc197'],
      [15, 19, 2.5, 1.6, '#f2e3c4'],
      [26, 23, 2.0, 1.4, '#d9bc90'],
      [8, 26, 1.8, 1.2, '#f5e7cb'],
    ];
    for (const [px, py, rx, ry, col] of pebbles) {
      softEllipse(c, px, py + 0.5, rx, ry, 'rgba(156,124,84,0.28)');
      softEllipse(c, px, py, rx, ry, col, 'rgba(176,144,102,0.45)', 0.55);
    }
    for (let i = 0; i < 8; i++) {
      softCircle(c, 2 + rnd() * 28, 2 + rnd() * 28, 0.7, i % 2 ? '#fff8e6' : '#cfb082');
    }
  });

  // 5: Quảng trường đá sa thạch kem & đất nung nắng ấm (TẠM BIỆT gạch xám thô!)
  putTile(TILE.PLAZA, (c, rnd) => {
    c.fillStyle = '#eadbc1'; // vữa cát kem ấm
    c.fillRect(0, 0, 32, 32);
    // Nền vữa loang nhẹ tự nhiên
    wrapEllipse(c, 12, 16, 10, 8, 'rgba(214,192,158,0.35)');

    // Các phiến đá sân vườn bo tròn hữu cơ (kem nắng, bánh quy ấm, sa thạch hồng nhạt)
    const pavers: [number, number, number, number, number, string][] = [
      [1.2, 1.2, 13.6, 9.4, 3.6, '#f6edd9'],
      [16.2, 1.2, 14.6, 9.4, 3.8, '#e9d4b4'],
      [1.2, 12.0, 9.4, 8.8, 3.4, '#e6cbb0'],
      [12.0, 11.8, 12.2, 9.0, 3.8, '#f6edd9'],
      [25.6, 12.0, 5.4, 8.8, 2.4, '#eedbc0'],
      [1.2, 22.2, 15.0, 8.6, 3.6, '#eedbc0'],
      [17.6, 22.2, 13.2, 8.6, 3.6, '#f4e8d1'],
    ];
    for (const [x, y, w, h, r, col] of pavers) {
      // bóng đáy nhẹ dịu
      fillRoundRect(c, x, y + 0.7, w, h, r, 'rgba(168,138,104,0.28)');
      // thân phiến đá kem-sa thạch với viền nâu hạt dẻ dịu
      fillRoundRect(c, x, y, w, h, r, col, '#b59a7a', 0.85);
      // viền đón nắng trên cùng mềm mại
      fillRoundRect(c, x + 1.4, y + 1.0, Math.max(2, w - 2.8), 2.1, 1.2, 'rgba(255,253,245,0.58)');
    }
    // Vài đốm sỏi cát li ti trên phiến đá
    for (let i = 0; i < 4; i++) {
      softCircle(c, 4 + rnd() * 24, 4 + rnd() * 24, 0.65, 'rgba(181,154,122,0.32)');
    }
    // 2 khóm rêu cỏ xanh mềm mọc len khe đá vườn Ghibli
    softEllipse(c, 15.4, 11.1, 2.0, 1.0, '#7cc96b');
    softCircle(c, 15.0, 10.8, 0.7, '#a8e382');
    softEllipse(c, 16.8, 21.5, 1.8, 0.9, '#76c265');
    softCircle(c, 16.5, 21.3, 0.65, '#a2de7c');
  });

  // 6 & 7: Sân đá cuội ven hồ pastel dịu có rêu mềm (không bao giờ xám tối!)
  for (const idx of [TILE.STONE, TILE.STONE2]) {
    putTile(idx, (c, rnd) => {
      c.fillStyle = idx === TILE.STONE ? '#bcc9cc' : '#b2c4c0';
      c.fillRect(0, 0, 32, 32);
      const slabs: [number, number, number, number, string][] = [
        [1.2, 1.2, 14.0, 13.8, '#d7e0e2'],
        [16.8, 1.2, 14.0, 13.8, '#c9d4d8'],
        [1.2, 16.8, 10.2, 14.0, '#ced9dc'],
        [13.0, 16.8, 17.8, 14.0, '#dce3e4'],
      ];
      for (const [x, y, w, h, col] of slabs) {
        fillRoundRect(c, x, y + 0.6, w, h, 3.8, 'rgba(116,132,140,0.22)');
        fillRoundRect(c, x, y, w, h, 3.8, col, '#93a2a8', 0.85);
        fillRoundRect(c, x + 1.6, y + 1.2, w - 3.2, 2.4, 1.2, 'rgba(255,254,248,0.52)');
      }
      // Khóm rêu cỏ mềm ven kẽ đá
      const mossCount = idx === TILE.STONE2 ? 5 : 2;
      const mossSpots: [number, number, number, number][] = [
        [15.8, 15.6, 2.4, 1.3],
        [12.0, 29.8, 2.2, 1.1],
        [4.5, 15.8, 2.3, 1.2],
        [27.2, 15.8, 2.0, 1.2],
        [22.5, 2.2, 2.2, 1.1],
      ];
      for (let i = 0; i < mossCount; i++) {
        const [mx, my, rx, ry] = mossSpots[i];
        softEllipse(c, mx, my, rx, ry, 'rgba(118,196,102,0.72)');
        softEllipse(c, mx - 0.5, my - 0.3, rx * 0.55, ry * 0.5, 'rgba(166,228,130,0.75)');
      }
      for (let i = 0; i < 3; i++) softCircle(c, 4 + rnd() * 24, 4 + rnd() * 24, 0.65, 'rgba(142,158,166,0.3)');
    });
  }

  // 8: Cầu gỗ tuyết tùng mật ong vẽ tay (ấm áp, vân gỗ mượt, viền nâu dịu — KHÔNG viền đen!)
  putTile(TILE.DOCK, (c, rnd) => {
    c.fillStyle = '#9d6b3e';
    c.fillRect(0, 0, 32, 32);
    const joints = [19, 8, 24, 13];
    for (let row = 0; row < 4; row++) {
      const py = row * 8;
      const warm = row % 2 === 0;
      const g = linGrad(c, 0, py, 0, py + 7.4, [
        [0, warm ? '#edc391' : '#e4b47e'],
        [0.24, warm ? '#d7a168' : '#cf965c'],
        [0.82, warm ? '#c98f56' : '#c0854c'],
        [1, '#ad743f'],
      ]);
      fillRoundRect(c, 0.4, py + 0.4, 31.2, 7.1, 1.4, g, '#8a5a32', 0.72);
      // Viền nắng mịn dọc mép trên thanh gỗ
      c.fillStyle = 'rgba(255,244,220,0.45)';
      c.fillRect(1.5, py + 1.0, 29, 1.1);
      // Đường vân gỗ mềm uyển chuyển
      c.strokeStyle = 'rgba(138,90,50,0.22)';
      c.lineWidth = 0.85;
      c.beginPath();
      c.moveTo(2.5, py + 4.0 + (rnd() - 0.5) * 0.8);
      c.quadraticCurveTo(16, py + 4.9 + (rnd() - 0.5) * 0.8, 29.5, py + 3.8);
      c.stroke();
      // Khớp nối thanh ván so le tự nhiên
      const jx = joints[row];
      c.strokeStyle = 'rgba(138,90,50,0.48)';
      c.lineWidth = 0.75;
      c.beginPath();
      c.moveTo(jx, py + 0.8);
      c.lineTo(jx, py + 7.2);
      c.stroke();
      // Chốt đinh gỗ nâu hạt dẻ nhỏ xinh
      softCircle(c, jx - 2.3, py + 4.0, 0.85, '#82522c');
      softCircle(c, jx + 2.3, py + 4.0, 0.85, '#82522c');
      softCircle(c, jx - 2.5, py + 3.7, 0.3, 'rgba(255,238,208,0.55)');
      softCircle(c, jx + 2.1, py + 3.7, 0.3, 'rgba(255,238,208,0.55)');
    }
  });

  // 9: Mép cầu gỗ tuyết tùng — dầm viền nắng ấm, cọc gỗ tròn & làn nước ngọc lấp lánh
  putTile(TILE.DOCK_EDGE, (c, rnd) => {
    // Nền nước ngọc trong vắt dưới gầm mép cầu
    c.fillStyle = '#4fbdd8';
    c.fillRect(0, 0, 32, 32);
    softEllipse(c, 16, 28, 15, 3.2, 'rgba(164,240,252,0.34)');

    // 2 thanh ván gỗ mặt cầu phía trên (y: 0..16)
    c.fillStyle = '#9a683b';
    c.fillRect(0, 0, 32, 17);
    for (let row = 0; row < 2; row++) {
      const py = row * 8;
      const g = linGrad(c, 0, py, 0, py + 7.4, [
        [0, row === 0 ? '#edc391' : '#f2cb9b'],
        [0.3, row === 0 ? '#d7a168' : '#dba66d'],
        [1, '#bd8249'],
      ]);
      fillRoundRect(c, 0.4, py + 0.4, 31.2, 7.1, 1.3, g, '#8a5a32', 0.72);
      c.fillStyle = 'rgba(255,245,222,0.52)';
      c.fillRect(1.5, py + 1.0, 29, 1.1);
      c.strokeStyle = 'rgba(138,90,50,0.22)';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(3, py + 4.2 + (rnd() - 0.5) * 0.6);
      c.quadraticCurveTo(16, py + 5.0, 29, py + 4.0);
      c.stroke();
    }

    // Dầm gỗ mặt đứng (fascia beam) với gờ đón nắng
    const fasciaG = linGrad(c, 0, 16, 0, 23, [
      [0, '#e9be8a'],
      [0.22, '#c88c52'],
      [0.85, '#9d6636'],
      [1, '#845228'],
    ]);
    fillRoundRect(c, 0, 16.2, 32, 6.4, 1.0, fasciaG, '#754824', 0.75);
    c.fillStyle = 'rgba(255,245,224,0.55)';
    c.fillRect(0.8, 16.8, 30.4, 1.1);

    // 2 cọc gỗ tròn vững chãi cắm xuống nước + bọt sóng ngọc nhẹ
    for (const px of [5.5, 23.5]) {
      const postG = linGrad(c, px, 22, px + 3.4, 22, [
        [0, '#d29a62'],
        [0.55, '#a8703d'],
        [1, '#7d4e27'],
      ]);
      fillRoundRect(c, px, 21.5, 3.4, 8.8, 1.4, postG, '#6b4120', 0.65);
      softEllipse(c, px + 1.7, 29.8, 3.6, 1.2, 'rgba(232,252,255,0.75)');
    }
    // Vệt sóng lăn tăn dịu mắt sát mép dầm
    c.strokeStyle = 'rgba(235,253,255,0.62)';
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(2, 26.5);
    c.quadraticCurveTo(11, 25.4, 19, 26.6);
    c.quadraticCurveTo(25, 27.4, 30, 26.2);
    c.stroke();
  });

  // 10 & 11: Bãi cát kem san hô nắng ấm (#f6e3b8 / #f0d8a4) với gợn gió & vỏ sò pastel
  for (const idx of [TILE.SAND, TILE.SAND2]) {
    putTile(idx, (c, rnd) => {
      c.fillStyle = idx === TILE.SAND ? '#f6e3b8' : '#f0d8a4';
      c.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 5; i++) {
        wrapEllipse(
          c,
          rnd() * 32,
          rnd() * 32,
          6 + rnd() * 5,
          3.2 + rnd() * 2.5,
          i % 2 === 0 ? 'rgba(255,250,235,0.48)' : 'rgba(222,188,128,0.28)',
        );
      }
      // Gợn gió mềm trên cát liền mạch
      c.strokeStyle = 'rgba(218,182,120,0.36)';
      c.lineWidth = 1.3;
      for (const sy of [8, 22]) {
        c.beginPath();
        c.moveTo(0, sy);
        c.bezierCurveTo(10, sy - 1.8, 22, sy + 1.8, 32, sy);
        c.stroke();
      }
      // Hạt cát nắng lấp lánh
      for (let i = 0; i < 8; i++) {
        softCircle(c, 2 + rnd() * 28, 2 + rnd() * 28, 0.7, i % 2 === 0 ? '#fffaf0' : '#dbbe86');
      }
      // Vỏ sò pastel hồng & kem nhỏ xinh trên SAND2
      if (idx === TILE.SAND2) {
        const shells: [number, number, string][] = [
          [9.5, 13.5, '#fcd3d8'],
          [23.5, 25.0, '#fff4e0'],
        ];
        for (const [sx, sy, col] of shells) {
          softEllipse(c, sx, sy, 2.0, 1.4, col, '#b88f6e', 0.55);
          softCircle(c, sx - 0.4, sy - 0.3, 0.5, 'rgba(255,255,255,0.7)');
        }
      }
    });
  }

  // 12: Cỏ rêu ngọc Đầm Sen dịu mắt hài hòa
  putTile(TILE.MOSS, (c, rnd) =>
    paintMeadow(c, rnd, '#68be72', 'rgba(72,154,90,0.28)', 'rgba(154,224,142,0.32)', '#50a260', '#9ae092', 5, 4),
  );

  // 13 & 14: Thảm rêu sương huyền ảo pastel (Đầm Sương Đom Đóm — dịu mắt, thơ mộng!)
  for (const idx of [TILE.SWAMP, TILE.SWAMP2]) {
    putTile(idx, (c, rnd) => {
      c.fillStyle = idx === TILE.SWAMP ? '#6f8792' : '#747da2';
      c.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 6; i++) {
        wrapEllipse(
          c,
          rnd() * 32,
          rnd() * 32,
          6 + rnd() * 5,
          4 + rnd() * 3.5,
          i % 2 === 0 ? 'rgba(104,158,148,0.34)' : 'rgba(138,136,184,0.32)',
        );
      }
      // Ngọn cỏ sương mềm
      c.strokeStyle = 'rgba(166,208,198,0.55)';
      c.lineWidth = 1.0;
      for (let i = 0; i < 4; i++) {
        const bx = 4 + rnd() * 24;
        const by = 8 + rnd() * 20;
        c.beginPath();
        c.moveTo(bx, by);
        c.quadraticCurveTo(bx - 1, by - 2, bx + 1.2, by - 3.4);
        c.stroke();
      }
      // Hoa đốm dạ quang pastel nhẹ trên SWAMP2
      if (idx === TILE.SWAMP2) {
        for (const [fx, fy] of [[8.5, 10.5], [22.5, 17.5], [13.5, 25.5]] as const) {
          softCircle(c, fx, fy, 2.0, 'rgba(168,248,218,0.28)');
          softCircle(c, fx, fy, 1.0, 'rgba(196,252,226,0.85)');
          softCircle(c, fx, fy, 0.45, '#fffde8');
        }
      }
    });
  }

  // 15 & 16: Tuyết pastel mịn màng Thác Băng Cực Phong
  for (const idx of [TILE.SNOW, TILE.SNOW2]) {
    putTile(idx, (c, rnd) => {
      c.fillStyle = idx === TILE.SNOW ? '#f4faff' : '#eaf4fc';
      c.fillRect(0, 0, 32, 32);
      for (let i = 0; i < 5; i++) {
        wrapEllipse(
          c,
          rnd() * 32,
          rnd() * 32,
          7 + rnd() * 5,
          3.5 + rnd() * 3,
          i % 2 === 0 ? 'rgba(198,224,246,0.38)' : 'rgba(255,255,255,0.8)',
        );
      }
      for (let i = 0; i < 4; i++) {
        softCircle(c, 4 + rnd() * 24, 4 + rnd() * 24, 0.85, 'rgba(255,255,255,0.95)');
      }
    });
  }

  // 17 & 18: Băng pha lê pastel trong veo
  for (const idx of [TILE.ICE, TILE.ICE2]) {
    putTile(idx, (c, rnd) => {
      c.fillStyle = idx === TILE.ICE ? '#b9e8fc' : '#a6dff9';
      c.fillRect(0, 0, 32, 32);
      wrapEllipse(c, 10, 12, 10, 5.5, 'rgba(224,248,255,0.45)');
      wrapEllipse(c, 23, 24, 9, 4.8, 'rgba(130,204,242,0.3)');
      // Dải sáng pha lê mềm mại
      c.strokeStyle = 'rgba(255,255,255,0.68)';
      c.lineWidth = 1.25;
      c.beginPath();
      c.moveTo(4, 11);
      c.lineTo(13, 5);
      c.moveTo(16, 25);
      c.lineTo(27, 17);
      c.stroke();
      if (idx === TILE.ICE2) {
        c.strokeStyle = 'rgba(104,174,218,0.42)';
        c.lineWidth = 0.95;
        c.beginPath();
        c.moveTo(7, 23);
        c.lineTo(15, 18);
        c.lineTo(24, 22);
        c.stroke();
      }
      for (let i = 0; i < 3; i++) softCircle(c, 5 + rnd() * 22, 5 + rnd() * 22, 0.9, 'rgba(255,255,255,0.85)');
    });
  }

  // 19: Đá núi pastel mềm ven thác băng
  putTile(TILE.ROCK, (c, rnd) => {
    c.fillStyle = '#9aa8b6';
    c.fillRect(0, 0, 32, 32);
    for (let i = 0; i < 6; i++) {
      wrapEllipse(
        c,
        rnd() * 32,
        rnd() * 32,
        6 + rnd() * 5,
        4 + rnd() * 3.5,
        i % 2 === 0 ? '#8998a8' : '#b2bfd0',
      );
    }
    // Phớt tuyết nắng nhẹ trên gờ đá
    softEllipse(c, 10, 8, 5, 2.2, 'rgba(240,248,255,0.42)');
    softEllipse(c, 23, 22, 4.5, 2.0, 'rgba(240,248,255,0.36)');
  });

  // === 6 SINH THÁI MẶT NƯỚC GHIBLI PHA LÊ LIỀN MẠCH (20..31) ===
  // Mặt nước sơn tay độ tương phản dịu — KHÔNG kẻ ngang từng ô, KHÔNG vạch trắng lặp gắt!
  const waterBiomes: {
    baseId: number;
    baseA: string;
    baseB: string;
    depth: string;
    caustic: string;
    crescent: string;
    glint: string;
  }[] = [
    // Zone 1: Bờ Hồ Bình Minh — xanh ngọc trời Ghibli trong nắng
    {
      baseId: TILE.WATER_SHALLOW,
      baseA: '#49b9d6',
      baseB: '#55c4de',
      depth: 'rgba(54,158,194,0.22)',
      caustic: 'rgba(154,234,250,0.22)',
      crescent: 'rgba(220,249,255,0.34)',
      glint: 'rgba(255,255,255,0.42)',
    },
    // Zone 3: Vực Thẳm Lòng Hồ — lam ngọc bích sapphire sâu trong
    {
      baseId: TILE.WATER_DEEP,
      baseA: '#2a6eb5',
      baseB: '#3178c2',
      depth: 'rgba(28,82,150,0.26)',
      caustic: 'rgba(116,184,242,0.20)',
      crescent: 'rgba(188,224,255,0.30)',
      glint: 'rgba(232,246,255,0.36)',
    },
    // Zone 2: Đầm Sen Cổ Thụ — lục bảo ngọc bích dịu êm
    {
      baseId: TILE.WATER_LOTUS,
      baseA: '#37a994',
      baseB: '#40b59f',
      depth: 'rgba(38,136,118,0.24)',
      caustic: 'rgba(140,232,212,0.22)',
      crescent: 'rgba(208,250,240,0.32)',
      glint: 'rgba(244,255,250,0.38)',
    },
    // Zone 4: Đầm Sương Đom Đóm — xanh tím hoa oải hương huyền ảo
    {
      baseId: TILE.WATER_MIST,
      baseA: '#5568a8',
      baseB: '#5f73b5',
      depth: 'rgba(64,76,138,0.25)',
      caustic: 'rgba(166,184,242,0.20)',
      crescent: 'rgba(210,222,255,0.30)',
      glint: 'rgba(236,248,255,0.38)',
    },
    // Zone 5: Vịnh Biển San Hô — xanh ngọc nhiệt đới rực rỡ
    {
      baseId: TILE.WATER_CORAL,
      baseA: '#2ec4cf',
      baseB: '#39cfd9',
      depth: 'rgba(28,166,180,0.22)',
      caustic: 'rgba(164,246,248,0.24)',
      crescent: 'rgba(226,253,254,0.36)',
      glint: 'rgba(255,253,240,0.44)',
    },
    // Zone 6: Thác Băng Cực Phong — xanh băng pha lê tinh khiết
    {
      baseId: TILE.WATER_GLACIER,
      baseA: '#6ec4ea',
      baseB: '#7dd0f2',
      depth: 'rgba(76,168,218,0.22)',
      caustic: 'rgba(206,242,255,0.26)',
      crescent: 'rgba(240,251,255,0.38)',
      glint: 'rgba(255,255,255,0.48)',
    },
  ];

  for (const wb of waterBiomes) {
    for (const f of [0, 1]) {
      putTile(wb.baseId + f, (c) => {
        // Nền màu đồng nhất mượt mà (tuyệt đối không kẻ sọc ngang mỗi 16px!)
        c.fillStyle = f === 0 ? wb.baseA : wb.baseB;
        c.fillRect(0, 0, 32, 32);

        const shiftX = f === 0 ? 0 : 8;
        const shiftY = f === 0 ? 0 : 3;

        // Dải sóng sâu mềm quấn biên liền mạch
        wrapEllipse(c, (8 + shiftX) % 32, (9 + shiftY) % 32, 11.5, 4.2, wb.depth);
        wrapEllipse(c, (24 + shiftX) % 32, (24 + shiftY) % 32, 12.5, 4.4, wb.depth);

        // Vầng ánh nước (caustic) trong suốt dịu mắt
        wrapEllipse(c, (20 + shiftX) % 32, (11 - shiftY + 32) % 32, 9.5, 3.0, wb.caustic);
        wrapEllipse(c, (7 + shiftX) % 32, (25 - shiftY + 32) % 32, 10.0, 3.2, wb.caustic);

        // Gợn sóng trăng lưỡi liềm thanh mảnh, rất dịu (dịch pha êm ái giữa 2 frame)
        c.strokeStyle = wb.crescent;
        c.lineWidth = 1.15;
        for (const [wx, wy, span] of [
          [5, 11, 8.5],
          [19, 23, 9.0],
        ] as const) {
          const sx = (wx + shiftX) % 32;
          for (const ox of [-32, 0, 32]) {
            const x = sx + ox;
            if (x + span < -1 || x > 33) continue;
            c.beginPath();
            c.moveTo(x, wy);
            c.quadraticCurveTo(x + span * 0.5, wy - 1.35, x + span, wy);
            c.stroke();
          }
        }

        // 1–2 chấm sáng nắng tinh tế, thưa nhẹ
        softCircle(c, (11 + shiftX * 1.4) % 28 + 2, f === 0 ? 8.5 : 15.5, 0.95, wb.glint);
        softCircle(c, (24 + shiftX) % 28 + 2, f === 0 ? 25.5 : 21.0, 0.75, wb.glint);
      });
    }
  }

  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  tex.refresh();
}

// ---------------------------------------------------------------- Nhân vật (giữ nguyên chuẩn AVATAR_RES từ src/art/avatar.ts)

const FALLBACK_HERO_RES = 2;

function avatarTexture(scene: Phaser.Scene, key: string, look: AvatarLook) {
  if (scene.textures.exists(key)) return;
  const res = FALLBACK_HERO_RES;
  const tex = scene.textures.createCanvas(key, FRAME_W * 9 * res, FRAME_H * res)!;
  drawAvatarSheet(tex.getContext(), look, res);
  const canvasMode = scene.sys.renderer.type === Phaser.CANVAS;
  for (const f of avatarFrames(res)) {
    const fr = tex.add(f.name, 0, f.x, f.y, f.w, f.h);
    if (fr) shrinkFrame(fr, res, canvasMode);
  }
  tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
  tex.refresh();
}

/** Vẽ lại texture dự phòng 'hero' (nhẹ 2×) chỉ dùng trước khi spritesheet Chibi tải xong */
export function renderHero(scene: Phaser.Scene, look: AvatarLook) {
  if (!scene.textures.exists('hero')) {
    avatarTexture(scene, 'hero', look);
    return;
  }
  const tex = scene.textures.get('hero') as Phaser.Textures.CanvasTexture;
  drawAvatarSheet(tex.getContext(), look, FALLBACK_HERO_RES);
  tex.refresh();
}

// ---------------------------------------------------------------- Thiên nhiên & Ngoại cảnh HD (2×)

function drawNatureAndProps(scene: Phaser.Scene) {
  // Cây sồi xanh lá tròn Ghibli nắng sớm (đồng bộ tree_oak.png)
  hdCanvas(scene, 'tree', 36, 44, 2, (c) => {
    softEllipse(c, 18, 41.5, 13, 3, 'rgba(52,82,42,0.26)');
    const trunkG = linGrad(c, 13, 22, 23, 41, [
      [0, '#c68852'],
      [0.55, '#9d6237'],
      [1, '#784624'],
    ]);
    c.beginPath();
    c.moveTo(15, 22);
    c.lineTo(21, 22);
    c.quadraticCurveTo(22, 34, 24.5, 40.5);
    c.lineTo(11.5, 40.5);
    c.quadraticCurveTo(14, 34, 15, 22);
    c.closePath();
    c.fillStyle = trunkG;
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.95;
    c.stroke();

    const puffs: [number, number, number, number, string][] = [
      [18, 21, 14.5, 10.5, '#42904f'],
      [11, 20, 8.5, 7, '#51a455'],
      [25, 20, 8.5, 7, '#3c854b'],
      [18, 15, 13.5, 10, '#6bc05e'],
      [11, 14, 8, 6.5, '#84d271'],
      [24.5, 14.5, 8, 6.5, '#59b057'],
      [17, 10, 10, 7.5, '#9ee078'],
      [12.5, 9.5, 6.2, 4.8, '#c6ee84'],
      [21.5, 10.5, 5.5, 4.2, '#8ed870'],
      [14, 7.2, 4.2, 2.6, '#e6f79c'],
    ];
    for (const [x, y, rx, ry, col] of puffs) softEllipse(c, x, y, rx, ry, col);
    // Hoa nhỏ vàng kem điểm xuyết trên tán lá
    for (const [fx, fy] of [[11, 16], [22, 17], [16, 12], [24, 13]]) {
      softCircle(c, fx, fy, 1.0, '#ffe278');
    }
    c.strokeStyle = 'rgba(92,57,34,0.62)';
    c.lineWidth = 0.95;
    c.beginPath();
    c.ellipse(18, 16, 14.6, 11.8, 0, 0, Math.PI * 2);
    c.stroke();
  });

  // Cây thông xanh ngọc pastel ven đồi (đồng bộ tree_pine.png)
  hdCanvas(scene, 'pine', 28, 44, 2, (c) => {
    softEllipse(c, 14, 41.5, 9.5, 2.5, 'rgba(42,74,56,0.24)');
    fillRoundRect(c, 11.5, 31, 5, 10.5, 1.5, '#b67d4c', INK, 0.85);
    const tiers: [number, number, number, string, string][] = [
      [34, 12.5, 12, '#4f9480', '#7ac4a8'],
      [26, 10.5, 11, '#5ca38c', '#8fd4b6'],
      [18.5, 8.5, 10, '#6bb39a', '#a6e2c4'],
      [11.5, 6.2, 9, '#7ec4a8', '#c6f0d4'],
    ];
    for (const [by, hw, h, dark, light] of tiers) {
      c.beginPath();
      c.moveTo(14, by - h);
      c.lineTo(14 + hw, by);
      c.quadraticCurveTo(14, by + 2.4, 14 - hw, by);
      c.closePath();
      c.fillStyle = linGrad(c, 14 - hw, by - h, 14 + hw, by, [
        [0, light],
        [0.55, dark],
        [1, '#3d7968'],
      ]);
      c.fill();
      c.strokeStyle = INK;
      c.lineWidth = 0.85;
      c.stroke();
    }
  });

  // Cây hoa anh đào phấn pastel mơ màng (đồng bộ tree_sakura.png)
  hdCanvas(scene, 'sakura', 38, 44, 2, (c) => {
    softEllipse(c, 19, 41.5, 13.5, 3, 'rgba(98,54,64,0.22)');
    c.beginPath();
    c.moveTo(15.5, 22);
    c.quadraticCurveTo(17, 32, 13, 40.5);
    c.lineTo(24.5, 40.5);
    c.quadraticCurveTo(21.5, 32, 22, 22);
    c.closePath();
    c.fillStyle = linGrad(c, 13, 22, 24, 40, [
      [0, '#b97e52'],
      [0.55, '#8f5a38'],
      [1, '#6c4026'],
    ]);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.9;
    c.stroke();

    const blooms: [number, number, number, number, string][] = [
      [19, 20, 15.5, 10.5, '#e895b4'],
      [11, 19, 8.8, 6.8, '#f2a8c3'],
      [27, 19.5, 8.8, 6.8, '#df88a8'],
      [19, 14.5, 14, 9.8, '#f9bed3'],
      [11.5, 13.5, 8.5, 6.4, '#ffd2e1'],
      [26, 14, 8, 6, '#f4aec6'],
      [18.5, 9.5, 10.5, 7, '#ffe0ea'],
      [13, 9, 6.5, 4.8, '#ffedf2'],
      [23.5, 9.5, 6, 4.5, '#ffd4e3'],
      [16, 6.8, 4.8, 2.9, '#fff9f2'],
    ];
    for (const [x, y, rx, ry, col] of blooms) softEllipse(c, x, y, rx, ry, col);
    c.strokeStyle = 'rgba(138,74,84,0.52)';
    c.lineWidth = 0.85;
    c.beginPath();
    c.ellipse(19, 15.2, 15.6, 11.2, 0, 0, Math.PI * 2);
    c.stroke();
    for (const [px, py] of [[9, 40], [14, 42], [25, 41], [29, 39.5], [19, 42.5]]) {
      softEllipse(c, px, py, 1.4, 0.8, '#ffd4e4');
    }
  });

  // Cây liễu rủ dạ quang dịu dàng (Vùng 4 — Đầm Sương Đom Đóm)
  hdCanvas(scene, 'willow', 42, 46, 2, (c) => {
    softEllipse(c, 21, 43.5, 15, 3, 'rgba(42,48,74,0.26)');
    c.beginPath();
    c.moveTo(18, 22);
    c.quadraticCurveTo(17, 34, 14, 42.5);
    c.lineTo(25.5, 42.5);
    c.quadraticCurveTo(23.5, 33, 24, 22);
    c.closePath();
    c.fillStyle = linGrad(c, 15, 22, 25, 42, [
      [0, '#8d7a8e'],
      [0.55, '#6a5b70'],
      [1, '#4c4054'],
    ]);
    c.fill();
    c.strokeStyle = '#4a3848';
    c.lineWidth = 0.85;
    c.stroke();

    softEllipse(c, 21, 14, 16, 10, '#4a8e88');
    softEllipse(c, 14, 13, 9, 6.5, '#5ca89f');
    softEllipse(c, 27, 14, 9, 6.5, '#4e9690');
    softEllipse(c, 20, 9.5, 11, 6.5, '#72c2b4');
    softEllipse(c, 16, 7.5, 6.5, 4, '#9be0cf');

    const strands: [number, number, number, string][] = [
      [7, 14, 34, '#4e968e'],
      [10.5, 13, 38, '#62b2a5'],
      [14, 14, 37, '#7cc9ba'],
      [17.5, 15, 35, '#58a499'],
      [21, 16, 36, '#6ebdac'],
      [24.5, 15, 38, '#58a499'],
      [28, 14, 39, '#7cc9ba'],
      [31.5, 14, 36, '#62b2a5'],
      [35, 15, 33, '#4c9088'],
    ];
    for (const [sx, sy, ey, col] of strands) {
      c.strokeStyle = col;
      c.lineWidth = 2.0;
      c.beginPath();
      c.moveTo(sx, sy);
      c.quadraticCurveTo(sx + (sx < 21 ? -2.2 : 2.2), (sy + ey) * 0.52, sx + (sx < 21 ? -1 : 1), ey);
      c.stroke();
      if (sx % 2 === 0 || Math.abs(sx - 21) < 8) {
        softCircle(c, sx + (sx < 21 ? -1 : 1), ey - 1, 1.15, 'rgba(210,255,228,0.82)');
      }
    }
  });

  // Cây dừa nhiệt đới nắng vàng (Vùng 5 — Vịnh Biển San Hô)
  hdCanvas(scene, 'palm', 34, 44, 2, (c) => {
    softEllipse(c, 17, 41.5, 10, 2.5, 'rgba(116,86,44,0.24)');
    for (let i = 0; i < 11; i++) {
      const t = i / 10;
      const x = 16.5 + Math.sin(t * Math.PI * 0.85) * 3.8;
      const y = 40 - t * 25;
      const w = 5.4 - t * 1.8;
      fillRoundRect(c, x - w / 2, y - 1.5, w, 3.2, 1.2, i % 2 ? '#d29a62' : '#bc844f', INK_SOFT, 0.6);
    }
    const topX = 18.8;
    const topY = 14.5;
    const fronds: [number, number, number, number, string][] = [
      [-14, 4, -8, -4, '#56b458'],
      [14, 5, 8, -4, '#4ca452'],
      [-12, -5, -6, -8, '#72cb68'],
      [12, -5, 6, -8, '#66be60'],
      [-7, 9, -4, 1, '#47994e'],
      [6, -9, 2, -11, '#8ce078'],
    ];
    for (const [ex, ey, cx, cy, col] of fronds) {
      c.strokeStyle = col;
      c.lineWidth = 3.2;
      c.beginPath();
      c.moveTo(topX, topY);
      c.quadraticCurveTo(topX + cx, topY + cy, topX + ex, topY + ey);
      c.stroke();
      c.strokeStyle = '#b8ee8c';
      c.lineWidth = 1.0;
      c.beginPath();
      c.moveTo(topX, topY - 0.5);
      c.quadraticCurveTo(topX + cx, topY + cy - 0.8, topX + ex * 0.85, topY + ey * 0.85);
      c.stroke();
    }
    softCircle(c, topX - 1.5, topY + 2, 2.1, '#a26b3b', INK, 0.65);
    softCircle(c, topX + 1.8, topY + 2.4, 2.1, '#925e32', INK, 0.65);
  });

  // Cây thông phủ tuyết pastel (Vùng 6 — Thác Băng Cực Phong)
  hdCanvas(scene, 'snow_pine', 28, 44, 2, (c) => {
    softEllipse(c, 14, 41.5, 9.5, 2.5, 'rgba(62,98,132,0.22)');
    fillRoundRect(c, 11.5, 31, 5, 10.5, 1.5, '#aa764c', INK, 0.8);
    const tiers: [number, number, number][] = [
      [34, 12.5, 12],
      [26, 10.5, 11],
      [18.5, 8.5, 10],
      [11.5, 6.2, 9],
    ];
    for (const [by, hw, h] of tiers) {
      c.beginPath();
      c.moveTo(14, by - h);
      c.lineTo(14 + hw, by);
      c.quadraticCurveTo(14, by + 2.2, 14 - hw, by);
      c.closePath();
      c.fillStyle = '#4d8e84';
      c.fill();
      c.strokeStyle = '#3b6462';
      c.lineWidth = 0.8;
      c.stroke();
      c.beginPath();
      c.moveTo(14, by - h);
      c.lineTo(14 + hw * 0.74, by - h * 0.34);
      c.quadraticCurveTo(14 + hw * 0.3, by - h * 0.12, 14, by - h * 0.3);
      c.quadraticCurveTo(14 - hw * 0.3, by - h * 0.12, 14 - hw * 0.74, by - h * 0.34);
      c.closePath();
      c.fillStyle = '#f6fcff';
      c.fill();
    }
  });

  // Bụi cây có hoa quả pastel
  hdCanvas(scene, 'bush', 18, 16, 2, (c) => {
    softEllipse(c, 9, 14, 7.5, 2, 'rgba(46,78,40,0.24)');
    softEllipse(c, 9, 9.5, 7.5, 5.4, '#4ea052', INK_SOFT, 0.85);
    softEllipse(c, 6.5, 8.2, 4.8, 3.8, '#6cc260');
    softEllipse(c, 11.5, 8.8, 4.4, 3.4, '#5db358');
    softEllipse(c, 8, 6.5, 3.4, 2.2, '#a4e37c');
    for (const [bx, by, col] of [[5.5, 9, '#ff98b2'], [11.5, 10, '#ffe378'], [8.5, 11, '#ffb4c8']] as const) {
      softCircle(c, bx, by, 1.35, col);
      softCircle(c, bx - 0.3, by - 0.3, 0.45, '#fffdf5');
    }
  });

  // Đá cuội bờ sông, tảng đá rêu & đá tuyết pastel
  hdCanvas(scene, 'rock', 18, 16, 2, (c) => {
    softEllipse(c, 9, 13.8, 7, 2.2, 'rgba(72,62,50,0.22)');
    softEllipse(c, 9, 10.2, 6.8, 4.6, linGrad(c, 3, 6, 15, 14, [[0, '#e2ddd0'], [0.6, '#c7bfb0'], [1, '#a69d8e']]), '#7d6e5d', 0.85);
    softEllipse(c, 7.2, 8.2, 2.8, 1.4, 'rgba(255,253,245,0.55)');
  });
  hdCanvas(scene, 'boulder', 28, 24, 2, (c) => {
    softEllipse(c, 14, 21.5, 11.5, 3, 'rgba(44,62,74,0.24)');
    softEllipse(c, 14, 14.5, 11, 8, linGrad(c, 4, 6, 22, 22, [[0, '#dce2e4'], [0.55, '#bcc6cc'], [1, '#95a3ad']]), '#6c7984', 0.9);
    softEllipse(c, 11, 10.5, 4.5, 2.4, 'rgba(255,254,248,0.5)');
    softEllipse(c, 19, 17, 4.4, 2.3, 'rgba(122,198,106,0.68)');
    softEllipse(c, 18.2, 16.4, 2.2, 1.1, 'rgba(174,230,136,0.72)');
  });
  hdCanvas(scene, 'rock_snow', 18, 16, 2, (c) => {
    softEllipse(c, 9, 13.8, 7, 2.2, 'rgba(64,92,120,0.22)');
    softEllipse(c, 9, 10.5, 6.8, 4.6, '#a5b5c6', '#67788c', 0.85);
    softEllipse(c, 9, 7.9, 5.9, 2.7, '#f7fcff');
  });

  // Lau sậy ven hồ Ghibli ấm áp
  hdCanvas(scene, 'reeds', 16, 18, 2, (c) => {
    softEllipse(c, 8, 16.8, 6.2, 1.4, 'rgba(220,250,255,0.34)');
    for (const [x, h, lean, col] of [
      [3.5, 13, -1.5, '#6cb960'],
      [6.8, 16, -0.4, '#84d072'],
      [10, 12.5, 0.8, '#62b05a'],
      [12.5, 15, 1.4, '#7ac668'],
    ] as const) {
      c.strokeStyle = col;
      c.lineWidth = 1.45;
      c.beginPath();
      c.moveTo(x, 17);
      c.quadraticCurveTo(x + lean * 0.5, 17 - h * 0.5, x + lean, 17 - h);
      c.stroke();
      softEllipse(c, x + lean, 17 - h + 2.2, 1.25, 2.3, '#a46a3f', INK, 0.55);
      softCircle(c, x + lean - 0.3, 17 - h + 1.4, 0.45, 'rgba(246,210,166,0.65)');
    }
  });

  // Bụi cỏ nhỏ, thảm hoa dại & bồn hoa gỗ tuyết tùng (cả key 'flowerbed' và 'flower_bed')
  hdCanvas(scene, 'tuft', 16, 14, 2, (c) => {
    for (const [x, h, col] of [[3.5, 7, '#64b55c'], [6.5, 9, '#84d271'], [9.5, 6.5, '#64b55c'], [12, 8, '#9fe07d']] as const) {
      c.strokeStyle = col;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(x, 13);
      c.quadraticCurveTo(x - 1, 13 - h * 0.5, x + (x < 8 ? -1.5 : 1.5), 13 - h);
      c.stroke();
    }
  });
  hdCanvas(scene, 'flower_patch', 16, 16, 2, (c) => {
    for (const [x, y, col] of [[3.5, 9.5, '#ffb4cc'], [8, 7.5, '#ffe680'], [12, 10.5, '#a8e2ff'], [6.5, 12.5, '#fffdf5']] as const) {
      c.strokeStyle = '#5eb058';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(x, y + 3.2);
      c.lineTo(x, y);
      c.stroke();
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        softCircle(c, x + Math.cos(a) * 1.4, y + Math.sin(a) * 1.4, 1.1, col);
      }
      softCircle(c, x, y, 0.85, '#f2b138');
    }
  });
  // Bồn hoa gỗ tuyết tùng, bàn dã ngoại ven vịnh & giàn hoa vòm Ghibli
  const drawFlowerBed = (c: Ctx) => {
    softEllipse(c, 11, 14.8, 10.0, 2.1, 'rgba(84,58,34,0.22)');
    // Chậu gỗ tuyết tùng mật ong có nẹp dọc & viền nắng ấm
    const boxG = linGrad(c, 2, 9, 2, 14.8, [
      [0, '#ecc28e'],
      [0.45, '#d39a60'],
      [1, '#aa703c'],
    ]);
    fillRoundRect(c, 2, 9, 18, 5.6, 1.8, boxG, INK, 0.85);
    c.strokeStyle = 'rgba(138,90,50,0.42)';
    c.lineWidth = 0.7;
    for (const sx of [6.5, 11, 15.5]) {
      c.beginPath();
      c.moveTo(sx, 9.8);
      c.lineTo(sx, 14.4);
      c.stroke();
    }
    fillRoundRect(c, 1.3, 8.1, 19.4, 1.8, 0.85, '#f5d09e', INK, 0.7);
    // Tán lá xanh mượt đa lớp
    softEllipse(c, 11, 8.2, 8.5, 2.9, '#57ac54');
    softEllipse(c, 9.5, 7.4, 6.4, 2.1, '#84d470');
    softEllipse(c, 14.2, 7.6, 4.2, 1.6, '#70c462');
    // Hoa cúc & hoa hồng pastel nở rộ có tâm vàng nắng
    for (const [fx, fy, col] of [[4.8, 6.7, '#ff9eb8'], [8.8, 5.5, '#ffe272'], [13.2, 5.9, '#fffdf4'], [17.0, 6.8, '#d8b4fe']] as const) {
      softCircle(c, fx, fy, 2.05, col, 'rgba(116,74,48,0.45)', 0.55);
      softCircle(c, fx - 0.5, fy - 0.5, 0.65, 'rgba(255,255,255,0.55)');
      softCircle(c, fx, fy, 0.76, '#f3b23a');
    }
  };
  hdCanvas(scene, 'flowerbed', 22, 16, 2, drawFlowerBed);
  hdCanvas(scene, 'flower_bed', 22, 16, 2, drawFlowerBed);

  // Bàn dã ngoại gỗ tuyết tùng ven vịnh (khăn kẻ sọc pastel, ấm trà gốm & giỏ mây)
  hdCanvas(scene, 'picnic_table', 34, 22, 2, (c) => {
    softEllipse(c, 17, 20.2, 15.2, 2.6, 'rgba(84,58,34,0.22)');
    // Ghế băng sau & chân gỗ chữ A
    fillRoundRect(c, 3.5, 7.2, 27, 2.6, 1.0, '#d89d64', INK, 0.75);
    fillRoundRect(c, 6.5, 11.5, 2.6, 8.5, 0.9, '#9f6636', INK, 0.75);
    fillRoundRect(c, 24.9, 11.5, 2.6, 8.5, 0.9, '#9f6636', INK, 0.75);
    // Mặt bàn gỗ mật ong sáng nắng
    const topG = linGrad(c, 2, 9.5, 2, 15.2, [[0, '#f5cf9a'], [0.55, '#dfa46a'], [1, '#c4864e']]);
    fillRoundRect(c, 2.2, 9.4, 29.6, 5.6, 1.6, topG, INK, 0.85);
    c.fillStyle = 'rgba(255,248,230,0.45)';
    c.fillRect(3.6, 10.1, 26.8, 1.0);
    // Khăn trải bàn sọc kem-san hô rủ duyên dáng giữa bàn
    fillRoundRect(c, 12.2, 9.4, 9.6, 6.8, 1.0, '#fff9ee', '#b27b62', 0.65);
    c.fillStyle = 'rgba(244,142,134,0.52)';
    c.fillRect(14.0, 9.7, 2.0, 6.2);
    c.fillRect(18.0, 9.7, 2.0, 6.2);
    c.fillRect(12.5, 11.6, 9.0, 1.6);
    // Ấm trà gốm xanh ngọc & giỏ mây mini trên bàn
    softCircle(c, 16.6, 8.8, 2.1, '#84d0dc', '#4a7d8a', 0.65);
    softCircle(c, 16.0, 8.2, 0.65, '#ffffff');
    softCircle(c, 19.6, 9.6, 1.0, '#fffdf4', '#9e8268', 0.5);
    fillRoundRect(c, 6.2, 7.6, 4.6, 3.0, 1.0, '#e8bc78', INK, 0.65);
    // Ghế băng phía trước
    fillRoundRect(c, 3.0, 15.8, 28, 3.2, 1.1, '#ecc08a', INK, 0.8);
    c.fillStyle = 'rgba(255,246,226,0.46)';
    c.fillRect(4.2, 16.3, 25.6, 0.8);
  });

  // Giàn hoa vòm gỗ mật ong phủ leo anh đào & hoa hồng pastel (cho khu vườn Làng Thanh Bình)
  hdCanvas(scene, 'flower_trellis', 28, 32, 2, (c) => {
    softEllipse(c, 14, 30.2, 12.5, 2.4, 'rgba(72,52,32,0.22)');
    // Hai chậu gỗ tuyết tùng hai bên chân giàn
    fillRoundRect(c, 2.2, 25.2, 6.6, 5.2, 1.3, '#cf9458', INK, 0.8);
    fillRoundRect(c, 19.2, 25.2, 6.6, 5.2, 1.3, '#cf9458', INK, 0.8);
    // Khung vòm gỗ mật ong
    c.strokeStyle = INK;
    c.lineWidth = 3.8;
    c.beginPath();
    c.moveTo(5.5, 25.5);
    c.lineTo(5.5, 12.5);
    c.arc(14, 12.5, 8.5, Math.PI, 0, false);
    c.lineTo(22.5, 25.5);
    c.stroke();
    c.strokeStyle = '#e8ba82';
    c.lineWidth = 2.2;
    c.stroke();
    // Nan gỗ ngang hai bên trụ
    c.strokeStyle = '#b97e48';
    c.lineWidth = 1.0;
    for (const ny of [16, 20, 23.5]) {
      c.beginPath();
      c.moveTo(3.8, ny);
      c.lineTo(7.2, ny);
      c.moveTo(20.8, ny);
      c.lineTo(24.2, ny);
      c.stroke();
    }
    // Dây leo xanh mướt quấn mềm quanh vòm
    for (const [lx, ly, r] of [
      [5.5, 22, 2.4], [5.2, 16, 2.6], [6.5, 10.5, 2.8], [10.2, 6.2, 3.0],
      [14.0, 4.8, 3.2], [18.0, 6.2, 3.0], [21.6, 10.4, 2.8], [22.8, 16.2, 2.6], [22.5, 22, 2.4],
    ] as const) {
      softCircle(c, lx, ly, r, '#5eb258');
      softCircle(c, lx - 0.5, ly - 0.5, r * 0.65, '#8ee078');
    }
    // Đóa hoa hồng phấn, kem & vàng nắng rực rỡ trên vòm
    for (const [fx, fy, col] of [
      [5.2, 18.5, '#ffb4cc'], [7.2, 11.2, '#ffe478'], [10.5, 5.8, '#ff9eb8'],
      [14.2, 4.2, '#fffdf4'], [17.8, 5.8, '#ffb4cc'], [21.2, 10.8, '#ffe478'],
      [22.6, 17.8, '#ff9eb8'], [13.5, 6.4, '#ffc8dc'],
    ] as const) {
      softCircle(c, fx, fy, 1.85, col, 'rgba(116,66,54,0.42)', 0.5);
      softCircle(c, fx, fy, 0.65, '#f5b83d');
    }
  });

  // Nấm dạ quang pastel (Vùng 4)
  hdCanvas(scene, 'glow_shroom', 16, 16, 2, (c) => {
    for (const [x, y, r] of [[5, 9, 3.2], [10.8, 10.8, 2.4], [8.2, 6.4, 2.2]] as const) {
      fillRoundRect(c, x - 0.9, y, 1.8, 14.5 - y, 0.7, '#eefaf5', '#4b7672', 0.55);
      softEllipse(c, x, y, r, r * 0.68, linGrad(c, x, y - r, x, y + r, [[0, '#d2fce9'], [0.55, '#6ce6cf'], [1, '#38a89d']]), '#35746e', 0.65);
      softCircle(c, x - r * 0.3, y - 0.4, 0.75, '#ffffff');
    }
  });

  // Tinh thể băng pha lê pastel (Vùng 6)
  hdCanvas(scene, 'ice_crystal', 18, 26, 2, (c) => {
    softEllipse(c, 9, 23.8, 7, 2.2, 'rgba(54,108,148,0.22)');
    const drawShard = (cx: number, topY: number, w: number, by: number, colA: string, colB: string) => {
      c.beginPath();
      c.moveTo(cx, topY);
      c.lineTo(cx + w, topY + (by - topY) * 0.32);
      c.lineTo(cx + w * 0.75, by);
      c.lineTo(cx - w * 0.75, by);
      c.lineTo(cx - w, topY + (by - topY) * 0.32);
      c.closePath();
      c.fillStyle = linGrad(c, cx - w, topY, cx + w, by, [[0, colA], [1, colB]]);
      c.fill();
      c.strokeStyle = '#4888b2';
      c.lineWidth = 0.75;
      c.stroke();
    };
    drawShard(4.5, 11, 2.6, 23.5, '#d6f2ff', '#72caf2');
    drawShard(13.5, 9.5, 2.8, 23.5, '#eaf8ff', '#5cbce8');
    drawShard(9, 2.5, 3.6, 24, '#ffffff', '#7dd3f8');
  });

  // Đèn lồng dạ minh (Vùng 4) & Đèn đá sa thạch ấm áp (Đầm Sen & Đảo Ngọc)
  hdCanvas(scene, 'wisp_lantern', 16, 30, 2, (c) => {
    softEllipse(c, 8, 28, 5, 1.8, 'rgba(46,44,74,0.26)');
    fillRoundRect(c, 6.8, 10, 2.4, 17, 1, '#8486a2', '#4c4d66', 0.75);
    fillRoundRect(c, 4.5, 25.5, 7, 3, 1, '#787a96', '#4c4d66', 0.75);
    fillRoundRect(c, 3.5, 3, 9, 7.5, 2, '#8b8da8', '#4c4d66', 0.8);
    fillRoundRect(c, 5, 4.5, 6, 4.5, 1.2, '#c8f8ff');
    softCircle(c, 8, 6.8, 2.2, '#f5feff');
  });
  hdCanvas(scene, 'shrine_lantern', 20, 30, 2, (c) => {
    softEllipse(c, 10, 28, 6.5, 2.2, 'rgba(72,54,36,0.24)');
    fillRoundRect(c, 5.5, 24.5, 9, 3.5, 1.2, '#dfd2ba', '#7e654b', 0.8);
    fillRoundRect(c, 8, 14, 4, 11, 1.0, '#ebe0cc', '#7e654b', 0.8);
    fillRoundRect(c, 5.5, 8, 9, 6.5, 1.2, '#d6c6ab', '#7e654b', 0.8);
    fillRoundRect(c, 7, 9.2, 6, 4.2, 0.8, '#ffe990');
    softCircle(c, 10, 11.2, 1.7, '#fffdf0');
    c.beginPath();
    c.moveTo(2, 8.4);
    c.quadraticCurveTo(10, 1.5, 18, 8.4);
    c.closePath();
    c.fillStyle = '#c9b79c';
    c.fill();
    c.strokeStyle = '#735c44';
    c.lineWidth = 0.85;
    c.stroke();
    softCircle(c, 10, 3.2, 1.4, '#f3e9d6', '#735c44', 0.65);
  });

  // Cột đèn gỗ tuyết tùng làng Ghibli (đồng bộ prop_lantern.png)
  hdCanvas(scene, 'lamp', 16, 32, 2, (c) => {
    softEllipse(c, 8, 30.5, 5.0, 1.6, 'rgba(74,48,26,0.24)');
    fillRoundRect(c, 5, 27.5, 6, 3.4, 1.2, '#c88c52', INK, 0.8);
    fillRoundRect(c, 6.8, 8, 2.4, 20, 0.9, '#dfa66c', INK, 0.8);
    fillRoundRect(c, 3.5, 6.5, 5.5, 2.2, 0.8, '#e6b177', INK, 0.75);
    fillRoundRect(c, 2.5, 10, 5.2, 6.2, 1.2, '#c88c52', INK, 0.8);
    fillRoundRect(c, 3.4, 11.2, 3.4, 3.8, 0.8, '#ffe788');
    softCircle(c, 5.1, 13.1, 1.4, '#fffde8');
    // dây leo hoa nhỏ quấn chân cột
    c.strokeStyle = '#6ec262';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(5.6, 28);
    c.quadraticCurveTo(10, 25, 7.2, 22);
    c.stroke();
    softCircle(c, 9.2, 25.2, 0.9, '#ffb4c8');
  });

  // Ghế gỗ tuyết tùng mật ong công viên ven hồ
  hdCanvas(scene, 'bench', 32, 16, 2, (c) => {
    softEllipse(c, 16, 14.5, 14, 2.1, 'rgba(78,52,28,0.24)');
    // Chân gỗ nâu hạt dẻ ấm áp
    fillRoundRect(c, 4.2, 9.5, 2.5, 5.2, 0.9, '#9f6838', INK, 0.75);
    fillRoundRect(c, 25.3, 9.5, 2.5, 5.2, 0.9, '#9f6838', INK, 0.75);
    // Tựa lưng & mặt ghế gỗ mật ong sáng nắng
    const backG = linGrad(c, 2, 3.5, 2, 7, [[0, '#f2c892'], [1, '#d3965c']]);
    const seatG = linGrad(c, 2, 7.6, 2, 11.2, [[0, '#f6d29e'], [1, '#d99e64']]);
    fillRoundRect(c, 2, 3.5, 28, 3.4, 1.2, backG, INK, 0.8);
    fillRoundRect(c, 2, 7.6, 28, 3.6, 1.2, seatG, INK, 0.8);
    c.fillStyle = 'rgba(255,246,226,0.48)';
    c.fillRect(3.2, 4.1, 25.6, 0.9);
    c.fillRect(3.2, 8.2, 25.6, 0.9);
  });

  // Thùng gỗ sồi mật ong đai đồng & kiện cá ấm áp
  hdCanvas(scene, 'barrel', 16, 18, 2, (c) => {
    softEllipse(c, 8, 16.5, 6.2, 1.8, 'rgba(76,50,28,0.24)');
    softEllipse(
      c,
      8,
      9.8,
      6.2,
      7.2,
      linGrad(c, 2, 4, 14, 16, [[0, '#ebbd86'], [0.55, '#cf9458'], [1, '#a66d3b']]),
      INK,
      0.85,
    );
    // Đai đồng nâu ấm thay vì sắt đen xám
    fillRoundRect(c, 2.1, 5.8, 11.8, 1.5, 0.6, '#926a48', INK, 0.45);
    fillRoundRect(c, 2.1, 12.1, 11.8, 1.5, 0.6, '#926a48', INK, 0.45);
    softEllipse(c, 8, 3.6, 4.6, 1.4, '#f5d2a0', INK_SOFT, 0.7);
  });
  hdCanvas(scene, 'crate', 16, 16, 2, (c) => {
    softEllipse(c, 8, 14.8, 6.8, 1.8, 'rgba(76,50,28,0.24)');
    fillRoundRect(
      c,
      1.5,
      2.5,
      13,
      12,
      1.6,
      linGrad(c, 1.5, 2.5, 14.5, 14.5, [[0, '#efc48d'], [1, '#c88c52']]),
      INK,
      0.85,
    );
    c.strokeStyle = '#9a6436';
    c.lineWidth = 1.0;
    c.beginPath();
    c.moveTo(2.5, 8.5);
    c.lineTo(13.5, 8.5);
    c.moveTo(3, 4);
    c.lineTo(13, 13);
    c.stroke();
  });

  // Biển chỉ đường gỗ & Đá dịch chuyển pha lê pastel
  hdCanvas(scene, 'signpost', 16, 24, 2, (c) => {
    softEllipse(c, 8, 22.8, 4.8, 1.6, 'rgba(76,50,28,0.24)');
    fillRoundRect(c, 6.8, 8, 2.4, 15, 0.8, '#b8804a', INK, 0.8);
    fillRoundRect(c, 1.5, 2.5, 13, 7.8, 1.8, '#efc68f', INK, 0.85);
    R(c, 3.5, 4.8, 9, 1.2, '#9e6c3d');
    R(c, 3.5, 7.2, 6.5, 1.2, '#9e6c3d');
  });
  hdCanvas(scene, 'waystone', 18, 30, 2, (c) => {
    softEllipse(c, 9, 28, 7, 2.2, 'rgba(54,74,90,0.24)');
    fillRoundRect(c, 3, 24, 12, 4.2, 1.6, '#d9d0be', '#7b6c58', 0.85);
    c.beginPath();
    c.moveTo(9, 2);
    c.lineTo(13.8, 7.5);
    c.lineTo(13.2, 24.5);
    c.lineTo(4.8, 24.5);
    c.lineTo(4.2, 7.5);
    c.closePath();
    c.fillStyle = linGrad(c, 4, 2, 14, 25, [[0, '#f3ebd8'], [0.6, '#ded2ba'], [1, '#bfb198']]);
    c.fill();
    c.strokeStyle = '#7b6a56';
    c.lineWidth = 0.85;
    c.stroke();
    c.beginPath();
    c.moveTo(9, 7.5);
    c.lineTo(11.6, 13.5);
    c.lineTo(9, 19.5);
    c.lineTo(6.4, 13.5);
    c.closePath();
    c.fillStyle = '#58c8f2';
    c.fill();
    softCircle(c, 9, 13.5, 1.6, '#ebfbff');
  });

  // Lửa trại bãi biển đá cuội & gỗ mật ong ấm áp (2 khung)
  hdCanvas(
    scene,
    'campfire',
    32,
    16,
    2,
    (c) => {
      for (const f of [0, 1]) {
        const ox = f * 16;
        softEllipse(c, ox + 8, 13.8, 7.0, 2.3, 'rgba(92,58,30,0.24)');
        // Vòng đá cuội ấm bao quanh lửa trại
        for (const [sx, sy] of [[2.8, 12.6], [5.8, 13.7], [10.2, 13.7], [13.2, 12.6]] as const) {
          softEllipse(c, ox + sx, sy, 1.7, 1.1, '#e6d8be', '#8c6f52', 0.55);
        }
        fillRoundRect(c, ox + 3, 10.6, 10, 2.3, 1, '#b87d48', INK, 0.7);
        fillRoundRect(c, ox + 4.4, 9.6, 7.2, 2.1, 1, '#d2975e', INK, 0.65);
        // Ngọn lửa đào-vàng kem rực rỡ dịu ấm
        softEllipse(c, ox + 8, 7.8 + f * 0.45, 4.0, 5.0 - f * 0.5, '#ff8a4c');
        softEllipse(c, ox + 8, 8.7, 2.6, 3.2 + f * 0.35, '#ffe06e');
        softCircle(c, ox + 8 + (f ? 0.9 : -0.6), 3.8, 1.15, '#fff7cc');
      }
    },
    [
      { name: '0', x: 0, y: 0, w: 16, h: 16 },
      { name: '1', x: 16, y: 0, w: 16, h: 16 },
    ],
  );

  // Vỏ sò, sao biển & rạn san hô pastel Ghibli (Vùng 5)
  hdCanvas(scene, 'shell', 16, 14, 2, (c) => {
    softEllipse(c, 8, 9.5, 4.8, 3.4, '#fee4d6', '#a8725e', 0.72);
    c.strokeStyle = '#df9f8a';
    c.lineWidth = 0.7;
    for (const dx of [-2, 0, 2]) {
      c.beginPath();
      c.moveTo(8, 12);
      c.lineTo(8 + dx, 6.8);
      c.stroke();
    }
    softCircle(c, 12.2, 11.4, 1.5, '#fff7ee', '#b28570', 0.55);
  });
  hdCanvas(scene, 'starfish', 16, 14, 2, (c) => {
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 5.6 : 2.3;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = 8 + Math.cos(a) * r;
      const py = 8 + Math.sin(a) * r * 0.82;
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.closePath();
    c.fillStyle = '#fb8ca0';
    c.fill();
    c.strokeStyle = '#a44a5e';
    c.lineWidth = 0.75;
    c.stroke();
    softCircle(c, 8, 8, 1.35, '#fff0b2');
  });
  hdCanvas(scene, 'coral_reef', 26, 18, 2, (c) => {
    // Rạn san hô ngũ sắc pastel hài hòa nước ngọc nhiệt đới
    softEllipse(c, 13, 13.8, 11.2, 3.6, 'rgba(22,126,140,0.24)');
    // san hô sừng hồng đào có viền ấm mềm
    c.lineCap = 'round';
    c.strokeStyle = '#a85266';
    c.lineWidth = 3.6;
    c.beginPath();
    c.moveTo(8, 14);
    c.lineTo(6.5, 6.8);
    c.moveTo(7.4, 10.5);
    c.lineTo(4.2, 8.2);
    c.moveTo(7.4, 10);
    c.lineTo(10.5, 6.5);
    c.stroke();
    c.strokeStyle = '#ff98a8';
    c.lineWidth = 2.4;
    c.stroke();
    // san hô não mơ cam pastel
    softEllipse(c, 15, 12.2, 4.9, 3.5, '#fcb47a', '#a8643c', 0.7);
    softEllipse(c, 14.2, 11.0, 2.5, 1.5, '#fff0b8');
    // san hô quạt hoa oải hương
    c.strokeStyle = '#7e5a9e';
    c.lineWidth = 3.0;
    c.beginPath();
    c.moveTo(20, 14);
    c.lineTo(21.5, 7.4);
    c.moveTo(20.6, 11);
    c.lineTo(18.0, 8.2);
    c.moveTo(20.8, 10.5);
    c.lineTo(23.6, 9.0);
    c.stroke();
    c.strokeStyle = '#d4b2ff';
    c.lineWidth = 1.9;
    c.stroke();
  });
}

// ---------------------------------------------------------------- Kiến trúc Làng Câu Cá ven hồ HD (2×) — đồng bộ Ghibli pastel

interface CozyHouseOpt {
  wallTop: string;
  wallBot: string;
  roofTop: string;
  roofBot: string;
  trim: string;
  door: string;
  awnA: string;
  awnB: string;
}

function drawCozyLakesideBuilding(c: Ctx, w: number, h: number, o: CozyHouseOpt) {
  const roofH = Math.round(h * 0.48);
  const baseY = h - 5;

  softEllipse(c, w / 2, h - 1.5, w * 0.48, 3.2, 'rgba(72,48,28,0.22)');

  // Móng đá sa thạch kem ấm áp (đồng bộ b_fishshop.png & b_stylist.png)
  fillRoundRect(c, 3, baseY, w - 6, 4.5, 1.6, '#e5d5b8', '#8a6b4c', 0.8);

  // Thân nhà ván gỗ kem ấm
  const wallG = linGrad(c, 0, roofH, 0, baseY, [
    [0, o.wallTop],
    [1, o.wallBot],
  ]);
  fillRoundRect(c, 4, roofH - 1, w - 8, baseY - roofH + 2, 1.5, wallG, INK, 0.9);
  c.strokeStyle = 'rgba(138,94,58,0.16)';
  c.lineWidth = 0.7;
  for (let y = roofH + 4; y < baseY; y += 4.5) {
    c.beginPath();
    c.moveTo(5, y);
    c.lineTo(w - 5, y);
    c.stroke();
  }
  fillRoundRect(c, 4, roofH, 3.6, baseY - roofH, 0.8, o.trim, INK, 0.7);
  fillRoundRect(c, w - 7.6, roofH, 3.6, baseY - roofH, 0.8, o.trim, INK, 0.7);

  c.fillStyle = 'rgba(92,54,28,0.18)';
  c.fillRect(4.5, roofH, w - 9, 3.0);

  // Mái ngói vảy cá pastel nắng ấm
  c.beginPath();
  c.moveTo(1, roofH + 1);
  c.lineTo(8, 5);
  c.lineTo(w - 8, 5);
  c.lineTo(w - 1, roofH + 1);
  c.closePath();
  c.fillStyle = linGrad(c, 0, 4, 0, roofH + 1, [
    [0, o.roofTop],
    [1, o.roofBot],
  ]);
  c.fill();
  c.strokeStyle = INK;
  c.lineWidth = 1.0;
  c.stroke();

  c.strokeStyle = 'rgba(255,252,240,0.28)';
  c.lineWidth = 0.85;
  for (let y = 10; y < roofH - 2; y += 5) {
    const inset = ((roofH - y) / roofH) * 6.5 + 2;
    c.beginPath();
    c.moveTo(inset, y);
    c.lineTo(w - inset, y);
    c.stroke();
  }
  fillRoundRect(c, 7, 3.5, w - 14, 2.8, 1.2, o.trim, INK, 0.8);

  // Mái hiên sọc lượn sóng
  const segW = 6;
  let si = 0;
  for (let x = 5; x < w - 8; x += segW) {
    const sw = Math.min(segW, w - 5 - x);
    c.fillStyle = si % 2 === 0 ? o.awnA : o.awnB;
    c.fillRect(x, roofH + 1, sw, 5.2);
    softCircle(c, x + sw / 2, roofH + 6.2, sw / 2, si % 2 === 0 ? o.awnA : o.awnB);
    si++;
  }

  // Cửa chính gỗ mật ong + bậc đá kem
  const dw = 12;
  const dx = (w - dw) / 2;
  fillRoundRect(c, dx - 2, baseY, dw + 4, 3.2, 1.2, '#f2e4c8', '#8a6b4c', 0.7);
  fillRoundRect(c, dx - 1, baseY - 15, dw + 2, 15.5, 2, o.trim, INK, 0.8);
  fillRoundRect(c, dx, baseY - 14, dw, 14, 1.5, o.door);
  fillRoundRect(c, dx + 2.2, baseY - 11.8, dw - 4.4, 4.5, 1, '#fff1a6', INK_SOFT, 0.6);
  softCircle(c, dx + dw - 2.6, baseY - 5.5, 1.1, '#f7c954');

  // Hai cửa sổ ánh nắng vàng ấm + bồn hoa
  for (const wx of [9.5, w - 19.5]) {
    const wy = roofH + 9;
    fillRoundRect(c, wx - 1, wy - 1, 11, 9, 1.5, o.trim, INK, 0.75);
    fillRoundRect(c, wx, wy, 9, 7, 0.8, '#f8d982');
    fillRoundRect(c, wx + 0.8, wy + 0.8, 7.4, 5.4, 0.5, 'rgba(255,252,226,0.62)');
    R(c, wx + 4, wy, 1, 7, o.trim);
    R(c, wx, wy + 3, 9, 1, o.trim);
    fillRoundRect(c, wx - 1.2, wy + 7.5, 11.4, 2.8, 1, '#ba824d', INK, 0.65);
    softCircle(c, wx + 1, wy + 7, 1.4, '#ff9eb8');
    softCircle(c, wx + 4.5, wy + 6.7, 1.5, '#ffe272');
    softCircle(c, wx + 8, wy + 7, 1.4, '#a6defa');
  }
  return roofH;
}

function drawBuildings(scene: Phaser.Scene) {
  const drawFishShop = (c: Ctx) => {
    const roofH = drawCozyLakesideBuilding(c, 64, 64, {
      wallTop: '#fbf4e4',
      wallBot: '#ebdcca',
      roofTop: '#6aaab5',
      roofBot: '#4c8694',
      trim: '#b67d4a',
      door: '#c48b55',
      awnA: '#7ac6e0',
      awnB: '#fffaf0',
    });
    fillRoundRect(c, 20, roofH - 19, 24, 15, 3, '#f6e4be', INK, 1.0);
    softEllipse(c, 30.5, roofH - 11.5, 6.2, 3.6, '#d9a468', INK, 0.8);
    c.beginPath();
    c.moveTo(35.5, roofH - 11.5);
    c.lineTo(39.5, roofH - 14.5);
    c.lineTo(39.5, roofH - 8.5);
    c.closePath();
    c.fillStyle = '#c48a52';
    c.fill();
    softCircle(c, 27.2, roofH - 12, 0.9, INK);
    c.strokeStyle = '#9ec45a';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(22.5, 58);
    c.lineTo(18.5, 41);
    c.stroke();
  };

  const drawStylistShop = (c: Ctx) => {
    const roofH = drawCozyLakesideBuilding(c, 64, 64, {
      wallTop: '#fff6f2',
      wallBot: '#f6e4de',
      roofTop: '#f3a4b8',
      roofBot: '#d97e98',
      trim: '#ba8254',
      door: '#e298a4',
      awnA: '#f5a8bc',
      awnB: '#fffaf5',
    });
    fillRoundRect(c, 20, roofH - 19, 24, 15, 3, '#fff7f8', INK, 1.0);
    c.beginPath();
    c.moveTo(32, roofH - 15.5);
    c.lineTo(35.5, roofH - 12);
    c.lineTo(37.5, roofH - 6.8);
    c.lineTo(26.5, roofH - 6.8);
    c.lineTo(28.5, roofH - 12);
    c.closePath();
    c.fillStyle = '#f69eb6';
    c.fill();
    c.strokeStyle = '#a85268';
    c.lineWidth = 0.8;
    c.stroke();
    softCircle(c, 32, roofH - 15.5, 1.3, '#f7c954');
  };

  // 1. Tiệm Câu Cá Ông Năm (b_fish + fallback b_fishshop)
  hdCanvas(scene, 'b_fish', 64, 64, 2, drawFishShop);
  hdCanvas(scene, 'b_fishshop', 64, 64, 2, drawFishShop);

  // 2. Tiệm Thời Trang & Tủ Đồ Cần Thủ (b_fashion + fallback b_stylist)
  hdCanvas(scene, 'b_fashion', 64, 64, 2, drawStylistShop);
  hdCanvas(scene, 'b_stylist', 64, 64, 2, drawStylistShop);

  // 3. Quầy Chợ Cá & Hoa Ghibli mái vòm sọc xanh ngọc-kem duyên dáng (nâng cấp hoàn toàn khỏi kiểu hộp thô!)
  hdCanvas(scene, 'b_market', 64, 52, 2, (c) => {
    softEllipse(c, 32, 49.5, 29.5, 3.6, 'rgba(78,52,28,0.22)');
    // Nền đá sa thạch kem bo tròn
    fillRoundRect(c, 4, 42.5, 56, 6.5, 3.0, '#ece0c7', '#947858', 0.85);
    // 2 trụ gỗ mật ong có giá đỡ chéo ấm áp
    fillRoundRect(c, 7, 13, 3.6, 33, 1.1, '#c88c54', INK, 0.85);
    fillRoundRect(c, 53.4, 13, 3.6, 33, 1.1, '#c88c54', INK, 0.85);
    // Quầy gỗ tuyết tùng bo góc với mặt phản sáng nắng
    const bodyG = linGrad(c, 6, 30, 6, 45, [[0, '#dfa56c'], [1, '#b67844']]);
    fillRoundRect(c, 6, 30.5, 52, 15.5, 2.2, bodyG, INK, 0.9);
    for (const y of [35.5, 40.5]) R(c, 7.5, y, 49, 0.85, '#9d6636');
    fillRoundRect(c, 4, 28, 56, 3.8, 1.5, '#f2ca94', INK, 0.85);
    // Giỏ mây cá tươi & lọ hoa cúc pastel trên mặt quầy
    for (const [bx, col] of [[14, '#70c8e8'], [26, '#fba874'], [38, '#f9a8c4'], [49, '#fae078']] as const) {
      fillRoundRect(c, bx - 4.8, 24.4, 9.6, 4.2, 1.6, '#f6dfb2', '#9c6e3e', 0.7);
      softEllipse(c, bx, 26.2, 3.3, 1.5, col, INK_SOFT, 0.55);
    }
    // Đèn lồng giấy vàng ấm treo dưới mái hiên
    softCircle(c, 32, 20.5, 2.8, '#ffe078', '#a86b2a', 0.65);
    softCircle(c, 32, 20.5, 1.3, '#fffdf0');
    // Mái vòm vải sọc xanh ngọc biển & kem nắng uốn cong mềm mại
    c.beginPath();
    c.moveTo(2, 14.5);
    c.quadraticCurveTo(32, 2, 62, 14.5);
    c.lineTo(62, 17);
    c.lineTo(2, 17);
    c.closePath();
    c.fillStyle = '#fff9ee';
    c.fill();
    for (let i = 0; i < 8; i++) {
      const x = 2 + i * 7.5;
      const col = i % 2 === 0 ? '#6ec2d4' : '#fff9ee';
      const topY = 7.5 + Math.pow((i - 3.5) / 3.8, 2) * 5.2;
      c.fillStyle = col;
      c.fillRect(x, topY, 7.6, 17 - topY);
      softCircle(c, x + 3.8, 17, 3.8, col, '#7c5538', 0.55);
    }
    c.strokeStyle = INK;
    c.lineWidth = 0.95;
    c.beginPath();
    c.moveTo(2, 14.5);
    c.quadraticCurveTo(32, 2, 62, 14.5);
    c.stroke();
    // Chậu hoa nhỏ xinh hai bên chân quầy
    softCircle(c, 6.2, 44.5, 2.2, '#6ec262', '#4c7838', 0.55);
    softCircle(c, 6.2, 43.2, 1.1, '#ffb4cc');
    softCircle(c, 57.8, 44.5, 2.2, '#6ec262', '#4c7838', 0.55);
    softCircle(c, 57.8, 43.2, 1.1, '#ffe478');
  });

  // 3b. Quầy Hộp Báu & Đổi Sò (b_gacha — gian hàng kho báu mái vòm vàng-tím & rương báu lung linh)
  hdCanvas(scene, 'b_gacha', 64, 58, 2, (c) => {
    softEllipse(c, 32, 55.2, 29.5, 3.6, 'rgba(72,46,28,0.24)');
    // Bệ đá sa thạch kem ấm
    fillRoundRect(c, 4, 48.5, 56, 6.2, 2.8, '#efe3c9', '#8f7252', 0.85);
    // 2 trụ gỗ mật ong viền vàng đồng
    fillRoundRect(c, 7, 17, 3.8, 33, 1.1, '#c98e4e', INK, 0.85);
    fillRoundRect(c, 53.2, 17, 3.8, 33, 1.1, '#c98e4e', INK, 0.85);
    // Thân quầy gỗ sang trọng viền vàng hoàng kim
    const bodyG = linGrad(c, 6, 34, 6, 50, [[0, '#7c5aa8'], [1, '#4e3574']]);
    fillRoundRect(c, 6, 34.5, 52, 15.5, 2.4, bodyG, INK, 0.9);
    fillRoundRect(c, 8.5, 37, 47, 10.5, 1.6, '#5c3f88', '#f5c758', 0.8);
    // Biểu tượng vỏ sò ngọc trai chính giữa mặt quầy
    softEllipse(c, 32, 42.2, 5.5, 4.0, '#fdf2d0', '#b88332', 0.75);
    softCircle(c, 32, 42.2, 1.9, '#7dd3fc', '#3b82f6', 0.55);
    // Mặt bàn trưng bày kem vàng
    fillRoundRect(c, 4, 32, 56, 3.8, 1.5, '#f5d292', INK, 0.85);
    // 3 Rương Kho Báu mini (Gỗ · Bạc · Vàng Mythic) trưng trên quầy
    fillRoundRect(c, 11, 25.5, 10.5, 7.0, 1.6, '#d99a56', INK, 0.75);
    fillRoundRect(c, 14.5, 28.0, 3.5, 2.0, 0.5, '#fde047');
    fillRoundRect(c, 25.5, 23.0, 13.0, 9.5, 2.0, '#f7c948', INK, 0.85);
    fillRoundRect(c, 26.5, 23.8, 11.0, 3.0, 1.0, '#fff3b0');
    softCircle(c, 32, 28.0, 1.8, '#38bdf8', INK, 0.55);
    fillRoundRect(c, 42.5, 25.5, 10.5, 7.0, 1.6, '#c7d2fe', INK, 0.75);
    fillRoundRect(c, 46.0, 28.0, 3.5, 2.0, 0.5, '#f472b6');
    // Mái vòm hoàng gia tím-vàng lượn sóng + chóp sao vàng
    c.beginPath();
    c.moveTo(2, 18.5);
    c.quadraticCurveTo(32, 3.5, 62, 18.5);
    c.lineTo(62, 21.2);
    c.lineTo(2, 21.2);
    c.closePath();
    c.fillStyle = '#fef3c7';
    c.fill();
    for (let i = 0; i < 8; i++) {
      const x = 2 + i * 7.5;
      const col = i % 2 === 0 ? '#7e5bef' : '#fcd34d';
      const topY = 10.0 + Math.pow((i - 3.5) / 3.8, 2) * 6.0;
      c.fillStyle = col;
      c.fillRect(x, topY, 7.6, 21.2 - topY);
      softCircle(c, x + 3.8, 21.2, 3.8, col, '#6d4b2d', 0.55);
    }
    c.strokeStyle = INK;
    c.lineWidth = 0.95;
    c.beginPath();
    c.moveTo(2, 18.5);
    c.quadraticCurveTo(32, 3.5, 62, 18.5);
    c.stroke();
    // Chóp vương miện / sao vàng trên đỉnh mái
    softCircle(c, 32, 7.0, 4.2, '#fde047', INK, 0.8);
    softCircle(c, 32, 7.0, 2.0, '#fffbeb');
  });

  // 3c. Đài Phù Phép & Vật Tổ (b_enchant — đền đá cổ ngữ & tinh thể pha lê tím-lam lơ lửng)
  hdCanvas(scene, 'b_enchant', 64, 58, 2, (c) => {
    softEllipse(c, 32, 54.5, 27.5, 4.2, 'rgba(67,56,202,0.24)');
    // Bậc thềm đá cổ ngữ tròn 2 tầng
    softEllipse(c, 32, 50.0, 26, 6.2, '#ddd6c7', '#7b6d5c', 0.9);
    softEllipse(c, 32, 46.8, 21.5, 5.2, '#efe9dc', '#8b7d6b', 0.85);
    // Vòng ma pháp phát sáng xanh lam trên mặt bệ
    softEllipse(c, 32, 46.2, 16.5, 3.4, 'rgba(139,92,246,0.22)', '#a78bfa', 0.85);
    // Hai trụ đá cổ ngữ hai bên vòm
    for (const px of [12, 45.5]) {
      fillRoundRect(c, px, 19, 6.5, 28, 1.6, '#e7e0d2', INK, 0.85);
      fillRoundRect(c, px - 1.2, 17, 8.9, 3.4, 1.0, '#f5efe2', INK, 0.75);
      // Ký tự cổ ngữ phát sáng trên thân trụ
      fillRoundRect(c, px + 2.1, 24, 2.3, 6.5, 0.9, '#38bdf8');
      fillRoundRect(c, px + 2.1, 33, 2.3, 5.5, 0.9, '#c084fc');
    }
    // Vòm đá cổng thần bí phía trên
    c.beginPath();
    c.arc(32, 21, 18.5, Math.PI, 0, false);
    c.lineWidth = 5.4;
    c.strokeStyle = '#ece6d8';
    c.stroke();
    c.lineWidth = 1.0;
    c.strokeStyle = INK;
    c.beginPath();
    c.arc(32, 21, 21.2, Math.PI, 0, false);
    c.stroke();
    c.beginPath();
    c.arc(32, 21, 15.8, Math.PI, 0, false);
    c.stroke();
    // Bệ thờ nhỏ ở chính giữa
    fillRoundRect(c, 25, 38.5, 14, 8.2, 1.8, '#d6cfc2', INK, 0.8);
    fillRoundRect(c, 23.5, 36.8, 17, 2.8, 1.0, '#f2ece0', INK, 0.75);
    // Quầng sáng pha lê huyền ảo
    const glow = c.createRadialGradient(32, 25.5, 1.5, 32, 25.5, 13);
    glow.addColorStop(0, 'rgba(192,132,252,0.72)');
    glow.addColorStop(0.55, 'rgba(56,189,248,0.34)');
    glow.addColorStop(1, 'rgba(56,189,248,0)');
    c.fillStyle = glow;
    c.beginPath();
    c.arc(32, 25.5, 13, 0, Math.PI * 2);
    c.fill();
    // Tinh thể Pha Lê Phù Phép lơ lửng giữa đền
    c.beginPath();
    c.moveTo(32, 13.5);
    c.lineTo(38.5, 24.5);
    c.lineTo(32, 35.5);
    c.lineTo(25.5, 24.5);
    c.closePath();
    c.fillStyle = linGrad(c, 26, 14, 38, 35, [[0, '#f5d0fe'], [0.45, '#a855f7'], [1, '#38bdf8']]);
    c.fill();
    c.strokeStyle = '#3b0764';
    c.lineWidth = 0.9;
    c.stroke();
    softCircle(c, 30.2, 21.5, 1.8, '#ffffff');
    // 2 viên tinh thể vệ tinh nhỏ
    softCircle(c, 22, 26.5, 1.7, '#7dd3fc', '#1d4ed8', 0.45);
    softCircle(c, 42, 26.5, 1.7, '#e879f9', '#7e22ce', 0.45);
  });

  // 3d. Xưởng Luyện Cần & Vật Liệu (b_workshop — nhà gỗ mái ngói đỏ gạch có ống khói lò rèn & đe sắt)
  hdCanvas(scene, 'b_workshop', 64, 62, 2, (c) => {
    // Ống khói đá phía góc phải mái
    fillRoundRect(c, 45, 3, 7.5, 18, 1.4, '#b8a998', INK, 0.85);
    fillRoundRect(c, 43.8, 2, 9.9, 2.8, 1.0, '#d6c9b8', INK, 0.75);
    softCircle(c, 49.5, 0.8, 2.4, 'rgba(255,250,240,0.68)');
    const roofH = drawCozyLakesideBuilding(c, 64, 62, {
      wallTop: '#f8efe0',
      wallBot: '#e7d5bc',
      roofTop: '#d97757',
      roofBot: '#a94c32',
      trim: '#8f5832',
      door: '#7c4d2c',
      awnA: '#f59e0b',
      awnB: '#fff7ed',
    });
    // Biển hiệu Búa & Đe rèn nổi bật trên mái
    fillRoundRect(c, 21, roofH - 18, 22, 14, 2.8, '#f5e1b8', INK, 1.0);
    // Hình búa rèn
    fillRoundRect(c, 27, roofH - 14.5, 10, 4.0, 1.0, '#64748b', INK, 0.7);
    fillRoundRect(c, 31, roofH - 10.5, 2.2, 5.2, 0.6, '#b45309', INK, 0.55);
    // Đe rèn nhỏ bên hiên trái
    fillRoundRect(c, 8.5, 51, 8.5, 4.2, 1.2, '#475569', INK, 0.75);
    fillRoundRect(c, 10.5, 54.5, 4.5, 2.6, 0.6, '#334155', INK, 0.65);
    // Ánh lửa lò rèn ấm hắt qua ô cửa
    softCircle(c, 32, 49, 2.2, 'rgba(251,146,60,0.45)');
  });

  // 4. Bảng Top Câu Cá (b_board — đồng bộ prop_board.png)
  hdCanvas(scene, 'b_board', 32, 32, 2, (c) => {
    softEllipse(c, 16, 30.5, 13, 2, 'rgba(76,50,28,0.22)');
    fillRoundRect(c, 5, 9, 3, 21.5, 1, '#ba824d', INK, 0.8);
    fillRoundRect(c, 24, 9, 3, 21.5, 1, '#ba824d', INK, 0.8);
    fillRoundRect(c, 2.5, 6, 27, 17, 1.8, '#d49a60', INK, 0.9);
    fillRoundRect(c, 4, 7.5, 24, 14, 1.2, '#eab778');
    fillRoundRect(c, 0.5, 2, 31, 4.5, 1.5, '#8ac0cf', INK, 0.85);
    softEllipse(c, 16, 4.2, 4, 2, '#f8cc58', INK, 0.65);
    for (const [ry, col] of [[10, '#f8cc58'], [14, '#fffdf5'], [18, '#f5a572']] as const) {
      softCircle(c, 7.5, ry, 1.4, col);
      fillRoundRect(c, 10.5, ry - 1, 14.5, 2, 0.8, '#fffaf0');
    }
  });

  // 5. Bảng Nhiệm Vụ Ngư Thủ (b_quest)
  hdCanvas(scene, 'b_quest', 32, 32, 2, (c) => {
    softEllipse(c, 16, 30.5, 13, 2, 'rgba(76,50,28,0.22)');
    fillRoundRect(c, 5, 9, 3, 21.5, 1, '#ba824d', INK, 0.8);
    fillRoundRect(c, 24, 9, 3, 21.5, 1, '#ba824d', INK, 0.8);
    fillRoundRect(c, 2.5, 6, 27, 17, 1.8, '#cc9058', INK, 0.9);
    fillRoundRect(c, 4, 7.5, 24, 14, 1.2, '#e6b87e');
    fillRoundRect(c, 0.5, 2, 31, 4.5, 1.5, '#d68264', INK, 0.85);
    for (const [px, py, pin] of [[5.5, 9, '#ec7668'], [13, 8.5, '#f6c24e'], [20, 9.5, '#6cb8e2']] as const) {
      fillRoundRect(c, px, py, 6.5, 8.5, 0.8, '#fffcf2', '#b3956e', 0.6);
      softCircle(c, px + 3.2, py + 1.2, 0.9, pin);
      R(c, px + 1.2, py + 3.6, 4, 0.7, '#b59a7a');
      R(c, px + 1.2, py + 5.6, 3.2, 0.7, '#b59a7a');
    }
  });
}

// ---------------------------------------------------------------- Hạt hiệu ứng khí quyển & ánh sáng

function drawFx(scene: Phaser.Scene) {
  canvas(scene, 'solid_tile', T, T, () => {});
  hdCanvas(scene, 'shadow', 14, 6, 2, (c) => softEllipse(c, 7, 3, 6.2, 2.4, 'rgba(15,24,32,0.28)'));
  hdCanvas(scene, 'shadow_big', 28, 10, 2, (c) => softEllipse(c, 14, 5, 13, 4.2, 'rgba(15,24,32,0.3)'));
  hdCanvas(scene, 'puff', 10, 10, 2, (c) => {
    const g = c.createRadialGradient(5, 5, 0.5, 5, 5, 4.6);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.65, 'rgba(240,249,255,0.65)');
    g.addColorStop(1, 'rgba(240,249,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 10, 10);
  });
  hdCanvas(scene, 'spark', 9, 9, 2, (c) => {
    c.fillStyle = '#fffbeb';
    c.beginPath();
    c.moveTo(4.5, 0.5);
    c.quadraticCurveTo(4.5, 4.5, 8.5, 4.5);
    c.quadraticCurveTo(4.5, 4.5, 4.5, 8.5);
    c.quadraticCurveTo(4.5, 4.5, 0.5, 4.5);
    c.quadraticCurveTo(4.5, 4.5, 4.5, 0.5);
    c.fill();
  });
  hdCanvas(scene, 'petal', 6, 5, 2, (c) => {
    softEllipse(c, 3, 2.5, 2.6, 1.5, '#fbcfe8');
    softEllipse(c, 2.4, 2.1, 1.2, 0.7, '#ffffff');
  });
  hdCanvas(scene, 'leaf', 6, 5, 2, (c) => {
    softEllipse(c, 3, 2.5, 2.6, 1.6, '#f59e0b');
    softEllipse(c, 2.2, 2.1, 1.2, 0.7, '#fde047');
  });
  hdCanvas(scene, 'snowflake', 6, 6, 2, (c) => {
    softCircle(c, 3, 3, 2.4, 'rgba(224,242,254,0.45)');
    softCircle(c, 3, 3, 1.45, 'rgba(255,255,255,0.96)');
  });
  hdCanvas(scene, 'bamboo_leaf', 8, 4, 2, (c) => {
    c.save();
    c.translate(4, 2);
    c.rotate(-0.18);
    softEllipse(c, 0, 0, 3.4, 1.15, '#34d399');
    softEllipse(c, -0.5, -0.2, 1.9, 0.5, '#a7f3d0');
    c.restore();
  });
  hdCanvas(scene, 'bubble', 8, 8, 2, (c) => {
    c.strokeStyle = 'rgba(224,250,255,0.88)';
    c.lineWidth = 0.9;
    c.beginPath();
    c.arc(4, 4, 2.8, 0, Math.PI * 2);
    c.stroke();
    softCircle(c, 4, 4, 2.5, 'rgba(165,243,252,0.22)');
    softCircle(c, 2.9, 2.8, 0.8, 'rgba(255,255,255,0.95)');
  });
  hdCanvas(scene, 'ember', 6, 6, 2, (c) => {
    const g = c.createRadialGradient(3, 3, 0.2, 3, 3, 2.8);
    g.addColorStop(0, 'rgba(255,250,220,1)');
    g.addColorStop(0.42, 'rgba(251,146,60,0.88)');
    g.addColorStop(1, 'rgba(244,63,94,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 6, 6);
  });
  hdCanvas(scene, 'rain', 2, 10, 2, (c) => {
    c.fillStyle = linGrad(c, 0, 0, 0, 10, [
      [0, 'rgba(200,235,255,0)'],
      [0.5, 'rgba(210,240,255,0.75)'],
      [1, 'rgba(255,255,255,0.9)'],
    ]);
    c.fillRect(0.4, 0, 1.1, 10);
  });
  hdCanvas(scene, 'firefly', 6, 6, 2, (c) => {
    const g = c.createRadialGradient(3, 3, 0.2, 3, 3, 2.8);
    g.addColorStop(0, 'rgba(255,255,220,1)');
    g.addColorStop(0.45, 'rgba(254,240,138,0.75)');
    g.addColorStop(1, 'rgba(254,240,138,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 6, 6);
  });
  if (!scene.textures.exists('light')) {
    const tex = scene.textures.createCanvas('light', 64, 64)!;
    const c = tex.getContext();
    const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.32, 'rgba(255,255,255,0.55)');
    gr.addColorStop(0.68, 'rgba(255,255,255,0.16)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 64);
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    tex.refresh();
  }
  // Hạt tốc độ mềm cho chạy nhanh Cozy Sprint (Shift / double-tap)
  hdCanvas(scene, 'speed_streak', 12, 4, 2, (c) => {
    c.fillStyle = linGrad(c, 0, 2, 12, 2, [
      [0, 'rgba(255,255,255,0)'],
      [0.35, 'rgba(224,247,255,0.75)'],
      [0.75, 'rgba(255,255,255,0.95)'],
      [1, 'rgba(255,255,255,0)'],
    ]);
    c.beginPath();
    c.ellipse(6, 2, 5.5, 1.15, 0, 0, Math.PI * 2);
    c.fill();
  });
  // Tinh tú 4 cánh sắc nét cho Đảo Ảo Ảnh Hoàng Hôn, Đầm Tinh Vân Sao Băng & Điểm Sủi Bọt
  hdCanvas(scene, 'star_mote', 10, 10, 2, (c) => {
    const g = c.createRadialGradient(5, 5, 0.3, 5, 5, 4.6);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 10, 10);
    c.fillStyle = '#ffffff';
    c.beginPath();
    c.moveTo(5, 0.4);
    c.quadraticCurveTo(5, 5, 9.6, 5);
    c.quadraticCurveTo(5, 5, 5, 9.6);
    c.quadraticCurveTo(5, 5, 0.4, 5);
    c.quadraticCurveTo(5, 5, 5, 0.4);
    c.fill();
  });
}

/** Texture HD cho 2 đôi cánh & 2 thú cưng cao cấp Phase 3 (Ảo Ảnh Hoàng Hôn & Tinh Vân Sao Băng) */
function drawPhase3CosmeticTextures(scene: Phaser.Scene) {
  // 1. Cánh Thái Dương Nhật Thực (`wings_sunburst`)
  hdCanvas(scene, 'wings_sunburst', 30, 20, 2, (c) => {
    // Vầng hào quang thái dương dịu ở tâm
    const halo = c.createRadialGradient(15, 10, 1, 15, 10, 10);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
    halo.addColorStop(1, 'rgba(251, 146, 60, 0)');
    c.fillStyle = halo;
    c.fillRect(4, 0, 22, 20);
    const cols = ['#fef08a', '#fbbf24', '#fb923c', '#f43f5e'];
    for (const side of [-1, 1]) {
      c.save();
      c.translate(15, 10);
      c.scale(side, 1);
      for (let i = 0; i < 4; i++) {
        c.save();
        c.rotate(-0.48 + i * 0.27);
        softEllipse(c, 8.2 - i * 0.8, -1.2 + i * 1.15, 6.8 - i * 0.75, 2.35, cols[i], '#9a3412', 0.65);
        softEllipse(c, 9.4 - i * 0.7, -1.6 + i * 1.15, 2.6, 0.85, 'rgba(255,253,235,0.75)');
        c.restore();
      }
      c.restore();
    }
  });

  // 2. Dải Lụa Tinh Vân (`wings_galaxy_ribbon`)
  hdCanvas(scene, 'wings_galaxy_ribbon', 30, 20, 2, (c) => {
    for (const side of [-1, 1]) {
      c.save();
      c.translate(15, 10);
      c.scale(side, 1);
      // Cánh dải lụa trên (tím-lam chuyển sắc)
      c.beginPath();
      c.moveTo(1.2, -0.5);
      c.bezierCurveTo(6.5, -9.2, 13.8, -7.8, 14.2, -2.0);
      c.bezierCurveTo(11.6, 0.8, 6.4, 0.4, 1.2, 1.6);
      c.closePath();
      c.fillStyle = linGrad(c, 1, -8, 14, 1, [
        [0, '#4338ca'],
        [0.5, '#a855f7'],
        [1, '#38bdf8'],
      ]);
      c.fill();
      c.strokeStyle = '#e0f2fe';
      c.lineWidth = 0.7;
      c.stroke();
      // Đuôi dải lụa mềm bên dưới (hồng-tím tinh vân)
      c.beginPath();
      c.moveTo(1.8, 1.4);
      c.bezierCurveTo(6.2, 2.2, 11.4, 4.8, 12.2, 7.6);
      c.bezierCurveTo(8.4, 8.2, 4.4, 5.4, 1.6, 3.4);
      c.closePath();
      c.fillStyle = linGrad(c, 2, 1, 12, 8, [
        [0, '#c084fc'],
        [1, '#f472b6'],
      ]);
      c.fill();
      c.strokeStyle = '#fbcfe8';
      c.lineWidth = 0.6;
      c.stroke();
      // Đốm sao nhỏ lấp lánh trên dải lụa
      softCircle(c, 7.6, -4.4, 0.85, '#ffffff');
      softCircle(c, 10.8, -2.8, 0.65, '#bae6fd');
      softCircle(c, 8.2, 4.8, 0.7, '#fef08a');
      c.restore();
    }
  });

  const twoFrames = [
    { name: '0', x: 0, y: 0, w: 14, h: 14 },
    { name: '1', x: 14, y: 0, w: 14, h: 14 },
  ];

  // 3. Phượng Hoàng Hoàng Hôn Con (`pet_solar_phoenix`) — 2 khung nhảy tung tăng
  hdCanvas(
    scene,
    'pet_solar_phoenix',
    28,
    14,
    2,
    (c) => {
      for (const f of [0, 1]) {
        const ox = f * 14;
        const bob = f ? -1.0 : 0;
        // Đuôi lửa vàng cam rực rỡ
        softEllipse(c, ox + 2.8, 8.6 + bob, 2.4, 1.4, '#f43f5e', '#9f1239', 0.5);
        softEllipse(c, ox + 2.2, 7.6 + bob, 2.1, 1.1, '#fb923c');
        // Thân tròn vàng mật - cam san hô
        softEllipse(
          c,
          ox + 7.2,
          8.1 + bob,
          4.2,
          3.6,
          linGrad(c, ox + 3, 4 + bob, ox + 11, 12 + bob, [
            [0, '#fef08a'],
            [0.55, '#fb923c'],
            [1, '#f43f5e'],
          ]),
          INK,
          0.7,
        );
        // Cánh nhỏ vỗ nhịp nhàng
        softEllipse(c, ox + 5.8, (f ? 7.0 : 8.5) + bob, 2.2, 1.3, '#fde047', '#c2410c', 0.5);
        // Mào lửa 3 đỉnh
        softEllipse(c, ox + 7.2, 3.6 + bob, 2.2, 1.3, '#fde047', '#ea580c', 0.5);
        softCircle(c, ox + 6.4, 2.8 + bob, 0.9, '#fffbeb');
        // Mỏ vàng & mắt long lanh
        c.fillStyle = '#f59e0b';
        c.beginPath();
        c.moveTo(ox + 10.6, 7.0 + bob);
        c.lineTo(ox + 12.6, 7.8 + bob);
        c.lineTo(ox + 10.6, 8.6 + bob);
        c.closePath();
        c.fill();
        softCircle(c, ox + 9.2, 7.0 + bob, 0.9, '#2b1912');
        softCircle(c, ox + 9.5, 6.7 + bob, 0.35, '#ffffff');
      }
    },
    twoFrames,
  );

  // 4. Sứa Tinh Vân Phát Sáng (`pet_nebula_jelly`) — 2 khung trôi bồng bềnh
  hdCanvas(
    scene,
    'pet_nebula_jelly',
    28,
    14,
    2,
    (c) => {
      for (const f of [0, 1]) {
        const ox = f * 14;
        const bob = f ? -1.1 : 0.3;
        // Xúc tu phát sáng lam-tím uốn lượn
        const sway = f ? 0.9 : -0.9;
        for (const [tx, col] of [
          [4.8, '#38bdf8'],
          [7.0, '#e879f9'],
          [9.2, '#818cf8'],
        ] as const) {
          c.strokeStyle = col;
          c.lineWidth = 1.1;
          c.beginPath();
          c.moveTo(ox + tx, 8.2 + bob);
          c.quadraticCurveTo(ox + tx + sway, 10.6 + bob, ox + tx - sway * 0.5, 12.8 + bob);
          c.stroke();
        }
        // Vòm sứa trong suốt tinh vân
        c.beginPath();
        c.arc(ox + 7, 7.6 + bob, 4.4, Math.PI, 0);
        c.quadraticCurveTo(ox + 11.4, 9.2 + bob, ox + 7, 8.8 + bob);
        c.quadraticCurveTo(ox + 2.6, 9.2 + bob, ox + 2.6, 7.6 + bob);
        c.closePath();
        c.fillStyle = linGrad(c, ox + 3, 3 + bob, ox + 11, 9 + bob, [
          [0, 'rgba(103, 232, 249, 0.92)'],
          [0.55, 'rgba(168, 85, 247, 0.88)'],
          [1, 'rgba(244, 114, 182, 0.88)'],
        ]);
        c.fill();
        c.strokeStyle = '#e0f2fe';
        c.lineWidth = 0.7;
        c.stroke();
        // Đôi mắt dễ thương + chấm sao trên vòm sứa
        softCircle(c, ox + 5.7, 6.6 + bob, 0.7, '#1e1b4b');
        softCircle(c, ox + 8.3, 6.6 + bob, 0.7, '#1e1b4b');
        softCircle(c, ox + 5.9, 6.3 + bob, 0.28, '#ffffff');
        softCircle(c, ox + 8.5, 6.3 + bob, 0.28, '#ffffff');
        softCircle(c, ox + 6.9, 4.5 + bob, 0.65, '#fef08a');
      }
    },
    twoFrames,
  );
}

/** Texture 2× HD studio cho Phase 4: Phao Lồng Cua (`crab_buoy`, `crab_buoy_ready`) & Rương Kho Báu Chìm (`sunken_chest`) */
function drawPhase4WorldTextures(scene: Phaser.Scene) {
  // 1. Phao Lồng Bắt Cua đang thả (`crab_buoy`: phao gỗ đỏ-kem bồng bềnh có cờ nhỏ & dây neo)
  hdCanvas(scene, 'crab_buoy', 16, 18, 2, (c) => {
    // Vòng nước nhẹ dưới đáy phao
    softEllipse(c, 8, 14.5, 6.2, 2.1, 'rgba(186, 230, 253, 0.42)', 'rgba(255, 255, 255, 0.55)', 0.55);
    // Dây thừng thả xuống đáy nước
    c.strokeStyle = '#92400e';
    c.lineWidth = 1.1;
    c.beginPath();
    c.moveTo(8, 13.5);
    c.quadraticCurveTo(9.2, 15.6, 8, 17.2);
    c.stroke();
    // Cột cờ gỗ nhỏ trên đỉnh phao
    fillRoundRect(c, 7.3, 2.2, 1.4, 5.2, 0.6, '#b45309', INK, 0.55);
    // Lá cờ đỏ san hô bay nhẹ
    c.beginPath();
    c.moveTo(8.5, 2.4);
    c.lineTo(13.6, 4.0);
    c.lineTo(8.5, 5.8);
    c.closePath();
    c.fillStyle = '#f43f5e';
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.55;
    c.stroke();
    // Thân phao gỗ tròn sọc đỏ-kem
    softEllipse(
      c,
      8,
      10.6,
      5.2,
      4.4,
      linGrad(c, 3, 6.5, 13, 14.5, [
        [0, '#fb7185'],
        [0.45, '#e11d48'],
        [0.48, '#fffbeb'],
        [0.82, '#fef3c7'],
        [1, '#d6b88e'],
      ]),
      INK,
      0.8,
    );
    // Đai dây thừng thắt ngang thân phao
    c.strokeStyle = '#b45309';
    c.lineWidth = 0.85;
    c.beginPath();
    c.moveTo(3.2, 10.6);
    c.quadraticCurveTo(8, 12.1, 12.8, 10.6);
    c.stroke();
    // Điểm nhấn bóng nắng trên đỉnh phao
    softEllipse(c, 6.2, 8.2, 1.5, 0.9, 'rgba(255, 255, 255, 0.72)');
  });

  // 2. Phao Lồng Bắt Cua sẵn sàng thu hoạch (`crab_buoy_ready`: phao ánh vàng rực + hào quang + sao lấp lánh!)
  hdCanvas(scene, 'crab_buoy_ready', 18, 20, 2, (c) => {
    // Hào quang vàng dịu phía sau phao
    const glow = c.createRadialGradient(9, 10.5, 1.2, 9, 10.5, 8.8);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.78)');
    glow.addColorStop(0.55, 'rgba(251, 191, 36, 0.34)');
    glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
    c.fillStyle = glow;
    c.fillRect(0, 1, 18, 18);
    // Vòng nước ánh kim
    softEllipse(c, 9, 16.0, 6.8, 2.3, 'rgba(254, 240, 138, 0.48)', 'rgba(255, 255, 255, 0.78)', 0.65);
    // Cột cờ & lá cờ vàng hoàng kim
    fillRoundRect(c, 8.3, 2.8, 1.4, 5.4, 0.6, '#d97706', INK, 0.55);
    c.beginPath();
    c.moveTo(9.5, 3.0);
    c.lineTo(15.2, 4.7);
    c.lineTo(9.5, 6.6);
    c.closePath();
    c.fillStyle = '#fde047';
    c.fill();
    c.strokeStyle = '#92400e';
    c.lineWidth = 0.6;
    c.stroke();
    // Thân phao chuyển sắc cam-vàng kim rực rỡ
    softEllipse(
      c,
      9,
      11.8,
      5.5,
      4.6,
      linGrad(c, 4, 7.5, 14, 16, [
        [0, '#fef08a'],
        [0.45, '#f59e0b'],
        [0.5, '#fffbeb'],
        [0.85, '#fde68a'],
        [1, '#d97706'],
      ]),
      '#78350f',
      0.85,
    );
    c.strokeStyle = '#b45309';
    c.lineWidth = 0.9;
    c.beginPath();
    c.moveTo(3.9, 11.8);
    c.quadraticCurveTo(9, 13.4, 14.1, 11.8);
    c.stroke();
    softEllipse(c, 7.1, 9.3, 1.7, 1.0, 'rgba(255, 255, 255, 0.85)');
    // Hai ngôi sao 4 cánh báo hiệu thu hoạch
    const drawTinyStar = (sx: number, sy: number, r: number, col: string) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(sx, sy - r);
      c.quadraticCurveTo(sx, sy, sx + r, sy);
      c.quadraticCurveTo(sx, sy, sx, sy + r);
      c.quadraticCurveTo(sx, sy, sx - r, sy);
      c.quadraticCurveTo(sx, sy, sx, sy - r);
      c.fill();
    };
    drawTinyStar(3.2, 6.2, 2.0, '#ffffff');
    drawTinyStar(14.8, 8.6, 1.8, '#fef08a');
  });

  // 3. Rương Kho Báu Chìm (`sunken_chest`: rương gỗ cổ nẹp vàng lấp lánh dưới gợn sóng radar)
  hdCanvas(scene, 'sunken_chest', 22, 18, 2, (c) => {
    // Vầng sáng ngọc-vàng tỏa dưới mặt nước
    const glow = c.createRadialGradient(11, 10.5, 1.5, 11, 10.5, 10.2);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
    glow.addColorStop(0.55, 'rgba(45, 212, 191, 0.28)');
    glow.addColorStop(1, 'rgba(45, 212, 191, 0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, 22, 18);
    // Vòng sóng ôm lấy thân rương nổi nửa chìm nửa nổi
    softEllipse(c, 11, 13.8, 9.2, 2.8, 'rgba(56, 189, 248, 0.25)', 'rgba(224, 250, 255, 0.65)', 0.7);
    // Thân rương gỗ gụ cổ điển
    fillRoundRect(
      c,
      4.0,
      7.4,
      14.0,
      7.4,
      1.6,
      linGrad(c, 4, 7.4, 4, 14.8, [
        [0, '#b45309'],
        [0.55, '#92400e'],
        [1, '#5c2d12'],
      ]),
      INK,
      0.85,
    );
    // Nắp rương vòm hơi hé sáng ánh châu báu
    c.beginPath();
    c.moveTo(3.6, 8.2);
    c.quadraticCurveTo(11, 2.2, 18.4, 8.2);
    c.lineTo(18.0, 9.2);
    c.lineTo(4.0, 9.2);
    c.closePath();
    c.fillStyle = linGrad(c, 4, 3.6, 4, 9.2, [
      [0, '#d97706'],
      [0.65, '#9a3412'],
      [1, '#78350f'],
    ]);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.85;
    c.stroke();
    // Khe sáng vàng ngọc rò rỉ từ nắp rương
    c.fillStyle = '#fef08a';
    c.fillRect(4.8, 8.5, 12.4, 1.15);
    // Hai đai nẹp vàng kim dọc thân rương
    fillRoundRect(c, 5.6, 5.4, 2.0, 9.4, 0.5, '#fbbf24', '#78350f', 0.55);
    fillRoundRect(c, 14.4, 5.4, 2.0, 9.4, 0.5, '#fbbf24', '#78350f', 0.55);
    // Ổ khóa vàng ở chính giữa
    fillRoundRect(c, 9.5, 8.0, 3.0, 3.2, 0.8, '#fde047', '#78350f', 0.65);
    softCircle(c, 11, 9.5, 0.55, '#451a03');
    // Tia sáng ngọc lấp lánh trên góc nắp rương
    softCircle(c, 15.6, 4.6, 1.1, '#ffffff');
    softCircle(c, 6.2, 4.8, 0.8, '#67e8f9');
  });
}

/** Kết cấu HD Phase 7: Rương Báu Trôi Dạt, Chai Thư Biển Ngọc & Bóng Thủy Quái Đại Dương */
function drawPhase7WorldTextures(scene: Phaser.Scene) {
  // 1. Rương Báu Trôi Dạt (`salvage_chest`: rương vàng hoàng kim tỏa hào quang trên mặt nước)
  hdCanvas(scene, 'salvage_chest', 24, 20, 2, (c) => {
    const aura = c.createRadialGradient(12, 11, 2, 12, 11, 11.2);
    aura.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
    aura.addColorStop(0.55, 'rgba(251, 191, 36, 0.34)');
    aura.addColorStop(1, 'rgba(251, 191, 36, 0)');
    c.fillStyle = aura;
    c.fillRect(0, 0, 24, 20);
    softEllipse(c, 12, 15.2, 9.8, 3.0, 'rgba(254, 240, 138, 0.28)', 'rgba(255, 255, 255, 0.78)', 0.8);
    // Thân rương gỗ đỏ-vàng sang trọng
    fillRoundRect(
      c,
      4.6,
      8.0,
      14.8,
      7.6,
      1.8,
      linGrad(c, 4.6, 8.0, 4.6, 15.6, [
        [0, '#d97706'],
        [0.55, '#9a3412'],
        [1, '#6b210b'],
      ]),
      INK,
      0.85,
    );
    // Nắp vòm khảm vàng hé sáng
    c.beginPath();
    c.moveTo(4.2, 8.8);
    c.quadraticCurveTo(12, 2.2, 19.8, 8.8);
    c.lineTo(19.2, 9.9);
    c.lineTo(4.8, 9.9);
    c.closePath();
    c.fillStyle = linGrad(c, 4.2, 3.4, 4.2, 9.9, [
      [0, '#f59e0b'],
      [0.6, '#b45309'],
      [1, '#78350f'],
    ]);
    c.fill();
    c.strokeStyle = INK;
    c.lineWidth = 0.85;
    c.stroke();
    // Khe châu báu phát sáng rực rỡ
    c.fillStyle = '#fef9c3';
    c.fillRect(5.6, 9.0, 12.8, 1.3);
    // Nẹp vàng & ổ khóa ngọc lam
    fillRoundRect(c, 6.2, 5.6, 2.2, 10.0, 0.55, '#fde047', '#78350f', 0.55);
    fillRoundRect(c, 15.6, 5.6, 2.2, 10.0, 0.55, '#fde047', '#78350f', 0.55);
    fillRoundRect(c, 10.2, 8.4, 3.6, 3.5, 0.9, '#fef08a', '#78350f', 0.65);
    softCircle(c, 12, 10.1, 0.85, '#38bdf8');
    // Hai ngôi sao lấp lánh trên nắp
    softCircle(c, 17.6, 4.6, 1.25, '#ffffff');
    softCircle(c, 6.6, 4.8, 0.95, '#fef08a');
  });

  // 2. Chai Thư Biển Phát Sáng (`salvage_bottle`: chai thủy tinh ngọc bích đựng cuộn bản đồ kho báu)
  hdCanvas(scene, 'salvage_bottle', 20, 20, 2, (c) => {
    const aura = c.createRadialGradient(10, 10.5, 1.5, 10, 10.5, 9.5);
    aura.addColorStop(0, 'rgba(103, 232, 249, 0.65)');
    aura.addColorStop(0.58, 'rgba(45, 212, 191, 0.3)');
    aura.addColorStop(1, 'rgba(45, 212, 191, 0)');
    c.fillStyle = aura;
    c.fillRect(0, 0, 20, 20);
    softEllipse(c, 10, 14.6, 7.6, 2.5, 'rgba(56, 189, 248, 0.26)', 'rgba(224, 252, 255, 0.78)', 0.75);
    c.save();
    c.translate(10, 10.4);
    c.rotate(-0.42);
    // Thân chai thủy tinh ngọc trong suốt
    fillRoundRect(
      c,
      -4.2,
      -2.2,
      8.4,
      8.2,
      3.0,
      linGrad(c, -4.2, -2.2, 4.2, 6.0, [
        [0, '#a5f3fc'],
        [0.45, '#22d3ee'],
        [1, '#0e7490'],
      ]),
      '#083344',
      0.85,
    );
    // Cuộn thư vàng kem phát sáng bên trong chai
    fillRoundRect(c, -2.2, -0.4, 4.4, 5.2, 1.1, '#fef3c7', '#b45309', 0.55);
    c.strokeStyle = '#d97706';
    c.lineWidth = 0.65;
    c.beginPath();
    c.moveTo(-1.8, 2.1);
    c.lineTo(1.8, 2.1);
    c.stroke();
    // Cổ chai & nút bần gỗ ấm
    fillRoundRect(c, -1.7, -5.6, 3.4, 3.8, 0.9, '#67e8f9', '#083344', 0.75);
    fillRoundRect(c, -1.5, -7.2, 3.0, 2.1, 0.65, '#d97706', '#78350f', 0.65);
    // Vệt bóng kính lấp lánh
    softEllipse(c, -2.0, 0.8, 0.95, 2.3, 'rgba(255, 255, 255, 0.72)');
    c.restore();
    softCircle(c, 14.6, 5.4, 1.1, '#ffffff');
    softCircle(c, 5.2, 6.4, 0.85, '#fef08a');
  });

  // 3. Bóng Thủy Quái Đại Dương (`sea_boss_shadow`: bóng rồng/quái biển uốn lượn ẩn dưới vòng xoáy)
  hdCanvas(scene, 'sea_boss_shadow', 48, 30, 2, (c) => {
    // Vầng bóng sâu đậm
    const depthG = c.createRadialGradient(24, 15, 3, 24, 15, 22);
    depthG.addColorStop(0, 'rgba(15, 23, 42, 0.78)');
    depthG.addColorStop(0.6, 'rgba(15, 23, 42, 0.42)');
    depthG.addColorStop(1, 'rgba(15, 23, 42, 0)');
    c.fillStyle = depthG;
    c.fillRect(0, 0, 48, 30);

    // Thân thủy quái uốn lượn chữ S mạnh mẽ
    c.fillStyle = 'rgba(226, 232, 240, 0.88)';
    c.beginPath();
    c.moveTo(8, 16);
    c.bezierCurveTo(13, 6, 22, 5, 27, 13);
    c.bezierCurveTo(32, 20, 39, 19, 43, 12);
    c.quadraticCurveTo(40, 24, 30, 23);
    c.bezierCurveTo(22, 22, 16, 13, 11, 20);
    c.quadraticCurveTo(7, 21, 8, 16);
    c.closePath();
    c.fill();

    // Vây lưng sắc bén & đuôi rẽ sóng
    c.fillStyle = 'rgba(255, 255, 255, 0.78)';
    for (const [fx, fy, fh] of [
      [15, 9.2, 3.8],
      [20.5, 8.6, 4.4],
      [25.5, 11.4, 3.6],
      [35.5, 17.0, 3.2],
    ] as const) {
      c.beginPath();
      c.moveTo(fx - 2.0, fy + 1.4);
      c.lineTo(fx, fy - fh);
      c.lineTo(fx + 2.2, fy + 1.4);
      c.closePath();
      c.fill();
    }

    // Đôi mắt phát sáng rực trên đầu thủy quái
    softCircle(c, 12.6, 13.6, 1.5, '#fef08a');
    softCircle(c, 16.0, 12.2, 1.35, '#fef08a');
    softCircle(c, 12.6, 13.6, 0.7, '#ffffff');
    softCircle(c, 16.0, 12.2, 0.65, '#ffffff');
  });
}

/** 2 đôi cánh Mythic độc quyền Lò Rèn Huyền Thoại Phase 8 (`wings_leviathan_crest` & `wings_phoenix_crown`) */
function drawPhase8MythicWingTextures(scene: Phaser.Scene) {
  // 1. Cánh Vây Hải Vương Leviathan (`wings_leviathan_crest`: vây thủy tinh xanh biếc + sóng năng lượng)
  hdCanvas(scene, 'wings_leviathan_crest', 32, 22, 2, (c) => {
    const halo = c.createRadialGradient(16, 11, 1.5, 16, 11, 12);
    halo.addColorStop(0, 'rgba(56, 189, 248, 0.58)');
    halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
    c.fillStyle = halo;
    c.fillRect(2, 0, 28, 22);
    for (const side of [-1, 1]) {
      c.save();
      c.translate(16, 11);
      c.scale(side, 1);
      // Màng vây tinh thể trên
      c.beginPath();
      c.moveTo(1.2, -1);
      c.bezierCurveTo(6.5, -10.5, 14.2, -9.2, 15.0, -2.6);
      c.quadraticCurveTo(11.6, 0.8, 1.4, 2.0);
      c.closePath();
      c.fillStyle = linGrad(c, 1, -9, 15, 2, [
        [0, '#0284c7'],
        [0.5, '#22d3ee'],
        [1, '#a5f3fc'],
      ]);
      c.fill();
      c.strokeStyle = '#e0f2fe';
      c.lineWidth = 0.75;
      c.stroke();
      // Gai vây biển thấp phát sáng ngọc bích
      c.beginPath();
      c.moveTo(1.6, 1.6);
      c.bezierCurveTo(6.5, 2.5, 12.2, 4.8, 13.0, 8.2);
      c.quadraticCurveTo(7.4, 8.8, 1.6, 3.8);
      c.closePath();
      c.fillStyle = linGrad(c, 1.5, 1.5, 13, 8.5, [
        [0, '#0ea5e9'],
        [1, '#5eead4'],
      ]);
      c.fill();
      c.strokeStyle = '#ccfbf1';
      c.lineWidth = 0.65;
      c.stroke();
      // Gân sóng phát sáng
      c.strokeStyle = 'rgba(255,255,255,0.78)';
      c.lineWidth = 0.6;
      c.beginPath();
      c.moveTo(2.4, -0.4);
      c.quadraticCurveTo(8.0, -5.2, 13.4, -3.4);
      c.stroke();
      softCircle(c, 10.6, -5.2, 0.85, '#ffffff');
      softCircle(c, 8.4, 5.2, 0.7, '#99f6e4');
      c.restore();
    }
  });

  // 2. Thiên Dực Phượng Hoàng Lửa (`wings_phoenix_crown`: đôi cánh lửa vàng-cam-đỏ hoàng kim)
  hdCanvas(scene, 'wings_phoenix_crown', 32, 22, 2, (c) => {
    const halo = c.createRadialGradient(16, 11, 1.5, 16, 11, 12.5);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
    halo.addColorStop(0.6, 'rgba(251, 113, 133, 0.35)');
    halo.addColorStop(1, 'rgba(244, 63, 94, 0)');
    c.fillStyle = halo;
    c.fillRect(2, 0, 28, 22);
    const plumeCols = ['#fef08a', '#fbbf24', '#fb923c', '#f43f5e'];
    for (const side of [-1, 1]) {
      c.save();
      c.translate(16, 11);
      c.scale(side, 1);
      for (let i = 0; i < 4; i++) {
        c.save();
        c.rotate(-0.56 + i * 0.31);
        c.beginPath();
        c.moveTo(1.2, 0);
        c.quadraticCurveTo(8.5 - i * 0.6, -3.6, 14.8 - i * 1.1, -0.4);
        c.quadraticCurveTo(8.2 - i * 0.6, 2.8, 1.2, 1.0);
        c.closePath();
        c.fillStyle = plumeCols[i];
        c.fill();
        c.strokeStyle = '#9a3412';
        c.lineWidth = 0.65;
        c.stroke();
        softEllipse(c, 9.6 - i * 0.8, -0.4, 2.6, 0.75, 'rgba(255,253,235,0.82)');
        c.restore();
      }
      softCircle(c, 12.6, -5.6, 0.9, '#ffffff');
      softCircle(c, 9.8, 5.4, 0.75, '#fef08a');
      c.restore();
    }
  });
}

export function generateTextures(scene: Phaser.Scene, heroLook: AvatarLook) {
  // Chỉ tạo 1 texture dự phòng 'hero' (2× ~0.4MB) — KHÔNG nướng 25 NPC vector cũ (~85MB không dùng đến!)
  renderHero(scene, heroLook);
  drawTiles(scene);
  drawNatureAndProps(scene);
  drawBuildings(scene);
  drawFx(scene);
  drawPhase3CosmeticTextures(scene);
  drawPhase4WorldTextures(scene);
  drawPhase7WorldTextures(scene);
  drawPhase8MythicWingTextures(scene);
  registerBoatFxTextures(scene);
  drawWorld2(scene);
  drawLake(scene);
}

export function createAnims(scene: Phaser.Scene) {
  const a = scene.anims;
  if (a.exists('hero_walk_down')) return;
  for (const key of AVATAR_KEYS) {
    if (SKIP_MONSTER_AVATARS.has(key) || !scene.textures.exists(key)) continue;
    for (const d of ['down', 'up', 'side']) {
      a.create({
        key: `${key}_walk_${d}`,
        frames: [1, 0, 2, 0].map((f) => ({ key, frame: `${d}_${f}` })),
        frameRate: 9,
        repeat: -1,
      });
    }
  }
  for (const key of ANIM2_KEYS) {
    if (!scene.textures.exists(key)) continue;
    if (key === 'waterfall') {
      a.create({
        key: 'waterfall_move',
        frames: ['0', '1', '2', '3'].map((frame) => ({ key, frame })),
        frameRate: 7,
        repeat: -1,
      });
    } else {
      a.create({
        key: `${key}_move`,
        frames: [{ key, frame: '0' }, { key, frame: '1' }],
        frameRate: key === 'campfire' ? 5 : 4,
        repeat: -1,
      });
    }
  }
}
