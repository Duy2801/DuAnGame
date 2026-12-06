import type {
  CosmeticSlot,
  DuelOpponentSpec,
  FishingMapId,
  PlayableChibiId,
  TimedMapId,
  WeatherTotemId,
} from '../types';
import { EVENT_ZONE_TELEPORT, MAP_DISPLAY_NAME } from './events';
import type { RodMaterialId } from './rodUpgrade';
import type { RodRarity } from './shops';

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

export interface BossRodTierDrop {
  rarity: Extract<RodRarity, 'SR' | 'SSR' | 'UR' | 'MYTHIC'>;
  /** Tỉ lệ rơi (0..1) khi mở Rương Lớn / Hạ Boss (chưa tính hệ số may mắn) */
  chance: number;
  rodIds: string[];
}

export interface BossRareItemEntry {
  kind: 'material' | 'enchant_relic' | 'cosmic_relic' | 'totem' | 'bait' | 'chum';
  id: string;
  qty: number;
  weight: number;
  label: string;
  emoji: string;
  rarity: RodRarity;
}

export interface BossLootTableDef {
  tier: 1 | 2 | 3 | 4;
  tierLabel: string;
  /** Danh sách cần câu hiếm có thể rơi theo phẩm cấp (cần vĩnh viễn, ưu tiên cần chưa sở hữu) */
  rodDrops: BossRodTierDrop[];
  /** Tỉ lệ rơi trực tiếp Cần Hiếm trong mỗi cú câu trúng Thủy Quái (0..1) */
  catchHitRodChance: number;
  /** Tỉ lệ rơi Vật Phẩm Hiếm trong mỗi cú câu trúng Thủy Quái (0..1) */
  catchHitItemChance: number;
  /** Số lượt roll Vật Phẩm Hiếm khi hạ Boss / mở Rương Lớn */
  defeatItemRolls: number;
  /** Vật phẩm hiếm có trọng số rơi (Nguyên liệu cường hóa cần, Cổ vật, Vật Tổ, Mồi cao cấp, Thính) */
  rareItems: BossRareItemEntry[];
  /** Tỉ lệ rơi Thời trang / Thú cưng hiếm đặc trưng của Boss khi hạ Boss / mở Rương Lớn */
  cosmeticChance: number;
  cosmeticIds: string[];
}

export interface BossBonusDropEntry {
  kind: 'rod' | 'cosmetic' | 'material' | 'enchant_relic' | 'cosmic_relic' | 'totem' | 'bait' | 'chum';
  id: string;
  name: string;
  emoji: string;
  rarity: RodRarity;
  qty: number;
  isNew?: boolean;
  convertedText?: string;
}

