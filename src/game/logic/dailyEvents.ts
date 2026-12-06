import {
  DAY1_WHEEL_SLICES,
  DAY2_PEARL_FLOORS,
  DAY3_PIRATE_FILLERS,
  DAY4_FORGE_TIERS,
  DAY6_OCEAN_DICE_TILES,
  getTodayDailyEvent,
  type DailyEventDef,
  type DailyEventMissionTrackKind,
  type DailyEventRewardBundle,
} from '../config/dailyEvents';
import { TIMED_MAPS_CONFIG, WARP_PASS_DURATION_MS } from '../config/events';
import { COSMETIC_BY_ID, ROD_BY_ID, type RodRarity } from '../config/shops';
import { BOBBER_BY_ID, REEL_BY_ID } from '../config/tackle';
import { ROOM_BLESSING_BY_ID } from '../config/phase8Features';
import type {
  DailyEventState,
  DailyPirateBoardState,
  GameState,
  Reward,
} from '../types';
import { dayKey, fail, fmt } from '../utils';
import { giveReward, rewardText, spendGems, track } from './core';
import { ensureEventPassState, grantEventProgress } from './phase7Events';

// ============================================================================
// 📅 LÕI XỬ LÝ SỰ KIỆN 1 NGÀY — 7 NGÀY 7 THỨC CHƠI & 7 BỘ PHẦN QUÀ KHÁC NHAU
// Tự động kết thúc lúc 23:59:59 & chuyển sang lễ hội ngày mới lúc 00:00!
// ============================================================================

function makeFreshPirateBoard(boardId: number): DailyPirateBoardState {
  const grandSlot = Math.floor(Math.random() * 9);
  let doubleSlot = Math.floor(Math.random() * 8);
  if (doubleSlot >= grandSlot) doubleSlot += 1;
  return {
    boardId,
    grandSlot,
    doubleSlot,
    grandFound: false,
    doubleNext: false,
    slots: Array.from({ length: 9 }, (_, index) => ({ index, flipped: false })),
  };
}

function createFreshDailyEventState(ev: DailyEventDef, todayKey: string): DailyEventState {
  const base: DailyEventState = {
    dayKey: todayKey,
    eventId: ev.id,
    score: 0,
    freePlaysLeft: ev.starterFreePlays,
    playsUsed: 0,
    extraPlaysUsed: 0,
    missionProgress: {},
    claimedMissions: [],
    claimedMilestones: [],
    flashBought: {},
    recentLogs: [],
  };

  if (ev.mechanic === 'pearl_dive') {
    base.pearlDive = {
      active: false,
      floor: 1,
      crabSlot: 0,
      bankedPearls: 0,
      bankedGold: 0,
      bankedShells: 0,
      history: [],
    };
  } else if (ev.mechanic === 'pirate_flip') {
    base.pirateBoard = makeFreshPirateBoard(1);
  } else if (ev.mechanic === 'forge_hammer') {
    base.forge = {
      tierIndex: 0,
      hp: DAY4_FORGE_TIERS[0].maxHp,
      maxHp: DAY4_FORGE_TIERS[0].maxHp,
      combo: 0,
      shatteredCount: 0,
    };
  } else if (ev.mechanic === 'lantern_catch') {
    base.lanternBest = 0;
  } else if (ev.mechanic === 'ocean_dice') {
    base.dice = { pos: 0, laps: 0, lastRoll: 0 };
  } else if (ev.mechanic === 'royal_vault') {
    base.royalVault = { round: 1, fever: 0 };
  }

  return base;
}

/** Đảm bảo `g.dailyEvent` luôn khớp chính xác ngày hôm nay (đúng 00:00 tự làm mới sang sự kiện ngày mới!) */
export function ensureDailyEventState(g: GameState, now: number = Date.now()): DailyEventState {
  const today = dayKey(now);
  const ev = getTodayDailyEvent(now);
  if (!g.dailyEvent || g.dailyEvent.dayKey !== today || g.dailyEvent.eventId !== ev.id) {
    g.dailyEvent = createFreshDailyEventState(ev, today);
    return g.dailyEvent;
  }
  const st = g.dailyEvent;
  if (!st.missionProgress || typeof st.missionProgress !== 'object') st.missionProgress = {};
  if (!Array.isArray(st.claimedMissions)) st.claimedMissions = [];
  if (!Array.isArray(st.claimedMilestones)) st.claimedMilestones = [];
  if (!st.flashBought || typeof st.flashBought !== 'object') st.flashBought = {};
  if (!Array.isArray(st.recentLogs)) st.recentLogs = [];

  if (ev.mechanic === 'pearl_dive' && !st.pearlDive) {
    st.pearlDive = { active: false, floor: 1, crabSlot: 0, bankedPearls: 0, bankedGold: 0, bankedShells: 0, history: [] };
  }
  if (ev.mechanic === 'pirate_flip' && (!st.pirateBoard || !Array.isArray(st.pirateBoard.slots) || st.pirateBoard.slots.length !== 9)) {
    st.pirateBoard = makeFreshPirateBoard(1);
  }
  if (ev.mechanic === 'forge_hammer' && !st.forge) {
    st.forge = { tierIndex: 0, hp: DAY4_FORGE_TIERS[0].maxHp, maxHp: DAY4_FORGE_TIERS[0].maxHp, combo: 0, shatteredCount: 0 };
  }
  if (ev.mechanic === 'ocean_dice' && !st.dice) {
    st.dice = { pos: 0, laps: 0, lastRoll: 0 };
  }
  if (ev.mechanic === 'royal_vault' && !st.royalVault) {
    st.royalVault = { round: 1, fever: 0 };
  }
  return st;
}

function pushDailyLog(st: DailyEventState, emoji: string, label: string, detail: string, now: number) {
  st.recentLogs = [{ emoji, label, detail, at: now }, ...(st.recentLogs ?? [])].slice(0, 6);
}

