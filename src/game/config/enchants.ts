import type { AquariumHabitatId, FishingMapId, Reward, RodEnchantId, WeatherTotemId } from '../types';
import type { RodRarity } from './shops';

// =========================================================================
// 🔮 PHÙ PHÉP CẦN CÂU (10 DÒNG NỘI TẠI CẢM HỨNG ROBLOX FISCH)
// =========================================================================

export interface RodEnchantDef {
  id: RodEnchantId;
  name: string;
  emoji: string;
  rarity: RodRarity;
  color: string;
  glow: string;
  /** Trọng số quay bằng Cổ Vật Phù Phép thường */
  weight: number;
  /** Trọng số quay bằng Cổ Vật Vũ Trụ (chỉ roll SR trở lên!) */
  cosmicWeight: number;
  /** <1: cắn câu nhanh hơn */
  biteMult?: number;
  /** cộng thêm độ rộng vùng kéo xanh */
  zoneBonus?: number;
  /** <1: giảm tỉ lệ hụt/đứt dây */
  missMult?: number;
  /** cộng thêm hệ số kích thước cá */
  sizeBonus?: number;
  /** cộng thêm tỉ lệ cá hiếm (vd 0.35 = +35%) */
  rareBonus?: number;
  /** cộng thêm vàng thưởng & bán cá (vd 0.30 = +30%) */
  goldBonus?: number;
  /** cộng thêm XP câu cá (vd 0.30 = +30%) */
  xpBonus?: number;
  /** mở rộng cửa sổ Giật Hoàn Hảo (ms) */
  perfectMsBonus?: number;
  /** nhân tỉ lệ cá Đột Biến (vd 1.9 = ×1.9) */
  mutationMult?: number;
  /** dòng tóm tắt ngắn gọn */
  summary: string;
  desc: string;
}

