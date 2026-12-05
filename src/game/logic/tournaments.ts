import { CHIBI_MODELS } from '../../art/chibiSprites';
import type { FishTopRow } from '../../services/fishingApi';
import { getSpeciesStarInfo } from '../config/fishingFeatures';
import { FISH_BY_ID, fishKg } from '../config/life';
import {
  RANKED_LEAGUES,
  TOURNAMENT_CATEGORY_BY_ID,
  TOURNAMENT_DAILY_CHECKIN_REWARD,
  TOURNAMENT_REGISTRATION_STARTER,
  WEEKLY_TOURNAMENT_TIERS,
  type RankedLeagueDef,
  type TournamentCategoryId,
} from '../config/tournaments';
import type { CaughtFish, GameState, PlayableChibiId } from '../types';
import { WEEK_MS, dayKey, fmt, hashStr, mulberry32, weekKey, weekStart } from '../utils';
import { addItem, earnGold, earnShells } from './core';
import { FISH_BOT_NAMES, fishLeaderboard } from './fishrank';
import { resolveProfileChibiId } from './player';
import { remote } from './remote';

export type WeeklyTournamentState = NonNullable<GameState['weeklyTournament']>;

export interface WeeklyTournamentView extends WeeklyTournamentState {
  checkedInToday: boolean;
}

export interface RankedLeagueInfo {
  current: RankedLeagueDef;
  next: RankedLeagueDef | null;
  progressPct: number;
  pointsToNext: number;
  index: number;
}

export interface PlayerCategoryStats {
  categoryId: TournamentCategoryId;
  score: number;
  unit: string;
  biggestCm: number;
  biggestFishId: string | null;
  subtitle: string;
}

export interface CategoryLeaderboardRow {
  key: string;
  name: string;
  score: number;
  unit: string;
  biggestCm: number;
  biggestFishId?: string | null;
  subtitle: string;
  isPlayer: boolean;
  chibiId: PlayableChibiId;
  leagueId?: RankedLeagueDef['id'];
}

function syncRemoteFishPoints(g: GameState) {
  const wk = g.fishing?.week?.key;
  if (!wk || !remote.enabled || !remote.me || !remote.weeks[wk]) return;
  const meRow = remote.weeks[wk].find((r) => r.id === remote.me);
  if (meRow) {
    meRow.scores.fish = Math.max(meRow.scores.fish || 0, g.fishing.week.points);
    if (g.fishing.biggest?.cm) {
      meRow.scores.fish_big = Math.max(meRow.scores.fish_big || 0, g.fishing.biggest.cm);
    }
  }
}

/** Đảm bảo trạng thái Đại Hội Tuần tồn tại và tự động reset khi bước sang tuần mới */
export function ensureWeeklyTournament(g: GameState, now: number = Date.now()): WeeklyTournamentState {
  const wk = weekKey(now);
  if (!g.weeklyTournament || g.weeklyTournament.weekKey !== wk) {
    g.weeklyTournament = {
      weekKey: wk,
      registered: false,
      claimedTiers: [],
      bonusPoints: 0,
    };
  }
  if (!Array.isArray(g.weeklyTournament.claimedTiers)) {
    g.weeklyTournament.claimedTiers = [];
  }
  return g.weeklyTournament;
}

/** Đọc trạng thái Đại Hội Tuần an toàn không mutate state (dùng trong render UI) */
export function getWeeklyTournamentView(g: GameState, now: number = Date.now()): WeeklyTournamentView {
  const wk = weekKey(now);
  const dk = dayKey(now);
  const raw = g.weeklyTournament;
  if (!raw || raw.weekKey !== wk) {
    return {
      weekKey: wk,
      registered: false,
      claimedTiers: [],
      bonusPoints: 0,
      checkedInToday: false,
    };
  }
  return {
    weekKey: wk,
    registered: Boolean(raw.registered),
    registeredAt: raw.registeredAt,
    claimedTiers: Array.isArray(raw.claimedTiers) ? raw.claimedTiers : [],
    dailyCheckInDay: raw.dailyCheckInDay,
    bonusPoints: Math.max(0, Math.floor(Number(raw.bonusPoints) || 0)),
    checkedInToday: raw.dailyCheckInDay === dk,
  };
}

