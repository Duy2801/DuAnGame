import type { CustomBoatId, RoomBlessingKind } from '../types';
import type { RodRarity } from './shops';

// ============================================================================
// ⛵ 1. XƯỞNG ĐÓNG THUYỀN — 6 MẪU THUYỀN TỪ MỘC MẠC TỚI HUYỀN THOẠI
// ============================================================================

export interface BoatCraftCost {
  gold?: number;
  salvageParts?: number;
  bossScales?: number;
  shells?: number;
}

export interface CustomBoatDef {
  id: CustomBoatId;
  name: string;
  shortName: string;
  emoji: string;
  rarity: RodRarity;
  speedMult: number;
  /** Bonus kích thước & cân nặng cá khi câu trên thuyền (vd 0.14 = +14%) */
  boatSizeBonus: number;
  /** Bonus tỉ lệ cá hiếm khi câu trên thuyền / vùng nước sâu (vd 0.28 = +28%) */
  deepRareBonus: number;
  wakeColor: string;
  glowColor: string;
  accentColor: string;
  cost: BoatCraftCost;
  tagline: string;
}

export const CUSTOM_BOATS: CustomBoatDef[] = [
  {
    id: 'boat_bamboo',
    name: 'Thuyền Nan Quê',
    shortName: 'Thuyền Nan',
    emoji: '🛶',
    rarity: 'N',
    speedMult: 1.0,
    boatSizeBonus: 0.03,
    deepRareBonus: 0.03,
    wakeColor: '#bae6fd',
    glowColor: '#7dd3fc',
    accentColor: '#d97706',
    cost: {},
    tagline: 'Mộc mạc, nhẹ mái chèo ra vùng cá hiếm',
  },
  {
    id: 'boat_coral',
    name: 'Thuyền Buồm San Hô',
    shortName: 'Buồm San Hô',
    emoji: '⛵',
    rarity: 'R',
    speedMult: 1.09,
    boatSizeBonus: 0.06,
    deepRareBonus: 0.07,
    wakeColor: '#38bdf8',
    glowColor: '#0ea5e9',
    accentColor: '#fb7185',
    cost: { gold: 14000 },
    tagline: 'Lướt sóng vịnh xanh, tăng tỉ lệ cá quý',
  },
  {
    id: 'boat_lantern',
    name: 'Đò Hoa Đăng Cổ Trấn',
    shortName: 'Đò Hoa Đăng',
    emoji: '🏮',
    rarity: 'SR',
    speedMult: 1.17,
    boatSizeBonus: 0.1,
    deepRareBonus: 0.12,
    wakeColor: '#fbbf24',
    glowColor: '#f59e0b',
    accentColor: '#ef4444',
    cost: { gold: 45000, salvageParts: 6 },
    tagline: 'Tỏa ánh đèn lồng thu hút đàn cá hiếm',
  },
  {
    id: 'boat_pirate',
    name: 'Chiến Thuyền Hải Tặc',
    shortName: 'Thuyền Hải Tặc',
    emoji: '🏴‍☠️',
    rarity: 'SSR',
    speedMult: 1.25,
    boatSizeBonus: 0.14,
    deepRareBonus: 0.17,
    wakeColor: '#f97316',
    glowColor: '#ea580c',
    accentColor: '#facc15',
    cost: { gold: 125000, salvageParts: 12, bossScales: 5 },
    tagline: 'Xé sóng đại dương săn đàn cá lớn ngoài khơi',
  },
  {
    id: 'boat_aurora',
    name: 'Du Thuyền Cực Quang',
    shortName: 'Du Thuyền Cực Quang',
    emoji: '🌌',
    rarity: 'UR',
    speedMult: 1.33,
    boatSizeBonus: 0.18,
    deepRareBonus: 0.22,
    wakeColor: '#a78bfa',
    glowColor: '#8b5cf6',
    accentColor: '#22d3ee',
    cost: { gold: 320000, salvageParts: 20, bossScales: 10, shells: 15 },
    tagline: 'Vệt sóng cực quang gọi cá thần thoại vùng sâu',
  },
  {
    id: 'boat_phoenix',
    name: 'Thiên Chu Phượng Hoàng',
    shortName: 'Thiên Chu Phượng',
    emoji: '🔥',
    rarity: 'MYTHIC',
    speedMult: 1.42,
    boatSizeBonus: 0.24,
    deepRareBonus: 0.28,
    wakeColor: '#fb7185',
    glowColor: '#f43f5e',
    accentColor: '#fde047',
    cost: { gold: 750000, salvageParts: 30, bossScales: 18, shells: 28 },
    tagline: 'Thần chu rực lửa bá chủ mọi vùng cá hiếm',
  },
];

export const CUSTOM_BOAT_BY_ID: Record<CustomBoatId, CustomBoatDef> = Object.fromEntries(
  CUSTOM_BOATS.map((b) => [b.id, b]),
) as Record<CustomBoatId, CustomBoatDef>;

// ============================================================================
// 🎆 2. LỄ HỘI & PHÚC LÀNH PHÒNG (PHÁO HOA · ĐÈN TRỜI · TIỆC THÍNH)
// ============================================================================

