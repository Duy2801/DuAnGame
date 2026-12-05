import { FISH_MUTATIONS, MAP_DISPLAY_NAME } from '../config/events';
import { FISHING_ZONES, ZONE_BY_ID } from '../config/fishingZones';
import { fitsGender } from '../config/shops';
import type {
  FishingMapId,
  GameState,
  PlayableChibiId,
  TrophyMoment,
  TrophyMomentKind,
  TrophyMomentLookSnapshot,
} from '../types';
import { fmt } from '../utils';
import { resolveProfileChibiId } from './player';

export const MAX_PINNED_MOMENTS = 3;
export const MAX_UNPINNED_MOMENTS = 60;

export function ensureMemories(g: GameState): TrophyMoment[] {
  if (!Array.isArray(g.memories)) g.memories = [];
  return g.memories;
}

export function createLookSnapshot(g: GameState): TrophyMomentLookSnapshot {
  const p = g.profile;
  const c = g.cosmetics;
  const gender: 'm' | 'f' = p.gender === 'f' ? 'f' : 'm';
  const fit = (id: string | null | undefined) => (fitsGender(id, gender) ? (id ?? null) : null);
  return {
    gender,
    hair: p.hair ?? 0,
    hairStyle: p.hairStyle || 'short',
    skin: p.skin ?? 1,
    eyes: p.eyes ?? 0,
    eyeStyle: p.eyeStyle || 'sparkle',
    cloth: p.cloth ?? 0,
    rodId: g.fishingGear?.rod || 'rod_bamboo',
    cosmetics: {
      hat: fit(c.hat),
      top: fit(c.top),
      bottom: fit(c.bottom),
      shoes: fit(c.shoes),
      neck: fit(c.neck),
      ear: fit(c.ear),
      face: fit(c.face),
      back: fit(c.back ?? null),
      wings: fit(c.wings),
      pet: fit(c.pet),
    },
  };
}

