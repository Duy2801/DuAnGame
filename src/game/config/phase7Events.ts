import type {
  CosmeticSlot,
  DuelOpponentSpec,
  FishingMapId,
  PlayableChibiId,
  TimedMapId,
  WeatherTotemId,
} from '../types';
import { EVENT_ZONE_TELEPORT, MAP_DISPLAY_NAME } from './events';

// ============================================================================
// 🐉 1. SĂN THỦY QUÁI ĐẠI DƯƠNG (WORLD SEA BOSS RAID — XOAY VÒNG 15 PHÚT)
// ============================================================================

export const SEA_BOSS_CYCLE_MS = 15 * 60_000;

export interface SeaBossMilestoneDef {
  index: number;
  pct: number; // 0.2 | 0.5 | 0.85
  label: string;
  gold: number;
  tokens: number;
  points: number;
  baitId: string;
  baitQty: number;
}

export interface SeaBossDef {
  id: string;
  name: string;
  title: string;
  mapId: FishingMapId;
  mapName: string;
  zoneId: number;
  zoneName: string;
  maxHp: number;
  badge: string;
  emoji: string;
  color: string;
  accent: string;
  milestones: [SeaBossMilestoneDef, SeaBossMilestoneDef, SeaBossMilestoneDef];
  defeatReward: {
    gold: number;
    gems: number;
    bossScales: number;
    tokens: number;
    points: number;
    enchantRelics: number;
  };
}

export const SEA_BOSS_ROSTER: SeaBossDef[] = [
  {
    id: 'sea_boss_azure_dragon',
    name: 'Thủy Long Vịnh Xanh',
    title: 'Long Thần Vực Thẳm',
    mapId: 'lake',
    mapName: MAP_DISPLAY_NAME.lake,
    zoneId: 3,
    zoneName: 'Vực Thẳm Lòng Hồ',
    maxHp: 1800,
    badge: '💧',
    emoji: '🐉',
    color: '#38bdf8',
    accent: '#0284c7',
    milestones: [
      { index: 0, pct: 0.2, label: 'Mốc 20%', gold: 800, tokens: 15, points: 50, baitId: 'bait_shrimp', baitQty: 4 },
      { index: 1, pct: 0.5, label: 'Mốc 50%', gold: 1600, tokens: 25, points: 90, baitId: 'bait_squid', baitQty: 4 },
      { index: 2, pct: 0.85, label: 'Mốc 85%', gold: 2800, tokens: 40, points: 140, baitId: 'bait_gold', baitQty: 2 },
    ],
    defeatReward: { gold: 4500, gems: 18, bossScales: 3, tokens: 65, points: 220, enchantRelics: 1 },
  },
  {
    id: 'sea_boss_coral_kraken',
    name: 'Kraken Đảo San Hô',
    title: 'Bạch Tuộc Xác Tàu Cổ',
    mapId: 'coral_island',
    mapName: MAP_DISPLAY_NAME.coral_island,
    zoneId: 8,
    zoneName: 'Xác Tàu Hải Tặc Cổ',
    maxHp: 2800,
    badge: '🐙',
    emoji: '🐙',
    color: '#a855f7',
    accent: '#7c3aed',
    milestones: [
      { index: 0, pct: 0.2, label: 'Mốc 20%', gold: 1100, tokens: 20, points: 65, baitId: 'bait_squid', baitQty: 5 },
      { index: 1, pct: 0.5, label: 'Mốc 50%', gold: 2200, tokens: 35, points: 110, baitId: 'bait_glow', baitQty: 4 },
      { index: 2, pct: 0.85, label: 'Mốc 85%', gold: 3800, tokens: 50, points: 170, baitId: 'bait_gold', baitQty: 3 },
    ],
    defeatReward: { gold: 6500, gems: 25, bossScales: 4, tokens: 85, points: 280, enchantRelics: 1 },
  },
  {
    id: 'sea_boss_crimson_dragon',
    name: 'Xích Long Đèn Lồng',
    title: 'Hỏa Long Cổ Trấn',
    mapId: 'lantern_town',
    mapName: MAP_DISPLAY_NAME.lantern_town,
    zoneId: 13,
    zoneName: 'Đảo Hoa Sen Cổ Trấn',
    maxHp: 3600,
    badge: '🐉',
    emoji: '🔥',
    color: '#f97316',
    accent: '#ea580c',
    milestones: [
      { index: 0, pct: 0.2, label: 'Mốc 20%', gold: 1500, tokens: 25, points: 80, baitId: 'bait_glow', baitQty: 5 },
      { index: 1, pct: 0.5, label: 'Mốc 50%', gold: 3000, tokens: 40, points: 135, baitId: 'bait_gold', baitQty: 3 },
      { index: 2, pct: 0.85, label: 'Mốc 85%', gold: 5000, tokens: 60, points: 200, baitId: 'bait_dragon_blood', baitQty: 2 },
    ],
    defeatReward: { gold: 8500, gems: 32, bossScales: 5, tokens: 105, points: 340, enchantRelics: 2 },
  },
  {
    id: 'sea_boss_frost_leviathan',
    name: 'Leviathan Băng Giá',
    title: 'Cự Kình Sông Băng',
    mapId: 'aurora_fjord',
    mapName: MAP_DISPLAY_NAME.aurora_fjord,
    zoneId: 18,
    zoneName: 'Vực Thẳm Sông Băng Vĩnh Cửu',
    maxHp: 4500,
    badge: '❄️',
    emoji: '🐋',
    color: '#22d3ee',
    accent: '#0891b2',
    milestones: [
      { index: 0, pct: 0.2, label: 'Mốc 20%', gold: 2000, tokens: 30, points: 95, baitId: 'bait_gold', baitQty: 3 },
      { index: 1, pct: 0.5, label: 'Mốc 50%', gold: 4000, tokens: 50, points: 160, baitId: 'bait_dragon_blood', baitQty: 2 },
      { index: 2, pct: 0.85, label: 'Mốc 85%', gold: 6500, tokens: 75, points: 240, baitId: 'bait_abyss', baitQty: 1 },
    ],
    defeatReward: { gold: 11000, gems: 45, bossScales: 6, tokens: 130, points: 420, enchantRelics: 2 },
  },
];

