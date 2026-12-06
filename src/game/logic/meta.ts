import { rankIndex } from '../config/guild';
import {
  BOT_NAMES,
  CHESTS,
  DAILY_BY_ID,
  DAILY_COUNT,
  DAILY_GROUPS,
  LOGIN_REWARDS,
  QUEST_GOLD,
  WEEK_REWARDS,
  WEEKLY_BY_ID,
  WEEKLY_CHESTS,
  WEEKLY_POOL,
} from '../config/meta';
import type { DailyQuestState, GameState, Reward, WeeklyQuestsState } from '../types';
import { DAY_MS, WEEK_MS, dayKey, fail, hashStr, mulberry32, weekKey, weekStart } from '../utils';
import { rollBounties } from './bounty';
import { earnGold, giveReward, rewardText } from './core';
import { offlineCapMs, passiveRate } from './farm';
import { fishWeekRollover } from './fishrank';
import { remote, remoteEntries } from './remote';
import { purgeExpiredItems } from './shop';

// ---------- Nhiệm vụ hằng ngày (6 nhiệm vụ đa dạng xoay vòng mỗi ngày) ----------

export function rollDaily(g: GameState, today: string) {
  const rnd = mulberry32(hashStr(`daily_v2:${today}`));
  const quests: DailyQuestState[] = [];
  for (const group of DAILY_GROUPS) {
    if (quests.length >= DAILY_COUNT || group.length === 0) break;
    const pick = group[Math.floor(rnd() * group.length) % group.length];
    quests.push({ id: pick.id, progress: 0, claimed: false });
  }
  g.daily = { dayKey: today, quests, points: 0, chests: [] };
}

/** Đảm bảo save cũ trong ngày tự mở rộng đủ 6 nhiệm vụ đa dạng mà không mất tiến độ đang có */
export function ensureDiverseDailyQuests(g: GameState, now: number = Date.now()): boolean {
  const today = dayKey(now);
  if (g.daily.dayKey !== today || !Array.isArray(g.daily.quests) || g.daily.quests.length === 0) {
    rollDaily(g, today);
    return true;
  }
  if (g.daily.quests.length >= DAILY_COUNT) return false;
  const rnd = mulberry32(hashStr(`daily_v2:${today}`));
  const existingIds = new Set(g.daily.quests.map((q) => q.id));
  const existingEvents = new Set(g.daily.quests.map((q) => DAILY_BY_ID[q.id]?.event).filter(Boolean));
  let changed = false;
  for (const group of DAILY_GROUPS) {
    if (g.daily.quests.length >= DAILY_COUNT) break;
    const pick = group[Math.floor(rnd() * group.length) % group.length];
    if (!pick || existingIds.has(pick.id)) continue;
    // Ưu tiên thêm các loại nhiệm vụ mới chưa có (perfect / rare_fish / upgrade / order / event_play)
    if (existingEvents.has(pick.event) && (pick.event === 'fish' || pick.event === 'sell')) continue;
    g.daily.quests.push({ id: pick.id, progress: 0, claimed: false });
    existingIds.add(pick.id);
    existingEvents.add(pick.event);
    changed = true;
  }
  // Nếu vẫn chưa đủ 6 thì bổ sung thêm nhóm còn thiếu
  for (const group of DAILY_GROUPS) {
    if (g.daily.quests.length >= DAILY_COUNT) break;
    const pick = group[Math.floor(rnd() * group.length) % group.length];
    if (!pick || existingIds.has(pick.id)) continue;
    g.daily.quests.push({ id: pick.id, progress: 0, claimed: false });
    existingIds.add(pick.id);
    changed = true;
  }
  return changed;
}

export function dailyQuestReward(questId: string): Reward {
  const def = DAILY_BY_ID[questId];
  return def?.reward ?? { gold: QUEST_GOLD };
}

export function claimQuest(g: GameState, questId: string): string {
  const q = g.daily.quests.find((x) => x.id === questId);
  const def = DAILY_BY_ID[questId];
  if (!q || !def) fail('Không tìm thấy nhiệm vụ');
  if (q.claimed) fail('Đã nhận thưởng rồi');
  if (q.progress < def.target) fail('Chưa hoàn thành');
  q.claimed = true;
  g.daily.points += def.points;
  const rw = dailyQuestReward(questId);
  giveReward(g, rw);
  return `✅ +${def.points}⚡ · ${rewardText(rw)}`;
}

export function chestReward(g: GameState, idx: number): Reward {
  const r = CHESTS[idx].reward;
  const mult = 1 + Math.min(0.6, rankIndex(g.guildXp) * 0.15);
  return { ...r, gold: r.gold ? Math.round(r.gold * mult) : undefined };
}

export function claimChest(g: GameState, idx: number): string {
  const c = CHESTS[idx];
  if (!c) fail('Rương không tồn tại');
  if (g.daily.chests.includes(idx)) fail('Đã mở rương này');
  if (g.daily.points < c.points) fail(`Cần ${c.points}⚡ điểm năng động`);
  const reward = chestReward(g, idx);
  giveReward(g, reward);
  g.daily.chests.push(idx);
  return `🎁 Mở ${c.name}: ${rewardText(reward)}`;
}

