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
    gems: 650,
    gold: 60000,
    badge: '👑 Quán Quân',
    reward: { gems: 650, gold: 60000, rod: 'rod_diamond', cosmetic: 'wings_phoenix', items: { bait_abyss: 4 } },
  },
  {
    top: 3,
    gems: 320,
    gold: 28000,
    badge: '🥈 Á Quân / Top 3',
    reward: { gems: 320, gold: 28000, reel: 'reel_dragon', items: { bait_abyss: 2 } },
  },
  {
    top: 10,
    gems: 140,
    gold: 12000,
    badge: '🥉 Top 10 Cao Thủ',
    reward: { gems: 140, gold: 12000, items: { bait_dragon_blood: 4 } },
  },
  {
    top: 30,
    gems: 50,
    gold: 4500,
    badge: '⭐ Top 30',
    reward: { gems: 50, gold: 4500, items: { bait_gold: 4 } },
  },
];

export const fishRewardTier = (rank: number) => FISH_WEEK_REWARDS.find((r) => rank <= r.top) ?? null;
export const fishRewardGems = (rank: number) => fishRewardTier(rank)?.gems ?? 0;

export function fishBotScores(wk: string, frac: number) {
  const rnd = mulberry32(hashStr(`fishbots:${wk}`));
  const f = Math.min(1, Math.max(0, frac));
  return FISH_BOT_NAMES.map((name, i) => {
    const target = 450 * 1.22 ** i * (0.78 + rnd() * 0.48);
    const pace = 0.72 + rnd() * 0.56;
    const biggest = Math.round(35 + i * 7.5 + rnd() * 32);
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
  // Bắt buộc đạt tối thiểu 1.500 điểm câu thực tế mới được nhận quà tổng kết tuần (chặn nhận miễn phí khi chỉ ghi danh)
  const tier = pts >= 1500 ? fishRewardTier(rank) : null;
  const gems = tier?.gems ?? 0;
  if (tier) giveReward(g, tier.reward);
  g.fishing.week = { key: wk, points: 0, lastResult: pts >= 1500 ? { rank, gems } : null };
}
