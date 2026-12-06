// Studio Ghibli × Anime 2× HD Custom Boats (6 mẫu, tách 2 lớp Back + Front chuẩn 2.5D) & Phase 8 FX Textures
// Dùng chung cho Phaser WorldScene (boat_tex_*_back / boat_tex_*_front / boat_oar_* & fx_*) và UI Xưởng Thuyền (getBoatPreviewUrl 1:1)

import Phaser from 'phaser';
import type { CustomBoatId } from '../game/types';

type Ctx = CanvasRenderingContext2D;

export const BOAT_TEXTURE_KEYS: Record<CustomBoatId, string> = {
  boat_bamboo: 'boat_tex_bamboo',
  boat_coral: 'boat_tex_coral',
  boat_lantern: 'boat_tex_lantern',
  boat_pirate: 'boat_tex_pirate',
  boat_aurora: 'boat_tex_aurora',
  boat_phoenix: 'boat_tex_phoenix',
};

export const BOAT_BACK_TEXTURE_KEYS: Record<CustomBoatId, string> = {
  boat_bamboo: 'boat_tex_bamboo_back',
  boat_coral: 'boat_tex_coral_back',
  boat_lantern: 'boat_tex_lantern_back',
  boat_pirate: 'boat_tex_pirate_back',
  boat_aurora: 'boat_tex_aurora_back',
  boat_phoenix: 'boat_tex_phoenix_back',
};

export const BOAT_FRONT_TEXTURE_KEYS: Record<CustomBoatId, string> = {
  boat_bamboo: 'boat_tex_bamboo_front',
  boat_coral: 'boat_tex_coral_front',
  boat_lantern: 'boat_tex_lantern_front',
  boat_pirate: 'boat_tex_pirate_front',
  boat_aurora: 'boat_tex_aurora_front',
  boat_phoenix: 'boat_tex_phoenix_front',
};

export const BOAT_OAR_TEXTURE_KEYS: Partial<Record<CustomBoatId, string>> = {
  boat_bamboo: 'boat_oar_bamboo',
  boat_lantern: 'boat_oar_lantern',
};

export const PHASE8_FX_KEYS = {
  fireworkStar: 'fx_firework_star',
  skyLantern: 'fx_sky_lantern',
  petHalo5: 'fx_pet_halo_5',
  petHalo10: 'fx_pet_halo_10',
  wakeSpark: 'fx_wake_spark',
} as const;

export const BOAT_W = 180;
export const BOAT_H = 110;
const BOAT_HD_SCALE = 2;
const PREVIEW_DPR = 2;
const previewUrlCache = new Map<CustomBoatId, string>();

// ============================================================================
// DRAWING HELPERS
// ============================================================================

function drawStar4(ctx: Ctx, x: number, y: number, r: number, color: string, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.18, y - r * 0.18, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.18, y + r * 0.18, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.18, y + r * 0.18, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.18, y - r * 0.18, x, y - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRadialGlow(
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  innerColor: string,
  outerColor: string,
) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, innerColor);
  g.addColorStop(1, outerColor);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Bóng nước mềm dưới đáy thuyền (thuộc lớp Back) */
function drawUnderHullShadow(ctx: Ctx, cx: number, y: number, rx: number) {
  ctx.save();
  const sh = ctx.createRadialGradient(cx, y + 3, 8, cx, y + 3, rx * 1.08);
  sh.addColorStop(0, 'rgba(7, 22, 44, 0.36)');
  sh.addColorStop(0.68, 'rgba(7, 22, 44, 0.16)');
  sh.addColorStop(1, 'rgba(7, 22, 44, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(cx, y + 3, rx * 1.08, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Gợn bọt sóng ôm mép đáy mạn ngoài (thuộc lớp Front) */
function drawWaterlineFoam(ctx: Ctx, cx: number, y: number, rx: number, tint = 'rgba(224, 247, 255, 0.78)') {
  ctx.save();
  ctx.strokeStyle = tint;
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.86, y + 1);
  ctx.quadraticCurveTo(cx - rx * 0.34, y + 6.5, cx + rx * 0.12, y + 5.5);
  ctx.quadraticCurveTo(cx + rx * 0.62, y + 4.4, cx + rx * 0.90, y - 0.8);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.58, y + 6.8);
  ctx.quadraticCurveTo(cx, y + 9.2, cx + rx * 0.62, y + 5.6);
  ctx.stroke();
  ctx.restore();
}

/** Đệm ngồi êm ái đặt ngay băng ghế giữa lòng thuyền (x = 90, y = 70) để nhân vật ngồi tự nhiên */
function drawSeatCushion(
  ctx: Ctx,
  cx: number,
  cy: number,
  w: number,
  h: number,
  topCol: string,
  botCol: string,
  trimCol: string,
  outlineCol: string,
) {
  ctx.save();
  const g = ctx.createLinearGradient(cx, cy - h * 0.5, cx, cy + h * 0.5);
  g.addColorStop(0, topCol);
  g.addColorStop(1, botCol);
  ctx.fillStyle = g;
  ctx.strokeStyle = outlineCol;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.roundRect(cx - w * 0.5, cy - h * 0.5, w, h, h * 0.45);
  ctx.fill();
  ctx.stroke();

  // Viền chỉ thêu mềm
  ctx.strokeStyle = trimCol;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.36, cy - h * 0.16);
  ctx.quadraticCurveTo(cx, cy - h * 0.32, cx + w * 0.36, cy - h * 0.16);
  ctx.stroke();

  // Bóng tiếp xúc dịu dưới chỗ nhân vật ngồi
  const seatSh = ctx.createRadialGradient(cx, cy + 1, 2, cx, cy + 1, w * 0.44);
  seatSh.addColorStop(0, 'rgba(18, 12, 8, 0.32)');
  seatSh.addColorStop(1, 'rgba(18, 12, 8, 0)');
  ctx.fillStyle = seatSh;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 1, w * 0.44, h * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Vẽ mái chèo gỗ nghỉ dọc mạn thuyền (dùng cho preview xưởng thuyền & thuyền neo) */