export const SEA_BOSS_BY_ID: Record<string, SeaBossDef> = Object.fromEntries(
  SEA_BOSS_ROSTER.map((b) => [b.id, b]),
);

export interface ActiveSeaBossSchedule {
  active: true;
  cycleId: string;
  cycleIndex: number;
  boss: SeaBossDef;
  nextBoss: SeaBossDef;
  remainingMs: number;
  endsInSec: number;
  mapId: FishingMapId;
  zoneId: number;
  teleport: { map: FishingMapId; x: number; y: number };
}

/** Luôn trả về 1 Thủy Quái đang hoạt động xoay vòng cố định mỗi 15 phút */
export function getActiveSeaBossSchedule(nowMs: number = Date.now()): ActiveSeaBossSchedule {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const cycleIndex = Math.floor(safeNow / SEA_BOSS_CYCLE_MS);
  const offsetMs = ((safeNow % SEA_BOSS_CYCLE_MS) + SEA_BOSS_CYCLE_MS) % SEA_BOSS_CYCLE_MS;
  const remainingMs = Math.max(0, SEA_BOSS_CYCLE_MS - offsetMs);
  const idx = ((cycleIndex % SEA_BOSS_ROSTER.length) + SEA_BOSS_ROSTER.length) % SEA_BOSS_ROSTER.length;
  const boss = SEA_BOSS_ROSTER[idx];
  const nextBoss = SEA_BOSS_ROSTER[(idx + 1) % SEA_BOSS_ROSTER.length];
  return {
    active: true,
    cycleId: `seaboss_${cycleIndex}_${boss.id}`,
    cycleIndex,
    boss,
    nextBoss,
    remainingMs,
    endsInSec: Math.ceil(remainingMs / 1000),
    mapId: boss.mapId,
    zoneId: boss.zoneId,
    teleport: EVENT_ZONE_TELEPORT(boss.zoneId),
  };
}

