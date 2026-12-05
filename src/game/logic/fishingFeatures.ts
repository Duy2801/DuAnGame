// =========================================================================
// 🌊 LOGIC TÍNH NĂNG CÂU CÁ MỞ RỘNG (Chai Thư, Kho Báu, Bếp Hải Sản,
// Đơn Hàng Dân Làng, Nâng Cấp Thuyền, Thông Thạo 6 Thế Giới, Xô Thính, Rương Kéo Cá)
// =========================================================================

import { BUFF_INFO } from '../config/buffs';
import {
  ALL_WORLD_IDS,
  ANGLER_RANKS,
  BOAT_UPGRADE_BY_ID,
  BOSS_TOKEN_COST,
  CHUM_BUCKET_CONFIG,
  CRAFTABLE_ROD_RECIPES,
  OCEAN_BOTTLES,
  OCEAN_BOTTLE_BY_ID,
  SEAFOOD_RECIPE_BY_ID,
  WORLD_MASTERY_TIERS,
  WORLD_SPECIES_MAP,
  getApexVortexStatus,
  mapLabel,
  type AnglerRankDef,
  type BoatUpgradeKind,
  type LeviathanBossDef,
  type OceanBottleDef,
} from '../config/fishingFeatures';
import { ROD_BY_ID } from '../config/shops';
import { addToHotbar } from './hotbar';
import { ZONE_BY_ID } from '../config/fishingZones';
import { FISH_BY_ID } from '../config/life';
import type {
  ActiveTreasureMapState,
  CaughtFish,
  FishOrderSlot,
  FishingMapId,
  GameState,
} from '../types';
import { fail, fmt } from '../utils';
import { addItem, earnGold, earnShells, spendGold, spendShells } from './core';
import { gainXp } from './player';

const RARITY_ORDER: Record<CaughtFish['rarity'], number> = {
  common: 0,
  rare: 1,
  epic: 2,
  legendary: 3,
  mythic: 4,
};

/* ==================== 1. NÂNG CẤP THUYỀN & SỨC CHỨA GIỎ CÁ ==================== */

export function getBoatUpgrades(g: GameState) {
  return {
    hull: Math.max(0, Math.min(3, Math.floor(Number(g.boatUpgrades?.hull) || 0))),
    lantern: Math.max(0, Math.min(3, Math.floor(Number(g.boatUpgrades?.lantern) || 0))),
    sonar: Math.max(0, Math.min(3, Math.floor(Number(g.boatUpgrades?.sonar) || 0))),
    fishWell: Math.max(0, Math.min(3, Math.floor(Number(g.boatUpgrades?.fishWell) || 0))),
    trawlNet: Math.max(0, Math.min(3, Math.floor(Number(g.boatUpgrades?.trawlNet) || 0))),
  };
}

export function getBoatStats(g: GameState) {
  const up = getBoatUpgrades(g);
  const hullSpeedMult = up.hull > 0 ? BOAT_UPGRADE_BY_ID.hull.levels[up.hull - 1].value : 1;
  const nightRareBonus = up.lantern > 0 ? BOAT_UPGRADE_BY_ID.lantern.levels[up.lantern - 1].value : 0;
  const nightMutationBonus = up.lantern >= 3 ? 0.2 : 0;
  const sonarCooldownMs = up.sonar === 3 ? 9_000 : up.sonar === 2 ? 11_000 : up.sonar === 1 ? 14_000 : 18_000;
  const sonarLootMult = up.sonar === 3 ? 1.75 : up.sonar === 2 ? 1.45 : up.sonar === 1 ? 1.2 : 1;
  const sonarBottleChance = up.sonar === 3 ? 0.45 : up.sonar === 2 ? 0.36 : up.sonar === 1 ? 0.28 : 0.22;
  const bagCapacity = up.fishWell > 0 ? BOAT_UPGRADE_BY_ID.fishWell.levels[up.fishWell - 1].value : 200;
  const trawlIntervalMs = up.trawlNet > 0 ? BOAT_UPGRADE_BY_ID.trawlNet.levels[up.trawlNet - 1].value : 0;
  return {
    up,
    hullSpeedMult,
    nightRareBonus,
    nightMutationBonus,
    sonarCooldownMs,
    sonarLootMult,
    sonarBottleChance,
    bagCapacity,
    trawlIntervalMs,
  };
}

export function getBagCapacity(g: GameState): number {
  return getBoatStats(g).bagCapacity;
}

export function upgradeBoat(
  g: GameState,
  kind: BoatUpgradeKind,
  currency: 'gold' | 'shells' = 'gold',
): { ok: boolean; msg: string; nextLevel: number } {
  const def = BOAT_UPGRADE_BY_ID[kind];
  if (!def) return { ok: false, msg: 'Hạng mục nâng cấp không tồn tại', nextLevel: 0 };
  const up = getBoatUpgrades(g);
  const curLv = up[kind];
  if (curLv >= def.maxLevel) {
    return { ok: false, msg: `${def.name} đã đạt cấp tối đa!`, nextLevel: curLv };
  }
  const nextSpec = def.levels[curLv];
  if (currency === 'shells') {
    const have = Math.floor(Number(g.shells) || 0);
    if (have < nextSpec.costShells) {
      return { ok: false, msg: `Không đủ 🐚 Sò Biển (cần 🐚 ${fmt(nextSpec.costShells)})`, nextLevel: curLv };
    }
    spendShells(g, nextSpec.costShells);
  } else {
    if (g.gold < nextSpec.costGold) {
      return { ok: false, msg: `Không đủ Vàng (cần 🪙 ${fmt(nextSpec.costGold)})`, nextLevel: curLv };
    }
    spendGold(g, nextSpec.costGold);
  }
  g.boatUpgrades = { ...up, [kind]: curLv + 1 };
  return {
    ok: true,
    nextLevel: curLv + 1,
    msg: `🚤 Đã nâng ${def.emoji} ${nextSpec.label} (${nextSpec.effectText})!`,
  };
}

/* ==================== 2. THÔNG THẠO 6 THẾ GIỚI (WORLD BESTIARY MASTERY) ==================== */

