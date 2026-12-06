import { COSMETIC_BY_ID } from '../config/shops';
import { BOBBER_BY_ID } from '../config/tackle';
import {
  CUSTOM_BOAT_BY_ID,
  MYTHIC_FORGE_BY_ID,
  PARTY_CHEST_MAX_PER_DAY,
  PET_EVO_CONFIG,
  PET_EVO_TIER1_LV,
  PET_EVO_TIER2_LV,
  PET_MAX_LEVEL,
  ROOM_BLESSING_BY_ID,
  ROOM_BLESSING_DURATION_MS,
  type BoatCraftCost,
  type CustomBoatDef,
} from '../config/phase8Features';
import type {
  CustomBoatId,
  FishingMapId,
  GameState,
  RoomBlessingKind,
  RoomBlessingState,
} from '../types';
import { dayKey, fmt } from '../utils';
import { addItem, earnGold } from './core';
import { grantEventProgress } from './phase7Events';
import { initFreshBobberDurability } from './rodUpgrade';

// ============================================================================
// Helpers kiểm tra & trừ tài nguyên chế tác chung (Vàng / Mảnh / Vảy / Sò)
// ============================================================================

export function checkCraftCost(
  g: GameState,
  cost: BoatCraftCost,
): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  if (cost.gold && Math.floor(g.gold) < cost.gold) {
    missing.push(`thiếu ${fmt(cost.gold - Math.floor(g.gold))}🪙`);
  }
  if (cost.salvageParts && (g.salvageParts ?? 0) < cost.salvageParts) {
    missing.push(`thiếu ${cost.salvageParts - (g.salvageParts ?? 0)}⚙️ Mảnh`);
  }
  if (cost.bossScales && (g.bossScales ?? 0) < cost.bossScales) {
    missing.push(`thiếu ${cost.bossScales - (g.bossScales ?? 0)}🐉 Vảy Boss`);
  }
  if (cost.shells && (g.shells ?? 0) < cost.shells) {
    missing.push(`thiếu ${cost.shells - (g.shells ?? 0)}🐚 Sò`);
  }
  return { ok: missing.length === 0, missing };
}

function consumeCraftCost(g: GameState, cost: BoatCraftCost) {
  if (cost.gold && cost.gold > 0) g.gold = Math.max(0, g.gold - cost.gold);
  if (cost.salvageParts && cost.salvageParts > 0) {
    g.salvageParts = Math.max(0, (g.salvageParts ?? 0) - cost.salvageParts);
  }
  if (cost.bossScales && cost.bossScales > 0) {
    g.bossScales = Math.max(0, (g.bossScales ?? 0) - cost.bossScales);
  }
  if (cost.shells && cost.shells > 0) {
    g.shells = Math.max(0, (g.shells ?? 0) - cost.shells);
  }
}

// ============================================================================
// ⛵ 1. XƯỞNG ĐÓNG THUYỀN (6 MẪU THUYỀN)
// ============================================================================

export function ensureBoatsState(g: GameState) {
  if (!g.boats || typeof g.boats !== 'object') {
    g.boats = { owned: ['boat_bamboo'], equipped: 'boat_bamboo' };
  }
  if (!Array.isArray(g.boats.owned) || !g.boats.owned.includes('boat_bamboo')) {
    g.boats.owned = ['boat_bamboo', ...(Array.isArray(g.boats.owned) ? g.boats.owned : [])];
  }
  if (!g.boats.equipped || !CUSTOM_BOAT_BY_ID[g.boats.equipped] || !g.boats.owned.includes(g.boats.equipped)) {
    g.boats.equipped = 'boat_bamboo';
  }
  return g.boats;
}

export function getEquippedBoat(g: GameState): CustomBoatDef {
  const b = ensureBoatsState(g);
  return CUSTOM_BOAT_BY_ID[b.equipped] ?? CUSTOM_BOAT_BY_ID.boat_bamboo;
}

