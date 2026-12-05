// =========================================================================
// 🌊 TÍNH NĂNG CÂU CÁ MỞ RỘNG — Lấy cảm hứng từ Stardew Valley, Fisch,
// Webfishing, Dredge, Dave the Diver & Cat Goes Fishing!
// =========================================================================

import { ALL_FISH_SPECIES, FISHING_ZONES, ZONE_BY_ID, type FishSpeciesDef } from './fishingZones';
import { MAP_DISPLAY_NAME } from './events';
import type { BuffId } from './buffs';
import type { CaughtFish, FishingMapId } from '../types';

/* ==================== 1. HÀNH VI AI CỦA CÁ KHI KÉO CẦN (Stardew / Fisch) ==================== */

export type FishBehaviorId = 'calm' | 'dart' | 'sinker' | 'erratic' | 'apex';

export interface FishBehaviorDef {
  id: FishBehaviorId;
  name: string;
  emoji: string;
  color: string;
  tip: string;
  /** Hệ số tốc độ dao động cơ bản */
  speedMult: number;
  /** Mức độ tăng tốc đột ngột (dart / erratic) */
  burstFactor: number;
  /** Xác suất xuất hiện pha Quẫy Mạnh (apex surge) */
  hasSurge: boolean;
}

export const FISH_BEHAVIORS: Record<FishBehaviorId, FishBehaviorDef> = {
  calm: {
    id: 'calm',
    name: 'Êm Ái',
    emoji: '🌊',
    color: '#38bdf8',
    tip: 'Bơi nhịp nhàng, dễ canh chuẩn tâm!',
    speedMult: 0.92,
    burstFactor: 0.08,
    hasSurge: false,
  },
  dart: {
    id: 'dart',
    name: 'Lao Vút',
    emoji: '⚡',
    color: '#facc15',
    tip: 'Đột ngột lao vút rồi chững lại — canh nhịp chững để giật!',
    speedMult: 1.06,
    burstFactor: 0.55,
    hasSurge: false,
  },
  sinker: {
    id: 'sinker',
    name: 'Nặng Trì',
    emoji: '⚓',
    color: '#fb923c',
    tip: 'Kéo ghì nặng về hai đầu dây — giữ nhịp kéo dứt khoát!',
    speedMult: 0.98,
    burstFactor: 0.35,
    hasSurge: false,
  },
  erratic: {
    id: 'erratic',
    name: 'Lắt Léo',
    emoji: '🌀',
    color: '#c084fc',
    tip: 'Đảo hướng bất ngờ — tập trung khi cá trượt vào vùng xanh!',
    speedMult: 1.08,
    burstFactor: 0.65,
    hasSurge: false,
  },
  apex: {
    id: 'apex',
    name: 'Thủy Quái',
    emoji: '🐉',
    color: '#f43f5e',
    tip: 'Cẩn thận pha QUẪY MẠNH đỏ rực — chớp thời cơ KIỆT SỨC để kéo ×2!',
    speedMult: 1.12,
    burstFactor: 0.72,
    hasSurge: true,
  },
};

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Xác định kiểu AI bơi lội riêng cho từng loài cá trong 206 loài */
export function getFishBehavior(fishId: string, rarity: string, difficulty: number): FishBehaviorDef {
  if (rarity === 'mythic' || rarity === 'legendary' || difficulty >= 0.88) {
    return FISH_BEHAVIORS.apex;
  }
  const n = fishId.toLowerCase();
  if (/(shark|barracuda|sword|marlin|pike|tuna|sail|arrow|dart|orca|snakehead)/.test(n)) {
    return FISH_BEHAVIORS.dart;
  }
  if (/(catfish|sturgeon|whale|giant|ray|manta|goby|grouper|crab|turtle|eel|arowana)/.test(n)) {
    return FISH_BEHAVIORS.sinker;
  }
  if (/(jelly|butterfly|betta|puffer|squid|octopus|lantern|nebula|crystal|phoenix|star|ghost)/.test(n)) {
    return FISH_BEHAVIORS.erratic;
  }
  if (rarity === 'common' && difficulty < 0.42) return FISH_BEHAVIORS.calm;
  const cycle: FishBehaviorId[] = ['calm', 'dart', 'sinker', 'erratic'];
  return FISH_BEHAVIORS[cycle[hashStr(fishId) % cycle.length]];
}

/* ==================== 2. HỢP MỒI THEO VÙNG & THỜI TIẾT (Cat Goes Fishing / Fisch) ==================== */

export interface BaitAffinityResult {
  matched: boolean;
  label: string;
  biteMult: number; // < 1 là cắn nhanh hơn
  rareMult: number; // > 1 là tăng cá hiếm
}

/** Kiểm tra mồi hiện tại có "Hợp Mồi" với vùng câu / đêm / mưa hay không */
export function checkBaitAffinity(
  baitId: string | null | undefined,
  zoneId: number,
  isNightNow: boolean,
  isRainNow: boolean,
): BaitAffinityResult {
  if (!baitId) return { matched: false, label: '', biteMult: 1, rareMult: 1 };
  const zone = ZONE_BY_ID[zoneId];
  const mapId = zone?.mapId ?? 'lake';

  if (baitId === 'bait_worm' && (zoneId <= 3 || isRainNow)) {
    return {
      matched: true,
      label: isRainNow ? 'Hợp Mồi Mưa (Giun tươi)' : 'Hợp Mồi Nước Ngọt',
      biteMult: 0.78,
      rareMult: 1.25,
    };
  }
  if (baitId === 'bait_dough' && mapId === 'lake') {
    return { matched: true, label: 'Hợp Mồi Hồ Thanh Bình', biteMult: 0.76, rareMult: 1.3 };
  }
  if (baitId === 'bait_cricket' && (zoneId === 2 || zoneId === 3 || mapId === 'lantern_town')) {
    return { matched: true, label: 'Hợp Mồi Suối & Phố Đèn', biteMult: 0.75, rareMult: 1.32 };
  }
  if (baitId === 'bait_shrimp' && (zoneId === 4 || zoneId === 5 || mapId === 'coral_island' || mapId === 'lantern_town')) {
    return { matched: true, label: 'Hợp Mồi Cửa Biển & Đầm Lầy', biteMult: 0.74, rareMult: 1.35 };
  }
  if (baitId === 'bait_squid' && (mapId === 'coral_island' || zoneId >= 6)) {
    return { matched: true, label: 'Hợp Mồi Đại Dương', biteMult: 0.72, rareMult: 1.4 };
  }
  if (baitId === 'bait_glow' && (isNightNow || mapId === 'aurora_fjord' || mapId === 'starfall_abyss')) {
    return {
      matched: true,
      label: isNightNow ? 'Hợp Mồi Câu Đêm Dạ Quang!' : 'Hợp Mồi Vực Băng & Tinh Vân!',
      biteMult: 0.7,
      rareMult: 1.5,
    };
  }
  if (baitId === 'bait_lure_silver' && (mapId === 'coral_island' || mapId === 'aurora_fjord' || mapId === 'sunset_mirage')) {
    return { matched: true, label: 'Hợp Mồi Cá Săn Mồi!', biteMult: 0.72, rareMult: 1.45 };
  }
  if (baitId === 'bait_gold' && (mapId === 'lantern_town' || mapId === 'sunset_mirage')) {
    return { matched: true, label: 'Hợp Mồi Hoàng Kim!', biteMult: 0.7, rareMult: 1.45 };
  }
  if (baitId === 'bait_dragon_blood' && (zoneId >= 15 || mapId === 'starfall_abyss' || mapId === 'sunset_mirage')) {
    return { matched: true, label: 'Hợp Mồi Thủy Quái!', biteMult: 0.68, rareMult: 1.5 };
  }
  if (baitId === 'bait_abyss') {
    return { matched: true, label: 'Cộng Hưởng Long Châu Mọi Vùng!', biteMult: 0.75, rareMult: 1.35 };
  }
  return { matched: false, label: '', biteMult: 1, rareMult: 1 };
}

