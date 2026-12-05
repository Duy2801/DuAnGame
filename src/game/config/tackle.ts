import type { CosmeticDef, CosmeticKind, RodRarity } from './shops';

// =========================================================================
// HỆ THỐNG MÁY CÂU / LẪY QUAY (REELS) & PHAO CÂU (BOBBERS)
// =========================================================================

export type ReelStyle = 'wood' | 'brass' | 'sport' | 'carbon' | 'coral' | 'royal' | 'dragon' | 'celestial';

export interface ReelDef {
  id: string;
  name: string;
  rarity: RodRarity;
  style: ReelStyle;
  priceGold?: number;
  priceGems?: number;
  /** cộng thêm vùng xanh khi kéo cá */
  zoneBonus: number;
  /** hệ số tốc độ kim (< 1 là chậm hơn, dễ canh hơn) */
  slowMult: number;
  /** hệ số thời gian chờ cá cắn (< 1 là cắn nhanh hơn) */
  biteMult: number;
  /** nhân thêm tỉ lệ cá hiếm (1.0 = giữ nguyên) */
  rareMult: number;
  /** giảm tỉ lệ đứt dây / sổng cá */
  snapMult: number;
  bodyColor: string;
  spoolColor: string;
  accentColor: string;
  crankColor: string;
  glowColor?: string;
  desc: string;
}

export const REELS: ReelDef[] = [
  {
    id: 'reel_wood',
    name: 'Guồng Gỗ Mộc',
    rarity: 'N',
    style: 'wood',
    priceGold: 0,
    zoneBonus: 0,
    slowMult: 1,
    biteMult: 1,
    rareMult: 1,
    snapMult: 1,
    bodyColor: '#8b5a2b',
    spoolColor: '#d4a373',
    accentColor: '#f5deb3',
    crankColor: '#5c3a1d',
    desc: 'Guồng quay gỗ thủ công nhẹ nhàng, bền bỉ cho người mới bắt đầu.',
  },
  {
    id: 'reel_brass',
    name: 'Lẫy Đồng Cổ Điển',
    rarity: 'R',
    style: 'brass',
    priceGold: 450,
    zoneBonus: 0.03,
    slowMult: 0.94,
    biteMult: 0.95,
    rareMult: 1.08,
    snapMult: 0.92,
    bodyColor: '#b4742d',
    spoolColor: '#f3d285',
    accentColor: '#fef08a',
    crankColor: '#78350f',
    desc: 'Bánh răng đồng thau đánh bóng, tiếng lẫy quay tạch tạch giòn tan.',
  },
  {
    id: 'reel_sport',
    name: 'Máy Spinning Thể Thao',
    rarity: 'R',
    style: 'sport',
    priceGold: 1200,
    zoneBonus: 0.05,
    slowMult: 0.9,
    biteMult: 0.9,
    rareMult: 1.15,
    snapMult: 0.85,
    bodyColor: '#1d4ed8',
    spoolColor: '#e2e8f0',
    accentColor: '#38bdf8',
    crankColor: '#0f172a',
    desc: 'Máy câu hợp kim hàng không với vòng bi siêu mượt, thu dây cực êm.',
  },
  {
    id: 'reel_carbon',
    name: 'Máy Carbon Pro-Cast',
    rarity: 'SR',
    style: 'carbon',
    priceGold: 3200,
    zoneBonus: 0.08,
    slowMult: 0.85,
    biteMult: 0.86,
    rareMult: 1.25,
    snapMult: 0.75,
    bodyColor: '#18181b',
    spoolColor: '#ef4444',
    accentColor: '#f8fafc',
    crankColor: '#dc2626',
    glowColor: '#ef4444',
    desc: 'Vỏ sợi carbon siêu nhẹ kèm bộ hãm lực chống đứt cước chuyên nghiệp.',
  },
  {
    id: 'reel_coral',
    name: 'Máy San Hô Ngọc Bích',
    rarity: 'SR',
    style: 'coral',
    priceGold: 5600,
    zoneBonus: 0.1,
    slowMult: 0.82,
    biteMult: 0.82,
    rareMult: 1.4,
    snapMult: 0.7,
    bodyColor: '#0d9488',
    spoolColor: '#fb7185',
    accentColor: '#5eead4',
    crankColor: '#f43f5e',
    glowColor: '#2dd4bf',
    desc: 'Khảm san hô đỏ và ngọc biển, thu hút mạnh các loài cá vùng vịnh.',
  },
  {
    id: 'reel_royal',
    name: 'Máy Bạch Kim Hoàng Gia',
    rarity: 'SSR',
    style: 'royal',
    priceGold: 12000,
    zoneBonus: 0.13,
    slowMult: 0.76,
    biteMult: 0.78,
    rareMult: 1.65,
    snapMult: 0.58,
    bodyColor: '#f1f5f9',
    spoolColor: '#fbbf24',
    accentColor: '#38bdf8',
    crankColor: '#d97706',
    glowColor: '#fde047',
    desc: 'Chế tác bạch kim nạm đá quý hoàng gia, lẫy quay êm ru như lụa.',
  },
  {
    id: 'reel_dragon',
    name: 'Máy Long Châu Lôi Đình',
    rarity: 'UR',
    style: 'dragon',
    priceGems: 35,
    zoneBonus: 0.17,
    slowMult: 0.7,
    biteMult: 0.72,
    rareMult: 2.0,
    snapMult: 0.45,
    bodyColor: '#991b1b',
    spoolColor: '#facc15',
    accentColor: '#38bdf8',
    crankColor: '#fef08a',
    glowColor: '#f59e0b',
    desc: 'Trục quay chạm rồng vàng tích điện, khuất phục cả thủy quái vực sâu.',
  },
  {
    id: 'reel_celestial',
    name: 'Máy Thiên Hà Vĩnh Cửu',
    rarity: 'MYTHIC',
    style: 'celestial',
    priceGems: 75,
    zoneBonus: 0.22,
    slowMult: 0.64,
    biteMult: 0.65,
    rareMult: 2.6,
    snapMult: 0.3,
    bodyColor: '#312e81',
    spoolColor: '#00f5d4',
    accentColor: '#f472b6',
    crankColor: '#fde047',
    glowColor: '#38bdf8',
    desc: 'Vành quỹ đạo tinh cầu xoay không ma sát — đỉnh cao công nghệ thần khí.',
  },
];