// ============================================================================
// ⚔️ 2. THÁCH ĐẤU CẦN THỦ 1v1 (FISHING CLASH DUEL — BEST OF 3 / TỔNG ĐIỂM)
// ============================================================================

export const DUEL_ROUNDS = 3;
export const DUEL_STAKES = [0, 500, 2000] as const;
export type DuelStakeGold = (typeof DUEL_STAKES)[number];

export interface DuelNpcMaster extends Omit<DuelOpponentSpec, 'stakeGold'> {
  tierLabel: string;
  tierColor: string;
  zoneHint: string;
  recommendedStake: DuelStakeGold;
}

export const DUEL_NPC_MASTERS: DuelNpcMaster[] = [
  {
    id: 'npc_duel_titeo',
    name: 'Tí Tẹo Bờ Hồ',
    chibiId: 'm_casual',
    gender: 'm',
    level: 6,
    rodId: 'rod_wood',
    cosmetics: {
      hat: 'hat_cap',
      top: 'top_tee',
      bottom: 'bottom_shorts',
      shoes: 'shoes_sneaker',
      back: 'back_creel',
    },
    power: 1.0,
    isNpc: true,
    title: 'Tập Sự Câu Cá',
    badge: '🌱',
    mapId: 'lake',
    tierLabel: 'Tân Thủ',
    tierColor: '#4ade80',
    zoneHint: 'Vịnh Thanh Bình',
    recommendedStake: 0,
  },
  {
    id: 'npc_duel_cout',
    name: 'Cô Út Phố Hội',
    chibiId: 'f_kimono',
    gender: 'f',
    level: 18,
    rodId: 'rod_pearl',
    cosmetics: {
      hat: 'hat_lotus_band',
      top: 'top_kimono_summer',
      bottom: 'bottom_skirt',
      shoes: 'shoes_sandals',
      back: 'back_panda_pack',
      wings: 'wings_sakura',
      pet: 'pet_fox_snow',
    },
    power: 1.32,
    isNpc: true,
    title: 'Nghệ Nhân Hoa Đăng',
    badge: '🏮',
    mapId: 'lantern_town',
    tierLabel: 'Khá',
    tierColor: '#38bdf8',
    zoneHint: 'Cổ Trấn Hoa Đăng',
    recommendedStake: 500,
  },
  {
    id: 'npc_duel_ongnam',
    name: 'Ông Năm Cần Thủ',
    chibiId: 'm_angler',
    gender: 'm',
    level: 28,
    rodId: 'rod_gold',
    cosmetics: {
      hat: 'hat_nonla',
      top: 'top_angler_vest',
      bottom: 'bottom_waders',
      shoes: 'shoes_boots',
      back: 'back_creel',
      face: 'face_angler_shades',
      pet: 'pet_husky',
    },
    power: 1.65,
    isNpc: true,
    title: 'Chủ Tiệm Câu',
    badge: '👴',
    mapId: 'lake',
    tierLabel: 'Cao Thủ',
    tierColor: '#a78bfa',
    zoneHint: 'Vực Thẳm Lòng Hồ',
    recommendedStake: 500,
  },
  {
    id: 'npc_duel_tiennu',
    name: 'Tiên Nữ Ngọc Trai',
    chibiId: 'f_sailor',
    gender: 'f',
    level: 38,
    rodId: 'rod_valkyrie',
    cosmetics: {
      hat: 'hat_coral_tiara',
      top: 'top_princess',
      bottom: 'bottom_pleat',
      shoes: 'shoes_glass',
      neck: 'neck_pearl_strand',
      wings: 'wings_rainbow',
      pet: 'pet_unicorn',
    },
    power: 2.0,
    isNpc: true,
    title: 'Thánh Hậu Ngọc Trai',
    badge: '🐚',
    mapId: 'coral_island',
    tierLabel: 'Tinh Anh',
    tierColor: '#f472b6',
    zoneHint: 'Đền Ngọc Trai',
    recommendedStake: 500,
  },
  {
    id: 'npc_duel_captain',
    name: 'Thuyền Trưởng Hải Tặc',
    chibiId: 'm_captain',
    gender: 'm',
    level: 48,
    rodId: 'rod_poseidon',
    cosmetics: {
      hat: 'hat_pirate',
      top: 'top_captain_coat',
      bottom: 'bottom_cargo',
      shoes: 'shoes_boots',
      back: 'back_treasure_chest',
      wings: 'wings_dragon',
      pet: 'pet_dragon_dark',
    },
    power: 2.38,
    isNpc: true,
    title: 'Chúa Tể Hải Tặc',
    badge: '🏴‍☠️',
    mapId: 'coral_island',
    tierLabel: 'Đại Sư',
    tierColor: '#fb923c',
    zoneHint: 'Xác Tàu Hải Tặc Cổ',
    recommendedStake: 2000,
  },
  {
    id: 'npc_duel_empress',
    name: 'Long Vương Cực Quang',
    chibiId: 'f_lotus',
    gender: 'f',
    level: 62,
    rodId: 'rod_genesis',
    cosmetics: {
      hat: 'hat_aurora_halo',
      top: 'top_aurora_empress',
      bottom: 'bottom_nebula_skirt',
      shoes: 'shoes_aurora_royal',
      back: 'back_aurora_orb',
      neck: 'neck_ocean_heart',
      wings: 'wings_galaxy_ribbon',
      pet: 'pet_solar_phoenix',
    },
    power: 2.85,
    isNpc: true,
    title: 'Long Vương Biển Cả',
    badge: '👑',
    mapId: 'aurora_fjord',
    tierLabel: 'Thần Thoại',
    tierColor: '#fde047',
    zoneHint: 'Vịnh Cực Quang',
    recommendedStake: 2000,
  },
];

