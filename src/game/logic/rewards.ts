import { ACH_BY_ID, ACH_TIERS, ACHIEVEMENTS } from '../config/achievements';
import {
  CARD_FLIP_CLASSIC_FILLERS,
  CARD_FLIP_CLASSIC_GEMS,
  CARD_FLIP_CLASSIC_GRAND_RODS,
  CARD_FLIP_CLASSIC_ROD_CHANCE,
  CARD_FLIP_CLASSIC_TOKENS,
  CARD_FLIP_MILESTONES,
  CARD_FLIP_MYTHIC_FILLERS,
  CARD_FLIP_MYTHIC_GEMS,
  CARD_FLIP_MYTHIC_TOKENS,
  CARD_FLIP_RARE_SR_CHANCE,
  CARD_FLIP_RARE_SSR_CHANCE,
  CARD_FLIP_SHUFFLE_GOLD,
  CARD_FLIP_SR_ROD_POOL,
  CARD_FLIP_SSR_ROD_POOL,
  MYTHIC_WHEEL,
  MYTHIC_WHEEL_COST_GEMS,
  MYTHIC_WHEEL_COST_TOKENS,
  ONLINE_GIFTS,
  WHEEL,
  WHEEL_COST_GEMS,
  WHEEL_COST_TOKENS,
  WHEEL_MAX_SPINS,
} from '../config/meta';
import { ROD_BY_ID, type RodRarity } from '../config/shops';
import { pickWeightedByVipTier } from '../config/shellShop';
import type {
  CardFlipBoardState,
  CardFlipEventState,
  CardFlipTier,
  GameState,
  MythicWheelState,
  Reward,
} from '../types';
import { dayKey, fail } from '../utils';
import { giveReward, rewardText, spendGems, spendGold, track } from './core';
import { ensureEventPassState, grantEventProgress } from './phase7Events';
import { grantTitle } from './titles';

// ---------- Thành tựu ----------

/** bậc tiếp theo có thể nhận (0..3), -1 nếu đã nhận hết */
export const achNextTier = (g: GameState, id: string) => {
  const done = g.achievements[id] ?? 0;
  return done >= ACH_TIERS.length ? -1 : done;
};

export const achClaimable = (g: GameState, id: string) => {
  const t = achNextTier(g, id);
  return t >= 0 && ACH_BY_ID[id].stat(g) >= ACH_BY_ID[id].goals[t];
};

export const achClaimableCount = (g: GameState) => ACHIEVEMENTS.filter((a) => achClaimable(g, a.id)).length;

export function claimAchievement(g: GameState, id: string): string {
  const a = ACH_BY_ID[id];
  if (!a) fail('Không có thành tựu này');
  if (!achClaimable(g, id)) fail('Chưa đạt mốc');
  const t = achNextTier(g, id);
  const tierDef = ACH_TIERS[t];
  g.achievements[id] = t + 1;
  const reward: Reward = { gems: tierDef.gems, ...tierDef.bonus };
  giveReward(g, reward);
  let extra = '';
  if (t === ACH_TIERS.length - 1) {
    grantTitle(g, `ach_${id}`);
    extra = ` · Danh hiệu « ${a.title} »`;
  }
  return `${tierDef.emoji} ${a.name} (${tierDef.name}): ${rewardText(reward)}${extra}`;
}

// ---------- Mốc Cần Thủ Trong Ngày (thay thế Quà Online AFK — bắt buộc câu đủ cá thực tế!) ----------

/** làm mới sổ mốc ngày khi sang ngày mới (không còn thưởng theo thời gian treo tab AFK) */
export function trackOnline(g: GameState, now: number, dt: number) {
  const today = dayKey(now);
  if (g.online.dayKey !== today) g.online = { dayKey: today, ms: 0, claimed: [] };
  g.online.ms += Math.max(0, Math.min(dt, 5000));
}

export function onlineGiftReward(_g: GameState, i: number): Reward {
  return { ...ONLINE_GIFTS[i].reward };
}