/* ==================== 3. CÁ HOT GIÁ CAO THEO KHUNG 2 GIỜ (Dave the Diver / Stardew) ==================== */

export interface HotFishOffer {
  species: FishSpeciesDef;
  mult: number;
}

const HOT_FISH_CYCLE_MS = 2 * 60 * 60 * 1000;

/** 4 loài cá đang được Chợ Nổi thu mua giá HOT (×1.85 .. ×2.20), đổi mỗi 2 giờ */
export function getDailyHotFish(now: number = Date.now()): {
  slotKey: number;
  msLeft: number;
  offers: HotFishOffer[];
  byId: Record<string, HotFishOffer>;
} {
  const slotKey = Math.floor(now / HOT_FISH_CYCLE_MS);
  const msLeft = HOT_FISH_CYCLE_MS - (now % HOT_FISH_CYCLE_MS);
  const eligible = ALL_FISH_SPECIES.filter((s) => !s.isSuperRare && s.rarity !== 'mythic');
  const picked: HotFishOffer[] = [];
  const used = new Set<string>();
  const mults = [2.2, 2.0, 1.9, 1.85];

  for (let i = 0; i < 4 && eligible.length > 0; i++) {
    let idx = hashStr(`hotfish:${slotKey}:${i}:v1`) % eligible.length;
    let guard = 0;
    while (used.has(eligible[idx].id) && guard < 20) {
      idx = (idx + 7) % eligible.length;
      guard++;
    }
    const sp = eligible[idx];
    used.add(sp.id);
    picked.push({ species: sp, mult: mults[i] });
  }
  const byId = Object.fromEntries(picked.map((o) => [o.species.id, o]));
  return { slotKey, msLeft, offers: picked, byId };
}

/* ==================== 4. TIỂU SỰ KIỆN THIÊN NHIÊN ĐỘNG (20 PHÚT/LẦN) ==================== */

export interface WorldMicroEventDef {
  id: 'meteor_shower' | 'rainbow_tide' | 'calm_breeze' | 'giant_migration';
  name: string;
  emoji: string;
  color: string;
  desc: string;
  biteMult: number;
  rareMult: number;
  mutationMult: number;
  sizeBonus: number;
}

export const WORLD_MICRO_EVENTS: WorldMicroEventDef[] = [
  {
    id: 'meteor_shower',
    name: 'Mưa Sao Băng Hồ Thanh Bình',
    emoji: '☄️',
    color: '#c084fc',
    desc: 'Bụi sao rơi xuống mặt hồ · ×1.55 Đột Biến & +20% Cá Hiếm!',
    biteMult: 0.92,
    rareMult: 1.2,
    mutationMult: 1.55,
    sizeBonus: 0.08,
  },
  {
    id: 'rainbow_tide',
    name: 'Thủy Triều Cầu Vồng',
    emoji: '🌈',
    color: '#38bdf8',
    desc: 'Luồng nước ấm đổi sắc · +35% Cá Hiếm & +15% Đột Biến!',
    biteMult: 0.9,
    rareMult: 1.35,
    mutationMult: 1.15,
    sizeBonus: 0.1,
  },
  {
    id: 'calm_breeze',
    name: 'Làn Gió Thanh Bình',
    emoji: '🍃',
    color: '#34d399',
    desc: 'Mặt nước êm ả dễ câu · -25% Thời Gian Chờ & +15% Cá Hiếm!',
    biteMult: 0.75,
    rareMult: 1.15,
    mutationMult: 1.05,
    sizeBonus: 0.06,
  },
  {
    id: 'giant_migration',
    name: 'Đàn Cự Ngư Di Cư',
    emoji: '🐋',
    color: '#fbbf24',
    desc: 'Đàn cá lớn kéo về bờ · +32% Kích Thước & +20% Cá Hiếm!',
    biteMult: 0.88,
    rareMult: 1.2,
    mutationMult: 1.1,
    sizeBonus: 0.32,
  },
];

const MICRO_CYCLE_MS = 20 * 60_000;
const MICRO_ACTIVE_MS = 8 * 60_000;

/** Trả về Tiểu Sự Kiện Thiên Nhiên đang diễn ra (8 phút kích hoạt / 20 phút chu kỳ) */
export function getActiveMicroEvent(now: number = Date.now()): {
  active: boolean;
  event: WorldMicroEventDef;
  msLeft: number;
  nextInMs: number;
} {
  const idx = Math.floor(now / MICRO_CYCLE_MS) % WORLD_MICRO_EVENTS.length;
  const elapsed = now % MICRO_CYCLE_MS;
  const event = WORLD_MICRO_EVENTS[idx];
  if (elapsed < MICRO_ACTIVE_MS) {
    return { active: true, event, msLeft: MICRO_ACTIVE_MS - elapsed, nextInMs: 0 };
  }
  const nextEvent = WORLD_MICRO_EVENTS[(idx + 1) % WORLD_MICRO_EVENTS.length];
  return { active: false, event: nextEvent, msLeft: 0, nextInMs: MICRO_CYCLE_MS - elapsed };
}

/* ==================== 5. 18 CHAI THƯ ĐẠI DƯƠNG & BẢN ĐỒ KHO BÁU (Webfishing / Cozy) ==================== */

export interface OceanBottleDef {
  id: string;
  title: string;
  author: string;
  authorEmoji: string;
  mapId: FishingMapId;
  zoneId: number;
  letter: string;
  treasureHint: string;
  rewardGold: number;
  rewardShells: number;
  rewardGems: number;
}