/** Ghi Danh Mùa Giải Tuần miễn phí 1x/tuần: +5 Mồi Tôm, +1 Xô Thính, +100đ Khởi Động & mở +15% điểm tuần */
export function registerWeeklyTournament(
  g: GameState,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const st = ensureWeeklyTournament(g, now);
  if (st.registered) {
    return { ok: false, msg: 'Bạn đã Ghi Danh Đại Hội Ngư Vương tuần này rồi!' };
  }

  st.registered = true;
  st.registeredAt = now;
  st.bonusPoints = (st.bonusPoints ?? 0) + TOURNAMENT_REGISTRATION_STARTER.welcomePoints;

  addItem(g, TOURNAMENT_REGISTRATION_STARTER.baitId, TOURNAMENT_REGISTRATION_STARTER.baitQty);
  g.chumBuckets =
    Math.max(0, Math.floor(Number(g.chumBuckets) || 0)) + TOURNAMENT_REGISTRATION_STARTER.chumBuckets;

  if (!g.fishing.week.key) g.fishing.week.key = st.weekKey;
  g.fishing.week.points =
    Math.max(0, Math.floor(Number(g.fishing.week.points) || 0)) +
    TOURNAMENT_REGISTRATION_STARTER.welcomePoints;
  syncRemoteFishPoints(g);

  return {
    ok: true,
    msg: `🎟️ Ghi Danh Mùa Giải thành công! Nhận +${TOURNAMENT_REGISTRATION_STARTER.baitQty} 🦐 Mồi Tôm · +${TOURNAMENT_REGISTRATION_STARTER.chumBuckets} 🫧 Xô Thính · +${TOURNAMENT_REGISTRATION_STARTER.welcomePoints}đ & kích hoạt +15% Điểm Đua Top Tuần!`,
  };
}

/** Điểm Danh Thi Đấu Hằng Ngày (1x/ngày sau khi đã Ghi Danh): +120đ Đua Top · +300🪙 · +2🐚 */
export function claimTournamentDailyCheckIn(
  g: GameState,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const st = ensureWeeklyTournament(g, now);
  if (!st.registered) {
    return { ok: false, msg: 'Hãy bấm Ghi Danh Mùa Giải (miễn phí) trước khi Điểm Danh thi đấu!' };
  }

  const dk = dayKey(now);
  if (st.dailyCheckInDay === dk) {
    return { ok: false, msg: 'Hôm nay bạn đã Điểm Danh Thi Đấu rồi — quay lại vào ngày mai nhé!' };
  }

  st.dailyCheckInDay = dk;
  st.bonusPoints = (st.bonusPoints ?? 0) + TOURNAMENT_DAILY_CHECKIN_REWARD.points;

  if (!g.fishing.week.key) g.fishing.week.key = st.weekKey;
  g.fishing.week.points =
    Math.max(0, Math.floor(Number(g.fishing.week.points) || 0)) + TOURNAMENT_DAILY_CHECKIN_REWARD.points;
  earnGold(g, TOURNAMENT_DAILY_CHECKIN_REWARD.gold);
  earnShells(g, TOURNAMENT_DAILY_CHECKIN_REWARD.shells);
  syncRemoteFishPoints(g);

  return {
    ok: true,
    msg: `⚡ Điểm Danh Thi Đấu thành công! +${TOURNAMENT_DAILY_CHECKIN_REWARD.points}đ Đua Top · +🪙${fmt(TOURNAMENT_DAILY_CHECKIN_REWARD.gold)} · +🐚${TOURNAMENT_DAILY_CHECKIN_REWARD.shells} Sò Biển!`,
  };
}