export const onlineGiftReady = (g: GameState, i: number, now: number = Date.now()) => {
  const today = dayKey(now);
  const claimed = g.online.dayKey === today ? g.online.claimed : [];
  const catchesToday = g.dailyCatches?.dayKey === today ? g.dailyCatches.count : 0;
  return !claimed.includes(i) && catchesToday >= ONLINE_GIFTS[i].catches;
};

export const onlineGiftReadyCount = (g: GameState, now: number = Date.now()) =>
  ONLINE_GIFTS.filter((_, i) => onlineGiftReady(g, i, now)).length;

export function claimOnlineGift(g: GameState, i: number, now: number = Date.now()): string {
  const gift = ONLINE_GIFTS[i];
  if (!gift) fail('Không có mốc thưởng này');
  const today = dayKey(now);
  if (g.online.dayKey !== today) g.online = { dayKey: today, ms: 0, claimed: [] };
  if (g.online.claimed.includes(i)) fail('Bạn đã nhận mốc này hôm nay rồi');
  const catchesToday = g.dailyCatches?.dayKey === today ? g.dailyCatches.count : 0;
  if (catchesToday < gift.catches) {
    fail(`Hãy câu đủ ${gift.catches} con cá hôm nay (hiện ${catchesToday}/${gift.catches}) để nhận!`);
  }
  const r = onlineGiftReward(g, i);
  giveReward(g, r);
  g.online.claimed.push(i);
  g.stats.onlineGifts++;
  return `🎣 ${gift.label}: ${rewardText(r)}`;
}

// ---------- Helper trừ Xu Sự Kiện & chọn Cần ưu tiên chưa sở hữu ----------

function spendEventTokens(g: GameState, amount: number, now: number) {
  const ep = ensureEventPassState(g, now);
  if (ep.tokens < amount) fail(`Không đủ Xu Sự Kiện (cần 🎫 ${amount}, hiện có 🎫 ${ep.tokens})`);
  ep.tokens -= amount;
}

function pickPreferredRodFromPool(g: GameState, pool: readonly string[]): { rodId: string; isNew: boolean } {
  const owned = new Set(g.fishingGear?.rods ?? []);
  const unowned = pool.filter((id) => ROD_BY_ID[id] && !owned.has(id));
  const candidates = unowned.length > 0 ? unowned : pool.filter((id) => Boolean(ROD_BY_ID[id]));
  const picked = candidates.length > 0 ? pickWeightedByVipTier(candidates) : pool[0];
  return { rodId: picked, isNew: !owned.has(picked) };
}

// ---------- Vòng quay may mắn (Hằng ngày) ----------

export const wheelSpinsToday = (g: GameState, now: number) => (g.wheel.dayKey === dayKey(now) ? g.wheel.spins : 0);
/** Đã tắt lượt quay miễn phí hằng ngày — mọi lượt quay đều cần Xu Sự Kiện hoặc Kim Cương */
export const wheelFree = (_g: GameState, _now: number) => false;

export function wheelReward(g: GameState, i: number): Reward {
  const s = WHEEL[i];
  return s.goldX ? { gold: Math.round(s.goldX * (90 + 18 * Math.min(40, g.player.level))) } : s.reward!;
}

/** quay 1 lượt Vòng Quay Thường — dùng Kim Cương hoặc Xu Sự Kiện (không phát lượt quay miễn phí) */
export function spinWheel(
  g: GameState,
  now: number,
  payWith: 'gems' | 'tokens' = 'gems',
): { index: number; text: string } {
  const used = wheelSpinsToday(g, now);
  if (used >= WHEEL_MAX_SPINS) fail('Hôm nay đã hết 6 lượt quay thường — mai quay tiếp nhé!');
  if (payWith === 'tokens') spendEventTokens(g, WHEEL_COST_TOKENS, now);
  else spendGems(g, WHEEL_COST_GEMS);
  g.wheel = { dayKey: dayKey(now), spins: used + 1 };
  let roll = Math.random() * WHEEL.reduce((s, w) => s + w.weight, 0);
  let index = 0;
  while (index < WHEEL.length - 1 && roll >= WHEEL[index].weight) roll -= WHEEL[index++].weight;
  const r = wheelReward(g, index);
  giveReward(g, r);
  track(g, 'event_play');
  grantEventProgress(g, 15, 0, now);
  return { index, text: `🎡 Vòng Quay May Mắn: ${rewardText(r)}` };
}

