import type {
  AquariumHabitatId,
  EnchantLineRarity,
  EnchantStatId,
  FishingMapId,
  Reward,
  RodEnchantId,
  RodEnchantLine,
  WeatherTotemId,
} from '../types';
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
    biteMult: 0.94,
    summary: '-6% thời gian cá cắn',
    desc: 'Luồng gió nhẹ lướt quanh dây cước giúp cá tiếp cận và đớp mồi nhanh hơn 6%.',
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
    zoneBonus: 0.015,
    missMult: 0.9,
    summary: '+4.5% vùng kéo xanh · giảm 10% đứt dây',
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
    sizeBonus: 0.06,
    summary: '+6% kích thước cá',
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
    rareBonus: 0.08,
    summary: '+8% may mắn cá hiếm',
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
    goldBonus: 0.08,
    summary: '+8% vàng cá & bán cá',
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
    xpBonus: 0.09,
    perfectMsBonus: 55,
    summary: '+9% XP · +55ms Giật Hoàn Hảo',
    desc: 'Tăng cường cảm nhận nhịp phao, nới rộng cửa sổ Giật Hoàn Hảo và thưởng thêm 9% XP.',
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
    mutationMult: 1.18,
    rareBonus: 0.07,
    summary: '×1.18 Đột Biến · +7% hiếm',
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
    rareBonus: 0.11,
    sizeBonus: 0.07,
    summary: '+11% cá hiếm · +7% kích thước',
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
    biteMult: 0.9,
    goldBonus: 0.1,
    rareBonus: 0.1,
    summary: '-10% thời gian cắn · +10% vàng & hiếm',
    desc: 'Ngọn lửa nhiệt huyết đốt cháy mặt nước — cá lao tới cắn liên tục với thưởng cân đối.',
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
    rareBonus: 0.15,
    mutationMult: 1.25,
    sizeBonus: 0.09,
    goldBonus: 0.1,
    biteMult: 0.94,
    summary: '+15% hiếm · ×1.25 Đột Biến · +9% cỡ · +10% vàng · -6% cắn',
    desc: 'Bùa chú tối thượng của Ngư Thần cổ đại — chỉ thức tỉnh trên Cần Huyền Thoại (UR) & Thần Thoại (MYTHIC)!',
  },
];

export const ROD_ENCHANT_BY_ID: Record<RodEnchantId, RodEnchantDef> = Object.fromEntries(
  ROD_ENCHANTS.map((e) => [e.id, e]),
) as Record<RodEnchantId, RodEnchantDef>;

export const ENCHANT_RARITY_RANK: Record<RodRarity, number> = {
  N: 0,
  R: 1,
  SR: 2,
  SSR: 3,
  UR: 4,
  MYTHIC: 5,
};

/** Giới hạn số lượt khắc phù phép tối đa cho mỗi cây cần theo phẩm cấp (hết lượt sẽ Định Ấn, không cho roll vô hạn!) */
export const ROD_ENCHANT_LIMIT_BY_RARITY: Record<RodRarity, number> = {
  N: 1,
  R: 2,
  SR: 3,
  SSR: 4,
  UR: 5,
  MYTHIC: 6,
};

/** Trần phẩm cấp phù phép tối đa mà cây cần có thể gánh theo phẩm cấp của cần */
export const MAX_ENCHANT_RARITY_BY_ROD_RARITY: Record<RodRarity, RodRarity> = {
  N: 'R',
  R: 'SR',
  SR: 'SSR',
  SSR: 'UR',
  UR: 'MYTHIC',
  MYTHIC: 'MYTHIC',
};

/** Phẩm cần tối thiểu cần thiết để thức tỉnh 1 bậc phù phép */
export const MIN_ROD_RARITY_FOR_ENCHANT_RARITY: Record<RodRarity, RodRarity> = {
  N: 'N',
  R: 'N',
  SR: 'R',
  SSR: 'SR',
  UR: 'SSR',
  MYTHIC: 'UR',
};

export function getMaxEnchantAttemptsByRarity(rodRarity: RodRarity): number {
  return ROD_ENCHANT_LIMIT_BY_RARITY[rodRarity] ?? 1;
}

export function getMaxEnchantRarityForRodRarity(rodRarity: RodRarity): RodRarity {
  return MAX_ENCHANT_RARITY_BY_ROD_RARITY[rodRarity] ?? 'R';
}

export function isEnchantAllowedForRodRarity(enchantRarity: RodRarity, rodRarity?: RodRarity): boolean {
  if (!rodRarity) return true;
  const cap = getMaxEnchantRarityForRodRarity(rodRarity);
  return (ENCHANT_RARITY_RANK[enchantRarity] ?? 0) <= (ENCHANT_RARITY_RANK[cap] ?? 1);
}

/** Cổ Vật Vũ Trụ (SR+) chỉ dùng được cho cần có trần phù phép từ SR trở lên (tức cần phẩm R+) */
export function canUseCosmicRelicOnRodRarity(rodRarity: RodRarity): boolean {
  const cap = getMaxEnchantRarityForRodRarity(rodRarity);
  return (ENCHANT_RARITY_RANK[cap] ?? 0) >= ENCHANT_RARITY_RANK.SR;
}

export const RELIC_PRICES = {
  normal: { gold: 9500, shells: 6, name: 'Cổ Vật Phù Phép', emoji: '🔮' },
  cosmic: { gold: 38000, shells: 18, name: 'Cổ Vật Vũ Trụ', emoji: '🌌' },
} as const;

/** Tỉ lệ % rơi của từng dòng phù phép (0..100) cho bảng Codex (có lọc theo trần phẩm cần nếu truyền rodRarity) */
export function enchantOddsMap(cosmicRelic = false, rodRarity?: RodRarity): Record<RodEnchantId, number> {
  const weights = ROD_ENCHANTS.map((e) => {
    if (!isEnchantAllowedForRodRarity(e.rarity, rodRarity)) return 0;
    return cosmicRelic ? e.cosmicWeight : e.weight;
  });
  const total = weights.reduce((s, w) => s + w, 0);
  const out = {} as Record<RodEnchantId, number>;
  ROD_ENCHANTS.forEach((e, idx) => {
    const w = weights[idx] ?? 0;
    out[e.id] = total > 0 && w > 0 ? Math.round((w / total) * 1000) / 10 : 0;
  });
  return out;
}