export const ROD_ENCHANTS: RodEnchantDef[] = [
  {
    id: 'swift',
    name: 'Thần Tốc',
    emoji: '💨',
    rarity: 'R',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.45)',
    weight: 18,
    cosmicWeight: 0,
    biteMult: 0.8,
    summary: '-20% thời gian cá cắn',
    desc: 'Luồng gió nhẹ lướt quanh dây cước giúp cá tiếp cận và đớp mồi nhanh hơn 20%.',
  },
  {
    id: 'resilient',
    name: 'Bền Bỉ',
    emoji: '🛡️',
    rarity: 'R',
    color: '#34d399',
    glow: 'rgba(52, 211, 153, 0.45)',
    weight: 18,
    cosmicWeight: 0,
    zoneBonus: 0.09,
    missMult: 0.65,
    summary: '+28% vùng kéo xanh · giảm 35% đứt dây',
    desc: 'Gia cố sợi cước và độ dẻo thân cần, giữ thăng bằng vững vàng trước cá lớn.',
  },
  {
    id: 'colossal',
    name: 'Khổng Lồ',
    emoji: '📏',
    rarity: 'R',
    color: '#60a5fa',
    glow: 'rgba(96, 165, 250, 0.45)',
    weight: 16,
    cosmicWeight: 0,
    sizeBonus: 0.25,
    summary: '+25% kích thước cá',
    desc: 'Hút các cá thể cỡ To và Khổng Lồ trong vùng nước tới cắn câu.',
  },
  {
    id: 'lucky',
    name: 'Cát Tường',
    emoji: '🍀',
    rarity: 'SR',
    color: '#4ade80',
    glow: 'rgba(74, 222, 128, 0.5)',
    weight: 13,
    cosmicWeight: 26,
    rareBonus: 0.35,
    summary: '+35% may mắn cá hiếm',
    desc: 'Ban phước lành cỏ bốn lá giúp gọi đàn cá hiếm và sử thi quanh phao câu.',
  },
  {
    id: 'gilded',
    name: 'Hoàng Kim',
    emoji: '🪙',
    rarity: 'SR',
    color: '#facc15',
    glow: 'rgba(250, 204, 21, 0.5)',
    weight: 12,
    cosmicWeight: 24,
    goldBonus: 0.3,
    summary: '+30% vàng cá & bán cá',
    desc: 'Lớp ánh kim cổ đại phủ lên lưỡi câu giúp mọi con cá bắt được đều giàu giá trị hơn.',
  },
  {
    id: 'focus',
    name: 'Tinh Anh',
    emoji: '⚡',
    rarity: 'SR',
    color: '#a78bfa',
    glow: 'rgba(167, 139, 250, 0.5)',
    weight: 11,
    cosmicWeight: 22,
    xpBonus: 0.3,
    perfectMsBonus: 160,
    summary: '+30% XP · +160ms Giật Hoàn Hảo',
    desc: 'Tăng cường cảm nhận nhịp phao, nới rộng cửa sổ Giật Hoàn Hảo và thưởng thêm 30% XP.',
  },
  {
    id: 'blessed',
    name: 'Ban Phước',
    emoji: '✨',
    rarity: 'SSR',
    color: '#e879f9',
    glow: 'rgba(232, 121, 249, 0.58)',
    weight: 5.5,
    cosmicWeight: 14,
    mutationMult: 1.9,
    rareBonus: 0.25,
    summary: '×1.9 Đột Biến · +25% hiếm',
    desc: 'Dòng ánh sáng thiêng đánh thức biến thể Ánh Kim, Pha Lê, Nhật Thực và Tinh Vân.',
  },
  {
    id: 'oceanic',
    name: 'Hào Quang Biển',
    emoji: '🌊',
    rarity: 'SSR',
    color: '#22d3ee',
    glow: 'rgba(34, 211, 238, 0.58)',
    weight: 4.5,
    cosmicWeight: 12,
    rareBonus: 0.55,
    sizeBonus: 0.2,
    summary: '+55% cá hiếm · +20% kích thước',
    desc: 'Cộng hưởng dòng hải lưu sâu thẳm gọi về những loài huyền thoại khổng lồ.',
  },
  {
    id: 'frenzied',
    name: 'Cuồng Nộ',
    emoji: '🔥',
    rarity: 'UR',
    color: '#fb923c',
    glow: 'rgba(251, 146, 60, 0.65)',
    weight: 1.5,
    cosmicWeight: 6.5,
    biteMult: 0.65,
    goldBonus: 0.4,
    rareBonus: 0.4,
    summary: '-35% thời gian cắn · +40% vàng & hiếm',
    desc: 'Ngọn lửa nhiệt huyết đốt cháy mặt nước — cá lao tới cắn liên tục với thưởng cực cao.',
  },
  {
    id: 'divine',
    name: 'Thần Thánh',
    emoji: '👑',
    rarity: 'MYTHIC',
    color: '#fde047',
    glow: 'rgba(253, 224, 71, 0.78)',
    weight: 0.5,
    cosmicWeight: 3.5,
    rareBonus: 0.85,
    mutationMult: 2.2,
    sizeBonus: 0.3,
    goldBonus: 0.35,
    biteMult: 0.85,
    summary: '+85% hiếm · ×2.2 Đột Biến · +30% cỡ · +35% vàng',
    desc: 'Bùa chú tối thượng của Ngư Thần cổ đại — hội tụ toàn bộ phúc lành may mắn, đột biến và tài lộc!',
  },
];

export const ROD_ENCHANT_BY_ID: Record<RodEnchantId, RodEnchantDef> = Object.fromEntries(
  ROD_ENCHANTS.map((e) => [e.id, e]),
) as Record<RodEnchantId, RodEnchantDef>;

export const RELIC_PRICES = {
  normal: { gold: 1200, shells: 4, name: 'Cổ Vật Phù Phép', emoji: '🔮' },
  cosmic: { gold: 4500, shells: 12, name: 'Cổ Vật Vũ Trụ', emoji: '🌌' },
} as const;

/** Tỉ lệ % rơi của từng dòng phù phép (0..100) cho bảng Codex */
export function enchantOddsMap(cosmicRelic = false): Record<RodEnchantId, number> {
  const total = ROD_ENCHANTS.reduce((s, e) => s + (cosmicRelic ? e.cosmicWeight : e.weight), 0) || 1;
  const out = {} as Record<RodEnchantId, number>;
  for (const e of ROD_ENCHANTS) {
    const w = cosmicRelic ? e.cosmicWeight : e.weight;
    out[e.id] = Math.round((w / total) * 1000) / 10;
  }
  return out;
}