/** Mở 1 trong 5 Rương Mốc Điểm Tuần (wk_t1..wk_t5) */
export function claimWeeklyTournamentTier(
  g: GameState,
  tierId: string,
  now: number = Date.now(),
): { ok: boolean; msg: string } {
  const st = ensureWeeklyTournament(g, now);
  const tier = WEEKLY_TOURNAMENT_TIERS.find((t) => t.id === tierId);
  if (!tier) {
    return { ok: false, msg: 'Mốc Rương Điểm Tuần không hợp lệ!' };
  }
  if (st.claimedTiers.includes(tier.id)) {
    return { ok: false, msg: `Bạn đã nhận ${tier.name} trong tuần này rồi!` };
  }
  const currentPoints = Math.max(0, Math.floor(Number(g.fishing?.week?.points) || 0));
  if (currentPoints < tier.points) {
    return {
      ok: false,
      msg: `Chưa đủ điểm mở ${tier.name} (cần ${fmt(tier.points)}đ, hiện có ${fmt(currentPoints)}đ)`,
    };
  }

  st.claimedTiers.push(tier.id);
  const parts: string[] = [];

  if (tier.gold > 0) {
    earnGold(g, tier.gold);
    parts.push(`🪙${fmt(tier.gold)}`);
  }
  if (tier.shells > 0) {
    earnShells(g, tier.shells);
    parts.push(`🐚${fmt(tier.shells)}`);
  }
  if (tier.gems > 0) {
    g.gems = Math.max(0, Math.floor(Number(g.gems) || 0)) + tier.gems;
    parts.push(`💎${fmt(tier.gems)}`);
  }
  if (tier.chumBuckets) {
    g.chumBuckets = Math.max(0, Math.floor(Number(g.chumBuckets) || 0)) + tier.chumBuckets;
    parts.push(`🫧+${tier.chumBuckets} Xô Thính`);
  }
  if (tier.enchantRelics) {
    g.enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0)) + tier.enchantRelics;
    parts.push(`🔮+${tier.enchantRelics} Cổ Vật`);
  }
  if (tier.bossTokens) {
    g.bossTokens = Math.max(0, Math.floor(Number(g.bossTokens) || 0)) + tier.bossTokens;
    parts.push(`🗿+${tier.bossTokens} Lệnh Thủy Quái`);
  }
  if (tier.cosmicRelics) {
    g.cosmicRelics = Math.max(0, Math.floor(Number(g.cosmicRelics) || 0)) + tier.cosmicRelics;
    parts.push(`🌌+${tier.cosmicRelics} Cổ Vật Vũ Trụ`);
  }

  return {
    ok: true,
    msg: `${tier.icon} Mở ${tier.name} thành công: ${parts.join(' · ')}!`,
  };
}

/** Tính Bậc Hạng Mùa Giải hiện tại & tiến độ thăng hạng từ điểm tuần */
export function getRankedLeagueInfo(weeklyPoints: number): RankedLeagueInfo {
  const pts = Math.max(0, Math.floor(Number(weeklyPoints) || 0));
  let idx = 0;
  for (let i = 0; i < RANKED_LEAGUES.length; i++) {
    if (pts >= RANKED_LEAGUES[i].minPoints) idx = i;
  }
  const current = RANKED_LEAGUES[idx];
  const next = idx < RANKED_LEAGUES.length - 1 ? RANKED_LEAGUES[idx + 1] : null;
  if (!next) {
    return { current, next: null, progressPct: 100, pointsToNext: 0, index: idx };
  }
  const span = Math.max(1, next.minPoints - current.minPoints);
  const progressPct = Math.min(100, Math.max(0, Math.round(((pts - current.minPoints) / span) * 100)));
  return {
    current,
    next,
    progressPct,
    pointsToNext: Math.max(0, next.minPoints - pts),
    index: idx,
  };
}

// ============================================================================
// TÍNH ĐIỂM NGƯỜI CHƠI CHO CẢ 5 HẠNG MỤC ĐUA TOP
// ============================================================================

function collectUniqueOwnedFish(g: GameState): CaughtFish[] {
  const byUuid = new Map<string, CaughtFish>();
  for (const f of g.fishing?.fishBag ?? []) {
    if (f?.uuid) byUuid.set(f.uuid, f);
  }
  const tanks = g.aquariumMuseum?.tanks;
  if (tanks) {
    for (const list of Object.values(tanks)) {
      for (const f of list ?? []) {
        if (f?.uuid) byUuid.set(f.uuid, f);
      }
    }
  }
  return [...byUuid.values()];
}

