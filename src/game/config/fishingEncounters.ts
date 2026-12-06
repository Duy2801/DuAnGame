// =========================================================================
// 🎣 CÁC TÌNH HUỐNG THỰC TẾ KHI CÂU CÁ (NHẤP GIẢ, KHÔNG CẮN, MẮC RÁC, CƯỚP MỒI, KÉO ĐÔI)
// =========================================================================

import type { FishingDepthId, WeatherId, WeatherTotemId } from '../types';
import { FISH, type FishDef } from './life';
import { FISH_BY_ID as FISH_SPECIES_BY_ID } from './fishingZones';
import { evaluateSpeciesWeather } from './weather';
import type { SeasonId } from './seasons';

export type CastOutcomeKind = 'fish' | 'no_bite' | 'snag_junk';

export interface SnagJunkItemDef {
  id: string;
  name: string;
  emoji: string;
  gold: number;
  xp: number;
  shellChance: number;
  /** Có làm hao nhẹ 1 độ bền dây/cần không (vướng đá/neo nặng) */
  heavySnag?: boolean;
  desc: string;
}

export const SNAG_JUNK_ITEMS: SnagJunkItemDef[] = [
  {
    id: 'junk_boot',
    name: 'Ủng Da Cũ Ngấm Nước',
    emoji: '🥾',
    gold: 18,
    xp: 5,
    shellChance: 0.14,
    desc: 'Chiếc ủng da cổ bị rơi dưới đáy hồ — nặng trĩu cứ tưởng cá lớn!',
  },
  {
    id: 'junk_weed',
    name: 'Búi Rong Rêu Đáy Hồ',
    emoji: '🌿',
    gold: 12,
    xp: 4,
    shellChance: 0.1,
    desc: 'Lưỡi câu vướng nguyên cụm rong rêu dày đặc dưới đáy nước.',
  },
  {
    id: 'junk_driftwood',
    name: 'Cành Gỗ Mục Chìm Đáy',
    emoji: '🪵',
    gold: 22,
    xp: 6,
    shellChance: 0.15,
    heavySnag: true,
    desc: 'Khúc gỗ nặng mắc chặt lưỡi câu, phải giật mạnh mới gỡ ra được (-1 độ bền cần).',
  },
  {
    id: 'junk_tin',
    name: 'Lon Thiếc Rỉ Cổ',
    emoji: '🥫',
    gold: 15,
    xp: 5,
    shellChance: 0.12,
    desc: 'Vớt rác bảo vệ môi trường nước — Chợ Cá thưởng chút tiền tái chế!',
  },
  {
    id: 'junk_shell_shard',
    name: 'Mảnh Vỏ Sò Vỡ',
    emoji: '🐚',
    gold: 26,
    xp: 6,
    shellChance: 0.32,
    desc: 'Cụm vỏ sò vỡ lấp lánh dưới bùn cát, đôi khi còn sót Sò Biển nguyên vẹn!',
  },
  {
    id: 'junk_rope',
    name: 'Cuộn Dây Thừng Đứt',
    emoji: '🪢',
    gold: 20,
    xp: 5,
    shellChance: 0.16,
    heavySnag: true,
    desc: 'Cuộn dây neo cũ vướng vào chì câu khiến cần căng nặng (-1 độ bền cần).',
  },
  {
    id: 'junk_bottle',
    name: 'Chai Thủy Tinh Rỗng',
    emoji: '🍾',
    gold: 28,
    xp: 7,
    shellChance: 0.2,
    desc: 'Chiếc chai cổ không có thư bên trong nhưng bán phế liệu vẫn được giá!',
  },
  {
    id: 'junk_glove',
    name: 'Găng Tay Ngư Phủ Rách',
    emoji: '🧤',
    gold: 24,
    xp: 6,
    shellChance: 0.16,
    desc: 'Chắc của cần thủ nào đó đánh rơi lúc kéo Thủy Quái ngoài bến!',
  },
];

export function rollSnagJunk(): SnagJunkItemDef {
  return SNAG_JUNK_ITEMS[Math.floor(Math.random() * SNAG_JUNK_ITEMS.length)] ?? SNAG_JUNK_ITEMS[0];
}

export interface CastEncounterPlan {
  kind: CastOutcomeKind;
  /** Số lần phao nhấp giả rõ rệt (cá thăm dò — ĐỪNG GIẬT!) trước khi cắn thật */
  fakeNibbles: number;
  /** Mốc thời điểm (0.22..0.85 của waitMs) xuất hiện các nhịp nhấp giả */
  fakeNibbleFracs: number[];
  /** Nếu kind === 'snag_junk': món đồ mắc câu */
  junkItem?: SnagJunkItemDef;
  /** Tỉ lệ xảy ra Cá Lớn Cướp Mồi giữa pha kéo (0..0.22) */
  ambushChance: number;
}