export const OCEAN_BOTTLES: OceanBottleDef[] = [
  {
    id: 'btl_01',
    title: 'Bí Kíp Giật Cần Của Ông Năm',
    author: 'Ông Năm Lão Ngư',
    authorEmoji: '👴',
    mapId: 'lake',
    zoneId: 1,
    letter: 'Cháu nhớ nhé: khi phao mới vừa nhấp nhẹ chỉ là cá rỉa mồi thử thôi. Đợi bọt tung trắng xóa rồi giật trong nửa giây đầu — cá to tự khắc mắc câu!',
    treasureHint: 'Quăng cần gần Bờ Hồ Bình Minh (V1) để trục vớt chiếc hộp gỗ Ông Năm đánh rơi.',
    rewardGold: 1200,
    rewardShells: 3,
    rewardGems: 4,
  },
  {
    id: 'btl_02',
    title: 'Lá Thư Dưới Tán Hoa Sen',
    author: 'Cô Tư Đầm Sen',
    authorEmoji: '🪷',
    mapId: 'lake',
    zoneId: 2,
    letter: 'Sáng sớm sương còn đọng trên lá sen, đàn cá Koi thường núp dưới rễ sen. Ai mang theo Mồi Cám Thơm sẽ nghe tiếng cá quẫy rộn ràng lắm!',
    treasureHint: 'Thả câu tại Bãi Đá Suối Đổ / Vùng 2 để vớt hòm ngọc lục bảo dưới bùn sen.',
    rewardGold: 1500,
    rewardShells: 4,
    rewardGems: 5,
  },
  {
    id: 'btl_03',
    title: 'Nhật Ký Mưa Phùn Mùa Xuân',
    author: 'Bé Na Thích Câu',
    authorEmoji: '🌧️',
    mapId: 'lake',
    zoneId: 3,
    letter: 'Hôm nay trời mưa phùn lất phất, em dùng Mồi Giun Đào Đất mà câu trúng cả Cá Hồi Mưa Xuân óng ánh! Đừng cất cần khi trời đổ mưa nhé!',
    treasureHint: 'Câu cá tại Vùng 3 (Đầm Lầy Cổ Thụ) để tìm chiếc túi kho báu chống thấm.',
    rewardGold: 1800,
    rewardShells: 4,
    rewardGems: 6,
  },
  {
    id: 'btl_04',
    title: 'Bí Ẩn Cửa Biển Gió Lớn',
    author: 'Thủy Thủ Hải Âu',
    authorEmoji: '⚓',
    mapId: 'lake',
    zoneId: 5,
    letter: 'Mỗi khi thủy triều đổi dòng lúc hoàng hôn, những con cá dữ từ biển khơi hay lạc vào vùng nước lợ. Hãy gắn Máy Câu khỏe trước khi thách thức chúng!',
    treasureHint: 'Thả cần tại Vùng 5 Hồ Thanh Bình để kéo lên rương la bàn đồng cổ.',
    rewardGold: 2200,
    rewardShells: 5,
    rewardGems: 6,
  },
  {
    id: 'btl_05',
    title: 'Truyền Thuyết Rồng Hồ Sâu',
    author: 'Ẩn Sĩ Đáy Vực',
    authorEmoji: '🐉',
    mapId: 'lake',
    zoneId: 6,
    letter: 'Dưới lớp nước xanh thẳm nhất của Hồ Thanh Bình có một mạch linh khí cổ đại. Đêm xuống, mặt hồ đôi khi phản chiếu vảy rồng vàng lấp lánh.',
    treasureHint: 'Thử vận may tại Vùng 6 để đánh thức rương báu chìm dưới đáy hồ.',
    rewardGold: 2800,
    rewardShells: 6,
    rewardGems: 8,
  },
  {
    id: 'btl_06',
    title: 'Lời Nhắn Từ Đầm Phá San Hô',
    author: 'Nàng Tiên San Hô',
    authorEmoji: '🐚',
    mapId: 'coral_island',
    zoneId: 7,
    letter: 'Quần Đảo San Hô Hoàng Hôn có hàng trăm loài cá nhiệt đới sặc sỡ. Nếu bạn thả chúng vào Bể San Hô trong Thủy Cung, du khách sẽ trầm trồ không ngớt!',
    treasureHint: 'Ghé Bãi Biển Hải Đường (V7 · Đảo San Hô) câu cá để nhặt rương vỏ ngọc trai.',
    rewardGold: 2400,
    rewardShells: 6,
    rewardGems: 7,
  },
  {
    id: 'btl_07',
    title: 'Bản Đồ Xác Tàu Hải Tặc',
    author: 'Thuyền Trưởng Râu Bạc',
    authorEmoji: '🏴‍☠️',
    mapId: 'coral_island',
    zoneId: 8,
    letter: 'Kho báu của ta không giấu trên đất liền — ta chôn cùng con tàu đắm ngoài rặng san hô đỏ. Kẻ nào dám thả mồi mực xuống Vùng 8 sẽ nhận được phần thưởng xứng đáng!',
    treasureHint: 'Đến Xác Tàu Hải Tặc Cổ (V8 · Đảo San Hô) thả câu để trục vớt hòm vàng hải tặc!',
    rewardGold: 3200,
    rewardShells: 7,
    rewardGems: 10,
  },
  {
    id: 'btl_08',
    title: 'Ánh Sáng Đầm Phá Đêm',
    author: 'Nhà Hải Dương Học Minh',
    authorEmoji: '🔬',
    mapId: 'coral_island',
    zoneId: 9,
    letter: 'Mực ống và sứa dạ quang phát sáng dưới ánh trăng tạo ra hiệu ứng sinh học tuyệt mỹ. Các loài cá Sử Thi biển sâu cực kỳ nhạy với ánh sáng này.',
    treasureHint: 'Thả cần tại Vùng 9 (Quần Đảo San Hô) để vớt ống nghiệm pha lê cổ.',
    rewardGold: 3400,
    rewardShells: 7,
    rewardGems: 9,
  },
  {
    id: 'btl_09',
    title: 'Cánh Đuối Hoàng Kim',
    author: 'Người Gác Hải Đăng',
    authorEmoji: '🗼',
    mapId: 'coral_island',
    zoneId: 10,
    letter: 'Từ đỉnh hải đăng, tôi từng thấy bóng Cá Đuối Hoàng Kim sải cánh lướt qua rặng đá ngầm. Nó chỉ xuất hiện với những cần thủ thực sự kiên nhẫn.',
    treasureHint: 'Thả câu tại Vùng 10 (Quần Đảo San Hô) để nhận kho báu hải đăng cổ.',
    rewardGold: 3800,
    rewardShells: 8,
    rewardGems: 10,
  },
  {
    id: 'btl_10',
    title: 'Đèn Hoa Đăng Trôi Sông',
    author: 'Đèn Lồng Cô Nương',
    authorEmoji: '🏮',
    mapId: 'lantern_town',
    zoneId: 11,
    letter: 'Mỗi đêm lễ hội ở Cổ Trấn Đèn Lồng, hàng ngàn hoa đăng phản chiếu xuống sông khiến vảy cá Koi ánh lên sắc vàng đỏ rực rỡ như gấm vóc.',
    treasureHint: 'Thả câu tại Vùng 11 (Cổ Trấn Đèn Lồng) để vớt chiếc đèn hoa đăng chứa ngọc!',
    rewardGold: 3500,
    rewardShells: 8,
    rewardGems: 10,
  },
  {
    id: 'btl_11',
    title: 'Công Thức Lẩu Cá Cổ Trấn',
    author: 'Đầu Bếp Phú',
    authorEmoji: '👨‍🍳',
    mapId: 'lantern_town',
    zoneId: 12,
    letter: 'Bí quyết nấu món ngon ven hồ không nằm ở gia vị đắt tiền mà ở độ tươi của cá vừa kéo lên. Ăn một bát súp cá nóng giúp cần thủ câu cực kỳ mát tay!',
    treasureHint: 'Câu cá tại Vùng 12 (Cổ Trấn Đèn Lồng) để tìm cuốn bí kíp bếp cổ.',
    rewardGold: 3900,
    rewardShells: 8,
    rewardGems: 11,
  },
  {
    id: 'btl_12',
    title: 'Tiếng Đàn Dưới Cầu Đá',
    author: 'Nghệ Nhân Trúc Sáo',
    authorEmoji: '🎋',
    mapId: 'lantern_town',
    zoneId: 13,
    letter: 'Khi bạn đốt một đống Lửa Trại ven bến và thổi sáo cùng bạn bè, cá quý như bị mê hoặc mà bơi sát vào bờ.',
    treasureHint: 'Ghé Vùng 13 (Cổ Trấn Đèn Lồng) thả câu để trục vớt hộp ngọc bội.',
    rewardGold: 4200,
    rewardShells: 9,
    rewardGems: 12,
  },
  {
    id: 'btl_13',
    title: 'Khúc Hát Cực Quang Phương Bắc',
    author: 'Thủy Thủ Băng Giá',
    authorEmoji: '❄️',
    mapId: 'aurora_fjord',
    zoneId: 15,
    letter: 'Ở Vịnh Cực Quang, nước lạnh đến thấu xương nhưng bầu trời xanh ngọc tuyệt đẹp. Những loài cá Đột Biến Băng Giá sinh sống nhiều nhất ở đây!',
    treasureHint: 'Đến Vùng 15 (Vịnh Cực Quang) thả câu để kéo lên rương pha lê băng.',
    rewardGold: 4600,
    rewardShells: 10,
    rewardGems: 13,
  },
  {
    id: 'btl_14',
    title: 'Tiếng Vọng Từ Rãnh Băng',
    author: 'Nhà Thám Hiểm Bắc Cực',
    authorEmoji: '🧭',
    mapId: 'aurora_fjord',
    zoneId: 16,
    letter: 'Máy Radar Sóng Âm trên thuyền có thể quét xuyên lớp nước sâu tìm thấy xác tàu cổ phủ băng. Nâng cấp Radar để quét nhanh và bội thu hơn!',
    treasureHint: 'Câu tại Vùng 16 (Vịnh Cực Quang) để mở khóa rương đồng hồ cổ Bắc Cực.',
    rewardGold: 5000,
    rewardShells: 10,
    rewardGems: 14,
  },
  {
    id: 'btl_15',
    title: 'Vương Miện Của Cự Kình',
    author: 'Trưởng Làng Tuyết',
    authorEmoji: '🐳',
    mapId: 'aurora_fjord',
    zoneId: 18,
    letter: 'Ai câu được loài cá nằm trong top 8% lớn nhất sẽ ghi danh 👑 Vương Miện Vàng vào Cẩm Nang. Đó là niềm kiêu hãnh tối thượng của mọi đại ngư thủ!',
    treasureHint: 'Thả cần tại Vùng 18 (Vịnh Cực Quang) để trục vớt hòm ngà voi biển cổ.',
    rewardGold: 5600,
    rewardShells: 12,
    rewardGems: 15,
  },
  {
    id: 'btl_16',
    title: 'Ảo Ảnh Hoàng Hôn Vĩnh Cửu',
    author: 'Lữ Khách Sa Hải',
    authorEmoji: '🌅',
    mapId: 'sunset_mirage',
    zoneId: 19,
    letter: 'Khi cổng Hải Thị Hoàng Hôn mở ra, mặt nước nhuộm sắc vàng cam rực cháy. Đột Biến Nhật Thực ở vùng nước này quý giá gấp bội phần!',
    treasureHint: 'Thả câu tại Hải Thị Hoàng Hôn (V19) để vớt rương mặt trời vàng ròng!',
    rewardGold: 6800,
    rewardShells: 14,
    rewardGems: 18,
  },
  {
    id: 'btl_17',
    title: 'Bí Mật Vực Sao Rơi',
    author: 'Nhà Chiêm Tinh Tinh Vân',
    authorEmoji: '🌌',
    mapId: 'starfall_abyss',
    zoneId: 21,
    letter: 'Những mảnh sao băng rơi xuống Vực Sao Rơi từ ngàn năm trước đã ban cho loài cá nơi đây ánh sáng Tinh Vân tím biếc. Chỉ cần thủ quả cảm mới dám chạm tới!',
    treasureHint: 'Thả cần tại Vực Sao Rơi (V21) để trục vớt rương bụi tinh vân!',
    rewardGold: 7800,
    rewardShells: 16,
    rewardGems: 22,
  },
  {
    id: 'btl_18',
    title: 'Di Ngôn Của Ngư Vương Cổ Đại',
    author: 'Huyền Thoại Ngư Vương',
    authorEmoji: '👑',
    mapId: 'starfall_abyss',
    zoneId: 22,
    letter: 'Sáu thế giới, hai mươi hai vùng nước, hai trăm lẻ sáu linh vật đại dương. Khi bạn sưu tầm đủ bộ Cẩm Nang, biển cả sẽ mãi ghi tên bạn!',
    treasureHint: 'Chinh phục Vùng 22 (Vực Sao Rơi) để nhận Di Sản Ngư Vương!',
    rewardGold: 9500,
    rewardShells: 20,
    rewardGems: 28,
  },
];

