import type {
  FishingMapId,
  Reward,
  RoomBlessingKind,
  TimedMapId,
  WeatherTotemId,
} from '../types';
import type { RodRarity } from './shops';
import { nextMidnight } from '../utils';

// ============================================================================
// 📅 HỆ THỐNG SỰ KIỆN 1 NGÀY — CHU KỲ 7 NGÀY 7 LỄ HỘI ĐỘC BẢN (00:00 → 23:59)
// Mỗi ngày chỉ diễn ra DUY NHẤT 1 sự kiện riêng biệt:
//   - Hình thức chơi (Minigame / Cơ chế) hoàn toàn khác nhau từng ngày
//   - Sản phẩm / Phần thưởng độc trưng hoàn toàn khác nhau từng ngày
//   - Buff toàn thế giới 1 ngày riêng biệt + 3 Nhiệm Vụ Kiếm Lượt Free + 4 Mốc Quà + Quầy Đổi Xu Ngày
//   - Đúng 00:00 tự động kết thúc ngày cũ & khai mở lễ hội ngày mới!
// ============================================================================

export type DailyEventId =
  | 'day1_monday_wheel'
  | 'day2_tuesday_pearl'
  | 'day3_wednesday_pirate_flip'
  | 'day4_thursday_forge_hammer'
  | 'day5_friday_lantern_catch'
  | 'day6_saturday_ocean_dice'
  | 'day7_sunday_royal_vault';

export type DailyEventMechanicKind =
  | 'fortune_wheel'   // Ngày 1 (T2): Vòng Quay Khai Tuần 8 ô săn Cần Câu
  | 'pearl_dive'      // Ngày 2 (T3): Lặn Sò Ngọc Trai 5 tầng Push-Your-Luck săn Phao Câu & Sò
  | 'pirate_flip'     // Ngày 3 (T4): Lật Thẻ Hải Tặc 3×3 (có Ấn Nhân Đôi ×2!) săn Máy Câu & Kho Báu
  | 'forge_hammer'    // Ngày 4 (T5): Lò Rèn Long Viêm — Canh Nhịp Đập Búa tôi 4 tầng Phôi săn Cổ Vật & Vật Liệu Rèn
  | 'lantern_catch'   // Ngày 5 (T6): Đêm Hội Hoa Đăng — Minigame Hái Lộc 20 giây săn Thời Trang, Cánh & Đèn Trời
  | 'ocean_dice'      // Ngày 6 (T7): Hải Trình Xúc Xắc 12 Ô vòng quanh 6 thế giới săn Thú Cưng & Vật Tổ
  | 'royal_vault';    // Ngày 7 (CN): Hầm Kho Báu Hoàng Gia Pick-1-of-3 thuần ngẫu nhiên săn Siêu Quà Chủ Nhật

export type DailyEventMissionTrackKind =
  | 'fish'
  | 'rare_fish'
  | 'perfect'
  | 'sell_gold'
  | 'upgrade'
  | 'mutation'
  | 'boss_hit'
  | 'duel_play'
  | 'salvage'
  | 'event_play';

export interface DailyEventRewardBundle extends Reward {
  totemId?: WeatherTotemId;
  totemQty?: number;
  warpMapId?: TimedMapId;
  blessingKind?: RoomBlessingKind;
  blessingQty?: number;
}

export interface DailyEventShowcaseItem {
  id: string;
  name: string;
  shortLabel: string;
  rarity: RodRarity;
  kind: 'rod' | 'reel' | 'bobber' | 'cosmetic' | 'bait' | 'totem' | 'material' | 'special';
  refId?: string;
  emoji: string;
  tag: string;
}

export interface DailyEventWorldBuff {
  /** Rút gọn hiển thị trên HUD & Banner */
  badge: string;
  /** Mô tả đầy đủ hiệu ứng trong 24h */
  summary: string;
  /** <1: cá cắn nhanh hơn */
  biteMult?: number;
  /** +XP câu cá (vd 0.15 = +15%) */
  xpBonus?: number;
  /** +Tỉ lệ cá hiếm toàn bản đồ (vd 0.2 = +20%) */
  rareBonus?: number;
  /** Map được tăng thêm tỉ lệ cá hiếm riêng */
  featuredMapId?: FishingMapId;
  /** +Tỉ lệ cá hiếm riêng tại featuredMapId */
  featuredMapRareBonus?: number;
  /** +Giá bán cá (vd 0.18 = +18%) */
  sellBonus?: number;
  /** Nhân tỉ lệ cá đột biến (vd 1.25 = +25%) */
  mutationMult?: number;
  /** +Tỉ lệ rớt vật liệu rèn khi câu (vd 0.2 = +20%) */
  materialDropBonus?: number;
  /** +% tỉ lệ thành công Cải Tiến Cần (vd 15 = +15%) */
  upgradeSuccessBonusPct?: number;
  /** <1: giảm hao mòn độ bền Cần/Máy/Phao (vd 0.75 = -25% hao mòn) */
  durabilityWearMult?: number;
  /** +Sát thương Thủy Quái Đại Dương (vd 0.2 = +20%) */
  bossDmgBonus?: number;
  /** +Điểm & Xu Vé Sự Kiện (vd 0.2 = +20%) */
  eventProgressBonus?: number;
  /** Nhân Mảnh Trục Vớt nhận được (vd 1.5 = ×1.5) */
  salvageMult?: number;
}

export interface DailyEventMissionDef {
  id: string;
  title: string;
  hint: string;
  icon: string;
  track: DailyEventMissionTrackKind;
  target: number;
  /** Số lượt chơi miễn phí tặng thêm cho sự kiện hôm nay */
  freePlays: number;
  scoreBonus: number;
  reward: DailyEventRewardBundle;
}

export interface DailyEventMilestoneDef {
  index: number; // 0..3
  scoreReq: number;
  label: string;
  name: string;
  emoji: string;
  rarity: RodRarity;
  rewardText: string;
  visualKind: DailyEventShowcaseItem['kind'];
  visualRefId?: string;
  reward: DailyEventRewardBundle;
}

export interface DailyEventFlashOffer {
  id: string;
  name: string;
  emoji: string;
  rarity: RodRarity;
  costTokens: number;
  maxBuys: number;
  shortDesc: string;
  visualKind: DailyEventShowcaseItem['kind'];
  visualRefId?: string;
  reward: DailyEventRewardBundle;
}

export interface DailyEventWheelSlice {
  id: string;
  label: string;
  shortName: string;
  emoji: string;
  rarity: RodRarity;
  color: string;
  weight: number;
  score: number;
  reward?: DailyEventRewardBundle;
  rodPool?: readonly string[];
  jackpot?: boolean;
}

export interface DailyEventDiceTile {
  index: number; // 0..11
  name: string;
  shortName: string;
  emoji: string;
  accent: string;
  kind: 'start' | 'reward' | 'pet_egg' | 'totem' | 'boost' | 'double_tokens' | 'warp';
  boostSteps?: number;
  score: number;
  reward: DailyEventRewardBundle;
}

export interface DailyEventDef {
  /** 0 = Thứ 2 (Ngày 1) ... 6 = Chủ Nhật (Ngày 7) */
  dayIndex: number;
  dayNumber: number; // 1..7
  weekdayLabel: string; // 'Thứ 2' .. 'Chủ Nhật'
  weekdayShort: string; // 'T2' .. 'CN'
  id: DailyEventId;
  mechanic: DailyEventMechanicKind;
  mechanicLabel: string;
  mechanicHowTo: string;
  title: string;
  shortTitle: string;
  subtitle: string;
  emoji: string;
  accent: string;
  accentSecondary: string;
  bannerGradient: string;
  /** Chủ đề nhóm sản phẩm nổi bật của ngày hôm đó */
  productFocusLabel: string;
  /** Số lượt miễn phí khởi điểm mỗi ngày khi vào game */
  starterFreePlays: number;
  /** Giới hạn lượt chơi mua thêm bằng Xu/KC trong 1 ngày (chống lạm phát) */
  maxExtraPlaysPerDay: number;
  /** Phí cho mỗi lượt chơi thêm (sau khi dùng hết lượt miễn phí) */
  extraPlayCostTokens: number;
  extraPlayCostGems: number;
  /** Đơn vị điểm tích lũy trong ngày */
  scoreUnit: string;
  scoreEmoji: string;
  buff: DailyEventWorldBuff;
  showcase: DailyEventShowcaseItem[];
  missions: [DailyEventMissionDef, DailyEventMissionDef, DailyEventMissionDef];
  milestones: [DailyEventMilestoneDef, DailyEventMilestoneDef, DailyEventMilestoneDef, DailyEventMilestoneDef];
  flashShop: [DailyEventFlashOffer, DailyEventFlashOffer, DailyEventFlashOffer, DailyEventFlashOffer];
}

// ============================================================================
// 🎡 DỮ LIỆU CHUYÊN BIỆT CHO CÁC THỨC SỰ KIỆN TỪNG NGÀY
// ============================================================================