// ---------- 💎 Vòng Quay Kho Báu (Sự Kiện — Tỉ lệ rơi Cần Hiếm thấp 2.2%, 0% UR/MYTHIC) ----------

export function ensureMythicWheelState(g: GameState): MythicWheelState {
  if (!g.mythicWheel || typeof g.mythicWheel !== 'object') {
    g.mythicWheel = { pity: 0, totalSpins: 0, history: [] };
  }
  if (!Array.isArray(g.mythicWheel.history)) g.mythicWheel.history = [];
  g.mythicWheel.pity = Math.max(0, Math.floor(Number(g.mythicWheel.pity) || 0));
  g.mythicWheel.totalSpins = Math.max(0, Math.floor(Number(g.mythicWheel.totalSpins) || 0));
  return g.mythicWheel;
}

export interface MythicWheelSpinResult {
  index: number;
  label: string;
  detail: string;
  emoji: string;
  rarity: 'R' | 'SR' | 'SSR' | 'UR' | 'MYTHIC';
  rodId?: string;
  isJackpot: boolean;
  isNewRod?: boolean;
  text: string;
}

function rodDuplicateFallback(rarity: 'R' | 'SR' | 'SSR' | 'UR' | 'MYTHIC'): Reward {
  if (rarity === 'SSR') return { gems: 110, shells: 6 };
  if (rarity === 'SR') return { gems: 55, shells: 4, rodMaterials: { mat_titanium_ring: 2 } };
  return { gems: 25, shells: 2 };
}

export function spinMythicWheel(
  g: GameState,
  now: number,
  payWith: 'tokens' | 'gems' = 'tokens',
): MythicWheelSpinResult {
  if (payWith === 'tokens') spendEventTokens(g, MYTHIC_WHEEL_COST_TOKENS, now);
  else spendGems(g, MYTHIC_WHEEL_COST_GEMS);

  const mw = ensureMythicWheelState(g);
  mw.totalSpins += 1;

  // Quay thuần ngẫu nhiên theo trọng số từng ô (không tích bảo hiểm / không chắc chắn nổ!)
  let index = 0;
  const totalWeight = MYTHIC_WHEEL.reduce((sum, s) => sum + s.weight, 0);
  let roll = Math.random() * totalWeight;
  while (index < MYTHIC_WHEEL.length - 1) {
    const w = MYTHIC_WHEEL[index].weight;
    if (roll < w) break;
    roll -= w;
    index++;
  }

  const slice = MYTHIC_WHEEL[index];
  let rodId: string | undefined;
  let isNewRod: boolean | undefined;
  let title = slice.label;
  let detail = '';

  if (slice.rodPool && slice.rodPool.length > 0) {
    const picked = pickPreferredRodFromPool(g, slice.rodPool);
    rodId = picked.rodId;
    isNewRod = picked.isNew;
    const rodDef = ROD_BY_ID[rodId];
    if (picked.isNew) {
      giveReward(g, { rod: rodId });
      title = rodDef?.name ?? slice.label;
      detail = `Nhận vĩnh viễn ${rodDef?.emoji ?? '🎣'} ${rodDef?.name ?? rodId} [${slice.rarity}]!`;
    } else {
      const fallbackReward = rodDuplicateFallback(slice.rarity);
      giveReward(g, fallbackReward);
      title = `${rodDef?.name ?? slice.label} (Quy Đổi)`;
      detail = `Đã sở hữu — quy đổi ${rewardText(fallbackReward)}`;
    }
  } else if (slice.reward) {
    giveReward(g, slice.reward);
    detail = rewardText(slice.reward);
  }

  mw.history = [{ label: title, rarity: slice.rarity, at: now }, ...(mw.history ?? [])].slice(0, 8);
  track(g, 'event_play');
  grantEventProgress(g, 15, 0, now);

  return {
    index,
    label: title,
    detail,
    emoji: rodId ? (ROD_BY_ID[rodId]?.emoji ?? slice.emoji) : slice.emoji,
    rarity: slice.rarity,
    rodId,
    isJackpot: Boolean(slice.jackpot),
    isNewRod,
    text: `🎡 Vòng Quay Kho Báu: ${title} — ${detail}`,
  };
}