/** Quay ngẫu nhiên 1 dòng phù phép cần câu (tôn trọng trần phẩm phù phép theo phẩm cần!) */
export function rollRandomEnchant(
  excludeId?: RodEnchantId | null,
  cosmicRelic = false,
  rodRarity?: RodRarity,
): RodEnchantId {
  let pool = ROD_ENCHANTS.filter(
    (e) => isEnchantAllowedForRodRarity(e.rarity, rodRarity) && (cosmicRelic ? e.cosmicWeight > 0 : e.weight > 0),
  );
  if (pool.length === 0) {
    pool = ROD_ENCHANTS.filter((e) => isEnchantAllowedForRodRarity(e.rarity, rodRarity) && e.weight > 0);
  }
  if (excludeId && pool.length > 1) {
    const filtered = pool.filter((e) => e.id !== excludeId);
    if (filtered.length > 0) pool = filtered;
  }
  const total = pool.reduce((s, e) => s + (cosmicRelic && e.cosmicWeight > 0 ? e.cosmicWeight : e.weight), 0);
  let r = Math.random() * total;
  for (const e of pool) {
    r -= cosmicRelic && e.cosmicWeight > 0 ? e.cosmicWeight : e.weight;
    if (r <= 0) return e.id;
  }
  return pool[pool.length - 1]?.id ?? 'swift';
}

// =========================================================================
// ✨ HỆ THỐNG PHÙ PHÉP ĐA DÒNG NGẪU NHIÊN, CHỈ SỐ VIP & KHÓA DÒNG (V2)
// =========================================================================

export const ENCHANT_RARITY_ORDER: readonly RodRarity[] = ['N', 'R', 'SR', 'SSR', 'UR', 'MYTHIC'];

export const ENCHANT_TIER_COLOR: Record<RodRarity, string> = {
  N: '#94a3b8',
  R: '#38bdf8',
  SR: '#a78bfa',
  SSR: '#f59e0b',
  UR: '#fb7185',
  MYTHIC: '#fde047',
};

export const ENCHANT_TIER_GLOW: Record<RodRarity, string> = {
  N: 'rgba(148, 163, 184, 0.35)',
  R: 'rgba(56, 189, 248, 0.45)',
  SR: 'rgba(167, 139, 250, 0.5)',
  SSR: 'rgba(245, 158, 11, 0.56)',
  UR: 'rgba(251, 113, 133, 0.62)',
  MYTHIC: 'rgba(253, 224, 71, 0.75)',
};

/** Số dòng chỉ số phù phép theo phẩm cấp cần câu (cần càng hiếm càng nhiều dòng!) */
export const ENCHANT_SLOTS_BY_ROD_RARITY: Record<RodRarity, number> = {
  N: 1,
  R: 2,
  SR: 2,
  SSR: 3,
  UR: 4,
  MYTHIC: 5,
};

export function getEnchantSlotCount(rodRarity: RodRarity): number {
  return ENCHANT_SLOTS_BY_ROD_RARITY[rodRarity] ?? 1;
}

export interface EnchantStatDef {
  id: EnchantStatId;
  name: string;
  shortName: string;
  emoji: string;
  color: string;
  unit: '%' | 'ms';
  sign: '+' | '-';
  /** Phẩm cần tối thiểu để chỉ số này có thể xuất hiện */
  minRodRarity: RodRarity;
  /** Chỉ số VIP độc quyền cho cần bậc cao (SSR+ / UR+ / MYTHIC) */
  isVip: boolean;
  vipBadge?: 'VIP SSR+' | 'VIP UR+' | 'VIP MYTHIC';
  /** Trọng số xuất hiện khi dùng Cổ Vật Thường */
  weight: number;
  /** Trọng số xuất hiện khi dùng Cổ Vật Vũ Trụ (tăng tỉ lệ chỉ số VIP) */
  cosmicWeight: number;
  /** Biên độ giá trị ngẫu nhiên theo bậc phẩm của dòng chỉ số */
  tierRanges: Partial<Record<RodRarity, [number, number]>>;
  desc: string;
}