export function computePlayerCategoryStats(
  g: GameState,
  categoryId: TournamentCategoryId,
  onlineMeRow?: FishTopRow | null,
): PlayerCategoryStats {
  const cat = TOURNAMENT_CATEGORY_BY_ID[categoryId];
  const bigCm = Math.max(g.fishing?.biggest?.cm ?? 0, onlineMeRow?.biggest_cm ?? 0);
  const bigFishId =
    (onlineMeRow?.biggest_cm ?? 0) > (g.fishing?.biggest?.cm ?? 0)
      ? onlineMeRow?.biggest_fish ?? g.fishing?.biggest?.id ?? null
      : g.fishing?.biggest?.id ?? onlineMeRow?.biggest_fish ?? null;

  if (categoryId === 'weekly_points') {
    const score = Math.max(Math.floor(g.fishing?.week?.points ?? 0), Math.floor(onlineMeRow?.points ?? 0));
    const league = getRankedLeagueInfo(score).current;
    return {
      categoryId,
      score,
      unit: cat.unit,
      biggestCm: bigCm,
      biggestFishId: bigFishId,
      subtitle: `${league.emblem} ${league.name}`,
    };
  }

  if (categoryId === 'biggest_fish') {
    const def = bigFishId ? FISH_BY_ID[bigFishId] : null;
    return {
      categoryId,
      score: Math.round(bigCm),
      unit: cat.unit,
      biggestCm: Math.round(bigCm),
      biggestFishId: bigFishId,
      subtitle:
        bigCm > 0
          ? `${def ? `${def.emoji} ${def.name}` : 'Kỷ lục cá nhân'} · ${fishKg(bigCm)}kg`
          : 'Chưa ghi nhận kỷ lục',
    };
  }

  if (categoryId === 'mutation_mythic') {
    const ownedFish = collectUniqueOwnedFish(g);
    const seenKeys = new Set<string>();
    let mythicCount = 0;
    let mutationCount = 0;
    let kingCrownCount = 0;
    let legendaryCount = 0;

    for (const f of ownedFish) {
      seenKeys.add(`${f.id}:${f.caughtAt}`);
      if (f.rarity === 'mythic' || f.isSuperRare) mythicCount++;
      else if (f.rarity === 'legendary') legendaryCount++;
      if (f.mutation) mutationCount++;
      if (f.crown === 'king') kingCrownCount++;
    }

    for (const m of g.memories ?? []) {
      if (!m) continue;
      const sig = m.fishId ? `${m.fishId}:${m.createdAt}` : null;
      if (sig && seenKeys.has(sig)) continue;
      if (sig) seenKeys.add(sig);
      if (m.rarity === 'mythic' || m.kind === 'mythic') mythicCount++;
      else if (m.rarity === 'legendary' || m.kind === 'legendary') legendaryCount++;
      if (m.mutation || m.kind === 'mutation') mutationCount++;
    }

    const crownRecordCount = Object.values(g.fishCrowns ?? {}).filter((c) => c?.king).length;
    const totalKingCrowns = Math.max(kingCrownCount, crownRecordCount);
    const score =
      mythicCount * 600 + mutationCount * 250 + totalKingCrowns * 200 + legendaryCount * 180;

    return {
      categoryId,
      score,
      unit: cat.unit,
      biggestCm: Math.round(bigCm),
      biggestFishId: bigFishId,
      subtitle: `🌟${mythicCount} Thần · ✨${mutationCount} ĐB · 👑${totalKingCrowns} VM · 🏅${legendaryCount} HT`,
    };
  }

  if (categoryId === 'mastery_collector') {
    const bestKeys = Object.keys(g.fishing?.best ?? {});
    const countKeys = Object.keys(g.fishCounts ?? {});
    const allSpeciesIds = new Set<string>([...bestKeys, ...countKeys]);
    const speciesCount = bestKeys.length;

    let totalStars = 0;
    for (const id of allSpeciesIds) {
      const n = Math.max(g.fishCounts?.[id] ?? 0, g.fishing?.best?.[id] ? 1 : 0);
      totalStars += getSpeciesStarInfo(n).stars;
    }

    const bottleCount = (g.discoveredBottles ?? []).length;
    const crownCount = Object.values(g.fishCrowns ?? {}).reduce(
      (sum, c) => sum + (c?.king ? 1 : 0) + (c?.mini ? 1 : 0),
      0,
    );
    const score = speciesCount * 30 + totalStars * 25 + bottleCount * 50 + crownCount * 60;

    return {
      categoryId,
      score,
      unit: cat.unit,
      biggestCm: Math.round(bigCm),
      biggestFishId: bigFishId,
      subtitle: `📖${speciesCount} loài · ★${totalStars} · 🍾${bottleCount} · 👑${crownCount}`,
    };
  }

  // combo_boss
  const bestCombo = Math.max(0, Math.floor(g.fishingCombo?.best ?? 0));
  const bossWins = Math.max(0, Math.floor(g.bossHuntWins ?? 0));
  const dredgeWins = Math.max(0, Math.floor(g.dredgeWins ?? 0));
  const ordersDone = Math.max(0, Math.floor(g.fishingStats?.ordersDone ?? 0));
  const score = bestCombo * 40 + bossWins * 350 + dredgeWins * 120 + ordersDone * 30;

  return {
    categoryId,
    score,
    unit: cat.unit,
    biggestCm: Math.round(bigCm),
    biggestFishId: bigFishId,
    subtitle: `🔥Combo ${bestCombo} · 🐉${bossWins} Boss · ⚓${dredgeWins} Vớt · 📋${ordersDone} Đơn`,
  };
}

