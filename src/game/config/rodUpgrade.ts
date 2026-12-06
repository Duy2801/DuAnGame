// =========================================================================
// ⚒️ HỆ THỐNG ĐỘ BỀN, CẢI TIẾN CẦN CÂU (GIỚI HẠN THEO PHẨM +2 → +8) & VẬT LIỆU
// =========================================================================

import { ROD_BY_ID, type RodRarity } from './shops';
import { BOBBER_BY_ID, REEL_BY_ID } from './tackle';

export type RodFuelFamily = 'natural' | 'alloy' | 'ocean' | 'elemental' | 'astral';

export type RodFuelId =
  | 'fuel_resin'
  | 'fuel_gear_oil'
  | 'fuel_abyss_oil'
  | 'fuel_dragon_fire'
  | 'fuel_astral_ether';

export type RodMaterialId =
  | RodFuelId
  | 'mat_wax'
  | 'mat_carbon_fiber'
  | 'mat_titanium_ring'
  | 'mat_dragon_scale'
  | 'mat_star_crystal'
  | 'mat_mythic_core'
  | 'mat_repair_kit'
  | 'mat_temper_oil'
  | 'mat_aegis_elixir'
  | 'mat_protect_charm';

export type RepairItemId = 'mat_repair_kit' | 'mat_temper_oil' | 'mat_aegis_elixir';

export const REPAIR_ITEM_IDS: readonly RepairItemId[] = [
  'mat_repair_kit',
  'mat_temper_oil',
  'mat_aegis_elixir',
];

export type RodShopCategory = 'fuel' | 'material' | 'tool';

export interface RodFamilyMeta {
  id: RodFuelFamily;
  name: string;
  shortName: string;
  emoji: string;
  fuelId: RodFuelId;
  accent: string;
  desc: string;
}

export interface RodMaterialDef {
  id: RodMaterialId;
  name: string;
  shortName: string;
  emoji: string;
  category: RodShopCategory;
  rarity: RodRarity;
  priceGold?: number;
  priceShells?: number;
  priceGems?: number;
  /** Giới hạn số lượng mua tối đa mỗi ngày tại Tiệm Vật Liệu (reset 00:00 mỗi ngày) */
  dailyLimit?: number;
  /** Thông tin nguồn rớt kèm Sò khi quay Hộp Cần / Máy / Phao */
  gachaDropInfo?: string;
  /** Đánh dấu đây là vật phẩm chuyên dụng dùng để hồi phục độ bền */
  isRepairItem?: boolean;
  accent: string;
  usedFor: string;
  desc: string;
  /** Chỉ có với nhóm fuel: ánh xạ 1-1 tới dòng cần tương ứng */
  family?: RodFuelFamily;
}

export const MAX_ROD_UPGRADE = 8;

/** Giới hạn cấp cải tiến tối đa theo phẩm cấp cần câu (không cho cường hóa vô hạn hay cần thường vượt mặt cần hiếm) */
export const ROD_UPGRADE_CAP_BY_RARITY: Record<RodRarity, number> = {
  N: 2,
  R: 3,
  SR: 4,
  SSR: 5,
  UR: 6,
  MYTHIC: 8,
};

/** Lấy bậc cải tiến tối đa theo phẩm cấp */
export function getRodMaxUpgradeByRarity(rarity: RodRarity): number {
  return ROD_UPGRADE_CAP_BY_RARITY[rarity] ?? 2;
}

/** Lấy bậc cải tiến tối đa của 1 cây cần cụ thể */
export function getRodMaxUpgrade(rodId: string): number {
  const rod = ROD_BY_ID[rodId] ?? ROD_BY_ID.rod_bamboo;
  return getRodMaxUpgradeByRarity(rod.rarity);
}

/** Độ bền gốc theo phẩm cấp cần câu (tăng thêm +6% mỗi bậc cải tiến, tối đa +48% ở +8 MYTHIC) */
export const BASE_ROD_DURABILITY: Record<RodRarity, number> = {
  N: 45,
  R: 80,
  SR: 130,
  SSR: 200,
  UR: 300,
  MYTHIC: 450,
};

/** Độ bền gốc của Máy Câu theo phẩm cấp (chịu tải trực tiếp khi kéo cá) */
export const BASE_REEL_DURABILITY: Record<RodRarity, number> = {
  N: 55,
  R: 95,
  SR: 150,
  SSR: 230,
  UR: 340,
  MYTHIC: 500,
};

/** Độ bền gốc của Phao Câu theo phẩm cấp */
export const BASE_BOBBER_DURABILITY: Record<RodRarity, number> = {
  N: 40,
  R: 70,
  SR: 110,
  SSR: 170,
  UR: 250,
  MYTHIC: 360,
};

/** Mức hao mòn độ bền Cần Câu mỗi lần kéo cá theo độ hiếm cá */
export const CATCH_DURABILITY_WEAR: Record<'common' | 'rare' | 'epic' | 'legendary' | 'mythic', number> = {
  common: 1,
  rare: 2,
  epic: 3,
  legendary: 5,
  mythic: 8,
};

/** Mức hao mòn độ bền Máy Câu mỗi lần kéo cá theo độ hiếm cá */
export const REEL_CATCH_DURABILITY_WEAR: Record<'common' | 'rare' | 'epic' | 'legendary' | 'mythic', number> = {
  common: 1,
  rare: 2,
  epic: 3,
  legendary: 4,
  mythic: 6,
};