export function buyOrCraftBoat(
  g: GameState,
  boatId: CustomBoatId,
  now: number = Date.now(),
): { ok: boolean; msg: string; boat: CustomBoatDef } {
  const def = CUSTOM_BOAT_BY_ID[boatId];
  if (!def) return { ok: false, msg: 'Mẫu thuyền không tồn tại!', boat: CUSTOM_BOAT_BY_ID.boat_bamboo };
  const boats = ensureBoatsState(g);
  if (boats.owned.includes(boatId)) {
    boats.equipped = boatId;
    return { ok: true, msg: `⛵ Đã hạ thủy ${def.emoji} ${def.name}!`, boat: def };
  }
  const chk = checkCraftCost(g, def.cost);
  if (!chk.ok) {
    return { ok: false, msg: `Chưa đủ nguyên liệu đóng ${def.name} (${chk.missing.join(', ')})`, boat: def };
  }
  consumeCraftCost(g, def.cost);
  boats.owned.push(boatId);
  boats.equipped = boatId;
  grantEventProgress(g, 60, 12, now);
  return {
    ok: true,
    msg: `⛵ Đóng mới & hạ thủy thành công ${def.emoji} ${def.name} (Tốc ×${def.speedMult.toFixed(2)} · Cá sâu +${Math.round(def.deepRareBonus * 100)}%)!`,
    boat: def,
  };
}

export function equipBoat(g: GameState, boatId: CustomBoatId): { ok: boolean; msg: string } {
  const def = CUSTOM_BOAT_BY_ID[boatId];
  const boats = ensureBoatsState(g);
  if (!def || !boats.owned.includes(boatId)) {
    return { ok: false, msg: 'Bạn chưa sở hữu mẫu thuyền này!' };
  }
  boats.equipped = boatId;
  return { ok: true, msg: `⛵ Đã chọn lái ${def.emoji} ${def.name}!` };
}

// ============================================================================
// 🎆 2. LỄ HỘI & PHÚC LÀNH PHÒNG (PHÁO HOA · ĐÈN TRỜI · TIỆC THÍNH)
// ============================================================================

export function ensureBlessingsBag(g: GameState): Partial<Record<RoomBlessingKind, number>> {
  if (!g.partyBlessings || typeof g.partyBlessings !== 'object') {
    g.partyBlessings = { fireworks: 1, sky_lantern: 1 };
  }
  return g.partyBlessings;
}

export function getActiveRoomBlessing(g: GameState, now: number = Date.now()): RoomBlessingState | null {
  const b = g.activeRoomBlessing;
  if (!b || !Number.isFinite(b.until) || b.until <= now) return null;
  if (!ROOM_BLESSING_BY_ID[b.kind]) return null;
  return b;
}

export function buyRoomBlessing(
  g: GameState,
  kind: RoomBlessingKind,
): { ok: boolean; msg: string; count: number } {
  const def = ROOM_BLESSING_BY_ID[kind];
  if (!def) return { ok: false, msg: 'Loại lễ hội không hợp lệ!', count: 0 };
  if (Math.floor(g.gold) < def.priceGold) {
    return { ok: false, msg: `Cần ${fmt(def.priceGold)}🪙 để mua ${def.name}!`, count: ensureBlessingsBag(g)[kind] ?? 0 };
  }
  g.gold = Math.max(0, g.gold - def.priceGold);
  const bag = ensureBlessingsBag(g);
  bag[kind] = (bag[kind] ?? 0) + 1;
  return { ok: true, msg: `${def.emoji} Đã mua 1 ${def.name} (còn ×${bag[kind]})!`, count: bag[kind] ?? 1 };
}

