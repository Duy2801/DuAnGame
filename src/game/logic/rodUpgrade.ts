// =========================================================================
// ⚒️ LOGIC ĐỘ BỀN, GÃY CẦN, CẢI TIẾN (GIỚI HẠN THEO PHẨM) & TIỆM VẬT LIỆU
// =========================================================================

import { getActiveDailyEventBuff } from '../config/dailyEvents';
import { ROD_BY_ID, type RodRarity } from '../config/shops';
import { BOBBER_BY_ID, REEL_BY_ID } from '../config/tackle';
import {
  BOBBER_CATCH_DURABILITY_WEAR,
  CATCH_DURABILITY_WEAR,
  GACHA_REPAIR_DROP_BY_TIER,
  REEL_CATCH_DURABILITY_WEAR,
  ROD_MATERIAL_BY_ID,
  calcBobberMaxDurability,
  calcReelMaxDurability,
  calcRodMaxDurability,
  calcRodUpgradeBonuses,
  getBobberRepairQuote,
  getGachaBoxTier,
  getReelRepairQuote,
  getRodFamily,
  getRodMaxUpgrade,
  getRodRepairQuote,
  getRodUpgradeRecipe,
  type RepairItemId,
  type RepairRequirement,
  type RodFamilyMeta,
  type RodMaterialDef,
  type RodMaterialId,
  type RodUpgradeBonuses,
} from '../config/rodUpgrade';
import type { CaughtFish, GameState } from '../types';
import { fail, fmt } from '../utils';
import { spendGems, spendGold, spendShells, track } from './core';
import { addToHotbar } from './hotbar';
import { checkHardcoreTitles } from './titles';
import { TITLE_BY_ID } from '../config/titles';

const RARITY_RANK: Record<RodRarity, number> = {
  N: 0,
  R: 1,
  SR: 2,
  SSR: 3,
  UR: 4,
  MYTHIC: 5,
};

export interface RodDurabilityStatus {
  rodId: string;
  plus: number;
  maxPlus: number;
  isMaxed: boolean;
  curDur: number;
  maxDur: number;
  pct: number;
  isLow: boolean;
  isCritical: boolean;
  pity: number;
  family: RodFamilyMeta;
  bonuses: RodUpgradeBonuses;
}

export function getRodUpgradeLevel(g: GameState, rodId: string): number {
  const raw = g.rodUpgrades?.[rodId];
  const cap = getRodMaxUpgrade(rodId);
  return Math.max(0, Math.min(cap, Math.floor(Number(raw) || 0)));
}

export function getRodMaterialCount(g: GameState, id: RodMaterialId): number {
  return Math.max(0, Math.floor(Number(g.rodMaterials?.[id]) || 0));
}

export function addRodMaterial(g: GameState, id: RodMaterialId, qty: number): number {
  if (!g.rodMaterials) g.rodMaterials = {};
  const add = Math.max(0, Math.floor(qty));
  const next = Math.min(99_999, getRodMaterialCount(g, id) + add);
  g.rodMaterials[id] = next;
  return next;
}

export function spendRodMaterial(g: GameState, id: RodMaterialId, qty: number): void {
  const need = Math.max(0, Math.floor(qty));
  if (need <= 0) return;
  const have = getRodMaterialCount(g, id);
  const def = ROD_MATERIAL_BY_ID[id];
  if (have < need) {
    fail(`Thiếu ${def?.emoji ?? ''} ${def?.name ?? id} (cần ${need}, đang có ${have})`);
  }
  if (!g.rodMaterials) g.rodMaterials = {};
  const left = have - need;
  if (left <= 0) delete g.rodMaterials[id];
  else g.rodMaterials[id] = left;
}

/** Đảm bảo 1 cây cần luôn có giá trị độ bền hợp lệ (khởi tạo đầy cho save cũ) */
export function ensureRodDurability(g: GameState, rodId: string): number {
  const plus = getRodUpgradeLevel(g, rodId);
  const maxDur = calcRodMaxDurability(rodId, plus);
  if (!g.rodDurability) g.rodDurability = {};
  const raw = g.rodDurability[rodId];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    g.rodDurability[rodId] = maxDur;
    return maxDur;
  }
  const clamped = Math.max(0, Math.min(maxDur, Math.round(raw)));
  g.rodDurability[rodId] = clamped;
  return clamped;
}

/** Đặt lại độ bền đầy khi người chơi vừa nhận 1 cây cần mới */
export function initFreshRodDurability(g: GameState, rodId: string): void {
  const plus = getRodUpgradeLevel(g, rodId);
  if (!g.rodDurability) g.rodDurability = {};
  g.rodDurability[rodId] = calcRodMaxDurability(rodId, plus);
}

/** Đọc trạng thái độ bền & nâng cấp (read-only an toàn cho React UI) */
export function getRodStatus(g: GameState, rodId?: string): RodDurabilityStatus {
  const id = rodId || g.fishingGear?.rod || 'rod_bamboo';
  const maxPlus = getRodMaxUpgrade(id);
  const plus = getRodUpgradeLevel(g, id);
  const maxDur = calcRodMaxDurability(id, plus);
  const raw = g.rodDurability?.[id];
  const curDur =
    typeof raw === 'number' && Number.isFinite(raw)
      ? Math.max(0, Math.min(maxDur, Math.round(raw)))
      : maxDur;
  const pct = maxDur > 0 ? Math.round((curDur / maxDur) * 100) : 100;
  const pity = Math.max(0, Math.min(100, Math.floor(Number(g.rodUpgradePity?.[id]) || 0)));
  return {
    rodId: id,
    plus,
    maxPlus,
    isMaxed: plus >= maxPlus,
    curDur,
    maxDur,
    pct,
    isLow: pct <= 25,
    isCritical: pct <= 10 || curDur <= 4,
    pity,
    family: getRodFamily(id),
    bonuses: calcRodUpgradeBonuses(plus),
  };
}