/** Mức hao mòn độ bền Phao Câu mỗi lần kéo cá theo độ hiếm cá */
export const BOBBER_CATCH_DURABILITY_WEAR: Record<'common' | 'rare' | 'epic' | 'legendary' | 'mythic', number> = {
  common: 1,
  rare: 1,
  epic: 2,
  legendary: 3,
  mythic: 5,
};

/** Hao mòn khi cá giật đứt cước / sẩy trong pha kéo (Cần / Máy / Phao) */
export const LINE_SNAP_DURABILITY_WEAR = 2;
export const REEL_SNAP_DURABILITY_WEAR = 2;
export const BOBBER_SNAP_DURABILITY_WEAR = 2;

/** Tỷ lệ thành công gốc theo bậc mục tiêu (+1 → +8) */
export const UPGRADE_BASE_SUCCESS_PCT: readonly number[] = [
  100, // +0 → +1
  100, // +1 → +2
  90,  // +2 → +3
  78,  // +3 → +4
  65,  // +4 → +5
  52,  // +5 → +6
  38,  // +6 → +7
  25,  // +7 → +8
];

/** 5 Dòng Cần Câu — mỗi dòng sử dụng 1 loại Nhiên Liệu chuyên biệt khác nhau */
export const ROD_FAMILIES: Record<RodFuelFamily, RodFamilyMeta> = {
  natural: {
    id: 'natural',
    name: 'Cần Mộc & Tự Nhiên',
    shortName: 'Cần Mộc',
    emoji: '🎋',
    fuelId: 'fuel_resin',
    accent: '#4ade80',
    desc: 'Cần chế tác từ tre, trúc, gỗ quý, gốm, xương cổ & thần thụ tự nhiên.',
  },
  alloy: {
    id: 'alloy',
    name: 'Cần Cơ Khí & Hợp Kim',
    shortName: 'Cần Cơ Khí',
    emoji: '⚙️',
    fuelId: 'fuel_gear_oil',
    accent: '#60a5fa',
    desc: 'Cần rèn từ sắt thép, nhôm hàng không, carbon thi đấu, bạch kim & hoàng kim.',
  },
  ocean: {
    id: 'ocean',
    name: 'Cần Biển Sâu & Băng Pha Lê',
    shortName: 'Cần Biển Sâu',
    emoji: '🌊',
    fuelId: 'fuel_abyss_oil',
    accent: '#22d3ee',
    desc: 'Cần khảm san hô, băng tinh, dạ minh châu, lam ngọc & linh khí đại dương.',
  },
  elemental: {
    id: 'elemental',
    name: 'Cần Long Viêm & Nguyên Tố',
    shortName: 'Cần Nguyên Tố',
    emoji: '🔥',
    fuelId: 'fuel_dragon_fire',
    accent: '#fb923c',
    desc: 'Cần mang sức mạnh dung nham, lôi đình, huyết ngọc, thần long & chu tước.',
  },
  astral: {
    id: 'astral',
    name: 'Cần Tinh Tú & Vũ Trụ',
    shortName: 'Cần Tinh Vân',
    emoji: '🌌',
    fuelId: 'fuel_astral_ether',
    accent: '#c084fc',
    desc: 'Thần khí dệt từ ánh cực quang, nguyệt ảnh, thời không & ngân hà vô cực.',
  },
};

export const ROD_FAMILY_LIST: readonly RodFamilyMeta[] = [
  ROD_FAMILIES.natural,
  ROD_FAMILIES.alloy,
  ROD_FAMILIES.ocean,
  ROD_FAMILIES.elemental,
  ROD_FAMILIES.astral,
];

/** Bảng phân loại toàn bộ 50 cây cần vào 5 dòng nhiên liệu */
const ROD_FAMILY_MAP: Record<string, RodFuelFamily> = {
  // 1. Cần Mộc & Tự Nhiên -> fuel_resin
  rod_bamboo: 'natural',
  rod_reed: 'natural',
  rod_wood: 'natural',
  rod_pine: 'natural',
  rod_bronze_old: 'natural',
  rod_willow: 'natural',
  rod_clay: 'natural',
  rod_oak: 'natural',
  rod_bone: 'natural',
  rod_emerald_mist: 'natural',
  rod_lotus: 'natural',
  rod_chaos: 'natural',

  // 2. Cần Cơ Khí & Hợp Kim -> fuel_gear_oil
  rod_iron: 'alloy',
  rod_alu: 'alloy',
  rod_fiber: 'alloy',
  rod_copper_refined: 'alloy',
  rod_steel: 'alloy',
  rod_silver_plain: 'alloy',
  rod_carbon: 'alloy',
  rod_platinum: 'alloy',
  rod_gold: 'alloy',
  rod_valkyrie: 'alloy',

  // 3. Cần Biển Sâu & Băng Pha Lê -> fuel_abyss_oil
  rod_coral: 'ocean',
  rod_abyss_stone: 'ocean',
  rod_silver: 'ocean',
  rod_crystal: 'ocean',
  rod_pearl: 'ocean',
  rod_jade: 'ocean',
  rod_diamond: 'ocean',
  rod_sapphire: 'ocean',
  rod_poseidon: 'ocean',
  rod_leviathan: 'ocean',
  rod_kraken: 'ocean',

  // 4. Cần Long Viêm & Nguyên Tố -> fuel_dragon_fire
  rod_amber: 'elemental',
  rod_amethyst: 'elemental',
  rod_topaz: 'elemental',
  rod_obsidian: 'elemental',
  rod_ruby: 'elemental',
  rod_thunder: 'elemental',
  rod_magma: 'elemental',
  rod_sun_gold: 'elemental',
  rod_dragon: 'elemental',
  rod_phoenix: 'elemental',

  // 5. Cần Tinh Tú & Vũ Trụ -> fuel_astral_ether
  rod_aurora: 'astral',
  rod_rainbow: 'astral',
  rod_moon_shadow: 'astral',
  rod_genesis: 'astral',
  rod_galaxy: 'astral',
  rod_chronos: 'astral',
  rod_singularity: 'astral',
};