export const REEL_BY_ID: Record<string, ReelDef> = Object.fromEntries(REELS.map((r) => [r.id, r]));

export type BobberShape =
  | 'classic'
  | 'gourd'
  | 'duck'
  | 'lotus'
  | 'lantern'
  | 'starfish'
  | 'crystal'
  | 'koi'
  | 'dragon'
  | 'galaxy';

export interface BobberDef {
  id: string;
  name: string;
  rarity: RodRarity;
  shape: BobberShape;
  priceGold?: number;
  priceGems?: number;
  biteMult: number;
  rareMult: number;
  sizeBonus: number;
  primary: string;
  secondary: string;
  accent: string;
  glow?: string;
  desc: string;
  /** true = độc quyền chế tác từ Lò Rèn Huyền Thoại */
  craftOnly?: boolean;
}

export const BOBBERS: BobberDef[] = [
  {
    id: 'bobber_classic',
    name: 'Phao Tròn Đỏ Trắng',
    rarity: 'N',
    shape: 'classic',
    priceGold: 0,
    biteMult: 1,
    rareMult: 1,
    sizeBonus: 0,
    primary: '#ef4444',
    secondary: '#f8fafc',
    accent: '#fde047',
    desc: 'Chiếc phao kinh điển dễ nhìn trên mọi mặt nước.',
  },
  {
    id: 'bobber_gourd',
    name: 'Phao Hồ Lô Tre',
    rarity: 'N',
    shape: 'gourd',
    priceGold: 0,
    biteMult: 0.96,
    rareMult: 1.03,
    sizeBonus: 0.04,
    primary: '#d97706',
    secondary: '#fef3c7',
    accent: '#16a34a',
    desc: 'Phao hồ lô thủ công nhẹ tênh, báo tín hiệu cá rỉa cực nhạy.',
  },
  {
    id: 'bobber_duck',
    name: 'Phao Vịt Vàng Dễ Thương',
    rarity: 'R',
    shape: 'duck',
    priceGold: 380,
    biteMult: 0.92,
    rareMult: 1.08,
    sizeBonus: 0.06,
    primary: '#facc15',
    secondary: '#f97316',
    accent: '#ffffff',
    desc: 'Chú vịt cao su vàng bồng bềnh cực yêu trên mặt hồ.',
  },
  {
    id: 'bobber_lotus',
    name: 'Phao Hoa Sen Hồng',
    rarity: 'R',
    shape: 'lotus',
    priceGold: 880,
    biteMult: 0.9,
    rareMult: 1.16,
    sizeBonus: 0.08,
    primary: '#f472b6',
    secondary: '#fbcfe8',
    accent: '#fde047',
    glow: '#f472b6',
    desc: 'Đóa sen hồng tỏa hương dịu nhẹ, cá đầm sen mê mẩn.',
  },
  {
    id: 'bobber_lantern',
    name: 'Phao Đèn Lồng Dạ Quang',
    rarity: 'SR',
    shape: 'lantern',
    priceGold: 2200,
    biteMult: 0.85,
    rareMult: 1.25,
    sizeBonus: 0.12,
    primary: '#fb923c',
    secondary: '#fef08a',
    accent: '#ef4444',
    glow: '#fbbf24',
    desc: 'Phát sáng ấm áp trên mặt hồ đêm, dẫn dụ cá quý tụ hội.',
  },
  {
    id: 'bobber_starfish',
    name: 'Phao Sao Biển San Hô',
    rarity: 'SR',
    shape: 'starfish',
    priceGold: 3400,
    biteMult: 0.84,
    rareMult: 1.32,
    sizeBonus: 0.18,
    primary: '#fb7185',
    secondary: '#38bdf8',
    accent: '#fef08a',
    glow: '#38bdf8',
    desc: 'Sao biển nhiệt đới rực rỡ sắc màu vịnh san hô.',
  },
  {
    id: 'bobber_crystal',
    name: 'Phao Tinh Thể Băng',
    rarity: 'SSR',
    shape: 'crystal',
    priceGold: 7800,
    biteMult: 0.78,
    rareMult: 1.5,
    sizeBonus: 0.25,
    primary: '#38bdf8',
    secondary: '#e0f2fe',
    accent: '#ffffff',
    glow: '#67e8f9',
    desc: 'Kết tinh băng giá lấp lánh như kim cương trên mặt nước.',
  },
  {
    id: 'bobber_koi',
    name: 'Phao Cá Koi Tài Lộc',
    rarity: 'SSR',
    shape: 'koi',
    priceGold: 11000,
    biteMult: 0.75,
    rareMult: 1.7,
    sizeBonus: 0.28,
    primary: '#f97316',
    secondary: '#ffffff',
    accent: '#facc15',
    glow: '#fb923c',
    desc: 'Linh vật cá Koi mang vận may cá khổng lồ cho cần thủ.',
  },
  {
    id: 'bobber_dragon',
    name: 'Phao Long Châu Thần Thoại',
    rarity: 'UR',
    shape: 'dragon',
    priceGems: 28,
    biteMult: 0.68,
    rareMult: 2.0,
    sizeBonus: 0.36,
    primary: '#ef4444',
    secondary: '#facc15',
    accent: '#fef08a',
    glow: '#f59e0b',
    desc: 'Viên ngọc rồng rực cháy làm rung động cả tầng đáy vực sâu.',
  },
  {
    id: 'bobber_galaxy',
    name: 'Phao Tinh Cầu Ngân Hà',
    rarity: 'MYTHIC',
    shape: 'galaxy',
    priceGems: 65,
    biteMult: 0.6,
    rareMult: 2.5,
    sizeBonus: 0.5,
    primary: '#6366f1',
    secondary: '#00f5d4',
    accent: '#f472b6',
    glow: '#38bdf8',
    desc: 'Tinh cầu vũ trụ có vành sao xoay quanh, gọi cả thần ngư cổ đại.',
  },
  {
    id: 'bobber_leviathan_orb',
    name: 'Phao Thủy Tinh Leviathan',
    rarity: 'MYTHIC',
    shape: 'galaxy',
    priceGems: 90,
    biteMult: 0.56,
    rareMult: 2.75,
    sizeBonus: 0.58,
    primary: '#0284c7',
    secondary: '#22d3ee',
    accent: '#a5f3fc',
    glow: '#06b6d4',
    craftOnly: true,
    desc: 'Độc quyền Lò Rèn — Ngọc biển Leviathan đánh thức cá khổng lồ vực thẳm.',
  },
  {
    id: 'bobber_phoenix_flame',
    name: 'Phao Lửa Phượng Hoàng',
    rarity: 'MYTHIC',
    shape: 'dragon',
    priceGems: 95,
    biteMult: 0.54,
    rareMult: 2.85,
    sizeBonus: 0.55,
    primary: '#dc2626',
    secondary: '#fb923c',
    accent: '#fde047',
    glow: '#f97316',
    craftOnly: true,
    desc: 'Độc quyền Lò Rèn — Hỏa cầu phượng hoàng rực sáng gọi đàn thần ngư đột biến.',
  },
];