export const ROOM_BLESSING_DURATION_MS = 3 * 60_000;

export interface RoomBlessingDef {
  kind: RoomBlessingKind;
  name: string;
  shortName: string;
  emoji: string;
  priceGold: number;
  durationMs: number;
  color: string;
  glow: string;
  rareBonus: number;
  goldBonus: number;
  mutationBonus: number;
  xpBonus: number;
  biteMult: number;
  summary: string;
}

export const ROOM_BLESSINGS: RoomBlessingDef[] = [
  {
    kind: 'fireworks',
    name: 'Pháo Hoa Rực Rỡ',
    shortName: 'Pháo Hoa',
    emoji: '🎆',
    priceGold: 9000,
    durationMs: ROOM_BLESSING_DURATION_MS,
    color: '#f472b6',
    glow: 'rgba(244, 114, 182, 0.55)',
    rareBonus: 0.16,
    goldBonus: 0.14,
    mutationBonus: 0.05,
    xpBonus: 0,
    biteMult: 1,
    summary: '+16% Hiếm · +14% Vàng (3p)',
  },
  {
    kind: 'sky_lantern',
    name: 'Đèn Trời Ước Nguyện',
    shortName: 'Đèn Trời',
    emoji: '🏮',
    priceGold: 11500,
    durationMs: ROOM_BLESSING_DURATION_MS,
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.55)',
    rareBonus: 0.08,
    goldBonus: 0,
    mutationBonus: 0.2,
    xpBonus: 0.12,
    biteMult: 1,
    summary: '+20% Đột Biến · +12% XP (3p)',
  },
  {
    kind: 'golden_feast',
    name: 'Tiệc Thính Hoàng Kim',
    shortName: 'Tiệc Thính',
    emoji: '✨',
    priceGold: 14000,
    durationMs: ROOM_BLESSING_DURATION_MS,
    color: '#f59e0b',
    glow: 'rgba(245, 158, 11, 0.55)',
    rareBonus: 0.1,
    goldBonus: 0.16,
    mutationBonus: 0,
    xpBonus: 0,
    biteMult: 0.85,
    summary: '-15% Chờ Cắn · +16% Vàng (3p)',
  },
];

export const ROOM_BLESSING_BY_ID: Record<RoomBlessingKind, RoomBlessingDef> = Object.fromEntries(
  ROOM_BLESSINGS.map((b) => [b.kind, b]),
) as Record<RoomBlessingKind, RoomBlessingDef>;

// ============================================================================
// 🔥 3. LÒ RÈN HUYỀN THOẠI (MYTHIC FORGE RECIPES — 8 CÔNG THỨC ĐỘC QUYỀN)
// ============================================================================

export type MythicForgeCategory = 'gear' | 'festival' | 'consumable';

export interface MythicForgeRecipeDef {
  id: string;
  name: string;
  emoji: string;
  rarity: RodRarity;
  category: MythicForgeCategory;
  oneTime: boolean;
  shortEffect: string;
  cost: BoatCraftCost;
  output: {
    cosmeticId?: string;
    bobberId?: string;
    blessingKind?: RoomBlessingKind;
    blessingQty?: number;
    cosmicRelics?: number;
    items?: Record<string, number>;
  };
}

export const MYTHIC_FORGE_RECIPES: MythicForgeRecipeDef[] = [
  {
    id: 'forge_wings_leviathan',
    name: 'Cánh Vây Hải Vương Leviathan',
    emoji: '🌊',
    rarity: 'MYTHIC',
    category: 'gear',
    oneTime: true,
    shortEffect: '+15% Tốc · +5% Vàng · +4% XP',
    cost: { gold: 260000, bossScales: 8, salvageParts: 14, shells: 12 },
    output: { cosmeticId: 'wings_leviathan_crest' },
  },
  {
    id: 'forge_wings_phoenix',
    name: 'Thiên Dực Phượng Hoàng Lửa',
    emoji: '🔥',
    rarity: 'MYTHIC',
    category: 'gear',
    oneTime: true,
    shortEffect: '+15% Tốc · +5% Vàng · +5% XP',
    cost: { gold: 320000, bossScales: 10, salvageParts: 16, shells: 14 },
    output: { cosmeticId: 'wings_phoenix_crown' },
  },
  {
    id: 'forge_bobber_leviathan',
    name: 'Phao Thủy Tinh Leviathan',
    emoji: '🫧',
    rarity: 'MYTHIC',
    category: 'gear',
    oneTime: true,
    shortEffect: '×1.66 Hiếm · +36% Cỡ · -27% Chờ',
    cost: { gold: 185000, bossScales: 7, salvageParts: 12 },
    output: { bobberId: 'bobber_leviathan_orb' },
  },
  {
    id: 'forge_bobber_phoenix',
    name: 'Phao Lửa Phượng Hoàng',
    emoji: '☄️',
    rarity: 'MYTHIC',
    category: 'gear',
    oneTime: true,
    shortEffect: '×1.70 Hiếm · +35% Cỡ · -28% Chờ',
    cost: { gold: 220000, bossScales: 8, salvageParts: 12, shells: 8 },
    output: { bobberId: 'bobber_phoenix_flame' },
  },
  {
    id: 'forge_fireworks_pack',
    name: 'Gói Pháo Hoa Lễ Hội ×3',
    emoji: '🎆',
    rarity: 'SR',
    category: 'festival',
    oneTime: false,
    shortEffect: '+3 Pháo Hoa Rực Rỡ (Buff cả phòng)',
    cost: { gold: 20000, salvageParts: 3 },
    output: { blessingKind: 'fireworks', blessingQty: 3 },
  },
  {
    id: 'forge_lantern_pack',
    name: 'Gói Đèn Trời Ước Nguyện ×3',
    emoji: '🏮',
    rarity: 'SR',
    category: 'festival',
    oneTime: false,
    shortEffect: '+3 Đèn Trời (+20% Đột Biến cả phòng)',
    cost: { gold: 25000, salvageParts: 4 },
    output: { blessingKind: 'sky_lantern', blessingQty: 3 },
  },
  {
    id: 'forge_cosmic_relics',
    name: 'Cổ Vật Vũ Trụ ×2',
    emoji: '🌌',
    rarity: 'UR',
    category: 'consumable',
    oneTime: false,
    shortEffect: '+2 Cổ Vật Vũ Trụ (Phù phép SR+)',
    cost: { gold: 48000, bossScales: 4, shells: 8 },
    output: { cosmicRelics: 2 },
  },
  {
    id: 'forge_mythic_baits',
    name: 'Rương Mồi Huyền Thoại ×5',
    emoji: '🔮',
    rarity: 'MYTHIC',
    category: 'consumable',
    oneTime: false,
    shortEffect: '+3 Huyết Tinh · +2 Long Châu',
    cost: { gold: 36000, salvageParts: 5, bossScales: 3 },
    output: { items: { bait_dragon_blood: 3, bait_abyss: 2 } },
  },
];