export const OCEAN_BOTTLE_BY_ID = Object.fromEntries(OCEAN_BOTTLES.map((b) => [b.id, b]));

/* ==================== 6. BẾP VEN HỒ & QUÁN SUSHI THANH BÌNH (Dave the Diver) ==================== */

export interface SeafoodRecipeDef {
  id: string;
  name: string;
  emoji: string;
  tier: 'N' | 'R' | 'SR' | 'SSR';
  desc: string;
  /** Yêu cầu nguyên liệu cá từ fishBag */
  req: {
    count: number;
    minRarity?: CaughtFish['rarity'];
    mapId?: FishingMapId;
    minCm?: number;
  };
  /** Buff mạnh kéo dài khi ăn */
  buff: { id: BuffId; value: number; min: number };
  /** Bonus vàng phụ nếu bán trực tiếp hoặc thưởng XP nấu ăn */
  cookXp: number;
}

export const SEAFOOD_RECIPES: SeafoodRecipeDef[] = [
  {
    id: 'dish_grilled_lake',
    name: 'Cá Nướng Rơm Muối Ớt',
    emoji: '🍢',
    tier: 'N',
    desc: '2 con cá bất kỳ nướng than củi thơm lừng — giúp tay câu cực kỳ nhạy bén!',
    req: { count: 2 },
    buff: { id: 'bite', value: 0.22, min: 12 },
    cookXp: 35,
  },
  {
    id: 'dish_fish_soup',
    name: 'Canh Chua Cá Đồng Thanh Mát',
    emoji: '🍲',
    tier: 'N',
    desc: '2 con cá bất kỳ nấu cùng me chua thì là — tăng kinh nghiệm Ngư Thủ!',
    req: { count: 2 },
    buff: { id: 'xp', value: 0.3, min: 15 },
    cookXp: 40,
  },
  {
    id: 'dish_golden_fry',
    name: 'Cá Chiên Giòn Xốt Mắm Me',
    emoji: '🍤',
    tier: 'R',
    desc: '3 con cá bất kỳ chiên vàng rụm — tăng mạnh Vàng thưởng khi câu cá!',
    req: { count: 3 },
    buff: { id: 'gold', value: 0.28, min: 15 },
    cookXp: 55,
  },
  {
    id: 'dish_herbal_carp',
    name: 'Cháo Cá Thảo Mộc Hồ Sương',
    emoji: '🥣',
    tier: 'R',
    desc: '1 cá Hiếm+ hầm thảo mộc — tăng Vận May cá hiếm rõ rệt!',
    req: { count: 1, minRarity: 'rare' },
    buff: { id: 'luck', value: 0.32, min: 15 },
    cookXp: 65,
  },
  {
    id: 'dish_coral_sashimi',
    name: 'Sashimi San Hô Ngũ Sắc',
    emoji: '🍣',
    tier: 'SR',
    desc: '2 cá vùng Đảo San Hô (hoặc Hiếm+) thái lát mỏng tươi ngọt — tăng kích thước cá!',
    req: { count: 2, minRarity: 'rare' },
    buff: { id: 'size', value: 0.35, min: 18 },
    cookXp: 90,
  },
  {
    id: 'dish_lantern_hotpot',
    name: 'Lẩu Cá Đèn Lồng Tứ Vị',
    emoji: '🫕',
    tier: 'SR',
    desc: '2 cá dài từ 40cm+ — tăng tốc cắn câu cực nhanh suốt 20 phút!',
    req: { count: 2, minCm: 40 },
    buff: { id: 'bite', value: 0.35, min: 20 },
    cookXp: 110,
  },
  {
    id: 'dish_epic_nigiri',
    name: 'Nigiri Hoàng Gia Thượng Hạng',
    emoji: '🍱',
    tier: 'SSR',
    desc: '1 cá Sử Thi+ cuộn cơm dẻo Nhật — đánh thức tỉ lệ cá Đột Biến cực cao!',
    req: { count: 1, minRarity: 'epic' },
    buff: { id: 'mutation', value: 0.55, min: 18 },
    cookXp: 160,
  },
  {
    id: 'dish_aurora_feast',
    name: 'Yến Tiệc Hải Sản Cực Quang',
    emoji: '🦞',
    tier: 'SSR',
    desc: '2 cá Sử Thi+ chế biến kiểu Hoàng Gia — bùng nổ May Mắn +60% suốt 22 phút!',
    req: { count: 2, minRarity: 'epic' },
    buff: { id: 'luck', value: 0.6, min: 22 },
    cookXp: 240,
  },
];