export function claimAllReadyDaily(g: GameState): string {
  let claimedQuests = 0;
  let claimedChests = 0;
  for (const q of g.daily.quests) {
    const def = DAILY_BY_ID[q.id];
    if (def && !q.claimed && q.progress >= def.target) {
      q.claimed = true;
      g.daily.points += def.points;
      giveReward(g, dailyQuestReward(q.id));
      claimedQuests++;
    }
  }
  for (let i = 0; i < CHESTS.length; i++) {
    if (!g.daily.chests.includes(i) && g.daily.points >= CHESTS[i].points) {
      giveReward(g, chestReward(g, i));
      g.daily.chests.push(i);
      claimedChests++;
    }
  }
  if (claimedQuests === 0 && claimedChests === 0) fail('Chưa có nhiệm vụ hoặc rương nào sẵn sàng nhận!');
  const parts: string[] = [];
  if (claimedQuests > 0) parts.push(`${claimedQuests} nhiệm vụ`);
  if (claimedChests > 0) parts.push(`${claimedChests} rương mốc`);
  return `✨ Đã nhận nhanh ${parts.join(' & ')} hằng ngày!`;
}

// ---------- Nhiệm vụ hằng tuần (6 nhiệm vụ + 3 rương tổng kết tuần) ----------

export function rollWeekly(g: GameState, wk: string): WeeklyQuestsState {
  g.weeklyQuests = {
    weekKey: wk,
    quests: WEEKLY_POOL.map((q) => ({ id: q.id, progress: 0, claimed: false })),
    chests: [],
  };
  return g.weeklyQuests;
}

export function ensureWeeklyQuests(g: GameState, now: number = Date.now()): WeeklyQuestsState {
  const wk = weekKey(now);
  if (!g.weeklyQuests || g.weeklyQuests.weekKey !== wk || !Array.isArray(g.weeklyQuests.quests) || g.weeklyQuests.quests.length === 0) {
    return rollWeekly(g, wk);
  }
  if (!Array.isArray(g.weeklyQuests.chests)) g.weeklyQuests.chests = [];
  return g.weeklyQuests;
}

export function weeklyDoneCount(g: GameState): number {
  return (g.weeklyQuests?.quests ?? []).filter((q) => q.claimed).length;
}

export function weeklyReadyCount(g: GameState, now: number = Date.now()): number {
  const wk = weekKey(now);
  if (!g.weeklyQuests || g.weeklyQuests.weekKey !== wk) return 0;
  const qReady = g.weeklyQuests.quests.filter((q) => {
    const def = WEEKLY_BY_ID[q.id];
    return def && !q.claimed && q.progress >= def.target;
  }).length;
  const done = weeklyDoneCount(g);
  const cReady = WEEKLY_CHESTS.filter((c, i) => !g.weeklyQuests!.chests.includes(i) && done >= c.doneReq).length;
  return qReady + cReady;
}

export function claimWeeklyQuest(g: GameState, questId: string, now: number = Date.now()): string {
  const wkState = ensureWeeklyQuests(g, now);
  const q = wkState.quests.find((x) => x.id === questId);
  const def = WEEKLY_BY_ID[questId];
  if (!q || !def) fail('Không tìm thấy nhiệm vụ tuần');
  if (q.claimed) fail('Đã nhận thưởng rồi');
  if (q.progress < def.target) fail('Chưa hoàn thành');
  q.claimed = true;
  giveReward(g, def.reward);
  return `🗓️ Hoàn thành tuần: ${rewardText(def.reward)}`;
}

export function claimWeeklyChest(g: GameState, idx: number, now: number = Date.now()): string {
  const wkState = ensureWeeklyQuests(g, now);
  const c = WEEKLY_CHESTS[idx];
  if (!c) fail('Rương tuần không tồn tại');
  if (wkState.chests.includes(idx)) fail('Đã mở rương tuần này rồi');
  const done = weeklyDoneCount(g);
  if (done < c.doneReq) fail(`Cần hoàn thành ${c.doneReq} nhiệm vụ tuần (hiện ${done}/${c.doneReq})`);
  wkState.chests.push(idx);
  giveReward(g, c.reward);
  return `🎁 Mở ${c.name}: ${rewardText(c.reward)}`;
}

export function claimAllReadyWeekly(g: GameState, now: number = Date.now()): string {
  const wkState = ensureWeeklyQuests(g, now);
  let qCount = 0;
  let cCount = 0;
  for (const q of wkState.quests) {
    const def = WEEKLY_BY_ID[q.id];
    if (def && !q.claimed && q.progress >= def.target) {
      q.claimed = true;
      giveReward(g, def.reward);
      qCount++;
    }
  }
  const done = weeklyDoneCount(g);
  for (let i = 0; i < WEEKLY_CHESTS.length; i++) {
    if (!wkState.chests.includes(i) && done >= WEEKLY_CHESTS[i].doneReq) {
      wkState.chests.push(i);
      giveReward(g, WEEKLY_CHESTS[i].reward);
      cCount++;
    }
  }
  if (qCount === 0 && cCount === 0) fail('Chưa có nhiệm vụ hoặc rương tuần nào sẵn sàng!');
  const parts: string[] = [];
  if (qCount > 0) parts.push(`${qCount} nhiệm vụ tuần`);
  if (cCount > 0) parts.push(`${cCount} rương tuần`);
  return `✨ Đã nhận nhanh ${parts.join(' & ')}!`;
}