export function getRodFamily(rodId: string): RodFamilyMeta {
  const fam = ROD_FAMILY_MAP[rodId];
  if (fam) return ROD_FAMILIES[fam];
  const r = ROD_BY_ID[rodId];
  if (r?.rarity === 'MYTHIC') return ROD_FAMILIES.astral;
  if (r?.rarity === 'UR') return ROD_FAMILIES.elemental;
  if (r?.rarity === 'SSR') return ROD_FAMILIES.ocean;
  if (r?.rarity === 'SR' || r?.rarity === 'R') return ROD_FAMILIES.alloy;
  return ROD_FAMILIES.natural;
}

/** Danh mục 13 Vật Liệu, Nhiên Liệu & Dụng Cụ bán tại Tiệm Vật Liệu Cần Câu */
export const ROD_SHOP_ITEMS: readonly RodMaterialDef[] = [
  // ---- A. 5 NHIÊN LIỆU CHUYÊN BIỆT THEO LOẠI CẦN ----
  {
    id: 'fuel_resin',
    name: 'Nhựa Thông Hoàng Kim',
    shortName: 'Nhựa Thông',
    emoji: '🪵',
    category: 'fuel',
    family: 'natural',
    rarity: 'N',
    priceGold: 450,
    accent: '#4ade80',
    usedFor: 'Nhiên liệu cho Cần Mộc & Tự Nhiên (Tre, Trúc, Gỗ, Liễu, Sen, Yggdrasil)',
    desc: 'Nhựa thông rừng tinh luyện thấm sâu vào thớ gỗ giúp thân cần dẻo dai, chống nứt gãy.',
  },
  {
    id: 'fuel_gear_oil',
    name: 'Dầu Máy Thủy Lực',
    shortName: 'Dầu Thủy Lực',
    emoji: '⚙️',
    category: 'fuel',
    family: 'alloy',
    rarity: 'R',
    priceGold: 950,
    accent: '#60a5fa',
    usedFor: 'Nhiên liệu cho Cần Cơ Khí & Hợp Kim (Sắt, Thép, Carbon, Bạch Kim, Hoàng Kim)',
    desc: 'Dầu tổng hợp chịu áp suất cao bảo vệ khớp nối kim loại và tăng độ mượt lực kéo.',
  },
  {
    id: 'fuel_abyss_oil',
    name: 'Tinh Dầu Biển Sâu',
    shortName: 'Dầu Biển Sâu',
    emoji: '🌊',
    category: 'fuel',
    family: 'ocean',
    rarity: 'SR',
    priceGold: 1800,
    accent: '#22d3ee',
    usedFor: 'Nhiên liệu cho Cần Biển Sâu & Băng Pha Lê (San Hô, Pha Lê, Lam Ngọc, Poseidon, Kraken)',
    desc: 'Chiết xuất tảo phát quang và ngọc trai đáy vực giúp chống ăn mòn nước mặn, dẫn dụ cá quý.',
  },
  {
    id: 'fuel_dragon_fire',
    name: 'Hỏa Tinh Long Viêm',
    shortName: 'Hỏa Long Viêm',
    emoji: '🔥',
    category: 'fuel',
    family: 'elemental',
    rarity: 'SSR',
    priceGold: 3200,
    accent: '#fb923c',
    usedFor: 'Nhiên liệu cho Cần Long Viêm & Nguyên Tố (Dung Nham, Lôi Đình, Huyết Ngọc, Long Vương)',
    desc: 'Tinh thể lửa luyện kim nung đỏ thân cần, khuếch đại sức kéo thủy quái & tỉ lệ đột biến.',
  },
  {
    id: 'fuel_astral_ether',
    name: 'Tinh Chất Tinh Vân',
    shortName: 'Tinh Chất Sao',
    emoji: '🌌',
    category: 'fuel',
    family: 'astral',
    rarity: 'UR',
    priceGold: 5500,
    priceShells: 3,
    accent: '#c084fc',
    usedFor: 'Nhiên liệu cho Cần Tinh Tú & Vũ Trụ (Cực Quang, Ngân Hà, Chronos, Khởi Nguyên, Lỗ Đen)',
    desc: 'Dòng năng lượng tinh tú cô đặc chỉ tương thích với các cây thần khí vũ trụ.',
  },

  // ---- B. 6 VẬT LIỆU CẢI TIẾN / CƯỜNG HÓA CẦN ----
  {
    id: 'mat_wax',
    name: 'Sáp Ong Dưỡng Cần',
    shortName: 'Sáp Dưỡng',
    emoji: '🕯️',
    category: 'material',
    rarity: 'N',
    priceGold: 400,
    accent: '#facc15',
    usedFor: 'Cải tiến cần Thường (N, tối đa +2) & bậc sơ cấp (+1 → +2)',
    desc: 'Phủ lớp bảo vệ chống thấm nước, tăng độ bền và độ bóng mượt cho thân cần.',
  },
  {
    id: 'mat_carbon_fiber',
    name: 'Sợi Carbon Siêu Bền',
    shortName: 'Sợi Carbon',
    emoji: '🧵',
    category: 'material',
    rarity: 'R',
    priceGold: 1100,
    accent: '#38bdf8',
    usedFor: 'Cải tiến cần Hiếm (R) & Siêu Hiếm (SR)',
    desc: 'Sợi carbon hàng không siêu nhẹ đan chéo gia cố lõi cần, tăng độ bền & lực giật.',
  },
  {
    id: 'mat_titanium_ring',
    name: 'Khoen Fuji Titan',
    shortName: 'Khoen Titan',
    emoji: '💍',
    category: 'material',
    rarity: 'SR',
    priceGold: 2400,
    accent: '#a855f7',
    usedFor: 'Cải tiến cần Siêu Hiếm (SR) & Cực Hiếm (SSR)',
    desc: 'Vòng dẫn dây titan siêu trơn giảm ma sát cực đại, tăng tốc độ cá cắn & tránh đứt cước.',
  },
  {
    id: 'mat_dragon_scale',
    name: 'Vảy Giao Long Cổ',
    shortName: 'Vảy Giao Long',
    emoji: '🐉',
    category: 'material',
    rarity: 'SSR',
    priceGold: 4800,
    priceShells: 3,
    accent: '#f59e0b',
    usedFor: 'Cải tiến cần Cực Hiếm (SSR) & Huyền Thoại (UR)',
    desc: 'Vảy giao long cứng hơn thép rèn vào khớp cần, khuếch đại kích thước & sức kéo cá khủng.',
  },
  {
    id: 'mat_star_crystal',
    name: 'Tinh Thể Sao Băng',
    shortName: 'Tinh Thể Sao',
    emoji: '💠',
    category: 'material',
    rarity: 'UR',
    priceGold: 9500,
    priceShells: 5,
    accent: '#f43f5e',
    usedFor: 'Cải tiến cần Huyền Thoại (UR), Thần Thoại (MYTHIC) & bậc cao (+5 → +7)',
    desc: 'Mảnh tinh thể rơi từ bầu trời sao băng mang năng lượng may mắn săn cá đột biến.',
  },
  {
    id: 'mat_mythic_core',
    name: 'Lõi Hư Không Hải Thần',
    shortName: 'Lõi Hải Thần',
    emoji: '🔮',
    category: 'material',
    rarity: 'MYTHIC',
    priceGold: 22000,
    priceShells: 10,
    priceGems: 5,
    accent: '#22d3ee',
    usedFor: 'Cải tiến bậc đỉnh cao (+6 → +8) cho cần Huyền Thoại (UR) & Thần Thoại (MYTHIC)',
    desc: 'Bảo thạch tối cao của lò rèn biển sâu, khai mở sức mạnh cực hạn và độ bền vượt trội.',
  },

  // ---- C. 4 VẬT PHẨM HỒI ĐỘ BỀN HIẾM (GIỚI HẠN NGÀY) & BÙA CHÚC PHÚC ----
  {
    id: 'mat_repair_kit',
    name: 'Bộ Keo & Chỉ Sửa Bền',
    shortName: 'Keo Sửa Bền',
    emoji: '🧰',
    category: 'tool',
    rarity: 'R',
    priceGold: 5500,
    priceShells: 8,
    dailyLimit: 3,
    isRepairItem: true,
    gachaDropInfo: 'Rớt kèm 🐚 Sò khi quay Hộp Cần / Máy / Phao (Mộc · Bạc · Hoàng Kim · Thần Thoại)',
    accent: '#34d399',
    usedFor: 'Vật phẩm hồi độ bền bắt buộc cho Cần / Máy / Phao bậc N–R (và nguyên liệu phụ bậc SR–SSR). Chỉ tăng độ bền, KHÔNG chống vỡ khi về 0!',
    desc: 'Bộ keo gia cố, chỉ cường lực và mỡ dưỡng trục khan hiếm. Phải gom đủ số lượng mới sửa được — mua giới hạn 3 cái/ngày hoặc săn cùng 🐚 Sò khi quay hộp.',
  },
  {
    id: 'mat_temper_oil',
    name: 'Tinh Dầu Tôi Bền Cao Cấp',
    shortName: 'Tinh Dầu Bền',
    emoji: '🧪',
    category: 'tool',
    rarity: 'SSR',
    priceGold: 22000,
    priceShells: 22,
    priceGems: 18,
    dailyLimit: 2,
    isRepairItem: true,
    gachaDropInfo: 'Rớt hiếm kèm 🐚 Sò khi quay Hộp Bạc / Hoàng Kim / Thần Thoại',
    accent: '#f59e0b',
    usedFor: 'Vật phẩm hồi độ bền bắt buộc cho Cần / Máy / Phao bậc SR–SSR (và nguyên liệu phụ bậc UR–MYTHIC). Chỉ phục hồi độ bền, KHÔNG đảm bảo bất tử!',
    desc: 'Tinh dầu tôi luyện hợp kim biển sâu cực kỳ đắt đỏ. Cần gom đủ nhiều lọ mới có thể phục hồi trang bị SR–SSR — giới hạn chỉ bán 2 lọ/ngày.',
  },
  {
    id: 'mat_aegis_elixir',
    name: 'Huyết Tinh Phục Hồi Thần Khí',
    shortName: 'Huyết Tinh',
    emoji: '💎',
    category: 'tool',
    rarity: 'UR',
    priceGold: 68000,
    priceShells: 55,
    priceGems: 45,
    dailyLimit: 1,
    isRepairItem: true,
    gachaDropInfo: 'Rớt cực hiếm kèm 🐚 Sò khi quay Hộp Hoàng Kim VIP & Hộp Thần Thoại',
    accent: '#f43f5e',
    usedFor: 'Vật phẩm hồi độ bền tối thượng bắt buộc cho Cần / Máy / Phao bậc UR & MYTHIC. Chỉ hồi điểm độ bền — để tụt về 0 vẫn vỡ mất vĩnh viễn!',
    desc: 'Kết tinh năng lượng biển sâu quý giá bậc nhất dùng để hàn gắn rạn nứt trên Thần Khí UR/MYTHIC. Giá rất cao và giới hạn đúng 1 viên/ngày!',
  },
  {
    id: 'mat_protect_charm',
    name: 'Bùa Chúc Phúc Thợ Rèn',
    shortName: 'Bùa Chúc Phúc',
    emoji: '🍀',
    category: 'tool',
    rarity: 'SSR',
    priceGold: 14000,
    priceShells: 12,
    dailyLimit: 2,
    accent: '#fbbf24',
    usedFor: 'Kích hoạt khi cải tiến (+3 → +8): CHỈ tăng +12% tỷ lệ rèn thành công — KHÔNG bảo vệ độ bền, rèn trượt vẫn hao độ bền!',
    desc: 'Lá bùa may mắn của lò rèn giúp tăng cơ hội cường hóa thành công, không có bất kỳ hiệu ứng bất tử hay chống mất độ bền nào.',
  },
];