/** Quay ngẫu nhiên 1 dòng phù phép cần câu (Cổ Vật Vũ Trụ đảm bảo SR+ và tăng mạnh SSR/UR/MYTHIC!) */
export function rollRandomEnchant(excludeId?: RodEnchantId | null, cosmicRelic = false): RodEnchantId {
  let pool = ROD_ENCHANTS.filter((e) => (cosmicRelic ? e.cosmicWeight > 0 : e.weight > 0));
  if (excludeId && pool.length > 1) {
    const filtered = pool.filter((e) => e.id !== excludeId);
    if (filtered.length > 0) pool = filtered;
  }
  const total = pool.reduce((s, e) => s + (cosmicRelic ? e.cosmicWeight : e.weight), 0);
  let r = Math.random() * total;
  for (const e of pool) {
    r -= cosmicRelic ? e.cosmicWeight : e.weight;
    if (r <= 0) return e.id;
  }
  return pool[pool.length - 1]?.id ?? 'lucky';
}

// =========================================================================
// 🗿 VẬT TỔ THỜI TIẾT (4 WEATHER TOTEMS — HIỆU LỰC 10 PHÚT)
// =========================================================================

export const WEATHER_TOTEM_DURATION_MS = 10 * 60_000;

export interface WeatherTotemDef {
  id: WeatherTotemId;
  name: string;
  shortName: string;
  emoji: string;
  color: string;
  glow: string;
  priceGold: number;
  priceShells: number;
  durationMs: number;
  forceRain?: boolean;
  forceNight?: boolean;
  biteMult?: number;
  goldBonus?: number;
  rareBonus?: number;
  mutationMult?: number;
  nebulaMult?: number;
  summary: string;
  desc: string;
}

export const WEATHER_TOTEMS: WeatherTotemDef[] = [
  {
    id: 'totem_sun',
    name: 'Vật Tổ Nhật Quang',
    shortName: 'Nhật Quang',
    emoji: '☀️',
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.45)',
    priceGold: 900,
    priceShells: 3,
    durationMs: WEATHER_TOTEM_DURATION_MS,
    biteMult: 0.75,
    goldBonus: 0.15,
    summary: '-25% thời gian cắn · +15% Vàng',
    desc: 'Gọi nắng vàng rực rỡ chan hòa mặt hồ trong 10 phút, cá cắn nhanh và thưởng thêm 15% Vàng.',
  },
  {
    id: 'totem_rain',
    name: 'Vật Tổ Mưa Rào',
    shortName: 'Mưa Rào',
    emoji: '🌧️',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.45)',
    priceGold: 1200,
    priceShells: 4,
    durationMs: WEATHER_TOTEM_DURATION_MS,
    forceRain: true,
    rareBonus: 0.25,
    summary: 'Mở toàn bộ cá Mưa · +25% Hiếm',
    desc: 'Triệu hồi cơn mưa rào mát lành đánh thức mọi loài cá chỉ xuất hiện khi trời mưa.',
  },
  {
    id: 'totem_star',
    name: 'Vật Tổ Đêm Sao',
    shortName: 'Đêm Sao',
    emoji: '🌌',
    color: '#818cf8',
    glow: 'rgba(129, 140, 248, 0.5)',
    priceGold: 1500,
    priceShells: 5,
    durationMs: WEATHER_TOTEM_DURATION_MS,
    forceNight: true,
    nebulaMult: 1.6,
    summary: 'Mở toàn bộ cá Đêm · ×1.6 Tinh Vân',
    desc: 'Phủ bầu trời đêm đầy sao lên mặt nước, gọi toàn bộ loài cá Đêm và tăng mạnh Đột biến Tinh Vân.',
  },
  {
    id: 'totem_mutation',
    name: 'Vật Tổ Bão Đột Biến',
    shortName: 'Bão Đột Biến',
    emoji: '✨',
    color: '#e879f9',
    glow: 'rgba(232, 121, 249, 0.58)',
    priceGold: 2500,
    priceShells: 8,
    durationMs: WEATHER_TOTEM_DURATION_MS,
    mutationMult: 2.2,
    rareBonus: 0.3,
    summary: '×2.2 Đột Biến toàn bản đồ · +30% Hiếm',
    desc: 'Bão hào quang cực quang lan tỏa khắp bản đồ — nhân 2.2 tỉ lệ Đột Biến và +30% cá hiếm!',
  },
];