/** Kích hoạt 1 lễ hội phòng (trừ 1 cái trong túi, bật activeRoomBlessing 3 phút & trả payload broadcast) */
export function triggerRoomBlessing(
  g: GameState,
  kind: RoomBlessingKind,
  mapId: FishingMapId,
  hostName?: string,
  now: number = Date.now(),
): { ok: boolean; msg: string; blessing?: RoomBlessingState } {
  const def = ROOM_BLESSING_BY_ID[kind];
  if (!def) return { ok: false, msg: 'Loại lễ hội không hợp lệ!' };
  const bag = ensureBlessingsBag(g);
  const have = Math.max(0, Math.floor(Number(bag[kind]) || 0));
  if (have < 1) {
    return { ok: false, msg: `Bạn đã hết ${def.emoji} ${def.name} — mua hoặc chế tác tại Lò Rèn nhé!` };
  }
  bag[kind] = have - 1;
  const host = (hostName || g.profile?.name || 'Cần Thủ').trim() || 'Cần Thủ';
  const blessing: RoomBlessingState = {
    kind,
    hostName: host,
    startedAt: now,
    until: now + (def.durationMs || ROOM_BLESSING_DURATION_MS),
    mapId,
  };
  g.activeRoomBlessing = blessing;
  grantEventProgress(g, 40, 10, now);
  return {
    ok: true,
    msg: `${def.emoji} ${host} đã khai tiệc ${def.name}! Cả phòng nhận ${def.summary}!`,
    blessing,
  };
}

/** Nhận phúc lành phòng do người chơi khác trong phòng Realtime khai tiệc */
export function applyIncomingRoomBlessing(
  g: GameState,
  payload: { kind: RoomBlessingKind; hostName: string; mapId: FishingMapId; until: number; startedAt?: number },
  now: number = Date.now(),
): RoomBlessingState | null {
  if (!ROOM_BLESSING_BY_ID[payload.kind] || !Number.isFinite(payload.until) || payload.until <= now) {
    return null;
  }
  const cur = getActiveRoomBlessing(g, now);
  if (cur && cur.until > payload.until) return cur;
  const next: RoomBlessingState = {
    kind: payload.kind,
    hostName: payload.hostName || 'Đồng đội',
    startedAt: payload.startedAt ?? now,
    until: payload.until,
    mapId: payload.mapId,
  };
  g.activeRoomBlessing = next;
  return next;
}

// ============================================================================
// 🔥 3. LÒ RÈN HUYỀN THOẠI (MYTHIC FORGE)
// ============================================================================

export function craftMythicForgeItem(
  g: GameState,
  recipeId: string,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const recipe = MYTHIC_FORGE_BY_ID[recipeId];
  if (!recipe) return { ok: false, msg: 'Công thức Lò Rèn không tồn tại!' };
  if (!Array.isArray(g.forgedItems)) g.forgedItems = [];

  if (recipe.oneTime) {
    const alreadyOwned =
      g.forgedItems.includes(recipe.id) ||
      (recipe.output.cosmeticId ? g.cosmetics.owned.includes(recipe.output.cosmeticId) : false) ||
      (recipe.output.bobberId ? (g.fishingGear.bobbers ?? []).includes(recipe.output.bobberId) : false);
    if (alreadyOwned) {
      return { ok: false, msg: `Bạn đã rèn tuyệt phẩm ${recipe.name} rồi!` };
    }
  }

  const chk = checkCraftCost(g, recipe.cost);
  if (!chk.ok) {
    return { ok: false, msg: `Chưa đủ nguyên liệu rèn ${recipe.name} (${chk.missing.join(', ')})` };
  }

  consumeCraftCost(g, recipe.cost);
  if (!g.forgedItems.includes(recipe.id)) g.forgedItems.push(recipe.id);

  const out = recipe.output;
  if (out.cosmeticId && COSMETIC_BY_ID[out.cosmeticId]) {
    if (!g.cosmetics.owned.includes(out.cosmeticId)) g.cosmetics.owned.push(out.cosmeticId);
    if (g.itemExpiry?.[out.cosmeticId]) delete g.itemExpiry[out.cosmeticId];
    // Tự động đeo cánh Mythic vừa rèn để người chơi thấy tỏa sáng ngay!
    if (COSMETIC_BY_ID[out.cosmeticId].kind === 'wings') {
      g.cosmetics.wings = out.cosmeticId;
    }
  }
  if (out.bobberId && BOBBER_BY_ID[out.bobberId]) {
    if (!g.fishingGear.bobbers) g.fishingGear.bobbers = ['bobber_classic', 'bobber_gourd'];
    if (!g.fishingGear.bobbers.includes(out.bobberId)) g.fishingGear.bobbers.push(out.bobberId);
    initFreshBobberDurability(g, out.bobberId);
    g.fishingGear.bobber = out.bobberId;
  }
  if (out.blessingKind && (out.blessingQty ?? 0) > 0) {
    const bag = ensureBlessingsBag(g);
    bag[out.blessingKind] = (bag[out.blessingKind] ?? 0) + (out.blessingQty ?? 1);
  }
  if (out.cosmicRelics && out.cosmicRelics > 0) {
    g.cosmicRelics = Math.max(0, Math.floor(Number(g.cosmicRelics) || 0)) + out.cosmicRelics;
  }
  if (out.items) {
    for (const [id, qty] of Object.entries(out.items)) {
      if (qty > 0) addItem(g, id, qty);
    }
  }

  grantEventProgress(g, 80, 15, now);
  return { ok: true, msg: `🔥 Rèn thành công ${recipe.emoji} ${recipe.name}!` };
}