export interface GachaRepairDropTier {
  /** Tổng xác suất rơi kèm 1 vật phẩm hồi độ bền khi hộp ra 🐚 Sò Biển (0..1) */
  chance: number;
  /** Trọng số chọn giữa 3 bậc vật phẩm hồi độ bền */
  weights: { id: RepairItemId; weight: number }[];
}

/** Tỉ lệ rơi kèm Vật Phẩm Hồi Độ Bền cùng 🐚 Sò Biển theo cấp hộp (Mộc / Bạc / Hoàng Kim / Thần Thoại) */
export const GACHA_REPAIR_DROP_BY_TIER: Record<'wood' | 'silver' | 'gold' | 'mythic', GachaRepairDropTier> = {
  wood: {
    chance: 0.11,
    weights: [
      { id: 'mat_repair_kit', weight: 86 },
      { id: 'mat_temper_oil', weight: 14 },
    ],
  },
  silver: {
    chance: 0.17,
    weights: [
      { id: 'mat_repair_kit', weight: 70 },
      { id: 'mat_temper_oil', weight: 27 },
      { id: 'mat_aegis_elixir', weight: 3 },
    ],
  },
  gold: {
    chance: 0.25,
    weights: [
      { id: 'mat_repair_kit', weight: 40 },
      { id: 'mat_temper_oil', weight: 46 },
      { id: 'mat_aegis_elixir', weight: 14 },
    ],
  },
  mythic: {
    chance: 0.34,
    weights: [
      { id: 'mat_repair_kit', weight: 24 },
      { id: 'mat_temper_oil', weight: 47 },
      { id: 'mat_aegis_elixir', weight: 29 },
    ],
  },
};