/** Ngày 1 (Thứ 2): 8 ô Vòng Quay Khai Tuần chuyên săn Cần Câu & Vật Liệu Cần */
export const DAY1_WHEEL_SLICES: DailyEventWheelSlice[] = [
  {
    id: 'd1_gold_oil',
    label: '1.200🪙 · Dầu Thủy Lực ×2',
    shortName: 'Vàng & Dầu',
    emoji: '⚙️',
    rarity: 'N',
    color: '#0ea5e9',
    weight: 24,
    score: 25,
    reward: { gold: 1200, rodMaterials: { fuel_gear_oil: 2 } },
  },
  {
    id: 'd1_carbon',
    label: 'Sợi Carbon ×3 · Sáp ×2',
    shortName: 'Sợi Carbon',
    emoji: '🧵',
    rarity: 'R',
    color: '#38bdf8',
    weight: 22,
    score: 30,
    reward: { rodMaterials: { mat_carbon_fiber: 3, mat_wax: 2 }, eventTokens: 8 },
  },
  {
    id: 'd1_shrimp',
    label: 'Mồi Tôm ×8 · 800🪙',
    shortName: 'Mồi Tôm ×8',
    emoji: '🦐',
    rarity: 'R',
    color: '#14b8a6',
    weight: 18,
    score: 30,
    reward: { items: { bait_shrimp: 8 }, gold: 800 },
  },
  {
    id: 'd1_titan',
    label: 'Khoen Titan ×2 · 10💎',
    shortName: 'Khoen Titan',
    emoji: '💍',
    rarity: 'SR',
    color: '#8b5cf6',
    weight: 14,
    score: 40,
    reward: { rodMaterials: { mat_titanium_ring: 2 }, gems: 10 },
  },
  {
    id: 'd1_repair',
    label: 'Keo Sửa Bền ×1 · 🐚3',
    shortName: 'Keo Sửa Bền',
    emoji: '🧰',
    rarity: 'SR',
    color: '#10b981',
    weight: 11,
    score: 45,
    reward: { rodMaterials: { mat_repair_kit: 1 }, shells: 3 },
  },
  {
    id: 'd1_rod_r',
    label: 'Cần Hiếm [R] Tuyển Chọn',
    shortName: 'Cần R (6%)',
    emoji: '🎣',
    rarity: 'R',
    color: '#2563eb',
    weight: 6,
    score: 65,
    rodPool: ['rod_coral', 'rod_amber', 'rod_abyss_stone'],
  },
  {
    id: 'd1_rod_sr',
    label: 'Cần Cực Quang [SR]',
    shortName: 'Cần SR (3.5%)',
    emoji: '🌌',
    rarity: 'SR',
    color: '#a855f7',
    weight: 3.5,
    score: 90,
    rodPool: ['rod_aurora', 'rod_crystal', 'rod_amethyst'],
  },
  {
    id: 'd1_rod_ssr',
    label: '🏆 CẦN BÍCH NGỌC [SSR]',
    shortName: 'Cần SSR (1.5%)',
    emoji: '💚',
    rarity: 'SSR',
    color: '#f59e0b',
    weight: 1.5,
    score: 140,
    rodPool: ['rod_jade'],
    jackpot: true,
  },
];

/** Ngày 2 (Thứ 3): 5 tầng Lặn Sò Ngọc Trai Push-Your-Luck */
export const DAY2_PEARL_FLOORS = [
  { floor: 1, depthM: 12, label: 'Rạn Cạn', mult: 1.0, basePearls: 20, baseGold: 600, baseShells: 1, crabCount: 1, shellCount: 4 },
  { floor: 2, depthM: 28, label: 'Vòm San Hô', mult: 1.5, basePearls: 35, baseGold: 1000, baseShells: 2, crabCount: 1, shellCount: 4 },
  { floor: 3, depthM: 50, label: 'Động Xà Cừ', mult: 2.2, basePearls: 55, baseGold: 1600, baseShells: 3, crabCount: 1, shellCount: 4 },
  { floor: 4, depthM: 82, label: 'Đền Ngọc Trai', mult: 3.2, basePearls: 85, baseGold: 2400, baseShells: 5, crabCount: 1, shellCount: 4 },
  { floor: 5, depthM: 120, label: 'Hoàng Cung Nữ Vương', mult: 5.0, basePearls: 135, baseGold: 3800, baseShells: 8, crabCount: 1, shellCount: 4 },
] as const;

/** Ngày 3 (Thứ 4): 7 ô thường + 1 Ấn Nhân Đôi ×2 + 1 Rương Thuyền Trưởng trên bàn 3×3 */
export const DAY3_PIRATE_FILLERS: {
  id: string;
  label: string;
  emoji: string;
  rarity: RodRarity;
  score: number;
  reward: DailyEventRewardBundle;
}[] = [
  { id: 'p3_gold', label: '1.600 Vàng Hải Tặc', emoji: '🪙', rarity: 'N', score: 25, reward: { gold: 1600 } },
  { id: 'p3_parts', label: 'Mảnh Trục Vớt ×3', emoji: '⚙️', rarity: 'R', score: 30, reward: { salvageParts: 3, gold: 600 } },
  { id: 'p3_lure', label: 'Cá Giả Bạc ×3', emoji: '🐟', rarity: 'R', score: 32, reward: { items: { bait_lure_silver: 3 } } },
  { id: 'p3_shells', label: 'Sò Biển ×4 · 8💎', emoji: '🐚', rarity: 'R', score: 35, reward: { shells: 4, gems: 8 } },
  { id: 'p3_gems', label: '18 Kim Cương · 10🎫', emoji: '💎', rarity: 'SR', score: 40, reward: { gems: 18, eventTokens: 10 } },
  { id: 'p3_reel_r', label: 'Máy Spinning [R]', emoji: '⚙️', rarity: 'R', score: 55, reward: { reel: 'reel_sport', gold: 500 } },
  { id: 'p3_relic', label: 'Cổ Vật ×1 · 2⚙️', emoji: '🔮', rarity: 'SR', score: 45, reward: { enchantRelics: 1, salvageParts: 2 } },
];

/** Ngày 4 (Thứ 5): 4 Tầng Phôi Lò Rèn Long Viêm */
export const DAY4_FORGE_TIERS = [
  {
    tier: 0,
    name: 'Phôi Đồng Luyện Hỏa',
    emoji: '🥉',
    maxHp: 100,
    color: '#fb923c',
    scoreBonus: 35,
    rewardText: 'Sợi Carbon ×3 · Dầu Thủy Lực ×2 · 1.000🪙',
    reward: { gold: 1000, rodMaterials: { mat_carbon_fiber: 3, fuel_gear_oil: 2 } } as DailyEventRewardBundle,
  },
  {
    tier: 1,
    name: 'Phôi Bạc Tinh Luyện',
    emoji: '🥈',
    maxHp: 130,
    color: '#38bdf8',
    scoreBonus: 55,
    rewardText: 'Khoen Titan ×2 · Hỏa Long Viêm ×2 · 🔮 Cổ Vật ×1',
    reward: { enchantRelics: 1, rodMaterials: { mat_titanium_ring: 2, fuel_dragon_fire: 2 } } as DailyEventRewardBundle,
  },
  {
    tier: 2,
    name: 'Phôi Hoàng Kim Bất Hoại',
    emoji: '🥇',
    maxHp: 160,
    color: '#facc15',
    scoreBonus: 85,
    rewardText: 'Vảy Giao Long ×1 · Bùa Chúc Phúc ×1 · 🧪 Tinh Dầu Bền ×1',
    reward: { rodMaterials: { mat_dragon_scale: 1, mat_protect_charm: 1, mat_temper_oil: 1 }, gems: 15 } as DailyEventRewardBundle,
  },
  {
    tier: 3,
    name: 'Phôi Long Thần Vĩnh Cửu',
    emoji: '🐉',
    maxHp: 200,
    color: '#f43f5e',
    scoreBonus: 130,
    rewardText: '💠 Tinh Thể Sao ×1 · 🌌 Cổ Vật Vũ Trụ ×1 · 💎 Huyết Tinh ×1',
    reward: { cosmicRelics: 1, rodMaterials: { mat_star_crystal: 1, mat_aegis_elixir: 1 }, gems: 28 } as DailyEventRewardBundle,
  },
] as const;

/** Ngày 6 (Thứ 7): 12 Ô Hải Trình Xúc Xắc quanh 6 Thế Giới */
export const DAY6_OCEAN_DICE_TILES: DailyEventDiceTile[] = [
  {
    index: 0,
    name: 'Bến Khởi Hành Thanh Bình',
    shortName: 'Bến Vịnh',
    emoji: '⛵',
    accent: '#34d399',
    kind: 'start',
    score: 30,
    reward: { gold: 1200, eventTokens: 12 },
  },
  {
    index: 1,
    name: 'Đầm Sen Mồi Tươi',
    shortName: 'Mồi Tôm',
    emoji: '🦐',
    accent: '#fb923c',
    kind: 'reward',
    score: 22,
    reward: { items: { bait_shrimp: 6 }, gold: 600 },
  },
  {
    index: 2,
    name: 'Ổ Trứng Thú Cưng',
    shortName: 'Trứng Pet',
    emoji: '🥚',
    accent: '#f472b6',
    kind: 'pet_egg',
    score: 40,
    reward: { gems: 12, shells: 2, gold: 800 },
  },
  {
    index: 3,
    name: 'Hải Lưu Tăng Tốc (+2 Ô)',
    shortName: 'Tăng Tốc +2',
    emoji: '🌊',
    accent: '#38bdf8',
    kind: 'boost',
    boostSteps: 2,
    score: 25,
    reward: { gold: 900, chumBuckets: 1 },
  },
  {
    index: 4,
    name: 'Rạn San Hô Sò Biển',
    shortName: 'Sò Biển',
    emoji: '🐚',
    accent: '#2dd4bf',
    kind: 'reward',
    score: 28,
    reward: { shells: 4, gold: 900 },
  },
  {
    index: 5,
    name: 'Đền Cổ Vật Phù Phép',
    shortName: 'Cổ Vật ×2',
    emoji: '🔮',
    accent: '#60a5fa',
    kind: 'reward',
    score: 42,
    reward: { enchantRelics: 2, gold: 600 },
  },
  {
    index: 6,
    name: 'Cổ Trấn Xô Thính',
    shortName: 'Xô Thính',
    emoji: '🫧',
    accent: '#fbbf24',
    kind: 'reward',
    score: 30,
    reward: { chumBuckets: 2, eventTokens: 10 },
  },
  {
    index: 7,
    name: 'Đảo Bí Ẩn ×2 Xu',
    shortName: 'Kho Xu ×2',
    emoji: '🎫',
    accent: '#eab308',
    kind: 'double_tokens',
    score: 38,
    reward: { eventTokens: 28, gems: 10 },
  },
  {
    index: 8,
    name: 'Cổng Hoàng Hôn',
    shortName: 'Vé Hoàng Hôn',
    emoji: '🌅',
    accent: '#f97316',
    kind: 'warp',
    score: 45,
    reward: { warpMapId: 'sunset_mirage', gems: 12 },
  },
  {
    index: 9,
    name: 'Vịnh Tuyết Cánh Cụt',
    shortName: 'Vịnh Tuyết',
    emoji: '🐧',
    accent: '#67e8f9',
    kind: 'pet_egg',
    score: 44,
    reward: { gems: 15, shells: 3 },
  },
  {
    index: 10,
    name: 'Đài Sao Băng',
    shortName: 'Cổ Vật ×2',
    emoji: '🌌',
    accent: '#a78bfa',
    kind: 'reward',
    score: 48,
    reward: { enchantRelics: 2, shells: 3 },
  },
  {
    index: 11,
    name: 'Kho Báu Cực Quang',
    shortName: 'Vũ Trụ',
    emoji: '✨',
    accent: '#e879f9',
    kind: 'reward',
    score: 55,
    reward: { cosmicRelics: 1, gems: 20, eventTokens: 15 },
  },
];

