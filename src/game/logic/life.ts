import { buffValue } from './buffs';
import {
  AQUARIUM_HABITATS,
  AQUARIUM_HABITAT_BY_ID,
  AQUARIUM_MILESTONES,
  CRAB_LOOT_TABLE,
  CRAB_TRAP_TIERS,
  CRAB_TRAP_TIER_BY_NUM,
  MAX_MUSEUM_FISH,
  MAX_TANK_FISH,
  RELIC_PRICES,
  ROD_ENCHANT_BY_ID,
  WEATHER_TOTEM_BY_ID,
  WEATHER_TOTEM_DURATION_MS,
  rollRandomEnchant,
  type RodEnchantDef,
  type WeatherTotemDef,
} from '../config/enchants';
import {
  FISH_MUTATIONS,
  GOLDEN_SPOT_RARE_MULT,
  GOLDEN_SPOT_SUPER_MULT,
  MAP_DISPLAY_NAME,
  TIMED_MAPS_CONFIG,
  getActiveLakeEvent,
  getGoldenTideStatus,
  getHourlyDerby,
  isTimedMap,
  rollFishMutation,
} from '../config/events';
import { ITEMS } from '../config/farm';
import { FISHING_ZONES, ZONE_BY_ID, SUPER_RARE_CHANCE, FISH_BY_ID as FISH_SPECIES_BY_ID } from '../config/fishingZones';
import { BOBBER_BY_ID, REEL_BY_ID } from '../config/tackle';
import { getCurrentSeason, type SeasonId } from '../config/seasons';
import {
  ANIMALS, BITE_MAX_SEC, BITE_MIN_SEC, EMPTY_BITE, FISH, FISH_BY_ID, FURNITURE_BY_ID, HOUSE_BY_ID, LINE_SNAP, MAX_ANIMALS, SIZE_TIERS, STARTER_HOME, fishKg, houseLuxuryInfo, sizeTierOf, type FishDef, type HouseDef,
} from '../config/life';
import { BAIT_BOX, BAIT_BY_ID, BAIT_SHOP, KITE_BOXES, KITE_BY_ID, KITE_DUP_GOLD, KITES, ROD_BOXES, ROD_BY_ID, RODS, type KiteDef, type RodDef, type RodRarity } from '../config/shops';
import { DUP_PERM_ROD_SHELLS, RESONANCE_MAX, SHELL_EXCHANGE_BY_ID, getRodShellBoxConfig, rollShellAmount } from '../config/shellShop';
import { migratePhase4State, migrateShellRodState } from '../state';
import type {
  AquariumHabitatId,
  AquariumMuseumState,
  CaughtFish,
  CrabTrapSlot,
  DerbyProgressState,
  FishMutationId,
  FishingDepthId,
  FishingMapId,
  GameState,
  Reward,
  RodEnchantId,
  TrophyMoment,
  WeatherTotemId,
} from '../types';
import { KITE_ALT_GOLD, KITE_BUFF_ALT, KITE_COIN_GOLD, KITE_CRASH_KEEP, KITE_GIFTS, KITE_MAX, kitePlay } from '../config/kitegame';
import { fail, fmt, fmtTime, weekKey } from '../utils';
import { addItem, earnGold, earnShells, giveReward, itemCount, removeItem, rewardText, spendGems, spendGold, spendShells, track } from './core';
import { addToHotbar } from './hotbar';
import { addMineEnergy } from './mine';
import { recordTrophyMoment } from './moments';
import { getActiveGoldenSpotBuff, grantEventProgress } from './phase7Events';
import { getPartyBonusSummary, ROOM_BLESSING_BY_ID } from '../config/phase8Features';
import { getActivePetFishingBonuses, getActiveRoomBlessing, getEquippedBoat } from './phase8Features';
import {
  FISHING_DEPTHS,
  checkBaitAffinity,
  getActiveMicroEvent,
  getDailyHotFish,
  getSpeciesStarInfo,
  type OceanBottleDef,
} from '../config/fishingFeatures';
import {
  computeFishCrown,
  getAnglerCareerRank,
  getBagCapacity,
  getBoatStats,
  getWorldMasteryBuffs,
  maybeClaimActiveTreasureMap,
  recordFishCrown,
  rollBottleDiscovery,
} from './fishingFeatures';
import { applyItemDuration, cosmeticBonus, durationLabel, isPermanent, rarityRank, rollItemDuration, type DurationRoll, type DurationStatus } from './shop';
import { storyTrack } from './story';
import { checkFishTitles, grantTitle } from './titles';
import { TOP_TITLE_COUNT, TITLE_BY_ID, topTitleId } from '../config/titles';
import { playerRank, syncTopTitles } from './ranks';
import { remote } from './remote';
import { gainXp } from './player';

export interface FishOvertakeInfo {
  oldRank: number;
  newRank: number;
  title: (typeof TITLE_BY_ID)[string];
}

// ---------------- Nhà & Nội thất gia đình

export function buyHouse(g: GameState, id: string): string {
  const h = HOUSE_BY_ID[id];
  if (!h || id === 'starter_home') fail('Không có căn nhà này');
  if (g.houses.includes(id)) fail('Bạn đã sở hữu căn nhà này');
  spendGold(g, h.price);
  g.houses.push(id);
  const curPrice = g.activeHouse && HOUSE_BY_ID[g.activeHouse] ? HOUSE_BY_ID[g.activeHouse].price : 0;
  if (!g.activeHouse || h.price >= curPrice) {
    g.activeHouse = id;
  }
  track(g, 'upgrade');
  return `🔑 Chúc mừng! Bạn đã mua và dọn vào ${h.emoji} ${h.name}!`;
}

/** Căn nhà chính đang ở để hiển thị không gian nội thất */
export function currentHouse(g: GameState): HouseDef {
  if (g.activeHouse && (g.activeHouse === 'starter_home' || g.houses.includes(g.activeHouse)) && HOUSE_BY_ID[g.activeHouse]) {
    return HOUSE_BY_ID[g.activeHouse];
  }
  if (g.houses.length > 0) {
    const sorted = [...g.houses].map((id) => HOUSE_BY_ID[id]).filter(Boolean).sort((a, b) => b.price - a.price);
    if (sorted[0]) return sorted[0];
  }
  return STARTER_HOME;
}

/** Chọn căn nhà đang sở hữu để dọn vào ở chính */
export function selectActiveHouse(g: GameState, id: string): string {
  if (id !== 'starter_home' && !g.houses.includes(id)) fail('Bạn chưa sở hữu căn nhà này');
  const h = HOUSE_BY_ID[id] ?? STARTER_HOME;
  g.activeHouse = id;
  return `🏠 Đã chuyển tổ ấm chính sang ${h.emoji} ${h.name}!`;
}

/** Hệ số nhân hiệu suất nội thất cao nhất từ căn nhà đắt nhất đang sở hữu */
export function bestHouseLuxuryMult(g: GameState): number {
  let best = 0;
  for (const id of g.houses) {
    const h = HOUSE_BY_ID[id];
    if (h) best = Math.max(best, houseLuxuryInfo(h).mult);
  }
  return best;
}

export function buyFurniture(g: GameState, id: string): string {
  const f = FURNITURE_BY_ID[id];
  if (!f) fail('Không tìm thấy món nội thất này');
  const list = (g.furniture ??= []);
  if (list.includes(id)) fail('Nhà bạn đã sắm món dụng cụ này rồi');
  spendGold(g, f.price);
  list.push(id);
  track(g, 'upgrade');
  return `🛋️ Đã sắm ${f.emoji} ${f.name} vào tổ ấm của bạn!`;
}

/** Tương tác sử dụng dụng cụ / nội thất trong nhà (giường, máy pha cà phê, ghế massage, giàn gym, bồn tắm...) */
export function useHomeAppliance(g: GameState, id: string, maxHp: number, now = Date.now()): string {
  const f = FURNITURE_BY_ID[id];
  if (!f || !(g.furniture ?? []).includes(id)) fail('Bạn chưa sắm dụng cụ này trong nhà');
  const act = f.action;
  if (!act) fail('Món nội thất này đang tự động phát huy tác dụng thụ động');
  if (act.healPct) {
    const addHp = Math.round(maxHp * act.healPct);
    g.player.hp = Math.min(maxHp, g.player.hp + addHp);
  }
  if (act.energy) {
    addMineEnergy(g, act.energy, now);
  }
  if (act.buff) {
    const cur = g.buffs[act.buff.id];
    const left = cur && cur.until > now ? cur.until - now : 0;
    g.buffs[act.buff.id] = {
      value: Math.max(act.buff.value, cur && left ? cur.value : 0),
      until: now + Math.min(30 * 60_000, left + act.buff.min * 60_000),
    };
  }
  return act.toast;
}

/** Cấp bếp hiện có (tính cả Bếp xây ở xưởng lẫn Bếp Điện Từ / Đảo Bếp 5 Sao mua trong nhà) */
export function effectiveKitchenLevel(g: GameState): number {
  const furnLvl = (g.furniture ?? []).reduce((m, id) => Math.max(m, FURNITURE_BY_ID[id]?.kitchenTier ?? 0), 0);
  return Math.max(g.buildings.kitchen, furnLvl);
}

export const houseXpBonus = (g: GameState) =>
  g.houses.reduce((s, id) => s + (HOUSE_BY_ID[id]?.xp ?? 0), 0) +
  (g.furniture ?? []).reduce((s, id) => s + (FURNITURE_BY_ID[id]?.xp ?? 0), 0);

export const houseGoldPerMin = (g: GameState) => {
  const baseHouses = g.houses.reduce((s, id) => s + (HOUSE_BY_ID[id]?.goldPerMin ?? 0), 0);
  const furnBase = (g.furniture ?? []).reduce((s, id) => s + (FURNITURE_BY_ID[id]?.goldPerMin ?? 0), 0);
  return baseHouses + Math.round(furnBase * (1 + bestHouseLuxuryMult(g)));
};

export const houseHp = (g: GameState) => {
  const baseHouses = g.houses.reduce((s, id) => s + (HOUSE_BY_ID[id]?.hp ?? 0), 0);
  const furnBase = (g.furniture ?? []).reduce((s, id) => s + (FURNITURE_BY_ID[id]?.hp ?? 0), 0);
  return baseHouses + Math.round(furnBase * (1 + bestHouseLuxuryMult(g)));
};

export const houseCombatStats = (g: GameState) => ({
  atk: (g.furniture ?? []).reduce((s, id) => s + (FURNITURE_BY_ID[id]?.atk ?? 0), 0),
  def: (g.furniture ?? []).reduce((s, id) => s + (FURNITURE_BY_ID[id]?.def ?? 0), 0),
});

// ---------------- Chăn nuôi & Thú y

export function buyAnimal(g: GameState, kind: string): string {
  const a = ANIMALS[kind];
  if (!a) fail('Không có loại vật nuôi này');
  if (g.animals.length >= MAX_ANIMALS) fail(`Trang trại đã đầy (${MAX_ANIMALS} con)`);
  spendGold(g, a.price);
  g.animals.push({
    uid: ++g.seq,
    kind,
    fed: false,
    watered: false,
    vaccinated: false,
    clean: true,
    sick: false,
    readyAt: 0,
  });
  return `${a.emoji} Đã mua ${a.name} — hãy chích ngừa 💉 và cho ăn 🍽️ để bắt đầu nhé!`;
}

export type AnimalStatus = 'sick' | 'vaccine' | 'hungry' | 'dirty' | 'growing' | 'ready';

export function animalStatus(g: GameState, uid: number, now: number): AnimalStatus {
  const a = g.animals.find((x) => x.uid === uid);
  if (!a) return 'hungry';
  if (a.sick) return 'sick';
  if (a.vaccinated === false) return 'vaccine';
  if (!a.fed) return 'hungry';
  if (a.clean === false) return 'dirty';
  return now >= a.readyAt ? 'ready' : 'growing';
}

/** 💊 Chữa bệnh cho vật nuôi bị ốm sốt */
export function cureAnimal(g: GameState, uid: number): string {
  const a = g.animals.find((x) => x.uid === uid);
  if (!a) fail('Không tìm thấy vật nuôi');
  const def = ANIMALS[a.kind];
  if (!a.sick) fail(`${def.name} đang khỏe mạnh, không cần thuốc trị bệnh`);
  if (itemCount(g, 'vet_medicine') > 0) removeItem(g, 'vet_medicine', 1);
  else spendGold(g, 25);
  a.sick = false;
  a.vaccinated = true;
  return `💊 Đã tiêm thuốc đặc trị — ${def.emoji} ${def.name} đã khỏi bệnh hoàn toàn!`;
}

/** 💉 Chích ngừa vắc-xin phòng dịch cho vật nuôi */
export function vaccinateAnimal(g: GameState, uid: number): string {
  const a = g.animals.find((x) => x.uid === uid);
  if (!a) fail('Không tìm thấy vật nuôi');
  const def = ANIMALS[a.kind];
  if (a.sick) fail(`${def.name} đang bị ốm — hãy tiêm Thuốc đặc trị 💊 trước!`);
  if (a.vaccinated !== false) fail(`${def.name} đã được chích ngừa trong lứa này rồi`);
  if (itemCount(g, 'vet_vaccine') > 0) removeItem(g, 'vet_vaccine', 1);
  else spendGold(g, 15);
  a.vaccinated = true;
  return `💉 Đã chích ngừa vắc-xin phòng bệnh cho ${def.emoji} ${def.name}!`;
}

/** 🍽️ Cho vật nuôi ăn (dùng nông sản đúng khẩu phần hoặc Cám tổng hợp) */
export function feedAnimal(g: GameState, uid: number, now: number): string {
  const a = g.animals.find((x) => x.uid === uid);
  if (!a) fail('Không tìm thấy vật nuôi');
  const def = ANIMALS[a.kind];
  if (a.sick) fail(`${def.name} đang bị ốm 🤒 — hãy chữa bệnh trước khi cho ăn`);
  if (a.vaccinated === false) fail(`Cần chích ngừa vắc-xin 💉 cho ${def.name} trước khi vỗ béo!`);
  if (a.fed) fail(`${def.name} đã no bụng rồi`);
  const hasCrops = Object.entries(def.feed).every(([id, n]) => itemCount(g, id) >= n);
  if (hasCrops) {
    for (const [id, n] of Object.entries(def.feed)) removeItem(g, id, n);
  } else if (itemCount(g, 'animal_feed') > 0) {
    removeItem(g, 'animal_feed', 1);
  } else {
    const reqText = Object.entries(def.feed).map(([id, n]) => `${ITEMS[id].emoji}${ITEMS[id].name} ×${n}`).join(', ');
    fail(`Cần ${reqText} (hoặc 🌾 Cám dinh dưỡng) để cho ${def.name} ăn`);
  }
  a.fed = true;
  a.watered = true;
  a.readyAt = now + def.cycleSec * 1000;
  return `🍽️ Đã cho ${def.emoji} ${def.name} ăn no & uống nước — ${fmtTime(def.cycleSec * 1000)} nữa thu hoạch!`;
}

/** 🧹 Vệ sinh chuồng trại & tắm rửa cho vật nuôi */
export function cleanAnimal(g: GameState, uid: number, now: number): string {
  const a = g.animals.find((x) => x.uid === uid);
  if (!a) fail('Không tìm thấy vật nuôi');
  const def = ANIMALS[a.kind];
  if (a.clean !== false) fail(`Chuồng của ${def.name} đã sạch sẽ rồi`);
  a.clean = true;
  a.watered = true;
  if (a.fed && a.readyAt > now) {
    a.readyAt = now + Math.round((a.readyAt - now) * 0.85);
  }
  return `🧹 Đã dọn chuồng & tắm sạch cho ${def.emoji} ${def.name} (tăng tốc +15%)!`;
}

/** Đi tới con vật và bấm: tự động thực hiện bước chăm sóc đang cần hoặc thu sản phẩm */
export function tendAnimal(g: GameState, uid: number, now: number): string {
  const a = g.animals.find((x) => x.uid === uid);
  if (!a) fail('Không tìm thấy vật nuôi');
  const st = animalStatus(g, uid, now);
  if (st === 'sick') return cureAnimal(g, uid);
  if (st === 'vaccine') return vaccinateAnimal(g, uid);
  if (st === 'hungry') return feedAnimal(g, uid, now);
  if (st === 'dirty') return cleanAnimal(g, uid, now);
  const def = ANIMALS[a.kind];
  if (now < a.readyAt) fail(`${def.name} chưa có sản phẩm (${fmtTime(a.readyAt - now)})`);
  addItem(g, def.product, def.qty);
  a.fed = false;
  a.watered = false;
  a.vaccinated = false;
  a.clean = false;
  a.sick = Math.random() < 0.15;
  storyTrack(g, 'ranch');
  return `🧺 Thu hoạch +${def.qty} ${ITEMS[def.product].emoji} ${ITEMS[def.product].name} từ ${def.name}!`;
}