export function getRodShopDayKey(now = Date.now()): string {
  const d = new Date(now);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export interface RodMaterialDailyLimitInfo {
  limit: number | null;
  bought: number;
  remaining: number | null;
  day: string;
}

/** Kiểm tra hạn mức mua trong ngày của 1 vật phẩm tại Tiệm Vật Liệu (read-only an toàn cho React UI) */
export function getRodMaterialDailyLimitInfo(
  g: GameState,
  id: RodMaterialId,
  now = Date.now(),
): RodMaterialDailyLimitInfo {
  const def = ROD_MATERIAL_BY_ID[id];
  const day = getRodShopDayKey(now);
  const limit = def?.dailyLimit && def.dailyLimit > 0 ? def.dailyLimit : null;
  if (limit === null) return { limit: null, bought: 0, remaining: null, day };
  const bought =
    g.rodShopDaily && g.rodShopDaily.day === day
      ? Math.max(0, Math.floor(Number(g.rodShopDaily.bought?.[id]) || 0))
      : 0;
  return {
    limit,
    bought,
    remaining: Math.max(0, limit - bought),
    day,
  };
}

function recordRodShopDailyBuy(g: GameState, id: RodMaterialId, qty: number, now = Date.now()): void {
  const def = ROD_MATERIAL_BY_ID[id];
  if (!def?.dailyLimit || def.dailyLimit <= 0) return;
  const day = getRodShopDayKey(now);
  if (!g.rodShopDaily || g.rodShopDaily.day !== day) {
    g.rodShopDaily = { day, bought: {} };
  }
  if (!g.rodShopDaily.bought) g.rodShopDaily.bought = {};
  g.rodShopDaily.bought[id] = (g.rodShopDaily.bought[id] ?? 0) + qty;
}

export interface GachaRepairDrop {
  id: RepairItemId;
  name: string;
  shortName: string;
  emoji: string;
  rarity: RodRarity;
  qty: number;
}

/**
 * Rơi kèm Vật Phẩm Hồi Độ Bền khan hiếm cùng 🐚 Sò Biển khi quay Hộp Cần / Hộp Máy / Hộp Phao.
 * Tỉ lệ thấp có kiểm soát theo cấp hộp (Mộc 11% → Bạc 17% → Hoàng Kim 25% → Thần Thoại 34%).
 */
export function rollGachaRepairDrop(g: GameState, boxId: string): GachaRepairDrop | undefined {
  const tier = getGachaBoxTier(boxId);
  const cfg = GACHA_REPAIR_DROP_BY_TIER[tier];
  if (!cfg || Math.random() >= cfg.chance) return undefined;

  const totalWeight = cfg.weights.reduce((s, w) => s + w.weight, 0) || 1;
  let roll = Math.random() * totalWeight;
  let pickedId: RepairItemId = cfg.weights[0].id;
  for (const w of cfg.weights) {
    roll -= w.weight;
    if (roll <= 0) {
      pickedId = w.id;
      break;
    }
  }

  addRodMaterial(g, pickedId, 1);
  const def = ROD_MATERIAL_BY_ID[pickedId];
  return {
    id: pickedId,
    name: def.name,
    shortName: def.shortName,
    emoji: def.emoji,
    rarity: def.rarity,
    qty: 1,
  };
}

/** Mua vật liệu / nhiên liệu / vật phẩm hồi độ bền (có áp dụng giới hạn mua mỗi ngày) */
export function buyRodMaterial(
  g: GameState,
  id: RodMaterialId,
  qty = 1,
  currency: 'gold' | 'shells' | 'gems' = 'gold',
  now = Date.now(),
): { ok: boolean; msg: string; count: number; dailyRemaining: number | null } {
  const def = ROD_MATERIAL_BY_ID[id];
  if (!def) fail('Vật liệu không tồn tại');
  const n = Math.max(1, Math.min(50, Math.floor(qty)));

  const daily = getRodMaterialDailyLimitInfo(g, id, now);
  if (daily.limit !== null && daily.remaining !== null) {
    if (daily.remaining <= 0) {
      fail(
        `⏳ Đã hết hạn mức mua ${def.emoji} ${def.name} hôm nay (${daily.bought}/${daily.limit}) — hãy quay Hộp Cần/Máy/Phao để săn kèm 🐚 Sò hoặc chờ 00:00!`,
      );
    }
    if (n > daily.remaining) {
      fail(
        `⏳ ${def.emoji} ${def.name} chỉ còn mua được tối đa ${daily.remaining}/${daily.limit} cái trong hôm nay!`,
      );
    }
  }

  if (currency === 'gems') {
    if (!def.priceGems || def.priceGems <= 0) fail('Vật phẩm này không bán bằng Kim Cương');
    spendGems(g, def.priceGems * n);
  } else if (currency === 'shells') {
    if (!def.priceShells || def.priceShells <= 0) fail('Vật phẩm này không bán bằng Sò Biển');
    spendShells(g, def.priceShells * n);
  } else {
    if (!def.priceGold || def.priceGold <= 0) fail('Vật phẩm này cần đổi bằng Sò Biển hoặc Kim Cương');
    spendGold(g, def.priceGold * n);
  }

  recordRodShopDailyBuy(g, id, n, now);
  const count = addRodMaterial(g, id, n);
  const afterDaily = getRodMaterialDailyLimitInfo(g, id, now);
  const limitNote =
    afterDaily.limit !== null && afterDaily.remaining !== null
      ? ` · Hôm nay còn ${afterDaily.remaining}/${afterDaily.limit}`
      : '';
  return {
    ok: true,
    count,
    dailyRemaining: afterDaily.remaining,
    msg: `🛒 Đã mua ${def.emoji} ${def.name} ×${n} (Kho: ${fmt(count)}${limitNote})`,
  };
}

/** Mua nhanh toàn bộ vật liệu & nhiên liệu đang thiếu cho 1 lượt cải tiến bằng Vàng */
export function quickBuyMissingForUpgrade(
  g: GameState,
  rodId: string,
  now = Date.now(),
): { ok: boolean; boughtCount: number; totalGold: number; msg: string } {
  const plus = getRodUpgradeLevel(g, rodId);
  const maxPlus = getRodMaxUpgrade(rodId);
  const recipe = getRodUpgradeRecipe(rodId, plus);
  if (!recipe) fail(`Cần câu đã đạt giới hạn cải tiến tối đa (+${maxPlus})!`);

  const plan: { def: RodMaterialDef; need: number; costGold: number }[] = [];
  let totalGold = 0;

  for (const ing of recipe.ingredients) {
    const have = getRodMaterialCount(g, ing.id);
    const missing = Math.max(0, ing.qty - have);
    if (missing <= 0) continue;
    const def = ROD_MATERIAL_BY_ID[ing.id];
    if (!def?.priceGold || def.priceGold <= 0) {
      fail(`${def?.name ?? ing.id} không bán bằng Vàng — hãy đổi trong Tiệm Vật Liệu!`);
    }
    const daily = getRodMaterialDailyLimitInfo(g, ing.id, now);
    if (daily.limit !== null && daily.remaining !== null && missing > daily.remaining) {
      fail(`⏳ ${def.name} vượt giới hạn mua ngày (còn ${daily.remaining}/${daily.limit})`);
    }
    const costGold = def.priceGold * missing;
    plan.push({ def, need: missing, costGold });
    totalGold += costGold;
  }

  if (plan.length === 0) {
    return { ok: true, boughtCount: 0, totalGold: 0, msg: 'Bạn đã đủ toàn bộ vật liệu & nhiên liệu!' };
  }
  spendGold(g, totalGold);
  let boughtCount = 0;
  for (const step of plan) {
    recordRodShopDailyBuy(g, step.def.id, step.need, now);
    addRodMaterial(g, step.def.id, step.need);
    boughtCount += step.need;
  }
  return {
    ok: true,
    boughtCount,
    totalGold,
    msg: `🛒 Đã mua đủ ${boughtCount} nguyên liệu thiếu (-🪙${fmt(totalGold)})!`,
  };
}

export interface UpgradeRodResult {
  ok: boolean;
  succeeded: boolean;
  rodId: string;
  newPlus: number;
  newMaxDur: number;
  curDur: number;
  pityAfter: number;
  usedCharm: boolean;
  msg: string;
}

/** Cải tiến / Cường hóa cần câu (giới hạn theo phẩm +2 → +8): tăng vừa phải độ bền, tốc cắn, cá hiếm, cỡ cá & đột biến! */
export function upgradeRod(g: GameState, rodId: string, useCharm = false): UpgradeRodResult {
  if (!g.fishingGear.rods.includes(rodId)) fail('Bạn chưa sở hữu cây cần này');
  const rod = ROD_BY_ID[rodId];
  if (!rod) fail('Không tìm thấy thông tin cần câu');
  const maxPlus = getRodMaxUpgrade(rodId);
  const curPlus = getRodUpgradeLevel(g, rodId);
  const recipe = getRodUpgradeRecipe(rodId, curPlus);
  if (!recipe) fail(`${rod.name} [${rod.rarity}] đã đạt giới hạn cải tiến tối đa +${maxPlus}!`);

  // Kiểm tra đủ tài nguyên trước khi trừ
  if (g.gold < recipe.goldCost) {
    fail(`Không đủ Vàng (cần 🪙 ${fmt(recipe.goldCost)})`);
  }
  for (const ing of recipe.ingredients) {
    const have = getRodMaterialCount(g, ing.id);
    if (have < ing.qty) {
      const def = ROD_MATERIAL_BY_ID[ing.id];
      fail(`Thiếu ${def.emoji} ${def.name} (cần ${ing.qty}, có ${have})`);
    }
  }
  if (useCharm && getRodMaterialCount(g, 'mat_protect_charm') < 1) {
    fail('Bạn chưa có 🍀 Bùa Chúc Phúc Thợ Rèn — mua giới hạn ngày tại Tiệm Vật Liệu!');
  }

  // Khấu trừ tài nguyên
  spendGold(g, recipe.goldCost);
  for (const ing of recipe.ingredients) {
    spendRodMaterial(g, ing.id, ing.qty);
  }
  if (useCharm) {
    spendRodMaterial(g, 'mat_protect_charm', 1);
  }

  if (!g.rodUpgrades) g.rodUpgrades = {};
  if (!g.rodUpgradePity) g.rodUpgradePity = {};
  if (!g.rodDurability) g.rodDurability = {};

  const prevMaxDur = calcRodMaxDurability(rodId, curPlus);
  const beforeDur = ensureRodDurability(g, rodId);

  const curPity = Math.max(0, Math.min(100, Math.floor(Number(g.rodUpgradePity[rodId]) || 0)));
  const dailyUpgradeBonus = getActiveDailyEventBuff(Date.now()).upgradeSuccessBonusPct ?? 0;
  const finalRate = Math.min(100, recipe.baseSuccessPct + curPity + (useCharm ? 12 : 0) + dailyUpgradeBonus);
  const succeeded = finalRate >= 100 || Math.random() * 100 < finalRate;

  if (succeeded) {
    const nextPlus = recipe.toPlus;
    const nextMaxDur = calcRodMaxDurability(rodId, nextPlus);
    const maxDelta = Math.max(0, nextMaxDur - prevMaxDur);
    // KHÔNG tự hồi đầy 100% miễn phí khi cường hóa — chỉ cộng đúng phần độ bền tối đa tăng thêm!
    const nextCurDur = Math.min(nextMaxDur, beforeDur + maxDelta);
    const nextRarePct = Math.round((calcRodUpgradeBonuses(nextPlus).rareMult - 1) * 1000) / 10;
    g.rodUpgrades[rodId] = nextPlus;
    g.rodUpgradePity[rodId] = 0;
    g.rodDurability[rodId] = nextCurDur;
    track(g, 'upgrade');
    const newTitles = checkHardcoreTitles(g);
    const titleSuffix = newTitles.length
      ? ` · 🏷️ Mở danh hiệu « ${TITLE_BY_ID[newTitles[0]]?.name ?? newTitles[0]} »!`
      : '';
    return {
      ok: true,
      succeeded: true,
      rodId,
      newPlus: nextPlus,
      newMaxDur: nextMaxDur,
      curDur: nextCurDur,
      pityAfter: 0,
      usedCharm: useCharm,
      msg: `🔥 THÀNH CÔNG! ${rod.emoji} ${rod.name} lên bậc +${nextPlus} (Độ bền ${nextCurDur}/${nextMaxDur} · +${nextRarePct}% Hiếm)!${titleSuffix}`,
    };
  }

  // Thất bại: tích +8% Chúc Phúc Lò Rèn; KHÔNG có bùa chống hao độ bền — rèn trượt LUÔN hao -15% độ bền!
  const nextPity = Math.min(100, curPity + 8);
  g.rodUpgradePity[rodId] = nextPity;
  const maxDur = prevMaxDur;
  const wear = Math.max(2, Math.round(maxDur * 0.15));
  const afterDur = Math.max(1, beforeDur - wear);
  g.rodDurability[rodId] = afterDur;
  track(g, 'upgrade');

  return {
    ok: true,
    succeeded: false,
    rodId,
    newPlus: curPlus,
    newMaxDur: maxDur,
    curDur: afterDur,
    pityAfter: nextPity,
    usedCharm: useCharm,
    msg: `💨 Cải tiến chưa thành công (-${wear} độ bền → còn ${afterDur}/${maxDur}) · Tích +8% Chúc Phúc (${nextPity}%)!`,
  };
}

function assertAndSpendRepairRequirements(
  g: GameState,
  goldCost: number,
  ingredients: readonly RepairRequirement[],
): void {
  if (g.gold < goldCost) {
    fail(`Không đủ Vàng công thợ (cần 🪙 ${fmt(goldCost)})`);
  }
  for (const ing of ingredients) {
    const have = getRodMaterialCount(g, ing.id);
    if (have < ing.qty) {
      const def = ROD_MATERIAL_BY_ID[ing.id];
      fail(
        `Thiếu ${def.emoji} ${def.name} (cần ×${ing.qty}, đang có ${have}) — săn kèm 🐚 Sò khi quay hộp hoặc mua giới hạn ngày!`,
      );
    }
  }
  spendGold(g, goldCost);
  for (const ing of ingredients) {
    spendRodMaterial(g, ing.id, ing.qty);
  }
}

/**
 * Sửa chữa / Hồi độ bền Cần Câu — BẮT BUỘC đủ số lượng vật phẩm hồi độ bền khan hiếm theo phẩm cấp.
 * Chỉ phục hồi điểm độ bền hiện tại, KHÔNG bảo đảm bất tử hay chống vỡ khi độ bền về 0.
 */
export function repairRod(
  g: GameState,
  rodId: string,
  mode: 'full' | 'patch' = 'full',
): { ok: boolean; curDur: number; maxDur: number; restored: number; msg: string } {
  if (!g.fishingGear.rods.includes(rodId)) fail('Bạn chưa sở hữu cây cần này');
  const rod = ROD_BY_ID[rodId];
  if (!rod) fail('Không tìm thấy cần câu');
  const plus = getRodUpgradeLevel(g, rodId);
  const maxDur = calcRodMaxDurability(rodId, plus);
  const curDur = ensureRodDurability(g, rodId);
  if (curDur >= maxDur) fail(`${rod.name} đang đạt độ bền tối đa (${maxDur}/${maxDur})!`);

  const quote = getRodRepairQuote(rodId, curDur, maxDur);
  if (!g.rodDurability) g.rodDurability = {};

  if (mode === 'patch') {
    assertAndSpendRepairRequirements(g, quote.patchGoldCost, quote.patchIngredients);
    const nextDur = Math.min(maxDur, curDur + quote.patchRestoreAmount);
    const restored = Math.max(0, nextDur - curDur);
    g.rodDurability[rodId] = nextDur;
    track(g, 'upgrade');
    return {
      ok: true,
      curDur: nextDur,
      maxDur,
      restored,
      msg: `🩹 Đã vá hồi +${restored} độ bền cho ${rod.emoji} ${rod.name} (${nextDur}/${maxDur})!`,
    };
  }

  assertAndSpendRepairRequirements(g, quote.fullGoldCost, quote.fullIngredients);
  const restored = Math.max(0, maxDur - curDur);
  g.rodDurability[rodId] = maxDur;
  track(g, 'upgrade');
  return {
    ok: true,
    curDur: maxDur,
    maxDur,
    restored,
    msg: `🔧 Đã đại tu phục hồi +${restored} độ bền cho ${rod.emoji} ${rod.name} (${maxDur}/${maxDur})!`,
  };
}

export interface RodWearOutcome {
  rodId: string;
  rodName: string;
  lost: number;
  curDur: number;
  maxDur: number;
  pct: number;
  broken: boolean;
  bambooRenewed?: boolean;
  fallbackRodId?: string;
  fallbackRodName?: string;
  lowWarning?: boolean;
  warningLevel?: 'low' | 'critical';
  materialDrop?: { id: RodMaterialId; name: string; emoji: string; qty: number };
}

/** Trừ độ bền cần sau mỗi lần câu / đứt cước — hết độ bền (= 0) sẽ GÃY VỠ & MẤT CẦN! */
export function damageRodDurability(
  g: GameState,
  rodId: string,
  wear: number,
): RodWearOutcome {
  const safeId = rodId || g.fishingGear.rod || 'rod_bamboo';
  const rod = ROD_BY_ID[safeId] ?? ROD_BY_ID.rod_bamboo;
  const plus = getRodUpgradeLevel(g, safeId);
  const maxDur = calcRodMaxDurability(safeId, plus);
  const before = ensureRodDurability(g, safeId);
  const lost = Math.max(1, Math.round(wear));
  const after = Math.max(0, before - lost);

  if (!g.rodDurability) g.rodDurability = {};
  g.rodDurability[safeId] = after;

  if (after > 0) {
    const pct = maxDur > 0 ? Math.round((after / maxDur) * 100) : 100;
    const prevPct = maxDur > 0 ? Math.round((before / maxDur) * 100) : 100;
    const isCriticalNow = pct <= 10 || after <= 4;
    const crossedLow = prevPct > 25 && pct <= 25;
    const warningLevel: 'low' | 'critical' | undefined = isCriticalNow
      ? 'critical'
      : crossedLow
        ? 'low'
        : undefined;
    return {
      rodId: safeId,
      rodName: rod.name,
      lost,
      curDur: after,
      maxDur,
      pct,
      broken: false,
      lowWarning: Boolean(warningLevel),
      warningLevel,
    };
  }

  // ==================== ĐỘ BỀN = 0 → CẦN CÂU GÃY VỠ & MẤT! ====================
  g.rodBrokenCount = Math.max(0, Math.floor(Number(g.rodBrokenCount) || 0)) + 1;

  // Xóa nâng cấp, phù phép đa dòng, lượt phù phép & pity của cây cần bị gãy
  if (g.rodUpgrades) delete g.rodUpgrades[safeId];
  if (g.rodUpgradePity) delete g.rodUpgradePity[safeId];
  if (g.rodEnchants) delete g.rodEnchants[safeId];
  if (g.rodEnchantLines) delete g.rodEnchantLines[safeId];
  if (g.pendingRodEnchant?.rodId === safeId) g.pendingRodEnchant = null;
  if (g.rodEnchantCount) delete g.rodEnchantCount[safeId];
  delete g.rodDurability[safeId];

  if (safeId !== 'rod_bamboo') {
    // Mất vĩnh viễn cây cần đã gãy khỏi kho & thanh nhanh
    g.fishingGear.rods = g.fishingGear.rods.filter((id) => id !== safeId);
    if (!g.fishingGear.rods.includes('rod_bamboo') && g.fishingGear.rods.length === 0) {
      g.fishingGear.rods.push('rod_bamboo');
      initFreshRodDurability(g, 'rod_bamboo');
    }
    // Tự động chọn cây cần tốt nhất còn lại làm cần dự phòng
    const surviving = [...g.fishingGear.rods].sort((a, b) => {
      const ra = ROD_BY_ID[a];
      const rb = ROD_BY_ID[b];
      return (RARITY_RANK[rb?.rarity ?? 'N'] ?? 0) - (RARITY_RANK[ra?.rarity ?? 'N'] ?? 0);
    });
    const fallbackId = surviving[0] ?? 'rod_bamboo';
    if (!g.fishingGear.rods.includes(fallbackId)) g.fishingGear.rods.push(fallbackId);
    ensureRodDurability(g, fallbackId);
    g.fishingGear.rod = fallbackId;

    // Dọn khỏi thanh nhanh & gắn cần dự phòng nếu cần
    g.hotbar.slots = g.hotbar.slots.map((s) => (s === safeId ? null : s));
    addToHotbar(g, fallbackId, true);

    const fbRod = ROD_BY_ID[fallbackId] ?? ROD_BY_ID.rod_bamboo;
    const fbMax = calcRodMaxDurability(fallbackId, getRodUpgradeLevel(g, fallbackId));
    return {
      rodId: safeId,
      rodName: rod.name,
      lost,
      curDur: 0,
      maxDur: fbMax,
      pct: 0,
      broken: true,
      fallbackRodId: fallbackId,
      fallbackRodName: fbRod.name,
    };
  }

  // Nếu gãy Cần Tre Đồng Quê (cần cơ bản) → chống softlock bằng cách đổi sang cần khác hoặc Ông Năm tặng lại cần tre mới!
  const otherRods = g.fishingGear.rods.filter((id) => id !== 'rod_bamboo' && Boolean(ROD_BY_ID[id]));
  initFreshRodDurability(g, 'rod_bamboo');
  if (otherRods.length > 0) {
    const nextId = otherRods[0];
    g.fishingGear.rod = nextId;
    addToHotbar(g, nextId, true);
    const nextRod = ROD_BY_ID[nextId];
    return {
      rodId: safeId,
      rodName: rod.name,
      lost,
      curDur: 0,
      maxDur,
      pct: 0,
      broken: true,
      bambooRenewed: true,
      fallbackRodId: nextId,
      fallbackRodName: nextRod?.name ?? 'Cần dự phòng',
    };
  }

  return {
    rodId: safeId,
    rodName: rod.name,
    lost,
    curDur: calcRodMaxDurability('rod_bamboo', 0),
    maxDur: calcRodMaxDurability('rod_bamboo', 0),
    pct: 100,
    broken: true,
    bambooRenewed: true,
    fallbackRodId: 'rod_bamboo',
    fallbackRodName: ROD_BY_ID.rod_bamboo.name,
  };
}

/** Rơi thưởng ngẫu nhiên Vật liệu / Nhiên liệu cải tiến khi câu được cá quý */
export function maybeDropRodMaterial(
  g: GameState,
  rodId: string,
  rarity: CaughtFish['rarity'],
): { id: RodMaterialId; name: string; emoji: string; qty: number } | undefined {
  const baseDropChance =
    rarity === 'mythic'
      ? 0.85
      : rarity === 'legendary'
        ? 0.45
        : rarity === 'epic'
          ? 0.22
          : rarity === 'rare'
            ? 0.09
            : 0.02;
  const dailyMatBoost = 1 + (getActiveDailyEventBuff(Date.now()).materialDropBonus ?? 0);
  const dropChance = Math.min(0.98, baseDropChance * dailyMatBoost);
  if (Math.random() > dropChance) return undefined;

  const fam = getRodFamily(rodId);
  let pick: RodMaterialId = fam.fuelId;
  const r = Math.random();
  if (rarity === 'mythic') {
    pick = r < 0.45 ? 'mat_mythic_core' : r < 0.78 ? 'mat_star_crystal' : fam.fuelId;
  } else if (rarity === 'legendary') {
    pick = r < 0.35 ? 'mat_dragon_scale' : r < 0.65 ? 'mat_star_crystal' : fam.fuelId;
  } else if (rarity === 'epic') {
    pick = r < 0.4 ? 'mat_titanium_ring' : r < 0.7 ? fam.fuelId : 'mat_carbon_fiber';
  } else if (rarity === 'rare') {
    pick = r < 0.5 ? fam.fuelId : 'mat_carbon_fiber';
  } else {
    pick = r < 0.55 ? 'mat_wax' : fam.fuelId;
  }

  const qty = rarity === 'mythic' ? 2 : 1;
  addRodMaterial(g, pick, qty);
  const def = ROD_MATERIAL_BY_ID[pick];
  return { id: pick, name: def.name, emoji: def.emoji, qty };
}

export function wearForFishRarity(rarity: CaughtFish['rarity']): number {
  return CATCH_DURABILITY_WEAR[rarity] ?? 1;
}

export function wearReelForFishRarity(rarity: CaughtFish['rarity']): number {
  return REEL_CATCH_DURABILITY_WEAR[rarity] ?? 1;
}

export function wearBobberForFishRarity(rarity: CaughtFish['rarity']): number {
  return BOBBER_CATCH_DURABILITY_WEAR[rarity] ?? 1;
}

// =========================================================================
// ⚙️ ĐỘ BỀN, HỎNG MẤT & BẢO DƯỠNG MÁY CÂU (REEL) VÀ PHAO CÂU (BOBBER)
// =========================================================================

export interface TackleDurabilityStatus {
  kind: 'reel' | 'bobber';
  itemId: string;
  curDur: number;
  maxDur: number;
  pct: number;
  isLow: boolean;
  isCritical: boolean;
}

export interface TackleWearOutcome {
  kind: 'reel' | 'bobber';
  itemId: string;
  itemName: string;
  lost: number;
  curDur: number;
  maxDur: number;
  pct: number;
  broken: boolean;
  starterRenewed?: boolean;
  fallbackId?: string;
  fallbackName?: string;
  lowWarning?: boolean;
  warningLevel?: 'low' | 'critical';
}

export function ensureReelDurability(g: GameState, reelId: string): number {
  const maxDur = calcReelMaxDurability(reelId);
  if (!g.reelDurability) g.reelDurability = {};
  const raw = g.reelDurability[reelId];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    g.reelDurability[reelId] = maxDur;
    return maxDur;
  }
  const clamped = Math.max(0, Math.min(maxDur, Math.round(raw)));
  g.reelDurability[reelId] = clamped;
  return clamped;
}

