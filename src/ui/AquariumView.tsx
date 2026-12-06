import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { FishVisual } from '../art/fishArt';
import {
  AQUARIUM_HABITATS,
  AQUARIUM_HABITAT_BY_ID,
  AQUARIUM_MILESTONES,
  MAX_MUSEUM_FISH,
  MAX_TANK_FISH,
} from '../game/config/enchants';
import { FISH_MUTATIONS } from '../game/config/events';
import {
  addFishToMuseumTank,
  calcAquariumPrestige,
  claimAquariumIncome,
  claimAquariumMilestone,
  fishPrestigeValue,
  removeFishFromMuseumTank,
} from '../game/logic/life';
import type { AquariumHabitatId, CaughtFish } from '../game/types';
import { clamp, fmt } from '../game/utils';
import { FISH_RARITY_COLOR } from '../services/fishingApi';
import { pushAll } from '../services/online';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';

export type AquariumTheme = AquariumHabitatId;
export const MAX_AQUARIUM_FISH = MAX_MUSEUM_FISH;

interface AquariumViewProps {
  onTankChange?: () => void;
  onClose?: () => void;
}

type RarityKey = 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
type PickerFilter = 'all' | 'match' | 'mutated' | 'rare_plus';

const RARITY_LABELS: Record<RarityKey, string> = {
  common: 'Thường',
  rare: 'Hiếm',
  epic: 'Sử Thi',
  legendary: 'Huyền Thoại',
  mythic: 'Thần Thoại',
};

const RARITY_RANK: Record<RarityKey, number> = {
  common: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
  mythic: 5,
};

function effectiveRarity(f: CaughtFish): RarityKey {
  if (f.isSuperRare || f.rarity === 'mythic') return 'mythic';
  if (f.rarity === 'legendary') return 'legendary';
  if (f.rarity === 'epic') return 'epic';
  if (f.rarity === 'rare') return 'rare';
  return 'common';
}

function museumRankOf(prestige: number): { label: string; color: string } {
  if (prestige >= 5000) return { label: 'Hoàng Gia Đại Dương', color: '#fde047' };
  if (prestige >= 2000) return { label: 'Kỳ Quan Hải Dương', color: '#f472b6' };
  if (prestige >= 600) return { label: 'Thủy Cung Danh Tiếng', color: '#38bdf8' };
  if (prestige >= 150) return { label: 'Hồ Ngọc Sống Động', color: '#34d399' };
  return { label: 'Bảo Tàng Khai Trương', color: '#94a3b8' };
}

/** Tương thích ngược với FishBagView: đọc toàn bộ UUID cá đang trưng bày trong 5 khu bể Bảo Tàng */
export function readAquariumTankUuids(_playerName: string | undefined, _fishBag: CaughtFish[]): string[] {
  const tanks = useGame.getState().game.aquariumMuseum?.tanks;
  if (!tanks) return [];
  return Object.values(tanks)
    .flat()
    .map((f) => f.uuid);
}

function calcFishVisualSize(f: CaughtFish): { width: number; height: number } {
  const rar = effectiveRarity(f);
  const base: Record<RarityKey, number> = {
    common: 58,
    rare: 68,
    epic: 78,
    legendary: 86,
    mythic: 94,
  };
  const width = Math.round(clamp(base[rar] + Math.max(0, f.tier ?? 0) * 2.2 + Math.min(7, (f.cm ?? 20) / 30), 58, 102));
  return { width, height: Math.round(width * 0.62) };
}

function normalizeSearchText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

const PREVIEW_SILHOUETTES: Record<
  AquariumHabitatId,
  { key: string; id: string; name: string; width: number; height: number }[]
> = {
  lake_tank: [
    { key: '__p_lake1', id: 'fish_koi_kohaku', name: 'Cá Koi Kohaku', width: 78, height: 48 },
    { key: '__p_lake2', id: 'fish_carp', name: 'Cá Chép Hoa', width: 68, height: 42 },
  ],
  coral_tank: [
    { key: '__p_coral1', id: 'fish_clownfish', name: 'Cá Hề San Hô', width: 68, height: 42 },
    { key: '__p_coral2', id: 'fish_golden_manta', name: 'Cá Đuối Hoàng Kim', width: 86, height: 53 },
  ],
  lantern_tank: [
    { key: '__p_lan1', id: 'fish_temple_koi_tancho', name: 'Cá Koi Tancho Nhật Nguyệt', width: 80, height: 50 },
    { key: '__p_lan2', id: 'fish_imperial_arowana', name: 'Kim Long Hoàng Triều', width: 84, height: 52 },
  ],
  aurora_tank: [
    { key: '__p_aur1', id: 'fish_aurora_narwhal', name: 'Kỳ Lân Biển Cực Quang', width: 86, height: 53 },
    { key: '__p_aur2', id: 'fish_arctic_char_fjord', name: 'Cá Hồi Bắc Cực', width: 72, height: 44 },
  ],
  cosmic_tank: [
    { key: '__p_cos1', id: 'fish_mirage_phoenix_ray', name: 'Cá Đuối Phượng Hoàng', width: 86, height: 53 },
    { key: '__p_cos2', id: 'fish_astral_kitsune_koi', name: 'Cửu Vĩ Tinh Hà Koi', width: 84, height: 52 },
  ],
};

// =============================================================================
// 60FPS UNDERWATER SIMULATION TYPES
// =============================================================================

interface SwimFishState {
  key: string;
  w: number;
  h: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  baseSpeed: number;
  homeY: number;
  phase: number;
  bobAmp: number;
  bobFreq: number;
  facing: 1 | -1;
  lastDomFacing: 1 | -1;
  wanderTimer: number;
  dashUntil: number;
  happyUntil: number;
  isPreview: boolean;
}

interface FoodPellet {
  x: number;
  y: number;
  vy: number;
  phase: number;
  size: number;
  bornAt: number;
  eaten: boolean;
}

interface TankBubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
  alpha: number;
}

interface AmbientMote {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  kind: 'dust' | 'bokeh' | 'jelly' | 'star';
}

interface WaterRipple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
  color: string;
}

interface CanvasSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface FloatingBurst {
  id: number;
  x: number;
  y: number;
  text: string;
  tone: 'heart' | 'sparkle' | 'reward';
}

interface FishDomRefs {
  outer: HTMLButtonElement;
  flip: HTMLDivElement;
  tilt: HTMLDivElement;
}

