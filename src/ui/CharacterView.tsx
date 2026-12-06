import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { lookOf, type HairStyle } from '../art/avatar';
import { FishVisual } from '../art/fishArt';
import { BobberVisual, ReelVisual, RodEnchantBadge, RodVisual } from '../art/fishingVisuals';
import { heroLook } from '../art/heroLook';
import { FISH_MUTATIONS } from '../game/config/events';
import { ALL_FISH_SPECIES, FISH_BY_ID } from '../game/config/fishingZones';
import { fishKg } from '../game/config/life';
import { CUSTOM_BOAT_BY_ID, type CustomBoatDef } from '../game/config/phase8Features';
import {
  COSMETICS,
  COSMETIC_BY_ID,
  RARITY_NAME,
  ROD_BY_ID,
  fitsGender,
  type CosmeticDef,
  type CosmeticKind,
  type Gender,
  type RodRarity,
} from '../game/config/shops';
import {
  BOBBER_BY_ID,
  LUXURY_OUTFIT_PRESETS,
  REEL_BY_ID,
  STARTER_OUTFIT_PRESETS,
} from '../game/config/tackle';
import {
  TIER_NAME,
  TIER_ORDER,
  TITLES,
  getTitleStyle,
  type TitleDef,
} from '../game/config/titles';
import { getAnglerCareerRank } from '../game/logic/fishingFeatures';
import { equipBobber, equipReel, equipRod, getRodEnchantLines } from '../game/logic/life';
import { MAX_PINNED_MOMENTS, getPinnedMoments } from '../game/logic/moments';
import { equipBoat, getEquippedBoat, getPetLevelInfo } from '../game/logic/phase8Features';
import { resolveProfileChibiId } from '../game/logic/player';
import { getBobberStatus, getReelStatus, getRodStatus } from '../game/logic/rodUpgrade';
import {
  applyOutfitPreset,
  cosmeticBonus,
  equipCosmeticSlot,
  expiryLeftMs,
  saveOutfitPreset,
  toggleCosmetic,
} from '../game/logic/shop';
import { getTitleProgress, setTitle } from '../game/logic/titles';
import type { CustomBoatId } from '../game/types';
import { fmt, fmtTime } from '../game/utils';
import { syncActiveCharacterToDb } from '../services/characterApi';
import { pushAllDebounced } from '../services/online';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';
import { AvatarView } from './AvatarView';
import { Bar } from './common';
import { HeroDoll, type DollView } from './HeroDoll';
import { TitleBadge } from './TitleBadge';
import { CosmeticThumb } from './WardrobeView';

export type ProfileTab = 'overview' | 'wardrobe' | 'gear' | 'titles';
type WardrobeCat = 'all' | 'hat' | 'top' | 'bottom' | 'shoes' | 'back' | 'jewelry' | 'wings' | 'pet' | 'presets';
type GearSubTab = 'rod' | 'reel' | 'bobber' | 'boat';
type TitleTab = 'owned' | 'all' | 'top' | 'super' | 'prestige' | 'milestone';
type WardrobeSort = 'worn_rarity' | 'rarity' | 'name';

const FULL_RARITY_ORDER: readonly RodRarity[] = ['N', 'R', 'SR', 'SSR', 'UR', 'MYTHIC'];
const rarityRankOf = (r: RodRarity): number => {
  const idx = FULL_RARITY_ORDER.indexOf(r);
  return idx >= 0 ? idx : 0;
};