export const BOSS_LOOT_TABLES_BY_TIER: Record<1 | 2 | 3 | 4, BossLootTableDef> = {
  1: {
    tier: 1,
    tierLabel: 'Bậc I · Thủy Uyên',
    rodDrops: [
      { rarity: 'SR', chance: 0.045, rodIds: ['rod_pearl', 'rod_emerald_mist', 'rod_crystal'] },
      { rarity: 'SSR', chance: 0.0125, rodIds: ['rod_sapphire', 'rod_jade'] },
      { rarity: 'UR', chance: 0.0025, rodIds: ['rod_dragon'] },
    ],
    catchHitRodChance: 0.0048,
    catchHitItemChance: 0.09,
    defeatItemRolls: 1,
    rareItems: [
      { kind: 'material', id: 'mat_titanium_ring', qty: 1, weight: 28, label: 'Khoen Titan Chịu Lực', emoji: '💍', rarity: 'SR' },
      { kind: 'material', id: 'mat_protect_charm', qty: 1, weight: 22, label: 'Bùa Bảo Toàn Rèn', emoji: '🧿', rarity: 'SR' },
      { kind: 'material', id: 'mat_temper_oil', qty: 1, weight: 18, label: 'Dầu Tôi Chống Mòn', emoji: '🧪', rarity: 'SR' },
      { kind: 'material', id: 'fuel_abyss_oil', qty: 2, weight: 18, label: 'Tinh Dầu Đại Dương', emoji: '🌊', rarity: 'SR' },
      { kind: 'enchant_relic', id: 'enchant_relic', qty: 1, weight: 22, label: 'Cổ Vật Phù Phép', emoji: '🔮', rarity: 'SR' },
      { kind: 'bait', id: 'bait_gold', qty: 2, weight: 18, label: 'Mồi Kim Thiền', emoji: '🐝', rarity: 'SR' },
      { kind: 'chum', id: 'chum_bucket', qty: 2, weight: 14, label: 'Xô Thính Dụ Cá', emoji: '🫧', rarity: 'R' },
      { kind: 'enchant_relic', id: 'enchant_relic', qty: 2, weight: 12, label: 'Cổ Vật Phù Phép', emoji: '🔮', rarity: 'SSR' },
    ],
    cosmeticChance: 0.025,
    cosmeticIds: ['hat_captain', 'back_shark_pack'],
  },
  2: {
    tier: 2,
    tierLabel: 'Bậc II · Hắc Hải',
    rodDrops: [
      { rarity: 'SR', chance: 0.055, rodIds: ['rod_pearl', 'rod_obsidian', 'rod_aurora'] },
      { rarity: 'SSR', chance: 0.0185, rodIds: ['rod_sapphire', 'rod_thunder', 'rod_gold'] },
      { rarity: 'UR', chance: 0.0045, rodIds: ['rod_kraken', 'rod_poseidon'] },
    ],
    catchHitRodChance: 0.0056,
    catchHitItemChance: 0.105,
    defeatItemRolls: 2,
    rareItems: [
      { kind: 'material', id: 'mat_dragon_scale', qty: 1, weight: 24, label: 'Vảy Rồng Cường Hóa', emoji: '🐉', rarity: 'SSR' },
      { kind: 'material', id: 'mat_protect_charm', qty: 1, weight: 22, label: 'Bùa Bảo Toàn Rèn', emoji: '🧿', rarity: 'SR' },
      { kind: 'material', id: 'fuel_abyss_oil', qty: 2, weight: 20, label: 'Tinh Dầu Đại Dương', emoji: '🌊', rarity: 'SR' },
      { kind: 'material', id: 'mat_aegis_elixir', qty: 1, weight: 14, label: 'Linh Dược Thánh Bảo', emoji: '✨', rarity: 'SSR' },
      { kind: 'enchant_relic', id: 'enchant_relic', qty: 2, weight: 20, label: 'Cổ Vật Phù Phép', emoji: '🔮', rarity: 'SR' },
      { kind: 'cosmic_relic', id: 'cosmic_relic', qty: 1, weight: 10, label: 'Cổ Vật Vũ Trụ', emoji: '🌌', rarity: 'UR' },
      { kind: 'bait', id: 'bait_dragon_blood', qty: 2, weight: 16, label: 'Mồi Huyết Tinh', emoji: '🩸', rarity: 'SSR' },
      { kind: 'cosmic_relic', id: 'cosmic_relic', qty: 1, weight: 12, label: 'Cổ Vật Vũ Trụ', emoji: '🌌', rarity: 'UR' },
    ],
    cosmeticChance: 0.032,
    cosmeticIds: ['hat_pirate', 'back_treasure_chest'],
  },
  3: {
    tier: 3,
    tierLabel: 'Bậc III · Liệt Hỏa',
    rodDrops: [
      { rarity: 'SR', chance: 0.06, rodIds: ['rod_obsidian', 'rod_amethyst', 'rod_platinum'] },
      { rarity: 'SSR', chance: 0.025, rodIds: ['rod_ruby', 'rod_magma', 'rod_sun_gold', 'rod_diamond'] },
      { rarity: 'UR', chance: 0.0078, rodIds: ['rod_phoenix', 'rod_lotus', 'rod_leviathan'] },
      { rarity: 'MYTHIC', chance: 0.0012, rodIds: ['rod_genesis'] },
    ],
    catchHitRodChance: 0.0064,
    catchHitItemChance: 0.12,
    defeatItemRolls: 2,
    rareItems: [
      { kind: 'material', id: 'mat_dragon_scale', qty: 2, weight: 24, label: 'Vảy Rồng Cường Hóa', emoji: '🐉', rarity: 'SSR' },
      { kind: 'material', id: 'mat_star_crystal', qty: 1, weight: 18, label: 'Tinh Thể Sao Băng', emoji: '🌟', rarity: 'UR' },
      { kind: 'material', id: 'fuel_dragon_fire', qty: 2, weight: 20, label: 'Hỏa Tinh Long Viêm', emoji: '🔥', rarity: 'SSR' },
      { kind: 'material', id: 'mat_aegis_elixir', qty: 1, weight: 16, label: 'Linh Dược Thánh Bảo', emoji: '✨', rarity: 'SSR' },
      { kind: 'enchant_relic', id: 'enchant_relic', qty: 2, weight: 18, label: 'Cổ Vật Phù Phép', emoji: '🔮', rarity: 'SR' },
      { kind: 'cosmic_relic', id: 'cosmic_relic', qty: 1, weight: 15, label: 'Cổ Vật Vũ Trụ', emoji: '🌌', rarity: 'UR' },
      { kind: 'bait', id: 'bait_abyss', qty: 1, weight: 14, label: 'Mồi Long Châu', emoji: '🔮', rarity: 'UR' },
      { kind: 'cosmic_relic', id: 'cosmic_relic', qty: 1, weight: 14, label: 'Cổ Vật Vũ Trụ', emoji: '🌌', rarity: 'UR' },
    ],
    cosmeticChance: 0.04,
    cosmeticIds: ['wings_phoenix', 'wings_dragon', 'pet_dragon'],
  },
  4: {
    tier: 4,
    tierLabel: 'Bậc IV · Vực Vũ Trụ',
    rodDrops: [
      { rarity: 'SR', chance: 0.065, rodIds: ['rod_crystal', 'rod_aurora', 'rod_amethyst'] },
      { rarity: 'SSR', chance: 0.031, rodIds: ['rod_diamond', 'rod_rainbow', 'rod_moon_shadow'] },
      { rarity: 'UR', chance: 0.0115, rodIds: ['rod_leviathan', 'rod_valkyrie', 'rod_poseidon'] },
      { rarity: 'MYTHIC', chance: 0.0025, rodIds: ['rod_galaxy', 'rod_chronos'] },
    ],
    catchHitRodChance: 0.0074,
    catchHitItemChance: 0.135,
    defeatItemRolls: 2,
    rareItems: [
      { kind: 'material', id: 'mat_star_crystal', qty: 1, weight: 22, label: 'Tinh Thể Sao Băng', emoji: '🌟', rarity: 'UR' },
      { kind: 'material', id: 'mat_mythic_core', qty: 1, weight: 10, label: 'Lõi Thần Thoại Vĩnh Hằng', emoji: '💠', rarity: 'MYTHIC' },
      { kind: 'material', id: 'fuel_astral_ether', qty: 2, weight: 20, label: 'Tinh Khí Ngân Hà', emoji: '🌌', rarity: 'UR' },
      { kind: 'material', id: 'mat_aegis_elixir', qty: 1, weight: 16, label: 'Linh Dược Thánh Bảo', emoji: '✨', rarity: 'SSR' },
      { kind: 'cosmic_relic', id: 'cosmic_relic', qty: 1, weight: 20, label: 'Cổ Vật Vũ Trụ', emoji: '🌌', rarity: 'UR' },
      { kind: 'bait', id: 'bait_abyss', qty: 2, weight: 16, label: 'Mồi Long Châu', emoji: '🔮', rarity: 'UR' },
      { kind: 'chum', id: 'chum_bucket', qty: 3, weight: 14, label: 'Xô Thính Dụ Cá', emoji: '🫧', rarity: 'R' },
      { kind: 'cosmic_relic', id: 'cosmic_relic', qty: 2, weight: 14, label: 'Cổ Vật Vũ Trụ', emoji: '🌌', rarity: 'UR' },
    ],
    cosmeticChance: 0.048,
    cosmeticIds: ['wings_void', 'pet_dragon_dark', 'hat_aurora_halo'],
  },
};