export const BOBBER_BY_ID: Record<string, BobberDef> = Object.fromEntries(BOBBERS.map((b) => [b.id, b]));

// =========================================================================
// TỦ ĐỒ KHỞI ĐẦU, BỘ PHỐI SẴN (OUTFIT PRESETS) & GIÁ MUA TRỰC TIẾP
// =========================================================================

/** Trang phục mở sẵn ngay từ đầu để người chơi tự do phối & thay đồ ngay lập tức */
export const STARTER_COSMETICS: string[] = [
  // Mũ nón
  'hat_bucket_angler',
  'hat_straw',
  'hat_nonla',
  'hat_sunhat_ribbon',
  'hat_cap',
  // Áo
  'top_angler_vest',
  'top_sailor',
  'top_raincoat',
  'top_hawaii',
  'top_sundress_daisy',
  'top_hoodie',
  'top_tee',
  // Quần / Váy
  'bottom_waders',
  'bottom_beach_shorts',
  'bottom_jeans',
  'bottom_denim_skirt',
  'bottom_shorts',
  // Giày / Ủng
  'shoes_rain_boots',
  'shoes_sandals',
  'shoes_sneaker',
  'shoes_boots',
  // Kính & Phụ kiện
  'face_angler_shades',
  'face_round',
  'neck_shell',
  // Ba-lô / Giỏ cá đeo lưng
  'back_creel',
  'back_tackle_pack',
];