export function initFreshReelDurability(g: GameState, reelId: string): void {
  if (!g.reelDurability) g.reelDurability = {};
  g.reelDurability[reelId] = calcReelMaxDurability(reelId);
}

export function getReelStatus(g: GameState, reelId?: string): TackleDurabilityStatus {
  const id = reelId || g.fishingGear?.reel || 'reel_wood';
  const maxDur = calcReelMaxDurability(id);
  const raw = g.reelDurability?.[id];
  const curDur = typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(maxDur, Math.round(raw))) : maxDur;
  const pct = maxDur > 0 ? Math.round((curDur / maxDur) * 100) : 100;
  return {
    kind: 'reel',
    itemId: id,
    curDur,
    maxDur,
    pct,
    isLow: pct <= 25,
    isCritical: pct <= 10 || curDur <= 4,
  };
}

export function repairReel(
  g: GameState,
  reelId: string,
  mode: 'full' | 'patch' = 'full',
): { ok: boolean; curDur: number; maxDur: number; restored: number; msg: string } {
  const owned = g.fishingGear.reels ?? ['reel_wood'];
  if (!owned.includes(reelId)) fail('Bạn chưa sở hữu máy câu này');
  const reel = REEL_BY_ID[reelId];
  if (!reel) fail('Không tìm thấy máy câu');
  const maxDur = calcReelMaxDurability(reelId);
  const curDur = ensureReelDurability(g, reelId);
  if (curDur >= maxDur) fail(`${reel.name} đang đạt độ bền tối đa (${maxDur}/${maxDur})!`);

  const quote = getReelRepairQuote(reelId, curDur, maxDur);
  if (!g.reelDurability) g.reelDurability = {};

  if (mode === 'patch') {
    assertAndSpendRepairRequirements(g, quote.patchGoldCost, quote.patchIngredients);
    const nextDur = Math.min(maxDur, curDur + quote.patchRestoreAmount);
    const restored = Math.max(0, nextDur - curDur);
    g.reelDurability[reelId] = nextDur;
    track(g, 'upgrade');
    return { ok: true, curDur: nextDur, maxDur, restored, msg: `🩹 Đã vá hồi +${restored} độ bền ${reel.name} (${nextDur}/${maxDur})!` };
  }

  assertAndSpendRepairRequirements(g, quote.fullGoldCost, quote.fullIngredients);
  const restored = Math.max(0, maxDur - curDur);
  g.reelDurability[reelId] = maxDur;
  track(g, 'upgrade');
  return { ok: true, curDur: maxDur, maxDur, restored, msg: `🔧 Đã đại tu phục hồi +${restored} độ bền ${reel.name} (${maxDur}/${maxDur})!` };
}