function drawStaticRestingOar(ctx: Ctx, style: 'bamboo' | 'lantern') {
  ctx.save();
  ctx.translate(64, 79);
  ctx.rotate(0.20);
  const shaftG = ctx.createLinearGradient(-34, 0, 26, 0);
  if (style === 'lantern') {
    shaftG.addColorStop(0, '#fcd34d');
    shaftG.addColorStop(0.55, '#b91c1c');
    shaftG.addColorStop(1, '#7f1d1d');
  } else {
    shaftG.addColorStop(0, '#f7dba2');
    shaftG.addColorStop(0.6, '#cf8f4a');
    shaftG.addColorStop(1, '#985923');
  }
  ctx.fillStyle = shaftG;
  ctx.strokeStyle = style === 'lantern' ? '#450a0a' : '#4a2912';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-24, -1.9, 44, 3.8, 1.9);
  ctx.fill();
  ctx.stroke();

  // Lưỡi mái chèo bản rộng bo mềm
  ctx.beginPath();
  ctx.ellipse(-28, 0, 10.5, 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Ánh sáng highlight dọc thân mái chèo
  ctx.strokeStyle = 'rgba(255, 250, 232, 0.55)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-21, -0.7);
  ctx.lineTo(16, -0.7);
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// 1. BOAT_BAMBOO — Thuyền Nan Quê (N)
// ============================================================================
function drawBoatBambooBack(ctx: Ctx) {
  drawUnderHullShadow(ctx, 90, 92, 72);

  // Mép mạn xa phía sau lưng nhân vật (tạo chiều sâu lòng thuyền 3D thật)
  const backRimG = ctx.createLinearGradient(0, 56, 0, 74);
  backRimG.addColorStop(0, '#c88642');
  backRimG.addColorStop(1, '#7c451e');
  ctx.fillStyle = backRimG;
  ctx.strokeStyle = '#4a2912';
  ctx.lineWidth = 2.0;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(16, 65);
  ctx.quadraticCurveTo(90, 52, 165, 61);
  ctx.quadraticCurveTo(150, 79, 90, 84);
  ctx.quadraticCurveTo(32, 79, 16, 65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lòng khoang thuyền sâu ấm với vân nan tre đan
  const cavityG = ctx.createLinearGradient(0, 57, 0, 86);
  cavityG.addColorStop(0, '#6e3d1c');
  cavityG.addColorStop(0.55, '#8c5126');
  cavityG.addColorStop(1, '#4d2810');
  ctx.fillStyle = cavityG;
  ctx.beginPath();
  ctx.moveTo(22, 66);
  ctx.quadraticCurveTo(90, 56, 159, 63);
  ctx.quadraticCurveTo(142, 82, 90, 85);
  ctx.quadraticCurveTo(40, 82, 22, 66);
  ctx.closePath();
  ctx.fill();

  // Các thanh sườn nan trong lòng thuyền
  ctx.strokeStyle = 'rgba(54, 28, 12, 0.42)';
  ctx.lineWidth = 1.2;
  for (const sx of [44, 62, 118, 136]) {
    ctx.beginPath();
    ctx.moveTo(sx, 61);
    ctx.quadraticCurveTo(sx + (sx < 90 ? 2 : -2), 72, sx, 81);
    ctx.stroke();
  }

  // Viền mạn sau bắt sáng nhẹ
  ctx.strokeStyle = '#e8b672';
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(18, 64.5);
  ctx.quadraticCurveTo(90, 52.8, 163, 60.8);
  ctx.stroke();

  // Băng ghế đuôi & ghế mũi
  ctx.fillStyle = '#c5894b';
  ctx.strokeStyle = '#5c3419';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(35, 66, 20, 7.5, 2.5);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(124, 65.5, 22, 7.5, 2.5);
  ctx.fill();
  ctx.stroke();

  // Băng ghế giữa rộng rãi + đệm cói dệt êm ái ngay đúng tâm ngồi của nhân vật
  ctx.fillStyle = '#d49a58';
  ctx.beginPath();
  ctx.roundRect(68, 65, 44, 10, 3);
  ctx.fill();
  ctx.stroke();
  drawSeatCushion(ctx, 90, 69.5, 34, 8.5, '#fef3c7', '#e5c185', '#0284c7', '#6b3e1e');

  // Giỏ tre đựng cá nhỏ xinh đặt gọn ở đuôi thuyền (không chắn nhân vật)
  ctx.fillStyle = '#b97b3e';
  ctx.strokeStyle = '#593115';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(45, 65, 7.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6f3e19';
  ctx.beginPath();
  ctx.ellipse(45, 64, 4.8, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawBoatBambooFront(ctx: Ctx) {
  // Thành thuyền mạn gần cao hơn & cong mềm ôm gọn ngang đùi/gối nhân vật (giấu trọn giày/cẳng chân trong khoang!)
  const hullG = ctx.createLinearGradient(0, 62, 0, 98);
  hullG.addColorStop(0, '#f0be7a');
  hullG.addColorStop(0.35, '#d18e46');
  hullG.addColorStop(0.76, '#9c5d27');
  hullG.addColorStop(1, '#683915');
  ctx.fillStyle = hullG;
  ctx.strokeStyle = '#4a2912';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(15, 64);
  ctx.quadraticCurveTo(54, 74, 92, 74);
  ctx.quadraticCurveTo(134, 73, 166, 59);
  ctx.quadraticCurveTo(157, 84, 136, 92);
  ctx.quadraticCurveTo(92, 99, 44, 92);
  ctx.quadraticCurveTo(23, 84, 15, 64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Các đường ghép ván gỗ cong theo thân thuyền
  ctx.strokeStyle = 'rgba(74, 41, 18, 0.38)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(24, 77);
  ctx.quadraticCurveTo(92, 87, 155, 74);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(35, 85.5);
  ctx.quadraticCurveTo(92, 93.5, 144, 84);
  ctx.stroke();

  // Sọc nan tre dọc bắt nắng nhẹ
  for (const rx of [42, 66, 90, 114, 138]) {
    ctx.strokeStyle = 'rgba(255, 240, 212, 0.34)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(rx, 74.5);
    ctx.lineTo(rx - 1.5, 92);
    ctx.stroke();
  }

  // Viền mạn trên dày, bo tròn sáng bóng nắng sớm (tạo ranh giới rõ giữa lòng thuyền & ngoài mạn)
  const rimG = ctx.createLinearGradient(16, 0, 166, 0);
  rimG.addColorStop(0, '#b57435');
  rimG.addColorStop(0.48, '#f9d896');
  rimG.addColorStop(1, '#c8843e');
  ctx.strokeStyle = rimG;
  ctx.lineWidth = 3.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(16.5, 64.5);
  ctx.quadraticCurveTo(92, 78.5, 165, 59.8);
  ctx.stroke();

  // Viền tối cực mảnh dưới gờ mạn tạo chiều nổi 3D
  ctx.strokeStyle = 'rgba(74, 41, 18, 0.45)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(20, 67.5);
  ctx.quadraticCurveTo(92, 81, 161, 63);
  ctx.stroke();

  // Chốt khóa mái chèo đồng ấm bên mạn
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#6b3e1e';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(72, 75, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Cuộn dây thừng cột mũi thuyền
  ctx.strokeStyle = '#edd2a1';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(151, 67, 4.6, 0.15, Math.PI * 1.9);
  ctx.stroke();

  drawWaterlineFoam(ctx, 90, 93, 70, 'rgba(224, 247, 255, 0.78)');
}

// ============================================================================
// 2. BOAT_CORAL — Thuyền Buồm San Hô (R)
// ============================================================================
function drawBoatCoralBack(ctx: Ctx) {
  drawUnderHullShadow(ctx, 90, 93, 74);

  // Cột buồm lùi gọn về đuôi-giữa (x = 58) để cánh buồm tạo khung nền sau lưng nhân vật, KHÔNG che mặt!
  ctx.strokeStyle = '#7c4d2b';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(60, 72);
  ctx.lineTo(58, 12);
  ctx.stroke();

  // Dây neo buồm mảnh nối nhẹ ra mũi thuyền
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(58, 15);
  ctx.lineTo(162, 58);
  ctx.stroke();

  // Cờ đuôi nheo màu san hô bay phấp phới
  const penG = ctx.createLinearGradient(28, 12, 58, 18);
  penG.addColorStop(0, '#fb7185');
  penG.addColorStop(1, '#fda4af');
  ctx.fillStyle = penG;
  ctx.strokeStyle = '#9f1239';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(58, 13);
  ctx.quadraticCurveTo(42, 9, 26, 15);
  ctx.quadraticCurveTo(41, 20, 58, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Cánh buồm lưỡi liềm phồng gió phía đuôi thuyền (làm phông sáng sang trọng sau lưng nhân vật)
  const sailG = ctx.createLinearGradient(22, 18, 66, 62);
  sailG.addColorStop(0, '#ffffff');
  sailG.addColorStop(0.55, '#ecfeff');
  sailG.addColorStop(1, '#bae6fd');
  ctx.fillStyle = sailG;
  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(58, 17);
  ctx.quadraticCurveTo(22, 32, 24, 60);
  ctx.quadraticCurveTo(44, 55, 62, 60);
  ctx.quadraticCurveTo(54, 38, 58, 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dải ruy-băng san hô chạy ngang cánh buồm
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(27, 46);
  ctx.quadraticCurveTo(44, 42, 58, 48);
  ctx.stroke();

  // Cánh buồm phụ trong suốt nhẹ ở phía phải cột buồm
  ctx.fillStyle = 'rgba(240, 253, 255, 0.88)';
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(61, 21);
  ctx.quadraticCurveTo(79, 34, 83, 56);
  ctx.quadraticCurveTo(70, 53, 61, 57);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mạn xa & khoang sàn gỗ tếch cao cấp
  ctx.fillStyle = '#0ea5e9';
  ctx.strokeStyle = '#0c4a6e';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(16, 65);
  ctx.quadraticCurveTo(90, 53, 166, 59);
  ctx.quadraticCurveTo(148, 80, 90, 84);
  ctx.quadraticCurveTo(32, 80, 16, 65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const deckG = ctx.createLinearGradient(0, 58, 0, 84);
  deckG.addColorStop(0, '#c68a53');
  deckG.addColorStop(1, '#7c4824');
  ctx.fillStyle = deckG;
  ctx.beginPath();
  ctx.moveTo(22, 66);
  ctx.quadraticCurveTo(90, 56, 160, 61);
  ctx.quadraticCurveTo(142, 81, 90, 84);
  ctx.quadraticCurveTo(38, 81, 22, 66);
  ctx.closePath();
  ctx.fill();

  // Đệm ghế resort màu ngọc lam + viền san hô
  drawSeatCushion(ctx, 90, 69.5, 36, 9, '#ecfeff', '#67e8f9', '#fb7185', '#0c4a6e');
}

function drawBoatCoralFront(ctx: Ctx) {
  // Thân thuyền trắng ngọc trai & xanh ngọc bích mượt mà ôm gọn phần chân nhân vật
  const hullG = ctx.createLinearGradient(0, 60, 0, 98);
  hullG.addColorStop(0, '#ffffff');
  hullG.addColorStop(0.40, '#e0f7fa');
  hullG.addColorStop(0.72, '#38bdf8');
  hullG.addColorStop(1, '#0369a1');
  ctx.fillStyle = hullG;
  ctx.strokeStyle = '#0c4a6e';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(15, 65);
  ctx.quadraticCurveTo(54, 74, 92, 74);
  ctx.quadraticCurveTo(136, 73, 167, 58);
  ctx.quadraticCurveTo(158, 85, 136, 93);
  ctx.quadraticCurveTo(90, 99, 42, 92);
  ctx.quadraticCurveTo(22, 84, 15, 65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Viền mạn gỗ tếch ấm chạy dọc gờ trên
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(16.5, 65.5);
  ctx.quadraticCurveTo(92, 78, 165.5, 59);
  ctx.stroke();

  // Dải sóng màu san hô dọc thân
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(25, 76);
  ctx.quadraticCurveTo(92, 87, 156, 71);
  ctx.stroke();

  // Huy hiệu vỏ sò ngọc trai ở mũi thuyền
  ctx.save();
  ctx.translate(145, 75);
  ctx.fillStyle = '#fecdd3';
  ctx.strokeStyle = '#be123c';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 0, 5.8, Math.PI, 0);
  ctx.lineTo(0, 5.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  drawWaterlineFoam(ctx, 90, 94, 73, 'rgba(186, 242, 255, 0.88)');
}

// ============================================================================
// 3. BOAT_LANTERN — Đò Hoa Đăng Cổ Trấn (SR)
// ============================================================================
function drawLanternOrnament(ctx: Ctx, lx: number, ly: number, r: number) {
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(lx, ly - r - 6);
  ctx.lineTo(lx, ly - r);
  ctx.stroke();

  const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, r * 1.15);
  lg.addColorStop(0, '#fffbeb');
  lg.addColorStop(0.45, '#fde047');
  lg.addColorStop(0.82, '#ef4444');
  lg.addColorStop(1, '#991b1b');
  ctx.fillStyle = lg;
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(lx, ly, r * 0.92, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(lx - r * 0.45, ly - r - 1.2, r * 0.9, 2.2);
  ctx.fillRect(lx - r * 0.45, ly + r - 1, r * 0.9, 2.2);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(lx, ly + r + 1);
  ctx.lineTo(lx, ly + r + 7);
  ctx.stroke();
}

function drawBoatLanternBack(ctx: Ctx) {
  drawUnderHullShadow(ctx, 90, 93, 74);

  // Hào quang ấm áp của đôi đèn lồng Hội An
  drawRadialGlow(ctx, 155, 46, 26, 'rgba(251, 191, 36, 0.50)', 'rgba(251, 191, 36, 0)');
  drawRadialGlow(ctx, 24, 49, 24, 'rgba(251, 146, 60, 0.45)', 'rgba(251, 146, 60, 0)');

  // Cột treo đèn lồng uốn cong ở đuôi & mũi
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(31, 66);
  ctx.quadraticCurveTo(20, 40, 25, 34);
  ctx.lineTo(30, 36);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(149, 64);
  ctx.quadraticCurveTo(160, 38, 155, 32);
  ctx.lineTo(150, 34);
  ctx.stroke();

  // Mái vòm lụa son đuôi thuyền (nằm gọn bên trái sau lưng nhân vật)
  const canG = ctx.createLinearGradient(36, 36, 76, 64);
  canG.addColorStop(0, '#dc2626');
  canG.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = canG;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(38, 65);
  ctx.quadraticCurveTo(44, 38, 74, 38);
  ctx.quadraticCurveTo(68, 52, 65, 64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mạn xa sơn mài son & khoang thuyền gỗ đỏ
  ctx.fillStyle = '#991b1b';
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(16, 61);
  ctx.quadraticCurveTo(90, 52, 165, 56);
  ctx.quadraticCurveTo(146, 80, 90, 84);
  ctx.quadraticCurveTo(34, 80, 16, 61);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#5c1919';
  ctx.beginPath();
  ctx.moveTo(22, 64);
  ctx.quadraticCurveTo(90, 56, 159, 60);
  ctx.quadraticCurveTo(140, 81, 90, 84);
  ctx.quadraticCurveTo(40, 81, 22, 64);
  ctx.closePath();
  ctx.fill();

  // Đệm lụa gấm đỏ thêu chỉ vàng
  drawSeatCushion(ctx, 90, 69.5, 36, 9, '#ef4444', '#991b1b', '#fde047', '#450a0a');

  // Đèn lồng đuôi nằm phía sau
  drawLanternOrnament(ctx, 24, 48, 7.2);
}

function drawBoatLanternFront(ctx: Ctx) {
  // Thân đò sơn mài đỏ son sang trọng ôm kín gối/chân nhân vật
  const hullG = ctx.createLinearGradient(0, 58, 0, 98);
  hullG.addColorStop(0, '#ef4444');
  hullG.addColorStop(0.45, '#b91c1c');
  hullG.addColorStop(0.84, '#7f1d1d');
  hullG.addColorStop(1, '#450a0a');
  ctx.fillStyle = hullG;
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(15, 61);
  ctx.quadraticCurveTo(50, 74, 92, 74);
  ctx.quadraticCurveTo(138, 73, 167, 54);
  ctx.quadraticCurveTo(157, 84, 135, 92);
  ctx.quadraticCurveTo(90, 99, 43, 92);
  ctx.quadraticCurveTo(22, 82, 15, 61);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Viền mạn dát vàng kim sáng bóng
  ctx.strokeStyle = '#fcd34d';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(16.5, 61.5);
  ctx.quadraticCurveTo(92, 78.5, 165.5, 55);
  ctx.stroke();

  // Hoa văn mây sóng vàng dọc mạn thuyền
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.82)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(34, 81);
  ctx.bezierCurveTo(54, 76, 72, 88, 92, 83);
  ctx.bezierCurveTo(112, 78, 128, 88, 148, 76);
  ctx.stroke();

  // Đèn lồng mũi rực sáng phía trước
  drawLanternOrnament(ctx, 155, 45, 8.2);
  drawStar4(ctx, 155, 45, 4, '#ffffff', 0.85);

  drawWaterlineFoam(ctx, 90, 94, 73, 'rgba(254, 240, 138, 0.78)');
}

// ============================================================================
// 4. BOAT_PIRATE — Chiến Thuyền Hải Tặc (SSR)
// ============================================================================
function drawBoatPirateBack(ctx: Ctx) {
  drawUnderHullShadow(ctx, 90, 94, 76);

  // Cột buồm gỗ mun lùi về đuôi (x = 58) để lá cờ & cánh buồm hải tặc không che nhân vật
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(58, 72);
  ctx.lineTo(58, 10);
  ctx.stroke();

  // Cờ hải tặc đen viền vàng tung bay
  const flagG = ctx.createLinearGradient(14, 12, 58, 22);
  flagG.addColorStop(0, '#09090b');
  flagG.addColorStop(1, '#27272a');
  ctx.fillStyle = flagG;
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(58, 11);
  ctx.quadraticCurveTo(36, 8, 16, 14);
  ctx.lineTo(23, 20);
  ctx.lineTo(14, 26);
  ctx.quadraticCurveTo(36, 22, 58, 25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Biểu tượng hải tặc vàng trên lá cờ
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(38, 17.5, 3.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(33.5, 21.5);
  ctx.lineTo(42.5, 15);
  ctx.moveTo(33.5, 15);
  ctx.lineTo(42.5, 21.5);
  ctx.stroke();

  // Buồm chiến thuyền tối màu viền vàng phía đuôi
  const sailG = ctx.createLinearGradient(26, 27, 74, 58);
  sailG.addColorStop(0, '#3f3f46');
  sailG.addColorStop(0.55, '#18181b');
  sailG.addColorStop(1, '#450a0a');
  ctx.fillStyle = sailG;
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(57, 27);
  ctx.quadraticCurveTo(26, 33, 24, 58);
  ctx.quadraticCurveTo(44, 54, 62, 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(28, 45);
  ctx.quadraticCurveTo(44, 42, 57, 47);
  ctx.stroke();

  // Khoang lái thuyền trưởng nâng cao ở đuôi + mạn sau
  ctx.fillStyle = '#2c1810';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(16, 51);
  ctx.lineTo(54, 57);
  ctx.quadraticCurveTo(94, 54, 158, 56);
  ctx.quadraticCurveTo(146, 80, 90, 84);
  ctx.quadraticCurveTo(34, 80, 16, 51);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sàn gỗ tối khoang giữa + ghế da nâu đinh đồng cho thuyền trưởng
  ctx.fillStyle = '#3b2016';
  ctx.beginPath();
  ctx.moveTo(26, 61);
  ctx.quadraticCurveTo(92, 56, 154, 60);
  ctx.quadraticCurveTo(140, 81, 90, 84);
  ctx.quadraticCurveTo(42, 80, 26, 61);
  ctx.closePath();
  ctx.fill();

  drawSeatCushion(ctx, 90, 69.5, 36, 9, '#9a3412', '#451a03', '#facc15', '#1c1917');
}

function drawBoatPirateFront(ctx: Ctx) {
  // Thân chiến thuyền gỗ mun dày bọc đồng chắc chắn
  const hullG = ctx.createLinearGradient(0, 54, 0, 98);
  hullG.addColorStop(0, '#4c2a1c');
  hullG.addColorStop(0.42, '#291815');
  hullG.addColorStop(0.84, '#181113');
  hullG.addColorStop(1, '#09090b');
  ctx.fillStyle = hullG;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(15, 54);
  ctx.lineTo(50, 65);
  ctx.quadraticCurveTo(94, 74, 160, 56);
  ctx.quadraticCurveTo(153, 84, 134, 93);
  ctx.quadraticCurveTo(88, 99, 37, 92);
  ctx.quadraticCurveTo(21, 80, 15, 54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Đai giáp đồng vàng chạy dọc gờ mạn
  const trimG = ctx.createLinearGradient(18, 0, 162, 0);
  trimG.addColorStop(0, '#92400e');
  trimG.addColorStop(0.5, '#facc15');
  trimG.addColorStop(1, '#d97706');
  ctx.strokeStyle = trimG;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(17, 56);
  ctx.lineTo(50, 66.5);
  ctx.quadraticCurveTo(96, 76, 160, 58);
  ctx.stroke();

  // 4 ô cửa sổ pháo phát sáng hổ phách
  for (const [px, py] of [
    [47, 79],
    [76, 83],
    [104, 83],
    [131, 77],
  ]) {
    ctx.fillStyle = '#fb923c';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(px, py, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(px - 0.8, py - 0.8, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mũi giáo & tượng đầu rồng vàng uy phong
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(150, 61);
  ctx.lineTo(174, 46);
  ctx.stroke();

  const headG = ctx.createLinearGradient(148, 47, 171, 67);
  headG.addColorStop(0, '#fde047');
  headG.addColorStop(1, '#d97706');
  ctx.fillStyle = headG;
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(148, 65);
  ctx.quadraticCurveTo(158, 45, 171, 49);
  ctx.lineTo(165, 56);
  ctx.lineTo(172, 60);
  ctx.quadraticCurveTo(160, 68, 148, 65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(161.5, 53.5, 1.7, 0, Math.PI * 2);
  ctx.fill();

  drawWaterlineFoam(ctx, 90, 94, 75, 'rgba(253, 186, 116, 0.78)');
}

// ============================================================================
// 5. BOAT_AURORA — Du Thuyền Cực Quang (UR)
// ============================================================================
function drawBoatAuroraBack(ctx: Ctx) {
  drawRadialGlow(ctx, 92, 86, 76, 'rgba(139, 92, 246, 0.36)', 'rgba(34, 211, 238, 0)');
  drawUnderHullShadow(ctx, 92, 93, 76);

  // Đôi vây pha lê cực quang phát sáng sau đuôi du thuyền
  const finG = ctx.createLinearGradient(12, 26, 62, 70);
  finG.addColorStop(0, 'rgba(52, 211, 153, 0.92)');
  finG.addColorStop(0.45, 'rgba(56, 189, 248, 0.88)');
  finG.addColorStop(1, 'rgba(167, 139, 250, 0.94)');
  ctx.fillStyle = finG;
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(36, 67);
  ctx.quadraticCurveTo(16, 40, 10, 26);
  ctx.quadraticCurveTo(34, 34, 54, 54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = 'rgba(192, 132, 252, 0.82)';
  ctx.beginPath();
  ctx.moveTo(46, 68);
  ctx.quadraticCurveTo(28, 46, 26, 32);
  ctx.quadraticCurveTo(48, 40, 64, 60);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Dải lụa cực quang cầu vồng uốn vòng dịu sau lưng nhân vật
  const arcG = ctx.createLinearGradient(24, 24, 154, 48);
  arcG.addColorStop(0, 'rgba(52, 211, 153, 0.84)');
  arcG.addColorStop(0.35, 'rgba(34, 211, 238, 0.88)');
  arcG.addColorStop(0.7, 'rgba(167, 139, 250, 0.86)');
  arcG.addColorStop(1, 'rgba(244, 114, 182, 0.78)');
  ctx.strokeStyle = arcG;
  ctx.lineWidth = 4.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(22, 40);
  ctx.bezierCurveTo(64, 15, 118, 20, 160, 44);
  ctx.stroke();

  // Mạn xa pha lê băng & khoang ngồi sapphire sang trọng
  ctx.fillStyle = '#4f46e5';
  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(16, 63);
  ctx.quadraticCurveTo(92, 52, 170, 49);
  ctx.quadraticCurveTo(150, 80, 90, 84);
  ctx.quadraticCurveTo(32, 80, 16, 63);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const deckG = ctx.createLinearGradient(0, 56, 0, 84);
  deckG.addColorStop(0, '#312e81');
  deckG.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = deckG;
  ctx.beginPath();
  ctx.moveTo(22, 64);
  ctx.quadraticCurveTo(92, 56, 160, 55);
  ctx.quadraticCurveTo(142, 81, 90, 84);
  ctx.quadraticCurveTo(38, 81, 22, 64);
  ctx.closePath();
  ctx.fill();

  drawSeatCushion(ctx, 90, 69.5, 38, 9, '#e0f2fe', '#a78bfa', '#34d399', '#312e81');

  drawStar4(ctx, 42, 32, 4.2, '#a7f3d0', 0.9);
  drawStar4(ctx, 118, 26, 3.6, '#f0abfc', 0.88);
}

function drawBoatAuroraFront(ctx: Ctx) {
  // Thân du thuyền trắng băng ngọc trai chuyển lam ngọc ôm trọn phần chân nhân vật
  const hullG = ctx.createLinearGradient(0, 54, 0, 98);
  hullG.addColorStop(0, '#ffffff');
  hullG.addColorStop(0.35, '#e0f7fa');
  hullG.addColorStop(0.70, '#6366f1');
  hullG.addColorStop(1, '#312e81');
  ctx.fillStyle = hullG;
  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 2.1;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(16, 63);
  ctx.quadraticCurveTo(60, 74, 104, 73);
  ctx.quadraticCurveTo(146, 68, 171, 49);
  ctx.quadraticCurveTo(159, 85, 134, 93);
  ctx.quadraticCurveTo(86, 99, 37, 91);
  ctx.quadraticCurveTo(20, 81, 16, 63);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Viền mạn ánh băng sáng bóng
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(17.5, 63.5);
  ctx.quadraticCurveTo(96, 78, 169.5, 50.5);
  ctx.stroke();

  // Dải lăng kính cực quang 4 sắc dọc mạn thuyền
  const bandG = ctx.createLinearGradient(24, 74, 164, 62);
  bandG.addColorStop(0, '#34d399');
  bandG.addColorStop(0.38, '#22d3ee');
  bandG.addColorStop(0.72, '#a78bfa');
  bandG.addColorStop(1, '#f472b6');
  ctx.strokeStyle = bandG;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(25, 76);
  ctx.quadraticCurveTo(96, 87, 162, 60);
  ctx.stroke();

  // Viên tinh cầu ánh sao trên mũi thiên nga
  drawRadialGlow(ctx, 168, 45, 16, 'rgba(103, 232, 249, 0.86)', 'rgba(103, 232, 249, 0)');
  ctx.fillStyle = '#ecfeff';
  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(168, 37);
  ctx.lineTo(174, 45);
  ctx.lineTo(168, 53);
  ctx.lineTo(162, 45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawStar4(ctx, 168, 45, 5.2, '#ffffff', 0.96);
  drawStar4(ctx, 132, 81, 3.2, '#67e8f9', 0.88);

  drawWaterlineFoam(ctx, 92, 94, 75, 'rgba(167, 243, 208, 0.90)');
}

// ============================================================================
// 6. BOAT_PHOENIX — Thiên Chu Phượng Hoàng (MYTHIC)
// ============================================================================
function drawPhoenixPlume(
  ctx: Ctx,
  sx: number,
  sy: number,
  cx1: number,
  cy1: number,
  tx: number,
  ty: number,
  cx2: number,
  cy2: number,
  c1: string,
  c2: string,
) {
  const g = ctx.createLinearGradient(sx, sy, tx, ty);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.strokeStyle = '#7c2d12';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(sx, sy);
  ctx.quadraticCurveTo(cx1, cy1, tx, ty);
  ctx.quadraticCurveTo(cx2, cy2, sx + 8, sy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawBoatPhoenixBack(ctx: Ctx) {
  drawRadialGlow(ctx, 94, 64, 84, 'rgba(251, 146, 60, 0.34)', 'rgba(244, 63, 94, 0)');
  drawRadialGlow(ctx, 152, 40, 32, 'rgba(254, 240, 138, 0.54)', 'rgba(249, 115, 22, 0)');
  drawUnderHullShadow(ctx, 92, 94, 77);

  // Bộ lông đuôi Phượng Hoàng rực lửa xòe rộng sau đuôi thuyền
  drawPhoenixPlume(ctx, 42, 67, 16, 30, 6, 15, 30, 33, '#dc2626', '#fde047');
  drawPhoenixPlume(ctx, 36, 71, 10, 46, 3, 36, 24, 52, '#e11d48', '#fb923c');
  drawPhoenixPlume(ctx, 50, 65, 26, 20, 24, 9, 42, 28, '#f97316', '#fef08a');

  // Cánh Phượng Hoàng lửa uốn cong phía sau làm ngai tựa cho nhân vật
  const wingG = ctx.createLinearGradient(44, 34, 114, 70);
  wingG.addColorStop(0, '#fef08a');
  wingG.addColorStop(0.45, '#f97316');
  wingG.addColorStop(1, '#be123c');
  ctx.fillStyle = wingG;
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(106, 68);
  ctx.quadraticCurveTo(78, 34, 42, 42);
  ctx.quadraticCurveTo(60, 54, 50, 61);
  ctx.quadraticCurveTo(74, 60, 66, 70);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Mạn xa & lòng ngai Phượng Hoàng sơn son thếp vàng
  ctx.fillStyle = '#881337';
  ctx.strokeStyle = '#4c0519';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(20, 64);
  ctx.quadraticCurveTo(92, 53, 159, 57);
  ctx.quadraticCurveTo(144, 80, 90, 84);
  ctx.quadraticCurveTo(36, 80, 20, 64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4c0519';
  ctx.beginPath();
  ctx.moveTo(26, 65);
  ctx.quadraticCurveTo(92, 57, 152, 60);
  ctx.quadraticCurveTo(138, 81, 90, 84);
  ctx.quadraticCurveTo(42, 81, 26, 65);
  ctx.closePath();
  ctx.fill();

  drawSeatCushion(ctx, 90, 69.5, 38, 9.5, '#fef08a', '#f97316', '#dc2626', '#7c2d12');

  drawStar4(ctx, 18, 22, 4.5, '#fde047', 0.92);
  drawStar4(ctx, 94, 32, 3.8, '#fffbeb', 0.9);
}

function drawBoatPhoenixFront(ctx: Ctx) {
  // Thân Thiên Chu đỏ hoàng kim rực rỡ ôm kín gối/chân nhân vật
  const hullG = ctx.createLinearGradient(0, 56, 0, 98);
  hullG.addColorStop(0, '#fb923c');
  hullG.addColorStop(0.34, '#dc2626');
  hullG.addColorStop(0.75, '#881337');
  hullG.addColorStop(1, '#4c0519');
  ctx.fillStyle = hullG;
  ctx.strokeStyle = '#4c0519';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(20, 64);
  ctx.quadraticCurveTo(60, 74, 100, 74);
  ctx.quadraticCurveTo(138, 72, 160, 56);
  ctx.quadraticCurveTo(155, 84, 134, 93);
  ctx.quadraticCurveTo(88, 99, 39, 92);
  ctx.quadraticCurveTo(24, 82, 20, 64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Viền mạn dát vàng kim tỏa sáng
  const goldG = ctx.createLinearGradient(22, 66, 160, 58);
  goldG.addColorStop(0, '#f59e0b');
  goldG.addColorStop(0.5, '#fef08a');
  goldG.addColorStop(1, '#f97316');
  ctx.strokeStyle = goldG;
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(22, 65.5);
  ctx.quadraticCurveTo(94, 80, 158, 58);
  ctx.stroke();

  // Lớp vảy lông vũ vàng xếp tầng dọc mạn
  ctx.fillStyle = 'rgba(253, 224, 71, 0.88)';
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1;
  for (const [fx, fy] of [
    [52, 81],
    [72, 84.5],
    [92, 85.5],
    [112, 83.5],
    [130, 78.5],
  ]) {
    ctx.beginPath();
    ctx.moveTo(fx - 7, fy - 2);
    ctx.quadraticCurveTo(fx, fy + 6.5, fx + 8, fy - 2);
    ctx.quadraticCurveTo(fx, fy + 1.5, fx - 7, fy - 2);
    ctx.fill();
    ctx.stroke();
  }

  // Cổ & Đầu Phượng Hoàng lửa uy nghi ở mũi thuyền
  const neckG = ctx.createLinearGradient(142, 68, 166, 18);
  neckG.addColorStop(0, '#f59e0b');
  neckG.addColorStop(0.55, '#fde047');
  neckG.addColorStop(1, '#fffbeb');
  ctx.fillStyle = neckG;
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(140, 72);
  ctx.quadraticCurveTo(156, 56, 152, 33);
  ctx.quadraticCurveTo(150, 21, 161, 21);
  ctx.quadraticCurveTo(169, 22, 175, 28);
  ctx.quadraticCurveTo(166, 32, 162, 35);
  ctx.quadraticCurveTo(164, 58, 152, 74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawPhoenixPlume(ctx, 154, 23, 138, 11, 126, 15, 142, 25, '#fde047', '#ef4444');
  drawPhoenixPlume(ctx, 156, 27, 142, 21, 134, 27, 146, 32, '#fb923c', '#f43f5e');

  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.arc(161.5, 26.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(162, 26, 0.8, 0, Math.PI * 2);
  ctx.fill();

  drawStar4(ctx, 162, 13, 4.8, '#fef08a', 0.96);
  drawStar4(ctx, 136, 48, 3.4, '#fda4af', 0.88);

  drawWaterlineFoam(ctx, 92, 95, 76, 'rgba(254, 215, 170, 0.92)');
}

function drawBoatBackById(ctx: Ctx, boatId: CustomBoatId) {
  switch (boatId) {
    case 'boat_coral':
      drawBoatCoralBack(ctx);
      break;
    case 'boat_lantern':
      drawBoatLanternBack(ctx);
      break;
    case 'boat_pirate':
      drawBoatPirateBack(ctx);
      break;
    case 'boat_aurora':
      drawBoatAuroraBack(ctx);
      break;
    case 'boat_phoenix':
      drawBoatPhoenixBack(ctx);
      break;
    case 'boat_bamboo':
    default:
      drawBoatBambooBack(ctx);
      break;
  }
}

function drawBoatFrontById(ctx: Ctx, boatId: CustomBoatId) {
  switch (boatId) {
    case 'boat_coral':
      drawBoatCoralFront(ctx);
      break;
    case 'boat_lantern':
      drawBoatLanternFront(ctx);
      break;
    case 'boat_pirate':
      drawBoatPirateFront(ctx);
      break;
    case 'boat_aurora':
      drawBoatAuroraFront(ctx);
      break;
    case 'boat_phoenix':
      drawBoatPhoenixFront(ctx);
      break;
    case 'boat_bamboo':
    default:
      drawBoatBambooFront(ctx);
      break;
  }
}

function drawBoatById(ctx: Ctx, boatId: CustomBoatId) {
  drawBoatBackById(ctx, boatId);
  drawBoatFrontById(ctx, boatId);
  if (boatId === 'boat_bamboo') drawStaticRestingOar(ctx, 'bamboo');
  else if (boatId === 'boat_lantern') drawStaticRestingOar(ctx, 'lantern');
}

/** Tạo texture mái chèo riêng 2× HD có trục xoay tại chốt khóa mạn thuyền (origin 0.72, 0.5) */
function makeBoatOarCanvas(style: 'bamboo' | 'lantern'): HTMLCanvasElement {
  const w = 96;
  const h = 32;
  const cv = document.createElement('canvas');
  cv.width = w * BOAT_HD_SCALE;
  cv.height = h * BOAT_HD_SCALE;
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  ctx.scale(BOAT_HD_SCALE, BOAT_HD_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const cy = h * 0.5;
  const shaftG = ctx.createLinearGradient(8, cy, 88, cy);
  if (style === 'lantern') {
    shaftG.addColorStop(0, '#fde047');
    shaftG.addColorStop(0.32, '#ef4444');
    shaftG.addColorStop(0.75, '#991b1b');
    shaftG.addColorStop(1, '#fbbf24');
  } else {
    shaftG.addColorStop(0, '#fae2b0');
    shaftG.addColorStop(0.45, '#d6944b');
    shaftG.addColorStop(1, '#8c4f1d');
  }
  const ink = style === 'lantern' ? '#450a0a' : '#4a2912';

  // Thân cán mái chèo (trục xoay ở x ≈ 69 -> originX = 0.72)
  ctx.fillStyle = shaftG;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.roundRect(22, cy - 2.6, 66, 5.2, 2.6);
  ctx.fill();
  ctx.stroke();

  // Đai đồng quanh trục xoay chốt mái chèo
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(65, cy - 3.6, 8, 7.2, 2);
  ctx.fill();
  ctx.stroke();

  // Lưỡi mái chèo bản rộng bo cong đẹp
  ctx.fillStyle = shaftG;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.ellipse(17, cy, 13.5, 6.0, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Highlight nắng trên lưỡi và thân chèo
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.62)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(10, cy - 2.0);
  ctx.quadraticCurveTo(18, cy - 3.4, 26, cy - 1.2);
  ctx.moveTo(30, cy - 1.0);
  ctx.lineTo(63, cy - 1.0);
  ctx.stroke();

  return cv;
}

// ============================================================================
// PHASE 8 FX TEXTURE PAINTERS
// ============================================================================

function makeFireworkStarCanvas(): HTMLCanvasElement {
  const size = 48;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  const c = size / 2;

  drawRadialGlow(ctx, c, c, 22, 'rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0)');
  drawStar4(ctx, c, c, 20, '#ffffff', 0.96);
  ctx.save();
  ctx.translate(c, c);
  ctx.rotate(Math.PI / 4);
  drawStar4(ctx, 0, 0, 12.5, '#ffffff', 0.84);
  ctx.restore();
  return cv;
}

function makeSkyLanternCanvas(): HTMLCanvasElement {
  const w = 64;
  const h = 80;
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  const cx = w / 2;

  drawRadialGlow(ctx, cx, 38, 30, 'rgba(253, 224, 71, 0.56)', 'rgba(251, 146, 60, 0)');

  const bodyG = ctx.createRadialGradient(cx, 44, 3, cx, 36, 26);
  bodyG.addColorStop(0, '#ffffff');
  bodyG.addColorStop(0.28, '#fef08a');
  bodyG.addColorStop(0.68, '#fb923c');
  bodyG.addColorStop(1, '#c2410c');
  ctx.fillStyle = bodyG;
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 12, 56);
  ctx.quadraticCurveTo(cx - 21, 34, cx - 15, 19);
  ctx.quadraticCurveTo(cx, 11, cx + 15, 19);
  ctx.quadraticCurveTo(cx + 21, 34, cx + 12, 56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(154, 52, 18, 0.34)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - 6, 56);
  ctx.quadraticCurveTo(cx - 9, 34, cx - 5, 16);
  ctx.moveTo(cx + 6, 56);
  ctx.quadraticCurveTo(cx + 9, 34, cx + 5, 16);
  ctx.stroke();

  ctx.fillStyle = '#7c2d12';
  ctx.beginPath();
  ctx.ellipse(cx, 56, 11.5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.ellipse(cx, 55.5, 5.2, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  drawStar4(ctx, cx, 65, 3.8, '#fde047', 0.82);
  return cv;
}

function makePetHalo5Canvas(): HTMLCanvasElement {
  const size = 96;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  const c = size / 2;

  drawRadialGlow(ctx, c, c, 44, 'rgba(56, 189, 248, 0.24)', 'rgba(56, 189, 248, 0)');

  const ringG = ctx.createLinearGradient(8, 8, size - 8, size - 8);
  ringG.addColorStop(0, '#67e8f9');
  ringG.addColorStop(0.5, '#fde047');
  ringG.addColorStop(1, '#38bdf8');
  ctx.strokeStyle = ringG;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(c, c, 27, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const sx = c + Math.cos(a) * 34;
    const sy = c + Math.sin(a) * 34;
    drawStar4(ctx, sx, sy, 8.5, i % 2 === 0 ? '#fef08a' : '#a5f3fc', 0.96);
    drawStar4(ctx, sx, sy, 4.2, '#ffffff', 0.98);
  }
  return cv;
}

function makePetHalo10Canvas(): HTMLCanvasElement {
  const size = 128;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  const c = size / 2;

  const bg = ctx.createRadialGradient(c, c, 8, c, c, 62);
  bg.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
  bg.addColorStop(0.5, 'rgba(192, 132, 252, 0.24)');
  bg.addColorStop(1, 'rgba(192, 132, 252, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(c, c, 62, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(a);
    const pg = ctx.createLinearGradient(0, -28, 0, -58);
    pg.addColorStop(0, i % 2 === 0 ? 'rgba(253, 224, 71, 0.92)' : 'rgba(232, 121, 249, 0.88)');
    pg.addColorStop(1, 'rgba(255, 255, 255, 0.15)');
    ctx.fillStyle = pg;
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.quadraticCurveTo(8, -42, 0, -30);
    ctx.quadraticCurveTo(-8, -42, 0, -58);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const ringG = ctx.createLinearGradient(14, 14, size - 14, size - 14);
  ringG.addColorStop(0, '#fde047');
  ringG.addColorStop(0.5, '#f472b6');
  ringG.addColorStop(1, '#c084fc');
  ctx.strokeStyle = ringG;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(c, c, 42, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(254, 249, 195, 0.86)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(c, c, 33, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? 42 : 48;
    const sx = c + Math.cos(a) * r;
    const sy = c + Math.sin(a) * r;
    drawStar4(ctx, sx, sy, i % 2 === 0 ? 8.5 : 6.2, i % 2 === 0 ? '#fef08a' : '#f0abfc', 0.98);
    drawStar4(ctx, sx, sy, 3.6, '#ffffff', 1);
  }
  return cv;
}

function makeWakeSparkCanvas(): HTMLCanvasElement {
  const size = 32;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const ctx = cv.getContext('2d');
  if (!ctx) return cv;
  const c = size / 2;

  drawRadialGlow(ctx, c, c, 14, 'rgba(255, 255, 255, 0.92)', 'rgba(255, 255, 255, 0)');
  drawStar4(ctx, c, c, 10.5, '#ffffff', 0.95);
  return cv;
}

// ============================================================================
// PUBLIC API: PHASER REGISTRATION & 1:1 SHIPYARD UI PREVIEW URL
// ============================================================================

function registerHdBoatCanvas(scene: Phaser.Scene, key: string, painter: (ctx: Ctx) => void): void {
  if (scene.textures.exists(key)) return;
  const cv = document.createElement('canvas');
  cv.width = BOAT_W * BOAT_HD_SCALE;
  cv.height = BOAT_H * BOAT_HD_SCALE;
  const ctx = cv.getContext('2d');
  if (!ctx) return;
  ctx.scale(BOAT_HD_SCALE, BOAT_HD_SCALE);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  painter(ctx);
  const tex = scene.textures.addCanvas(key, cv);
  tex?.setFilter(Phaser.Textures.FilterMode.LINEAR);
}

export function registerBoatFxTextures(scene: Phaser.Scene): void {
  if (typeof document === 'undefined') return;

  const boatIds: CustomBoatId[] = [
    'boat_bamboo',
    'boat_coral',
    'boat_lantern',
    'boat_pirate',
    'boat_aurora',
    'boat_phoenix',
  ];

  for (const boatId of boatIds) {
    // 1. Bản đầy đủ (dùng cho fallback & tương thích ngược)
    registerHdBoatCanvas(scene, BOAT_TEXTURE_KEYS[boatId], (ctx) => drawBoatById(ctx, boatId));
    // 2. Lớp Back (lòng khoang, đệm ghế, buồm/cánh phía sau nhân vật)
    registerHdBoatCanvas(scene, BOAT_BACK_TEXTURE_KEYS[boatId], (ctx) => drawBoatBackById(ctx, boatId));
    // 3. Lớp Front (mạn ngoài, gờ thuyền, đầu mũi & bọt nước ôm phía trước gối/chân nhân vật!)
    registerHdBoatCanvas(scene, BOAT_FRONT_TEXTURE_KEYS[boatId], (ctx) => drawBoatFrontById(ctx, boatId));
  }

  // Mái chèo tách riêng có hoạt ảnh chèo mượt cho Thuyền Nan & Đò Hoa Đăng
  const oarEntries: Array<[string, 'bamboo' | 'lantern']> = [
    [BOAT_OAR_TEXTURE_KEYS.boat_bamboo!, 'bamboo'],
    [BOAT_OAR_TEXTURE_KEYS.boat_lantern!, 'lantern'],
  ];
  for (const [key, style] of oarEntries) {
    if (scene.textures.exists(key)) continue;
    const tex = scene.textures.addCanvas(key, makeBoatOarCanvas(style));
    tex?.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }

  const fxEntries: Array<[string, () => HTMLCanvasElement]> = [
    [PHASE8_FX_KEYS.fireworkStar, makeFireworkStarCanvas],
    [PHASE8_FX_KEYS.skyLantern, makeSkyLanternCanvas],
    [PHASE8_FX_KEYS.petHalo5, makePetHalo5Canvas],
    [PHASE8_FX_KEYS.petHalo10, makePetHalo10Canvas],
    [PHASE8_FX_KEYS.wakeSpark, makeWakeSparkCanvas],
  ];

  for (const [key, factory] of fxEntries) {
    if (scene.textures.exists(key)) continue;
    scene.textures.addCanvas(key, factory());
  }
}

export function getBoatPreviewUrl(boatId: CustomBoatId): string {
  const cached = previewUrlCache.get(boatId);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';

  const cv = document.createElement('canvas');
  cv.width = BOAT_W * PREVIEW_DPR;
  cv.height = BOAT_H * PREVIEW_DPR;
  const ctx = cv.getContext('2d');
  if (!ctx) return '';

  ctx.scale(PREVIEW_DPR, PREVIEW_DPR);
  drawBoatById(ctx, boatId);

  const url = cv.toDataURL('image/png');
  previewUrlCache.set(boatId, url);
  return url;
}
