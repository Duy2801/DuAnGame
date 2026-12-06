import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { drawCosmeticIcon, lookOf, type HairStyle } from '../art/avatar';
import { CHIBI_MODEL_BY_ID } from '../art/chibiSprites';
import { heroLook } from '../art/heroLook';
import {
  COSMETICS,
  COSMETIC_BY_ID,
  RARITY_NAME,
  fitsGender,
  type CosmeticDef,
  type CosmeticKind,
  type Gender,
  type RodRarity,
} from '../game/config/shops';
import {
  BOX_OUTFIT_PRESETS,
  FASHION_BOXES,
  FASHION_DUP_REFUND,
  FASHION_PITY_MAX,
  LUXURY_OUTFIT_PRESETS,
  STARTER_OUTFIT_PRESETS,
  cosmeticDirectPrice,
  findBestFashionBoxForItem,
  getCosmeticAcquisition,
} from '../game/config/tackle';
import { resolveProfileChibiId } from '../game/logic/player';
import {
  applyOutfitPreset,
  buyAndEquipCosmeticsBatch,
  buyCosmeticDirect,
  cosmeticBonus,
  equipCosmeticSlot,
  getFashionBoxPity,
  getFashionBoxPool,
  openFashionBoxMany,
  quoteCosmeticsBatch,
  saveOutfitPreset,
  toggleCosmetic,
  type FashionBoxPullResult,
} from '../game/logic/shop';
import { fmt, pct } from '../game/utils';
import { syncActiveCharacterToDb } from '../services/characterApi';
import { pushAllDebounced } from '../services/online';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';
import { AvatarView } from './AvatarView';
import { HeroDoll, type DollView } from './HeroDoll';

export type WardrobeTab =
  | 'presets'
  | 'boxes'
  | 'hat'
  | 'top'
  | 'bottom'
  | 'shoes'
  | 'back'
  | 'jewelry'
  | 'wings'
  | 'pet';

type BackdropId = 'dawn' | 'sunset' | 'night';
type FilterMode = 'all' | 'gold' | 'gems' | 'box' | 'owned';
type RarityFilter = 'ALL' | RodRarity;
type SortMode = 'default' | 'rarity' | 'price_asc' | 'price_desc';
type TrySlotsMap = Partial<Record<CosmeticKind, string | null>>;

/** Bảng màu phẩm cấp rực rỡ chuẩn dark-UI đồng nhất với HeroDoll */
const WARDROBE_RARITY_COLOR: Record<RodRarity, string> = {
  N: '#94a3b8',
  R: '#38bdf8',
  SR: '#c084fc',
  SSR: '#fbbf24',
  UR: '#fb7185',
  MYTHIC: '#22d3ee',
};

function normalizeSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

const FULL_RARITY_ORDER: readonly RodRarity[] = ['N', 'R', 'SR', 'SSR', 'UR', 'MYTHIC'];
const fullRarityRank = (r: RodRarity): number => {
  const idx = FULL_RARITY_ORDER.indexOf(r);
  return idx >= 0 ? idx : 0;
};

const TABS: { id: WardrobeTab; icon: string; label: string; kinds?: CosmeticKind[] }[] = [
  { id: 'presets', icon: '✨', label: 'Bộ Phối' },
  { id: 'boxes', icon: '🎁', label: 'Mở Hộp' },
  { id: 'hat', icon: '🎩', label: 'Mũ', kinds: ['hat'] },
  { id: 'top', icon: '👕', label: 'Áo', kinds: ['top'] },
  { id: 'bottom', icon: '👖', label: 'Quần/Váy', kinds: ['bottom'] },
  { id: 'shoes', icon: '🥾', label: 'Giày', kinds: ['shoes'] },
  { id: 'back', icon: '🎒', label: 'Ba-lô', kinds: ['back'] },
  { id: 'jewelry', icon: '💎', label: 'Trang sức', kinds: ['face', 'neck', 'ear'] },
  { id: 'wings', icon: '🪽', label: 'Cánh', kinds: ['wings'] },
  { id: 'pet', icon: '🐾', label: 'Thú cưng', kinds: ['pet'] },
];

const SLOT_META: {
  slot: CosmeticKind;
  label: string;
  tab: WardrobeTab;
  jewSub?: 'face' | 'neck' | 'ear';
}[] = [
  { slot: 'hat', label: 'Mũ', tab: 'hat' },
  { slot: 'top', label: 'Áo', tab: 'top' },
  { slot: 'bottom', label: 'Quần', tab: 'bottom' },
  { slot: 'shoes', label: 'Giày', tab: 'shoes' },
  { slot: 'back', label: 'Ba-lô', tab: 'back' },
  { slot: 'face', label: 'Kính', tab: 'jewelry', jewSub: 'face' },
  { slot: 'neck', label: 'Cổ', tab: 'jewelry', jewSub: 'neck' },
  { slot: 'ear', label: 'Tai', tab: 'jewelry', jewSub: 'ear' },
  { slot: 'wings', label: 'Cánh', tab: 'wings' },
  { slot: 'pet', label: 'Thú', tab: 'pet' },
];

const STAGE_POSES: readonly { id: 'idle' | 'walk' | 'cast' | 'reel'; icon: string; label: string }[] = [
  { id: 'idle', icon: '🧍', label: 'Đứng' },
  { id: 'walk', icon: '🚶', label: 'Đi bộ' },
  { id: 'cast', icon: '🎣', label: 'Quăng' },
  { id: 'reel', icon: '⚡', label: 'Giật' },
];

const STAGE_BACKDROPS: readonly { id: BackdropId; icon: string; label: string }[] = [
  { id: 'dawn', icon: '🌅', label: 'Bình Minh' },
  { id: 'sunset', icon: '🌇', label: 'Hoàng Hôn' },
  { id: 'night', icon: '🌙', label: 'Đêm Sao' },
];

const ALL_SLOTS: readonly CosmeticKind[] = [
  'hat',
  'top',
  'bottom',
  'shoes',
  'back',
  'face',
  'neck',
  'ear',
  'wings',
  'pet',
];

interface CuratedThemeSet {
  id: string;
  name: string;
  badge: string;
  rarity: RodRarity;
  desc: string;
  slots: (gender: Gender) => Partial<Record<CosmeticKind, string | null>>;
}

/** 6 Bộ Sưu Tập Chủ Đề Cao Cấp chính thức tại Tiệm Thời Trang Cô Linh */
const CURATED_THEME_SETS: CuratedThemeSet[] = [
  {
    id: 'theme_aurora_mythic',
    name: 'Cực Quang Huyền Thoại',
    badge: '💫 Tuyệt tác',
    rarity: 'MYTHIC',
    desc: 'Vòng hào quang, Thiên Y Cực Quang, Trái Tim Đại Dương & Tinh Cầu Hộ Thể đỉnh cao.',
    slots: (g) => ({
      hat: 'hat_aurora_halo',
      top: 'top_aurora_empress',
      bottom: g === 'f' ? 'bottom_nebula_skirt' : 'bottom_imperial_silk',
      shoes: 'shoes_aurora_royal',
      neck: 'neck_ocean_heart',
      back: 'back_aurora_orb',
      wings: 'wings_rainbow',
      pet: 'pet_kitsune',
      face: null,
      ear: 'ear_diamond',
    }),
  },
  {
    id: 'theme_galaxy_ur',
    name: 'Tinh Tú Ngân Hà',
    badge: '🌌 Thượng lưu',
    rarity: 'UR',
    desc: 'Lễ phục nhung đêm dệt ánh sao, Vương miện Ngư Vương & Cánh Hư Không.',
    slots: (g) => ({
      hat: 'hat_crown',
      top: 'top_galaxy_tuxedo',
      bottom: 'bottom_imperial_silk',
      shoes: g === 'f' ? 'shoes_glass' : 'shoes_gold',
      neck: 'neck_diamond',
      ear: 'ear_diamond',
      wings: 'wings_void',
      pet: 'pet_dragon_dark',
      face: null,
      back: null,
    }),
  },
  {
    id: 'theme_sakura_ssr',
    name: 'Anh Đào Hoàng Gia',
    badge: '🌸 Quý tộc',
    rarity: 'SSR',
    desc: 'Kimono lụa hoa anh đào, băng đô sen ngọc, giày cánh Hermes & Cáo Tuyết.',
    slots: (g) => ({
      hat: 'hat_lotus_band',
      top: 'top_sakura_kimono',
      bottom: g === 'f' ? 'bottom_mermaid_skirt' : 'bottom_white',
      shoes: 'shoes_hermes_wings',
      neck: 'neck_jade',
      ear: 'ear_star',
      wings: 'wings_sakura',
      pet: 'pet_fox_snow',
      face: null,
      back: null,
    }),
  },
  {
    id: 'theme_admiral_ssr',
    name: 'Đô Đốc Hải Tặc',
    badge: '⚓ Viễn dương',
    rarity: 'SSR',
    desc: 'Mũ hải tặc lông đỏ, áo choàng Đô Đốc, rương kho báu đeo lưng & Phượng Hoàng.',
    slots: () => ({
      hat: 'hat_pirate',
      top: 'top_admiral_coat',
      bottom: 'bottom_black',
      shoes: 'shoes_gold',
      face: 'face_gold',
      back: 'back_treasure_chest',
      wings: 'wings_phoenix',
      pet: 'pet_phoenix',
      neck: null,
      ear: null,
    }),
  },
  {
    id: 'theme_heritage_sr',
    name: 'Áo Dài Sông Nước',
    badge: '🏮 Cổ trấn',
    rarity: 'SR',
    desc: 'Áo dài truyền thống thêu tinh xảo, chuỗi ngọc trai biển đông & Mèo Thần Tài.',
    slots: (g) => ({
      hat: 'hat_bunny_ears',
      top: g === 'f' ? 'top_aodai' : 'top_aodai_nam',
      bottom: 'bottom_white',
      shoes: g === 'f' ? 'shoes_pearl_heels' : 'shoes_black',
      neck: 'neck_pearl_strand',
      back: 'back_panda_pack',
      pet: 'pet_cat_lucky',
      face: null,
      ear: 'ear_pearl',
      wings: null,
    }),
  },
  {
    id: 'theme_street_r',
    name: 'Phố Thị Neon',
    badge: '⚡ Cá tính',
    rarity: 'R',
    desc: 'Tai mèo bông, bomber đường phố, quần jean rách, sneaker neon & ba-lô cá mập.',
    slots: () => ({
      hat: 'hat_cat_ears',
      top: 'top_bomber_street',
      bottom: 'bottom_ripped_jeans',
      shoes: 'shoes_neon_sneaker',
      face: 'face_cat_eye',
      back: 'back_shark_pack',
      pet: 'pet_husky',
      neck: null,
      ear: null,
      wings: null,
    }),
  },
];

/** Canvas hiển thị hình vẽ vector thủ công cho từng món trang phục */
export const CosmeticThumb = memo(function CosmeticThumb({
  kind,
  id,
  size = 64,
}: {
  kind: CosmeticKind;
  id: string;
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rw = Math.max(1, Math.round(size * dpr));
    el.width = rw;
    el.height = rw;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    drawCosmeticIcon(ctx, kind, id, rw);
  }, [kind, id, size]);

  return (
    <canvas
      ref={ref}
      style={{ width: size, height: size, display: 'block', flexShrink: 0 }}
      className="wd-thumb-canvas"
    />
  );
});

function bonusTagsOf(c: CosmeticDef): string[] {
  const out: string[] = [];
  if (c.speed) out.push(`+${Math.round(c.speed * 100)}% chạy`);
  if (c.goldBonus) out.push(`+${Math.round(c.goldBonus * 1000) / 10}% vàng`);
  return out;
}

function formatDualPrice(gold: number, gems: number): string {
  const parts: string[] = [];
  if (gold > 0) parts.push(`🪙 ${fmt(gold)}`);
  if (gems > 0) parts.push(`💎 ${fmt(gems)}`);
  return parts.length > 0 ? parts.join(' · ') : 'Miễn phí';
}

function formatDualShortfall(gold: number, gems: number, curGold: number, curGems: number): string {
  const parts: string[] = [];
  const sg = Math.max(0, gold - curGold);
  const sd = Math.max(0, gems - curGems);
  if (sg > 0) parts.push(`🪙 ${fmt(sg)}`);
  if (sd > 0) parts.push(`💎 ${fmt(sd)}`);
  return parts.length > 0 ? `Thiếu ${parts.join(' & ')}` : '';
}

function sanitizeSlotsForGender(
  raw: Partial<Record<CosmeticKind, string | null>>,
  gender: Gender,
): TrySlotsMap {
  const out: TrySlotsMap = {};
  for (const [k, v] of Object.entries(raw) as [CosmeticKind, string | null | undefined][]) {
    if (v === null) {
      out[k] = null;
    } else if (typeof v === 'string' && fitsGender(v, gender)) {
      out[k] = v;
    }
  }
  return out;
}