/** Ánh xạ mọi Boss (Thủy Quái Đại Dương & Đấu Trường Boss Riêng) sang bảng rớt đồ tương ứng */
const BOSS_ID_TO_TIER: Record<string, 1 | 2 | 3 | 4> = {
  sea_boss_azure_dragon: 1,
  sea_boss_coral_kraken: 2,
  sea_boss_crimson_dragon: 3,
  sea_boss_frost_leviathan: 4,
  boss_golden_whale: 1,
  boss_coral_kraken: 2,
  boss_aurora_wyrm: 3,
  boss_nebula_leviathan: 4,
};

export function getBossLootTableForBossId(bossId: string): BossLootTableDef {
  const tier = BOSS_ID_TO_TIER[bossId] ?? 1;
  return BOSS_LOOT_TABLES_BY_TIER[tier];
}

export function getBossTotalRodDropPct(table: BossLootTableDef): number {
  const sum = table.rodDrops.reduce((acc, r) => acc + r.chance, 0);
  return Math.round(sum * 1000) / 10;
}

/** Giữ tương thích type RodMaterialId cho các vật liệu hiếm rơi từ Boss */
export type BossMaterialDropId = RodMaterialId;

export interface SeaBossDef {
  id: string;
  tier: 1 | 2 | 3 | 4;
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
  elementName: string;
  weakBaitIds: string[];
  weakBaitLabel: string;
  milestones: [SeaBossMilestoneDef, SeaBossMilestoneDef, SeaBossMilestoneDef];
  defeatReward: {
    gold: number;
    gems: number;
    bossScales: number;
    tokens: number;
    points: number;
    enchantRelics: number;
  };
  lootTable: BossLootTableDef;
}

