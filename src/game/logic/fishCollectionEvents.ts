// =========================================================================
// 🐟 LOGIC SỰ KIỆN THU THẬP BỘ CÁ & TRAO ĐỔI CÁ AN TOÀN (LUẬT ≥ 2 CON)
// =========================================================================

import { FISH_BY_ID as FISH_SPECIES_BY_ID, ZONE_BY_ID, type FishRarity } from '../config/fishingZones';
import {
  FISH_COLLECTION_BY_ID,
  FISH_COLLECTION_EVENTS,
  FISH_TRADE_FEE_BY_RARITY,
  MAX_DAILY_FISH_TRADES,
  MIN_FISH_COPIES_TO_TRADE,
  SURPLUS_BARTER_SHELLS_BY_RARITY,
  type FishCollectionEventDef,
} from '../config/fishCollectionEvents';
import { ROD_MATERIAL_BY_ID, type RodMaterialId } from '../config/rodUpgrade';
import { ROD_BY_ID } from '../config/shops';
import type { CaughtFish, GameState } from '../types';
import { dayKey, fail, fmt, weekKey } from '../utils';
import { earnGold, earnShells, spendGold } from './core';
import { addToHotbar } from './hotbar';
import { addRodMaterial, initFreshRodDurability } from './rodUpgrade';

export interface SpeciesBagCount {
  fishId: string;
  /** Tổng số cá loài này trong Túi Cá (gồm cả con đang khóa) */
  total: number;
  /** Số con chưa khóa (có thể nộp sự kiện hoặc trao đổi) */
  unlocked: number;
  /** Số con đang khóa bảo vệ */
  locked: number;
  /** Số con DƯ có thể đem đi trao đổi theo luật ≥ 2 con (Math.min(unlocked, Math.max(0, total - 1))) */
  tradableCopies: number;
  /** Con to nhất trong túi (cm) */
  bestCm: number;
}

export interface CollectionEventSlotStatus {
  fishId: string;
  totalOwned: number;
  unlockedOwned: number;
  hasUnlocked: boolean;
  hasLockedOnly: boolean;
  isChase: boolean;
}

export interface CollectionEventProgress {
  event: FishCollectionEventDef;
  slots: CollectionEventSlotStatus[];
  haveCount: number;
  needCount: number;
  pct: number;
  claimed: boolean;
  claimKey: string;
  canClaim: boolean;
}

export interface FishTradeDailyInfo {
  day: string;
  used: number;
  limit: number;
  remaining: number;
}

export interface CanTradeCheck {
  ok: boolean;
  reason?: string;
  total: number;
  unlocked: number;
  tradableCopies: number;
  fee: number;
}

/** Đếm số lượng từng loài cá trong Túi Cá (fishBag) kèm số con dư hợp lệ để giao dịch */
export function getFishBagSpeciesCounts(g: GameState): Record<string, SpeciesBagCount> {
  const map: Record<string, SpeciesBagCount> = {};
  const bag = g.fishing?.fishBag ?? [];
  for (const f of bag) {
    if (!f?.id) continue;
    let entry = map[f.id];
    if (!entry) {
      entry = { fishId: f.id, total: 0, unlocked: 0, locked: 0, tradableCopies: 0, bestCm: 0 };
      map[f.id] = entry;
    }
    entry.total += 1;
    if (f.locked) entry.locked += 1;
    else entry.unlocked += 1;
    if ((f.cm ?? 0) > entry.bestCm) entry.bestCm = f.cm ?? 0;
  }
  for (const key of Object.keys(map)) {
    const e = map[key];
    // Luật thép: phải luôn giữ lại ít nhất 1 con trong túi -> số con dư tối đa = total - 1, và chỉ lấy từ con chưa khóa!
    e.tradableCopies = e.total >= MIN_FISH_COPIES_TO_TRADE ? Math.min(e.unlocked, e.total - 1) : 0;
  }
  return map;
}

/** Khóa ghi nhận đã đổi thưởng của 1 sự kiện ('claimed' nếu 1 lần, weekKey nếu lặp theo tuần) */
export function getCollectionClaimKey(ev: FishCollectionEventDef, now = Date.now()): string {
  return ev.repeatable === 'weekly' ? `w:${weekKey(now)}` : 'once';
}

export function isCollectionEventClaimed(g: GameState, ev: FishCollectionEventDef, now = Date.now()): boolean {
  const key = getCollectionClaimKey(ev, now);
  return g.fishCollectionClaims?.[ev.id] === key;
}