export function getGachaBoxTier(boxId: string): 'wood' | 'silver' | 'gold' | 'mythic' {
  if (boxId.includes('mythic')) return 'mythic';
  if (boxId.includes('gold')) return 'gold';
  if (boxId.includes('silver')) return 'silver';
  return 'wood';
}

export const ROD_MATERIAL_BY_ID: Record<RodMaterialId, RodMaterialDef> = Object.fromEntries(
  ROD_SHOP_ITEMS.map((item) => [item.id, item]),
) as Record<RodMaterialId, RodMaterialDef>;

/** Tính độ bền tối đa của 1 cây cần dựa trên phẩm cấp + bậc cải tiến (giới hạn theo phẩm cấp) */
export function calcRodMaxDurability(rodId: string, plus = 0): number {
  const rod = ROD_BY_ID[rodId] ?? ROD_BY_ID.rod_bamboo;
  const maxPlus = getRodMaxUpgradeByRarity(rod.rarity);
  const safePlus = Math.max(0, Math.min(maxPlus, Math.floor(plus)));
  const base = BASE_ROD_DURABILITY[rod.rarity] ?? 45;
  return Math.round(base * (1 + safePlus * 0.06));
}

export interface RodUpgradeBonuses {
  plus: number;
  maxDurabilityBonusPct: number;
  rareMult: number;
  biteMult: number;
  sizeBonus: number;
  zoneBonus: number;
  snapMult: number;
  mutationBonus: number;
}