export interface SeaBossPhaseInfo {
  phase: 1 | 2 | 3;
  name: string;
  shortLabel: string;
  color: string;
  ruleText: string;
}

/** Tính giai đoạn chiến đấu trực tiếp của Thủy Quái theo % HP còn lại (3 pha có cơ chế giáp & phá giáp riêng) */
export function getSeaBossPhase(hp: number, maxHp: number): SeaBossPhaseInfo {
  const pct = maxHp > 0 ? (hp / maxHp) * 100 : 100;
  if (pct <= 20) {
    return {
      phase: 3,
      name: 'Pha III · Tuyệt Mệnh',
      shortLabel: 'TUYỆT MỆNH',
      color: '#f43f5e',
      ruleText: 'Khiên Vực Thẳm (-35% đòn thường) · Khắc Hệ / Hoàn Hảo / Đột Biến ×1.55 Kết Liễu!',
    };
  }
  if (pct <= 55) {
    return {
      phase: 2,
      name: 'Pha II · Cuồng Nộ',
      shortLabel: 'CUỒNG NỘ',
      color: '#f97316',
      ruleText: 'Lớp vảy cứng (-22% đòn thường) · Hoàn Hảo / Khắc Hệ +20% Phá Giáp!',
    };
  }
  return {
    phase: 1,
    name: 'Pha I · Thức Tỉnh',
    shortLabel: 'THỨC TỈNH',
    color: '#38bdf8',
    ruleText: 'Giáp mở · Dùng Mồi Khắc Hệ nhận ngay +35% sát thương Chí Mạng!',
  };
}

export interface SeaBossRankInfo {
  rank: 'C' | 'B' | 'A' | 'S' | 'SS';
  color: string;
  label: string;
}

export function getSeaBossRank(myDamage: number, maxHp: number): SeaBossRankInfo {
  const pct = maxHp > 0 ? (myDamage / maxHp) * 100 : 0;
  if (pct >= 85) return { rank: 'SS', color: '#fde047', label: 'Hủy Diệt' };
  if (pct >= 55) return { rank: 'S', color: '#f97316', label: 'Chủ Lực' };
  if (pct >= 30) return { rank: 'A', color: '#c084fc', label: 'Thiện Chiến' };
  if (pct >= 12) return { rank: 'B', color: '#38bdf8', label: 'Xung Phong' };
  return { rank: 'C', color: '#94a3b8', label: 'Tiên Phong' };
}