export const SEAFOOD_RECIPE_BY_ID = Object.fromEntries(SEAFOOD_RECIPES.map((r) => [r.id, r]));

/* ==================== 7. NÂNG CẤP THUYỀN & KHOANG CÁ (Dredge) ==================== */

export type BoatUpgradeKind = 'hull' | 'lantern' | 'sonar' | 'fishWell' | 'trawlNet';

export interface BoatUpgradeDef {
  id: BoatUpgradeKind;
  name: string;
  emoji: string;
  desc: string;
  maxLevel: number;
  levels: {
    label: string;
    effectText: string;
    costGold: number;
    costShells: number;
    value: number;
  }[];
}

export const BOAT_UPGRADES: BoatUpgradeDef[] = [
  {
    id: 'hull',
    name: 'Thân Thuyền Lướt Sóng',
    emoji: '⛵',
    desc: 'Gia cố vỏ gỗ tuyết tùng & buồm gió, tăng tốc độ lái thuyền trên mặt nước.',
    maxLevel: 3,
    levels: [
      { label: 'Cấp 1 · Vỏ Gỗ Sồi', effectText: '+18% Tốc Độ Thuyền', costGold: 2200, costShells: 4, value: 1.18 },
      { label: 'Cấp 2 · Buồm Gió Biển', effectText: '+34% Tốc Độ Thuyền', costGold: 6500, costShells: 12, value: 1.34 },
      { label: 'Cấp 3 · Du Thuyền Rồng Vàng', effectText: '+52% Tốc Độ Thuyền', costGold: 18000, costShells: 28, value: 1.52 },
    ],
  },
  {
    id: 'lantern',
    name: 'Đèn Lồng Mũi Thuyền',
    emoji: '🏮',
    desc: 'Chiếu sáng rực rỡ khi câu ban đêm và thu hút mạnh các loài cá đêm quý hiếm.',
    maxLevel: 3,
    levels: [
      { label: 'Cấp 1 · Đèn Dầu Đồng', effectText: '+18% Cá Hiếm Ban Đêm', costGold: 2500, costShells: 5, value: 0.18 },
      { label: 'Cấp 2 · Đèn Pha Lê Xanh', effectText: '+35% Cá Hiếm Ban Đêm', costGold: 7500, costShells: 14, value: 0.35 },
      { label: 'Cấp 3 · Ngọn Hải Đăng Mini', effectText: '+55% Cá Hiếm & +20% Đột Biến Đêm', costGold: 20000, costShells: 32, value: 0.55 },
    ],
  },
  {
    id: 'sonar',
    name: 'Radar Sóng Âm Đáy Biển',
    emoji: '📡',
    desc: 'Giảm thời gian hồi Radar [R], mở rộng tầm quét rương chìm & tăng tỉ lệ vớt Chai Thư!',
    maxLevel: 3,
    levels: [
      { label: 'Cấp 1 · Sóng Âm Nhạy', effectText: 'Hồi 14s · +20% Quà Rương Chìm', costGold: 3000, costShells: 6, value: 1 },
      { label: 'Cấp 2 · Radar San Hô', effectText: 'Hồi 11s · +45% Quà & Dễ Gặp Chai Thư', costGold: 8500, costShells: 16, value: 2 },
      { label: 'Cấp 3 · Radar Vực Thẳm', effectText: 'Hồi 9s · +75% Quà & Rơi Cổ Vật Cao', costGold: 24000, costShells: 36, value: 3 },
    ],
  },
  {
    id: 'fishWell',
    name: 'Khoang Chứa Cá Tươi',
    emoji: '🧊',
    desc: 'Mở rộng sức chứa tối đa của Giỏ Cá vượt ngưỡng 200 con — thỏa sức câu dài không sợ đầy!',
    maxLevel: 3,
    levels: [
      { label: 'Cấp 1 · Khoang Ướp Đá', effectText: 'Sức chứa Giỏ Cá: 250 con', costGold: 2000, costShells: 4, value: 250 },
      { label: 'Cấp 2 · Hầm Cá Tuần Hoàn', effectText: 'Sức chứa Giỏ Cá: 300 con', costGold: 6000, costShells: 12, value: 300 },
      { label: 'Cấp 3 · Khoang Pha Lê Vô Cực', effectText: 'Sức chứa Giỏ Cá: 360 con', costGold: 16000, costShells: 26, value: 360 },
    ],
  },
  {
    id: 'trawlNet',
    name: 'Lưới Kéo Đuôi Thuyền',
    emoji: '🕸️',
    desc: 'Lưới kéo tự động sau đuôi thuyền (kiểu Dredge): vừa lái thuyền dạo chơi vừa vớt Tôm, Sò Biển, Mảnh Trục Vớt & Chai Thư!',
    maxLevel: 3,
    levels: [
      { label: 'Cấp 1 · Lưới Cước Mỏng', effectText: 'Vớt tự động mỗi 14 giây lái thuyền', costGold: 2800, costShells: 6, value: 14_000 },
      { label: 'Cấp 2 · Lưới Đan San Hô', effectText: 'Vớt mỗi 10 giây · +40% thưởng & Mảnh Trục Vớt', costGold: 8000, costShells: 15, value: 10_000 },
      { label: 'Cấp 3 · Lưới Hoàng Kim Biển Sâu', effectText: 'Vớt mỗi 7 giây · ×2 thưởng & Dễ vớt Cổ Vật!', costGold: 22000, costShells: 34, value: 7_000 },
    ],
  },
];