/** Chăm sóc & thu hoạch nhanh tất cả vật nuôi trong chuồng */
export function tendAllAnimals(g: GameState, now: number): string {
  if (!g.animals.length) fail('Chuồng chưa có vật nuôi nào');
  let actions = 0;
  for (const a of g.animals) {
    // mỗi con có thể cần nhiều bước liên tiếp (chữa bệnh -> chích ngừa -> cho ăn -> vệ sinh -> thu hoạch)
    for (let step = 0; step < 4; step++) {
      const st = animalStatus(g, a.uid, now);
      if (st === 'growing') break;
      try {
        tendAnimal(g, a.uid, now);
        actions++;
      } catch (e) {
        if (actions === 0 && step === 0) throw e;
        break;
      }
      if (st === 'ready') break;
    }
  }
  if (!actions) fail('Tất cả vật nuôi đang no khỏe và đang tạo sản phẩm');
  return `🐾 Đã thực hiện ${actions} lượt chăm sóc / thu hoạch chuồng trại!`;
}

export function sellAnimal(g: GameState, uid: number): string {
  const a = g.animals.find((x) => x.uid === uid);
  if (!a) fail('Không tìm thấy vật nuôi');
  const def = ANIMALS[a.kind];
  g.animals = g.animals.filter((x) => x.uid !== uid);
  const refund = Math.round(def.price * 0.5);
  earnGold(g, refund);
  return `Đã bán ${def.emoji} ${def.name} (+🪙${refund})`;
}

// ---------------- Câu cá · Chuỗi Combo · Giải Đấu Giờ · Đột Biến · Khoảnh Khắc

export const COMBO_MAX_LUCK_BONUS = 0.5;

/** Hệ số thưởng theo chuỗi câu liên tiếp (chỉ reset khi hụt / đứt dây thực sự, không reset khi mở túi đồ) */
export function getComboBonus(streak: number): {
  streak: number;
  luckBonus: number;
  goldMult: number;
  xpMult: number;
  luckPct: number;
} {
  const s = Math.max(0, Math.floor(Number(streak) || 0));
  const luckBonus = Math.min(COMBO_MAX_LUCK_BONUS, s * 0.04);
  const goldMult = 1 + Math.min(0.4, s * 0.03);
  const xpMult = 1 + Math.min(0.5, s * 0.04);
  return { streak: s, luckBonus, goldMult, xpMult, luckPct: Math.round(luckBonus * 100) };
}

/** Đặt lại chuỗi hiện tại về 0 khi cá sổng / đứt dây (giữ nguyên kỷ lục `best`) */
export function resetFishingCombo(g: GameState): void {
  if (!g.fishingCombo) {
    g.fishingCombo = { streak: 0, best: 0, lastAt: 0 };
    return;
  }
  g.fishingCombo.streak = 0;
}

function incrementFishingCombo(g: GameState, now: number): { streak: number; best: number } {
  const cur = g.fishingCombo ?? { streak: 0, best: 0, lastAt: 0 };
  const streak = Math.max(0, Math.floor(cur.streak || 0)) + 1;
  const best = Math.max(Math.floor(cur.best || 0), streak);
  g.fishingCombo = { streak, best, lastAt: now };
  return { streak, best };
}

/** Đồng bộ trạng thái Giải Đấu Theo Giờ (tự reset khi sang giờ mới) */
export function ensureDerbyState(g: GameState, now: number = Date.now()): DerbyProgressState {
  const info = getHourlyDerby(now);
  if (!g.derby || g.derby.hourKey !== info.hourKey) {
    g.derby = { hourKey: info.hourKey, progress: 0, claimed: [] };
  }
  if (!Array.isArray(g.derby.claimed)) g.derby.claimed = [];
  return g.derby;
}

function advanceDerbyProgress(
  g: GameState,
  caught: CaughtFish,
  now: number,
): { progress: number; newlyReadyTiers: number[] } | undefined {
  const info = getHourlyDerby(now);
  const st = ensureDerbyState(g, now);
  if (!info.active) return undefined;

  const before = st.progress;
  let delta = 0;
  if (info.kind === 'fish_count') delta = 1;
  else if (info.kind === 'total_kg') delta = caught.kg;
  else if (info.kind === 'rare_count') delta = caught.rarity !== 'common' ? 1 : 0;

  if (delta <= 0) return { progress: st.progress, newlyReadyTiers: [] };
  st.progress = Math.round((st.progress + delta) * 100) / 100;

  const newlyReadyTiers: number[] = [];
  for (const t of info.tiers) {
    if (before < t.target && st.progress >= t.target && !st.claimed.includes(t.tier)) {
      newlyReadyTiers.push(t.tier);
    }
  }
  return { progress: st.progress, newlyReadyTiers };
}

/** Nhận thưởng 1 trong 3 rương mốc (0 | 1 | 2) của Giải Đấu Câu Cá Theo Giờ */
export function claimDerbyMilestone(
  g: GameState,
  tierIndex: number,
  now: number = Date.now(),
): { ok: boolean; msg: string; reward?: Reward; titleUnlocked?: string; newMoment?: TrophyMoment } {
  const info = getHourlyDerby(now);
  const tier = info.tiers[tierIndex];
  if (!tier) return { ok: false, msg: 'Mốc thưởng giải đấu không hợp lệ' };
  const st = ensureDerbyState(g, now);
  if (st.claimed.includes(tier.tier)) {
    return { ok: false, msg: `Bạn đã nhận ${tier.label} trong giờ này rồi!` };
  }
  if (st.progress < tier.target) {
    return {
      ok: false,
      msg: `Chưa đạt mốc ${tier.target} ${info.unit} (hiện ${info.kind === 'total_kg' ? st.progress.toFixed(1) : Math.floor(st.progress)}/${tier.target})`,
    };
  }
  st.claimed.push(tier.tier);
  const hadTitle = tier.titleReward ? g.titles.owned.includes(tier.titleReward) : true;
  giveReward(g, tier.reward);

  let titleUnlocked: string | undefined;
  let newMoment: TrophyMoment | undefined;
  if (tier.titleReward && !hadTitle) {
    titleUnlocked = tier.titleReward;
  }
  if (tier.tier === 2) {
    // Mốc 3 Giải Đấu Giờ luôn thưởng thêm +1 Cổ Vật Phù Phép!
    g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + 1;
    const z = FISHING_ZONES[0];
    newMoment = recordTrophyMoment(g, {
      kind: 'derby',
      createdAt: now,
      zoneId: z.id,
      zoneName: z.name,
      mapId: z.mapId,
      mapName: MAP_DISPLAY_NAME[z.mapId],
      title: `Quán Quân Giải Giờ · ${info.title}`,
      caption: `Hoàn thành trọn vẹn ${tier.target} ${info.unit} và mở ${tier.label}!`,
    });
  }
  return {
    ok: true,
    msg: `🏆 Đã mở ${tier.label}: ${rewardText(tier.reward)}${tier.tier === 2 ? ' · +1 🔮 Cổ Vật Phù Phép' : ''}!`,
    reward: tier.reward,
    titleUnlocked,
    newMoment,
  };
}

/** Lấy dòng Phù Phép đang gắn trên cần câu (mặc định là cần đang cầm) */
export function getRodEnchant(g: GameState, rodId?: string): RodEnchantDef | null {
  const id = rodId ?? g.fishingGear?.rod;
  if (!id) return null;
  const encId = g.rodEnchants?.[id];
  return encId ? ROD_ENCHANT_BY_ID[encId] ?? null : null;
}

/** Lấy Vật Tổ Thời Tiết đang kích hoạt (null nếu đã hết hạn) */
export function getActiveTotem(
  g: GameState,
  now: number = Date.now(),
): (WeatherTotemDef & { expiresAt: number; remainingMs: number }) | null {
  const cur = g.activeTotem;
  if (!cur || !cur.id || !Number.isFinite(cur.expiresAt) || cur.expiresAt <= now) return null;
  const def = WEATHER_TOTEM_BY_ID[cur.id];
  if (!def) return null;
  return {
    ...def,
    expiresAt: cur.expiresAt,
    remainingMs: Math.max(0, cur.expiresAt - now),
  };
}

/** Tính giá bán vàng thực tế của 1 con cá (cộng Triều Vàng +35%, Mùa Thu +25%, Cá Hot Chợ Nổi ×1.85–2.2, Thông Thạo Thế Giới) */
export function effectiveFishSellGold(
  fish: Pick<CaughtFish, 'priceGold' | 'priceGems'> & Partial<Pick<CaughtFish, 'id' | 'zoneId'>>,
  now: number = Date.now(),
  g?: GameState,
): {
  baseGold: number;
  finalGold: number;
  goldenTideActive: boolean;
  autumnBonus: boolean;
  hotFishMult: number;
  bonusGold: number;
} {
  // Chỉ cá Thần Thoại thuần giá Kim Cương gốc (gemPrice >= 50) mới bán thuần lấy Kim Cương;
  // còn cá Khổng lồ hiếm/đột biến được thưởng THÊM +2 Kim Cương KHÔNG BAO GIỜ bị mất giá Vàng!
  const pureGemFish = Boolean(fish.priceGems && fish.priceGems >= 50);
  if (pureGemFish) {
    return { baseGold: 0, finalGold: 0, goldenTideActive: false, autumnBonus: false, hotFishMult: 1, bonusGold: 0 };
  }
  const tide = getGoldenTideStatus(now);
  const season = getCurrentSeason(now);
  const autumnBonus = season.id === 'autumn';
  const hotOffer = fish.id ? getDailyHotFish(now).byId[fish.id] : undefined;
  const hotFishMult = hotOffer ? hotOffer.mult : 1;
  const zone = fish.zoneId ? ZONE_BY_ID[fish.zoneId] : undefined;
  const masteryGold = g && zone ? getWorldMasteryBuffs(g, zone.mapId).goldBonus : 0;
  const cosGold = g ? cosmeticBonus(g).gold ?? 0 : 0;

  const baseGold = Math.max(0, Math.floor(fish.priceGold || 0));
  const mult =
    (tide.active ? tide.sellMult : 1) *
    (autumnBonus ? 1.25 : 1) *
    hotFishMult *
    (1 + masteryGold + Math.min(0.45, cosGold));
  const finalGold = mult > 1 ? Math.round(baseGold * mult) : baseGold;
  return {
    baseGold,
    finalGold,
    goldenTideActive: tide.active,
    autumnBonus,
    hotFishMult,
    bonusGold: Math.max(0, finalGold - baseGold),
  };
}

/** Quay đột biến cá kết hợp đầy đủ Phù Phép (Ban Phước/Thần Thánh) & Vật Tổ (Bão Đột Biến/Đêm Sao) */
function rollMutationWithPhase4Boosts(
  opts: {
    zoneId: number;
    mapId: string;
    nowMs: number;
    perfectHook: boolean;
    hotspot: boolean;
    goldenSpot?: boolean;
    comboStreak: number;
    luckBonus: number;
  },
  enchant: RodEnchantDef | null,
  totem: WeatherTotemDef | null,
): FishMutationId | undefined {
  const encMult = enchant?.mutationMult ?? 1;
  const totMult = totem?.mutationMult ?? 1;
  const totalExtraMult = encMult * totMult;
  const extraLuck = Math.min(1, opts.luckBonus + (totalExtraMult > 1 ? Math.min(0.6, (totalExtraMult - 1) * 0.35) : 0));

  const first = rollFishMutation({ ...opts, luckBonus: extraLuck });
  if (first) return first;

  // Vật Tổ Đêm Sao: tăng cường tỉ lệ Đột Biến Tinh Vân (×1.6)
  if (totem?.nebulaMult && totem.nebulaMult > 1 && Math.random() < 0.055 * (opts.perfectHook ? 1.5 : 1) * (opts.hotspot ? 1.3 : 1)) {
    return 'nebula';
  }

  // Nếu có Phù Phép Ban Phước/Thần Thánh hoặc Vật Tổ Bão Đột Biến: quay thêm lượt bảo chứng tỷ lệ nhân thực!
  if (totalExtraMult > 1.15) {
    const extraPasses = Math.min(2, Math.floor(totalExtraMult - 0.15));
    for (let i = 0; i < extraPasses; i++) {
      const retry = rollFishMutation({ ...opts, luckBonus: extraLuck });
      if (retry) return retry;
    }
    const frac = (totalExtraMult - 1) - Math.floor(totalExtraMult - 1);
    if (frac > 0.05 && Math.random() < frac) {
      return rollFishMutation({ ...opts, luckBonus: extraLuck });
    }
  }
  return undefined;
}

function grantPrestigeCatchTitles(
  g: GameState,
  mapId: string,
  mutation: FishMutationId | undefined,
  titlesOut: string[],
) {
  const giveIfNew = (id: string) => {
    if (!g.titles.owned.includes(id)) {
      grantTitle(g, id);
      titlesOut.push(id);
    }
  };
  if (mapId === 'sunset_mirage') giveIfNew('title_sunset_traveler');
  if (mapId === 'starfall_abyss') giveIfNew('title_starfall_voyager');
  if (mutation) {
    if (mutation === 'solar' || mutation === 'nebula') {
      giveIfNew('title_mutation_hunter');
    } else {
      const bagMut = (g.fishing.fishBag ?? []).filter((x) => !!x.mutation).length;
      const memMut = (g.memories ?? []).filter((x) => !!x.mutation).length;
      if (Math.max(bagMut, memMut) >= 5) giveIfNew('title_mutation_hunter');
    }
  }
}

function maybeRecordCatchMoment(
  g: GameState,
  caught: CaughtFish,
  prevBestCm: number,
  isNewRecord: boolean,
  now: number,
): TrophyMoment | undefined {
  const zone = ZONE_BY_ID[caught.zoneId] ?? FISHING_ZONES[0];
  const mapId = zone.mapId;
  const mapName = MAP_DISPLAY_NAME[mapId] ?? 'Vịnh Thanh Bình';
  const mut = caught.mutation ? FISH_MUTATIONS[caught.mutation] : null;

  let kind: TrophyMoment['kind'] | null = null;
  let title = caught.name;
  let caption = `${caught.cm.toFixed(1)} cm · ${caught.kg.toFixed(2)} kg tại ${zone.name}`;

  if (caught.isSuperRare || caught.rarity === 'mythic') {
    kind = 'mythic';
    title = mut ? `${mut.emoji} ${caught.name} (${mut.shortName})` : caught.name;
    caption = `Kỳ tích Thần Thoại ${caught.cm.toFixed(1)}cm (${caught.kg.toFixed(2)}kg)${caught.perfectHook ? ' · ⚡ Giật Hoàn Hảo' : ''}!`;
  } else if (mut) {
    kind = 'mutation';
    title = `${mut.emoji} ${caught.name} · ${mut.shortName}`;
    caption = `Đột biến quý ×${mut.priceMult} giá trị · ${caught.cm.toFixed(1)}cm (${caught.kg.toFixed(2)}kg)`;
  } else if (caught.rarity === 'legendary') {
    kind = 'legendary';
    caption = `Huyền Thoại ${caught.cm.toFixed(1)}cm (${caught.kg.toFixed(2)}kg)${isNewRecord ? ' · 🏅 Kỷ lục mới' : ''}`;
  } else if (caught.rarity === 'epic' && prevBestCm <= 0) {
    kind = 'first_epic';
    caption = `Lần đầu chinh phục loài Sử Thi ${caught.cm.toFixed(1)}cm tại ${zone.name}!`;
  } else if (isNewRecord && ((prevBestCm > 0 && caught.rarity !== 'common') || caught.cm >= 150)) {
    kind = 'record';
    title = `Kỷ lục ${caught.name}`;
    caption = prevBestCm > 0
      ? `Phá kỷ lục cũ (${prevBestCm.toFixed(1)}cm → ${caught.cm.toFixed(1)}cm · ${caught.kg.toFixed(2)}kg)!`
      : `Cú kéo khổng lồ ${caught.cm.toFixed(1)}cm (${caught.kg.toFixed(2)}kg)!`;
  }

  if (!kind) return undefined;

  return recordTrophyMoment(g, {
    kind,
    createdAt: now,
    fishId: caught.id,
    fishName: caught.name,
    fishEmoji: caught.emoji,
    rarity: caught.rarity,
    mutation: caught.mutation,
    cm: caught.cm,
    kg: caught.kg,
    priceGold: caught.priceGold,
    zoneId: zone.id,
    zoneName: zone.name,
    mapId,
    mapName,
    title,
    caption,
  });
}

export interface FishingContext {
  night: boolean;
  rain: boolean;
  privatePond: boolean;
  /** tích hệ số cá hiếm của cần câu × mồi */
  rareMult: number;
  /** hệ số siêu hiếm cho cá Mythic 0.00001% -> đến 1% khi dùng cần + mồi VIP */
  superRareMult?: number;
  /** tổng hệ số đẩy kích thước của cần + mồi */
  sizeBonus: number;
  /** Vùng câu cá (1..22 trên 6 thế giới) */
  zoneId?: number;
  now?: number;
  /** true nếu thả phao vào Điểm Sủi Bọt Cá Hiếm */
  hotspot?: boolean;
  /** chuỗi câu liên tiếp hiện tại */
  comboStreak?: number;
  /** true nếu đang ở gần Lửa Trại (+15% hiếm) */
  nearCampfire?: boolean;
  /** ID Vật Tổ Thời Tiết đang kích hoạt (ghi đè mưa/đêm & tăng tỉ lệ hiếm) */
  totemId?: WeatherTotemId | null;
  /** Hệ số thưởng thêm từ Đèn Thuyền / Thông Thạo Thế Giới / Bóng Cá Mục Tiêu */
  extraRareMult?: number;
  /** Tầng nước thả phao (surface / mid / deep) */
  depth?: FishingDepthId;
  /** ✨ true nếu đang hưởng buff Điểm Câu Hoàng Kim 3 phút từ Kho Báu Trôi Dạt (Phase 7) */
  goldenSpot?: boolean;
  /** 🏴‍☠️ alias từ FishingRequest.salvageBoost */
  salvageBoost?: boolean;
  /** ⛵/🐾/🎆/🤝 Bonus hiếm bổ sung từ Phase 8 (nếu gọi rollFish độc lập không qua spendBait) */
  boatRareBonus?: number;
  petRareBonus?: number;
  blessingRareBonus?: number;
  partyRareBonus?: number;
}