export interface WorldMasteryStatus {
  mapId: FishingMapId;
  mapName: string;
  caught: number;
  total: number;
  pct: number;
  tiers: {
    pct: 40 | 75 | 100;
    label: string;
    emoji: string;
    perkText: string;
    unlocked: boolean;
    claimed: boolean;
    claimKey: string;
    rewardGold: number;
    rewardShells: number;
    rewardGems: number;
    rewardRelics: number;
  }[];
  activeRareBonus: number;
  activeMutationBonus: number;
  activeGoldBonus: number;
}

export function getWorldMasteryProgress(g: GameState): WorldMasteryStatus[] {
  const best = g.fishing?.best ?? {};
  const claimedSet = new Set(g.worldMasteryClaimed ?? []);
  return ALL_WORLD_IDS.map((mapId) => {
    const species = WORLD_SPECIES_MAP[mapId] ?? [];
    const total = species.length;
    let caught = 0;
    for (const sp of species) {
      if ((best[sp.id] ?? 0) > 0) caught++;
    }
    const pct = total > 0 ? Math.round((caught / total) * 100) : 0;
    let activeRareBonus = 0;
    let activeMutationBonus = 0;
    let activeGoldBonus = 0;
    const tiers = WORLD_MASTERY_TIERS.map((t) => {
      const unlocked = pct >= t.pct;
      const claimKey = `${mapId}:${t.pct}`;
      const claimed = claimedSet.has(claimKey);
      if (unlocked) {
        activeRareBonus = Math.max(activeRareBonus, t.rareBonus);
        activeMutationBonus = Math.max(activeMutationBonus, t.mutationBonus);
        activeGoldBonus = Math.max(activeGoldBonus, t.goldBonus);
      }
      return {
        pct: t.pct,
        label: t.label,
        emoji: t.emoji,
        perkText: t.perkText,
        unlocked,
        claimed,
        claimKey,
        rewardGold: t.rewardGold,
        rewardShells: t.rewardShells,
        rewardGems: t.rewardGems,
        rewardRelics: t.rewardRelics,
      };
    });
    return {
      mapId,
      mapName: mapLabel(mapId),
      caught,
      total,
      pct,
      tiers,
      activeRareBonus,
      activeMutationBonus,
      activeGoldBonus,
    };
  });
}

export function getWorldMasteryBuffs(g: GameState, mapId: FishingMapId) {
  const list = getWorldMasteryProgress(g);
  const found = list.find((w) => w.mapId === mapId);
  return {
    rareBonus: found?.activeRareBonus ?? 0,
    mutationBonus: found?.activeMutationBonus ?? 0,
    goldBonus: found?.activeGoldBonus ?? 0,
  };
}

export function claimWorldMastery(
  g: GameState,
  mapId: FishingMapId,
  pctTier: 40 | 75 | 100,
): { ok: boolean; msg: string } {
  const all = getWorldMasteryProgress(g);
  const world = all.find((w) => w.mapId === mapId);
  const tier = world?.tiers.find((t) => t.pct === pctTier);
  if (!world || !tier) return { ok: false, msg: 'Mốc thông thạo không hợp lệ' };
  if (!tier.unlocked) return { ok: false, msg: `Cần đạt ${pctTier}% loài cá tại ${world.mapName} (hiện ${world.pct}%)` };
  if (tier.claimed) return { ok: false, msg: 'Bạn đã nhận mốc Thông Thạo này rồi!' };

  if (!g.worldMasteryClaimed) g.worldMasteryClaimed = [];
  g.worldMasteryClaimed.push(tier.claimKey);
  earnGold(g, tier.rewardGold);
  earnShells(g, tier.rewardShells);
  g.gems += tier.rewardGems;
  g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + tier.rewardRelics;

  return {
    ok: true,
    msg: `⭐ Thông Thạo ${world.mapName} (${pctTier}%): +🪙${fmt(tier.rewardGold)} · +🐚${tier.rewardShells} · +💎${tier.rewardGems} · +🔮${tier.rewardRelics}!`,
  };
}

/* ==================== 3. CHAI THƯ ĐẠI DƯƠNG & KHO BÁU BÍ ẨN ==================== */

/** Gieo tỉ lệ vớt Chai Thư Đại Dương khi câu cá / radar / lồng cua */
export function rollBottleDiscovery(
  g: GameState,
  zoneId: number,
  chance = 0.09,
  now: number = Date.now(),
): { bottle: OceanBottleDef; isNew: boolean; treasureStarted?: ActiveTreasureMapState } | null {
  if (Math.random() >= chance) return null;
  const discovered = new Set(g.discoveredBottles ?? []);
  const zone = ZONE_BY_ID[zoneId];
  const mapId = zone?.mapId ?? 'lake';

  // Ưu tiên Chai Thư chưa sở hữu ở thế giới hiện tại, rồi đến các thế giới khác
  const unseenLocal = OCEAN_BOTTLES.filter((b) => b.mapId === mapId && !discovered.has(b.id));
  const unseenAny = OCEAN_BOTTLES.filter((b) => !discovered.has(b.id));
  const pool = unseenLocal.length > 0 ? unseenLocal : unseenAny.length > 0 ? unseenAny : OCEAN_BOTTLES;
  const bottle = pool[Math.floor(Math.random() * pool.length)];
  const isNew = !discovered.has(bottle.id);

  if (!g.discoveredBottles) g.discoveredBottles = [];
  if (isNew) g.discoveredBottles.push(bottle.id);
  g.fishingStats = {
    ...(g.fishingStats ?? {}),
    bottlesFound: (g.fishingStats?.bottlesFound ?? 0) + 1,
  };

  let treasureStarted: ActiveTreasureMapState | undefined;
  if (!g.activeTreasureMap) {
    const targetZone = ZONE_BY_ID[bottle.zoneId];
    treasureStarted = {
      bottleId: bottle.id,
      mapId: bottle.mapId,
      zoneId: bottle.zoneId,
      zoneName: targetZone?.name ?? `Vùng ${bottle.zoneId}`,
      hint: bottle.treasureHint,
      createdAt: now,
    };
    g.activeTreasureMap = treasureStarted;
  }
  return { bottle, isNew, treasureStarted };
}