export interface RollEncounterOpts {
  isBareHook: boolean;
  /** 0..1 lực quăng cần */
  castPower: number;
  isPerfectCast: boolean;
  hotspot?: boolean;
  goldenSpot?: boolean;
  frenzy?: boolean;
  baitAffinity?: boolean;
  baitRarity?: string;
  depth?: FishingDepthId;
  weatherId?: WeatherId;
  /** Tắt toàn bộ trường hợp hụt/rác trong Đấu 1v1 PvP để công bằng tuyệt đối */
  isDuel?: boolean;
}

/**
 * Quyết định diễn biến thực tế của lượt thả câu:
 * - Giảm tỷ lệ cắn dễ dàng (nhất là khi Câu Không Mồi hoặc Quăng quá yếu sát bờ)
 * - Sinh các tình huống thực tế: Cá Không Cắn, Mắc Rong/Rác, Phao Nhấp Giả nhiều nhịp, và cơ hội Cá Lớn Cướp Mồi!
 */
export function rollCastEncounter(opts: RollEncounterOpts): CastEncounterPlan {
  if (opts.isDuel) {
    return {
      kind: 'fish',
      fakeNibbles: Math.random() < 0.35 ? 1 : 0,
      fakeNibbleFracs: [0.55],
      ambushChance: 0,
    };
  }

  const weakCast = opts.castPower < 0.35;
  const highBait =
    opts.baitRarity === 'MYTHIC' || opts.baitRarity === 'UR'
      ? 0.55
      : opts.baitRarity === 'SSR' || opts.baitRarity === 'SR'
        ? 0.72
        : opts.baitRarity === 'R'
          ? 0.88
          : 1.0;

  // 1. Xác suất Cá Không Cắn (lặng sóng / đợi mãi cá bỏ đi)
  let noBiteChance = opts.isBareHook ? 0.25 : 0.11;
  if (weakCast) noBiteChance += 0.1;
  if (opts.isPerfectCast) noBiteChance *= 0.58;
  if (opts.baitAffinity) noBiteChance *= 0.65;
  if (opts.hotspot || opts.goldenSpot || opts.frenzy) noBiteChance *= 0.38;
  if (opts.weatherId === 'rain' || opts.weatherId === 'storm') noBiteChance *= 0.78;
  noBiteChance = Math.max(0.025, Math.min(0.38, noBiteChance * highBait));

  // 2. Xác suất Mắc Rong Rêu / Rác Dưới Đáy
  let snagChance = opts.isBareHook ? 0.11 : 0.065;
  if (weakCast) snagChance += 0.05;
  if (opts.depth === 'deep') snagChance += 0.025;
  if (opts.depth === 'surface') snagChance *= 0.65;
  if (opts.weatherId === 'storm') snagChance += 0.018;
  if (opts.isPerfectCast) snagChance *= 0.62;
  if (opts.hotspot || opts.goldenSpot || opts.frenzy) snagChance *= 0.35;
  snagChance = Math.max(0.015, Math.min(0.2, snagChance * highBait));

  const r = Math.random();
  if (r < noBiteChance) {
    return {
      kind: 'no_bite',
      fakeNibbles: Math.random() < 0.45 ? 1 : 0,
      fakeNibbleFracs: [0.48],
      ambushChance: 0,
    };
  }
  if (r < noBiteChance + snagChance) {
    return {
      kind: 'snag_junk',
      fakeNibbles: 0,
      fakeNibbleFracs: [],
      junkItem: rollSnagJunk(),
      ambushChance: 0,
    };
  }

  // 3. Cá cắn thật: sinh 0–3 nhịp Phao Nhấp Giả (cá tới rỉa thăm dò — giật sớm sẽ làm cá hoảng!)
  const nibbleRoll = Math.random();
  const fakeNibbles = nibbleRoll < 0.28 ? 0 : nibbleRoll < 0.64 ? 1 : nibbleRoll < 0.9 ? 2 : 3;
  const fakeNibbleFracs: number[] = [];
  if (fakeNibbles === 1) fakeNibbleFracs.push(0.42 + Math.random() * 0.28);
  else if (fakeNibbles === 2) {
    fakeNibbleFracs.push(0.28 + Math.random() * 0.14, 0.6 + Math.random() * 0.18);
  } else if (fakeNibbles >= 3) {
    fakeNibbleFracs.push(0.22 + Math.random() * 0.1, 0.48 + Math.random() * 0.12, 0.72 + Math.random() * 0.11);
  }

  // 4. Tỉ lệ Cá Lớn Cướp Mồi giữa pha kéo (cao hơn trong Gió Mạnh / Giông Bão / Tầng Sâu)
  let ambushChance = 0.075;
  if (opts.weatherId === 'storm') ambushChance += 0.055;
  else if (opts.weatherId === 'windy') ambushChance += 0.03;
  if (opts.depth === 'deep') ambushChance += 0.025;
  if (opts.hotspot || opts.goldenSpot) ambushChance += 0.02;

  return {
    kind: 'fish',
    fakeNibbles,
    fakeNibbleFracs,
    ambushChance: Math.min(0.18, ambushChance),
  };
}