export const SEA_BOSS_ROSTER: SeaBossDef[] = [
  {
    id: 'sea_boss_azure_dragon',
    tier: 1,
    name: 'Thủy Long Vịnh Xanh',
    title: 'Long Thần Vực Thẳm',
    mapId: 'lake',
    mapName: MAP_DISPLAY_NAME.lake,
    zoneId: 3,
    zoneName: 'Vực Thẳm Lòng Hồ',
    maxHp: 7500,
    badge: '💧',
    emoji: '🐉',
    color: '#38bdf8',
    accent: '#0284c7',
    elementName: 'Thủy Hệ',
    weakBaitIds: ['bait_shrimp', 'bait_glow'],
    weakBaitLabel: '🦐 Tôm Bạc / 🪼 Sứa Dạ Quang',
    milestones: [
      { index: 0, pct: 0.2, label: 'Mốc 20%', gold: 800, tokens: 15, points: 50, baitId: 'bait_shrimp', baitQty: 4 },
      { index: 1, pct: 0.5, label: 'Mốc 50%', gold: 1600, tokens: 25, points: 90, baitId: 'bait_squid', baitQty: 4 },
      { index: 2, pct: 0.85, label: 'Mốc 85%', gold: 2800, tokens: 40, points: 140, baitId: 'bait_gold', baitQty: 2 },
    ],
    defeatReward: { gold: 3500, gems: 12, bossScales: 3, tokens: 45, points: 160, enchantRelics: 1 },
    lootTable: BOSS_LOOT_TABLES_BY_TIER[1],
  },
  {
    id: 'sea_boss_coral_kraken',
    tier: 2,
    name: 'Kraken Đảo San Hô',
    title: 'Bạch Tuộc Xác Tàu Cổ',
    mapId: 'coral_island',
    mapName: MAP_DISPLAY_NAME.coral_island,
    zoneId: 8,
    zoneName: 'Xác Tàu Hải Tặc Cổ',
    maxHp: 12000,
    badge: '🐙',
    emoji: '🐙',
    color: '#a855f7',
    accent: '#7c3aed',
    elementName: 'Ám Hệ',
    weakBaitIds: ['bait_squid', 'bait_lure_silver'],
    weakBaitLabel: '🦑 Mực Ống / 🐟 Cá Giả Bạc',
    milestones: [
      { index: 0, pct: 0.2, label: 'Mốc 20%', gold: 1100, tokens: 20, points: 65, baitId: 'bait_squid', baitQty: 5 },
      { index: 1, pct: 0.5, label: 'Mốc 50%', gold: 2200, tokens: 35, points: 110, baitId: 'bait_glow', baitQty: 4 },
      { index: 2, pct: 0.85, label: 'Mốc 85%', gold: 3800, tokens: 50, points: 170, baitId: 'bait_gold', baitQty: 3 },
    ],
    defeatReward: { gold: 5200, gems: 18, bossScales: 4, tokens: 60, points: 210, enchantRelics: 1 },
    lootTable: BOSS_LOOT_TABLES_BY_TIER[2],
  },
  {
    id: 'sea_boss_crimson_dragon',
    tier: 3,
    name: 'Xích Long Đèn Lồng',
    title: 'Hỏa Long Cổ Trấn',
    mapId: 'lantern_town',
    mapName: MAP_DISPLAY_NAME.lantern_town,
    zoneId: 13,
    zoneName: 'Đảo Hoa Sen Cổ Trấn',
    maxHp: 17500,
    badge: '🐉',
    emoji: '🔥',
    color: '#f97316',
    accent: '#ea580c',
    elementName: 'Hỏa Hệ',
    weakBaitIds: ['bait_gold', 'bait_dragon_blood'],
    weakBaitLabel: '🐝 Kim Thiền / 🩸 Huyết Tinh',
    milestones: [
      { index: 0, pct: 0.2, label: 'Mốc 20%', gold: 1500, tokens: 25, points: 80, baitId: 'bait_glow', baitQty: 5 },
      { index: 1, pct: 0.5, label: 'Mốc 50%', gold: 3000, tokens: 40, points: 135, baitId: 'bait_gold', baitQty: 3 },
      { index: 2, pct: 0.85, label: 'Mốc 85%', gold: 5000, tokens: 60, points: 200, baitId: 'bait_dragon_blood', baitQty: 2 },
    ],
    defeatReward: { gold: 7000, gems: 24, bossScales: 5, tokens: 75, points: 260, enchantRelics: 1 },
    lootTable: BOSS_LOOT_TABLES_BY_TIER[3],
  },
  {
    id: 'sea_boss_frost_leviathan',
    tier: 4,
    name: 'Leviathan Băng Giá',
    title: 'Cự Kình Sông Băng',
    mapId: 'aurora_fjord',
    mapName: MAP_DISPLAY_NAME.aurora_fjord,
    zoneId: 18,
    zoneName: 'Vực Thẳm Sông Băng Vĩnh Cửu',
    maxHp: 24000,
    badge: '❄️',
    emoji: '🐋',
    color: '#22d3ee',
    accent: '#0891b2',
    elementName: 'Băng Hệ',
    weakBaitIds: ['bait_dragon_blood', 'bait_abyss'],
    weakBaitLabel: '🩸 Huyết Tinh / 🔮 Long Châu',
    milestones: [
      { index: 0, pct: 0.2, label: 'Mốc 20%', gold: 2000, tokens: 30, points: 95, baitId: 'bait_gold', baitQty: 3 },
      { index: 1, pct: 0.5, label: 'Mốc 50%', gold: 4000, tokens: 50, points: 160, baitId: 'bait_dragon_blood', baitQty: 2 },
      { index: 2, pct: 0.85, label: 'Mốc 85%', gold: 6500, tokens: 75, points: 240, baitId: 'bait_abyss', baitQty: 1 },
    ],
    defeatReward: { gold: 9200, gems: 32, bossScales: 6, tokens: 95, points: 320, enchantRelics: 2 },
    lootTable: BOSS_LOOT_TABLES_BY_TIER[4],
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
export const DUEL_STAKES = [0, 500, 2000, 5000] as const;
export type DuelStakeGold = (typeof DUEL_STAKES)[number];

export interface DuelModifierDef {
  id: 'reflex_storm' | 'titan_scale' | 'mutant_hunt' | 'apex_clash';
  name: string;
  emoji: string;
  color: string;
  ruleText: string;
}

export const DUEL_ARENA_MODIFIERS: DuelModifierDef[] = [
  {
    id: 'reflex_storm',
    name: 'Bão Phản Xạ',
    emoji: '⚡',
    color: '#fde047',
    ruleText: 'Giật Hoàn Hảo nhân ×1.50 điểm lượt (thay vì ×1.25)!',
  },
  {
    id: 'titan_scale',
    name: 'Tranh Bá Cự Ngư',
    emoji: '⚖️',
    color: '#38bdf8',
    ruleText: 'Điểm thưởng theo kích thước cá (cm) tăng mạnh ×1.40!',
  },
  {
    id: 'mutant_hunt',
    name: 'Thợ Săn Đột Biến',
    emoji: '✨',
    color: '#e879f9',
    ruleText: 'Cá Đột Biến nhận siêu hệ số ×1.65 điểm Đấu Trường!',
  },
  {
    id: 'apex_clash',
    name: 'Quyết Chiến Đỉnh Cao',
    emoji: '🔥',
    color: '#fb923c',
    ruleText: 'Cá từ phẩm Hiếm (Rare) trở lên cộng thêm +22% điểm!',
  },
];

/** Luật Đấu Trường 1v1 xoay vòng mỗi giờ — ảnh hưởng trực tiếp công thức chấm điểm */
export function getActiveDuelModifier(nowMs: number = Date.now()): DuelModifierDef & { remainingMs: number } {
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const hourIndex = Math.floor(safeNow / 3_600_000);
  const remainingMs = 3_600_000 - (((safeNow % 3_600_000) + 3_600_000) % 3_600_000);
  const mod = DUEL_ARENA_MODIFIERS[((hourIndex % DUEL_ARENA_MODIFIERS.length) + DUEL_ARENA_MODIFIERS.length) % DUEL_ARENA_MODIFIERS.length];
  return { ...mod, remainingMs };
}

export interface DuelLeagueDef {
  name: string;
  emoji: string;
  color: string;
  minTrophies: number;
  nextAt: number | null;
}

const DUEL_LEAGUES: Omit<DuelLeagueDef, 'nextAt'>[] = [
  { name: 'Tân Binh', emoji: '🌱', color: '#94a3b8', minTrophies: 0 },
  { name: 'Đấu Sĩ Đồng', emoji: '🥉', color: '#d97706', minTrophies: 60 },
  { name: 'Chiến Tướng Bạc', emoji: '🥈', color: '#cbd5e1', minTrophies: 180 },
  { name: 'Tinh Anh Vàng', emoji: '🥇', color: '#fde047', minTrophies: 400 },
  { name: 'Bạch Kim Biển Sâu', emoji: '💎', color: '#38bdf8', minTrophies: 800 },
  { name: 'Kim Cương Huyền Thoại', emoji: '💠', color: '#c084fc', minTrophies: 1400 },
  { name: 'Hải Vương Độc Tôn', emoji: '👑', color: '#fb7185', minTrophies: 2400 },
];

export function getDuelLeagueTier(trophies: number): DuelLeagueDef {
  const t = Math.max(0, Math.floor(Number(trophies) || 0));
  let idx = 0;
  for (let i = 0; i < DUEL_LEAGUES.length; i++) {
    if (t >= DUEL_LEAGUES[i].minTrophies) idx = i;
  }
  const cur = DUEL_LEAGUES[idx];
  const next = DUEL_LEAGUES[idx + 1] ?? null;
  return { ...cur, nextAt: next ? next.minTrophies : null };
}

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
    power: 1.18,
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
    power: 1.58,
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
    power: 1.98,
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
    power: 2.38,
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
    power: 2.82,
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
    power: 3.3,
    isNpc: true,
    title: 'Long Vương Biển Cả',
    badge: '👑',
    mapId: 'aurora_fjord',
    tierLabel: 'Thần Thoại',
    tierColor: '#fde047',
    zoneHint: 'Vịnh Cực Quang',
    recommendedStake: 5000,
  },
];