// ---------- Đóng dấu Ra Khơi 7 ngày (yêu cầu câu tối thiểu 5 cá trong ngày!) ----------

export const LOGIN_DAILY_CATCH_REQ = 5;

export function dailyCatchesToday(g: GameState, now: number = Date.now()): number {
  const today = dayKey(now);
  return g.dailyCatches?.dayKey === today ? Math.max(0, Math.floor(Number(g.dailyCatches.count) || 0)) : 0;
}

export function loginState(g: GameState, now: number) {
  const today = dayKey(now);
  const notClaimedToday = g.login.claimedDayKey !== today;
  const catchesToday = dailyCatchesToday(g, now);
  const canClaim = notClaimedToday && catchesToday >= LOGIN_DAILY_CATCH_REQ;
  const continuing = g.login.claimedDayKey === dayKey(now - DAY_MS);
  const nextIndex = notClaimedToday ? (continuing ? (g.login.index + 1) % 7 : 0) : g.login.index;
  // ô nào đã tích trong chuỗi hiện tại
  const doneUpTo = notClaimedToday ? (continuing && g.login.index < 6 ? g.login.index : -1) : g.login.index;
  return { canClaim, notClaimedToday, catchesToday, catchReq: LOGIN_DAILY_CATCH_REQ, nextIndex, doneUpTo };
}

export function claimLogin(g: GameState, now: number): string {
  const s = loginState(g, now);
  if (!s.notClaimedToday) fail('Hôm nay đã đóng dấu điểm danh rồi');
  if (s.catchesToday < s.catchReq) {
    fail(`Hãy câu đủ ${s.catchReq} con cá hôm nay (đang ${s.catchesToday}/${s.catchReq}) mới được điểm danh!`);
  }
  const reward = LOGIN_REWARDS[s.nextIndex];
  giveReward(g, reward);
  g.login = { index: s.nextIndex, claimedDayKey: dayKey(now) };
  return `📅 Điểm danh ngày ${s.nextIndex + 1}: ${rewardText(reward)}`;
}

// ---------- Bảng xếp hạng tuần (bot offline) ----------

export function botScores(wk: string, frac: number) {
  const rnd = mulberry32(hashStr(`bots:${wk}`));
  const f = Math.min(1, Math.max(0, frac));
  return BOT_NAMES.map((name, i) => {
    const target = 1200 * 1.19 ** i * (0.75 + rnd() * 0.5);
    const pace = 0.7 + rnd() * 0.6;
    return { name, score: Math.floor(target * f ** pace) };
  });
}

export function leaderboard(g: GameState, now: number) {
  const me = { name: g.profile.name || 'Bạn', score: Math.floor(g.week.gold), isPlayer: true };
  if (remote.enabled) return remoteEntries('gold', g.week.key, me) ?? [me];
  const frac = (now - weekStart(now)) / WEEK_MS;
  return [
    ...botScores(g.week.key, frac).map((b) => ({ ...b, isPlayer: false })),
    { name: g.profile.name || 'Bạn', score: Math.floor(g.week.gold), isPlayer: true },
  ].sort((a, b) => b.score - a.score);
}

export const weekRewardGems = (rank: number) => WEEK_REWARDS.find((r) => rank <= r.top)?.gems ?? 0;

// ---------- Vòng lặp thời gian ----------

/** Chạy mỗi giây và khi mở game. Trả về số vàng thụ động kiếm được trong khoảng thời gian vừa qua. */
export function tickGame(g: GameState, now: number): number {
  const today = dayKey(now);
  if (g.daily.dayKey !== today) rollDaily(g, today);
  else ensureDiverseDailyQuests(g, now);
  ensureWeeklyQuests(g, now);
  if (g.bounties.dayKey !== today) rollBounties(g, today);
  // Ngừng phát ngầm thưởng tuần bảng Vàng cũ (tránh phát trùng 50–650💎 bên cạnh bảng Câu Cá)
  const wk = weekKey(now);
  if (g.week.key !== wk) {
    g.week = { key: wk, gold: 0, lastResult: null };
  }
  fishWeekRollover(g, now);
  purgeExpiredItems(g, now);

  const dt = now - g.lastTick;
  let gained = 0;
  if (dt > 0) {
    gained = (passiveRate(g) * Math.min(dt, offlineCapMs(g))) / 1000;
    if (gained > 0) earnGold(g, gained);
  }
  g.lastTick = now;
  return gained;
}