/** Trừ độ bền Máy Câu — về 0 sẽ HỎNG VỠ & MẤT VĨNH VIỄN (riêng máy gỗ tân thủ tự thay mới tránh kẹt game) */
export function damageReelDurability(g: GameState, reelId: string, wear: number): TackleWearOutcome {
  const safeId = reelId || g.fishingGear.reel || 'reel_wood';
  const reel = REEL_BY_ID[safeId] ?? REEL_BY_ID.reel_wood;
  const maxDur = calcReelMaxDurability(safeId);
  const before = ensureReelDurability(g, safeId);
  const lost = Math.max(1, Math.round(wear));
  const after = Math.max(0, before - lost);

  if (!g.reelDurability) g.reelDurability = {};
  g.reelDurability[safeId] = after;

  if (after > 0) {
    const pct = maxDur > 0 ? Math.round((after / maxDur) * 100) : 100;
    const prevPct = maxDur > 0 ? Math.round((before / maxDur) * 100) : 100;
    const isCriticalNow = pct <= 10 || after <= 4;
    const crossedLow = prevPct > 25 && pct <= 25;
    const warningLevel: 'low' | 'critical' | undefined = isCriticalNow
      ? 'critical'
      : crossedLow
        ? 'low'
        : undefined;
    return {
      kind: 'reel',
      itemId: safeId,
      itemName: reel.name,
      lost,
      curDur: after,
      maxDur,
      pct,
      broken: false,
      lowWarning: Boolean(warningLevel),
      warningLevel,
    };
  }

  g.reelBrokenCount = Math.max(0, Math.floor(Number(g.reelBrokenCount) || 0)) + 1;
  delete g.reelDurability[safeId];
  if (!g.fishingGear.reels) g.fishingGear.reels = ['reel_wood'];

  if (safeId !== 'reel_wood') {
    g.fishingGear.reels = g.fishingGear.reels.filter((id) => id !== safeId);
    if (g.fishingGear.reels.length === 0) {
      g.fishingGear.reels.push('reel_wood');
      initFreshReelDurability(g, 'reel_wood');
    }
    const surviving = [...g.fishingGear.reels].sort((a, b) => (RARITY_RANK[REEL_BY_ID[b]?.rarity ?? 'N'] ?? 0) - (RARITY_RANK[REEL_BY_ID[a]?.rarity ?? 'N'] ?? 0));
    const fallbackId = surviving[0] ?? 'reel_wood';
    if (!g.fishingGear.reels.includes(fallbackId)) g.fishingGear.reels.push(fallbackId);
    ensureReelDurability(g, fallbackId);
    g.fishingGear.reel = fallbackId;
    const fb = REEL_BY_ID[fallbackId] ?? REEL_BY_ID.reel_wood;
    return {
      kind: 'reel',
      itemId: safeId,
      itemName: reel.name,
      lost,
      curDur: 0,
      maxDur: calcReelMaxDurability(fallbackId),
      pct: 0,
      broken: true,
      fallbackId,
      fallbackName: fb.name,
    };
  }

  const others = g.fishingGear.reels.filter((id) => id !== 'reel_wood' && Boolean(REEL_BY_ID[id]));
  initFreshReelDurability(g, 'reel_wood');
  if (others.length > 0) {
    const nextId = others[0];
    g.fishingGear.reel = nextId;
    return {
      kind: 'reel',
      itemId: safeId,
      itemName: reel.name,
      lost,
      curDur: 0,
      maxDur,
      pct: 0,
      broken: true,
      starterRenewed: true,
      fallbackId: nextId,
      fallbackName: REEL_BY_ID[nextId]?.name ?? 'Máy dự phòng',
    };
  }
  return {
    kind: 'reel',
    itemId: safeId,
    itemName: reel.name,
    lost,
    curDur: calcReelMaxDurability('reel_wood'),
    maxDur: calcReelMaxDurability('reel_wood'),
    pct: 100,
    broken: true,
    starterRenewed: true,
    fallbackId: 'reel_wood',
    fallbackName: REEL_BY_ID.reel_wood.name,
  };
}

