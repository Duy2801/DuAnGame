import { getActiveDailyEventBuff, getTodayDailyEvent } from '../config/dailyEvents';
import { BAIT_BY_ID, COSMETIC_BY_ID, ROD_BY_ID, fitsGender } from '../config/shops';
import { aggregateRodEnchantLines, migrateLegacyEnchantToLines } from '../config/enchants';
import { ROD_MATERIAL_BY_ID, type RodMaterialId } from '../config/rodUpgrade';
import {
  EVENT_ZONE_TELEPORT,
  MAP_DISPLAY_NAME,
  TIMED_MAPS_CONFIG,
  WARP_PASS_DURATION_MS,
  formatEventCountdown,
  getActiveLakeEvent,
  getGoldenTideStatus,
  getTimedMapStatus,
} from '../config/events';
import { FISHING_ZONES, ZONE_BY_ID } from '../config/fishingZones';
import {
  DUEL_NPC_MASTERS,
  EVENT_PASS_TIERS,
  EVENT_SHOP_BY_ID,
  GOLDEN_SPOT_DURATION_MS,
  SEA_BOSS_BY_ID,
  getActiveDuelModifier,
  getActiveSeaBossSchedule,
  getDriftingSalvageWave,
  getSeaBossPhase,
  getSeaBossRank,
  type BossBonusDropEntry,
  type BossLootTableDef,
  type BossRareItemEntry,
  type EventRewardBundle,
} from '../config/phase7Events';
import { PET_EVO_TIER1_LV, PET_EVO_TIER2_LV, PET_MAX_LEVEL } from '../config/phase8Features';
import type {
  CosmeticSlot,
  DuelOpponentSpec,
  DuelStatsState,
  EventPassState,
  FishingMapId,
  GameState,
  GoldenSpotBuffState,
  PlayableChibiId,
  WorldSeaBossState,
} from '../types';
import { dayKey, fmt, hashStr, mulberry32 } from '../utils';
import { addItem, earnGold, earnShells, giveReward, track } from './core';
import { addToHotbar } from './hotbar';
import { checkHardcoreTitles, grantTitle } from './titles';
import { TITLE_BY_ID } from '../config/titles';

// ============================================================================
// 🎫 1. VÉ SỰ KIỆN MÙA (EVENT PASS 10 MỐC) & SHOP XU SỰ KIỆN
// ============================================================================