export interface FishRoll {
  fish: FishDef & { zoneId?: number; isSuperRare?: boolean; gemPrice?: number; season?: string; titleReward?: string };
  cm: number;
  /** 0..1 vị trí trong khoảng kích thước của loài */
  pct: number;
  tier: number;
  zoneId: number;
  season: SeasonId;
  isSuperRare?: boolean;
}

export function rollFish(ctx: FishingContext): FishRoll {
  const now = ctx.now ?? Date.now();
  const seasonInfo = getCurrentSeason(now);
  const zoneId = ctx.zoneId && ZONE_BY_ID[ctx.zoneId] ? ctx.zoneId : 1;
  const zone = ZONE_BY_ID[zoneId] ?? FISHING_ZONES[0];

  // 1. Kiểm tra tỉ lệ cá Thần Thoại / Cực Hiếm:
  // Áp dụng các hệ số môi trường ĐÚNG 1 LẦN duy nhất tại đây (không bị nhân đôi từ spendBait!)
  const totem = ctx.totemId ? WEATHER_TOTEM_BY_ID[ctx.totemId] : null;
  const micro = getActiveMicroEvent(now);
  const effectiveNight = ctx.night || Boolean(totem?.forceNight);
  const effectiveRain = ctx.rain || Boolean(totem?.forceRain);
  const timedBoost = isTimedMap(zone.mapId) ? TIMED_MAPS_CONFIG[zone.mapId].rareMult : 1;
  const hotspotBoost = ctx.hotspot ? 1.4 : 1;
  const campfireBoost = ctx.nearCampfire ? 1.15 : 1;
  const totemRareBoost = 1 + (totem?.rareBonus ?? 0);
  const comboBoost = 1 + getComboBonus(ctx.comboStreak ?? 0).luckBonus;
  const winterBoost = seasonInfo.id === 'winter' ? 1.2 : 1;
  const microRareBoost = micro.active ? micro.event.rareMult : 1;
  const depthDef = FISHING_DEPTHS[ctx.depth ?? 'mid'] ?? FISHING_DEPTHS.mid;
  const extraRare = ctx.extraRareMult ?? 1;
  const goldenActive = Boolean(ctx.goldenSpot || ctx.salvageBoost);
  const goldenRareBoost = goldenActive ? GOLDEN_SPOT_RARE_MULT : 1;
  const phase8RareBoost =
    1 +
    Math.max(0, ctx.boatRareBonus ?? 0) +
    Math.max(0, ctx.petRareBonus ?? 0) +
    Math.max(0, ctx.blessingRareBonus ?? 0) +
    Math.max(0, ctx.partyRareBonus ?? 0);
  const envMult =
    timedBoost *
    hotspotBoost *
    campfireBoost *
    totemRareBoost *
    comboBoost *
    winterBoost *
    microRareBoost *
    depthDef.rareMult *
    extraRare *
    goldenRareBoost *
    phase8RareBoost;
  const effectiveRareMult = ctx.rareMult * envMult;

  const superMult = (ctx.superRareMult ?? 1 + ctx.rareMult * 5) * envMult * (goldenActive ? GOLDEN_SPOT_SUPER_MULT / GOLDEN_SPOT_RARE_MULT : 1);
  const superRareRate = Math.min(0.01, SUPER_RARE_CHANCE * superMult * 10);
  if (Math.random() < superRareRate) {
    // 30% cơ hội gọi Thần Ngư Mùa hiện tại, 70% gọi Thần Ngư bản địa của vùng câu
    const seasonMythic = FISH.find((f) => f.isSuperRare && f.season === seasonInfo.id);
    const zoneMythic = FISH.find((f) => f.id === zone.superRareFishId);
    const superFish =
      (seasonMythic && Math.random() < 0.3 ? seasonMythic : zoneMythic) ??
      seasonMythic ??
      FISH.find((f) => f.isSuperRare);
    if (superFish) {
      const pct = 0.85 + Math.random() * 0.15;
      const cm = Math.round((superFish.cm[0] + (superFish.cm[1] - superFish.cm[0]) * pct) * 10) / 10;
      return {
        fish: superFish,
        cm,
        pct,
        tier: sizeTierOf(pct),
        zoneId,
        season: seasonInfo.id,
        isSuperRare: true,
      };
    }
  }

  // 2. Lọc danh sách cá khả dụng:
  const candidateFish = FISH.filter((f) => {
    if (f.isSuperRare) return false;
    if (f.season && f.season !== seasonInfo.id) return false;
    if (f.zoneId && f.zoneId !== zoneId && f.zoneId !== 0) return false;
    return true;
  });

  const pool = candidateFish.length > 0 ? candidateFish : FISH.filter((f) => !f.isSuperRare);

  // Phân đường cong tỉ lệ theo từng phẩm cấp (Rare / Epic / Legendary) để cần xịn & mồi VIP thật sự khác biệt!
  const privateMult = ctx.privatePond ? 2.4 : 1;
  const clampedRare = Math.max(0.5, effectiveRareMult * privateMult);
  const weights = pool.map((f) => {
    let w = f.weight;
    if (f.night) w *= effectiveNight ? 4 : 0.4;
    if (f.rain) w *= effectiveRain ? 5 : 0.4;
    const spRarity = FISH_SPECIES_BY_ID[f.id]?.rarity;
    if (spRarity === 'legendary') w *= clampedRare ** 1.2;
    else if (spRarity === 'epic') w *= clampedRare ** 0.98;
    else if (spRarity === 'rare' || f.rare) w *= clampedRare ** 0.72;
    if (f.season === seasonInfo.id) w *= 2.3;
    // Ưu tiên cá độc quyền của bản đồ khung giờ để cảm giác săn cực đã
    if (isTimedMap(zone.mapId) && f.zoneId === zoneId) w *= 2.6;
    return w;
  });

  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  let fish = pool[0];
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) {
      fish = pool[i];
      break;
    }
  }

  // cần + mồi + tầng nước + mùa Hạ + tiểu sự kiện càng xịn, kích thước càng lệch về phía to
  const summerSizeBonus = seasonInfo.id === 'summer' ? 0.16 : 0;
  const microSizeBonus = micro.active ? micro.event.sizeBonus : 0;
  const totalSizeBonus = Math.max(0, ctx.sizeBonus + depthDef.sizeBonus + summerSizeBonus + microSizeBonus);
  const pct = Math.random() ** (1 / (1 + totalSizeBonus));
  const cm = Math.round((fish.cm[0] + (fish.cm[1] - fish.cm[0]) * pct) * 10) / 10;
  return {
    fish,
    cm,
    pct,
    tier: sizeTierOf(pct),
    zoneId,
    season: seasonInfo.id,
    isSuperRare: false,
  };
}

export interface CastInfo {
  rareMult: number;
  superRareMult?: number;
  sizeBonus: number;
  /** thời gian chờ cá cắn (ms) */
  waitMs: number;
  /** cá rỉa mồi rồi chạy */
  emptyBite: boolean;
  miss: number;
  /** Thông tin Hợp Mồi nếu mồi ăn khớp với vùng câu / thời tiết */
  baitAffinityLabel?: string;
  /** ✨ true nếu vùng câu đang có Điểm Câu Hoàng Kim 3 phút */
  goldenSpot?: boolean;
}

/** Tổng hợp chỉ số bộ đồ câu đang trang bị (Cần + Máy quay + Phao câu + Phù phép cần câu!) */
export function activeTackle(g: GameState) {
  const rod = ROD_BY_ID[g.fishingGear.rod] ?? ROD_BY_ID.rod_bamboo;
  const reel = REEL_BY_ID[g.fishingGear.reel ?? 'reel_wood'] ?? REEL_BY_ID.reel_wood;
  const bobber = BOBBER_BY_ID[g.fishingGear.bobber ?? 'bobber_classic'] ?? BOBBER_BY_ID.bobber_classic;
  const enchant = getRodEnchant(g, rod.id);
  return {
    rod,
    reel,
    bobber,
    enchant,
    zone: rod.zone + reel.zoneBonus + (enchant?.zoneBonus ?? 0),
    slow: rod.slow * reel.slowMult,
    bite: rod.bite * reel.biteMult * bobber.biteMult * (enchant?.biteMult ?? 1),
    rare: rod.rare * reel.rareMult * bobber.rareMult * (1 + (enchant?.rareBonus ?? 0)),
    size: rod.size + bobber.sizeBonus + (enchant?.sizeBonus ?? 0),
    miss: rod.miss * reel.snapMult * (enchant?.missMult ?? 1),
    perfectMsBonus: enchant?.perfectMsBonus ?? 0,
    enchantGoldBonus: enchant?.goldBonus ?? 0,
    enchantXpBonus: enchant?.xpBonus ?? 0,
    enchantMutationMult: enchant?.mutationMult ?? 1,
  };
}

/** Mua và lắp Máy Câu / Lẫy Quay mới */
export function buyReel(g: GameState, id: string): string {
  const r = REEL_BY_ID[id];
  if (!r) fail('Không có máy câu này');
  if (!g.fishingGear.reels) g.fishingGear.reels = ['reel_wood'];
  if (g.fishingGear.reels.includes(id)) {
    g.fishingGear.reel = id;
    return `⚙️ Đã lắp ${r.name}`;
  }
  if (r.priceGems && r.priceGems > 0) spendGems(g, r.priceGems);
  else if (r.priceGold && r.priceGold > 0) spendGold(g, r.priceGold);
  g.fishingGear.reels.push(id);
  g.fishingGear.reel = id;
  return `⚙️ Đã mua & lắp ${r.name}!`;
}

export function equipReel(g: GameState, id: string): string {
  const r = REEL_BY_ID[id];
  if (!r || !(g.fishingGear.reels ?? ['reel_wood']).includes(id)) fail('Bạn chưa sở hữu máy câu này');
  g.fishingGear.reel = id;
  return `⚙️ Đã lắp ${r.name}`;
}

/** Mua và lắp Phao Câu mới */
export function buyBobber(g: GameState, id: string): string {
  const b = BOBBER_BY_ID[id];
  if (!b) fail('Không có phao câu này');
  if (!g.fishingGear.bobbers) g.fishingGear.bobbers = ['bobber_classic', 'bobber_gourd'];
  if (g.fishingGear.bobbers.includes(id)) {
    g.fishingGear.bobber = id;
    return `🎈 Đã lắp ${b.name}`;
  }
  if (b.priceGems && b.priceGems > 0) spendGems(g, b.priceGems);
  else if (b.priceGold && b.priceGold > 0) spendGold(g, b.priceGold);
  g.fishingGear.bobbers.push(id);
  g.fishingGear.bobber = id;
  return `🎈 Đã mua & lắp ${b.name}!`;
}

export function equipBobber(g: GameState, id: string): string {
  const b = BOBBER_BY_ID[id];
  if (!b || !(g.fishingGear.bobbers ?? ['bobber_classic']).includes(id)) fail('Bạn chưa sở hữu phao này');
  g.fishingGear.bobber = id;
  return `🎈 Đã lắp ${b.name}`;
}

/** Thả câu: tốn 1 mồi, tính trước thời gian chờ & chỉ số cơ bản (không nhân đôi hệ số môi trường với rollFish!) */
export function spendBait(
  g: GameState,
  baitId: string,
  powerBonus = 0,
  opts?: {
    hotspot?: boolean;
    nearCampfire?: boolean;
    now?: number;
    zoneId?: number;
    night?: boolean;
    rain?: boolean;
    depth?: FishingDepthId;
    onBoat?: boolean;
    partyMemberCount?: number;
  },
): CastInfo {
  const bait = BAIT_BY_ID[baitId];
  if (!bait) fail('Mồi không hợp lệ');
  if (itemCount(g, baitId) < 1) fail('Hết mồi rồi — mua ở Tiệm Câu Cá Ông Năm');
  removeItem(g, baitId, 1);
  const now = opts?.now ?? Date.now();
  const t = activeTackle(g);
  const totem = getActiveTotem(g, now);
  const season = getCurrentSeason(now);
  const micro = getActiveMicroEvent(now);
  const depthDef = FISHING_DEPTHS[opts?.depth ?? g.selectedDepth ?? 'mid'] ?? FISHING_DEPTHS.mid;
  const affinity = checkBaitAffinity(baitId, opts?.zoneId ?? 1, Boolean(opts?.night), Boolean(opts?.rain));
  const zoneForGolden = ZONE_BY_ID[opts?.zoneId ?? 1] ?? FISHING_ZONES[0];
  const goldenSpotActive = Boolean(getActiveGoldenSpotBuff(g, zoneForGolden.mapId, opts?.zoneId, now));
  const boatDef = getEquippedBoat(g);
  const petBonus = getActivePetFishingBonuses(g);
  const roomBlessing = getActiveRoomBlessing(g, now);
  const blessingDef = roomBlessing ? ROOM_BLESSING_BY_ID[roomBlessing.kind] : null;
  const partyBonus = getPartyBonusSummary(opts?.partyMemberCount ?? 0);
  const phase8RareBonus =
    (opts?.onBoat ? boatDef.deepRareBonus : 0) +
    petBonus.rareBonus +
    (blessingDef?.rareBonus ?? 0) +
    partyBonus.rareBonus;
  const blessingBiteMult = blessingDef?.biteMult ?? 1.0;

  const castFast = 1 - Math.min(0.28, powerBonus * 0.28);
  const hotspotFast = opts?.hotspot ? 0.72 : 1.0;
  const goldenFast = goldenSpotActive ? 0.78 : 1.0;
  const campfireFast = opts?.nearCampfire ? 0.85 : 1.0;
  const totemFast = totem?.biteMult ?? 1.0;
  // Nội tại Mùa Xuân: tăng 20% tốc độ cắn câu ban ngày!
  const springDayFast = season.id === 'spring' && !opts?.night ? 0.8 : 1.0;
  // Buff món ăn Hải Sản 'bite' & Tiểu Sự Kiện
  const foodBiteFast = 1 - Math.min(0.45, buffValue(g, 'bite', now));
  const microFast = micro.active ? micro.event.biteMult : 1.0;

  const raw = BITE_MIN_SEC + Math.random() * (14 - BITE_MIN_SEC);
  const waitMs =
    Math.min(
      BITE_MAX_SEC,
      Math.max(
        1.5,
        raw *
          t.bite *
          bait.bite *
          castFast *
          hotspotFast *
          goldenFast *
          campfireFast *
          totemFast *
          blessingBiteMult *
          springDayFast *
          foodBiteFast *
          microFast *
          affinity.biteMult *
          depthDef.biteMult,
      ),
    ) * 1000;

  // Chỉ tính luck từ buff + hạng ngư thủ + powerBonus + baitAffinity + Phase 8 ở đây; hotspot/campfire/totem/combo/goldenSpot được cộng 1 lần trong rollFish!
  const careerRank = getAnglerCareerRank(g);
  const luck = buffValue(g, 'luck', now) + careerRank.current.luckBonus;
  const foodSize = buffValue(g, 'size', now);
  const phase8RareMult = 1 + phase8RareBonus;
  const superMult = (bait.superRareMult ?? 1) * t.rare * (1 + luck) * affinity.rareMult * phase8RareMult;
  return {
    rareMult: bait.rare * t.rare * (1 + luck + powerBonus * 0.25) * affinity.rareMult * phase8RareMult,
    superRareMult: superMult,
    sizeBonus: t.size + bait.size + luck + foodSize + powerBonus * 0.2 + (opts?.hotspot ? 0.12 : 0) + (goldenSpotActive ? 0.16 : 0),
    waitMs,
    emptyBite: Math.random() < EMPTY_BITE * t.miss * (opts?.hotspot || goldenSpotActive ? 0.3 : 0.55),
    miss: t.miss,
    baitAffinityLabel: affinity.matched ? affinity.label : undefined,
    goldenSpot: goldenSpotActive,
  };
}

/** cá to + cần yếu dễ đứt dây hơn */
export const lineSnapChance = (pct: number, miss: number) => LINE_SNAP * miss * (0.4 + pct * 1.6);