export interface OutfitPresetDef {
  id: string;
  name: string;
  badge: string;
  desc: string;
  gender?: 'm' | 'f';
  /** 'starter' = bộ miễn phí khởi đầu; 'luxury' = bộ sưu tập cao cấp / sự kiện */
  collection?: 'starter' | 'luxury';
  accent?: string;
  slots: Partial<Record<CosmeticKind, string | null>>;
}

export const OUTFIT_PRESETS: OutfitPresetDef[] = [
  {
    id: 'preset_angler_pro',
    name: 'Cần Thủ Chuyên Nghiệp',
    badge: '🎣 Chuẩn bài',
    desc: 'Áo ghile nhiều túi, mũ bucket gắn mồi, quần yếm lội nước & giỏ cá đan mây.',
    slots: {
      hat: 'hat_bucket_angler',
      top: 'top_angler_vest',
      bottom: 'bottom_waders',
      shoes: 'shoes_rain_boots',
      face: 'face_angler_shades',
      back: 'back_creel',
      neck: null,
      wings: null,
    },
  },
  {
    id: 'preset_sailor_breeze',
    name: 'Thủy Thủ Vịnh Xanh',
    badge: '⚓ Biển cả',
    desc: 'Áo thủy thủ cổ xanh phóng khoáng, mũ lưỡi trai & ba-lô đồ câu gọn nhẹ.',
    slots: {
      hat: 'hat_cap',
      top: 'top_sailor',
      bottom: 'bottom_beach_shorts',
      shoes: 'shoes_sneaker',
      face: null,
      back: 'back_tackle_pack',
      neck: 'neck_shell',
      wings: null,
    },
  },
  {
    id: 'preset_lotus_muse',
    name: 'Nàng Thơ Đầm Sen',
    badge: '🌸 Duyên dáng',
    desc: 'Mũ rơm ruy-băng, váy yếm hoa cúc dịu dàng & sandal nhẹ bước ven hồ.',
    slots: {
      hat: 'hat_sunhat_ribbon',
      top: 'top_sundress_daisy',
      bottom: 'bottom_denim_skirt',
      shoes: 'shoes_sandals',
      face: null,
      back: 'back_creel',
      neck: 'neck_shell',
      wings: null,
    },
  },
  {
    id: 'preset_rainy_cozy',
    name: 'Ngày Mưa Rực Rỡ',
    badge: '🌧️ Ấm áp',
    desc: 'Áo mưa vàng nổi bật cùng ủng cao su chống nước cho những ngày săn cá mưa.',
    slots: {
      hat: 'hat_bucket_angler',
      top: 'top_raincoat',
      bottom: 'bottom_jeans',
      shoes: 'shoes_rain_boots',
      face: 'face_round',
      back: 'back_tackle_pack',
      neck: null,
      wings: null,
    },
  },
  {
    id: 'preset_tropical_resort',
    name: 'Kỳ Nghỉ San Hô',
    badge: '🏝️ Nhiệt đới',
    desc: 'Sơ mi Hawaii hoa nhiệt đới, kính râm phân cực & mũ rơm mát mẻ.',
    slots: {
      hat: 'hat_straw',
      top: 'top_hawaii',
      bottom: 'bottom_beach_shorts',
      shoes: 'shoes_sandals',
      face: 'face_angler_shades',
      back: null,
      neck: 'neck_shell',
      wings: null,
    },
  },
  {
    id: 'preset_viet_countryside',
    name: 'Hương Quê Sông Nước',
    badge: '🎍 Dân dã',
    desc: 'Nón lá Việt Nam mộc mạc, áo gọn gàng & giỏ mây câu cá ven sông.',
    slots: {
      hat: 'hat_nonla',
      top: 'top_tee',
      bottom: 'bottom_shorts',
      shoes: 'shoes_sandals',
      face: null,
      back: 'back_creel',
      neck: null,
      wings: null,
    },
  },
  // ---------------- 3 BỘ SƯU TẬP XA XỈ & SỰ KIỆN MỚI ----------------
  {
    id: 'preset_sunset_mirage',
    name: 'Ảo Ảnh Hoàng Hôn',
    badge: '🌅 Độc Quyền Hoàng Hôn',
    desc: 'Vòng hào quang nhật thực, áo choàng lụa cam đào, cánh phượng dương & Tiểu Phượng Hoàng Nhật Thực.',
    collection: 'luxury',
    accent: '#fb923c',
    slots: {
      hat: 'hat_sunset_halo',
      top: 'top_sunset_cloak',
      bottom: 'bottom_sunset_silk',
      shoes: 'shoes_sunset_sandals',
      neck: 'neck_sun_crystal',
      wings: 'wings_sunburst',
      pet: 'pet_solar_phoenix',
      face: null,
      back: null,
    },
  },
  {
    id: 'preset_starfall_abyss',
    name: 'Tinh Vân Sao Băng',
    badge: '🌠 Độc Quyền Sao Băng',
    desc: 'Vương miện sao băng, lễ phục tinh vân vô cực, dải lụa cánh ngân hà & Sứa Tinh Vân Dạ Quang.',
    collection: 'luxury',
    accent: '#818cf8',
    slots: {
      hat: 'hat_starfall_tiara',
      top: 'top_nebula_coat',
      bottom: 'bottom_starfall_silk',
      shoes: 'shoes_starlight_boots',
      ear: 'ear_astral_drop',
      wings: 'wings_galaxy_ribbon',
      pet: 'pet_nebula_jelly',
      face: null,
      back: null,
    },
  },
  {
    id: 'preset_master_angler',
    name: 'Đại Sư Cần Thủ',
    badge: '👑 Danh Giá',
    desc: 'Mũ beret nhung vàng, áo khoác hải quân hoàng gia, kính râm cực quang & ống cần vinh danh vàng.',
    collection: 'luxury',
    accent: '#facc15',
    slots: {
      hat: 'hat_master_beret',
      top: 'top_master_jacket',
      bottom: 'bottom_black',
      shoes: 'shoes_boots',
      face: 'face_aurora_shades',
      back: 'back_trophy_quiver',
      neck: null,
      wings: null,
    },
  },
];