export const ENCHANT_STAT_DEFS: EnchantStatDef[] = [
  // ---- 8 CHỈ SỐ PHỔ THÔNG ----
  {
    id: 'bite',
    name: 'Tốc Độ Cắn Câu',
    shortName: 'Nhanh Cắn',
    emoji: '⚡',
    color: '#38bdf8',
    unit: '%',
    sign: '-',
    minRodRarity: 'N',
    isVip: false,
    weight: 16,
    cosmicWeight: 12,
    tierRanges: {
      N: [2, 3],
      R: [3, 5],
      SR: [5, 7],
      SSR: [7, 9],
      UR: [9, 11],
      MYTHIC: [12, 15],
    },
    desc: 'Giảm thời gian chờ cá tiếp cận và đớp mồi.',
  },
  {
    id: 'zone',
    name: 'Vùng Kéo Xanh',
    shortName: 'Vùng Kéo',
    emoji: '🎯',
    color: '#34d399',
    unit: '%',
    sign: '+',
    minRodRarity: 'N',
    isVip: false,
    weight: 15,
    cosmicWeight: 10,
    tierRanges: {
      N: [2, 3],
      R: [4, 6],
      SR: [6, 8],
      SSR: [9, 11],
      UR: [12, 14],
      MYTHIC: [15, 18],
    },
    desc: 'Nới rộng thanh vùng kéo xanh giúp giữ cá lớn dễ dàng hơn.',
  },
  {
    id: 'snap_save',
    name: 'Kháng Đứt Dây',
    shortName: 'Chống Đứt',
    emoji: '🛡️',
    color: '#2dd4bf',
    unit: '%',
    sign: '-',
    minRodRarity: 'N',
    isVip: false,
    weight: 14,
    cosmicWeight: 9,
    tierRanges: {
      N: [3, 5],
      R: [6, 9],
      SR: [10, 14],
      SSR: [15, 19],
      UR: [20, 24],
      MYTHIC: [25, 30],
    },
    desc: 'Giảm mạnh tỉ lệ cá rỉa hụt hoặc giật đứt dây cước.',
  },
  {
    id: 'size',
    name: 'Kích Thước Cá',
    shortName: 'Cỡ Cá',
    emoji: '📏',
    color: '#60a5fa',
    unit: '%',
    sign: '+',
    minRodRarity: 'N',
    isVip: false,
    weight: 15,
    cosmicWeight: 12,
    tierRanges: {
      N: [2, 3],
      R: [4, 6],
      SR: [6, 8],
      SSR: [9, 11],
      UR: [12, 14],
      MYTHIC: [15, 18],
    },
    desc: 'Tăng kích thước & trọng lượng trung bình của cá câu lên.',
  },
  {
    id: 'rare',
    name: 'May Mắn Cá Hiếm',
    shortName: 'Cá Hiếm',
    emoji: '🍀',
    color: '#4ade80',
    unit: '%',
    sign: '+',
    minRodRarity: 'N',
    isVip: false,
    weight: 15,
    cosmicWeight: 15,
    tierRanges: {
      N: [2, 4],
      R: [4, 7],
      SR: [7, 10],
      SSR: [11, 14],
      UR: [15, 19],
      MYTHIC: [20, 25],
    },
    desc: 'Tăng xác suất gặp cá Hiếm, Sử Thi và Huyền Thoại.',
  },
  {
    id: 'gold',
    name: 'Vàng Câu & Bán Cá',
    shortName: 'Vàng Cá',
    emoji: '🪙',
    color: '#facc15',
    unit: '%',
    sign: '+',
    minRodRarity: 'R',
    isVip: false,
    weight: 14,
    cosmicWeight: 13,
    tierRanges: {
      N: [2, 3],
      R: [4, 6],
      SR: [7, 10],
      SSR: [11, 14],
      UR: [15, 18],
      MYTHIC: [19, 24],
    },
    desc: 'Tăng giá trị vàng của cá bắt được và thưởng vàng khi câu.',
  },
  {
    id: 'xp',
    name: 'Kinh Nghiệm Ngư Thủ',
    shortName: 'XP Câu',
    emoji: '📘',
    color: '#a78bfa',
    unit: '%',
    sign: '+',
    minRodRarity: 'R',
    isVip: false,
    weight: 13,
    cosmicWeight: 10,
    tierRanges: {
      N: [3, 5],
      R: [6, 9],
      SR: [10, 14],
      SSR: [15, 19],
      UR: [20, 24],
      MYTHIC: [25, 30],
    },
    desc: 'Tăng lượng XP nhân vật nhận được mỗi lần kéo cá thành công.',
  },
  {
    id: 'perfect_ms',
    name: 'Cửa Sổ Hoàn Hảo',
    shortName: 'Giật Chuẩn',
    emoji: '⏱️',
    color: '#c084fc',
    unit: 'ms',
    sign: '+',
    minRodRarity: 'SR',
    isVip: false,
    weight: 11,
    cosmicWeight: 10,
    tierRanges: {
      R: [20, 35],
      SR: [40, 55],
      SSR: [60, 80],
      UR: [85, 105],
      MYTHIC: [110, 140],
    },
    desc: 'Mở rộng khoảng thời gian bấm Giật Hoàn Hảo khi cá đớp phao.',
  },

  // ---- 6 CHỈ SỐ VIP ĐỘC QUYỀN (CHỈ CẦN SSR+ / UR+ / MYTHIC MỚI CÓ!) ----
  {
    id: 'mutation',
    name: 'Thức Tỉnh Đột Biến',
    shortName: 'Đột Biến',
    emoji: '✨',
    color: '#e879f9',
    unit: '%',
    sign: '+',
    minRodRarity: 'SSR',
    isVip: true,
    vipBadge: 'VIP SSR+',
    weight: 9,
    cosmicWeight: 15,
    tierRanges: {
      R: [6, 10],
      SR: [11, 16],
      SSR: [18, 25],
      UR: [26, 34],
      MYTHIC: [36, 48],
    },
    desc: 'Chỉ số VIP (SSR+): Khuếch đại mạnh tỉ lệ thức tỉnh cá Đột Biến Ánh Kim, Pha Lê, Nhật Thực & Tinh Vân.',
  },
  {
    id: 'double_catch',
    name: 'Kéo Đôi Song Ngư',
    shortName: 'Kéo Đôi',
    emoji: '🎣',
    color: '#22d3ee',
    unit: '%',
    sign: '+',
    minRodRarity: 'SSR',
    isVip: true,
    vipBadge: 'VIP SSR+',
    weight: 8,
    cosmicWeight: 14,
    tierRanges: {
      R: [2, 3],
      SR: [4, 5],
      SSR: [6, 8],
      UR: [9, 12],
      MYTHIC: [13, 18],
    },
    desc: 'Chỉ số VIP (SSR+): Cộng thẳng xác suất kích hoạt Kéo Đôi bắt thêm cá thứ 2 cùng lúc.',
  },
  {
    id: 'crown_luck',
    name: 'Khí Vận Vương Miện',
    shortName: 'Vương Miện',
    emoji: '👑',
    color: '#fbbf24',
    unit: '%',
    sign: '+',
    minRodRarity: 'UR',
    isVip: true,
    vipBadge: 'VIP UR+',
    weight: 7,
    cosmicWeight: 13,
    tierRanges: {
      SR: [4, 7],
      SSR: [8, 12],
      UR: [13, 18],
      MYTHIC: [20, 28],
    },
    desc: 'Chỉ số VIP (UR+): Đẩy mạnh tỉ lệ câu cá cỡ Khổng Lồ và mở rộng ngưỡng đạt Vương Miện Vàng.',
  },
  {
    id: 'boss_dmg',
    name: 'Phá Giáp Thủy Quái',
    shortName: 'DMG Boss',
    emoji: '🐉',
    color: '#fb7185',
    unit: '%',
    sign: '+',
    minRodRarity: 'UR',
    isVip: true,
    vipBadge: 'VIP UR+',
    weight: 7,
    cosmicWeight: 12,
    tierRanges: {
      SR: [8, 12],
      SSR: [14, 20],
      UR: [22, 30],
      MYTHIC: [32, 45],
    },
    desc: 'Chỉ số VIP (UR+): Tăng mạnh sát thương lên Thủy Quái Đại Dương mỗi lần câu trúng.',
  },
  {
    id: 'mythic_resonance',
    name: 'Cộng Hưởng Thần Ngư',
    shortName: 'Thần Ngư',
    emoji: '🌟',
    color: '#fde047',
    unit: '%',
    sign: '+',
    minRodRarity: 'MYTHIC',
    isVip: true,
    vipBadge: 'VIP MYTHIC',
    weight: 6.5,
    cosmicWeight: 15,
    tierRanges: {
      SR: [8, 12],
      SSR: [14, 22],
      UR: [24, 34],
      MYTHIC: [36, 52],
    },
    desc: 'Chỉ số VIP Độc Quyền (MYTHIC): Khuếch đại trực tiếp hệ số triệu gọi Thần Ngư cực phẩm.',
  },
  {
    id: 'durability_guard',
    name: 'Bất Hoại Độ Bền',
    shortName: 'Bất Hoại',
    emoji: '💎',
    color: '#67e8f9',
    unit: '%',
    sign: '+',
    minRodRarity: 'MYTHIC',
    isVip: true,
    vipBadge: 'VIP MYTHIC',
    weight: 6.5,
    cosmicWeight: 13,
    tierRanges: {
      SR: [8, 12],
      SSR: [14, 20],
      UR: [22, 30],
      MYTHIC: [32, 45],
    },
    desc: 'Chỉ số VIP Độc Quyền (MYTHIC): Có tỉ lệ không tiêu hao độ bền cần câu khi kéo cá lên.',
  },
];