export interface CatchResult {
  msg: string;
  points: number;
  bonus: number;
  record: boolean;
  titles: string[];
  rankOvertake?: FishOvertakeInfo;
  caught?: CaughtFish;
  mutation?: FishMutationId;
  perfectHook?: boolean;
  comboStreak?: number;
  comboBest?: number;
  newMoment?: TrophyMoment;
  derbyUpdated?: { progress: number; newlyReadyTiers: number[] };
  /** true nếu cú kéo vừa nhặt thêm +1 🔮 Cổ Vật Phù Phép! */
  relicDropped?: boolean;
  /** 👑 Vương miện kích thước vừa đạt được (nếu mới) */
  crownEarned?: 'king' | 'mini';
  /** 🍾 Chai Thư Đại Dương vừa vớt được */
  bottleFound?: OceanBottleDef;
  /** 🗺️ Thông báo giải mã Kho Báu thành công */
  treasureClaimedMsg?: string;
  /** ⭐ Sao Tinh Thông Loài hiện tại (1..3) */
  speciesStar?: 0 | 1 | 2 | 3;
  /** true nếu vừa lên bậc Sao Tinh Thông Loài mới! */
  speciesStarUp?: boolean;
  /** Tổng số lần đã câu được loài cá này */
  speciesCount?: number;
  /** 🎫 Điểm & Xu Vé Sự Kiện vừa cộng thêm từ Derby / Frenzy / Timed Map / Điểm Hoàng Kim */
  eventPointsEarned?: number;
  eventTokensEarned?: number;
}

export interface ServerCatchResult {
  titles: string[];
  rankOvertake?: FishOvertakeInfo;
  caught?: CaughtFish;
  mutation?: FishMutationId;
  perfectHook?: boolean;
  comboStreak?: number;
  comboBest?: number;
  newMoment?: TrophyMoment;
  derbyUpdated?: { progress: number; newlyReadyTiers: number[] };
  relicDropped?: boolean;
  crownEarned?: 'king' | 'mini';
  bottleFound?: OceanBottleDef;
  treasureClaimedMsg?: string;
  speciesStar?: 0 | 1 | 2 | 3;
  speciesStarUp?: boolean;
  speciesCount?: number;
  eventPointsEarned?: number;
  eventTokensEarned?: number;
}

function maybeDropEnchantRelic(
  g: GameState,
  rarity: CaughtFish['rarity'],
  hotspot: boolean,
  extraChance = 0,
): boolean {
  let chance = 0;
  if (rarity === 'mythic' || rarity === 'legendary') chance = 0.35;
  else if (rarity === 'epic' || hotspot) chance = 0.12;
  chance = Math.min(0.85, chance + Math.max(0, extraChance));
  if (chance > 0 && Math.random() < chance) {
    g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + 1;
    return true;
  }
  return false;
}

export function catchFish(
  g: GameState,
  roll: {
    id: string;
    cm: number;
    pct: number;
    zoneId?: number;
    season?: SeasonId;
    isSuperRare?: boolean;
    perfectHook?: boolean;
    hotspot?: boolean;
    nearCampfire?: boolean;
    mutation?: FishMutationId;
    depth?: FishingDepthId;
    onBoat?: boolean;
    partyMemberCount?: number;
  },
  now: number = Date.now(),
): CatchResult {
  const prevRank = playerRank(g, now, 'fish');
  const f = FISH_BY_ID[roll.id] ?? FISH[0];
  const tier = SIZE_TIERS[sizeTierOf(roll.pct)];
  const zoneId = roll.zoneId ?? 1;
  const zone = ZONE_BY_ID[zoneId] ?? FISHING_ZONES[0];
  const season = roll.season ?? getCurrentSeason(now).id;
  const isSuper = !!roll.isSuperRare || !!f.isSuperRare;
  const perfectHook = Boolean(roll.perfectHook);
  const hotspot = Boolean(roll.hotspot);
  const enchant = getRodEnchant(g);
  const totem = getActiveTotem(g, now);
  const depthDef = FISHING_DEPTHS[roll.depth ?? g.selectedDepth ?? 'mid'] ?? FISHING_DEPTHS.mid;

  // Cập nhật Tinh Thông Từng Loài (★ / ★★ / ★★★)
  if (!g.fishCounts) g.fishCounts = {};
  const prevSpeciesCount = g.fishCounts[f.id] ?? (g.fishing.best[f.id] ? 1 : 0);
  const nextSpeciesCount = prevSpeciesCount + 1;
  g.fishCounts[f.id] = nextSpeciesCount;
  const prevStar = getSpeciesStarInfo(prevSpeciesCount).stars;
  const starInfo = getSpeciesStarInfo(nextSpeciesCount);
  const speciesStarUp = starInfo.stars > prevStar;

  // Tăng chuỗi câu liên tiếp
  const comboState = incrementFishingCombo(g, now);
  const combo = getComboBonus(comboState.streak);

  // Quay đột biến cá theo thứ tự ưu tiên (nebula > solar > golden > frost > crystal) + Phù phép + Vật Tổ + Món ăn + Mùa Đông + Thông Thạo + Tầng Nước + Sao Loài + Tiểu Sự Kiện
  const masteryBuffs = getWorldMasteryBuffs(g, zone.mapId);
  const boatStats = getBoatStats(g);
  const micro = getActiveMicroEvent(now);
  const winterMutBonus = season === 'winter' ? 0.28 : 0;
  const foodMutBonus = buffValue(g, 'mutation', now);
  const extraMutLuck =
    buffValue(g, 'luck', now) +
    (roll.nearCampfire ? 0.1 : 0) +
    winterMutBonus +
    foodMutBonus +
    masteryBuffs.mutationBonus +
    boatStats.nightMutationBonus +
    depthDef.mutationBonus +
    starInfo.mutationBonus +
    (micro.active ? Math.max(0, micro.event.mutationMult - 1) : 0);

  const goldenSpotActive = Boolean(getActiveGoldenSpotBuff(g, zone.mapId, zoneId, now));
  const petBonus = getActivePetFishingBonuses(g);
  const roomBlessing = getActiveRoomBlessing(g, now);
  const blessingDef = roomBlessing ? ROOM_BLESSING_BY_ID[roomBlessing.kind] : null;
  const partyBonus = getPartyBonusSummary(roll.partyMemberCount ?? 0);
  const phase8GoldMult = 1 + petBonus.sellBonus + (blessingDef?.goldBonus ?? 0) + partyBonus.goldBonus;
  const phase8XpMult = 1 + (blessingDef?.xpBonus ?? 0);
  const phase8MutLuck = petBonus.rareBonus * 0.5 + (blessingDef?.mutationBonus ?? 0);

  const mutation: FishMutationId | undefined =
    roll.mutation ??
    rollMutationWithPhase4Boosts(
      {
        zoneId,
        mapId: zone.mapId,
        nowMs: now,
        perfectHook,
        hotspot,
        goldenSpot: goldenSpotActive,
        comboStreak: comboState.streak,
        luckBonus: extraMutLuck + (goldenSpotActive ? 0.35 : 0) + phase8MutLuck,
      },
      enchant,
      totem,
    );
  const mutDef = mutation ? FISH_MUTATIONS[mutation] : null;
  const timedGoldMult = isTimedMap(zone.mapId) ? TIMED_MAPS_CONFIG[zone.mapId].goldMult : 1;
  const enchantGoldMult = 1 + (enchant?.goldBonus ?? 0);
  const totemGoldMult = 1 + (totem?.goldBonus ?? 0);
  const enchantXpMult = 1 + (enchant?.xpBonus ?? 0);
  const foodGoldMult = 1 + buffValue(g, 'gold', now);
  const foodXpMult = 1 + buffValue(g, 'xp', now);
  const cos = cosmeticBonus(g);
  const careerRankGold = getAnglerCareerRank(g).current.goldBonus;
  const cosGoldMult = 1 + Math.min(0.45, cos.gold ?? 0) + careerRankGold;
  const cosXpMult = 1 + Math.min(0.5, cos.xp ?? 0) + houseXpBonus(g);
  const perfectMult = perfectHook ? 1.2 : 1;

  g.stats.fish++;
  if (perfectHook) {
    g.fishingStats = { ...(g.fishingStats ?? {}), perfectHooks: (g.fishingStats?.perfectHooks ?? 0) + 1 };
  }
  track(g, 'fish');
  storyTrack(g, 'fish');

  // cá càng to càng nhiều vàng thưởng & điểm đua top (kết hợp đầy đủ Perfect Hook + Combo + Món ăn + Trang phục + Phù phép + Vật Tổ)
  const rawBonus = tier.mult > 1 ? f.price * (tier.mult - 1) : 0;
  const bonus = Math.round(
    rawBonus * perfectMult * combo.goldMult * timedGoldMult * enchantGoldMult * totemGoldMult * foodGoldMult * cosGoldMult * phase8GoldMult +
      (perfectHook ? Math.max(18, f.price * 0.18) : 0),
  );
  if (bonus > 0) earnGold(g, bonus);
  const regMult = g.weeklyTournament?.weekKey === g.fishing.week.key && g.weeklyTournament.registered ? 1.15 : 1;
  const points = Math.round(
    f.price *
      tier.mult *
      (0.5 + roll.pct) *
      (isSuper ? 10 : 1) *
      (mutDef ? mutDef.priceMult * 0.75 : 1) *
      perfectMult *
      regMult,
  );
  g.fishing.week.points += points;
  const prevBestCm = g.fishing.best[f.id] ?? 0;
  const record = roll.cm > prevBestCm;
  if (record) g.fishing.best[f.id] = roll.cm;
  if (!g.fishing.biggest || roll.cm > g.fishing.biggest.cm) g.fishing.biggest = { id: f.id, cm: roll.cm };

  if (remote.enabled && remote.me && remote.weeks[g.fishing.week.key]) {
    const meRow = remote.weeks[g.fishing.week.key].find((r) => r.id === remote.me);
    if (meRow) {
      meRow.scores.fish = g.fishing.week.points;
      meRow.scores.fish_big = Math.max(meRow.scores.fish_big || 0, roll.cm);
    }
  }

  // Giá bán khi bán đổi ra Vàng (tính sẵn enchantGoldMult & Sao Tinh Thông Loài lúc câu để chống đổi cần khi bán!)
  const priceGold = Math.round(
    f.price *
      tier.mult *
      (0.8 + (roll.cm / f.cm[0]) * 0.2) *
      (mutDef ? mutDef.priceMult : 1) *
      timedGoldMult *
      totemGoldMult *
      enchantGoldMult *
      foodGoldMult *
      phase8GoldMult *
      (1 + starInfo.goldBonus),
  );
  let priceGems = f.gemPrice ? Math.round(f.gemPrice * tier.mult) : undefined;
  if (!priceGems && tier.name === 'Khổng lồ' && f.rare) {
    priceGems = 2; // Thưởng THÊM +2 Kim Cương KÈM theo toàn bộ Vàng khi bán!
  }

  // Thưởng XP Ngư Thủ mỗi lần câu thành công
  const rawRarity = FISH_SPECIES_BY_ID[f.id]?.rarity;
  const spRarity: CaughtFish['rarity'] | undefined = rawRarity === 'uncommon' ? 'common' : rawRarity;
  const resolvedRarity: CaughtFish['rarity'] =
    spRarity ?? (isSuper ? 'mythic' : f.rare ? (f.price > 400 ? 'epic' : 'rare') : 'common');
  const fishXp = Math.max(
    8,
    Math.round(
      (10 + f.difficulty * 32 + tier.mult * 8 + (isSuper ? 120 : 0) + (mutDef ? 28 : 0)) *
        combo.xpMult *
        enchantXpMult *
        foodXpMult *
        cosXpMult *
        phase8XpMult *
        perfectMult,
    ),
  );
  gainXp(g, fishXp);

  // Rơi thưởng Cổ Vật Phù Phép trên cá quý / điểm sủi bọt (+ kỹ năng bị động Thú Cưng Tiến Hóa)
  const relicDropped = maybeDropEnchantRelic(g, resolvedRarity, hotspot, petBonus.chestBonus);

  // Vương miện kích thước (King / Mini Crown)
  const crown = computeFishCrown(f.id, roll.cm);
  const crownIsNew = recordFishCrown(g, f.id, crown);

  // Thêm vào Kho Cá cá nhân (tự động khóa cá Thần Thoại, Đột Biến & Vương Miện Vàng)
  if (!g.fishing.fishBag) g.fishing.fishBag = [];
  const caughtItem: CaughtFish = {
    uuid: 'fish_' + Math.random().toString(36).slice(2, 9) + '_' + Date.now().toString(36),
    id: f.id,
    name: f.name,
    emoji: f.emoji,
    rarity: resolvedRarity,
    zoneId,
    zoneName: zone.name,
    season,
    cm: roll.cm,
    kg: fishKg(roll.cm),
    tier: sizeTierOf(roll.pct),
    tierName: tier.name,
    caughtAt: now,
    isSuperRare: isSuper,
    mutation,
    perfectHook: perfectHook || undefined,
    priceGold,
    priceGems,
    crown,
    locked: isSuper || Boolean(mutation) || crown === 'king',
  };
  g.fishing.fishBag.unshift(caughtItem);

  // Khi đầy kho (200..360 theo nâng cấp Khoang Cá), loại bỏ con cá CŨ NHẤT ở cuối danh sách (không bao giờ xóa con vừa câu!)
  const bagCap = getBagCapacity(g);
  if (g.fishing.fishBag.length > bagCap) {
    let evictIdx = -1;
    for (let i = g.fishing.fishBag.length - 1; i >= 1; i--) {
      const c = g.fishing.fishBag[i];
      if (!c.locked && !c.isSuperRare && !c.mutation && c.crown !== 'king') {
        evictIdx = i;
        break;
      }
    }
    if (evictIdx !== -1) g.fishing.fishBag.splice(evictIdx, 1);
  }

  // Vớt Chai Thư Đại Dương (nhân theo Tầng Nước depthDef.bottleMult!) & Giải mã Bản Đồ Kho Báu nếu đúng vùng!
  const treasureClaimed = maybeClaimActiveTreasureMap(g, zoneId);
  const bottleRes = rollBottleDiscovery(g, zoneId, Math.min(0.45, (hotspot ? 0.14 : 0.075) * depthDef.bottleMult), now);

  // Cập nhật Giải Đấu Câu Cá Theo Giờ
  const derbyUpdated = advanceDerbyProgress(g, caughtItem, now);

  // Tự động cộng Điểm & Xu Vé Sự Kiện khi câu trong khung giờ Derby / Frenzy / Timed Map / Điểm Hoàng Kim
  let eventPointsEarned = 0;
  let eventTokensEarned = 0;
  const activeLakeEv = getActiveLakeEvent(now);
  const inFrenzy = activeLakeEv.active && activeLakeEv.zoneId === zoneId;
  const inDerby = getHourlyDerby(now).active;
  const inTimed = isTimedMap(zone.mapId);
  if (inDerby) {
    eventPointsEarned += 10;
    eventTokensEarned += 2;
  }
  if (inFrenzy) {
    eventPointsEarned += 15;
    eventTokensEarned += 3;
  }
  if (inTimed) {
    eventPointsEarned += 18;
    eventTokensEarned += 4;
  }
  if (goldenSpotActive) {
    eventPointsEarned += 20;
    eventTokensEarned += 4;
  }
  if (eventPointsEarned > 0) {
    if (resolvedRarity === 'mythic' || resolvedRarity === 'legendary') {
      eventPointsEarned += 20;
      eventTokensEarned += 4;
    } else if (resolvedRarity === 'epic') {
      eventPointsEarned += 8;
      eventTokensEarned += 2;
    }
    grantEventProgress(g, eventPointsEarned, eventTokensEarned, now);
  }

  // Kiểm tra bứt phá thứ hạng Top 1-5 Bảng Câu Cá để nhận và chuyển giao danh hiệu
  const newRank = playerRank(g, now, 'fish');
  let rankOvertake: FishOvertakeInfo | undefined;
  if (newRank >= 1 && newRank <= TOP_TITLE_COUNT && (prevRank === 0 || newRank < prevRank)) {
    const tId = topTitleId('fish', newRank);
    rankOvertake = { oldRank: prevRank, newRank, title: TITLE_BY_ID[tId] };
    g.titles.active = tId;
  }
  syncTopTitles(g, now);

  const titles = checkFishTitles(g, { id: f.id, cm: roll.cm, tier: sizeTierOf(roll.pct), titleReward: f.titleReward });
  grantPrestigeCatchTitles(g, zone.mapId, mutation, titles);

  // Tự động lưu Khoảnh Khắc Vinh Danh vào Album
  const newMoment = maybeRecordCatchMoment(g, caughtItem, prevBestCm, record, now);

  const mutTag = mutDef ? ` · ${mutDef.emoji} ${mutDef.shortName} (×${mutDef.priceMult})` : '';
  const perfectTag = perfectHook ? ' · ⚡ HOÀN HẢO!' : '';
  const relicTag = relicDropped ? ' · 🔮 +1 Cổ Vật!' : '';
  const crownTag = crown === 'king' ? ' · 👑 VƯƠNG MIỆN VÀNG!' : crown === 'mini' ? ' · 🎀 TÍ HON!' : '';
  const bottleTag = bottleRes ? ` · 🍾 Chai Thư "${bottleRes.bottle.title}"!` : '';
  const treasureTag = treasureClaimed ? ` · ${treasureClaimed.msg}` : '';
  let msg = `🎣 ${tier.emoji} ${f.name} ${tier.name} ${roll.cm}cm (${caughtItem.kg}kg)${crownTag}${mutTag}${perfectTag}${relicTag}${bottleTag}${treasureTag} · +${points} điểm${bonus ? ` · +🪙${fmt(bonus)}` : ''}${record ? ' · 🏅 KỶ LỤC MỚI!' : ''}`;
  if (isSuper) {
    msg = `🌟 HUYỀN THOẠI CỰC PHẨM! Bạn vừa câu được ${f.emoji} ${f.name} ${roll.cm}cm${mutTag}${relicTag} tại ${zone.name}! (+💎50 Kim Cương)`;
    g.gems += 50;
  }

  return {
    msg,
    points,
    bonus,
    record,
    titles,
    rankOvertake,
    caught: caughtItem,
    mutation,
    perfectHook,
    comboStreak: comboState.streak,
    comboBest: comboState.best,
    newMoment,
    derbyUpdated,
    relicDropped,
    crownEarned: crownIsNew ? crown : undefined,
    bottleFound: bottleRes?.bottle,
    treasureClaimedMsg: treasureClaimed?.msg,
    speciesStar: starInfo.stars,
    speciesStarUp,
    speciesCount: nextSpeciesCount,
    eventPointsEarned: eventPointsEarned || undefined,
    eventTokensEarned: eventTokensEarned || undefined,
  };
}