export function getPlayerAllCategoryScores(
  g: GameState,
  onlineMeRow?: FishTopRow | null,
): Record<TournamentCategoryId, PlayerCategoryStats> {
  return {
    weekly_points: computePlayerCategoryStats(g, 'weekly_points', onlineMeRow),
    biggest_fish: computePlayerCategoryStats(g, 'biggest_fish', onlineMeRow),
    mutation_mythic: computePlayerCategoryStats(g, 'mutation_mythic', onlineMeRow),
    mastery_collector: computePlayerCategoryStats(g, 'mastery_collector', onlineMeRow),
    combo_boss: computePlayerCategoryStats(g, 'combo_boss', onlineMeRow),
  };
}

// ============================================================================
// XÂY DỰNG BẢNG XẾP HẠNG CHO CẢ 5 HẠNG MỤC (ONLINE + SEEDED NPC RIVALS)
// ============================================================================

function pickRivalChibi(seed: string): PlayableChibiId {
  return CHIBI_MODELS[hashStr(seed) % CHIBI_MODELS.length].id;
}

function enforceDistinctTop3Chibis(rows: CategoryLeaderboardRow[]): CategoryLeaderboardRow[] {
  const used = new Set<PlayableChibiId>();
  return rows.map((row, idx) => {
    if (idx >= 3) return row;
    if (row.isPlayer) {
      used.add(row.chibiId);
      return row;
    }
    if (!used.has(row.chibiId)) {
      used.add(row.chibiId);
      return row;
    }
    const start = CHIBI_MODELS.findIndex((m) => m.id === row.chibiId);
    const base = start >= 0 ? start : 0;
    for (let step = 1; step < CHIBI_MODELS.length; step++) {
      const candidate = CHIBI_MODELS[(base + step) % CHIBI_MODELS.length].id;
      if (!used.has(candidate)) {
        used.add(candidate);
        return { ...row, chibiId: candidate };
      }
    }
    return row;
  });
}

const BIG_FISH_FLAVOR_POOL = [
  { id: 'fish_tuna', name: 'Cá Ngừ Đại Dương', emoji: '🐟' },
  { id: 'fish_swordfish', name: 'Cá Kiếm Biển Sâu', emoji: '⚔️' },
  { id: 'fish_shark', name: 'Cá Mập Trắng', emoji: '🦈' },
  { id: 'fish_koi_gold', name: 'Cá Koi Hoàng Kim', emoji: '🎏' },
  { id: 'fish_whale_ice', name: 'Cá Voi Bắc Cực', emoji: '🐋' },
  { id: 'fish_oarfish', name: 'Cá Mái Chèo Vực Thẳm', emoji: '🐉' },
];