export function AquariumView({ onTankChange }: AquariumViewProps) {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [activeHabitat, setActiveHabitat] = useState<AquariumHabitatId>('lake_tank');
  const [pickerFilter, setPickerFilter] = useState<PickerFilter>('all');
  const [pickerSearch, setPickerSearch] = useState<string>('');
  const [pickerLimit, setPickerLimit] = useState<number>(48);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [zenMode, setZenMode] = useState<boolean>(false);
  const [calloutUuid, setCalloutUuid] = useState<string | null>(null);
  const [bursts, setBursts] = useState<FloatingBurst[]>([]);

  const habDef = AQUARIUM_HABITAT_BY_ID[activeHabitat] ?? AQUARIUM_HABITATS[0];
  const fishBag: CaughtFish[] = g.fishing?.fishBag ?? [];
  const museum = g.aquariumMuseum;
  const claimedSet = useMemo(() => new Set(museum?.claimedMilestones ?? []), [museum?.claimedMilestones]);

  const prestigeInfo = useMemo(() => calcAquariumPrestige(g, now), [g, now]);
  const rankMeta = useMemo(() => museumRankOf(prestigeInfo.prestige), [prestigeInfo.prestige]);

  const tankFish: CaughtFish[] = useMemo(() => {
    const raw = museum?.tanks?.[activeHabitat];
    return Array.isArray(raw) ? raw.slice(0, MAX_TANK_FISH) : [];
  }, [museum?.tanks, activeHabitat]);

  const calloutFish = useMemo(
    () => (calloutUuid ? tankFish.find((f) => f.uuid === calloutUuid) ?? null : null),
    [calloutUuid, tankFish],
  );

  const isHabitatMatch = useCallback(
    (f: CaughtFish, hId: AquariumHabitatId = activeHabitat): boolean => {
      const def = AQUARIUM_HABITAT_BY_ID[hId];
      if (!def) return false;
      return f.zoneId >= def.zoneRange[0] && f.zoneId <= def.zoneRange[1];
    },
    [activeHabitat],
  );

  // Cá khả dụng trong Kho Cá để thả vào bể đang chọn
  const availablePickerFish = useMemo(() => {
    const q = normalizeSearchText(pickerSearch.trim());
    return fishBag
      .filter((f) => {
        if (pickerFilter === 'match' && !isHabitatMatch(f)) return false;
        if (pickerFilter === 'mutated' && !f.mutation) return false;
        if (pickerFilter === 'rare_plus' && RARITY_RANK[effectiveRarity(f)] < 2) return false;
        if (q) {
          const hay = normalizeSearchText(`${f.name} ${f.zoneName ?? ''} V${f.zoneId}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const pa = fishPrestigeValue(a, isHabitatMatch(a));
        const pb = fishPrestigeValue(b, isHabitatMatch(b));
        if (pb !== pa) return pb - pa;
        return b.cm - a.cm;
      });
  }, [fishBag, pickerFilter, pickerSearch, isHabitatMatch]);

  const visiblePickerFish = useMemo(
    () => availablePickerFish.slice(0, pickerLimit),
    [availablePickerFish, pickerLimit],
  );

  useEffect(() => {
    setPickerLimit(48);
  }, [pickerFilter, pickerSearch, activeHabitat]);

  useEffect(() => {
    return () => {
      bus.emit('typing', false);
    };
  }, []);

  // ===========================================================================
  // 60FPS CANVAS + SWIMMING PHYSICS REFS
  // ===========================================================================
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageSizeRef = useRef({ w: 860, h: 276 });
  const habitatRef = useRef<AquariumHabitatId>(activeHabitat);
  const fishNodesRef = useRef<Map<string, FishDomRefs>>(new Map());
  const simFishRef = useRef<Map<string, SwimFishState>>(new Map());
  const pelletsRef = useRef<FoodPellet[]>([]);
  const bubblesRef = useRef<TankBubble[]>([]);
  const motesRef = useRef<AmbientMote[]>([]);
  const ripplesRef = useRef<WaterRipple[]>([]);
  const sparksRef = useRef<CanvasSpark[]>([]);
  const burstIdRef = useRef(0);
  const lastEatSfxRef = useRef(0);
  const calloutTimerRef = useRef<number | null>(null);
  const burstTimersRef = useRef<number[]>([]);

  useEffect(() => {
    habitatRef.current = activeHabitat;
    setCalloutUuid(null);
    pelletsRef.current = [];
  }, [activeHabitat]);

  const spawnFloatingBurst = useCallback((x: number, y: number, text: string, tone: FloatingBurst['tone']) => {
    const id = ++burstIdRef.current;
    setBursts((prev) => [...prev.slice(-10), { id, x, y, text, tone }]);
    const timer = window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, tone === 'reward' ? 1400 : 950);
    burstTimersRef.current.push(timer);
  }, []);

  const spawnBurstRef = useRef(spawnFloatingBurst);
  useEffect(() => {
    spawnBurstRef.current = spawnFloatingBurst;
  }, [spawnFloatingBurst]);

  useEffect(() => {
    return () => {
      if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
      for (const t of burstTimersRef.current) window.clearTimeout(t);
    };
  }, []);

  const tankDescriptors = useMemo(() => {
    if (tankFish.length > 0) {
      return tankFish.map((f, idx) => {
        const { width, height } = calcFishVisualSize(f);
        return {
          key: f.uuid,
          fish: f,
          preview: null,
          width,
          height,
          idx,
          total: tankFish.length,
          isPreview: false,
        };
      });
    }
    const previews = PREVIEW_SILHOUETTES[activeHabitat] ?? PREVIEW_SILHOUETTES.lake_tank;
    return previews.map((p, idx) => ({
      key: p.key,
      fish: null as CaughtFish | null,
      preview: p,
      width: p.width,
      height: p.height,
      idx,
      total: previews.length,
      isPreview: true,
    }));
  }, [tankFish, activeHabitat]);

  useLayoutEffect(() => {
    const simMap = simFishRef.current;
    const activeKeys = new Set(tankDescriptors.map((d) => d.key));
    for (const key of simMap.keys()) {
      if (!activeKeys.has(key)) simMap.delete(key);
    }

    const rect = stageRef.current?.getBoundingClientRect();
    const W = Math.max(300, Math.round(rect?.width || stageSizeRef.current.w));
    const H = Math.max(210, Math.round(rect?.height || stageSizeRef.current.h));
    stageSizeRef.current = { w: W, h: H };

    tankDescriptors.forEach((d, idx) => {
      const existing = simMap.get(d.key);
      if (existing) {
        existing.w = d.width;
        existing.h = d.height;
        existing.isPreview = d.isPreview;
        return;
      }
      const band = (idx + 0.5) / Math.max(1, d.total);
      const minY = Math.max(44, d.height * 0.5 + 20);
      const maxY = Math.max(minY + 20, H - d.height * 0.5 - 38);
      const homeY = minY + (maxY - minY) * clamp(0.14 + band * 0.74, 0.14, 0.88);
      const facing: 1 | -1 = idx % 2 === 0 ? 1 : -1;
      const startX = W * (0.16 + ((idx * 0.24 + 0.12) % 0.66));
      const baseSpeed = d.isPreview
        ? 22 + idx * 5
        : clamp(44 - (d.width - 58) * 0.3 + (idx % 3) * 4, 24, 48);

      const created: SwimFishState = {
        key: d.key,
        w: d.width,
        h: d.height,
        x: clamp(startX, d.width * 0.5 + 18, Math.max(d.width * 0.5 + 36, W - d.width * 0.5 - 18)),
        y: homeY,
        vx: facing * baseSpeed,
        vy: 0,
        baseSpeed,
        homeY,
        phase: idx * 1.6 + Math.random() * 2,
        bobAmp: d.isPreview ? 6 : 9 + (idx % 3) * 3.5,
        bobFreq: 0.95 + (idx % 4) * 0.22,
        facing,
        lastDomFacing: facing,
        wanderTimer: 2.8 + Math.random() * 4.2,
        dashUntil: 0,
        happyUntil: 0,
        isPreview: d.isPreview,
      };
      simMap.set(d.key, created);

      const nodes = fishNodesRef.current.get(d.key);
      if (nodes) {
        nodes.outer.style.transform = `translate3d(${created.x.toFixed(1)}px, ${created.y.toFixed(1)}px, 0)`;
        nodes.flip.style.transform = `scaleX(${created.facing})`;
      }
    });
  }, [tankDescriptors]);

  // Vòng lặp 60fps: 5 bối cảnh sinh thái vẽ tay Canvas + cá bơi mượt
  useEffect(() => {
    const stageEl = stageRef.current;
    const canvasEl = canvasRef.current;
    if (!stageEl || !canvasEl) return;

    const syncCanvasSize = () => {
      const rect = stageEl.getBoundingClientRect();
      const w = Math.max(300, Math.round(rect.width));
      const h = Math.max(210, Math.round(rect.height));
      stageSizeRef.current = { w, h };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvasEl.width = Math.round(w * dpr);
      canvasEl.height = Math.round(h * dpr);
      const ctx = canvasEl.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncCanvasSize();
    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(stageEl);

    const { w: initW, h: initH } = stageSizeRef.current;
    if (bubblesRef.current.length === 0) {
      for (let i = 0; i < 22; i++) {
        const vent = i % 3 === 0 ? 0.14 : i % 3 === 1 ? 0.86 : 0.5;
        bubblesRef.current.push({
          x: initW * vent + (Math.random() - 0.5) * initW * 0.26,
          y: Math.random() * initH,
          r: 1.6 + Math.random() * 3.6,
          vy: 18 + Math.random() * 24,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.24 + Math.random() * 0.44,
        });
      }
    }
    if (motesRef.current.length === 0) {
      for (let i = 0; i < 28; i++) {
        motesRef.current.push({
          x: Math.random() * initW,
          y: 22 + Math.random() * (initH - 52),
          r: 2 + Math.random() * 5.2,
          vx: (Math.random() - 0.5) * 10,
          vy: -4 - Math.random() * 9,
          phase: Math.random() * Math.PI * 2,
          kind: i % 5 === 0 ? 'jelly' : i % 3 === 0 ? 'star' : i % 2 === 0 ? 'bokeh' : 'dust',
        });
      }
    }

    let rafId = 0;
    let prev = performance.now();

    const frame = (ts: number) => {
      if (document.hidden) {
        prev = ts;
        rafId = window.requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (ts - prev) / 1000));
      prev = ts;
      const t = ts * 0.001;
      const { w: W, h: H } = stageSizeRef.current;
      const hab = habitatRef.current;
      const ctx = canvasEl.getContext('2d');

      if (ctx) {
        ctx.clearRect(0, 0, W, H);

        // 0. Tia sáng / Cực quang / Tinh vân đặc trưng từng khu sinh thái
        if (hab === 'lake_tank' || hab === 'coral_tank') {
          for (let i = 0; i < 4; i++) {
            const rx = W * (0.14 + i * 0.24) + Math.sin(t * 0.5 + i) * 24;
            const rw = 46 + (i % 2) * 26;
            const rayG = ctx.createLinearGradient(rx, 0, rx + 58, H * 0.85);
            rayG.addColorStop(
              0,
              hab === 'coral_tank' ? 'rgba(153, 246, 228, 0.22)' : 'rgba(186, 230, 253, 0.20)',
            );
            rayG.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = rayG;
            ctx.beginPath();
            ctx.moveTo(rx - rw * 0.4, 0);
            ctx.lineTo(rx + rw * 0.5, 0);
            ctx.lineTo(rx + rw * 1.45, H * 0.9);
            ctx.lineTo(rx + rw * 0.15, H * 0.9);
            ctx.closePath();
            ctx.fill();
          }
        } else if (hab === 'aurora_tank') {
          // Dải Bắc Cực Quang uốn lượn mềm trên đỉnh bể băng
          ctx.save();
          const aGrad = ctx.createLinearGradient(0, 0, W, 0);
          aGrad.addColorStop(0, 'rgba(52, 211, 153, 0)');
          aGrad.addColorStop(0.25, 'rgba(52, 211, 153, 0.26)');
          aGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.28)');
          aGrad.addColorStop(0.82, 'rgba(167, 139, 250, 0.26)');
          aGrad.addColorStop(1, 'rgba(167, 139, 250, 0)');
          ctx.fillStyle = aGrad;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          for (let x = 0; x <= W; x += 28) {
            const yy = 46 + Math.sin(x * 0.011 + t * 1.1) * 18 + Math.cos(x * 0.02 - t * 0.7) * 8;
            ctx.lineTo(x, yy);
          }
          ctx.lineTo(W, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else if (hab === 'cosmic_tank') {
          // Dải tinh vân Hoàng Hôn + Sao Băng chéo lấp lánh
          const neb1 = ctx.createRadialGradient(W * 0.26, H * 0.34, 8, W * 0.26, H * 0.34, W * 0.32);
          neb1.addColorStop(0, 'rgba(251, 146, 60, 0.22)');
          neb1.addColorStop(0.55, 'rgba(244, 114, 182, 0.12)');
          neb1.addColorStop(1, 'rgba(244, 114, 182, 0)');
          ctx.fillStyle = neb1;
          ctx.fillRect(0, 0, W, H);

          const neb2 = ctx.createRadialGradient(W * 0.76, H * 0.42, 8, W * 0.76, H * 0.42, W * 0.34);
          neb2.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
          neb2.addColorStop(0.55, 'rgba(168, 85, 247, 0.14)');
          neb2.addColorStop(1, 'rgba(99, 102, 241, 0)');
          ctx.fillStyle = neb2;
          ctx.fillRect(0, 0, W, H);
        } else if (hab === 'lantern_tank') {
          // Vầng đèn hoa đăng ấm phản chiếu từ mặt nước trên
          for (let i = 0; i < 5; i++) {
            const lx = W * (0.12 + i * 0.19) + Math.sin(t * 0.9 + i * 1.4) * 12;
            const lg = ctx.createRadialGradient(lx, 12, 2, lx, 12, 54);
            lg.addColorStop(0, 'rgba(254, 240, 138, 0.30)');
            lg.addColorStop(0.5, 'rgba(251, 146, 60, 0.14)');
            lg.addColorStop(1, 'rgba(244, 63, 94, 0)');
            ctx.fillStyle = lg;
            ctx.beginPath();
            ctx.arc(lx, 12, 54, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 1. Đáy bể + rong biển / san hô / tinh thể băng uốn lượn nhẹ
        const floorY = H - 22;
        const floorGrad = ctx.createLinearGradient(0, floorY - 12, 0, H);
        if (hab === 'coral_tank') {
          floorGrad.addColorStop(0, 'rgba(217, 166, 106, 0.42)');
          floorGrad.addColorStop(1, 'rgba(146, 98, 56, 0.72)');
        } else if (hab === 'aurora_tank') {
          floorGrad.addColorStop(0, 'rgba(148, 197, 232, 0.30)');
          floorGrad.addColorStop(1, 'rgba(30, 58, 95, 0.76)');
        } else if (hab === 'cosmic_tank') {
          floorGrad.addColorStop(0, 'rgba(76, 48, 132, 0.38)');
          floorGrad.addColorStop(1, 'rgba(24, 16, 56, 0.82)');
        } else if (hab === 'lantern_tank') {
          floorGrad.addColorStop(0, 'rgba(120, 68, 48, 0.36)');
          floorGrad.addColorStop(1, 'rgba(42, 22, 34, 0.78)');
        } else {
          floorGrad.addColorStop(0, 'rgba(52, 132, 114, 0.34)');
          floorGrad.addColorStop(1, 'rgba(16, 62, 74, 0.78)');
        }
        ctx.fillStyle = floorGrad;
        ctx.beginPath();
        ctx.moveTo(0, H);
        ctx.lineTo(0, floorY);
        ctx.quadraticCurveTo(W * 0.25, floorY - 9, W * 0.5, floorY - 2);
        ctx.quadraticCurveTo(W * 0.78, floorY + 6, W, floorY - 5);
        ctx.lineTo(W, H);
        ctx.closePath();
        ctx.fill();

        // Thảm cây thủy sinh / san hô / tinh thể lay động theo sóng nước
        const kelpSpots = [0.06, 0.11, 0.21, 0.78, 0.88, 0.94];
        kelpSpots.forEach((ratio, idx) => {
          const kx = W * ratio;
          const sway = Math.sin(t * 1.6 + idx * 1.3) * 8;
          const kh = 34 + (idx % 3) * 14;
          ctx.strokeStyle =
            hab === 'coral_tank'
              ? idx % 2 === 0
                ? 'rgba(251, 113, 133, 0.55)'
                : 'rgba(251, 191, 36, 0.50)'
              : hab === 'aurora_tank'
                ? 'rgba(103, 232, 249, 0.45)'
                : hab === 'cosmic_tank'
                  ? idx % 2 === 0
                    ? 'rgba(192, 132, 252, 0.52)'
                    : 'rgba(251, 146, 60, 0.48)'
                  : hab === 'lantern_tank'
                    ? 'rgba(52, 211, 153, 0.44)'
                    : 'rgba(74, 222, 128, 0.46)';
          ctx.lineWidth = hab === 'coral_tank' ? 4.2 : 3.0;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(kx, H - 6);
          ctx.quadraticCurveTo(kx + sway * 0.5, H - 6 - kh * 0.5, kx + sway, H - 6 - kh);
          ctx.stroke();
        });

        // 2. Hạt ánh sáng / sứa dạ quang / bụi sao
        for (const m of motesRef.current) {
          m.x += (m.vx + Math.sin(t * 0.8 + m.phase) * 5) * dt;
          m.y += m.vy * dt;
          if (m.y < 14) {
            m.y = H - 28;
            m.x = Math.random() * W;
          }
          if (m.x < -12) m.x = W + 12;
          if (m.x > W + 12) m.x = -12;

          const pulse = 0.55 + 0.45 * Math.sin(t * 2.2 + m.phase);
          if (hab === 'lantern_tank') {
            const rad = m.r * (m.kind === 'bokeh' ? 1.5 : 0.85);
            const gBokeh = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, rad);
            gBokeh.addColorStop(0, `rgba(254, 240, 138, ${(0.44 * pulse).toFixed(3)})`);
            gBokeh.addColorStop(0.6, `rgba(251, 146, 60, ${(0.18 * pulse).toFixed(3)})`);
            gBokeh.addColorStop(1, 'rgba(251, 146, 60, 0)');
            ctx.fillStyle = gBokeh;
            ctx.beginPath();
            ctx.arc(m.x, m.y, rad, 0, Math.PI * 2);
            ctx.fill();
          } else if (hab === 'cosmic_tank' && m.kind === 'jelly') {
            const jR = 4.2 + pulse * 1.2;
            const jy = m.y + Math.sin(t * 2.5 + m.phase) * 3;
            const jGrad = ctx.createRadialGradient(m.x, jy, 0.5, m.x, jy, jR * 2.4);
            jGrad.addColorStop(0, `rgba(103, 232, 249, ${(0.56 * pulse).toFixed(3)})`);
            jGrad.addColorStop(0.6, `rgba(232, 121, 249, ${(0.24 * pulse).toFixed(3)})`);
            jGrad.addColorStop(1, 'rgba(99, 102, 241, 0)');
            ctx.fillStyle = jGrad;
            ctx.beginPath();
            ctx.arc(m.x, jy, jR * 2.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = `rgba(207, 250, 254, ${(0.68 * pulse).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(m.x, jy, jR * 0.78, Math.PI, 0);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillStyle =
              hab === 'aurora_tank'
                ? `rgba(167, 243, 208, ${(0.22 + pulse * 0.36).toFixed(3)})`
                : hab === 'cosmic_tank'
                  ? `rgba(240, 171, 252, ${(0.24 + pulse * 0.42).toFixed(3)})`
                  : `rgba(224, 252, 255, ${(0.18 + pulse * 0.26).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(m.x, m.y, m.r * 0.44, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // 3. Bọt khí nổi tự nhiên
        for (const b of bubblesRef.current) {
          b.y -= b.vy * dt;
          const bx = b.x + Math.sin(t * 2.3 + b.phase) * 4.2;
          if (b.y < 14) {
            const vent = Math.random() < 0.36 ? 0.14 : Math.random() < 0.72 ? 0.86 : 0.5;
            b.x = W * vent + (Math.random() - 0.5) * W * 0.28;
            b.y = H - 18 - Math.random() * 14;
            b.r = 1.5 + Math.random() * 3.4;
          }
          ctx.strokeStyle = `rgba(224, 242, 254, ${(b.alpha * 0.82).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(bx, b.y, b.r, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = `rgba(255, 255, 255, ${(b.alpha * 0.7).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(bx - b.r * 0.3, b.y - b.r * 0.3, Math.max(0.55, b.r * 0.26), 0, Math.PI * 2);
          ctx.fill();
        }

        // 4. Viên thức ăn vàng
        const activePellets: FoodPellet[] = [];
        for (const p of pelletsRef.current) {
          if (p.eaten) continue;
          const age = (ts - p.bornAt) * 0.001;
          if (age > 9.5) continue;
          p.y = Math.min(H - 28, p.y + p.vy * dt);
          p.x = clamp(p.x + Math.sin(t * 3 + p.phase) * 14 * dt, 22, W - 22);
          const fade = age > 7.5 ? clamp((9.5 - age) / 2, 0, 1) : 1;
          ctx.fillStyle = `rgba(253, 224, 71, ${fade.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          activePellets.push(p);
        }
        pelletsRef.current = activePellets;

        // 5. Gợn sóng & tia lấp lánh
        const nextRipples: WaterRipple[] = [];
        for (const r of ripplesRef.current) {
          r.r += 42 * dt;
          r.alpha -= 1.05 * dt;
          if (r.alpha <= 0.02 || r.r >= r.maxR) continue;
          ctx.strokeStyle = r.color.replace('ALPHA', r.alpha.toFixed(3));
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(r.x, r.y, r.r, r.r * 0.44, 0, 0, Math.PI * 2);
          ctx.stroke();
          nextRipples.push(r);
        }
        ripplesRef.current = nextRipples;

        const nextSparks: CanvasSpark[] = [];
        for (const sp of sparksRef.current) {
          sp.life -= dt;
          if (sp.life <= 0) continue;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.vy -= 14 * dt;
          const a = clamp(sp.life / sp.maxLife, 0, 1);
          ctx.fillStyle = sp.color.replace('ALPHA', a.toFixed(3));
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size * (0.5 + a * 0.5), 0, Math.PI * 2);
          ctx.fill();
          nextSparks.push(sp);
        }
        sparksRef.current = nextSparks;
      }

      // 6. Vật lý bơi 60fps
      const livePellets = pelletsRef.current;
      for (const sf of simFishRef.current.values()) {
        const minX = sf.w * 0.5 + 16;
        const maxX = Math.max(minX + 24, W - sf.w * 0.5 - 16);
        const minY = Math.max(42, sf.h * 0.5 + 18);
        const maxY = Math.max(minY + 20, H - sf.h * 0.5 - 32);

        let targetVx = sf.facing * sf.baseSpeed;
        let targetVy = Math.sin(t * sf.bobFreq + sf.phase) * sf.bobAmp + (sf.homeY - sf.y) * 0.72;
        const isDashing = ts < sf.dashUntil;

        let chasing: FoodPellet | null = null;
        if (!sf.isPreview && !isDashing && livePellets.length > 0) {
          let bestDist = Infinity;
          const mouthX = sf.x + sf.facing * (sf.w * 0.34);
          for (const p of livePellets) {
            if (p.eaten) continue;
            const d = Math.hypot(p.x - mouthX, p.y - sf.y);
            if (d < bestDist) {
              bestDist = d;
              chasing = p;
            }
          }
          if (chasing) {
            const dx = chasing.x - (sf.x + sf.facing * (sf.w * 0.32));
            const dy = chasing.y - sf.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 22) {
              chasing.eaten = true;
              sf.happyUntil = ts + 740;
              ripplesRef.current.push({
                x: chasing.x,
                y: chasing.y,
                r: 4,
                maxR: 26,
                alpha: 0.72,
                color: 'rgba(253, 224, 71, ALPHA)',
              });
              for (let k = 0; k < 6; k++) {
                const ang = (Math.PI * 2 * k) / 6 + Math.random() * 0.4;
                const spd = 22 + Math.random() * 30;
                sparksRef.current.push({
                  x: chasing.x,
                  y: chasing.y,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  life: 0.5,
                  maxLife: 0.5,
                  size: 2.2,
                  color: 'rgba(254, 240, 138, ALPHA)',
                });
              }
              if (ts - lastEatSfxRef.current > 180) {
                lastEatSfxRef.current = ts;
                sfx.nibbleBloop();
              }
              spawnBurstRef.current(chasing.x, chasing.y - 8, '✨', 'sparkle');
            } else if (dist > 1) {
              const spd = sf.baseSpeed * 2.25;
              targetVx = (dx / dist) * spd;
              targetVy = (dy / dist) * spd;
              if (Math.abs(dx) > 10) sf.facing = dx >= 0 ? 1 : -1;
            }
          }
        }

        if (!chasing) {
          sf.wanderTimer -= dt;
          if (sf.wanderTimer <= 0) {
            sf.wanderTimer = 3.0 + Math.random() * 4.4;
            sf.homeY = clamp(minY + Math.random() * Math.max(10, maxY - minY), minY, maxY);
            if (!isDashing && Math.random() < 0.24 && sf.x > minX + 56 && sf.x < maxX - 56) {
              sf.facing = sf.facing === 1 ? -1 : 1;
            }
          }
          if (sf.x <= minX + 24 && sf.facing === -1) sf.facing = 1;
          else if (sf.x >= maxX - 24 && sf.facing === 1) sf.facing = -1;

          const dashMult = isDashing ? 2.5 : 1;
          targetVx = sf.facing * sf.baseSpeed * dashMult;
          if (isDashing) targetVy += Math.sin(t * 14 + sf.phase) * 24;
        }

        const smoothRate = chasing ? 6.0 : isDashing ? 7.2 : 3.4;
        sf.vx += (targetVx - sf.vx) * Math.min(1, dt * smoothRate);
        sf.vy += (targetVy - sf.vy) * Math.min(1, dt * smoothRate);
        sf.x = clamp(sf.x + sf.vx * dt, minX, maxX);
        sf.y = clamp(sf.y + sf.vy * dt, minY, maxY);

        const nodes = fishNodesRef.current.get(sf.key);
        if (nodes) {
          nodes.outer.style.transform = `translate3d(${sf.x.toFixed(1)}px, ${sf.y.toFixed(1)}px, 0)`;
          if (sf.facing !== sf.lastDomFacing) {
            sf.lastDomFacing = sf.facing;
            nodes.flip.style.transform = `scaleX(${sf.facing})`;
          }
          const rawPitch = Math.atan2(sf.vy, Math.max(26, Math.abs(sf.vx))) * (180 / Math.PI);
          const pitch = clamp(rawPitch, -18, 18) + Math.sin(t * 4.6 + sf.phase) * 1.5;
          const pop = isDashing ? 1.09 : ts < sf.happyUntil ? 1.06 : 1;
          nodes.tilt.style.transform = `rotate(${pitch.toFixed(1)}deg) scale(${pop.toFixed(3)})`;
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      canvasEl.width = 0;
      canvasEl.height = 0;
    };
  }, []);

  // ===========================================================================
  // ACTIONS
  // ===========================================================================
  const handleAddFish = (fish: CaughtFish) => {
    const res = apply((draft, t) => addFishToMuseumTank(draft, activeHabitat, fish.uuid, t));
    if (!res) return;
    if (res.ok) {
      sfx.open();
      onTankChange?.();
      pushAll().catch(() => {});
    }
    toast(res.msg, res.ok ? 'ok' : 'err');
  };

  const emptySlotsInActiveTank = Math.max(
    0,
    Math.min(MAX_TANK_FISH - tankFish.length, MAX_MUSEUM_FISH - prestigeInfo.totalFish),
  );

  const handleAutoFillBest = () => {
    if (emptySlotsInActiveTank <= 0) {
      toast(`Bể ${habDef.name} hoặc Bảo Tàng đã đầy chỗ!`, 'err');
      return;
    }
    const res = apply((draft, t) => {
      const bag = draft.fishing?.fishBag ?? [];
      if (bag.length === 0) return { ok: false, added: 0, matchedOnly: false, msg: 'Kho cá đang trống!' };
      const curTankLen = draft.aquariumMuseum?.tanks?.[activeHabitat]?.length ?? 0;
      const curTotal = Object.values(draft.aquariumMuseum?.tanks ?? {}).reduce((s, list) => s + (list?.length ?? 0), 0);
      const slotsLeft = Math.max(0, Math.min(MAX_TANK_FISH - curTankLen, MAX_MUSEUM_FISH - curTotal));
      if (slotsLeft <= 0) return { ok: false, added: 0, matchedOnly: false, msg: `Bể ${habDef.name} đã đầy!` };

      const matchesHab = (f: CaughtFish) => f.zoneId >= habDef.zoneRange[0] && f.zoneId <= habDef.zoneRange[1];
      const matchingPool = bag
        .filter(matchesHab)
        .sort((a, b) => {
          const d = fishPrestigeValue(b, true) - fishPrestigeValue(a, true);
          return d !== 0 ? d : b.cm - a.cm;
        });
      const useMatchingOnly = matchingPool.length > 0;
      const chosen = (
        useMatchingOnly
          ? matchingPool
          : [...bag].sort((a, b) => {
              const d = fishPrestigeValue(b, false) - fishPrestigeValue(a, false);
              return d !== 0 ? d : b.cm - a.cm;
            })
      ).slice(0, slotsLeft);

      let added = 0;
      for (const f of chosen) {
        const r = addFishToMuseumTank(draft, activeHabitat, f.uuid, t);
        if (r.ok) added++;
      }
      return {
        ok: added > 0,
        added,
        matchedOnly: useMatchingOnly,
        msg:
          added > 0
            ? useMatchingOnly
              ? `✨ Đã tự chọn ${added} cá hợp sinh thái Danh Vọng cao nhất vào bể ${habDef.emoji} ${habDef.name}!`
              : `✨ Đã tự chọn ${added} cá Danh Vọng cao nhất vào bể ${habDef.emoji} ${habDef.name}!`
            : 'Không thể thêm cá vào bể!',
      };
    });
    if (!res) return;
    if (res.ok) {
      sfx.open();
      onTankChange?.();
      pushAll().catch(() => {});
    }
    toast(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleRemoveFish = (fishUuid: string) => {
    const res = apply((draft) => removeFishFromMuseumTank(draft, activeHabitat, fishUuid));
    if (!res) return;
    if (res.ok) {
      sfx.click();
      if (calloutUuid === fishUuid) setCalloutUuid(null);
      onTankChange?.();
      pushAll().catch(() => {});
    }
    toast(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleClaimIncome = () => {
    const res = apply((draft, t) => claimAquariumIncome(draft, t));
    if (!res) return;
    if (res.ok) {
      sfx.open();
      pushAll().catch(() => {});
      const { w, h } = stageSizeRef.current;
      spawnFloatingBurst(w * 0.5, h * 0.34, `+🪙 ${fmt(res.gold)}`, 'reward');
    }
    toast(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleClaimMilestone = (milestoneId: string) => {
    const res = apply((draft, t) => claimAquariumMilestone(draft, milestoneId, t));
    if (!res) return;
    if (res.ok) {
      sfx.open();
      pushAll().catch(() => {});
    }
    toast(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleDropFood = () => {
    sfx.nibbleBloop();
    const { w } = stageSizeRef.current;
    const tNow = performance.now();
    for (let i = 0; i < 6; i++) {
      pelletsRef.current.push({
        x: w * (0.2 + Math.random() * 0.6),
        y: 16 + Math.random() * 14,
        vy: 28 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        size: 3.1 + Math.random() * 1.1,
        bornAt: tNow,
        eaten: false,
      });
    }
    spawnFloatingBurst(w * 0.5, 42, '🍤 Thả mồi vui vẻ!', 'sparkle');
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    ripplesRef.current.push({
      x,
      y,
      r: 5,
      maxR: 38,
      alpha: 0.68,
      color: 'rgba(186, 230, 253, ALPHA)',
    });
    setCalloutUuid(null);
  };

  const handleFishClick = (fish: CaughtFish, e: React.MouseEvent) => {
    e.stopPropagation();
    sfx.click();
    const sf = simFishRef.current.get(fish.uuid);
    if (sf) {
      sf.dashUntil = performance.now() + 720;
      sf.happyUntil = performance.now() + 900;
      sf.facing = sf.facing === 1 ? -1 : 1;
      spawnFloatingBurst(sf.x, sf.y - sf.h * 0.42, fish.mutation ? FISH_MUTATIONS[fish.mutation].emoji : '💛', 'heart');
      ripplesRef.current.push({
        x: sf.x,
        y: sf.y,
        r: 6,
        maxR: 34,
        alpha: 0.72,
        color: 'rgba(253, 224, 71, ALPHA)',
      });
    }
    setCalloutUuid(fish.uuid);
    if (calloutTimerRef.current !== null) window.clearTimeout(calloutTimerRef.current);
    calloutTimerRef.current = window.setTimeout(() => setCalloutUuid(null), 5500);
  };

  return (
    <div className="aqm-root">
      <style>{MUSEUM_CSS}</style>

      {/* ---------------- 1. SLIM MUSEUM HEADER: 3 CHỈ SỐ + THU VÉ + MỐC ---------------- */}
      <header
        className="aqm-header"
        title="5 Khu Bể Sinh Thái · Thả cá đúng khu sinh thái nhận +25% Danh Vọng & tăng vé tham quan/giờ"
      >
        <div className="aqm-stats-row">
          <div className="aqm-kpi prestige" title={`Danh Vọng Thủy Cung · ${rankMeta.label}`}>
            <div className="aqm-kpi-val">
              <b>🌟 {fmt(prestigeInfo.prestige)}</b>
              <em style={{ color: rankMeta.color }}>{rankMeta.label}</em>
            </div>
          </div>

          <div className="aqm-kpi" title={`Tổng cá trưng bày: ${prestigeInfo.totalFish}/${prestigeInfo.maxFish} (${prestigeInfo.uniqueSpecies} loài)`}>
            <div className="aqm-kpi-val">
              <b>
                🐟 {prestigeInfo.totalFish}/{prestigeInfo.maxFish}
              </b>
              <em>{prestigeInfo.uniqueSpecies} loài</em>
            </div>
          </div>

          <div className="aqm-kpi income" title="Tiền vé tham quan tự tích lũy mỗi giờ">
            <div className="aqm-kpi-val">
              <b>🪙 +{fmt(prestigeInfo.goldPerHour)}/g</b>
            </div>
          </div>

          <button
            type="button"
            className={`btn aqm-collect-btn ${prestigeInfo.pendingGold >= 1 ? 'ready' : 'ghost'}`}
            disabled={prestigeInfo.pendingGold < 1}
            onClick={handleClaimIncome}
            title={
              prestigeInfo.pendingGold >= 1
                ? `Thu ngay +${fmt(prestigeInfo.pendingGold)} Vàng tiền vé`
                : 'Vé tham quan đang tích lũy'
            }
          >
            {prestigeInfo.pendingGold >= 1
              ? `🪙 Thu Vé (+${fmt(prestigeInfo.pendingGold)})`
              : '🪙 Thu Vé'}
          </button>
        </div>

        {/* Mốc thưởng Bảo Tàng gọn 1 hàng */}
        <div className="aqm-milestones" aria-label="Mốc thưởng Thủy Cung">
          {AQUARIUM_MILESTONES.map((ms) => {
            const done = claimedSet.has(ms.id);
            const met =
              (!ms.reqFish || prestigeInfo.totalFish >= ms.reqFish) &&
              (!ms.reqPrestige || prestigeInfo.prestige >= ms.reqPrestige);
            const claimable = met && !done;
            return (
              <button
                key={ms.id}
                type="button"
                className={`aqm-ms-chip ${done ? 'done' : claimable ? 'claimable' : ''}`}
                onClick={() => handleClaimMilestone(ms.id)}
                title={`${ms.label}: ${ms.desc}`}
              >
                <span className="aqm-ms-ico">{done ? '✅' : ms.emoji}</span>
                <div className="aqm-ms-text">
                  <b>{ms.reqFish ? `${ms.reqFish} cá` : `${fmt(ms.reqPrestige ?? 0)}`}</b>
                  <small>
                    {done
                      ? 'Xong'
                      : claimable
                        ? 'Nhận!'
                        : ms.cosmicRelics
                          ? `🌌×${ms.cosmicRelics}`
                          : ms.relics
                            ? `🔮×${ms.relics}`
                            : `🪙${fmt(ms.reward.gold ?? 0)}`}
                  </small>
                </div>
              </button>
            );
          })}
        </div>
      </header>

      {/* ---------------- 2. 5 HABITAT TABS (6 THẾ GIỚI) ---------------- */}
      <nav className="aqm-tabs" role="tablist" aria-label="Chọn 5 khu bể Thủy Cung">
        {AQUARIUM_HABITATS.map((hab) => {
          const isSelected = hab.id === activeHabitat;
          const cnt = prestigeInfo.perTankCount[hab.id] ?? 0;
          return (
            <button
              key={hab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`aqm-tab ${isSelected ? 'on' : ''}`}
              style={{ ['--hab-accent' as string]: hab.accent } as React.CSSProperties}
              title={`${hab.name} (V${hab.zoneRange[0]}–V${hab.zoneRange[1]} · +25% Danh Vọng) — ${hab.desc}`}
              onClick={() => {
                sfx.click();
                setActiveHabitat(hab.id);
              }}
            >
              <span className="aqm-tab-ico">{hab.emoji}</span>
              <div className="aqm-tab-copy">
                <b>{hab.shortName}</b>
                <small>
                  {cnt}/{MAX_TANK_FISH}
                </small>
              </div>
            </button>
          );
        })}
      </nav>

      {/* ---------------- 3. LIVING 60FPS UNDERWATER STAGE ---------------- */}
      <section
        ref={stageRef}
        className={`aqm-stage hab-${activeHabitat} ${zenMode ? 'is-zen' : ''}`}
        style={{ background: habDef.bgGradient }}
        onClick={handleStageClick}
      >
        <canvas ref={canvasRef} className="aqm-canvas" />

        {/* Thanh nổi gọn phía trên bể */}
        <div className="aqm-stage-topbar">
          <div className="aqm-stage-title" title={`${habDef.name} (V${habDef.zoneRange[0]}–V${habDef.zoneRange[1]}) — ${habDef.desc}`}>
            <span>{habDef.emoji}</span>
            <b>{habDef.name}</b>
          </div>
          <div className="aqm-stage-actions">
            <button type="button" className="aqm-mini-btn" onClick={handleDropFood} title="Thả mồi cho cá">
              🍤 Cho Ăn
            </button>
            <button
              type="button"
              className={`aqm-mini-btn ${zenMode ? 'is-zen-on' : ''}`}
              onClick={() => {
                sfx.click();
                setZenMode((v) => !v);
              }}
              title={zenMode ? 'Thoát toàn cảnh' : 'Ngắm bể toàn cảnh'}
            >
              {zenMode ? '🖼️ Thu nhỏ' : '🖼️ Toàn cảnh'}
            </button>
            {!zenMode && (
              <button
                type="button"
                className={`aqm-mini-btn ${drawerOpen ? 'is-zen-on' : ''}`}
                onClick={() => {
                  sfx.click();
                  setDrawerOpen((v) => !v);
                }}
                title="Mở hoặc thu gọn kho thả cá"
              >
                {drawerOpen ? '✕ Đóng kho' : `➕ Thả cá (${fishBag.length})`}
              </button>
            )}
          </div>
        </div>

        {/* Cá bơi sống động 60fps */}
        <div className="aqm-fish-layer">
          {tankDescriptors.map((d) => {
            const mutDef = d.fish?.mutation ? FISH_MUTATIONS[d.fish.mutation] : null;
            const isMythic = Boolean(d.fish && (d.fish.isSuperRare || d.fish.rarity === 'mythic'));
            const auraColor = mutDef?.color ?? (isMythic ? '#fde047' : null);

            return (
              <button
                key={d.key}
                type="button"
                className={`aqm-swim-fish ${d.isPreview ? 'is-preview' : ''} ${auraColor ? 'has-aura' : ''}`}
                style={
                  {
                    width: `${d.width}px`,
                    height: `${d.height}px`,
                    marginLeft: `${-d.width / 2}px`,
                    marginTop: `${-d.height / 2}px`,
                    ['--aura' as string]: auraColor ?? 'transparent',
                  } as React.CSSProperties
                }
                ref={(el) => {
                  if (!el) {
                    fishNodesRef.current.delete(d.key);
                    return;
                  }
                  const flip = el.querySelector<HTMLDivElement>('.aqm-fish-flip');
                  const tilt = el.querySelector<HTMLDivElement>('.aqm-fish-tilt');
                  if (flip && tilt) fishNodesRef.current.set(d.key, { outer: el, flip, tilt });
                }}
                onClick={(e) => (d.fish ? handleFishClick(d.fish, e) : undefined)}
                title={
                  d.fish
                    ? `${d.fish.name} · ${d.fish.cm}cm (${d.fish.kg}kg)${mutDef ? ` · ${mutDef.emoji} ${mutDef.shortName}` : ''}`
                    : `${d.preview?.name ?? 'Xem trước'} — Thả cá thật vào bể!`
                }
              >
                <div className="aqm-fish-flip">
                  <div className="aqm-fish-tilt">
                    {d.fish ? (
                      <FishVisual fish={d.fish} width={d.width} height={d.height} />
                    ) : (
                      <FishVisual
                        fish={{ id: d.preview!.id, name: d.preview!.name, rarity: 'rare' }}
                        width={d.width}
                        height={d.height}
                      />
                    )}
                  </div>
                </div>
                {mutDef && <span className="aqm-fish-mut-dot">{mutDef.emoji}</span>}
              </button>
            );
          })}
        </div>

        {/* Hiệu ứng chữ nổi vui mắt */}
        {bursts.map((b) => (
          <span
            key={b.id}
            className={`aqm-burst tone-${b.tone}`}
            style={{ left: `${b.x}px`, top: `${b.y}px` }}
          >
            {b.text}
          </span>
        ))}

        {/* Bảng thông tin nhanh khi bấm vào 1 chú cá đang bơi */}
        {calloutFish && (
          <div className="aqm-callout" onClick={(e) => e.stopPropagation()}>
            <div className="aqm-callout-info">
              <b>
                {calloutFish.emoji} {calloutFish.name}
              </b>
              <span>
                {calloutFish.cm}cm · {calloutFish.kg}kg ·{' '}
                <em style={{ color: FISH_RARITY_COLOR[effectiveRarity(calloutFish)] }}>
                  {RARITY_LABELS[effectiveRarity(calloutFish)]}
                </em>
                {calloutFish.mutation && (
                  <>
                    {' '}
                    · {FISH_MUTATIONS[calloutFish.mutation].emoji} {FISH_MUTATIONS[calloutFish.mutation].shortName}
                  </>
                )}
              </span>
              <small>
                🌟 +{fmt(fishPrestigeValue(calloutFish, isHabitatMatch(calloutFish)))} Danh Vọng
                {isHabitatMatch(calloutFish) ? ' (🎯 Đúng sinh thái +25%)' : ''}
              </small>
            </div>
            <button
              type="button"
              className="btn sm ghost"
              onClick={() => handleRemoveFish(calloutFish.uuid)}
            >
              ↩️ Đưa Về Kho
            </button>
          </div>
        )}

        {tankFish.length === 0 && !zenMode && (
          <button
            type="button"
            className="aqm-empty-hint"
            onClick={(e) => {
              e.stopPropagation();
              sfx.click();
              setDrawerOpen(true);
            }}
          >
            ➕ Thả cá vào bể {habDef.shortName} (V{habDef.zoneRange[0]}–V{habDef.zoneRange[1]} +25%)
          </button>
        )}
      </section>

      {/* ---------------- 4. BOTTOM DRAWER: ĐANG BƠI TRONG BỂ & THẢ CÁ TỪ KHO ---------------- */}
      {drawerOpen && !zenMode && (
        <section className="aqm-drawer">
          {/* Cột trái: Cá đang bơi trong bể này (tối đa 6) */}
          <div className="aqm-col placed">
            <div className="aqm-col-head">
              <b>
                🐠 Trong Bể ({tankFish.length}/{MAX_TANK_FISH})
              </b>
              <button
                type="button"
                className="aqm-autofill-btn"
                disabled={emptySlotsInActiveTank <= 0 || fishBag.length === 0}
                onClick={handleAutoFillBest}
                title="Tự động chọn cá Danh Vọng cao nhất hợp sinh thái lấp đầy các ô trống"
              >
                ✨ Tự Chọn
              </button>
            </div>
            {tankFish.length === 0 ? (
              <div className="aqm-col-empty">Bể trống</div>
            ) : (
              <div className="aqm-list">
                {tankFish.map((f) => {
                  const match = isHabitatMatch(f);
                  const pv = fishPrestigeValue(f, match);
                  const mut = f.mutation ? FISH_MUTATIONS[f.mutation] : null;
                  return (
                    <div key={f.uuid} className={`aqm-row-card ${match ? 'matched' : ''}`}>
                      <div className="aqm-row-art">
                        <FishVisual fish={f} width={48} height={30} />
                      </div>
                      <div className="aqm-row-copy">
                        <div className="aqm-row-top">
                          <b>{f.name}</b>
                          {mut && (
                            <span className="aqm-mut-chip" style={{ borderColor: mut.color, color: mut.color }}>
                              {mut.emoji}
                            </span>
                          )}
                        </div>
                        <small>
                          {f.cm}cm · 🌟+{fmt(pv)} {match ? '🎯' : ''}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="aqm-act-btn remove"
                        onClick={() => handleRemoveFish(f.uuid)}
                        title="Đưa về Kho"
                      >
                        ↩️
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cột phải: Chọn từ Kho Cá để thả vào bể */}
          <div className="aqm-col bag">
            <div className="aqm-col-head">
              <b>
                ➕ Kho Cá <em className="aqm-picker-count">({availablePickerFish.length})</em>
              </b>
              <div className="aqm-filters">
                {(
                  [
                    ['all', 'Tất cả'],
                    ['match', '🎯 Hợp bể'],
                    ['mutated', '✨ Đột biến'],
                    ['rare_plus', '💎 Hiếm+'],
                  ] as [PickerFilter, string][]
                ).map(([fid, label]) => (
                  <button
                    key={fid}
                    type="button"
                    className={`aqm-f-pill ${pickerFilter === fid ? 'on' : ''}`}
                    onClick={() => setPickerFilter(fid)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="aqm-search-row">
              <input
                type="text"
                className="aqm-search-input"
                value={pickerSearch}
                placeholder="🔍 Tìm tên cá hoặc vùng..."
                onChange={(e) => setPickerSearch(e.target.value)}
                onFocus={() => bus.emit('typing', true)}
                onBlur={() => bus.emit('typing', false)}
              />
              {pickerSearch && (
                <button
                  type="button"
                  className="aqm-search-clear"
                  onClick={() => setPickerSearch('')}
                  aria-label="Xóa từ khóa"
                >
                  ✕
                </button>
              )}
            </div>

            {availablePickerFish.length === 0 ? (
              <div className="aqm-col-empty">
                {fishBag.length === 0 ? 'Kho cá đang trống' : 'Không tìm thấy cá phù hợp'}
              </div>
            ) : (
              <>
                <div className="aqm-list">
                  {visiblePickerFish.map((f) => {
                    const match = isHabitatMatch(f);
                    const pv = fishPrestigeValue(f, match);
                    const mut = f.mutation ? FISH_MUTATIONS[f.mutation] : null;
                    const tankFull = tankFish.length >= MAX_TANK_FISH || prestigeInfo.totalFish >= MAX_MUSEUM_FISH;
                    return (
                      <div key={f.uuid} className={`aqm-row-card ${match ? 'matched' : ''}`}>
                        <div className="aqm-row-art">
                          <FishVisual fish={f} width={48} height={30} />
                        </div>
                        <div className="aqm-row-copy">
                          <div className="aqm-row-top">
                            <b style={{ color: FISH_RARITY_COLOR[effectiveRarity(f)] }}>{f.name}</b>
                            {mut && (
                              <span className="aqm-mut-chip" style={{ borderColor: mut.color, color: mut.color }}>
                                {mut.emoji}
                              </span>
                            )}
                          </div>
                          <small>
                            V{f.zoneId} · {f.cm}cm · 🌟+{fmt(pv)} {match ? '🎯' : ''}
                          </small>
                        </div>
                        <button
                          type="button"
                          className="aqm-act-btn add"
                          disabled={tankFull}
                          onClick={() => handleAddFish(f)}
                          title={tankFull ? 'Khu bể đã đầy' : `Thả vào bể ${habDef.name}`}
                        >
                          + Thả
                        </button>
                      </div>
                    );
                  })}
                </div>
                {availablePickerFish.length > pickerLimit && (
                  <div className="aqm-load-more-row">
                    <button
                      type="button"
                      className="aqm-load-more-btn"
                      onClick={() => setPickerLimit((n) => n + 48)}
                    >
                      ➕ Xem thêm ({Math.min(48, availablePickerFish.length - pickerLimit)} con nữa)
                    </button>
                    <button
                      type="button"
                      className="aqm-load-more-btn ghost"
                      onClick={() => setPickerLimit(availablePickerFish.length)}
                    >
                      Hiện tất cả ({availablePickerFish.length})
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      )}
    </div>
  );
}

const MUSEUM_CSS = `
.aqm-root {
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: #f8fafc;
}
.aqm-header {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 11px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.82), rgba(14, 42, 68, 0.72));
  border: 1px solid rgba(56, 189, 248, 0.24);
}
.aqm-head-sub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding-bottom: 4px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
}
.aqm-head-sub span {
  font-size: 11.5px;
  font-weight: 900;
  color: #bae6fd;
  letter-spacing: 0.01em;
}
.aqm-head-sub small {
  font-size: 10.5px;
  color: #94a3b8;
}
.aqm-stats-row {
  display: grid;
  grid-template-columns: 1.25fr 1fr 1fr auto;
  gap: 8px;
  align-items: center;
}
.aqm-kpi {
  padding: 6px 10px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.aqm-kpi.prestige {
  border-color: rgba(251, 191, 36, 0.34);
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.14), rgba(15, 23, 42, 0.65));
}
.aqm-kpi-label {
  font-size: 10px;
  color: #94a3b8;
  font-weight: 700;
}
.aqm-kpi-val {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}
.aqm-kpi-val b {
  font-size: 16px;
  font-weight: 900;
  color: #ffffff;
  font-variant-numeric: tabular-nums;
}
.aqm-kpi-val em {
  font-style: normal;
  font-size: 10.5px;
  font-weight: 800;
  color: #7dd3fc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aqm-collect-btn {
  padding: 10px 14px;
  border-radius: 12px;
  font-size: 12px;
  font-weight: 900;
  white-space: nowrap;
}
.aqm-collect-btn.ready {
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  border: 1px solid #fef08a;
  color: #1c1004;
  box-shadow: 0 6px 18px rgba(245, 158, 11, 0.38);
}
.aqm-collect-btn:disabled {
  opacity: 0.48;
  cursor: not-allowed;
  box-shadow: none;
}

.aqm-milestones {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}
.aqm-ms-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.10);
  color: #cbd5e1;
  cursor: pointer;
  text-align: left;
  transition: transform 0.14s ease, border-color 0.15s ease;
}
.aqm-ms-chip.done {
  opacity: 0.7;
  border-color: rgba(52, 211, 153, 0.35);
}
.aqm-ms-chip.claimable {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.28), rgba(251, 191, 36, 0.24));
  border-color: rgba(253, 224, 71, 0.78);
  color: #ffffff;
  animation: aqmPulse 1.6s ease-in-out infinite;
}
.aqm-ms-ico { font-size: 15px; flex-shrink: 0; }
.aqm-ms-text {
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.aqm-ms-text b { font-size: 10.5px; font-weight: 800; color: #f8fafc; }
.aqm-ms-text small { font-size: 9.5px; color: #fde68a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

@keyframes aqmPulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(251, 191, 36, 0.35); }
  50% { box-shadow: 0 0 14px 2px rgba(251, 191, 36, 0.55); }
}

.aqm-tabs {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}
.aqm-tab {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 9px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.10);
  color: #cbd5e1;
  cursor: pointer;
  text-align: left;
  min-width: 0;
  transition: transform 0.14s ease, border-color 0.16s ease, background 0.16s ease;
}
.aqm-tab:hover:not(.on) {
  background: rgba(30, 41, 59, 0.72);
  border-color: rgba(255, 255, 255, 0.22);
}
.aqm-tab.on {
  background: linear-gradient(135deg, color-mix(in srgb, var(--hab-accent, #38bdf8) 28%, rgba(15, 23, 42, 0.85)), rgba(15, 23, 42, 0.85));
  border-color: var(--hab-accent, #38bdf8);
  color: #ffffff;
  box-shadow: 0 6px 18px rgba(2, 6, 23, 0.40);
}
.aqm-tab-ico { font-size: 18px; flex-shrink: 0; }
.aqm-tab-copy { min-width: 0; display: flex; flex-direction: column; }
.aqm-tab-copy b { font-size: 11.5px; font-weight: 800; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.aqm-tab-copy small { font-size: 9.8px; color: #94a3b8; font-variant-numeric: tabular-nums; }
.aqm-tab.on small { color: #e2e8f0; }

.aqm-stage {
  position: relative;
  height: 312px;
  border-radius: 18px;
  overflow: hidden;
  border: 1.5px solid rgba(125, 211, 252, 0.34);
  box-shadow: inset 0 0 42px rgba(2, 6, 23, 0.54), 0 12px 30px rgba(2, 6, 23, 0.42);
  cursor: pointer;
  user-select: none;
  transition: height 0.26s ease;
}
.aqm-stage.is-zen {
  height: 460px;
}
.aqm-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
.aqm-stage-topbar {
  position: absolute;
  top: 8px;
  left: 10px;
  right: 10px;
  z-index: 6;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  pointer-events: none;
}
.aqm-stage-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.58);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  max-width: 68%;
}
.aqm-stage-title b { font-size: 11.5px; font-weight: 800; white-space: nowrap; }
.aqm-stage-title small {
  font-size: 10px;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aqm-stage-actions {
  display: flex;
  gap: 6px;
  pointer-events: auto;
}
.aqm-mini-btn {
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #f8fafc;
  font-size: 10.5px;
  font-weight: 800;
  cursor: pointer;
}
.aqm-mini-btn:hover { background: rgba(30, 41, 59, 0.90); border-color: #fde68a; }
.aqm-mini-btn.is-zen-on {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.85), rgba(16, 185, 129, 0.85));
  border-color: #bae6fd;
  color: #ffffff;
}

.aqm-fish-layer {
  position: absolute;
  inset: 0;
  z-index: 4;
  pointer-events: none;
}
.aqm-swim-fish {
  position: absolute;
  left: 0;
  top: 0;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  pointer-events: auto;
  will-change: transform;
}
.aqm-swim-fish.is-preview {
  opacity: 0.34;
  filter: grayscale(0.25);
  pointer-events: none;
}
.aqm-swim-fish.has-aura .aqm-fish-tilt {
  filter: drop-shadow(0 0 8px var(--aura)) drop-shadow(0 0 14px var(--aura));
}
.aqm-fish-flip,
.aqm-fish-tilt {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  transition: transform 0.18s ease;
}
.aqm-fish-mut-dot {
  position: absolute;
  top: -4px;
  right: -2px;
  font-size: 12px;
  filter: drop-shadow(0 1px 4px rgba(0, 0, 0, 0.8));
  pointer-events: none;
}
.aqm-burst {
  position: absolute;
  z-index: 8;
  transform: translate(-50%, -50%);
  font-size: 13px;
  font-weight: 900;
  color: #fef08a;
  text-shadow: 0 2px 6px rgba(2, 6, 23, 0.85);
  pointer-events: none;
  animation: aqmBurstUp 0.95s ease-out forwards;
}
@keyframes aqmBurstUp {
  0% { opacity: 1; transform: translate(-50%, -40%) scale(0.85); }
  100% { opacity: 0; transform: translate(-50%, -150%) scale(1.12); }
}
.aqm-callout {
  position: absolute;
  left: 12px;
  bottom: 10px;
  z-index: 9;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border-radius: 13px;
  background: rgba(8, 15, 34, 0.90);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(125, 211, 252, 0.45);
  box-shadow: 0 10px 24px rgba(2, 6, 23, 0.65);
}
.aqm-callout-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.aqm-callout-info b { font-size: 12.5px; color: #ffffff; }
.aqm-callout-info span { font-size: 11px; color: #cbd5e1; }
.aqm-callout-info em { font-style: normal; font-weight: 800; }
.aqm-callout-info small { font-size: 10.5px; color: #fde68a; font-weight: 700; }

.aqm-empty-hint {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  z-index: 6;
  padding: 6px 14px;
  border-radius: 999px;
  background: rgba(8, 15, 34, 0.82);
  border: 1px solid rgba(125, 211, 252, 0.42);
  font-size: 11px;
  font-weight: 800;
  color: #e0f2fe;
  cursor: pointer;
  white-space: nowrap;
  max-width: 94%;
  overflow: hidden;
  text-overflow: ellipsis;
  transition: transform 0.14s ease, border-color 0.14s ease;
}
.aqm-empty-hint:hover {
  border-color: #fde68a;
  color: #ffffff;
}

.aqm-drawer {
  display: grid;
  grid-template-columns: 0.95fr 1.25fr;
  gap: 10px;
}
.aqm-col {
  padding: 9px 10px;
  border-radius: 15px;
  background: rgba(15, 23, 42, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.11);
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}
.aqm-col-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.aqm-col-head b { font-size: 11.8px; color: #f8fafc; }
.aqm-col-head small { font-size: 10px; color: #94a3b8; }
.aqm-picker-count {
  font-style: normal;
  font-size: 10.2px;
  font-weight: 700;
  color: #7dd3fc;
}
.aqm-autofill-btn {
  padding: 4px 9px;
  border-radius: 9px;
  border: 1px solid rgba(253, 224, 71, 0.55);
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.28), rgba(16, 185, 129, 0.26));
  color: #fef08a;
  font-size: 10.2px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.12s ease, filter 0.14s ease;
}
.aqm-autofill-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.12);
  color: #ffffff;
}
.aqm-autofill-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.aqm-search-row {
  position: relative;
  display: flex;
  align-items: center;
}
.aqm-search-input {
  width: 100%;
  padding: 6px 28px 6px 10px;
  border-radius: 10px;
  border: 1px solid rgba(125, 211, 252, 0.26);
  background: rgba(2, 6, 23, 0.55);
  color: #f8fafc;
  font-size: 11.5px;
  outline: none;
  transition: border-color 0.15s ease;
}
.aqm-search-input::placeholder { color: #64748b; }
.aqm-search-input:focus { border-color: #38bdf8; }
.aqm-search-clear {
  position: absolute;
  right: 6px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: none;
  background: rgba(148, 163, 184, 0.24);
  color: #e2e8f0;
  font-size: 10px;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.aqm-load-more-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding-top: 4px;
}
.aqm-load-more-btn {
  padding: 5px 12px;
  border-radius: 9px;
  border: 1px solid rgba(56, 189, 248, 0.48);
  background: rgba(14, 165, 233, 0.20);
  color: #e0f2fe;
  font-size: 10.8px;
  font-weight: 800;
  cursor: pointer;
}
.aqm-load-more-btn.ghost {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.16);
  color: #cbd5e1;
}
.aqm-load-more-btn:hover { filter: brightness(1.14); color: #ffffff; }
.aqm-filters {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.aqm-f-pill {
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(30, 41, 59, 0.56);
  color: #cbd5e1;
  font-size: 9.8px;
  font-weight: 800;
  cursor: pointer;
}
.aqm-f-pill.on {
  background: rgba(56, 189, 248, 0.25);
  border-color: rgba(125, 211, 252, 0.62);
  color: #ffffff;
}
.aqm-col-empty {
  padding: 18px 10px;
  text-align: center;
  font-size: 11.2px;
  color: #94a3b8;
}
.aqm-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  max-height: 176px;
  overflow-y: auto;
  padding-right: 2px;
}
.aqm-col.placed .aqm-list {
  grid-template-columns: 1fr;
}
.aqm-row-card {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 7px;
  border-radius: 11px;
  background: rgba(30, 41, 59, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.09);
  min-width: 0;
}
.aqm-row-card.matched {
  border-color: rgba(52, 211, 153, 0.42);
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.14), rgba(30, 41, 59, 0.56));
}
.aqm-row-art {
  width: 48px;
  height: 30px;
  border-radius: 7px;
  background: rgba(2, 6, 23, 0.45);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.aqm-row-copy {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.aqm-row-top {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.aqm-row-top b {
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aqm-row-copy small {
  font-size: 9.8px;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.aqm-mut-chip {
  font-size: 9px;
  font-weight: 900;
  padding: 0.5px 4px;
  border-radius: 999px;
  border: 1px solid;
  flex-shrink: 0;
}
.aqm-act-btn {
  padding: 4px 8px;
  border-radius: 8px;
  font-size: 10.5px;
  font-weight: 800;
  cursor: pointer;
  flex-shrink: 0;
  border: 1px solid transparent;
}
.aqm-act-btn.add {
  background: linear-gradient(135deg, #10b981, #06b6d4);
  color: #022c22;
}
.aqm-act-btn.add:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.aqm-act-btn.remove {
  background: rgba(239, 68, 68, 0.16);
  border-color: rgba(248, 113, 113, 0.42);
  color: #fecaca;
}

@media (max-width: 900px) {
  .aqm-stats-row { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .aqm-milestones {
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
    gap: 6px;
  }
  .aqm-milestones::-webkit-scrollbar { display: none; }
  .aqm-milestones > * { flex: 0 0 auto; min-width: 140px; }
  .aqm-tabs {
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
    gap: 6px;
  }
  .aqm-tabs::-webkit-scrollbar { display: none; }
  .aqm-tabs > * { flex: 0 0 auto; min-width: 136px; }
  .aqm-drawer { grid-template-columns: 1fr; }
  .aqm-list {
    grid-template-columns: 1fr;
    max-height: 220px;
    touch-action: pan-y;
    overscroll-behavior: contain;
  }
}
@media (max-width: 560px) {
  .aqm-stats-row { grid-template-columns: 1fr; gap: 6px; }
  .aqm-stage { height: 248px; }
  .aqm-stage.is-zen { height: min(360px, 58dvh); }
  .aqm-stage-topbar { flex-wrap: wrap; gap: 5px; }
  .aqm-stage-title { max-width: 100%; flex: 1 1 100%; }
  .aqm-callout {
    left: 8px;
    right: 8px;
    bottom: 8px;
    max-width: calc(100% - 16px);
    flex-wrap: wrap;
    gap: 6px;
  }
  .aqm-mini-btn,
  .aqm-act-btn {
    min-height: 32px;
    padding: 5px 10px;
  }
  .aqm-f-pill {
    min-height: 28px;
    padding: 4px 10px;
    font-size: 10.5px;
  }
  .aqm-search-clear { width: 28px; height: 28px; }
}
@media (max-height: 500px) {
  .aqm-stage { height: min(210px, 54dvh); }
  .aqm-stage.is-zen { height: min(260px, 68dvh); }
  .aqm-list { max-height: 150px; }
}
`;