function genMomentId(now: number): string {
  return `mom_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Giữ nguyên toàn bộ khoảnh khắc đã ghim và giới hạn tối đa `MAX_UNPINNED_MOMENTS` khoảnh khắc chưa ghim */
function trimUnpinnedMoments(list: TrophyMoment[]) {
  let unpinnedCount = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i].pinned) continue;
    unpinnedCount++;
    if (unpinnedCount > MAX_UNPINNED_MOMENTS) {
      list.splice(i, 1);
      i--;
    }
  }
}

export type RecordTrophyMomentInput = Omit<TrophyMoment, 'id' | 'createdAt' | 'chibiId' | 'lookSnapshot'> & {
  createdAt?: number;
  chibiId?: PlayableChibiId;
  lookSnapshot?: TrophyMomentLookSnapshot;
};

/** Lưu 1 khoảnh khắc mới vào Album `g.memories` (tự động gắn `chibiId` khóa cố định & ảnh chụp trang phục) */
export function recordTrophyMoment(g: GameState, input: RecordTrophyMomentInput): TrophyMoment {
  const list = ensureMemories(g);
  const createdAt = input.createdAt ?? Date.now();
  const moment: TrophyMoment = {
    ...input,
    id: genMomentId(createdAt),
    createdAt,
    chibiId: input.chibiId ?? resolveProfileChibiId(g.profile),
    lookSnapshot: input.lookSnapshot ?? createLookSnapshot(g),
    pinned: Boolean(input.pinned),
  };
  list.unshift(moment);
  trimUnpinnedMoments(list);
  return moment;
}

/** Chụp nhanh 1 tấm ảnh kỷ niệm hiện tại của nhân vật tại vùng câu đang đứng */
export function captureSnapshotMoment(
  g: GameState,
  opts: { zoneId?: number; mapId?: FishingMapId; now?: number; note?: string; title?: string } = {},
): TrophyMoment {
  const now = opts.now ?? Date.now();
  const zone = (opts.zoneId ? ZONE_BY_ID[opts.zoneId] : undefined) ?? FISHING_ZONES[0];
  const mapId: FishingMapId = opts.mapId ?? zone.mapId;
  const mapName = MAP_DISPLAY_NAME[mapId] ?? 'Vịnh Thanh Bình';
  const playerName = g.profile.name || 'Cần Thủ';
  return recordTrophyMoment(g, {
    kind: 'snapshot',
    createdAt: now,
    zoneId: zone.id,
    zoneName: zone.name,
    mapId,
    mapName,
    title: opts.title?.trim() || `Kỷ niệm tại ${zone.name}`,
    caption: `${playerName} ghé thăm ${zone.name} · ${mapName}`,
    note: opts.note?.trim().slice(0, 120) || undefined,
  });
}

/** Lưu ảnh chụp trực tiếp từ Live Photo Mode (Phaser WebGL/Canvas snapshot) vào Album `g.memories` */
export function capturePhotoModeMoment(
  g: GameState,
  opts: {
    photoDataUrl: string;
    zoneId?: number;
    mapId?: FishingMapId;
    title?: string;
    caption?: string;
    note?: string;
    filter?: string;
    now?: number;
  },
): TrophyMoment {
  const now = opts.now ?? Date.now();
  const zone = (opts.zoneId ? ZONE_BY_ID[opts.zoneId] : undefined) ?? FISHING_ZONES[0];
  const mapId: FishingMapId = opts.mapId ?? zone.mapId;
  const mapName = MAP_DISPLAY_NAME[mapId] ?? 'Vịnh Thanh Bình';
  const playerName = g.profile.name || 'Cần Thủ';
  const customNote = opts.note?.trim().slice(0, 120) || opts.caption?.trim().slice(0, 120) || undefined;
  return recordTrophyMoment(g, {
    kind: 'snapshot',
    createdAt: now,
    zoneId: zone.id,
    zoneName: zone.name,
    mapId,
    mapName,
    title: opts.title?.trim() || `Ảnh Chụp tại ${zone.name}`,
    caption: opts.caption?.trim() || `${playerName} chụp kỷ niệm trực tiếp tại ${zone.name} · ${mapName}`,
    note: customNote,
    photoDataUrl: opts.photoDataUrl,
    photoFilter: opts.filter,
  });
}

/** Ghim / bỏ ghim khoảnh khắc lên Hồ Sơ Cần Thủ (tối đa 3 khoảnh khắc) */
export function togglePinMoment(
  g: GameState,
  momentId: string,
): { ok: boolean; pinned: boolean; reason?: string } {
  const list = ensureMemories(g);
  const target = list.find((m) => m.id === momentId);
  if (!target) return { ok: false, pinned: false, reason: 'Không tìm thấy khoảnh khắc này' };
  if (target.pinned) {
    target.pinned = false;
    return { ok: true, pinned: false };
  }
  const pinnedCount = list.filter((m) => m.pinned).length;
  if (pinnedCount >= MAX_PINNED_MOMENTS) {
    return {
      ok: false,
      pinned: false,
      reason: `Chỉ có thể ghim tối đa ${MAX_PINNED_MOMENTS} khoảnh khắc lên Hồ Sơ!`,
    };
  }
  target.pinned = true;
  return { ok: true, pinned: true };
}

/** Cập nhật ghi chú lưu niệm cá nhân (tối đa 120 ký tự) */
export function updateMomentNote(g: GameState, momentId: string, note: string): boolean {
  const list = ensureMemories(g);
  const target = list.find((m) => m.id === momentId);
  if (!target) return false;
  const clean = note.trim().replace(/\s+/g, ' ').slice(0, 120);
  target.note = clean || undefined;
  return true;
}

/** Xóa 1 khoảnh khắc khỏi Album */
export function deleteMoment(g: GameState, momentId: string): boolean {
  const list = ensureMemories(g);
  const idx = list.findIndex((m) => m.id === momentId);
  if (idx === -1) return false;
  list.splice(idx, 1);
  return true;
}

/** Lấy danh sách tối đa 3 khoảnh khắc đã ghim (sắp xếp mới nhất trước) */
export function getPinnedMoments(g: GameState): TrophyMoment[] {
  const list = g.memories;
  if (!Array.isArray(list)) return [];
  return list.filter((m) => m.pinned).slice(0, MAX_PINNED_MOMENTS);
}

// =========================================================================
// 🖼️ XUẤT BƯU THIẾP LƯU NIỆM PNG ĐỘ PHÂN GIẢI CAO (960×600 POLAROID / GOLD)
// =========================================================================

export interface PostcardRenderOpts {
  playerName?: string;
  activeTitle?: string | null;
  portraitCanvas?: HTMLCanvasElement | HTMLImageElement | null;
}

interface WorldPalette {
  sky: [string, string, string];
  water: [string, string];
  glow: string;
  accent: string;
  frame: [string, string];
  stars: boolean;
  sunOrb?: { x: number; y: number; r: number; color: string; core: string };
}

const WORLD_POSTCARD_PALETTES: Record<FishingMapId, WorldPalette> = {
  lake: {
    sky: ['#0c4a6e', '#0284c7', '#7dd3fc'],
    water: ['#0369a1', '#0d9488'],
    glow: 'rgba(125, 211, 252, 0.35)',
    accent: '#34d399',
    frame: ['#f59e0b', '#fef08a'],
    stars: false,
    sunOrb: { x: 760, y: 120, r: 58, color: 'rgba(254, 240, 138, 0.35)', core: '#fef9c3' },
  },
  coral_island: {
    sky: ['#164e63', '#0e7490', '#fb923c'],
    water: ['#0f766e', '#14b8a6'],
    glow: 'rgba(45, 212, 191, 0.35)',
    accent: '#2dd4bf',
    frame: ['#fb923c', '#fde68a'],
    stars: false,
    sunOrb: { x: 735, y: 155, r: 66, color: 'rgba(251, 146, 60, 0.4)', core: '#ffedd5' },
  },
  lantern_town: {
    sky: ['#1e1b4b', '#4c1d95', '#be185d'],
    water: ['#312e81', '#831843'],
    glow: 'rgba(251, 191, 36, 0.38)',
    accent: '#fbbf24',
    frame: ['#f59e0b', '#fb7185'],
    stars: true,
    sunOrb: { x: 765, y: 112, r: 48, color: 'rgba(254, 243, 199, 0.32)', core: '#fef3c7' },
  },
  aurora_fjord: {
    sky: ['#020617', '#0f172a', '#134e4a'],
    water: ['#0c4a6e', '#1e1b4b'],
    glow: 'rgba(52, 211, 153, 0.35)',
    accent: '#34d399',
    frame: ['#38bdf8', '#34d399'],
    stars: true,
  },
  sunset_mirage: {
    sky: ['#431407', '#c2410c', '#f472b6'],
    water: ['#9a3412', '#f59e0b'],
    glow: 'rgba(251, 191, 36, 0.48)',
    accent: '#fb923c',
    frame: ['#fbbf24', '#f472b6'],
    stars: false,
    sunOrb: { x: 480, y: 215, r: 96, color: 'rgba(253, 224, 71, 0.45)', core: '#fff7ed' },
  },
  starfall_abyss: {
    sky: ['#050214', '#1e1b4b', '#4c1d95'],
    water: ['#0f172a', '#0e7490'],
    glow: 'rgba(34, 211, 238, 0.42)',
    accent: '#a78bfa',
    frame: ['#a78bfa', '#22d3ee'],
    stars: true,
  },
};

const KIND_RIBBON: Record<TrophyMomentKind, { label: string; bg: string; fg: string }> = {
  mythic: { label: '👑 THẦN THOẠI', bg: '#be123c', fg: '#fff1f2' },
  legendary: { label: '🌟 HUYỀN THOẠI', bg: '#b45309', fg: '#fef9c3' },
  mutation: { label: '✨ CÁ ĐỘT BIẾN', bg: '#6d28d9', fg: '#f5f3ff' },
  record: { label: '📏 KỶ LỤC MỚI', bg: '#0369a1', fg: '#e0f2fe' },
  first_epic: { label: '💎 SỬ THI ĐẦU TIÊN', bg: '#7e22ce', fg: '#faf5ff' },
  derby: { label: '🏆 GIẢI ĐẤU GIỜ', bg: '#047857', fg: '#ecfdf5' },
  title: { label: '🏷️ DANH HIỆU MỚI', bg: '#4338ca', fg: '#eef2ff' },
  snapshot: { label: '📸 KỶ NIỆM HỒ CÂU', bg: '#0f766e', fg: '#f0fdfa' },
};

function drawRoundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function loadOptionalImage(src: string): Promise<HTMLImageElement | null> {
  if (typeof Image === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 1500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function formatDateVi(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  return `${hh}:${mm} · ${dd}/${mo}/${d.getFullYear()}`;
}

function drawStylizedFishSilhouette(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  primary: string,
  secondary: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const grad = ctx.createLinearGradient(-72, -30, 72, 30);
  grad.addColorStop(0, secondary);
  grad.addColorStop(0.55, primary);
  grad.addColorStop(1, '#ffffff');

  // Tail fin
  ctx.fillStyle = secondary;
  ctx.beginPath();
  ctx.moveTo(-52, 0);
  ctx.quadraticCurveTo(-82, -32, -96, -24);
  ctx.quadraticCurveTo(-76, 0, -96, 24);
  ctx.quadraticCurveTo(-82, 32, -52, 0);
  ctx.closePath();
  ctx.fill();

  // Dorsal fin
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.moveTo(-24, -22);
  ctx.quadraticCurveTo(0, -52, 32, -20);
  ctx.closePath();
  ctx.fill();

  // Body
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(74, 0);
  ctx.quadraticCurveTo(38, -36, -16, -26);
  ctx.quadraticCurveTo(-48, -18, -58, 0);
  ctx.quadraticCurveTo(-48, 18, -16, 26);
  ctx.quadraticCurveTo(38, 36, 74, 0);
  ctx.closePath();
  ctx.fill();

  // Eye
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(46, -6, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(47.8, -7.8, 1.9, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function seededNoise(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/**
 * Vẽ Bưu Thiếp Lưu Niệm Polaroid / Khung Vàng độ phân giải cao `960×600` (an toàn không taint canvas).
 * Dải chân Polaroid màu kem tương phản cao đảm bảo chữ luôn sắc nét trên cả nền Hoàng Hôn sáng lẫn nền Tinh Vân tối.
 */
export async function renderMomentPostcardCanvas(
  moment: TrophyMoment,
  opts: PostcardRenderOpts = {},
): Promise<HTMLCanvasElement> {
  const W = 960;
  const H = 600;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const pal = WORLD_POSTCARD_PALETTES[moment.mapId] ?? WORLD_POSTCARD_PALETTES.lake;
  const mut = moment.mutation ? FISH_MUTATIONS[moment.mutation] : null;
  const rng = seededNoise(moment.createdAt ^ moment.zoneId * 997);

  // 1. Khung viền ngoài Polaroid sang trọng + ánh kim
  const outerGrad = ctx.createLinearGradient(0, 0, W, H);
  outerGrad.addColorStop(0, '#0f172a');
  outerGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = outerGrad;
  ctx.fillRect(0, 0, W, H);

  // Giấy Polaroid kem ấm
  const pad = 18;
  drawRoundRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 24);
  ctx.fillStyle = '#fffdf7';
  ctx.fill();

  // Viền ánh kim / màu đột biến bọc ngoài Polaroid
  const frameGrad = ctx.createLinearGradient(pad, pad, W - pad, H - pad);
  frameGrad.addColorStop(0, mut ? mut.color : pal.frame[0]);
  frameGrad.addColorStop(1, mut ? mut.glow : pal.frame[1]);
  ctx.lineWidth = 4;
  ctx.strokeStyle = frameGrad;
  ctx.stroke();

  // 2. Khung ảnh phong cảnh trên (924×388 bên trong Polaroid)
  const artX = 36;
  const artY = 36;
  const artW = W - 72;
  const artH = 368;
  const horizonY = artY + artH * 0.62;

  ctx.save();
  drawRoundRect(ctx, artX, artY, artW, artH, 16);
  ctx.clip();

  const livePhotoImg = moment.photoDataUrl ? await loadOptionalImage(moment.photoDataUrl) : null;

  if (livePhotoImg) {
    // Vẽ ảnh chụp thật từ Live Phaser Photo Mode phủ kín (object-fit: cover) khung trên Polaroid!
    const imgRatio = livePhotoImg.naturalWidth / Math.max(1, livePhotoImg.naturalHeight);
    const boxRatio = artW / artH;
    let sx = 0;
    let sy = 0;
    let sw = livePhotoImg.naturalWidth;
    let sh = livePhotoImg.naturalHeight;
    if (imgRatio > boxRatio) {
      sw = livePhotoImg.naturalHeight * boxRatio;
      sx = (livePhotoImg.naturalWidth - sw) / 2;
    } else {
      sh = livePhotoImg.naturalWidth / boxRatio;
      sy = (livePhotoImg.naturalHeight - sh) / 2;
    }
    ctx.drawImage(livePhotoImg, sx, sy, sw, sh, artX, artY, artW, artH);

    // Vignette mảnh trên/dưới để badge địa điểm & watermark đọc rõ tuyệt đối
    const photoVig = ctx.createLinearGradient(artX, artY, artX, artY + artH);
    photoVig.addColorStop(0, 'rgba(2, 6, 23, 0.36)');
    photoVig.addColorStop(0.24, 'rgba(2, 6, 23, 0)');
    photoVig.addColorStop(0.76, 'rgba(2, 6, 23, 0)');
    photoVig.addColorStop(1, 'rgba(2, 6, 23, 0.42)');
    ctx.fillStyle = photoVig;
    ctx.fillRect(artX, artY, artW, artH);
  } else {
    // Bầu trời
    const skyGrad = ctx.createLinearGradient(artX, artY, artX, horizonY);
    skyGrad.addColorStop(0, pal.sky[0]);
    skyGrad.addColorStop(0.55, pal.sky[1]);
    skyGrad.addColorStop(1, pal.sky[2]);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(artX, artY, artW, horizonY - artY + 2);

    // Mặt nước
    const waterGrad = ctx.createLinearGradient(artX, horizonY, artX, artY + artH);
    waterGrad.addColorStop(0, pal.water[0]);
    waterGrad.addColorStop(1, pal.water[1]);
    ctx.fillStyle = waterGrad;
    ctx.fillRect(artX, horizonY, artW, artY + artH - horizonY);

    // Hào quang tinh vân / cực quang
    if (moment.mapId === 'starfall_abyss' || moment.mapId === 'aurora_fjord') {
      const ribbon = ctx.createRadialGradient(artX + artW * 0.45, artY + 110, 20, artX + artW * 0.45, artY + 110, 380);
      ribbon.addColorStop(0, moment.mapId === 'starfall_abyss' ? 'rgba(192,132,252,0.42)' : 'rgba(52,211,153,0.42)');
      ribbon.addColorStop(0.5, 'rgba(34,211,238,0.2)');
      ribbon.addColorStop(1, 'transparent');
      ctx.fillStyle = ribbon;
      ctx.fillRect(artX, artY, artW, artH);
    }

    // Mặt trời / Mặt trăng & cột sáng phản chiếu
    if (pal.sunOrb) {
      const { x, y, r, color, core } = pal.sunOrb;
      const og = ctx.createRadialGradient(x, y, r * 0.15, x, y, r * 2.1);
      og.addColorStop(0, core);
      og.addColorStop(0.42, color);
      og.addColorStop(1, 'transparent');
      ctx.fillStyle = og;
      ctx.beginPath();
      ctx.arc(x, y, r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(x, y, r * 0.56, 0, Math.PI * 2);
      ctx.fill();

      // Cột sáng phản chiếu trên mặt nước
      for (let i = 0; i < 12; i++) {
        const ry = horizonY + 8 + i * 11;
        const rw = Math.max(18, r * (1.7 - i * 0.09) * (0.75 + rng() * 0.5));
        ctx.fillStyle = `rgba(255, 248, 220, ${(0.34 - i * 0.024).toFixed(3)})`;
        ctx.fillRect(x - rw / 2, ry, rw, 4);
      }
    }

    // Sao trời & sao băng
    if (pal.stars) {
      for (let i = 0; i < 72; i++) {
        const sx = artX + rng() * artW;
        const sy = artY + rng() * (horizonY - artY - 12);
        const sr = 0.8 + rng() * 2.1;
        ctx.fillStyle = `rgba(255,255,255,${(0.35 + rng() * 0.65).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      if (moment.mapId === 'starfall_abyss') {
        for (let i = 0; i < 4; i++) {
          const sx = artX + 120 + i * 210;
          const sy = artY + 38 + (i % 2) * 46;
          const sg = ctx.createLinearGradient(sx, sy, sx - 110, sy + 52);
          sg.addColorStop(0, 'rgba(255,255,255,0.95)');
          sg.addColorStop(0.4, 'rgba(34,211,238,0.55)');
          sg.addColorStop(1, 'transparent');
          ctx.strokeStyle = sg;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 110, sy + 52);
          ctx.stroke();
        }
      }
    }

    // Mây gợn & gợn sóng mặt nước
    for (let i = 0; i < 16; i++) {
      const wy = horizonY + 12 + rng() * (artY + artH - horizonY - 22);
      const wx = artX + rng() * (artW - 140);
      const ww = 40 + rng() * 110;
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(wx, wy, ww, 2);
    }

    // Lớp phủ vignette dịu giúp nổi bật chủ thể + chữ góc trên
    const vig = ctx.createLinearGradient(artX, artY, artX, artY + artH);
    vig.addColorStop(0, 'rgba(2, 6, 23, 0.42)');
    vig.addColorStop(0.28, 'rgba(2, 6, 23, 0.05)');
    vig.addColorStop(0.76, 'rgba(2, 6, 23, 0.08)');
    vig.addColorStop(1, 'rgba(2, 6, 23, 0.48)');
    ctx.fillStyle = vig;
    ctx.fillRect(artX, artY, artW, artH);

    // Vòng hào quang trung tâm
    const spotX = moment.fishName ? artX + artW * 0.52 : artX + artW * 0.5;
    const spotY = artY + artH * 0.52;
    const spot = ctx.createRadialGradient(spotX, spotY, 16, spotX, spotY, 170);
    spot.addColorStop(0, mut ? `${mut.glow}66` : pal.glow);
    spot.addColorStop(0.6, 'rgba(255,255,255,0.12)');
    spot.addColorStop(1, 'transparent');
    ctx.fillStyle = spot;
    ctx.beginPath();
    ctx.arc(spotX, spotY, 170, 0, Math.PI * 2);
    ctx.fill();

    // Hình tượng cá trung tâm (hoặc biểu tượng kỷ niệm)
    if (moment.fishName) {
      drawStylizedFishSilhouette(
        ctx,
        spotX,
        spotY,
        1.65,
        mut ? mut.color : pal.accent,
        mut ? mut.glow : pal.frame[1],
      );
      ctx.font = '700 84px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(moment.fishEmoji || '🐟', spotX, spotY + 4);
    } else {
      ctx.font = '700 72px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🎣', spotX + 75, spotY + 6);
    }

    // Chân dung nhân vật cố định (nếu có canvas truyền vào hoặc tải base PNG an toàn)
    const portrait =
      opts.portraitCanvas ?? (await loadOptionalImage(`./assets/chars/base_${moment.chibiId}.png`));
    if (portrait) {
      const px = moment.fishName ? artX + 128 : artX + artW * 0.42;
      const py = artY + artH * 0.55;
      const pr = 82;
      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, pr + 5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,253,247,0.92)';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.clip();
      const bgP = ctx.createRadialGradient(px, py - 24, 10, px, py, pr);
      bgP.addColorStop(0, 'rgba(255,255,255,0.95)');
      bgP.addColorStop(1, 'rgba(15,23,42,0.75)');
      ctx.fillStyle = bgP;
      ctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      if (portrait instanceof HTMLImageElement) {
        const sw = portrait.naturalWidth;
        const sh = portrait.naturalHeight;
        // Cắt phần chân dung đầu-vai rõ nét
        ctx.drawImage(portrait, sw * 0.14, sh * 0.03, sw * 0.72, sh * 0.62, px - pr, py - pr, pr * 2, pr * 2);
      } else {
        ctx.drawImage(portrait, px - pr, py - pr, pr * 2, pr * 2);
      }
      ctx.restore();
    }
  }

  // Thanh trên: Watermark thương hiệu + Ruy-băng phẩm cấp / đột biến
  ctx.font = '800 13px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  drawRoundRect(ctx, artX + 18, artY + 16, 260, 30, 15);
  ctx.fillStyle = 'rgba(10, 22, 38, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#fef3c7';
  ctx.fillText('🎣  HỒ THANH BÌNH · LƯU NIỆM', artX + 34, artY + 31);

  const rib = KIND_RIBBON[moment.kind] ?? KIND_RIBBON.snapshot;
  const ribText = mut ? `${mut.emoji} ${mut.shortName.toUpperCase()} ×${mut.priceMult}` : rib.label;
  ctx.font = '800 13px "Be Vietnam Pro", system-ui, sans-serif';
  const ribW = Math.max(150, ctx.measureText(ribText).width + 32);
  drawRoundRect(ctx, artX + artW - ribW - 18, artY + 16, ribW, 30, 15);
  ctx.fillStyle = mut ? mut.color : rib.bg;
  ctx.fill();
  ctx.fillStyle = mut ? '#0f172a' : rib.fg;
  ctx.textAlign = 'center';
  ctx.fillText(ribText, artX + artW - ribW / 2 - 18, artY + 31);

  // Chip địa điểm góc dưới trái khung ảnh
  const locText = `📍 ${moment.zoneName} · ${moment.mapName}`;
  ctx.font = '700 13px "Be Vietnam Pro", system-ui, sans-serif';
  const locW = Math.min(artW - 240, ctx.measureText(locText).width + 28);
  drawRoundRect(ctx, artX + 18, artY + artH - 44, locW, 28, 14);
  ctx.fillStyle = 'rgba(10, 22, 38, 0.72)';
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'left';
  ctx.fillText(locText, artX + 32, artY + artH - 30, locW - 24);

  // Thời gian góc dưới phải khung ảnh
  const timeText = formatDateVi(moment.createdAt);
  const timeW = ctx.measureText(timeText).width + 26;
  drawRoundRect(ctx, artX + artW - timeW - 18, artY + artH - 44, timeW, 28, 14);
  ctx.fillStyle = 'rgba(10, 22, 38, 0.72)';
  ctx.fill();
  ctx.fillStyle = '#cbd5e1';
  ctx.textAlign = 'center';
  ctx.fillText(timeText, artX + artW - timeW / 2 - 18, artY + artH - 30);

  ctx.restore();

  // Viền tinh tế quanh khung ảnh
  drawRoundRect(ctx, artX, artY, artW, artH, 16);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.14)';
  ctx.stroke();

  // 3. Dải chân Polaroid màu kem tương phản cao (y: 416..576)
  const footY = artY + artH + 22;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  // Tiêu đề chính
  ctx.font = '900 28px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = '#0f172a';
  ctx.fillText(moment.title, 42, footY, W - 360);

  // Mô tả / ghi chú cá nhân
  const subLine = moment.note ? `“${moment.note}”` : moment.caption;
  ctx.font = `${moment.note ? 'italic 600' : '600'} 15.5px "Be Vietnam Pro", system-ui, sans-serif`;
  ctx.fillStyle = moment.note ? '#475569' : '#334155';
  ctx.fillText(subLine, 42, footY + 38, W - 360);

  // Các chip chỉ số cá (cm / kg / vàng) bên phải
  const pills: { text: string; bg: string; fg: string }[] = [];
  if (typeof moment.cm === 'number' && moment.cm > 0) {
    pills.push({ text: `📏 ${moment.cm.toFixed(1)} cm`, bg: '#e0f2fe', fg: '#075985' });
  }
  if (typeof moment.kg === 'number' && moment.kg > 0) {
    pills.push({ text: `⚖️ ${moment.kg.toFixed(2)} kg`, bg: '#ede9fe', fg: '#5b21b6' });
  }
  if (typeof moment.priceGold === 'number' && moment.priceGold > 0) {
    pills.push({ text: `🪙 ${fmt(moment.priceGold)}`, bg: '#fef3c7', fg: '#92400e' });
  }
  if (pills.length > 0) {
    ctx.font = '800 13.5px "Be Vietnam Pro", system-ui, sans-serif';
    let rx = W - 42;
    const py = footY + 4;
    for (let i = pills.length - 1; i >= 0; i--) {
      const p = pills[i];
      const pw = ctx.measureText(p.text).width + 24;
      rx -= pw;
      drawRoundRect(ctx, rx, py, pw, 32, 16);
      ctx.fillStyle = p.bg;
      ctx.fill();
      ctx.fillStyle = p.fg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.text, rx + pw / 2, py + 16);
      rx -= 8;
    }
  }

  // Đường kẻ phân cách mảnh
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.1)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(42, H - 72);
  ctx.lineTo(W - 42, H - 72);
  ctx.stroke();

  // Dòng chữ ký người chơi + danh hiệu
  const signer = opts.playerName?.trim() || 'Cần Thủ Hồ Thanh Bình';
  const titleBadge = opts.activeTitle?.trim() ? `  ·  🏷️ ${opts.activeTitle.trim()}` : '';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '800 14px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = '#1e293b';
  ctx.fillText(`✍️ ${signer}${titleBadge}`, 42, H - 48, W - 260);

  ctx.textAlign = 'right';
  ctx.font = '700 12.5px "Be Vietnam Pro", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('Thiên Đường Câu Cá · Hồ Thanh Bình', W - 42, H - 48);

  return canvas;
}

/** Tạo và tải trực tiếp file PNG bưu thiếp kỷ niệm về máy người chơi */
export async function downloadMomentPostcard(
  moment: TrophyMoment,
  opts: PostcardRenderOpts = {},
): Promise<void> {
  const canvas = await renderMomentPostcardCanvas(moment, opts);
  const safeId = moment.id.replace(/[^a-z0-9_-]/gi, '');
  const filename = `ho-thanh-binh-${safeId || 'moment'}.png`;

  const trigger = (href: string, revoke?: () => void) => {
    const a = document.createElement('a');
    a.href = href;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (revoke) window.setTimeout(revoke, 1500);
  };

  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (blob) {
      const url = URL.createObjectURL(blob);
      trigger(url, () => URL.revokeObjectURL(url));
      return;
    }
  }
  trigger(canvas.toDataURL('image/png'));
}