// ============================================================================
// 🗓️ 7 SỰ KIỆN ĐỘC BẢN CHO 7 NGÀY TRONG TUẦN (THỨ 2 → CHỦ NHẬT)
// ============================================================================

export const DAILY_EVENTS_7: DailyEventDef[] = [
  // ==========================================================================
  // NGÀY 1 (THỨ 2): 🎡 VÒNG QUAY KHAI TUẦN — SĂN CẦN CÂU TUYỂN CHỌN
  // ==========================================================================
  {
    dayIndex: 0,
    dayNumber: 1,
    weekdayLabel: 'Thứ 2',
    weekdayShort: 'T2',
    id: 'day1_monday_wheel',
    mechanic: 'fortune_wheel',
    mechanicLabel: '🎡 Vòng Quay Khai Tuần (8 Ô)',
    mechanicHowTo:
      'Quay bánh xe 8 ô khởi động tuần mới để săn Cần Câu [R/SR/SSR] & vật liệu nâng cần. Câu cá trong ngày để nhận thêm lượt quay miễn phí!',
    title: 'Vòng Quay Khai Tuần Hoàng Kim',
    shortTitle: 'Vòng Quay Khai Tuần',
    subtitle: 'Khởi đầu tuần mới bùng nổ — Săn Cần Bích Ngọc [SSR], Cần Cực Quang [SR] & tăng +15% XP suốt Thứ 2!',
    emoji: '🎡',
    accent: '#facc15',
    accentSecondary: '#34d399',
    bannerGradient: 'linear-gradient(135deg, #06283d 0%, #0d4b5c 42%, #115e59 75%, #b45309 100%)',
    productFocusLabel: '🎣 Cần Câu Tuyển Chọn & Vật Liệu Nâng Cần',
    starterFreePlays: 0,
    maxExtraPlaysPerDay: 10,
    extraPlayCostTokens: 25,
    extraPlayCostGems: 20,
    scoreUnit: 'điểm quay',
    scoreEmoji: '🎡',
    buff: {
      badge: '⚡ +15% XP · Cắn Nhanh +10%',
      summary: '+15% XP Câu Cá & -10% thời gian chờ cá cắn trên toàn 6 Thế Giới suốt hôm nay!',
      xpBonus: 0.15,
      biteMult: 0.9,
    },
    showcase: [
      { id: 'sc_d1_1', name: 'Cần Bích Ngọc Tiên Cảnh', shortLabel: 'Cần Bích Ngọc', rarity: 'SSR', kind: 'rod', refId: 'rod_jade', emoji: '💚', tag: 'Đại Thưởng' },
      { id: 'sc_d1_2', name: 'Cần Cực Quang Ảo Diệu', shortLabel: 'Cần Cực Quang', rarity: 'SR', kind: 'rod', refId: 'rod_aurora', emoji: '🌌', tag: 'Mốc 4 / Quay' },
      { id: 'sc_d1_3', name: 'Cần San Hô Thềm Lục Địa', shortLabel: 'Cần San Hô', rarity: 'R', kind: 'rod', refId: 'rod_coral', emoji: '🪸', tag: 'Mốc 2 / Quay' },
      { id: 'sc_d1_4', name: 'Khoen Fuji Titan & Carbon', shortLabel: 'Vật Liệu Cần', rarity: 'SR', kind: 'material', refId: 'mat_titanium_ring', emoji: '💍', tag: 'Rơi Liên Tục' },
    ],
    missions: [
      {
        id: 'd1_m1',
        title: 'Câu 6 con cá khởi động tuần',
        hint: 'Thả cần ở bất kỳ hồ câu nào (hưởng ngay +15% XP!)',
        icon: '🎣',
        track: 'fish',
        target: 6,
        freePlays: 1,
        scoreBonus: 30,
        reward: { gold: 800, eventTokens: 10 },
      },
      {
        id: 'd1_m2',
        title: 'Giật Hoàn Hảo 3 lần',
        hint: 'Canh chuẩn vùng vàng khi kéo cá để giật Hoàn Hảo',
        icon: '🎯',
        track: 'perfect',
        target: 3,
        freePlays: 1,
        scoreBonus: 40,
        reward: { gems: 10, rodMaterials: { mat_carbon_fiber: 2 } },
      },
      {
        id: 'd1_m3',
        title: 'Câu 3 con cá phẩm Hiếm (Rare+)',
        hint: 'Dùng mồi tốt hoặc săn tại vùng nước sâu',
        icon: '✨',
        track: 'rare_fish',
        target: 3,
        freePlays: 1,
        scoreBonus: 55,
        reward: { shells: 3, rodMaterials: { fuel_gear_oil: 2 }, eventTokens: 12 },
      },
    ],
    milestones: [
      {
        index: 0,
        scoreReq: 60,
        label: 'Mốc 1',
        name: 'Gói Vật Liệu Khai Tuần',
        emoji: '🧵',
        rarity: 'R',
        rewardText: 'Carbon ×3 · Dầu Thủy Lực ×2 · 1.200🪙',
        visualKind: 'material',
        visualRefId: 'mat_carbon_fiber',
        reward: { gold: 1200, rodMaterials: { mat_carbon_fiber: 3, fuel_gear_oil: 2 } },
      },
      {
        index: 1,
        scoreReq: 150,
        label: 'Mốc 2',
        name: 'Cần San Hô [R]',
        emoji: '🪸',
        rarity: 'R',
        rewardText: '🎣 Cần San Hô [R] · +15💎',
        visualKind: 'rod',
        visualRefId: 'rod_coral',
        reward: { rod: 'rod_coral', gems: 15 },
      },
      {
        index: 2,
        scoreReq: 260,
        label: 'Mốc 3',
        name: 'Hộp Khoen Titan & Sửa Cần',
        emoji: '💍',
        rarity: 'SR',
        rewardText: 'Khoen Titan ×2 · Keo Sửa Bền ×1 · 🐚4',
        visualKind: 'material',
        visualRefId: 'mat_titanium_ring',
        reward: { shells: 4, rodMaterials: { mat_titanium_ring: 2, mat_repair_kit: 1 }, eventTokens: 20 },
      },
      {
        index: 3,
        scoreReq: 400,
        label: 'Mốc 4 · Chắc Chắn',
        name: 'Cần Cực Quang [SR]',
        emoji: '🌌',
        rarity: 'SR',
        rewardText: '🎣 Cần Cực Quang [SR] · +35💎 · +5🐚',
        visualKind: 'rod',
        visualRefId: 'rod_aurora',
        reward: { rod: 'rod_aurora', gems: 35, shells: 5 },
      },
    ],
    flashShop: [
      {
        id: 'fs_d1_carbon',
        name: 'Túi Carbon ×5',
        emoji: '🧵',
        rarity: 'R',
        costTokens: 25,
        maxBuys: 3,
        shortDesc: '+5 Sợi Carbon Siêu Bền',
        visualKind: 'material',
        visualRefId: 'mat_carbon_fiber',
        reward: { rodMaterials: { mat_carbon_fiber: 5 } },
      },
      {
        id: 'fs_d1_repair',
        name: 'Keo Sửa Bền ×1',
        emoji: '🧰',
        rarity: 'R',
        costTokens: 40,
        maxBuys: 2,
        shortDesc: '+1 Bộ Keo & Chỉ Sửa Bền',
        visualKind: 'material',
        visualRefId: 'mat_repair_kit',
        reward: { rodMaterials: { mat_repair_kit: 1 } },
      },
      {
        id: 'fs_d1_rod_amber',
        name: 'Cần Hổ Phách [R]',
        emoji: '🪨',
        rarity: 'R',
        costTokens: 75,
        maxBuys: 1,
        shortDesc: 'Sở hữu vĩnh viễn Cần Hổ Phách [R]',
        visualKind: 'rod',
        visualRefId: 'rod_amber',
        reward: { rod: 'rod_amber' },
      },
      {
        id: 'fs_d1_rod_jade',
        name: 'Cần Bích Ngọc [SSR]',
        emoji: '💚',
        rarity: 'SSR',
        costTokens: 240,
        maxBuys: 1,
        shortDesc: 'Ưu đãi duy nhất Thứ 2!',
        visualKind: 'rod',
        visualRefId: 'rod_jade',
        reward: { rod: 'rod_jade' },
      },
    ],
  },

  // ==========================================================================
  // NGÀY 2 (THỨ 3): 🦪 LẶN SÒ NGỌC TRAI — PUSH-YOUR-LUCK 5 TẦNG SÂU
  // ==========================================================================
  {
    dayIndex: 1,
    dayNumber: 2,
    weekdayLabel: 'Thứ 3',
    weekdayShort: 'T3',
    id: 'day2_tuesday_pearl',
    mechanic: 'pearl_dive',
    mechanicLabel: '🦪 Lặn Sò Ngọc Trai (5 Tầng Thử Vận)',
    mechanicHowTo:
      'Mỗi lượt lặn có 5 tầng sâu (×1 → ×5 phần thưởng!). Chọn 1 trong 4 con sò: 3 con chứa Ngọc Trai & Sò Biển, 1 con ẩn Cua Kẹp. Bạn có thể bấm "Chốt Giỏ Ngọc" bất cứ lúc nào để mang quà về an toàn, hoặc liều lặn tới Tầng 5 săn Phao Cá Koi [SSR]!',
    title: 'Lễ Hội Lặn Sò Ngọc Trai Đáy Biển',
    shortTitle: 'Lặn Sò Ngọc Trai',
    subtitle: 'Chốt non hay lặn tiếp tới Tầng 5 (×5 quà)? Săn Phao Cá Koi [SSR], Phao Ngọc Trai [SR], Chuỗi Ngọc Trai & kho 🐚 Sò Biển!',
    emoji: '🦪',
    accent: '#2dd4bf',
    accentSecondary: '#f472b6',
    bannerGradient: 'linear-gradient(135deg, #062f3e 0%, #0f5c6e 45%, #831843 82%, #db2777 100%)',
    productFocusLabel: '🎈 Phao Câu Độc Bản · 🐚 Sò Biển · Trang Sức Ngọc Trai',
    starterFreePlays: 0,
    maxExtraPlaysPerDay: 10,
    extraPlayCostTokens: 24,
    extraPlayCostGems: 18,
    scoreUnit: 'Ngọc Trai',
    scoreEmoji: '🦪',
    buff: {
      badge: '🐚 +20% Rớt Vật Liệu · +12% Hiếm San Hô',
      summary: '+20% tỉ lệ rớt vật liệu rèn khi câu & +12% cá hiếm tại Quần Đảo San Hô suốt Thứ 3!',
      materialDropBonus: 0.2,
      featuredMapId: 'coral_island',
      featuredMapRareBonus: 0.12,
    },
    showcase: [
      { id: 'sc_d2_1', name: 'Phao Cá Koi Tài Lộc', shortLabel: 'Phao Cá Koi', rarity: 'SSR', kind: 'bobber', refId: 'bobber_koi', emoji: '🎏', tag: 'Tầng 5 / Shop' },
      { id: 'sc_d2_2', name: 'Phao Ngọc Trai Đáy Biển', shortLabel: 'Phao Ngọc Trai', rarity: 'SR', kind: 'bobber', refId: 'bobber_pearl', emoji: '🦪', tag: 'Mốc 4' },
      { id: 'sc_d2_3', name: 'Chuỗi Ngọc Trai Biển Đông', shortLabel: 'Chuỗi Ngọc Trai', rarity: 'SR', kind: 'cosmetic', refId: 'neck_pearl_strand', emoji: '📿', tag: 'Mốc 3' },
      { id: 'sc_d2_4', name: 'Phao Vỏ Ốc Biển Xanh', shortLabel: 'Phao Vỏ Ốc', rarity: 'R', kind: 'bobber', refId: 'bobber_shell', emoji: '🐚', tag: 'Mốc 2' },
    ],
    missions: [
      {
        id: 'd2_m1',
        title: 'Câu 7 con cá biển hoặc hồ',
        hint: 'Câu ở Quần Đảo San Hô được +12% cá hiếm hôm nay!',
        icon: '🐠',
        track: 'fish',
        target: 7,
        freePlays: 1,
        scoreBonus: 35,
        reward: { shells: 2, items: { bait_squid: 3 } },
      },
      {
        id: 'd2_m2',
        title: 'Câu 3 con cá phẩm Hiếm (Rare+)',
        hint: 'Ưu tiên dùng Mồi Mực hoặc Sứa để tăng cá hiếm',
        icon: '🦪',
        track: 'rare_fish',
        target: 3,
        freePlays: 1,
        scoreBonus: 45,
        reward: { shells: 3, rodMaterials: { fuel_abyss_oil: 2 } },
      },
      {
        id: 'd2_m3',
        title: 'Nhặt 1 Rương/Chai Thư hoặc Săn Boss 2 lần',
        hint: 'Nhặt rương ven bờ [E] hoặc tham gia câu tại vùng Thủy Quái',
        icon: '🐚',
        track: 'event_play',
        target: 2,
        freePlays: 1,
        scoreBonus: 55,
        reward: { shells: 4, gems: 12, eventTokens: 12 },
      },
    ],
    milestones: [
      {
        index: 0,
        scoreReq: 70,
        label: 'Mốc 1',
        name: 'Giỏ Sò & Mồi Mực',
        emoji: '🦑',
        rarity: 'R',
        rewardText: '+5🐚 Sò · Mồi Mực ×6 · Dầu Biển Sâu ×2',
        visualKind: 'bait',
        visualRefId: 'bait_squid',
        reward: { shells: 5, items: { bait_squid: 6 }, rodMaterials: { fuel_abyss_oil: 2 } },
      },
      {
        index: 1,
        scoreReq: 165,
        label: 'Mốc 2',
        name: 'Phao Vỏ Ốc Biển Xanh [R]',
        emoji: '🐚',
        rarity: 'R',
        rewardText: '🎈 Phao Vỏ Ốc [R] · +4🐚 Sò',
        visualKind: 'bobber',
        visualRefId: 'bobber_shell',
        reward: { bobber: 'bobber_shell', shells: 4 },
      },
      {
        index: 2,
        scoreReq: 290,
        label: 'Mốc 3',
        name: 'Chuỗi Ngọc Trai Biển Đông [SR]',
        emoji: '📿',
        rarity: 'SR',
        rewardText: '📿 Chuỗi Ngọc Trai (+1.5% Vàng) · 🧪 Tinh Dầu Bền ×1',
        visualKind: 'cosmetic',
        visualRefId: 'neck_pearl_strand',
        reward: { cosmetic: 'neck_pearl_strand', rodMaterials: { mat_temper_oil: 1 } },
      },
      {
        index: 3,
        scoreReq: 460,
        label: 'Mốc 4 · Chắc Chắn',
        name: 'Phao Ngọc Trai Đáy Biển [SR]',
        emoji: '🦪',
        rarity: 'SR',
        rewardText: '🎈 Phao Ngọc Trai [SR] · +12🐚 · +30💎',
        visualKind: 'bobber',
        visualRefId: 'bobber_pearl',
        reward: { bobber: 'bobber_pearl', shells: 12, gems: 30 },
      },
    ],
    flashShop: [
      {
        id: 'fs_d2_shells',
        name: 'Rương 8 Sò Biển',
        emoji: '🐚',
        rarity: 'R',
        costTokens: 32,
        maxBuys: 3,
        shortDesc: '+8 🐚 Sò Biển đổi đồ vĩnh viễn',
        visualKind: 'special',
        reward: { shells: 8 },
      },
      {
        id: 'fs_d2_ear_coral',
        name: 'Khuyên San Hô [SR]',
        emoji: '🪸',
        rarity: 'SR',
        costTokens: 85,
        maxBuys: 1,
        shortDesc: '+1% Vàng & +1% XP vĩnh viễn',
        visualKind: 'cosmetic',
        visualRefId: 'ear_coral_drop',
        reward: { cosmetic: 'ear_coral_drop' },
      },
      {
        id: 'fs_d2_temper',
        name: 'Tinh Dầu Tôi Bền ×1',
        emoji: '🧪',
        rarity: 'SSR',
        costTokens: 75,
        maxBuys: 2,
        shortDesc: 'Hồi độ bền trang bị SR–SSR',
        visualKind: 'material',
        visualRefId: 'mat_temper_oil',
        reward: { rodMaterials: { mat_temper_oil: 1 } },
      },
      {
        id: 'fs_d2_bobber_koi',
        name: 'Phao Cá Koi [SSR]',
        emoji: '🎏',
        rarity: 'SSR',
        costTokens: 195,
        maxBuys: 1,
        shortDesc: 'Ưu đãi duy nhất Thứ 3!',
        visualKind: 'bobber',
        visualRefId: 'bobber_koi',
        reward: { bobber: 'bobber_koi' },
      },
    ],
  },

  // ==========================================================================
  // NGÀY 3 (THỨ 4): 🃏 LẬT THẺ HẢI TẶC 3×3 (CÓ ẤN NHÂN ĐÔI ×2!)
  // ==========================================================================
  {
    dayIndex: 2,
    dayNumber: 3,
    weekdayLabel: 'Thứ 4',
    weekdayShort: 'T4',
    id: 'day3_wednesday_pirate_flip',
    mechanic: 'pirate_flip',
    mechanicLabel: '🃏 Lật Thẻ Hải Tặc 3×3 (Ẩn Ấn ×2!)',
    mechanicHowTo:
      'Mỗi bàn 9 lá bài ẩn giấu 1 🏴‍☠️ Rương Thuyền Trưởng & 1 ⚡ Ấn Nhân Đôi (lá kế tiếp bạn lật sẽ nhận ×2 toàn bộ phần thưởng!). Tìm thấy Rương Thuyền Trưởng để tráo bàn mới MIỄN PHÍ!',
    title: 'Kho Báu Hải Tặc — Lật Thẻ Nhân Đôi',
    shortTitle: 'Lật Thẻ Hải Tặc',
    subtitle: 'Bàn bài 3×3 kèm Ấn ×2 cực kịch tính! Săn Máy Hoàng Kim 24K [SSR], Máy Carbon [SR], Mũ Hải Tặc & +18% Vàng bán cá cả ngày!',
    emoji: '🏴‍☠️',
    accent: '#fb923c',
    accentSecondary: '#fde047',
    bannerGradient: 'linear-gradient(135deg, #1e1b4b 0%, #431407 48%, #9a3412 82%, #d97706 100%)',
    productFocusLabel: '⚙️ Máy Câu Cao Cấp · 🏴‍☠️ Set Hải Tặc · Mảnh Trục Vớt',
    starterFreePlays: 0,
    maxExtraPlaysPerDay: 12,
    extraPlayCostTokens: 20,
    extraPlayCostGems: 16,
    scoreUnit: 'Bản Đồ',
    scoreEmoji: '🗺️',
    buff: {
      badge: '🪙 +18% Bán Cá · ×1.5 Mảnh Trục Vớt',
      summary: '+18% Vàng khi bán cá suốt cả ngày Thứ 4 (cộng dồn Triều Vàng!) & ×1.5 Mảnh Trục Vớt!',
      sellBonus: 0.18,
      salvageMult: 1.5,
    },
    showcase: [
      { id: 'sc_d3_1', name: 'Máy Hoàng Kim 24K Phú Quý', shortLabel: 'Máy Hoàng Kim', rarity: 'SSR', kind: 'reel', refId: 'reel_golden', emoji: '👑', tag: 'Rương Thuyền Trưởng' },
      { id: 'sc_d3_2', name: 'Máy Carbon Pro-Cast', shortLabel: 'Máy Carbon', rarity: 'SR', kind: 'reel', refId: 'reel_carbon', emoji: '⚙️', tag: 'Mốc 4' },
      { id: 'sc_d3_3', name: 'Mũ Thuyền Trưởng Hải Tặc', shortLabel: 'Mũ Hải Tặc', rarity: 'SSR', kind: 'cosmetic', refId: 'hat_pirate', emoji: '🏴‍☠️', tag: 'Shop / Rương' },
      { id: 'sc_d3_4', name: 'Rương Kho Báu Đeo Lưng', shortLabel: 'Rương Đeo Lưng', rarity: 'SSR', kind: 'cosmetic', refId: 'back_treasure_chest', emoji: '💰', tag: 'Mốc 3' },
    ],
    missions: [
      {
        id: 'd3_m1',
        title: 'Bán cá thu về 2.500 Vàng',
        hint: 'Hôm nay bán cá được +18% Vàng cả ngày tại Kho Cá [B]!',
        icon: '💰',
        track: 'sell_gold',
        target: 2500,
        freePlays: 1,
        scoreBonus: 35,
        reward: { gold: 1200, salvageParts: 2 },
      },
      {
        id: 'd3_m2',
        title: 'Câu 8 con cá bất kỳ',
        hint: 'Câu tích cá đầy kho để bán lấy lời lớn',
        icon: '🎣',
        track: 'fish',
        target: 8,
        freePlays: 1,
        scoreBonus: 40,
        reward: { items: { bait_lure_silver: 3 }, eventTokens: 10 },
      },
      {
        id: 'd3_m3',
        title: 'Giật Hoàn Hảo 4 lần',
        hint: 'Giật chuẩn tăng giá trị cá & mở khóa thêm lượt lật thẻ',
        icon: '⚡',
        track: 'perfect',
        target: 4,
        freePlays: 1,
        scoreBonus: 55,
        reward: { gems: 14, salvageParts: 3 },
      },
    ],
    milestones: [
      {
        index: 0,
        scoreReq: 65,
        label: 'Mốc 1',
        name: 'Rương Chiến Lợi Phẩm',
        emoji: '⚙️',
        rarity: 'R',
        rewardText: '+4⚙️ Mảnh Trục Vớt · Cá Giả Bạc ×4 · 2.000🪙',
        visualKind: 'bait',
        visualRefId: 'bait_lure_silver',
        reward: { gold: 2000, salvageParts: 4, items: { bait_lure_silver: 4 } },
      },
      {
        index: 1,
        scoreReq: 155,
        label: 'Mốc 2',
        name: 'Máy Spinning Thể Thao [R]',
        emoji: '⚙️',
        rarity: 'R',
        rewardText: '⚙️ Máy Spinning [R] · +15💎',
        visualKind: 'reel',
        visualRefId: 'reel_sport',
        reward: { reel: 'reel_sport', gems: 15 },
      },
      {
        index: 2,
        scoreReq: 280,
        label: 'Mốc 3',
        name: 'Rương Kho Báu Đeo Lưng [SSR]',
        emoji: '💰',
        rarity: 'SSR',
        rewardText: '💰 Rương Đeo Lưng (+2.5% Vàng) · +5⚙️ Mảnh',
        visualKind: 'cosmetic',
        visualRefId: 'back_treasure_chest',
        reward: { cosmetic: 'back_treasure_chest', salvageParts: 5 },
      },
      {
        index: 3,
        scoreReq: 430,
        label: 'Mốc 4 · Chắc Chắn',
        name: 'Máy Carbon Pro-Cast [SR]',
        emoji: '⚙️',
        rarity: 'SR',
        rewardText: '⚙️ Máy Carbon [SR] · +35💎 · +25🎫',
        visualKind: 'reel',
        visualRefId: 'reel_carbon',
        reward: { reel: 'reel_carbon', gems: 35, eventTokens: 25 },
      },
    ],
    flashShop: [
      {
        id: 'fs_d3_parts',
        name: 'Gói 6 Mảnh Trục Vớt',
        emoji: '⚙️',
        rarity: 'R',
        costTokens: 30,
        maxBuys: 3,
        shortDesc: '+6 ⚙️ Mảnh đóng & nâng thuyền',
        visualKind: 'special',
        reward: { salvageParts: 6 },
      },
      {
        id: 'fs_d3_lure',
        name: 'Cá Giả Bạc ×5',
        emoji: '🐟',
        rarity: 'SSR',
        costTokens: 42,
        maxBuys: 3,
        shortDesc: '+5 Mồi Cá Giả Bạc Cơ Khí',
        visualKind: 'bait',
        visualRefId: 'bait_lure_silver',
        reward: { items: { bait_lure_silver: 5 } },
      },
      {
        id: 'fs_d3_hat_pirate',
        name: 'Mũ Hải Tặc [SSR]',
        emoji: '🏴‍☠️',
        rarity: 'SSR',
        costTokens: 135,
        maxBuys: 1,
        shortDesc: '+5 Thủ · +2.5% Vàng vĩnh viễn',
        visualKind: 'cosmetic',
        visualRefId: 'hat_pirate',
        reward: { cosmetic: 'hat_pirate' },
      },
      {
        id: 'fs_d3_reel_gold',
        name: 'Máy Hoàng Kim 24K [SSR]',
        emoji: '👑',
        rarity: 'SSR',
        costTokens: 215,
        maxBuys: 1,
        shortDesc: 'Ưu đãi duy nhất Thứ 4!',
        visualKind: 'reel',
        visualRefId: 'reel_golden',
        reward: { reel: 'reel_golden' },
      },
    ],
  },

  // ==========================================================================
  // NGÀY 4 (THỨ 5): ⚒️ LÒ RÈN LONG VIÊM — CANH NHỊP ĐẬP BÚA TÔI BẢO THẠCH
  // ==========================================================================
  {
    dayIndex: 3,
    dayNumber: 4,
    weekdayLabel: 'Thứ 5',
    weekdayShort: 'T5',
    id: 'day4_thursday_forge_hammer',
    mechanic: 'forge_hammer',
    mechanicLabel: '⚒️ Canh Nhịp Đập Búa Lò Rèn (Kỹ Năng)',
    mechanicHowTo:
      'Canh con trỏ nhiệt lao vào VÙNG VÀNG KIM rồi nhấn "🔨 ĐẬP BÚA!" để giáng đòn Chí Mạng ×2.5 + nối Combo! Đập vỡ 4 tầng Phôi (Đồng → Bạc → Hoàng Kim → Long Thần) để rinh kho Cổ Vật & Vật Liệu Rèn Hiếm!',
    title: 'Ngày Hội Lò Rèn Long Viêm',
    shortTitle: 'Lò Rèn Long Viêm',
    subtitle: 'Canh nhịp đập búa tôi luyện 4 tầng Phôi! Săn Cổ Vật Vũ Trụ, Vảy Giao Long, Huyết Tinh Sửa Cần & nhận +15% Tỉ Lệ Cải Tiến Cần cả ngày!',
    emoji: '⚒️',
    accent: '#f97316',
    accentSecondary: '#ef4444',
    bannerGradient: 'linear-gradient(135deg, #270909 0%, #7c2d12 45%, #b91c1c 80%, #f59e0b 100%)',
    productFocusLabel: '🔮 Cổ Vật Phù Phép/Vũ Trụ · 🐉 Vật Liệu Rèn & Hồi Độ Bền Hiếm',
    starterFreePlays: 0,
    maxExtraPlaysPerDay: 12,
    extraPlayCostTokens: 22,
    extraPlayCostGems: 18,
    scoreUnit: 'Nhiệt Lực',
    scoreEmoji: '🔥',
    buff: {
      badge: '⚒️ +15% Cải Tiến · -25% Hao Độ Bền',
      summary: '+15% tỉ lệ thành công khi Cải Tiến Cần & giảm 25% hao mòn độ bền Cần/Máy/Phao suốt Thứ 5!',
      upgradeSuccessBonusPct: 15,
      durabilityWearMult: 0.75,
    },
    showcase: [
      { id: 'sc_d4_1', name: 'Cổ Vật Vũ Trụ (SR+)', shortLabel: 'Cổ Vật Vũ Trụ', rarity: 'UR', kind: 'special', emoji: '🌌', tag: 'Tầng 4 / Mốc 4' },
      { id: 'sc_d4_2', name: 'Huyết Tinh Phục Hồi Thần Khí', shortLabel: 'Huyết Tinh Bền', rarity: 'UR', kind: 'material', refId: 'mat_aegis_elixir', emoji: '💎', tag: 'Siêu Khan Hiếm' },
      { id: 'sc_d4_3', name: 'Vảy Giao Long Cổ', shortLabel: 'Vảy Giao Long', rarity: 'SSR', kind: 'material', refId: 'mat_dragon_scale', emoji: '🐉', tag: 'Mốc 2–3' },
      { id: 'sc_d4_4', name: 'Cần Hắc Diệu Thạch [SR]', shortLabel: 'Hắc Diệu Thạch', rarity: 'SR', kind: 'rod', refId: 'rod_obsidian', emoji: '🌋', tag: 'Mốc 4' },
    ],
    missions: [
      {
        id: 'd4_m1',
        title: 'Cải tiến hoặc bảo dưỡng cần 1 lần',
        hint: 'Hôm nay cải tiến tại Xưởng Cần [Z] được cộng thẳng +15% thành công!',
        icon: '⚒️',
        track: 'upgrade',
        target: 1,
        freePlays: 1,
        scoreBonus: 45,
        reward: { rodMaterials: { mat_protect_charm: 1, fuel_dragon_fire: 2 } },
      },
      {
        id: 'd4_m2',
        title: 'Câu 6 con cá (giảm 25% hao bền)',
        hint: 'Cần/Máy/Phao hôm nay cực bền bỉ — thoải mái thả câu!',
        icon: '🛡️',
        track: 'fish',
        target: 6,
        freePlays: 1,
        scoreBonus: 35,
        reward: { rodMaterials: { mat_repair_kit: 1 }, gold: 900 },
      },
      {
        id: 'd4_m3',
        title: 'Gây sát thương Thủy Quái 3 lần',
        hint: 'Tới hồ Thủy Quái đang hoạt động và câu 3 con cá',
        icon: '🐉',
        track: 'boss_hit',
        target: 3,
        freePlays: 1,
        scoreBonus: 55,
        reward: { enchantRelics: 1, bossScales: 2, eventTokens: 15 },
      },
    ],
    milestones: [
      {
        index: 0,
        scoreReq: 70,
        label: 'Mốc 1',
        name: 'Bộ Nguyên Liệu Lò Rèn',
        emoji: '🔥',
        rarity: 'SR',
        rewardText: 'Hỏa Long Viêm ×3 · Khoen Titan ×2 · 🔮 Cổ Vật ×1',
        visualKind: 'material',
        visualRefId: 'fuel_dragon_fire',
        reward: { enchantRelics: 1, rodMaterials: { fuel_dragon_fire: 3, mat_titanium_ring: 2 } },
      },
      {
        index: 1,
        scoreReq: 170,
        label: 'Mốc 2',
        name: 'Gói Chúc Phúc & Tôi Bền',
        emoji: '🧪',
        rarity: 'SSR',
        rewardText: '🧪 Tinh Dầu Bền ×1 · 🍀 Bùa Chúc Phúc ×1 · 🐉 Vảy Long ×1',
        visualKind: 'material',
        visualRefId: 'mat_temper_oil',
        reward: { rodMaterials: { mat_temper_oil: 1, mat_protect_charm: 1, mat_dragon_scale: 1 } },
      },
      {
        index: 2,
        scoreReq: 300,
        label: 'Mốc 3',
        name: 'Tinh Thể Sao & Cổ Vật',
        emoji: '💠',
        rarity: 'UR',
        rewardText: '💠 Tinh Thể Sao ×1 · 🔮 Cổ Vật ×2 · +25💎',
        visualKind: 'material',
        visualRefId: 'mat_star_crystal',
        reward: { enchantRelics: 2, gems: 25, rodMaterials: { mat_star_crystal: 1 } },
      },
      {
        index: 3,
        scoreReq: 460,
        label: 'Mốc 4 · Chắc Chắn',
        name: 'Cần Hắc Diệu Thạch & Vũ Trụ',
        emoji: '🌋',
        rarity: 'SR',
        rewardText: '🎣 Cần Hắc Diệu Thạch [SR] · 🌌 Cổ Vật Vũ Trụ ×1',
        visualKind: 'rod',
        visualRefId: 'rod_obsidian',
        reward: { rod: 'rod_obsidian', cosmicRelics: 1, gems: 25 },
      },
    ],
    flashShop: [
      {
        id: 'fs_d4_charm',
        name: 'Bùa Chúc Phúc ×2',
        emoji: '🍀',
        rarity: 'SSR',
        costTokens: 42,
        maxBuys: 2,
        shortDesc: '+12% tỉ lệ rèn thành công mỗi bùa',
        visualKind: 'material',
        visualRefId: 'mat_protect_charm',
        reward: { rodMaterials: { mat_protect_charm: 2 } },
      },
      {
        id: 'fs_d4_dragon_scale',
        name: 'Vảy Giao Long ×2',
        emoji: '🐉',
        rarity: 'SSR',
        costTokens: 55,
        maxBuys: 2,
        shortDesc: 'Vật liệu cải tiến cần SSR–UR',
        visualKind: 'material',
        visualRefId: 'mat_dragon_scale',
        reward: { rodMaterials: { mat_dragon_scale: 2 } },
      },
      {
        id: 'fs_d4_aegis',
        name: 'Huyết Tinh Thần Khí ×1',
        emoji: '💎',
        rarity: 'UR',
        costTokens: 120,
        maxBuys: 1,
        shortDesc: 'Vật phẩm hồi độ bền UR/MYTHIC cực hiếm!',
        visualKind: 'material',
        visualRefId: 'mat_aegis_elixir',
        reward: { rodMaterials: { mat_aegis_elixir: 1 } },
      },
      {
        id: 'fs_d4_cosmic',
        name: 'Cổ Vật Vũ Trụ ×1',
        emoji: '🌌',
        rarity: 'UR',
        costTokens: 130,
        maxBuys: 2,
        shortDesc: 'Giảm giá Thứ 5 (thường 160 Xu!)',
        visualKind: 'special',
        reward: { cosmicRelics: 1 },
      },
    ],
  },

  // ==========================================================================
  // NGÀY 5 (THỨ 6): 🏮 ĐÊM HỘI HOA ĐĂNG — MINIGAME HÁI LỘC 20 GIÂY
  // ==========================================================================
  {
    dayIndex: 4,
    dayNumber: 5,
    weekdayLabel: 'Thứ 6',
    weekdayShort: 'T6',
    id: 'day5_friday_lantern_catch',
    mechanic: 'lantern_catch',
    mechanicLabel: '🏮 Hái Lộc Hoa Đăng (Phản Xạ 20 Giây)',
    mechanicHowTo:
      'Bấm "🏮 Bắt Đầu Hái Lộc" để bước vào 20 giây Đêm Hoa Đăng: chạm nhanh vào các Đèn Hoa Đăng bay lên (Đỏ +10 · Sen +25 · Hoàng Kim +60 · Phượng Hoàng +120), giữ chuỗi Combo ×2 và tránh Đèn Mây Sét!',
    title: 'Đêm Hội Hoa Đăng & Thời Trang Cổ Trấn',
    shortTitle: 'Đêm Hội Hoa Đăng',
    subtitle: 'Bắt đèn hoa đăng trong 20 giây rinh Kimono Anh Đào [SSR], Cánh Tiên Anh Đào [SR], Mặt Nạ Venice & +25% Cá Đột Biến cả ngày!',
    emoji: '🏮',
    accent: '#fb7185',
    accentSecondary: '#fbbf24',
    bannerGradient: 'linear-gradient(135deg, #2b0731 0%, #6b1138 45%, #9f1239 76%, #d97706 100%)',
    productFocusLabel: '👘 Thời Trang & Cánh Lễ Hội · 🏮 Đèn Trời & Pháo Hoa · Mồi Kim Thiền',
    starterFreePlays: 0,
    maxExtraPlaysPerDay: 10,
    extraPlayCostTokens: 22,
    extraPlayCostGems: 18,
    scoreUnit: 'Lộc Đăng',
    scoreEmoji: '🏮',
    buff: {
      badge: '✨ +25% Đột Biến · +15% Hiếm Cổ Trấn',
      summary: '+25% tỉ lệ Cá Đột Biến trên toàn 6 Thế Giới & +15% cá hiếm tại Cổ Trấn Hoa Đăng suốt Thứ 6!',
      mutationMult: 1.25,
      featuredMapId: 'lantern_town',
      featuredMapRareBonus: 0.15,
    },
    showcase: [
      { id: 'sc_d5_1', name: 'Kimono Hoa Anh Đào Hoàng Gia', shortLabel: 'Kimono Anh Đào', rarity: 'SSR', kind: 'cosmetic', refId: 'top_sakura_kimono', emoji: '🌸', tag: 'Mốc 4 / Shop' },
      { id: 'sc_d5_2', name: 'Cánh Tiên Anh Đào', shortLabel: 'Cánh Anh Đào', rarity: 'SR', kind: 'cosmetic', refId: 'wings_sakura', emoji: '🌸', tag: 'Mốc 3' },
      { id: 'sc_d5_3', name: 'Mặt Nạ Dạ Hội Venice', shortLabel: 'Mặt Nạ Venice', rarity: 'SSR', kind: 'cosmetic', refId: 'face_venice_mask', emoji: '🎭', tag: 'Shop Thứ 6' },
      { id: 'sc_d5_4', name: 'Ba-lô Gấu Trúc Bông', shortLabel: 'Ba-lô Gấu Trúc', rarity: 'SR', kind: 'cosmetic', refId: 'back_panda_pack', emoji: '🐼', tag: 'Mốc 2' },
    ],
    missions: [
      {
        id: 'd5_m1',
        title: 'Câu 7 con cá dưới ánh hoa đăng',
        hint: 'Hôm nay tỉ lệ Cá Đột Biến tăng vọt +25%!',
        icon: '🏮',
        track: 'fish',
        target: 7,
        freePlays: 1,
        scoreBonus: 60,
        reward: { blessingKind: 'sky_lantern', blessingQty: 1, gold: 800 },
      },
      {
        id: 'd5_m2',
        title: 'Giật Hoàn Hảo 4 lần',
        hint: 'Giật Hoàn Hảo kết hợp buff +25% Đột Biến cực dễ nổ cá lấp lánh!',
        icon: '✨',
        track: 'perfect',
        target: 4,
        freePlays: 1,
        scoreBonus: 80,
        reward: { items: { bait_gold: 2 }, gems: 12 },
      },
      {
        id: 'd5_m3',
        title: 'Câu 4 con cá Hiếm (Rare+) hoặc Đột Biến',
        hint: 'Ghé Cổ Trấn Hoa Đăng để nhận thêm +15% cá hiếm!',
        icon: '🌸',
        track: 'rare_fish',
        target: 4,
        freePlays: 1,
        scoreBonus: 110,
        reward: { blessingKind: 'fireworks', blessingQty: 1, eventTokens: 16 },
      },
    ],
    milestones: [
      {
        index: 0,
        scoreReq: 200,
        label: 'Mốc 1',
        name: 'Gói Vật Liệu Hoa Đăng',
        emoji: '🏮',
        rarity: 'R',
        rewardText: '600🪙 · Mồi Tôm ×4 · Sáp Đánh Bóng ×2',
        visualKind: 'material',
        visualRefId: 'mat_wax',
        reward: { gold: 600, items: { bait_shrimp: 4 }, rodMaterials: { mat_wax: 2 } },
      },
      {
        index: 1,
        scoreReq: 450,
        label: 'Mốc 2',
        name: 'Khoang Mồi Lễ Hội',
        emoji: '✨',
        rarity: 'SR',
        rewardText: '1.200🪙 · Mồi Sứa ×4 · Sợi Carbon ×2 · +8🎫',
        visualKind: 'bait',
        visualRefId: 'bait_glow',
        reward: { gold: 1200, items: { bait_glow: 4 }, rodMaterials: { mat_carbon_fiber: 2 }, eventTokens: 8 },
      },
      {
        index: 2,
        scoreReq: 760,
        label: 'Mốc 3',
        name: 'Túi Rèn Đêm Hội',
        emoji: '🎆',
        rarity: 'SR',
        rewardText: '2.000🪙 · +4🐚 · Dầu Thủy Lực ×2 · +12🎫',
        visualKind: 'material',
        visualRefId: 'fuel_gear_oil',
        reward: { gold: 2000, shells: 4, rodMaterials: { fuel_gear_oil: 2 }, eventTokens: 12 },
      },
      {
        index: 3,
        scoreReq: 1120,
        label: 'Mốc 4 · Tinh Hoa',
        name: 'Rương Hoa Đăng Trọn Mùa',
        emoji: '🌸',
        rarity: 'SSR',
        rewardText: '3.500🪙 · +15💎 · 1 Bộ Sửa Cần · +20🎫',
        visualKind: 'material',
        visualRefId: 'mat_repair_kit',
        reward: { gold: 3500, gems: 15, rodMaterials: { mat_repair_kit: 1 }, eventTokens: 20 },
      },
    ],
    flashShop: [
      {
        id: 'fs_d5_lantern',
        name: 'Đèn Trời ×2 & Pháo Hoa ×1',
        emoji: '🏮',
        rarity: 'SR',
        costTokens: 30,
        maxBuys: 3,
        shortDesc: 'Thắp sáng phòng +20% Đột Biến cho mọi người!',
        visualKind: 'special',
        reward: { blessingKind: 'sky_lantern', blessingQty: 2, gold: 1000 },
      },
      {
        id: 'fs_d5_gold_bait',
        name: 'Mồi Kim Thiền ×4',
        emoji: '🐝',
        rarity: 'SSR',
        costTokens: 48,
        maxBuys: 3,
        shortDesc: 'Mồi 24K gọi cá Đột Biến siêu đỉnh',
        visualKind: 'bait',
        visualRefId: 'bait_gold',
        reward: { items: { bait_gold: 4 } },
      },
      {
        id: 'fs_d5_mask',
        name: 'Mặt Nạ Venice [SSR]',
        emoji: '🎭',
        rarity: 'SSR',
        costTokens: 130,
        maxBuys: 1,
        shortDesc: '+2% Vàng & +2% XP vĩnh viễn',
        visualKind: 'cosmetic',
        visualRefId: 'face_venice_mask',
        reward: { cosmetic: 'face_venice_mask' },
      },
      {
        id: 'fs_d5_bobber_lantern',
        name: 'Phao Đèn Lồng [SR]',
        emoji: '🏮',
        rarity: 'SR',
        costTokens: 110,
        maxBuys: 1,
        shortDesc: 'Phao Đèn Lồng Dạ Quang đặc trưng Cổ Trấn!',
        visualKind: 'bobber',
        visualRefId: 'bobber_lantern',
        reward: { bobber: 'bobber_lantern' },
      },
    ],
  },

  // ==========================================================================
  // NGÀY 6 (THỨ 7): 🎲 HẢI TRÌNH XÚC XẮC 12 Ô — SĂN THÚ CƯNG & VẬT TỔ THỜI TIẾT
  // ==========================================================================
  {
    dayIndex: 5,
    dayNumber: 6,
    weekdayLabel: 'Thứ 7',
    weekdayShort: 'T7',
    id: 'day6_saturday_ocean_dice',
    mechanic: 'ocean_dice',
    mechanicLabel: '🎲 Hải Trình Xúc Xắc 12 Ô (Bàn Cờ)',
    mechanicHowTo:
      'Lắc Xúc Xắc (1–6) cho thuyền vượt 12 ô quanh 6 Thế Giới: nhận quà trực tiếp trên mỗi ô đáp xuống, gặp Hải Lưu +2 bước, và nhận RƯƠNG VÒNG HẢI TRÌNH lớn mỗi khi hoàn thành 1 vòng!',
    title: 'Hải Trình Xúc Xắc — Triệu Hồi Thú Cưng',
    shortTitle: 'Hải Trình Xúc Xắc',
    subtitle: 'Đổ xúc xắc chu du 6 Thế Giới! Săn Kỳ Lân Con [SSR], Mèo Thần Tài [SR], Cáo Tuyết, Cổ Vật Phù Phép & +20% Cá Hiếm cả ngày!',
    emoji: '🎲',
    accent: '#38bdf8',
    accentSecondary: '#a78bfa',
    bannerGradient: 'linear-gradient(135deg, #0b1335 0%, #1d356b 42%, #4c1d95 78%, #0284c7 100%)',
    productFocusLabel: '🐾 Thú Cưng Đồng Hành · 🌌 Cổ Vật Phù Phép · 🎟️ Vé Map Giờ Vàng',
    starterFreePlays: 0,
    maxExtraPlaysPerDay: 12,
    extraPlayCostTokens: 20,
    extraPlayCostGems: 16,
    scoreUnit: 'Hải Lý',
    scoreEmoji: '🧭',
    buff: {
      badge: '🐾 +20% Cá Hiếm · +30% Điểm Sự Kiện',
      summary: '+20% tỉ lệ Cá Hiếm trên toàn 6 Thế Giới & +30% Điểm Vé Sự Kiện suốt Thứ 7!',
      rareBonus: 0.2,
      eventProgressBonus: 0.3,
    },
    showcase: [
      { id: 'sc_d6_1', name: 'Kỳ Lân Con', shortLabel: 'Kỳ Lân Con', rarity: 'SSR', kind: 'cosmetic', refId: 'pet_unicorn', emoji: '🦄', tag: 'Shop / Hoàn Vòng' },
      { id: 'sc_d6_2', name: 'Mèo Thần Tài', shortLabel: 'Mèo Thần Tài', rarity: 'SR', kind: 'cosmetic', refId: 'pet_cat_lucky', emoji: '😺', tag: 'Mốc 4' },
      { id: 'sc_d6_3', name: 'Cáo Tuyết', shortLabel: 'Cáo Tuyết', rarity: 'SR', kind: 'cosmetic', refId: 'pet_fox_snow', emoji: '🤍', tag: 'Mốc 2' },
      { id: 'sc_d6_4', name: 'Cổ Vật Vũ Trụ', shortLabel: 'Cổ Vật Vũ Trụ', rarity: 'UR', kind: 'special', emoji: '🌌', tag: 'Mốc 3 / Ô 12' },
    ],
    missions: [
      {
        id: 'd6_m1',
        title: 'Câu 8 con cá cuối tuần',
        hint: 'Thứ 7 tăng +20% Cá Hiếm trên toàn bộ 6 Thế Giới!',
        icon: '🧭',
        track: 'fish',
        target: 8,
        freePlays: 2,
        scoreBonus: 35,
        reward: { chumBuckets: 2, gold: 1000 },
      },
      {
        id: 'd6_m2',
        title: 'Câu 4 con cá phẩm Hiếm (Rare+)',
        hint: 'Tận dụng buff +20% Cá Hiếm & Xô Thính để gom cá quý',
        icon: '🐾',
        track: 'rare_fish',
        target: 4,
        freePlays: 1,
        scoreBonus: 45,
        reward: { enchantRelics: 2, gems: 12 },
      },
      {
        id: 'd6_m3',
        title: 'Đấu 1v1 hoặc Săn Thủy Quái 2 lượt',
        hint: 'Mọi hoạt động sự kiện hôm nay nhận +30% Điểm Vé!',
        icon: '⚔️',
        track: 'event_play',
        target: 2,
        freePlays: 2,
        scoreBonus: 55,
        reward: { warpMapId: 'starfall_abyss', eventTokens: 16 },
      },
    ],
    milestones: [
      {
        index: 0,
        scoreReq: 90,
        label: 'Mốc 1',
        name: 'Hành Trang Hải Trình',
        emoji: '🧭',
        rarity: 'R',
        rewardText: '600🪙 · Mồi Tôm ×4 · Nhựa Thông ×2',
        visualKind: 'material',
        visualRefId: 'fuel_resin',
        reward: { gold: 600, items: { bait_shrimp: 4 }, rodMaterials: { fuel_resin: 2 } },
      },
      {
        index: 1,
        scoreReq: 200,
        label: 'Mốc 2',
        name: 'Tiếp Tế Thuyền Viên',
        emoji: '⚓',
        rarity: 'SR',
        rewardText: '1.200🪙 · +3🐚 · 🫧 Xô Thính ×1 · +10🎫',
        visualKind: 'special',
        reward: { gold: 1200, shells: 3, chumBuckets: 1, eventTokens: 10 },
      },
      {
        index: 2,
        scoreReq: 340,
        label: 'Mốc 3',
        name: 'Rương Thám Hiểm Biển Sâu',
        emoji: '🔮',
        rarity: 'SR',
        rewardText: '2.200🪙 · 🔮 Cổ Vật ×1 · +8💎 · +12🎫',
        visualKind: 'special',
        reward: { gold: 2200, enchantRelics: 1, gems: 8, eventTokens: 12 },
      },
      {
        index: 3,
        scoreReq: 520,
        label: 'Mốc 4 · Tinh Hoa',
        name: 'Kho Báu Hải Trình Cuối Tuần',
        emoji: '💎',
        rarity: 'SSR',
        rewardText: '3.600🪙 · +15💎 · +5🐚 · Đá Titan ×2 · +20🎫',
        visualKind: 'material',
        visualRefId: 'mat_titanium_ring',
        reward: { gold: 3600, gems: 15, shells: 5, rodMaterials: { mat_titanium_ring: 2 }, eventTokens: 20 },
      },
    ],
    flashShop: [
      {
        id: 'fs_d6_chum',
        name: 'Bộ 4 Xô Thính Dụ Cá',
        emoji: '🫧',
        rarity: 'R',
        costTokens: 28,
        maxBuys: 3,
        shortDesc: 'Tạo ngay 4 Điểm Sủi Bọt Cá Hiếm!',
        visualKind: 'special',
        reward: { chumBuckets: 4 },
      },
      {
        id: 'fs_d6_totem_mut',
        name: 'Cổ Vật Vũ Trụ ×1',
        emoji: '🌌',
        rarity: 'UR',
        costTokens: 98,
        maxBuys: 2,
        shortDesc: 'Quay chỉ số SR+ & mở cơ hội VIP!',
        visualKind: 'special',
        reward: { cosmicRelics: 1 },
      },
      {
        id: 'fs_d6_pet_fox',
        name: 'Cáo Lửa [SR]',
        emoji: '🦊',
        rarity: 'SR',
        costTokens: 115,
        maxBuys: 1,
        shortDesc: '+3% Vàng & +3% XP vĩnh viễn',
        visualKind: 'cosmetic',
        visualRefId: 'pet_fox',
        reward: { cosmetic: 'pet_fox' },
      },
      {
        id: 'fs_d6_pet_unicorn',
        name: 'Kỳ Lân Con [SSR]',
        emoji: '🦄',
        rarity: 'SSR',
        costTokens: 210,
        maxBuys: 1,
        shortDesc: 'Thú cưng +3% Vàng · +5% XP duy nhất Thứ 7!',
        visualKind: 'cosmetic',
        visualRefId: 'pet_unicorn',
        reward: { cosmetic: 'pet_unicorn' },
      },
    ],
  },

  // ==========================================================================
  // NGÀY 7 (CHỦ NHẬT): 👑 ĐẠI TIỆC HOÀNG GIA — HẦM KHO BÁU CHỌN 1/3 THUẦN NGẪU NHIÊN
  // ==========================================================================
  {
    dayIndex: 6,
    dayNumber: 7,
    weekdayLabel: 'Chủ Nhật',
    weekdayShort: 'CN',
    id: 'day7_sunday_royal_vault',
    mechanic: 'royal_vault',
    mechanicLabel: '👑 Hầm Kho Báu Hoàng Gia (Chọn 1/3 Thuần Ngẫu Nhiên)',
    mechanicHowTo:
      'Mỗi lượt chọn mở 1 trong 3 Chiếc Rương Hoàng Gia bí ẩn (sau đó hé lộ cả 2 rương còn lại!). Thuần ngẫu nhiên — có cơ hội hiếm nổ Cánh Phượng Hoàng [SSR] hoặc Cần Huyết Ngọc [SSR]!',
    title: 'Đại Tiệc Chủ Nhật — Hầm Kho Báu Hoàng Gia',
    shortTitle: 'Đại Tiệc Hoàng Gia',
    subtitle: 'Siêu lễ hội lớn nhất tuần! Mở Rương Pick-3 săn Cánh Phượng Hoàng [SSR], Cần Huyết Ngọc [SSR], Mồi Long Châu & hưởng SIÊU BUFF 4 TRONG 1!',
    emoji: '👑',
    accent: '#fde047',
    accentSecondary: '#ec4899',
    bannerGradient: 'linear-gradient(135deg, #2e1065 0%, #701a75 38%, #be123c 72%, #d97706 100%)',
    productFocusLabel: '👑 Cánh & Trang Bị SSR · 🔮 Mồi Long Châu · Siêu Quà Tổng Hợp Chủ Nhật',
    starterFreePlays: 0,
    maxExtraPlaysPerDay: 12,
    extraPlayCostTokens: 25,
    extraPlayCostGems: 20,
    scoreUnit: 'Vương Ấn',
    scoreEmoji: '👑',
    buff: {
      badge: '👑 +20% Bán Cá · +15% Hiếm · +20% DMG Boss',
      summary: 'SIÊU BUFF CHỦ NHẬT: +20% Vàng bán cá · +15% Cá Hiếm · +20% Sát Thương Thủy Quái · +20% Điểm Vé!',
      sellBonus: 0.2,
      rareBonus: 0.15,
      bossDmgBonus: 0.2,
      eventProgressBonus: 0.2,
    },
    showcase: [
      { id: 'sc_d7_1', name: 'Cánh Phượng Hoàng', shortLabel: 'Cánh Phượng Hoàng', rarity: 'SSR', kind: 'cosmetic', refId: 'wings_phoenix', emoji: '🔥', tag: 'Siêu Lộc / Shop' },
      { id: 'sc_d7_2', name: 'Cần Huyết Ngọc Liệt Hỏa', shortLabel: 'Cần Huyết Ngọc', rarity: 'SSR', kind: 'rod', refId: 'rod_ruby', emoji: '🔴', tag: 'Siêu Lộc / Shop' },
      { id: 'sc_d7_3', name: 'Phao Vương Miện Hoàng Kim', shortLabel: 'Phao Vương Miện', rarity: 'SSR', kind: 'bobber', refId: 'bobber_crown', emoji: '👑', tag: 'Mốc 4' },
      { id: 'sc_d7_4', name: 'Giày Cánh Thần Hermes', shortLabel: 'Giày Hermes', rarity: 'SSR', kind: 'cosmetic', refId: 'shoes_hermes_wings', emoji: '🪽', tag: 'Mốc 3' },
    ],
    missions: [
      {
        id: 'd7_m1',
        title: 'Câu 10 con cá mừng Chủ Nhật',
        hint: 'Hôm nay hưởng trọn Siêu Buff +15% Hiếm & +20% Bán Cá!',
        icon: '👑',
        track: 'fish',
        target: 10,
        freePlays: 1,
        scoreBonus: 45,
        reward: { gold: 1800, gems: 15, eventTokens: 15 },
      },
      {
        id: 'd7_m2',
        title: 'Bán cá thu về 3.500 Vàng',
        hint: 'Bán cá hôm nay nhận thêm +20% Vàng cực hời!',
        icon: '💰',
        track: 'sell_gold',
        target: 3500,
        freePlays: 1,
        scoreBonus: 55,
        reward: { shells: 5, items: { bait_dragon_blood: 2 } },
      },
      {
        id: 'd7_m3',
        title: 'Tham gia Săn Boss / Đấu 1v1 / Sự Kiện 3 lượt',
        hint: 'Sát thương Thủy Quái tăng +20% suốt Chủ Nhật!',
        icon: '🐉',
        track: 'event_play',
        target: 3,
        freePlays: 1,
        scoreBonus: 65,
        reward: { blessingKind: 'golden_feast', blessingQty: 1, gems: 20, eventTokens: 20 },
      },
    ],
    milestones: [
      {
        index: 0,
        scoreReq: 90,
        label: 'Mốc 1',
        name: 'Tiếp Tế Chủ Nhật',
        emoji: '🦐',
        rarity: 'R',
        rewardText: '900🪙 · Mồi Sứa ×3 · +2🐚',
        visualKind: 'bait',
        visualRefId: 'bait_glow',
        reward: { gold: 900, items: { bait_glow: 3 }, shells: 2 },
      },
      {
        index: 1,
        scoreReq: 210,
        label: 'Mốc 2',
        name: 'Hộp Nguyên Liệu Rèn',
        emoji: '⚒️',
        rarity: 'SR',
        rewardText: '1.800🪙 · +8💎 · Đá Titan ×2 · Dầu Vực Thẳm ×1',
        visualKind: 'material',
        visualRefId: 'fuel_abyss_oil',
        reward: { gold: 1800, gems: 8, rodMaterials: { mat_titanium_ring: 2, fuel_abyss_oil: 1 } },
      },
      {
        index: 2,
        scoreReq: 360,
        label: 'Mốc 3',
        name: 'Bùa Hộ Mệnh & Mồi Quý',
        emoji: '🛡️',
        rarity: 'SR',
        rewardText: '2.800🪙 · Bùa Bảo Hộ ×1 · Mồi Kim Thiền ×2 · +15🎫',
        visualKind: 'material',
        visualRefId: 'mat_protect_charm',
        reward: { gold: 2800, items: { bait_gold: 2 }, rodMaterials: { mat_protect_charm: 1 }, eventTokens: 15 },
      },
      {
        index: 3,
        scoreReq: 540,
        label: 'Mốc 4 · Tinh Hoa',
        name: 'Rương Vương Ấn Chủ Nhật',
        emoji: '👑',
        rarity: 'SSR',
        rewardText: '4.500🪙 · +20💎 · 🔮 Cổ Vật ×1 · Vảy Rồng ×1 · +25🎫',
        visualKind: 'material',
        visualRefId: 'mat_dragon_scale',
        reward: { gold: 4500, gems: 20, enchantRelics: 1, rodMaterials: { mat_dragon_scale: 1 }, eventTokens: 25 },
      },
    ],
    flashShop: [
      {
        id: 'fs_d7_abyss',
        name: 'Mồi Long Châu ×3',
        emoji: '🔮',
        rarity: 'MYTHIC',
        costTokens: 65,
        maxBuys: 2,
        shortDesc: 'Bảo châu đánh thức Thần Ngư 0.00001%!',
        visualKind: 'bait',
        visualRefId: 'bait_abyss',
        reward: { items: { bait_abyss: 3 } },
      },
      {
        id: 'fs_d7_feast',
        name: 'Tiệc Thính Hoàng Kim ×2',
        emoji: '✨',
        rarity: 'SSR',
        costTokens: 45,
        maxBuys: 2,
        shortDesc: 'Mở tiệc phòng -15% chờ cắn · +16% Vàng!',
        visualKind: 'special',
        reward: { blessingKind: 'golden_feast', blessingQty: 2, gems: 12 },
      },
      {
        id: 'fs_d7_wings',
        name: 'Cánh Phượng Hoàng [SSR]',
        emoji: '🔥',
        rarity: 'SSR',
        costTokens: 195,
        maxBuys: 1,
        shortDesc: '+9% Tốc · +2% Vàng · Siêu ưu đãi Chủ Nhật!',
        visualKind: 'cosmetic',
        visualRefId: 'wings_phoenix',
        reward: { cosmetic: 'wings_phoenix' },
      },
      {
        id: 'fs_d7_rod_ruby',
        name: 'Cần Huyết Ngọc [SSR]',
        emoji: '🔴',
        rarity: 'SSR',
        costTokens: 235,
        maxBuys: 1,
        shortDesc: 'Cần Huyết Ngọc Liệt Hỏa duy nhất Chủ Nhật!',
        visualKind: 'rod',
        visualRefId: 'rod_ruby',
        reward: { rod: 'rod_ruby' },
      },
    ],
  },
];

