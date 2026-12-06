import Phaser from 'phaser';
import { COSMETICS, RODS } from '../game/config/shops';
import { BOBBERS, type BobberDef } from '../game/config/tackle';
import { drawRod } from '../art/rodArt';
import { fillRoundRect, hdCanvas, linGrad, softCircle, softEllipse, type Ctx } from './textures';

// Trang bị câu cá HD (50 cần câu, 10 phao câu chuyên biệt), cánh thời trang & thú cưng đồng hành

export const ANIM2_KEYS = ['campfire', 'waterfall', ...COSMETICS.filter((c) => c.kind === 'pet').map((c) => c.id)];

const twoFrames = (w: number, h: number) => [
  { name: '0', x: 0, y: 0, w, h },
  { name: '1', x: w, y: 0, w, h },
];

const shadeHex = (hex: string, delta: number) => {
  const n = parseInt(hex.slice(1), 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  const r = clamp((n >> 16) + delta);
  const g = clamp(((n >> 8) & 255) + delta);
  const b = clamp((n & 255) + delta);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
};

const INK = '#5e3a22';
const INK_SOFT = '#7a4f32';

// ---------------------------------------------------------------- Phao câu HD 3× (10 mẫu từ BOBBERS)

function drawBobberShape(c: Ctx, b: BobberDef) {
  const cx = 7;
  const cy = 8.5;

  // Quầng sáng dịu cho các loại phao dạ quang
  if (b.glow) {
    const g = c.createRadialGradient(cx, cy, 0.5, cx, cy, 6.8);
    g.addColorStop(0, `${b.glow}66`);
    g.addColorStop(1, `${b.glow}00`);
    c.fillStyle = g;
    c.fillRect(0, 0, 14, 16);
  }

  // Chân chì gắn dây phía dưới mặt nước
  fillRoundRect(c, cx - 0.8, 12.2, 1.6, 2.8, 0.6, '#8da0b0', '#4f6272', 0.45);
  // Anten báo phao trên đỉnh
  fillRoundRect(c, cx - 0.6, 1.2, 1.2, 3.2, 0.5, b.accent, INK, 0.45);

  switch (b.shape) {
    case 'classic': {
      // Phao tròn đỏ trắng kinh điển
      softCircle(c, cx, cy, 4.4, b.secondary, INK, 0.72);
      c.save();
      c.beginPath();
      c.arc(cx, cy, 4.1, Math.PI, 0);
      c.closePath();
      c.fillStyle = b.primary;
      c.fill();
      c.restore();
      softCircle(c, cx - 1.5, cy - 1.6, 1.15, 'rgba(255,254,248,0.82)');
      break;
    }
    case 'gourd': {
      // Hồ lô tre 2 bầu
      softEllipse(c, cx, cy + 1.5, 3.6, 2.7, b.primary, INK, 0.68);
      softEllipse(c, cx, cy - 1.7, 2.5, 2.1, b.secondary, INK, 0.68);
      fillRoundRect(c, cx - 2.2, cy - 0.5, 4.4, 1.2, 0.5, b.accent);
      softCircle(c, cx - 1.1, cy + 1, 0.95, 'rgba(255,253,242,0.62)');
      break;
    }
    case 'duck': {
      // Vịt vàng dễ thương
      softEllipse(c, cx - 0.4, cy + 1.4, 4.2, 2.6, b.primary, '#8c5c26', 0.68);
      softCircle(c, cx + 1.2, cy - 1.5, 2.6, b.primary, '#8c5c26', 0.68);
      // Mỏ cam & mắt tròn
      softEllipse(c, cx + 3.6, cy - 1.2, 1.6, 0.9, b.secondary, '#9e5026', 0.5);
      softCircle(c, cx + 1.7, cy - 2, 0.65, '#4a2e1b');
      softCircle(c, cx + 1.9, cy - 2.2, 0.22, '#ffffff');
      softCircle(c, cx - 1.2, cy + 1, 1.1, 'rgba(255,255,248,0.62)');
      break;
    }
    case 'lotus': {
      // Đóa hoa sen hồng nhiều cánh
      softEllipse(c, cx, cy + 2.4, 4.8, 1.6, '#6ec462', '#4c7538', 0.58);
      for (const [dx, rot, col] of [
        [-2.5, -0.55, b.primary],
        [2.5, 0.55, b.primary],
        [-1.3, -0.25, b.secondary],
        [1.3, 0.25, b.secondary],
        [0, 0, '#fff3f8'],
      ] as const) {
        c.save();
        c.translate(cx + dx, cy + 0.3);
        c.rotate(rot);
        softEllipse(c, 0, 0, 1.6, 3.1, col, '#9e5464', 0.5);
        c.restore();
      }
      softCircle(c, cx, cy + 0.7, 1.25, b.accent);
      break;
    }
    case 'lantern': {
      // Đèn lồng dạ quang đỏ vàng
      softEllipse(c, cx, cy, 3.8, 4.2, linGrad(c, cx, cy - 4, cx, cy + 4, [[0, b.secondary], [0.55, b.primary], [1, b.accent]]), '#8e4526', 0.7);
      fillRoundRect(c, cx - 2.4, cy - 4.3, 4.8, 1.3, 0.5, '#9e6232');
      fillRoundRect(c, cx - 2.2, cy + 3.1, 4.4, 1.2, 0.5, '#9e6232');
      softEllipse(c, cx, cy, 1.6, 2.4, 'rgba(255,255,234,0.82)');
      break;
    }
    case 'starfish': {
      // Sao biển 5 cánh san hô
      c.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 4.8 : 2.1;
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fillStyle = b.primary;
      c.fill();
      c.strokeStyle = '#a44b5e';
      c.lineWidth = 0.68;
      c.stroke();
      softCircle(c, cx, cy, 1.5, b.secondary, '#447e9e', 0.45);
      softCircle(c, cx - 0.4, cy - 0.4, 0.52, '#ffffff');
      break;
    }
    case 'crystal': {
      // Tinh thể pha lê băng đa diện
      c.beginPath();
      c.moveTo(cx, cy - 4.8);
      c.lineTo(cx + 3.8, cy - 0.4);
      c.lineTo(cx, cy + 4.4);
      c.lineTo(cx - 3.8, cy - 0.4);
      c.closePath();
      c.fillStyle = linGrad(c, cx - 3, cy - 4, cx + 3, cy + 4, [[0, '#ffffff'], [0.45, b.primary], [1, '#4caee0']]);
      c.fill();
      c.strokeStyle = '#4882aa';
      c.lineWidth = 0.7;
      c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.88)';
      c.lineWidth = 0.6;
      c.beginPath();
      c.moveTo(cx, cy - 4.4);
      c.lineTo(cx, cy + 4);
      c.stroke();
      break;
    }
    case 'koi': {
      // Phao cá Koi tài lộc
      softEllipse(c, cx - 0.4, cy + 0.5, 4.3, 2.8, b.secondary, INK, 0.68);
      softEllipse(c, cx + 1.1, cy - 0.2, 2.2, 1.8, b.primary);
      softEllipse(c, cx - 2.1, cy + 0.5, 1.4, 1.3, b.primary);
      c.beginPath();
      c.moveTo(cx - 4.1, cy + 0.5);
      c.lineTo(cx - 6.1, cy - 1.5);
      c.lineTo(cx - 6.1, cy + 2.5);
      c.closePath();
      c.fillStyle = b.accent;
      c.fill();
      softCircle(c, cx + 2.4, cy - 0.2, 0.6, '#4a2e1b');
      break;
    }
    case 'dragon': {
      // Long châu rực lửa với vòng vàng
      softCircle(c, cx, cy, 4.2, linGrad(c, cx - 2, cy - 3, cx + 3, cy + 3, [[0, '#fef08a'], [0.45, b.primary], [1, '#9c3a2c']]), '#6c281c', 0.72);
      c.strokeStyle = b.secondary;
      c.lineWidth = 1.25;
      c.beginPath();
      c.ellipse(cx, cy, 5.2, 2.1, -0.35, 0, Math.PI * 2);
      c.stroke();
      softCircle(c, cx - 1.3, cy - 1.4, 1.2, '#ffffff');
      break;
    }
    case 'galaxy':
    case 'singularity': {
      // Tinh cầu ngân hà / Lỗ đen có vành đai xoay
      c.strokeStyle = b.accent;
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(cx, cy, 5.8, 2.1, -0.38, Math.PI, Math.PI * 2);
      c.stroke();
      softCircle(
        c,
        cx,
        cy,
        3.8,
        b.shape === 'singularity'
          ? '#020617'
          : linGrad(c, cx - 3, cy - 3, cx + 3, cy + 3, [[0, b.secondary], [0.5, b.primary], [1, '#3b3778']]),
        b.shape === 'singularity' ? b.secondary : '#383268',
        0.75,
      );
      c.strokeStyle = b.secondary;
      c.lineWidth = 1.35;
      c.beginPath();
      c.ellipse(cx, cy, 5.8, 2.1, -0.38, 0, Math.PI);
      c.stroke();
      softCircle(c, cx - 1.1, cy - 1.2, 0.9, '#ffffff');
      softCircle(c, cx + 1.5, cy + 1, 0.65, '#fde047');
      break;
    }
    case 'cork': {
      fillRoundRect(c, cx - 3.2, cy - 3.4, 6.4, 7.2, 1.2, b.primary, INK, 0.68);
      fillRoundRect(c, cx - 3.2, cy - 3.4, 6.4, 2.2, 0.8, b.accent);
      break;
    }
    case 'quill': {
      softEllipse(c, cx, cy, 1.9, 5.2, b.primary, INK, 0.65);
      fillRoundRect(c, cx - 1.6, cy - 2.6, 3.2, 1.3, 0.4, b.accent);
      fillRoundRect(c, cx - 1.6, cy + 0.5, 3.2, 1.4, 0.4, b.secondary);
      break;
    }
    case 'leaf': {
      softEllipse(c, cx, cy, 3.2, 4.4, b.primary, '#14532d', 0.68);
      c.strokeStyle = b.secondary;
      c.lineWidth = 0.7;
      c.beginPath();
      c.moveTo(cx, cy - 3.4);
      c.lineTo(cx, cy + 3.4);
      c.stroke();
      break;
    }
    case 'mushroom': {
      fillRoundRect(c, cx - 2, cy, 4, 3.6, 0.8, b.secondary, INK, 0.6);
      c.beginPath();
      c.arc(cx, cy + 0.4, 4.6, Math.PI, 0);
      c.closePath();
      c.fillStyle = b.primary;
      c.fill();
      c.strokeStyle = '#7f1d1d';
      c.lineWidth = 0.65;
      c.stroke();
      softCircle(c, cx - 1.8, cy - 1.6, 0.9, b.accent);
      softCircle(c, cx + 1.5, cy - 2.1, 0.8, b.accent);
      break;
    }
    case 'frog': {
      softEllipse(c, cx, cy + 0.8, 4.4, 3.2, b.primary, '#14532d', 0.68);
      softCircle(c, cx - 2.2, cy - 2.2, 1.6, b.primary, '#14532d', 0.55);
      softCircle(c, cx + 2.2, cy - 2.2, 1.6, b.primary, '#14532d', 0.55);
      softCircle(c, cx - 2.2, cy - 2.3, 0.7, '#0f172a');
      softCircle(c, cx + 2.2, cy - 2.3, 0.7, '#0f172a');
      break;
    }
    case 'shell':
    case 'pearl': {
      softEllipse(c, cx, cy + 0.5, 4.4, 3.6, b.secondary, '#0c4a6e', 0.68);
      softCircle(c, cx, cy + 0.2, 2.3, b.primary, '#ffffff', 0.5);
      softCircle(c, cx - 0.7, cy - 0.6, 0.8, '#ffffff');
      break;
    }
    case 'bell': {
      c.beginPath();
      c.moveTo(cx, cy - 4.2);
      c.quadraticCurveTo(cx + 4, cy - 2.5, cx + 4.4, cy + 2.8);
      c.lineTo(cx - 4.4, cy + 2.8);
      c.quadraticCurveTo(cx - 4, cy - 2.5, cx, cy - 4.2);
      c.closePath();
      c.fillStyle = b.primary;
      c.fill();
      c.strokeStyle = '#334155';
      c.lineWidth = 0.68;
      c.stroke();
      fillRoundRect(c, cx - 3.6, cy + 1.6, 7.2, 1.2, 0.4, b.accent);
      softCircle(c, cx, cy + 3.6, 1.1, b.secondary);
      break;
    }
    case 'jelly': {
      c.beginPath();
      c.arc(cx, cy + 0.5, 4.2, Math.PI, 0);
      c.closePath();
      c.fillStyle = b.primary;
      c.fill();
      c.strokeStyle = '#ffffff';
      c.lineWidth = 0.6;
      c.stroke();
      c.strokeStyle = b.secondary;
      c.lineWidth = 0.75;
      for (const dx of [-2.4, -0.8, 0.8, 2.4]) {
        c.beginPath();
        c.moveTo(cx + dx, cy + 0.8);
        c.lineTo(cx + dx * 0.9, cy + 4.4);
        c.stroke();
      }
      break;
    }
    case 'moon': {
      softCircle(c, cx, cy, 4.1, b.primary, '#312e81', 0.65);
      softCircle(c, cx + 1.8, cy - 0.6, 3.1, '#1e1b4b');
      softCircle(c, cx + 2.4, cy - 1.2, 0.9, b.accent);
      break;
    }
    case 'crown': {
      c.beginPath();
      c.moveTo(cx - 4.5, cy + 3);
      c.lineTo(cx - 4, cy - 2.5);
      c.lineTo(cx - 1.5, cy);
      c.lineTo(cx, cy - 4.2);
      c.lineTo(cx + 1.5, cy);
      c.lineTo(cx + 4, cy - 2.5);
      c.lineTo(cx + 4.5, cy + 3);
      c.closePath();
      c.fillStyle = b.primary;
      c.fill();
      c.strokeStyle = '#78350f';
      c.lineWidth = 0.68;
      c.stroke();
      softCircle(c, cx, cy + 1, 1.1, b.accent);
      break;
    }
    case 'thunder':
    case 'magma':
    case 'trident':
    case 'valkyrie':
    case 'genesis':
    case 'chronos': {
      softCircle(c, cx, cy, 4.2, b.primary, b.secondary, 0.85);
      softCircle(c, cx, cy, 2.2, b.secondary);
      softCircle(c, cx - 1, cy - 1.2, 1, b.accent);
      break;
    }
  }
}