export const ENCHANT_STAT_BY_ID: Record<EnchantStatId, EnchantStatDef> = Object.fromEntries(
  ENCHANT_STAT_DEFS.map((s) => [s.id, s]),
) as Record<EnchantStatId, EnchantStatDef>;

export function isEnchantStatUnlockedForRod(statId: EnchantStatId, rodRarity: RodRarity): boolean {
  const def = ENCHANT_STAT_BY_ID[statId];
  if (!def) return false;
  return (ENCHANT_RARITY_RANK[rodRarity] ?? 0) >= (ENCHANT_RARITY_RANK[def.minRodRarity] ?? 0);
}

export function getUnlockedEnchantStats(rodRarity: RodRarity): EnchantStatDef[] {
  return ENCHANT_STAT_DEFS.filter((s) => isEnchantStatUnlockedForRod(s.id, rodRarity));
}

export function getLockedVipEnchantStats(rodRarity: RodRarity): EnchantStatDef[] {
  return ENCHANT_STAT_DEFS.filter((s) => s.isVip && !isEnchantStatUnlockedForRod(s.id, rodRarity));
}

/** Biên độ giá trị [min, max] khả dụng của 1 chỉ số trên cây cần có phẩm cấp rodRarity */
export function getEnchantStatBoundsForRod(
  statId: EnchantStatId,
  rodRarity: RodRarity,
): { min: number; max: number; minTier: RodRarity; maxTier: RodRarity } {
  const def = ENCHANT_STAT_BY_ID[statId];
  const capRank = ENCHANT_RARITY_RANK[getMaxEnchantRarityForRodRarity(rodRarity)] ?? 1;
  let min = Number.POSITIVE_INFINITY;
  let max = 0;
  let minTier: RodRarity = 'N';
  let maxTier: RodRarity = 'R';
  if (def) {
    for (const tier of ENCHANT_RARITY_ORDER) {
      if ((ENCHANT_RARITY_RANK[tier] ?? 0) > capRank) continue;
      const range = def.tierRanges[tier];
      if (!range) continue;
      if (range[0] < min) {
        min = range[0];
        minTier = tier;
      }
      if (range[1] > max) {
        max = range[1];
        maxTier = tier;
      }
    }
  }
  if (!Number.isFinite(min) || max <= 0) {
    const firstEntry = def ? Object.entries(def.tierRanges)[0] : undefined;
    const fallback = (firstEntry?.[1] as [number, number] | undefined) ?? [2, 5];
    return { min: fallback[0], max: fallback[1], minTier: (firstEntry?.[0] as RodRarity) ?? 'R', maxTier: (firstEntry?.[0] as RodRarity) ?? 'R' };
  }
  return { min, max, minTier, maxTier };
}

/** Bảng chi phí phù phép & phụ phí điều kiện khóa dòng */
const BASE_ENCHANT_GOLD_BY_RARITY: Record<RodRarity, number> = {
  N: 1_500,
  R: 3_500,
  SR: 7_500,
  SSR: 16_000,
  UR: 34_000,
  MYTHIC: 65_000,
};

const LOCK_RELIC_COUNT = [1, 2, 3, 5, 7] as const;
const LOCK_GOLD_MULT = [1, 1.8, 2.8, 4.2, 6.0] as const;

const LOCK_SHELL_BY_RARITY: Record<RodRarity, readonly [number, number, number, number, number]> = {
  N: [0, 0, 0, 0, 0],
  R: [0, 2, 0, 0, 0],
  SR: [0, 3, 0, 0, 0],
  SSR: [0, 4, 9, 0, 0],
  UR: [0, 6, 12, 20, 0],
  MYTHIC: [0, 8, 16, 26, 38],
};

const LOCK_GEM_BY_RARITY: Record<RodRarity, readonly [number, number, number, number, number]> = {
  N: [0, 0, 0, 0, 0],
  R: [0, 0, 0, 0, 0],
  SR: [0, 0, 0, 0, 0],
  SSR: [0, 0, 12, 0, 0],
  UR: [0, 0, 18, 45, 0],
  MYTHIC: [0, 0, 25, 60, 110],
};

export interface EnchantRollCost {
  relicKind: 'normal' | 'cosmic';
  relics: number;
  gold: number;
  shells: number;
  gems: number;
  lockCount: number;
  maxSlots: number;
  maxLocks: number;
  /** Cấp Cải Tiến cần câu tối thiểu khi khóa nhiều dòng (khóa 3 dòng cần +2, khóa 4 dòng cần +4) */
  requiredUpgradePlus: number;
  meetsUpgradeReq: boolean;
  canUseCosmic: boolean;
}