// ============================================================================
// 🏴‍☠️ 3. SĂN KHO BÁU TRÔI DẠT & CHAI THƯ BIỂN (DRIFTING SALVAGE WAVE)
// ============================================================================

export const SALVAGE_WAVE_MS = 5 * 60_000;
export const SALVAGE_SURGE_CYCLE_MS = 15 * 60_000;
export const SALVAGE_SURGE_ACTIVE_MS = 5 * 60_000;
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
    goldenSpotChance: surgeActive ? 0.28 : 0.16,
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
    pointsReq: 200,
    name: 'Túi Khởi Hành',
    emoji: '🦐',
    rarity: 'N',
    rewardText: '+1.200🪙 · +6 Tôm · +15🎫',
    reward: { gold: 1200, tokens: 15, items: { bait_shrimp: 6 } },
  },
  {
    tier: 1,
    pointsReq: 500,
    name: 'Khoáng Ngọc Sơ Khai',
    emoji: '🔮',
    rarity: 'R',
    rewardText: '+2.000🪙 · +15💎 · +1 Cổ Vật',
    reward: { gold: 2000, gems: 15, enchantRelics: 1 },
  },
  {
    tier: 2,
    pointsReq: 900,
    name: 'Lọ Sứa Dạ Quang',
    emoji: '🪼',
    rarity: 'R',
    rewardText: '+4 Sứa · +2 Xô Thính · +25🎫',
    reward: { tokens: 25, chumBuckets: 2, items: { bait_glow: 4 } },
  },
  {
    tier: 3,
    pointsReq: 1400,
    name: 'Kho Cổ Vật Nguyệt Minh',
    emoji: '🔮',
    rarity: 'SR',
    rewardText: '+2 Cổ Vật Phù Phép · +3.000🪙',
    reward: { gold: 3000, enchantRelics: 2 },
  },
  {
    tier: 4,
    pointsReq: 2000,
    name: 'Vé Cổng Hoàng Hôn',
    emoji: '🌅',
    rarity: 'SR',
    rewardText: 'Vé Hoàng Hôn 15p · +25💎 · +35🎫',
    reward: { gems: 25, tokens: 35, warpMapId: 'sunset_mirage' },
  },
  {
    tier: 5,
    pointsReq: 2700,
    name: 'Hộp Kim Thiền & Cổ Vật',
    emoji: '🐝',
    rarity: 'SSR',
    rewardText: '+3 Kim Thiền · +2 Cổ Vật · +4🐚',
    reward: { shells: 4, enchantRelics: 2, items: { bait_gold: 3 } },
  },
  {
    tier: 6,
    pointsReq: 3500,
    name: 'Kính Cực Quang',
    emoji: '🕶️',
    rarity: 'SR',
    rewardText: 'Kính Cực Quang · +4.000🪙',
    reward: { gold: 4000, cosmeticId: 'face_aurora_shades' },
  },
  {
    tier: 7,
    pointsReq: 4300,
    name: 'Báu Vật Vũ Trụ',
    emoji: '🌌',
    rarity: 'UR',
    rewardText: '+2 Cổ Vật Vũ Trụ · +2 Cổ Vật Thường',
    reward: { enchantRelics: 2, cosmicRelics: 2 },
  },
  {
    tier: 8,
    pointsReq: 5100,
    name: 'Huyết Tinh Hải Vương',
    emoji: '🩸',
    rarity: 'UR',
    rewardText: '+2 Huyết Tinh · +45💎 · +60🎫',
    reward: { gems: 45, tokens: 60, items: { bait_dragon_blood: 2 } },
  },
  {
    tier: 9,
    pointsReq: 6000,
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
    costTokens: 25,
    maxBuys: null,
    shortDesc: '+8 Mồi Tôm Bạc',
    reward: { items: { bait_shrimp: 8 } },
  },
  {
    id: 'ev_shop_gold_bait',
    name: 'Mồi Kim Thiền ×3',
    emoji: '🐝',
    rarity: 'SSR',
    costTokens: 60,
    maxBuys: 5,
    shortDesc: '+3 Mồi Kim Thiền',
    reward: { items: { bait_gold: 3 } },
  },
  {
    id: 'ev_shop_relic',
    name: 'Cổ Vật Phù Phép ×2',
    emoji: '🔮',
    rarity: 'SR',
    costTokens: 75,
    maxBuys: 4,
    shortDesc: '+2 Cổ Vật Phù Phép',
    reward: { enchantRelics: 2 },
  },
  {
    id: 'ev_shop_cosmic',
    name: 'Cổ Vật Vũ Trụ ×1',
    emoji: '🌌',
    rarity: 'UR',
    costTokens: 160,
    maxBuys: 3,
    shortDesc: '+1 Cổ Vật Vũ Trụ (SR+)',
    reward: { cosmicRelics: 1 },
  },
  {
    id: 'ev_shop_totem_mut',
    name: 'Gói Cổ Vật Phù Phép ×3',
    emoji: '✨',
    rarity: 'SSR',
    costTokens: 100,
    maxBuys: 3,
    shortDesc: '+3 Cổ Vật Phù Phép · +2🐚',
    reward: { enchantRelics: 3, shells: 2 },
  },
  {
    id: 'ev_shop_warp_sunset',
    name: 'Vé Hoàng Hôn (15p)',
    emoji: '🌅',
    rarity: 'SR',
    costTokens: 55,
    maxBuys: null,
    shortDesc: 'Mở Đảo Ảo Ảnh 15p',
    reward: { warpMapId: 'sunset_mirage' },
  },
  {
    id: 'ev_shop_warp_starfall',
    name: 'Vé Sao Băng (15p)',
    emoji: '🌠',
    rarity: 'UR',
    costTokens: 70,
    maxBuys: null,
    shortDesc: 'Mở Đầm Sao Băng 15p',
    reward: { warpMapId: 'starfall_abyss' },
  },
  {
    id: 'ev_shop_wings_sunburst',
    name: 'Cánh Phượng Dương',
    emoji: '🔥',
    rarity: 'MYTHIC',
    costTokens: 360,
    maxBuys: 1,
    shortDesc: '+14% Tốc · +5% Vàng',
    reward: { cosmeticId: 'wings_sunburst' },
  },
];

export const EVENT_SHOP_BY_ID: Record<string, EventShopItemDef> = Object.fromEntries(
  EVENT_TOKEN_SHOP.map((it) => [it.id, it]),
);

// Helper type re-export cho các consumer dùng chung mà không cần import nhiều file
export type { CosmeticSlot, PlayableChibiId };