export function WardrobeView({ initialTab = 'presets' }: { initialTab?: WardrobeTab }) {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [tab, setTab] = useState<WardrobeTab>(initialTab);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [rarityFilter, setRarityFilter] = useState<RarityFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [jewSub, setJewSub] = useState<'all' | 'face' | 'neck' | 'ear'>('all');
  const [backdrop, setBackdrop] = useState<BackdropId>('dawn');
  const [view, setView] = useState<DollView>('down');
  const [zoom, setZoom] = useState<'full' | 'closeup'>('full');
  const [animMode, setAnimMode] = useState<'idle' | 'walk' | 'cast' | 'reel'>('idle');
  const [trySlots, setTrySlots] = useState<TrySlotsMap>({});
  const [sparkleKey, setSparkleKey] = useState<number>(0);
  const [slotDrafts, setSlotDrafts] = useState<(string | null)[]>([null, null, null, null]);
  const [editingSlotIdx, setEditingSlotIdx] = useState<number | null>(null);
  const [selectedBoxId, setSelectedBoxId] = useState<string>(FASHION_BOXES[1]?.id ?? FASHION_BOXES[0].id);
  const [lastBoxPull, setLastBoxPull] = useState<{
    nonce: number;
    boxName: string;
    results: FashionBoxPullResult[];
  } | null>(null);
  const [showRegularPool, setShowRegularPool] = useState<boolean>(false);

  const selectTab = (nextTab: WardrobeTab) => {
    setTab(nextTab);
    setRarityFilter('ALL');
  };

  useEffect(() => {
    setTab(initialTab);
    setRarityFilter('ALL');
  }, [initialTab]);

  useEffect(() => () => bus.emit('typing', false), []);

  // Chặn phím Escape đóng cả Tủ Đồ khi người chơi đang đổi tên ô bộ phối cá nhân
  useEffect(() => {
    if (editingSlotIdx === null) return;
    const onKeyCapture = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        const idx = editingSlotIdx;
        setSlotDrafts((prev) => {
          const next = [...prev];
          next[idx] = null;
          return next;
        });
        setEditingSlotIdx(null);
        bus.emit('typing', false);
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
    };
    window.addEventListener('keydown', onKeyCapture, true);
    return () => window.removeEventListener('keydown', onKeyCapture, true);
  }, [editingSlotIdx]);

  const permanentChibiId = resolveProfileChibiId(g.profile);
  const charModel = CHIBI_MODEL_BY_ID[permanentChibiId];
  const gender = g.profile.gender;
  const ownedSet = useMemo(() => new Set(g.cosmetics.owned), [g.cosmetics.owned]);

  // Danh sách các món đang thử trong giỏ thử đồ đa ô
  const activeTryEntries = useMemo(() => {
    const out: [CosmeticKind, string | null][] = [];
    for (const slot of ALL_SLOTS) {
      if (!(slot in trySlots)) continue;
      const val = trySlots[slot] ?? null;
      if (val !== (g.cosmetics[slot] ?? null)) {
        out.push([slot, val]);
      }
    }
    return out;
  }, [trySlots, g.cosmetics]);

  const tryItemDefs = useMemo(() => {
    const list: CosmeticDef[] = [];
    for (const [, val] of activeTryEntries) {
      if (typeof val === 'string' && COSMETIC_BY_ID[val]) {
        list.push(COSMETIC_BY_ID[val]);
      }
    }
    return list;
  }, [activeTryEntries]);

  const tryItemIds = useMemo(() => tryItemDefs.map((d) => d.id), [tryItemDefs]);
  const hasTry = activeTryEntries.length > 0;

  const batchQuote = useMemo(
    () => (tryItemIds.length > 0 ? quoteCosmeticsBatch(g, tryItemIds) : null),
    [g, tryItemIds],
  );

  const previewCos = useMemo(() => {
    if (!hasTry) return g.cosmetics;
    const next = { ...g.cosmetics };
    for (const [slot, val] of activeTryEntries) {
      next[slot] = val;
    }
    return next;
  }, [g.cosmetics, activeTryEntries, hasTry]);

  const previewLook = useMemo(
    () => heroLook({ ...g, cosmetics: previewCos }),
    [g, previewCos],
  );

  // Tính bậc phẩm cấp cao nhất của bộ trang phục đang hiển thị trên sân khấu để phát hào quang
  const highestPreviewRarity = useMemo<RodRarity | null>(() => {
    let best: RodRarity | null = null;
    let bestRank = -1;
    for (const slot of ALL_SLOTS) {
      const id = previewCos[slot];
      const def = id ? COSMETIC_BY_ID[id] : null;
      if (!def) continue;
      const rk = fullRarityRank(def.rarity);
      if (rk > bestRank) {
        bestRank = rk;
        best = def.rarity;
      }
    }
    return best;
  }, [previewCos]);

  const stageRarityAura =
    highestPreviewRarity && fullRarityRank(highestPreviewRarity) >= 2
      ? WARDROBE_RARITY_COLOR[highestPreviewRarity]
      : null;
  const stageRarityTier =
    highestPreviewRarity && fullRarityRank(highestPreviewRarity) >= 2
      ? highestPreviewRarity
      : null;

  const totalCompatible = useMemo(
    () => COSMETICS.filter((c) => fitsGender(c.id, gender)).length,
    [gender],
  );
  const ownedCompatible = useMemo(
    () => COSMETICS.filter((c) => fitsGender(c.id, gender) && ownedSet.has(c.id)).length,
    [gender, ownedSet],
  );
  const activeBonus = useMemo(() => cosmeticBonus(g), [g]);
  const previewBonus = useMemo(
    () => cosmeticBonus({ ...g, cosmetics: previewCos }),
    [g, previewCos],
  );

  // Đếm tổng / Mua Vàng / Kim Cương / Hộp Quà / Tủ đồ của tab hiện tại
  const tabKindCounts = useMemo(() => {
    if (tab === 'presets' || tab === 'boxes') return { all: 0, gold: 0, gems: 0, box: 0, owned: 0 };
    const kinds: CosmeticKind[] =
      tab === 'jewelry'
        ? jewSub === 'all'
          ? ['face', 'neck', 'ear']
          : [jewSub]
        : [tab as CosmeticKind];
    let all = 0;
    let gold = 0;
    let gems = 0;
    let box = 0;
    let owned = 0;
    for (const c of COSMETICS) {
      if (!kinds.includes(c.kind)) continue;
      if (!fitsGender(c.id, gender)) continue;
      all++;
      const acq = getCosmeticAcquisition(c);
      if (ownedSet.has(c.id)) owned++;
      if (acq === 'gold' || acq === 'free') gold++;
      else if (acq === 'gems') gems++;
      else if (acq === 'box') box++;
    }
    return { all, gold, gems, box, owned };
  }, [tab, jewSub, gender, ownedSet]);

  // Danh sách vật phẩm của tab hiện tại (trước bộ lọc rarity để đếm số lượng theo phẩm cấp)
  const tabBaseItems = useMemo(() => {
    if (tab === 'presets' || tab === 'boxes') return [];
    const kinds: CosmeticKind[] =
      tab === 'jewelry'
        ? jewSub === 'all'
          ? ['face', 'neck', 'ear']
          : [jewSub]
        : [tab as CosmeticKind];
    const q = normalizeSearch(searchQuery.trim());

    return COSMETICS.filter((c) => {
      if (!kinds.includes(c.kind)) return false;
      if (!fitsGender(c.id, gender)) return false;
      const acq = getCosmeticAcquisition(c);
      if (filter === 'owned' && !ownedSet.has(c.id)) return false;
      if (filter === 'gold' && acq !== 'gold' && acq !== 'free') return false;
      if (filter === 'gems' && acq !== 'gems') return false;
      if (filter === 'box' && acq !== 'box') return false;
      if (q) {
        const hay = normalizeSearch(`${c.name} ${c.desc} ${RARITY_NAME[c.rarity]} ${c.rarity}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tab, jewSub, gender, filter, ownedSet, searchQuery]);

  const rarityCounts = useMemo(() => {
    const counts: Record<RodRarity, number> = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0, MYTHIC: 0 };
    for (const it of tabBaseItems) counts[it.rarity]++;
    return counts;
  }, [tabBaseItems]);

  const items = useMemo(() => {
    const filtered =
      rarityFilter === 'ALL'
        ? tabBaseItems
        : tabBaseItems.filter((c) => c.rarity === rarityFilter);

    const priceVal = (c: CosmeticDef): number => {
      if (c.boxOnly) return 9_999_999;
      if (c.craftOnly) return 9_999_998;
      const p = cosmeticDirectPrice(c);
      if (p.gems && p.gems > 0) return 5_000_000 + p.gems * 10_000;
      return p.gold ?? 0;
    };

    return [...filtered].sort((a, b) => {
      if (sortMode === 'rarity') {
        const rDiff = fullRarityRank(b.rarity) - fullRarityRank(a.rarity);
        if (rDiff !== 0) return rDiff;
        return priceVal(b) - priceVal(a);
      }
      if (sortMode === 'price_asc') {
        const pDiff = priceVal(a) - priceVal(b);
        if (pDiff !== 0) return pDiff;
        return fullRarityRank(a.rarity) - fullRarityRank(b.rarity);
      }
      if (sortMode === 'price_desc') {
        const pDiff = priceVal(b) - priceVal(a);
        if (pDiff !== 0) return pDiff;
        return fullRarityRank(b.rarity) - fullRarityRank(a.rarity);
      }
      const aWorn = g.cosmetics[a.kind] === a.id ? 1 : 0;
      const bWorn = g.cosmetics[b.kind] === b.id ? 1 : 0;
      if (aWorn !== bWorn) return bWorn - aWorn;
      const aTrying = trySlots[a.kind] === a.id ? 1 : 0;
      const bTrying = trySlots[b.kind] === b.id ? 1 : 0;
      if (aTrying !== bTrying) return bTrying - aTrying;
      const aOwn = ownedSet.has(a.id) ? 1 : 0;
      const bOwn = ownedSet.has(b.id) ? 1 : 0;
      if (aOwn !== bOwn) return bOwn - aOwn;
      return fullRarityRank(a.rarity) - fullRarityRank(b.rarity);
    });
  }, [tabBaseItems, rarityFilter, sortMode, g.cosmetics, trySlots, ownedSet]);

  const canUnequipCurrentTab = useMemo(() => {
    if (tab === 'presets' || tab === 'boxes') return false;
    if (tab === 'jewelry') {
      const subTargets: CosmeticKind[] = jewSub === 'all' ? ['face', 'neck', 'ear'] : [jewSub];
      return subTargets.some((k) => Boolean(g.cosmetics[k]));
    }
    return Boolean(g.cosmetics[tab as CosmeticKind]);
  }, [tab, jewSub, g.cosmetics]);

  const activeBoxPool = useMemo(() => getFashionBoxPool(selectedBoxId, gender), [selectedBoxId, gender]);
  const anyFashionPityReady = useMemo(
    () => FASHION_BOXES.some((b) => getFashionBoxPity(g, b.id) >= FASHION_PITY_MAX),
    [g],
  );

  const jumpToBoxForItem = (item: CosmeticDef) => {
    sfx.click();
    const rec = findBestFashionBoxForItem(item);
    setSelectedBoxId(rec.id);
    setShowRegularPool(false);
    selectTab('boxes');
  };

  const handleOpenFashionBox = (boxId: string, count: number) => {
    const boxDef = FASHION_BOXES.find((b) => b.id === boxId);
    if (!boxDef) return;
    const results = apply((st) => openFashionBoxMany(st, boxId, count));
    if (!results) return;

    const newCount = results.filter((r) => !r.dup).length;
    const exclHit = results.some((r) => r.isExclusive && !r.dup);
    const highHit = results.some((r) => r.item.rarity === 'MYTHIC' || r.item.rarity === 'UR' || r.fromPity);
    if (exclHit || highHit) sfx.levelUp();
    else sfx.buy();

    setLastBoxPull({ nonce: Date.now(), boxName: boxDef.name, results });
    setSparkleKey((n) => n + 1);
    useGame.getState().saveNow();
    syncPersist();

    if (exclHit) {
      const topEx = results.find((r) => r.isExclusive && !r.dup)!;
      toast(`🎁 NỔ ĐỘC QUYỀN HỘP: ${topEx.item.emoji} ${topEx.item.name} [${topEx.item.rarity}] Vĩnh Viễn!`, 'ok');
    } else if (newCount > 0) {
      toast(`✨ Đã mở ×${count} ${boxDef.shortName} — nhận ${newCount} trang phục Vĩnh Viễn mới!`, 'ok');
    } else {
      const totG = results.reduce((s, r) => s + r.refundGold, 0);
      const totD = results.reduce((s, r) => s + r.refundGems, 0);
      toast(`✨ Mở ×${count} ${boxDef.shortName} — hoàn trùng ${formatDualPrice(totG, totD)}!`, 'ok');
    }
  };

  const syncPersist = () => {
    pushAllDebounced();
    void syncActiveCharacterToDb(useGame.getState().game);
  };

  const runAct = (fn: Parameters<typeof act>[0]) => {
    if (act(fn)) {
      setSparkleKey((n) => n + 1);
      syncPersist();
      return true;
    }
    return false;
  };

  const toggleTryItem = (item: CosmeticDef) => {
    sfx.click();
    setTrySlots((prev) => {
      const next = { ...prev };
      if (next[item.kind] === item.id) {
        delete next[item.kind];
      } else if (g.cosmetics[item.kind] === item.id) {
        delete next[item.kind];
      } else {
        next[item.kind] = item.id;
      }
      return next;
    });
    setSparkleKey((n) => n + 1);
  };

  const removeTrySlot = (slot: CosmeticKind) => {
    sfx.click();
    setTrySlots((prev) => {
      const next = { ...prev };
      delete next[slot];
      return next;
    });
  };

  const clearAllTry = () => {
    sfx.click();
    setTrySlots({});
  };

  const tryWholeSet = (slots: Partial<Record<CosmeticKind, string | null>>) => {
    sfx.click();
    setTrySlots(sanitizeSlotsForGender(slots, gender));
    setSparkleKey((n) => n + 1);
  };

  const handleEquipOrBuySingle = (c: CosmeticDef) => {
    if (ownedSet.has(c.id)) {
      if (runAct((st) => toggleCosmetic(st, c.id))) {
        sfx.click();
        setTrySlots((prev) => {
          if (prev[c.kind] !== c.id) return prev;
          const next = { ...prev };
          delete next[c.kind];
          return next;
        });
      }
    } else {
      if (runAct((st) => buyCosmeticDirect(st, c.id))) {
        sfx.buy();
        setTrySlots((prev) => {
          if (prev[c.kind] !== c.id) return prev;
          const next = { ...prev };
          delete next[c.kind];
          return next;
        });
      }
    }
  };

  const handleCommitTryCart = () => {
    if (!hasTry) return;
    const nullSlots = activeTryEntries
      .filter(([, val]) => val === null)
      .map(([slot]) => slot);

    if (tryItemIds.length === 0) {
      // Chỉ có các ô tháo bỏ
      if (
        runAct((st) => {
          for (const slot of nullSlots) st.cosmetics[slot] = null;
          return '✨ Đã cập nhật bộ trang phục!';
        })
      ) {
        sfx.click();
        setTrySlots({});
      }
      return;
    }

    const res = apply((st) => {
      const r = buyAndEquipCosmeticsBatch(st, tryItemIds);
      if (r.ok) {
        for (const slot of nullSlots) {
          st.cosmetics[slot] = null;
        }
      }
      return r;
    });

    if (!res) return;
    if (!res.ok) {
      toast(res.reason || 'Không thể hoàn tất mua & mặc bộ trang phục này.', 'err');
      return;
    }

    if (res.boughtCount > 0) {
      sfx.buy();
      const parts: string[] = [];
      if (res.totalGold > 0) parts.push(`🪙 ${fmt(res.totalGold)}`);
      if (res.totalGems > 0) parts.push(`💎 ${fmt(res.totalGems)}`);
      toast(
        `✨ Đã mua ${res.boughtCount} món (${parts.join(' · ')}) & mặc cả bộ lên nhân vật!`,
      );
    } else {
      sfx.click();
      toast(`👗 Đã mặc ngay ${tryItemIds.length} món trang phục!`);
    }
    setTrySlots({});
    setSparkleKey((n) => n + 1);
    syncPersist();
  };

  const handleBuyAndWearSet = (
    slots: Partial<Record<CosmeticKind, string | null>>,
    setName: string,
  ) => {
    const clean = sanitizeSlotsForGender(slots, gender);
    const ids = Object.values(clean).filter((v): v is string => typeof v === 'string' && !!v);
    const nulls = (Object.entries(clean) as [CosmeticKind, string | null | undefined][])
      .filter(([, v]) => v === null)
      .map(([k]) => k);

    const res = apply((st) => {
      const r = ids.length > 0 ? buyAndEquipCosmeticsBatch(st, ids) : { ok: true, boughtCount: 0, totalGold: 0, totalGems: 0 };
      if (r.ok) {
        for (const k of nulls) st.cosmetics[k] = null;
      }
      return r;
    });

    if (!res) return;
    if (!res.ok) {
      toast(res.reason || 'Không đủ tài nguyên để mua trọn bộ này.', 'err');
      return;
    }
    if (res.boughtCount > 0) {
      sfx.buy();
      toast(`✨ Đã mua ${res.boughtCount} món & mặc trọn bộ « ${setName} »!`);
    } else {
      sfx.click();
      toast(`✨ Đã thay bộ « ${setName} »!`);
    }
    setTrySlots({});
    setSparkleKey((n) => n + 1);
    syncPersist();
  };

  const handleUnequipTab = () => {
    if (!canUnequipCurrentTab) return;
    sfx.click();
    if (tab === 'jewelry') {
      const subTargets: CosmeticKind[] = jewSub === 'all' ? ['face', 'neck', 'ear'] : [jewSub];
      runAct((st) => {
        for (const k of subTargets) st.cosmetics[k] = null;
        return 'Đã tháo trang sức & kính';
      });
      setTrySlots((prev) => {
        const next = { ...prev };
        for (const k of subTargets) delete next[k];
        return next;
      });
    } else if (tab !== 'presets' && tab !== 'boxes') {
      const k = tab as CosmeticKind;
      runAct((st) => equipCosmeticSlot(st, k, null));
      setTrySlots((prev) => {
        const next = { ...prev };
        delete next[k];
        return next;
      });
    }
  };

  const handleRenameOrSaveSlot = (idx: number, rawName: string, hasExisting: boolean) => {
    sfx.click();
    const label = rawName.trim().slice(0, 18) || `Bộ phối #${idx + 1}`;
    if (hasExisting) {
      runAct((st) => {
        if (st.cosmetics.presets?.[idx]) {
          st.cosmetics.presets[idx] = { ...st.cosmetics.presets[idx], name: label };
          return `✏️ Đã đổi tên thành « ${label} »!`;
        }
        return saveOutfitPreset(st, idx, label);
      });
    } else {
      runAct((st) => saveOutfitPreset(st, idx, label));
    }
    setSlotDrafts((prev) => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
    setEditingSlotIdx(null);
    bus.emit('typing', false);
  };

  const savedPresets = g.cosmetics.presets ?? [];

  const makePreviewLook = (slots: Partial<Record<CosmeticKind, string | null>>) =>
    lookOf({
      chibiId: permanentChibiId,
      gender: g.profile.gender,
      skin: g.profile.skin,
      hair: g.profile.hair,
      hairStyle: (g.profile.hairStyle || 'short') as HairStyle,
      eyes: g.profile.eyes,
      eyeStyle: g.profile.eyeStyle || 'sparkle',
      cloth: g.profile.cloth,
      armor: null,
      cosmetics: sanitizeSlotsForGender(slots, gender),
    });

  const toBuyCount = batchQuote?.toBuy.length ?? 0;
  const lockedBoxItems = batchQuote?.lockedBox ?? [];
  const lockedForgeItems = batchQuote?.lockedForge ?? [];
  const hasLockedExclusive = lockedBoxItems.length > 0 || lockedForgeItems.length > 0;
  const canAffordBatch = batchQuote ? batchQuote.canAfford : true;
  const batchShortfallText = batchQuote
    ? formatDualShortfall(batchQuote.totalGold, batchQuote.totalGems, g.gold, g.gems)
    : '';

  const curPoseObj = STAGE_POSES.find((p) => p.id === animMode) ?? STAGE_POSES[0];
  const curBgObj = STAGE_BACKDROPS.find((b) => b.id === backdrop) ?? STAGE_BACKDROPS[0];
  const cyclePose = () => {
    sfx.click();
    const idx = STAGE_POSES.findIndex((p) => p.id === animMode);
    setAnimMode(STAGE_POSES[(idx + 1) % STAGE_POSES.length].id);
  };
  const cycleBackdrop = () => {
    sfx.click();
    const idx = STAGE_BACKDROPS.findIndex((b) => b.id === backdrop);
    setBackdrop(STAGE_BACKDROPS[(idx + 1) % STAGE_BACKDROPS.length].id);
  };

  return (
    <div className="wd-root">
      <style>{WARDROBE_CSS}</style>

      {/* ==================== LEFT LUXURY DRESSING STAGE COLUMN ==================== */}
      <aside className="wd-stage-col">
        {/* Top Wallet, Identity & Collection Strip */}
        <div className="wd-top-bar">
          <div className="wd-wallet-pills">
            <span className="wd-pill gold" title="Vàng hiện có">🪙 {fmt(g.gold)}</span>
            <span className="wd-pill gem" title="Kim cương hiện có">💎 {fmt(g.gems)}</span>
            <span className="wd-pill count" title="Số trang phục đã sở hữu">
              👗 {ownedCompatible}/{totalCompatible}
            </span>
          </div>
          <span className="wd-id-chip">
            {charModel?.name ?? 'Cần Thủ'}
          </span>
        </div>

        {/* Interactive Lakeside Pier Stage */}
        <div
          className={`wd-stage-box bg-${backdrop} ${stageRarityAura ? 'has-aura' : ''}`}
          style={stageRarityAura ? { ['--aura' as string]: stageRarityAura } : undefined}
        >
          <div className="wd-sky-orb" />
          <div className="wd-sky-stars" />
          <div className="wd-lake-water" />
          <div className="wd-pier-deck" />
          {stageRarityAura && <div className="wd-stage-aura-glow" aria-hidden="true" />}

          {/* Subtle Backdrop Cycle Pill (top-left) */}
          <button
            type="button"
            className="wd-stage-bg-pill"
            onClick={cycleBackdrop}
            title={`Đổi cảnh nền (${curBgObj.label})`}
          >
            {curBgObj.icon}
          </button>

          {/* Rarity Aura Chip (top-right, only SR+) */}
          {highestPreviewRarity && fullRarityRank(highestPreviewRarity) >= 2 && (
            <span
              className="wd-aura-float"
              style={{ ['--ac' as string]: WARDROBE_RARITY_COLOR[highestPreviewRarity] }}
              title={`Hào quang bậc ${RARITY_NAME[highestPreviewRarity]}`}
            >
              ✦ {highestPreviewRarity}
            </span>
          )}

          <div className="wd-doll-wrap">
            <HeroDoll
              look={previewLook}
              chibiId={permanentChibiId}
              held={g.fishingGear.rod || 'rod_bamboo'}
              wings={previewCos.wings}
              pet={previewCos.pet}
              scale={4.5}
              dir={view}
              onDirChange={setView}
              walk={animMode === 'walk'}
              pose={animMode}
              expr={animMode === 'reel' || animMode === 'cast' ? 'effort' : hasTry ? 'happy' : 'normal'}
              zoom={zoom}
              sparkleKey={sparkleKey}
              rarityAura={stageRarityTier}
              showControls={false}
            />
          </div>
        </div>

        {/* 1 Tight Compact Stage Control Row: Trước / Sau · Cận cảnh · Tư thế */}
        <div className="wd-ctrl-row" role="group" aria-label="Điều khiển góc nhìn và tư thế">
          <div className="wd-dir-seg">
            <button
              type="button"
              className={`wd-ctrl-btn ${view !== 'up' ? 'on' : ''}`}
              onClick={() => {
                sfx.click();
                setView((v) => (v === 'down' ? 'side' : v === 'side' ? 'left' : 'down'));
              }}
              title="Mặt trước (bấm lại để xoay góc nghiêng)"
            >
              Trước
            </button>
            <button
              type="button"
              className={`wd-ctrl-btn ${view === 'up' ? 'on' : ''}`}
              onClick={() => {
                sfx.click();
                setView('up');
              }}
              title="Xem mặt sau (cánh, ba-lô)"
            >
              Sau
            </button>
          </div>
          <button
            type="button"
            className={`wd-ctrl-btn ${zoom === 'closeup' ? 'on gold' : ''}`}
            onClick={() => {
              sfx.click();
              setZoom((z) => (z === 'full' ? 'closeup' : 'full'));
            }}
            title={zoom === 'closeup' ? 'Xem toàn thân' : 'Phóng to cận cảnh'}
          >
            🔎 {zoom === 'closeup' ? 'Toàn thân' : 'Cận cảnh'}
          </button>
          <button
            type="button"
            className={`wd-ctrl-btn ${animMode !== 'idle' ? 'on' : ''}`}
            onClick={cyclePose}
            title="Đổi tư thế (Đứng → Đi bộ → Quăng → Giật)"
          >
            {curPoseObj.icon} {curPoseObj.label}
          </button>
        </div>

        {/* Active / Preview Bonus Strip (ONLY when bonus > 0) */}
        {(previewBonus.speed > 0 || previewBonus.gold > 0) && (
          <div className="wd-bonus-strip" title={hasTry ? 'Chỉ số dự kiến với bộ đang thử' : 'Tổng chỉ số trang phục đang mặc'}>
            {previewBonus.speed > 0 && (
              <span className={hasTry && previewBonus.speed !== activeBonus.speed ? 'delta' : ''}>
                👟 +{Math.round(previewBonus.speed * 100)}%
              </span>
            )}
            {previewBonus.gold > 0 && (
              <span className={hasTry && previewBonus.gold !== activeBonus.gold ? 'delta' : ''}>
                🪙 +{Math.round(previewBonus.gold * 1000) / 10}%
              </span>
            )}
          </div>
        )}

        {/* Polished 10-Slot Equipment Grid ("Đang mặc") */}
        <div className="wd-equipped-box">
          <div className="wd-equipped-head">
            <span>Đang mặc</span>
          </div>
          <div className="wd-equipped-chips">
            {SLOT_META.map(({ slot, label, tab: targetTab, jewSub: targetSub }) => {
              const wornId = g.cosmetics[slot] ?? null;
              const wornDef = wornId ? COSMETIC_BY_ID[wornId] : null;
              const isSlotTrying = slot in trySlots && trySlots[slot] !== wornId;
              const tryDef = isSlotTrying && trySlots[slot] ? COSMETIC_BY_ID[trySlots[slot]!] : null;
              const displayDef = tryDef ?? wornDef;
              const rCol = displayDef ? WARDROBE_RARITY_COLOR[displayDef.rarity] : undefined;

              return (
                <div
                  key={slot}
                  role="button"
                  tabIndex={0}
                  className={`wd-slot-chip ${wornDef ? 'worn' : 'empty'} ${isSlotTrying ? 'trying' : ''}`}
                  style={rCol ? { ['--rc' as string]: rCol } : undefined}
                  title={
                    isSlotTrying
                      ? `Đang thử: ${tryDef ? tryDef.name : 'Trống'} — Bấm để xem danh mục ${label}`
                      : wornDef
                        ? `Đang mặc: ${wornDef.name} (${RARITY_NAME[wornDef.rarity]}) — Bấm để đổi`
                        : `Chưa mặc ${label} — Bấm để chọn`
                  }
                  onClick={() => {
                    sfx.click();
                    selectTab(targetTab);
                    if (targetSub) setJewSub(targetSub);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      sfx.click();
                      selectTab(targetTab);
                      if (targetSub) setJewSub(targetSub);
                    }
                  }}
                >
                  <span className="wd-slot-k">{label}</span>
                  <span className="wd-slot-v">
                    {isSlotTrying ? (tryDef ? `✦ ${tryDef.name}` : '✦ Bỏ trống') : wornDef ? wornDef.name : 'Trống'}
                  </span>
                  {isSlotTrying ? (
                    <button
                      type="button"
                      className="wd-slot-xbtn tryx"
                      title="Bỏ thử ô này"
                      aria-label={`Bỏ thử ô ${label}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeTrySlot(slot);
                      }}
                    >
                      ↺
                    </button>
                  ) : wornDef ? (
                    <button
                      type="button"
                      className="wd-slot-xbtn"
                      title={`Tháo ${wornDef.name}`}
                      aria-label={`Tháo ${wornDef.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        sfx.click();
                        runAct((st) => equipCosmeticSlot(st, slot, null));
                      }}
                    >
                      ✕
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>
      </aside>

      {/* ==================== RIGHT FLAGSHIP BOUTIQUE COLUMN ==================== */}
      <section className="wd-catalog-col">
        {/* 10 Category Pills on 1 Clean Scrollable Row */}
        <nav className="wd-tabs" role="tablist" aria-label="Danh mục tủ đồ">
          {TABS.map((t) => {
            const tabHasTry =
              t.kinds?.some((k) => k in trySlots && trySlots[k] !== (g.cosmetics[k] ?? null)) ?? false;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                data-tab={t.id}
                className={`wd-tab ${t.id === 'boxes' ? 'is-box-tab' : ''} ${tab === t.id ? 'on' : ''} ${tabHasTry ? 'has-try' : ''}`}
                onClick={() => {
                  sfx.click();
                  selectTab(t.id);
                }}
              >
                <span>{t.icon}</span>
                <span>{t.label}</span>
                {t.id === 'boxes' && anyFashionPityReady && <em className="wd-tab-pity">100%</em>}
                {tabHasTry && <i className="wd-tab-dot" aria-hidden="true" />}
              </button>
            );
          })}
        </nav>

        {/* ---------- TAB: BỘ PHỐI (Box-Exclusive Sets + Luxury Sets + Curated Sets + Free Sets + 4 Saved Slots) ---------- */}
        {tab === 'presets' && (
          <div className="wd-scroll-body">
            {/* -1. 2 Bộ Tuyệt Tác Độc Quyền Mở Hộp Thời Trang */}
            <div className="wd-sec-head">
              <h4>🎁 Bộ Độc Quyền Mở Hộp (Không Bán Thẳng)</h4>
            </div>

            <div className="wd-new-luxury-grid cols-2">
              {BOX_OUTFIT_PRESETS.map((preset) => {
                const resolvedSlots = sanitizeSlotsForGender(preset.slots, gender);
                const setItemIds = Object.values(resolvedSlots).filter(
                  (v): v is string => typeof v === 'string' && !!v,
                );
                const ownedPieces = setItemIds.filter((id) => ownedSet.has(id)).length;
                const allOwned = ownedPieces >= setItemIds.length && setItemIds.length > 0;
                const accent = preset.accent || '#fb7185';
                const isMatching =
                  allOwned &&
                  setItemIds.every((id) => {
                    const d = COSMETIC_BY_ID[id];
                    return d ? g.cosmetics[d.kind] === id : true;
                  });

                return (
                  <div
                    key={preset.id}
                    className={`wd-new-lux-card is-box-set ${isMatching ? 'active' : ''}`}
                    style={{ ['--rc' as string]: accent }}
                    title={`${preset.name} — ${preset.desc}`}
                  >
                    <div className="wd-new-lux-top">
                      <span className="wd-new-lux-badge">{preset.badge}</span>
                      <span className={`wd-set-price ${allOwned ? '' : 'is-box'}`}>
                        {allOwned ? '✓ Đủ bộ' : `🎁 ${ownedPieces}/${setItemIds.length} món`}
                      </span>
                    </div>

                    <div className="wd-new-lux-body">
                      <div className="wd-preset-avatar lux-lg">
                        <AvatarView
                          chibiId={permanentChibiId}
                          look={makePreviewLook(resolvedSlots)}
                          scale={2.45}
                          showWings
                          showPet
                          animate={false}
                        />
                      </div>
                      <div className="wd-preset-meta">
                        <b>{preset.name}</b>
                        <span className="wd-box-set-hint">Chỉ nhận khi mở Hộp Thời Trang</span>
                      </div>
                    </div>

                    <div className="wd-preset-actions wd-new-lux-actions">
                      <button
                        type="button"
                        className="wd-btn try"
                        onClick={() => tryWholeSet(resolvedSlots)}
                      >
                        Thử bộ
                      </button>
                      {allOwned ? (
                        <button
                          type="button"
                          className={`wd-btn ${isMatching ? 'worn' : 'primary'}`}
                          onClick={() => handleBuyAndWearSet(resolvedSlots, preset.name)}
                        >
                          {isMatching ? '✓ Đang mặc' : 'Mặc trọn bộ'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="wd-btn box-cta"
                          onClick={() => {
                            sfx.click();
                            setSelectedBoxId(preset.recommendedBoxId || 'fbox_mythic_outfit');
                            selectTab('boxes');
                          }}
                        >
                          🎁 Săn Trong Hộp
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 0. 3 Brand-New Event & Luxury Signature Collections */}
            <div className="wd-sec-head" style={{ marginTop: 14 }}>
              <h4>🌟 Bộ Hàng Hiệu (🪙 Vàng & 💎 Kim Cương)</h4>
            </div>

            <div className="wd-new-luxury-grid">
              {LUXURY_OUTFIT_PRESETS.map((preset) => {
                const resolvedSlots = sanitizeSlotsForGender(preset.slots, gender);
                const setItemIds = Object.values(resolvedSlots).filter(
                  (v): v is string => typeof v === 'string' && !!v,
                );
                const quote = quoteCosmeticsBatch(g, setItemIds);
                const missingCount = quote.toBuy.length;
                const shortTxt = formatDualShortfall(quote.totalGold, quote.totalGems, g.gold, g.gems);
                const accent = preset.accent || '#fbbf24';
                const isMatching = setItemIds.every((id) => {
                  const d = COSMETIC_BY_ID[id];
                  return d ? g.cosmetics[d.kind] === id : true;
                });

                return (
                  <div
                    key={preset.id}
                    className={`wd-new-lux-card ${isMatching ? 'active' : ''}`}
                    style={{ ['--rc' as string]: accent }}
                    title={`${preset.name} — ${preset.desc}`}
                  >
                    <div className="wd-new-lux-top">
                      <span className="wd-new-lux-badge">{preset.badge}</span>
                      <span
                        className={`wd-set-price ${quote.totalGems > 0 && quote.totalGold === 0 ? 'is-gem' : ''} ${!isMatching && missingCount > 0 && !quote.canAfford ? 'short' : ''}`}
                      >
                        {missingCount === 0
                          ? '✓ Đủ bộ'
                          : formatDualPrice(quote.totalGold, quote.totalGems)}
                      </span>
                    </div>

                    <div className="wd-new-lux-body">
                      <div className="wd-preset-avatar lux-lg">
                        <AvatarView
                          chibiId={permanentChibiId}
                          look={makePreviewLook(resolvedSlots)}
                          scale={2.45}
                          showWings
                          showPet
                          animate={false}
                        />
                      </div>
                      <div className="wd-preset-meta">
                        <b>{preset.name}</b>
                        {!isMatching && missingCount > 0 && !quote.canAfford && shortTxt && (
                          <span className="wd-shortfall-inline">{shortTxt}</span>
                        )}
                      </div>
                    </div>

                    <div className="wd-preset-actions wd-new-lux-actions">
                      <button
                        type="button"
                        className="wd-btn try"
                        onClick={() => tryWholeSet(resolvedSlots)}
                      >
                        Thử bộ
                      </button>
                      <button
                        type="button"
                        className={`wd-btn ${isMatching ? 'worn' : missingCount === 0 ? 'primary' : quote.totalGems > 0 ? 'gem-buy' : 'buy'}`}
                        disabled={!isMatching && missingCount > 0 && !quote.canAfford}
                        title={!isMatching && missingCount > 0 && !quote.canAfford && shortTxt ? shortTxt : undefined}
                        onClick={() => handleBuyAndWearSet(resolvedSlots, preset.name)}
                      >
                        {isMatching ? '✓ Đang mặc' : missingCount === 0 ? 'Mặc' : `Mua (${missingCount})`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 1. Official Curated Luxury Collections */}
            <div className="wd-sec-head" style={{ marginTop: 14 }}>
              <h4>✨ Bộ Sưu Tập</h4>
            </div>

            <div className="wd-presets-grid">
              {CURATED_THEME_SETS.map((theme) => {
                const resolvedSlots = sanitizeSlotsForGender(theme.slots(gender), gender);
                const setItemIds = Object.values(resolvedSlots).filter(
                  (v): v is string => typeof v === 'string' && !!v,
                );
                const quote = quoteCosmeticsBatch(g, setItemIds);
                const missingCount = quote.toBuy.length;
                const shortTxt = formatDualShortfall(quote.totalGold, quote.totalGems, g.gold, g.gems);
                const rCol = WARDROBE_RARITY_COLOR[theme.rarity];
                const isMatching = setItemIds.every((id) => {
                  const d = COSMETIC_BY_ID[id];
                  return d ? g.cosmetics[d.kind] === id : true;
                });

                return (
                  <div
                    key={theme.id}
                    className={`wd-preset-card luxury ${isMatching ? 'active' : ''}`}
                    style={{ ['--rc' as string]: rCol }}
                    title={`${theme.name} — ${theme.desc}`}
                  >
                    <div className="wd-preset-avatar">
                      <AvatarView
                        chibiId={permanentChibiId}
                        look={makePreviewLook(resolvedSlots)}
                        scale={2.35}
                        showWings
                        showPet
                        animate={false}
                      />
                    </div>
                    <div className="wd-preset-meta">
                      <div className="wd-preset-top-row">
                        <span className="wd-preset-badge" style={{ borderColor: rCol, color: rCol }}>
                          {theme.rarity}
                        </span>
                        <span
                          className={`wd-set-price ${quote.totalGems > 0 && quote.totalGold === 0 ? 'is-gem' : ''} ${!isMatching && missingCount > 0 && !quote.canAfford ? 'short' : ''}`}
                        >
                          {missingCount === 0
                            ? '✓ Đủ'
                            : formatDualPrice(quote.totalGold, quote.totalGems)}
                        </span>
                      </div>
                      <b>{theme.name}</b>
                      {!isMatching && missingCount > 0 && !quote.canAfford && shortTxt && (
                        <span className="wd-shortfall-inline">{shortTxt}</span>
                      )}
                      <div className="wd-preset-actions">
                        <button
                          type="button"
                          className="wd-btn try"
                          onClick={() => tryWholeSet(resolvedSlots)}
                        >
                          Thử
                        </button>
                        <button
                          type="button"
                          className={`wd-btn ${isMatching ? 'worn' : missingCount === 0 ? 'primary' : quote.totalGems > 0 ? 'gem-buy' : 'buy'}`}
                          disabled={!isMatching && missingCount > 0 && !quote.canAfford}
                          title={!isMatching && missingCount > 0 && !quote.canAfford && shortTxt ? shortTxt : undefined}
                          onClick={() => handleBuyAndWearSet(resolvedSlots, theme.name)}
                        >
                          {isMatching ? '✓ Mặc' : missingCount === 0 ? 'Mặc' : `Mua (${missingCount})`}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 2. 6 Free Starter Presets */}
            <div className="wd-sec-head" style={{ marginTop: 14 }}>
              <h4>🎁 Bộ Tân Thủ</h4>
            </div>

            <div className="wd-presets-grid">
              {STARTER_OUTFIT_PRESETS.map((preset) => {
                const resolvedSlots = sanitizeSlotsForGender(preset.slots, gender);
                const isMatching = Object.entries(resolvedSlots).every(([k, v]) => {
                  if (!v) return !g.cosmetics[k as CosmeticKind];
                  return g.cosmetics[k as CosmeticKind] === v;
                });
                return (
                  <div
                    key={preset.id}
                    className={`wd-preset-card ${isMatching ? 'active' : ''}`}
                    title={`${preset.name} — ${preset.desc}`}
                  >
                    <div className="wd-preset-avatar">
                      <AvatarView
                        chibiId={permanentChibiId}
                        look={makePreviewLook(resolvedSlots)}
                        scale={2.35}
                        animate={false}
                      />
                    </div>
                    <div className="wd-preset-meta">
                      <span className="wd-preset-badge">{preset.badge}</span>
                      <b>{preset.name}</b>
                      <div className="wd-preset-actions">
                        <button
                          type="button"
                          className="wd-btn try"
                          onClick={() => tryWholeSet(resolvedSlots)}
                        >
                          Thử
                        </button>
                        <button
                          type="button"
                          className={`wd-btn ${isMatching ? 'worn' : 'primary'}`}
                          onClick={() => {
                            sfx.click();
                            setTrySlots({});
                            runAct((st) => applyOutfitPreset(st, resolvedSlots, preset.name));
                          }}
                        >
                          {isMatching ? '✓ Mặc' : 'Mặc'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* 3. 4 Personal Saved Outfits */}
            <div className="wd-sec-head" style={{ marginTop: 14 }}>
              <h4>💾 Lưu Cá Nhân (4)</h4>
            </div>

            <div className="wd-custom-grid">
              {[0, 1, 2, 3].map((idx) => {
                const saved = savedPresets[idx];
                const savedSlots = saved
                  ? sanitizeSlotsForGender(
                      saved.slots as Partial<Record<CosmeticKind, string | null>>,
                      gender,
                    )
                  : null;
                const savedLook = savedSlots ? makePreviewLook(savedSlots) : null;
                const rawInputValue = slotDrafts[idx] !== null ? slotDrafts[idx]! : saved?.name ?? '';
                const draftName = rawInputValue.trim() || saved?.name || `Bộ phối #${idx + 1}`;
                return (
                  <div key={idx} className={`wd-custom-card ${saved ? 'filled' : ''}`}>
                    <div className="wd-custom-preview">
                      {savedLook ? (
                        <AvatarView
                          chibiId={permanentChibiId}
                          look={savedLook}
                          scale={2.15}
                          showWings
                          showPet
                          animate={false}
                        />
                      ) : (
                        <div className="wd-custom-empty">
                          <span>👗</span>
                          <small>Ô #{idx + 1}</small>
                        </div>
                      )}
                    </div>
                    <div className="wd-custom-info">
                      <input
                        type="text"
                        className="wd-custom-input"
                        value={rawInputValue}
                        placeholder={`Bộ phối #${idx + 1}`}
                        maxLength={18}
                        aria-label={`Tên bộ phối cá nhân #${idx + 1}`}
                        onFocus={() => {
                          bus.emit('typing', true);
                          setEditingSlotIdx(idx);
                          if (slotDrafts[idx] === null) {
                            setSlotDrafts((prev) => {
                              const next = [...prev];
                              next[idx] = saved?.name ?? '';
                              return next;
                            });
                          }
                        }}
                        onBlur={() => {
                          bus.emit('typing', false);
                          setEditingSlotIdx((cur) => (cur === idx ? null : cur));
                          setSlotDrafts((prev) => {
                            if (prev[idx] === (saved?.name ?? '')) {
                              const next = [...prev];
                              next[idx] = null;
                              return next;
                            }
                            return prev;
                          });
                        }}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSlotDrafts((prev) => {
                            const next = [...prev];
                            next[idx] = val;
                            return next;
                          });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            e.stopPropagation();
                            handleRenameOrSaveSlot(idx, rawInputValue, Boolean(saved));
                            e.currentTarget.blur();
                          } else if (e.key === 'Escape') {
                            e.preventDefault();
                            e.stopPropagation();
                            e.nativeEvent.stopImmediatePropagation();
                            setSlotDrafts((prev) => {
                              const next = [...prev];
                              next[idx] = null;
                              return next;
                            });
                            setEditingSlotIdx(null);
                            bus.emit('typing', false);
                            e.currentTarget.blur();
                          }
                        }}
                      />
                      <div className="wd-custom-btns">
                        <button
                          type="button"
                          className="wd-btn ghost"
                          onClick={() => {
                            sfx.click();
                            runAct((st) => saveOutfitPreset(st, idx, draftName));
                            setSlotDrafts((prev) => {
                              const next = [...prev];
                              next[idx] = null;
                              return next;
                            });
                          }}
                        >
                          Lưu bộ đang mặc
                        </button>
                        {saved && savedSlots && (
                          <div className="wd-custom-row-btns">
                            <button
                              type="button"
                              className="wd-btn try"
                              onClick={() => tryWholeSet(savedSlots)}
                            >
                              Thử
                            </button>
                            <button
                              type="button"
                              className="wd-btn primary"
                              onClick={() => {
                                sfx.click();
                                setTrySlots({});
                                runAct((st) => applyOutfitPreset(st, savedSlots, saved.name));
                              }}
                            >
                              Mặc lại
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ---------- TAB: 🎁 MỞ HỘP THỜI TRANG (4 HỘP PHÂN LOẠI RÕ RÀNG · 100% VĨNH VIỄN · KHÍ VẬN 0→100) ---------- */}
        {tab === 'boxes' && (() => {
          const box = activeBoxPool.box;
          const isGemBox = Boolean(box.priceGems && box.priceGems > 0);
          const unit = isGemBox ? box.priceGems! : box.priceGold ?? 0;
          const curSym = isGemBox ? '💎' : '🪙';
          const balance = isGemBox ? g.gems : g.gold;
          const can1 = balance >= unit;
          const can5 = balance >= unit * 5;
          const pity = getFashionBoxPity(g, box.id);
          const pityReady = pity >= FASHION_PITY_MAX;
          const ownedExclCount = activeBoxPool.exclusive.filter((it) => ownedSet.has(it.id)).length;
          const sortedExcl = [...activeBoxPool.exclusive].sort(
            (a, b) => fullRarityRank(b.rarity) - fullRarityRank(a.rarity),
          );
          const sortedReg = [...activeBoxPool.regular].sort(
            (a, b) => fullRarityRank(b.rarity) - fullRarityRank(a.rarity),
          );
          const oddsList = (Object.entries(box.odds) as [RodRarity, number][]).filter(([, p]) => p > 0);

          return (
            <div className="wd-scroll-body wd-fbox-body">
              {/* 4 Thẻ Chọn Hộp Thời Trang Phân Loại */}
              <div className="wd-fbox-grid" role="tablist" aria-label="Chọn loại Hộp Thời Trang">
                {FASHION_BOXES.map((b) => {
                  const active = b.id === box.id;
                  const bGem = Boolean(b.priceGems && b.priceGems > 0);
                  const bPrice = bGem ? b.priceGems! : b.priceGold ?? 0;
                  const bPity = getFashionBoxPity(g, b.id);
                  const bReady = bPity >= FASHION_PITY_MAX;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`wd-fbox-tab ${active ? 'on' : ''} ${bGem ? 'is-vip' : ''}`}
                      style={{ ['--fc' as string]: b.accent }}
                      onClick={() => {
                        sfx.click();
                        setSelectedBoxId(b.id);
                        setShowRegularPool(false);
                      }}
                    >
                      <div className="wd-fbt-top">
                        <span className="wd-fbt-ico">{b.emoji}</span>
                        <span className={`wd-fbt-price ${bGem ? 'gem' : 'gold'}`}>
                          {bGem ? '💎' : '🪙'} {fmt(bPrice)}
                        </span>
                      </div>
                      <b className="wd-fbt-name">{b.shortName}</b>
                      <div className="wd-fbt-pity">
                        <div className="wd-fbt-track">
                          <i style={{ width: `${Math.min(100, (bPity / FASHION_PITY_MAX) * 100)}%` }} />
                        </div>
                        <small className={bReady ? 'ready' : ''}>
                          {bReady ? '🌟100%' : `🌟${bPity}/100`}
                        </small>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Sân khấu Hộp Thời Trang Đang Chọn */}
              <div className="wd-fbox-hero" style={{ ['--fc' as string]: box.accent }}>
                <div className="wd-fbh-top">
                  <span className="wd-fbh-only">{box.onlyTag}</span>
                  <span className="wd-fbh-perm">♾️ 100% Vĩnh Viễn</span>
                </div>
                <div className="wd-fbh-head">
                  <div className="wd-fbh-emblem">{box.emoji}</div>
                  <div className="wd-fbh-copy">
                    <div className="wd-fbh-title-row">
                      <h4>{box.name}</h4>
                      <span className="wd-fbh-badge">{box.badge}</span>
                    </div>
                    <p>{box.desc}</p>
                    <div className="wd-fbh-odds">
                      {oddsList.map(([r, p]) => (
                        <span
                          key={r}
                          className="wd-fbh-odd-chip"
                          style={{ color: WARDROBE_RARITY_COLOR[r], borderColor: `${WARDROBE_RARITY_COLOR[r]}66` }}
                        >
                          {r} <b>{pct(p)}</b>
                        </span>
                      ))}
                      <span className="wd-fbh-odd-chip excl">
                        🎁 Độc quyền: <b>{ownedExclCount}/{activeBoxPool.exclusive.length}</b>
                      </span>
                    </div>
                  </div>
                </div>

                {/* Thanh Khí Vận Độc Quyền (0→100) */}
                <div className={`wd-fbh-pity ${pityReady ? 'ready' : ''}`}>
                  <div className="wd-fbh-pity-row">
                    <span>
                      🌟 Khí Vận Độc Quyền ({box.shortName}):{' '}
                      <b>
                        {pity}/{FASHION_PITY_MAX}
                      </b>
                    </span>
                    <small>+{box.pityGain} điểm / lượt</small>
                  </div>
                  <div className="wd-fbh-pity-bar" role="progressbar" aria-valuenow={pity} aria-valuemin={0} aria-valuemax={FASHION_PITY_MAX}>
                    <div style={{ width: `${Math.min(100, (pity / FASHION_PITY_MAX) * 100)}%` }} />
                    <span>
                      {pityReady
                        ? '✨ ĐẦY 100% — LƯỢT TỚI CHẮC CHẮN NỔ 1 MÓN ĐỘC QUYỀN HỘP CHƯA SỞ HỮU!'
                        : `Đầy 100 chắc chắn nổ Độc Quyền Hộp chưa sở hữu (còn ${FASHION_PITY_MAX - pity} điểm)`}
                    </span>
                  </div>
                </div>

                {/* Nút Mở ×1 & ×5 */}
                <div className="wd-fbh-actions">
                  <button
                    type="button"
                    className={`wd-fbh-btn ${!can1 ? 'short' : isGemBox ? 'gem' : 'gold'}`}
                    disabled={!can1}
                    onClick={() => handleOpenFashionBox(box.id, 1)}
                  >
                    <span>🎁 Mở ×1 Hộp</span>
                    <b>{can1 ? `${curSym} ${fmt(unit)}` : `Thiếu ${curSym} ${fmt(unit - balance)}`}</b>
                  </button>
                  <button
                    type="button"
                    className={`wd-fbh-btn multi ${!can5 ? 'short' : isGemBox ? 'mythic' : 'gold-hi'}`}
                    disabled={!can5}
                    onClick={() => handleOpenFashionBox(box.id, 5)}
                  >
                    <span>✨ Mở ×5 Hộp (+{Math.min(FASHION_PITY_MAX, box.pityGain * 5)} 🌟)</span>
                    <b>{can5 ? `${curSym} ${fmt(unit * 5)}` : `Cần ${curSym} ${fmt(unit * 5)}`}</b>
                  </button>
                </div>
              </div>

              {/* Khay kết quả mở hộp gần nhất — bấm Mặc Ngay hoặc Thử trực tiếp */}
              {lastBoxPull && lastBoxPull.results.length > 0 && (
                <div key={lastBoxPull.nonce} className="wd-fbox-res">
                  <div className="wd-fbr-head">
                    <b>🎉 Kết quả mở {lastBoxPull.boxName} ({lastBoxPull.results.length} lượt)</b>
                    <button type="button" className="wd-fbr-x" onClick={() => setLastBoxPull(null)}>
                      Đóng
                    </button>
                  </div>
                  <div className="wd-fbr-grid">
                    {lastBoxPull.results.map((r, idx) => {
                      const col = WARDROBE_RARITY_COLOR[r.item.rarity];
                      const isWorn = g.cosmetics[r.item.kind] === r.item.id;
                      return (
                        <div
                          key={`${r.item.id}_${idx}`}
                          className={`wd-fbr-card ${r.isExclusive ? 'is-excl' : ''} ${r.dup ? 'is-dup' : ''}`}
                          style={{ ['--rc' as string]: col }}
                        >
                          <div className="wd-fbr-top">
                            <span style={{ color: col }}>{r.item.rarity}</span>
                            {r.fromPity ? (
                              <em className="pity">🌟 Khí Vận</em>
                            ) : r.isExclusive ? (
                              <em className="excl">🎁 Độc Quyền</em>
                            ) : r.dup ? (
                              <em className="dup">Trùng</em>
                            ) : (
                              <em className="new">MỚI!</em>
                            )}
                          </div>
                          <div className="wd-fbr-art" onClick={() => toggleTryItem(r.item)}>
                            <CosmeticThumb kind={r.item.kind} id={r.item.id} size={52} />
                          </div>
                          <b title={r.item.name}>{r.item.name}</b>
                          {r.dup ? (
                            <span className="wd-fbr-refund">
                              +{formatDualPrice(r.refundGold, r.refundGems)}
                            </span>
                          ) : (
                            <button
                              type="button"
                              className={`wd-btn ${isWorn ? 'worn' : 'equip'} wd-fbr-btn`}
                              onClick={() => handleEquipOrBuySingle(r.item)}
                            >
                              {isWorn ? '✓ Đang mặc' : 'Mặc ngay'}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Nhóm 1: Các Món Độc Quyền Hộp (KHÔNG BÁN THẲNG — Bấm Thử ngay lên nhân vật!) */}
              <div className="wd-fbox-pool-sec">
                <div className="wd-sec-head">
                  <h4>
                    🌟 Độc Quyền Hộp Này — Không Bán Thẳng ({ownedExclCount}/{sortedExcl.length})
                  </h4>
                  <span className="wd-fbox-tip">Bấm vào từng món để mặc thử ngay bên trái!</span>
                </div>
                <div className="wd-fbox-pool-grid">
                  {sortedExcl.map((it) => {
                    const col = WARDROBE_RARITY_COLOR[it.rarity];
                    const owned = ownedSet.has(it.id);
                    const trying = trySlots[it.kind] === it.id;
                    const bonuses = bonusTagsOf(it);
                    return (
                      <button
                        key={it.id}
                        type="button"
                        className={`wd-fp-card is-excl ${owned ? 'owned' : ''} ${trying ? 'trying' : ''}`}
                        style={{ ['--rc' as string]: col }}
                        title={`${it.name} [${it.rarity}] — ${it.desc}`}
                        onClick={() => toggleTryItem(it)}
                      >
                        <div className="wd-fp-top">
                          <span style={{ color: col }}>{it.rarity}</span>
                          {owned ? <em className="ok">✓ Có</em> : trying ? <em className="tr">✦ Thử</em> : <em className="ex">🎁 Hộp</em>}
                        </div>
                        <CosmeticThumb kind={it.kind} id={it.id} size={50} />
                        <b>{it.name}</b>
                        {bonuses[0] && <small>{bonuses[0]}</small>}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Nhóm 2: Các Món Thời Trang Khác Trong Hộp (Thu gọn / Mở rộng) + Bảng Hoàn Trùng */}
              <div className="wd-fbox-pool-sec">
                <div className="wd-sec-head">
                  <h4>👗 Các Món Khác Có Thể Quay Ra ({sortedReg.length} mẫu)</h4>
                  <button
                    type="button"
                    className="wd-btn ghost wd-pool-toggle"
                    onClick={() => {
                      sfx.click();
                      setShowRegularPool((v) => !v);
                    }}
                  >
                    {showRegularPool ? 'Thu gọn ▲' : `Xem toàn bộ (${sortedReg.length}) ▼`}
                  </button>
                </div>
                {showRegularPool && (
                  <div className="wd-fbox-pool-grid">
                    {sortedReg.map((it) => {
                      const col = WARDROBE_RARITY_COLOR[it.rarity];
                      const owned = ownedSet.has(it.id);
                      const trying = trySlots[it.kind] === it.id;
                      return (
                        <button
                          key={it.id}
                          type="button"
                          className={`wd-fp-card ${owned ? 'owned' : ''} ${trying ? 'trying' : ''}`}
                          style={{ ['--rc' as string]: col }}
                          title={`${it.name} [${it.rarity}] — Bấm để mặc thử`}
                          onClick={() => toggleTryItem(it)}
                        >
                          <div className="wd-fp-top">
                            <span style={{ color: col }}>{it.rarity}</span>
                            {owned ? <em className="ok">✓ Có</em> : trying ? <em className="tr">✦ Thử</em> : null}
                          </div>
                          <CosmeticThumb kind={it.kind} id={it.id} size={46} />
                          <b>{it.name}</b>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="wd-fbox-dup-strip">
                  <span>♾️ Trùng món đã sở hữu hoàn thưởng ({isGemBox ? '🪙 Vàng + 💎 Kim Cương' : '🪙 Vàng'}):</span>
                  <div className="wd-fbox-dup-list">
                    {oddsList.map(([r]) => {
                      const ref = FASHION_DUP_REFUND[r];
                      return (
                        <span key={r} style={{ color: WARDROBE_RARITY_COLOR[r] }}>
                          {r}: +{fmt(ref.gold)}🪙
                          {isGemBox && ref.vipGems > 0 ? ` +${ref.vipGems}💎` : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* ---------- ITEM CATEGORY TABS (Ownership/Currency + Rarity Filters + Grid) ---------- */}
        {tab !== 'presets' && tab !== 'boxes' && (
          <div className="wd-items-pane">
            {/* Row 1: Source Filter Switch (Tất cả · Vàng · Kim Cương · Hộp Quà · Tủ đồ) + Search + Sort + Unequip */}
            <div className="wd-filter-bar">
              <div className="wd-filter-pills">
                <div className="wd-own-seg" role="group" aria-label="Lọc theo nguồn sở hữu">
                  {(
                    [
                      ['all', `Tất cả (${tabKindCounts.all})`],
                      ['gold', `🪙 Vàng (${tabKindCounts.gold})`],
                      ['gems', `💎 Kim Cương (${tabKindCounts.gems})`],
                      ['box', `🎁 Chỉ Hộp (${tabKindCounts.box})`],
                      ['owned', `✓ Tủ đồ (${tabKindCounts.owned})`],
                    ] as const
                  ).map(([f, lbl]) => (
                    <button
                      key={f}
                      type="button"
                      className={`wd-own-btn ${filter === f ? 'on' : ''} ${
                        f === 'gems' ? 'is-gem' : f === 'box' ? 'is-box' : f === 'owned' ? 'is-owned' : f === 'gold' ? 'is-shop' : ''
                      }`}
                      onClick={() => {
                        sfx.click();
                        setFilter(f);
                      }}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
                {tab === 'jewelry' && (
                  <div className="wd-sub-pills">
                    {(
                      [
                        ['all', 'Tất cả'],
                        ['face', 'Kính'],
                        ['neck', 'Cổ'],
                        ['ear', 'Tai'],
                      ] as const
                    ).map(([s, lbl]) => (
                      <button
                        key={s}
                        type="button"
                        className={`wd-pill-btn sub ${jewSub === s ? 'on' : ''}`}
                        onClick={() => {
                          sfx.click();
                          setJewSub(s);
                        }}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div className="wd-filter-right">
                <div className="wd-search-wrap">
                  <input
                    type="text"
                    className="wd-search-input"
                    value={searchQuery}
                    placeholder="🔍 Tìm món..."
                    aria-label="Tìm kiếm trang phục"
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onFocus={() => bus.emit('typing', true)}
                    onBlur={() => bus.emit('typing', false)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape' && searchQuery) {
                        e.preventDefault();
                        e.stopPropagation();
                        e.nativeEvent.stopImmediatePropagation();
                        setSearchQuery('');
                      }
                    }}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="wd-search-clear"
                      onClick={() => setSearchQuery('')}
                      aria-label="Xóa từ khóa tìm kiếm"
                    >
                      ✕
                    </button>
                  )}
                </div>
                <select
                  className="wd-sort-select"
                  value={sortMode}
                  aria-label="Sắp xếp trang phục"
                  onChange={(e) => {
                    sfx.click();
                    setSortMode(e.target.value as SortMode);
                  }}
                >
                  <option value="default">Sắp xếp: Mặc định</option>
                  <option value="rarity">Độ hiếm cao → thấp</option>
                  <option value="price_asc">Giá tăng dần</option>
                  <option value="price_desc">Giá giảm dần</option>
                </select>
                <button
                  type="button"
                  className="wd-unequip-btn"
                  disabled={!canUnequipCurrentTab}
                  title={canUnequipCurrentTab ? 'Tháo món đang mặc ở ô này' : 'Ô này hiện đang trống'}
                  onClick={handleUnequipTab}
                >
                  Tháo ô này
                </button>
              </div>
            </div>

            {/* Row 2: Rarity Filter Pills (Tất cả · N · R · SR · SSR · UR · MYTHIC) */}
            <div className="wd-rarity-bar" role="group" aria-label="Lọc theo độ hiếm">
              <button
                type="button"
                className={`wd-rar-filter ${rarityFilter === 'ALL' ? 'on' : ''}`}
                onClick={() => {
                  sfx.click();
                  setRarityFilter('ALL');
                }}
              >
                Tất cả <em>{tabBaseItems.length}</em>
              </button>
              {FULL_RARITY_ORDER.map((r) => {
                const count = rarityCounts[r];
                const active = rarityFilter === r;
                return (
                  <button
                    key={r}
                    type="button"
                    className={`wd-rar-filter ${active ? 'on' : ''} ${count === 0 ? 'zero' : ''}`}
                    style={{ ['--rc' as string]: WARDROBE_RARITY_COLOR[r] }}
                    onClick={() => {
                      sfx.click();
                      setRarityFilter(r);
                    }}
                    title={RARITY_NAME[r]}
                  >
                    <i className="wd-rar-fdot" />
                    <span>{r}</span>
                    <em>{count}</em>
                  </button>
                );
              })}
            </div>

            <div className="wd-scroll-body">
              {items.length === 0 ? (
                <div className="wd-empty-state">
                  <p>Không có món nào khớp bộ lọc hiện tại.</p>
                  <button
                    type="button"
                    className="wd-btn ghost"
                    onClick={() => {
                      setFilter('all');
                      setRarityFilter('ALL');
                      setSearchQuery('');
                    }}
                  >
                    Đặt lại bộ lọc
                  </button>
                </div>
              ) : (
                <div className="wd-item-grid">
                  {items.map((item) => {
                    const owned = ownedSet.has(item.id);
                    const worn = g.cosmetics[item.kind] === item.id;
                    const isTrying = trySlots[item.kind] === item.id;
                    const acq = getCosmeticAcquisition(item);
                    const price = cosmeticDirectPrice(item);
                    const gemCost = price.gems ?? 0;
                    const goldCost = price.gold ?? 0;
                    const isGemItem = acq === 'gems' && gemCost > 0;
                    const isBoxOnly = acq === 'box';
                    const isForgeOnly = acq === 'forge';
                    const canAfford = isGemItem ? g.gems >= gemCost : g.gold >= goldCost;
                    const shortfall = isGemItem ? Math.max(0, gemCost - g.gems) : Math.max(0, goldCost - g.gold);
                    const rCol = WARDROBE_RARITY_COLOR[item.rarity];
                    const bonuses = bonusTagsOf(item);
                    const primaryBonus = bonuses[0] ?? null;
                    const cardTip = `${item.name} [${RARITY_NAME[item.rarity]}]${bonuses.length ? ` · ${bonuses.join(', ')}` : ''}${item.desc ? `\n${item.desc}` : ''}`;

                    return (
                      <article
                        key={item.id}
                        className={`wd-item-card ${worn ? 'worn' : ''} ${isTrying ? 'trying' : ''} ${!owned && isBoxOnly ? 'is-box-excl' : ''} ${!owned && isGemItem ? 'is-gem-item' : ''}`}
                        style={{ ['--rc' as string]: rCol }}
                        title={cardTip}
                      >
                        <div className="wd-card-top">
                          <span className="wd-rar-pill" title={RARITY_NAME[item.rarity]}>
                            <i className="wd-rar-dot" style={{ background: rCol }} />
                            <span style={{ color: rCol }}>{item.rarity}</span>
                          </span>
                          {isTrying ? (
                            <span className="wd-state-tag trying">✦ Thử</span>
                          ) : worn ? (
                            <span className="wd-state-tag using">✓ Mặc</span>
                          ) : owned ? (
                            <span className="wd-state-tag owned">✓ Có</span>
                          ) : isBoxOnly ? (
                            <span className="wd-state-tag box-only">🎁 Chỉ Mở Hộp</span>
                          ) : isForgeOnly ? (
                            <span className="wd-state-tag forge-only">⚒️ Lò Rèn</span>
                          ) : isGemItem ? (
                            <span className={`wd-state-tag ${canAfford ? 'price-gem' : 'price-short'}`}>
                              💎 {fmt(gemCost)}
                            </span>
                          ) : (
                            <span className={`wd-state-tag ${canAfford ? 'price' : 'price-short'}`}>
                              {goldCost > 0 ? `🪙 ${fmt(goldCost)}` : 'Miễn phí'}
                            </span>
                          )}
                        </div>

                        <div
                          className="wd-card-art"
                          onClick={() => toggleTryItem(item)}
                        >
                          <CosmeticThumb kind={item.kind} id={item.id} size={64} />
                        </div>

                        <div className="wd-card-name">
                          {item.name}
                        </div>

                        {primaryBonus && (
                          <div className="wd-card-bonuses">
                            <span>{primaryBonus}</span>
                          </div>
                        )}

                        <div className="wd-card-actions">
                          {worn ? (
                            <button
                              type="button"
                              className="wd-btn unequip"
                              onClick={() => handleEquipOrBuySingle(item)}
                            >
                              Tháo
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                className={`wd-btn try ${isTrying ? 'on' : ''}`}
                                onClick={() => toggleTryItem(item)}
                              >
                                {isTrying ? 'Bỏ thử' : 'Thử'}
                              </button>
                              {owned ? (
                                <button
                                  type="button"
                                  className="wd-btn equip"
                                  onClick={() => handleEquipOrBuySingle(item)}
                                >
                                  Mặc
                                </button>
                              ) : isBoxOnly ? (
                                <button
                                  type="button"
                                  className="wd-btn box-cta"
                                  title="Món này không bán thẳng — nhấn để mở đúng Hộp Thời Trang săn món này!"
                                  onClick={() => jumpToBoxForItem(item)}
                                >
                                  🎁 Mở Hộp
                                </button>
                              ) : isForgeOnly ? (
                                <button
                                  type="button"
                                  className="wd-btn forge-cta"
                                  title="Chế tác độc quyền tại Lò Rèn Huyền Thoại"
                                  onClick={() => {
                                    sfx.open();
                                    bus.emit('forge_tab', 'forge');
                                  }}
                                >
                                  ⚒️ Lò Rèn
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className={`wd-btn ${canAfford ? (isGemItem ? 'gem-buy' : 'buy') : 'shortfall'}`}
                                  disabled={!canAfford}
                                  title={
                                    !canAfford && shortfall > 0
                                      ? isGemItem
                                        ? `Giá 💎 ${fmt(gemCost)} — thiếu 💎 ${fmt(shortfall)}`
                                        : `Giá 🪙 ${fmt(goldCost)} — thiếu 🪙 ${fmt(shortfall)}`
                                      : undefined
                                  }
                                  onClick={() => handleEquipOrBuySingle(item)}
                                >
                                  {!canAfford
                                    ? `Thiếu ${isGemItem ? '💎' : ''}${fmt(shortfall)}`
                                    : isGemItem
                                      ? `💎 Mua`
                                      : goldCost > 0
                                        ? 'Mua'
                                        : 'Nhận'}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Sticky Multi-Slot Try-On Cart Dock pinned to bottom of catalog column */}
        {hasTry && (
          <div className="wd-cart-box">
            <div className="wd-cart-row-top">
              <div className="wd-cart-head">
                <span className="wd-cart-title">
                  ✨ Đang thử <b>{tryItemDefs.length || activeTryEntries.length}</b> món
                </span>
                <span className="wd-cart-sub">
                  {hasLockedExclusive
                    ? `${lockedBoxItems.length > 0 ? `🎁 ${lockedBoxItems.length} món Chỉ Mở Hộp` : ''}${lockedBoxItems.length > 0 && lockedForgeItems.length > 0 ? ' · ' : ''}${lockedForgeItems.length > 0 ? `⚒️ ${lockedForgeItems.length} món Lò Rèn` : ''}`
                    : toBuyCount > 0
                      ? `${toBuyCount} món chưa sở hữu`
                      : 'Tất cả đã sở hữu'}
                </span>
              </div>

              {batchQuote && (toBuyCount > 0 || hasLockedExclusive) && (
                <div className={`wd-cart-total ${canAffordBatch ? '' : 'short'}`}>
                  <span>Tổng:</span>
                  <div className="wd-cart-prices">
                    {batchQuote.totalGold > 0 && <b>🪙 {fmt(batchQuote.totalGold)}</b>}
                    {batchQuote.totalGems > 0 && <b className="c-gem">💎 {fmt(batchQuote.totalGems)}</b>}
                    {batchQuote.totalGold === 0 && batchQuote.totalGems === 0 && !hasLockedExclusive && (
                      <b>Miễn phí</b>
                    )}
                    {hasLockedExclusive && (
                      <em className="wd-cart-excl-tag">Có món không bán thẳng</em>
                    )}
                    {!hasLockedExclusive && !canAffordBatch && batchShortfallText && (
                      <em className="wd-cart-short-tag">{batchShortfallText}</em>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="wd-cart-row-bottom">
              {tryItemDefs.length > 0 && (
                <div className="wd-cart-chips">
                  {tryItemDefs.map((def) => {
                    const isOwn = ownedSet.has(def.id);
                    const isBox = !isOwn && Boolean(def.boxOnly);
                    return (
                      <span
                        key={def.id}
                        className={`wd-cart-chip ${isOwn ? 'own' : isBox ? 'box' : 'buy'}`}
                        style={{ ['--rc' as string]: WARDROBE_RARITY_COLOR[def.rarity] }}
                        title={`${def.name} (${RARITY_NAME[def.rarity]})${isBox ? ' — Chỉ Mở Hộp' : ''}`}
                      >
                        <i className="wd-cart-dot" />
                        <span className="wd-cart-chip-name">
                          {isBox ? '🎁 ' : ''}
                          {def.name}
                        </span>
                        <button
                          type="button"
                          className="wd-cart-chip-x"
                          onClick={() => removeTrySlot(def.kind)}
                          aria-label={`Bỏ thử ${def.name}`}
                        >
                          ✕
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              <div className="wd-cart-actions">
                {lockedBoxItems.length > 0 ? (
                  <button
                    type="button"
                    className="wd-btn box-cta wd-cart-cta"
                    onClick={() => jumpToBoxForItem(lockedBoxItems[0])}
                  >
                    🎁 Mở Hộp Săn Đồ Đang Thử ({lockedBoxItems.length})
                  </button>
                ) : lockedForgeItems.length > 0 ? (
                  <button
                    type="button"
                    className="wd-btn forge-cta wd-cart-cta"
                    onClick={() => {
                      sfx.open();
                      bus.emit('forge_tab', 'forge');
                    }}
                  >
                    ⚒️ Qua Lò Rèn Chế Tác ({lockedForgeItems.length})
                  </button>
                ) : toBuyCount > 0 ? (
                  <button
                    type="button"
                    className={`wd-btn ${canAffordBatch ? (batchQuote && batchQuote.totalGems > 0 ? 'gem-buy' : 'buy') : 'shortfall'} wd-cart-cta`}
                    disabled={!canAffordBatch}
                    title={
                      canAffordBatch
                        ? 'Mua vĩnh viễn và mặc toàn bộ món đang thử'
                        : batchShortfallText || batchQuote?.reason || 'Không đủ tài nguyên'
                    }
                    onClick={handleCommitTryCart}
                  >
                    {canAffordBatch
                      ? batchQuote && (batchQuote.totalGold > 0 || batchQuote.totalGems > 0)
                        ? `✨ Mua & Mặc · ${formatDualPrice(batchQuote.totalGold, batchQuote.totalGems)}`
                        : '✨ Mua & Mặc Ngay'
                      : batchShortfallText || 'Không đủ tài nguyên'}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="wd-btn primary wd-cart-cta"
                    onClick={handleCommitTryCart}
                  >
                    ✨ Mặc Ngay ({tryItemDefs.length})
                  </button>
                )}
                <button
                  type="button"
                  className="wd-btn ghost wd-cart-cancel"
                  onClick={clearAllTry}
                >
                  Hủy thử
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

const WARDROBE_CSS = `
.wd-root {
  display: grid;
  grid-template-columns: 336px minmax(0, 1fr);
  gap: 14px;
  color: #f8fafc;
  height: min(720px, calc(92dvh - 104px));
  min-height: 0;
  overflow: hidden;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}

/* ---- Left Stage Column ---- */
.wd-stage-col {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  background: linear-gradient(175deg, rgba(15, 23, 42, 0.78) 0%, rgba(9, 15, 30, 0.90) 100%);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 18px;
  padding: 11px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
  overflow-y: auto;
  scrollbar-width: thin;
}

.wd-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.wd-wallet-pills {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.wd-pill {
  font-size: 11.8px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.14);
  white-space: nowrap;
}
.wd-pill.gold { color: #fde047; border-color: rgba(250, 204, 21, 0.34); }
.wd-pill.gem { color: #7dd3fc; border-color: rgba(56, 189, 248, 0.34); }
.wd-pill.count { color: #5eead4; border-color: rgba(45, 212, 191, 0.34); }

/* Permanent Identity + Active Rarity Aura Bar */
.wd-identity-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.wd-id-chip {
  flex: 1;
  min-width: 0;
  font-size: 11px;
  font-weight: 800;
  color: #fef3c7;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.16), rgba(14, 165, 233, 0.14));
  border: 1px solid rgba(251, 191, 36, 0.36);
  border-radius: 999px;
  padding: 4px 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wd-aura-chip {
  flex-shrink: 0;
  font-size: 10.5px;
  font-weight: 900;
  color: var(--ac, #fde047);
  background: color-mix(in srgb, var(--ac, #fde047) 16%, rgba(2, 6, 23, 0.72));
  border: 1px solid color-mix(in srgb, var(--ac, #fde047) 60%, transparent);
  border-radius: 999px;
  padding: 3px 8px;
  letter-spacing: 0.03em;
}

.wd-bg-switcher {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  background: rgba(2, 6, 23, 0.52);
  padding: 3.5px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.wd-bg-btn {
  border: none;
  border-radius: 8px;
  padding: 5.5px 4px;
  font-size: 11px;
  font-weight: 700;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  transition: all 0.15s ease;
}
.wd-bg-btn:hover:not(.on) {
  color: #f8fafc;
  background: rgba(255, 255, 255, 0.06);
}
.wd-bg-btn.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
  box-shadow: 0 3px 10px rgba(14, 165, 233, 0.3);
}

/* Interactive Scenic Stage */
.wd-stage-box {
  position: relative;
  border-radius: 16px;
  overflow: hidden;
  min-height: 252px;
  flex-shrink: 0;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  padding: 20px 8px 14px;
  border: 1px solid rgba(125, 211, 252, 0.32);
  box-shadow: inset 0 0 30px rgba(2, 10, 22, 0.32);
}
.wd-stage-box.has-aura {
  border-color: color-mix(in srgb, var(--aura, #38bdf8) 58%, rgba(255, 255, 255, 0.2));
  box-shadow:
    inset 0 0 32px rgba(2, 10, 22, 0.34),
    0 0 22px color-mix(in srgb, var(--aura, #38bdf8) 24%, transparent);
}
.wd-stage-aura-glow {
  position: absolute;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  width: 210px;
  height: 92px;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, color-mix(in srgb, var(--aura, #fde047) 44%, transparent), transparent 72%);
  filter: blur(12px);
  z-index: 2;
  pointer-events: none;
}
.wd-stage-box.bg-dawn {
  background: linear-gradient(180deg, #38bdf8 0%, #7dd3fc 34%, #fed7aa 64%, #0d9488 65%, #0f766e 100%);
}
.wd-stage-box.bg-sunset {
  background: linear-gradient(180deg, #4338ca 0%, #c084fc 28%, #fb923c 56%, #fde68a 65%, #1e3a5f 66%, #0f172a 100%);
}
.wd-stage-box.bg-night {
  background: linear-gradient(180deg, #091124 0%, #162447 45%, #1f4068 65%, #0b2434 66%, #06131c 100%);
}
.wd-sky-orb {
  position: absolute;
  top: 16px;
  left: 22px;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  pointer-events: none;
}
.bg-dawn .wd-sky-orb {
  background: radial-gradient(circle, #fffbeb 20%, #fde047 65%, rgba(253, 224, 71, 0) 100%);
  box-shadow: 0 0 28px rgba(253, 224, 71, 0.85);
}
.bg-sunset .wd-sky-orb {
  top: 66px;
  left: 50%;
  transform: translateX(-50%);
  width: 54px;
  height: 54px;
  background: radial-gradient(circle, #fef3c7 15%, #fb7185 75%, rgba(251, 113, 133, 0) 100%);
  box-shadow: 0 0 36px rgba(251, 146, 60, 0.75);
}
.bg-night .wd-sky-orb {
  background: radial-gradient(circle at 35% 35%, #fefce8, #fde047 68%, #ca8a04 100%);
  box-shadow: 0 0 22px rgba(254, 240, 138, 0.65);
}
.wd-sky-stars {
  position: absolute;
  inset: 0 0 35% 0;
  pointer-events: none;
  opacity: 0;
  background-image:
    radial-gradient(1.5px 1.5px at 18% 22%, #fff, transparent),
    radial-gradient(2px 2px at 42% 14%, #fef08a, transparent),
    radial-gradient(1.5px 1.5px at 72% 28%, #bae6fd, transparent),
    radial-gradient(1px 1px at 30% 42%, #fff, transparent),
    radial-gradient(2px 2px at 84% 18%, #fff, transparent);
}
.bg-night .wd-sky-stars { opacity: 0.9; }
.wd-lake-water {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 34px;
  height: 54px;
  background: repeating-linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.16) 0px,
    rgba(255, 255, 255, 0.16) 2px,
    transparent 2px,
    transparent 11px
  );
  pointer-events: none;
}
.wd-pier-deck {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 44px;
  background:
    linear-gradient(180deg, rgba(15, 23, 42, 0.42) 0%, rgba(15, 23, 42, 0.78) 100%),
    repeating-linear-gradient(90deg, rgba(125, 211, 252, 0.12) 0 1px, transparent 1px 36px);
  border-top: 1.5px solid rgba(125, 211, 252, 0.44);
  backdrop-filter: blur(4px);
  pointer-events: none;
}
.wd-stage-bg-pill {
  position: absolute;
  top: 9px;
  left: 9px;
  z-index: 9;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.24);
  background: rgba(10, 22, 38, 0.72);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  font-size: 14px;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease;
}
.wd-stage-bg-pill:hover {
  transform: scale(1.06);
  border-color: rgba(125, 211, 252, 0.72);
}
.wd-aura-float {
  position: absolute;
  top: 9px;
  right: 9px;
  z-index: 9;
  font-size: 10.5px;
  font-weight: 900;
  color: var(--ac, #fde047);
  background: color-mix(in srgb, var(--ac, #fde047) 18%, rgba(2, 6, 23, 0.78));
  border: 1px solid color-mix(in srgb, var(--ac, #fde047) 64%, transparent);
  border-radius: 999px;
  padding: 3px 8px;
  letter-spacing: 0.03em;
}
.wd-ctrl-row {
  display: grid;
  grid-template-columns: auto 1fr 1fr;
  gap: 5px;
  align-items: center;
}
.wd-dir-seg {
  display: inline-grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px;
  padding: 2px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.wd-ctrl-btn {
  height: 29px;
  padding: 0 8px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 23, 42, 0.68);
  color: #cbd5e1;
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}
.wd-dir-seg .wd-ctrl-btn {
  height: 25px;
  border: none;
  background: transparent;
  padding: 0 9px;
}
.wd-ctrl-btn:hover:not(.on) {
  color: #ffffff;
  border-color: rgba(125, 211, 252, 0.45);
}
.wd-ctrl-btn.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: transparent;
  color: #ffffff;
}
.wd-ctrl-btn.on.gold {
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  color: #1c1004;
}
.wd-doll-wrap {
  position: relative;
  z-index: 3;
  width: 100%;
  margin-bottom: 2px;
  display: flex;
  justify-content: center;
}

/* ---- Sticky Multi-Slot Try-On Cart Dock (Bottom of Catalog Column) ---- */
.wd-cart-box {
  position: sticky;
  bottom: 0;
  z-index: 6;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 12px;
  border-radius: 14px;
  background: linear-gradient(155deg, rgba(14, 165, 233, 0.22), rgba(10, 17, 34, 0.96) 55%, rgba(245, 158, 11, 0.18));
  border: 1px solid rgba(56, 189, 248, 0.56);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 -6px 22px rgba(2, 6, 23, 0.56), inset 0 1px 0 rgba(255, 255, 255, 0.16);
}
.wd-cart-row-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.wd-cart-row-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.wd-cart-head {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}
.wd-cart-title {
  font-size: 12.2px;
  font-weight: 800;
  color: #e0f2fe;
}
.wd-cart-title b {
  color: #fde047;
}
.wd-cart-sub {
  font-size: 10.6px;
  font-weight: 700;
  color: #94a3b8;
}
.wd-cart-chips {
  flex: 1;
  min-width: 180px;
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  gap: 4px;
  max-height: 54px;
  padding-right: 2px;
  overflow-y: auto;
  scrollbar-width: thin;
}
.wd-cart-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 21px;
  box-sizing: border-box;
  padding: 0 6px 0 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.66);
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 54%, rgba(255, 255, 255, 0.16));
  font-size: 10.5px;
  font-weight: 700;
  line-height: 1;
  color: #f1f5f9;
  max-width: 145px;
}
.wd-cart-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--rc, #38bdf8);
  flex-shrink: 0;
}
.wd-cart-chip-name {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wd-cart-chip-x {
  border: none;
  background: transparent;
  color: #fda4af;
  font-size: 10px;
  font-weight: 900;
  padding: 0 2px;
  cursor: pointer;
  line-height: 1;
}
.wd-cart-chip-x:hover { color: #ffffff; }
.wd-cart-total {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 11.5px;
  font-weight: 700;
  color: #cbd5e1;
  padding: 3.5px 9px;
  border-radius: 9px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.wd-cart-total.short {
  color: #fecdd3;
  background: rgba(244, 63, 94, 0.16);
  border-color: rgba(251, 113, 133, 0.42);
}
.wd-cart-prices {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #fde047;
  font-variant-numeric: tabular-nums;
}
.wd-cart-total.short .wd-cart-prices {
  color: #fda4af;
}
.wd-cart-short-tag {
  font-style: normal;
  font-size: 10.5px;
  font-weight: 800;
  color: #fda4af;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(244, 63, 94, 0.22);
}
.wd-cart-actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}
.wd-cart-cta { flex: 0 0 auto; padding: 7px 14px; }
.wd-cart-cancel { flex: 0 0 auto; padding: 7px 11px; }

/* 4-Direction Turntable & Pose Pills */
.wd-dir-bar {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 3px;
  background: rgba(2, 6, 23, 0.52);
  padding: 3px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.wd-dir-btn {
  border: none;
  border-radius: 8px;
  padding: 5px 2px;
  font-size: 11px;
  font-weight: 800;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  transition: all 0.14s ease;
}
.wd-dir-btn:hover:not(.on) {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.06);
}
.wd-dir-btn.on {
  background: linear-gradient(135deg, rgba(250, 204, 21, 0.26), rgba(14, 165, 233, 0.28));
  border: 1px solid rgba(253, 224, 71, 0.45);
  color: #fef08a;
}

.wd-pose-group {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 3px;
  background: rgba(2, 6, 23, 0.5);
  padding: 3px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.wd-pose-btn {
  border: none;
  border-radius: 8px;
  padding: 5px 2px;
  font-size: 10.5px;
  font-weight: 700;
  background: transparent;
  color: #94a3b8;
  white-space: nowrap;
  cursor: pointer;
  transition: all 0.14s ease;
}
.wd-pose-btn:hover:not(.on) { color: #f8fafc; }
.wd-pose-btn.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
}

.wd-bonus-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  justify-content: center;
}
.wd-bonus-strip span {
  font-size: 10.5px;
  font-weight: 800;
  color: #5eead4;
  background: rgba(20, 184, 166, 0.16);
  border: 1px solid rgba(45, 212, 191, 0.36);
  border-radius: 999px;
  padding: 2.5px 8px;
}
.wd-bonus-strip span.delta {
  color: #fde047;
  background: rgba(250, 204, 21, 0.16);
  border-color: rgba(253, 224, 71, 0.45);
}

/* Polished Active Equipment Grid */
.wd-equipped-box {
  background: rgba(2, 6, 23, 0.44);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 14px;
  padding: 8px 9px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.wd-equipped-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
}
.wd-equipped-head span { font-size: 11.5px; font-weight: 800; color: #7dd3fc; }
.wd-equipped-head small { font-size: 9.8px; color: #94a3b8; }
.wd-equipped-chips {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
}
.wd-slot-chip {
  display: flex;
  align-items: center;
  gap: 5px;
  text-align: left;
  padding: 5px 6px 5px 7px;
  border-radius: 9px;
  border: 1px dashed rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.46);
  color: #94a3b8;
  font-size: 10.5px;
  min-width: 0;
  cursor: pointer;
  transition: all 0.14s ease;
}
.wd-slot-chip.worn {
  border-style: solid;
  border-color: color-mix(in srgb, var(--rc, #38bdf8) 54%, rgba(255, 255, 255, 0.14));
  border-left: 3px solid var(--rc, #38bdf8);
  background: color-mix(in srgb, var(--rc, #0ea5e9) 13%, rgba(15, 23, 42, 0.72));
  color: #f1f5f9;
}
.wd-slot-chip.trying {
  border-style: solid;
  border-color: #38bdf8;
  border-left: 3px solid #38bdf8;
  background: rgba(14, 165, 233, 0.20);
  color: #e0f2fe;
  box-shadow: 0 0 10px rgba(56, 189, 248, 0.22);
}
.wd-slot-chip:hover { border-color: #7dd3fc; }
.wd-slot-k { color: #94a3b8; font-weight: 700; flex-shrink: 0; font-size: 10px; }
.wd-slot-v { flex: 1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 700; }
.wd-slot-xbtn {
  border: none;
  background: rgba(244, 63, 94, 0.18);
  color: #fda4af;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  font-size: 9px;
  font-weight: 900;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  cursor: pointer;
  padding: 0;
}
.wd-slot-xbtn:hover { background: rgba(244, 63, 94, 0.45); color: #ffffff; }
.wd-slot-xbtn.tryx { background: rgba(56, 189, 248, 0.25); color: #bae6fd; }

/* ---- Right Catalog Column ---- */
.wd-catalog-col {
  display: flex;
  flex-direction: column;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  gap: 9px;
  background: linear-gradient(175deg, rgba(15, 23, 42, 0.76) 0%, rgba(9, 15, 30, 0.88) 100%);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 18px;
  padding: 12px 14px;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1);
}

.wd-boutique-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding-bottom: 7px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
  flex-shrink: 0;
}
.wd-stylist-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: radial-gradient(circle at 35% 30%, rgba(244, 114, 182, 0.28), rgba(15, 23, 42, 0.92));
  border: 1.5px solid rgba(244, 114, 182, 0.55);
}
.wd-boutique-text h3 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 800;
  color: #fffbeb;
}
.wd-boutique-text p {
  margin: 1px 0 0;
  font-size: 11.5px;
  color: #94a3b8;
}

/* 9 Category Tabs — 1 Clean Horizontal Scrollable Row */
.wd-tabs {
  display: flex;
  flex-wrap: nowrap;
  overflow-x: auto;
  scrollbar-width: thin;
  gap: 5px;
  padding: 4px;
  border-radius: 13px;
  background: rgba(2, 6, 23, 0.54);
  border: 1px solid rgba(255, 255, 255, 0.1);
  flex-shrink: 0;
}
.wd-tab {
  position: relative;
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  font-size: 11.8px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.wd-tab:hover:not(.on) {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.06);
}
.wd-tab.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(255, 255, 255, 0.22);
  color: #ffffff;
  box-shadow: 0 3px 12px rgba(14, 165, 233, 0.32);
}
.wd-tab.has-try:not(.on) {
  color: #bae6fd;
  border-color: rgba(56, 189, 248, 0.4);
  background: rgba(14, 165, 233, 0.12);
}
.wd-tab-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #fde047;
  box-shadow: 0 0 6px #fbbf24;
}

.wd-items-pane {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-height: 0;
  flex: 1;
}
.wd-filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.wd-filter-pills { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.wd-own-seg {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.12);
  max-width: 100%;
  overflow-x: auto;
  scrollbar-width: none;
}
.wd-own-btn {
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  border-radius: 999px;
  padding: 4.5px 11px;
  font-size: 11.8px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  transition: all 0.14s ease;
}
.wd-own-btn:hover:not(.on) { color: #ffffff; background: rgba(255, 255, 255, 0.06); }
.wd-own-btn.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(125, 211, 252, 0.65);
  color: #ffffff;
}
.wd-own-btn.is-shop.on {
  background: linear-gradient(135deg, #f59e0b, #d97706);
  border-color: rgba(254, 240, 138, 0.72);
  color: #1c1002;
}
.wd-own-btn.is-owned.on {
  background: linear-gradient(135deg, #10b981, #0d9488);
  border-color: rgba(110, 231, 183, 0.7);
  color: #ffffff;
}
.wd-sub-pills { display: flex; gap: 4px; padding-left: 7px; border-left: 1px solid rgba(255, 255, 255, 0.14); }
.wd-pill-btn {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(30, 41, 59, 0.54);
  color: #cbd5e1;
  border-radius: 999px;
  padding: 4.5px 11px;
  font-size: 11.8px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.14s ease;
}
.wd-pill-btn:hover:not(.on) { border-color: rgba(125, 211, 252, 0.45); color: #ffffff; }
.wd-pill-btn.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(125, 211, 252, 0.65);
  color: #ffffff;
}
.wd-pill-btn.sub.on {
  background: rgba(20, 184, 166, 0.28);
  border-color: #2dd4bf;
  color: #ecfdf5;
}
.wd-filter-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.wd-search-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}
.wd-search-input {
  width: 152px;
  padding: 4.5px 24px 4.5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(2, 6, 23, 0.62);
  color: #f8fafc;
  font: inherit;
  font-size: 11.5px;
  font-weight: 600;
  outline: none;
  transition: border-color 0.15s ease, width 0.18s ease;
}
.wd-search-input::placeholder { color: #64748b; }
.wd-search-input:focus {
  border-color: #38bdf8;
  width: 176px;
}
.wd-search-clear {
  position: absolute;
  right: 6px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  border: none;
  background: rgba(148, 163, 184, 0.24);
  color: #e2e8f0;
  font-size: 9px;
  display: grid;
  place-items: center;
  cursor: pointer;
  padding: 0;
}
.wd-search-clear:hover { background: rgba(244, 63, 94, 0.35); color: #ffffff; }
.wd-sort-select {
  padding: 4.5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(2, 6, 23, 0.72);
  color: #e2e8f0;
  font: inherit;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  outline: none;
}
.wd-sort-select:focus { border-color: #38bdf8; }
.wd-sort-select option {
  background: #0f172a;
  color: #f8fafc;
}
.wd-unequip-btn {
  border: 1px solid rgba(251, 113, 133, 0.36);
  background: rgba(244, 63, 94, 0.12);
  color: #fecdd3;
  border-radius: 999px;
  padding: 4.5px 12px;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.14s ease, opacity 0.14s ease;
}
.wd-unequip-btn:hover:not(:disabled) { background: rgba(244, 63, 94, 0.26); color: #ffffff; }
.wd-unequip-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

/* Rarity Filter Pills */
.wd-rarity-bar {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.wd-rar-filter {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3.5px 9px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.13);
  background: rgba(15, 23, 42, 0.62);
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.14s ease;
}
.wd-rar-filter em {
  font-style: normal;
  font-size: 10px;
  opacity: 0.72;
  font-variant-numeric: tabular-nums;
}
.wd-rar-filter.zero { opacity: 0.42; }
.wd-rar-filter:hover:not(.on) {
  border-color: color-mix(in srgb, var(--rc, #7dd3fc) 65%, #ffffff);
  color: #ffffff;
}
.wd-rar-filter.on {
  background: color-mix(in srgb, var(--rc, #0ea5e9) 24%, rgba(15, 23, 42, 0.9));
  border-color: var(--rc, #38bdf8);
  color: #ffffff;
  box-shadow: 0 0 12px color-mix(in srgb, var(--rc, #38bdf8) 32%, transparent);
}
.wd-rar-fdot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--rc, #94a3b8);
}

.wd-scroll-body {
  overflow-y: auto;
  flex: 1;
  min-height: 0;
  padding-right: 4px;
}

.wd-sec-head { margin-bottom: 9px; }
.wd-sec-head h4 { margin: 0 0 2px; font-size: 14px; font-weight: 800; color: #fef3c7; }
.wd-sec-head small { font-size: 11.8px; color: #94a3b8; }

/* Presets & Curated Theme Grid */
.wd-new-luxury-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.wd-new-lux-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 16px;
  background:
    radial-gradient(circle at 22% 18%, color-mix(in srgb, var(--rc, #fb923c) 26%, transparent), transparent 62%),
    linear-gradient(165deg, rgba(24, 34, 58, 0.86), rgba(10, 17, 34, 0.94));
  border: 1.5px solid color-mix(in srgb, var(--rc, #fb923c) 56%, rgba(255, 255, 255, 0.16));
  box-shadow: 0 10px 26px rgba(2, 6, 23, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.14);
  transition: transform 0.15s ease, border-color 0.15s ease;
}
.wd-new-lux-card:hover {
  transform: translateY(-2px);
  border-color: var(--rc, #fbbf24);
}
.wd-new-lux-card.active {
  border-color: #2dd4bf;
  box-shadow: 0 0 0 1px rgba(45, 212, 191, 0.4), 0 10px 26px rgba(20, 184, 166, 0.22);
}
.wd-new-lux-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
}
.wd-new-lux-badge {
  font-size: 9.8px;
  font-weight: 900;
  padding: 2.5px 8px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--rc, #fbbf24) 22%, rgba(2, 6, 23, 0.72));
  border: 1px solid color-mix(in srgb, var(--rc, #fbbf24) 65%, transparent);
  color: #fef3c7;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wd-new-lux-body {
  display: flex;
  gap: 9px;
  align-items: center;
  flex: 1;
  min-width: 0;
}
.wd-new-lux-actions {
  width: 100%;
  margin-top: auto;
}
.wd-preset-avatar.lux-lg {
  width: 72px;
  height: 102px;
}

.wd-presets-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.wd-preset-card {
  display: flex;
  gap: 11px;
  align-items: center;
  background: rgba(30, 41, 59, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 15px;
  padding: 10px 11px;
  transition: border-color 0.15s ease, transform 0.15s ease;
}
.wd-preset-card.luxury {
  background:
    radial-gradient(circle at 18% 50%, color-mix(in srgb, var(--rc, #38bdf8) 18%, transparent), transparent 58%),
    rgba(24, 34, 54, 0.72);
  border-color: color-mix(in srgb, var(--rc, #38bdf8) 44%, rgba(255, 255, 255, 0.12));
}
.wd-preset-card:hover {
  border-color: color-mix(in srgb, var(--rc, #38bdf8) 80%, #ffffff);
  transform: translateY(-1px);
}
.wd-preset-card.active {
  border-color: #14b8a6;
  background: linear-gradient(145deg, rgba(20, 184, 166, 0.18), rgba(15, 23, 42, 0.82));
  box-shadow: 0 0 0 1px rgba(45, 212, 191, 0.34);
}
.wd-preset-avatar {
  flex-shrink: 0;
  width: 74px;
  height: 104px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: radial-gradient(circle at 50% 65%, color-mix(in srgb, var(--rc, #38bdf8) 22%, transparent), rgba(7, 16, 29, 0.86));
  border: 1px solid rgba(255, 255, 255, 0.12);
  overflow: hidden;
}
.wd-preset-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  flex: 1;
}
.wd-preset-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.wd-preset-badge {
  width: fit-content;
  font-size: 9.8px;
  font-weight: 800;
  color: #7dd3fc;
  background: rgba(14, 165, 233, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.34);
  border-radius: 999px;
  padding: 2px 7px;
}
.wd-set-price {
  font-size: 10.5px;
  font-weight: 800;
  color: #fde047;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.wd-set-price.short {
  color: #fda4af;
}
.wd-shortfall-inline {
  display: inline-block;
  width: fit-content;
  font-size: 10px;
  font-weight: 800;
  color: #fda4af;
  background: rgba(244, 63, 94, 0.14);
  border: 1px solid rgba(251, 113, 133, 0.35);
  border-radius: 999px;
  padding: 1.5px 7px;
  font-variant-numeric: tabular-nums;
}
.wd-card-shortfall {
  font-size: 10px;
  font-weight: 800;
  color: #fda4af;
  background: rgba(244, 63, 94, 0.14);
  border: 1px solid rgba(251, 113, 133, 0.34);
  border-radius: 999px;
  padding: 1.5px 8px;
  font-variant-numeric: tabular-nums;
}
.wd-preset-meta b { font-size: 13.5px; color: #ffffff; }
.wd-preset-meta p { margin: 0 0 4px; font-size: 11px; color: #94a3b8; line-height: 1.35; }
.wd-preset-actions {
  display: flex;
  gap: 6px;
  min-width: 0;
}
.wd-preset-actions .wd-btn {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Personal Save Slots */
.wd-custom-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.wd-custom-card {
  display: flex;
  gap: 10px;
  align-items: center;
  background: rgba(30, 41, 59, 0.44);
  border: 1px dashed rgba(148, 163, 184, 0.3);
  border-radius: 14px;
  padding: 10px;
}
.wd-custom-card.filled {
  border-style: solid;
  border-color: rgba(56, 189, 248, 0.34);
  background: rgba(24, 35, 56, 0.62);
}
.wd-custom-preview {
  width: 66px;
  height: 94px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: grid;
  place-items: center;
  flex-shrink: 0;
  overflow: hidden;
}
.wd-custom-empty { display: flex; flex-direction: column; align-items: center; gap: 2px; opacity: 0.6; }
.wd-custom-empty span { font-size: 22px; }
.wd-custom-empty small { font-size: 10px; }
.wd-custom-info { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 6px; }
.wd-custom-input {
  width: 100%;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-radius: 9px;
  padding: 6px 9px;
  color: #f8fafc;
  font-size: 12px;
  font-weight: 700;
  box-sizing: border-box;
}
.wd-custom-input:focus { outline: none; border-color: #38bdf8; }
.wd-custom-btns { display: flex; flex-direction: column; gap: 5px; }
.wd-custom-row-btns { display: flex; gap: 5px; }

/* Spacious Boutique Item Cards */
.wd-item-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(185px, 1fr));
  gap: 12px;
}
.wd-item-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 9px;
  padding: 13px;
  border-radius: 16px;
  background:
    radial-gradient(circle at 50% 22%, color-mix(in srgb, var(--rc) 14%, transparent), transparent 62%),
    rgba(17, 26, 46, 0.78);
  border: 1px solid color-mix(in srgb, var(--rc) 38%, rgba(255, 255, 255, 0.1));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 6px 16px rgba(2, 8, 23, 0.24);
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
  text-align: center;
}
.wd-item-card:hover {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--rc) 80%, #ffffff);
}
.wd-item-card.worn {
  border-color: rgba(45, 212, 191, 0.72);
  box-shadow: 0 0 0 1px rgba(45, 212, 191, 0.3), 0 8px 20px rgba(20, 184, 166, 0.22);
}
.wd-item-card.trying {
  border-color: #38bdf8;
  box-shadow: 0 0 0 1.5px rgba(56, 189, 248, 0.5), 0 8px 22px rgba(56, 189, 248, 0.28);
}
.wd-card-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.wd-rar-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.wd-rar-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.wd-state-tag {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
}
.wd-state-tag.using {
  background: rgba(16, 185, 129, 0.2);
  border: 1px solid rgba(52, 211, 153, 0.45);
  color: #6ee7b7;
}
.wd-state-tag.trying {
  background: rgba(56, 189, 248, 0.24);
  border: 1px solid rgba(125, 211, 252, 0.65);
  color: #e0f2fe;
}
.wd-state-tag.owned {
  background: rgba(14, 165, 233, 0.18);
  border: 1px solid rgba(56, 189, 248, 0.42);
  color: #bae6fd;
}
.wd-state-tag.price {
  background: rgba(251, 191, 36, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.46);
  color: #fde047;
  font-variant-numeric: tabular-nums;
}
.wd-state-tag.price-short {
  background: rgba(244, 63, 94, 0.16);
  border: 1px solid rgba(251, 113, 133, 0.42);
  color: #fecdd3;
  font-variant-numeric: tabular-nums;
}

.wd-card-art {
  width: 80px;
  height: 80px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: radial-gradient(circle, color-mix(in srgb, var(--rc) 20%, rgba(255, 255, 255, 0.04)), rgba(2, 6, 23, 0.54));
  border: 1px solid rgba(255, 255, 255, 0.08);
  cursor: pointer;
  transition: transform 0.14s ease;
}
.wd-card-art:hover { transform: scale(1.05); }
.wd-card-name {
  font-size: 13.4px;
  font-weight: 800;
  color: #fffbeb;
  line-height: 1.3;
  min-height: 2.4em;
  display: flex;
  align-items: center;
  justify-content: center;
}
.wd-card-bonuses {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  justify-content: center;
}
.wd-card-bonuses span {
  font-size: 10px;
  font-weight: 800;
  color: #5eead4;
  background: rgba(20, 184, 166, 0.16);
  border: 1px solid rgba(45, 212, 191, 0.34);
  border-radius: 999px;
  padding: 2px 7px;
}

/* Card Action Buttons */
.wd-card-actions {
  margin-top: auto;
  width: 100%;
  display: flex;
  gap: 6px;
}
.wd-btn {
  flex: 1;
  border: 1px solid transparent;
  border-radius: 10px;
  padding: 7px 8px;
  font-size: 11.8px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.1s ease, filter 0.12s ease, background 0.14s ease;
}
.wd-btn:hover:not(:disabled) { filter: brightness(1.08); }
.wd-btn:active:not(:disabled) { transform: translateY(1px); }
.wd-btn:disabled { opacity: 0.72; filter: saturate(0.62); cursor: not-allowed; }
.wd-btn.primary, .wd-btn.equip {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(255, 255, 255, 0.22);
  color: #ffffff;
}
.wd-btn.worn {
  background: rgba(20, 184, 166, 0.18);
  border-color: rgba(45, 212, 191, 0.55);
  color: #6ee7b7;
}
.wd-btn.unequip {
  background: rgba(244, 63, 94, 0.16);
  border-color: rgba(251, 113, 133, 0.48);
  color: #fecdd3;
}
.wd-btn.unequip:hover {
  background: rgba(244, 63, 94, 0.28);
  color: #ffffff;
}
.wd-btn.try {
  flex: 0 0 auto;
  padding: 7px 10px;
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.18);
  color: #e2e8f0;
}
.wd-btn.try.on {
  background: rgba(56, 189, 248, 0.24);
  border-color: #38bdf8;
  color: #e0f2fe;
}
.wd-btn.buy {
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  border-color: rgba(254, 240, 138, 0.58);
  color: #1c1004;
  font-weight: 900;
}
.wd-btn.shortfall {
  opacity: 0.88;
  filter: none;
  background: rgba(127, 29, 29, 0.34);
  border-color: rgba(251, 113, 133, 0.52);
  color: #fecdd3;
  font-weight: 800;
}
.wd-btn.gem {
  background: linear-gradient(135deg, #8b5cf6, #6366f1);
  border-color: rgba(216, 180, 254, 0.4);
  color: #ffffff;
}
.wd-btn.ghost {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.18);
  color: #f1f5f9;
}

.wd-empty-state {
  text-align: center;
  padding: 36px 12px;
  color: #94a3b8;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.wd-empty-state .wd-btn { width: auto; flex: none; padding: 8px 16px; }

@media (max-width: 1240px) {
  .wd-new-luxury-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 960px) {
  .wd-root { grid-template-columns: 300px minmax(0, 1fr); }
  .wd-item-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wd-new-luxury-grid { grid-template-columns: 1fr; }
  .wd-presets-grid { grid-template-columns: 1fr; }
}
@media (max-width: 780px) {
  .wd-root {
    grid-template-columns: 1fr;
    height: auto;
    min-height: 0;
    overflow: visible;
  }
  .wd-stage-col { overflow-y: visible; }
  .wd-catalog-col { max-height: none; overflow: visible; }
  .wd-custom-grid { grid-template-columns: 1fr; }
  .wd-filter-right {
    width: 100%;
    flex-wrap: wrap;
  }
  .wd-search-wrap {
    flex: 1 1 160px;
    width: 100%;
  }
  .wd-search-input,
  .wd-search-input:focus {
    width: 100%;
    font-size: 16px;
  }
  .wd-search-clear {
    width: 28px;
    height: 28px;
  }
  .wd-slot-xbtn {
    width: 26px;
    height: 26px;
  }
  .wd-ctrl-btn {
    min-height: 34px;
    height: auto;
    padding: 5px 8px;
  }
  .wd-cart-chips {
    min-width: 0;
  }
  .wd-cart-cta {
    white-space: normal;
    text-align: center;
    min-height: 40px;
  }
}
@media (max-width: 480px) {
  .wd-stage-box {
    min-height: 204px;
  }
  .wd-ctrl-row {
    grid-template-columns: 1fr 1fr;
  }
  .wd-ctrl-row > :first-child {
    grid-column: 1 / -1;
  }
  .wd-equipped-chips {
    grid-template-columns: 1fr;
  }
  .wd-item-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .wd-card {
    padding: 9px;
  }
  .wd-card-actions {
    flex-wrap: wrap;
  }
}
@media (max-width: 375px) {
  .wd-item-grid {
    grid-template-columns: 1fr;
  }
}
@media (max-height: 500px) and (min-width: 640px) {
  .wd-root {
    height: auto;
    min-height: 0;
    overflow: visible;
    grid-template-columns: 260px minmax(0, 1fr);
    gap: 10px;
  }
  .wd-stage-col,
  .wd-catalog-col {
    overflow: visible;
    max-height: none;
  }
  .wd-stage-box {
    min-height: 180px;
  }
}

/* ---- 🎁 Hộp Thời Trang, 💎 Bán Kim Cương & Độc Quyền Hộp ---- */
.wd-tab.is-box-tab {
  border-color: rgba(244, 114, 182, 0.45);
  background: linear-gradient(135deg, rgba(190, 24, 93, 0.22), rgba(109, 40, 217, 0.22));
  color: #fbcfe8;
}
.wd-tab.is-box-tab.on {
  background: linear-gradient(135deg, #ec4899, #8b5cf6);
  border-color: #fde047;
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(236, 72, 153, 0.36);
}
.wd-tab-pity {
  font-style: normal;
  font-size: 9px;
  font-weight: 900;
  padding: 1px 5px;
  border-radius: 999px;
  background: #fde047;
  color: #1c1004;
}

.wd-new-luxury-grid.cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.wd-new-lux-card.is-box-set {
  border-color: color-mix(in srgb, var(--rc, #fb7185) 58%, rgba(255, 255, 255, 0.16));
  background:
    radial-gradient(circle at 18% 20%, color-mix(in srgb, var(--rc, #fb7185) 22%, transparent), transparent 62%),
    linear-gradient(160deg, rgba(24, 16, 44, 0.94), rgba(11, 16, 32, 0.96));
}
.wd-box-set-hint {
  font-size: 10.2px;
  color: #fbcfe8;
  font-weight: 700;
}
.wd-set-price.is-gem { color: #7dd3fc; }
.wd-set-price.is-box { color: #f9a8d4; }

.wd-own-btn.is-gem.on {
  background: linear-gradient(135deg, #0ea5e9, #6366f1);
  color: #ffffff;
  border-color: #7dd3fc;
}
.wd-own-btn.is-box.on {
  background: linear-gradient(135deg, #ec4899, #9333ea);
  color: #ffffff;
  border-color: #fbcfe8;
}

.wd-state-tag.price-gem {
  background: rgba(14, 165, 233, 0.22);
  border: 1px solid rgba(56, 189, 248, 0.55);
  color: #7dd3fc;
}
.wd-state-tag.box-only {
  background: linear-gradient(135deg, rgba(236, 72, 153, 0.28), rgba(147, 51, 234, 0.3));
  border: 1px solid rgba(244, 114, 182, 0.65);
  color: #fbcfe8;
}
.wd-state-tag.forge-only {
  background: rgba(168, 85, 247, 0.24);
  border: 1px solid rgba(192, 132, 252, 0.58);
  color: #e9d5ff;
}

.wd-item-card.is-box-excl {
  border-color: color-mix(in srgb, var(--rc, #f472b6) 48%, rgba(244, 114, 182, 0.35));
}
.wd-item-card.is-gem-item {
  border-color: color-mix(in srgb, var(--rc, #38bdf8) 44%, rgba(56, 189, 248, 0.26));
}

.wd-btn.gem-buy {
  background: linear-gradient(135deg, #38bdf8, #6366f1);
  border-color: rgba(186, 230, 253, 0.65);
  color: #ffffff;
}
.wd-btn.box-cta {
  background: linear-gradient(135deg, #ec4899, #9333ea);
  border-color: rgba(251, 207, 232, 0.6);
  color: #ffffff;
}
.wd-btn.forge-cta {
  background: linear-gradient(135deg, #a855f7, #6d28d9);
  border-color: rgba(233, 213, 255, 0.55);
  color: #ffffff;
}

.wd-cart-prices b.c-gem { color: #7dd3fc; }
.wd-cart-excl-tag {
  font-style: normal;
  font-size: 10.5px;
  font-weight: 800;
  color: #f9a8d4;
}
.wd-cart-chip.box {
  border-color: rgba(244, 114, 182, 0.6);
  background: rgba(190, 24, 93, 0.22);
}

/* Fashion Box Hall Tab */
.wd-fbox-body {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding-right: 4px;
}
.wd-fbox-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}
.wd-fbox-tab {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 9px;
  border-radius: 13px;
  text-align: left;
  cursor: pointer;
  background: rgba(15, 23, 42, 0.8);
  border: 1.5px solid rgba(148, 163, 184, 0.2);
  color: #e2e8f0;
  transition: transform 0.13s ease, border-color 0.14s ease, box-shadow 0.15s ease;
}
.wd-fbox-tab:hover:not(.on) {
  transform: translateY(-1.5px);
  border-color: color-mix(in srgb, var(--fc) 65%, rgba(255, 255, 255, 0.2));
}
.wd-fbox-tab.on {
  border-color: var(--fc);
  background: radial-gradient(circle at 20% 20%, color-mix(in srgb, var(--fc) 28%, transparent), rgba(15, 23, 42, 0.96) 75%);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--fc) 42%, transparent), 0 8px 18px rgba(2, 6, 23, 0.45);
}
.wd-fbt-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.wd-fbt-ico { font-size: 18px; line-height: 1; }
.wd-fbt-price {
  font-size: 10.5px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}
.wd-fbt-price.gold { color: #fde047; }
.wd-fbt-price.gem { color: #7dd3fc; }
.wd-fbt-name {
  font-size: 11.6px;
  font-weight: 900;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wd-fbt-pity {
  display: flex;
  align-items: center;
  gap: 5px;
}
.wd-fbt-track {
  flex: 1;
  height: 4px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.24);
  overflow: hidden;
}
.wd-fbt-track i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--fc), #fde047);
}
.wd-fbt-pity small {
  font-size: 9.5px;
  font-weight: 800;
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
}
.wd-fbt-pity small.ready { color: #fde047; }

.wd-fbox-hero {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 16px;
  background:
    radial-gradient(circle at 14% 25%, color-mix(in srgb, var(--fc) 26%, transparent), transparent 58%),
    linear-gradient(155deg, rgba(20, 24, 48, 0.94), rgba(10, 14, 28, 0.96));
  border: 1.5px solid color-mix(in srgb, var(--fc) 55%, rgba(255, 255, 255, 0.14));
  box-shadow: 0 10px 26px rgba(2, 6, 23, 0.45);
}
.wd-fbh-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.wd-fbh-only {
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.04em;
  padding: 3px 9px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--fc) 22%, rgba(2, 6, 23, 0.8));
  border: 1px solid color-mix(in srgb, var(--fc) 75%, #fff);
  color: #ffffff;
}
.wd-fbh-perm {
  font-size: 10.2px;
  font-weight: 900;
  padding: 2.5px 8px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.5);
  color: #6ee7b7;
}
.wd-fbh-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}
.wd-fbh-emblem {
  width: 58px;
  height: 58px;
  border-radius: 15px;
  display: grid;
  place-items: center;
  font-size: 32px;
  flex-shrink: 0;
  background: radial-gradient(circle, color-mix(in srgb, var(--fc) 34%, rgba(2, 6, 23, 0.85)), rgba(2, 6, 23, 0.92));
  border: 1.5px solid color-mix(in srgb, var(--fc) 65%, #fff);
  box-shadow: 0 6px 18px color-mix(in srgb, var(--fc) 30%, transparent);
}
.wd-fbh-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.wd-fbh-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.wd-fbh-title-row h4 { margin: 0; font-size: 15.5px; font-weight: 900; color: #ffffff; }
.wd-fbh-badge {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: #fde68a;
}
.wd-fbh-copy p { margin: 0; font-size: 11.6px; color: #cbd5e1; line-height: 1.42; }
.wd-fbh-odds {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.wd-fbh-odd-chip {
  font-size: 10.4px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid;
  background: rgba(2, 6, 23, 0.65);
}
.wd-fbh-odd-chip.excl {
  border-color: rgba(244, 114, 182, 0.55);
  color: #fbcfe8;
}

.wd-fbh-pity {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(148, 163, 184, 0.2);
}
.wd-fbh-pity.ready {
  border-color: #fde047;
  box-shadow: 0 0 16px rgba(250, 204, 21, 0.34);
}
.wd-fbh-pity-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.2px;
  color: #e2e8f0;
}
.wd-fbh-pity-row b { color: #fde047; }
.wd-fbh-pity-row small { color: #94a3b8; font-weight: 700; }
.wd-fbh-pity-bar {
  position: relative;
  height: 18px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.92);
  border: 1px solid rgba(148, 163, 184, 0.24);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
}
.wd-fbh-pity-bar > div {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--fc), #fde047);
  transition: width 0.25s ease;
}
.wd-fbh-pity-bar > span {
  position: relative;
  z-index: 1;
  font-size: 9.8px;
  font-weight: 900;
  color: #ffffff;
  text-shadow: 0 1px 3px rgba(2, 6, 23, 0.95);
  padding: 0 8px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.wd-fbh-actions {
  display: grid;
  grid-template-columns: 1fr 1.2fr;
  gap: 8px;
}
.wd-fbh-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 9px 10px;
  border-radius: 12px;
  border: 1.5px solid rgba(255, 255, 255, 0.22);
  cursor: pointer;
  color: #ffffff;
  transition: transform 0.12s ease, filter 0.12s ease;
}
.wd-fbh-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.08); }
.wd-fbh-btn span { font-size: 11px; font-weight: 800; }
.wd-fbh-btn b { font-size: 13px; font-weight: 900; font-variant-numeric: tabular-nums; }
.wd-fbh-btn.gold { background: linear-gradient(135deg, #f59e0b, #b45309); border-color: #fde68a; color: #1c1004; }
.wd-fbh-btn.gold-hi { background: linear-gradient(135deg, #fbbf24, #d97706); border-color: #fef08a; color: #1c1004; }
.wd-fbh-btn.gem { background: linear-gradient(135deg, #38bdf8, #4f46e5); border-color: #bae6fd; }
.wd-fbh-btn.mythic { background: linear-gradient(135deg, #ec4899, #8b5cf6, #f59e0b); border-color: #fef08a; }
.wd-fbh-btn.short {
  background: rgba(30, 41, 59, 0.72);
  border-color: rgba(148, 163, 184, 0.22);
  color: #94a3b8;
  cursor: not-allowed;
}

/* Pull Results Tray */
.wd-fbox-res {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(236, 72, 153, 0.18), rgba(15, 23, 42, 0.94));
  border: 1.5px solid rgba(244, 114, 182, 0.55);
}
.wd-fbr-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: #fbcfe8;
}
.wd-fbr-x {
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(2, 6, 23, 0.6);
  color: #cbd5e1;
  border-radius: 8px;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.wd-fbr-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
  gap: 7px;
}
.wd-fbr-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 7px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.68);
  border: 1.5px solid color-mix(in srgb, var(--rc) 55%, rgba(255, 255, 255, 0.1));
  text-align: center;
}
.wd-fbr-card.is-excl {
  box-shadow: 0 0 14px color-mix(in srgb, var(--rc) 38%, transparent);
}
.wd-fbr-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 9.5px;
  font-weight: 900;
}
.wd-fbr-top em {
  font-style: normal;
  padding: 1px 5px;
  border-radius: 999px;
  font-size: 8.8px;
}
.wd-fbr-top em.pity { background: #fde047; color: #1c1004; }
.wd-fbr-top em.excl { background: #ec4899; color: #ffffff; }
.wd-fbr-top em.new { background: #10b981; color: #022c22; }
.wd-fbr-top em.dup { background: rgba(148, 163, 184, 0.25); color: #cbd5e1; }
.wd-fbr-art { cursor: pointer; }
.wd-fbr-card b {
  font-size: 10.5px;
  color: #f8fafc;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wd-fbr-refund { font-size: 10px; font-weight: 800; color: #fde68a; }
.wd-fbr-btn { width: 100%; padding: 4px 6px !important; font-size: 10.5px !important; }

/* Pool Showcase */
.wd-fbox-pool-sec {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.wd-fbox-tip {
  font-size: 10.6px;
  color: #7dd3fc;
  font-weight: 700;
}
.wd-pool-toggle {
  padding: 3px 10px !important;
  font-size: 10.8px !important;
}
.wd-fbox-pool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
  gap: 7px;
}
.wd-fp-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 7px 6px;
  border-radius: 11px;
  cursor: pointer;
  text-align: center;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid color-mix(in srgb, var(--rc) 38%, rgba(255, 255, 255, 0.1));
  color: #f8fafc;
  transition: transform 0.12s ease, border-color 0.14s ease;
}
.wd-fp-card:hover {
  transform: translateY(-2px);
  border-color: var(--rc);
}
.wd-fp-card.is-excl {
  background: radial-gradient(circle at 50% 25%, color-mix(in srgb, var(--rc) 20%, transparent), rgba(15, 23, 42, 0.9) 75%);
}
.wd-fp-card.owned { border-color: rgba(52, 211, 153, 0.6); }
.wd-fp-card.trying {
  border-color: #fde047;
  box-shadow: 0 0 0 1px rgba(253, 224, 71, 0.5);
}
.wd-fp-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 9.2px;
  font-weight: 900;
}
.wd-fp-top em { font-style: normal; font-size: 9px; font-weight: 900; }
.wd-fp-top em.ok { color: #34d399; }
.wd-fp-top em.tr { color: #fde047; }
.wd-fp-top em.ex { color: #f9a8d4; }
.wd-fp-card b {
  font-size: 10.4px;
  font-weight: 800;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.wd-fp-card small { font-size: 9.4px; color: #fde68a; font-weight: 700; }

.wd-fbox-dup-strip {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 8px 10px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.52);
  border: 1px solid rgba(148, 163, 184, 0.16);
  font-size: 10.6px;
  color: #94a3b8;
}
.wd-fbox-dup-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  font-weight: 800;
}

@media (max-width: 680px) {
  .wd-fbox-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .wd-new-luxury-grid.cols-2 { grid-template-columns: 1fr; }
  .wd-fbh-actions { grid-template-columns: 1fr; }
}
`;