export function buildCategoryLeaderboard(
  g: GameState,
  categoryId: TournamentCategoryId,
  now: number,
  onlineWeeklyRows?: FishTopRow[] | null,
): CategoryLeaderboardRow[] {
  const wk = weekKey(now);
  const frac = Math.min(1, Math.max(0.08, (now - weekStart(now)) / WEEK_MS));
  const playerChibi = resolveProfileChibiId(g.profile);
  const playerName = g.profile?.name || 'Bạn';
  const onlineMeRow = onlineWeeklyRows?.find((r) => r.user_id === remote.me) ?? null;
  const playerStats = computePlayerCategoryStats(g, categoryId, onlineMeRow);

  // 1. TỔNG ĐIỂM TUẦN (đồng bộ 100% online rows hoặc fishLeaderboard offline)
  if (categoryId === 'weekly_points') {
    if (onlineWeeklyRows && onlineWeeklyRows.length > 0) {
      const mapped: CategoryLeaderboardRow[] = onlineWeeklyRows.map((r) => {
        const isMe = r.user_id === remote.me;
        const pts = isMe ? Math.max(r.points, g.fishing?.week?.points ?? 0) : r.points;
        const big = isMe ? Math.max(r.biggest_cm, g.fishing?.biggest?.cm ?? 0) : r.biggest_cm;
        const league = getRankedLeagueInfo(pts).current;
        return {
          key: `wk-on-${r.user_id}`,
          name: r.name,
          score: Math.floor(pts),
          unit: 'đ',
          biggestCm: Math.round(big),
          biggestFishId: r.biggest_fish,
          subtitle: `${league.emblem} ${league.shortName}`,
          isPlayer: isMe,
          chibiId: isMe ? playerChibi : pickRivalChibi(`wk:${r.name}`),
          leagueId: league.id,
        };
      });

      if (!mapped.some((r) => r.isPlayer) && playerStats.score > 0) {
        const league = getRankedLeagueInfo(playerStats.score).current;
        mapped.push({
          key: 'wk-player',
          name: playerName,
          score: playerStats.score,
          unit: 'đ',
          biggestCm: playerStats.biggestCm,
          biggestFishId: playerStats.biggestFishId,
          subtitle: `${league.emblem} ${league.shortName}`,
          isPlayer: true,
          chibiId: playerChibi,
          leagueId: league.id,
        });
      }

      mapped.sort((a, b) => b.score - a.score || (a.isPlayer ? -1 : b.isPlayer ? 1 : b.biggestCm - a.biggestCm));
      return enforceDistinctTop3Chibis(mapped);
    }

    const offlineRows = fishLeaderboard(g, now).map((e) => {
      const league = getRankedLeagueInfo(e.score).current;
      return {
        key: e.isPlayer ? 'wk-player' : `wk-bot-${e.name}`,
        name: e.name,
        score: Math.floor(e.score),
        unit: 'đ',
        biggestCm: Math.round(e.biggest),
        biggestFishId: e.isPlayer ? g.fishing?.biggest?.id ?? null : null,
        subtitle: `${league.emblem} ${league.shortName}`,
        isPlayer: e.isPlayer,
        chibiId: e.isPlayer ? playerChibi : pickRivalChibi(`wk:${e.name}`),
        leagueId: league.id,
      } satisfies CategoryLeaderboardRow;
    });
    return enforceDistinctTop3Chibis(offlineRows);
  }

  // 2. TRANH CÚP CỰ NGƯ (CM)
  if (categoryId === 'biggest_fish') {
    if (onlineWeeklyRows && onlineWeeklyRows.length > 0) {
      const mapped: CategoryLeaderboardRow[] = onlineWeeklyRows
        .map((r) => {
          const isMe = r.user_id === remote.me;
          const cm = Math.round(isMe ? Math.max(r.biggest_cm, g.fishing?.biggest?.cm ?? 0) : r.biggest_cm);
          const fishId = isMe && (g.fishing?.biggest?.cm ?? 0) > r.biggest_cm ? g.fishing?.biggest?.id ?? r.biggest_fish : r.biggest_fish;
          const def = fishId ? FISH_BY_ID[fishId] : null;
          return {
            key: `big-on-${r.user_id}`,
            name: r.name,
            score: cm,
            unit: 'cm',
            biggestCm: cm,
            biggestFishId: fishId,
            subtitle: cm > 0 ? `${def ? `${def.emoji} ${def.name}` : 'Cự Ngư'} · ${fishKg(cm)}kg` : 'Chưa có kỷ lục',
            isPlayer: isMe,
            chibiId: isMe ? playerChibi : pickRivalChibi(`big:${r.name}`),
          } satisfies CategoryLeaderboardRow;
        })
        .filter((r) => r.score > 0 || r.isPlayer);

      if (!mapped.some((r) => r.isPlayer) && playerStats.score > 0) {
        mapped.push({
          key: 'big-player',
          name: playerName,
          score: playerStats.score,
          unit: 'cm',
          biggestCm: playerStats.biggestCm,
          biggestFishId: playerStats.biggestFishId,
          subtitle: playerStats.subtitle,
          isPlayer: true,
          chibiId: playerChibi,
        });
      }

      mapped.sort((a, b) => b.score - a.score || (a.isPlayer ? -1 : b.isPlayer ? 1 : 0));
      return enforceDistinctTop3Chibis(mapped);
    }

    const rnd = mulberry32(hashStr(`tourney:biggest_fish:${wk}`));
    const bots: CategoryLeaderboardRow[] = FISH_BOT_NAMES.map((name, i) => {
      const tierRatio = i / Math.max(1, FISH_BOT_NAMES.length - 1);
      const rawCm = 34 + tierRatio ** 1.25 * 228 * (0.86 + rnd() * 0.28) * (0.88 + 0.12 * frac);
      const cm = Math.max(24, Math.round(rawCm));
      const flavor = BIG_FISH_FLAVOR_POOL[Math.min(BIG_FISH_FLAVOR_POOL.length - 1, Math.floor(tierRatio * BIG_FISH_FLAVOR_POOL.length))];
      return {
        key: `big-bot-${i}-${name}`,
        name,
        score: cm,
        unit: 'cm',
        biggestCm: cm,
        biggestFishId: FISH_BY_ID[flavor.id] ? flavor.id : null,
        subtitle: `${flavor.emoji} ${flavor.name} · ${fishKg(cm)}kg`,
        isPlayer: false,
        chibiId: pickRivalChibi(`big:${name}`),
      };
    });

    const all: CategoryLeaderboardRow[] = [
      ...bots,
      {
        key: 'big-player',
        name: playerName,
        score: playerStats.score,
        unit: 'cm',
        biggestCm: playerStats.biggestCm,
        biggestFishId: playerStats.biggestFishId,
        subtitle: playerStats.subtitle,
        isPlayer: true,
        chibiId: playerChibi,
      },
    ].sort((a, b) => b.score - a.score || (a.isPlayer ? -1 : b.isPlayer ? 1 : 0));

    return enforceDistinctTop3Chibis(all);
  }

  // 3. THỢ SĂN ĐỘT BIẾN & THẦN NGƯ
  if (categoryId === 'mutation_mythic') {
    const rnd = mulberry32(hashStr(`tourney:mutation_mythic:${wk}`));
    const bots: CategoryLeaderboardRow[] = FISH_BOT_NAMES.map((name, i) => {
      const t = i / Math.max(1, FISH_BOT_NAMES.length - 1);
      const scale = (0.75 + rnd() * 0.45) * (0.82 + 0.18 * frac);
      const mythic = t > 0.72 ? Math.max(0, Math.floor((t - 0.65) * 10 * scale)) : 0;
      const mutation = Math.max(0, Math.floor(t ** 1.35 * 11 * scale));
      const kingCrown = Math.max(0, Math.floor(t ** 1.2 * 8 * scale));
      const legendary = Math.max(1, Math.floor((0.5 + t * 8.5) * scale));
      const score = mythic * 600 + mutation * 250 + kingCrown * 200 + legendary * 180;
      const biggestCm = Math.round(45 + t * 185 + rnd() * 26);
      return {
        key: `mut-bot-${i}-${name}`,
        name,
        score,
        unit: 'đ',
        biggestCm,
        subtitle: `🌟${mythic} Thần · ✨${mutation} ĐB · 👑${kingCrown} VM · 🏅${legendary} HT`,
        isPlayer: false,
        chibiId: pickRivalChibi(`mut:${name}`),
      };
    });

    const all: CategoryLeaderboardRow[] = [
      ...bots,
      {
        key: 'mut-player',
        name: playerName,
        score: playerStats.score,
        unit: 'đ',
        biggestCm: playerStats.biggestCm,
        biggestFishId: playerStats.biggestFishId,
        subtitle: playerStats.subtitle,
        isPlayer: true,
        chibiId: playerChibi,
      },
    ].sort((a, b) => b.score - a.score || (a.isPlayer ? -1 : b.isPlayer ? 1 : b.biggestCm - a.biggestCm));

    return enforceDistinctTop3Chibis(all);
  }

  // 4. BÁCH KHOA & TINH THÔNG
  if (categoryId === 'mastery_collector') {
    const rnd = mulberry32(hashStr(`tourney:mastery_collector:${wk}`));
    const bots: CategoryLeaderboardRow[] = FISH_BOT_NAMES.map((name, i) => {
      const t = i / Math.max(1, FISH_BOT_NAMES.length - 1);
      const scale = 0.82 + rnd() * 0.34;
      const species = Math.max(5, Math.min(130, Math.round((7 + t ** 1.15 * 98) * scale)));
      const stars = Math.max(species, Math.round(species * (1.1 + t * 1.15) * (0.9 + rnd() * 0.2)));
      const bottles = Math.max(0, Math.round(t ** 1.3 * 13 * scale));
      const crowns = Math.max(0, Math.round(t ** 1.35 * 24 * scale));
      const score = species * 30 + stars * 25 + bottles * 50 + crowns * 60;
      const biggestCm = Math.round(40 + t * 165 + rnd() * 25);
      return {
        key: `col-bot-${i}-${name}`,
        name,
        score,
        unit: 'đ',
        biggestCm,
        subtitle: `📖${species} loài · ★${stars} · 🍾${bottles} · 👑${crowns}`,
        isPlayer: false,
        chibiId: pickRivalChibi(`col:${name}`),
      };
    });

    const all: CategoryLeaderboardRow[] = [
      ...bots,
      {
        key: 'col-player',
        name: playerName,
        score: playerStats.score,
        unit: 'đ',
        biggestCm: playerStats.biggestCm,
        biggestFishId: playerStats.biggestFishId,
        subtitle: playerStats.subtitle,
        isPlayer: true,
        chibiId: playerChibi,
      },
    ].sort((a, b) => b.score - a.score || (a.isPlayer ? -1 : b.isPlayer ? 1 : b.biggestCm - a.biggestCm));

    return enforceDistinctTop3Chibis(all);
  }

  // 5. CAO THỦ COMBO & THỦY QUÁI
  const rnd = mulberry32(hashStr(`tourney:combo_boss:${wk}`));
  const bots: CategoryLeaderboardRow[] = FISH_BOT_NAMES.map((name, i) => {
    const t = i / Math.max(1, FISH_BOT_NAMES.length - 1);
    const scale = (0.78 + rnd() * 0.42) * (0.86 + 0.14 * frac);
    const combo = Math.max(2, Math.round((3 + t * 28) * scale));
    const bossWins = Math.max(0, Math.floor(t ** 1.45 * 14 * scale));
    const dredgeWins = Math.max(0, Math.floor(t ** 1.3 * 16 * scale));
    const ordersDone = Math.max(1, Math.round((2 + t * 34) * scale));
    const score = combo * 40 + bossWins * 350 + dredgeWins * 120 + ordersDone * 30;
    const biggestCm = Math.round(42 + t * 175 + rnd() * 25);
    return {
      key: `cb-bot-${i}-${name}`,
      name,
      score,
      unit: 'đ',
      biggestCm,
      subtitle: `🔥Combo ${combo} · 🐉${bossWins} Boss · ⚓${dredgeWins} Vớt · 📋${ordersDone} Đơn`,
      isPlayer: false,
      chibiId: pickRivalChibi(`cb:${name}`),
    };
  });

  const all: CategoryLeaderboardRow[] = [
    ...bots,
    {
      key: 'cb-player',
      name: playerName,
      score: playerStats.score,
      unit: 'đ',
      biggestCm: playerStats.biggestCm,
      biggestFishId: playerStats.biggestFishId,
      subtitle: playerStats.subtitle,
      isPlayer: true,
      chibiId: playerChibi,
    },
  ].sort((a, b) => b.score - a.score || (a.isPlayer ? -1 : b.isPlayer ? 1 : b.biggestCm - a.biggestCm));

  return enforceDistinctTop3Chibis(all);
}