export function getRequiredUpgradePlusForLocks(lockCount: number): number {
  if (lockCount >= 4) return 4;
  if (lockCount >= 3) return 2;
  return 0;
}

export function getEnchantRollCost(
  rodRarity: RodRarity,
  lockCount: number,
  cosmic: boolean,
  rodUpgradePlus = 0,
): EnchantRollCost {
  const maxSlots = getEnchantSlotCount(rodRarity);
  const maxLocks = Math.max(0, maxSlots - 1);
  const safeLocks = Math.max(0, Math.min(maxLocks, Math.floor(lockCount)));
  const idx = Math.min(4, safeLocks) as 0 | 1 | 2 | 3 | 4;
  const requiredUpgradePlus = getRequiredUpgradePlusForLocks(safeLocks);
  const baseGold = BASE_ENCHANT_GOLD_BY_RARITY[rodRarity] ?? 900;
  const cosmicGoldMult = cosmic ? 1.45 : 1;
  return {
    relicKind: cosmic ? 'cosmic' : 'normal',
    relics: LOCK_RELIC_COUNT[idx],
    gold: Math.round(baseGold * LOCK_GOLD_MULT[idx] * cosmicGoldMult),
    shells: LOCK_SHELL_BY_RARITY[rodRarity]?.[idx] ?? 0,
    gems: LOCK_GEM_BY_RARITY[rodRarity]?.[idx] ?? 0,
    lockCount: safeLocks,
    maxSlots,
    maxLocks,
    requiredUpgradePlus,
    meetsUpgradeReq: rodUpgradePlus >= requiredUpgradePlus,
    canUseCosmic: canUseCosmicRelicOnRodRarity(rodRarity),
  };
}

const LINE_TIER_WEIGHTS_NORMAL: Record<RodRarity, number> = {
  N: 28,
  R: 34,
  SR: 22,
  SSR: 11,
  UR: 3.8,
  MYTHIC: 1.2,
};

const LINE_TIER_WEIGHTS_COSMIC: Record<RodRarity, number> = {
  N: 0,
  R: 0,
  SR: 42,
  SSR: 34,
  UR: 16,
  MYTHIC: 8,
};