// ============================================================================
// 🐾 4. TIẾN HÓA THÚ CƯNG ĐỒNG HÀNH (Lv.1 → Lv.10)
// ============================================================================

export interface PetLevelInfo {
  petId: string;
  level: number;
  maxLevel: number;
  xp: number;
  nextXp: number;
  /** 0: Lv.1-4 · 1: Lv.5-9 (Hào Quang Tinh Tú) · 2: Lv.10 (Hào Quang Huyền Thoại) */
  evoTier: 0 | 1 | 2;
  evoLabel: string;
  /** Bonus tỉ lệ cá hiếm & đột biến (vd 0.18 = +18%) */
  rareBonus: number;
  /** Bonus vàng bán cá (vd 0.18 = +18%) */
  sellBonus: number;
  /** Bonus sát thương Thủy Quái Đại Dương (vd 0.30 = +30%) */
  bossDmgBonus: number;
  /** Bonus tỉ lệ rơi rương / cổ vật (vd 0.12 = +12%) */
  chestBonus: number;
  nextCostGold: number;
  nextCostShells: number;
  nextCostFish: number;
  isMax: boolean;
}

export function getPetLevelInfo(g: GameState, petId: string): PetLevelInfo {
  const raw = g.petLevels?.[petId];
  const level = Math.min(PET_MAX_LEVEL, Math.max(1, Math.floor(Number(raw?.level) || 1)));
  const xp = Math.max(0, Math.floor(Number(raw?.xp) || 0));
  const isMax = level >= PET_MAX_LEVEL;
  const idx = Math.min(PET_EVO_CONFIG.goldCosts.length - 1, Math.max(0, level - 1));
  const evoTier: 0 | 1 | 2 = level >= PET_EVO_TIER2_LV ? 2 : level >= PET_EVO_TIER1_LV ? 1 : 0;

  // Bậc 1..10 tăng dần mượt + bước nhảy rõ tại mốc tiến hóa Lv.5 & Lv.10
  const lvGain = level - 1;
  const tierBonus = evoTier === 2 ? 0.04 : evoTier === 1 ? 0.015 : 0;
  const rareBonus = Number((lvGain * 0.013 + tierBonus).toFixed(3));
  const sellBonus = Number((lvGain * 0.013 + tierBonus).toFixed(3));
  const bossDmgBonus = Number((lvGain * 0.025 + (evoTier === 2 ? 0.08 : evoTier === 1 ? 0.03 : 0)).toFixed(3));
  const chestBonus = Number((lvGain * 0.01 + (evoTier === 2 ? 0.03 : evoTier === 1 ? 0.01 : 0)).toFixed(3));

  return {
    petId,
    level,
    maxLevel: PET_MAX_LEVEL,
    xp,
    nextXp: isMax ? 0 : PET_EVO_CONFIG.xpPerLevel[idx],
    evoTier,
    evoLabel: PET_EVO_CONFIG.tierNames[evoTier],
    rareBonus,
    sellBonus,
    bossDmgBonus,
    chestBonus,
    nextCostGold: isMax ? 0 : PET_EVO_CONFIG.goldCosts[idx],
    nextCostShells: isMax ? 0 : PET_EVO_CONFIG.shellCosts[idx],
    nextCostFish: isMax ? 0 : PET_EVO_CONFIG.fishFeedCosts[idx],
    isMax,
  };
}