/** Chỉ số cộng thêm thực tế từ bậc cải tiến (+0 → +8, cân đối vừa phải để giữ giá trị phẩm cấp cần) */
export function calcRodUpgradeBonuses(plus = 0): RodUpgradeBonuses {
  const p = Math.max(0, Math.min(MAX_ROD_UPGRADE, Math.floor(plus)));
  return {
    plus: p,
    maxDurabilityBonusPct: p * 6,
    rareMult: Number((1 + p * 0.015).toFixed(3)),   // +1.5%/bậc (tối đa +12% ở +8)
    biteMult: Number((1 - p * 0.01).toFixed(3)),    // -1.0%/bậc (tối đa -8% ở +8)
    sizeBonus: Number((p * 0.01).toFixed(3)),       // +0.01/bậc (tối đa +0.08 ở +8)
    zoneBonus: Number((p * 0.0025).toFixed(4)),     // +0.25%/bậc (tối đa +2.0% ở +8)
    snapMult: Number((1 - p * 0.015).toFixed(3)),   // -1.5%/bậc (tối đa -12% ở +8)
    mutationBonus: Number((p * 0.005).toFixed(3)),  // +0.5%/bậc (tối đa +4% ở +8)
  };
}

export interface RodUpgradeIngredient {
  id: RodMaterialId;
  qty: number;
  isFuel?: boolean;
}

export interface RodUpgradeRecipe {
  rodId: string;
  fromPlus: number;
  toPlus: number;
  maxPlus: number;
  family: RodFamilyMeta;
  goldCost: number;
  baseSuccessPct: number;
  ingredients: RodUpgradeIngredient[];
}

const RARITY_GOLD_SCALE: Record<RodRarity, number> = {
  N: 1,
  R: 2.0,
  SR: 3.6,
  SSR: 6.4,
  UR: 11.0,
  MYTHIC: 18.0,
};

function primaryMaterialFor(rarity: RodRarity, toPlus: number): RodMaterialId {
  if (rarity === 'MYTHIC') return toPlus >= 6 ? 'mat_mythic_core' : 'mat_star_crystal';
  if (rarity === 'UR') return toPlus >= 6 ? 'mat_mythic_core' : toPlus >= 4 ? 'mat_star_crystal' : 'mat_dragon_scale';
  if (rarity === 'SSR') return toPlus >= 5 ? 'mat_star_crystal' : toPlus >= 3 ? 'mat_dragon_scale' : 'mat_titanium_ring';
  if (rarity === 'SR') return toPlus >= 4 ? 'mat_dragon_scale' : toPlus >= 2 ? 'mat_titanium_ring' : 'mat_carbon_fiber';
  if (rarity === 'R') return toPlus >= 3 ? 'mat_titanium_ring' : toPlus >= 2 ? 'mat_carbon_fiber' : 'mat_wax';
  return toPlus >= 2 ? 'mat_carbon_fiber' : 'mat_wax';
}

/** Tính công thức cải tiến riêng cho từng cây cần (nhiên liệu theo dòng cần + vật liệu theo phẩm & bậc, khóa theo trần phẩm cấp) */
export function getRodUpgradeRecipe(rodId: string, currentPlus: number): RodUpgradeRecipe | null {
  const rod = ROD_BY_ID[rodId] ?? ROD_BY_ID.rod_bamboo;
  const maxPlus = getRodMaxUpgradeByRarity(rod.rarity);
  const fromPlus = Math.max(0, Math.min(maxPlus, Math.floor(currentPlus)));
  if (fromPlus >= maxPlus) return null;
  const toPlus = fromPlus + 1;
  const family = getRodFamily(rod.id);
  const scale = RARITY_GOLD_SCALE[rod.rarity] ?? 1;

  const goldCost = Math.round((550 + toPlus * toPlus * 260) * scale);
  const fuelQty = Math.max(1, Math.ceil(toPlus * 0.65));
  const primaryMat = primaryMaterialFor(rod.rarity, toPlus);
  const matQty = Math.max(1, Math.ceil(toPlus * 0.55));

  const ingredients: RodUpgradeIngredient[] = [
    { id: family.fuelId, qty: fuelQty, isFuel: true },
    { id: primaryMat, qty: matQty },
  ];

  // Từ bậc +6 trở lên (UR / MYTHIC) cần thêm chất xúc tác cao cấp
  if (toPlus >= 6 && toPlus < 8 && primaryMat !== 'mat_star_crystal' && primaryMat !== 'mat_mythic_core') {
    ingredients.push({ id: 'mat_star_crystal', qty: 1 });
  } else if (toPlus >= 8 && primaryMat !== 'mat_mythic_core') {
    ingredients.push({ id: 'mat_mythic_core', qty: 1 });
  }

  return {
    rodId: rod.id,
    fromPlus,
    toPlus,
    maxPlus,
    family,
    goldCost,
    baseSuccessPct: UPGRADE_BASE_SUCCESS_PCT[fromPlus] ?? 25,
    ingredients,
  };
}

export interface RepairRequirement {
  id: RodMaterialId;
  qty: number;
  isFuel?: boolean;
  isRepairItem?: boolean;
}