export const WEATHER_TOTEM_BY_ID: Record<WeatherTotemId, WeatherTotemDef> = Object.fromEntries(
  WEATHER_TOTEMS.map((t) => [t.id, t]),
) as Record<WeatherTotemId, WeatherTotemDef>;

// =========================================================================
// 🦀 LỒNG BẮT CUA THỤ ĐỘNG (3 CẤP LỒNG — CẢM HỨNG DREDGE)
// =========================================================================

export interface CrabTrapTierDef {
  tier: 1 | 2 | 3;
  id: 'trap_bamboo' | 'trap_steel' | 'trap_crystal';
  name: string;
  emoji: string;
  durationMs: number;
  maxSlots: number;
  upgradeGold: number;
  shellMult: number;
  relicChance: number;
  accent: string;
  desc: string;
}

export const CRAB_TRAP_TIERS: CrabTrapTierDef[] = [
  {
    tier: 1,
    id: 'trap_bamboo',
    name: 'Lồng Tre Đồng Quê',
    emoji: '🧺',
    durationMs: 8 * 60_000,
    maxSlots: 2,
    upgradeGold: 0,
    shellMult: 1,
    relicChance: 0.08,
    accent: '#34d399',
    desc: 'Lồng tre đan thủ công miễn phí khởi đầu — thả tối đa 2 lồng, thu hoạch sau 8 phút.',
  },
  {
    tier: 2,
    id: 'trap_steel',
    name: 'Lồng Sắt Biển Sâu',
    emoji: '🦀',
    durationMs: 6 * 60_000,
    maxSlots: 3,
    upgradeGold: 2500,
    shellMult: 2,
    relicChance: 0.18,
    accent: '#38bdf8',
    desc: 'Khung thép không gỉ chịu áp lực cao — thả tối đa 3 lồng (6 phút), ×2 tỉ lệ Sò Biển & Tôm Hùm.',
  },
  {
    tier: 3,
    id: 'trap_crystal',
    name: 'Lồng Pha Lê Đại Dương',
    emoji: '💎',
    durationMs: 5 * 60_000,
    maxSlots: 4,
    upgradeGold: 8000,
    shellMult: 2.8,
    relicChance: 0.38,
    accent: '#c084fc',
    desc: 'Lồng pha lê phát quang thu hút sinh vật biển quý — thả 4 lồng (5 phút), tỉ lệ rơi 🔮 Cổ Vật Phù Phép cao!',
  },
];

export const CRAB_TRAP_TIER_BY_NUM: Record<number, CrabTrapTierDef> = Object.fromEntries(
  CRAB_TRAP_TIERS.map((t) => [t.tier, t]),
);

export interface CrabLootDef {
  id: string;
  name: string;
  emoji: string;
  kind: 'gold_catch' | 'shells' | 'relic' | 'bait';
  weight: number;
  minTier?: number;
  gold?: number;
  shells?: [number, number];
  baitId?: string;
  baitQty?: [number, number];
}