// ---------- 🃏 Sự Kiện Lật Thẻ Bí Ẩn 3×3 (Bàn Thường & Bàn Thần Thoại) ----------

function makeFreshFlipBoard(tier: CardFlipTier, boardId: number): CardFlipBoardState {
  const grandSlot = Math.floor(Math.random() * 9);
  return {
    boardId,
    tier,
    grandSlot,
    grandFound: false,
    slots: Array.from({ length: 9 }, (_, index) => ({ index, flipped: false })),
  };
}

export function ensureCardFlipState(g: GameState, now: number = Date.now()): CardFlipEventState {
  const today = dayKey(now);
  if (!g.cardFlip || typeof g.cardFlip !== 'object') {
    g.cardFlip = {
      freeDayKey: today,
      freeUsed: false,
      totalFlips: 0,
      mythicPity: 0,
      claimedMilestones: [],
      classicBoard: makeFreshFlipBoard('classic', 1),
      mythicBoard: makeFreshFlipBoard('mythic', 1),
    };
    return g.cardFlip;
  }
  if (g.cardFlip.freeDayKey !== today) {
    g.cardFlip.freeDayKey = today;
    g.cardFlip.freeUsed = false;
  }
  if (!Array.isArray(g.cardFlip.claimedMilestones)) g.cardFlip.claimedMilestones = [];
  if (!g.cardFlip.classicBoard || !Array.isArray(g.cardFlip.classicBoard.slots) || g.cardFlip.classicBoard.slots.length !== 9) {
    g.cardFlip.classicBoard = makeFreshFlipBoard('classic', 1);
  }
  if (!g.cardFlip.mythicBoard || !Array.isArray(g.cardFlip.mythicBoard.slots) || g.cardFlip.mythicBoard.slots.length !== 9) {
    g.cardFlip.mythicBoard = makeFreshFlipBoard('mythic', 1);
  }
  return g.cardFlip;
}

/** Đã tắt lượt lật thẻ miễn phí hằng ngày — mỗi lượt đều dùng Xu Sự Kiện hoặc Kim Cương */
export function cardFlipFreeReady(_g: GameState, _now: number = Date.now()): boolean {
  return false;
}

export function cardFlipUnclaimedCount(g: GameState, now: number = Date.now()): number {
  let n = cardFlipFreeReady(g, now) ? 1 : 0;
  if (g.cardFlip) {
    for (let i = 0; i < CARD_FLIP_MILESTONES.length; i++) {
      if (g.cardFlip.totalFlips >= CARD_FLIP_MILESTONES[i].flipsReq && !g.cardFlip.claimedMilestones.includes(i)) {
        n++;
      }
    }
  }
  return n;
}

export interface CardFlipResult {
  tier: CardFlipTier;
  slotIndex: number;
  label: string;
  detail: string;
  emoji: string;
  rarity: RodRarity;
  rodId?: string;
  isGrand: boolean;
  text: string;
}