export interface ActivePetFishingBonuses {
  petId: string | null;
  level: number;
  evoTier: 0 | 1 | 2;
  evoLv: number;
  rareBonus: number;
  sellBonus: number;
  bossDmgBonus: number;
  chestBonus: number;
}

/** Tổng hợp kỹ năng bị động + cấp tiến hóa của thú cưng đang trang bị */
export function getActivePetFishingBonuses(g: GameState): ActivePetFishingBonuses {
  const petId = g.cosmetics?.pet ?? null;
  if (!petId || !COSMETIC_BY_ID[petId]) {
    return { petId: null, level: 0, evoTier: 0, evoLv: 0, rareBonus: 0, sellBonus: 0, bossDmgBonus: 0, chestBonus: 0 };
  }
  const info = getPetLevelInfo(g, petId);
  return {
    petId,
    level: info.level,
    evoTier: info.evoTier,
    evoLv: info.level,
    rareBonus: info.rareBonus,
    sellBonus: info.sellBonus,
    bossDmgBonus: info.bossDmgBonus,
    chestBonus: info.chestBonus,
  };
}

/** Đếm số cá thường/hiếm chưa khóa có thể dùng cho thú cưng ăn */
export function countFeedableFish(g: GameState): number {
  return (g.fishing?.fishBag ?? []).filter(
    (f) => !f.locked && !f.isSuperRare && !f.mutation && (f.rarity === 'common' || f.rarity === 'rare'),
  ).length;
}

