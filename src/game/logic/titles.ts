import { ACH_BY_ID } from '../config/achievements';
import { ROD_BY_ID, type RodRarity } from '../config/shops';
import { COUNT_TITLES, SIZE_TITLES, TITLE_BY_ID } from '../config/titles';
import type { GameState } from '../types';
import { fail, fmt } from '../utils';

const TOP_ROD_RARITIES = new Set<RodRarity>(['UR', 'MYTHIC']);

const grant = (g: GameState, id: string, out: string[]) => {
  const def = TITLE_BY_ID[id];
  if (!id || !def || def.legacy) return;
  if (!g.titles) g.titles = { owned: [], active: null };
  if (!Array.isArray(g.titles.owned)) g.titles.owned = [];
  if (g.titles.owned.includes(id)) return;
  g.titles.owned.push(id);
  out.push(id);
  // Chỉ tự đeo nếu người chơi chưa đeo danh hiệu nào
  if (!g.titles.active) g.titles.active = id;
};

/** tặng danh hiệu (thành tựu, sự kiện...) — đã có thì thôi */
export function grantTitle(g: GameState, id: string) {
  grant(g, id, []);
}

function countUrMythicRods(g: GameState): number {
  const uniq = new Set(g.fishingGear?.rods ?? []);
  let n = 0;
  for (const id of uniq) {
    const def = ROD_BY_ID[id];
    if (def && TOP_ROD_RARITIES.has(def.rarity)) n++;
  }
  return n;
}

function bestTopRodUpgrade(g: GameState): number {
  let best = 0;
  for (const [rodId, lv] of Object.entries(g.rodUpgrades ?? {})) {
    const def = ROD_BY_ID[rodId];
    if (def && TOP_ROD_RARITIES.has(def.rarity) && typeof lv === 'number') {
      best = Math.max(best, Math.floor(lv));
    }
  }
  return best;
}

/** Kiểm tra 6 danh hiệu Hardcore & Kỳ Tích (rèn UR/MYTHIC +6, Thủy Quái, 1v1, 160 loài, 3 cần UR+, 25 combo) */
export function checkHardcoreTitles(g: GameState, out: string[] = []): string[] {
  const speciesCount = Object.keys(g.fishing?.best ?? {}).length;
  if (speciesCount >= 160) grant(g, 'title_dex_grandmaster', out);

  const bestCombo = Math.max(g.fishingCombo?.best ?? 0, g.fishingCombo?.streak ?? 0);
  if (bestCombo >= 25) grant(g, 'title_iron_streak', out);

  if (countUrMythicRods(g) >= 3) grant(g, 'title_collector_ur', out);
  if (bestTopRodUpgrade(g) >= 6) grant(g, 'title_forge_master', out);
  if ((g.bossHuntWins ?? 0) >= 10) grant(g, 'title_abyss_slayer', out);
  if ((g.duelStats?.wins ?? 0) >= 15) grant(g, 'title_duel_emperor', out);

  return out;
}

/**
 * Kiểm tra danh hiệu sau mỗi lần câu được cá (KHÔNG còn phát đại trà mốc 10/100 cá hay big_/giant_).
 * Chỉ vinh danh các kỳ tích thực sự: Thần Ngư 0.00001%, 1.000–15.000 cá + Sổ Cá, cá quái vật 300–800cm+, và 6 kỳ tích Hardcore!
 */
export function checkFishTitles(
  g: GameState,
  fish: { id: string; cm: number; tier: number; titleReward?: string },
): string[] {
  const got: string[] = [];
  const speciesCount = Object.keys(g.fishing?.best ?? {}).length;
  for (const t of COUNT_TITLES) {
    if (g.stats.fish >= t.n && speciesCount >= t.minSpecies) {
      grant(g, t.id, got);
    }
  }
  for (const t of SIZE_TITLES) {
    if (fish.cm >= t.cm) {
      grant(g, t.id, got);
    }
  }
  if (fish.titleReward) {
    grant(g, fish.titleReward, got);
  }
  checkHardcoreTitles(g, got);
  return got;
}

export interface TitleProgressInfo {
  cur: number;
  target: number;
  pct: number;
  label: string;
}