/** Kiểm tra nếu người chơi vừa câu trúng đúng vùng của Bản Đồ Kho Báu đang theo dấu */
export function maybeClaimActiveTreasureMap(
  g: GameState,
  zoneId: number,
): { claimed: boolean; msg: string; gold: number; shells: number; gems: number; relics: number } | null {
  const tm = g.activeTreasureMap;
  if (!tm || tm.zoneId !== zoneId) return null;
  const bottle = OCEAN_BOTTLE_BY_ID[tm.bottleId];
  const gold = bottle?.rewardGold ?? 2500;
  const shells = bottle?.rewardShells ?? 6;
  const gems = bottle?.rewardGems ?? 8;
  const relics = 1;

  earnGold(g, gold);
  earnShells(g, shells);
  g.gems += gems;
  g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + relics;
  g.treasureMapsFound = (g.treasureMapsFound ?? 0) + 1;
  g.activeTreasureMap = null;

  return {
    claimed: true,
    gold,
    shells,
    gems,
    relics,
    msg: `🗺️ GIẢI MÃ KHO BÁU "${bottle?.title ?? 'Đại Dương'}"! +🪙${fmt(gold)} · +🐚${shells} · +💎${gems} · +🔮1 Cổ Vật!`,
  };
}

/** Kích hoạt lại 1 Bản Đồ Kho Báu từ Chai Thư đã sưu tầm (nếu đang không có bản đồ nào) */
export function startTreasureMapFromBottle(g: GameState, bottleId: string, now: number = Date.now()): { ok: boolean; msg: string } {
  const bottle = OCEAN_BOTTLE_BY_ID[bottleId];
  if (!bottle || !(g.discoveredBottles ?? []).includes(bottleId)) {
    return { ok: false, msg: 'Bạn chưa sở hữu Chai Thư này!' };
  }
  const targetZone = ZONE_BY_ID[bottle.zoneId];
  g.activeTreasureMap = {
    bottleId: bottle.id,
    mapId: bottle.mapId,
    zoneId: bottle.zoneId,
    zoneName: targetZone?.name ?? `Vùng ${bottle.zoneId}`,
    hint: bottle.treasureHint,
    createdAt: now,
  };
  return { ok: true, msg: `🗺️ Đã ghim tọa độ Kho Báu tại ${targetZone?.name ?? `Vùng ${bottle.zoneId}`} (${mapLabel(bottle.mapId)})!` };
}

/* ==================== 4. BẾP HẢI SẢN & QUÁN SUSHI THANH BÌNH ==================== */

export function findMatchingFishForRecipe(g: GameState, recipeId: string): CaughtFish[] {
  const rec = SEAFOOD_RECIPE_BY_ID[recipeId];
  if (!rec) return [];
  const bag = g.fishing?.fishBag ?? [];
  const minRank = rec.req.minRarity ? RARITY_ORDER[rec.req.minRarity] : 0;
  // Ưu tiên chọn cá chưa khóa, không đột biến, không mythic, giá thấp nhất trước để tiết kiệm cho người chơi
  return bag
    .filter((f) => {
      if (f.locked || f.isSuperRare || f.rarity === 'mythic' || f.mutation) return false;
      if (RARITY_ORDER[f.rarity] < minRank) return false;
      if (rec.req.minCm && f.cm < rec.req.minCm) return false;
      if (rec.req.mapId) {
        const z = ZONE_BY_ID[f.zoneId];
        if (z?.mapId !== rec.req.mapId) return false;
      }
      return true;
    })
    .sort((a, b) => a.priceGold - b.priceGold);
}

export function cookSeafoodDish(
  g: GameState,
  recipeId: string,
  eatImmediately = false,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const rec = SEAFOOD_RECIPE_BY_ID[recipeId];
  if (!rec) return { ok: false, msg: 'Công thức không tồn tại' };
  const candidates = findMatchingFishForRecipe(g, recipeId);
  if (candidates.length < rec.req.count) {
    return {
      ok: false,
      msg: `Cần ${rec.req.count} con cá chưa khóa phù hợp (hiện có ${candidates.length})!`,
    };
  }
  const chosen = new Set(candidates.slice(0, rec.req.count).map((f) => f.uuid));
  g.fishing.fishBag = (g.fishing.fishBag ?? []).filter((f) => !chosen.has(f.uuid));
  if (!g.cookedDishes) g.cookedDishes = {};
  g.cookedDishes[recipeId] = (g.cookedDishes[recipeId] ?? 0) + 1;
  g.stats.cooked = (g.stats.cooked ?? 0) + 1;
  g.fishingStats = {
    ...(g.fishingStats ?? {}),
    dishesCooked: (g.fishingStats?.dishesCooked ?? 0) + 1,
  };
  gainXp(g, rec.cookXp);

  if (eatImmediately) {
    const eatRes = eatSeafoodDish(g, recipeId, now);
    return { ok: true, msg: `🍳 Đã nấu & thưởng thức ${rec.emoji} ${rec.name} (+${rec.cookXp} XP)! ${eatRes.buffText ?? ''}` };
  }
  return { ok: true, msg: `🍳 Đã nấu thành công ${rec.emoji} ${rec.name} (+${rec.cookXp} XP)!` };
}

export function eatSeafoodDish(
  g: GameState,
  recipeId: string,
  now: number = Date.now(),
): { ok: boolean; msg: string; buffText?: string } {
  const rec = SEAFOOD_RECIPE_BY_ID[recipeId];
  if (!rec) return { ok: false, msg: 'Món ăn không tồn tại' };
  const count = g.cookedDishes?.[recipeId] ?? 0;
  if (count < 1) return { ok: false, msg: 'Bạn chưa nấu món này!' };
  g.cookedDishes![recipeId] = count - 1;
  if (g.cookedDishes![recipeId] <= 0) delete g.cookedDishes![recipeId];

  if (!g.buffs) g.buffs = {};
  const b = rec.buff;
  const cur = g.buffs[b.id];
  const left = cur && cur.until > now ? cur.until - now : 0;
  g.buffs[b.id] = {
    value: Math.max(b.value, cur && left > 0 ? cur.value : 0),
    until: now + Math.min(45 * 60_000, left + b.min * 60_000),
  };
  const info = BUFF_INFO[b.id];
  const buffText = `${info.emoji} ${info.name}: ${info.desc(b.value)} (${b.min} phút)`;
  return { ok: true, buffText, msg: `😋 Thưởng thức ${rec.emoji} ${rec.name} → ${buffText}!` };
}