export const STARTER_OUTFIT_PRESETS = OUTFIT_PRESETS.filter((p) => p.collection !== 'luxury');
export const LUXURY_OUTFIT_PRESETS = OUTFIT_PRESETS.filter((p) => p.collection === 'luxury');

const STARTER_COSMETIC_SET = new Set(STARTER_COSMETICS);

/** Khung giá Vàng (🪙 bán cá) cho từng bậc phẩm cấp tại Tiệm Thời Trang */
const COSMETIC_TIER_RANGE: Record<RodRarity, { min: number; max: number; step: number }> = {
  N: { min: 650, max: 1_800, step: 50 },
  R: { min: 2_800, max: 8_500, step: 100 },
  SR: { min: 15_000, max: 48_000, step: 500 },
  SSR: { min: 75_000, max: 220_000, step: 1_000 },
  UR: { min: 320_000, max: 880_000, step: 5_000 },
  MYTHIC: { min: 1_500_000, max: 2_800_000, step: 50_000 },
};

/** Hệ số định giá tự nhiên theo danh mục (trang sức nhỏ rẻ hơn áo/đầm/cánh/thú cưng cùng bậc) */
const KIND_PRESTIGE: Record<CosmeticKind, number> = {
  ear: 0.08,
  face: 0.16,
  shoes: 0.25,
  bottom: 0.35,
  hat: 0.44,
  neck: 0.52,
  back: 0.6,
  top: 0.72,
  wings: 0.85,
  pet: 0.9,
};