/** Bán 1 con cá trong kho đồ cá nhân lấy Vàng hoặc Kim Cương (tự cộng +35% khi Triều Vàng Chợ Nổi mở & phù phép Hoàng Kim!) */
export function sellFish(
  g: GameState,
  uuid: string,
  now: number = Date.now(),
): { gold: number; gems: number; msg: string } {
  if (!g.fishing?.fishBag) fail('Kho cá trống');
  const idx = g.fishing.fishBag.findIndex((f) => f.uuid === uuid);
  if (idx === -1) fail('Không tìm thấy con cá này');
  const fish = g.fishing.fishBag[idx];
  if (fish.locked) fail('Cá đang bị khóa! Hãy mở khóa trước khi bán.');

  let gold = 0;
  let gems = 0;
  const bonusTags: string[] = [];
  const calc = effectiveFishSellGold(fish, now, g);
  if (calc.finalGold > 0) {
    gold = calc.finalGold;
    earnGold(g, gold);
    if (calc.goldenTideActive) bonusTags.push('Triều Vàng +35%');
    if (calc.autumnBonus) bonusTags.push('Mùa Thu +25%');
    if (calc.hotFishMult > 1) bonusTags.push(`🔥 HOT ×${calc.hotFishMult}`);
  }
  if (fish.priceGems && fish.priceGems > 0) {
    gems = fish.priceGems;
    g.gems += gems;
  }

  const fishId = fish.id;
  g.fishing.fishBag.splice(idx, 1);

  // Đồng bộ sạch sẽ nếu còn lưu dư thừa trong g.inventory hoặc g.chest
  if (g.inventory && g.inventory[fishId]) {
    g.inventory[fishId]--;
    if (g.inventory[fishId] <= 0) delete g.inventory[fishId];
  }
  if (g.chest?.items && g.chest.items[fishId]) {
    g.chest.items[fishId]--;
    if (g.chest.items[fishId] <= 0) delete g.chest.items[fishId];
  }

  const tagStr = bonusTags.length ? ` (${bonusTags.join(' · ')})` : '';
  const rewardParts: string[] = [];
  if (gold > 0) rewardParts.push(`+🪙${fmt(gold)} Vàng${tagStr}`);
  if (gems > 0) rewardParts.push(`+💎${fmt(gems)} Kim Cương`);
  return { gold, gems, msg: `Đã bán ${fish.emoji} ${fish.name} (${fish.cm}cm) được ${rewardParts.join(' & ')}` };
}

/** Bán nhanh theo bộ lọc thông minh: 'common' (chỉ cá Thường) | 'rare_down' (Thường + Hiếm, chừa Sử Thi+/Đột biến) | 'all' (tất cả chưa khóa) */
export function sellAllUnlockedFish(
  g: GameState,
  keepMythic: boolean = true,
  now: number = Date.now(),
  mode: 'all' | 'common' | 'rare_down' = 'all',
): { soldCount: number; gold: number; gems: number; msg: string } {
  if (!g.fishing?.fishBag || g.fishing.fishBag.length === 0) fail('Không có cá để bán');

  const tide = getGoldenTideStatus(now);
  let totalGold = 0;
  let totalGems = 0;
  let soldCount = 0;
  const remaining: CaughtFish[] = [];
  const soldFishIds: Record<string, number> = {};

  for (const f of g.fishing.fishBag) {
    const protectedByMode =
      mode === 'common'
        ? f.rarity !== 'common' || Boolean(f.mutation) || f.crown === 'king'
        : mode === 'rare_down'
          ? f.rarity === 'epic' || f.rarity === 'legendary' || f.rarity === 'mythic' || Boolean(f.mutation) || f.crown === 'king'
          : false;
    if (f.locked || protectedByMode || (keepMythic && (f.isSuperRare || f.rarity === 'mythic'))) {
      remaining.push(f);
      continue;
    }
    const calc = effectiveFishSellGold(f, now, g);
    if (calc.finalGold > 0) totalGold += calc.finalGold;
    if (f.priceGems && f.priceGems > 0) totalGems += f.priceGems;
    soldCount++;
    soldFishIds[f.id] = (soldFishIds[f.id] ?? 0) + 1;
  }

  if (soldCount === 0) {
    fail(
      mode === 'common'
        ? 'Không có cá Thường nào chưa khóa để bán!'
        : mode === 'rare_down'
          ? 'Không có cá Thường/Hiếm nào chưa khóa để bán!'
          : 'Không có con cá nào đủ điều kiện bán (các con quý đã bị khóa)',
    );
  }

  g.fishing.fishBag = remaining;
  if (totalGold > 0) earnGold(g, totalGold);
  if (totalGems > 0) g.gems += totalGems;

  // Dọn sạch dư thừa trong inventory và chest cho các con cá vừa bán
  for (const [id, count] of Object.entries(soldFishIds)) {
    if (g.inventory && g.inventory[id]) {
      g.inventory[id] = Math.max(0, (g.inventory[id] || 0) - count);
      if (g.inventory[id] <= 0) delete g.inventory[id];
    }
    if (g.chest?.items && g.chest.items[id]) {
      g.chest.items[id] = Math.max(0, (g.chest.items[id] || 0) - count);
      if (g.chest.items[id] <= 0) delete g.chest.items[id];
    }
  }

  let rewardStr = '';
  if (totalGold > 0) rewardStr += `+🪙${fmt(totalGold)} Vàng${tide.active ? ' (Triều Vàng +35%)' : ''}`;
  if (totalGems > 0) rewardStr += `${rewardStr ? ' và ' : ''}+💎${fmt(totalGems)} Kim Cương`;

  return { soldCount, gold: totalGold, gems: totalGems, msg: `Đã bán thành công ${soldCount} con cá, thu về ${rewardStr}!` };
}

/** Khóa / Mở khóa con cá trong kho */
export function toggleLockFish(g: GameState, uuid: string): boolean {
  if (!g.fishing.fishBag) return false;
  const fish = g.fishing.fishBag.find((f) => f.uuid === uuid);
  if (!fish) return false;
  fish.locked = !fish.locked;
  return fish.locked;
}

export function equipRod(g: GameState, id: string): string {
  if (!g.fishingGear.rods.includes(id)) fail('Bạn chưa có cần này');
  if (g.itemExpiry) delete g.itemExpiry[id];
  g.fishingGear.rod = id;
  g.fishingGear.rodDrawn = true;
  addToHotbar(g, id, true);
  return `Đang dùng ${ROD_BY_ID[id].name}`;
}

export interface BoxResult {
  kind: 'shells' | 'rod';
  /** Số 🐚 Sò Biển nhận được (1..5 khi kind === 'shells', hoặc Sò hoàn khi trùng cần vĩnh viễn) */
  shells: number;
  /** Cần câu rơi ra (có mặt khi kind === 'rod') */
  rod?: RodDef;
  /** True khi rơi trực tiếp Cần Vĩnh Viễn */
  isPermanent: boolean;
  /** True nếu Cần Vĩnh Viễn được kích hoạt từ 🌟 Bùng Nổ Khí Vận (100/100) */
  fromResonance?: boolean;
  dup: boolean;
  gold: number;
  duration: DurationRoll;
  status: DurationStatus;
  /** Điểm Khí Vận Thần Ngư sau lượt mở này (0..100) */
  resonanceAfter?: number;
}

/**
 * Mở Hộp Cần Câu:
 * - Không bao giờ tạo cần có hạn ngày (1d/3d/7d).
 * - Rơi 🐚 ×1–×5 Sò Biển (+ tích lũy 🌟 Khí Vận Thần Ngư 0→100) HOẶC rơi thẳng ♾️ Cần Vĩnh Viễn cực hiếm!
 * - Khi Khí Vận đạt 100/100 → 🌟 Bùng Nổ Khí Vận: chắc chắn nổ 1 Cần Vĩnh Viễn theo tỉ lệ phẩm của hộp & đặt lại 0.
 * - Trùng Cần Vĩnh Viễn đã sở hữu → hoàn thưởng 🐚 Sò Biển tương ứng phẩm cấp.
 */
export function openRodBox(g: GameState, boxId: string): BoxResult {
  migrateShellRodState(g);
  const box = ROD_BOXES.find((b) => b.id === boxId);
  if (!box) fail('Không có hộp này');
  if (box.gems) spendGems(g, box.gems);
  else spendGold(g, box.price);

  const cfg = getRodShellBoxConfig(box.id);

  // 1. Quay bậc phẩm cấp từ tỉ lệ của hộp
  const oddsEntries = Object.entries(box.odds) as [RodRarity, number][];
  const oddsTotal = oddsEntries.reduce((s, [, p]) => s + p, 0) || 1;
  let r = Math.random() * oddsTotal;
  let rarity: RodRarity = oddsEntries[0]?.[0] ?? 'N';
  for (const [k, p] of oddsEntries) {
    r -= p;
    if (r <= 0) {
      rarity = k;
      break;
    }
  }

  // 2. Kiểm tra Bùng Nổ Khí Vận (100/100) hoặc tỉ lệ cực hiếm rơi thẳng Cần Vĩnh Viễn
  const fromResonance = (g.rodBoxResonance ?? 0) >= RESONANCE_MAX;
  const permChance = cfg.permChanceByRarity[rarity] ?? 0;
  const wonPerm = fromResonance || Math.random() < permChance;

  if (wonPerm) {
    const pool = RODS.filter((x) => x.rarity === rarity && x.id !== 'rod_bamboo');
    const fallbackPool = RODS.filter((x) => x.id !== 'rod_bamboo');
    const chosenPool = pool.length > 0 ? pool : fallbackPool;
    const rod = chosenPool[Math.floor(Math.random() * chosenPool.length)];

    g.rodBoxResonance = 0;
    if (g.itemExpiry) delete g.itemExpiry[rod.id];

    const wasOwned = g.fishingGear.rods.includes(rod.id);
    if (wasOwned) {
      const bonusShells = cfg.dupPermShells[rod.rarity] ?? DUP_PERM_ROD_SHELLS[rod.rarity] ?? 5;
      earnShells(g, bonusShells);
      return {
        kind: 'rod',
        shells: bonusShells,
        rod,
        isPermanent: true,
        fromResonance,
        dup: true,
        gold: 0,
        duration: 'perm',
        status: 'dup_perm',
        resonanceAfter: 0,
      };
    }

    g.fishingGear.rods.push(rod.id);
    addToHotbar(g, rod.id, false);
    return {
      kind: 'rod',
      shells: 0,
      rod,
      isPermanent: true,
      fromResonance,
      dup: false,
      gold: 0,
      duration: 'perm',
      status: 'new',
      resonanceAfter: 0,
    };
  }

  // 3. Không nổ cần vĩnh viễn → rơi 🐚 Sò Biển (cứng tối đa ×5 mỗi lượt) + tích lũy Khí Vận
  const shells = rollShellAmount(box.id);
  earnShells(g, shells);
  const nextRes = Math.min(RESONANCE_MAX, (g.rodBoxResonance ?? 0) + cfg.resonanceGain);
  g.rodBoxResonance = nextRes;

  return {
    kind: 'shells',
    shells,
    rod: undefined,
    isPermanent: false,
    fromResonance: false,
    dup: false,
    gold: 0,
    duration: 'perm',
    status: 'new',
    resonanceAfter: nextRes,
  };
}

/** Đổi 1 trong 16 mẫu Cần Vĩnh Viễn tuyển chọn bằng 🐚 Sò Biển */
export function exchangeRodWithShells(g: GameState, rodId: string): string {
  migrateShellRodState(g);
  const entry = SHELL_EXCHANGE_BY_ID[rodId];
  const rod = ROD_BY_ID[rodId];
  if (!entry || !rod) fail('Tuyệt phẩm này là Độc Quyền Hộp Quà — không thể đổi bằng 🐚 Sò Biển!');
  if (g.fishingGear.rods.includes(rodId)) fail('Bạn đã sở hữu Vĩnh Viễn cây cần này rồi!');

  spendShells(g, entry.costShells);
  g.fishingGear.rods.push(rodId);
  if (g.itemExpiry) delete g.itemExpiry[rodId];
  g.fishingGear.rod = rodId;
  addToHotbar(g, rodId, true);

  return `🐚 Đã đổi Vĩnh Viễn ${rod.emoji} ${rod.name} (-${fmt(entry.costShells)} Sò) & trang bị ngay!`;
}

export function buyBait(g: GameState, id: string): string {
  const b = BAIT_SHOP.find((x) => x.id === id);
  if (!b) fail('Không bán mồi này');
  if (b.gems) spendGems(g, b.gems);
  else spendGold(g, b.price);
  addItem(g, id, b.qty);
  return `Đã mua ${ITEMS[id]?.emoji ?? '🪱'} ${ITEMS[id]?.name ?? b.name} ×${b.qty}`;
}

/** Hộp mồi may mắn — rẻ, ra ngẫu nhiên nhiều loại */
export function buyBaitBox(g: GameState): string {
  spendGold(g, BAIT_BOX.price);
  const n = BAIT_BOX.min + Math.floor(Math.random() * (BAIT_BOX.max - BAIT_BOX.min + 1));
  const got: Record<string, number> = {};
  for (let i = 0; i < n; i++) {
    let r = Math.random();
    for (const [id, p] of Object.entries(BAIT_BOX.odds)) {
      r -= p;
      if (r <= 0) {
        got[id] = (got[id] ?? 0) + 1;
        break;
      }
    }
  }
  for (const [id, q] of Object.entries(got)) addItem(g, id, q);
  return `🎁 Hộp mồi: ${Object.entries(got).map(([id, q]) => `${ITEMS[id].emoji}×${q}`).join(' ')}`;
}

// ---------------- Thả diều

export function buyKite(g: GameState, id: string): string {
  const k = KITE_BY_ID[id];
  if (!k) fail('Không có diều này');
  const wasOwned = g.kites.owned.includes(id);
  if (wasOwned && isPermanent(g, id)) fail('Bạn đã sở hữu Vĩnh Viễn diều này rồi');
  if (k.gems) spendGems(g, k.gems);
  else if (k.price) spendGold(g, k.price);
  else fail('Diều này chỉ có trong hộp diều');
  const dur = rollItemDuration();
  const status = applyItemDuration(g, id, dur, wasOwned);
  if (!wasOwned) g.kites.owned.push(id);
  g.kites.equipped = id;
  return `${k.emoji} Đã mua ${k.name} · [${durationLabel(dur, status)}] — lên Đồi Gió thả thôi!`;
}

export function equipKite(g: GameState, id: string): string {
  if (!g.kites.owned.includes(id)) fail('Bạn chưa có diều này');
  g.kites.equipped = id;
  return `Đã chọn ${KITE_BY_ID[id].name}`;
}

export interface KiteBoxResult {
  kite: KiteDef;
  dup: boolean;
  gold: number;
  duration: DurationRoll;
  status: DurationStatus;
}