export function ensureBobberDurability(g: GameState, bobberId: string): number {
  const maxDur = calcBobberMaxDurability(bobberId);
  if (!g.bobberDurability) g.bobberDurability = {};
  const raw = g.bobberDurability[bobberId];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    g.bobberDurability[bobberId] = maxDur;
    return maxDur;
  }
  const clamped = Math.max(0, Math.min(maxDur, Math.round(raw)));
  g.bobberDurability[bobberId] = clamped;
  return clamped;
}

export function initFreshBobberDurability(g: GameState, bobberId: string): void {
  if (!g.bobberDurability) g.bobberDurability = {};
  g.bobberDurability[bobberId] = calcBobberMaxDurability(bobberId);
}

export function getBobberStatus(g: GameState, bobberId?: string): TackleDurabilityStatus {
  const id = bobberId || g.fishingGear?.bobber || 'bobber_classic';
  const maxDur = calcBobberMaxDurability(id);
  const raw = g.bobberDurability?.[id];
  const curDur = typeof raw === 'number' && Number.isFinite(raw) ? Math.max(0, Math.min(maxDur, Math.round(raw))) : maxDur;
  const pct = maxDur > 0 ? Math.round((curDur / maxDur) * 100) : 100;
  return {
    kind: 'bobber',
    itemId: id,
    curDur,
    maxDur,
    pct,
    isLow: pct <= 25,
    isCritical: pct <= 10 || curDur <= 4,
  };
}