/** Bảng niêm yết giá riêng cho các thiết kế điểm nhấn / bộ sưu tập xa xỉ (100% Vàng bán cá!) */
const COSMETIC_PRICE_OVERRIDES: Record<string, number> = {
  // N (Đời Thường: 650 – 1.800 🪙)
  ear_silver: 650,
  shoes_canvas_cream: 750,
  shoes_shark_slides: 850,
  bottom_sport_shorts: 900,
  neck_silver: 950,
  bottom_khaki: 1_000,
  top_tee_green: 1_050,
  top_apron: 1_150,
  top_blouse: 1_250,
  top_plaid_shirt: 1_350,
  wings_leaf: 1_450,
  wings_butterfly: 1_600,
  wings_dragonfly: 1_650,
  pet_chick: 1_550,
  pet_duck: 1_600,
  pet_slime_green: 1_650,
  pet_cat: 1_750,
  pet_dog: 1_800,

  // R (Thời Trang: 2.800 – 8.500 🪙)
  ear_gold: 2_800,
  face_sun: 3_100,
  face_star: 3_400,
  face_cat_eye: 3_800,
  shoes_loafer: 3_600,
  shoes_red: 3_900,
  shoes_neon_sneaker: 4_400,
  bottom_black: 4_100,
  bottom_skirt: 4_300,
  bottom_cargo: 4_600,
  bottom_ripped_jeans: 4_900,
  hat_bow: 4_200,
  hat_beanie: 4_500,
  hat_cat_ears: 5_200,
  hat_beret_paris: 5_400,
  hat_cowboy: 5_800,
  neck_gold: 5_300,
  back_rod_tube: 5_900,
  back_lifebuoy: 6_400,
  top_hoodie_black: 5_600,
  top_denim: 6_100,
  top_cozy_knit: 6_300,
  top_cardigan_cream: 6_600,
  top_bomber_street: 7_100,
  wings_angel: 7_400,
  wings_bat: 7_600,
  wings_moth: 7_800,
  wings_frost: 8_200,
  pet_slime: 7_500,
  pet_penguin: 7_700,
  pet_bunny: 7_900,
  pet_cat_black: 8_200,
  pet_husky: 8_500,

  // SR (Cao Cấp: 15.000 – 48.000 🪙)
  ear_pearl: 15_500,
  ear_ruby: 17_000,
  ear_coral_drop: 19_500,
  face_heart: 18_000,
  shoes_black: 20_500,
  shoes_pearl_heels: 23_500,
  shoes_arctic_boots: 25_000,
  bottom_white: 21_500,
  bottom_pleat: 23_000,
  bottom_plaid_skirt: 26_500,
  neck_ruby: 24_500,
  neck_pearl_strand: 28_500,
  hat_knight: 24_000,
  hat_wizard: 26_500,
  hat_captain: 28_000,
  hat_bunny_ears: 29_500,
  hat_lotus_band: 31_500,
  back_shark_pack: 32_500,
  back_cat_plush: 34_000,
  back_panda_pack: 36_500,
  top_suit: 29_000,
  top_dress: 31_000,
  top_aodai_white: 32_000,
  top_aodai: 33_500,
  top_aodai_nam: 33_500,
  top_mage: 35_000,
  top_kimono_summer: 36_500,
  top_captain_coat: 38_000,
  top_rainbow_rain: 39_500,
  top_hanbok_royal: 42_000,
  wings_sakura: 43_000,
  wings_seraph: 45_000,
  wings_thunder: 46_500,
  pet_fox: 42_500,
  pet_fox_snow: 44_000,
  pet_slime_crystal: 45_500,
  pet_cat_lucky: 48_000,

  // SSR (Hàng Hiệu Xa Xỉ: 75.000 – 220.000 🪙)
  ear_star: 78_000,
  face_gold: 88_000,
  face_venice_mask: 108_000,
  shoes_gold: 96_000,
  shoes_hermes_wings: 128_000,
  bottom_gown: 112_000,
  bottom_mermaid_skirt: 136_000,
  neck_jade: 124_000,
  hat_tophat: 122_000,
  hat_pirate: 148_000,
  back_treasure_chest: 162_000,
  top_shadow: 145_000,
  top_princess: 158_000,
  top_prince: 162_000,
  top_queen: 168_000,
  top_royal: 174_000,
  top_sakura_kimono: 185_000,
  top_admiral_coat: 192_000,
  wings_phoenix: 198_000,
  wings_dragon: 205_000,
  wings_demon: 212_000,
  pet_dragon: 208_000,
  pet_unicorn: 215_000,
  pet_phoenix: 220_000,

  // UR (Hoàng Gia Thượng Lưu: 320.000 – 880.000 🪙)
  ear_diamond: 340_000,
  shoes_glass: 390_000,
  bottom_imperial_silk: 450_000,
  neck_diamond: 520_000,
  hat_coral_tiara: 575_000,
  hat_crown: 620_000,
  top_galaxy_tuxedo: 685_000,
  top_holy: 725_000,
  top_dragonrobe: 765_000,
  wings_void: 805_000,
  wings_rainbow: 845_000,
  pet_dragon_dark: 865_000,
  pet_kitsune: 880_000,

  // MYTHIC (Tuyệt Tác Huyền Thoại: 1.500.000 – 2.800.000 🪙)
  shoes_aurora_royal: 1_550_000,
  bottom_nebula_skirt: 1_750_000,
  hat_aurora_halo: 1_950_000,
  back_aurora_orb: 2_150_000,
  neck_ocean_heart: 2_450_000,
  top_aurora_empress: 2_800_000,

  // 3 Bộ Sưu Tập Xa Xỉ Mới (Ảo Ảnh Hoàng Hôn · Tinh Vân Sao Băng · Đại Sư Cần Thủ)
  face_aurora_shades: 22_000,
  hat_master_beret: 34_000,
  ear_astral_drop: 92_000,
  shoes_sunset_sandals: 118_000,
  shoes_starlight_boots: 126_000,
  bottom_sunset_silk: 132_000,
  neck_sun_crystal: 142_000,
  back_trophy_quiver: 156_000,
  top_master_jacket: 188_000,
  bottom_starfall_silk: 495_000,
  hat_sunset_halo: 590_000,
  hat_starfall_tiara: 615_000,
  top_sunset_cloak: 710_000,
  pet_nebula_jelly: 820_000,
  wings_sunburst: 1_850_000,
  wings_galaxy_ribbon: 2_050_000,
  wings_leviathan_crest: 2_500_000,
  wings_phoenix_crown: 2_650_000,
  pet_solar_phoenix: 2_300_000,
  top_nebula_coat: 2_650_000,
};