export const BOAT_UPGRADE_BY_ID = Object.fromEntries(BOAT_UPGRADES.map((u) => [u.id, u])) as Record<
  BoatUpgradeKind,
  BoatUpgradeDef
>;

/* ==================== 8. THÔNG THẠO 6 THẾ GIỚI (World Bestiary Mastery) ==================== */

export interface WorldMasteryTier {
  pct: 40 | 75 | 100;
  label: string;
  emoji: string;
  perkText: string;
  rareBonus: number;
  mutationBonus: number;
  goldBonus: number;
  rewardGold: number;
  rewardShells: number;
  rewardGems: number;
  rewardRelics: number;
}

export const WORLD_MASTERY_TIERS: WorldMasteryTier[] = [
  {
    pct: 40,
    label: 'Thông Thạo Sơ Cấp (40%)',
    emoji: '🥉',
    perkText: '+12% Cá Hiếm tại thế giới này',
    rareBonus: 0.12,
    mutationBonus: 0,
    goldBonus: 0,
    rewardGold: 2000,
    rewardShells: 5,
    rewardGems: 10,
    rewardRelics: 1,
  },
  {
    pct: 75,
    label: 'Bậc Thầy Vùng Nước (75%)',
    emoji: '🥈',
    perkText: '+22% Cá Hiếm & +18% Đột Biến',
    rareBonus: 0.22,
    mutationBonus: 0.18,
    goldBonus: 0.1,
    rewardGold: 5500,
    rewardShells: 12,
    rewardGems: 25,
    rewardRelics: 2,
  },
  {
    pct: 100,
    label: 'Chúa Tể Thế Giới (100%)',
    emoji: '👑',
    perkText: '+35% Cá Hiếm · +35% Đột Biến · +20% Vàng',
    rareBonus: 0.35,
    mutationBonus: 0.35,
    goldBonus: 0.2,
    rewardGold: 15000,
    rewardShells: 30,
    rewardGems: 60,
    rewardRelics: 4,
  },
];

export const ALL_WORLD_IDS: FishingMapId[] = [
  'lake',
  'coral_island',
  'lantern_town',
  'aurora_fjord',
  'sunset_mirage',
  'starfall_abyss',
];

export const WORLD_SPECIES_MAP: Record<FishingMapId, FishSpeciesDef[]> = (() => {
  const map: Record<FishingMapId, FishSpeciesDef[]> = {
    lake: [],
    coral_island: [],
    lantern_town: [],
    aurora_fjord: [],
    sunset_mirage: [],
    starfall_abyss: [],
  };
  for (const sp of ALL_FISH_SPECIES) {
    if (sp.zoneId === 0) continue; // seasonal fish counted globally
    const z = ZONE_BY_ID[sp.zoneId];
    if (z && map[z.mapId]) map[z.mapId].push(sp);
  }
  return map;
})();

/* ==================== 9. XÔ THÍNH DỤ CÁ (Webfishing Groundbait Chum) ==================== */

export const CHUM_BUCKET_CONFIG = {
  name: 'Xô Thính Dụ Cá Hoàng Kim',
  emoji: '🫧',
  costGold: 650,
  costShells: 2,
  durationMs: 3 * 60_000,
  desc: 'Rải thính thơm ngay trước mặt nước để tạo ngay 1 Điểm Sủi Bọt Cá Hiếm (+40% Hiếm · -28% Chờ · ×1.4 Đột Biến) trong 3 phút!',
};

export function mapLabel(mapId: FishingMapId): string {
  return MAP_DISPLAY_NAME[mapId] ?? 'Hồ Thanh Bình';
}

export function zonesOfMap(mapId: FishingMapId) {
  return FISHING_ZONES.filter((z) => z.mapId === mapId);
}

/* ==================== 10. HẠNG NGHIỆP NGƯ THỦ (8 BẬC — WEBFISHING SCOUT RANKS) ==================== */

export interface AnglerRankDef {
  tier: number;
  name: string;
  emoji: string;
  color: string;
  minScore: number;
  luckBonus: number;
  goldBonus: number;
  desc: string;
}

export const ANGLER_RANKS: AnglerRankDef[] = [
  { tier: 1, name: 'Cần Thủ Tập Sự', emoji: '🌱', color: '#94a3b8', minScore: 0, luckBonus: 0, goldBonus: 0, desc: 'Mới bước chân ra bến gỗ Hồ Thanh Bình.' },
  { tier: 2, name: 'Ngư Dân Thôn Quê', emoji: '🎣', color: '#6ee7b7', minScore: 80, luckBonus: 0.05, goldBonus: 0.04, desc: 'Quen nhịp phao nổi, câu chắc tay mọi vùng hồ.' },
  { tier: 3, name: 'Thợ Săn Đầm Phá', emoji: '🧭', color: '#38bdf8', minScore: 260, luckBonus: 0.1, goldBonus: 0.08, desc: 'Đọc vị dòng nước, làm chủ kỹ thuật Giật Hoàn Hảo.' },
  { tier: 4, name: 'Thuyền Trưởng San Hô', emoji: '⛵', color: '#22d3ee', minScore: 600, luckBonus: 0.16, goldBonus: 0.12, desc: 'Vượt sóng vươn khơi, săn cá rạn san hô quý hiếm.' },
  { tier: 5, name: 'Hiệp Sĩ Hoa Đăng', emoji: '🏮', color: '#fb7185', minScore: 1200, luckBonus: 0.22, goldBonus: 0.16, desc: 'Lừng danh khắp Cổ Trấn Đèn Lồng & Chợ Nổi.' },
  { tier: 6, name: 'Chinh Phục Cực Quang', emoji: '❄️', color: '#a78bfa', minScore: 2200, luckBonus: 0.3, goldBonus: 0.2, desc: 'Đối đầu thủy quái phương Bắc dưới bầu trời cực quang.' },
  { tier: 7, name: 'Bá Chủ Hải Thị', emoji: '🌅', color: '#fbbf24', minScore: 3800, luckBonus: 0.4, goldBonus: 0.25, desc: 'Chủ nhân của những kho báu cổ và cá đột biến rực rỡ.' },
  { tier: 8, name: 'Đại Ngư Vương Tinh Vân', emoji: '👑', color: '#f472b6', minScore: 6200, luckBonus: 0.55, goldBonus: 0.32, desc: 'Huyền thoại bất tử cai quản cả 6 thế giới đại dương!' },
];