/** Tính tiến độ 1 sự kiện bộ cá (an toàn read-only cho React UI) */
export function getCollectionEventProgress(
  g: GameState,
  eventId: string,
  now = Date.now(),
): CollectionEventProgress | null {
  const ev = FISH_COLLECTION_BY_ID[eventId];
  if (!ev) return null;
  const counts = getFishBagSpeciesCounts(g);
  const chaseSet = new Set(ev.chaseFishIds);
  const slots: CollectionEventSlotStatus[] = ev.requiredFishIds.map((fishId) => {
    const c = counts[fishId];
    const totalOwned = c?.total ?? 0;
    const unlockedOwned = c?.unlocked ?? 0;
    return {
      fishId,
      totalOwned,
      unlockedOwned,
      hasUnlocked: unlockedOwned >= 1,
      hasLockedOnly: totalOwned >= 1 && unlockedOwned === 0,
      isChase: chaseSet.has(fishId),
    };
  });
  const haveCount = slots.filter((s) => s.hasUnlocked).length;
  const needCount = slots.length;
  const claimKey = getCollectionClaimKey(ev, now);
  const claimed = g.fishCollectionClaims?.[ev.id] === claimKey;
  return {
    event: ev,
    slots,
    haveCount,
    needCount,
    pct: needCount > 0 ? Math.round((haveCount / needCount) * 100) : 0,
    claimed,
    claimKey,
    canClaim: !claimed && haveCount >= needCount,
  };
}

/** Đếm số sự kiện bộ cá đang đủ điều kiện đổi thưởng ngay (hiển thị badge đỏ trên tab Sự Kiện) */
export function countReadyCollectionEvents(g: GameState, now = Date.now()): number {
  let n = 0;
  for (const ev of FISH_COLLECTION_EVENTS) {
    const p = getCollectionEventProgress(g, ev.id, now);
    if (p?.canClaim) n += 1;
  }
  return n;
}

/**
 * Lấy ra 1 con cá chưa khóa NHỎ NHẤT của loài `fishId` khỏi `g.fishing.fishBag`
 * (bảo toàn con kỷ lục lớn nhất cho người chơi).
 */
function popSmallestUnlockedFish(g: GameState, fishId: string): CaughtFish | null {
  const bag = g.fishing?.fishBag;
  if (!Array.isArray(bag) || bag.length === 0) return null;
  let bestIdx = -1;
  let minCm = Number.POSITIVE_INFINITY;
  for (let i = 0; i < bag.length; i++) {
    const f = bag[i];
    if (f && f.id === fishId && !f.locked) {
      const cm = Number(f.cm) || 0;
      if (cm < minCm) {
        minCm = cm;
        bestIdx = i;
      }
    }
  }
  if (bestIdx < 0) return null;
  const [removed] = bag.splice(bestIdx, 1);
  return removed ?? null;
}

/**
 * 🎁 Nộp đủ bộ cá sự kiện -> Tiêu hao 1 con chưa khóa mỗi loài -> Nhận Cần Câu + Vật Phẩm + Sò/Vàng/KC!
 */