const ALL_COS_SLOTS: readonly CosmeticKind[] = [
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

const SLOT_LABEL: Record<CosmeticKind, string> = {
  hat: 'Mũ',
  top: 'Áo',
  bottom: 'Quần',
  shoes: 'Giày',
  back: 'Ba-lô',
  face: 'Kính',
  neck: 'Cổ',
  ear: 'Tai',
  wings: 'Cánh',
  pet: 'Thú',
};

const WORN_SLOT_META: readonly {
  slot: CosmeticKind;
  label: string;
  cat: WardrobeCat;
  jewSub?: 'face' | 'neck' | 'ear';
}[] = [
  { slot: 'hat', label: 'Mũ', cat: 'hat' },
  { slot: 'top', label: 'Áo', cat: 'top' },
  { slot: 'bottom', label: 'Quần', cat: 'bottom' },
  { slot: 'shoes', label: 'Giày', cat: 'shoes' },
  { slot: 'back', label: 'Ba-lô', cat: 'back' },
  { slot: 'face', label: 'Kính', cat: 'jewelry', jewSub: 'face' },
  { slot: 'neck', label: 'Cổ', cat: 'jewelry', jewSub: 'neck' },
  { slot: 'ear', label: 'Tai', cat: 'jewelry', jewSub: 'ear' },
  { slot: 'wings', label: 'Cánh', cat: 'wings' },
  { slot: 'pet', label: 'Thú', cat: 'pet' },
];

const WARDROBE_CATS: readonly { id: WardrobeCat; icon: string; label: string; kinds?: readonly CosmeticKind[] }[] = [
  { id: 'all', icon: '✨', label: 'Tất cả', kinds: ALL_COS_SLOTS },
  { id: 'hat', icon: '🎩', label: 'Mũ', kinds: ['hat'] },
  { id: 'top', icon: '👕', label: 'Áo', kinds: ['top'] },
  { id: 'bottom', icon: '👖', label: 'Quần/Váy', kinds: ['bottom'] },
  { id: 'shoes', icon: '🥾', label: 'Giày', kinds: ['shoes'] },
  { id: 'back', icon: '🎒', label: 'Ba-lô', kinds: ['back'] },
  { id: 'jewelry', icon: '💎', label: 'Trang sức', kinds: ['face', 'neck', 'ear'] },
  { id: 'wings', icon: '🪽', label: 'Cánh', kinds: ['wings'] },
  { id: 'pet', icon: '🐾', label: 'Thú cưng', kinds: ['pet'] },
  { id: 'presets', icon: '💾', label: 'Bộ phối' },
];

const PROFILE_DIRS: readonly { dir: DollView; label: string }[] = [
  { dir: 'down', label: 'Trước' },
  { dir: 'side', label: 'Phải' },
  { dir: 'up', label: 'Sau' },
  { dir: 'left', label: 'Trái' },
];

const TIER_THEME: Record<RodRarity, { badge: string; accent: string; accent2: string; glow: string }> = {
  MYTHIC: { badge: '✦ HUYỀN THOẠI', accent: '#22d3ee', accent2: '#c084fc', glow: 'rgba(34, 211, 238, 0.32)' },
  UR: { badge: '◈ SIÊU VIỆT', accent: '#f43f5e', accent2: '#fde047', glow: 'rgba(244, 63, 94, 0.3)' },
  SSR: { badge: '★ HOÀNG KIM', accent: '#f59e0b', accent2: '#fef08a', glow: 'rgba(245, 158, 11, 0.28)' },
  SR: { badge: '◆ TINH ANH', accent: '#a855f7', accent2: '#38bdf8', glow: 'rgba(168, 85, 247, 0.26)' },
  R: { badge: '● CAO THỦ', accent: '#38bdf8', accent2: '#2dd4bf', glow: 'rgba(56, 189, 248, 0.22)' },
  N: { badge: '🎣 NGƯ THỦ', accent: '#2dd4bf', accent2: '#38bdf8', glow: 'rgba(45, 212, 191, 0.2)' },
};

const BRIGHT_RARITY_COLOR: Record<RodRarity, string> = {
  N: '#94a3b8',
  R: '#38bdf8',
  SR: '#c084fc',
  SSR: '#fbbf24',
  UR: '#fb7185',
  MYTHIC: '#22d3ee',
};

const FISH_TROPHY_COLOR: Record<string, string> = {
  common: '#94a3b8',
  uncommon: '#6ee7b7',
  rare: '#38bdf8',
  epic: '#c084fc',
  legendary: '#fbbf24',
  mythic: '#22d3ee',
};

const FISH_TROPHY_LABEL: Record<string, string> = {
  common: 'Thường',
  uncommon: 'Khá Hiếm',
  rare: 'Hiếm',
  epic: 'Sử Thi',
  legendary: 'Huyền Thoại',
  mythic: 'Thần Thoại',
};

function normalizeSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function bonusTagsOf(c: CosmeticDef): string[] {
  const out: string[] = [];
  if (c.speed) out.push(`+${Math.round(c.speed * 100)}% chạy`);
  if (c.goldBonus) out.push(`+${Math.round(c.goldBonus * 1000) / 10}% vàng`);
  if (c.xpBonus) out.push(`+${Math.round(c.xpBonus * 100)}% XP`);
  return out;
}

function filterOwnedSlots(
  raw: Partial<Record<string, string | null | undefined>>,
  ownedSet: Set<string>,
  gender: Gender,
): Partial<Record<CosmeticKind, string | null>> {
  const out: Partial<Record<CosmeticKind, string | null>> = {};
  for (const slot of ALL_COS_SLOTS) {
    if (!(slot in raw)) continue;
    const val = raw[slot];
    if (val === null) {
      out[slot] = null;
    } else if (typeof val === 'string' && ownedSet.has(val) && fitsGender(val, gender)) {
      out[slot] = val;
    }
  }
  return out;
}

function isFishingTitle(t: TitleDef, ownedSet: Set<string>): boolean {
  if (ownedSet.has(t.id)) return true;
  return !t.legacy;
}

export function CharacterView({ initialTab = 'overview' }: { initialTab?: ProfileTab; onClose?: () => void } = {}) {
  // Selector chuỗi nguyên thủy: chỉ re-render khi dữ liệu hồ sơ/tủ đồ/trang bị thực sự thay đổi, KHÔNG bị lag theo tick() 1s!
  const profileStamp = useGame((s) => {
    const g = s.game;
    const c = g.cosmetics;
    const fg = g.fishingGear;
    const biggest = g.fishing.biggest;
    const pinnedIds = (g.memories ?? [])
      .filter((m) => m.pinned)
      .map((m) => m.id)
      .join(',');
    const bagTopKey = (g.fishing?.fishBag ?? [])
      .slice(0, 12)
      .map((f) => f.uuid)
      .join(',');
    const presetSig = (c.presets ?? [])
      .map((p) => (p ? `${p.name}:${ALL_COS_SLOTS.map((k) => p.slots?.[k] ?? '').join('.')}` : ''))
      .join(';');
    const rodUpgSig = Object.entries(g.rodUpgrades ?? {})
      .map(([k, v]) => `${k}:${v}`)
      .join(',');
    const rodEncSig = Object.entries(g.rodEnchantLines ?? {})
      .map(([k, v]) => `${k}:${(v ?? []).map((l) => `${l.stat}${l.value}`).join('.')}`)
      .join(',');
    const rodDurSig = Object.entries(g.rodDurability ?? {})
      .map(([k, v]) => `${k}:${v}`)
      .join(',');
    const reelDurSig = Object.entries(g.reelDurability ?? {})
      .map(([k, v]) => `${k}:${v}`)
      .join(',');
    const bobberDurSig = Object.entries(g.bobberDurability ?? {})
      .map(([k, v]) => `${k}:${v}`)
      .join(',');
    const petLvSig = Object.entries(g.petLevels ?? {})
      .map(([k, v]) => `${k}:${v.level}`)
      .join(',');
    const expSig = Object.entries(g.itemExpiry ?? {})
      .map(([k, v]) => `${k}:${Math.floor(v / 60000)}`)
      .join(',');
    return [
      g.profile.name,
      g.profile.gender,
      g.profile.chibiId ?? '',
      g.profile.hair,
      g.profile.hairStyle ?? '',
      g.profile.skin,
      g.profile.eyes,
      g.profile.eyeStyle ?? '',
      g.profile.cloth,
      c.hat ?? '',
      c.top ?? '',
      c.bottom ?? '',
      c.shoes ?? '',
      c.back ?? '',
      c.face ?? '',
      c.neck ?? '',
      c.ear ?? '',
      c.wings ?? '',
      c.pet ?? '',
      c.owned.join(','),
      presetSig,
      fg.rods.join(','),
      fg.rod,
      fg.rodDrawn ? '1' : '0',
      (fg.reels ?? []).join(','),
      fg.reel ?? '',
      (fg.bobbers ?? []).join(','),
      fg.bobber ?? '',
      rodUpgSig,
      rodEncSig,
      rodDurSig,
      reelDurSig,
      bobberDurSig,
      (g.boats?.owned ?? []).join(','),
      g.boats?.equipped ?? '',
      petLvSig,
      expSig,
      g.titles.active ?? '',
      g.titles.owned.join(','),
      g.bossHuntWins ?? 0,
      g.duelStats?.wins ?? 0,
      g.fishingStats?.mutationCatches ?? 0,
      g.fishingStats?.sunsetCatches ?? 0,
      g.fishingStats?.sunsetEpicCaught ? '1' : '0',
      g.fishingStats?.starfallCatches ?? 0,
      g.fishingStats?.starfallLegendCaught ? '1' : '0',
      g.gold,
      g.gems,
      g.shells ?? 0,
      g.stats.fish,
      Object.keys(g.fishing.best).length,
      biggest?.id ?? '',
      biggest?.cm ?? 0,
      g.fishingCombo?.best ?? 0,
      g.fishingCombo?.streak ?? 0,
      g.fishing.fishBag?.length ?? 0,
      bagTopKey,
      g.memories?.length ?? 0,
      pinnedIds,
    ].join('|');
  });

  const act = useGame((s) => s.act);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [mainTab, setMainTab] = useState<ProfileTab>(initialTab);
  const [stageDir, setStageDir] = useState<DollView>('down');
  const [stageZoom, setStageZoom] = useState<'full' | 'closeup'>('full');
  const [sparkleKey, setSparkleKey] = useState<number>(0);

  // Wardrobe state (owned-only!)
  const [wardrobeCat, setWardrobeCat] = useState<WardrobeCat>('all');
  const [jewSub, setJewSub] = useState<'all' | 'face' | 'neck' | 'ear'>('all');
  const [wdRarity, setWdRarity] = useState<'ALL' | RodRarity>('ALL');
  const [wdSearch, setWdSearch] = useState<string>('');
  const [wdSort, setWdSort] = useState<WardrobeSort>('worn_rarity');
  const [slotDrafts, setSlotDrafts] = useState<(string | null)[]>([null, null, null, null]);
  const [editingSlotIdx, setEditingSlotIdx] = useState<number | null>(null);

  // Gear tab state (owned-only!)
  const [gearTab, setGearTab] = useState<GearSubTab>('rod');

  // Titles tab state
  const [titleTab, setTitleTab] = useState<TitleTab>('owned');
  const [trophyMode, setTrophyMode] = useState<'diverse' | 'top'>('diverse');

  useEffect(() => {
    setMainTab(initialTab);
  }, [initialTab]);

  useEffect(() => () => bus.emit('typing', false), []);

  // Chặn phím Escape đóng Hồ Sơ khi đang đổi tên ô bộ phối cá nhân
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

  const syncPersist = () => {
    pushAllDebounced();
    void syncActiveCharacterToDb(useGame.getState().game);
  };

  const runAct = (fn: Parameters<typeof act>[0], sparkle = true) => {
    if (act(fn)) {
      if (sparkle) setSparkleKey((n) => n + 1);
      syncPersist();
      return true;
    }
    return false;
  };

  const viewData = useMemo(() => {
    const g = useGame.getState().game;
    const gender = g.profile.gender;
    const ownedTitleSet = new Set(g.titles.owned);
    const cosBonus = cosmeticBonus(g);
    const permanentChibiId = resolveProfileChibiId(g.profile);
    const currentLook = heroLook(g);

    const activeRodId = g.fishingGear.rod || 'rod_bamboo';
    const activeReelId = g.fishingGear.reel || 'reel_wood';
    const activeBobberId = g.fishingGear.bobber || 'bobber_classic';
    const rodDrawn = Boolean(g.fishingGear.rodDrawn);
    const activeRod = ROD_BY_ID[activeRodId] ?? ROD_BY_ID.rod_bamboo;
    const activeReel = REEL_BY_ID[activeReelId] ?? REEL_BY_ID.reel_wood;
    const activeBobber = BOBBER_BY_ID[activeBobberId] ?? BOBBER_BY_ID.bobber_classic;
    const activeRodEnchant = g.rodEnchants?.[activeRodId] ?? null;
    const activeRodEnchantLines = getRodEnchantLines(g, activeRodId);
    const activeRodStatus = getRodStatus(g, activeRodId);
    const activeBoat = getEquippedBoat(g);

    // Owned fishing gear (strictly owned only!)
    const rawRods = g.fishingGear.rods?.length ? g.fishingGear.rods : ['rod_bamboo'];
    const ownedRodIds = [...new Set(rawRods.filter((id) => Boolean(ROD_BY_ID[id])))];
    if (!ownedRodIds.includes(activeRodId) && ROD_BY_ID[activeRodId]) ownedRodIds.unshift(activeRodId);
    const ownedRods = ownedRodIds
      .map((id) => ({
        def: ROD_BY_ID[id],
        status: getRodStatus(g, id),
        enchant: g.rodEnchants?.[id] ?? null,
        enchantLines: getRodEnchantLines(g, id),
        active: id === activeRodId,
      }))
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        const rDiff = rarityRankOf(b.def.rarity) - rarityRankOf(a.def.rarity);
        if (rDiff !== 0) return rDiff;
        return b.status.plus - a.status.plus;
      });

    const rawReels = g.fishingGear.reels?.length ? g.fishingGear.reels : ['reel_wood'];
    const ownedReelIds = [...new Set(rawReels.filter((id) => Boolean(REEL_BY_ID[id])))];
    if (!ownedReelIds.includes(activeReelId) && REEL_BY_ID[activeReelId]) ownedReelIds.unshift(activeReelId);
    const ownedReels = ownedReelIds
      .map((id) => ({ def: REEL_BY_ID[id], status: getReelStatus(g, id), active: id === activeReelId }))
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return rarityRankOf(b.def.rarity) - rarityRankOf(a.def.rarity);
      });

    const rawBobbers = g.fishingGear.bobbers?.length ? g.fishingGear.bobbers : ['bobber_classic', 'bobber_gourd'];
    const ownedBobberIds = [...new Set(rawBobbers.filter((id) => Boolean(BOBBER_BY_ID[id])))];
    if (!ownedBobberIds.includes(activeBobberId) && BOBBER_BY_ID[activeBobberId]) {
      ownedBobberIds.unshift(activeBobberId);
    }
    const ownedBobbers = ownedBobberIds
      .map((id) => ({ def: BOBBER_BY_ID[id], status: getBobberStatus(g, id), active: id === activeBobberId }))
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return rarityRankOf(b.def.rarity) - rarityRankOf(a.def.rarity);
      });

    const rawBoats: CustomBoatId[] = g.boats?.owned?.length ? g.boats.owned : ['boat_bamboo'];
    const ownedBoatIds = [...new Set(rawBoats.filter((id) => Boolean(CUSTOM_BOAT_BY_ID[id])))];
    if (!ownedBoatIds.includes(activeBoat.id)) ownedBoatIds.unshift(activeBoat.id);
    const ownedBoats: { def: CustomBoatDef; active: boolean }[] = ownedBoatIds
      .map((id) => ({ def: CUSTOM_BOAT_BY_ID[id], active: id === activeBoat.id }))
      .sort((a, b) => {
        if (a.active !== b.active) return a.active ? -1 : 1;
        return rarityRankOf(b.def.rarity) - rarityRankOf(a.def.rarity);
      });

    // Owned cosmetics (strictly owned & gender-compatible ONLY!)
    const ownedCosSet = new Set(g.cosmetics.owned);
    const ownedCosmetics = COSMETICS.filter((c) => ownedCosSet.has(c.id) && fitsGender(c.id, gender));

    const wornMap: Record<CosmeticKind, CosmeticDef | null> = {
      hat: null,
      top: null,
      bottom: null,
      shoes: null,
      back: null,
      face: null,
      neck: null,
      ear: null,
      wings: null,
      pet: null,
    };
    const wornList: CosmeticDef[] = [];
    let bestRank = activeRod ? rarityRankOf(activeRod.rarity) : 0;
    let bestRarity: RodRarity = activeRod?.rarity ?? 'N';
    for (const slot of ALL_COS_SLOTS) {
      const id = g.cosmetics[slot];
      const def = id && ownedCosSet.has(id) && fitsGender(id, gender) ? COSMETIC_BY_ID[id] ?? null : null;
      wornMap[slot] = def;
      if (def) {
        wornList.push(def);
        const rk = rarityRankOf(def.rarity);
        if (rk > bestRank) {
          bestRank = rk;
          bestRarity = def.rarity;
        }
      }
    }
    const stageRarityAura = bestRank >= 2 ? bestRarity : null;

    // Owned counts per wardrobe category
    const catCounts: Record<WardrobeCat, number> = {
      all: ownedCosmetics.length,
      hat: 0,
      top: 0,
      bottom: 0,
      shoes: 0,
      back: 0,
      jewelry: 0,
      wings: 0,
      pet: 0,
      presets: (g.cosmetics.presets ?? []).filter(Boolean).length,
    };
    const jewCounts = { all: 0, face: 0, neck: 0, ear: 0 };
    for (const item of ownedCosmetics) {
      if (item.kind === 'face' || item.kind === 'neck' || item.kind === 'ear') {
        catCounts.jewelry++;
        jewCounts.all++;
        jewCounts[item.kind]++;
      } else {
        catCounts[item.kind]++;
      }
    }

    // Completed official sets: ONLY include sets where the player ALREADY OWNS EVERY PIECE!
    const ownedOfficialSets = [...STARTER_OUTFIT_PRESETS, ...LUXURY_OUTFIT_PRESETS]
      .map((preset) => {
        const cleanSlots: Partial<Record<CosmeticKind, string | null>> = {};
        const reqIds: string[] = [];
        for (const [k, v] of Object.entries(preset.slots) as [CosmeticKind, string | null | undefined][]) {
          if (v === null) {
            cleanSlots[k] = null;
          } else if (typeof v === 'string' && fitsGender(v, gender)) {
            cleanSlots[k] = v;
            reqIds.push(v);
          }
        }
        const ownsAll = reqIds.length > 0 && reqIds.every((id) => ownedCosSet.has(id));
        if (!ownsAll) return null;
        const isMatching = Object.entries(cleanSlots).every(([k, v]) => {
          const cur = g.cosmetics[k as CosmeticKind] ?? null;
          return v ? cur === v : !cur;
        });
        return {
          id: preset.id,
          name: preset.name,
          badge: preset.badge,
          desc: preset.desc,
          accent: preset.accent,
          slots: cleanSlots,
          isMatching,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    // Pet level info for owned pets
    const petLevelsMap: Record<string, ReturnType<typeof getPetLevelInfo>> = {};
    for (const item of ownedCosmetics) {
      if (item.kind === 'pet') {
        petLevelsMap[item.id] = getPetLevelInfo(g, item.id);
      }
    }

    // Expiry text map for timed owned cosmetics
    const now = Date.now();
    const expiryMap: Record<string, number> = {};
    for (const item of ownedCosmetics) {
      const left = expiryLeftMs(g, item.id, now);
      if (left !== null && left > 0) expiryMap[item.id] = left;
    }

    const availableTitles = TITLES.filter((t) => isFishingTitle(t, ownedTitleSet));
    const activeTitle = availableTitles.find((t) => t.id === g.titles.active) ?? null;
    const ownedTitleCount = availableTitles.filter((t) => ownedTitleSet.has(t.id)).length;
    const titleProgressMap: Record<string, ReturnType<typeof getTitleProgress>> = {};
    for (const t of availableTitles) {
      if (!ownedTitleSet.has(t.id)) {
        titleProgressMap[t.id] = getTitleProgress(g, t.id);
      }
    }

    const discoveredSpecies = Object.keys(g.fishing.best).length;
    const totalSpecies = Math.max(1, ALL_FISH_SPECIES.length);
    const atlasPct = Math.round((discoveredSpecies / totalSpecies) * 100);
    const biggest = g.fishing.biggest;
    const biggestDef = biggest ? FISH_BY_ID[biggest.id] : undefined;
    const biggestKg = biggest ? fishKg(biggest.cm) : 0;
    const bestCombo = Math.max(g.fishingCombo?.best ?? 0, g.fishingCombo?.streak ?? 0);

    const pinnedMoments = getPinnedMoments(g);
    const totalMoments = g.memories?.length ?? 0;
    const career = getAnglerCareerRank(g);

    const rarScore: Record<string, number> = { common: 1, rare: 2, epic: 3, legendary: 5, mythic: 8 };
    const sortedBagForTrophy = [...(g.fishing?.fishBag ?? [])].sort((a, b) => {
      const sa = (rarScore[a.rarity] ?? 1) * 100 + (a.mutation ? 220 : 0) + (a.crown === 'king' ? 160 : 0) + a.cm;
      const sb = (rarScore[b.rarity] ?? 1) * 100 + (b.mutation ? 220 : 0) + (b.crown === 'king' ? 160 : 0) + b.cm;
      return sb - sa;
    });
    const trophyWallTop = sortedBagForTrophy.slice(0, 6);
    const seenSpecies = new Set<string>();
    const diverseList: typeof sortedBagForTrophy = [];
    const leftoverList: typeof sortedBagForTrophy = [];
    for (const f of sortedBagForTrophy) {
      if (!seenSpecies.has(f.id) && diverseList.length < 6) {
        seenSpecies.add(f.id);
        diverseList.push(f);
      } else {
        leftoverList.push(f);
      }
    }
    const trophyWallDiverse = [...diverseList, ...leftoverList].slice(0, 6);

    const combinedRareMult = Number(
      (activeRod.rare * activeRodStatus.bonuses.rareMult * activeReel.rareMult * activeBobber.rareMult).toFixed(2),
    );
    const combinedBiteBonusPct = Math.max(
      0,
      Math.round((1 - activeRod.bite * activeRodStatus.bonuses.biteMult * activeReel.biteMult * activeBobber.biteMult) * 100),
    );
    const combinedGoldBonusPct =
      Math.round((career.current.goldBonus + cosBonus.gold) * 1000) / 10;
    const careerLuckBonusPct = Math.round(career.current.luckBonus * 100);

    return {
      profile: g.profile,
      gender,
      name: g.profile.name || 'Cần Thủ Thanh Bình',
      gold: g.gold,
      gems: g.gems,
      shells: g.shells ?? 0,
      fishTotal: g.stats.fish,
      wings: g.cosmetics.wings,
      pet: g.cosmetics.pet,
      cosmeticsState: g.cosmetics,
      savedPresets: g.cosmetics.presets ?? [],
      activeTitleId: g.titles.active,
      ownedTitleSet,
      cosBonus,
      permanentChibiId,
      currentLook,
      activeRodId,
      activeReelId,
      activeBobberId,
      rodDrawn,
      activeRod,
      activeReel,
      activeBobber,
      activeRodEnchant,
      activeRodEnchantLines,
      activeRodStatus,
      activeBoat,
      ownedRods,
      ownedReels,
      ownedBobbers,
      ownedBoats,
      ownedGearTotal: ownedRods.length + ownedReels.length + ownedBobbers.length + ownedBoats.length,
      combinedRareMult,
      combinedBiteBonusPct,
      combinedGoldBonusPct,
      careerLuckBonusPct,
      ownedCosSet,
      ownedCosmetics,
      wornMap,
      wornList,
      catCounts,
      jewCounts,
      ownedOfficialSets,
      petLevelsMap,
      expiryMap,
      bestRarity,
      stageRarityAura,
      availableTitles,
      activeTitle,
      ownedTitleCount,
      titleProgressMap,
      discoveredSpecies,
      atlasPct,
      biggest,
      biggestDef,
      biggestKg,
      bestCombo,
      pinnedMoments,
      totalMoments,
      career,
      trophyWallTop,
      trophyWallDiverse,
    };
  }, [profileStamp]);

  // Filtered owned cosmetics for the Wardrobe tab (ONLY owned items!)
  const wardrobeCatItems = useMemo(() => {
    if (wardrobeCat === 'presets') return [];
    const kinds: readonly CosmeticKind[] =
      wardrobeCat === 'all'
        ? ALL_COS_SLOTS
        : wardrobeCat === 'jewelry'
          ? jewSub === 'all'
            ? ['face', 'neck', 'ear']
            : [jewSub]
          : [wardrobeCat as CosmeticKind];
    const q = normalizeSearch(wdSearch.trim());
    return viewData.ownedCosmetics.filter((item) => {
      if (!kinds.includes(item.kind)) return false;
      if (q) {
        const hay = normalizeSearch(`${item.name} ${item.desc} ${SLOT_LABEL[item.kind]} ${RARITY_NAME[item.rarity]} ${item.rarity}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [viewData.ownedCosmetics, wardrobeCat, jewSub, wdSearch]);

  const wardrobeRarityCounts = useMemo(() => {
    const counts: Record<RodRarity, number> = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0, MYTHIC: 0 };
    for (const item of wardrobeCatItems) counts[item.rarity]++;
    return counts;
  }, [wardrobeCatItems]);

  const availableWdRarities = useMemo(
    () => FULL_RARITY_ORDER.filter((r) => wardrobeRarityCounts[r] > 0),
    [wardrobeRarityCounts],
  );

  // Nếu người chơi chuyển sang danh mục không có phẩm cấp đang lọc, tự động đặt lại ALL
  useEffect(() => {
    if (wdRarity !== 'ALL' && wardrobeRarityCounts[wdRarity] === 0) {
      setWdRarity('ALL');
    }
  }, [wdRarity, wardrobeRarityCounts]);

  const displayedOwnedCosmetics = useMemo(() => {
    const base =
      wdRarity === 'ALL' ? wardrobeCatItems : wardrobeCatItems.filter((c) => c.rarity === wdRarity);
    return [...base].sort((a, b) => {
      const aWorn = viewData.wornMap[a.kind]?.id === a.id ? 1 : 0;
      const bWorn = viewData.wornMap[b.kind]?.id === b.id ? 1 : 0;
      if (wdSort === 'worn_rarity') {
        if (aWorn !== bWorn) return bWorn - aWorn;
        const rDiff = rarityRankOf(b.rarity) - rarityRankOf(a.rarity);
        if (rDiff !== 0) return rDiff;
        return a.name.localeCompare(b.name, 'vi');
      }
      if (wdSort === 'rarity') {
        const rDiff = rarityRankOf(b.rarity) - rarityRankOf(a.rarity);
        if (rDiff !== 0) return rDiff;
        if (aWorn !== bWorn) return bWorn - aWorn;
        return a.name.localeCompare(b.name, 'vi');
      }
      return a.name.localeCompare(b.name, 'vi');
    });
  }, [wardrobeCatItems, wdRarity, wdSort, viewData.wornMap]);

  const sortedTitles = useMemo(() => {
    const filtered = viewData.availableTitles.filter((t) => {
      if (titleTab === 'owned') return viewData.ownedTitleSet.has(t.id);
      if (titleTab === 'top') return t.category === 'top';
      if (titleTab === 'super') return t.category === 'super';
      if (titleTab === 'prestige') return t.category === 'prestige';
      if (titleTab === 'milestone') return t.category === 'milestone' || t.category === 'achievement';
      return true;
    });
    return [...filtered].sort((a, b) => {
      const aAct = viewData.activeTitleId === a.id ? 1 : 0;
      const bAct = viewData.activeTitleId === b.id ? 1 : 0;
      if (aAct !== bAct) return bAct - aAct;
      const aOwn = viewData.ownedTitleSet.has(a.id) ? 1 : 0;
      const bOwn = viewData.ownedTitleSet.has(b.id) ? 1 : 0;
      if (aOwn !== bOwn) return bOwn - aOwn;
      return TIER_ORDER.indexOf(b.tier) - TIER_ORDER.indexOf(a.tier);
    });
  }, [viewData.availableTitles, viewData.activeTitleId, viewData.ownedTitleSet, titleTab]);

  const makeOwnedPreviewLook = (slots: Partial<Record<CosmeticKind, string | null>>) =>
    lookOf({
      chibiId: viewData.permanentChibiId,
      gender: viewData.gender,
      skin: viewData.profile.skin,
      hair: viewData.profile.hair,
      hairStyle: (viewData.profile.hairStyle || 'short') as HairStyle,
      eyes: viewData.profile.eyes,
      eyeStyle: viewData.profile.eyeStyle || 'sparkle',
      cloth: viewData.profile.cloth,
      armor: null,
      cosmetics: filterOwnedSlots(slots, viewData.ownedCosSet, viewData.gender),
    });

  const switchMainTab = (next: ProfileTab) => {
    sfx.click();
    setMainTab(next);
    const body = document.querySelector('.panel.cinema > .panel-body');
    if (body) body.scrollTop = 0;
  };

  const openWardrobeAt = (cat: WardrobeCat = 'all', sub?: 'all' | 'face' | 'neck' | 'ear') => {
    switchMainTab('wardrobe');
    setWardrobeCat(cat);
    if (sub) setJewSub(sub);
    setWdRarity('ALL');
  };

  const openGearAt = (sub: GearSubTab = 'rod') => {
    switchMainTab('gear');
    setGearTab(sub);
  };

  const handleToggleOwnedCosmetic = (item: CosmeticDef) => {
    sfx.click();
    runAct((st) => toggleCosmetic(st, item.id));
  };

  const handleUnequipAllCosmetics = () => {
    if (viewData.wornList.length === 0) return;
    sfx.click();
    runAct((st) => {
      for (const slot of ALL_COS_SLOTS) st.cosmetics[slot] = null;
      return '✨ Đã tháo toàn bộ trang phục đang mặc';
    });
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
      }, false);
    } else {
      runAct((st) => saveOutfitPreset(st, idx, label), false);
    }
    setSlotDrafts((prev) => {
      const next = [...prev];
      next[idx] = null;
      return next;
    });
    setEditingSlotIdx(null);
    bus.emit('typing', false);
  };

  const handleEquipRod = (rodId: string) => {
    sfx.open();
    runAct((st) => equipRod(st, rodId));
  };

  const handleToggleRodDrawn = () => {
    sfx.click();
    apply((st) => {
      st.fishingGear.rodDrawn = !st.fishingGear.rodDrawn;
    });
    const nextDrawn = !viewData.rodDrawn;
    toast(nextDrawn ? '🎣 Đã rút cần câu cầm trên tay' : '✋ Đã cất cần — đi dạo tay không');
    syncPersist();
  };

  const handleEquipReel = (reelId: string) => {
    sfx.open();
    runAct((st) => equipReel(st, reelId), false);
  };

  const handleEquipBobber = (bobberId: string) => {
    sfx.open();
    runAct((st) => equipBobber(st, bobberId), false);
  };

  const handleEquipBoat = (boatId: CustomBoatId) => {
    sfx.open();
    const res = apply((st) => equipBoat(st, boatId));
    if (res) {
      toast(res.msg, res.ok ? 'ok' : 'err');
      if (res.ok) syncPersist();
    }
  };

  const theme = TIER_THEME[viewData.bestRarity];
  const layoutStyle = {
    ['--cp-acc' as string]: theme.accent,
    ['--cp-acc2' as string]: theme.accent2,
    ['--cp-glow' as string]: theme.glow,
  } as CSSProperties;

  return (
    <div className="cp-layout" style={layoutStyle}>
      <style>{CHAR_PROFILE_CSS}</style>

      {/* ==================== LEFT COLUMN: FULL-HEIGHT HOLOGRAPHIC ANGLER SHOWCASE ==================== */}
      <aside className="cp-left-card">
        <div className="cp-stage-wrap">
          <div className="cp-stage-beam" aria-hidden="true" />
          <div className="cp-stage-ring" aria-hidden="true" />
          <div className="cp-stage-pedestal" aria-hidden="true" />
          <span className="cp-crest-pill">{theme.badge}</span>

          <div className="cp-stage-tools">
            <button
              type="button"
              className={`cp-zoom-btn ${viewData.rodDrawn ? 'on-teal' : ''}`}
              title={viewData.rodDrawn ? 'Đang cầm cần — bấm để cất cần' : 'Đang tay không — bấm để rút cần câu'}
              aria-label={viewData.rodDrawn ? 'Cất cần câu' : 'Rút cần câu'}
              onClick={handleToggleRodDrawn}
            >
              {viewData.rodDrawn ? '🎣' : '✋'}
            </button>
            <button
              type="button"
              className={`cp-zoom-btn ${stageZoom === 'closeup' ? 'on' : ''}`}
              title={stageZoom === 'closeup' ? 'Xem toàn thân' : 'Phóng to cận cảnh khuôn mặt & phụ kiện'}
              aria-label={stageZoom === 'closeup' ? 'Xem toàn thân' : 'Phóng to cận cảnh'}
              onClick={() => {
                sfx.click();
                setStageZoom((z) => (z === 'full' ? 'closeup' : 'full'));
              }}
            >
              {stageZoom === 'closeup' ? '🧍' : '🔎'}
            </button>
          </div>

          <div className="cp-doll-holder">
            <HeroDoll
              look={viewData.currentLook}
              chibiId={viewData.permanentChibiId}
              held={viewData.activeRodId}
              wings={viewData.wings}
              pet={viewData.pet}
              scale={4.2}
              dir={stageDir}
              onDirChange={setStageDir}
              zoom={stageZoom}
              sparkleKey={sparkleKey}
              rarityAura={viewData.stageRarityAura}
              showControls={false}
            />
          </div>

          {/* Floating studio turntable direction strip nested inside pedestal */}
          <div className="cp-dir-strip" role="group" aria-label="Xoay hướng nhân vật">
            {PROFILE_DIRS.map(({ dir, label }) => (
              <button
                key={dir}
                type="button"
                className={stageDir === dir ? 'on' : ''}
                onClick={() => {
                  sfx.click();
                  setStageDir(dir);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Identity Name + Title + Career Crest */}
        <div className="cp-id-block">
          <h2 className="cp-pname" title={viewData.name}>
            {viewData.name}
          </h2>

          <div className="cp-title-ribbon">
            {viewData.activeTitle ? (
              <TitleBadge title={viewData.activeTitle} size="md" />
            ) : (
              <span
                className="cp-career-badge"
                style={{ color: viewData.career.current.color, borderColor: `${viewData.career.current.color}66` }}
              >
                {viewData.career.current.emoji} {viewData.career.current.name}
              </span>
            )}
          </div>

          {viewData.activeTitle && (
            <span className="cp-career-subpill" style={{ color: viewData.career.current.color }}>
              {viewData.career.current.emoji} {viewData.career.current.name} · Bậc {viewData.career.current.tier}/8
            </span>
          )}
        </div>

        {/* Wallet Bar */}
        <div className="cp-wallet-strip">
          <span className="cp-w gold" title="Vàng hiện có">
            🪙 {fmt(viewData.gold)}
          </span>
          <span className="cp-w gem" title="Kim cương hiện có">
            💎 {fmt(viewData.gems)}
          </span>
          <span className="cp-w shell" title="Sò biển hiện có">
            🐚 {fmt(viewData.shells)}
          </span>
        </div>

        {/* Live Combined Angler Power Matrix (replaces boring text hint & eliminates empty void!) */}
        <div className="cp-power-card" aria-label="Tổng chỉ số đang kích hoạt">
          <div className="cp-power-head">
            <span>⚡ CHỈ SỐ HIỆN TẠI</span>
            <em>Tổng cộng</em>
          </div>
          <div className="cp-power-grid">
            <div className="cp-pow-cell luck" title="Hệ số cá hiếm từ bộ đồ câu và Hạng Nghiệp">
              <span>🍀 Cá hiếm</span>
              <b className="cp-num">
                ×{viewData.combinedRareMult}
                {viewData.careerLuckBonusPct > 0 ? <small> +{viewData.careerLuckBonusPct}%</small> : null}
              </b>
            </div>
            <div className="cp-pow-cell bite" title="Tốc độ cá cắn câu từ cần, máy, phao">
              <span>⚡ Cắn nhanh</span>
              <b className="cp-num">+{viewData.combinedBiteBonusPct}%</b>
            </div>
            <div className="cp-pow-cell gold" title="Thưởng Vàng bán cá từ Hạng Nghiệp và Thời trang">
              <span>🪙 Bán cá</span>
              <b className="cp-num">+{viewData.combinedGoldBonusPct}%</b>
            </div>
            <div className="cp-pow-cell move" title="Tốc độ di chuyển bộ và tốc độ chèo thuyền">
              <span>👟 Di chuyển</span>
              <b className="cp-num">
                +{Math.round(viewData.cosBonus.speed * 100)}%
                <small> · ⛵×{viewData.activeBoat.speedMult.toFixed(1)}</small>
              </b>
            </div>
          </div>
        </div>

        {/* Compact Action Shortcuts */}
        <div className="cp-left-actions">
          <button
            type="button"
            className="cp-left-act"
            onClick={() => {
              sfx.open();
              bus.emit('panel', 'fishbag');
            }}
          >
            🐟 Kho Cá
          </button>
          <button
            type="button"
            className="cp-left-act gold"
            onClick={() => {
              sfx.open();
              bus.emit('panel', 'moments');
            }}
          >
            📸 Lưu Niệm ({viewData.totalMoments})
          </button>
        </div>
      </aside>

      {/* ==================== RIGHT COLUMN: CLEAN 4-SECTION HUB ==================== */}
      <section className="cp-right-col">
        {/* Top Segmented Navigation Bar */}
        <nav className="cp-nav-bar" role="tablist" aria-label="Phân mục Hồ Sơ">
          {(
            [
              { id: 'overview', icon: '📊', label: 'Tổng Quan', badge: null },
              { id: 'wardrobe', icon: '👗', label: 'Tủ Đồ', badge: viewData.ownedCosmetics.length },
              { id: 'gear', icon: '🎣', label: 'Đồ Câu & Thuyền', badge: viewData.ownedGearTotal },
              { id: 'titles', icon: '🏷️', label: 'Danh Hiệu', badge: viewData.ownedTitleCount },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={mainTab === t.id}
              className={`cp-nav-tab ${mainTab === t.id ? 'on' : ''}`}
              onClick={() => switchMainTab(t.id)}
            >
              <span className="cp-nav-ico" aria-hidden="true">
                {t.icon}
              </span>
              <span className="cp-nav-lbl">{t.label}</span>
              {t.badge !== null && <em className="cp-nav-cnt cp-num">{t.badge}</em>}
            </button>
          ))}
        </nav>

        {/* ================================================================= */}
        {/* TAB 1: TỔNG QUAN (Career Banner · 4 KPIs · Balanced Loadout · 3×2 Trophy Wall · Polaroids) */}
        {/* ================================================================= */}
        {mainTab === 'overview' && (() => {
          const displayedTrophies = trophyMode === 'diverse' ? viewData.trophyWallDiverse : viewData.trophyWallTop;
          return (
          <div className="cp-tab-pane">
            {/* 1. Hero Hạng Nghiệp Ngư Thủ — Gọn, Rực Rỡ, Không Khoảng Trống Thừa */}
            <div
              className="cp-subcard cp-career-card"
              style={{
                ['--rk-c' as string]: viewData.career.current.color,
                borderColor: `${viewData.career.current.color}55`,
              }}
              title={`${viewData.career.current.name} (Bậc ${viewData.career.current.tier}/8) — ${viewData.career.current.desc}`}
            >
              <div className="cp-career-top">
                <div className="cp-career-id">
                  <span className="cp-career-emblem" aria-hidden="true">
                    {viewData.career.current.emoji}
                  </span>
                  <div className="cp-career-meta">
                    <div className="cp-career-name-row">
                      <h4 style={{ color: viewData.career.current.color }}>{viewData.career.current.name}</h4>
                      <span className="cp-rank-tier-pill">Bậc {viewData.career.current.tier}/8</span>
                    </div>
                    <small className="cp-career-next-txt">
                      {viewData.career.next
                        ? `Còn ${fmt(Math.max(0, viewData.career.next.minScore - viewData.career.score))} điểm → ${viewData.career.next.emoji} ${viewData.career.next.name}`
                        : '👑 Đã đạt đỉnh cao Ngư Thủ Thanh Bình'}
                    </small>
                  </div>
                </div>

                <div className="cp-career-right">
                  <div className="cp-career-perks">
                    <span title="May mắn cá hiếm">
                      🍀 <b>+{viewData.careerLuckBonusPct}%</b>
                    </span>
                    <span title="Thưởng Vàng bán cá">
                      🪙 <b>+{Math.round(viewData.career.current.goldBonus * 100)}%</b>
                    </span>
                    <span title="Tổng Vương Miện Vàng">
                      👑 <b>{viewData.career.crownsTotal}</b>
                    </span>
                  </div>
                  <span className="cp-career-score cp-num">⭐ {fmt(viewData.career.score)}</span>
                </div>
              </div>

              <div className="cp-career-bar-row">
                <Bar value={viewData.career.progressPct / 100} tone="gold" />
              </div>
            </div>

            {/* 2. 4 Chỉ Số Câu Cá Cốt Lõi (Color-Coded Cards) */}
            <div className="cp-kpi-grid">
              <div className="cp-kpi sky">
                <div className="cp-kpi-top">
                  <span className="cp-kpi-ico">🐟</span>
                  <small>Cá đã câu</small>
                </div>
                <b className="cp-num">{fmt(viewData.fishTotal)}</b>
                <span className="cp-kpi-sub">Tổng chiến lợi phẩm</span>
              </div>

              <div className="cp-kpi mint">
                <div className="cp-kpi-top">
                  <span className="cp-kpi-ico">📖</span>
                  <small>Bách khoa loài</small>
                </div>
                <b className="cp-num">
                  {viewData.discoveredSpecies}
                  <em>/{ALL_FISH_SPECIES.length}</em>
                </b>
                <div className="cp-kpi-mini-prog" aria-hidden="true">
                  <i style={{ width: `${Math.max(viewData.discoveredSpecies > 0 ? 4 : 0, viewData.atlasPct)}%` }} />
                </div>
              </div>

              <div className="cp-kpi gold">
                <div className="cp-kpi-top">
                  <span className="cp-kpi-ico">📏</span>
                  <small>Kỷ lục lớn nhất</small>
                </div>
                <b className="cp-num">{viewData.biggest ? `${viewData.biggest.cm}cm` : '—'}</b>
                <span className="cp-kpi-sub">
                  {viewData.biggest
                    ? `${viewData.biggestKg}kg · ${viewData.biggestDef?.name ?? 'Kỷ lục'}`
                    : 'Chưa có kỷ lục'}
                </span>
              </div>

              <div className="cp-kpi hot">
                <div className="cp-kpi-top">
                  <span className="cp-kpi-ico">🔥</span>
                  <small>Chuỗi cao nhất</small>
                </div>
                <b className="cp-num">×{viewData.bestCombo}</b>
                <span className="cp-kpi-sub">Liên tiếp hoàn hảo</span>
              </div>
            </div>

            {/* 3. Trang Bị & Thời Trang Cân Xứng 2 Cột (Không Cắt Tên, Không Trống Trải!) */}
            <div className="cp-gear-row">
              {/* Cột Trái: Bộ Đồ Câu & Thuyền */}
              <div className="cp-subcard cp-eq-card">
                <div className="cp-sub-head">
                  <h4>
                    🎣 Bộ Đồ Câu{' '}
                    <em className="cp-rar-mini" style={{ color: BRIGHT_RARITY_COLOR[viewData.activeRod.rarity] }}>
                      [{RARITY_NAME[viewData.activeRod.rarity]}]
                    </em>
                  </h4>
                  <button type="button" className="cp-link-btn" onClick={() => openGearAt('rod')}>
                    Đổi đồ câu →
                  </button>
                </div>

                {/* Featured Rod Banner (Full Width -> KHÔNG BAO GIỜ bị cắt chữ!) */}
                <button
                  type="button"
                  className="cp-rod-feature"
                  style={{ ['--rc' as string]: BRIGHT_RARITY_COLOR[viewData.activeRod.rarity] }}
                  onClick={() => openGearAt('rod')}
                  title="Bấm để đổi cần câu đang sở hữu"
                >
                  <div className="cp-rod-feat-art">
                    <RodVisual
                      rodId={viewData.activeRodId}
                      rarity={viewData.activeRod.rarity}
                      width={78}
                      height={36}
                      animated={false}
                      reelId={viewData.activeReelId}
                    />
                  </div>
                  <div className="cp-rod-feat-info">
                    <div className="cp-rod-feat-name">
                      <b>
                        {viewData.activeRod.name}
                        {viewData.activeRodStatus.plus > 0 ? ` +${viewData.activeRodStatus.plus}` : ''}
                      </b>
                      {(viewData.activeRodEnchantLines.length > 0 || viewData.activeRodEnchant) && (
                        <RodEnchantBadge
                          lines={viewData.activeRodEnchantLines}
                          enchantId={viewData.activeRodEnchant}
                          size="xs"
                        />
                      )}
                    </div>
                    <div className="cp-rod-feat-meta">
                      <span className="cp-dur-inline">
                        🛡️ {viewData.activeRodStatus.curDur}/{viewData.activeRodStatus.maxDur}
                      </span>
                      <span>🍀 ×{viewData.combinedRareMult}</span>
                      {viewData.combinedBiteBonusPct > 0 && <span>⚡ +{viewData.combinedBiteBonusPct}%</span>}
                    </div>
                  </div>
                </button>

                {/* Máy Câu + Phao Câu 2 cột rõ ràng */}
                <div className="cp-subgear-2">
                  <button
                    type="button"
                    className="cp-subgear-tile"
                    style={{ ['--rc' as string]: BRIGHT_RARITY_COLOR[viewData.activeReel.rarity] }}
                    onClick={() => openGearAt('reel')}
                    title={`${viewData.activeReel.name} — Bấm để đổi máy câu`}
                  >
                    <div className="cp-sg-art">
                      <ReelVisual reelId={viewData.activeReelId} size={30} />
                    </div>
                    <div className="cp-sg-txt">
                      <small>Máy câu</small>
                      <b>{viewData.activeReel.name}</b>
                    </div>
                  </button>

                  <button
                    type="button"
                    className="cp-subgear-tile"
                    style={{ ['--rc' as string]: BRIGHT_RARITY_COLOR[viewData.activeBobber.rarity] }}
                    onClick={() => openGearAt('bobber')}
                    title={`${viewData.activeBobber.name} — Bấm để đổi phao câu`}
                  >
                    <div className="cp-sg-art">
                      <BobberVisual bobberId={viewData.activeBobberId} size={28} animated={false} />
                    </div>
                    <div className="cp-sg-txt">
                      <small>Phao câu</small>
                      <b>{viewData.activeBobber.name}</b>
                    </div>
                  </button>
                </div>

                {/* Thanh Thuyền Đang Lái */}
                <button
                  type="button"
                  className="cp-boat-mini-bar"
                  title="Bấm để đổi thuyền đang sở hữu"
                  onClick={() => openGearAt('boat')}
                >
                  <span>
                    {viewData.activeBoat.emoji} <b>{viewData.activeBoat.name}</b>
                  </span>
                  <small>
                    Tốc ×{viewData.activeBoat.speedMult.toFixed(2)} · Cá sâu +
                    {Math.round(viewData.activeBoat.deepRareBonus * 100)}%
                  </small>
                </button>
              </div>

              {/* Cột Phải: Tủ Đồ & 10 Ô Trang Phục Trực Quan 5×2 */}
              <div className="cp-subcard cp-eq-card">
                <div className="cp-sub-head">
                  <h4>
                    👗 Thời Trang Đang Mặc{' '}
                    <em className="cp-title-cnt">
                      {viewData.wornList.length}/{ALL_COS_SLOTS.length}
                    </em>
                  </h4>
                  <button type="button" className="cp-link-btn gold" onClick={() => openWardrobeAt('all')}>
                    Tủ Đồ ({viewData.ownedCosmetics.length}) →
                  </button>
                </div>

                <div className="cp-buff-chips">
                  <span className="cp-buff-chip" title="Tốc độ di chuyển từ trang phục">
                    👟 +{Math.round(viewData.cosBonus.speed * 100)}%
                  </span>
                  <span className="cp-buff-chip gold" title="Thưởng Vàng từ trang phục">
                    🪙 +{Math.round(viewData.cosBonus.gold * 1000) / 10}%
                  </span>
                  {viewData.cosBonus.xp > 0 && (
                    <span className="cp-buff-chip sky" title="Thưởng kinh nghiệm">
                      ✨ +{Math.round(viewData.cosBonus.xp * 100)}% XP
                    </span>
                  )}
                </div>

                {/* Lưới 5×2 hiển thị đủ 10 ô trang phục đang mặc — cân bằng tuyệt đối với cột Đồ Câu! */}
                <div className="cp-worn-matrix">
                  {WORN_SLOT_META.map(({ slot, label, cat, jewSub: targetSub }) => {
                    const def = viewData.wornMap[slot];
                    const rCol = def ? BRIGHT_RARITY_COLOR[def.rarity] : undefined;
                    return (
                      <button
                        key={slot}
                        type="button"
                        className={`cp-wm-cell ${def ? 'filled' : 'empty'}`}
                        style={rCol ? { ['--rc' as string]: rCol } : undefined}
                        title={
                          def
                            ? `${label}: ${def.name} (${RARITY_NAME[def.rarity]}) — Bấm để thay đổi`
                            : `${label}: Chưa mặc — Bấm để chọn từ Tủ Đồ`
                        }
                        onClick={() => openWardrobeAt(cat, targetSub)}
                      >
                        <div className="cp-wm-art">
                          {def ? (
                            <CosmeticThumb kind={def.kind} id={def.id} size={28} />
                          ) : (
                            <span className="cp-wm-dash">+</span>
                          )}
                        </div>
                        <span className="cp-wm-lbl">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 4. Tường Chiến Tích — Lưới 3×2 Chuẩn Cân Xứng (KHÔNG BAO GIỜ LẺ 5+1!) */}
            <div className="cp-subcard cp-trophy-wall">
              <div className="cp-sub-head">
                <div className="cp-trophy-head-left">
                  <h4>🖼️ Tường Chiến Tích ({displayedTrophies.length}/6)</h4>
                  <div className="cp-trophy-toggle" role="group" aria-label="Chế độ trưng bày chiến tích">
                    <button
                      type="button"
                      className={trophyMode === 'diverse' ? 'on' : ''}
                      onClick={() => {
                        sfx.click();
                        setTrophyMode('diverse');
                      }}
                    >
                      ✨ Đa dạng loài
                    </button>
                    <button
                      type="button"
                      className={trophyMode === 'top' ? 'on' : ''}
                      onClick={() => {
                        sfx.click();
                        setTrophyMode('top');
                      }}
                    >
                      👑 Khủng nhất
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  className="cp-link-btn"
                  onClick={() => {
                    sfx.open();
                    bus.emit('panel', 'fishbag');
                  }}
                >
                  Kho Cá →
                </button>
              </div>

              {displayedTrophies.length === 0 ? (
                <div className="cp-wall-empty">🎣 Chưa có chiến lợi phẩm — ra hồ thả câu săn cá quý trưng bày lên tường nhé!</div>
              ) : (
                <div className="cp-wall-grid">
                  {displayedTrophies.map((f, idx) => {
                    const mut = f.mutation ? FISH_MUTATIONS[f.mutation] : null;
                    const rKey = f.isSuperRare ? 'mythic' : f.rarity ?? 'common';
                    const rCol = mut ? mut.color : FISH_TROPHY_COLOR[rKey] ?? '#fbbf24';
                    const rankMedal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`;
                    return (
                      <div
                        key={f.uuid}
                        className={`cp-plaque ${idx === 0 ? 'is-top1' : ''}`}
                        style={{ ['--pc' as string]: rCol }}
                        title={`${f.name} · ${f.cm}cm · ${f.kg}kg · ${f.zoneName}`}
                      >
                        <div className="cp-plaque-top">
                          <span className={`cp-plaque-rank ${idx < 3 ? 'medal' : ''}`}>{rankMedal}</span>
                          <div className="cp-plaque-tags">
                            {f.crown === 'king' && (
                              <span className="cp-plaque-tag king" title="Vương Miện Vàng">
                                👑
                              </span>
                            )}
                            {mut ? (
                              <span className="cp-plaque-tag mut" style={{ borderColor: `${mut.color}88`, color: mut.color }}>
                                {mut.emoji} {mut.name}
                              </span>
                            ) : (
                              <span className="cp-plaque-tag rar" style={{ color: rCol, borderColor: `${rCol}55` }}>
                                {FISH_TROPHY_LABEL[rKey] ?? rKey}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="cp-plaque-art">
                          <FishVisual fish={f} width={96} height={50} />
                        </div>

                        <div className="cp-plaque-foot">
                          <b className="cp-plaque-name">{f.name}</b>
                          <small className="cp-plaque-meta cp-num">
                            {f.cm}cm · {f.kg}kg
                          </small>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 5. Khoảnh Khắc Đã Ghim (3 Khung Polaroid Cân Đối) */}
            <div className="cp-subcard cp-moments-card">
              <div className="cp-sub-head">
                <h4>
                  📸 Khoảnh Khắc Vinh Danh ({viewData.pinnedMoments.length}/{MAX_PINNED_MOMENTS})
                </h4>
                <button
                  type="button"
                  className="cp-link-btn gold"
                  onClick={() => {
                    sfx.open();
                    bus.emit('panel', 'moments');
                  }}
                >
                  Mở Album ({viewData.totalMoments}) →
                </button>
              </div>
              <div className="cp-pinned-grid">
                {[0, 1, 2].map((slotIdx) => {
                  const m = viewData.pinnedMoments[slotIdx];
                  if (!m) {
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        className="cp-pin-slot empty"
                        onClick={() => {
                          sfx.open();
                          bus.emit('panel', 'moments');
                        }}
                      >
                        <span>📸</span>
                        <small>Ghim khoảnh khắc từ Album</small>
                      </button>
                    );
                  }
                  const fishDef = m.fishId ? FISH_BY_ID[m.fishId] : null;
                  const mut = m.mutation ? FISH_MUTATIONS[m.mutation] : null;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      className="cp-pin-slot filled"
                      style={mut ? { ['--pin-c' as string]: mut.color } : undefined}
                      onClick={() => {
                        sfx.open();
                        bus.emit('panel', 'moments');
                      }}
                      title={`${m.title} — Bấm để xem trong Phòng Lưu Niệm`}
                    >
                      <div className="cp-pin-art">
                        {fishDef ? (
                          <FishVisual fish={fishDef} width={76} height={42} />
                        ) : (
                          <span className="cp-pin-emoji">{m.fishEmoji || '🏆'}</span>
                        )}
                        {mut && (
                          <i className="cp-pin-mut" style={{ background: mut.color }}>
                            {mut.emoji}
                          </i>
                        )}
                      </div>
                      <b className="cp-pin-title">{m.title}</b>
                      <small className="cp-pin-sub">
                        {m.cm ? `${m.cm.toFixed(1)}cm · ` : ''}
                        {m.zoneName}
                      </small>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          );
        })()}

        {/* ================================================================= */}
        {/* TAB 2: TỦ ĐỒ CÁ NHÂN (CHỈ HIỂN THỊ ĐỒ BẠN ĐANG SỞ HỮU!)         */}
        {/* ================================================================= */}
        {mainTab === 'wardrobe' && (
          <div className="cp-tab-pane">
            {/* 1. Khung 10 ô Đang Mặc + Tổng Chỉ Số */}
            <div className="cp-subcard cp-wd-worn-card">
              <div className="cp-sub-head">
                <div className="cp-wd-worn-head-left">
                  <h4>
                    ✨ Đang Mặc{' '}
                    <em className="cp-title-cnt">
                      {viewData.wornList.length}/{ALL_COS_SLOTS.length}
                    </em>
                  </h4>
                  <div className="cp-wd-bonus-inline">
                    {viewData.cosBonus.speed > 0 && (
                      <span className="cp-bmini teal">👟 +{Math.round(viewData.cosBonus.speed * 100)}%</span>
                    )}
                    {viewData.cosBonus.gold > 0 && (
                      <span className="cp-bmini gold">🪙 +{Math.round(viewData.cosBonus.gold * 1000) / 10}%</span>
                    )}
                    {viewData.cosBonus.xp > 0 && (
                      <span className="cp-bmini sky">✨ +{Math.round(viewData.cosBonus.xp * 100)}%</span>
                    )}
                  </div>
                </div>
                {viewData.wornList.length > 0 && (
                  <button type="button" className="cp-tf-btn clear" onClick={handleUnequipAllCosmetics}>
                    ✕ Tháo tất cả
                  </button>
                )}
              </div>

              <div className="cp-wd-slots-grid">
                {WORN_SLOT_META.map(({ slot, label, cat, jewSub: targetSub }) => {
                  const wornDef = viewData.wornMap[slot];
                  const rCol = wornDef ? BRIGHT_RARITY_COLOR[wornDef.rarity] : undefined;
                  const isActiveCat =
                    wardrobeCat === cat && (cat !== 'jewelry' || jewSub === 'all' || jewSub === targetSub);

                  return (
                    <div
                      key={slot}
                      role="button"
                      tabIndex={0}
                      className={`cp-wd-slot ${wornDef ? 'filled' : 'empty'} ${isActiveCat ? 'focus' : ''}`}
                      style={rCol ? { ['--rc' as string]: rCol } : undefined}
                      title={
                        wornDef
                          ? `${label}: ${wornDef.name} (${RARITY_NAME[wornDef.rarity]}) — Bấm để xem mục ${label}`
                          : `${label}: Đang trống — Bấm để chọn từ tủ đồ`
                      }
                      onClick={() => {
                        sfx.click();
                        setWardrobeCat(cat);
                        if (targetSub) setJewSub(targetSub);
                        setWdRarity('ALL');
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          sfx.click();
                          setWardrobeCat(cat);
                          if (targetSub) setJewSub(targetSub);
                          setWdRarity('ALL');
                        }
                      }}
                    >
                      <span className="cp-wd-slot-k">{label}</span>
                      <span className="cp-wd-slot-v">{wornDef ? wornDef.name : 'Trống'}</span>
                      {wornDef && (
                        <button
                          type="button"
                          className="cp-wd-slot-x"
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
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 2. Danh mục Tủ Đồ (chỉ đếm & lọc trên đồ đã sở hữu) */}
            <div className="cp-subcard cp-wd-browser">
              <div className="cp-wd-cats" role="tablist" aria-label="Phân loại tủ đồ">
                {WARDROBE_CATS.map((c) => {
                  const cnt = viewData.catCounts[c.id];
                  const isEmpty = c.id !== 'presets' && cnt === 0;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="tab"
                      aria-selected={wardrobeCat === c.id}
                      className={`cp-wd-cat ${wardrobeCat === c.id ? 'on' : ''} ${isEmpty ? 'zero' : ''}`}
                      onClick={() => {
                        sfx.click();
                        setWardrobeCat(c.id);
                        setWdRarity('ALL');
                      }}
                    >
                      <span>{c.icon}</span>
                      <span>{c.label}</span>
                      <em className="cp-num">{c.id === 'presets' ? `${cnt}/4` : cnt}</em>
                    </button>
                  );
                })}
              </div>

              {/* Controls Row (chỉ hiển thị cho danh mục vật phẩm) */}
              {wardrobeCat !== 'presets' && (
                <>
                  <div className="cp-wd-toolbar">
                    <div className="cp-wd-toolbar-left">
                      {wardrobeCat === 'jewelry' && (
                        <div className="cp-wd-subpills">
                          {(
                            [
                              ['all', `Tất cả (${viewData.jewCounts.all})`],
                              ['face', `Kính (${viewData.jewCounts.face})`],
                              ['neck', `Cổ (${viewData.jewCounts.neck})`],
                              ['ear', `Tai (${viewData.jewCounts.ear})`],
                            ] as const
                          ).map(([sub, lbl]) => (
                            <button
                              key={sub}
                              type="button"
                              className={`cp-tf-btn ${jewSub === sub ? 'on' : ''}`}
                              onClick={() => {
                                sfx.click();
                                setJewSub(sub);
                                setWdRarity('ALL');
                              }}
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>
                      )}
                      {availableWdRarities.length >= 2 && (
                        <div className="cp-wd-rar-strip" role="group" aria-label="Lọc phẩm cấp">
                          <button
                            type="button"
                            className={`cp-rar-pill-btn ${wdRarity === 'ALL' ? 'on' : ''}`}
                            onClick={() => {
                              sfx.click();
                              setWdRarity('ALL');
                            }}
                          >
                            Tất cả <em>{wardrobeCatItems.length}</em>
                          </button>
                          {availableWdRarities.map((r) => (
                            <button
                              key={r}
                              type="button"
                              className={`cp-rar-pill-btn ${wdRarity === r ? 'on' : ''}`}
                              style={{ ['--rc' as string]: BRIGHT_RARITY_COLOR[r] }}
                              title={RARITY_NAME[r]}
                              onClick={() => {
                                sfx.click();
                                setWdRarity(r);
                              }}
                            >
                              <i className="cp-rar-dot" />
                              <span>{r}</span>
                              <em>{wardrobeRarityCounts[r]}</em>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="cp-wd-toolbar-right">
                      <div className="cp-search-box">
                        <input
                          type="text"
                          className="cp-search-input"
                          value={wdSearch}
                          placeholder="🔍 Tìm trong tủ đồ..."
                          aria-label="Tìm món trong tủ đồ"
                          onChange={(e) => setWdSearch(e.target.value)}
                          onFocus={() => bus.emit('typing', true)}
                          onBlur={() => bus.emit('typing', false)}
                          onKeyDown={(e) => {
                            if (e.key === 'Escape' && wdSearch) {
                              e.preventDefault();
                              e.stopPropagation();
                              e.nativeEvent.stopImmediatePropagation();
                              setWdSearch('');
                            }
                          }}
                        />
                        {wdSearch && (
                          <button
                            type="button"
                            className="cp-search-clear"
                            aria-label="Xóa tìm kiếm"
                            onClick={() => setWdSearch('')}
                          >
                            ✕
                          </button>
                        )}
                      </div>
                      <select
                        className="cp-sort-select"
                        value={wdSort}
                        aria-label="Sắp xếp tủ đồ"
                        onChange={(e) => {
                          sfx.click();
                          setWdSort(e.target.value as WardrobeSort);
                        }}
                      >
                        <option value="worn_rarity">Đang mặc → Hiếm</option>
                        <option value="rarity">Hiếm cao → thấp</option>
                        <option value="name">Tên A → Z</option>
                      </select>
                    </div>
                  </div>

                  {/* Owned Items Grid */}
                  {displayedOwnedCosmetics.length === 0 ? (
                    <div className="cp-wall-empty cp-wd-empty">
                      {wdSearch || wdRarity !== 'ALL' ? (
                        <>
                          <p>Không có món nào trong tủ đồ khớp với từ khóa / bộ lọc hiện tại.</p>
                          <button
                            type="button"
                            className="cp-link-btn"
                            onClick={() => {
                              sfx.click();
                              setWdSearch('');
                              setWdRarity('ALL');
                            }}
                          >
                            Đặt lại bộ lọc
                          </button>
                        </>
                      ) : (
                        <p>
                          👗 Bạn chưa sở hữu món nào trong mục này — ghé <b>Tiệm Thời Trang Cô Linh</b> trên bản đồ để mua sắm nhé!
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="cp-wd-grid">
                      {displayedOwnedCosmetics.map((item) => {
                        const isWorn = viewData.wornMap[item.kind]?.id === item.id;
                        const rCol = BRIGHT_RARITY_COLOR[item.rarity];
                        const bonuses = bonusTagsOf(item);
                        const petInfo = item.kind === 'pet' ? viewData.petLevelsMap[item.id] : null;
                        const expLeft = viewData.expiryMap[item.id];
                        const tipText = `${item.name} [${RARITY_NAME[item.rarity]}]${bonuses.length ? ` · ${bonuses.join(', ')}` : ''}${item.desc ? `\n${item.desc}` : ''}`;

                        return (
                          <article
                            key={item.id}
                            className={`cp-wd-card ${isWorn ? 'worn' : ''}`}
                            style={{ ['--rc' as string]: rCol }}
                            title={tipText}
                          >
                            <div className="cp-wd-card-top">
                              <span className="cp-wd-rar" style={{ color: rCol }}>
                                <i style={{ background: rCol }} />
                                {item.rarity}
                              </span>
                              {isWorn ? (
                                <span className="cp-wd-badge worn">✓ Đang mặc</span>
                              ) : expLeft ? (
                                <span className="cp-wd-badge timed">⏳ {fmtTime(expLeft)}</span>
                              ) : petInfo && petInfo.level > 1 ? (
                                <span className="cp-wd-badge petlv">★ Lv.{petInfo.level}</span>
                              ) : wardrobeCat === 'all' ? (
                                <span className="cp-wd-badge slot">{SLOT_LABEL[item.kind]}</span>
                              ) : null}
                            </div>

                            <button
                              type="button"
                              className="cp-wd-art-btn"
                              onClick={() => handleToggleOwnedCosmetic(item)}
                              aria-label={isWorn ? `Tháo ${item.name}` : `Mặc ${item.name}`}
                            >
                              <CosmeticThumb kind={item.kind} id={item.id} size={58} />
                            </button>

                            <b className="cp-wd-name">{item.name}</b>

                            <div className="cp-wd-meta-line">
                              {bonuses[0] ? (
                                <span className="cp-wd-bonus-tag">{bonuses[0]}</span>
                              ) : petInfo && petInfo.rareBonus > 0 ? (
                                <span className="cp-wd-bonus-tag">+{Math.round(petInfo.rareBonus * 100)}% cá hiếm</span>
                              ) : (
                                <span className="cp-wd-slot-muted">{RARITY_NAME[item.rarity]}</span>
                              )}
                            </div>

                            <button
                              type="button"
                              className={`cp-wd-act-btn ${isWorn ? 'unequip' : 'equip'}`}
                              onClick={() => handleToggleOwnedCosmetic(item)}
                            >
                              {isWorn ? 'Tháo ra' : 'Mặc ngay'}
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {/* Sub-tab: Bộ Phối Cá Nhân (4 ô) & Bộ Đủ Món Đã Sở Hữu */}
              {wardrobeCat === 'presets' && (
                <div className="cp-presets-wrap">
                  <div className="cp-sub-head">
                    <h4>💾 Bộ Phối Cá Nhân (4 ô lưu)</h4>
                    <span className="cp-muted-hint">Lưu nhanh trang phục đang mặc để đổi trong 1 chạm</span>
                  </div>
                  <div className="cp-custom-presets-grid">
                    {[0, 1, 2, 3].map((idx) => {
                      const saved = viewData.savedPresets[idx];
                      const ownedSlots = saved
                        ? filterOwnedSlots(saved.slots, viewData.ownedCosSet, viewData.gender)
                        : null;
                      const savedLook = ownedSlots ? makeOwnedPreviewLook(ownedSlots) : null;
                      const rawInputValue = slotDrafts[idx] !== null ? slotDrafts[idx]! : saved?.name ?? '';
                      const draftName = rawInputValue.trim() || saved?.name || `Bộ phối #${idx + 1}`;
                      return (
                        <div key={idx} className={`cp-preset-slot-card ${saved ? 'filled' : ''}`}>
                          <div className="cp-preset-avatar">
                            {savedLook ? (
                              <AvatarView
                                chibiId={viewData.permanentChibiId}
                                look={savedLook}
                                scale={2.15}
                                showWings
                                showPet
                                animate={false}
                              />
                            ) : (
                              <div className="cp-preset-empty-ico">
                                <span>👗</span>
                                <small>Ô #{idx + 1}</small>
                              </div>
                            )}
                          </div>
                          <div className="cp-preset-info">
                            <input
                              type="text"
                              className="cp-preset-input"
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
                            <div className="cp-preset-btns">
                              <button
                                type="button"
                                className="cp-wd-act-btn ghost"
                                onClick={() => {
                                  sfx.click();
                                  runAct((st) => saveOutfitPreset(st, idx, draftName), false);
                                  setSlotDrafts((prev) => {
                                    const next = [...prev];
                                    next[idx] = null;
                                    return next;
                                  });
                                }}
                              >
                                Lưu bộ đang mặc
                              </button>
                              {saved && ownedSlots && (
                                <button
                                  type="button"
                                  className="cp-wd-act-btn equip"
                                  onClick={() => {
                                    sfx.click();
                                    runAct((st) => applyOutfitPreset(st, ownedSlots, saved.name));
                                  }}
                                >
                                  Mặc lại
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Chỉ hiển thị những bộ sưu tập mà bạn ĐÃ SỞ HỮU ĐỦ 100% MÓN */}
                  {viewData.ownedOfficialSets.length > 0 && (
                    <>
                      <div className="cp-sub-head" style={{ marginTop: 6 }}>
                        <h4>
                          ✨ Bộ Đủ Món Đã Sở Hữu{' '}
                          <em className="cp-title-cnt">{viewData.ownedOfficialSets.length}</em>
                        </h4>
                      </div>
                      <div className="cp-owned-sets-grid">
                        {viewData.ownedOfficialSets.map((set) => (
                          <div
                            key={set.id}
                            className={`cp-owned-set-card ${set.isMatching ? 'active' : ''}`}
                            style={set.accent ? { ['--rc' as string]: set.accent } : undefined}
                            title={`${set.name} — ${set.desc}`}
                          >
                            <div className="cp-preset-avatar sm">
                              <AvatarView
                                chibiId={viewData.permanentChibiId}
                                look={makeOwnedPreviewLook(set.slots)}
                                scale={2.1}
                                showWings
                                showPet
                                animate={false}
                              />
                            </div>
                            <div className="cp-owned-set-meta">
                              <span className="cp-owned-set-badge">{set.badge}</span>
                              <b>{set.name}</b>
                              <button
                                type="button"
                                className={`cp-wd-act-btn ${set.isMatching ? 'worn-ok' : 'equip'}`}
                                onClick={() => {
                                  sfx.click();
                                  runAct((st) => applyOutfitPreset(st, set.slots, set.name));
                                }}
                              >
                                {set.isMatching ? '✓ Đang mặc' : 'Mặc cả bộ'}
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: ĐỒ CÂU & THUYỀN (CHỈ HIỂN THỊ TRANG BỊ BẠN ĐANG SỞ HỮU!)   */}
        {/* ================================================================= */}
        {mainTab === 'gear' && (
          <div className="cp-tab-pane">
            {/* Active Loadout Banner */}
            <div className="cp-subcard cp-gear-summary-card">
              <div className="cp-sub-head">
                <div className="cp-wd-worn-head-left">
                  <h4>🎯 Bộ Trang Bị Đang Dùng</h4>
                  <div className="cp-wd-bonus-inline">
                    <span className="cp-bmini gold">🍀 Hiếm ×{viewData.combinedRareMult}</span>
                    {viewData.combinedBiteBonusPct > 0 && (
                      <span className="cp-bmini teal">⚡ Cắn +{viewData.combinedBiteBonusPct}%</span>
                    )}
                    <span className="cp-bmini sky">⛵ Tốc ×{viewData.activeBoat.speedMult.toFixed(2)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className={`cp-tf-btn ${viewData.rodDrawn ? 'on' : ''}`}
                  title="Cầm cần trên tay hoặc cất cần khi đi dạo"
                  onClick={handleToggleRodDrawn}
                >
                  {viewData.rodDrawn ? '🎣 Đang cầm cần' : '✋ Đang cất cần'}
                </button>
              </div>

              <div className="cp-gear-active-strip">
                <button
                  type="button"
                  className={`cp-ga-tile ${gearTab === 'rod' ? 'on' : ''}`}
                  style={{ ['--rc' as string]: BRIGHT_RARITY_COLOR[viewData.activeRod.rarity] }}
                  onClick={() => openGearAt('rod')}
                >
                  <small>Cần câu</small>
                  <RodVisual
                    rodId={viewData.activeRodId}
                    rarity={viewData.activeRod.rarity}
                    width={60}
                    height={32}
                    animated={false}
                    reelId={viewData.activeReelId}
                  />
                  <b>
                    {viewData.activeRod.name}
                    {viewData.activeRodStatus.plus > 0 ? ` +${viewData.activeRodStatus.plus}` : ''}
                  </b>
                </button>

                <button
                  type="button"
                  className={`cp-ga-tile ${gearTab === 'reel' ? 'on' : ''}`}
                  style={{ ['--rc' as string]: BRIGHT_RARITY_COLOR[viewData.activeReel.rarity] }}
                  onClick={() => openGearAt('reel')}
                >
                  <small>Máy câu</small>
                  <ReelVisual reelId={viewData.activeReelId} size={32} />
                  <b>{viewData.activeReel.name}</b>
                </button>

                <button
                  type="button"
                  className={`cp-ga-tile ${gearTab === 'bobber' ? 'on' : ''}`}
                  style={{ ['--rc' as string]: BRIGHT_RARITY_COLOR[viewData.activeBobber.rarity] }}
                  onClick={() => openGearAt('bobber')}
                >
                  <small>Phao câu</small>
                  <BobberVisual bobberId={viewData.activeBobberId} size={30} animated={false} />
                  <b>{viewData.activeBobber.name}</b>
                </button>

                <button
                  type="button"
                  className={`cp-ga-tile ${gearTab === 'boat' ? 'on' : ''}`}
                  style={{ ['--rc' as string]: BRIGHT_RARITY_COLOR[viewData.activeBoat.rarity] }}
                  onClick={() => openGearAt('boat')}
                >
                  <small>Thuyền</small>
                  <span className="cp-ga-boat-ico">{viewData.activeBoat.emoji}</span>
                  <b>{viewData.activeBoat.name}</b>
                </button>
              </div>
            </div>

            {/* Sub-Tabs & Owned Gear Grid */}
            <div className="cp-subcard cp-wd-browser">
              <div className="cp-gear-subtabs" role="tablist" aria-label="Loại trang bị câu cá">
                {(
                  [
                    ['rod', '🎣', 'Cần Câu', viewData.ownedRods.length],
                    ['reel', '⚙️', 'Máy Câu', viewData.ownedReels.length],
                    ['bobber', '🎈', 'Phao Câu', viewData.ownedBobbers.length],
                    ['boat', '⛵', 'Thuyền', viewData.ownedBoats.length],
                  ] as const
                ).map(([id, ico, lbl, cnt]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={gearTab === id}
                    className={`cp-wd-cat ${gearTab === id ? 'on' : ''}`}
                    onClick={() => {
                      sfx.click();
                      setGearTab(id);
                    }}
                  >
                    <span>{ico}</span>
                    <span>{lbl}</span>
                    <em className="cp-num">{cnt}</em>
                  </button>
                ))}
              </div>

              {/* Owned Rods */}
              {gearTab === 'rod' && (
                <div className="cp-gear-cards-grid">
                  {viewData.ownedRods.map(({ def, status, enchant, enchantLines, active }) => {
                    const rCol = BRIGHT_RARITY_COLOR[def.rarity];
                    const biteBonusPct = Math.max(0, Math.round((1 - def.bite * status.bonuses.biteMult) * 100));
                    const zoneBonusPct = Math.round((def.zone + status.bonuses.zoneBonus) * 100);
                    const totalRare = Number((def.rare * status.bonuses.rareMult).toFixed(2));

                    return (
                      <article
                        key={def.id}
                        className={`cp-gear-card ${active ? 'worn' : ''}`}
                        style={{ ['--rc' as string]: rCol }}
                        title={def.desc}
                      >
                        <div className="cp-wd-card-top">
                          <span className="cp-wd-rar" style={{ color: rCol }}>
                            <i style={{ background: rCol }} />
                            {def.rarity}
                            {status.plus > 0 && <b className="cp-plus-pill">+{status.plus}</b>}
                          </span>
                          {active && <span className="cp-wd-badge worn">✓ Đang dùng</span>}
                        </div>

                        <div className="cp-gear-card-art">
                          <RodVisual
                            rodId={def.id}
                            rarity={def.rarity}
                            width={92}
                            height={44}
                            animated={false}
                            reelId={active ? viewData.activeReelId : undefined}
                          />
                        </div>

                        <b className="cp-gear-card-name">{def.name}</b>

                        {(enchantLines.length > 0 || enchant) && (
                          <div className="cp-gear-enc-row">
                            <RodEnchantBadge lines={enchantLines} enchantId={enchant} size="xs" />
                          </div>
                        )}

                        <div className="cp-gear-stat-pills">
                          <span>🍀 ×{totalRare}</span>
                          {biteBonusPct > 0 && <span>⚡ +{biteBonusPct}%</span>}
                          {zoneBonusPct > 0 && <span>🎯 +{zoneBonusPct}%</span>}
                        </div>

                        <div
                          className={`cp-dur-wrap ${status.isCritical ? 'crit' : status.isLow ? 'low' : ''}`}
                          title={`Độ bền: ${status.curDur}/${status.maxDur} (${status.pct}%)`}
                        >
                          <div className="cp-dur-bar">
                            <i style={{ width: `${status.pct}%` }} />
                          </div>
                          <small className="cp-num">
                            🛡️ {status.curDur}/{status.maxDur}
                          </small>
                        </div>

                        <button
                          type="button"
                          className={`cp-wd-act-btn ${active ? 'worn-ok' : 'equip'}`}
                          disabled={active}
                          onClick={() => handleEquipRod(def.id)}
                        >
                          {active ? '✓ Đang dùng' : 'Trang bị'}
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Owned Reels */}
              {gearTab === 'reel' && (
                <div className="cp-gear-cards-grid">
                  {viewData.ownedReels.map(({ def, status, active }) => {
                    const rCol = BRIGHT_RARITY_COLOR[def.rarity];
                    const slowPct = Math.max(0, Math.round((1 - def.slowMult) * 100));
                    const snapPct = Math.max(0, Math.round((1 - def.snapMult) * 100));
                    const zonePct = Math.round(def.zoneBonus * 100);
                    return (
                      <article
                        key={def.id}
                        className={`cp-gear-card ${active ? 'worn' : ''}`}
                        style={{ ['--rc' as string]: rCol }}
                        title={def.desc}
                      >
                        <div className="cp-wd-card-top">
                          <span className="cp-wd-rar" style={{ color: rCol }}>
                            <i style={{ background: rCol }} />
                            {def.rarity}
                          </span>
                          {active && <span className="cp-wd-badge worn">✓ Đang lắp</span>}
                        </div>
                        <div className="cp-gear-card-art">
                          <ReelVisual reelId={def.id} size={46} />
                        </div>
                        <b className="cp-gear-card-name">{def.name}</b>
                        <div className="cp-gear-stat-pills">
                          <span>🍀 ×{def.rareMult.toFixed(2)}</span>
                          {slowPct > 0 && <span>🎯 -{slowPct}% kim</span>}
                          {zonePct > 0 && <span>🟢 +{zonePct}%</span>}
                          {snapPct > 0 && <span>🧵 -{snapPct}% đứt</span>}
                        </div>
                        <div
                          className={`cp-dur-wrap ${status.isCritical ? 'crit' : status.isLow ? 'low' : ''}`}
                          title={`Độ bền máy câu: ${status.curDur}/${status.maxDur} (${status.pct}%)`}
                        >
                          <div className="cp-dur-bar">
                            <i style={{ width: `${status.pct}%` }} />
                          </div>
                          <small className="cp-num">
                            🛡️ {status.curDur}/{status.maxDur}
                          </small>
                        </div>
                        <button
                          type="button"
                          className={`cp-wd-act-btn ${active ? 'worn-ok' : 'equip'}`}
                          disabled={active}
                          onClick={() => handleEquipReel(def.id)}
                        >
                          {active ? '✓ Đang lắp' : 'Lắp máy'}
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Owned Bobbers */}
              {gearTab === 'bobber' && (
                <div className="cp-gear-cards-grid">
                  {viewData.ownedBobbers.map(({ def, status, active }) => {
                    const rCol = BRIGHT_RARITY_COLOR[def.rarity];
                    const bitePct = Math.max(0, Math.round((1 - def.biteMult) * 100));
                    const sizePct = Math.round(def.sizeBonus * 100);
                    return (
                      <article
                        key={def.id}
                        className={`cp-gear-card ${active ? 'worn' : ''}`}
                        style={{ ['--rc' as string]: rCol }}
                        title={def.desc}
                      >
                        <div className="cp-wd-card-top">
                          <span className="cp-wd-rar" style={{ color: rCol }}>
                            <i style={{ background: rCol }} />
                            {def.rarity}
                          </span>
                          {active && <span className="cp-wd-badge worn">✓ Đang lắp</span>}
                        </div>
                        <div className="cp-gear-card-art">
                          <BobberVisual bobberId={def.id} size={44} animated={false} />
                        </div>
                        <b className="cp-gear-card-name">{def.name}</b>
                        <div className="cp-gear-stat-pills">
                          <span>🍀 ×{def.rareMult.toFixed(2)}</span>
                          {bitePct > 0 && <span>⚡ +{bitePct}% nhạy</span>}
                          {sizePct > 0 && <span>📏 +{sizePct}% cỡ</span>}
                        </div>
                        <div
                          className={`cp-dur-wrap ${status.isCritical ? 'crit' : status.isLow ? 'low' : ''}`}
                          title={`Độ bền phao câu: ${status.curDur}/${status.maxDur} (${status.pct}%)`}
                        >
                          <div className="cp-dur-bar">
                            <i style={{ width: `${status.pct}%` }} />
                          </div>
                          <small className="cp-num">
                            🛡️ {status.curDur}/{status.maxDur}
                          </small>
                        </div>
                        <button
                          type="button"
                          className={`cp-wd-act-btn ${active ? 'worn-ok' : 'equip'}`}
                          disabled={active}
                          onClick={() => handleEquipBobber(def.id)}
                        >
                          {active ? '✓ Đang lắp' : 'Lắp phao'}
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Owned Boats */}
              {gearTab === 'boat' && (
                <div className="cp-gear-cards-grid">
                  {viewData.ownedBoats.map(({ def, active }) => {
                    const rCol = BRIGHT_RARITY_COLOR[def.rarity];
                    return (
                      <article
                        key={def.id}
                        className={`cp-gear-card ${active ? 'worn' : ''}`}
                        style={{ ['--rc' as string]: rCol }}
                        title={def.tagline}
                      >
                        <div className="cp-wd-card-top">
                          <span className="cp-wd-rar" style={{ color: rCol }}>
                            <i style={{ background: rCol }} />
                            {def.rarity}
                          </span>
                          {active && <span className="cp-wd-badge worn">✓ Đang lái</span>}
                        </div>
                        <div
                          className="cp-boat-emblem"
                          style={{
                            borderColor: `${def.accentColor}88`,
                            boxShadow: `0 0 18px ${def.glowColor}33 inset`,
                          }}
                        >
                          <span>{def.emoji}</span>
                        </div>
                        <b className="cp-gear-card-name">{def.name}</b>
                        <small className="cp-boat-tagline">{def.tagline}</small>
                        <div className="cp-gear-stat-pills">
                          <span>💨 ×{def.speedMult.toFixed(2)}</span>
                          <span>⚖️ +{Math.round(def.boatSizeBonus * 100)}%</span>
                          {def.deepRareBonus > 0 && <span>🐟 +{Math.round(def.deepRareBonus * 100)}%</span>}
                        </div>
                        <button
                          type="button"
                          className={`cp-wd-act-btn ${active ? 'worn-ok' : 'equip'}`}
                          disabled={active}
                          onClick={() => handleEquipBoat(def.id)}
                        >
                          {active ? '✓ Đang lái' : 'Chọn thuyền'}
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 4: DANH HIỆU                                                  */}
        {/* ================================================================= */}
        {mainTab === 'titles' && (
          <div className="cp-tab-pane">
            {/* Active Title Showcase */}
            <div className="cp-subcard cp-active-title-banner">
              <div className="cp-sub-head">
                <div className="cp-atb-info">
                  <small>Danh hiệu đang hiển thị · 12 Trường Phái Độc Bản</small>
                  {viewData.activeTitle ? (
                    <div className="cp-atb-badge-row">
                      <TitleBadge title={viewData.activeTitle} size="lg" showStyleLabel />
                    </div>
                  ) : (
                    <b style={{ color: viewData.career.current.color }}>
                      {viewData.career.current.emoji} {viewData.career.current.name} (Mặc định · Chinh phục danh hiệu hiếm để khẳng định đẳng cấp)
                    </b>
                  )}
                </div>
                {viewData.activeTitleId && (
                  <button
                    type="button"
                    className="cp-tf-btn clear"
                    onClick={() => {
                      sfx.click();
                      runAct((state) => setTitle(state, null), false);
                    }}
                  >
                    ✕ Tháo danh hiệu
                  </button>
                )}
              </div>
            </div>

            {/* Titles List Card */}
            <div className="cp-subcard cp-titles-card">
              <div className="cp-sub-head">
                <h4>
                  🏷️ Kho Danh Hiệu{' '}
                  <em className="cp-title-cnt">
                    {viewData.ownedTitleCount}/{viewData.availableTitles.length}
                  </em>
                </h4>
                <div className="cp-title-tools">
                  {(
                    [
                      ['owned', `✓ Đã có (${viewData.ownedTitleCount})`],
                      ['all', 'Tất cả'],
                      ['top', '👑 Top 1–3'],
                      ['super', '🐲 Thần Ngư'],
                      ['prestige', '✨ Siêu Việt'],
                      ['milestone', '🏆 Cột Mốc'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      className={`cp-tf-btn ${titleTab === id ? 'on' : ''}`}
                      onClick={() => {
                        sfx.click();
                        setTitleTab(id);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {sortedTitles.length === 0 ? (
                <div className="cp-wall-empty">
                  🏷️ Bạn chưa sở hữu danh hiệu nào — chỉ những cần thủ thực sự chinh phục thử thách khắc nghiệt mới có được! Chuyển sang mục <b>Tất cả</b> để xem điều kiện &amp; tiến độ.
                </div>
              ) : (
                <div className="cp-title-grid full">
                  {sortedTitles.map((t) => {
                    const has = viewData.ownedTitleSet.has(t.id);
                    const isActive = viewData.activeTitleId === t.id;
                    const st = getTitleStyle(t);
                    const prog = !has ? viewData.titleProgressMap[t.id] : null;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`cp-title-chip ${has ? 'unlocked' : 'locked'} ${isActive ? 'on' : ''}`}
                        style={{ ['--tc' as string]: st.accent } as CSSProperties}
                        title={`${t.name} (${TIER_NAME[t.tier]} · ${st.label}) — ${t.desc}`}
                        onClick={() => {
                          if (!has) {
                            toast(`🔒 ${t.name}: ${t.desc}${prog ? ` (${prog.label})` : ''}`);
                            return;
                          }
                          sfx.click();
                          runAct((state) => setTitle(state, isActive ? null : t.id), false);
                        }}
                      >
                        <div className="cp-title-top">
                          <TitleBadge title={t} size="sm" locked={!has} />
                          {isActive ? (
                            <span className="cp-on-badge">✓ Đang gắn</span>
                          ) : (
                            <span className="cp-tier-pill">{TIER_NAME[t.tier]}</span>
                          )}
                        </div>
                        <span className="cp-style-tag" style={{ color: st.accent }}>
                          ✦ {st.label}
                        </span>
                        <span className="cp-title-desc">{t.desc}</span>
                        {!has && prog && (
                          <div className="cp-title-prog">
                            <div className="cp-title-prog-bar">
                              <i
                                style={{
                                  width: `${prog.pct}%`,
                                  background: `linear-gradient(90deg, ${st.accent}, ${st.secondary})`,
                                }}
                              />
                            </div>
                            <small>
                              {prog.label} · <b>{prog.pct}%</b>
                            </small>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

const CHAR_PROFILE_CSS = `
.cp-layout {
  display: grid;
  grid-template-columns: 312px minmax(0, 1fr);
  gap: 16px;
  align-items: start;
  color: #f8fafc;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}
.cp-layout *,
.cp-layout *::before,
.cp-layout *::after {
  box-sizing: border-box;
}
.cp-num { font-variant-numeric: tabular-nums; }

/* ---- Left Sticky Holographic Angler Showcase Column ---- */
.cp-left-card {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 11px;
  padding: 14px;
  border-radius: 20px;
  background:
    radial-gradient(ellipse 96% 40% at 50% 4%, color-mix(in srgb, var(--cp-acc, #38bdf8) 18%, transparent), transparent 64%),
    linear-gradient(178deg, rgba(14, 24, 46, 0.96) 0%, rgba(6, 11, 24, 0.99) 100%);
  border: 1px solid color-mix(in srgb, var(--cp-acc, #38bdf8) 42%, rgba(255, 255, 255, 0.12));
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.16),
    0 16px 38px rgba(2, 6, 23, 0.56);
  align-self: start;
  overflow: hidden;
}
.cp-left-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 16px;
  right: 16px;
  height: 2px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, var(--cp-acc, #38bdf8), var(--cp-acc2, #fde047), transparent);
  opacity: 0.85;
  pointer-events: none;
}

.cp-stage-wrap {
  position: relative;
  width: 100%;
  min-height: 276px;
  border-radius: 16px;
  padding: 32px 8px 46px;
  background:
    radial-gradient(circle at 50% 46%, color-mix(in srgb, var(--cp-acc, #38bdf8) 24%, transparent), transparent 64%),
    radial-gradient(circle at 50% 88%, color-mix(in srgb, var(--cp-acc2, #c084fc) 18%, transparent), transparent 56%),
    linear-gradient(180deg, #09152a 0%, #040915 100%);
  border: 1px solid color-mix(in srgb, var(--cp-acc, #38bdf8) 34%, rgba(255, 255, 255, 0.1));
  display: flex;
  align-items: flex-end;
  justify-content: center;
  overflow: hidden;
}
.cp-stage-beam {
  position: absolute;
  top: -16px;
  left: 50%;
  transform: translateX(-50%);
  width: 82%;
  height: 78%;
  background: linear-gradient(180deg, color-mix(in srgb, var(--cp-acc, #38bdf8) 26%, transparent), transparent);
  clip-path: polygon(24% 0%, 76% 0%, 100% 100%, 0% 100%);
  pointer-events: none;
}
.cp-stage-ring {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -56%);
  width: 168px;
  height: 168px;
  border-radius: 50%;
  border: 1px dashed color-mix(in srgb, var(--cp-acc, #38bdf8) 38%, transparent);
  box-shadow: 0 0 30px color-mix(in srgb, var(--cp-acc, #38bdf8) 16%, transparent) inset;
  pointer-events: none;
}
.cp-stage-pedestal {
  position: absolute;
  bottom: 44px;
  left: 50%;
  transform: translateX(-50%);
  width: 158px;
  height: 24px;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, color-mix(in srgb, var(--cp-acc, #38bdf8) 46%, transparent), transparent 72%);
  border: 1px solid color-mix(in srgb, var(--cp-acc, #38bdf8) 48%, transparent);
  pointer-events: none;
}
.cp-crest-pill {
  position: absolute;
  top: 9px;
  left: 9px;
  z-index: 3;
  font-size: 9.6px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #04101f;
  background: linear-gradient(135deg, var(--cp-acc, #38bdf8), var(--cp-acc2, #fde047));
  padding: 3px 10px;
  border-radius: 999px;
  box-shadow: 0 0 14px var(--cp-glow, rgba(56, 189, 248, 0.3));
}
.cp-stage-tools {
  position: absolute;
  top: 9px;
  right: 9px;
  z-index: 4;
  display: flex;
  align-items: center;
  gap: 5px;
}
.cp-zoom-btn {
  width: 28px;
  height: 28px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(6, 13, 28, 0.8);
  color: #e2e8f0;
  font-size: 13px;
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}
.cp-zoom-btn:hover {
  transform: scale(1.06);
  border-color: rgba(125, 211, 252, 0.7);
}
.cp-zoom-btn.on {
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  border-color: rgba(254, 240, 138, 0.88);
  color: #1c1004;
}
.cp-zoom-btn.on-teal {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.34), rgba(20, 184, 166, 0.32));
  border-color: rgba(103, 232, 249, 0.65);
}
.cp-doll-holder {
  position: relative;
  z-index: 2;
  width: 100%;
  display: flex;
  justify-content: center;
}

.cp-dir-strip {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 8px;
  z-index: 4;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 3px;
  padding: 3px;
  border-radius: 10px;
  background: rgba(4, 10, 24, 0.78);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.cp-dir-strip button {
  border: none;
  border-radius: 7px;
  padding: 4.5px 2px;
  background: transparent;
  color: #94a3b8;
  font: inherit;
  font-size: 10.6px;
  font-weight: 800;
  cursor: pointer;
  transition: color 0.14s ease, background 0.14s ease;
}
.cp-dir-strip button:hover:not(.on) { color: #f8fafc; background: rgba(255, 255, 255, 0.06); }
.cp-dir-strip button.on {
  background: linear-gradient(135deg, var(--cp-acc, #0ea5e9), var(--cp-acc2, #14b8a6));
  color: #04101f;
  box-shadow: 0 2px 10px var(--cp-glow, rgba(56, 189, 248, 0.25));
}

.cp-id-block {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  text-align: center;
}
.cp-pname {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  letter-spacing: -0.01em;
  background: linear-gradient(180deg, #ffffff 0%, #fef3c7 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-title-ribbon { min-height: 24px; display: flex; align-items: center; justify-content: center; }
.cp-career-subpill {
  font-size: 10.6px;
  font-weight: 800;
  opacity: 0.92;
}
.cp-active-title,
.cp-career-badge {
  font-size: 11.2px;
  font-weight: 800;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.64);
  border: 1px solid currentColor;
}

.cp-wallet-strip {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.cp-w {
  text-align: center;
  padding: 6px 4px;
  border-radius: 10px;
  background: rgba(4, 10, 24, 0.66);
  border: 1px solid rgba(255, 255, 255, 0.11);
  font-size: 11.4px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-w.gold { color: #fde047; border-color: rgba(250, 204, 21, 0.34); }
.cp-w.gem { color: #7dd3fc; border-color: rgba(56, 189, 248, 0.34); }
.cp-w.shell { color: #f9a8d4; border-color: rgba(244, 114, 182, 0.34); }

/* Live Combined Angler Power Matrix */
.cp-power-card {
  width: 100%;
  padding: 10px;
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(10, 19, 38, 0.88), rgba(5, 10, 22, 0.94));
  border: 1px solid rgba(148, 163, 184, 0.18);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.cp-power-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.06em;
  color: #94a3b8;
}
.cp-power-head em {
  font-style: normal;
  font-size: 9.6px;
  color: #67e8f9;
  font-weight: 800;
  letter-spacing: 0;
}
.cp-power-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.cp-pow-cell {
  padding: 7px 8px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.14);
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.cp-pow-cell span { font-size: 10px; font-weight: 700; color: #94a3b8; }
.cp-pow-cell b {
  font-size: 12.6px;
  font-weight: 900;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-pow-cell b small { font-size: 10px; font-weight: 800; opacity: 0.82; }
.cp-pow-cell.luck b { color: #6ee7b7; }
.cp-pow-cell.bite b { color: #7dd3fc; }
.cp-pow-cell.gold b { color: #fde047; }
.cp-pow-cell.move b { color: #c4b5fd; }

.cp-left-actions {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 1.2fr;
  gap: 6px;
}
.cp-left-act {
  padding: 8px 8px;
  border-radius: 10px;
  border: 1px solid rgba(56, 189, 248, 0.34);
  background: rgba(14, 165, 233, 0.14);
  color: #e0f2fe;
  font: inherit;
  font-size: 11.2px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.12s ease, background 0.14s ease, border-color 0.14s ease;
}
.cp-left-act:hover {
  transform: translateY(-1px);
  background: rgba(14, 165, 233, 0.24);
  border-color: rgba(125, 211, 252, 0.65);
}
.cp-left-act.gold {
  border-color: rgba(251, 191, 36, 0.38);
  background: rgba(245, 158, 11, 0.14);
  color: #fef3c7;
}
.cp-left-act.gold:hover {
  background: rgba(245, 158, 11, 0.26);
  border-color: rgba(253, 224, 71, 0.68);
}

/* ---- Right Column & Polished 4-Tab Nav ---- */
.cp-right-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.cp-tab-pane {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.cp-nav-bar {
  position: sticky;
  top: 0;
  z-index: 8;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  padding: 6px;
  border-radius: 16px;
  background: linear-gradient(180deg, #0e1931, #081022);
  border: 1px solid rgba(148, 163, 184, 0.24);
  box-shadow: 0 -16px 0 4px #080f1f, inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 8px 22px rgba(2, 6, 23, 0.56);
}
.cp-nav-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-height: 40px;
  padding: 6px 10px;
  border-radius: 11px;
  border: 1px solid rgba(148, 163, 184, 0.12);
  background: rgba(15, 23, 42, 0.56);
  color: #94a3b8;
  font: inherit;
  font-size: 12.2px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease, transform 0.12s ease;
}
.cp-nav-tab:hover:not(.on) {
  color: #f8fafc;
  background: rgba(30, 41, 59, 0.85);
  border-color: rgba(125, 211, 252, 0.34);
}
.cp-nav-tab.on {
  color: #ffffff;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.34), rgba(20, 184, 166, 0.28));
  border-color: rgba(103, 232, 249, 0.65);
  box-shadow: 0 4px 16px rgba(14, 165, 233, 0.26), inset 0 1px 0 rgba(255, 255, 255, 0.22);
}
.cp-nav-tab.on::after {
  content: '';
  position: absolute;
  left: 18%;
  right: 18%;
  bottom: 0;
  height: 2px;
  border-radius: 999px;
  background: linear-gradient(90deg, #38bdf8, #fde047);
}
.cp-nav-ico { font-size: 14px; line-height: 1; }
.cp-nav-cnt {
  font-style: normal;
  font-size: 10.2px;
  font-weight: 900;
  padding: 1.5px 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.62);
  color: #cbd5e1;
}
.cp-nav-tab.on .cp-nav-cnt {
  background: rgba(250, 204, 21, 0.24);
  color: #fef08a;
}

/* ---- Overview Hero Career Banner ---- */
.cp-career-card {
  background:
    radial-gradient(ellipse 65% 90% at 8% 20%, color-mix(in srgb, var(--rk-c, #38bdf8) 18%, transparent), transparent 65%),
    linear-gradient(155deg, rgba(18, 30, 56, 0.94), rgba(8, 15, 32, 0.98)) !important;
  gap: 10px !important;
  padding: 13px 15px !important;
}
.cp-career-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.cp-career-id {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}
.cp-career-emblem {
  width: 42px;
  height: 42px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  font-size: 21px;
  flex-shrink: 0;
  background: color-mix(in srgb, var(--rk-c, #38bdf8) 18%, rgba(4, 10, 24, 0.85));
  border: 1.5px solid color-mix(in srgb, var(--rk-c, #38bdf8) 55%, rgba(255, 255, 255, 0.14));
  box-shadow: 0 4px 14px color-mix(in srgb, var(--rk-c, #38bdf8) 22%, transparent);
}
.cp-career-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.cp-career-name-row {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.cp-career-name-row h4 {
  margin: 0;
  font-size: 15px;
  font-weight: 900;
}
.cp-rank-tier-pill {
  font-size: 10px;
  font-weight: 900;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.42);
  color: #6ee7b7;
}
.cp-career-next-txt {
  font-size: 11px;
  color: #94a3b8;
  font-weight: 600;
}
.cp-career-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.cp-career-perks {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.cp-career-perks span {
  font-size: 11px;
  color: #e2e8f0;
  background: rgba(4, 10, 24, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.24);
  padding: 3.5px 9px;
  border-radius: 999px;
}
.cp-career-score {
  font-size: 12.2px;
  font-weight: 900;
  color: #fde047;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(250, 204, 21, 0.42);
}
.cp-career-bar-row { display: flex; flex-direction: column; gap: 4px; }

/* ---- 4 Color-Coded KPI Cards ---- */
.cp-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}
.cp-kpi {
  position: relative;
  overflow: hidden;
  padding: 11px 12px;
  border-radius: 15px;
  background: linear-gradient(170deg, rgba(18, 30, 56, 0.88), rgba(8, 15, 32, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.18);
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
.cp-kpi::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2.5px;
  opacity: 0.9;
}
.cp-kpi.sky::before { background: linear-gradient(90deg, #38bdf8, transparent); }
.cp-kpi.mint::before { background: linear-gradient(90deg, #34d399, transparent); }
.cp-kpi.gold::before { background: linear-gradient(90deg, #fbbf24, transparent); }
.cp-kpi.hot::before { background: linear-gradient(90deg, #fb923c, transparent); }
.cp-kpi.sky { border-color: rgba(56, 189, 248, 0.28); }
.cp-kpi.mint { border-color: rgba(52, 211, 153, 0.28); }
.cp-kpi.gold { border-color: rgba(251, 191, 36, 0.3); }
.cp-kpi.hot {
  border-color: rgba(251, 146, 60, 0.36);
  background: linear-gradient(170deg, rgba(249, 115, 22, 0.16), rgba(10, 17, 34, 0.95));
}
.cp-kpi-top {
  display: flex;
  align-items: center;
  gap: 6px;
}
.cp-kpi-ico { font-size: 14px; line-height: 1; }
.cp-kpi-top small {
  font-size: 10.6px;
  font-weight: 800;
  color: #94a3b8;
}
.cp-kpi b {
  font-size: 20px;
  font-weight: 900;
  color: #ffffff;
  line-height: 1.15;
}
.cp-kpi b em {
  font-style: normal;
  font-size: 12.5px;
  font-weight: 700;
  color: #94a3b8;
}
.cp-kpi-sub {
  font-size: 10.2px;
  font-weight: 700;
  color: #94a3b8;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-kpi-mini-prog {
  width: 100%;
  height: 5px;
  margin-top: 3px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.72);
  overflow: hidden;
}
.cp-kpi-mini-prog i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #10b981, #34d399);
}

/* ---- Balanced 2-Column Gear & Fashion Showcase ---- */
.cp-gear-row {
  display: grid;
  grid-template-columns: 1.18fr 1fr;
  gap: 12px;
  align-items: stretch;
}
.cp-subcard {
  padding: 13px 14px;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(13, 22, 42, 0.92), rgba(8, 15, 30, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.18);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cp-eq-card {
  height: 100%;
}
.cp-sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.cp-sub-head h4 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 900;
  color: #fef3c7;
}
.cp-title-cnt { font-style: normal; font-size: 11px; color: #6ee7b7; margin-left: 4px; }
.cp-rar-mini { font-style: normal; font-size: 11px; font-weight: 800; margin-left: 4px; }
.cp-muted-hint { font-size: 10.6px; color: #94a3b8; font-weight: 600; }

.cp-link-btn {
  border: 1px solid rgba(56, 189, 248, 0.42);
  background: rgba(14, 165, 233, 0.15);
  color: #bae6fd;
  border-radius: 999px;
  padding: 4px 11px;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.14s ease, color 0.14s ease, transform 0.12s ease;
}
.cp-link-btn:hover { background: rgba(14, 165, 233, 0.28); color: #ffffff; transform: translateY(-1px); }
.cp-link-btn.gold {
  border-color: rgba(251, 191, 36, 0.48);
  background: rgba(245, 158, 11, 0.16);
  color: #fef08a;
}
.cp-link-btn.gold:hover { background: rgba(245, 158, 11, 0.30); color: #fffbeb; }

/* Featured Full-Width Equipped Rod Banner */
.cp-rod-feature {
  display: grid;
  grid-template-columns: 86px minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  padding: 10px 11px;
  border-radius: 13px;
  text-align: left;
  font: inherit;
  cursor: pointer;
  background:
    radial-gradient(circle at 12% 50%, color-mix(in srgb, var(--rc, #38bdf8) 20%, transparent), transparent 62%),
    rgba(5, 12, 26, 0.82);
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 46%, rgba(255, 255, 255, 0.1));
  transition: transform 0.14s ease, border-color 0.14s ease;
}
.cp-rod-feature:hover {
  transform: translateY(-1px);
  border-color: var(--rc, #7dd3fc);
}
.cp-rod-feat-art {
  width: 86px;
  height: 44px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: grid;
  place-items: center;
}
.cp-rod-feat-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.cp-rod-feat-name {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.cp-rod-feat-name b {
  font-size: 13px;
  font-weight: 900;
  color: #f8fafc;
  line-height: 1.2;
}
.cp-rod-feat-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 10.6px;
  font-weight: 800;
  color: #94a3b8;
}
.cp-dur-inline { color: #6ee7b7; }

/* 2-Column Reel + Bobber Row */
.cp-subgear-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.cp-subgear-tile {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 9px;
  border-radius: 12px;
  text-align: left;
  font: inherit;
  cursor: pointer;
  background: rgba(5, 12, 26, 0.72);
  border: 1px solid color-mix(in srgb, var(--rc, #94a3b8) 38%, rgba(255, 255, 255, 0.08));
  transition: transform 0.13s ease, border-color 0.13s ease;
  min-width: 0;
}
.cp-subgear-tile:hover {
  transform: translateY(-1px);
  border-color: var(--rc, #7dd3fc);
}
.cp-sg-art {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  background: radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--rc, #38bdf8) 18%, transparent), rgba(2, 6, 23, 0.65));
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.cp-sg-txt {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.cp-sg-txt small { font-size: 9.6px; font-weight: 700; color: #94a3b8; }
.cp-sg-txt b {
  font-size: 11.2px;
  font-weight: 800;
  color: #f1f5f9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cp-boat-mini-bar {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 11px;
  border-radius: 11px;
  border: 1px solid rgba(56, 189, 248, 0.24);
  background: rgba(5, 12, 26, 0.66);
  color: #e2e8f0;
  font: inherit;
  font-size: 11.2px;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease;
}
.cp-boat-mini-bar:hover {
  border-color: rgba(125, 211, 252, 0.56);
  background: rgba(14, 165, 233, 0.14);
}
.cp-boat-mini-bar b { color: #fef3c7; font-weight: 800; }
.cp-boat-mini-bar small { color: #7dd3fc; font-size: 10.4px; font-weight: 700; white-space: nowrap; }

.cp-buff-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.cp-buff-chip {
  font-size: 10.6px;
  font-weight: 800;
  padding: 3.5px 9px;
  border-radius: 999px;
  background: rgba(20, 184, 166, 0.16);
  border: 1px solid rgba(45, 212, 191, 0.36);
  color: #5eead4;
}
.cp-buff-chip.gold {
  background: rgba(250, 204, 21, 0.14);
  border-color: rgba(250, 204, 21, 0.34);
  color: #fde047;
}
.cp-buff-chip.sky {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.36);
  color: #7dd3fc;
}

/* 5×2 Visual Equipment Matrix for Fashion (fills card evenly!) */
.cp-worn-matrix {
  margin-top: auto;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}
.cp-wm-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 6px 3px 5px;
  border-radius: 11px;
  font: inherit;
  cursor: pointer;
  transition: transform 0.13s ease, border-color 0.14s ease, background 0.14s ease;
}
.cp-wm-cell.empty {
  border: 1px dashed rgba(148, 163, 184, 0.24);
  background: rgba(4, 10, 24, 0.45);
  color: #64748b;
}
.cp-wm-cell.empty:hover {
  border-color: rgba(250, 204, 21, 0.5);
  color: #fde68a;
}
.cp-wm-cell.filled {
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 54%, rgba(255, 255, 255, 0.14));
  background:
    radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--rc, #38bdf8) 18%, transparent), rgba(5, 12, 26, 0.85));
  color: #e2e8f0;
}
.cp-wm-cell.filled:hover {
  transform: translateY(-2px);
  border-color: var(--rc, #7dd3fc);
}
.cp-wm-art {
  width: 32px;
  height: 32px;
  display: grid;
  place-items: center;
}
.cp-wm-dash { font-size: 14px; font-weight: 800; opacity: 0.48; }
.cp-wm-lbl {
  font-size: 9.4px;
  font-weight: 800;
  color: #94a3b8;
  line-height: 1;
}
.cp-wm-cell.filled .cp-wm-lbl { color: #cbd5e1; }

/* ---- Trophy Wall (Perfect 3×2 Museum Showcase — ZERO 5+1 Orphan!) ---- */
.cp-trophy-wall {
  background:
    radial-gradient(ellipse 70% 45% at 50% 0%, rgba(250, 204, 21, 0.10), transparent 70%),
    linear-gradient(175deg, rgba(18, 28, 52, 0.94), rgba(9, 14, 28, 0.98)) !important;
  border-color: rgba(250, 204, 21, 0.34) !important;
}
.cp-trophy-head-left {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.cp-trophy-toggle {
  display: inline-flex;
  padding: 2.5px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.22);
  gap: 2px;
}
.cp-trophy-toggle button {
  border: none;
  border-radius: 999px;
  padding: 3px 9px;
  background: transparent;
  color: #94a3b8;
  font: inherit;
  font-size: 10.4px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.14s ease;
}
.cp-trophy-toggle button.on {
  background: linear-gradient(135deg, rgba(250, 204, 21, 0.28), rgba(245, 158, 11, 0.24));
  color: #fef3c7;
}
.cp-wall-empty {
  font-size: 11.8px;
  color: #cbd5e1;
  padding: 18px 14px;
  text-align: center;
  border-radius: 12px;
  border: 1px dashed rgba(250, 204, 21, 0.28);
}
.cp-wall-empty p { margin: 0 0 8px; }
.cp-wall-empty p:last-child { margin-bottom: 0; }
.cp-wall-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.cp-plaque {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 10px 10px;
  border-radius: 14px;
  background:
    radial-gradient(ellipse 85% 60% at 50% 42%, color-mix(in srgb, var(--pc, #fbbf24) 18%, transparent), transparent 72%),
    linear-gradient(180deg, rgba(16, 26, 48, 0.92), rgba(7, 13, 26, 0.98));
  border: 1px solid color-mix(in srgb, var(--pc, #fbbf24) 44%, rgba(255, 255, 255, 0.1));
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}
.cp-plaque:hover {
  transform: translateY(-2px);
  border-color: var(--pc, #fde047);
  box-shadow: 0 8px 22px color-mix(in srgb, var(--pc, #fbbf24) 18%, transparent);
}
.cp-plaque.is-top1 {
  border-color: rgba(250, 204, 21, 0.72);
  box-shadow: 0 0 20px rgba(250, 204, 21, 0.14);
}
.cp-plaque-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.cp-plaque-rank {
  font-size: 10.5px;
  font-weight: 900;
  color: #94a3b8;
}
.cp-plaque-rank.medal { font-size: 13px; }
.cp-plaque-tags {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.cp-plaque-tag {
  font-size: 9.4px;
  font-weight: 800;
  padding: 1.5px 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.68);
  border: 1px solid rgba(148, 163, 184, 0.24);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 112px;
}
.cp-plaque-tag.king {
  padding: 1.5px 5px;
  border-color: rgba(250, 204, 21, 0.55);
  background: rgba(245, 158, 11, 0.22);
}
.cp-plaque-art {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 54px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.42);
}
.cp-plaque-foot {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1px;
}
.cp-plaque-name {
  font-size: 12px;
  font-weight: 900;
  color: #f8fafc;
  line-height: 1.25;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-plaque-meta {
  font-size: 10.4px;
  font-weight: 700;
  color: #fde68a;
  opacity: 0.92;
}

/* ---- Pinned Polaroid Moments ---- */
.cp-pinned-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.cp-pin-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 11px 10px;
  border-radius: 13px;
  min-height: 94px;
  font: inherit;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.15s ease, background 0.14s ease;
  text-align: center;
}
.cp-pin-slot.empty {
  background: rgba(4, 10, 24, 0.46);
  border: 1px dashed rgba(148, 163, 184, 0.28);
  color: #94a3b8;
}
.cp-pin-slot.empty span { font-size: 20px; opacity: 0.72; }
.cp-pin-slot.empty small { font-size: 10.6px; font-weight: 700; }
.cp-pin-slot.empty:hover { border-color: #fbbf24; color: #fef3c7; background: rgba(245, 158, 11, 0.08); }
.cp-pin-slot.filled {
  background:
    radial-gradient(ellipse 80% 60% at 50% 25%, color-mix(in srgb, var(--pin-c, #fbbf24) 16%, transparent), transparent 72%),
    linear-gradient(155deg, rgba(22, 34, 60, 0.9), rgba(10, 17, 34, 0.96));
  border: 1px solid color-mix(in srgb, var(--pin-c, #fbbf24) 50%, rgba(255, 255, 255, 0.14));
  color: #f8fafc;
}
.cp-pin-slot.filled:hover { transform: translateY(-2px); border-color: var(--pin-c, #fde047); }
.cp-pin-art { position: relative; display: grid; place-items: center; min-height: 42px; }
.cp-pin-emoji { font-size: 26px; line-height: 1; }
.cp-pin-mut {
  position: absolute;
  top: -3px;
  right: -8px;
  font-style: normal;
  font-size: 10px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #0f172a;
}
.cp-pin-title {
  font-size: 11.4px;
  font-weight: 800;
  color: #fef3c7;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-pin-sub {
  font-size: 10px;
  color: #94a3b8;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ==================== TAB 2: OWNED-ONLY WARDROBE ==================== */
.cp-wd-worn-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.cp-wd-bonus-inline {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.cp-bmini {
  font-size: 10.2px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
}
.cp-bmini.teal { background: rgba(20, 184, 166, 0.18); color: #5eead4; border: 1px solid rgba(45, 212, 191, 0.34); }
.cp-bmini.gold { background: rgba(250, 204, 21, 0.16); color: #fde047; border: 1px solid rgba(250, 204, 21, 0.34); }
.cp-bmini.sky { background: rgba(56, 189, 248, 0.16); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.34); }

.cp-wd-slots-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 5px;
}
.cp-wd-slot {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 6px 5px 7px;
  border-radius: 9px;
  border: 1px dashed rgba(148, 163, 184, 0.24);
  background: rgba(4, 10, 22, 0.5);
  color: #94a3b8;
  font-size: 10.4px;
  min-width: 0;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease;
}
.cp-wd-slot.filled {
  border-style: solid;
  border-color: color-mix(in srgb, var(--rc, #38bdf8) 48%, rgba(255, 255, 255, 0.12));
  border-left: 3px solid var(--rc, #38bdf8);
  background: color-mix(in srgb, var(--rc, #0ea5e9) 12%, rgba(12, 20, 38, 0.78));
  color: #f1f5f9;
}
.cp-wd-slot.focus {
  box-shadow: 0 0 0 1px rgba(125, 211, 252, 0.55);
}
.cp-wd-slot:hover { border-color: #7dd3fc; }
.cp-wd-slot-k { color: #94a3b8; font-weight: 700; flex-shrink: 0; font-size: 9.8px; }
.cp-wd-slot-v {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-weight: 700;
}
.cp-wd-slot-x {
  border: none;
  background: rgba(244, 63, 94, 0.2);
  color: #fda4af;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  font-size: 8.8px;
  font-weight: 900;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  cursor: pointer;
  padding: 0;
}
.cp-wd-slot-x:hover { background: rgba(244, 63, 94, 0.52); color: #ffffff; }

.cp-wd-browser { gap: 10px; }
.cp-wd-cats {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.cp-wd-cat {
  display: inline-flex;
  align-items: center;
  gap: 4.5px;
  padding: 5.5px 9px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.11);
  background: rgba(4, 10, 22, 0.6);
  color: #cbd5e1;
  font: inherit;
  font-size: 11.2px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}
.cp-wd-cat.zero { opacity: 0.46; }
.cp-wd-cat:hover:not(.on) {
  border-color: rgba(125, 211, 252, 0.4);
  color: #ffffff;
  opacity: 1;
}
.cp-wd-cat.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: transparent;
  color: #ffffff;
  opacity: 1;
  box-shadow: 0 3px 12px rgba(14, 165, 233, 0.28);
}
.cp-wd-cat em {
  font-style: normal;
  font-size: 9.8px;
  padding: 1px 5px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.42);
  color: inherit;
}

.cp-wd-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.cp-wd-toolbar-left,
.cp-wd-toolbar-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.cp-wd-subpills,
.cp-wd-rar-strip {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}
.cp-rar-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(2, 6, 23, 0.56);
  color: #cbd5e1;
  font: inherit;
  font-size: 10.4px;
  font-weight: 800;
  cursor: pointer;
}
.cp-rar-pill-btn .cp-rar-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--rc, #94a3b8);
}
.cp-rar-pill-btn em { font-style: normal; opacity: 0.72; font-size: 9.8px; }
.cp-rar-pill-btn.on {
  border-color: var(--rc, #38bdf8);
  background: color-mix(in srgb, var(--rc, #0ea5e9) 22%, rgba(4, 10, 24, 0.85));
  color: #ffffff;
}

.cp-search-box {
  position: relative;
  display: flex;
  align-items: center;
}
.cp-search-input {
  width: 165px;
  height: 30px;
  padding: 0 24px 0 9px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(2, 6, 23, 0.65);
  color: #f8fafc;
  font: inherit;
  font-size: 11.2px;
  outline: none;
}
.cp-search-input:focus { border-color: #38bdf8; }
.cp-search-clear {
  position: absolute;
  right: 5px;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 10px;
  cursor: pointer;
  padding: 2px 4px;
}
.cp-search-clear:hover { color: #ffffff; }
.cp-sort-select {
  height: 30px;
  padding: 0 8px;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(2, 6, 23, 0.65);
  color: #e2e8f0;
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.cp-wd-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(146px, 1fr));
  gap: 8px;
}
.cp-wd-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 8px;
  border-radius: 13px;
  background: linear-gradient(175deg, rgba(20, 31, 56, 0.82), rgba(8, 14, 28, 0.94));
  border: 1px solid color-mix(in srgb, var(--rc, #94a3b8) 36%, rgba(255, 255, 255, 0.08));
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}
.cp-wd-card:hover {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--rc, #38bdf8) 72%, rgba(255, 255, 255, 0.2));
}
.cp-wd-card.worn {
  border-color: rgba(52, 211, 153, 0.76);
  background: linear-gradient(175deg, rgba(16, 185, 129, 0.16), rgba(8, 16, 30, 0.96));
  box-shadow: 0 0 16px rgba(16, 185, 129, 0.16);
}
.cp-wd-card-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.cp-wd-rar {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.02em;
}
.cp-wd-rar i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.cp-plus-pill {
  font-size: 9.8px;
  font-weight: 900;
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(250, 204, 21, 0.2);
  color: #fde047;
  margin-left: 2px;
}
.cp-wd-badge {
  font-size: 9.4px;
  font-weight: 800;
  padding: 1.5px 6px;
  border-radius: 999px;
  white-space: nowrap;
}
.cp-wd-badge.worn { background: rgba(16, 185, 129, 0.24); color: #6ee7b7; border: 1px solid rgba(52, 211, 153, 0.45); }
.cp-wd-badge.timed { background: rgba(245, 158, 11, 0.2); color: #fde68a; border: 1px solid rgba(251, 191, 36, 0.4); }
.cp-wd-badge.petlv { background: rgba(168, 85, 247, 0.22); color: #e9d5ff; border: 1px solid rgba(192, 132, 252, 0.45); }
.cp-wd-badge.slot { background: rgba(255, 255, 255, 0.07); color: #94a3b8; }

.cp-wd-art-btn {
  width: 100%;
  min-height: 68px;
  border: none;
  border-radius: 10px;
  background: radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--rc, #38bdf8) 14%, transparent), rgba(2, 6, 23, 0.48) 72%);
  display: grid;
  place-items: center;
  cursor: pointer;
  padding: 4px;
  transition: transform 0.14s ease;
}
.cp-wd-art-btn:hover { transform: scale(1.04); }
.cp-wd-name {
  width: 100%;
  text-align: center;
  font-size: 11.4px;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.25;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 28px;
}
.cp-wd-meta-line {
  min-height: 18px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cp-wd-bonus-tag {
  font-size: 9.8px;
  font-weight: 800;
  color: #5eead4;
  background: rgba(20, 184, 166, 0.14);
  border: 1px solid rgba(45, 212, 191, 0.3);
  padding: 1px 7px;
  border-radius: 999px;
}
.cp-wd-slot-muted {
  font-size: 9.8px;
  font-weight: 700;
  color: #64748b;
}
.cp-wd-act-btn {
  width: 100%;
  min-height: 28px;
  padding: 4px 8px;
  border-radius: 8px;
  border: 1px solid transparent;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: filter 0.14s ease, transform 0.12s ease;
}
.cp-wd-act-btn:hover:not(:disabled) { filter: brightness(1.1); transform: translateY(-1px); }
.cp-wd-act-btn.equip {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
}
.cp-wd-act-btn.unequip {
  background: rgba(244, 63, 94, 0.16);
  border-color: rgba(251, 113, 133, 0.42);
  color: #fda4af;
}
.cp-wd-act-btn.worn-ok {
  background: rgba(16, 185, 129, 0.18);
  border-color: rgba(52, 211, 153, 0.48);
  color: #6ee7b7;
  cursor: default;
}
.cp-wd-act-btn.ghost {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.16);
  color: #e2e8f0;
}

/* ---- Presets inside Wardrobe ---- */
.cp-presets-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.cp-custom-presets-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.cp-preset-slot-card {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  border-radius: 13px;
  background: rgba(4, 10, 22, 0.56);
  border: 1px dashed rgba(148, 163, 184, 0.28);
}
.cp-preset-slot-card.filled {
  border-style: solid;
  border-color: rgba(56, 189, 248, 0.34);
  background: linear-gradient(155deg, rgba(18, 29, 54, 0.86), rgba(7, 13, 26, 0.94));
}
.cp-preset-avatar {
  width: 72px;
  height: 78px;
  border-radius: 11px;
  background: radial-gradient(circle at 50% 60%, rgba(56, 189, 248, 0.16), rgba(2, 6, 23, 0.72));
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: grid;
  place-items: center;
  flex-shrink: 0;
  overflow: hidden;
}
.cp-preset-avatar.sm { width: 66px; height: 74px; }
.cp-preset-empty-ico {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  color: #64748b;
  font-size: 20px;
}
.cp-preset-empty-ico small { font-size: 10px; font-weight: 700; }
.cp-preset-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cp-preset-input {
  width: 100%;
  box-sizing: border-box;
  height: 28px;
  padding: 0 8px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(2, 6, 23, 0.65);
  color: #fef3c7;
  font: inherit;
  font-size: 11.4px;
  font-weight: 800;
  outline: none;
}
.cp-preset-input:focus { border-color: #fbbf24; }
.cp-preset-btns {
  display: flex;
  gap: 5px;
}

.cp-owned-sets-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(215px, 1fr));
  gap: 8px;
}
.cp-owned-set-card {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 9px;
  border-radius: 13px;
  background: linear-gradient(155deg, rgba(20, 31, 56, 0.84), rgba(8, 14, 28, 0.94));
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 40%, rgba(255, 255, 255, 0.1));
}
.cp-owned-set-card.active {
  border-color: rgba(52, 211, 153, 0.72);
  box-shadow: 0 0 14px rgba(16, 185, 129, 0.16);
}
.cp-owned-set-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cp-owned-set-badge {
  font-size: 9.6px;
  font-weight: 800;
  color: #fde68a;
}
.cp-owned-set-meta b {
  font-size: 11.6px;
  font-weight: 800;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ==================== TAB 3: OWNED FISHING GEAR & BOATS ==================== */
.cp-gear-active-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}
.cp-ga-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 8px 6px;
  border-radius: 12px;
  background: rgba(4, 10, 22, 0.62);
  border: 1px solid color-mix(in srgb, var(--rc, #94a3b8) 38%, rgba(255, 255, 255, 0.08));
  color: #f8fafc;
  font: inherit;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, transform 0.12s ease;
}
.cp-ga-tile:hover { transform: translateY(-1px); border-color: var(--rc, #7dd3fc); }
.cp-ga-tile.on {
  border-color: var(--rc, #38bdf8);
  background: color-mix(in srgb, var(--rc, #0ea5e9) 16%, rgba(8, 15, 30, 0.9));
  box-shadow: 0 0 14px color-mix(in srgb, var(--rc, #38bdf8) 22%, transparent);
}
.cp-ga-tile small { font-size: 9.8px; font-weight: 700; color: #94a3b8; }
.cp-ga-tile b {
  font-size: 10.6px;
  font-weight: 800;
  width: 100%;
  text-align: center;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-ga-boat-ico { font-size: 24px; line-height: 30px; }

.cp-gear-subtabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.cp-gear-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
  gap: 8px;
}
.cp-gear-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 9px;
  border-radius: 14px;
  background: linear-gradient(175deg, rgba(20, 31, 56, 0.84), rgba(8, 14, 28, 0.95));
  border: 1px solid color-mix(in srgb, var(--rc, #94a3b8) 38%, rgba(255, 255, 255, 0.08));
  transition: transform 0.14s ease, border-color 0.14s ease;
}
.cp-gear-card:hover {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--rc, #38bdf8) 72%, rgba(255, 255, 255, 0.2));
}
.cp-gear-card.worn {
  border-color: rgba(52, 211, 153, 0.78);
  background: linear-gradient(175deg, rgba(16, 185, 129, 0.16), rgba(8, 16, 30, 0.96));
}
.cp-gear-card-art {
  width: 100%;
  min-height: 54px;
  border-radius: 10px;
  background: radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--rc, #38bdf8) 14%, transparent), rgba(2, 6, 23, 0.5) 72%);
  display: grid;
  place-items: center;
  padding: 4px;
}
.cp-gear-card-name {
  width: 100%;
  text-align: center;
  font-size: 11.8px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-gear-enc-row {
  display: flex;
  justify-content: center;
}
.cp-gear-stat-pills {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px;
}
.cp-gear-stat-pills span {
  font-size: 9.8px;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
}
.cp-dur-wrap {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 6px;
}
.cp-dur-bar {
  flex: 1;
  height: 5px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.72);
  overflow: hidden;
}
.cp-dur-bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #10b981, #34d399);
}
.cp-dur-wrap.low .cp-dur-bar i { background: linear-gradient(90deg, #f59e0b, #fbbf24); }
.cp-dur-wrap.crit .cp-dur-bar i { background: linear-gradient(90deg, #ef4444, #fb7185); }
.cp-dur-wrap small { font-size: 9.6px; font-weight: 800; color: #94a3b8; white-space: nowrap; }
.cp-dur-wrap.low small { color: #fde68a; }
.cp-dur-wrap.crit small { color: #fda4af; }

.cp-boat-emblem {
  width: 58px;
  height: 54px;
  border-radius: 14px;
  border: 1.5px solid rgba(56, 189, 248, 0.45);
  background: rgba(4, 10, 22, 0.7);
  display: grid;
  place-items: center;
  font-size: 28px;
}
.cp-boat-tagline {
  font-size: 10.2px;
  color: #94a3b8;
  text-align: center;
  line-height: 1.3;
}

/* ==================== TAB 4: TITLES ==================== */
.cp-active-title-banner {
  background: linear-gradient(150deg, rgba(26, 36, 62, 0.9), rgba(10, 16, 32, 0.95)) !important;
  border-color: rgba(250, 204, 21, 0.28) !important;
}
.cp-atb-info {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.cp-atb-info small { font-size: 10.4px; color: #94a3b8; font-weight: 700; }
.cp-atb-info b { font-size: 13.5px; font-weight: 900; }
.cp-atb-badge-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.cp-title-tools { display: flex; gap: 4px; flex-wrap: wrap; }
.cp-tf-btn {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(2, 6, 23, 0.56);
  color: #cbd5e1;
  border-radius: 999px;
  padding: 3.5px 9px;
  font: inherit;
  font-size: 10.6px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}
.cp-tf-btn:hover:not(.on) { color: #ffffff; border-color: rgba(125, 211, 252, 0.42); }
.cp-tf-btn.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: transparent;
  color: #ffffff;
}
.cp-tf-btn.clear { border-color: rgba(251, 113, 133, 0.42); color: #fda4af; }
.cp-tf-btn.clear:hover { background: rgba(244, 63, 94, 0.22); color: #fff1f2; }

.cp-title-grid.full {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(255px, 1fr));
  gap: 8px;
}
.cp-title-chip {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 5px;
  text-align: left;
  background: linear-gradient(165deg, rgba(16, 26, 48, 0.84), rgba(7, 13, 26, 0.94));
  border: 1px solid color-mix(in srgb, var(--tc, #94a3b8) 32%, rgba(255, 255, 255, 0.08));
  border-radius: 13px;
  padding: 9px 10px;
  color: #f1f5f9;
  font: inherit;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease;
}
.cp-title-chip:hover {
  background: linear-gradient(165deg, rgba(22, 34, 62, 0.94), rgba(10, 18, 34, 0.96));
  border-color: color-mix(in srgb, var(--tc, #38bdf8) 70%, rgba(255, 255, 255, 0.18));
  transform: translateY(-1px);
}
.cp-title-chip.locked {
  opacity: 0.86;
  border-style: dashed;
}
.cp-title-chip.on {
  border-color: #34d399;
  border-style: solid;
  background: linear-gradient(165deg, rgba(16, 185, 129, 0.2), rgba(7, 26, 24, 0.92));
  box-shadow: 0 0 14px rgba(16, 185, 129, 0.18);
}
.cp-title-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.cp-style-tag {
  font-size: 9.6px;
  font-weight: 800;
  letter-spacing: 0.25px;
  opacity: 0.92;
}
.cp-tier-pill {
  font-size: 9.2px;
  font-weight: 800;
  padding: 1.5px 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #cbd5e1;
  flex-shrink: 0;
}
.cp-on-badge {
  font-size: 9.2px;
  font-weight: 900;
  background: #22c55e;
  color: #052e16;
  padding: 1.5px 6px;
  border-radius: 999px;
  flex-shrink: 0;
}
.cp-title-desc {
  font-size: 10.3px;
  color: #cbd5e1;
  line-height: 1.38;
}
.cp-title-prog {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: 2px;
}
.cp-title-prog-bar {
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.cp-title-prog-bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  transition: width 0.25s ease;
}
.cp-title-prog small {
  font-size: 9.6px;
  color: #94a3b8;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.cp-title-prog small b {
  color: #f8fafc;
}

/* ==================== RESPONSIVE ==================== */
@media (max-width: 960px) {
  .cp-wd-slots-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cp-gear-active-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 860px) {
  .cp-layout { grid-template-columns: 1fr; }
  .cp-left-card,
  .cp-nav-bar { position: static; }
  .cp-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cp-gear-row { grid-template-columns: 1fr; }
  .cp-custom-presets-grid { grid-template-columns: 1fr; }
}
@media (max-width: 600px) {
  .cp-nav-bar { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cp-nav-tab { font-size: 11.5px; min-height: 36px; padding: 5px 8px; }
  .cp-search-input { width: 135px; }
}
@media (max-width: 540px) {
  .cp-pinned-grid { grid-template-columns: 1fr; }
  .cp-subgear-2 { grid-template-columns: 1fr; }
  .cp-wall-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
  .cp-wd-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .cp-gear-cards-grid { grid-template-columns: 1fr; }
  .cp-title-grid.full { grid-template-columns: 1fr; }
  .cp-stage-wrap { min-height: 224px; }
  .cp-dir-strip button { min-height: 30px; padding: 4px 3px; }
  .cp-tf-btn,
  .cp-link-btn { min-height: 32px; padding: 5px 10px; }
}
@media (max-width: 768px), (pointer: coarse) {
  .cp-search-input,
  .cp-sort-select,
  .cp-preset-input {
    min-height: 36px;
    height: auto;
    font-size: 16px;
  }
  .cp-zoom-btn {
    width: 34px;
    height: 34px;
  }
  .cp-wd-act-btn {
    min-height: 34px;
  }
  .cp-rar-pill-btn {
    min-height: 30px;
    padding: 4px 9px;
  }
  .cp-wd-slot-x::after {
    content: '';
    position: absolute;
    inset: -8px;
  }
}
@media (max-height: 500px) and (min-width: 600px) {
  .cp-layout { grid-template-columns: 224px minmax(0, 1fr); gap: 10px; }
  .cp-stage-wrap { min-height: 162px; }
  .cp-nav-bar {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    touch-action: pan-x;
    -webkit-overflow-scrolling: touch;
    gap: 4px;
  }
  .cp-nav-bar::-webkit-scrollbar { display: none; }
  .cp-nav-tab {
    flex: 1 0 auto;
    min-height: 34px;
    padding: 4px 10px;
    font-size: 11.4px;
  }
}
`;
