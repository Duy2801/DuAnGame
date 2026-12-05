// Studio Ghibli × Anime 2× HD Custom Boats (6 mẫu) & Phase 8 FX Textures
// Dùng chung cho Phaser WorldScene (boat_tex_* & fx_*) và UI Xưởng Thuyền (getBoatPreviewUrl 1:1)

import type Phaser from 'phaser';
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

export const PHASE8_FX_KEYS = {
  fireworkStar: 'fx_firework_star',
  skyLantern: 'fx_sky_lantern',
  petHalo5: 'fx_pet_halo_5',
  petHalo10: 'fx_pet_halo_10',
  wakeSpark: 'fx_wake_spark',
} as const;

const BOAT_W = 180;
const BOAT_H = 110;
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

function drawWaterlineFoam(ctx: Ctx, cx: number, y: number, rx: number, tint = 'rgba(224, 247, 255, 0.72)') {
  ctx.save();
  // Soft water shadow under hull
  const sh = ctx.createRadialGradient(cx, y + 4, 6, cx, y + 4, rx * 1.06);
  sh.addColorStop(0, 'rgba(9, 25, 48, 0.34)');
  sh.addColorStop(0.7, 'rgba(9, 25, 48, 0.14)');
  sh.addColorStop(1, 'rgba(9, 25, 48, 0)');
  ctx.fillStyle = sh;
  ctx.beginPath();
  ctx.ellipse(cx, y + 4, rx * 1.06, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Gentle Ghibli foam arc
  ctx.strokeStyle = tint;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.86, y + 2);
  ctx.quadraticCurveTo(cx - rx * 0.35, y + 6.5, cx + rx * 0.15, y + 5.2);
  ctx.quadraticCurveTo(cx + rx * 0.62, y + 4.2, cx + rx * 0.92, y - 0.5);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.62, y + 6.8);
  ctx.quadraticCurveTo(cx, y + 9.5, cx + rx * 0.65, y + 5.5);
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// 1. BOAT_BAMBOO — Thuyền Nan Quê (N)
// ============================================================================
function drawBoatBamboo(ctx: Ctx) {
  drawWaterlineFoam(ctx, 90, 91, 68, 'rgba(224, 246, 255, 0.72)');

  // Inner hull cavity (far side wall)
  const innerG = ctx.createLinearGradient(0, 62, 0, 86);
  innerG.addColorStop(0, '#854d27');
  innerG.addColorStop(1, '#5c3419');
  ctx.fillStyle = innerG;
  ctx.beginPath();
  ctx.moveTo(22, 69);
  ctx.quadraticCurveTo(90, 59, 160, 66);
  ctx.quadraticCurveTo(136, 84, 90, 86);
  ctx.quadraticCurveTo(44, 84, 22, 69);
  ctx.closePath();
  ctx.fill();

  // Woven bamboo floor slats & benches
  ctx.fillStyle = '#c89254';
  ctx.strokeStyle = '#6b3e1e';
  ctx.lineWidth = 1.4;
  // Center rowing bench
  ctx.beginPath();
  ctx.roundRect(72, 67, 36, 8.5, 3);
  ctx.fill();
  ctx.stroke();
  // Front bench
  ctx.beginPath();
  ctx.roundRect(120, 68.5, 22, 6.5, 2.5);
  ctx.fill();
  ctx.stroke();
  // Stern seat
  ctx.beginPath();
  ctx.roundRect(36, 69.5, 20, 6.5, 2.5);
  ctx.fill();
  ctx.stroke();

  // Outer hull body (warm honey bamboo-cedar planks)
  const hullG = ctx.createLinearGradient(0, 68, 0, 96);
  hullG.addColorStop(0, '#e5b16d');
  hullG.addColorStop(0.42, '#c88642');
  hullG.addColorStop(0.82, '#9a5d29');
  hullG.addColorStop(1, '#6f3e19');
  ctx.fillStyle = hullG;
  ctx.strokeStyle = '#4a2912';
  ctx.lineWidth = 2.1;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(18, 66);
  ctx.quadraticCurveTo(54, 77, 94, 77);
  ctx.quadraticCurveTo(134, 76, 164, 62);
  ctx.quadraticCurveTo(154, 84, 134, 91);
  ctx.quadraticCurveTo(92, 97, 46, 91);
  ctx.quadraticCurveTo(26, 84, 18, 66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Horizontal plank seams & woven bamboo ribs
  ctx.strokeStyle = 'rgba(74, 41, 18, 0.36)';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(28, 79);
  ctx.quadraticCurveTo(92, 87, 152, 76);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(38, 86);
  ctx.quadraticCurveTo(92, 92, 142, 84);
  ctx.stroke();

  // Vertical bamboo lash ribs
  for (const rx of [44, 68, 92, 116, 138]) {
    ctx.strokeStyle = 'rgba(255, 237, 204, 0.34)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rx, 76.5);
    ctx.lineTo(rx - 1.5, 91);
    ctx.stroke();
  }

  // Polished gunwale rim (top curve)
  const rimG = ctx.createLinearGradient(20, 0, 162, 0);
  rimG.addColorStop(0, '#b57435');
  rimG.addColorStop(0.5, '#f2c882');
  rimG.addColorStop(1, '#c8843e');
  ctx.strokeStyle = rimG;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(19, 66.5);
  ctx.quadraticCurveTo(92, 80.5, 163, 62.5);
  ctx.stroke();

  // Rope coil at prow
  ctx.strokeStyle = '#e7c996';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(149, 69, 4.5, 0.2, Math.PI * 1.9);
  ctx.stroke();

  // Bamboo oar resting along stern side
  ctx.save();
  ctx.translate(64, 78);
  ctx.rotate(0.24);
  const oarG = ctx.createLinearGradient(-34, 0, 26, 0);
  oarG.addColorStop(0, '#f3d194');
  oarG.addColorStop(1, '#b67332');
  ctx.fillStyle = oarG;
  ctx.strokeStyle = '#4a2912';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-24, -1.8, 42, 3.6, 1.8);
  ctx.fill();
  ctx.stroke();
  // Oar blade
  ctx.beginPath();
  ctx.ellipse(-28, 0, 10, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// 2. BOAT_CORAL — Thuyền Buồm San Hô (R)
// ============================================================================
function drawBoatCoral(ctx: Ctx) {
  drawWaterlineFoam(ctx, 90, 92, 72, 'rgba(186, 242, 255, 0.85)');

  // Wooden mast & boom (behind cockpit)
  ctx.strokeStyle = '#7c4d2b';
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(82, 74);
  ctx.lineTo(80, 14);
  ctx.stroke();

  // Coral-pink mast pennant waving gently left
  const penG = ctx.createLinearGradient(50, 14, 80, 18);
  penG.addColorStop(0, '#fb7185');
  penG.addColorStop(1, '#fda4af');
  ctx.fillStyle = penG;
  ctx.strokeStyle = '#9f1239';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(80, 15);
  ctx.quadraticCurveTo(64, 11, 48, 17);
  ctx.quadraticCurveTo(63, 21, 80, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Billowing main crescent sail (Ghibli cream-pearl & turquoise trim)
  const sailG = ctx.createLinearGradient(80, 18, 134, 62);
  sailG.addColorStop(0, '#ffffff');
  sailG.addColorStop(0.55, '#ecfeff');
  sailG.addColorStop(1, '#bae6fd');
  ctx.fillStyle = sailG;
  ctx.strokeStyle = '#0369a1';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(82, 18);
  ctx.quadraticCurveTo(126, 30, 134, 62);
  ctx.quadraticCurveTo(106, 56, 82, 62);
  ctx.quadraticCurveTo(92, 40, 82, 18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Coral accent stripe across sail
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(86, 48);
  ctx.quadraticCurveTo(109, 44, 130, 52);
  ctx.stroke();

  // Small jib sail at rear-left for balanced silhouette
  ctx.fillStyle = 'rgba(240, 253, 255, 0.94)';
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(78, 23);
  ctx.quadraticCurveTo(54, 42, 46, 62);
  ctx.quadraticCurveTo(62, 57, 78, 60);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Teak deck interior
  ctx.fillStyle = '#d49b63';
  ctx.strokeStyle = '#6c3e20';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(22, 69);
  ctx.quadraticCurveTo(90, 61, 162, 64);
  ctx.quadraticCurveTo(132, 82, 90, 82);
  ctx.quadraticCurveTo(44, 82, 22, 69);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sleek pearl-white & turquoise coastal hull
  const hullG = ctx.createLinearGradient(0, 64, 0, 96);
  hullG.addColorStop(0, '#ffffff');
  hullG.addColorStop(0.45, '#e0f7fa');
  hullG.addColorStop(0.72, '#38bdf8');
  hullG.addColorStop(1, '#0369a1');
  ctx.fillStyle = hullG;
  ctx.strokeStyle = '#0c4a6e';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(18, 67);
  ctx.quadraticCurveTo(90, 77, 166, 61);
  ctx.quadraticCurveTo(156, 86, 134, 92);
  ctx.quadraticCurveTo(88, 97, 42, 91);
  ctx.quadraticCurveTo(24, 84, 18, 67);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rose-coral hull wave ribbon
  ctx.strokeStyle = '#fb7185';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(27, 76);
  ctx.quadraticCurveTo(90, 86, 155, 72);
  ctx.stroke();

  // Scallop shell ornament on bow
  ctx.save();
  ctx.translate(144, 75);
  ctx.fillStyle = '#fecdd3';
  ctx.strokeStyle = '#be123c';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, Math.PI, 0);
  ctx.lineTo(0, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// 3. BOAT_LANTERN — Đò Hoa Đăng Cổ Trấn (SR)
// ============================================================================
function drawBoatLantern(ctx: Ctx) {
  drawWaterlineFoam(ctx, 90, 92, 72, 'rgba(254, 240, 138, 0.72)');

  // Warm lantern glow halos cast over water & air
  drawRadialGlow(ctx, 154, 48, 26, 'rgba(251, 191, 36, 0.50)', 'rgba(251, 191, 36, 0)');
  drawRadialGlow(ctx, 25, 50, 24, 'rgba(251, 146, 60, 0.45)', 'rgba(251, 146, 60, 0)');

  // Ornate curved wooden lantern poles (stern & bow)
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  // Stern pole
  ctx.beginPath();
  ctx.moveTo(32, 68);
  ctx.quadraticCurveTo(22, 42, 26, 36);
  ctx.lineTo(31, 37);
  ctx.stroke();
  // Bow pole
  ctx.beginPath();
  ctx.moveTo(148, 66);
  ctx.quadraticCurveTo(159, 40, 154, 34);
  ctx.lineTo(149, 36);
  ctx.stroke();

  // Golden auspicious canopy arch behind seat
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(46, 68);
  ctx.quadraticCurveTo(64, 38, 86, 40);
  ctx.stroke();
  // Silk crimson canopy drape on stern side
  const canG = ctx.createLinearGradient(44, 38, 86, 64);
  canG.addColorStop(0, '#b91c1c');
  canG.addColorStop(1, '#7f1d1d');
  ctx.fillStyle = canG;
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(44, 67);
  ctx.quadraticCurveTo(50, 42, 85, 39);
  ctx.quadraticCurveTo(78, 52, 74, 66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Inner lacquer deck
  ctx.fillStyle = '#5c1919';
  ctx.beginPath();
  ctx.moveTo(22, 67);
  ctx.quadraticCurveTo(90, 58, 160, 62);
  ctx.quadraticCurveTo(132, 82, 90, 82);
  ctx.quadraticCurveTo(44, 82, 22, 67);
  ctx.closePath();
  ctx.fill();

  // Imperial red lacquer sampan hull
  const hullG = ctx.createLinearGradient(0, 62, 0, 96);
  hullG.addColorStop(0, '#ef4444');
  hullG.addColorStop(0.45, '#b91c1c');
  hullG.addColorStop(0.85, '#7f1d1d');
  hullG.addColorStop(1, '#450a0a');
  ctx.fillStyle = hullG;
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(16, 61);
  ctx.quadraticCurveTo(44, 75, 92, 76);
  ctx.quadraticCurveTo(138, 75, 166, 56);
  ctx.quadraticCurveTo(156, 84, 134, 91);
  ctx.quadraticCurveTo(90, 97, 44, 91);
  ctx.quadraticCurveTo(23, 82, 16, 61);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold leaf gunwale trim & scroll clouds
  ctx.strokeStyle = '#fcd34d';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(17, 62);
  ctx.quadraticCurveTo(92, 81, 165, 57);
  ctx.stroke();

  // Auspicious gold wave filigree along lower hull
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.78)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(36, 82);
  ctx.bezierCurveTo(56, 77, 72, 89, 92, 84);
  ctx.bezierCurveTo(112, 79, 126, 89, 146, 78);
  ctx.stroke();

  // Draw the 2 glowing red-gold festival lanterns (stern & bow)
  const drawLantern = (lx: number, ly: number, r: number) => {
    // Hanging gold cord
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(lx, ly - r - 6);
    ctx.lineTo(lx, ly - r);
    ctx.stroke();

    // Glowing lantern body
    const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, r * 1.1);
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

    // Top & bottom gold caps
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(lx - r * 0.45, ly - r - 1.2, r * 0.9, 2.2);
    ctx.fillRect(lx - r * 0.45, ly + r - 1, r * 0.9, 2.2);
    // Red-gold tassel
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(lx, ly + r + 1);
    ctx.lineTo(lx, ly + r + 7);
    ctx.stroke();
  };

  drawLantern(25, 49, 7.2);
  drawLantern(154, 47, 8.2);
  drawStar4(ctx, 154, 47, 4, '#ffffff', 0.85);
}

// ============================================================================
// 4. BOAT_PIRATE — Chiến Thuyền Hải Tặc (SSR)
// ============================================================================
function drawBoatPirate(ctx: Ctx) {
  drawWaterlineFoam(ctx, 90, 93, 74, 'rgba(253, 186, 116, 0.72)');

  // Tall obsidian mast & rigging
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(84, 74);
  ctx.lineTo(84, 12);
  ctx.stroke();

  // Black & gold Corsair banner flying left
  const flagG = ctx.createLinearGradient(34, 14, 84, 24);
  flagG.addColorStop(0, '#09090b');
  flagG.addColorStop(1, '#27272a');
  ctx.fillStyle = flagG;
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(84, 13);
  ctx.quadraticCurveTo(60, 10, 38, 16);
  ctx.lineTo(45, 22);
  ctx.lineTo(36, 28);
  ctx.quadraticCurveTo(60, 24, 84, 27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden skull/emblem on flag
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(62, 19.5, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(57, 23.5);
  ctx.lineTo(67, 17);
  ctx.moveTo(57, 17);
  ctx.lineTo(67, 23.5);
  ctx.stroke();

  // Tattered warm-crimson & charcoal mainsail
  const sailG = ctx.createLinearGradient(84, 28, 134, 62);
  sailG.addColorStop(0, '#3f3f46');
  sailG.addColorStop(0.55, '#18181b');
  sailG.addColorStop(1, '#450a0a');
  ctx.fillStyle = sailG;
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(85, 29);
  ctx.quadraticCurveTo(124, 34, 132, 60);
  ctx.quadraticCurveTo(108, 56, 85, 60);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Gold crossed stripe on sail
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(92, 46);
  ctx.quadraticCurveTo(110, 44, 126, 50);
  ctx.stroke();

  // Raised stern captain's quarterdeck
  ctx.fillStyle = '#2c1810';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(18, 52);
  ctx.lineTo(54, 58);
  ctx.lineTo(54, 74);
  ctx.lineTo(22, 74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Ebony-mahogany galleon hull with brass keel
  const hullG = ctx.createLinearGradient(0, 56, 0, 96);
  hullG.addColorStop(0, '#44261a');
  hullG.addColorStop(0.42, '#271714');
  hullG.addColorStop(0.84, '#181113');
  hullG.addColorStop(1, '#09090b');
  ctx.fillStyle = hullG;
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(16, 54);
  ctx.lineTo(52, 64);
  ctx.quadraticCurveTo(96, 74, 158, 58);
  ctx.quadraticCurveTo(152, 84, 134, 92);
  ctx.quadraticCurveTo(88, 97, 38, 91);
  ctx.quadraticCurveTo(22, 80, 16, 54);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Heavy bronze armor belt & brass rivets
  const trimG = ctx.createLinearGradient(20, 0, 160, 0);
  trimG.addColorStop(0, '#92400e');
  trimG.addColorStop(0.5, '#facc15');
  trimG.addColorStop(1, '#d97706');
  ctx.strokeStyle = trimG;
  ctx.lineWidth = 3.1;
  ctx.beginPath();
  ctx.moveTo(18, 56);
  ctx.lineTo(52, 66);
  ctx.quadraticCurveTo(98, 76, 158, 60);
  ctx.stroke();

  // Glowing amber portholes (cannon ports)
  for (const [px, py] of [
    [48, 78],
    [76, 82],
    [104, 82],
    [130, 77],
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

  // Fierce golden dragon-head prow & spiked bowsprit
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(150, 62);
  ctx.lineTo(173, 47);
  ctx.stroke();

  const headG = ctx.createLinearGradient(148, 48, 170, 68);
  headG.addColorStop(0, '#fde047');
  headG.addColorStop(1, '#d97706');
  ctx.fillStyle = headG;
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(148, 66);
  ctx.quadraticCurveTo(158, 46, 170, 50);
  ctx.lineTo(164, 57);
  ctx.lineTo(171, 61);
  ctx.quadraticCurveTo(160, 69, 148, 66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Fiery eye on figurehead
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(161, 54.5, 1.7, 0, Math.PI * 2);
  ctx.fill();
}

// ============================================================================
// 5. BOAT_AURORA — Du Thuyền Cực Quang (UR)
// ============================================================================
function drawBoatAurora(ctx: Ctx) {
  // Luminous aurora ambient reflection under yacht
  drawRadialGlow(ctx, 92, 86, 74, 'rgba(139, 92, 246, 0.36)', 'rgba(34, 211, 238, 0)');
  drawWaterlineFoam(ctx, 92, 92, 74, 'rgba(167, 243, 208, 0.88)');

  // Crystalline translucent stern aurora wing-fins
  const finG = ctx.createLinearGradient(14, 28, 64, 72);
  finG.addColorStop(0, 'rgba(52, 211, 153, 0.90)');
  finG.addColorStop(0.45, 'rgba(56, 189, 248, 0.85)');
  finG.addColorStop(1, 'rgba(167, 139, 250, 0.92)');
  ctx.fillStyle = finG;
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(38, 68);
  ctx.quadraticCurveTo(18, 42, 12, 28);
  ctx.quadraticCurveTo(36, 36, 56, 56);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Secondary lower crystal fin
  ctx.fillStyle = 'rgba(192, 132, 252, 0.78)';
  ctx.beginPath();
  ctx.moveTo(48, 69);
  ctx.quadraticCurveTo(30, 48, 28, 34);
  ctx.quadraticCurveTo(50, 42, 66, 62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Translucent rainbow aurora ribbon arching softly above stern
  const arcG = ctx.createLinearGradient(26, 26, 146, 50);
  arcG.addColorStop(0, 'rgba(52, 211, 153, 0.82)');
  arcG.addColorStop(0.35, 'rgba(34, 211, 238, 0.85)');
  arcG.addColorStop(0.7, 'rgba(167, 139, 250, 0.85)');
  arcG.addColorStop(1, 'rgba(244, 114, 182, 0.75)');
  ctx.strokeStyle = arcG;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(24, 42);
  ctx.bezierCurveTo(64, 16, 118, 22, 158, 46);
  ctx.stroke();

  // Pearlescent white-ice & sapphire yacht hull
  const hullG = ctx.createLinearGradient(0, 56, 0, 96);
  hullG.addColorStop(0, '#ffffff');
  hullG.addColorStop(0.35, '#e0f7fa');
  hullG.addColorStop(0.7, '#6366f1');
  hullG.addColorStop(1, '#312e81');
  ctx.fillStyle = hullG;
  ctx.strokeStyle = '#312e81';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 63);
  ctx.quadraticCurveTo(62, 74, 108, 72);
  ctx.quadraticCurveTo(148, 68, 170, 50);
  ctx.quadraticCurveTo(158, 84, 134, 92);
  ctx.quadraticCurveTo(86, 97, 38, 90);
  ctx.quadraticCurveTo(22, 80, 18, 63);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Iridescent aurora prism band along hull
  const bandG = ctx.createLinearGradient(24, 74, 164, 62);
  bandG.addColorStop(0, '#34d399');
  bandG.addColorStop(0.38, '#22d3ee');
  bandG.addColorStop(0.72, '#a78bfa');
  bandG.addColorStop(1, '#f472b6');
  ctx.strokeStyle = bandG;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(26, 75);
  ctx.quadraticCurveTo(96, 86, 161, 61);
  ctx.stroke();

  // Glowing starlight crystal orb at swan prow
  drawRadialGlow(ctx, 167, 46, 16, 'rgba(103, 232, 249, 0.85)', 'rgba(103, 232, 249, 0)');
  ctx.fillStyle = '#ecfeff';
  ctx.strokeStyle = '#06b6d4';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(167, 38);
  ctx.lineTo(173, 46);
  ctx.lineTo(167, 54);
  ctx.lineTo(161, 46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Twinkling aurora sparkles
  drawStar4(ctx, 167, 46, 5.2, '#ffffff', 0.95);
  drawStar4(ctx, 44, 34, 4.2, '#a7f3d0', 0.9);
  drawStar4(ctx, 118, 28, 3.6, '#f0abfc', 0.88);
  drawStar4(ctx, 132, 80, 3.2, '#67e8f9', 0.85);
}

// ============================================================================
// 6. BOAT_PHOENIX — Thiên Chu Phượng Hoàng (MYTHIC)
// ============================================================================
function drawBoatPhoenix(ctx: Ctx) {
  // Blazing Mythic golden-crimson aura behind vessel
  drawRadialGlow(ctx, 94, 64, 82, 'rgba(251, 146, 60, 0.34)', 'rgba(244, 63, 94, 0)');
  drawRadialGlow(ctx, 152, 42, 32, 'rgba(254, 240, 138, 0.52)', 'rgba(249, 115, 22, 0)');
  drawWaterlineFoam(ctx, 92, 93, 76, 'rgba(254, 215, 170, 0.92)');

  // Sweeping multilayered flame-phoenix tail plumes fanning from stern (left)
  const drawPlume = (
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
  ) => {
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
  };

  drawPlume(44, 68, 18, 32, 8, 16, 32, 34, '#dc2626', '#fde047');
  drawPlume(38, 72, 12, 48, 4, 38, 26, 54, '#e11d48', '#fb923c');
  drawPlume(52, 66, 28, 22, 26, 10, 44, 30, '#f97316', '#fef08a');

  // Arched radiant phoenix side wing framing the vessel
  const wingG = ctx.createLinearGradient(58, 38, 126, 72);
  wingG.addColorStop(0, '#fef08a');
  wingG.addColorStop(0.45, '#f97316');
  wingG.addColorStop(1, '#be123c');
  ctx.fillStyle = wingG;
  ctx.strokeStyle = '#7f1d1d';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(118, 70);
  ctx.quadraticCurveTo(88, 36, 48, 44);
  ctx.quadraticCurveTo(68, 56, 56, 62);
  ctx.quadraticCurveTo(82, 62, 72, 72);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Celestial crimson & molten-gold hull
  const hullG = ctx.createLinearGradient(0, 58, 0, 96);
  hullG.addColorStop(0, '#fb923c');
  hullG.addColorStop(0.32, '#dc2626');
  hullG.addColorStop(0.75, '#881337');
  hullG.addColorStop(1, '#4c0519');
  ctx.fillStyle = hullG;
  ctx.strokeStyle = '#4c0519';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(22, 65);
  ctx.quadraticCurveTo(64, 75, 104, 74);
  ctx.quadraticCurveTo(140, 72, 158, 58);
  ctx.quadraticCurveTo(154, 84, 134, 92);
  ctx.quadraticCurveTo(88, 98, 40, 91);
  ctx.quadraticCurveTo(26, 82, 22, 65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Golden feather-scale armor trim along hull
  const goldG = ctx.createLinearGradient(26, 68, 158, 60);
  goldG.addColorStop(0, '#f59e0b');
  goldG.addColorStop(0.5, '#fef08a');
  goldG.addColorStop(1, '#f97316');
  ctx.strokeStyle = goldG;
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(25, 67);
  ctx.quadraticCurveTo(94, 82, 156, 60);
  ctx.stroke();

  // Layered golden feather scallops
  ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1;
  for (const [fx, fy] of [
    [52, 81],
    [72, 84],
    [92, 85],
    [112, 83],
    [130, 78],
  ]) {
    ctx.beginPath();
    ctx.moveTo(fx - 7, fy - 2);
    ctx.quadraticCurveTo(fx, fy + 6, fx + 8, fy - 2);
    ctx.quadraticCurveTo(fx, fy + 1.5, fx - 7, fy - 2);
    ctx.fill();
    ctx.stroke();
  }

  // Majestic Golden Phoenix Neck & Flaming Head at Prow (right)
  const neckG = ctx.createLinearGradient(142, 68, 166, 20);
  neckG.addColorStop(0, '#f59e0b');
  neckG.addColorStop(0.55, '#fde047');
  neckG.addColorStop(1, '#fffbeb');
  ctx.fillStyle = neckG;
  ctx.strokeStyle = '#9a3412';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(140, 72);
  ctx.quadraticCurveTo(156, 56, 152, 34);
  ctx.quadraticCurveTo(150, 22, 161, 22);
  ctx.quadraticCurveTo(169, 23, 175, 29); // sharp golden beak
  ctx.quadraticCurveTo(166, 33, 162, 36);
  ctx.quadraticCurveTo(164, 58, 152, 74);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Flowing flame crown plumes streaming back from phoenix head
  drawPlume(154, 24, 138, 12, 126, 16, 142, 26, '#fde047', '#ef4444');
  drawPlume(156, 28, 142, 22, 134, 28, 146, 33, '#fb923c', '#f43f5e');

  // Luminous ruby-gold phoenix eye
  ctx.fillStyle = '#e11d48';
  ctx.beginPath();
  ctx.arc(161.5, 27.5, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(162, 27, 0.8, 0, Math.PI * 2);
  ctx.fill();

  // Floating celestial embers & star sparks
  drawStar4(ctx, 162, 14, 4.8, '#fef08a', 0.96);
  drawStar4(ctx, 18, 24, 4.5, '#fde047', 0.92);
  drawStar4(ctx, 94, 34, 3.8, '#fffbeb', 0.9);
  drawStar4(ctx, 136, 48, 3.4, '#fda4af', 0.88);
}

function drawBoatById(ctx: Ctx, boatId: CustomBoatId) {
  switch (boatId) {
    case 'boat_coral':
      drawBoatCoral(ctx);
      break;
    case 'boat_lantern':
      drawBoatLantern(ctx);
      break;
    case 'boat_pirate':
      drawBoatPirate(ctx);
      break;
    case 'boat_aurora':
      drawBoatAurora(ctx);
      break;
    case 'boat_phoenix':
      drawBoatPhoenix(ctx);
      break;
    case 'boat_bamboo':
    default:
      drawBoatBamboo(ctx);
      break;
  }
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
  // 8-point crisp star (white so Phaser setTint produces vibrant multicolor fireworks)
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

  // Soft golden candlelight aura
  drawRadialGlow(ctx, cx, 38, 30, 'rgba(253, 224, 71, 0.56)', 'rgba(251, 146, 60, 0)');

  // Kongming lantern paper dome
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

  // Delicate vertical paper-rib lines
  ctx.strokeStyle = 'rgba(154, 52, 18, 0.34)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - 6, 56);
  ctx.quadraticCurveTo(cx - 9, 34, cx - 5, 16);
  ctx.moveTo(cx + 6, 56);
  ctx.quadraticCurveTo(cx + 9, 34, cx + 5, 16);
  ctx.stroke();

  // Open rim & glowing warm inner flame
  ctx.fillStyle = '#7c2d12';
  ctx.beginPath();
  ctx.ellipse(cx, 56, 11.5, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef9c3';
  ctx.beginPath();
  ctx.ellipse(cx, 55.5, 5.2, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tiny warm spark beneath lantern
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

  // Soft celestial aqua-gold aura
  drawRadialGlow(ctx, c, c, 44, 'rgba(56, 189, 248, 0.24)', 'rgba(56, 189, 248, 0)');

  // Outer starlight rune ring
  const ringG = ctx.createLinearGradient(8, 8, size - 8, size - 8);
  ringG.addColorStop(0, '#67e8f9');
  ringG.addColorStop(0.5, '#fde047');
  ringG.addColorStop(1, '#38bdf8');
  ctx.strokeStyle = ringG;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 34, 0, Math.PI * 2);
  ctx.stroke();

  // Inner dashed astral ring
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(c, c, 27, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 4 cardinal glowing star crests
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

  // Mythic golden-violet celestial bloom
  const bg = ctx.createRadialGradient(c, c, 8, c, c, 62);
  bg.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
  bg.addColorStop(0.5, 'rgba(192, 132, 252, 0.24)');
  bg.addColorStop(1, 'rgba(192, 132, 252, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(c, c, 62, 0, Math.PI * 2);
  ctx.fill();

  // 8 ornate Mythic radiant light petals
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

  // Double celestial mandala rings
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

  // 8 glowing crystal star tips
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
    const key = BOAT_TEXTURE_KEYS[boatId];
    if (scene.textures.exists(key)) continue;
    const cv = document.createElement('canvas');
    cv.width = BOAT_W;
    cv.height = BOAT_H;
    const ctx = cv.getContext('2d');
    if (ctx) {
      drawBoatById(ctx, boatId);
      scene.textures.addCanvas(key, cv);
    }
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