/** Chọn 1 loài cá săn mồi bậc cao (Sử Thi / Huyền Thoại) trong vùng khi xảy ra biến cố "🦈 Cá Lớn Cướp Mồi"! */
export function pickPredatorAmbushFish(
  zoneId: number,
  seasonId: SeasonId,
  weatherId: WeatherId,
  isNightNow: boolean,
  totemId: WeatherTotemId | null | undefined,
  currentFishId: string,
): (FishDef & { zoneId?: number; isSuperRare?: boolean; gemPrice?: number; season?: string; titleReward?: string }) | null {
  const inZone = FISH.filter((f) => {
    if (f.isSuperRare || f.id === currentFishId) return false;
    if (f.season && f.season !== seasonId) return false;
    if (f.zoneId !== zoneId && f.zoneId !== 0) return false;
    const rar = FISH_SPECIES_BY_ID[f.id]?.rarity;
    if (rar !== 'epic' && rar !== 'legendary') return false;
    return evaluateSpeciesWeather(
      {
        rainOnly: f.rain,
        nightOnly: f.night,
        dayOnly: f.dayOnly,
        requiredWeathers: f.requiredWeathers,
        preferredWeathers: f.preferredWeathers,
        zoneId: f.zoneId,
      },
      weatherId,
      isNightNow,
      totemId,
    ).canSpawn;
  });

  // Ưu tiên cá bản địa của vùng trước, nếu không có thì lấy cá mùa Epic/Legendary
  const nativePredators = inZone.filter((f) => f.zoneId === zoneId);
  const pool = nativePredators.length > 0 ? nativePredators : inZone;
  if (pool.length === 0) return null;
  // Trọng số 75% Epic, 25% Legendary
  const weighted = pool.map((f) => ({
    f,
    w: FISH_SPECIES_BY_ID[f.id]?.rarity === 'legendary' ? 1 : 3,
  }));
  let r = Math.random() * weighted.reduce((s, e) => s + e.w, 0);
  for (const e of weighted) {
    r -= e.w;
    if (r <= 0) return e.f;
  }
  return pool[0];
}

/** Tính tỉ lệ kích hoạt 🎉 Kéo Đôi (Giật Hoàn Hảo + kéo 0 lỗi, hoặc mở rộng thêm từ chỉ số VIP Kéo Đôi Song Ngư!) */
export function shouldTriggerDoubleCatch(opts: {
  perfectHook: boolean;
  misses: number;
  hotspot?: boolean;
  weatherId?: WeatherId;
  isDuel?: boolean;
  extraChance?: number;
}): boolean {
  if (opts.isDuel || opts.misses > 0) return false;
  const bonus = Math.max(0, opts.extraChance ?? 0);
  if (!opts.perfectHook) {
    if (bonus <= 0) return false;
    return Math.random() < Math.min(0.22, bonus * 0.65);
  }
  let chance = 0.065 + bonus;
  if (opts.hotspot) chance += 0.03;
  if (opts.weatherId === 'rain' || opts.weatherId === 'storm') chance += 0.025;
  return Math.random() < Math.min(0.36, chance);
}