/** Áp dụng toàn bộ gói quà của Sự Kiện 1 Ngày (hỗ trợ cả Cần, Máy, Phao, Trang phục, Vật Tổ, Vé Map, Phúc Lành Phòng, Vật Liệu...) */
export function applyDailyEventReward(
  g: GameState,
  bundle: DailyEventRewardBundle,
  now: number = Date.now(),
): string {
  const parts: string[] = [];

  // Chuẩn bị phần thưởng cốt lõi để giveReward xử lý (Vàng, KC, Sò, Mồi, Vật liệu, Cổ vật, Cần, Máy, Phao, Trang phục...)
  const coreReward: Reward = {
    gold: bundle.gold,
    gems: bundle.gems,
    shells: bundle.shells,
    items: bundle.items,
    rodMaterials: bundle.rodMaterials,
    enchantRelics: bundle.enchantRelics,
    cosmicRelics: bundle.cosmicRelics,
    salvageParts: bundle.salvageParts,
    chumBuckets: bundle.chumBuckets,
    bossScales: bundle.bossScales,
    eventTokens: bundle.eventTokens,
    rod: bundle.rod,
    reel: bundle.reel,
    bobber: bundle.bobber,
    cosmetic: bundle.cosmetic,
    titles: bundle.titles,
  };

  // Kiểm tra trước món trùng để ghi rõ quy đổi Kim Cương trong mô tả
  const hadRod = Boolean(bundle.rod && g.fishingGear?.rods?.includes(bundle.rod));
  const hadReel = Boolean(bundle.reel && g.fishingGear?.reels?.includes(bundle.reel));
  const hadBobber = Boolean(bundle.bobber && g.fishingGear?.bobbers?.includes(bundle.bobber));
  const hadCos = Boolean(bundle.cosmetic && g.cosmetics?.owned?.includes(bundle.cosmetic));

  giveReward(g, coreReward);
  const coreStr = rewardText(coreReward);
  if (coreStr && coreStr !== 'không có gì') {
    let adjusted = coreStr;
    if (hadRod && bundle.rod) adjusted += ' (đã có → quy đổi 💎)';
    else if (hadReel && bundle.reel) adjusted += ' (đã có → +50💎)';
    else if (hadBobber && bundle.bobber) adjusted += ' (đã có → +40💎)';
    else if (hadCos && bundle.cosmetic) adjusted += ' (đã có → +100💎)';
    parts.push(adjusted);
  }

  if (bundle.totemId && (bundle.totemQty ?? 1) > 0) {
    // Quy đổi thưởng Vật Tổ cũ sang Cổ Vật Phù Phép
    const q = Math.max(1, Math.floor(bundle.totemQty ?? 1)) * 2;
    g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + q;
    parts.push(`🔮Cổ Vật ×${q}`);
  }

  if (bundle.warpMapId) {
    if (!g.mapPasses) g.mapPasses = {};
    const cur = g.mapPasses[bundle.warpMapId] ?? 0;
    g.mapPasses[bundle.warpMapId] = Math.max(now, cur) + WARP_PASS_DURATION_MS;
    const cfg = TIMED_MAPS_CONFIG[bundle.warpMapId];
    parts.push(`🎟️Vé ${cfg.shortName} (15p)`);
  }

  if (bundle.blessingKind && (bundle.blessingQty ?? 1) > 0) {
    if (!g.partyBlessings) g.partyBlessings = {};
    const q = Math.max(1, Math.floor(bundle.blessingQty ?? 1));
    g.partyBlessings[bundle.blessingKind] = (g.partyBlessings[bundle.blessingKind] ?? 0) + q;
    const bDef = ROOM_BLESSING_BY_ID[bundle.blessingKind];
    parts.push(`${bDef?.emoji ?? '🎆'}${bDef?.shortName ?? 'Phúc Lành'} ×${q}`);
  }

  return parts.join(' · ') || 'Quà sự kiện';
}

function scaleBundle(bundle: DailyEventRewardBundle, mult: number): DailyEventRewardBundle {
  if (mult <= 1) return bundle;
  const out: DailyEventRewardBundle = { ...bundle };
  if (out.gold) out.gold = Math.round(out.gold * mult);
  if (out.gems) out.gems = Math.round(out.gems * mult);
  if (out.shells) out.shells = Math.round(out.shells * mult);
  if (out.eventTokens) out.eventTokens = Math.round(out.eventTokens * mult);
  if (out.salvageParts) out.salvageParts = Math.round(out.salvageParts * mult);
  if (out.enchantRelics) out.enchantRelics = Math.round(out.enchantRelics * mult);
  if (out.chumBuckets) out.chumBuckets = Math.round(out.chumBuckets * mult);
  if (out.items) {
    const nextItems: Record<string, number> = {};
    for (const [k, v] of Object.entries(out.items)) nextItems[k] = Math.round(v * mult);
    out.items = nextItems;
  }
  if (out.rodMaterials) {
    const nextMats: Record<string, number> = {};
    for (const [k, v] of Object.entries(out.rodMaterials)) nextMats[k] = Math.round(v * mult);
    out.rodMaterials = nextMats;
  }
  return out;
}

/** Khấu trừ 1 lượt chơi sự kiện hôm nay (ưu tiên dùng lượt MIỄN PHÍ trước, hết mới trừ Xu hoặc KC) */
function consumeDailyPlay(
  g: GameState,
  ev: DailyEventDef,
  st: DailyEventState,
  payWith: 'tokens' | 'gems',
  now: number,
): boolean {
  if (st.freePlaysLeft > 0) {
    st.freePlaysLeft -= 1;
    st.playsUsed += 1;
    return true;
  }
  if (st.extraPlaysUsed >= ev.maxExtraPlaysPerDay) {
    fail(`Bạn đã dùng tối đa ${ev.maxExtraPlaysPerDay} lượt chơi thêm hôm nay — hẹn 00:00 sang lễ hội mới nhé!`);
  }
  if (payWith === 'tokens') {
    const ep = ensureEventPassState(g, now);
    if (ep.tokens < ev.extraPlayCostTokens) {
      fail(`Cần 🎫 ${ev.extraPlayCostTokens} Xu Sự Kiện (hiện có 🎫 ${ep.tokens}) hoặc làm Nhiệm Vụ Ngày nhận lượt FREE!`);
    }
    ep.tokens -= ev.extraPlayCostTokens;
  } else {
    spendGems(g, ev.extraPlayCostGems);
  }
  st.extraPlaysUsed += 1;
  st.playsUsed += 1;
  return false;
}

function pickPreferredFromIds(ownedList: readonly string[], pool: readonly string[]): { id: string; isNew: boolean } {
  const owned = new Set(ownedList);
  const unowned = pool.filter((id) => !owned.has(id));
  const candidates = unowned.length > 0 ? unowned : pool;
  const picked = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
  return { id: picked, isNew: !owned.has(picked) };
}

// ============================================================================
// 📋 NHIỆM VỤ SỰ KIỆN NGÀY · MỐC QUÀ NGÀY · QUẦY ĐỔI XU 24H
// ============================================================================

/** Ghi nhận tiến độ cho 3 Nhiệm Vụ Sự Kiện Hôm Nay (gọi từ life.ts, rodUpgrade.ts, phase7Events.ts) */
export function trackDailyEventMission(
  g: GameState,
  kind: DailyEventMissionTrackKind,
  amount = 1,
  now: number = Date.now(),
): void {
  if (!Number.isFinite(amount) || amount <= 0) return;
  const ev = getTodayDailyEvent(now);
  const st = ensureDailyEventState(g, now);
  for (const m of ev.missions) {
    if (m.track !== kind) continue;
    if (st.claimedMissions.includes(m.id)) continue;
    const prev = st.missionProgress[m.id] ?? 0;
    st.missionProgress[m.id] = Math.min(m.target, prev + Math.floor(amount));
  }
}