function drawFishingGear(scene: Phaser.Scene) {
  // Cần câu cầm tay HD 3× (dùng drawRodHiRes mượt mà khớp hoàn hảo với Chibi & thuyền HD)
  for (const r of RODS) {
    hdCanvas(scene, `rodtex_${r.id}`, 24, 24, 3, (c) => {
      c.scale(1 / 3, 1 / 3);
      drawRod(c, r.id, 72, false);
    });
  }

  // Tất cả 10 phao câu HD 3× từ BOBBERS
  for (const b of BOBBERS) {
    hdCanvas(scene, `bobber_${b.id}`, 14, 16, 3, (c) => drawBobberShape(c, b));
  }
  // Fallback 'bobber' (phao cổ điển)
  hdCanvas(scene, 'bobber', 14, 16, 3, (c) => drawBobberShape(c, BOBBERS[0]));

  // Vòng sóng nước Ghibli dịu nhẹ
  hdCanvas(scene, 'ripple', 22, 11, 2, (c) => {
    c.strokeStyle = 'rgba(244,253,255,0.88)';
    c.lineWidth = 1.2;
    c.beginPath();
    c.ellipse(11, 5.5, 9.2, 3.8, 0, 0, Math.PI * 2);
    c.stroke();
    c.strokeStyle = 'rgba(196,242,255,0.48)';
    c.lineWidth = 0.75;
    c.beginPath();
    c.ellipse(11, 5.5, 6.2, 2.3, 0, 0, Math.PI * 2);
    c.stroke();
  });
}