export interface RodRepairQuote {
  rodId: string;
  rarity: RodRarity;
  family: RodFamilyMeta;
  missingDur: number;
  /** Vật phẩm hồi độ bền chủ đạo theo phẩm cấp của cây cần */
  primaryRepairItemId: RepairItemId;
  /** Sửa đầy 100%: yêu cầu đủ số lượng vật phẩm hồi độ bền + nhiên liệu đúng dòng cần + Vàng công thợ */
  fullGoldCost: number;
  fullIngredients: RepairRequirement[];
  /** Vá nhanh (+35% độ bền tối đa): tốn ít vật phẩm hơn nhưng vẫn bắt buộc đúng bậc vật phẩm hồi độ bền */
  patchRestoreAmount: number;
  patchGoldCost: number;
  patchIngredients: RepairRequirement[];
  /** Trường tương thích nhanh */
  goldCost: number;
  fuelId: RodFuelId;
  fuelQty: number;
}

function primaryRepairItemForRarity(rarity: RodRarity): RepairItemId {
  if (rarity === 'MYTHIC' || rarity === 'UR') return 'mat_aegis_elixir';
  if (rarity === 'SSR' || rarity === 'SR') return 'mat_temper_oil';
  return 'mat_repair_kit';
}

function buildScaledRepairIngredients(
  rarity: RodRarity,
  missingRatio: number,
  mode: 'full' | 'patch',
  gearScale: number,
  rodFuelId?: RodFuelId,
): RepairRequirement[] {
  if (missingRatio <= 0) return [];
  const r = Math.max(0.15, Math.min(1, missingRatio));
  const out: RepairRequirement[] = [];
  const scaleQty = (minQ: number, maxQ: number) =>
    Math.max(minQ, Math.min(maxQ, Math.ceil((minQ + (maxQ - minQ) * r) * gearScale)));

  if (mode === 'patch') {
    if (rarity === 'MYTHIC') {
      out.push({ id: 'mat_aegis_elixir', qty: 1, isRepairItem: true });
      out.push({ id: 'mat_temper_oil', qty: 1, isRepairItem: true });
    } else if (rarity === 'UR') {
      out.push({ id: 'mat_aegis_elixir', qty: 1, isRepairItem: true });
    } else if (rarity === 'SSR') {
      out.push({ id: 'mat_temper_oil', qty: 1, isRepairItem: true });
      out.push({ id: 'mat_repair_kit', qty: 1, isRepairItem: true });
    } else if (rarity === 'SR') {
      out.push({ id: 'mat_temper_oil', qty: 1, isRepairItem: true });
    } else {
      out.push({ id: 'mat_repair_kit', qty: 1, isRepairItem: true });
    }
    return out;
  }

  // Full 100% repair — requires sufficient quantity of scarce repair items by tier + fuel (for rods)
  if (rarity === 'MYTHIC') {
    out.push({ id: 'mat_aegis_elixir', qty: scaleQty(2, 5), isRepairItem: true });
    out.push({ id: 'mat_temper_oil', qty: scaleQty(2, 4), isRepairItem: true });
  } else if (rarity === 'UR') {
    out.push({ id: 'mat_aegis_elixir', qty: scaleQty(1, 3), isRepairItem: true });
    out.push({ id: 'mat_temper_oil', qty: scaleQty(1, 3), isRepairItem: true });
  } else if (rarity === 'SSR') {
    out.push({ id: 'mat_temper_oil', qty: scaleQty(2, 4), isRepairItem: true });
    out.push({ id: 'mat_repair_kit', qty: scaleQty(1, 3), isRepairItem: true });
  } else if (rarity === 'SR') {
    out.push({ id: 'mat_temper_oil', qty: scaleQty(1, 3), isRepairItem: true });
    out.push({ id: 'mat_repair_kit', qty: scaleQty(1, 2), isRepairItem: true });
  } else if (rarity === 'R') {
    out.push({ id: 'mat_repair_kit', qty: scaleQty(2, 4), isRepairItem: true });
  } else {
    out.push({ id: 'mat_repair_kit', qty: scaleQty(1, 2), isRepairItem: true });
  }

  if (rodFuelId) {
    const fuelQty =
      rarity === 'MYTHIC'
        ? scaleQty(2, 4)
        : rarity === 'UR'
          ? scaleQty(2, 3)
          : rarity === 'SSR' || rarity === 'SR'
            ? scaleQty(1, 3)
            : scaleQty(1, 2);
    out.push({ id: rodFuelId, qty: fuelQty, isFuel: true });
  }

  return out;
}

const REPAIR_BASE_GOLD: Record<RodRarity, number> = {
  N: 1800,
  R: 5200,
  SR: 15000,
  SSR: 36000,
  UR: 82000,
  MYTHIC: 180000,
};