export function claimDailyEventMission(
  g: GameState,
  missionId: string,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const ev = getTodayDailyEvent(now);
  const st = ensureDailyEventState(g, now);
  const m = ev.missions.find((x) => x.id === missionId);
  if (!m) return { ok: false, msg: 'Nhiệm vụ sự kiện hôm nay không hợp lệ!' };
  if (st.claimedMissions.includes(m.id)) return { ok: false, msg: 'Bạn đã nhận nhiệm vụ này hôm nay rồi!' };
  const prog = st.missionProgress[m.id] ?? 0;
  if (prog < m.target) return { ok: false, msg: `Cần hoàn thành ${fmt(m.target)} (hiện ${fmt(prog)})!` };

  st.claimedMissions.push(m.id);
  st.freePlaysLeft += m.freePlays;
  st.score += m.scoreBonus;
  const lootStr = applyDailyEventReward(g, m.reward, now);
  grantEventProgress(g, 25, 0, now);
  return {
    ok: true,
    msg: `✅ ${m.title}: +${m.freePlays} lượt chơi FREE · +${m.scoreBonus} ${ev.scoreEmoji} · ${lootStr}!`,
  };
}

export function claimDailyEventMilestone(
  g: GameState,
  index: number,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const ev = getTodayDailyEvent(now);
  const st = ensureDailyEventState(g, now);
  const ms = ev.milestones.find((m) => m.index === index);
  if (!ms) return { ok: false, msg: 'Mốc quà ngày không hợp lệ!' };
  if (st.claimedMilestones.includes(ms.index)) return { ok: false, msg: `Bạn đã nhận ${ms.label} hôm nay rồi!` };
  if (st.score < ms.scoreReq) {
    return { ok: false, msg: `Cần ${fmt(ms.scoreReq)} ${ev.scoreUnit} (hiện có ${fmt(st.score)})!` };
  }

  st.claimedMilestones.push(ms.index);
  const lootStr = applyDailyEventReward(g, ms.reward, now);
  grantEventProgress(g, 35, 8, now);
  pushDailyLog(st, ms.emoji, `${ms.label}: ${ms.name}`, lootStr, now);
  return {
    ok: true,
    msg: `🎁 Mở ${ms.label} · ${ms.emoji} ${ms.name}: ${lootStr}!`,
  };
}

export function buyDailyEventFlashOffer(
  g: GameState,
  offerId: string,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const ev = getTodayDailyEvent(now);
  const st = ensureDailyEventState(g, now);
  const offer = ev.flashShop.find((o) => o.id === offerId);
  if (!offer) return { ok: false, msg: 'Ưu đãi này không có trong ngày hôm nay!' };
  const bought = st.flashBought[offer.id] ?? 0;
  if (bought >= offer.maxBuys) return { ok: false, msg: `Đã hết lượt đổi ${offer.name} hôm nay!` };

  const ep = ensureEventPassState(g, now);
  if (ep.tokens < offer.costTokens) {
    return { ok: false, msg: `Cần 🎫 ${offer.costTokens} Xu Sự Kiện (hiện có 🎫 ${ep.tokens})!` };
  }
  ep.tokens -= offer.costTokens;
  st.flashBought[offer.id] = bought + 1;
  const lootStr = applyDailyEventReward(g, offer.reward, now);
  pushDailyLog(st, offer.emoji, `Đổi ${offer.name}`, lootStr, now);
  return {
    ok: true,
    msg: `🛍️ Đổi ưu đãi ${ev.weekdayLabel} · ${offer.emoji} ${offer.name}: ${lootStr}!`,
  };
}

/** Đếm số quà / nhiệm vụ / lượt chơi miễn phí đang chờ của Sự Kiện 1 Ngày hôm nay (cho badge HUD & Sidebar) */
export function countUnclaimedDailyEventRewards(g: GameState, now: number = Date.now()): number {
  const ev = getTodayDailyEvent(now);
  const today = dayKey(now);
  if (!g.dailyEvent || g.dailyEvent.dayKey !== today || g.dailyEvent.eventId !== ev.id) {
    // Ngày mới sang 00:00 luôn có lượt FREE chào đón!
    return 1;
  }
  const st = g.dailyEvent;
  let count = 0;
  if (st.freePlaysLeft > 0) count += 1;
  for (const m of ev.missions) {
    if (!st.claimedMissions.includes(m.id) && (st.missionProgress[m.id] ?? 0) >= m.target) {
      count += 1;
    }
  }
  for (const ms of ev.milestones) {
    if (!st.claimedMilestones.includes(ms.index) && st.score >= ms.scoreReq) {
      count += 1;
    }
  }
  return count;
}

// ============================================================================
// 🎡 NGÀY 1 (THỨ 2): VÒNG QUAY KHAI TUẦN (8 Ô)
// ============================================================================

export interface Day1WheelSpinResult {
  index: number;
  label: string;
  detail: string;
  emoji: string;
  rarity: RodRarity;
  rodId?: string;
  scoreGain: number;
  isJackpot: boolean;
  usedFree: boolean;
  msg: string;
}

export function playDay1Wheel(
  g: GameState,
  payWith: 'tokens' | 'gems' = 'tokens',
  now: number = Date.now(),
): Day1WheelSpinResult {
  const ev = getTodayDailyEvent(now);
  if (ev.mechanic !== 'fortune_wheel') fail('Vòng Quay Khai Tuần chỉ mở duy nhất vào Thứ 2!');
  const st = ensureDailyEventState(g, now);
  const usedFree = consumeDailyPlay(g, ev, st, payWith, now);

  const totalWeight = DAY1_WHEEL_SLICES.reduce((s, x) => s + x.weight, 0);
  let roll = Math.random() * totalWeight;
  let index = 0;
  while (index < DAY1_WHEEL_SLICES.length - 1) {
    if (roll < DAY1_WHEEL_SLICES[index].weight) break;
    roll -= DAY1_WHEEL_SLICES[index].weight;
    index++;
  }

  const slice = DAY1_WHEEL_SLICES[index];
  let rodId: string | undefined;
  let label = slice.label;
  let detail = '';

  if (slice.rodPool && slice.rodPool.length > 0) {
    const picked = pickPreferredFromIds(g.fishingGear?.rods ?? [], slice.rodPool);
    rodId = picked.id;
    const rodDef = ROD_BY_ID[rodId];
    label = rodDef?.name ?? slice.label;
    detail = applyDailyEventReward(g, { rod: rodId }, now);
  } else if (slice.reward) {
    detail = applyDailyEventReward(g, slice.reward, now);
  }

  st.score += slice.score;
  grantEventProgress(g, 20, 4, now);
  track(g, 'event_play', 1, true);
  pushDailyLog(st, slice.emoji, label, detail, now);

  return {
    index,
    label,
    detail,
    emoji: rodId ? (ROD_BY_ID[rodId]?.emoji ?? slice.emoji) : slice.emoji,
    rarity: slice.rarity,
    rodId,
    scoreGain: slice.score,
    isJackpot: Boolean(slice.jackpot || slice.rarity === 'SSR'),
    usedFree,
    msg: `🎡 Vòng Quay Thứ 2: ${label} — ${detail} (+${slice.score}đ)!`,
  };
}