export function flipMysteryCard(
  g: GameState,
  tier: CardFlipTier,
  slotIndex: number,
  now: number = Date.now(),
  payWith: 'tokens' | 'gems' = 'tokens',
): CardFlipResult {
  const cf = ensureCardFlipState(g, now);
  const board = tier === 'mythic' ? cf.mythicBoard : cf.classicBoard;
  const slot = board.slots[slotIndex];
  if (!slot) fail('Ô bài không hợp lệ!');
  if (slot.flipped) fail('Lá bài này đã lật rồi!');

  if (tier === 'classic') {
    if (payWith === 'tokens') spendEventTokens(g, CARD_FLIP_CLASSIC_TOKENS, now);
    else spendGems(g, CARD_FLIP_CLASSIC_GEMS);
  } else {
    if (payWith === 'tokens') spendEventTokens(g, CARD_FLIP_MYTHIC_TOKENS, now);
    else spendGems(g, CARD_FLIP_MYTHIC_GEMS);
  }

  cf.totalFlips += 1;

  // Lật thuần ngẫu nhiên (không bảo hiểm đếm lượt!)
  const isGrand = slotIndex === board.grandSlot;
  let label = '';
  let detail = '';
  let emoji = '🎁';
  let rarity: RodRarity = 'R';
  let rodId: string | undefined;

  if (isGrand) {
    board.grandFound = true;
    if (tier === 'classic') {
      // Bàn Thường: 12% nổ Cần [R] (~1.33%/lá), 88% ra Rương Kho Báu
      if (Math.random() < CARD_FLIP_CLASSIC_ROD_CHANCE) {
        const picked = pickPreferredRodFromPool(g, CARD_FLIP_CLASSIC_GRAND_RODS);
        rodId = picked.rodId;
        const rodDef = ROD_BY_ID[rodId];
        rarity = 'R';
        emoji = rodDef?.emoji ?? '🎣';
        label = rodDef?.name ?? 'Cần Hiếm [R]';
        if (picked.isNew) {
          giveReward(g, { rod: rodId });
          detail = `Cần Hiếm [R] vĩnh viễn!`;
        } else {
          const fb = rodDuplicateFallback('R');
          giveReward(g, fb);
          detail = `Đã sở hữu — quy đổi ${rewardText(fb)}`;
        }
      } else {
        const chestReward: Reward = {
          gems: 20,
          shells: 3,
          rodMaterials: { mat_titanium_ring: 1 },
          items: { bait_shrimp: 4 },
        };
        giveReward(g, chestReward);
        rarity = 'SR';
        emoji = '🎁';
        label = 'Rương Kho Báu';
        detail = rewardText(chestReward);
      }
    } else {
      // Bàn Kho Báu Hiếm: 2.7% Cần [SSR] (~0.3%/lá), 12.3% Cần [SR] (~1.37%/lá), 85% Rương Cổ Vật & Vật Liệu Hiếm
      const roll = Math.random();
      if (roll < CARD_FLIP_RARE_SSR_CHANCE) {
        const picked = pickPreferredRodFromPool(g, CARD_FLIP_SSR_ROD_POOL);
        rodId = picked.rodId;
        const rodDef = ROD_BY_ID[rodId];
        rarity = 'SSR';
        emoji = rodDef?.emoji ?? '🏆';
        label = rodDef?.name ?? 'Cần Cực Hiếm [SSR]';
        if (picked.isNew) {
          giveReward(g, { rod: rodId });
          detail = `Cần Cực Hiếm [SSR] vĩnh viễn!`;
        } else {
          const fb = rodDuplicateFallback('SSR');
          giveReward(g, fb);
          detail = `Đã sở hữu — quy đổi ${rewardText(fb)}`;
        }
      } else if (roll < CARD_FLIP_RARE_SSR_CHANCE + CARD_FLIP_RARE_SR_CHANCE) {
        const picked = pickPreferredRodFromPool(g, CARD_FLIP_SR_ROD_POOL);
        rodId = picked.rodId;
        const rodDef = ROD_BY_ID[rodId];
        rarity = 'SR';
        emoji = rodDef?.emoji ?? '✨';
        label = rodDef?.name ?? 'Cần Siêu Hiếm [SR]';
        if (picked.isNew) {
          giveReward(g, { rod: rodId });
          detail = `Cần Siêu Hiếm [SR] vĩnh viễn!`;
        } else {
          const fb = rodDuplicateFallback('SR');
          giveReward(g, fb);
          detail = `Đã sở hữu — quy đổi ${rewardText(fb)}`;
        }
      } else {
        const rareChestReward: Reward = {
          enchantRelics: 1,
          rodMaterials: { mat_dragon_scale: 1, mat_protect_charm: 1 },
          gems: 30,
        };
        giveReward(g, rareChestReward);
        rarity = 'SSR';
        emoji = '🏺';
        label = 'Rương Cổ Vật & Vật Liệu Hiếm';
        detail = rewardText(rareChestReward);
      }
    }
  } else {
    const pool = tier === 'mythic' ? CARD_FLIP_MYTHIC_FILLERS : CARD_FLIP_CLASSIC_FILLERS;
    const usedIds = new Set(board.slots.filter((s) => s.flipped && s.prizeId).map((s) => s.prizeId!));
    const available = pool.filter((p) => !usedIds.has(p.id));
    const pick = (available.length > 0 ? available : pool)[Math.floor(Math.random() * (available.length || pool.length))];
    label = pick.label;
    emoji = pick.emoji;
    rarity = pick.rarity;
    slot.prizeId = pick.id;
    giveReward(g, pick.reward);
    detail = rewardText(pick.reward);
  }

  slot.flipped = true;
  slot.label = label;
  slot.emoji = emoji;
  slot.rarity = rarity;
  slot.rodId = rodId;
  slot.isGrand = isGrand;

  track(g, 'event_play');
  grantEventProgress(g, tier === 'mythic' ? 15 : 10, 0, now);

  const sameSummary = detail.replace(/\s+/g, '').includes(label.replace(/\s+/g, ''));
  const boardLabel = tier === 'mythic' ? 'Kho Báu Hiếm' : 'Kho Báu Thường';
  return {
    tier,
    slotIndex,
    label,
    detail,
    emoji,
    rarity,
    rodId,
    isGrand,
    text: sameSummary
      ? `🃏 Lật Thẻ ${boardLabel}: ${detail}`
      : `🃏 Lật Thẻ ${boardLabel}: ${emoji} ${label} (${detail})`,
  };
}