export const MYTHIC_FORGE_BY_ID: Record<string, MythicForgeRecipeDef> = Object.fromEntries(
  MYTHIC_FORGE_RECIPES.map((r) => [r.id, r]),
);

// ============================================================================
// 🐾 4. TIẾN HÓA THÚ CƯNG ĐỒNG HÀNH (Lv.1 → Lv.10, MỐC HÀO QUANG Lv.5 & Lv.10)
// ============================================================================

export const PET_MAX_LEVEL = 10;
export const PET_EVO_TIER1_LV = 5;
export const PET_EVO_TIER2_LV = 10;

export const PET_EVO_CONFIG = {
  maxLevel: PET_MAX_LEVEL,
  tier1Level: PET_EVO_TIER1_LV,
  tier2Level: PET_EVO_TIER2_LV,
  tierNames: ['Sơ Khai', 'Hào Quang Tinh Tú', 'Hào Quang Huyền Thoại'] as const,
  /** Chi phí Vàng nâng cấp từ level -> level + 1 (index = level - 1) */
  goldCosts: [3500, 7500, 14000, 24000, 40000, 62000, 95000, 145000, 220000] as const,
  /** Chi phí Sò Biển thay thế cho mỗi cấp */
  shellCosts: [2, 3, 5, 7, 10, 13, 17, 22, 28] as const,
  /** Số cá thường/nhỏ chưa khóa cho ăn để nâng 1 cấp */
  fishFeedCosts: [4, 6, 8, 10, 14, 18, 22, 28, 35] as const,
  /** XP cộng mỗi cấp để hiện thanh tiến trình */
  xpPerLevel: [100, 150, 220, 300, 420, 560, 720, 900, 1200] as const,
};

// ============================================================================
// 🤝 5. TỔ ĐỘI CÂU CÁ (CO-OP PARTY 2–4 NGƯỜI)
// ============================================================================

export const PARTY_MAX_MEMBERS = 4;
export const PARTY_GOAL_CATCHES = 25;
export const PARTY_GOAL_RARE = 5;
export const PARTY_CHEST_MAX_PER_DAY = 3;

export interface PartyBonusSummary {
  active: boolean;
  memberCount: number;
  rareBonus: number;
  goldBonus: number;
  label: string;
}

export function getPartyBonusSummary(memberCount: number): PartyBonusSummary {
  const n = Math.max(0, Math.min(PARTY_MAX_MEMBERS, Math.floor(memberCount)));
  if (n <= 1) {
    return {
      active: false,
      memberCount: n,
      rareBonus: 0,
      goldBonus: 0,
      label: n === 1 ? 'Cần ≥2 thành viên để kích hoạt buff Tổ Đội' : 'Chưa có Tổ Đội',
    };
  }
  // Tổ đội từ 2 thành viên trở lên: 2 người +6%, 3 người +11%, 4 người +16%
  const extra = (n - 2) * 0.05;
  const rareBonus = Number((0.06 + extra).toFixed(2));
  const goldBonus = Number((0.06 + extra).toFixed(2));
  return {
    active: true,
    memberCount: n,
    rareBonus,
    goldBonus,
    label: `+${Math.round(rareBonus * 100)}% Hiếm · +${Math.round(goldBonus * 100)}% Vàng`,
  };
}