// ============================================================================
// 🏴‍☠️ 3. SĂN KHO BÁU TRÔI DẠT & CHAI THƯ BIỂN (DRIFTING SALVAGE WAVE)
// ============================================================================

export const SALVAGE_WAVE_MS = 5 * 60_000;
export const SALVAGE_SURGE_CYCLE_MS = 15 * 60_000;
export const SALVAGE_SURGE_ACTIVE_MS = 6 * 60_000;
export const GOLDEN_SPOT_DURATION_MS = 3 * 60_000;

export interface DriftingSalvageWaveInfo {
  waveId: string;
  waveIndex: number;
  countPerMap: number;
  surgeActive: boolean;
  surgeMult: number;
  endsInSec: number;
  nextSurgeInSec: number;
  waveRemainingSec: number;
  goldenSpotChance: number;
}

/** Chu kỳ Kho Báu Trôi Dạt: luôn có 4 điểm/map đổi vị trí mỗi 5 phút + Cơn Sóng ×2 kéo dài 6 phút mỗi 15 phút */
export function getDriftingSalvageWave(nowMs: number = Date.now()): DriftingSalvageWaveInfo {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const waveIndex = Math.floor(safeNow / SALVAGE_WAVE_MS);
  const waveOffset = ((safeNow % SALVAGE_WAVE_MS) + SALVAGE_WAVE_MS) % SALVAGE_WAVE_MS;
  const surgeOffset = ((safeNow % SALVAGE_SURGE_CYCLE_MS) + SALVAGE_SURGE_CYCLE_MS) % SALVAGE_SURGE_CYCLE_MS;
  const surgeActive = surgeOffset < SALVAGE_SURGE_ACTIVE_MS;
  const endsInSec = surgeActive
    ? Math.ceil((SALVAGE_SURGE_ACTIVE_MS - surgeOffset) / 1000)
    : Math.ceil((SALVAGE_SURGE_CYCLE_MS - surgeOffset) / 1000);

  return {
    waveId: `salvage_w${waveIndex}`,
    waveIndex,
    countPerMap: surgeActive ? 4 : 3,
    surgeActive,
    surgeMult: surgeActive ? 2 : 1,
    endsInSec,
    nextSurgeInSec: surgeActive ? 0 : endsInSec,
    waveRemainingSec: Math.ceil((SALVAGE_WAVE_MS - waveOffset) / 1000),
    goldenSpotChance: surgeActive ? 0.55 : 0.35,
  };
}