export function redeemFishCollectionEvent(g: GameState, eventId: string, now = Date.now()): string {
  const ev = FISH_COLLECTION_BY_ID[eventId];
  if (!ev) fail('Không tìm thấy sự kiện thu thập này');

  const claimKey = getCollectionClaimKey(ev, now);
  if (g.fishCollectionClaims?.[ev.id] === claimKey) {
    fail(ev.repeatable === 'weekly' ? 'Bạn đã hoàn thành lệnh thu gom tuần này rồi!' : 'Bạn đã đổi thưởng sự kiện này rồi!');
  }

  // Bước 1: Kiểm tra toàn vẹn TRƯỚC khi trừ bất kỳ con cá nào (atomic check)
  const counts = getFishBagSpeciesCounts(g);
  const missingNames: string[] = [];
  const lockedOnlyNames: string[] = [];
  for (const fishId of ev.requiredFishIds) {
    const c = counts[fishId];
    const spName = FISH_SPECIES_BY_ID[fishId]?.name ?? fishId;
    if (!c || c.total < 1) {
      missingNames.push(spName);
    } else if (c.unlocked < 1) {
      lockedOnlyNames.push(spName);
    }
  }
  if (missingNames.length > 0) {
    fail(`Còn thiếu ${missingNames.length} loài cá: ${missingNames.slice(0, 3).join(', ')}${missingNames.length > 3 ? '…' : ''}`);
  }
  if (lockedOnlyNames.length > 0) {
    fail(`Hãy mở khóa trong Túi Cá trước khi nộp: ${lockedOnlyNames.slice(0, 3).join(', ')}`);
  }

  // Bước 2: Tiêu hao 1 con chưa khóa nhỏ nhất cho từng loài yêu cầu
  for (const fishId of ev.requiredFishIds) {
    const popped = popSmallestUnlockedFish(g, fishId);
    if (!popped) fail(`Không thể rút ${FISH_SPECIES_BY_ID[fishId]?.name ?? fishId} khỏi Túi Cá`);
  }

  // Bước 3: Ghi dấu đã đổi thưởng (chống bấm đúp / lặp lại)
  if (!g.fishCollectionClaims) g.fishCollectionClaims = {};
  g.fishCollectionClaims[ev.id] = claimKey;

  // Bước 4: Trao thưởng
  const parts: string[] = [];
  const rew = ev.rewards;

  if (rew.rodId) {
    const rodDef = ROD_BY_ID[rew.rodId];
    const alreadyOwned = g.fishingGear.rods.includes(rew.rodId);
    if (!alreadyOwned) {
      g.fishingGear.rods.push(rew.rodId);
      initFreshRodDurability(g, rew.rodId);
      // Tôn trọng luật chọn mới cầm: chỉ xếp vào ô trống thanh nhanh, không ép đổi tay cầm!
      addToHotbar(g, rew.rodId, false);
      parts.push(`🎣 ${rodDef?.name ?? rew.rodId}`);
    } else if (rew.dupRodShells && rew.dupRodShells > 0) {
      earnShells(g, rew.dupRodShells);
      parts.push(`🐚 +${rew.dupRodShells} Sò (đã có cần)`);
    }
  }

  if (rew.materials) {
    for (const [matId, qty] of Object.entries(rew.materials)) {
      const n = Math.floor(Number(qty) || 0);
      if (n <= 0) continue;
      addRodMaterial(g, matId as RodMaterialId, n);
      const mDef = ROD_MATERIAL_BY_ID[matId as RodMaterialId];
      parts.push(`${mDef?.emoji ?? '🧰'} ${mDef?.name ?? matId} ×${n}`);
    }
  }

  if (rew.shells && rew.shells > 0) {
    earnShells(g, rew.shells);
    parts.push(`🐚 +${fmt(rew.shells)} Sò`);
  }
  if (rew.gems && rew.gems > 0) {
    g.gems = Math.min((g.gems || 0) + rew.gems, 100_000_000);
    parts.push(`💎 +${fmt(rew.gems)}`);
  }
  if (rew.gold && rew.gold > 0) {
    earnGold(g, rew.gold);
    parts.push(`🪙 +${fmt(rew.gold)}`);
  }

  return `🎉 Đổi bộ ${ev.title} thành công! Nhận: ${parts.join(' · ')}`;
}

// =========================================================================
// 🤝 TRAO ĐỔI CÁ CẦN THỦ — LUẬT THÉP ≥ 2 CON CÙNG LOẠI & CHỐNG BUG
// =========================================================================

export function getFishTradeDailyInfo(g: GameState, now = Date.now()): FishTradeDailyInfo {
  const today = dayKey(now);
  const used = g.fishTradeDaily?.day === today ? Math.max(0, Math.floor(g.fishTradeDaily.count || 0)) : 0;
  return {
    day: today,
    used,
    limit: MAX_DAILY_FISH_TRADES,
    remaining: Math.max(0, MAX_DAILY_FISH_TRADES - used),
  };
}

export function incrementFishTradeDaily(g: GameState, now = Date.now()): void {
  const today = dayKey(now);
  const prev = g.fishTradeDaily?.day === today ? Math.max(0, Math.floor(g.fishTradeDaily.count || 0)) : 0;
  g.fishTradeDaily = { day: today, count: prev + 1 };
}

export function getFishTradeFee(fishId: string): number {
  const rarity: FishRarity = FISH_SPECIES_BY_ID[fishId]?.rarity ?? 'common';
  return FISH_TRADE_FEE_BY_RARITY[rarity] ?? 500;
}