export const CRAB_LOOT_TABLE: CrabLootDef[] = [
  { id: 'crab_flower', name: 'Ghẹ Xanh Biển Sạch', emoji: '🦀', kind: 'gold_catch', weight: 28, gold: 240 },
  { id: 'nautilus_shell', name: 'Ốc Xà Cừ Ánh Ngọc', emoji: '🐚', kind: 'gold_catch', weight: 24, gold: 310 },
  { id: 'lobster_alaska', name: 'Tôm Hùm Alaska', emoji: '🦞', kind: 'gold_catch', weight: 18, gold: 460 },
  { id: 'crab_king', name: 'Cua Hoàng Đế Đỏ', emoji: '👑', kind: 'gold_catch', weight: 12, gold: 780 },
  { id: 'deep_pearl', name: 'Ngọc Trai Biển Sâu', emoji: '🦪', kind: 'gold_catch', weight: 8, minTier: 2, gold: 1150 },
  { id: 'crab_shells', name: 'Sò Biển Tinh Tuyển', emoji: '🐚', kind: 'shells', weight: 22, shells: [1, 3] },
  { id: 'crab_bait_shrimp', name: 'Mồi Tôm Bạc Tươi', emoji: '🦐', kind: 'bait', weight: 16, baitId: 'bait_shrimp', baitQty: [3, 5] },
  { id: 'crab_bait_squid', name: 'Mồi Mực Tươi Biển Sâu', emoji: '🦑', kind: 'bait', weight: 10, minTier: 2, baitId: 'bait_squid', baitQty: [2, 4] },
  { id: 'crab_enchant_relic', name: 'Cổ Vật Phù Phép', emoji: '🔮', kind: 'relic', weight: 8 },
];

// =========================================================================
// 🏛️ BẢO TÀNG THỦY CUNG SỐNG 5 KHU BỂ (30 CÁ · DANH VỌNG & VÉ THAM QUAN)
// =========================================================================

export const MAX_TANK_FISH = 6;
export const MAX_MUSEUM_FISH = 30;

export interface AquariumHabitatDef {
  id: AquariumHabitatId;
  name: string;
  shortName: string;
  emoji: string;
  maps: FishingMapId[];
  zoneRange: [number, number];
  accent: string;
  accentSecondary: string;
  bgGradient: string;
  desc: string;
}

export const AQUARIUM_HABITATS: AquariumHabitatDef[] = [
  {
    id: 'lake_tank',
    name: 'Hồ Thanh Bình',
    shortName: 'Thanh Bình',
    emoji: '🏞️',
    maps: ['lake'],
    zoneRange: [1, 6],
    accent: '#34d399',
    accentSecondary: '#38bdf8',
    bgGradient: 'linear-gradient(180deg, #064e3b 0%, #0e7490 48%, #0c4a6e 100%)',
    desc: 'Làn nước ngọt trong vắt, ánh nắng ban mai xuyên qua tán sen và đá cuội ven hồ (V1–V6).',
  },
  {
    id: 'coral_tank',
    name: 'Rạn San Hô',
    shortName: 'San Hô',
    emoji: '🪸',
    maps: ['coral_island'],
    zoneRange: [7, 10],
    accent: '#2dd4bf',
    accentSecondary: '#fb923c',
    bgGradient: 'linear-gradient(180deg, #115e59 0%, #0d9488 45%, #164e63 100%)',
    desc: 'Bể biển nhiệt đới xanh ngọc lấp lánh rạn san hô ngũ sắc và bọt khí ấm áp (V7–V10).',
  },
  {
    id: 'lantern_tank',
    name: 'Đêm Hoa Đăng',
    shortName: 'Hoa Đăng',
    emoji: '🏮',
    maps: ['lantern_town'],
    zoneRange: [11, 14],
    accent: '#fbbf24',
    accentSecondary: '#f43f5e',
    bgGradient: 'linear-gradient(180deg, #3b0764 0%, #7c2d12 52%, #1e1b4b 100%)',
    desc: 'Không gian cổ trấn trầm ấm soi bóng ánh hoa đăng vàng son và rừng trúc ngọc (V11–V14).',
  },
  {
    id: 'aurora_tank',
    name: 'Vịnh Cực Quang',
    shortName: 'Cực Quang',
    emoji: '🌌',
    maps: ['aurora_fjord'],
    zoneRange: [15, 18],
    accent: '#38bdf8',
    accentSecondary: '#34d399',
    bgGradient: 'linear-gradient(180deg, #020617 0%, #0f172a 40%, #134e4a 100%)',
    desc: 'Bể băng pha lê phản chiếu dải Bắc Cực Quang lục bảo — tím lam huyền ảo (V15–V18).',
  },
  {
    id: 'cosmic_tank',
    name: 'Hoàng Hôn & Tinh Vân',
    shortName: 'Tinh Vân',
    emoji: '🌠',
    maps: ['sunset_mirage', 'starfall_abyss'],
    zoneRange: [19, 22],
    accent: '#c084fc',
    accentSecondary: '#fb923c',
    bgGradient: 'linear-gradient(180deg, #1e1b4b 0%, #6d28d9 48%, #9a3412 100%)',
    desc: 'Khu triển lãm đặc biệt trưng bày kỳ quan của Đảo Ảo Ảnh Hoàng Hôn & Đầm Sao Băng (V19–V22).',
  },
];