export function repairBobber(
  g: GameState,
  bobberId: string,
  mode: 'full' | 'patch' = 'full',
): { ok: boolean; curDur: number; maxDur: number; restored: number; msg: string } {
  const owned = g.fishingGear.bobbers ?? ['bobber_classic'];
  if (!owned.includes(bobberId)) fail('Bạn chưa sở hữu phao câu này');
  const bobber = BOBBER_BY_ID[bobberId];
  if (!bobber) fail('Không tìm thấy phao câu');
  const maxDur = calcBobberMaxDurability(bobberId);
  const curDur = ensureBobberDurability(g, bobberId);
  if (curDur >= maxDur) fail(`${bobber.name} đang đạt độ bền tối đa (${maxDur}/${maxDur})!`);

  const quote = getBobberRepairQuote(bobberId, curDur, maxDur);
  if (!g.bobberDurability) g.bobberDurability = {};

  if (mode === 'patch') {
    assertAndSpendRepairRequirements(g, quote.patchGoldCost, quote.patchIngredients);
    const nextDur = Math.min(maxDur, curDur + quote.patchRestoreAmount);
    const restored = Math.max(0, nextDur - curDur);
    g.bobberDurability[bobberId] = nextDur;
    track(g, 'upgrade');
    return { ok: true, curDur: nextDur, maxDur, restored, msg: `🩹 Đã vá hồi +${restored} độ bền ${bobber.name} (${nextDur}/${maxDur})!` };
  }

  assertAndSpendRepairRequirements(g, quote.fullGoldCost, quote.fullIngredients);
  const restored = Math.max(0, maxDur - curDur);
  g.bobberDurability[bobberId] = maxDur;
  track(g, 'upgrade');
  return { ok: true, curDur: maxDur, maxDur, restored, msg: `🔧 Đã đại tu phục hồi +${restored} độ bền ${bobber.name} (${maxDur}/${maxDur})!` };
}