/** bốc 1 diều theo tỉ lệ hộp (chỉ tính các bậc từ minRank trở lên) */
function rollKite(odds: Partial<Record<RodRarity, number>>, minRank = 0): KiteDef {
  const list = (Object.entries(odds) as [RodRarity, number][]).filter(([r]) => rarityRank(r) >= minRank);
  let roll = Math.random() * list.reduce((s, [, p]) => s + p, 0);
  let rarity = list[list.length - 1][0];
  for (const [r, p] of list) {
    roll -= p;
    if (roll <= 0) {
      rarity = r;
      break;
    }
  }
  const pool = KITES.filter((k) => k.rarity === rarity);
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Mở n hộp diều (1 hoặc 10). Mở ×10 chắc chắn có ít nhất 1 diều SR trở lên + quay hạn sử dụng 1 / 3 / 7 Ngày / 0.0001% Vĩnh Viễn. */
export function openKiteBox(g: GameState, boxId: string, n: number): KiteBoxResult[] {
  const box = KITE_BOXES.find((b) => b.id === boxId);
  if (!box) fail('Không có hộp này');
  if (box.gems) spendGems(g, box.gems * n);
  else spendGold(g, box.price * n);
  const kites = Array.from({ length: n }, () => rollKite(box.odds));
  const sr = rarityRank('SR');
  if (n >= 10 && !kites.some((k) => rarityRank(k.rarity) >= sr)) kites[n - 1] = rollKite(box.odds, sr);
  return kites.map((kite) => {
    const wasOwned = g.kites.owned.includes(kite.id);
    const duration = rollItemDuration();
    const status = applyItemDuration(g, kite.id, duration, wasOwned);
    if (status === 'dup_perm') {
      const gold = KITE_DUP_GOLD[kite.rarity];
      earnGold(g, gold);
      return { kite, dup: true, gold, duration, status };
    }
    if (!wasOwned) g.kites.owned.push(kite.id);
    if (!g.kites.equipped) g.kites.equipped = kite.id;
    return { kite, dup: false, gold: 0, duration, status };
  });
}

export interface KiteRun {
  alt: number;
  coins: number;
  gifts: number;
  crashed: boolean;
}

export interface KiteResult {
  gold: number;
  coinsKept: number;
  gifts: Reward;
  record: boolean;
  buff: boolean;
}

/** kết thúc 1 lượt thả diều — tính thưởng ở đây (không tin số liệu UI quá giới hạn) */
export function finishKiteRun(g: GameState, run: KiteRun, now: number): KiteResult {
  const k = KITE_BY_ID[g.kites.equipped ?? ''];
  if (!k) fail('Bạn chưa có diều');
  const alt = Math.max(0, Math.min(KITE_MAX.alt, Math.floor(run.alt)));
  const coins = Math.max(0, Math.min(KITE_MAX.coins, Math.floor(run.coins)));
  const giftN = Math.max(0, Math.min(KITE_MAX.gifts, Math.floor(run.gifts)));
  const coinsKept = Math.floor(coins * (run.crashed ? KITE_CRASH_KEEP : 1));
  const gold = Math.round(coinsKept * KITE_COIN_GOLD * (kitePlay(k.id).coin ?? 1) * (1 + 0.08 * g.player.level) + alt * KITE_ALT_GOLD);
  if (gold > 0) earnGold(g, gold);
  const gifts: Reward = { items: {} };
  const total = KITE_GIFTS.reduce((s, x) => s + x.weight, 0);
  for (let i = 0; i < giftN; i++) {
    let r = Math.random() * total;
    const pickG = KITE_GIFTS.find((x) => (r -= x.weight) < 0) ?? KITE_GIFTS[0];
    if (pickG.reward.gems) gifts.gems = (gifts.gems ?? 0) + pickG.reward.gems;
    for (const [id, n] of Object.entries(pickG.reward.items ?? {})) gifts.items![id] = (gifts.items![id] ?? 0) + n;
  }
  giveReward(g, gifts);
  const buff = alt >= KITE_BUFF_ALT;
  if (buff) {
    g.kiteBuffUntil = now + k.minutes * 60_000;
    g.kiteBuffMult = k.mult;
  }
  const record = alt > g.kiteBest;
  g.kiteBest = Math.max(g.kiteBest, alt);
  g.weekStats.kiteBest = Math.max(g.weekStats.kiteBest ?? 0, alt);
  g.stats.kites++;
  g.weekStats.kites++;
  storyTrack(g, 'kite');
  return { gold, coinsKept, gifts, record, buff };
}

/** Mở nhiều hộp một lần (trả đủ tiền trước) */
export function openRodBoxMany(g: GameState, boxId: string, n: number): BoxResult[] {
  const count = Math.max(1, Math.min(50, Math.floor(n)));
  const box = ROD_BOXES.find((b) => b.id === boxId);
  if (!box) fail('Không có hộp này');
  if (box.gems ? g.gems < box.gems * count : g.gold < box.price * count) {
    fail(`Không đủ ${box.gems ? 'kim cương' : 'vàng'} để mở ${count} hộp`);
  }
  return Array.from({ length: count }, () => openRodBox(g, boxId));
}

/**
 * Tự động đồng bộ và nạp cá vào Kho Cá nếu người chơi từng câu được cá trước đó
 */
export function syncFishBag(g: GameState): CaughtFish[] {
  if (!g.fishing) {
    (g as any).fishing = { best: {}, biggest: null, week: { key: weekKey(Date.now()), points: 0, lastResult: null }, fishBag: [] };
  }
  if (!g.fishing.fishBag) g.fishing.fishBag = [];

  // 1. Chuyển đổi cá đang có trong g.inventory vào fishBag và dọn sạch g.inventory
  if (g.inventory) {
    for (const [id, count] of Object.entries(g.inventory)) {
      if (count > 0 && (id.startsWith('fish_') || FISH_BY_ID[id])) {
        const f = FISH_BY_ID[id];
        if (f) {
          for (let i = 0; i < count; i++) {
            const cm = g.fishing.best[id] ?? Math.round(f.cm[0] + (f.cm[1] - f.cm[0]) * 0.45);
            const pct = f.cm[1] > f.cm[0] ? (cm - f.cm[0]) / (f.cm[1] - f.cm[0]) : 0.5;
            const tier = sizeTierOf(pct);
            const tierName = SIZE_TIERS[tier].name;
            const isSuper = !!f.isSuperRare;
            const priceGold = Math.round(f.price * SIZE_TIERS[tier].mult * (0.8 + (cm / f.cm[0]) * 0.2));
            const priceGems = f.gemPrice ? Math.round(f.gemPrice * SIZE_TIERS[tier].mult) : undefined;
            const zoneId = f.zoneId ?? 1;
            const zone = ZONE_BY_ID[zoneId] ?? FISHING_ZONES[0];

            g.fishing.fishBag.push({
              uuid: 'fish_' + Math.random().toString(36).slice(2, 9) + '_' + Date.now().toString(36) + '_' + i,
              id: f.id,
              name: f.name,
              emoji: f.emoji,
              rarity: isSuper ? 'mythic' : (f.rare ? (f.price > 400 ? 'epic' : 'rare') : 'common'),
              zoneId,
              zoneName: zone.name,
              season: (f.season as any) ?? 'spring',
              cm,
              kg: fishKg(cm),
              tier,
              tierName,
              caughtAt: Date.now() - (i + 1) * 3600000,
              isSuperRare: isSuper,
              priceGold,
              priceGems,
              locked: isSuper,
            });
          }
        }
        delete g.inventory[id];
      }
    }
  }

  // 2. Chuyển đổi cá đang có trong g.chest.items (nếu người chơi từng nhét vào rương) vào fishBag và dọn sạch g.chest
  if (g.chest?.items) {
    for (const [id, count] of Object.entries(g.chest.items)) {
      if (count > 0 && (id.startsWith('fish_') || FISH_BY_ID[id])) {
        const f = FISH_BY_ID[id];
        if (f) {
          for (let i = 0; i < count; i++) {
            const cm = g.fishing.best[id] ?? Math.round(f.cm[0] + (f.cm[1] - f.cm[0]) * 0.45);
            const pct = f.cm[1] > f.cm[0] ? (cm - f.cm[0]) / (f.cm[1] - f.cm[0]) : 0.5;
            const tier = sizeTierOf(pct);
            const tierName = SIZE_TIERS[tier].name;
            const isSuper = !!f.isSuperRare;
            const priceGold = Math.round(f.price * SIZE_TIERS[tier].mult * (0.8 + (cm / f.cm[0]) * 0.2));
            const priceGems = f.gemPrice ? Math.round(f.gemPrice * SIZE_TIERS[tier].mult) : undefined;
            const zoneId = f.zoneId ?? 1;
            const zone = ZONE_BY_ID[zoneId] ?? FISHING_ZONES[0];

            g.fishing.fishBag.push({
              uuid: 'fish_' + Math.random().toString(36).slice(2, 9) + '_' + Date.now().toString(36) + '_' + i,
              id: f.id,
              name: f.name,
              emoji: f.emoji,
              rarity: isSuper ? 'mythic' : (f.rare ? (f.price > 400 ? 'epic' : 'rare') : 'common'),
              zoneId,
              zoneName: zone.name,
              season: (f.season as any) ?? 'spring',
              cm,
              kg: fishKg(cm),
              tier,
              tierName,
              caughtAt: Date.now() - (i + 1) * 3600000,
              isSuperRare: isSuper,
              priceGold,
              priceGems,
              locked: isSuper,
            });
          }
        }
        delete g.chest.items[id];
      }
    }
  }

  // Tuyệt đối không tự động sinh cá mẫu khi đã bán hết cá: bán hết là trống hoàn toàn
  return g.fishing.fishBag;
}

/**
 * Bản online: cá do server quyết định (fish_finish). Ghi lại kỷ lục trên máy và lưu vào Kho Cá
 */
export function recordServerCatch(
  g: GameState,
  fishId: string,
  cm: number,
  points?: number,
  now: number = Date.now(),
  opts?: { zoneId?: number; perfectHook?: boolean; hotspot?: boolean; nearCampfire?: boolean; mutation?: FishMutationId; depth?: FishingDepthId },
): ServerCatchResult {
  const prevRank = playerRank(g, now, 'fish');
  g.stats.fish++;
  track(g, 'fish');
  storyTrack(g, 'fish');
  const f = FISH_BY_ID[fishId];
  if (!f) return { titles: [] };
  const prevBestCm = g.fishing.best[fishId] ?? 0;
  const isRecord = cm > prevBestCm;
  if (isRecord) g.fishing.best[fishId] = cm;
  if (!g.fishing.biggest || cm > g.fishing.biggest.cm) g.fishing.biggest = { id: fishId, cm };
  const pctIn = f.cm[1] > f.cm[0] ? Math.max(0, Math.min(1, (cm - f.cm[0]) / (f.cm[1] - f.cm[0]))) : 0;
  const tier = sizeTierOf(pctIn);
  const tierDef = SIZE_TIERS[tier];

  // Cập nhật Tinh Thông Từng Loài (★ / ★★ / ★★★)
  if (!g.fishCounts) g.fishCounts = {};
  const prevSpeciesCount = g.fishCounts[fishId] ?? (prevBestCm > 0 ? 1 : 0);
  const nextSpeciesCount = prevSpeciesCount + 1;
  g.fishCounts[fishId] = nextSpeciesCount;
  const prevStar = getSpeciesStarInfo(prevSpeciesCount).stars;
  const starInfo = getSpeciesStarInfo(nextSpeciesCount);
  const speciesStarUp = starInfo.stars > prevStar;
  const depthDef = FISHING_DEPTHS[opts?.depth ?? g.selectedDepth ?? 'mid'] ?? FISHING_DEPTHS.mid;

  const zoneId = opts?.zoneId && ZONE_BY_ID[opts.zoneId] ? opts.zoneId : (f.zoneId || 1);
  const zone = ZONE_BY_ID[zoneId] ?? FISHING_ZONES[0];
  const perfectHook = Boolean(opts?.perfectHook);
  const hotspot = Boolean(opts?.hotspot);
  const enchant = getRodEnchant(g);
  const totem = getActiveTotem(g, now);
  const comboState = incrementFishingCombo(g, now);
  const combo = getComboBonus(comboState.streak);
  const mutation: FishMutationId | undefined =
    opts?.mutation ??
    rollMutationWithPhase4Boosts(
      {
        zoneId,
        mapId: zone.mapId,
        nowMs: now,
        perfectHook,
        hotspot,
        comboStreak: comboState.streak,
        luckBonus: buffValue(g, 'luck') + (opts?.nearCampfire ? 0.1 : 0),
      },
      enchant,
      totem,
    );
  const mutDef = mutation ? FISH_MUTATIONS[mutation] : null;
  const timedGoldMult = isTimedMap(zone.mapId) ? TIMED_MAPS_CONFIG[zone.mapId].goldMult : 1;
  const totemGoldMult = 1 + (totem?.goldBonus ?? 0);
  const enchantXpMult = 1 + (enchant?.xpBonus ?? 0);

  const isSuper = !!f.isSuperRare;
  const pts = points ?? Math.round(f.price * tierDef.mult * (0.5 + pctIn) * (isSuper ? 10 : 1));
  g.fishing.week.points = (g.fishing.week.points || 0) + pts;

  // Cập nhật ngay bộ nhớ đệm remote.weeks của phiên hiện tại để BXH hiển thị điểm mới nhất tức thì
  if (remote.enabled && remote.me && remote.weeks[g.fishing.week.key]) {
    const meRow = remote.weeks[g.fishing.week.key].find((r) => r.id === remote.me);
    if (meRow) {
      meRow.scores.fish = g.fishing.week.points;
      meRow.scores.fish_big = Math.max(meRow.scores.fish_big || 0, cm);
    }
  }

  // Lưu ngay vào fishBag cá nhân (tự khóa cá Thần Thoại & cá Đột Biến)
  if (!g.fishing.fishBag) g.fishing.fishBag = [];
  const season = getCurrentSeason(now).id;
  const priceGold = Math.round(
    f.price *
      tierDef.mult *
      (0.8 + (cm / f.cm[0]) * 0.2) *
      (mutDef ? mutDef.priceMult : 1) *
      timedGoldMult *
      totemGoldMult *
      (1 + starInfo.goldBonus),
  );
  let priceGems = f.gemPrice ? Math.round(f.gemPrice * tierDef.mult) : undefined;
  if (!priceGems && tierDef.name === 'Khổng lồ' && f.rare) {
    priceGems = 2;
  }

  const rawSrvRarity = FISH_SPECIES_BY_ID[f.id]?.rarity;
  const srvRarity: CaughtFish['rarity'] | undefined = rawSrvRarity === 'uncommon' ? 'common' : rawSrvRarity;
  const resolvedRarity: CaughtFish['rarity'] =
    srvRarity ?? (isSuper ? 'mythic' : f.rare ? (f.price > 400 ? 'epic' : 'rare') : 'common');
  gainXp(
    g,
    Math.max(
      10,
      Math.round(
        (12 + f.difficulty * 30 + tierDef.mult * 8 + (mutDef ? 25 : 0)) *
          combo.xpMult *
          enchantXpMult *
          (perfectHook ? 1.2 : 1),
      ),
    ),
  );

  const relicDropped = maybeDropEnchantRelic(g, resolvedRarity, hotspot);
  const crown = computeFishCrown(f.id, cm);
  const crownIsNew = recordFishCrown(g, f.id, crown);

  const caughtItem: CaughtFish = {
    uuid: 'fish_' + Math.random().toString(36).slice(2, 9) + '_' + Date.now().toString(36),
    id: f.id,
    name: f.name,
    emoji: f.emoji,
    rarity: resolvedRarity,
    zoneId,
    zoneName: zone.name,
    season,
    cm,
    kg: fishKg(cm),
    tier,
    tierName: tierDef.name,
    caughtAt: now,
    isSuperRare: isSuper,
    mutation,
    perfectHook: perfectHook || undefined,
    priceGold,
    priceGems,
    crown,
    locked: isSuper || Boolean(mutation) || crown === 'king',
  };
  g.fishing.fishBag.unshift(caughtItem);

  const srvBagCap = getBagCapacity(g);
  if (g.fishing.fishBag.length > srvBagCap) {
    let evictIdx = -1;
    for (let i = g.fishing.fishBag.length - 1; i >= 1; i--) {
      const c = g.fishing.fishBag[i];
      if (!c.locked && !c.isSuperRare && !c.mutation && c.crown !== 'king') {
        evictIdx = i;
        break;
      }
    }
    if (evictIdx !== -1) g.fishing.fishBag.splice(evictIdx, 1);
  }

  const treasureClaimed = maybeClaimActiveTreasureMap(g, zoneId);
  const bottleRes = rollBottleDiscovery(g, zoneId, Math.min(0.45, (hotspot ? 0.14 : 0.075) * depthDef.bottleMult), now);

  const derbyUpdated = advanceDerbyProgress(g, caughtItem, now);

  // Tự động cộng Điểm & Xu Vé Sự Kiện cho phiên câu Online khi đang trong Derby / Frenzy / Timed Map / Điểm Hoàng Kim
  let eventPointsEarned = 0;
  let eventTokensEarned = 0;
  const activeLakeEv = getActiveLakeEvent(now);
  const goldenSpotActive = Boolean(getActiveGoldenSpotBuff(g, zone.mapId, zoneId, now));
  if (getHourlyDerby(now).active) {
    eventPointsEarned += 10;
    eventTokensEarned += 2;
  }
  if (activeLakeEv.active && activeLakeEv.zoneId === zoneId) {
    eventPointsEarned += 15;
    eventTokensEarned += 3;
  }
  if (isTimedMap(zone.mapId)) {
    eventPointsEarned += 18;
    eventTokensEarned += 4;
  }
  if (goldenSpotActive) {
    eventPointsEarned += 20;
    eventTokensEarned += 4;
  }
  if (eventPointsEarned > 0) {
    if (caughtItem.rarity === 'mythic' || caughtItem.rarity === 'legendary') {
      eventPointsEarned += 20;
      eventTokensEarned += 4;
    } else if (caughtItem.rarity === 'epic') {
      eventPointsEarned += 8;
      eventTokensEarned += 2;
    }
    grantEventProgress(g, eventPointsEarned, eventTokensEarned, now);
  }

  // Kiểm tra bứt phá thứ hạng Top 1-5 Bảng Câu Cá để nhận và chuyển giao danh hiệu
  const newRank = playerRank(g, now, 'fish');
  let rankOvertake: FishOvertakeInfo | undefined;
  if (newRank >= 1 && newRank <= TOP_TITLE_COUNT && (prevRank === 0 || newRank < prevRank)) {
    const tId = topTitleId('fish', newRank);
    rankOvertake = { oldRank: prevRank, newRank, title: TITLE_BY_ID[tId] };
    g.titles.active = tId;
  }
  syncTopTitles(g, now);

  const titles = checkFishTitles(g, { id: fishId, cm, tier, titleReward: f.titleReward });
  grantPrestigeCatchTitles(g, zone.mapId, mutation, titles);
  const newMoment = maybeRecordCatchMoment(g, caughtItem, prevBestCm, isRecord, now);
  return {
    titles,
    rankOvertake,
    caught: caughtItem,
    mutation,
    perfectHook,
    comboStreak: comboState.streak,
    comboBest: comboState.best,
    newMoment,
    derbyUpdated,
    relicDropped,
    crownEarned: crownIsNew ? crown : undefined,
    bottleFound: bottleRes?.bottle,
    treasureClaimedMsg: treasureClaimed?.msg,
    speciesStar: starInfo.stars,
    speciesStarUp,
    speciesCount: nextSpeciesCount,
    eventPointsEarned: eventPointsEarned || undefined,
    eventTokensEarned: eventTokensEarned || undefined,
  };
}

// =========================================================================
// 🔮 PHASE 4: PHÙ PHÉP CẦN CÂU, ĐỊNH GIÁ CÁ, VẬT TỔ THỜI TIẾT, LỒNG CUA, SONAR & BẢO TÀNG THỦY CUNG
// =========================================================================

/** Mua Cổ Vật Phù Phép (`normal`) hoặc Cổ Vật Vũ Trụ (`cosmic`) bằng Vàng hoặc Sò Biển */
export function buyEnchantRelic(
  g: GameState,
  kind: 'normal' | 'cosmic',
  currency: 'gold' | 'shells',
): { ok: boolean; kind: 'normal' | 'cosmic'; cost: number; currency: 'gold' | 'shells'; msg: string } {
  migratePhase4State(g);
  const cfg = RELIC_PRICES[kind];
  const cost = currency === 'shells' ? cfg.shells : cfg.gold;
  if (currency === 'shells') {
    const have = Math.floor(Number(g.shells) || 0);
    if (have < cost) {
      return { ok: false, kind, cost, currency, msg: `Không đủ 🐚 Sò Biển (cần 🐚 ${fmt(cost)}, có 🐚 ${fmt(have)})` };
    }
    spendShells(g, cost);
  } else {
    if (g.gold < cost) {
      return { ok: false, kind, cost, currency, msg: `Không đủ vàng (cần 🪙 ${fmt(cost)})` };
    }
    spendGold(g, cost);
  }
  if (kind === 'cosmic') g.cosmicRelics = (g.cosmicRelics ?? 0) + 1;
  else g.enchantRelics = (g.enchantRelics ?? 0) + 1;
  return {
    ok: true,
    kind,
    cost,
    currency,
    msg: `Đã mua +1 ${cfg.emoji} ${cfg.name} (-${currency === 'shells' ? `🐚 ${fmt(cost)}` : `🪙 ${fmt(cost)}`})!`,
  };
}

/** Phù phép cần câu bằng Cổ Vật Phù Phép thường hoặc Cổ Vật Vũ Trụ (SR+) */
export function enchantRod(
  g: GameState,
  rodId: string,
  useCosmic = false,
): { ok: boolean; rodId: string; enchantId?: RodEnchantId; prevId?: RodEnchantId; msg: string } {
  migratePhase4State(g);
  const rod = ROD_BY_ID[rodId];
  if (!rod || !g.fishingGear.rods.includes(rodId)) {
    return { ok: false, rodId, msg: 'Bạn chưa sở hữu cây cần này' };
  }
  if (useCosmic) {
    if ((g.cosmicRelics ?? 0) < 1) {
      return { ok: false, rodId, msg: 'Cần ít nhất 1 🌌 Cổ Vật Vũ Trụ!' };
    }
    g.cosmicRelics = (g.cosmicRelics ?? 1) - 1;
  } else {
    if ((g.enchantRelics ?? 0) < 1) {
      return { ok: false, rodId, msg: 'Cần ít nhất 1 🔮 Cổ Vật Phù Phép!' };
    }
    g.enchantRelics = (g.enchantRelics ?? 1) - 1;
  }
  if (!g.rodEnchants) g.rodEnchants = {};
  const prevId = g.rodEnchants[rodId];
  const enchantId = rollRandomEnchant(prevId, useCosmic);
  g.rodEnchants[rodId] = enchantId;
  const def = ROD_ENCHANT_BY_ID[enchantId];
  return {
    ok: true,
    rodId,
    enchantId,
    prevId,
    msg: `🔮 ${rod.name} vừa thức tỉnh phù phép ${def.emoji} ${def.name} [${def.rarity}] (${def.summary})!`,
  };
}

/** Chi phí vàng để Thợ Định Giá roll lại kích thước & cơ hội Đột Biến cho 1 con cá */
export function appraiseFishCost(fish: Pick<CaughtFish, 'priceGold' | 'rarity'>): number {
  const base = Math.max(120, Math.round((fish.priceGold || 100) * 0.42));
  const cap = fish.rarity === 'mythic' ? 18_000 : fish.rarity === 'legendary' ? 6_000 : 2_800;
  return Math.min(cap, base);
}

/** Thợ Định Giá Cá: roll lại chiều dài (0.75×..1.45×) & cơ hội thức tỉnh Đột Biến mới mà không mất kỷ lục cũ! */
export function appraiseFish(
  g: GameState,
  uuid: string,
  now: number = Date.now(),
): {
  ok: boolean;
  fish?: CaughtFish;
  prevCm?: number;
  prevPriceGold?: number;
  prevMutation?: FishMutationId;
  improved?: boolean;
  newSizeTier?: boolean;
  newMutation?: FishMutationId;
  newMoment?: TrophyMoment;
  cost: number;
  msg: string;
} {
  const bag = g.fishing?.fishBag;
  if (!bag) return { ok: false, cost: 0, msg: 'Kho cá trống' };
  const fish = bag.find((x) => x.uuid === uuid);
  if (!fish) return { ok: false, cost: 0, msg: 'Không tìm thấy con cá này' };

  const usedCount = fish.appraisedCount ?? 0;
  if (usedCount >= 5) {
    return { ok: false, cost: 0, msg: 'Con cá này đã đạt giới hạn tối đa 5 lần Định Giá!' };
  }

  const cost = appraiseFishCost(fish);
  if (g.gold < cost) {
    return { ok: false, cost, msg: `Không đủ vàng để định giá (cần 🪙 ${fmt(cost)})` };
  }
  spendGold(g, cost);

  const prevCm = fish.cm;
  const prevTier = fish.tier;
  const prevPriceGold = fish.priceGold;
  const prevMutation = fish.mutation;
  const def = FISH_BY_ID[fish.id];

  // Roll hệ số chiều dài mới cân bằng (0.84× .. 1.32×, tối đa 1.25× maxCm)
  const factor = 0.84 + Math.random() * 0.48;
  const minCm = def ? def.cm[0] : Math.max(5, prevCm * 0.5);
  const maxCmCap = def ? def.cm[1] * 1.25 : prevCm * 1.35;
  const nextCm = Math.max(minCm, Math.min(maxCmCap, Math.round(prevCm * factor * 10) / 10));
  const pct = def && def.cm[1] > def.cm[0] ? Math.max(0, Math.min(1, (nextCm - def.cm[0]) / (def.cm[1] - def.cm[0]))) : 0.6;
  const nextTier = sizeTierOf(pct);
  const nextTierDef = SIZE_TIERS[nextTier];

  // Cơ hội thức tỉnh Đột Biến (20% nếu chưa có; 8% nâng cấp lên Ánh Kim/Nhật Thực/Tinh Vân nếu đã có)
  let newMutation: FishMutationId | undefined;
  let nextMutation = prevMutation;
  if (!prevMutation && Math.random() < 0.2) {
    const zone = ZONE_BY_ID[fish.zoneId];
    nextMutation =
      rollFishMutation({
        zoneId: fish.zoneId,
        mapId: zone?.mapId,
        nowMs: now,
        perfectHook: true,
        hotspot: true,
        comboStreak: 6,
        luckBonus: 0.5,
      }) ?? 'crystal';
    newMutation = nextMutation;
  } else if (prevMutation && prevMutation !== 'nebula' && Math.random() < 0.08) {
    nextMutation = prevMutation === 'solar' ? 'nebula' : Math.random() < 0.5 ? 'solar' : 'golden';
    if (nextMutation !== prevMutation) newMutation = nextMutation;
  }

  const prevMutMult = prevMutation ? FISH_MUTATIONS[prevMutation].priceMult : 1;
  const nextMutMult = nextMutation ? FISH_MUTATIONS[nextMutation].priceMult : 1;
  const zone = ZONE_BY_ID[fish.zoneId];

  fish.cm = nextCm;
  fish.kg = fishKg(nextCm);
  fish.tier = nextTier;
  fish.tierName = nextTierDef.name;
  fish.mutation = nextMutation;
  fish.appraisedCount = usedCount + 1;
  // Tính giá mới theo tỉ lệ thay đổi cm & đột biến để không làm mất hệ số Sốt Đàn Cá / Vật Tổ gốc!
  const prevTierMult = SIZE_TIERS[prevTier]?.mult ?? 1;
  const sizeRatio = (nextTierDef.mult / Math.max(0.5, prevTierMult)) * ((0.8 + (nextCm / Math.max(1, minCm)) * 0.2) / (0.8 + (prevCm / Math.max(1, minCm)) * 0.2));
  fish.priceGold = Math.max(
    10,
    Math.round((prevPriceGold / prevMutMult) * sizeRatio * nextMutMult),
  );
  if (nextMutation) fish.locked = true;

  let newMoment: TrophyMoment | undefined;
  if (newMutation) {
    newMoment = maybeRecordCatchMoment(g, fish, g.fishing.best[fish.id] ?? 0, false, now);
    grantPrestigeCatchTitles(g, zone?.mapId ?? 'lake', newMutation, []);
  }

  const improved = fish.priceGold > prevPriceGold || nextCm > prevCm || Boolean(newMutation);
  const newSizeTier = nextTier > prevTier;
  const mutStr = newMutation ? ` · ✨ THỨC TỈNH ${FISH_MUTATIONS[newMutation].emoji} ${FISH_MUTATIONS[newMutation].shortName.toUpperCase()}!` : '';
  const cmDiff = Math.round((nextCm - prevCm) * 10) / 10;
  const cmStr = cmDiff >= 0 ? `+${cmDiff}cm` : `${cmDiff}cm`;
  return {
    ok: true,
    fish,
    prevCm,
    prevPriceGold,
    prevMutation,
    improved,
    newSizeTier,
    newMutation,
    newMoment,
    cost,
    msg: `⚖️ Định giá ${fish.name} (${fish.appraisedCount}/5): ${nextCm}cm (${cmStr}) · ${nextTierDef.name}${mutStr} · 🪙 ${fmt(fish.priceGold)}`,
  };
}

/** Mua Vật Tổ Thời Tiết (bằng Vàng hoặc Sò Biển) */
export function buyWeatherTotem(
  g: GameState,
  totemId: WeatherTotemId,
  currency: 'gold' | 'shells',
): { ok: boolean; totemId: WeatherTotemId; cost: number; currency: 'gold' | 'shells'; msg: string } {
  migratePhase4State(g);
  const def = WEATHER_TOTEM_BY_ID[totemId];
  if (!def) return { ok: false, totemId, cost: 0, currency, msg: 'Vật Tổ không tồn tại' };
  const cost = currency === 'shells' ? def.priceShells : def.priceGold;
  if (currency === 'shells') {
    const have = Math.floor(Number(g.shells) || 0);
    if (have < cost) {
      return { ok: false, totemId, cost, currency, msg: `Không đủ 🐚 Sò Biển (cần 🐚 ${fmt(cost)}, có 🐚 ${fmt(have)})` };
    }
    spendShells(g, cost);
  } else {
    if (g.gold < cost) {
      return { ok: false, totemId, cost, currency, msg: `Không đủ vàng (cần 🪙 ${fmt(cost)})` };
    }
    spendGold(g, cost);
  }
  if (!g.totems) g.totems = {};
  g.totems[totemId] = (g.totems[totemId] ?? 0) + 1;
  return {
    ok: true,
    totemId,
    cost,
    currency,
    msg: `🗿 Đã mua ${def.emoji} ${def.name} (-${currency === 'shells' ? `🐚 ${fmt(cost)}` : `🪙 ${fmt(cost)}`})!`,
  };
}

/** Kích hoạt 1 Vật Tổ Thời Tiết trong kho (hiệu lực 10 phút toàn bản đồ!) */
export function activateWeatherTotem(
  g: GameState,
  totemId: WeatherTotemId,
  now: number = Date.now(),
): { ok: boolean; totemId: WeatherTotemId; expiresAt: number; msg: string } {
  migratePhase4State(g, now);
  const def = WEATHER_TOTEM_BY_ID[totemId];
  if (!def) return { ok: false, totemId, expiresAt: 0, msg: 'Vật Tổ không tồn tại' };
  const owned = g.totems?.[totemId] ?? 0;
  if (owned < 1) {
    return { ok: false, totemId, expiresAt: 0, msg: `Bạn chưa có ${def.emoji} ${def.name} — hãy mua trước!` };
  }
  g.totems![totemId] = owned - 1;
  const curSame = g.activeTotem && g.activeTotem.id === totemId && g.activeTotem.expiresAt > now;
  const base = curSame ? g.activeTotem!.expiresAt : now;
  const expiresAt = Math.min(now + 30 * 60_000, base + WEATHER_TOTEM_DURATION_MS);
  g.activeTotem = { id: totemId, expiresAt };
  return {
    ok: true,
    totemId,
    expiresAt,
    msg: `${def.emoji} Đã kích hoạt ${def.name} (10 phút): ${def.summary}!`,
  };
}

/** Thả 1 Lồng Bắt Cua xuống vị trí mặt nước `(mapId, x, y)` */
export function deployCrabTrap(
  g: GameState,
  mapId: FishingMapId,
  x: number,
  y: number,
  now: number = Date.now(),
): { ok: boolean; trap?: CrabTrapSlot; msg: string } {
  migratePhase4State(g, now);
  const tierNum = Math.min(3, Math.max(1, g.crabTrapTier ?? 1));
  const tierDef = CRAB_TRAP_TIER_BY_NUM[tierNum] ?? CRAB_TRAP_TIERS[0];
  const traps = (g.crabTraps ??= []);
  if (traps.length >= tierDef.maxSlots) {
    return {
      ok: false,
      msg: `Đã thả tối đa ${tierDef.maxSlots}/${tierDef.maxSlots} lồng (${tierDef.name}) — thu hoạch hoặc nâng cấp lồng!`,
    };
  }
  const trap: CrabTrapSlot = {
    id: `trap_${now.toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    mapId,
    x: Number(x.toFixed(2)),
    y: Number(y.toFixed(2)),
    deployedAt: now,
    readyAt: now + tierDef.durationMs,
    tier: tierDef.tier,
  };
  traps.push(trap);
  return {
    ok: true,
    trap,
    msg: `🦀 Đã thả ${tierDef.name} tại ${MAP_DISPLAY_NAME[mapId] ?? mapId} — thu hoạch sau ${Math.round(tierDef.durationMs / 60_000)} phút!`,
  };
}

export interface CrabHarvestResult {
  ok: boolean;
  trapId: string;
  gold: number;
  shells: number;
  relics: number;
  items: { name: string; emoji: string; qty: number }[];
  msg: string;
}

function rollCrabTrapLoot(g: GameState, tier: number): Omit<CrabHarvestResult, 'ok' | 'trapId' | 'msg'> {
  const tierDef = CRAB_TRAP_TIER_BY_NUM[tier] ?? CRAB_TRAP_TIERS[0];
  const eligible = CRAB_LOOT_TABLE.filter((x) => !x.minTier || tier >= x.minTier);
  const picks = tier >= 3 ? 3 : 2;

  let gold = 0;
  let shells = 0;
  let relics = 0;
  const items: { name: string; emoji: string; qty: number }[] = [];

  for (let p = 0; p < picks; p++) {
    const weights = eligible.map((x) => {
      if (x.kind === 'shells') return x.weight * tierDef.shellMult;
      if (x.kind === 'relic') return x.weight * (tierDef.relicChance / 0.08);
      if (x.id === 'lobster_alaska' || x.id === 'crab_king') return x.weight * (1 + (tier - 1) * 0.55);
      return x.weight;
    });
    let r = Math.random() * weights.reduce((a, b) => a + b, 0);
    let chosen = eligible[0];
    for (let i = 0; i < eligible.length; i++) {
      r -= weights[i];
      if (r <= 0) {
        chosen = eligible[i];
        break;
      }
    }

    if (chosen.kind === 'gold_catch') {
      const val = Math.round((chosen.gold ?? 250) * (0.9 + Math.random() * 0.35));
      gold += val;
      items.push({ name: chosen.name, emoji: chosen.emoji, qty: 1 });
    } else if (chosen.kind === 'shells') {
      const [lo, hi] = chosen.shells ?? [1, 2];
      const n = lo + Math.floor(Math.random() * (hi - lo + 1));
      shells += n;
      items.push({ name: 'Sò Biển', emoji: '🐚', qty: n });
    } else if (chosen.kind === 'bait' && chosen.baitId) {
      const [lo, hi] = chosen.baitQty ?? [2, 4];
      const n = lo + Math.floor(Math.random() * (hi - lo + 1));
      addItem(g, chosen.baitId, n);
      items.push({ name: chosen.name, emoji: chosen.emoji, qty: n });
    } else if (chosen.kind === 'relic') {
      relics += 1;
      items.push({ name: 'Cổ Vật Phù Phép', emoji: '🔮', qty: 1 });
    }
  }

  // Thưởng bảo hiểm thêm cơ hội rơi Cổ Vật Phù Phép cho Lồng cấp cao
  if (relics === 0 && Math.random() < tierDef.relicChance * 0.55) {
    relics += 1;
    items.push({ name: 'Cổ Vật Phù Phép', emoji: '🔮', qty: 1 });
  }

  if (gold > 0) earnGold(g, gold);
  if (shells > 0) earnShells(g, shells);
  if (relics > 0) g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + relics;

  return { gold, shells, relics, items };
}

/** Thu hoạch 1 Lồng Bắt Cua đã sẵn sàng */
export function harvestCrabTrap(g: GameState, trapId: string, now: number = Date.now()): CrabHarvestResult {
  migratePhase4State(g, now);
  const traps = g.crabTraps ?? [];
  const idx = traps.findIndex((t) => t.id === trapId);
  if (idx === -1) return { ok: false, trapId, gold: 0, shells: 0, relics: 0, items: [], msg: 'Không tìm thấy lồng cua này' };
  const trap = traps[idx];
  if (now < trap.readyAt) {
    return {
      ok: false,
      trapId,
      gold: 0,
      shells: 0,
      relics: 0,
      items: [],
      msg: `Lồng chưa tới giờ thu hoạch (còn ${fmtTime(trap.readyAt - now)})`,
    };
  }
  traps.splice(idx, 1);
  const loot = rollCrabTrapLoot(g, trap.tier);
  const parts: string[] = [];
  if (loot.gold > 0) parts.push(`+🪙${fmt(loot.gold)}`);
  if (loot.shells > 0) parts.push(`+🐚${loot.shells}`);
  if (loot.relics > 0) parts.push(`+🔮${loot.relics} Cổ Vật`);
  const summary = loot.items.map((it) => `${it.emoji}${it.name}${it.qty > 1 ? ` ×${it.qty}` : ''}`).join(', ');
  return {
    ok: true,
    trapId,
    ...loot,
    msg: `🦀 Thu hoạch lồng: ${summary}${parts.length ? ` (${parts.join(' · ')})` : ''}!`,
  };
}

/** Thu hoạch nhanh toàn bộ Lồng Bắt Cua đã sẵn sàng */
export function harvestAllCrabTraps(
  g: GameState,
  now: number = Date.now(),
): {
  ok: boolean;
  harvestedCount: number;
  gold: number;
  shells: number;
  relics: number;
  items: { name: string; emoji: string; qty: number }[];
  msg: string;
} {
  migratePhase4State(g, now);
  const readyIds = (g.crabTraps ?? []).filter((t) => now >= t.readyAt).map((t) => t.id);
  if (readyIds.length === 0) {
    return { ok: false, harvestedCount: 0, gold: 0, shells: 0, relics: 0, items: [], msg: 'Chưa có lồng cua nào sẵn sàng thu hoạch' };
  }
  let gold = 0;
  let shells = 0;
  let relics = 0;
  const itemMap = new Map<string, { name: string; emoji: string; qty: number }>();
  for (const id of readyIds) {
    const res = harvestCrabTrap(g, id, now);
    if (!res.ok) continue;
    gold += res.gold;
    shells += res.shells;
    relics += res.relics;
    for (const it of res.items) {
      const prev = itemMap.get(it.name);
      if (prev) prev.qty += it.qty;
      else itemMap.set(it.name, { ...it });
    }
  }
  const parts: string[] = [];
  if (gold > 0) parts.push(`+🪙${fmt(gold)}`);
  if (shells > 0) parts.push(`+🐚${shells}`);
  if (relics > 0) parts.push(`+🔮${relics} Cổ Vật`);
  return {
    ok: true,
    harvestedCount: readyIds.length,
    gold,
    shells,
    relics,
    items: Array.from(itemMap.values()),
    msg: `🦀 Đã thu hoạch ${readyIds.length} lồng cua: ${parts.join(' · ') || 'Thành công'}!`,
  };
}

/** Nâng cấp Lồng Bắt Cua (Cấp 1 → 2 → 3) */
export function upgradeCrabTrapTier(g: GameState): { ok: boolean; newTier: number; cost: number; msg: string } {
  migratePhase4State(g);
  const cur = Math.min(3, Math.max(1, g.crabTrapTier ?? 1));
  if (cur >= 3) {
    return { ok: false, newTier: 3, cost: 0, msg: 'Lồng Bắt Cua đã đạt cấp tối đa (Lồng Pha Lê Đại Dương)!' };
  }
  const nextDef = CRAB_TRAP_TIER_BY_NUM[cur + 1];
  if (!nextDef) return { ok: false, newTier: cur, cost: 0, msg: 'Không tìm thấy cấp nâng cấp tiếp theo' };
  if (g.gold < nextDef.upgradeGold) {
    return { ok: false, newTier: cur, cost: nextDef.upgradeGold, msg: `Không đủ vàng (cần 🪙 ${fmt(nextDef.upgradeGold)})` };
  }
  spendGold(g, nextDef.upgradeGold);
  g.crabTrapTier = nextDef.tier;
  return {
    ok: true,
    newTier: nextDef.tier,
    cost: nextDef.upgradeGold,
    msg: `⬆️ Đã nâng cấp lên ${nextDef.emoji} ${nextDef.name} (tối đa ${nextDef.maxSlots} lồng · ${Math.round(nextDef.durationMs / 60_000)} phút)!`,
  };
}

/** Nhặt Rương Kho Báu Chìm phát hiện bằng Radar Sóng Âm khi lái thuyền (tăng theo cấp Radar + cơ hội vớt Chai Thư!) */
export function collectSonarChest(
  g: GameState,
  now: number = Date.now(),
  zoneId: number = 1,
): { ok: boolean; gold: number; shells: number; relics: number; gems: number; bottle?: OceanBottleDef; msg: string } {
  migratePhase4State(g, now);
  const boat = getBoatStats(g);
  const gold = Math.round((320 + Math.floor(Math.random() * 520)) * boat.sonarLootMult);
  const shells = Math.max(1, Math.round((1 + Math.floor(Math.random() * 2)) * (boat.up.sonar >= 2 ? 1.5 : 1)));
  const gems = Math.random() < 0.24 + boat.up.sonar * 0.06 ? 2 + Math.floor(Math.random() * 3) : 0;
  const relics = Math.random() < 0.22 + boat.up.sonar * 0.08 ? 1 : 0;

  earnGold(g, gold);
  earnShells(g, shells);
  if (gems > 0) g.gems += gems;
  if (relics > 0) g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + relics;

  const btl = rollBottleDiscovery(g, zoneId, boat.sonarBottleChance, now);

  const parts = [`+🪙${fmt(gold)}`, `+🐚${shells}`];
  if (gems > 0) parts.push(`+💎${gems}`);
  if (relics > 0) parts.push(`+🔮${relics} Cổ Vật`);
  if (btl) parts.push(`+🍾 Chai Thư "${btl.bottle.title}"`);
  return {
    ok: true,
    gold,
    shells,
    relics,
    gems,
    bottle: btl?.bottle,
    msg: `📡 Trục Vớt Rương Chìm Radar: ${parts.join(' · ')}!`,
  };
}

// ---------------- 🏛️ Bảo Tàng Thủy Cung Sống 5 Khu Bể

export function ensureAquariumMuseum(g: GameState, now: number = Date.now()): AquariumMuseumState {
  migratePhase4State(g, now);
  return g.aquariumMuseum!;
}

/** Tính điểm Danh Vọng Thủy Cung của 1 con cá trưng bày (cộng thưởng Đột Biến, Kích thước & Đúng khu sinh thái!) */
export function fishPrestigeValue(fish: CaughtFish, habitatMatch = false): number {
  const rarityBase: Record<CaughtFish['rarity'], number> = {
    common: 18,
    rare: 48,
    epic: 120,
    legendary: 280,
    mythic: 650,
  };
  const base = rarityBase[fish.rarity] ?? 20;
  const tierMult = 1 + Math.max(0, fish.tier) * 0.25;
  const mutMult = fish.mutation ? FISH_MUTATIONS[fish.mutation].priceMult * 0.85 : 1;
  const matchMult = habitatMatch ? 1.25 : 1;
  return Math.round(base * tierMult * mutMult * matchMult);
}

/** Thả 1 con cá từ `fishBag` vào 1 trong 5 khu bể Bảo Tàng Thủy Cung */
export function addFishToMuseumTank(
  g: GameState,
  tankId: AquariumHabitatId,
  fishUuid: string,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const hab = AQUARIUM_HABITAT_BY_ID[tankId];
  if (!hab) return { ok: false, msg: 'Khu bể không hợp lệ' };
  const museum = ensureAquariumMuseum(g, now);
  const bag = g.fishing?.fishBag ?? [];
  const idx = bag.findIndex((f) => f.uuid === fishUuid);
  if (idx === -1) return { ok: false, msg: 'Không tìm thấy con cá này trong Kho Cá' };

  const allPlaced = Object.values(museum.tanks).flat();
  if (allPlaced.length >= MAX_MUSEUM_FISH) {
    return { ok: false, msg: `Bảo Tàng đã đủ tối đa ${MAX_MUSEUM_FISH} cá trưng bày!` };
  }
  const tank = (museum.tanks[tankId] ??= []);
  if (tank.length >= MAX_TANK_FISH) {
    return { ok: false, msg: `Bể ${hab.name} đã đầy (${MAX_TANK_FISH}/${MAX_TANK_FISH} cá)!` };
  }
  if (allPlaced.some((f) => f.uuid === fishUuid)) {
    return { ok: false, msg: 'Con cá này đã ở trong Thủy Cung rồi' };
  }

  // Nếu trước đó thủy cung trống hoàn toàn -> đặt lại mốc tính vé để tránh nhận 24h vàng miễn phí tức thì
  if (allPlaced.length === 0) museum.lastCollectAt = now;

  const [fish] = bag.splice(idx, 1);
  tank.push(fish);
  return { ok: true, msg: `🏛️ Đã thả ${fish.emoji} ${fish.name} vào bể ${hab.emoji} ${hab.name}!` };
}

/** Đưa 1 con cá từ Bảo Tàng Thủy Cung quay về Kho Cá */
export function removeFishFromMuseumTank(
  g: GameState,
  tankId: AquariumHabitatId,
  fishUuid: string,
): { ok: boolean; msg: string } {
  const hab = AQUARIUM_HABITAT_BY_ID[tankId];
  const museum = ensureAquariumMuseum(g);
  const tank = museum.tanks[tankId];
  if (!hab || !Array.isArray(tank)) return { ok: false, msg: 'Không tìm thấy khu bể' };
  const idx = tank.findIndex((f) => f.uuid === fishUuid);
  if (idx === -1) return { ok: false, msg: 'Không tìm thấy con cá này trong bể' };

  const [fish] = tank.splice(idx, 1);
  if (!g.fishing.fishBag) g.fishing.fishBag = [];
  g.fishing.fishBag.unshift(fish);
  return { ok: true, msg: `↩️ Đã đưa ${fish.emoji} ${fish.name} từ bể ${hab.name} về Kho Cá!` };
}

export interface AquariumPrestigeInfo {
  prestige: number;
  goldPerHour: number;
  pendingGold: number;
  totalFish: number;
  uniqueSpecies: number;
  maxFish: number;
  perTankCount: Record<AquariumHabitatId, number>;
}

/** Tính điểm Danh Vọng, tốc độ thu vé tham quan/giờ và tiền vé đang chờ thu của Bảo Tàng Thủy Cung */
export function calcAquariumPrestige(g: GameState, now: number = Date.now()): AquariumPrestigeInfo {
  const museum = g.aquariumMuseum;
  const perTankCount: Record<AquariumHabitatId, number> = {
    lake_tank: 0,
    coral_tank: 0,
    lantern_tank: 0,
    aurora_tank: 0,
    cosmic_tank: 0,
  };
  if (!museum || !museum.tanks) {
    return { prestige: 0, goldPerHour: 0, pendingGold: 0, totalFish: 0, uniqueSpecies: 0, maxFish: MAX_MUSEUM_FISH, perTankCount };
  }

  let prestige = 0;
  let totalFish = 0;
  const species = new Set<string>();

  for (const hab of AQUARIUM_HABITATS) {
    const list = Array.isArray(museum.tanks[hab.id]) ? museum.tanks[hab.id] : [];
    perTankCount[hab.id] = list.length;
    for (const f of list) {
      totalFish++;
      species.add(f.id);
      const match = f.zoneId >= hab.zoneRange[0] && f.zoneId <= hab.zoneRange[1];
      prestige += fishPrestigeValue(f, match);
    }
  }
  // Thưởng đa dạng loài (+20 Danh Vọng mỗi loài duy nhất) & bể đầy (+12%/bể đạt 6/6)
  prestige += species.size * 20;
  const fullTanks = Object.values(perTankCount).filter((c) => c >= MAX_TANK_FISH).length;
  const goldPerHour = totalFish > 0 ? Math.max(120, Math.round(prestige * 3.2 * (1 + fullTanks * 0.12))) : 0;
  const elapsedMs = Math.max(0, Math.min(24 * 3_600_000, now - (museum.lastCollectAt || now)));
  const pendingGold = goldPerHour > 0 ? Math.floor((goldPerHour * elapsedMs) / 3_600_000) : 0;

  return {
    prestige,
    goldPerHour,
    pendingGold,
    totalFish,
    uniqueSpecies: species.size,
    maxFish: MAX_MUSEUM_FISH,
    perTankCount,
  };
}

/** Thu tiền vé tham quan tích lũy từ Bảo Tàng Thủy Cung */
export function claimAquariumIncome(
  g: GameState,
  now: number = Date.now(),
): { ok: boolean; gold: number; msg: string } {
  const museum = ensureAquariumMuseum(g, now);
  const info = calcAquariumPrestige(g, now);
  if (info.totalFish === 0) {
    return { ok: false, gold: 0, msg: 'Hãy thả ít nhất 1 con cá vào Thủy Cung để đón khách tham quan!' };
  }
  if (info.pendingGold < 1) {
    return { ok: false, gold: 0, msg: 'Vé tham quan đang tích lũy — quay lại sau ít phút nhé!' };
  }
  earnGold(g, info.pendingGold);
  museum.lastCollectAt = now;
  return { ok: true, gold: info.pendingGold, msg: `🪙 Đã thu +${fmt(info.pendingGold)} Vàng tiền vé tham quan Thủy Cung!` };
}

/** Nhận mốc thưởng Danh Vọng / Số lượng cá của Bảo Tàng Thủy Cung */
export function claimAquariumMilestone(
  g: GameState,
  milestoneId: string,
  now: number = Date.now(),
): { ok: boolean; msg: string; reward?: Reward; relics?: number; cosmicRelics?: number } {
  const museum = ensureAquariumMuseum(g, now);
  const def = AQUARIUM_MILESTONES.find((m) => m.id === milestoneId);
  if (!def) return { ok: false, msg: 'Mốc thưởng không tồn tại' };
  if (museum.claimedMilestones.includes(milestoneId)) {
    return { ok: false, msg: `Bạn đã nhận mốc « ${def.label} » rồi!` };
  }
  const info = calcAquariumPrestige(g, now);
  if (def.reqFish && info.totalFish < def.reqFish) {
    return { ok: false, msg: `Cần trưng bày ít nhất ${def.reqFish} cá (hiện ${info.totalFish})` };
  }
  if (def.reqPrestige && info.prestige < def.reqPrestige) {
    return { ok: false, msg: `Cần đạt ${fmt(def.reqPrestige)} Danh Vọng (hiện ${fmt(info.prestige)})` };
  }

  museum.claimedMilestones.push(milestoneId);
  giveReward(g, def.reward);
  if (def.relics) g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + def.relics;
  if (def.cosmicRelics) g.cosmicRelics = Math.max(0, Math.floor(Number(g.cosmicRelics) || 0)) + def.cosmicRelics;

  const extraParts: string[] = [rewardText(def.reward)];
  if (def.relics) extraParts.push(`🔮×${def.relics}`);
  if (def.cosmicRelics) extraParts.push(`🌌×${def.cosmicRelics}`);
  return {
    ok: true,
    reward: def.reward,
    relics: def.relics,
    cosmicRelics: def.cosmicRelics,
    msg: `🏛️ Đã nhận mốc « ${def.label} »: ${extraParts.join(' · ')}!`,
  };
}