/** Tính báo giá sửa chữa Cần Câu: BẮT BUỘC đủ số lượng vật phẩm hồi độ bền khan hiếm theo phẩm cấp */
export function getRodRepairQuote(rodId: string, curDur: number, maxDur: number): RodRepairQuote {
  const rod = ROD_BY_ID[rodId] ?? ROD_BY_ID.rod_bamboo;
  const family = getRodFamily(rod.id);
  const missingDur = Math.max(0, Math.round(maxDur - curDur));
  const missingRatio = maxDur > 0 ? missingDur / maxDur : 0;
  const baseGold = REPAIR_BASE_GOLD[rod.rarity] ?? 1800;
  const fullGoldCost = missingDur <= 0 ? 0 : Math.max(600, Math.round(baseGold * Math.max(0.35, missingRatio)));
  const patchRestoreAmount = Math.min(missingDur, Math.max(12, Math.round(maxDur * 0.35)));
  const patchGoldCost = missingDur <= 0 ? 0 : Math.max(400, Math.round(baseGold * 0.24));
  const fullIngredients = buildScaledRepairIngredients(rod.rarity, missingRatio, 'full', 1, family.fuelId);
  const patchIngredients = buildScaledRepairIngredients(rod.rarity, missingRatio, 'patch', 1);
  const fuelIng = fullIngredients.find((x) => x.isFuel);

  return {
    rodId: rod.id,
    rarity: rod.rarity,
    family,
    missingDur,
    primaryRepairItemId: primaryRepairItemForRarity(rod.rarity),
    fullGoldCost,
    fullIngredients,
    patchRestoreAmount,
    patchGoldCost,
    patchIngredients,
    goldCost: fullGoldCost,
    fuelId: family.fuelId,
    fuelQty: fuelIng?.qty ?? 0,
  };
}

/** Tính độ bền tối đa của Máy Câu dựa trên phẩm cấp */
export function calcReelMaxDurability(reelId: string): number {
  const reel = REEL_BY_ID[reelId] ?? REEL_BY_ID.reel_wood;
  return BASE_REEL_DURABILITY[reel.rarity] ?? 55;
}

/** Tính độ bền tối đa của Phao Câu dựa trên phẩm cấp */
export function calcBobberMaxDurability(bobberId: string): number {
  const bobber = BOBBER_BY_ID[bobberId] ?? BOBBER_BY_ID.bobber_classic;
  return BASE_BOBBER_DURABILITY[bobber.rarity] ?? 40;
}

export interface TackleRepairQuote {
  kind: 'reel' | 'bobber';
  itemId: string;
  rarity: RodRarity;
  missingDur: number;
  primaryRepairItemId: RepairItemId;
  fullGoldCost: number;
  fullIngredients: RepairRequirement[];
  patchRestoreAmount: number;
  patchGoldCost: number;
  patchIngredients: RepairRequirement[];
}

/** Báo giá sửa Máy Câu (bắt buộc đủ vật phẩm hồi độ bền theo phẩm cấp + Vàng công thợ) */
export function getReelRepairQuote(reelId: string, curDur: number, maxDur: number): TackleRepairQuote {
  const reel = REEL_BY_ID[reelId] ?? REEL_BY_ID.reel_wood;
  const missingDur = Math.max(0, Math.round(maxDur - curDur));
  const missingRatio = maxDur > 0 ? missingDur / maxDur : 0;
  const baseGold = Math.round((REPAIR_BASE_GOLD[reel.rarity] ?? 1800) * 0.78);
  const fullGoldCost = missingDur <= 0 ? 0 : Math.max(500, Math.round(baseGold * Math.max(0.35, missingRatio)));
  const patchRestoreAmount = Math.min(missingDur, Math.max(12, Math.round(maxDur * 0.35)));
  const patchGoldCost = missingDur <= 0 ? 0 : Math.max(350, Math.round(baseGold * 0.24));
  const fullIngredients = buildScaledRepairIngredients(reel.rarity, missingRatio, 'full', 0.85);
  const patchIngredients = buildScaledRepairIngredients(reel.rarity, missingRatio, 'patch', 0.85);

  return {
    kind: 'reel',
    itemId: reel.id,
    rarity: reel.rarity,
    missingDur,
    primaryRepairItemId: primaryRepairItemForRarity(reel.rarity),
    fullGoldCost,
    fullIngredients,
    patchRestoreAmount,
    patchGoldCost,
    patchIngredients,
  };
}

/** Báo giá sửa Phao Câu (bắt buộc đủ vật phẩm hồi độ bền theo phẩm cấp + Vàng công thợ) */
export function getBobberRepairQuote(bobberId: string, curDur: number, maxDur: number): TackleRepairQuote {
  const bobber = BOBBER_BY_ID[bobberId] ?? BOBBER_BY_ID.bobber_classic;
  const missingDur = Math.max(0, Math.round(maxDur - curDur));
  const missingRatio = maxDur > 0 ? missingDur / maxDur : 0;
  const baseGold = Math.round((REPAIR_BASE_GOLD[bobber.rarity] ?? 1800) * 0.65);
  const fullGoldCost = missingDur <= 0 ? 0 : Math.max(420, Math.round(baseGold * Math.max(0.35, missingRatio)));
  const patchRestoreAmount = Math.min(missingDur, Math.max(10, Math.round(maxDur * 0.35)));
  const patchGoldCost = missingDur <= 0 ? 0 : Math.max(300, Math.round(baseGold * 0.24));
  const fullIngredients = buildScaledRepairIngredients(bobber.rarity, missingRatio, 'full', 0.8);
  const patchIngredients = buildScaledRepairIngredients(bobber.rarity, missingRatio, 'patch', 0.8);

  return {
    kind: 'bobber',
    itemId: bobber.id,
    rarity: bobber.rarity,
    missingDur,
    primaryRepairItemId: primaryRepairItemForRarity(bobber.rarity),
    fullGoldCost,
    fullIngredients,
    patchRestoreAmount,
    patchGoldCost,
    patchIngredients,
  };
}
