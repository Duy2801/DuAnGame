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
  sonarRangeMult: number;
  /** Bonus tỉ lệ cá hiếm khi câu trên thuyền / vùng biển sâu (vd 0.28 = +28%) */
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
    sonarRangeMult: 1.0,
    deepRareBonus: 0,
    wakeColor: '#bae6fd',
    glowColor: '#7dd3fc',
    accentColor: '#d97706',
    cost: {},
    tagline: 'Mộc mạc, nhẹ mái chèo',
  },
  {
    id: 'boat_coral',
    name: 'Thuyền Buồm San Hô',
    shortName: 'Buồm San Hô',
    emoji: '⛵',
    rarity: 'R',
    speedMult: 1.14,
    sonarRangeMult: 1.15,
    deepRareBonus: 0.1,
    wakeColor: '#38bdf8',
    glowColor: '#0ea5e9',
    accentColor: '#fb7185',
    cost: { gold: 1800 },
    tagline: 'Lướt sóng vịnh xanh cực êm',
  },
  {
    id: 'boat_lantern',
    name: 'Đò Hoa Đăng Cổ Trấn',
    shortName: 'Đò Hoa Đăng',
    emoji: '🏮',
    rarity: 'SR',
    speedMult: 1.24,
    sonarRangeMult: 1.25,
    deepRareBonus: 0.18,
    wakeColor: '#fbbf24',
    glowColor: '#f59e0b',
    accentColor: '#ef4444',
    cost: { gold: 4500, salvageParts: 4 },
    tagline: 'Tỏa ánh đèn lồng gọi cá quý',
  },
  {
    id: 'boat_pirate',
    name: 'Chiến Thuyền Hải Tặc',
    shortName: 'Thuyền Hải Tặc',
    emoji: '🏴‍☠️',
    rarity: 'SSR',
    speedMult: 1.34,
    sonarRangeMult: 1.4,
    deepRareBonus: 0.28,
    wakeColor: '#f97316',
    glowColor: '#ea580c',
    accentColor: '#facc15',
    cost: { gold: 12000, salvageParts: 8, bossScales: 4 },
    tagline: 'Xé sóng đại dương săn kho báu',
  },
  {
    id: 'boat_aurora',
    name: 'Du Thuyền Cực Quang',
    shortName: 'Du Thuyền Cực Quang',
    emoji: '🌌',
    rarity: 'UR',
    speedMult: 1.46,
    sonarRangeMult: 1.55,
    deepRareBonus: 0.4,
    wakeColor: '#a78bfa',
    glowColor: '#8b5cf6',
    accentColor: '#22d3ee',
    cost: { gold: 28000, salvageParts: 14, bossScales: 8, shells: 10 },
    tagline: 'Vệt sóng cực quang rẽ màn đêm',
  },
  {
    id: 'boat_phoenix',
    name: 'Thiên Chu Phượng Hoàng',
    shortName: 'Thiên Chu Phượng',
    emoji: '🔥',
    rarity: 'MYTHIC',
    speedMult: 1.6,
    sonarRangeMult: 1.75,
    deepRareBonus: 0.55,
    wakeColor: '#fb7185',
    glowColor: '#f43f5e',
    accentColor: '#fde047',
    cost: { gold: 55000, salvageParts: 20, bossScales: 15, shells: 20 },
    tagline: 'Thần chu rực lửa bá chủ biển cả',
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
    priceGold: 1200,
    durationMs: ROOM_BLESSING_DURATION_MS,
    color: '#f472b6',
    glow: 'rgba(244, 114, 182, 0.55)',
    rareBonus: 0.35,
    goldBonus: 0.25,
    mutationBonus: 0.1,
    xpBonus: 0,
    biteMult: 1,
    summary: '+35% Hiếm · +25% Vàng (3p)',
  },
  {
    kind: 'sky_lantern',
    name: 'Đèn Trời Ước Nguyện',
    shortName: 'Đèn Trời',
    emoji: '🏮',
    priceGold: 1500,
    durationMs: ROOM_BLESSING_DURATION_MS,
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.55)',
    rareBonus: 0.15,
    goldBonus: 0,
    mutationBonus: 0.4,
    xpBonus: 0.2,
    biteMult: 1,
    summary: '+40% Đột Biến · +20% XP (3p)',
  },
  {
    kind: 'golden_feast',
    name: 'Tiệc Thính Hoàng Kim',
    shortName: 'Tiệc Thính',
    emoji: '✨',
    priceGold: 1800,
    durationMs: ROOM_BLESSING_DURATION_MS,
    color: '#f59e0b',
    glow: 'rgba(245, 158, 11, 0.55)',
    rareBonus: 0.2,
    goldBonus: 0.35,
    mutationBonus: 0,
    xpBonus: 0,
    biteMult: 0.7,
    summary: '+30% Cắn Nhanh · +35% Vàng (3p)',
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
    shortEffect: '+24% Tốc · +12% Vàng · +8% XP',
    cost: { gold: 18000, bossScales: 6, salvageParts: 10, shells: 8 },
    output: { cosmeticId: 'wings_leviathan_crest' },
  },
  {
    id: 'forge_wings_phoenix',
    name: 'Thiên Dực Phượng Hoàng Lửa',
    emoji: '🔥',
    rarity: 'MYTHIC',
    category: 'gear',
    oneTime: true,
    shortEffect: '+24% Tốc · +10% Vàng · +12% XP',
    cost: { gold: 22000, bossScales: 8, salvageParts: 12, shells: 10 },
    output: { cosmeticId: 'wings_phoenix_crown' },
  },
  {
    id: 'forge_bobber_leviathan',
    name: 'Phao Thủy Tinh Leviathan',
    emoji: '🫧',
    rarity: 'MYTHIC',
    category: 'gear',
    oneTime: true,
    shortEffect: '×2.75 Hiếm · +58% Cỡ · Cắn siêu nhanh',
    cost: { gold: 14000, bossScales: 5, salvageParts: 8 },
    output: { bobberId: 'bobber_leviathan_orb' },
  },
  {
    id: 'forge_bobber_phoenix',
    name: 'Phao Lửa Phượng Hoàng',
    emoji: '☄️',
    rarity: 'MYTHIC',
    category: 'gear',
    oneTime: true,
    shortEffect: '×2.85 Hiếm · +55% Cỡ · Rực lửa',
    cost: { gold: 16000, bossScales: 6, salvageParts: 8, shells: 6 },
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
    cost: { gold: 2400, salvageParts: 2 },
    output: { blessingKind: 'fireworks', blessingQty: 3 },
  },
  {
    id: 'forge_lantern_pack',
    name: 'Gói Đèn Trời Ước Nguyện ×3',
    emoji: '🏮',
    rarity: 'SR',
    category: 'festival',
    oneTime: false,
    shortEffect: '+3 Đèn Trời (+40% Đột Biến cả phòng)',
    cost: { gold: 2800, salvageParts: 3 },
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
    cost: { gold: 6000, bossScales: 3, shells: 5 },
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
    cost: { gold: 4800, salvageParts: 4, bossScales: 2 },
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
  /** Chi phí Vàng nâng cấp từ level -> level + 1 (index = level - 1; Lv.1→2 chỉ 400🪙!) */
  goldCosts: [400, 750, 1200, 1900, 2900, 4200, 6000, 8500, 12000] as const,
  /** Chi phí Sò Biển thay thế cho mỗi cấp */
  shellCosts: [1, 2, 3, 4, 6, 8, 10, 13, 16] as const,
  /** Số cá thường/nhỏ chưa khóa cho ăn để nâng 1 cấp */
  fishFeedCosts: [2, 3, 4, 5, 6, 8, 10, 12, 15] as const,
  /** XP cộng mỗi cấp để hiện thanh tiến trình */
  xpPerLevel: [100, 150, 220, 300, 420, 560, 720, 900, 1200] as const,
};