/* ==================== 11. XOÁY THỦY QUÁI ĐẠI DƯƠNG (APEX LEVIATHAN HUNT — 15 PHÚT/LẦN) ==================== */

const APEX_CYCLE_MS = 15 * 60_000;
const APEX_ACTIVE_MS = 4 * 60_000;

export function getApexVortexStatus(now: number = Date.now()): {
  active: boolean;
  msLeft: number;
  nextInMs: number;
  cycleKey: number;
  title: string;
} {
  const cycleKey = Math.floor(now / APEX_CYCLE_MS);
  const elapsed = now % APEX_CYCLE_MS;
  const titles = [
    'Xoáy Thủy Quái Hoàng Kim',
    'Hải Lưu Cự Kình Cổ Đại',
    'Vòng Xoáy Long Vương Thức Giấc',
    'Rãnh Tinh Vân Huyền Bí',
  ];
  const title = titles[cycleKey % titles.length];
  if (elapsed < APEX_ACTIVE_MS) {
    return { active: true, msLeft: APEX_ACTIVE_MS - elapsed, nextInMs: 0, cycleKey, title };
  }
  return { active: false, msLeft: 0, nextInMs: APEX_CYCLE_MS - elapsed, cycleKey, title };
}

/* ==================== 12. TẦNG NƯỚC THẢ CÂU (DEPTH LAYERS — FISCH / CAT GOES FISHING) ==================== */

export type FishingDepthId = 'surface' | 'mid' | 'deep';

export interface FishingDepthDef {
  id: FishingDepthId;
  name: string;
  shortName: string;
  emoji: string;
  color: string;
  desc: string;
  biteMult: number;
  rareMult: number;
  sizeBonus: number;
  mutationBonus: number;
  treasureMult: number;
  bottleMult: number;
}

export const FISHING_DEPTHS: Record<FishingDepthId, FishingDepthDef> = {
  surface: {
    id: 'surface',
    name: 'Tầng Mặt Nắng Ấm',
    shortName: 'Tầng Mặt',
    emoji: '🌤️',
    color: '#38bdf8',
    desc: 'Cắn cực nhanh (-22% chờ) · Lý tưởng luyện chuỗi Combo & săn cá đàn/cá mùa!',
    biteMult: 0.78,
    rareMult: 0.96,
    sizeBonus: 0,
    mutationBonus: 0,
    treasureMult: 0.85,
    bottleMult: 1.0,
  },
  mid: {
    id: 'mid',
    name: 'Tầng Giữa Hải Lưu',
    shortName: 'Tầng Giữa',
    emoji: '🌊',
    color: '#34d399',
    desc: 'Cân bằng hoàn hảo · +15% Hiếm & tăng tỉ lệ xuất hiện 🧰 Rương Báu khi kéo cá!',
    biteMult: 1.0,
    rareMult: 1.15,
    sizeBonus: 0.08,
    mutationBonus: 0.1,
    treasureMult: 1.35,
    bottleMult: 1.25,
  },
  deep: {
    id: 'deep',
    name: 'Đáy Sâu Huyền Bí',
    shortName: 'Đáy Sâu',
    emoji: '🌑',
    color: '#c084fc',
    desc: 'Chờ chậm hơn nhẹ (+16%) nhưng bùng nổ +45% Hiếm · +25% Cỡ · +35% Đột Biến · ×2 Chai Thư!',
    biteMult: 1.16,
    rareMult: 1.45,
    sizeBonus: 0.25,
    mutationBonus: 0.35,
    treasureMult: 1.6,
    bottleMult: 2.0,
  },
};

export const FISHING_DEPTH_LIST: FishingDepthDef[] = [
  FISHING_DEPTHS.surface,
  FISHING_DEPTHS.mid,
  FISHING_DEPTHS.deep,
];

/* ==================== 13. TINH THÔNG TỪNG LOÀI CÁ (SPECIES RESEARCH STARS ★–★★★) ==================== */

export interface SpeciesStarInfo {
  count: number;
  stars: 0 | 1 | 2 | 3;
  nextAt: number | null;
  goldBonus: number;
  sizeBonus: number;
  mutationBonus: number;
  label: string;
}

export function getSpeciesStarInfo(count: number): SpeciesStarInfo {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n >= 15) {
    return { count: n, stars: 3, nextAt: null, goldBonus: 0.32, sizeBonus: 0.16, mutationBonus: 0.15, label: '★★★ Chuyên Gia' };
  }
  if (n >= 5) {
    return { count: n, stars: 2, nextAt: 15, goldBonus: 0.18, sizeBonus: 0.08, mutationBonus: 0.06, label: '★★ Thành Thạo' };
  }
  if (n >= 1) {
    return { count: n, stars: 1, nextAt: 5, goldBonus: 0.08, sizeBonus: 0.03, mutationBonus: 0, label: '★ Đã Khám Phá' };
  }
  return { count: 0, stars: 0, nextAt: 1, goldBonus: 0, sizeBonus: 0, mutationBonus: 0, label: 'Chưa gặp' };
}

/* ==================== 14. LÒ RÈN 6 CẦN CÂU CỔ ĐẠI (ROD CRAFTING — FISCH ANCIENT ARCHIVES) ==================== */

export interface CraftableRodRecipe {
  rodId: string;
  worldId: FishingMapId;
  minMasteryPct: number;
  costSalvage: number;
  costShells: number;
  costRelics: number;
  costCosmicRelics?: number;
  costBossScales?: number;
  costGold: number;
  lore: string;
}