// ============================================================================
// 🦪 NGÀY 2 (THỨ 3): LẶN SÒ NGỌC TRAI (PUSH-YOUR-LUCK 5 TẦNG SÂU)
// ============================================================================

export function startDay2PearlDive(
  g: GameState,
  payWith: 'tokens' | 'gems' = 'tokens',
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const ev = getTodayDailyEvent(now);
  if (ev.mechanic !== 'pearl_dive') fail('Lặn Sò Ngọc Trai chỉ mở duy nhất vào Thứ 3!');
  const st = ensureDailyEventState(g, now);
  if (st.pearlDive?.active) fail('Bạn đang ở dưới đáy biển — hãy cạy sò hoặc bấm Chốt Giỏ Ngọc!');
  consumeDailyPlay(g, ev, st, payWith, now);

  st.pearlDive = {
    active: true,
    floor: 1,
    crabSlot: Math.floor(Math.random() * 4),
    bankedPearls: 0,
    bankedGold: 0,
    bankedShells: 0,
    history: [],
  };
  track(g, 'event_play', 1, true);
  return { ok: true, msg: '🤿 Bắt đầu lặn Tầng 1 · Rạn Cạn! Chọn 1 trong 4 con sò ngọc trai!' };
}

export interface Day2PearlPickResult {
  safe: boolean;
  crabSlot: number;
  pickedSlot: number;
  floorCleared: number;
  completedAll5: boolean;
  pearlsGain: number;
  bonusText: string;
  bobberId?: string;
  msg: string;
}

export function pickDay2PearlShell(
  g: GameState,
  shellIndex: number,
  now: number = Date.now(),
): Day2PearlPickResult {
  const ev = getTodayDailyEvent(now);
  if (ev.mechanic !== 'pearl_dive') fail('Lặn Sò Ngọc Trai chỉ mở duy nhất vào Thứ 3!');
  const st = ensureDailyEventState(g, now);
  const dive = st.pearlDive;
  if (!dive || !dive.active) fail('Hãy bấm "🤿 Bắt Đầu Lặn" trước!');
  if (shellIndex < 0 || shellIndex > 3) fail('Vỏ sò không hợp lệ!');

  const floorDef = DAY2_PEARL_FLOORS[dive.floor - 1] ?? DAY2_PEARL_FLOORS[0];
  const crabSlot = dive.crabSlot;

  if (shellIndex === crabSlot) {
    // Trúng Cua Kẹp! Tầng 1–2 mất trắng; từ Tầng 3 trở lên chỉ giữ lại 25% ngọc & vàng đã gom
    const clearedSafeFloors = Math.max(0, dive.floor - 1);
    const keepPearls = clearedSafeFloors >= 2 ? Math.round(dive.bankedPearls * 0.25) : 0;
    const keepGold = clearedSafeFloors >= 2 ? Math.round(dive.bankedGold * 0.25) : 0;
    const keepShells = clearedSafeFloors >= 3 ? Math.floor(dive.bankedShells * 0.25) : 0;
    dive.active = false;
    dive.history = [...dive.history, { floor: dive.floor, safe: false, pearls: keepPearls }];
    st.score += keepPearls;
    const lootStr =
      keepGold > 0 || keepShells > 0
        ? applyDailyEventReward(g, { gold: keepGold, shells: keepShells }, now)
        : '0 quà (chưa lên bờ kịp!)';
    pushDailyLog(st, '🦀', `Cua Kẹp Tầng ${dive.floor}`, keepPearls > 0 ? `Giữ +${keepPearls}🦪 · ${lootStr}` : 'Mất trắng chuyến lặn', now);
    return {
      safe: false,
      crabSlot,
      pickedSlot: shellIndex,
      floorCleared: dive.floor,
      completedAll5: false,
      pearlsGain: keepPearls,
      bonusText: lootStr,
      msg:
        keepPearls > 0
          ? `🦀 Gặp Cua Kẹp ở Tầng ${dive.floor}! Bạn chỉ cứu được +${keepPearls}🦪 Ngọc & ${lootStr}!`
          : `🦀 Gặp Cua Kẹp ở Tầng ${dive.floor}! Chuyến lặn mất trắng — lần sau hãy chốt lên bờ sớm hơn!`,
    };
  }

  // An toàn! Nhận ngọc tầng hiện tại
  const pearlsAdd = floorDef.basePearls;
  dive.bankedPearls += pearlsAdd;
  dive.bankedGold += floorDef.baseGold;
  dive.bankedShells += floorDef.baseShells;
  dive.history = [...dive.history, { floor: dive.floor, safe: true, pearls: pearlsAdd }];

  if (dive.floor >= 5) {
    // Chinh phục trọn vẹn Tầng 5 Hoàng Cung Nữ Vương! Tự chốt toàn bộ + thưởng thêm cơ hội Phao Cá Koi SSR / Phao Ngọc Trai SR!
    dive.active = false;
    const totalPearls = dive.bankedPearls + 40;
    const totalGold = dive.bankedGold;
    const totalShells = dive.bankedShells + 3;
    const bundle: DailyEventRewardBundle = {
      gold: Math.round(totalGold * 0.6),
      shells: Math.max(2, Math.round(totalShells * 0.55)),
      gems: 6,
      eventTokens: 8,
      rodMaterials: { fuel_abyss_oil: 1 },
    };
    let bobberId: string | undefined;
    const roll = Math.random();
    if (roll < 0.05) {
      bobberId = 'bobber_koi';
      bundle.bobber = bobberId;
    } else if (roll < 0.15) {
      bobberId = 'bobber_pearl';
      bundle.bobber = bobberId;
    }
    st.score += totalPearls;
    const lootStr = applyDailyEventReward(g, bundle, now);
    const bobberTag = bobberId ? ` · 🎈 NỔ ${BOBBER_BY_ID[bobberId]?.name ?? bobberId}!` : '';
    grantEventProgress(g, 45, 8, now);
    pushDailyLog(st, '👑', 'Chinh Phục Tầng 5 Đền Ngọc Trai!', `+${totalPearls}🦪 · ${lootStr}`, now);
    return {
      safe: true,
      crabSlot,
      pickedSlot: shellIndex,
      floorCleared: 5,
      completedAll5: true,
      pearlsGain: totalPearls,
      bonusText: lootStr,
      bobberId,
      msg: `👑 ĐỈNH CAO TẦNG 5! Mang về trọn bộ +${totalPearls}🦪 Ngọc Trai · ${lootStr}!${bobberTag}`,
    };
  }

  // Tiến xuống tầng sâu tiếp theo
  const cleared = dive.floor;
  dive.floor += 1;
  dive.crabSlot = Math.floor(Math.random() * 4);
  return {
    safe: true,
    crabSlot,
    pickedSlot: shellIndex,
    floorCleared: cleared,
    completedAll5: false,
    pearlsGain: pearlsAdd,
    bonusText: `+${pearlsAdd}🦪 vào giỏ (Tầng ${cleared} → Tầng ${dive.floor} ×${DAY2_PEARL_FLOORS[dive.floor - 1].mult}!)`,
    msg: `🦪 Mở trúng Ngọc Trai Tầng ${cleared}! Giỏ đang có ${dive.bankedPearls}🦪 — Chốt ngay hay lặn tiếp Tầng ${dive.floor}?`,
  };
}