/* ==================== 5. ĐƠN HÀNG CÁ DÂN LÀNG (LIVE FISH ORDERS) ==================== */

const ORDER_TEMPLATES = [
  (idx: number, now: number): FishOrderSlot => ({
    id: `ord_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    npcName: 'Ông Năm Lão Ngư',
    npcEmoji: '👴',
    title: 'Giỏ Cá Tươi Bờ Hồ',
    desc: 'Giao 3 con cá bất kỳ để Ông Năm làm tiệc tiếp khách ven bến.',
    req: { count: 3 },
    rewardGold: 780,
    rewardShells: 2,
    rewardGems: 1,
    rewardXp: 65,
    expiresAt: now + 60 * 60_000,
  }),
  (idx: number, now: number): FishOrderSlot => ({
    id: `ord_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    npcName: 'Đầu Bếp Phú',
    npcEmoji: '👨‍🍳',
    title: 'Nguyên Liệu Sashimi Quán Ven Hồ',
    desc: 'Giao 2 con cá phẩm Hiếm (Rare) trở lên để chế biến thực đơn tối.',
    req: { count: 2, minRarity: 'rare' },
    rewardGold: 1650,
    rewardShells: 4,
    rewardGems: 3,
    rewardXp: 120,
    expiresAt: now + 60 * 60_000,
  }),
  (idx: number, now: number): FishOrderSlot => ({
    id: `ord_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    npcName: 'Cô Tư Chợ Cá',
    npcEmoji: '🧺',
    title: 'Săn Cá Khổ Lớn Trên 40cm',
    desc: 'Giao 2 con cá có chiều dài từ 40cm trở lên để bán đấu giá.',
    req: { count: 2, minCm: 40 },
    rewardGold: 1900,
    rewardShells: 4,
    rewardGems: 3,
    rewardXp: 140,
    expiresAt: now + 60 * 60_000,
  }),
  (idx: number, now: number): FishOrderSlot => ({
    id: `ord_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    npcName: 'Bé Na Ven Bờ',
    npcEmoji: '🎀',
    title: 'Bể Cá Mini Cho Bé Na',
    desc: 'Giao 2 con cá tại Hồ Thanh Bình để Bé Na thả vào bể thủy tinh nhỏ.',
    req: { count: 2, mapId: 'lake' },
    rewardGold: 850,
    rewardShells: 2,
    rewardGems: 2,
    rewardXp: 80,
    expiresAt: now + 60 * 60_000,
  }),
  (idx: number, now: number): FishOrderSlot => ({
    id: `ord_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    npcName: 'Lão Tiêu Chèo Đò',
    npcEmoji: '🚣',
    title: 'Nồi Canh Chua Bến Thuyền',
    desc: 'Giao 4 con cá bất kỳ để Lão Tiêu đãi anh em chèo đò buổi chiều.',
    req: { count: 4 },
    rewardGold: 1250,
    rewardShells: 3,
    rewardGems: 2,
    rewardXp: 105,
    expiresAt: now + 60 * 60_000,
  }),
  (idx: number, now: number): FishOrderSlot => ({
    id: `ord_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    npcName: 'Nhà Sưu Tầm Ngọc',
    npcEmoji: '🧐',
    title: 'Cá Quý Đảo San Hô',
    desc: 'Giao 2 con cá câu tại Quần Đảo San Hô Hoàng Hôn.',
    req: { count: 2, mapId: 'coral_island' },
    rewardGold: 2200,
    rewardShells: 5,
    rewardGems: 4,
    rewardXp: 160,
    expiresAt: now + 60 * 60_000,
  }),
  (idx: number, now: number): FishOrderSlot => ({
    id: `ord_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    npcName: 'Đèn Lồng Cô Nương',
    npcEmoji: '🏮',
    title: 'Đặc Sản Cổ Trấn Đèn Lồng',
    desc: 'Giao 2 con cá câu tại Cổ Trấn Đèn Lồng cho đêm hội hoa đăng.',
    req: { count: 2, mapId: 'lantern_town' },
    rewardGold: 2600,
    rewardShells: 6,
    rewardGems: 5,
    rewardXp: 185,
    expiresAt: now + 60 * 60_000,
  }),
  (idx: number, now: number): FishOrderSlot => ({
    id: `ord_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    npcName: 'Thủy Thủ Bắc Cực',
    npcEmoji: '❄️',
    title: 'Cá Hiếm Vịnh Cực Quang',
    desc: 'Giao 2 con cá câu tại Vịnh Cực Quang lạnh giá.',
    req: { count: 2, mapId: 'aurora_fjord' },
    rewardGold: 3100,
    rewardShells: 7,
    rewardGems: 6,
    rewardXp: 210,
    expiresAt: now + 60 * 60_000,
  }),
  (idx: number, now: number): FishOrderSlot => ({
    id: `ord_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
    npcName: 'Học Giả Hải Dương',
    npcEmoji: '📜',
    title: 'Mẫu Vật Cá Sử Thi',
    desc: 'Giao 1 con cá Sử Thi (Epic) trở lên cho viện nghiên cứu.',
    req: { count: 1, minRarity: 'epic' },
    rewardGold: 3600,
    rewardShells: 8,
    rewardGems: 8,
    rewardXp: 250,
    expiresAt: now + 60 * 60_000,
  }),
];

export function ensureFishOrders(g: GameState, now: number = Date.now()): FishOrderSlot[] {
  // Khử trùng lặp nếu save cũ có 2 đơn trùng tiêu đề/NPC
  const seenKey = new Set<string>();
  const cur: FishOrderSlot[] = [];
  for (const o of Array.isArray(g.fishOrders) ? g.fishOrders : []) {
    if (!o || o.expiresAt <= now) continue;
    if (seenKey.has(o.title) || seenKey.has(o.npcName)) continue;
    seenKey.add(o.title);
    seenKey.add(o.npcName);
    cur.push(o);
  }
  while (cur.length < 4) {
    const lv = g.player?.level ?? 1;
    // Có ít nhất 5 đơn Hồ Thanh Bình khác nhau ngay từ cấp 1 nên KHÔNG BAO GIỜ bị trùng NPC!
    const maxPool = lv < 3 ? 5 : lv < 6 ? 7 : ORDER_TEMPLATES.length;
    const availIndices: number[] = [];
    for (let i = 0; i < maxPool; i++) {
      const probe = ORDER_TEMPLATES[i](cur.length, now);
      if (!seenKey.has(probe.title) && !seenKey.has(probe.npcName)) {
        availIndices.push(i);
      }
    }
    const pickIdx =
      availIndices.length > 0
        ? availIndices[Math.floor(Math.random() * availIndices.length)]
        : Math.floor(Math.random() * ORDER_TEMPLATES.length);
    const candidate = ORDER_TEMPLATES[pickIdx](cur.length, now);
    seenKey.add(candidate.title);
    seenKey.add(candidate.npcName);
    cur.push(candidate);
  }
  g.fishOrders = cur;
  return cur;
}

export function findMatchingFishForOrder(g: GameState, order: FishOrderSlot): CaughtFish[] {
  const bag = g.fishing?.fishBag ?? [];
  const minRank = order.req.minRarity ? RARITY_ORDER[order.req.minRarity] : 0;
  return bag
    .filter((f) => {
      if (f.locked || f.isSuperRare || f.rarity === 'mythic') return false;
      if (!order.req.requireMutation && f.mutation) return false;
      if (order.req.requireMutation && !f.mutation) return false;
      if (RARITY_ORDER[f.rarity] < minRank) return false;
      if (order.req.minCm && f.cm < order.req.minCm) return false;
      if (order.req.zoneId && f.zoneId !== order.req.zoneId) return false;
      if (order.req.mapId) {
        const z = ZONE_BY_ID[f.zoneId];
        if (z?.mapId !== order.req.mapId) return false;
      }
      if (order.req.speciesId && f.id !== order.req.speciesId) return false;
      return true;
    })
    .sort((a, b) => a.priceGold - b.priceGold);
}

export function fulfillFishOrder(
  g: GameState,
  orderId: string,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const orders = ensureFishOrders(g, now);
  const idx = orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return { ok: false, msg: 'Đơn hàng không còn hiệu lực' };
  const order = orders[idx];
  const matches = findMatchingFishForOrder(g, order);
  if (matches.length < order.req.count) {
    return { ok: false, msg: `Chưa đủ cá chưa khóa theo yêu cầu (${matches.length}/${order.req.count})!` };
  }
  const chosen = matches.slice(0, order.req.count);
  const chosenIds = new Set(chosen.map((c) => c.uuid));
  const fishBaseSum = chosen.reduce((s, f) => s + Math.max(0, f.priceGold || 0), 0);
  // Đảm bảo thưởng Vàng LUÔN hậu hĩnh hơn ít nhất 1.85× tổng giá trị cá nộp!
  const finalGold = Math.max(order.rewardGold, Math.round(fishBaseSum * 1.95));

  g.fishing.fishBag = (g.fishing.fishBag ?? []).filter((f) => !chosenIds.has(f.uuid));
  earnGold(g, finalGold);
  earnShells(g, order.rewardShells);
  if (order.rewardGems > 0) g.gems += order.rewardGems;
  gainXp(g, order.rewardXp);
  g.stats.orders = (g.stats.orders ?? 0) + 1;
  g.fishingStats = {
    ...(g.fishingStats ?? {}),
    ordersDone: (g.fishingStats?.ordersDone ?? 0) + 1,
  };

  orders.splice(idx, 1);
  ensureFishOrders(g, now);

  return {
    ok: true,
    msg: `📋 Giao đơn « ${order.title} » thành công! +🪙${fmt(finalGold)} · +🐚${order.rewardShells}${order.rewardGems ? ` · +💎${order.rewardGems}` : ''} · +${order.rewardXp} XP!`,
  };
}

export function skipFishOrder(g: GameState, orderId: string, now: number = Date.now()): { ok: boolean; msg: string } {
  const orders = ensureFishOrders(g, now);
  const idx = orders.findIndex((o) => o.id === orderId);
  if (idx === -1) return { ok: false, msg: 'Không tìm thấy đơn hàng' };
  orders.splice(idx, 1);
  ensureFishOrders(g, now);
  return { ok: true, msg: '🔄 Đã đổi sang đơn hàng dân làng mới!' };
}

/* ==================== 6. XÔ THÍNH DỤ CÁ (GROUNDBAIT CHUM) ==================== */

export function buyChumBucket(g: GameState, currency: 'gold' | 'shells' = 'gold'): { ok: boolean; msg: string } {
  if (currency === 'shells') {
    const have = Math.floor(Number(g.shells) || 0);
    if (have < CHUM_BUCKET_CONFIG.costShells) {
      return { ok: false, msg: `Không đủ 🐚 Sò Biển (cần 🐚 ${CHUM_BUCKET_CONFIG.costShells})` };
    }
    spendShells(g, CHUM_BUCKET_CONFIG.costShells);
  } else {
    if (g.gold < CHUM_BUCKET_CONFIG.costGold) {
      return { ok: false, msg: `Không đủ Vàng (cần 🪙 ${fmt(CHUM_BUCKET_CONFIG.costGold)})` };
    }
    spendGold(g, CHUM_BUCKET_CONFIG.costGold);
  }
  g.chumBuckets = (g.chumBuckets ?? 0) + 1;
  return { ok: true, msg: `🫧 Đã mua +1 ${CHUM_BUCKET_CONFIG.name} (Hiện có: ${g.chumBuckets})!` };
}

export function consumeChumBucket(g: GameState): { ok: boolean; msg: string } {
  const have = Math.floor(Number(g.chumBuckets) || 0);
  if (have < 1) return { ok: false, msg: 'Bạn chưa có Xô Thính Dụ Cá — mua tại Tiệm Câu Cá hoặc mở Rương Báu!' };
  g.chumBuckets = have - 1;
  return { ok: true, msg: '🫧 Đã rải Xô Thính Dụ Cá — Điểm Sủi Bọt Cá Hiếm bùng nổ ngay trước mặt nước (3 phút)!' };
}

/* ==================== 7. RƯƠNG BÁU TRONG LÚC KÉO CÁ (STARDEW TREASURE CHEST) ==================== */

export interface MidReelTreasureLoot {
  gold: number;
  shells: number;
  gems: number;
  relics: number;
  chum: number;
  baitId?: string;
  baitQty?: number;
  bottle?: OceanBottleDef;
  summary: string;
}

/** Trao thưởng khi người chơi câu trúng 🧰 Rương Báu ngay trong minigame kéo cá! */
export function grantMidReelTreasure(g: GameState, zoneId: number, now: number = Date.now()): MidReelTreasureLoot {
  const gold = 280 + Math.floor(Math.random() * 480) + zoneId * 35;
  const shells = 1 + Math.floor(Math.random() * 3);
  const gems = Math.random() < 0.35 ? 2 + Math.floor(Math.random() * 4) : 0;
  const relics = Math.random() < 0.25 ? 1 : 0;
  const chum = Math.random() < 0.2 ? 1 : 0;
  let baitId: string | undefined;
  let baitQty: number | undefined;
  if (Math.random() < 0.45) {
    baitId = zoneId >= 11 ? 'bait_glow' : zoneId >= 7 ? 'bait_squid' : 'bait_shrimp';
    baitQty = 3;
    addItem(g, baitId, baitQty);
  }

  earnGold(g, gold);
  earnShells(g, shells);
  if (gems > 0) g.gems += gems;
  if (relics > 0) g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + relics;
  if (chum > 0) g.chumBuckets = (g.chumBuckets ?? 0) + chum;

  g.fishingStats = {
    ...(g.fishingStats ?? {}),
    treasureChests: (g.fishingStats?.treasureChests ?? 0) + 1,
  };

  const btl = rollBottleDiscovery(g, zoneId, 0.32, now);

  const parts = [`+🪙${fmt(gold)}`, `+🐚${shells}`];
  if (gems > 0) parts.push(`+💎${gems}`);
  if (relics > 0) parts.push(`+🔮${relics} Cổ Vật`);
  if (chum > 0) parts.push(`+🫧${chum} Xô Thính`);
  if (baitQty) parts.push(`+🪱×${baitQty} Mồi Xịn`);
  if (btl) parts.push(`+🍾 Chai Thư "${btl.bottle.title}"`);

  return {
    gold,
    shells,
    gems,
    relics,
    chum,
    baitId,
    baitQty,
    bottle: btl?.bottle,
    summary: `🧰 Rương Báu Dưới Nước: ${parts.join(' · ')}!`,
  };
}

/* ==================== 8. VƯƠNG MIỆN KÍCH THƯỚC (KING / MINI CROWN) ==================== */

export function computeFishCrown(fishId: string, cm: number): 'king' | 'mini' | undefined {
  const def = FISH_BY_ID[fishId];
  if (!def || def.cm[1] <= def.cm[0]) return undefined;
  const pct = (cm - def.cm[0]) / (def.cm[1] - def.cm[0]);
  if (pct >= 0.92) return 'king';
  if (pct <= 0.08) return 'mini';
  return undefined;
}

export function recordFishCrown(g: GameState, fishId: string, crown?: 'king' | 'mini'): boolean {
  if (!crown) return false;
  if (!g.fishCrowns) g.fishCrowns = {};
  const entry = (g.fishCrowns[fishId] ??= {});
  if (crown === 'king' && !entry.king) {
    entry.king = true;
    return true;
  }
  if (crown === 'mini' && !entry.mini) {
    entry.mini = true;
    return true;
  }
  return false;
}

/** Khóa nhanh toàn bộ cá Hiếm+ / Đột Biến / Vương Miện chưa khóa */
export function lockValuableFish(g: GameState): { count: number; msg: string } {
  const bag = g.fishing?.fishBag ?? [];
  let count = 0;
  for (const f of bag) {
    if (!f.locked && (f.rarity !== 'common' || f.mutation || f.crown === 'king' || f.isSuperRare)) {
      f.locked = true;
      count++;
    }
  }
  if (count === 0) return { count: 0, msg: 'Tất cả cá quý, đột biến và Vương Miện đều đã được khóa bảo vệ!' };
  return { count, msg: `🔒 Đã khóa bảo vệ ${count} con cá quý / đột biến / Vương Miện!` };
}

/** Tính Điểm Sự Nghiệp & Hạng Ngư Thủ (8 bậc kiểu Webfishing) từ loài đã mở, tổng cá, vương miện, chai thư & kho báu */
export function getAnglerCareerRank(g: GameState): {
  score: number;
  current: AnglerRankDef;
  next: AnglerRankDef | null;
  progressPct: number;
  crownsTotal: number;
} {
  const speciesCount = Object.keys(g.fishing?.best ?? {}).length;
  const totalFish = g.stats?.fish ?? 0;
  const bottles = (g.discoveredBottles ?? []).length;
  const treasures = g.treasureMapsFound ?? 0;
  const orders = g.fishingStats?.ordersDone ?? 0;
  const dishes = g.fishingStats?.dishesCooked ?? 0;
  let crownsTotal = 0;
  for (const c of Object.values(g.fishCrowns ?? {})) {
    if (c.king) crownsTotal++;
    if (c.mini) crownsTotal++;
  }
  const score =
    speciesCount * 22 +
    totalFish * 4 +
    crownsTotal * 45 +
    bottles * 60 +
    treasures * 85 +
    orders * 35 +
    dishes * 20;

  let cur = ANGLER_RANKS[0];
  let next: AnglerRankDef | null = ANGLER_RANKS[1] ?? null;
  for (let i = 0; i < ANGLER_RANKS.length; i++) {
    if (score >= ANGLER_RANKS[i].minScore) {
      cur = ANGLER_RANKS[i];
      next = ANGLER_RANKS[i + 1] ?? null;
    }
  }
  const progressPct = next
    ? Math.max(0, Math.min(100, Math.round(((score - cur.minScore) / Math.max(1, next.minScore - cur.minScore)) * 100)))
    : 100;
  return { score, current: cur, next, progressPct, crownsTotal };
}

/* ==================== 9. LÒ RÈN CẦN CÂU CỔ ĐẠI (ROD CRAFTING) ==================== */

export function craftWorldRod(g: GameState, rodId: string): { ok: boolean; msg: string } {
  const rec = CRAFTABLE_ROD_RECIPES.find((r) => r.rodId === rodId);
  const rod = ROD_BY_ID[rodId];
  if (!rec || !rod) return { ok: false, msg: 'Bản vẽ cần câu không tồn tại!' };
  if (g.fishingGear.rods.includes(rodId)) {
    return { ok: false, msg: `Bạn đã sở hữu vĩnh viễn ${rod.name} rồi!` };
  }
  const mastery = getWorldMasteryProgress(g).find((w) => w.mapId === rec.worldId);
  if ((mastery?.pct ?? 0) < rec.minMasteryPct) {
    return { ok: false, msg: `Cần đạt ${rec.minMasteryPct}% Thông Thạo ${mapLabel(rec.worldId)} (hiện ${mastery?.pct ?? 0}%)!` };
  }
  if ((g.salvageParts ?? 0) < rec.costSalvage) {
    return { ok: false, msg: `Thiếu ⚙️ Mảnh Trục Vớt (cần ${rec.costSalvage}, có ${g.salvageParts ?? 0}) — chơi Trục Vớt Tàu Đắm để kiếm!` };
  }
  if ((g.shells ?? 0) < rec.costShells) {
    return { ok: false, msg: `Thiếu 🐚 Sò Biển (cần ${rec.costShells}, có ${g.shells ?? 0})!` };
  }
  if ((g.enchantRelics ?? 0) < rec.costRelics) {
    return { ok: false, msg: `Thiếu 🔮 Cổ Vật Phù Phép (cần ${rec.costRelics}, có ${g.enchantRelics ?? 0})!` };
  }
  if ((rec.costCosmicRelics ?? 0) > 0 && (g.cosmicRelics ?? 0) < (rec.costCosmicRelics ?? 0)) {
    return { ok: false, msg: `Thiếu 🌌 Cổ Vật Vũ Trụ (cần ${rec.costCosmicRelics}, có ${g.cosmicRelics ?? 0})!` };
  }
  if ((rec.costBossScales ?? 0) > 0 && (g.bossScales ?? 0) < (rec.costBossScales ?? 0)) {
    return { ok: false, msg: `Thiếu 🐉 Vảy Thủy Quái (cần ${rec.costBossScales}, có ${g.bossScales ?? 0}) — chinh phục Đấu Trường Thủy Quái!` };
  }
  if (g.gold < rec.costGold) {
    return { ok: false, msg: `Thiếu Vàng (cần 🪙 ${fmt(rec.costGold)})!` };
  }

  // Trừ nguyên liệu & trao cần vĩnh viễn + trang bị ngay!
  spendGold(g, rec.costGold);
  spendShells(g, rec.costShells);
  g.salvageParts = Math.max(0, (g.salvageParts ?? 0) - rec.costSalvage);
  g.enchantRelics = Math.max(0, (g.enchantRelics ?? 0) - rec.costRelics);
  if (rec.costCosmicRelics) g.cosmicRelics = Math.max(0, (g.cosmicRelics ?? 0) - rec.costCosmicRelics);
  if (rec.costBossScales) g.bossScales = Math.max(0, (g.bossScales ?? 0) - rec.costBossScales);

  g.fishingGear.rods.push(rodId);
  g.fishingGear.rod = rodId;
  if (g.itemExpiry) delete g.itemExpiry[rodId];
  addToHotbar(g, rodId, true);
  if (!g.craftedRods) g.craftedRods = [];
  if (!g.craftedRods.includes(rodId)) g.craftedRods.push(rodId);

  return {
    ok: true,
    msg: `⚒️ RÈN THÀNH CÔNG TUYỆT PHẨM VĨNH VIỄN ${rod.emoji} ${rod.name} [${rod.rarity}]! Đã tự động trang bị!`,
  };
}

/* ==================== 10. TRỤC VỚT TÀU ĐẮM KIỂU DREDGE & LƯỚI KÉO THUYỀN ==================== */

export interface DredgeSalvageLoot {
  salvageParts: number;
  gold: number;
  shells: number;
  gems: number;
  relics: number;
  bossToken: number;
  bottle?: OceanBottleDef;
  msg: string;
}

export function grantDredgeSalvageLoot(
  g: GameState,
  orbsCollected: number,
  perfectRun: boolean,
  zoneId = 1,
  now: number = Date.now(),
): DredgeSalvageLoot {
  const bonus = Math.max(0, orbsCollected);
  const salvageParts = 2 + Math.floor(bonus * 0.6) + (perfectRun ? 2 : 0);
  const gold = 420 + bonus * 160 + (perfectRun ? 450 : 0);
  const shells = 1 + Math.floor(bonus / 2) + (perfectRun ? 2 : 0);
  const gems = perfectRun || Math.random() < 0.35 ? 2 + Math.floor(Math.random() * 4) : 0;
  const relics = perfectRun || Math.random() < 0.28 ? 1 : 0;
  const bossToken = Math.random() < (perfectRun ? 0.35 : 0.14) ? 1 : 0;

  earnGold(g, gold);
  earnShells(g, shells);
  g.salvageParts = (g.salvageParts ?? 0) + salvageParts;
  if (gems > 0) g.gems += gems;
  if (relics > 0) g.enchantRelics = (g.enchantRelics ?? 0) + relics;
  if (bossToken > 0) g.bossTokens = (g.bossTokens ?? 0) + bossToken;
  g.dredgeWins = (g.dredgeWins ?? 0) + 1;
  gainXp(g, 85 + bonus * 18);

  const btl = rollBottleDiscovery(g, zoneId, perfectRun ? 0.55 : 0.32, now);

  const parts = [`+⚙️${salvageParts} Mảnh Trục Vớt`, `+🪙${fmt(gold)}`, `+🐚${shells}`];
  if (gems > 0) parts.push(`+💎${gems}`);
  if (relics > 0) parts.push(`+🔮${relics}`);
  if (bossToken > 0) parts.push(`+🗿1 Lệnh Thủy Quái`);
  if (btl) parts.push(`+🍾 Chai Thư "${btl.bottle.title}"`);

  return {
    salvageParts,
    gold,
    shells,
    gems,
    relics,
    bossToken,
    bottle: btl?.bottle,
    msg: `⚓ Trục Vớt Tàu Đắm${perfectRun ? ' HOÀN HẢO' : ''}: ${parts.join(' · ')}!`,
  };
}

/** Lưới Kéo Đuôi Thuyền thụ động khi người chơi lái thuyền trên nước (Dredge Trawl Net!) */
export function collectBoatTrawlScoop(
  g: GameState,
  zoneId = 1,
  now: number = Date.now(),
): { gold: number; shells: number; salvage: number; relic: number; bottle?: OceanBottleDef; text: string } {
  const lv = getBoatUpgrades(g).trawlNet;
  const mult = lv >= 3 ? 2 : lv === 2 ? 1.4 : 1;
  const gold = Math.round((85 + Math.floor(Math.random() * 110)) * mult);
  const shells = Math.random() < 0.45 + lv * 0.15 ? (lv >= 3 ? 2 : 1) : 0;
  const salvage = Math.random() < 0.35 + lv * 0.15 ? 1 : 0;
  const relic = lv >= 3 && Math.random() < 0.12 ? 1 : 0;

  earnGold(g, gold);
  if (shells > 0) earnShells(g, shells);
  if (salvage > 0) g.salvageParts = (g.salvageParts ?? 0) + salvage;
  if (relic > 0) g.enchantRelics = (g.enchantRelics ?? 0) + relic;
  const btl = rollBottleDiscovery(g, zoneId, 0.08 + lv * 0.04, now);

  const items = [`+${gold}🪙`];
  if (shells > 0) items.push(`+${shells}🐚`);
  if (salvage > 0) items.push(`+${salvage}⚙️`);
  if (relic > 0) items.push(`+1🔮`);
  if (btl) items.push(`+🍾`);
  return { gold, shells, salvage, relic, bottle: btl?.bottle, text: `🕸️ Lưới kéo: ${items.join(' ')}` };
}

/* ==================== 11. ĐẤU TRƯỜNG SĂN THỦY QUÁI (APEX LEVIATHAN BOSS HUNT) ==================== */

export function buyBossSummonToken(g: GameState, currency: 'gold' | 'shells' = 'gold'): { ok: boolean; msg: string } {
  if (currency === 'shells') {
    if ((g.shells ?? 0) < BOSS_TOKEN_COST.shells) {
      return { ok: false, msg: `Không đủ 🐚 Sò Biển (cần ${BOSS_TOKEN_COST.shells})` };
    }
    spendShells(g, BOSS_TOKEN_COST.shells);
  } else {
    if (g.gold < BOSS_TOKEN_COST.gold) {
      return { ok: false, msg: `Không đủ Vàng (cần 🪙 ${fmt(BOSS_TOKEN_COST.gold)})` };
    }
    spendGold(g, BOSS_TOKEN_COST.gold);
  }
  g.bossTokens = (g.bossTokens ?? 0) + 1;
  return { ok: true, msg: `🗿 Đã mua +1 Lệnh Triệu Hồi Thủy Quái (Đang có: ×${g.bossTokens})!` };
}

export function canEnterBossHuntFree(now: number = Date.now()): boolean {
  return getApexVortexStatus(now).active;
}

export function consumeBossHuntEntry(g: GameState, now: number = Date.now()): { ok: boolean; free: boolean; msg: string } {
  if (canEnterBossHuntFree(now)) {
    return { ok: true, free: true, msg: '🐋 Xoáy Thủy Quái đang mở — vào chiến đấu MIỄN PHÍ!' };
  }
  if ((g.bossTokens ?? 0) < 1) {
    return { ok: false, free: false, msg: 'Cần chờ 🐋 Xoáy Thủy Quái (mỗi 15 phút) hoặc dùng 1 🗿 Lệnh Triệu Hồi Thủy Quái!' };
  }
  g.bossTokens = (g.bossTokens ?? 1) - 1;
  return { ok: true, free: false, msg: '🗿 Đã kích hoạt Lệnh Triệu Hồi — Thủy Quái trỗi dậy!' };
}

export function grantBossHuntVictory(
  g: GameState,
  boss: LeviathanBossDef,
  perfectStrikes: number,
  now: number = Date.now(),
): {
  gold: number;
  shells: number;
  gems: number;
  scales: number;
  salvage: number;
  cosmicRelic: boolean;
  msg: string;
} {
  const perfMult = 1 + Math.min(0.45, perfectStrikes * 0.06);
  const gold = Math.round(boss.rewardGold * perfMult);
  const shells = boss.rewardShells;
  const gems = boss.rewardGems;
  const scales = boss.rewardScales;
  const salvage = boss.rewardSalvage;
  const cosmicRelic = boss.id === 'boss_nebula_leviathan' || Math.random() < 0.38;

  earnGold(g, gold);
  earnShells(g, shells);
  g.gems += gems;
  g.bossScales = (g.bossScales ?? 0) + scales;
  g.salvageParts = (g.salvageParts ?? 0) + salvage;
  if (cosmicRelic) g.cosmicRelics = (g.cosmicRelics ?? 0) + 1;
  else g.enchantRelics = (g.enchantRelics ?? 0) + 1;
  g.bossHuntWins = (g.bossHuntWins ?? 0) + 1;
  gainXp(g, Math.round(280 * perfMult));

  // Thưởng luôn 1 Chai Thư ngẫu nhiên nếu chưa đủ bộ
  rollBottleDiscovery(g, 1, 0.5, now);

  const msg = `🏆 HẠ GỤC ${boss.emoji} ${boss.name.toUpperCase()}! +🪙${fmt(gold)} · +🐚${shells} · +💎${gems} · +🐉${scales} Vảy · +⚙️${salvage} Mảnh · +${cosmicRelic ? '🌌1 Cổ Vật Vũ Trụ' : '🔮1 Cổ Vật'}!`;
  return { gold, shells, gems, scales, salvage, cosmicRelic, msg };
}

/** Chơi nốt nhạc trên Đàn Kalimba Ven Hồ (tặng buff May Mắn Hoà Âm nhẹ 10 phút) */
export function applyKalimbaHarmonyBuff(g: GameState, now: number = Date.now()) {
  if (!g.buffs) g.buffs = {};
  const cur = g.buffs.luck;
  const left = cur && cur.until > now ? cur.until - now : 0;
  g.buffs.luck = {
    value: Math.max(0.12, cur && left > 0 ? cur.value : 0),
    until: Math.max(cur?.until ?? 0, now + 10 * 60_000),
  };
}

/** Giữ tương thích import `fail` nếu cần mở rộng */
export const _assertNonEmpty = (cond: boolean, msg: string) => {
  if (!cond) fail(msg);
};