export function currentEventSeasonKey(now: number = Date.now()): string {
  const d = new Date(Number.isFinite(now) ? now : Date.now());
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function ensureEventPassState(g: GameState, now: number = Date.now()): EventPassState {
  const seasonKey = currentEventSeasonKey(now);
  if (!g.eventPass || typeof g.eventPass !== 'object') {
    g.eventPass = { seasonKey, points: 0, tokens: 0, claimedTiers: [], shopBought: {} };
    return g.eventPass;
  }
  if (g.eventPass.seasonKey !== seasonKey) {
    // Chuyển mùa mới: giữ lại Xu Sự Kiện (`tokens`) cho người chơi, làm mới điểm mốc Vé Mùa!
    g.eventPass = {
      seasonKey,
      points: 0,
      tokens: Math.max(0, Math.floor(Number(g.eventPass.tokens) || 0)),
      claimedTiers: [],
      shopBought: {},
    };
    return g.eventPass;
  }
  if (!Array.isArray(g.eventPass.claimedTiers)) g.eventPass.claimedTiers = [];
  if (!g.eventPass.shopBought || typeof g.eventPass.shopBought !== 'object') g.eventPass.shopBought = {};
  g.eventPass.points = Math.max(0, Math.floor(Number(g.eventPass.points) || 0));
  g.eventPass.tokens = Math.max(0, Math.floor(Number(g.eventPass.tokens) || 0));
  return g.eventPass;
}

function applyEventRewardBundle(g: GameState, bundle: EventRewardBundle, now: number): string[] {
  const parts: string[] = [];
  if (bundle.gold && bundle.gold > 0) {
    earnGold(g, bundle.gold);
    parts.push(`+${fmt(bundle.gold)}🪙`);
  }
  if (bundle.gems && bundle.gems > 0) {
    g.gems = Math.max(0, Math.floor(Number(g.gems) || 0)) + bundle.gems;
    parts.push(`+${fmt(bundle.gems)}💎`);
  }
  if (bundle.shells && bundle.shells > 0) {
    earnShells(g, bundle.shells);
    parts.push(`+${bundle.shells}🐚`);
  }
  if (bundle.tokens && bundle.tokens > 0) {
    const ep = ensureEventPassState(g, now);
    ep.tokens += bundle.tokens;
    parts.push(`+${bundle.tokens}🎫`);
  }
  if (bundle.enchantRelics && bundle.enchantRelics > 0) {
    g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + bundle.enchantRelics;
    parts.push(`+${bundle.enchantRelics}🔮`);
  }
  if (bundle.cosmicRelics && bundle.cosmicRelics > 0) {
    g.cosmicRelics = Math.max(0, Math.floor(Number(g.cosmicRelics) || 0)) + bundle.cosmicRelics;
    parts.push(`+${bundle.cosmicRelics}🌌`);
  }
  if (bundle.chumBuckets && bundle.chumBuckets > 0) {
    g.chumBuckets = Math.max(0, Math.floor(Number(g.chumBuckets) || 0)) + bundle.chumBuckets;
    parts.push(`+${bundle.chumBuckets}🫧`);
  }
  if (bundle.bossScales && bundle.bossScales > 0) {
    g.bossScales = Math.max(0, Math.floor(Number(g.bossScales) || 0)) + bundle.bossScales;
    parts.push(`+${bundle.bossScales}🐉 Vảy`);
  }
  if (bundle.salvageParts && bundle.salvageParts > 0) {
    g.salvageParts = Math.max(0, Math.floor(Number(g.salvageParts) || 0)) + bundle.salvageParts;
    parts.push(`+${bundle.salvageParts}⚙️ Mảnh`);
  }
  if (bundle.items) {
    for (const [id, qty] of Object.entries(bundle.items)) {
      if (qty > 0) {
        addItem(g, id, qty);
        parts.push(`+${qty} mồi`);
      }
    }
  }
  if (bundle.totemId && (bundle.totemQty ?? 1) > 0) {
    // Tương thích cũ: quy đổi thưởng Vật Tổ cũ sang Cổ Vật Phù Phép
    const q = Math.max(1, bundle.totemQty ?? 1) * 2;
    g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + q;
    parts.push(`+${q}🔮 Cổ Vật`);
  }
  if (bundle.warpMapId) {
    if (!g.mapPasses) g.mapPasses = {};
    const cur = g.mapPasses[bundle.warpMapId] ?? 0;
    g.mapPasses[bundle.warpMapId] = Math.max(now, cur) + WARP_PASS_DURATION_MS;
    const cfg = TIMED_MAPS_CONFIG[bundle.warpMapId];
    parts.push(`🎟️ Vé ${cfg.shortName} (15p)`);
  }
  if (bundle.cosmeticId && COSMETIC_BY_ID[bundle.cosmeticId]) {
    const c = COSMETIC_BY_ID[bundle.cosmeticId];
    if (!g.cosmetics.owned.includes(c.id)) {
      g.cosmetics.owned.push(c.id);
      if (g.itemExpiry?.[c.id]) delete g.itemExpiry[c.id];
      parts.push(`${c.emoji} ${c.name}`);
    } else {
      g.gems = Math.max(0, Math.floor(Number(g.gems) || 0)) + 150;
      parts.push(`+150💎 (quy đổi ${c.name})`);
    }
  }
  if (bundle.titleId) {
    grantTitle(g, bundle.titleId);
    parts.push(`🏷️ Danh hiệu mới`);
  }
  return parts;
}

/** Cộng điểm & xu Vé Sự Kiện từ mọi hoạt động sự kiện (Boss, 1v1, Kho Báu, Derby, Frenzy, Timed Map) */
export function grantEventProgress(
  g: GameState,
  points: number,
  tokens: number,
  now: number = Date.now(),
): { points: number; tokens: number; newlyReadyTiers: number[] } {
  const ep = ensureEventPassState(g, now);
  const prevPts = ep.points;
  const dailyEvBonus = 1 + (getActiveDailyEventBuff(now).eventProgressBonus ?? 0);
  const addPts = Math.max(0, Math.floor(points * dailyEvBonus));
  const addTok = Math.max(0, Math.floor(tokens));
  ep.points += addPts;
  ep.tokens += addTok;

  const newlyReadyTiers: number[] = [];
  for (const t of EVENT_PASS_TIERS) {
    if (prevPts < t.pointsReq && ep.points >= t.pointsReq && !ep.claimedTiers.includes(t.tier)) {
      newlyReadyTiers.push(t.tier);
    }
  }
  return { points: ep.points, tokens: ep.tokens, newlyReadyTiers };
}

/** Nhận quà 1 mốc của Vé Sự Kiện (tierIndex: 0..9) */
export function claimEventPassTier(
  g: GameState,
  tierIndex: number,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const ep = ensureEventPassState(g, now);
  const def = EVENT_PASS_TIERS.find((t) => t.tier === tierIndex);
  if (!def) return { ok: false, msg: 'Mốc Vé Sự Kiện không hợp lệ!' };
  if (ep.claimedTiers.includes(def.tier)) {
    return { ok: false, msg: `Bạn đã nhận mốc ${def.tier + 1} (${def.name}) rồi!` };
  }
  if (ep.points < def.pointsReq) {
    return { ok: false, msg: `Cần ${fmt(def.pointsReq)} điểm sự kiện (hiện có ${fmt(ep.points)}đ)` };
  }
  ep.claimedTiers.push(def.tier);
  const parts = applyEventRewardBundle(g, def.reward, now);
  return { ok: true, msg: `🎫 Đã nhận Mốc ${def.tier + 1} · ${def.emoji} ${def.name}: ${parts.join(' · ')}!` };
}

/** Nhận nhanh toàn bộ các mốc Vé Sự Kiện đã đủ điểm nhưng chưa nhận */
export function claimAllReadyEventPassTiers(
  g: GameState,
  now: number = Date.now(),
): { ok: boolean; count: number; msg: string } {
  const ep = ensureEventPassState(g, now);
  const ready = EVENT_PASS_TIERS.filter((t) => ep.points >= t.pointsReq && !ep.claimedTiers.includes(t.tier));
  if (ready.length === 0) return { ok: false, count: 0, msg: 'Chưa có mốc Vé Sự Kiện nào sẵn sàng nhận!' };
  const allParts: string[] = [];
  for (const def of ready) {
    ep.claimedTiers.push(def.tier);
    const parts = applyEventRewardBundle(g, def.reward, now);
    allParts.push(...parts);
  }
  return {
    ok: true,
    count: ready.length,
    msg: `🎁 Đã nhận nhanh ${ready.length} mốc Vé Sự Kiện: ${allParts.slice(0, 6).join(' · ')}${allParts.length > 6 ? '…' : ''}!`,
  };
}

/** Mua vật phẩm trong Shop Xu Sự Kiện */
export function buyEventShopItem(
  g: GameState,
  itemId: string,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const ep = ensureEventPassState(g, now);
  const item = EVENT_SHOP_BY_ID[itemId];
  if (!item) return { ok: false, msg: 'Vật phẩm sự kiện không tồn tại!' };
  const bought = ep.shopBought[item.id] ?? 0;
  if (item.maxBuys !== null && bought >= item.maxBuys) {
    return { ok: false, msg: `Đã hết lượt đổi ${item.name} trong mùa này!` };
  }
  if (ep.tokens < item.costTokens) {
    return { ok: false, msg: `Cần ${item.costTokens} 🎫 Xu Sự Kiện (hiện có ${ep.tokens}🎫)` };
  }
  ep.tokens -= item.costTokens;
  ep.shopBought[item.id] = bought + 1;
  const parts = applyEventRewardBundle(g, item.reward, now);
  return { ok: true, msg: `🛍️ Đổi thành công ${item.emoji} ${item.name}: ${parts.join(' · ')}!` };
}

// ============================================================================
// 🐉 2. SĂN THỦY QUÁI ĐẠI DƯƠNG (WORLD SEA BOSS RAID)
// ============================================================================

export function ensureSeaBossState(g: GameState, now: number = Date.now()): WorldSeaBossState {
  const sched = getActiveSeaBossSchedule(now);
  if (!g.seaBoss || g.seaBoss.cycleId !== sched.cycleId || g.seaBoss.bossId !== sched.boss.id) {
    g.seaBoss = {
      cycleId: sched.cycleId,
      bossId: sched.boss.id,
      hp: sched.boss.maxHp,
      maxHp: sched.boss.maxHp,
      myDamage: 0,
      hits: 0,
      claimedMilestones: [],
      defeated: false,
      defeatClaimed: false,
    };
  }
  if (!Array.isArray(g.seaBoss.claimedMilestones)) g.seaBoss.claimedMilestones = [];
  return g.seaBoss;
}

function normalizeRarityKey(r: string | undefined): 'N' | 'R' | 'SR' | 'SSR' | 'UR' | 'MYTHIC' {
  const k = String(r ?? 'common').toLowerCase();
  if (k === 'mythic') return 'MYTHIC';
  if (k === 'ur') return 'UR';
  if (k === 'legendary' || k === 'ssr') return 'SSR';
  if (k === 'epic' || k === 'sr') return 'SR';
  if (k === 'rare' || k === 'r' || k === 'uncommon') return 'R';
  return 'N';
}

export interface SeaBossDamageInput {
  rarity: string;
  sizeCm?: number;
  perfectHook?: boolean;
  comboStreak?: number;
  mutationId?: string | null;
  zoneId?: number;
  seaBossId?: string;
  baitId?: string | null;
}

export interface SeaBossDamageResult {
  hit: boolean;
  bossId: string;
  bossName: string;
  damage: number;
  crit: boolean;
  weaknessHit: boolean;
  phase: 1 | 2 | 3;
  phaseLabel: string;
  bossHp: number;
  bossMaxHp: number;
  myDamage: number;
  defeated: boolean;
  justDefeated: boolean;
  newlyUnlockedMilestones: number[];
  eventPointsEarned: number;
  tokensEarned: number;
  bonusDrops: BossBonusDropEntry[];
}

function pickWeightedBossItem(items: BossRareItemEntry[]): BossRareItemEntry | null {
  if (!items.length) return null;
  const total = items.reduce((s, it) => s + Math.max(1, it.weight), 0);
  let r = Math.random() * total;
  for (const it of items) {
    r -= Math.max(1, it.weight);
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

function grantBossRareItem(g: GameState, entry: BossRareItemEntry): BossBonusDropEntry {
  if (entry.kind === 'material') {
    const matId = entry.id as RodMaterialId;
    const def = ROD_MATERIAL_BY_ID[matId];
    giveReward(g, { rodMaterials: { [matId]: entry.qty } });
    return {
      kind: 'material',
      id: entry.id,
      name: def?.name ?? entry.label,
      emoji: def?.emoji ?? entry.emoji,
      rarity: def?.rarity ?? entry.rarity,
      qty: entry.qty,
    };
  }
  if (entry.kind === 'enchant_relic') {
    g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + entry.qty;
    return {
      kind: 'enchant_relic',
      id: entry.id,
      name: entry.label,
      emoji: entry.emoji,
      rarity: entry.rarity,
      qty: entry.qty,
    };
  }
  if (entry.kind === 'cosmic_relic') {
    g.cosmicRelics = Math.max(0, Math.floor(Number(g.cosmicRelics) || 0)) + entry.qty;
    return {
      kind: 'cosmic_relic',
      id: entry.id,
      name: entry.label,
      emoji: entry.emoji,
      rarity: entry.rarity,
      qty: entry.qty,
    };
  }
  if (entry.kind === 'chum') {
    g.chumBuckets = Math.max(0, Math.floor(Number(g.chumBuckets) || 0)) + entry.qty;
    return {
      kind: 'chum',
      id: entry.id,
      name: entry.label,
      emoji: entry.emoji,
      rarity: entry.rarity,
      qty: entry.qty,
    };
  }
  if (entry.kind === 'totem') {
    const q = Math.max(1, entry.qty) * 2;
    g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + q;
    return {
      kind: 'enchant_relic',
      id: 'enchant_relic',
      name: 'Cổ Vật Phù Phép',
      emoji: '🔮',
      rarity: entry.rarity,
      qty: q,
    };
  }
  // bait
  addItem(g, entry.id, entry.qty);
  const bDef = BAIT_BY_ID[entry.id];
  return {
    kind: 'bait',
    id: entry.id,
    name: bDef?.name ?? entry.label,
    emoji: bDef?.emoji ?? entry.emoji,
    rarity: entry.rarity,
    qty: entry.qty,
  };
}

function grantBossRareRod(g: GameState, rodPool: string[]): BossBonusDropEntry | null {
  const validIds = rodPool.filter((id) => Boolean(ROD_BY_ID[id]));
  if (!validIds.length) return null;
  const owned = new Set(g.fishingGear?.rods ?? []);
  const unowned = validIds.filter((id) => !owned.has(id));
  const pool = unowned.length > 0 ? unowned : validIds;
  const chosenId = pool[Math.floor(Math.random() * pool.length)];
  const rod = ROD_BY_ID[chosenId];
  if (!rod) return null;

  const isNew = !owned.has(chosenId);
  if (isNew) {
    giveReward(g, { rod: chosenId });
    addToHotbar(g, chosenId, false);
    return {
      kind: 'rod',
      id: rod.id,
      name: rod.name,
      emoji: rod.emoji,
      rarity: rod.rarity,
      qty: 1,
      isNew: true,
    };
  }
  // Đã sở hữu vĩnh viễn: quy đổi hậu hĩnh sang Kim Cương + 1 Cổ Vật Phù Phép
  const dupGems = rod.rarity === 'MYTHIC' ? 650 : rod.rarity === 'UR' ? 380 : rod.rarity === 'SSR' ? 220 : 120;
  g.gems = Math.max(0, Math.floor(Number(g.gems) || 0)) + dupGems;
  g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + 1;
  return {
    kind: 'rod',
    id: rod.id,
    name: rod.name,
    emoji: rod.emoji,
    rarity: rod.rarity,
    qty: 1,
    isNew: false,
    convertedText: `Đã sở hữu → +${fmt(dupGems)}💎 & +1🔮`,
  };
}

function grantBossRareCosmetic(g: GameState, cosmeticPool: string[]): BossBonusDropEntry | null {
  const validIds = cosmeticPool.filter((id) => {
    const c = COSMETIC_BY_ID[id];
    return Boolean(c && fitsGender(c.id, g.profile?.gender ?? 'f'));
  });
  if (!validIds.length) return null;
  const owned = new Set(g.cosmetics?.owned ?? []);
  const unowned = validIds.filter((id) => !owned.has(id));
  const pool = unowned.length > 0 ? unowned : validIds;
  const chosenId = pool[Math.floor(Math.random() * pool.length)];
  const c = COSMETIC_BY_ID[chosenId];
  if (!c) return null;

  const isNew = !owned.has(chosenId);
  if (isNew) {
    g.cosmetics.owned.push(chosenId);
    if (g.itemExpiry?.[chosenId]) delete g.itemExpiry[chosenId];
    return {
      kind: 'cosmetic',
      id: c.id,
      name: c.name,
      emoji: c.emoji,
      rarity: c.rarity,
      qty: 1,
      isNew: true,
    };
  }
  const dupGems = c.rarity === 'MYTHIC' ? 320 : c.rarity === 'UR' ? 220 : c.rarity === 'SSR' ? 140 : 90;
  g.gems = Math.max(0, Math.floor(Number(g.gems) || 0)) + dupGems;
  return {
    kind: 'cosmetic',
    id: c.id,
    name: c.name,
    emoji: c.emoji,
    rarity: c.rarity,
    qty: 1,
    isNew: false,
    convertedText: `Đã sở hữu → +${fmt(dupGems)}💎`,
  };
}

/**
 * Roll kho báu Cần Hiếm & Vật Phẩm Quý rơi từ Thủy Quái (câu Boss, mở rương mốc, hoặc hạ gục Boss).
 * Tỉ lệ giữ cân bằng chuẩn hiếm: không spam nhưng mỗi cú câu & trận săn Boss đều có cảm giác săn đồ hồi hộp!
 */
export function rollBossBonusDrops(
  g: GameState,
  table: BossLootTableDef,
  opts: {
    mode: 'catch_hit' | 'milestone' | 'defeat';
    milestoneIndex?: number;
    luckMult?: number;
  },
): BossBonusDropEntry[] {
  const drops: BossBonusDropEntry[] = [];
  const luck = Math.max(0.85, Math.min(1.5, opts.luckMult ?? 1));

  // Helper chọn 1 phẩm cấp cần theo tỉ trọng chuẩn từ rodDrops
  const rollTieredRod = (scaleFactor: number): BossBonusDropEntry | null => {
    const roll = Math.random();
    let acc = 0;
    // Kiểm tra từ phẩm cao xuống thấp để không bị nuốt tỉ lệ MYTHIC/UR
    const ordered = [...table.rodDrops].reverse();
    for (const tierDrop of ordered) {
      acc += tierDrop.chance * scaleFactor * luck;
      if (roll < acc) {
        return grantBossRareRod(g, tierDrop.rodIds);
      }
    }
    return null;
  };

  if (opts.mode === 'catch_hit') {
    const totalBase = Math.max(0.0001, table.rodDrops.reduce((s, r) => s + r.chance, 0));
    const scale = table.catchHitRodChance / totalBase;
    const rodDrop = rollTieredRod(scale);
    if (rodDrop) drops.push(rodDrop);

    if (Math.random() < Math.min(0.32, table.catchHitItemChance * luck)) {
      const itemPick = pickWeightedBossItem(table.rareItems);
      if (itemPick) drops.push(grantBossRareItem(g, itemPick));
    }
    return drops;
  }

  if (opts.mode === 'milestone') {
    const idx = opts.milestoneIndex ?? 0;
    const rodChance = idx >= 2 ? 0.035 : idx === 1 ? 0.018 : 0;
    const itemChance = idx >= 2 ? 0.78 : idx === 1 ? 0.48 : 0.28;
    if (rodChance > 0) {
      const totalBase = Math.max(0.0001, table.rodDrops.reduce((s, r) => s + r.chance, 0));
      const rodDrop = rollTieredRod(rodChance / totalBase);
      if (rodDrop) drops.push(rodDrop);
    }
    if (Math.random() < Math.min(0.95, itemChance * luck)) {
      const itemPick = pickWeightedBossItem(table.rareItems);
      if (itemPick) drops.push(grantBossRareItem(g, itemPick));
    }
    return drops;
  }

  // mode === 'defeat' (Rương Lớn Hạ Boss Thế Giới hoặc Chiến Thắng Phòng Săn Boss Riêng)
  const rodDrop = rollTieredRod(1);
  if (rodDrop) drops.push(rodDrop);

  if (table.cosmeticIds.length > 0 && Math.random() < Math.min(0.2, table.cosmeticChance * luck)) {
    const cosDrop = grantBossRareCosmetic(g, table.cosmeticIds);
    if (cosDrop) drops.push(cosDrop);
  }

  const usedIds = new Set<string>();
  const itemRolls = Math.max(1, table.defeatItemRolls);
  for (let i = 0; i < itemRolls; i++) {
    const candidates = table.rareItems.filter((it) => !usedIds.has(it.id));
    const pick = pickWeightedBossItem(candidates.length > 0 ? candidates : table.rareItems);
    if (pick) {
      usedIds.add(pick.id);
      drops.push(grantBossRareItem(g, pick));
    }
  }
  return drops;
}

export function formatBossBonusDropsSummary(drops: BossBonusDropEntry[]): string {
  if (!drops.length) return '';
  return drops
    .map((d) => {
      if (d.kind === 'rod') {
        return d.isNew
          ? `🎣 CẦN HIẾM [${d.rarity}] ${d.emoji} ${d.name} (VĨNH VIỄN!)`
          : `🎣 [${d.rarity}] ${d.name} (${d.convertedText ?? 'quy đổi'})`;
      }
      if (d.kind === 'cosmetic') {
        return d.isNew
          ? `✨ TRANG BỊ [${d.rarity}] ${d.emoji} ${d.name}`
          : `✨ ${d.name} (${d.convertedText ?? 'quy đổi'})`;
      }
      return `${d.emoji} +${d.qty} ${d.name}`;
    })
    .join(' · ');
}

const BOSS_BASE_DMG: Record<'N' | 'R' | 'SR' | 'SSR' | 'UR' | 'MYTHIC', number> = {
  N: 95,
  R: 165,
  SR: 270,
  SSR: 420,
  UR: 550,
  MYTHIC: 740,
};

/** Gây sát thương lên Thủy Quái Đại Dương đang hoạt động mỗi khi câu thành công tại vùng Boss */
export function applySeaBossCatchDamage(
  g: GameState,
  catchInfo: SeaBossDamageInput,
  now: number = Date.now(),
): SeaBossDamageResult {
  const sched = getActiveSeaBossSchedule(now);
  const st = ensureSeaBossState(g, now);
  const boss = sched.boss;

  const zoneMatches =
    catchInfo.seaBossId === boss.id ||
    catchInfo.zoneId === boss.zoneId ||
    (catchInfo.seaBossId === undefined && catchInfo.zoneId === undefined);

  const phaseInfo = getSeaBossPhase(st.hp, st.maxHp);

  if (!zoneMatches || st.defeated) {
    return {
      hit: false,
      bossId: boss.id,
      bossName: boss.name,
      damage: 0,
      crit: false,
      weaknessHit: false,
      phase: phaseInfo.phase,
      phaseLabel: phaseInfo.shortLabel,
      bossHp: st.hp,
      bossMaxHp: st.maxHp,
      myDamage: st.myDamage,
      defeated: st.defeated,
      justDefeated: false,
      newlyUnlockedMilestones: [],
      eventPointsEarned: 0,
      tokensEarned: 0,
      bonusDrops: [],
    };
  }

  const rk = normalizeRarityKey(catchInfo.rarity);
  const baseDmg = BOSS_BASE_DMG[rk];
  const sizeBonus = Math.min(200, Math.round(Math.max(10, catchInfo.sizeCm ?? 30) * 0.48));
  const weaknessHit = Boolean(catchInfo.baitId && boss.weakBaitIds.includes(catchInfo.baitId));
  const weaknessMult = weaknessHit ? 1.35 : 1;
  const perfectMult = catchInfo.perfectHook ? (phaseInfo.phase === 2 ? 1.45 : 1.32) : 1;
  const comboStreak = Math.max(0, catchInfo.comboStreak ?? g.fishingCombo?.streak ?? 0);
  const comboMult = 1 + Math.min(0.28, comboStreak * 0.025);
  const mutMult = catchInfo.mutationId ? 1.24 : 1;

  const activeRodId = g.fishingGear?.rod || 'rod_bamboo';
  const storedLines = g.rodEnchantLines?.[activeRodId];
  const enchantLines =
    Array.isArray(storedLines) && storedLines.length > 0
      ? storedLines
      : g.rodEnchants?.[activeRodId]
        ? migrateLegacyEnchantToLines(g.rodEnchants[activeRodId], ROD_BY_ID[activeRodId]?.rarity ?? 'N')
        : [];
  const encBonus = aggregateRodEnchantLines(enchantLines);
  const enchantMult = 1 + encBonus.bossDmgBonus + encBonus.rareBonus * 0.25 + encBonus.goldBonus * 0.15;

  // Cộng sát thương Boss từ Thú Cưng Tiến Hóa đang đeo (đồng bộ công thức Phase 8 mới)
  let petBossMult = 1;
  const equippedPet = g.cosmetics?.pet;
  if (equippedPet) {
    const petLv = Math.min(PET_MAX_LEVEL, Math.max(1, Math.floor(Number(g.petLevels?.[equippedPet]?.level) || 1)));
    const evoExtra = petLv >= PET_EVO_TIER2_LV ? 0.08 : petLv >= PET_EVO_TIER1_LV ? 0.03 : 0;
    petBossMult = 1 + (petLv - 1) * 0.025 + evoExtra;
  }

  const crit = Boolean(weaknessHit || catchInfo.perfectHook || catchInfo.mutationId || rk === 'SSR' || rk === 'MYTHIC');
  // Cơ chế 3 pha Boss Raid: Pha II/III có giáp giảm sâu đòn thường, thưởng lớn cho đòn Phá Giáp (Hoàn Hảo / Khắc Hệ / Đột Biến)!
  const phaseMult =
    phaseInfo.phase === 3
      ? crit
        ? 1.55
        : 0.65
      : phaseInfo.phase === 2
        ? catchInfo.perfectHook || weaknessHit
          ? 1.2
          : 0.78
        : 1;

  const dailyBossMult = 1 + (getActiveDailyEventBuff(now).bossDmgBonus ?? 0);
  const damage = Math.max(
    45,
    Math.round((baseDmg + sizeBonus) * perfectMult * comboMult * mutMult * weaknessMult * phaseMult * enchantMult * petBossMult * dailyBossMult),
  );

  const prevDmg = st.myDamage;
  st.myDamage += damage;
  st.hits += 1;
  st.hp = Math.max(0, st.hp - damage);
  const justDefeated = !st.defeated && st.hp <= 0;
  if (justDefeated) st.defeated = true;

  const newlyUnlockedMilestones: number[] = [];
  for (const m of boss.milestones) {
    const req = Math.round(st.maxHp * m.pct);
    if (prevDmg < req && st.myDamage >= req && !st.claimedMilestones.includes(m.index)) {
      newlyUnlockedMilestones.push(m.index);
    }
  }

  const eventPointsEarned = 15 + (crit ? 8 : 0) + (weaknessHit ? 6 : 0) + (justDefeated ? 100 : 0);
  const tokensEarned = 3 + (crit ? 2 : 0) + (weaknessHit ? 1 : 0) + (justDefeated ? 20 : 0);
  grantEventProgress(g, eventPointsEarned, tokensEarned, now);
  track(g, 'event_play');
  // Ghi nhận tiến độ nhiệm vụ Săn Thủy Quái của Sự Kiện 1 Ngày (vd Thứ 5)
  const todayEv = getTodayDailyEvent(now);
  const todayKeyStr = dayKey(now);
  if (g.dailyEvent && g.dailyEvent.dayKey === todayKeyStr && g.dailyEvent.eventId === todayEv.id) {
    for (const m of todayEv.missions) {
      if (m.track === 'boss_hit' && !g.dailyEvent.claimedMissions.includes(m.id)) {
        g.dailyEvent.missionProgress[m.id] = Math.min(m.target, (g.dailyEvent.missionProgress[m.id] ?? 0) + 1);
      }
    }
  }
  const afterPhase = getSeaBossPhase(st.hp, st.maxHp);

  // Tỉ lệ rơi trực tiếp Cần Hiếm & Vật Phẩm Quý ngay lúc câu trúng Thủy Quái!
  const hitLuck = 1 + (crit ? 0.2 : 0) + (weaknessHit ? 0.15 : 0) + (phaseInfo.phase === 3 ? 0.12 : 0);
  const bonusDrops = rollBossBonusDrops(g, boss.lootTable, {
    mode: 'catch_hit',
    luckMult: hitLuck,
  });

  return {
    hit: true,
    bossId: boss.id,
    bossName: boss.name,
    damage,
    crit,
    weaknessHit,
    phase: afterPhase.phase,
    phaseLabel: afterPhase.shortLabel,
    bossHp: st.hp,
    bossMaxHp: st.maxHp,
    myDamage: st.myDamage,
    defeated: st.defeated,
    justDefeated,
    newlyUnlockedMilestones,
    eventPointsEarned,
    tokensEarned,
    bonusDrops,
  };
}

/** Nhận rương mốc sát thương Boss (index: 0 | 1 | 2) */
export function claimSeaBossMilestone(
  g: GameState,
  index: number,
  now: number = Date.now(),
): { ok: boolean; msg: string; bonusDrops?: BossBonusDropEntry[] } {
  const st = ensureSeaBossState(g, now);
  const boss = SEA_BOSS_BY_ID[st.bossId];
  const m = boss?.milestones.find((x) => x.index === index);
  if (!boss || !m) return { ok: false, msg: 'Mốc sát thương không hợp lệ!' };
  if (st.claimedMilestones.includes(m.index)) {
    return { ok: false, msg: `Bạn đã nhận rương ${m.label} của ${boss.name} rồi!` };
  }
  const reqDmg = Math.round(st.maxHp * m.pct);
  if (st.myDamage < reqDmg) {
    return { ok: false, msg: `Cần đạt ${fmt(reqDmg)} DMG để mở ${m.label} (hiện có ${fmt(st.myDamage)} DMG)` };
  }
  st.claimedMilestones.push(m.index);
  earnGold(g, m.gold);
  addItem(g, m.baitId, m.baitQty);
  grantEventProgress(g, m.points, m.tokens, now);

  const bonusDrops = rollBossBonusDrops(g, boss.lootTable, {
    mode: 'milestone',
    milestoneIndex: m.index,
  });
  const dropText = formatBossBonusDropsSummary(bonusDrops);

  return {
    ok: true,
    bonusDrops,
    msg: `🎁 Mở rương ${m.label} (${boss.name}): +${fmt(m.gold)}🪙 · +${m.tokens}🎫 · +${m.points}đ · +${m.baitQty} mồi hiếm${dropText ? ` · 🌟 RƠI THÊM: ${dropText}` : ''}!`,
  };
}

/** Nhận thưởng lớn khi hạ gục hoàn toàn Thủy Quái Đại Dương */
export function claimSeaBossDefeatReward(
  g: GameState,
  now: number = Date.now(),
): { ok: boolean; msg: string; bonusDrops?: BossBonusDropEntry[] } {
  const st = ensureSeaBossState(g, now);
  const boss = SEA_BOSS_BY_ID[st.bossId];
  if (!boss) return { ok: false, msg: 'Không tìm thấy Thủy Quái hiện tại!' };
  if (!st.defeated) {
    return { ok: false, msg: `${boss.name} vẫn còn ${fmt(st.hp)} HP — hãy câu thêm tại ${boss.zoneName}!` };
  }
  if (st.defeatClaimed) {
    return { ok: false, msg: `Bạn đã nhận rương hạ gục ${boss.name} trong chu kỳ này rồi!` };
  }
  const minDmgReq = Math.max(120, Math.round(st.maxHp * 0.03));
  if (st.myDamage < minDmgReq) {
    return {
      ok: false,
      msg: `Cần gây ít nhất ${fmt(minDmgReq)} sát thương lên ${boss.name} mới đủ điều kiện nhận rương hạ gục (hiện ${fmt(st.myDamage)})!`,
    };
  }
  st.defeatClaimed = true;
  const r = boss.defeatReward;
  earnGold(g, r.gold);
  g.gems = Math.max(0, Math.floor(Number(g.gems) || 0)) + r.gems;
  g.bossScales = Math.max(0, Math.floor(Number(g.bossScales) || 0)) + r.bossScales;
  g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + r.enchantRelics;
  g.bossHuntWins = Math.max(0, Math.floor(Number(g.bossHuntWins) || 0)) + 1;
  grantEventProgress(g, r.points, r.tokens, now);

  // Hạng sát thương SS / S tăng nhẹ tỉ lệ rơi Cần Hiếm & Vật Phẩm Quý!
  const rank = getSeaBossRank(st.myDamage, st.maxHp).rank;
  const rankLuck = rank === 'SS' ? 1.22 : rank === 'S' ? 1.12 : rank === 'A' ? 1.05 : 1;
  const bonusDrops = rollBossBonusDrops(g, boss.lootTable, {
    mode: 'defeat',
    luckMult: rankLuck,
  });
  const dropText = formatBossBonusDropsSummary(bonusDrops);

  const newTitles = checkHardcoreTitles(g);
  const tNote = newTitles.length ? ` · 🏷️ Mở danh hiệu « ${TITLE_BY_ID[newTitles[0]]?.name ?? newTitles[0]} »!` : '';

  return {
    ok: true,
    bonusDrops,
    msg: `👑 HẠ GỤC ${boss.name.toUpperCase()}: +${fmt(r.gold)}🪙 · +${r.gems}💎 · +${r.bossScales}🐉 Vảy · +${r.enchantRelics}🔮 · +${r.tokens}🎫${dropText ? ` · 🌟 RƠI THÊM: ${dropText}` : ''}!${tNote}`,
  };
}

/** Đồng bộ sát thương đồng đội trong phòng Realtime gây lên Thủy Quái hiện tại (Phase 8) */
export function applyRemoteSeaBossHit(
  g: GameState,
  damage: number,
  fromName: string,
  now: number = Date.now(),
): {
  applied: boolean;
  bossId: string;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  defeated: boolean;
  justDefeated: boolean;
  fromName: string;
} {
  const sched = getActiveSeaBossSchedule(now);
  const st = ensureSeaBossState(g, now);
  const dmg = Math.max(0, Math.floor(Number(damage) || 0));
  if (dmg <= 0 || st.defeated) {
    return {
      applied: false,
      bossId: sched.boss.id,
      bossName: sched.boss.name,
      bossHp: st.hp,
      bossMaxHp: st.maxHp,
      defeated: st.defeated,
      justDefeated: false,
      fromName: fromName || 'Đồng đội',
    };
  }
  st.hp = Math.max(0, st.hp - dmg);
  const justDefeated = !st.defeated && st.hp <= 0;
  if (justDefeated) st.defeated = true;
  return {
    applied: true,
    bossId: sched.boss.id,
    bossName: sched.boss.name,
    bossHp: st.hp,
    bossMaxHp: st.maxHp,
    defeated: st.defeated,
    justDefeated,
    fromName: fromName || 'Đồng đội',
  };
}

// ============================================================================
// ⚔️ 3. THÁCH ĐẤU CẦN THỦ 1v1 (FISHING CLASH DUEL)
// ============================================================================

export function ensureDuelStats(g: GameState): DuelStatsState {
  if (!g.duelStats || typeof g.duelStats !== 'object') {
    g.duelStats = { wins: 0, losses: 0, streak: 0, bestStreak: 0, trophies: 0, lastPlayedAt: 0 };
  }
  return g.duelStats;
}

/** Giao diện duck-type tương thích 100% với `PublicAnglerProfile` & `PublicAnglerSummary` (không circular import!) */
export interface DuelProfileLike {
  userId: string;
  name: string;
  chibiId: PlayableChibiId;
  gender?: 'm' | 'f' | 'male' | 'female';
  level: number;
  rodId: string;
  cosmetics?: Partial<Record<CosmeticSlot, string | null>>;
  activeTitle?: string | null;
  biggestCm?: number;
  weekPoints?: number;
  isBot?: boolean;
}

const ROD_POWER_MAP: Record<string, number> = {
  N: 1.0,
  R: 1.25,
  SR: 1.55,
  SSR: 1.9,
  UR: 2.3,
  MYTHIC: 2.7,
};

/** Chuyển hồ sơ bất kỳ trên BXH / Bạn Bè thành đối thủ Thách Đấu 1v1 */
export function buildDuelOpponentFromProfile(
  profile: DuelProfileLike,
  stakeGold: number = 500,
): DuelOpponentSpec {
  const rod = ROD_BY_ID[profile.rodId];
  const rodPow = rod ? (ROD_POWER_MAP[rod.rarity] ?? 1.2) : 1.15;
  const lvPow = Math.min(0.65, Math.max(0, (profile.level - 1) * 0.012));
  const power = Number(Math.min(3.3, Math.max(0.95, rodPow * 0.88 + lvPow)).toFixed(2));
  const gender: 'm' | 'f' = profile.gender === 'f' || profile.gender === 'female' ? 'f' : 'm';

  const cleanCos: Partial<Record<CosmeticSlot, string | null>> = {};
  if (profile.cosmetics) {
    for (const [k, v] of Object.entries(profile.cosmetics)) {
      if (typeof v === 'string' && v && fitsGender(v, gender)) {
        cleanCos[k as CosmeticSlot] = v;
      }
    }
  }

  return {
    id: profile.userId,
    name: profile.name || 'Cần Thủ',
    chibiId: profile.chibiId,
    gender,
    level: Math.max(1, Math.floor(profile.level || 1)),
    rodId: rod ? rod.id : 'rod_bamboo',
    cosmetics: cleanCos,
    power,
    isNpc: Boolean(profile.isBot),
    stakeGold: Math.max(0, Math.floor(stakeGold)),
    title: profile.activeTitle ?? undefined,
    badge: power >= 2.4 ? '👑' : power >= 1.8 ? '⚔️' : '🎣',
  };
}

/** Tạo `DuelOpponentSpec` từ ID của 1 trong 6 Cao Thủ NPC */
export function buildDuelOpponentFromNpc(npcId: string, stakeGold?: number): DuelOpponentSpec {
  const npc = DUEL_NPC_MASTERS.find((m) => m.id === npcId) ?? DUEL_NPC_MASTERS[0];
  return {
    id: npc.id,
    name: npc.name,
    chibiId: npc.chibiId,
    gender: npc.gender,
    level: npc.level,
    rodId: npc.rodId,
    cosmetics: npc.cosmetics,
    power: npc.power,
    isNpc: true,
    stakeGold: Math.max(0, Math.floor(stakeGold ?? npc.recommendedStake)),
    title: npc.title,
    badge: npc.badge,
    mapId: npc.mapId,
  };
}

const DUEL_RARITY_BASE: Record<'N' | 'R' | 'SR' | 'SSR' | 'UR' | 'MYTHIC', number> = {
  N: 120,
  R: 225,
  SR: 370,
  SSR: 560,
  UR: 690,
  MYTHIC: 880,
};

/** Chấm điểm công bằng cho 1 lượt câu trong Đấu Trường 1v1 (tích hợp Luật Đấu Trường xoay vòng mỗi giờ) */
export function scoreDuelCatch(
  catchInfo: {
    rarity: string;
    sizeCm: number;
    perfectHook?: boolean;
    mutationId?: string | null;
  },
  now: number = Date.now(),
): number {
  const mod = getActiveDuelModifier(now);
  const rk = normalizeRarityKey(catchInfo.rarity);
  const base = DUEL_RARITY_BASE[rk];
  const sizeMult = mod.id === 'titan_scale' ? 1.4 : 1;
  const sizePts = Math.round(Math.max(5, Number(catchInfo.sizeCm) || 20) * 1.45 * sizeMult);
  const perfMult = catchInfo.perfectHook ? (mod.id === 'reflex_storm' ? 1.5 : 1.25) : 1;
  const mutMult = catchInfo.mutationId ? (mod.id === 'mutant_hunt' ? 1.65 : 1.3) : 1;
  const apexMult = mod.id === 'apex_clash' && rk !== 'N' ? 1.22 : 1;
  return Math.round((base + sizePts) * perfMult * mutMult * apexMult);
}

export interface DuelOpponentCatchRoll {
  fishName: string;
  fishEmoji: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
  sizeCm: number;
  score: number;
  perfectHook: boolean;
}

const OPP_FISH_POOL: Record<DuelOpponentCatchRoll['rarity'], { name: string; emoji: string; cm: [number, number] }[]> = {
  common: [
    { name: 'Cá Chép Vàng', emoji: '🎏', cm: [24, 68] },
    { name: 'Cá Diếc Bạc', emoji: '🐟', cm: [18, 46] },
    { name: 'Cá Rô Đồng', emoji: '🐠', cm: [20, 52] },
  ],
  rare: [
    { name: 'Cá Hồi Suối Ngọc', emoji: '🍣', cm: [42, 108] },
    { name: 'Cá Chẽm Bạc', emoji: '🐟', cm: [48, 118] },
    { name: 'Cá Vẹt San Hô', emoji: '🐠', cm: [38, 92] },
  ],
  epic: [
    { name: 'Cá Koi Hoàng Kim', emoji: '🏮', cm: [55, 138] },
    { name: 'Cá Ngừ Đại Dương', emoji: '🦈', cm: [75, 175] },
    { name: 'Cá Đuối Sông Xanh', emoji: '🌊', cm: [68, 165] },
  ],
  legendary: [
    { name: 'Cá Rồng Hoàng Triều', emoji: '🐲', cm: [115, 245] },
    { name: 'Cá Kiếm Ánh Trăng', emoji: '⚔️', cm: [125, 260] },
    { name: 'Cá Voi Trắng Băng Phong', emoji: '🐋', cm: [140, 290] },
  ],
  mythic: [
    { name: 'Kim Giáp Long Điệp Ngư', emoji: '👑', cm: [175, 340] },
    { name: 'Hải Hoàng Kỳ Lân Ngư', emoji: '🐉', cm: [190, 380] },
  ],
};

/** Mô phỏng cú giật cá kịch tính của đối thủ trong từng lượt (1..3) */
export function rollDuelOpponentCatch(
  opponent: DuelOpponentSpec,
  round: number,
  seed: number = Date.now(),
): DuelOpponentCatchRoll {
  const s = (Math.floor(seed) ^ hashStr(`${opponent.id}:r${round}`) ^ (round * 2654435761)) >>> 0;
  const rnd = mulberry32(s || 1);
  const p = Math.max(0.8, Math.min(3.4, opponent.power || 1.2));

  // Xác suất phẩm chất tỉ lệ hợp lý với power để người chơi có cơ hội vượt bằng Perfect Hook!
  const roll = rnd();
  const mythicP = Math.max(0, (p - 1.95) * 0.13);
  const legP = Math.max(0.04, (p - 1.05) * 0.18);
  const epicP = Math.min(0.48, 0.17 + (p - 0.88) * 0.16);
  const rareP = 0.34;

  let rarity: DuelOpponentCatchRoll['rarity'] = 'common';
  if (roll < mythicP) rarity = 'mythic';
  else if (roll < mythicP + legP) rarity = 'legendary';
  else if (roll < mythicP + legP + epicP) rarity = 'epic';
  else if (roll < mythicP + legP + epicP + rareP) rarity = 'rare';

  const pool = OPP_FISH_POOL[rarity];
  const pick = pool[Math.floor(rnd() * pool.length) % pool.length];
  const sizePct = Math.min(1, rnd() ** (1 / (1.0 + p * 0.34)));
  const sizeCm = Math.round((pick.cm[0] + (pick.cm[1] - pick.cm[0]) * sizePct) * 10) / 10;
  const perfectHook = rnd() < Math.min(0.62, 0.18 + p * 0.14);
  const score = scoreDuelCatch({ rarity, sizeCm, perfectHook }, Date.now());

  return {
    fishName: pick.name,
    fishEmoji: pick.emoji,
    rarity,
    sizeCm,
    score,
    perfectHook,
  };
}

export interface DuelMatchResolution {
  outcome: 'win' | 'draw' | 'lose';
  myScore: number;
  oppScore: number;
  goldDelta: number;
  trophiesDelta: number;
  newTrophies: number;
  streak: number;
  bestStreak: number;
  eventPointsEarned: number;
  tokensEarned: number;
  msg: string;
}

/** Kết toán trận Thách Đấu 1v1: cập nhật Vàng cược an toàn, Cúp, Chuỗi Thắng & Vé Sự Kiện */
export function resolveDuelMatch(
  g: GameState,
  opponent: DuelOpponentSpec,
  myScore: number,
  oppScore: number,
  now: number = Date.now(),
): DuelMatchResolution {
  const stats = ensureDuelStats(g);
  const stake = Math.max(0, Math.floor(opponent.stakeGold || 0));
  const outcome: 'win' | 'draw' | 'lose' = myScore > oppScore ? 'win' : myScore < oppScore ? 'lose' : 'draw';

  let goldDelta = 0;
  let trophiesDelta = 0;
  let eventPointsEarned = 0;
  let tokensEarned = 0;

  const todayKeyStr = dayKey(now);
  let freeCapNote = '';

  if (outcome === 'win') {
    stats.wins += 1;
    stats.streak += 1;
    stats.bestStreak = Math.max(stats.bestStreak, stats.streak);
    if (stake === 0) {
      // Kèo giao hữu 0 vàng: giới hạn tối đa 5 trận có thưởng/ngày (tránh spam kèo 0 rủi ro)
      const curFree = g.duelFreeDaily?.dayKey === todayKeyStr ? g.duelFreeDaily.count : 0;
      if (curFree < 5) {
        g.duelFreeDaily = { dayKey: todayKeyStr, count: curFree + 1 };
        const freeGold = 90 + Math.round((opponent.power || 1) * 45);
        earnGold(g, freeGold);
        goldDelta = freeGold;
        eventPointsEarned = 22;
        tokensEarned = 4;
      } else {
        goldDelta = 0;
        eventPointsEarned = 0;
        tokensEarned = 0;
        freeCapNote = ' (hết 5/5 lượt thưởng giao hữu 0🪙 hôm nay — đặt cược Vàng để nhận thưởng đầy đủ!)';
      }
      trophiesDelta = 8 + Math.min(8, stats.streak * 2);
      stats.trophies += trophiesDelta;
    } else {
      const baseBonus = 140 + Math.round((opponent.power || 1) * 90);
      const winGold = stake + baseBonus;
      earnGold(g, winGold);
      goldDelta = winGold;
      trophiesDelta = 18 + Math.round((opponent.power || 1) * 10) + Math.min(15, stats.streak * 3);
      stats.trophies += trophiesDelta;
      eventPointsEarned = 55 + Math.min(20, stats.streak * 3) + (stake >= 5000 ? 20 : 0);
      tokensEarned = 10 + (stake >= 5000 ? 10 : stake >= 2000 ? 6 : stake >= 500 ? 3 : 0);
    }
  } else if (outcome === 'draw') {
    const drawBonus = stake > 0 ? 60 : 0;
    if (drawBonus > 0) earnGold(g, drawBonus);
    goldDelta = drawBonus;
    trophiesDelta = 3;
    stats.trophies += trophiesDelta;
    eventPointsEarned = stake > 0 ? 15 : 0;
    tokensEarned = stake > 0 ? 2 : 0;
  } else {
    stats.losses += 1;
    stats.streak = 0;
    const lost = Math.min(Math.max(0, Math.floor(g.gold)), stake);
    if (lost > 0) g.gold = Math.max(0, g.gold - lost);
    goldDelta = -lost;
    const prevT = stats.trophies;
    stats.trophies = Math.max(0, stats.trophies - 10);
    trophiesDelta = stats.trophies - prevT;
    // Thua kèo 0 vàng không còn thưởng miễn phí (chặn spam cố tình thua cày Pass)
    eventPointsEarned = stake > 0 ? 10 : 0;
    tokensEarned = 0;
  }

  stats.lastPlayedAt = now;
  if (eventPointsEarned > 0 || tokensEarned > 0) {
    grantEventProgress(g, eventPointsEarned, tokensEarned, now);
  }
  if (outcome === 'win' || stake > 0) {
    track(g, 'event_play');
  }
  const unlockedTitles = outcome === 'win' ? checkHardcoreTitles(g) : [];
  const duelTitleNote = unlockedTitles.length
    ? ` · 🏷️ Mở danh hiệu « ${TITLE_BY_ID[unlockedTitles[0]]?.name ?? unlockedTitles[0]} »!`
    : '';

  const msg =
    outcome === 'win'
      ? `🏆 CHIẾN THẮNG ${opponent.name} (${fmt(myScore)} – ${fmt(oppScore)})!${goldDelta > 0 ? ` +${fmt(goldDelta)}🪙 ·` : ''} +${trophiesDelta}🏆 · Chuỗi ×${stats.streak}${tokensEarned > 0 ? ` · +${tokensEarned}🎫` : ''}!${freeCapNote}${duelTitleNote}`
      : outcome === 'draw'
        ? `🤝 HÒA KỊCH TÍNH với ${opponent.name} (${fmt(myScore)} – ${fmt(oppScore)})! Hoàn cược${goldDelta > 0 ? ` · +${goldDelta}🪙` : ''} · +${trophiesDelta}🏆!`
        : `⚔️ Thua sát nút ${opponent.name} (${fmt(myScore)} – ${fmt(oppScore)})${goldDelta < 0 ? ` · ${fmt(goldDelta)}🪙` : ''}${eventPointsEarned > 0 ? ` · +${eventPointsEarned}đ Sự Kiện` : ''}!`;

  return {
    outcome,
    myScore,
    oppScore,
    goldDelta,
    trophiesDelta,
    newTrophies: stats.trophies,
    streak: stats.streak,
    bestStreak: stats.bestStreak,
    eventPointsEarned,
    tokensEarned,
    msg,
  };
}

// ============================================================================
// 🏴‍☠️ 4. KHO BÁU TRÔI DẠT, CHAI THƯ BIỂN & ĐIỂM CÂU HOÀNG KIM (3 PHÚT)
// ============================================================================

/** Trả về buff Điểm Câu Hoàng Kim đang hoạt động (nếu khớp map/zone khi truyền) */
export function getActiveGoldenSpotBuff(
  g: GameState,
  mapId?: FishingMapId,
  zoneId?: number,
  now: number = Date.now(),
): GoldenSpotBuffState | null {
  const b = g.goldenSpotBuff;
  if (!b || !Number.isFinite(b.until) || b.until <= now) return null;
  if (mapId && b.mapId !== mapId) return null;
  if (zoneId !== undefined && b.zoneId !== zoneId) return null;
  return b;
}

export interface DriftingSalvageResult {
  kind: 'chest' | 'bottle';
  surgeActive: boolean;
  gold: number;
  salvageParts: number;
  tokens: number;
  points: number;
  baitId?: string;
  baitQty?: number;
  goldenSpotUnlocked?: GoldenSpotBuffState;
  msg: string;
}

const SALVAGE_BAIT_POOL = [
  { id: 'bait_shrimp', qty: 3, label: '🦐 Mồi Tôm' },
  { id: 'bait_squid', qty: 2, label: '🦑 Mồi Mực' },
  { id: 'bait_glow', qty: 2, label: '🪼 Mồi Sứa' },
  { id: 'bait_gold', qty: 1, label: '🐝 Mồi Kim Thiền' },
];

/** Thu thập 1 Rương Chìm / Chai Thư Trôi Dạt trên bản đồ (nhấn [F] hoặc câu trúng) */
export const SALVAGE_DAILY_CAP = 10;

export function collectDriftingSalvage(
  g: GameState,
  kind: 'chest' | 'bottle',
  mapId: FishingMapId,
  now: number = Date.now(),
  salvageKey?: string,
): DriftingSalvageResult {
  if (salvageKey) {
    if (!g.claimedSalvageKeys) g.claimedSalvageKeys = [];
    if (g.claimedSalvageKeys.includes(salvageKey)) {
      return {
        kind,
        gold: 0,
        salvageParts: 0,
        tokens: 0,
        points: 0,
        surgeActive: false,
        msg: 'Vật phẩm ven bờ này đã được nhặt rồi!',
      };
    }
    g.claimedSalvageKeys.push(salvageKey);
    if (g.claimedSalvageKeys.length > 48) g.claimedSalvageKeys = g.claimedSalvageKeys.slice(-48);
  }
  const dk = dayKey(now);
  const curDayCount = g.salvageDaily?.dayKey === dk ? g.salvageDaily.count : 0;
  if (curDayCount >= SALVAGE_DAILY_CAP) {
    return {
      kind,
      gold: 0,
      salvageParts: 0,
      tokens: 0,
      points: 0,
      surgeActive: false,
      msg: `🛟 Đã đạt giới hạn nhặt vật phẩm ven bờ hôm nay (${SALVAGE_DAILY_CAP}/${SALVAGE_DAILY_CAP}) — mai tiếp tục nhé!`,
    };
  }
  g.salvageDaily = { dayKey: dk, count: curDayCount + 1 };

  const wave = getDriftingSalvageWave(now);
  const mult = wave.surgeMult;

  const gold = Math.round((kind === 'chest' ? 90 + Math.random() * 90 : 60 + Math.random() * 60) * mult);
  const dailySalvageMult = getActiveDailyEventBuff(now).salvageMult ?? 1;
  const salvageParts = Math.max(1, Math.round((kind === 'chest' ? 1.5 : 1) * dailySalvageMult));
  const tokens = (kind === 'chest' ? 3 : 2) * (wave.surgeActive ? 2 : 1);
  const points = (kind === 'chest' ? 14 : 10) * (wave.surgeActive ? 2 : 1);

  earnGold(g, gold);
  g.salvageParts = Math.max(0, Math.floor(Number(g.salvageParts) || 0)) + salvageParts;
  g.fishingStats = {
    ...(g.fishingStats ?? {}),
    treasureChests: (g.fishingStats?.treasureChests ?? 0) + (kind === 'chest' ? 1 : 0),
    bottlesFound: (g.fishingStats?.bottlesFound ?? 0) + (kind === 'bottle' ? 1 : 0),
  };
  grantEventProgress(g, points, tokens, now);
  track(g, 'event_play');

  let baitId: string | undefined;
  let baitQty: number | undefined;
  let baitLabel = '';
  if (Math.random() < (wave.surgeActive ? 0.35 : 0.2)) {
    const pick = SALVAGE_BAIT_POOL[Math.floor(Math.random() * SALVAGE_BAIT_POOL.length)];
    baitId = pick.id;
    baitQty = Math.min(2, pick.qty);
    baitLabel = ` · +${baitQty} ${pick.label}`;
    addItem(g, pick.id, baitQty);
  }

  let goldenSpotUnlocked: GoldenSpotBuffState | undefined;
  const mapChance = Math.min(0.75, wave.goldenSpotChance + (kind === 'bottle' ? 0.1 : 0));
  if (Math.random() < mapChance) {
    const mapZones = FISHING_ZONES.filter((z) => z.mapId === mapId);
    const chosen = mapZones.length > 0 ? mapZones[Math.floor(Math.random() * mapZones.length)] : ZONE_BY_ID[1] ?? FISHING_ZONES[0];
    goldenSpotUnlocked = {
      mapId: chosen.mapId,
      zoneId: chosen.id,
      zoneName: chosen.name,
      until: now + GOLDEN_SPOT_DURATION_MS,
      source: kind === 'bottle' ? 'Chai Thư Kho Báu' : 'Bản Đồ Rương Chìm',
    };
    g.goldenSpotBuff = goldenSpotUnlocked;
  }

  const prefix = kind === 'chest' ? '🏴‍☠️ Rương Trôi Dạt' : '🍾 Chai Thư Biển';
  const surgeTag = wave.surgeActive ? ' [SÓNG ×2]' : '';
  const goldenTag = goldenSpotUnlocked
    ? ` · ✨ BẬT ĐIỂM HOÀNG KIM tại ${goldenSpotUnlocked.zoneName} (3 phút +32% Hiếm · +45% Thần Thoại)!`
    : '';

  return {
    kind,
    surgeActive: wave.surgeActive,
    gold,
    salvageParts,
    tokens,
    points,
    baitId,
    baitQty,
    goldenSpotUnlocked,
    msg: `${prefix}${surgeTag}: +${fmt(gold)}🪙 · +${salvageParts}⚙️ · +${tokens}🎫${baitLabel}${goldenTag}`,
  };
}

// ============================================================================
// 📡 5. LIVE EVENT RADAR BANNER CHO HUD (1 PILL GỌN NHẤT — ƯU TIÊN HOT NHẤT)
// ============================================================================

export type LiveEventBannerKind = 'boss' | 'golden_spot' | 'salvage' | 'timed_map' | 'golden_tide';
export type EventsHubTabId = 'boss' | 'salvage' | 'pass';

export interface TopLiveEventBanner {
  kind: LiveEventBannerKind;
  icon: string;
  label: string;
  sub: string;
  color: string;
  tab: EventsHubTabId;
  teleport?: { map: FishingMapId; zoneId: number; label: string };
}

/** Chọn 1 sự kiện nóng nhất đang diễn ra để hiện gọn trên Live Event Radar Pill của HUD */
export function getTopLiveEventBanner(g: GameState, now: number = Date.now()): TopLiveEventBanner {
  // 1. Điểm Câu Hoàng Kim 3 phút đang bật!
  const gs = getActiveGoldenSpotBuff(g, undefined, undefined, now);
  if (gs) {
    return {
      kind: 'golden_spot',
      icon: '✨',
      label: `Hoàng Kim · ${gs.zoneName}`,
      sub: `${formatEventCountdown(gs.until - now)} · +32% Hiếm`,
      color: '#f59e0b',
      tab: 'salvage',
      teleport: { map: gs.mapId, zoneId: gs.zoneId, label: gs.zoneName },
    };
  }

  // 2. Thủy Quái Đại Dương đang sống (chưa bị hạ gục trong chu kỳ 15p)
  const bossSched = getActiveSeaBossSchedule(now);
  const bossState = g.seaBoss && g.seaBoss.cycleId === bossSched.cycleId ? g.seaBoss : null;
  const bossDefeated = Boolean(bossState?.defeated);
  if (!bossDefeated) {
    const hpPct = bossState ? Math.max(0, Math.round((bossState.hp / Math.max(1, bossState.maxHp)) * 100)) : 100;
    return {
      kind: 'boss',
      icon: bossSched.boss.badge,
      label: bossSched.boss.name,
      sub: `HP ${hpPct}% · ${formatEventCountdown(bossSched.remainingMs)}`,
      color: bossSched.boss.color,
      tab: 'boss',
      teleport: { map: bossSched.mapId, zoneId: bossSched.zoneId, label: bossSched.boss.zoneName },
    };
  }

  // 3. Cơn Sóng Báu Vật ×2
  const wave = getDriftingSalvageWave(now);
  if (wave.surgeActive) {
    const curMap = (g.player?.map as FishingMapId) || 'lake';
    const firstZone = FISHING_ZONES.find((z) => z.mapId === curMap) ?? FISHING_ZONES[0];
    return {
      kind: 'salvage',
      icon: '🏴‍☠️',
      label: 'Sóng Báu Vật ×2',
      sub: `${formatEventCountdown(wave.endsInSec * 1000)} · ${wave.countPerMap} rương`,
      color: '#f97316',
      tab: 'salvage',
      teleport: { map: curMap, zoneId: firstZone.id, label: MAP_DISPLAY_NAME[curMap] ?? 'Vịnh Thanh Bình' },
    };
  }

  // 4. Cổng Bản Đồ Khung Giờ đang mở
  for (const tid of ['sunset_mirage', 'starfall_abyss'] as const) {
    const st = getTimedMapStatus(tid, now, g.mapPasses);
    if (st.open) {
      const cfg = TIMED_MAPS_CONFIG[tid];
      return {
        kind: 'timed_map',
        icon: cfg.emoji,
        label: cfg.shortName,
        sub: `Đang mở · ${formatEventCountdown(st.remainingMs)}`,
        color: cfg.accent,
        tab: 'salvage',
        teleport: { map: tid, zoneId: cfg.entryZoneId, label: cfg.shortName },
      };
    }
  }

  // 5. Triều Vàng / Sốt Cá Vàng
  const tide = getGoldenTideStatus(now);
  if (tide.active) {
    return {
      kind: 'golden_tide',
      icon: '🪙',
      label: `Triều Vàng +${tide.bonusPct}%`,
      sub: formatEventCountdown(tide.remainingMs),
      color: '#eab308',
      tab: 'salvage',
    };
  }

  const frenzy = getActiveLakeEvent(now);
  if (frenzy.active) {
    return {
      kind: 'golden_tide',
      icon: '⚡',
      label: `Sốt Cá · V${frenzy.zoneId}`,
      sub: `${formatEventCountdown(frenzy.remainingMs)} · +28% Hiếm`,
      color: frenzy.color,
      tab: 'salvage',
      teleport: { map: frenzy.mapId, zoneId: frenzy.zoneId, label: frenzy.zoneName },
    };
  }

  // Fallback: Thủy Quái hiện tại (đã hạ gục -> nhắc nhận quà / chờ Boss kế)
  return {
    kind: 'boss',
    icon: bossSched.boss.badge,
    label: bossState?.defeatClaimed ? `Boss kế: ${bossSched.nextBoss.name}` : `Nhận rương ${bossSched.boss.name}`,
    sub: formatEventCountdown(bossSched.remainingMs),
    color: bossSched.boss.color,
    tab: 'boss',
    teleport: { map: bossSched.mapId, zoneId: bossSched.zoneId, label: bossSched.boss.zoneName },
  };
}

/** Đếm nhanh số phần thưởng Phase 7 đang sẵn sàng nhận (hiện chấm thông báo trên HUD) */
export function countUnclaimedPhase7Rewards(g: GameState, now: number = Date.now()): number {
  let count = 0;
  const sched = getActiveSeaBossSchedule(now);
  if (g.seaBoss && g.seaBoss.cycleId === sched.cycleId) {
    for (const m of sched.boss.milestones) {
      if (g.seaBoss.myDamage >= Math.round(g.seaBoss.maxHp * m.pct) && !g.seaBoss.claimedMilestones.includes(m.index)) {
        count++;
      }
    }
    if (g.seaBoss.defeated && !g.seaBoss.defeatClaimed) count++;
  }
  if (g.eventPass && g.eventPass.seasonKey === currentEventSeasonKey(now)) {
    for (const t of EVENT_PASS_TIERS) {
      if (g.eventPass.points >= t.pointsReq && !g.eventPass.claimedTiers.includes(t.tier)) {
        count++;
      }
    }
  }
  return count;
}

// Re-export teleport helper tiện lợi cho UI
export { EVENT_ZONE_TELEPORT };