/** Nâng cấp Thú Cưng lên 1 cấp bằng Vàng, Sò Biển, hoặc cho ăn Cá trong túi! */
export function upgradePetLevel(
  g: GameState,
  petId: string,
  mode: 'gold' | 'shells' | 'fish',
  now: number = Date.now(),
): { ok: boolean; msg: string; info: PetLevelInfo; evolved?: boolean } {
  const pet = COSMETIC_BY_ID[petId];
  if (!pet || pet.kind !== 'pet') {
    return { ok: false, msg: 'Thú cưng không hợp lệ!', info: getPetLevelInfo(g, petId) };
  }
  if (!g.cosmetics.owned.includes(petId)) {
    return { ok: false, msg: `Bạn chưa sở hữu ${pet.emoji} ${pet.name}!`, info: getPetLevelInfo(g, petId) };
  }
  const cur = getPetLevelInfo(g, petId);
  if (cur.isMax) {
    return { ok: false, msg: `${pet.emoji} ${pet.name} đã đạt bậc tối đa ★${PET_MAX_LEVEL}!`, info: cur };
  }

  if (mode === 'gold') {
    if (Math.floor(g.gold) < cur.nextCostGold) {
      return { ok: false, msg: `Cần ${fmt(cur.nextCostGold)}🪙 để nâng cấp ${pet.name}!`, info: cur };
    }
    g.gold = Math.max(0, g.gold - cur.nextCostGold);
  } else if (mode === 'shells') {
    if ((g.shells ?? 0) < cur.nextCostShells) {
      return { ok: false, msg: `Cần ${cur.nextCostShells}🐚 Sò Biển để nâng cấp ${pet.name}!`, info: cur };
    }
    g.shells = Math.max(0, (g.shells ?? 0) - cur.nextCostShells);
  } else {
    const bag = g.fishing?.fishBag ?? [];
    const feedableIdx: number[] = [];
    for (let i = bag.length - 1; i >= 0 && feedableIdx.length < cur.nextCostFish; i--) {
      const f = bag[i];
      if (!f.locked && !f.isSuperRare && !f.mutation && (f.rarity === 'common' || f.rarity === 'rare')) {
        feedableIdx.push(i);
      }
    }
    if (feedableIdx.length < cur.nextCostFish) {
      return {
        ok: false,
        msg: `Cần ${cur.nextCostFish} con cá Thường/Hiếm (chưa khóa) trong túi để cho ${pet.name} ăn (đang có ${feedableIdx.length})!`,
        info: cur,
      };
    }
    // Xóa từ cuối mảng để không lệch index
    feedableIdx.sort((a, b) => b - a);
    for (const idx of feedableIdx) bag.splice(idx, 1);
  }

  if (!g.petLevels) g.petLevels = {};
  const nextLv = Math.min(PET_MAX_LEVEL, cur.level + 1);
  g.petLevels[petId] = { level: nextLv, xp: 0 };
  const nextInfo = getPetLevelInfo(g, petId);
  const evolved = nextInfo.evoTier > cur.evoTier;
  grantEventProgress(g, evolved ? 80 : 30, evolved ? 15 : 6, now);

  const evoTag =
    nextLv === PET_EVO_TIER2_LV
      ? ' · ✨ TIẾN HÓA TỐI THƯỢNG — MỞ HÀO QUANG HUYỀN THOẠI!'
      : nextLv === PET_EVO_TIER1_LV
        ? ' · 🌟 TIẾN HÓA — MỞ HÀO QUANG TINH TÚ!'
        : '';

  return {
    ok: true,
    msg: `🐾 ${pet.emoji} ${pet.name} tiến hóa lên ★${nextLv}! (+${Math.round(nextInfo.rareBonus * 100)}% Hiếm · +${Math.round(nextInfo.bossDmgBonus * 100)}% Boss DMG)${evoTag}`,
    info: nextInfo,
    evolved,
  };
}

// ============================================================================
// 🤝 5. PHẦN THƯỞNG RƯƠNG TỔ ĐỘI (CO-OP PARTY CHEST)
// ============================================================================

export function claimPartyChestReward(
  g: GameState,
  memberCount: number = 1,
  now: number = Date.now(),
): { ok: boolean; msg: string; gold: number; gems: number; tokens: number } {
  const dk = dayKey(now);
  const usedToday = g.partyChestDaily?.dayKey === dk ? g.partyChestDaily.count : 0;
  if (usedToday >= PARTY_CHEST_MAX_PER_DAY) {
    return {
      ok: false,
      msg: `🤝 Đã đạt giới hạn ${PARTY_CHEST_MAX_PER_DAY}/${PARTY_CHEST_MAX_PER_DAY} Rương Tổ Đội hôm nay — mai tiếp tục cùng đồng đội nhé!`,
      gold: 0,
      gems: 0,
      tokens: 0,
    };
  }
  g.partyChestDaily = { dayKey: dk, count: usedToday + 1 };

  const teamMult = 1 + Math.max(0, Math.min(3, memberCount - 1)) * 0.15;
  const gold = Math.round(450 * teamMult);
  const gems = Math.round(2 * teamMult);
  const tokens = Math.round(6 * teamMult);
  const points = 25;

  earnGold(g, gold);
  g.gems = Math.max(0, Math.floor(Number(g.gems) || 0)) + gems;
  addItem(g, 'bait_shrimp', 1);
  g.partyChestsClaimed = Math.max(0, Math.floor(Number(g.partyChestsClaimed) || 0)) + 1;
  grantEventProgress(g, points, tokens, now);

  return {
    ok: true,
    msg: `🎁 Rương Tổ Đội (${usedToday + 1}/${PARTY_CHEST_MAX_PER_DAY} hôm nay): +${fmt(gold)}🪙 · +${gems}💎 · +${tokens}🎫 · +1 🦐 Mồi Tôm!`,
    gold,
    gems,
    tokens,
  };
}