// ============================================================================
// 🎫 4. VÉ SỰ KIỆN MÙA 10 MỐC (EVENT PASS) & SHOP XU SỰ KIỆN
// ============================================================================

export interface EventRewardBundle {
  gold?: number;
  gems?: number;
  shells?: number;
  tokens?: number;
  enchantRelics?: number;
  cosmicRelics?: number;
  chumBuckets?: number;
  bossScales?: number;
  salvageParts?: number;
  items?: Record<string, number>;
  totemId?: WeatherTotemId;
  totemQty?: number;
  warpMapId?: TimedMapId;
  cosmeticId?: string;
  titleId?: string;
}

export interface EventPassTierDef {
  tier: number; // 0..9
  pointsReq: number;
  name: string;
  emoji: string;
  rarity: 'N' | 'R' | 'SR' | 'SSR' | 'UR' | 'MYTHIC';
  rewardText: string;
  reward: EventRewardBundle;
}

export const EVENT_PASS_TIERS: EventPassTierDef[] = [
  {
    tier: 0,
    pointsReq: 100,
    name: 'Túi Khởi Hành',
    emoji: '🦐',
    rarity: 'N',
    rewardText: '+1.200🪙 · +6 Tôm · +15🎫',
    reward: { gold: 1200, tokens: 15, items: { bait_shrimp: 6 } },
  },
  {
    tier: 1,
    pointsReq: 250,
    name: 'Khoáng Ngọc Sơ Khai',
    emoji: '🔮',
    rarity: 'R',
    rewardText: '+2.000🪙 · +15💎 · +1 Cổ Vật',
    reward: { gold: 2000, gems: 15, enchantRelics: 1 },
  },
  {
    tier: 2,
    pointsReq: 450,
    name: 'Lọ Sứa Dạ Quang',
    emoji: '🪼',
    rarity: 'R',
    rewardText: '+4 Sứa · +2 Xô Thính · +25🎫',
    reward: { tokens: 25, chumBuckets: 2, items: { bait_glow: 4 } },
  },
  {
    tier: 3,
    pointsReq: 700,
    name: 'Vật Tổ Nhật Quang',
    emoji: '☀️',
    rarity: 'SR',
    rewardText: '+1 Vật Tổ Nắng · +3.000🪙',
    reward: { gold: 3000, totemId: 'totem_sun', totemQty: 1 },
  },
  {
    tier: 4,
    pointsReq: 1000,
    name: 'Vé Cổng Hoàng Hôn',
    emoji: '🌅',
    rarity: 'SR',
    rewardText: 'Vé Hoàng Hôn 15p · +25💎 · +35🎫',
    reward: { gems: 25, tokens: 35, warpMapId: 'sunset_mirage' },
  },
  {
    tier: 5,
    pointsReq: 1300,
    name: 'Hộp Kim Thiền & Cổ Vật',
    emoji: '🐝',
    rarity: 'SSR',
    rewardText: '+3 Kim Thiền · +2 Cổ Vật · +4🐚',
    reward: { shells: 4, enchantRelics: 2, items: { bait_gold: 3 } },
  },
  {
    tier: 6,
    pointsReq: 1600,
    name: 'Kính Cực Quang',
    emoji: '🕶️',
    rarity: 'SR',
    rewardText: 'Kính Cực Quang · +4.000🪙',
    reward: { gold: 4000, cosmeticId: 'face_aurora_shades' },
  },
  {
    tier: 7,
    pointsReq: 1900,
    name: 'Báu Vật Vũ Trụ',
    emoji: '🌌',
    rarity: 'UR',
    rewardText: '+1 Vật Tổ Đột Biến · +1 Cổ Vật Vũ Trụ',
    reward: { totemId: 'totem_mutation', totemQty: 1, cosmicRelics: 1 },
  },
  {
    tier: 8,
    pointsReq: 2200,
    name: 'Huyết Tinh Hải Vương',
    emoji: '🩸',
    rarity: 'UR',
    rewardText: '+2 Huyết Tinh · +45💎 · +60🎫',
    reward: { gems: 45, tokens: 60, items: { bait_dragon_blood: 2 } },
  },
  {
    tier: 9,
    pointsReq: 2500,
    name: 'Quả Cầu Cực Quang',
    emoji: '👑',
    rarity: 'MYTHIC',
    rewardText: 'Quả Cầu Cực Quang · +100💎 · Danh Hiệu',
    reward: { gems: 100, cosmeticId: 'back_aurora_orb', titleId: 'title_mutation_hunter' },
  },
];