export const CRAFTABLE_ROD_RECIPES: CraftableRodRecipe[] = [
  {
    rodId: 'rod_emerald_mist',
    worldId: 'lake',
    minMasteryPct: 25,
    costSalvage: 5,
    costShells: 20,
    costRelics: 1,
    costGold: 3500,
    lore: 'Rèn từ mảnh gỗ cổ dưới đáy Hồ Thanh Bình cùng sương ngọc lục bảo — êm ru, thu hút cá hiếm tuyệt vời.',
  },
  {
    rodId: 'rod_sapphire',
    worldId: 'coral_island',
    minMasteryPct: 30,
    costSalvage: 9,
    costShells: 42,
    costRelics: 2,
    costGold: 8500,
    lore: 'Kết tinh lam ngọc đại dương trục vớt từ xác tàu hải tặc Vịnh San Hô — điều khiển hải lưu săn cá khủng!',
  },
  {
    rodId: 'rod_sun_gold',
    worldId: 'sunset_mirage',
    minMasteryPct: 30,
    costSalvage: 11,
    costShells: 55,
    costRelics: 2,
    costBossScales: 1,
    costGold: 14000,
    lore: 'Hấp thụ dương khí vàng rực của Hải Thị Hoàng Hôn — khóa chặt cá lớn với lực kéo thần tốc.',
  },
  {
    rodId: 'rod_lotus',
    worldId: 'lantern_town',
    minMasteryPct: 35,
    costSalvage: 14,
    costShells: 75,
    costRelics: 2,
    costBossScales: 2,
    costGold: 22000,
    lore: 'Tuyệt phẩm UR rèn từ hoa sen vàng Cổ Trấn Đèn Lồng & vảy thủy quái — thuần hóa cá dữ êm dịu như tơ.',
  },
  {
    rodId: 'rod_leviathan',
    worldId: 'aurora_fjord',
    minMasteryPct: 35,
    costSalvage: 18,
    costShells: 95,
    costRelics: 3,
    costBossScales: 3,
    costGold: 32000,
    lore: 'Đúc từ nanh băng Cự Thú Leviathan Vịnh Cực Quang — đóng băng mặt hồ, làm chậm cá dữ cực mạnh!',
  },
  {
    rodId: 'rod_galaxy',
    worldId: 'starfall_abyss',
    minMasteryPct: 45,
    costSalvage: 26,
    costShells: 160,
    costRelics: 4,
    costCosmicRelics: 2,
    costBossScales: 5,
    costGold: 65000,
    lore: 'TUYỆT PHẨM MYTHIC CHẾ TẠO TỐI THƯỢNG — mang dải ngân hà xoay tròn trên ngọn cần, không phụ thuộc hên xui hộp quà!',
  },
];

/* ==================== 15. ĐẤU TRƯỜNG SĂN THỦY QUÁI (APEX LEVIATHAN BOSSES — FISCH) ==================== */

export interface LeviathanBossDef {
  id: string;
  name: string;
  title: string;
  emoji: string;
  worldId: FishingMapId;
  color: string;
  glow: string;
  maxHp: number;
  speed: number;
  rewardGold: number;
  rewardShells: number;
  rewardGems: number;
  rewardScales: number;
  rewardSalvage: number;
  fishRewardId: string;
  desc: string;
}

export const LEVIATHAN_BOSSES: LeviathanBossDef[] = [
  {
    id: 'boss_golden_whale',
    name: 'Kim Kình Thanh Bình',
    title: 'Thủ Hộ Giả Đáy Hồ Cổ',
    emoji: '🐋',
    worldId: 'lake',
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.55)',
    maxHp: 100,
    speed: 1.0,
    rewardGold: 4200,
    rewardShells: 10,
    rewardGems: 12,
    rewardScales: 1,
    rewardSalvage: 3,
    fishRewardId: 'fish_sp_spring_dragon_carp',
    desc: 'Cự kình vảy vàng ẩn mình dưới vực sâu Hồ Thanh Bình, mỗi cú quẫy đuôi tạo sóng thần ánh kim!',
  },
  {
    id: 'boss_coral_kraken',
    name: 'Hắc Hải Kraken San Hô',
    title: 'Chúa Tể Xác Tàu Đắm',
    emoji: '🐙',
    worldId: 'coral_island',
    color: '#f43f5e',
    glow: 'rgba(244, 63, 94, 0.55)',
    maxHp: 125,
    speed: 1.15,
    rewardGold: 6500,
    rewardShells: 14,
    rewardGems: 18,
    rewardScales: 2,
    rewardSalvage: 4,
    fishRewardId: 'fish_golden_manta',
    desc: 'Bạch tuộc khổng lồ canh giữ kho báu xác tàu hải tặc, tung sóng xung kích đỏ rực cực gắt!',
  },
  {
    id: 'boss_aurora_wyrm',
    name: 'Hàn Long Cực Quang',
    title: 'Thần Thú Băng Tuyết Bắc Hải',
    emoji: '🐉',
    worldId: 'aurora_fjord',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.55)',
    maxHp: 145,
    speed: 1.28,
    rewardGold: 8800,
    rewardShells: 18,
    rewardGems: 24,
    rewardScales: 2,
    rewardSalvage: 5,
    fishRewardId: 'fish_wi_frost_whale',
    desc: 'Rồng băng cổ đại bơi dưới tầng cực quang xanh biếc — thở ra luồng gió lạnh làm căng cứng dây cước!',
  },
  {
    id: 'boss_nebula_leviathan',
    name: 'Tinh Vân Cự Thú Vô Cực',
    title: 'Bá Chủ Vực Sao Rơi',
    emoji: '🌌',
    worldId: 'starfall_abyss',
    color: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.6)',
    maxHp: 170,
    speed: 1.4,
    rewardGold: 13500,
    rewardShells: 26,
    rewardGems: 35,
    rewardScales: 3,
    rewardSalvage: 7,
    fishRewardId: 'fish_su_blazing_overlord',
    desc: 'Thực thể vũ trụ mang tinh vân tím lấp lánh — hạ gục nhận ngay 3 Vảy Thủy Quái & Cổ Vật Vũ Trụ!',
  },
];

export const BOSS_TOKEN_COST = {
  gold: 2800,
  shells: 7,
};

/* ==================== 16. ĐÀN KALIMBA VEN HỒ (PLAYABLE INSTRUMENT — WEBFISHING) ==================== */

export interface KalimbaNoteDef {
  key: string;
  label: string;
  solfege: string;
  freq: number;
  color: string;
}

export const KALIMBA_NOTES: KalimbaNoteDef[] = [
  { key: '1', label: 'C5', solfege: 'Đô', freq: 523.25, color: '#38bdf8' },
  { key: '2', label: 'D5', solfege: 'Rê', freq: 587.33, color: '#34d399' },
  { key: '3', label: 'E5', solfege: 'Mi', freq: 659.25, color: '#a3e635' },
  { key: '4', label: 'G5', solfege: 'Sol', freq: 783.99, color: '#facc15' },
  { key: '5', label: 'A5', solfege: 'La', freq: 880.0, color: '#fb923c' },
  { key: '6', label: 'C6', solfege: 'Đô+', freq: 1046.5, color: '#fb7185' },
  { key: '7', label: 'D6', solfege: 'Rê+', freq: 1174.66, color: '#c084fc' },
  { key: '8', label: 'E6', solfege: 'Mi+', freq: 1318.51, color: '#67e8f9' },
];

export const KALIMBA_SONGS: { id: string; name: string; emoji: string; notes: number[] }[] = [
  { id: 'sunrise', name: 'Bình Minh Hồ Sen', emoji: '🌅', notes: [0, 2, 3, 5, 4, 3, 2, 0] },
  { id: 'lantern', name: 'Đêm Hội Hoa Đăng', emoji: '🏮', notes: [3, 4, 5, 7, 6, 5, 4, 3] },
  { id: 'aurora', name: 'Khúc Hát Cực Quang', emoji: '🌌', notes: [5, 3, 4, 2, 3, 1, 2, 0] },
];