export const DAILY_EVENT_BY_ID: Record<DailyEventId, DailyEventDef> = Object.fromEntries(
  DAILY_EVENTS_7.map((e) => [e.id, e]),
) as Record<DailyEventId, DailyEventDef>;

/** Lấy chỉ số ngày trong chu kỳ 7 ngày (0 = Thứ 2 .. 6 = Chủ Nhật) theo giờ máy người chơi */
export function getDailyEventIndex(nowMs: number = Date.now()): number {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const d = new Date(safeNow);
  return (d.getDay() + 6) % 7;
}

/** Lấy sự kiện 1 ngày ĐANG DIỄN RA hôm nay (00:00 → 23:59:59) */
export function getTodayDailyEvent(nowMs: number = Date.now()): DailyEventDef {
  return DAILY_EVENTS_7[getDailyEventIndex(nowMs)] ?? DAILY_EVENTS_7[0];
}

/** Lấy sự kiện 1 ngày của ngày mai (để hiển thị hẹn giờ hấp dẫn!) */
export function getTomorrowDailyEvent(nowMs: number = Date.now()): DailyEventDef {
  const nextIdx = (getDailyEventIndex(nowMs) + 1) % DAILY_EVENTS_7.length;
  return DAILY_EVENTS_7[nextIdx] ?? DAILY_EVENTS_7[0];
}

/** Thời gian (ms) còn lại cho đến 00:00 kết thúc sự kiện hôm nay & chuyển sang ngày mới */
export function getDailyEventRemainingMs(nowMs: number = Date.now()): number {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  return Math.max(0, nextMidnight(safeNow) - safeNow);
}

/** Khoảng thời gian (ms) tính từ hiện tại đến lúc 00:00 mở khóa 1 ngày cụ thể trong chu kỳ 7 ngày */
export function getMsUntilDailyEvent(targetDayIndex: number, nowMs: number = Date.now()): number {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const todayIdx = getDailyEventIndex(safeNow);
  const deltaDays = ((targetDayIndex - todayIdx) % 7 + 7) % 7;
  if (deltaDays === 0) return 0;
  return getDailyEventRemainingMs(safeNow) + (deltaDays - 1) * 86_400_000;
}

/** Định dạng đồng hồ đếm ngược 24h sắc nét (`HH:MM:SS`) */
export function formatDailyEventClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Lấy trực tiếp thông số buff toàn thế giới của sự kiện đang diễn ra hôm nay */
export function getActiveDailyEventBuff(nowMs: number = Date.now()): DailyEventWorldBuff {
  return getTodayDailyEvent(nowMs).buff;
}