// ---------------------------------------------------------------- Cánh thời trang & Thú cưng HD (2×)

function drawCosmetics(scene: Phaser.Scene) {
  type WingShape = 'feather' | 'membrane' | 'fairy';
  const wing = (key: string, a: string | string[], b: string, edge: string, shape: WingShape = 'feather') =>
    hdCanvas(scene, key, 30, 20, 2, (c) => {
      const mainA = Array.isArray(a) ? a[0] : a;
      for (const side of [-1, 1]) {
        c.save();
        c.translate(15, 10);
        c.scale(side, 1);
        if (shape === 'fairy') {
          softEllipse(c, 7.5, -3, 6.2, 4.6, linGrad(c, 2, -8, 13, 2, [[0, mainA], [1, b]]), edge, 0.85);
          softEllipse(c, 5.5, 3.6, 4.2, 3.2, b, edge, 0.75);
          softCircle(c, 8.8, -4.2, 1.1, 'rgba(255,255,255,0.8)');
        } else if (shape === 'membrane') {
          c.beginPath();
          c.moveTo(1.5, -1);
          c.quadraticCurveTo(8, -9, 13.5, -5.5);
          c.quadraticCurveTo(11, 0, 12.5, 4);
          c.quadraticCurveTo(8.5, 2.5, 6.5, 5.5);
          c.quadraticCurveTo(4, 2, 1.5, 3);
          c.closePath();
          c.fillStyle = linGrad(c, 1, -8, 13, 5, [[0, mainA], [1, b]]);
          c.fill();
          c.strokeStyle = edge;
          c.lineWidth = 0.9;
          c.stroke();
        } else {
          // Cánh lông vũ nhiều tầng mềm mại
          const cols = Array.isArray(a) ? a : [mainA, b, mainA];
          for (let i = 0; i < 4; i++) {
            const col = cols[i % cols.length];
            c.save();
            c.rotate(-0.42 + i * 0.25);
            softEllipse(c, 7.5 - i * 0.7, -1 + i * 1.1, 6.4 - i * 0.7, 2.4, col, edge, 0.7);
            c.restore();
          }
        }
        c.restore();
      }
    });

  wing('wings_leaf', '#6fbf4a', '#b6f082', '#2f6e2a');
  wing('wings_butterfly', '#f472b6', '#93c5fd', '#7e22ce', 'fairy');
  wing('wings_dragonfly', '#cfefff', '#ffffff', '#60a5fa', 'fairy');
  wing('wings_angel', '#ffffff', '#e2e8f0', '#94a3b8');
  wing('wings_bat', '#4c2e60', '#704a8a', '#241432', 'membrane');
  wing('wings_moth', '#6366f1', '#c4b5fd', '#312e81', 'fairy');
  wing('wings_frost', '#bae6fd', '#ffffff', '#38bdf8');
  wing('wings_sakura', '#f9a8d4', '#fff0f6', '#be185d', 'fairy');
  wing('wings_seraph', '#fef3c7', '#ffffff', '#eab308');
  wing('wings_thunder', '#fde047', '#38bdf8', '#1d4ed8');
  wing('wings_phoenix', '#fb923c', '#ef4444', '#fef08a');
  wing('wings_dragon', '#dc2626', '#7f1d1d', '#facc15', 'membrane');
  wing('wings_demon', '#881337', '#e11d48', '#1f0810', 'membrane');
  wing('wings_void', '#3b0764', '#c084fc', '#0f051d', 'fairy');
  wing('wings_rainbow', ['#ef4444', '#f59e0b', '#22c55e', '#38bdf8', '#a855f7'], '#ffffff', '#facc15');
  wing('wings_sunburst', '#fb923c', '#fef08a', '#e11d48');
  wing('wings_galaxy_ribbon', '#6366f1', '#67e8f9', '#e879f9', 'fairy');
  wing('wings_leviathan_crest', '#0ea5e9', '#a5f3fc', '#1e3a8a', 'fairy');
  wing('wings_phoenix_crown', '#f97316', '#fef08a', '#be123c');
  wing('wings_celestial_seraph', '#fef9c3', '#67e8f9', '#eab308');

  // Thú cưng đồng hành 14×14 HD (2 khung nhảy nhót)
  const pet = (key: string, draw: (c: Ctx, ox: number, f: number) => void) =>
    hdCanvas(
      scene,
      key,
      28,
      14,
      2,
      (c) => {
        for (const f of [0, 1]) draw(c, f * 14, f);
      },
      twoFrames(14, 14),
    );

  const bird = (key: string, body: string, beak: string, belly?: string, crest?: string) =>
    pet(key, (c, ox, f) => {
      const bob = f ? -0.9 : 0;
      softEllipse(c, ox + 7, 8.2 + bob, 4.4, 3.8, body, INK, 0.72);
      if (belly) softEllipse(c, ox + 7.4, 9 + bob, 2.6, 2.4, belly);
      if (crest) softEllipse(c, ox + 6.8, 3.8 + bob, 2.2, 1.4, crest, '#9c4e28', 0.5);
      // Mỏ & mắt tròn ấm áp
      c.beginPath();
      c.moveTo(ox + 10.6, 6.8 + bob);
      c.lineTo(ox + 13, 7.6 + bob);
      c.lineTo(ox + 10.6, 8.6 + bob);
      c.closePath();
      c.fillStyle = beak;
      c.fill();
      softCircle(c, ox + 9, 6.5 + bob, 0.85, '#4a2e1b');
      softCircle(c, ox + 9.2, 6.2 + bob, 0.3, '#ffffff');
      c.strokeStyle = beak;
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(ox + 5.6, 11.8);
      c.lineTo(ox + 5.6, 13.2 - f * 0.5);
      c.moveTo(ox + 8.4, 11.8);
      c.lineTo(ox + 8.4, 12.7 + f * 0.5);
      c.stroke();
    });

  const cat = (key: string, body: string, stripe: string, eye = '#4a2e1b', paw?: string) =>
    pet(key, (c, ox, f) => {
      c.strokeStyle = body;
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(ox + 2.8, 8.4);
      c.quadraticCurveTo(ox + 0.8, 5 + f, ox + 2.4, 3.6 + f);
      c.stroke();
      softEllipse(c, ox + 6.2, 9.2, 4, 2.9, body, INK, 0.68);
      fillRoundRect(c, ox + 4.4, 7.6, 3.4, 1.3, 0.6, stripe);
      softCircle(c, ox + 9.8, 5.8, 3, body, INK, 0.68);
      c.beginPath();
      c.moveTo(ox + 7.4, 4);
      c.lineTo(ox + 8.2, 1.6);
      c.lineTo(ox + 9.4, 3.6);
      c.moveTo(ox + 10.4, 3.6);
      c.lineTo(ox + 11.8, 1.6);
      c.lineTo(ox + 12.2, 4.2);
      c.fillStyle = body;
      c.fill();
      softCircle(c, ox + 10.5, 5.5, 0.75, eye);
      softCircle(c, ox + 10.7, 5.3, 0.25, '#ffffff');
      if (paw) softCircle(c, ox + 11.8, 8.5 - f * 1.4, 1.3, paw, '#9e6232', 0.5);
      fillRoundRect(c, ox + 3.8, 11, 1.5, 2.2 - f * 0.6, 0.6, shadeHex(body, -28));
      fillRoundRect(c, ox + 7.8, 11, 1.5, 1.6 + f * 0.6, 0.6, shadeHex(body, -28));
    });

  const dog = (key: string, body: string, ear: string, horn?: string) =>
    pet(key, (c, ox, f) => {
      softEllipse(c, ox + 2, 7 - f * 0.8, 1.6, 1, body);
      softEllipse(c, ox + 6.2, 9.2, 4.2, 2.9, body, INK, 0.68);
      softCircle(c, ox + 9.8, 6, 3.1, body, INK, 0.68);
      softEllipse(c, ox + 8, 6.2, 1.2, 2.4, ear, INK, 0.5);
      if (horn) {
        c.beginPath();
        c.moveTo(ox + 10.2, 3.2);
        c.lineTo(ox + 11.6, 0.6);
        c.lineTo(ox + 11.8, 3.5);
        c.closePath();
        c.fillStyle = horn;
        c.fill();
      }
      softCircle(c, ox + 10.8, 5.4, 0.7, '#4a2e1b');
      softCircle(c, ox + 12.4, 6.8, 0.72, '#4a2e1b');
      fillRoundRect(c, ox + 3.8, 11, 1.5, 2.2 - f * 0.6, 0.6, ear);
      fillRoundRect(c, ox + 8, 11, 1.5, 1.6 + f * 0.6, 0.6, ear);
    });

  const bunny = (key: string, body: string, inner: string) =>
    pet(key, (c, ox, f) => {
      const hop = f ? -1 : 0;
      softCircle(c, ox + 2.4, 9.5 + hop, 1.6, '#fffdf8', '#9c8574', 0.45);
      softEllipse(c, ox + 6.4, 9.8 + hop, 4, 3, body, INK_SOFT, 0.68);
      softCircle(c, ox + 9.6, 6.8 + hop, 2.7, body, INK_SOFT, 0.68);
      softEllipse(c, ox + 8.4, 2.8 + hop, 1, 2.8, body, INK_SOFT, 0.55);
      softEllipse(c, ox + 10.4, 2.8 + hop, 1, 2.8, body, INK_SOFT, 0.55);
      softEllipse(c, ox + 8.4, 3 + hop, 0.5, 1.8, inner);
      softCircle(c, ox + 10.6, 6.5 + hop, 0.7, '#4a2e1b');
      softCircle(c, ox + 11.8, 7.5 + hop, 0.6, inner);
    });

  const slime = (key: string, body: string, hi: string) =>
    pet(key, (c, ox, f) => {
      softEllipse(c, ox + 7, 9.4 + f * 0.6, 5.2 + f * 0.5, 4 - f * 0.6, body, shadeHex(body, -58), 0.72);
      softEllipse(c, ox + 5.2, 7.6 + f * 0.5, 1.8, 0.9, hi);
      softCircle(c, ox + 5.4, 9.6 + f * 0.4, 0.72, '#4a2e1b');
      softCircle(c, ox + 8.8, 9.6 + f * 0.4, 0.72, '#4a2e1b');
    });

  const fox = (key: string, body: string, tip: string, tails = 1) =>
    pet(key, (c, ox, f) => {
      for (let t = 0; t < tails; t++) {
        const ty = 6.2 + f * 0.6 + (t - (tails - 1) / 2) * 2.1;
        softEllipse(c, ox + 2.2, ty, 2.6, 1.5, body, INK, 0.55);
        softCircle(c, ox + 0.8, ty, 1, tip);
      }
      softEllipse(c, ox + 6.4, 9.2, 3.8, 2.6, body, INK, 0.68);
      softCircle(c, ox + 9.8, 5.8, 2.8, body, INK, 0.68);
      softEllipse(c, ox + 11.4, 6.8, 1.4, 0.9, tip);
      softCircle(c, ox + 10.2, 5.4, 0.7, '#4a2e1b');
      fillRoundRect(c, ox + 4.2, 11, 1.4, 2.2 - f * 0.5, 0.5, shadeHex(body, -40));
      fillRoundRect(c, ox + 7.8, 11, 1.4, 1.7 + f * 0.5, 0.5, shadeHex(body, -40));
    });

  const dragon = (key: string, body: string, wingC: string, eye: string, horn = '#fef3c7') =>
    pet(key, (c, ox, f) => {
      softEllipse(c, ox + 5.2, 5.2 - f * 1.1, 2.8, 2, wingC, '#4c3258', 0.6);
      softEllipse(c, ox + 6.2, 9, 4, 2.8, body, '#4c3258', 0.68);
      softCircle(c, ox + 9.8, 5.8, 2.8, body, '#4c3258', 0.68);
      c.beginPath();
      c.moveTo(ox + 8.6, 3.2);
      c.lineTo(ox + 7.4, 1.2);
      c.lineTo(ox + 9.6, 3);
      c.fillStyle = horn;
      c.fill();
      softCircle(c, ox + 10.4, 5.4, 0.8, eye);
      fillRoundRect(c, ox + 4.2, 11, 1.4, 2.1 - f * 0.5, 0.5, shadeHex(body, -36));
      fillRoundRect(c, ox + 7.8, 11, 1.4, 1.6 + f * 0.5, 0.5, shadeHex(body, -36));
    });

  bird('pet_chick', '#fde047', '#f97316');
  bird('pet_duck', '#f8fafc', '#f59e0b');
  bird('pet_penguin', '#272c3f', '#f59e0b', '#f8fafc');
  bird('pet_phoenix', '#ef4444', '#fde047', '#f97316', '#facc15');
  cat('pet_cat', '#f59e0b', '#b45309');
  cat('pet_cat_black', '#27272f', '#18181f', '#fde047');
  cat('pet_cat_lucky', '#fef3c7', '#f59e0b', '#1e1b18', '#fef3c7');
  dog('pet_dog', '#d49a62', '#8a5224');
  dog('pet_husky', '#94a3b8', '#334155');
  dog('pet_unicorn', '#faf5ff', '#f472b6', '#facc15');
  bunny('pet_bunny', '#fafaf9', '#f9a8d4');
  slime('pet_slime', '#f472b6', '#fce7f3');
  slime('pet_slime_green', '#4ade80', '#dcfce7');
  slime('pet_slime_crystal', '#67e8f9', '#ffffff');
  fox('pet_fox', '#ea580c', '#fff7ed');
  fox('pet_fox_snow', '#f1f5f9', '#7dd3fc');
  fox('pet_kitsune', '#facc15', '#ffffff', 3);
  dragon('pet_dragon', '#9333ea', '#c084fc', '#fde047');
  dragon('pet_dragon_dark', '#2e1f38', '#dc2626', '#ff4d4d', '#ef4444');
  bird('pet_solar_phoenix', '#fb7185', '#fde047', '#fffbeb', '#f97316');
  slime('pet_nebula_jelly', '#6366f1', '#67e8f9');
  dragon('pet_celestial_dragon', '#10b981', '#fde047', '#d1fae5', '#34d399');
}

export function drawWorld2(scene: Phaser.Scene) {
  drawFishingGear(scene);
  drawCosmetics(scene);
}