/**
 * Kiểm tra toàn diện điều kiện đem 1 loài cá ra trao đổi:
 * 1. PHẢI có ≥ 2 con cùng loài trong Túi Cá (`total >= 2`) — 1 con TUYỆT ĐỐI KHÔNG CHO ĐỔI!
 * 2. PHẢI có ít nhất 1 con chưa khóa (`unlocked >= 1`)
 * 3. Còn lượt trao đổi trong ngày (`remaining > 0`)
 * 4. Đủ Vàng trả phí niêm phong chống spam
 */
export function canTradeFishSpecies(
  g: GameState,
  fishId: string,
  now = Date.now(),
  opts?: { ignoreFee?: boolean },
): CanTradeCheck {
  const counts = getFishBagSpeciesCounts(g);
  const entry = counts[fishId];
  const total = entry?.total ?? 0;
  const unlocked = entry?.unlocked ?? 0;
  const tradableCopies = entry?.tradableCopies ?? 0;
  const fee = opts?.ignoreFee ? 0 : getFishTradeFee(fishId);
  const daily = getFishTradeDailyInfo(g, now);

  if (total < MIN_FISH_COPIES_TO_TRADE) {
    return {
      ok: false,
      reason: `Cần tối thiểu ${MIN_FISH_COPIES_TO_TRADE} con cùng loại trong Túi Cá mới được trao đổi (hiện có ${total} con — luôn giữ lại ít nhất 1 con!)`,
      total,
      unlocked,
      tradableCopies,
      fee,
    };
  }
  if (unlocked < 1 || tradableCopies < 1) {
    return {
      ok: false,
      reason: 'Tất cả cá loài này đang bị khóa — hãy mở khóa ít nhất 1 con trong Túi Cá trước',
      total,
      unlocked,
      tradableCopies,
      fee,
    };
  }
  if (daily.remaining <= 0) {
    return {
      ok: false,
      reason: `Đã dùng hết ${daily.limit} lượt trao đổi cá hôm nay (đặt lại vào 00:00)`,
      total,
      unlocked,
      tradableCopies,
      fee,
    };
  }
  if (fee > 0 && (g.gold || 0) < fee) {
    return {
      ok: false,
      reason: `Không đủ vàng trả phí niêm phong giao dịch (cần 🪙 ${fmt(fee)})`,
      total,
      unlocked,
      tradableCopies,
      fee,
    };
  }

  return { ok: true, total, unlocked, tradableCopies, fee };
}

/**
 * Rút an toàn 1 con cá DƯ (nhỏ nhất, chưa khóa) để đưa vào ký quỹ giao dịch / hoàn tất trao đổi.
 * Đảm bảo tuyệt đối sau khi rút vẫn còn ít nhất 1 con cùng loài trong Túi Cá!
 */
export function extractOneSpareFishForTrade(
  g: GameState,
  fishId: string,
  now = Date.now(),
  opts?: { chargeFee?: boolean },
): { fish: CaughtFish; feePaid: number } {
  const chargeFee = opts?.chargeFee !== false;
  const check = canTradeFishSpecies(g, fishId, now, { ignoreFee: !chargeFee });
  if (!check.ok) fail(check.reason ?? 'Không đủ điều kiện trao đổi loài cá này');

  if (chargeFee && check.fee > 0) {
    spendGold(g, check.fee);
  }

  const popped = popSmallestUnlockedFish(g, fishId);
  if (!popped) fail('Không thể rút cá khỏi Túi Cá');

  // Double-check hậu kiểm chống bug: chắc chắn còn ít nhất 1 con cùng loài!
  const remainingSame = (g.fishing?.fishBag ?? []).filter((f) => f.id === fishId).length;
  if (remainingSame < 1) {
    // Khôi phục lại ngay nếu vì lý do bất thường nào đó không còn con gốc
    if (!g.fishing.fishBag) g.fishing.fishBag = [];
    g.fishing.fishBag.push(popped);
    fail('Lỗi bảo vệ kho cá: không thể giao dịch con cá cuối cùng của loài này');
  }

  incrementFishTradeDaily(g, now);
  return { fish: { ...popped, locked: false }, feePaid: chargeFee ? check.fee : 0 };
}

function normalizeCaughtRarity(r?: FishRarity | CaughtFish['rarity']): CaughtFish['rarity'] {
  if (r === 'rare' || r === 'epic' || r === 'legendary' || r === 'mythic') return r;
  return 'common';
}