export function cashOutDay2PearlDive(
  g: GameState,
  now: number = Date.now(),
): { ok: boolean; msg: string; pearls: number; detail: string } {
  const ev = getTodayDailyEvent(now);
  if (ev.mechanic !== 'pearl_dive') fail('Lặn Sò Ngọc Trai chỉ mở duy nhất vào Thứ 3!');
  const st = ensureDailyEventState(g, now);
  const dive = st.pearlDive;
  if (!dive || !dive.active || dive.bankedPearls <= 0) {
    fail('Hãy mở ít nhất 1 con sò trước khi chốt giỏ ngọc!');
  }

  const pearls = dive.bankedPearls;
  const gold = dive.bankedGold;
  const shells = dive.bankedShells;
  const reachedFloor = dive.floor - 1;
  dive.active = false;
  st.score += pearls;

  const bundle: DailyEventRewardBundle = {
    gold,
    shells,
    eventTokens: 6 + reachedFloor * 2,
    ...(reachedFloor >= 3 ? { rodMaterials: { fuel_abyss_oil: 1 } } : {}),
  };
  const detail = applyDailyEventReward(g, bundle, now);
  grantEventProgress(g, 22 + reachedFloor * 5, 4, now);
  pushDailyLog(st, '💎', `Chốt Giỏ Ngọc (Tầng ${reachedFloor})`, `+${pearls}🦪 · ${detail}`, now);

  return {
    ok: true,
    pearls,
    detail,
    msg: `💎 Chốt Giỏ Ngọc an toàn: +${pearls}🦪 Ngọc Trai · ${detail}!`,
  };
}

// ============================================================================
// 🃏 NGÀY 3 (THỨ 4): LẬT THẺ HẢI TẶC 3×3 (CÓ ẤN NHÂN ĐÔI ×2!)
// ============================================================================

export interface Day3PirateFlipResult {
  slotIndex: number;
  kind: 'filler' | 'double' | 'grand';
  label: string;
  detail: string;
  emoji: string;
  rarity: RodRarity;
  doubled: boolean;
  reelId?: string;
  cosmeticId?: string;
  scoreGain: number;
  msg: string;
}

export function flipDay3PirateCard(
  g: GameState,
  slotIndex: number,
  payWith: 'tokens' | 'gems' = 'tokens',
  now: number = Date.now(),
): Day3PirateFlipResult {
  const ev = getTodayDailyEvent(now);
  if (ev.mechanic !== 'pirate_flip') fail('Lật Thẻ Hải Tặc 3×3 chỉ mở duy nhất vào Thứ 4!');
  const st = ensureDailyEventState(g, now);
  const board = st.pirateBoard ?? makeFreshPirateBoard(1);
  st.pirateBoard = board;
  const slot = board.slots[slotIndex];
  if (!slot) fail('Ô bài không hợp lệ!');
  if (slot.flipped) fail('Lá bài này đã lật rồi!');

  consumeDailyPlay(g, ev, st, payWith, now);

  const isDouble = slotIndex === board.doubleSlot;
  const isGrand = slotIndex === board.grandSlot;
  const wasDoubled = !isDouble && board.doubleNext;
  const mult = wasDoubled ? 2 : 1;
  if (wasDoubled) board.doubleNext = false;

  let kind: 'filler' | 'double' | 'grand' = 'filler';
  let label = '';
  let detail = '';
  let emoji = '🎁';
  let rarity: RodRarity = 'R';
  let scoreGain = 25;
  let reelId: string | undefined;
  let cosmeticId: string | undefined;

  if (isDouble) {
    kind = 'double';
    board.doubleNext = true;
    label = '⚡ Ấn Nhân Đôi ×2!';
    emoji = '⚡';
    rarity = 'SSR';
    scoreGain = 35;
    const bonus = applyDailyEventReward(g, { gold: 800, eventTokens: 8 }, now);
    detail = `Lá tiếp theo nhận ×2 quà & điểm! (${bonus})`;
  } else if (isGrand) {
    kind = 'grand';
    board.grandFound = true;
    scoreGain = 80 * mult;
    const roll = Math.random();
    if (roll < 0.16) {
      reelId = 'reel_golden';
      rarity = 'SSR';
      emoji = '👑';
      label = REEL_BY_ID[reelId]?.name ?? 'Máy Hoàng Kim 24K [SSR]';
      detail = applyDailyEventReward(g, scaleBundle({ reel: reelId, gems: 20 }, mult), now);
    } else if (roll < 0.36) {
      reelId = 'reel_carbon';
      rarity = 'SR';
      emoji = '⚙️';
      label = REEL_BY_ID[reelId]?.name ?? 'Máy Carbon Pro-Cast [SR]';
      detail = applyDailyEventReward(g, scaleBundle({ reel: reelId, salvageParts: 3 }, mult), now);
    } else if (roll < 0.56) {
      cosmeticId = 'hat_pirate';
      rarity = 'SSR';
      emoji = '🏴‍☠️';
      label = COSMETIC_BY_ID[cosmeticId]?.name ?? 'Mũ Thuyền Trưởng Hải Tặc';
      detail = applyDailyEventReward(g, scaleBundle({ cosmetic: cosmeticId, gold: 1500 }, mult), now);
    } else {
      rarity = 'SSR';
      emoji = '🏴‍☠️';
      label = wasDoubled ? 'Rương Thuyền Trưởng ×2!' : 'Rương Thuyền Trưởng Hải Tặc';
      detail = applyDailyEventReward(
        g,
        scaleBundle({ gold: 3200, gems: 24, salvageParts: 5, items: { bait_lure_silver: 4 } }, mult),
        now,
      );
    }
  } else {
    const usedIds = new Set(board.slots.filter((s) => s.flipped && s.prizeId).map((s) => s.prizeId!));
    const avail = DAY3_PIRATE_FILLERS.filter((f) => !usedIds.has(f.id));
    const pick = (avail.length > 0 ? avail : DAY3_PIRATE_FILLERS)[
      Math.floor(Math.random() * (avail.length || DAY3_PIRATE_FILLERS.length))
    ];
    slot.prizeId = pick.id;
    label = wasDoubled ? `${pick.label} (×2!)` : pick.label;
    emoji = pick.emoji;
    rarity = pick.rarity;
    scoreGain = pick.score * mult;
    if (pick.reward.reel) reelId = pick.reward.reel;
    detail = applyDailyEventReward(g, scaleBundle(pick.reward, mult), now);
  }

  slot.flipped = true;
  slot.kind = kind;
  slot.label = label;
  slot.emoji = emoji;
  slot.rarity = rarity;
  slot.doubled = wasDoubled;

  st.score += scoreGain;
  grantEventProgress(g, 18, 4, now);
  track(g, 'event_play', 1, true);
  pushDailyLog(st, emoji, label, detail, now);

  return {
    slotIndex,
    kind,
    label,
    detail,
    emoji,
    rarity,
    doubled: wasDoubled,
    reelId,
    cosmeticId,
    scoreGain,
    msg: `🃏 ${label}: ${detail} (+${scoreGain}🗺️)!`,
  };
}