/** Tính tiến độ thực tế cho các danh hiệu chưa mở khóa để người chơi theo dõi & chinh phục */
export function getTitleProgress(g: GameState, titleId: string): TitleProgressInfo | null {
  const speciesCount = Object.keys(g.fishing?.best ?? {}).length;
  const fishCount = g.stats?.fish ?? 0;
  const biggestCm = Math.round(g.fishing?.biggest?.cm ?? 0);

  const countSpec = COUNT_TITLES.find((t) => t.id === titleId);
  if (countSpec) {
    const pFish = Math.min(1, fishCount / countSpec.n);
    const pSp = Math.min(1, speciesCount / countSpec.minSpecies);
    const pct = Math.round(((pFish + pSp) / 2) * 100);
    return {
      cur: fishCount,
      target: countSpec.n,
      pct,
      label: `🐟 ${fmt(Math.min(fishCount, countSpec.n))}/${fmt(countSpec.n)} · 📖 ${Math.min(speciesCount, countSpec.minSpecies)}/${countSpec.minSpecies} loài`,
    };
  }

  const sizeSpec = SIZE_TITLES.find((t) => t.id === titleId);
  if (sizeSpec) {
    return {
      cur: biggestCm,
      target: sizeSpec.cm,
      pct: Math.min(100, Math.round((biggestCm / sizeSpec.cm) * 100)),
      label: `📏 Kỷ lục ${biggestCm}/${sizeSpec.cm} cm`,
    };
  }

  if (titleId === 'title_forge_master') {
    const best = bestTopRodUpgrade(g);
    return { cur: best, target: 6, pct: Math.min(100, Math.round((best / 6) * 100)), label: `⚒️ Cần UR/MYTHIC cao nhất: +${best}/+6` };
  }
  if (titleId === 'title_abyss_slayer') {
    const wins = g.bossHuntWins ?? 0;
    return { cur: wins, target: 10, pct: Math.min(100, Math.round((wins / 10) * 100)), label: `🐉 Hạ Thủy Quái: ${wins}/10` };
  }
  if (titleId === 'title_duel_emperor') {
    const wins = g.duelStats?.wins ?? 0;
    return { cur: wins, target: 15, pct: Math.min(100, Math.round((wins / 15) * 100)), label: `⚔️ Thắng 1v1: ${wins}/15` };
  }
  if (titleId === 'title_dex_grandmaster') {
    return { cur: speciesCount, target: 160, pct: Math.min(100, Math.round((speciesCount / 160) * 100)), label: `📖 Sổ Cá: ${speciesCount}/160 loài` };
  }
  if (titleId === 'title_collector_ur') {
    const n = countUrMythicRods(g);
    return { cur: n, target: 3, pct: Math.min(100, Math.round((n / 3) * 100)), label: `🎣 Cần UR/MYTHIC: ${n}/3` };
  }
  if (titleId === 'title_iron_streak') {
    const best = Math.max(g.fishingCombo?.best ?? 0, g.fishingCombo?.streak ?? 0);
    return { cur: best, target: 25, pct: Math.min(100, Math.round((best / 25) * 100)), label: `⚡ Chuỗi tối đa: ×${best}/×25` };
  }
  if (titleId === 'title_mutation_hunter') {
    const bagMut = (g.fishing?.fishBag ?? []).filter((x) => Boolean(x.mutation)).length;
    const memMut = (g.memories ?? []).filter((x) => Boolean(x.mutation)).length;
    const tracked = Math.max(g.fishingStats?.mutationCatches ?? 0, bagMut, memMut);
    return { cur: tracked, target: 20, pct: Math.min(100, Math.round((tracked / 20) * 100)), label: `💠 Đột biến: ${tracked}/20 (hoặc Nhật Thực/Tinh Vân Huyền Thoại+)` };
  }
  if (titleId === 'title_sunset_traveler') {
    const n = g.fishingStats?.sunsetCatches ?? 0;
    const ep = g.fishingStats?.sunsetEpicCaught ? '✓ Sử Thi+' : 'chưa có Sử Thi+';
    return { cur: n, target: 30, pct: Math.min(100, Math.round((n / 30) * 100)), label: `🌅 Đảo Hoàng Hôn: ${n}/30 cá (${ep})` };
  }
  if (titleId === 'title_starfall_voyager') {
    const n = g.fishingStats?.starfallCatches ?? 0;
    const lg = g.fishingStats?.starfallLegendCaught ? '✓ Huyền Thoại+' : 'chưa có Huyền Thoại+';
    return { cur: n, target: 50, pct: Math.min(100, Math.round((n / 50) * 100)), label: `🌠 Đầm Sao Băng: ${n}/50 cá (${lg})` };
  }
  if (titleId.startsWith('ach_')) {
    const ach = ACH_BY_ID[titleId.slice(4)];
    if (ach) {
      const cur = Math.floor(ach.stat(g));
      const target = ach.goals[3];
      return {
        cur,
        target,
        pct: Math.min(100, Math.round((cur / target) * 100)),
        label: `${ach.emoji} ${fmt(Math.min(cur, target))}/${fmt(target)}`,
      };
    }
  }
  return null;
}

export function setTitle(g: GameState, id: string | null): string {
  if (id && (!TITLE_BY_ID[id] || !g.titles.owned.includes(id))) fail('Bạn chưa có danh hiệu này');
  g.titles.active = id;
  return id ? `🏷️ Đang hiện danh hiệu: ${TITLE_BY_ID[id]?.name ?? id}` : 'Đã ẩn danh hiệu';
}