/** Nhận 1 con cá từ giao dịch thành công hoặc hoàn trả ký quỹ khi hủy giao dịch */
export function grantTradedFishToBag(g: GameState, fish: CaughtFish, now = Date.now()): CaughtFish {
  if (!g.fishing.fishBag) g.fishing.fishBag = [];
  const species = FISH_SPECIES_BY_ID[fish.id];
  const zoneId = Number(fish.zoneId ?? species?.zoneId ?? 1);
  const zoneName = fish.zoneName || ZONE_BY_ID[zoneId]?.name || 'Hồ Thanh Bình';
  const cm = Math.max(1, Math.round((Number(fish.cm) || (species?.cm?.[0] ?? 20)) * 10) / 10);
  const kg =
    typeof fish.kg === 'number' && Number.isFinite(fish.kg) && fish.kg > 0
      ? fish.kg
      : Math.max(0.05, Math.round(((cm / 100) ** 3) * 12 * 100) / 100);
  const tier = typeof fish.tier === 'number' && Number.isFinite(fish.tier) ? Math.max(0, Math.min(3, Math.round(fish.tier))) : 1;
  const tierName = fish.tierName || (tier >= 3 ? 'Khổng lồ' : tier === 2 ? 'To' : tier === 1 ? 'Vừa' : 'Bé');
  const uuid = `tr_${now.toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  const copy: CaughtFish = {
    uuid,
    id: fish.id,
    name: fish.name || species?.name || fish.id,
    emoji: fish.emoji || species?.emoji || '🐟',
    rarity: normalizeCaughtRarity(fish.rarity ?? species?.rarity),
    zoneId,
    zoneName,
    season: fish.season || 'spring',
    cm,
    kg,
    tier,
    tierName,
    caughtAt: now,
    isSuperRare: fish.isSuperRare,
    mutation: fish.mutation,
    perfectHook: fish.perfectHook,
    priceGold: Math.max(10, Math.round(Number(fish.priceGold) || (species?.basePrice ?? 100))),
    priceGems: fish.priceGems,
    locked: false,
    crown: fish.crown,
  };
  g.fishing.fishBag.push(copy);

  // Đồng bộ kỷ lục Bách Khoa cá nếu loài này chưa có hoặc cá mới lớn hơn
  if (!g.fishing.best) g.fishing.best = {};
  if ((g.fishing.best[copy.id] ?? 0) < copy.cm) {
    g.fishing.best[copy.id] = copy.cm;
  }
  if (!g.fishing.biggest || copy.cm > g.fishing.biggest.cm) {
    g.fishing.biggest = { id: copy.id, cm: copy.cm };
  }
  return copy;
}

/** Khóa idempotency chống nhận đúp / hoàn trả đúp cùng 1 mã giao dịch */
export function isTradeProcessed(g: GameState, tradeKey: string): boolean {
  return Array.isArray(g.processedTradeIds) && g.processedTradeIds.includes(tradeKey);
}

export function markTradeProcessed(g: GameState, tradeKey: string): void {
  if (!Array.isArray(g.processedTradeIds)) g.processedTradeIds = [];
  if (!g.processedTradeIds.includes(tradeKey)) {
    g.processedTradeIds.push(tradeKey);
    if (g.processedTradeIds.length > 200) {
      g.processedTradeIds = g.processedTradeIds.slice(-200);
    }
  }
}

/**
 * 🐚 Đổi 1 con cá DƯ (bắt buộc ≥ 2 con cùng loại, phẩm Hiếm trở lên) lấy Sò Biển tại Trạm Giao Thương
 * (Hỗ trợ cả người chơi solo, vẫn dùng chung giới hạn 5 lượt/ngày & luật giữ lại ít nhất 1 con!)
 */
export function barterSpareFishForShells(g: GameState, fishId: string, now = Date.now()): string {
  const sp = FISH_SPECIES_BY_ID[fishId];
  if (!sp) fail('Không tìm thấy loài cá này');
  const shells = SURPLUS_BARTER_SHELLS_BY_RARITY[sp.rarity];
  if (!shells) {
    fail('Trạm Giao Thương chỉ nhận quy đổi cá dư phẩm Hiếm (Rare), Sử Thi (Epic) hoặc Truyền Thuyết (Legendary)');
  }
  const { fish } = extractOneSpareFishForTrade(g, fishId, now, { chargeFee: false });
  earnShells(g, shells);
  return `🐚 Đã đổi 1 con dư ${fish.emoji} ${fish.name} (${fish.cm}cm) lấy +${shells} Sò Biển (vẫn giữ lại bản gốc trong túi!)`;
}