/** Chọn con cá thứ 2 (bậc Thường hoặc Hiếm cùng vùng) khi kích hoạt 🎉 Kéo Đôi */
export function pickDoubleCatchBonusFish(
  zoneId: number,
  seasonId: SeasonId,
  weatherId: WeatherId,
  isNightNow: boolean,
  totemId: WeatherTotemId | null | undefined,
): (FishDef & { zoneId?: number; isSuperRare?: boolean; gemPrice?: number; season?: string; titleReward?: string }) | null {
  const pool = FISH.filter((f) => {
    if (f.isSuperRare) return false;
    if (f.season && f.season !== seasonId) return false;
    if (f.zoneId !== zoneId) return false;
    const rar = FISH_SPECIES_BY_ID[f.id]?.rarity;
    if (rar !== 'common' && rar !== 'rare') return false;
    return evaluateSpeciesWeather(
      {
        rainOnly: f.rain,
        nightOnly: f.night,
        dayOnly: f.dayOnly,
        requiredWeathers: f.requiredWeathers,
        preferredWeathers: f.preferredWeathers,
        zoneId: f.zoneId,
      },
      weatherId,
      isNightNow,
      totemId,
    ).canSpawn;
  });
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

/** Bảng hướng dẫn chính thức 6 tình huống câu cá thực tế hiển thị trong Cẩm Nang */
export const FISHING_SCENARIO_GUIDE: {
  id: string;
  emoji: string;
  title: string;
  tag: string;
  desc: string;
  tip: string;
}[] = [
  {
    id: 'no_bite',
    emoji: '😶',
    title: 'Cá Không Cắn (Lặng Sóng)',
    tag: 'Thử thách kiên nhẫn',
    desc: 'Không phải cú quăng nào cá cũng chịu đớp! Câu lưỡi trần (không mồi) hoặc quăng quá yếu sát bờ (<35%) rất dễ chờ mãi không có cá tới (không phá chuỗi combo, không hao độ bền).',
    tip: 'Dùng Mồi hợp vùng, canh Vạch Vàng (81%–89%), chọn Điểm Sủi Bọt hoặc câu lúc Mưa/Bão để giảm mạnh tỉ lệ lặng sóng.',
  },
  {
    id: 'fake_nibble',
    emoji: '🫧',
    title: 'Phao Nhấp Giả (Cá Thăm Dò)',
    tag: 'Cẩn thận bẫy phản xạ',
    desc: 'Cá tinh ranh thường nhấp phao 1–3 nhịp nhẹ để thăm dò trước khi nuốt mồi thật. Nếu nóng vội giật ngay lúc phao mới rung nhẹ sẽ làm cá hoảng bỏ chạy & mất mồi!',
    tip: 'Chờ tới khi có tiếng nước bắn lớn + báo "❗ CÁ CẮN MẠNH! GIẬT NGAY!" rồi mới bấm [E] / [Space]!',
  },
  {
    id: 'snag_junk',
    emoji: '🌿',
    title: 'Mắc Rong Rêu / Vướng Rác Đáy',
    tag: 'Tái chế & bảo vệ hồ',
    desc: 'Thả sát bờ hoặc ở tầng Đáy Sâu thỉnh thoảng sẽ móc phải Ủng Da Cũ, Búi Rong, Cành Gỗ Mục, Chai Rỗng... Vớt lên vẫn nhận thưởng Vàng tái chế + XP và 10–32% nhặt thêm 🐚 Sò Biển!',
    tip: 'Gỗ mục/dây neo nặng có thể hao nhẹ 1 độ bền cần. Quăng chuẩn Vạch Vàng & câu ở Điểm Sủi Bọt giúp tránh vướng rác.',
  },
  {
    id: 'empty_bite',
    emoji: '🪱',
    title: 'Cá Rỉa Sạch Mồi',
    tag: 'Phụ thuộc Máy & Phao',
    desc: 'Một số loài cá ranh mãnh có thể táp sạch mồi rồi lặn mất ngay lúc bạn vừa giật cần (cơ bản 24%, giảm mạnh nhờ Cần/Máy/Phao xịn và Điểm Sủi Bọt).',
    tip: 'Nâng cấp Máy Câu & Phao Câu để giảm tỉ lệ rỉa hụt xuống mức tối thiểu.',
  },
  {
    id: 'predator_ambush',
    emoji: '🦈',
    title: 'Cá Lớn Cướp Mồi Giữa Chừng!',
    tag: 'Biến cố kịch tính',
    desc: 'Khi đang kéo cá Thường/Hiếm (nhất là lúc Gió Mạnh, Giông Bão hoặc câu Đáy Sâu), một loài Sử Thi / Huyền Thoại trong vùng có thể bất ngờ lao ra CƯỚP MỒI ngay trên dây!',
    tip: 'Độ khó và số nhịp kéo sẽ tăng vọt (+2 nhịp) — bình tĩnh kéo thắng để thu phục ngay con cá khủng đó!',
  },
  {
    id: 'double_catch',
    emoji: '🎉',
    title: 'Kéo Đôi Thần Sầu (×2 Cá)',
    tag: 'Thưởng kỹ năng cao',
    desc: 'Khi đạt ⚡ Giật Hoàn Hảo lúc cá cắn VÀ hoàn thành toàn bộ pha kéo với 0 lỗi trượt nhịp, bạn có cơ hội kéo liền 2 con cá trong cùng 1 lượt thả câu!',
    tip: 'Tỉ lệ Kéo Đôi tăng thêm khi đứng tại Điểm Sủi Bọt hoặc câu trong trời Mưa Rào / Giông Bão.',
  },
];
