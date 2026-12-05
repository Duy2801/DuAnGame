import type { GameState, Reward } from '../types';
import { WEEK_MS, hashStr, mulberry32, weekKey, weekStart } from '../utils';
import { giveReward } from './core';
import { remote, remoteEntries, remoteFinalRank } from './remote';

// Bảng Top Câu Cá theo tuần — bản offline đấu với bot, bản online thay bằng người thật

export const FISH_BOT_NAMES = [
  'ÔngGiàVàBiển', 'CầnThủLãoLuyện', 'CáMậpBéBỏng', 'NgưDânSôngHồng', 'ThánhCâuRô', 'MồiGiunThầnThánh', 'KoiHoàngKim88',
  'ChúTưHồTây', 'CâuĐêmKhôngNgủ', 'ThuyềnTrưởngMèo', 'DâyCướcBạc', 'CáTrêHuyềnThoại', 'NgườiCâuMưa', 'LưỡiCâuVàng',
  'TayCầnMiềnTây', 'CáRồngĐỏ', 'BậcThầyPhaoCâu', 'CôGáiBênHồ', 'LãoNgưÔngCả', 'ThợCâuDạo', 'GióSôngĐà', 'CáHồiNauy',
  'CầnCâuNgọcBích', 'VuaCáChép', 'MặtHồPhẳngLặng', 'TiểuNgưPhủ', 'CâuLàPhảiDính', 'ĐạiDươngXanh', 'ThầnBiểnPoseidon',
];

export const FISH_WEEK_REWARDS: {
  top: number;
  gems: number;
  gold: number;
  badge: string;
  reward: Reward;
}[] = [
  {
    top: 1,
    gems: 1200,
    gold: 120000,
    badge: '👑 Quán Quân',
    reward: { gems: 1200, gold: 120000, rod: 'rod_diamond', cosmetic: 'wings_phoenix', items: { bait_abyss: 5 } },
  },
  {
    top: 3,
    gems: 600,
    gold: 55000,
    badge: '🥈 Á Quân / Top 3',
    reward: { gems: 600, gold: 55000, reel: 'reel_dragon', items: { bait_abyss: 3 } },
  },
  {
    top: 10,
    gems: 260,
    gold: 20000,
    badge: '🥉 Top 10 Cao Thủ',
    reward: { gems: 260, gold: 20000, items: { bait_dragon_blood: 6 } },
  },
  {
    top: 30,
    gems: 90,
    gold: 8000,
    badge: '⭐ Top 30',
    reward: { gems: 90, gold: 8000, items: { bait_gold: 6 } },
  },
];

export const fishRewardTier = (rank: number) => FISH_WEEK_REWARDS.find((r) => rank <= r.top) ?? null;
export const fishRewardGems = (rank: number) => fishRewardTier(rank)?.gems ?? 0;

export function fishBotScores(wk: string, frac: number) {
  const rnd = mulberry32(hashStr(`fishbots:${wk}`));
  const f = Math.min(1, Math.max(0, frac));
  return FISH_BOT_NAMES.map((name, i) => {
    const target = 300 * 1.2 ** i * (0.75 + rnd() * 0.5);
    const pace = 0.7 + rnd() * 0.6;
    const biggest = Math.round(30 + i * 7 + rnd() * 30);
    return { name, score: Math.floor(target * f ** pace), biggest };
  });
}

export function fishLeaderboard(g: GameState, now: number) {
  if (remote.enabled) {
    const me = { name: g.profile.name || 'Bạn', score: g.fishing.week.points };
    const real = remoteEntries('fish', g.fishing.week.key, me) ?? [{ ...me, isPlayer: true }];
    return real.map((e) => ({ name: e.name, score: e.score, isPlayer: e.isPlayer, biggest: e.isPlayer ? g.fishing.biggest?.cm ?? 0 : e.row?.scores.fish_big ?? 0 }));
  }
  const frac = (now - weekStart(now)) / WEEK_MS;
  return [
    ...fishBotScores(g.fishing.week.key, frac).map((b) => ({ ...b, isPlayer: false })),
    { name: g.profile.name || 'Bạn', score: g.fishing.week.points, biggest: g.fishing.biggest?.cm ?? 0, isPlayer: true },
  ].sort((a, b) => b.score - a.score);
}

/** gọi mỗi tick: hết tuần thì chốt hạng và phát thưởng */
export function fishWeekRollover(g: GameState, now: number) {
  const wk = weekKey(now);
  if (!g.fishing.week.key) {
    g.fishing.week.key = wk;
    return;
  }
  if (g.fishing.week.key === wk) return;
  const pts = g.fishing.week.points;
  // bản online chốt theo người thật — chưa tải được dữ liệu tuần cũ thì hoãn chốt
  const rank = remote.enabled ? remoteFinalRank('fish', g.fishing.week.key, pts) : 1 + fishBotScores(g.fishing.week.key, 1).filter((b) => b.score > pts).length;
  if (rank === null) return;
  const tier = pts > 0 ? fishRewardTier(rank) : null;
  const gems = tier?.gems ?? 0;
  if (tier) giveReward(g, tier.reward);
  g.fishing.week = { key: wk, points: 0, lastResult: pts > 0 ? { rank, gems } : null };
}