function makeLineUid(): string {
  return `el_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function rollLineTierForStat(stat: EnchantStatDef, rodRarity: RodRarity, cosmic: boolean): RodRarity {
  const capRank = ENCHANT_RARITY_RANK[getMaxEnchantRarityForRodRarity(rodRarity)] ?? 1;
  const baseWeights = cosmic ? LINE_TIER_WEIGHTS_COSMIC : LINE_TIER_WEIGHTS_NORMAL;
  const candidates: { tier: RodRarity; w: number }[] = [];
  for (const tier of ENCHANT_RARITY_ORDER) {
    if ((ENCHANT_RARITY_RANK[tier] ?? 0) > capRank) continue;
    if (!stat.tierRanges[tier]) continue;
    const w = baseWeights[tier] ?? 0;
    if (w > 0) candidates.push({ tier, w });
  }
  if (candidates.length === 0) {
    // Fallback an toàn: lấy bậc thấp nhất mà chỉ số có trong giới hạn phẩm cần
    for (const tier of ENCHANT_RARITY_ORDER) {
      if ((ENCHANT_RARITY_RANK[tier] ?? 0) <= capRank && stat.tierRanges[tier]) return tier;
    }
    const anyTier = Object.keys(stat.tierRanges)[0] as RodRarity | undefined;
    return anyTier ?? 'R';
  }
  const total = candidates.reduce((s, c) => s + c.w, 0);
  let r = Math.random() * total;
  for (const c of candidates) {
    r -= c.w;
    if (r <= 0) return c.tier;
  }
  return candidates[candidates.length - 1].tier;
}

function rollStatValueInRange(range: [number, number], unit: '%' | 'ms'): number {
  const [min, max] = range;
  if (max <= min) return min;
  if (unit === 'ms') {
    const step = 5;
    const steps = Math.max(1, Math.floor((max - min) / step));
    return min + Math.floor(Math.random() * (steps + 1)) * step;
  }
  return min + Math.floor(Math.random() * (max - min + 1));
}

/** Quay bộ dòng chỉ số mới cho 1 cây cần (giữ nguyên các dòng đã khóa, không trùng loại chỉ số) */
export function rollRodEnchantLines(
  rodRarity: RodRarity,
  existingLines: RodEnchantLine[] = [],
  cosmic = false,
): RodEnchantLine[] {
  const slotCount = getEnchantSlotCount(rodRarity);
  const eligible = getUnlockedEnchantStats(rodRarity);
  const maxLocks = Math.max(0, slotCount - 1);

  const attemptRoll = (): RodEnchantLine[] => {
    const out: (RodEnchantLine | null)[] = Array.from({ length: slotCount }, () => null);
    const usedStats = new Set<EnchantStatId>();
    let lockedKept = 0;

    // 1. Giữ nguyên các dòng đang khóa (tối đa maxLocks)
    for (let i = 0; i < Math.min(slotCount, existingLines.length); i++) {
      const line = existingLines[i];
      if (
        line &&
        line.locked &&
        lockedKept < maxLocks &&
        isEnchantStatUnlockedForRod(line.stat, rodRarity) &&
        !usedStats.has(line.stat)
      ) {
        out[i] = { ...line, locked: true };
        usedStats.add(line.stat);
        lockedKept++;
      }
    }

    // 2. Quay ngẫu nhiên các dòng chưa khóa
    for (let i = 0; i < slotCount; i++) {
      if (out[i]) continue;
      let pool = eligible.filter((s) => !usedStats.has(s.id));
      if (pool.length === 0) pool = eligible;
      const totalW = pool.reduce((s, d) => s + (cosmic ? d.cosmicWeight : d.weight), 0);
      let r = Math.random() * totalW;
      let picked = pool[pool.length - 1];
      for (const d of pool) {
        r -= cosmic ? d.cosmicWeight : d.weight;
        if (r <= 0) {
          picked = d;
          break;
        }
      }
      usedStats.add(picked.id);
      const tier = rollLineTierForStat(picked, rodRarity, cosmic);
      const range = picked.tierRanges[tier] ?? Object.values(picked.tierRanges)[0] ?? [2, 5];
      const value = rollStatValueInRange(range, picked.unit);
      out[i] = {
        uid: makeLineUid(),
        stat: picked.id,
        rarity: tier,
        value,
        locked: false,
      };
    }

    return out as RodEnchantLine[];
  };

  let next = attemptRoll();
  // Tránh cảm giác "quay y hệt cũ" trên các dòng mở khóa (thử lại tối đa 2 lần)
  if (existingLines.length === slotCount) {
    const sameUnlocked = (cand: RodEnchantLine[]) =>
      cand.every((l, idx) => l.locked || (existingLines[idx]?.stat === l.stat && existingLines[idx]?.value === l.value));
    if (sameUnlocked(next)) next = attemptRoll();
    if (sameUnlocked(next)) next = attemptRoll();
  }
  return next;
}

export function formatEnchantLineValue(line: Pick<RodEnchantLine, 'stat' | 'value'>): string {
  const def = ENCHANT_STAT_BY_ID[line.stat];
  if (!def) return `+${line.value}%`;
  return `${def.sign}${line.value}${def.unit}`;
}

export function formatEnchantLineLabel(line: Pick<RodEnchantLine, 'stat' | 'value'>): string {
  const def = ENCHANT_STAT_BY_ID[line.stat];
  if (!def) return `${line.stat} +${line.value}`;
  return `${def.emoji} ${def.name} ${formatEnchantLineValue(line)}`;
}

export function evaluateEnchantLineQuality(
  line: RodEnchantLine,
  rodRarity: RodRarity,
): { tierPct: number; overallPct: number; score: number } {
  const def = ENCHANT_STAT_BY_ID[line.stat];
  if (!def) return { tierPct: 50, overallPct: 50, score: 20 };
  const tierRange = def.tierRanges[line.rarity] ?? Object.values(def.tierRanges)[0] ?? [1, 10];
  const tierSpan = Math.max(1, tierRange[1] - tierRange[0]);
  const tierPct = Math.round(Math.max(0, Math.min(1, (line.value - tierRange[0]) / tierSpan)) * 100);
  const bounds = getEnchantStatBoundsForRod(line.stat, rodRarity);
  const allSpan = Math.max(1, bounds.max - bounds.min);
  const overallPct = Math.round(Math.max(0.08, Math.min(1, (line.value - bounds.min) / allSpan)) * 100);
  const rarityWeight: Record<RodRarity, number> = { N: 18, R: 32, SR: 52, SSR: 78, UR: 112, MYTHIC: 155 };
  const vipMult = def.isVip ? 1.28 : 1;
  const score = Math.round(((rarityWeight[line.rarity] ?? 25) * (0.78 + (tierPct / 100) * 0.32)) * vipMult);
  return { tierPct, overallPct, score };
}

export function computeEnchantLinesPower(lines: RodEnchantLine[], rodRarity: RodRarity): number {
  return lines.reduce((sum, l) => sum + evaluateEnchantLineQuality(l, rodRarity).score, 0);
}

export function getHighestEnchantLineRarity(lines: RodEnchantLine[]): RodRarity | null {
  if (!lines.length) return null;
  let best: RodRarity = lines[0].rarity;
  let bestRank = ENCHANT_RARITY_RANK[best] ?? 0;
  for (const l of lines) {
    const r = ENCHANT_RARITY_RANK[l.rarity] ?? 0;
    if (r > bestRank) {
      bestRank = r;
      best = l.rarity;
    }
  }
  return best;
}

export interface AggregatedEnchantBonus {
  lineCount: number;
  hasVipLine: boolean;
  highestRarity: RodRarity | null;
  biteMult: number;
  zoneBonus: number;
  missMult: number;
  sizeBonus: number;
  rareBonus: number;
  goldBonus: number;
  xpBonus: number;
  perfectMsBonus: number;
  mutationMult: number;
  doubleCatchChance: number;
  crownLuckBonus: number;
  bossDmgBonus: number;
  mythicBonus: number;
  durabilityGuardChance: number;
}

export function aggregateRodEnchantLines(lines: RodEnchantLine[]): AggregatedEnchantBonus {
  let bitePct = 0;
  let zonePct = 0;
  let snapPct = 0;
  let sizePct = 0;
  let rarePct = 0;
  let goldPct = 0;
  let xpPct = 0;
  let perfectMs = 0;
  let mutationPct = 0;
  let doubleCatchPct = 0;
  let crownPct = 0;
  let bossDmgPct = 0;
  let mythicPct = 0;
  let durGuardPct = 0;
  let hasVipLine = false;

  for (const line of lines) {
    const def = ENCHANT_STAT_BY_ID[line.stat];
    if (!def) continue;
    if (def.isVip) hasVipLine = true;
    const v = Math.max(0, Number(line.value) || 0);
    switch (line.stat) {
      case 'bite':
        bitePct += v;
        break;
      case 'zone':
        zonePct += v;
        break;
      case 'snap_save':
        snapPct += v;
        break;
      case 'size':
        sizePct += v;
        break;
      case 'rare':
        rarePct += v;
        break;
      case 'gold':
        goldPct += v;
        break;
      case 'xp':
        xpPct += v;
        break;
      case 'perfect_ms':
        perfectMs += v;
        break;
      case 'mutation':
        mutationPct += v;
        break;
      case 'double_catch':
        doubleCatchPct += v;
        break;
      case 'crown_luck':
        crownPct += v;
        break;
      case 'boss_dmg':
        bossDmgPct += v;
        break;
      case 'mythic_resonance':
        mythicPct += v;
        break;
      case 'durability_guard':
        durGuardPct += v;
        break;
    }
  }

  return {
    lineCount: lines.length,
    hasVipLine,
    highestRarity: getHighestEnchantLineRarity(lines),
    biteMult: Math.max(0.75, 1 - bitePct / 100),
    zoneBonus: Math.min(0.08, zonePct / 300),
    missMult: Math.max(0.55, 1 - snapPct / 100),
    sizeBonus: Math.min(0.45, sizePct / 100),
    rareBonus: Math.min(0.65, rarePct / 100),
    goldBonus: Math.min(0.6, goldPct / 100),
    xpBonus: Math.min(0.7, xpPct / 100),
    perfectMsBonus: Math.min(200, perfectMs),
    mutationMult: 1 + Math.min(0.85, mutationPct / 100),
    doubleCatchChance: Math.min(0.3, doubleCatchPct / 100),
    crownLuckBonus: Math.min(0.4, crownPct / 100),
    bossDmgBonus: Math.min(0.75, bossDmgPct / 100),
    mythicBonus: Math.min(0.85, mythicPct / 100),
    durabilityGuardChance: Math.min(0.6, durGuardPct / 100),
  };
}

export function summarizeRodEnchantLines(lines: RodEnchantLine[]): string {
  if (!lines.length) return '';
  return lines
    .map((l) => {
      const d = ENCHANT_STAT_BY_ID[l.stat];
      return d ? `${d.emoji} ${d.shortName} ${formatEnchantLineValue(l)}` : '';
    })
    .filter(Boolean)
    .join(' · ');
}

/** Chuyển đổi an toàn phù phép 1-dòng cũ sang định dạng đa dòng mới (tương thích 100% save cũ!) */
export function migrateLegacyEnchantToLines(enchantId: RodEnchantId, rodRarity: RodRarity): RodEnchantLine[] {
  const def = ROD_ENCHANT_BY_ID[enchantId];
  if (!def) return [];
  const cap = getMaxEnchantRarityForRodRarity(rodRarity);
  const clampTier = (t: RodRarity): RodRarity =>
    (ENCHANT_RARITY_RANK[t] ?? 0) <= (ENCHANT_RARITY_RANK[cap] ?? 1) ? t : cap;
  const tier = clampTier(def.rarity);
  const mk = (stat: EnchantStatId, value: number): RodEnchantLine => ({
    uid: `mig_${enchantId}_${stat}`,
    stat,
    rarity: tier,
    value,
    locked: false,
  });
  const slotCap = getEnchantSlotCount(rodRarity);
  const out: RodEnchantLine[] = [];
  if (def.rareBonus) out.push(mk('rare', Math.round(def.rareBonus * 100)));
  if (def.mutationMult && def.mutationMult > 1 && isEnchantStatUnlockedForRod('mutation', rodRarity)) {
    out.push(mk('mutation', Math.round((def.mutationMult - 1) * 100)));
  }
  if (def.sizeBonus) out.push(mk('size', Math.round(def.sizeBonus * 100)));
  if (def.goldBonus && isEnchantStatUnlockedForRod('gold', rodRarity)) {
    out.push(mk('gold', Math.round(def.goldBonus * 100)));
  }
  if (def.biteMult && def.biteMult < 1) out.push(mk('bite', Math.round((1 - def.biteMult) * 100)));
  if (def.xpBonus && isEnchantStatUnlockedForRod('xp', rodRarity)) {
    out.push(mk('xp', Math.round(def.xpBonus * 100)));
  }
  if (def.perfectMsBonus && isEnchantStatUnlockedForRod('perfect_ms', rodRarity)) {
    out.push(mk('perfect_ms', Math.round(def.perfectMsBonus)));
  }
  if (def.zoneBonus) out.push(mk('zone', Math.round(def.zoneBonus * 300)));
  if (def.missMult && def.missMult < 1) out.push(mk('snap_save', Math.round((1 - def.missMult) * 100)));
  return out.slice(0, slotCap);
}

/** Suy ra 1 RodEnchantId đại diện để đồng bộ huy hiệu cho hồ sơ online / BXH */
export function deriveLegacyEnchantIdFromLines(lines: RodEnchantLine[]): RodEnchantId | undefined {
  if (!lines.length) return undefined;
  let best = lines[0];
  for (const l of lines) {
    const rDiff = (ENCHANT_RARITY_RANK[l.rarity] ?? 0) - (ENCHANT_RARITY_RANK[best.rarity] ?? 0);
    if (rDiff > 0 || (rDiff === 0 && ENCHANT_STAT_BY_ID[l.stat]?.isVip && !ENCHANT_STAT_BY_ID[best.stat]?.isVip)) {
      best = l;
    }
  }
  if (best.rarity === 'MYTHIC') return 'divine';
  if (best.rarity === 'UR') return 'frenzied';
  switch (best.stat) {
    case 'mutation':
    case 'mythic_resonance':
      return 'blessed';
    case 'double_catch':
    case 'crown_luck':
    case 'boss_dmg':
    case 'durability_guard':
      return 'oceanic';
    case 'rare':
      return best.rarity === 'SSR' ? 'oceanic' : 'lucky';
    case 'gold':
      return 'gilded';
    case 'xp':
    case 'perfect_ms':
      return 'focus';
    case 'size':
      return 'colossal';
    case 'zone':
    case 'snap_save':
      return 'resilient';
    default:
      return 'swift';
  }
}

/** Chuẩn hóa & giới hạn 1 dòng chỉ số phù phép khi nạp hoặc lưu GameState */
export function sanitizeEnchantLine(raw: unknown, rodRarity: RodRarity): RodEnchantLine | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  const stat = typeof o.stat === 'string' && o.stat in ENCHANT_STAT_BY_ID ? (o.stat as EnchantStatId) : null;
  if (!stat || !isEnchantStatUnlockedForRod(stat, rodRarity)) return null;
  const def = ENCHANT_STAT_BY_ID[stat];
  const rawRarity = typeof o.rarity === 'string' && o.rarity in ENCHANT_RARITY_RANK ? (o.rarity as EnchantLineRarity) : 'R';
  const cap = getMaxEnchantRarityForRodRarity(rodRarity);
  const rarity: EnchantLineRarity =
    (ENCHANT_RARITY_RANK[rawRarity] ?? 0) <= (ENCHANT_RARITY_RANK[cap] ?? 1) ? rawRarity : cap;
  const bounds = getEnchantStatBoundsForRod(stat, rodRarity);
  const tierRange = def.tierRanges[rarity];
  const minVal = tierRange ? Math.min(bounds.min, tierRange[0]) : bounds.min;
  const maxVal = tierRange ? Math.max(bounds.max, tierRange[1]) : bounds.max;
  const rawVal = Number(o.value);
  if (!Number.isFinite(rawVal)) return null;
  const value = Math.max(minVal, Math.min(maxVal, Math.round(rawVal)));
  const uid = typeof o.uid === 'string' && o.uid.length > 0 && o.uid.length <= 48 ? o.uid : makeLineUid();
  return {
    uid,
    stat,
    rarity,
    value,
    locked: Boolean(o.locked),
  };
}

// =========================================================================
// 🗿 VẬT TỔ THỜI TIẾT (ĐÃ NGỪNG SỬ DỤNG — THỜI TIẾT TỰ ĐỘNG NGẪU NHIÊN TOÀN THẾ GIỚI)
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
    priceGold: 6500,
    priceShells: 4,
    durationMs: WEATHER_TOTEM_DURATION_MS,
    biteMult: 0.86,
    goldBonus: 0.1,
    summary: 'Ép Trời Quang Ban Ngày · -14% cắn · +10% Vàng',
    desc: 'Gọi nắng vàng rực rỡ ban ngày trong 10 phút, mở khóa cá Ban Ngày/Ưa Nắng, cắn nhanh hơn và thưởng +10% Vàng.',
  },
  {
    id: 'totem_rain',
    name: 'Vật Tổ Mưa Rào',
    shortName: 'Mưa Rào',
    emoji: '🌧️',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.45)',
    priceGold: 8500,
    priceShells: 5,
    durationMs: WEATHER_TOTEM_DURATION_MS,
    forceRain: true,
    rareBonus: 0.15,
    summary: 'Ép Mưa Rào/Tuyết · Mở toàn bộ cá Mưa · +15% Hiếm',
    desc: 'Triệu hồi cơn mưa rào (hoặc tuyết rơi ở Cực Quang) đánh thức mọi loài cá chỉ xuất hiện khi trời mưa.',
  },
  {
    id: 'totem_star',
    name: 'Vật Tổ Đêm Sao',
    shortName: 'Đêm Sao',
    emoji: '🌌',
    color: '#818cf8',
    glow: 'rgba(129, 140, 248, 0.5)',
    priceGold: 11000,
    priceShells: 6,
    durationMs: WEATHER_TOTEM_DURATION_MS,
    forceNight: true,
    nebulaMult: 1.35,
    summary: 'Ép Ban Đêm & Sương Đêm · Mở cá Đêm/Sương Mù · ×1.35 Tinh Vân',
    desc: 'Phủ bầu trời đêm đầy sao cùng sương đêm lên mặt nước, gọi toàn bộ loài cá Ban Đêm & Sương Mù và tăng mạnh Đột biến Tinh Vân.',
  },
  {
    id: 'totem_mutation',
    name: 'Vật Tổ Bão Đột Biến',
    shortName: 'Bão Đột Biến',
    emoji: '⛈️',
    color: '#e879f9',
    glow: 'rgba(232, 121, 249, 0.58)',
    priceGold: 22000,
    priceShells: 11,
    durationMs: WEATHER_TOTEM_DURATION_MS,
    mutationMult: 1.55,
    rareBonus: 0.18,
    summary: 'Ép Giông Bão & Gió · Mở cá Bão/Gió/Mưa · ×1.55 Đột Biến · +18% Hiếm',
    desc: 'Triệu hồi bão hào quang cực quang trong 10 phút — mở khóa toàn bộ cá Giông Bão, Gió Mạnh & Mưa Rào, nhân 1.55 tỉ lệ Đột Biến và +18% cá hiếm!',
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
    durationMs: 15 * 60_000,
    maxSlots: 2,
    upgradeGold: 0,
    shellMult: 1,
    relicChance: 0.04,
    accent: '#34d399',
    desc: 'Lồng tre đan thủ công miễn phí khởi đầu — thả tối đa 2 lồng, thu hoạch sau 15 phút.',
  },
  {
    tier: 2,
    id: 'trap_steel',
    name: 'Lồng Sắt Biển Sâu',
    emoji: '🦀',
    durationMs: 12 * 60_000,
    maxSlots: 3,
    upgradeGold: 25000,
    shellMult: 1.5,
    relicChance: 0.09,
    accent: '#38bdf8',
    desc: 'Khung thép không gỉ chịu áp lực cao — thả tối đa 3 lồng (12 phút), ×1.5 tỉ lệ Sò Biển & Tôm Hùm.',
  },
  {
    tier: 3,
    id: 'trap_crystal',
    name: 'Lồng Pha Lê Đại Dương',
    emoji: '💎',
    durationMs: 10 * 60_000,
    maxSlots: 4,
    upgradeGold: 95000,
    shellMult: 2.0,
    relicChance: 0.16,
    accent: '#c084fc',
    desc: 'Lồng pha lê phát quang thu hút sinh vật biển quý — thả 4 lồng (10 phút), tăng tỉ lệ rơi 🔮 Cổ Vật Phù Phép!',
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
    reqFish: 5,
    reward: { gold: 1000, gems: 5, shells: 1 },
    relics: 1,
    desc: 'Trưng bày ít nhất 5 cá trong Bảo Tàng Thủy Cung',
  },
  {
    id: 'aq_m2',
    label: 'Bộ Sưu Tập Sống Động',
    emoji: '🪸',
    reqFish: 12,
    reward: { gold: 2800, gems: 12, shells: 3 },
    relics: 1,
    desc: 'Trưng bày ít nhất 12 cá trong Bảo Tàng Thủy Cung',
  },
  {
    id: 'aq_m3',
    label: 'Thủy Cung Danh Tiếng',
    emoji: '🌟',
    reqPrestige: 1200,
    reward: { gold: 6000, gems: 20, shells: 5 },
    relics: 2,
    desc: 'Đạt 1.200 điểm Danh Vọng Thủy Cung',
  },
  {
    id: 'aq_m4',
    label: 'Kỳ Quan Hải Dương',
    emoji: '💎',
    reqPrestige: 3500,
    reward: { gold: 15000, gems: 40, shells: 10 },
    cosmicRelics: 1,
    desc: 'Đạt 3.500 điểm Danh Vọng Thủy Cung',
  },
  {
    id: 'aq_m5',
    label: 'Hoàng Gia Thủy Cung',
    emoji: '👑',
    reqPrestige: 8500,
    reward: { gold: 40000, gems: 80, shells: 20 },
    cosmicRelics: 2,
    desc: 'Đạt 8.500 điểm Danh Vọng Thủy Cung',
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