export const AQUARIUM_HABITAT_BY_ID: Record<AquariumHabitatId, AquariumHabitatDef> = Object.fromEntries(
  AQUARIUM_HABITATS.map((h) => [h.id, h]),
) as Record<AquariumHabitatId, AquariumHabitatDef>;

export interface AquariumMilestoneDef {
  id: string;
  label: string;
  emoji: string;
  reqFish?: number;
  reqPrestige?: number;
  reward: Reward;
  relics?: number;
  cosmicRelics?: number;
  desc: string;
}

export const AQUARIUM_MILESTONES: AquariumMilestoneDef[] = [
  {
    id: 'aq_m1',
    label: 'Khai Trương Thủy Cung',
    emoji: '🐠',
    reqFish: 3,
    reward: { gold: 1000, gems: 5, shells: 1 },
    relics: 1,
    desc: 'Trưng bày ít nhất 3 cá trong Bảo Tàng Thủy Cung',
  },
  {
    id: 'aq_m2',
    label: 'Bộ Sưu Tập Sống Động',
    emoji: '🪸',
    reqFish: 8,
    reward: { gold: 2800, gems: 12, shells: 3 },
    relics: 1,
    desc: 'Trưng bày ít nhất 8 cá trong Bảo Tàng Thủy Cung',
  },
  {
    id: 'aq_m3',
    label: 'Thủy Cung Danh Tiếng',
    emoji: '🌟',
    reqPrestige: 600,
    reward: { gold: 6000, gems: 20, shells: 5 },
    relics: 2,
    desc: 'Đạt 600 điểm Danh Vọng Thủy Cung',
  },
  {
    id: 'aq_m4',
    label: 'Kỳ Quan Hải Dương',
    emoji: '💎',
    reqPrestige: 2000,
    reward: { gold: 15000, gems: 40, shells: 10 },
    cosmicRelics: 1,
    desc: 'Đạt 2.000 điểm Danh Vọng Thủy Cung',
  },
  {
    id: 'aq_m5',
    label: 'Hoàng Gia Thủy Cung',
    emoji: '👑',
    reqPrestige: 5000,
    reward: { gold: 40000, gems: 80, shells: 20 },
    cosmicRelics: 2,
    desc: 'Đạt 5.000 điểm Danh Vọng Thủy Cung',
  },
];

// =========================================================================
// 😄 EMOTE & CHAT NHANH CỘNG ĐỒNG (CẢM HỨNG WEBFISHING)
// =========================================================================

export interface EmoteDef {
  id: string;
  emoji: string;
  label: string;
}

export const EMOTE_LIST: EmoteDef[] = [
  { id: 'wave', emoji: '👋', label: 'Vẫy chào' },
  { id: 'fish', emoji: '🎣', label: 'Thả câu!' },
  { id: 'fire', emoji: '🔥', label: 'Đang chuỗi!' },
  { id: 'sparkle', emoji: '✨', label: 'Trúng lớn!' },
  { id: 'party', emoji: '🎉', label: 'Ăn mừng' },
  { id: 'heart', emoji: '❤️', label: 'Thả tim' },
  { id: 'coffee', emoji: '☕', label: 'Thư giãn' },
  { id: 'wow', emoji: '😱', label: 'Cá khủng!' },
];

export const QUICK_CHAT_PHRASES: string[] = [
  'Chúc cả hồ câu trúng Mythic!',
  'Điểm này cá cắn đều quá!',
  'Ai ngồi Lửa Trại chung không?',
  'Vừa nổ Đột Biến rồi!!',
  'Lên thuyền săn rương nào!',
  'Chụp tấm kỷ niệm nhé!',
];