// ============================================================================
// 🤝 5. TỔ ĐỘI CÂU CÁ (CO-OP PARTY 2–4 NGƯỜI)
// ============================================================================

export const PARTY_MAX_MEMBERS = 4;
export const PARTY_GOAL_CATCHES = 10;
export const PARTY_GOAL_RARE = 1;

export interface PartyBonusSummary {
  active: boolean;
  memberCount: number;
  rareBonus: number;
  goldBonus: number;
  label: string;
}

export function getPartyBonusSummary(memberCount: number): PartyBonusSummary {
  const n = Math.max(0, Math.min(PARTY_MAX_MEMBERS, Math.floor(memberCount)));
  if (n <= 0) {
    return { active: false, memberCount: 0, rareBonus: 0, goldBonus: 0, label: 'Chưa có Tổ Đội' };
  }
  // Có tổ đội: +15% Hiếm · +15% Vàng ngay lập tức, thêm +5% mỗi đồng đội tăng cường (tối đa +30% ở 4 người)
  const extra = Math.max(0, n - 1) * 0.05;
  const rareBonus = Number((0.15 + extra).toFixed(2));
  const goldBonus = Number((0.15 + extra).toFixed(2));
  return {
    active: true,
    memberCount: n,
    rareBonus,
    goldBonus,
    label: `+${Math.round(rareBonus * 100)}% Hiếm · +${Math.round(goldBonus * 100)}% Vàng`,
  };
}