/** Trừ độ bền Phao Câu — về 0 sẽ VỠ MẤT VĨNH VIỄN (riêng phao đỏ tân thủ tự thay mới tránh kẹt game) */
export function damageBobberDurability(g: GameState, bobberId: string, wear: number): TackleWearOutcome {
  const safeId = bobberId || g.fishingGear.bobber || 'bobber_classic';
  const bobber = BOBBER_BY_ID[safeId] ?? BOBBER_BY_ID.bobber_classic;
  const maxDur = calcBobberMaxDurability(safeId);
  const before = ensureBobberDurability(g, safeId);
  const lost = Math.max(1, Math.round(wear));
  const after = Math.max(0, before - lost);

  if (!g.bobberDurability) g.bobberDurability = {};
  g.bobberDurability[safeId] = after;

  if (after > 0) {
    const pct = maxDur > 0 ? Math.round((after / maxDur) * 100) : 100;
    const prevPct = maxDur > 0 ? Math.round((before / maxDur) * 100) : 100;
    const isCriticalNow = pct <= 10 || after <= 4;
    const crossedLow = prevPct > 25 && pct <= 25;
    const warningLevel: 'low' | 'critical' | undefined = isCriticalNow
      ? 'critical'
      : crossedLow
        ? 'low'
        : undefined;
    return {
      kind: 'bobber',
      itemId: safeId,
      itemName: bobber.name,
      lost,
      curDur: after,
      maxDur,
      pct,
      broken: false,
      lowWarning: Boolean(warningLevel),
      warningLevel,
    };
  }

  g.bobberBrokenCount = Math.max(0, Math.floor(Number(g.bobberBrokenCount) || 0)) + 1;
  delete g.bobberDurability[safeId];
  if (!g.fishingGear.bobbers) g.fishingGear.bobbers = ['bobber_classic'];

  if (safeId !== 'bobber_classic') {
    g.fishingGear.bobbers = g.fishingGear.bobbers.filter((id) => id !== safeId);
    if (g.fishingGear.bobbers.length === 0) {
      g.fishingGear.bobbers.push('bobber_classic');
      initFreshBobberDurability(g, 'bobber_classic');
    }
    const surviving = [...g.fishingGear.bobbers].sort((a, b) => (RARITY_RANK[BOBBER_BY_ID[b]?.rarity ?? 'N'] ?? 0) - (RARITY_RANK[BOBBER_BY_ID[a]?.rarity ?? 'N'] ?? 0));
    const fallbackId = surviving[0] ?? 'bobber_classic';
    if (!g.fishingGear.bobbers.includes(fallbackId)) g.fishingGear.bobbers.push(fallbackId);
    ensureBobberDurability(g, fallbackId);
    g.fishingGear.bobber = fallbackId;
    const fb = BOBBER_BY_ID[fallbackId] ?? BOBBER_BY_ID.bobber_classic;
    return {
      kind: 'bobber',
      itemId: safeId,
      itemName: bobber.name,
      lost,
      curDur: 0,
      maxDur: calcBobberMaxDurability(fallbackId),
      pct: 0,
      broken: true,
      fallbackId,
      fallbackName: fb.name,
    };
  }

  const others = g.fishingGear.bobbers.filter((id) => id !== 'bobber_classic' && Boolean(BOBBER_BY_ID[id]));
  initFreshBobberDurability(g, 'bobber_classic');
  if (others.length > 0) {
    const nextId = others[0];
    g.fishingGear.bobber = nextId;
    return {
      kind: 'bobber',
      itemId: safeId,
      itemName: bobber.name,
      lost,
      curDur: 0,
      maxDur,
      pct: 0,
      broken: true,
      starterRenewed: true,
      fallbackId: nextId,
      fallbackName: BOBBER_BY_ID[nextId]?.name ?? 'Phao dự phòng',
    };
  }
  return {
    kind: 'bobber',
    itemId: safeId,
    itemName: bobber.name,
    lost,
    curDur: calcBobberMaxDurability('bobber_classic'),
    maxDur: calcBobberMaxDurability('bobber_classic'),
    pct: 100,
    broken: true,
    starterRenewed: true,
    fallbackId: 'bobber_classic',
    fallbackName: BOBBER_BY_ID.bobber_classic.name,
  };
}