export function shuffleDay3PirateBoard(g: GameState, now: number = Date.now()): { ok: boolean; msg: string } {
  const ev = getTodayDailyEvent(now);
  if (ev.mechanic !== 'pirate_flip') fail('Chỉ áp dụng vào Thứ 4!');
  const st = ensureDailyEventState(g, now);
  const board = st.pirateBoard;
  const allFlipped = board ? board.slots.every((s) => s.flipped) : true;
  const canFree = !board || board.grandFound || allFlipped;
  if (!canFree) fail('Hãy mở trúng 🏴‍☠️ Rương Thuyền Trưởng hoặc hết 9 lá để tráo bàn miễn phí!');
  st.pirateBoard = makeFreshPirateBoard((board?.boardId ?? 1) + 1);
  return { ok: true, msg: '🔄 Đã tráo bàn bài Hải Tặc mới kèm Ấn ×2 & Rương Thuyền Trưởng!' };
}

// ============================================================================
// ⚒️ NGÀY 4 (THỨ 5): LÒ RÈN LONG VIÊM — CANH NHỊP ĐẬP BÚA TÔI BẢO THẠCH
// ============================================================================

export type ForgeStrikeQuality = 'perfect' | 'good' | 'normal';

export interface Day4ForgeStrikeResult {
  quality: ForgeStrikeQuality;
  damage: number;
  combo: number;
  shattered: boolean;
  shatteredTierName?: string;
  scoreGain: number;
  detail: string;
  msg: string;
}

export function strikeDay4ForgeHammer(
  g: GameState,
  quality: ForgeStrikeQuality,
  payWith: 'tokens' | 'gems' = 'tokens',
  now: number = Date.now(),
): Day4ForgeStrikeResult {
  const ev = getTodayDailyEvent(now);
  if (ev.mechanic !== 'forge_hammer') fail('Lò Rèn Long Viêm chỉ mở duy nhất vào Thứ 5!');
  const st = ensureDailyEventState(g, now);
  if (!st.forge) {
    st.forge = { tierIndex: 0, hp: DAY4_FORGE_TIERS[0].maxHp, maxHp: DAY4_FORGE_TIERS[0].maxHp, combo: 0, shatteredCount: 0 };
  }
  consumeDailyPlay(g, ev, st, payWith, now);

  const forge = st.forge;
  const tierDef = DAY4_FORGE_TIERS[forge.tierIndex] ?? DAY4_FORGE_TIERS[0];

  if (quality === 'perfect') forge.combo = Math.min(5, forge.combo + 1);
  else if (quality === 'normal') forge.combo = 0;

  const comboMult = 1 + forge.combo * 0.12;
  const baseDmg = quality === 'perfect' ? 78 : quality === 'good' ? 48 : 32;
  const damage = Math.round(baseDmg * comboMult);
  forge.hp = Math.max(0, forge.hp - damage);

  let scoreGain = quality === 'perfect' ? 48 : quality === 'good' ? 32 : 22;
  let detail = '';
  let shattered = false;
  let shatteredTierName: string | undefined;

  if (forge.hp <= 0) {
    shattered = true;
    shatteredTierName = tierDef.name;
    forge.shatteredCount += 1;
    scoreGain += tierDef.scoreBonus;
    detail = applyDailyEventReward(g, tierDef.reward, now);
    const nextTierIdx = (forge.tierIndex + 1) % DAY4_FORGE_TIERS.length;
    const nextDef = DAY4_FORGE_TIERS[nextTierIdx];
    forge.tierIndex = nextTierIdx;
    forge.hp = nextDef.maxHp;
    forge.maxHp = nextDef.maxHp;
    pushDailyLog(st, '💥', `Tôi Xong ${tierDef.name}!`, detail, now);
  } else {
    // Tia lửa lò rèn nhỏ cho mỗi cú đập
    const sparkBundle: DailyEventRewardBundle =
      quality === 'perfect'
        ? { gold: 900, rodMaterials: { fuel_dragon_fire: 1 }, eventTokens: 8 }
        : quality === 'good'
          ? { gold: 650, rodMaterials: { mat_carbon_fiber: 1 }, eventTokens: 5 }
          : { gold: 450, rodMaterials: { mat_wax: 2 } };
    detail = applyDailyEventReward(g, sparkBundle, now);
    pushDailyLog(
      st,
      quality === 'perfect' ? '🔥' : '🔨',
      quality === 'perfect' ? `Đập Chí Mạng -${damage}` : `Đập Lò Rèn -${damage}`,
      detail,
      now,
    );
  }

  st.score += scoreGain;
  grantEventProgress(g, shattered ? 38 : 18, shattered ? 8 : 3, now);
  track(g, 'event_play', 1, true);

  const qualLabel =
    quality === 'perfect' ? '🔥 HOÀN HẢO CHÍ MẠNG' : quality === 'good' ? '✨ CHUẨN NHỊP' : '🔨 ĐẬP THƯỜNG';
  return {
    quality,
    damage,
    combo: forge.combo,
    shattered,
    shatteredTierName,
    scoreGain,
    detail,
    msg: shattered
      ? `💥 TÔI XONG ${shatteredTierName!.toUpperCase()}! Nhận ${detail} (+${scoreGain}🔥)!`
      : `${qualLabel} (-${damage} HP Phôi · Combo ×${forge.combo}): ${detail} (+${scoreGain}🔥)!`,
  };
}

// ============================================================================
// 🏮 NGÀY 5 (THỨ 6): ĐÊM HỘI HOA ĐĂNG — MINIGAME HÁI LỘC 20 GIÂY
// ============================================================================

export function startDay5LanternRun(
  g: GameState,
  payWith: 'tokens' | 'gems' = 'tokens',
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const ev = getTodayDailyEvent(now);
  if (ev.mechanic !== 'lantern_catch') fail('Đêm Hội Hái Lộc Hoa Đăng chỉ mở duy nhất vào Thứ 6!');
  const st = ensureDailyEventState(g, now);
  consumeDailyPlay(g, ev, st, payWith, now);
  track(g, 'event_play', 1, true);
  return { ok: true, msg: '🏮 Bắt đầu 20 giây Hái Lộc Hoa Đăng — chạm nhanh vào các đèn phát sáng!' };
}