export function shuffleCardFlipBoard(
  g: GameState,
  tier: CardFlipTier,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const cf = ensureCardFlipState(g, now);
  const board = tier === 'mythic' ? cf.mythicBoard : cf.classicBoard;
  const allFlipped = board.slots.every((s) => s.flipped);
  const freeShuffle = board.grandFound || allFlipped;
  if (!freeShuffle) {
    const cost = CARD_FLIP_SHUFFLE_GOLD[tier];
    spendGold(g, cost);
  }
  const fresh = makeFreshFlipBoard(tier, (board.boardId || 1) + 1);
  if (tier === 'mythic') cf.mythicBoard = fresh;
  else cf.classicBoard = fresh;
  const boardLabel = tier === 'mythic' ? 'Kho Báu Hiếm' : 'Kho Báu Thường';
  return {
    ok: true,
    msg: freeShuffle
      ? `🔄 Đã tráo bàn bài ${boardLabel} mới miễn phí!`
      : `🔄 Đã làm mới bàn bài ${boardLabel}!`,
  };
}

export function claimCardFlipMilestone(g: GameState, idx: number, now: number = Date.now()): string {
  const cf = ensureCardFlipState(g, now);
  const def = CARD_FLIP_MILESTONES[idx];
  if (!def) fail('Mốc lật thẻ không tồn tại');
  if (cf.claimedMilestones.includes(idx)) fail('Đã nhận mốc này rồi');
  if (cf.totalFlips < def.flipsReq) fail(`Cần lật đủ ${def.flipsReq} lá bài (hiện ${cf.totalFlips})`);
  cf.claimedMilestones.push(idx);
  giveReward(g, def.reward);
  return `🎁 Quà Tích Lũy ${def.label}: ${rewardText(def.reward)}`;
}