function idHashUnit(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

/** Giá mua trực tiếp (Vĩnh viễn — 100% bằng Vàng 🪙 bán cá!) cho mọi món trang phục trong Tiệm Thời Trang */
export function cosmeticDirectPrice(c: CosmeticDef): { gold?: number; gems?: number } {
  if (STARTER_COSMETIC_SET.has(c.id)) return { gold: 0 };

  const tier = COSMETIC_TIER_RANGE[c.rarity] ?? COSMETIC_TIER_RANGE.N;
  const fixed = COSMETIC_PRICE_OVERRIDES[c.id];
  if (fixed !== undefined) {
    return { gold: Math.max(tier.min, Math.min(tier.max, fixed)) };
  }

  // Fallback định giá tự động theo danh mục + chỉ số + hash ổn định (cho các món bổ sung sau này)
  const catWeight = KIND_PRESTIGE[c.kind] ?? 0.5;
  const statScore = Math.min(
    1,
    (c.goldBonus ?? 0) * 4.5 + (c.xpBonus ?? 0) * 4.0 + (c.speed ?? 0) * 3.0 + (c.def ?? 0) * 0.05,
  );
  const jitter = (idHashUnit(c.id) - 0.5) * 0.14;
  const t = Math.max(0, Math.min(1, catWeight * 0.65 + statScore * 0.35 + jitter));
  const raw = tier.min + (tier.max - tier.min) * t;
  const snapped = Math.round(raw / tier.step) * tier.step;
  return { gold: Math.max(tier.min, Math.min(tier.max, snapped)) };
}