export interface Day5LanternFinishResult {
  runScore: number;
  rank: 'B' | 'A' | 'S' | 'SS';
  detail: string;
  cosmeticId?: string;
  msg: string;
}

export function finishDay5LanternRun(
  g: GameState,
  rawScore: number,
  now: number = Date.now(),
): Day5LanternFinishResult {
  const ev = getTodayDailyEvent(now);
  if (ev.mechanic !== 'lantern_catch') fail('Đêm Hội Hái Lộc Hoa Đăng chỉ mở duy nhất vào Thứ 6!');
  const st = ensureDailyEventState(g, now);

  // Ghi nhận điểm thực tế (bỏ điểm sàn AFK 40đ — phải hái tối thiểu 80đ mới nhận quà!)
  const runScore = Math.max(0, Math.min(480, Math.floor(Number(rawScore) || 0)));
  if (runScore < 80) {
    pushDailyLog(st, '🏮', `Chưa đạt mốc (${runScore}đ)`, 'Cần ≥80đ Lộc Đăng để nhận thưởng', now);
    return {
      runScore,
      rank: 'B',
      detail: 'Chưa đạt mốc 80đ',
      msg: `🏮 Bạn hái được ${runScore}đ Lộc Đăng — cần đạt tối thiểu 80đ trong 20 giây mới nhận thưởng!`,
    };
  }
  st.score += runScore;
  st.lanternBest = Math.max(st.lanternBest ?? 0, runScore);

  const rank: 'B' | 'A' | 'S' | 'SS' =
    runScore >= 320 ? 'SS' : runScore >= 220 ? 'S' : runScore >= 140 ? 'A' : 'B';

  const bundle: DailyEventRewardBundle =
    rank === 'SS'
      ? { gold: 1200, gems: 6, items: { bait_gold: 1 }, eventTokens: 8 }
      : rank === 'S'
        ? { gold: 800, gems: 3, items: { bait_glow: 2 }, eventTokens: 5 }
        : rank === 'A'
          ? { gold: 450, gems: 2, items: { bait_shrimp: 3 }, eventTokens: 3 }
          : { gold: 220, items: { bait_shrimp: 2 }, eventTokens: 2 };

  let cosmeticId: string | undefined;
  if (rank === 'SS' && Math.random() < 0.08) {
    const pick = pickPreferredFromIds(g.cosmetics?.owned ?? [], ['hat_lotus_band', 'back_panda_pack', 'wings_sakura']);
    if (pick.isNew) {
      cosmeticId = pick.id;
      bundle.cosmetic = cosmeticId;
    }
  }

  const detail = applyDailyEventReward(g, bundle, now);
  grantEventProgress(g, rank === 'SS' ? 25 : rank === 'S' ? 18 : 10, rank === 'SS' ? 4 : 2, now);
  pushDailyLog(st, '🏮', `Hái Lộc Hạng ${rank} (${runScore}đ)`, detail, now);

  return {
    runScore,
    rank,
    detail,
    cosmeticId,
    msg: `🏮 Kết thúc Hái Lộc · Hạng ${rank} (+${runScore}🏮 Lộc Đăng): ${detail}!`,
  };
}

// ============================================================================
// 🎲 NGÀY 6 (THỨ 7): HẢI TRÌNH XÚC XẮC 12 Ô QUANH 6 THẾ GIỚI
// ============================================================================

export interface Day6DiceRollResult {
  roll: number;
  fromPos: number;
  landedPos: number;
  finalPos: number;
  boosted: boolean;
  lapCompleted: boolean;
  laps: number;
  tileName: string;
  tileEmoji: string;
  scoreGain: number;
  detail: string;
  petId?: string;
  msg: string;
}

export function rollDay6OceanDice(
  g: GameState,
  payWith: 'tokens' | 'gems' = 'tokens',
  now: number = Date.now(),
): Day6DiceRollResult {
  const ev = getTodayDailyEvent(now);
  if (ev.mechanic !== 'ocean_dice') fail('Hải Trình Xúc Xắc 12 Ô chỉ mở duy nhất vào Thứ 7!');
  const st = ensureDailyEventState(g, now);
  if (!st.dice) st.dice = { pos: 0, laps: 0, lastRoll: 0 };

  consumeDailyPlay(g, ev, st, payWith, now);

  const roll = 1 + Math.floor(Math.random() * 6);
  const fromPos = st.dice.pos;
  const rawNext = fromPos + roll;
  let lapCompleted = rawNext >= 12;
  const landedPos = rawNext % 12;
  const landedTile = DAY6_OCEAN_DICE_TILES[landedPos] ?? DAY6_OCEAN_DICE_TILES[0];

  let finalPos = landedPos;
  let boosted = false;
  if (landedTile.kind === 'boost' && landedTile.boostSteps) {
    boosted = true;
    const afterBoost = landedPos + landedTile.boostSteps;
    if (afterBoost >= 12) lapCompleted = true;
    finalPos = afterBoost % 12;
  }

  st.dice.pos = finalPos;
  st.dice.lastRoll = roll;
  if (lapCompleted) st.dice.laps += 1;

  const finalTile = boosted ? (DAY6_OCEAN_DICE_TILES[finalPos] ?? landedTile) : landedTile;
  let scoreGain = landedTile.score + (lapCompleted ? 40 : 0);
  const rewardParts: string[] = [];
  rewardParts.push(applyDailyEventReward(g, landedTile.reward, now));

  let petId: string | undefined;
  if (landedTile.kind === 'pet_egg' && Math.random() < 0.22) {
    const pick = pickPreferredFromIds(g.cosmetics?.owned ?? [], ['pet_penguin', 'pet_fox_snow', 'pet_cat_lucky', 'pet_unicorn']);
    if (pick.isNew) {
      petId = pick.id;
      rewardParts.push(applyDailyEventReward(g, { cosmetic: petId }, now));
    }
  }

  if (boosted && finalPos !== landedPos) {
    scoreGain += Math.round(finalTile.score * 0.5);
    rewardParts.push(applyDailyEventReward(g, finalTile.reward, now));
  }

  if (lapCompleted) {
    const lapStr = applyDailyEventReward(
      g,
      { gems: 15, eventTokens: 15, enchantRelics: 2 },
      now,
    );
    rewardParts.push(`🏆 Vòng ${st.dice.laps}: ${lapStr}`);
  }

  const detail = rewardParts.join(' · ');
  st.score += scoreGain;
  grantEventProgress(g, lapCompleted ? 40 : 20, lapCompleted ? 8 : 4, now);
  track(g, 'event_play', 1, true);
  pushDailyLog(st, finalTile.emoji, `Xúc xắc ${roll} → ${finalTile.shortName}`, detail, now);

  return {
    roll,
    fromPos,
    landedPos,
    finalPos,
    boosted,
    lapCompleted,
    laps: st.dice.laps,
    tileName: finalTile.name,
    tileEmoji: finalTile.emoji,
    scoreGain,
    detail,
    petId,
    msg: `🎲 Lắc ra ${roll} điểm → ${finalTile.emoji} ${finalTile.name}${boosted ? ' (🌊 Hải Lưu +2!)' : ''}${lapCompleted ? ` · 🏆 Hoàn Vòng ${st.dice.laps}!` : ''}: ${detail}!`,
  };
}