export interface EventShopItemDef {
  id: string;
  name: string;
  emoji: string;
  rarity: 'N' | 'R' | 'SR' | 'SSR' | 'UR' | 'MYTHIC';
  costTokens: number;
  /** null = không giới hạn lượt mua */
  maxBuys: number | null;
  shortDesc: string;
  reward: EventRewardBundle;
}

export const EVENT_TOKEN_SHOP: EventShopItemDef[] = [
  {
    id: 'ev_shop_shrimp',
    name: 'Gói Mồi Tôm ×8',
    emoji: '🦐',
    rarity: 'R',
    costTokens: 20,
    maxBuys: null,
    shortDesc: '+8 Mồi Tôm Bạc',
    reward: { items: { bait_shrimp: 8 } },
  },
  {
    id: 'ev_shop_gold_bait',
    name: 'Mồi Kim Thiền ×3',
    emoji: '🐝',
    rarity: 'SSR',
    costTokens: 45,
    maxBuys: 5,
    shortDesc: '+3 Mồi Kim Thiền',
    reward: { items: { bait_gold: 3 } },
  },
  {
    id: 'ev_shop_relic',
    name: 'Cổ Vật Phù Phép ×2',
    emoji: '🔮',
    rarity: 'SR',
    costTokens: 55,
    maxBuys: 4,
    shortDesc: '+2 Cổ Vật Phù Phép',
    reward: { enchantRelics: 2 },
  },
  {
    id: 'ev_shop_cosmic',
    name: 'Cổ Vật Vũ Trụ ×1',
    emoji: '🌌',
    rarity: 'UR',
    costTokens: 110,
    maxBuys: 3,
    shortDesc: '+1 Cổ Vật Vũ Trụ (SR+)',
    reward: { cosmicRelics: 1 },
  },
  {
    id: 'ev_shop_totem_mut',
    name: 'Vật Tổ Đột Biến ×1',
    emoji: '🌈',
    rarity: 'SSR',
    costTokens: 75,
    maxBuys: 3,
    shortDesc: '×2.2 Đột Biến · 10 phút',
    reward: { totemId: 'totem_mutation', totemQty: 1 },
  },
  {
    id: 'ev_shop_warp_sunset',
    name: 'Vé Hoàng Hôn (15p)',
    emoji: '🌅',
    rarity: 'SR',
    costTokens: 40,
    maxBuys: null,
    shortDesc: 'Mở Đảo Ảo Ảnh 15p',
    reward: { warpMapId: 'sunset_mirage' },
  },
  {
    id: 'ev_shop_warp_starfall',
    name: 'Vé Sao Băng (15p)',
    emoji: '🌠',
    rarity: 'UR',
    costTokens: 50,
    maxBuys: null,
    shortDesc: 'Mở Đầm Sao Băng 15p',
    reward: { warpMapId: 'starfall_abyss' },
  },
  {
    id: 'ev_shop_wings_sunburst',
    name: 'Cánh Phượng Dương',
    emoji: '🔥',
    rarity: 'MYTHIC',
    costTokens: 220,
    maxBuys: 1,
    shortDesc: '+22% Tốc · +10% Vàng',
    reward: { cosmeticId: 'wings_sunburst' },
  },
];

export const EVENT_SHOP_BY_ID: Record<string, EventShopItemDef> = Object.fromEntries(
  EVENT_TOKEN_SHOP.map((it) => [it.id, it]),
);

// Helper type re-export cho các consumer dùng chung mà không cần import nhiều file
export type { CosmeticSlot, PlayableChibiId };