// ============================================================================
// 👑 NGÀY 7 (CHỦ NHẬT): HẦM KHO BÁU HOÀNG GIA (PICK-1-OF-3 THUẦN NGẪU NHIÊN)
// ============================================================================

interface VaultOptionDef {
  tier: 'good' | 'great' | 'royal';
  emoji: string;
  label: string;
  score: number;
  reward: DailyEventRewardBundle;
}

function buildSundayVaultOptions(g: GameState): VaultOptionDef[] {
  const goodPool: VaultOptionDef[] = [
    { tier: 'good', emoji: '🪙', label: 'Túi Lộc Hoàng Gia', score: 32, reward: { gold: 2400, gems: 12, eventTokens: 10 } },
    { tier: 'good', emoji: '🐚', label: 'Rương Sò Ngọc', score: 34, reward: { shells: 6, items: { bait_gold: 2 }, gold: 1200 } },
    { tier: 'good', emoji: '🔮', label: 'Hộp Cổ Vật Chủ Nhật', score: 36, reward: { enchantRelics: 1, gems: 14, chumBuckets: 2 } },
  ];
  const greatPool: VaultOptionDef[] = [
    { tier: 'great', emoji: '🩸', label: 'Bảo Rương Huyết Tinh', score: 52, reward: { items: { bait_dragon_blood: 3 }, gems: 22, shells: 5 } },
    { tier: 'great', emoji: '✨', label: 'Tiệc Thính & Cổ Vật', score: 55, reward: { blessingKind: 'golden_feast', blessingQty: 1, enchantRelics: 2, gems: 18 } },
    { tier: 'great', emoji: '💎', label: 'Kho Kim Cương Hoàng Gia', score: 54, reward: { gems: 32, gold: 3200, eventTokens: 18 } },
  ];

  // Siêu Lộc Hoàng Gia — thuần ngẫu nhiên tỉ lệ thấp cho trang bị SSR VIP (4% Cánh / 4% Cần)!
  const royalRoll = Math.random();
  let royalOpt: VaultOptionDef;
  if (royalRoll < 0.04 && !g.cosmetics?.owned?.includes('wings_phoenix')) {
    royalOpt = { tier: 'royal', emoji: '🔥', label: '👑 Cánh Phượng Hoàng [SSR]!', score: 115, reward: { cosmetic: 'wings_phoenix', gems: 25 } };
  } else if (royalRoll < 0.08 && !g.fishingGear?.rods?.includes('rod_ruby')) {
    royalOpt = { tier: 'royal', emoji: '🔴', label: '👑 Cần Huyết Ngọc [SSR]!', score: 115, reward: { rod: 'rod_ruby', gems: 25 } };
  } else if (royalRoll < 0.40) {
    royalOpt = { tier: 'royal', emoji: '🔮', label: '👑 Rương Long Châu & Vũ Trụ', score: 95, reward: { items: { bait_abyss: 2 }, cosmicRelics: 1, gems: 35, shells: 8 } };
  } else {
    royalOpt = { tier: 'royal', emoji: '👑', label: '👑 SIÊU KHO BÁU HOÀNG GIA', score: 100, reward: { gold: 6500, gems: 55, shells: 10, items: { bait_abyss: 2 }, eventTokens: 25 } };
  }

  const good = goodPool[Math.floor(Math.random() * goodPool.length)];
  const great = greatPool[Math.floor(Math.random() * greatPool.length)];
  const arr = [good, great, royalOpt];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export interface Day7RoyalVaultResult {
  pickedIndex: number;
  tier: 'good' | 'great' | 'royal';
  wasFever: boolean;
  feverAfter: number;
  label: string;
  detail: string;
  emoji: string;
  scoreGain: number;
  chests: { tier: 'good' | 'great' | 'royal'; emoji: string; label: string; detail: string }[];
  msg: string;
}

export function openDay7RoyalVault(
  g: GameState,
  pickedIndex: number,
  payWith: 'tokens' | 'gems' = 'tokens',
  now: number = Date.now(),
): Day7RoyalVaultResult {
  const ev = getTodayDailyEvent(now);
  if (ev.mechanic !== 'royal_vault') fail('Hầm Kho Báu Hoàng Gia chỉ mở duy nhất vào Chủ Nhật!');
  if (pickedIndex < 0 || pickedIndex > 2) fail('Chiếc rương không hợp lệ!');
  const st = ensureDailyEventState(g, now);
  if (!st.royalVault) st.royalVault = { round: 1, fever: 0 };

  consumeDailyPlay(g, ev, st, payWith, now);

  const wasFever = false;
  const options = buildSundayVaultOptions(g);
  const chosen = options[pickedIndex];

  const detail = applyDailyEventReward(g, chosen.reward, now);
  st.score += chosen.score;
  st.royalVault.fever = 0;
  st.royalVault.round += 1;

  const previewText = (b: DailyEventRewardBundle): string => {
    const p: string[] = [];
    const base = rewardText(b as Reward);
    if (base && base !== 'không có gì') p.push(base);
    if (b.totemId) p.push(`🔮Cổ Vật ×${Math.max(1, b.totemQty ?? 1) * 2}`);
    if (b.blessingKind) p.push(`${ROOM_BLESSING_BY_ID[b.blessingKind]?.emoji ?? '🎆'}${ROOM_BLESSING_BY_ID[b.blessingKind]?.shortName ?? 'Phúc Lành'} ×${b.blessingQty ?? 1}`);
    if (b.warpMapId) p.push(`🎟️Vé ${TIMED_MAPS_CONFIG[b.warpMapId]?.shortName ?? 'Map'}`);
    return p.join(' · ') || 'Quà Hoàng Gia';
  };

  const chestsReveal = options.map((opt, idx) => ({
    tier: opt.tier,
    emoji: opt.emoji,
    label: opt.label,
    detail: idx === pickedIndex ? detail : previewText(opt.reward),
  }));
  st.royalVault.lastReveal = {
    pickedIndex,
    wasFever,
    chests: chestsReveal,
  };

  grantEventProgress(g, chosen.tier === 'royal' ? 45 : 22, chosen.tier === 'royal' ? 10 : 5, now);
  track(g, 'event_play', 1, true);
  pushDailyLog(st, chosen.emoji, chosen.label, detail, now);

  return {
    pickedIndex,
    tier: chosen.tier,
    wasFever,
    feverAfter: st.royalVault.fever,
    label: chosen.label,
    detail,
    emoji: chosen.emoji,
    scoreGain: chosen.score,
    chests: chestsReveal,
    msg: `${chosen.emoji} ${chosen.label}: ${detail} (+${chosen.score}👑)!`,
  };
}
