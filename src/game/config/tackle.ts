import type { CosmeticDef, CosmeticKind, RodRarity } from './shops';

// =========================================================================
// HỆ THỐNG MÁY CÂU / LẪY QUAY (REELS — 30 MẪU) & PHAO CÂU (BOBBERS — 32 MẪU)
// Toàn bộ Máy Câu & Phao Câu (trừ mẫu khởi đầu & Lò Rèn) chỉ mở từ Hộp Quà hoặc Đổi Sò!
// =========================================================================

export type ReelStyle =
  | 'wood'
  | 'bamboo'
  | 'clay'
  | 'iron'
  | 'brass'
  | 'sport'
  | 'steel'
  | 'amber'
  | 'carbon'
  | 'coral'
  | 'moon'
  | 'crystal'
  | 'amethyst'
  | 'pearl'
  | 'royal'
  | 'thunder'
  | 'magma'
  | 'sapphire'
  | 'dragon'
  | 'phoenix'
  | 'poseidon'
  | 'leviathan'
  | 'celestial'
  | 'chronos'
  | 'genesis'
  | 'singularity';

export interface ReelDef {
  id: string;
  name: string;
  rarity: RodRarity;
  style: ReelStyle;
  /** true = mẫu khởi đầu miễn phí sẵn có */
  starter?: boolean;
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
  // =========================================================================
  // 1. Phẩm cấp Thường (N) — 5 Máy Câu
  // =========================================================================
  {
    id: 'reel_wood',
    name: 'Guồng Gỗ Mộc',
    rarity: 'N',
    style: 'wood',
    starter: true,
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
    id: 'reel_bamboo',
    name: 'Guồng Tre Đan Thủ Công',
    rarity: 'N',
    style: 'bamboo',
    zoneBonus: 0.003,
    slowMult: 0.995,
    biteMult: 0.995,
    rareMult: 1.01,
    snapMult: 0.99,
    bodyColor: '#65a30d',
    spoolColor: '#d9f99d',
    accentColor: '#bef264',
    crankColor: '#3f6212',
    desc: 'Đan từ nan tre già dẻo dai, thu dây mượt mà nơi bờ suối quê.',
  },
  {
    id: 'reel_resin',
    name: 'Guồng Gỗ Thông Phủ Nhựa',
    rarity: 'N',
    style: 'wood',
    zoneBonus: 0.006,
    slowMult: 0.99,
    biteMult: 0.99,
    rareMult: 1.02,
    snapMult: 0.98,
    bodyColor: '#a16207',
    spoolColor: '#fde68a',
    accentColor: '#fbbf24',
    crankColor: '#713f12',
    desc: 'Phủ lớp nhựa thông chống nước tự nhiên, tỏa hương gỗ dịu nhẹ.',
  },
  {
    id: 'reel_clay',
    name: 'Guồng Gốm Men Ngọc Cổ',
    rarity: 'N',
    style: 'clay',
    zoneBonus: 0.009,
    slowMult: 0.985,
    biteMult: 0.985,
    rareMult: 1.03,
    snapMult: 0.97,
    bodyColor: '#b45309',
    spoolColor: '#f5ebe0',
    accentColor: '#2dd4bf',
    crankColor: '#7c2d12',
    desc: 'Trục gốm nung men ngọc mát tay, quay êm ru trên mặt hồ tĩnh lặng.',
  },
  {
    id: 'reel_iron_old',
    name: 'Lẫy Sắt Rèn Cổ Xưa',
    rarity: 'N',
    style: 'iron',
    zoneBonus: 0.012,
    slowMult: 0.98,
    biteMult: 0.98,
    rareMult: 1.04,
    snapMult: 0.96,
    bodyColor: '#64748b',
    spoolColor: '#cbd5e1',
    accentColor: '#94a3b8',
    crankColor: '#334155',
    desc: 'Rèn từ sắt nguyên khối tại lò rèn làng, chắc nịch khó hư hại.',
  },

  // =========================================================================
  // 2. Phẩm cấp Hiếm (R) — 6 Máy Câu
  // =========================================================================
  {
    id: 'reel_brass',
    name: 'Lẫy Đồng Cổ Điển',
    rarity: 'R',
    style: 'brass',
    zoneBonus: 0.015,
    slowMult: 0.97,
    biteMult: 0.97,
    rareMult: 1.05,
    snapMult: 0.94,
    bodyColor: '#b4742d',
    spoolColor: '#f3d285',
    accentColor: '#fef08a',
    crankColor: '#78350f',
    desc: 'Bánh răng đồng thau đánh bóng, tiếng lẫy quay tạch tạch giòn tan.',
  },
  {
    id: 'reel_copper',
    name: 'Máy Đồng Đỏ Tinh Luyện',
    rarity: 'R',
    style: 'brass',
    zoneBonus: 0.018,
    slowMult: 0.964,
    biteMult: 0.964,
    rareMult: 1.065,
    snapMult: 0.928,
    bodyColor: '#c2410c',
    spoolColor: '#fdba74',
    accentColor: '#fed7aa',
    crankColor: '#7c2d12',
    desc: 'Trục đồng đỏ tản nhiệt cực tốt, kéo cá suối liên tục không nóng máy.',
  },
  {
    id: 'reel_sport',
    name: 'Máy Spinning Thể Thao',
    rarity: 'R',
    style: 'sport',
    zoneBonus: 0.021,
    slowMult: 0.958,
    biteMult: 0.958,
    rareMult: 1.08,
    snapMult: 0.915,
    bodyColor: '#1d4ed8',
    spoolColor: '#e2e8f0',
    accentColor: '#38bdf8',
    crankColor: '#0f172a',
    desc: 'Máy câu hợp kim hàng không với vòng bi siêu mượt, thu dây cực êm.',
  },
  {
    id: 'reel_aero',
    name: 'Máy Nhôm Cánh Én Siêu Nhẹ',
    rarity: 'R',
    style: 'sport',
    zoneBonus: 0.024,
    slowMult: 0.952,
    biteMult: 0.952,
    rareMult: 1.095,
    snapMult: 0.903,
    bodyColor: '#0284c7',
    spoolColor: '#bae6fd',
    accentColor: '#e0f2fe',
    crankColor: '#0c4a6e',
    desc: 'Vỏ nhôm khoét rỗng CNC siêu nhẹ, tăng phản xạ giật cần tức thì.',
  },
  {
    id: 'reel_steel',
    name: 'Máy Thép Crôm Biển Khơi',
    rarity: 'R',
    style: 'steel',
    zoneBonus: 0.027,
    slowMult: 0.946,
    biteMult: 0.946,
    rareMult: 1.11,
    snapMult: 0.892,
    bodyColor: '#475569',
    spoolColor: '#f8fafc',
    accentColor: '#38bdf8',
    crankColor: '#1e293b',
    desc: 'Thép không gỉ kháng muối biển, bền bỉ trước cá săn mồi tầng giữa.',
  },
  {
    id: 'reel_amber',
    name: 'Máy Hổ Phách Rừng Già',
    rarity: 'R',
    style: 'amber',
    zoneBonus: 0.03,
    slowMult: 0.94,
    biteMult: 0.94,
    rareMult: 1.12,
    snapMult: 0.88,
    bodyColor: '#d97706',
    spoolColor: '#fef08a',
    accentColor: '#fb923c',
    crankColor: '#451a03',
    glowColor: '#f59e0b',
    desc: 'Khảm hổ phách cổ đại giữ độ ổn định dây câu đáng kinh ngạc.',
  },

  // =========================================================================
  // 3. Phẩm cấp Siêu Hiếm (SR) — 6 Máy Câu
  // =========================================================================
  {
    id: 'reel_carbon',
    name: 'Máy Carbon Pro-Cast',
    rarity: 'SR',
    style: 'carbon',
    zoneBonus: 0.034,
    slowMult: 0.93,
    biteMult: 0.93,
    rareMult: 1.15,
    snapMult: 0.85,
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
    zoneBonus: 0.038,
    slowMult: 0.922,
    biteMult: 0.922,
    rareMult: 1.17,
    snapMult: 0.836,
    bodyColor: '#0d9488',
    spoolColor: '#fb7185',
    accentColor: '#5eead4',
    crankColor: '#f43f5e',
    glowColor: '#2dd4bf',
    desc: 'Khảm san hô đỏ và ngọc biển, thu hút mạnh các loài cá vùng vịnh.',
  },
  {
    id: 'reel_moonlight',
    name: 'Máy Bạch Ngân Trăng Khuyết',
    rarity: 'SR',
    style: 'moon',
    zoneBonus: 0.041,
    slowMult: 0.914,
    biteMult: 0.914,
    rareMult: 1.19,
    snapMult: 0.822,
    bodyColor: '#334155',
    spoolColor: '#e2e8f0',
    accentColor: '#93c5fd',
    crankColor: '#64748b',
    glowColor: '#93c5fd',
    desc: 'Đúc từ bạc ánh trăng lạnh, tăng độ chính xác vượt trội khi săn cá đêm.',
  },
  {
    id: 'reel_crystal',
    name: 'Máy Pha Lê Băng Tuyết',
    rarity: 'SR',
    style: 'crystal',
    zoneBonus: 0.045,
    slowMult: 0.906,
    biteMult: 0.906,
    rareMult: 1.21,
    snapMult: 0.808,
    bodyColor: '#0369a1',
    spoolColor: '#e0f2fe',
    accentColor: '#67e8f9',
    crankColor: '#0284c7',
    glowColor: '#38bdf8',
    desc: 'Trục pha lê hàn khí làm chậm đà lao của cá lớn khi đang giằng co.',
  },
  {
    id: 'reel_amethyst',
    name: 'Máy Thạch Anh Tím Huyền Ảo',
    rarity: 'SR',
    style: 'amethyst',
    zoneBonus: 0.048,
    slowMult: 0.898,
    biteMult: 0.898,
    rareMult: 1.23,
    snapMult: 0.794,
    bodyColor: '#6b21a8',
    spoolColor: '#e9d5ff',
    accentColor: '#c084fc',
    crankColor: '#3b0764',
    glowColor: '#a855f7',
    desc: 'Tinh thể thạch anh tím tạo sóng cộng hưởng mê hoặc cá hiếm tầng sâu.',
  },
  {
    id: 'reel_pearl',
    name: 'Máy Dạ Minh Châu Đại Dương',
    rarity: 'SR',
    style: 'pearl',
    zoneBonus: 0.052,
    slowMult: 0.89,
    biteMult: 0.89,
    rareMult: 1.25,
    snapMult: 0.78,
    bodyColor: '#fef3c7',
    spoolColor: '#fde68a',
    accentColor: '#38bdf8',
    crankColor: '#d97706',
    glowColor: '#fef08a',
    desc: 'Ốp vỏ ngọc trai phát quang, tỏa ánh sáng ấm dẫn lối cá quý cắn câu.',
  },

  // =========================================================================
  // 4. Phẩm cấp Cực Hiếm (SSR) — 5 Máy Câu
  // =========================================================================
  {
    id: 'reel_royal',
    name: 'Máy Bạch Kim Hoàng Gia',
    rarity: 'SSR',
    style: 'royal',
    zoneBonus: 0.056,
    slowMult: 0.88,
    biteMult: 0.88,
    rareMult: 1.28,
    snapMult: 0.75,
    bodyColor: '#f1f5f9',
    spoolColor: '#fbbf24',
    accentColor: '#38bdf8',
    crankColor: '#d97706',
    glowColor: '#fde047',
    desc: 'Chế tác bạch kim nạm đá quý hoàng gia, lẫy quay êm ru như lụa.',
  },
  {
    id: 'reel_golden',
    name: 'Máy Hoàng Kim 24K Phú Quý',
    rarity: 'SSR',
    style: 'royal',
    zoneBonus: 0.06,
    slowMult: 0.87,
    biteMult: 0.87,
    rareMult: 1.31,
    snapMult: 0.732,
    bodyColor: '#ca8a04',
    spoolColor: '#fef08a',
    accentColor: '#facc15',
    crankColor: '#854d0e',
    glowColor: '#facc15',
    desc: 'Đúc từ vàng khối 24K chạm hoa văn long phụng, hút cá quý đầy thuyền.',
  },
  {
    id: 'reel_thunder',
    name: 'Máy Lôi Điện Phong Bạo',
    rarity: 'SSR',
    style: 'thunder',
    zoneBonus: 0.064,
    slowMult: 0.86,
    biteMult: 0.86,
    rareMult: 1.34,
    snapMult: 0.715,
    bodyColor: '#0f172a',
    spoolColor: '#facc15',
    accentColor: '#38bdf8',
    crankColor: '#f59e0b',
    glowColor: '#38bdf8',
    desc: 'Cuộn dây Tesla tích tụ xung điện, làm tê liệt sức giãy của cự ngư.',
  },
  {
    id: 'reel_magma',
    name: 'Máy Hỏa Diệm Nham Thạch',
    rarity: 'SSR',
    style: 'magma',
    zoneBonus: 0.068,
    slowMult: 0.85,
    biteMult: 0.85,
    rareMult: 1.37,
    snapMult: 0.698,
    bodyColor: '#27272a',
    spoolColor: '#f97316',
    accentColor: '#ef4444',
    crankColor: '#dc2626',
    glowColor: '#f97316',
    desc: 'Hợp kim núi lửa rực chảy dung nham, áp chế mọi loài cá săn mồi hung dữ.',
  },
  {
    id: 'reel_sapphire',
    name: 'Máy Lam Ngọc Hải Uyên',
    rarity: 'SSR',
    style: 'sapphire',
    zoneBonus: 0.072,
    slowMult: 0.84,
    biteMult: 0.84,
    rareMult: 1.4,
    snapMult: 0.68,
    bodyColor: '#1e3a8a',
    spoolColor: '#38bdf8',
    accentColor: '#93c5fd',
    crankColor: '#0284c7',
    glowColor: '#60a5fa',
    desc: 'Lõi lam ngọc sâu thẳm điều hòa áp suất đáy biển, kéo cá không rung lắc.',
  },

  // =========================================================================
  // 5. Phẩm cấp Huyền Thoại (UR) — 4 Máy Câu
  // =========================================================================
  {
    id: 'reel_dragon',
    name: 'Máy Long Châu Lôi Đình',
    rarity: 'UR',
    style: 'dragon',
    zoneBonus: 0.078,
    slowMult: 0.83,
    biteMult: 0.83,
    rareMult: 1.44,
    snapMult: 0.65,
    bodyColor: '#991b1b',
    spoolColor: '#facc15',
    accentColor: '#38bdf8',
    crankColor: '#fef08a',
    glowColor: '#f59e0b',
    desc: 'Trục quay chạm rồng vàng tích điện, khuất phục cả thủy quái vực sâu.',
  },
  {
    id: 'reel_phoenix',
    name: 'Máy Chu Tước Niết Bàn',
    rarity: 'UR',
    style: 'phoenix',
    zoneBonus: 0.083,
    slowMult: 0.817,
    biteMult: 0.817,
    rareMult: 1.49,
    snapMult: 0.626,
    bodyColor: '#be123c',
    spoolColor: '#fb923c',
    accentColor: '#fef08a',
    crankColor: '#f43f5e',
    glowColor: '#fb7185',
    desc: 'Đôi cánh lửa Phượng Hoàng bao bọc trục quay, hồi sinh dây cước bất tử.',
  },
  {
    id: 'reel_poseidon',
    name: 'Máy Hải Thần Tam Xoa Poseidon',
    rarity: 'UR',
    style: 'poseidon',
    zoneBonus: 0.088,
    slowMult: 0.803,
    biteMult: 0.803,
    rareMult: 1.54,
    snapMult: 0.603,
    bodyColor: '#0369a1',
    spoolColor: '#fde047',
    accentColor: '#38bdf8',
    crankColor: '#facc15',
    glowColor: '#22d3ee',
    desc: 'Bánh răng khắc dấu ấn Hải Thần, điều khiển dòng hải lưu đẩy cá về phía cần thủ.',
  },
  {
    id: 'reel_leviathan',
    name: 'Máy Băng Hoàng Leviathan',
    rarity: 'UR',
    style: 'leviathan',
    zoneBonus: 0.092,
    slowMult: 0.79,
    biteMult: 0.79,
    rareMult: 1.58,
    snapMult: 0.58,
    bodyColor: '#082f49',
    spoolColor: '#bae6fd',
    accentColor: '#22d3ee',
    crankColor: '#e0f2fe',
    glowColor: '#67e8f9',
    desc: 'Rèn từ vảy băng cự thú Bắc Cực, đóng băng sức chống cự của thủy quái.',
  },

  // =========================================================================
  // 6. Phẩm cấp Thần Thoại (MYTHIC) — 4 Máy Câu (🔒 100% Độc Quyền Hộp Quà!)
  // =========================================================================
  {
    id: 'reel_celestial',
    name: 'Máy Thiên Hà Vĩnh Cửu',
    rarity: 'MYTHIC',
    style: 'celestial',
    zoneBonus: 0.098,
    slowMult: 0.78,
    biteMult: 0.78,
    rareMult: 1.64,
    snapMult: 0.55,
    bodyColor: '#312e81',
    spoolColor: '#00f5d4',
    accentColor: '#f472b6',
    crankColor: '#fde047',
    glowColor: '#38bdf8',
    desc: 'Vành quỹ đạo tinh cầu xoay không ma sát — đỉnh cao công nghệ thần khí.',
  },
  {
    id: 'reel_chronos',
    name: 'Máy Bánh Răng Thời Không Chronos',
    rarity: 'MYTHIC',
    style: 'chronos',
    zoneBonus: 0.104,
    slowMult: 0.766,
    biteMult: 0.766,
    rareMult: 1.69,
    snapMult: 0.526,
    bodyColor: '#451a03',
    spoolColor: '#fbbf24',
    accentColor: '#67e8f9',
    crankColor: '#fde047',
    glowColor: '#fbbf24',
    desc: 'Đồng hồ cơ thời gian làm chậm nhịp chuyển động của mọi loài Thần Ngư.',
  },
  {
    id: 'reel_genesis',
    name: 'Máy Khởi Nguyên Tạo Hóa',
    rarity: 'MYTHIC',
    style: 'genesis',
    zoneBonus: 0.11,
    slowMult: 0.753,
    biteMult: 0.753,
    rareMult: 1.74,
    snapMult: 0.503,
    bodyColor: '#4a044e',
    spoolColor: '#ffd700',
    accentColor: '#00f5d4',
    crankColor: '#ff007f',
    glowColor: '#ff007f',
    desc: 'Kết tinh ánh sáng sáng thế đa sắc, thức tỉnh sức mạnh cực hạn cho mọi cây cần.',
  },
  {
    id: 'reel_singularity',
    name: 'Máy Lỗ Đen Vô Cực Singularity',
    rarity: 'MYTHIC',
    style: 'singularity',
    zoneBonus: 0.115,
    slowMult: 0.74,
    biteMult: 0.74,
    rareMult: 1.8,
    snapMult: 0.48,
    bodyColor: '#020617',
    spoolColor: '#a855f7',
    accentColor: '#06b6d4',
    crankColor: '#ec4899',
    glowColor: '#a855f7',
    desc: 'Đĩa bồi tụ trọng lực siêu vi mô hút trọn cá thần thoại không thể thoát thân!',
  },
];

export const REEL_BY_ID: Record<string, ReelDef> = Object.fromEntries(REELS.map((r) => [r.id, r]));
export const STARTER_REEL_IDS = new Set(REELS.filter((r) => r.starter).map((r) => r.id));

export type BobberShape =
  | 'classic'
  | 'gourd'
  | 'cork'
  | 'quill'
  | 'leaf'
  | 'duck'
  | 'lotus'
  | 'mushroom'
  | 'frog'
  | 'shell'
  | 'bell'
  | 'lantern'
  | 'starfish'
  | 'jelly'
  | 'pearl'
  | 'moon'
  | 'crystal'
  | 'koi'
  | 'crown'
  | 'thunder'
  | 'magma'
  | 'dragon'
  | 'trident'
  | 'valkyrie'
  | 'galaxy'
  | 'genesis'
  | 'chronos'
  | 'singularity';

export interface BobberDef {
  id: string;
  name: string;
  rarity: RodRarity;
  shape: BobberShape;
  /** true = mẫu khởi đầu miễn phí sẵn có */
  starter?: boolean;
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
  // =========================================================================
  // 1. Phẩm cấp Thường (N) — 5 Phao Câu
  // =========================================================================
  {
    id: 'bobber_classic',
    name: 'Phao Tròn Đỏ Trắng',
    rarity: 'N',
    shape: 'classic',
    starter: true,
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
    starter: true,
    biteMult: 0.99,
    rareMult: 1.01,
    sizeBonus: 0.01,
    primary: '#d97706',
    secondary: '#fef3c7',
    accent: '#16a34a',
    desc: 'Phao hồ lô thủ công nhẹ tênh, báo tín hiệu cá rỉa cực nhạy.',
  },
  {
    id: 'bobber_cork',
    name: 'Phao Nút Bần Mộc',
    rarity: 'N',
    shape: 'cork',
    biteMult: 0.98,
    rareMult: 1.02,
    sizeBonus: 0.015,
    primary: '#c2925a',
    secondary: '#fef3c7',
    accent: '#ef4444',
    desc: 'Cắt từ vỏ cây bần siêu nổi, đứng vững trước gió nhẹ mặt hồ.',
  },
  {
    id: 'bobber_quill',
    name: 'Phao Lông Nhím Ven Suối',
    rarity: 'N',
    shape: 'quill',
    biteMult: 0.97,
    rareMult: 1.03,
    sizeBonus: 0.02,
    primary: '#f8fafc',
    secondary: '#1e293b',
    accent: '#f97316',
    desc: 'Phao tăm thanh mảnh kiểu truyền thống, bắt dính từng cú nhấp nhỏ.',
  },
  {
    id: 'bobber_leaf',
    name: 'Phao Lá Xanh Đầm Sen',
    rarity: 'N',
    shape: 'leaf',
    biteMult: 0.96,
    rareMult: 1.04,
    sizeBonus: 0.03,
    primary: '#22c55e',
    secondary: '#86efac',
    accent: '#fde047',
    desc: 'Ngụy trang như chiếc lá trôi tự nhiên, cá nhát cũng mạnh dạn đớp mồi.',
  },

  // =========================================================================
  // 2. Phẩm cấp Hiếm (R) — 6 Phao Câu
  // =========================================================================
  {
    id: 'bobber_duck',
    name: 'Phao Vịt Vàng Dễ Thương',
    rarity: 'R',
    shape: 'duck',
    biteMult: 0.95,
    rareMult: 1.06,
    sizeBonus: 0.04,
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
    biteMult: 0.942,
    rareMult: 1.074,
    sizeBonus: 0.048,
    primary: '#f472b6',
    secondary: '#fbcfe8',
    accent: '#fde047',
    glow: '#f472b6',
    desc: 'Đóa sen hồng tỏa hương dịu nhẹ, cá đầm sen mê mẩn.',
  },
  {
    id: 'bobber_mushroom',
    name: 'Phao Nấm Đỏ Rừng Sâu',
    rarity: 'R',
    shape: 'mushroom',
    biteMult: 0.934,
    rareMult: 1.088,
    sizeBonus: 0.056,
    primary: '#ef4444',
    secondary: '#fef3c7',
    accent: '#ffffff',
    desc: 'Cây nấm chấm bi đỏ nổi bật giữa làn nước xanh, dụ cá tò mò.',
  },
  {
    id: 'bobber_frog',
    name: 'Phao Ếch Cốm Đầm Lầy',
    rarity: 'R',
    shape: 'frog',
    biteMult: 0.926,
    rareMult: 1.102,
    sizeBonus: 0.064,
    primary: '#4ade80',
    secondary: '#bbf7d0',
    accent: '#fb7185',
    desc: 'Chú ếch xanh tròn ủm tạo sóng gợn nhẹ kích thích cá săn mồi.',
  },
  {
    id: 'bobber_shell',
    name: 'Phao Vỏ Ốc Biển Xanh',
    rarity: 'R',
    shape: 'shell',
    biteMult: 0.918,
    rareMult: 1.116,
    sizeBonus: 0.072,
    primary: '#38bdf8',
    secondary: '#e0f2fe',
    accent: '#fbbf24',
    desc: 'Vỏ ốc xoắn biển khơi ngân vang âm thanh đại dương dưới đáy nước.',
  },
  {
    id: 'bobber_bell',
    name: 'Phao Chuông Gió Bạc',
    rarity: 'R',
    shape: 'bell',
    biteMult: 0.91,
    rareMult: 1.13,
    sizeBonus: 0.08,
    primary: '#cbd5e1',
    secondary: '#f8fafc',
    accent: '#f43f5e',
    glow: '#93c5fd',
    desc: 'Ngân tiếng leng keng thanh thoát mỗi khi cá chạm vào dây câu.',
  },

  // =========================================================================
  // 3. Phẩm cấp Siêu Hiếm (SR) — 6 Phao Câu
  // =========================================================================
  {
    id: 'bobber_lantern',
    name: 'Phao Đèn Lồng Dạ Quang',
    rarity: 'SR',
    shape: 'lantern',
    biteMult: 0.9,
    rareMult: 1.16,
    sizeBonus: 0.09,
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
    biteMult: 0.892,
    rareMult: 1.18,
    sizeBonus: 0.1,
    primary: '#fb7185',
    secondary: '#38bdf8',
    accent: '#fef08a',
    glow: '#38bdf8',
    desc: 'Sao biển nhiệt đới rực rỡ sắc màu vịnh san hô.',
  },
  {
    id: 'bobber_jelly',
    name: 'Phao Sứa Dạ Quang Vực Thẳm',
    rarity: 'SR',
    shape: 'jelly',
    biteMult: 0.884,
    rareMult: 1.2,
    sizeBonus: 0.11,
    primary: '#c084fc',
    secondary: '#38bdf8',
    accent: '#f0abfc',
    glow: '#a855f7',
    desc: 'Tua sứa phát quang sinh học uyển chuyển thu hút cá tầng sâu.',
  },
  {
    id: 'bobber_pearl',
    name: 'Phao Ngọc Trai Đáy Biển',
    rarity: 'SR',
    shape: 'pearl',
    biteMult: 0.876,
    rareMult: 1.22,
    sizeBonus: 0.12,
    primary: '#fef3c7',
    secondary: '#38bdf8',
    accent: '#ffffff',
    glow: '#bae6fd',
    desc: 'Vỏ sò mở hé viên ngọc trai lấp lánh, cá quý khó lòng cưỡng lại.',
  },
  {
    id: 'bobber_moon',
    name: 'Phao Trăng Khuyết Bạch Ngân',
    rarity: 'SR',
    shape: 'moon',
    biteMult: 0.868,
    rareMult: 1.24,
    sizeBonus: 0.13,
    primary: '#fde047',
    secondary: '#6366f1',
    accent: '#ffffff',
    glow: '#c7d2fe',
    desc: 'Vầng trăng lưỡi liềm phản chiếu ánh bạc mê hoặc cá đêm.',
  },
  {
    id: 'bobber_amethyst',
    name: 'Phao Thạch Anh Tím Hoàng Gia',
    rarity: 'SR',
    shape: 'crystal',
    biteMult: 0.86,
    rareMult: 1.26,
    sizeBonus: 0.14,
    primary: '#a855f7',
    secondary: '#f3e8ff',
    accent: '#ffffff',
    glow: '#c084fc',
    desc: 'Lăng kính thạch anh tím tỏa trường năng lượng gọi cá hiếm cỡ lớn.',
  },

  // =========================================================================
  // 4. Phẩm cấp Cực Hiếm (SSR) — 5 Phao Câu
  // =========================================================================
  {
    id: 'bobber_crystal',
    name: 'Phao Tinh Thể Băng',
    rarity: 'SSR',
    shape: 'crystal',
    biteMult: 0.85,
    rareMult: 1.29,
    sizeBonus: 0.16,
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
    biteMult: 0.84,
    rareMult: 1.32,
    sizeBonus: 0.175,
    primary: '#f97316',
    secondary: '#ffffff',
    accent: '#facc15',
    glow: '#fb923c',
    desc: 'Linh vật cá Koi mang vận may cá khổng lồ cho cần thủ.',
  },
  {
    id: 'bobber_crown',
    name: 'Phao Vương Miện Hoàng Kim',
    rarity: 'SSR',
    shape: 'crown',
    biteMult: 0.83,
    rareMult: 1.35,
    sizeBonus: 0.19,
    primary: '#facc15',
    secondary: '#fef08a',
    accent: '#ef4444',
    glow: '#fde047',
    desc: 'Vương miện vàng khối nạm hồng ngọc, tôn vinh bậc Ngư Vương.',
  },
  {
    id: 'bobber_thunder',
    name: 'Phao Lôi Cầu Sấm Sét',
    rarity: 'SSR',
    shape: 'thunder',
    biteMult: 0.82,
    rareMult: 1.375,
    sizeBonus: 0.205,
    primary: '#0ea5e9',
    secondary: '#facc15',
    accent: '#ffffff',
    glow: '#38bdf8',
    desc: 'Quả cầu sét lách tách truyền xung động lan xa dưới đáy hồ.',
  },
  {
    id: 'bobber_magma',
    name: 'Phao Hỏa Ngọc Nham Thạch',
    rarity: 'SSR',
    shape: 'magma',
    biteMult: 0.81,
    rareMult: 1.4,
    sizeBonus: 0.22,
    primary: '#dc2626',
    secondary: '#f97316',
    accent: '#fde047',
    glow: '#ef4444',
    desc: 'Viên đá nham thạch rực nóng làm sôi sục tầng nước, gọi cá dữ khổng lồ.',
  },

  // =========================================================================
  // 5. Phẩm cấp Huyền Thoại (UR) — 4 Phao Câu
  // =========================================================================
  {
    id: 'bobber_dragon',
    name: 'Phao Long Châu Thần Thoại',
    rarity: 'UR',
    shape: 'dragon',
    biteMult: 0.8,
    rareMult: 1.44,
    sizeBonus: 0.24,
    primary: '#ef4444',
    secondary: '#facc15',
    accent: '#fef08a',
    glow: '#f59e0b',
    desc: 'Viên ngọc rồng rực cháy làm rung động cả tầng đáy vực sâu.',
  },
  {
    id: 'bobber_trident',
    name: 'Phao Tam Xoa Hải Thần',
    rarity: 'UR',
    shape: 'trident',
    biteMult: 0.787,
    rareMult: 1.48,
    sizeBonus: 0.26,
    primary: '#0284c7',
    secondary: '#fde047',
    accent: '#38bdf8',
    glow: '#38bdf8',
    desc: 'Huy hiệu đinh ba Poseidon phát sóng triều gọi thủy quái quy phục.',
  },
  {
    id: 'bobber_valkyrie',
    name: 'Phao Linh Cánh Valkyrie',
    rarity: 'UR',
    shape: 'valkyrie',
    biteMult: 0.773,
    rareMult: 1.52,
    sizeBonus: 0.28,
    primary: '#ffffff',
    secondary: '#facc15',
    accent: '#38bdf8',
    glow: '#fef08a',
    desc: 'Đôi cánh thiên sứ và vòng hào quang tỏa thánh quang xuống đáy biển.',
  },
  {
    id: 'bobber_golden_lotus',
    name: 'Phao Cửu Phẩm Kim Liên',
    rarity: 'UR',
    shape: 'lotus',
    biteMult: 0.76,
    rareMult: 1.56,
    sizeBonus: 0.3,
    primary: '#facc15',
    secondary: '#fef08a',
    accent: '#f43f5e',
    glow: '#fbbf24',
    desc: 'Đóa kim liên chín cánh tỏa ánh phật quang gọi đàn cá thần thoại.',
  },

  // =========================================================================
  // 6. Phẩm cấp Thần Thoại (MYTHIC) — 4 Gacha Độc Quyền Hộp + 2 Lò Rèn Huyền Thoại
  // =========================================================================
  {
    id: 'bobber_galaxy',
    name: 'Phao Tinh Cầu Ngân Hà',
    rarity: 'MYTHIC',
    shape: 'galaxy',
    biteMult: 0.75,
    rareMult: 1.62,
    sizeBonus: 0.32,
    primary: '#6366f1',
    secondary: '#00f5d4',
    accent: '#f472b6',
    glow: '#38bdf8',
    desc: 'Tinh cầu vũ trụ có vành sao xoay quanh, gọi cả thần ngư cổ đại.',
  },
  {
    id: 'bobber_genesis',
    name: 'Phao Sáng Thế Khởi Nguyên',
    rarity: 'MYTHIC',
    shape: 'genesis',
    biteMult: 0.734,
    rareMult: 1.67,
    sizeBonus: 0.345,
    primary: '#ff007f',
    secondary: '#00f5d4',
    accent: '#ffd700',
    glow: '#ff007f',
    desc: 'Tinh thạch tạo hóa 7 sắc khai mở hào quang khởi nguyên trên mặt biển.',
  },
  {
    id: 'bobber_chronos',
    name: 'Phao Đồng Hồ Thời Không',
    rarity: 'MYTHIC',
    shape: 'chronos',
    biteMult: 0.717,
    rareMult: 1.72,
    sizeBonus: 0.37,
    primary: '#f59e0b',
    secondary: '#67e8f9',
    accent: '#fef08a',
    glow: '#fbbf24',
    desc: 'Vòng xoay thời gian Chronos ngưng đọng mặt nước, gọi cá cổ đại tiền sử.',
  },
  {
    id: 'bobber_singularity',
    name: 'Phao Lỗ Đen Vô Cực',
    rarity: 'MYTHIC',
    shape: 'singularity',
    biteMult: 0.7,
    rareMult: 1.78,
    sizeBonus: 0.4,
    primary: '#020617',
    secondary: '#a855f7',
    accent: '#06b6d4',
    glow: '#a855f7',
    desc: 'Điểm kỳ dị không gian bẻ cong trường nước, hút trọn thần ngư khổng lồ!',
  },
  {
    id: 'bobber_leviathan_orb',
    name: 'Phao Thủy Tinh Leviathan',
    rarity: 'MYTHIC',
    shape: 'galaxy',
    biteMult: 0.73,
    rareMult: 1.66,
    sizeBonus: 0.36,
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
    biteMult: 0.72,
    rareMult: 1.7,
    sizeBonus: 0.35,
    primary: '#dc2626',
    secondary: '#fb923c',
    accent: '#fde047',
    glow: '#f97316',
    craftOnly: true,
    desc: 'Độc quyền Lò Rèn — Hỏa cầu phượng hoàng rực sáng gọi đàn thần ngư đột biến.',
  },
];

export const BOBBER_BY_ID: Record<string, BobberDef> = Object.fromEntries(BOBBERS.map((b) => [b.id, b]));
export const STARTER_BOBBER_IDS = new Set(BOBBERS.filter((b) => b.starter).map((b) => b.id));

// =========================================================================
// HỘP QUÀ MÁY CÂU (REEL_BOXES) & HỘP QUÀ PHAO CÂU (BOBBER_BOXES) — CHIA MỤC RIÊNG
// =========================================================================

export type GearBoxKind = 'rod' | 'reel' | 'bobber';

export interface GearBoxDef {
  id: string;
  kind: GearBoxKind;
  name: string;
  emoji: string;
  price: number;
  gems?: number;
  odds: Partial<Record<RodRarity, number>>;
  desc: string;
}

export const REEL_BOXES: GearBoxDef[] = [
  {
    id: 'rbox_wood',
    kind: 'reel',
    name: 'Hộp Máy Câu Mộc Sơ Cấp',
    emoji: '⚙️',
    price: 2200,
    desc: 'Hộp máy câu sơ cấp quay thuần ngẫu nhiên (N → UR) — máy càng VIP tỉ lệ càng hiếm.',
    odds: { N: 0.05, R: 0.016, SR: 0.0035, SSR: 0.0005, UR: 0.00008 },
  },
  {
    id: 'rbox_silver',
    kind: 'reel',
    name: 'Hộp Máy Câu Hợp Kim Bạc',
    emoji: '🔧',
    price: 16000,
    desc: 'Hộp máy câu hợp kim tinh chế (N → MYTHIC) — quay thuần ngẫu nhiên, mở khóa cơ hội MYTHIC cực hiếm.',
    odds: { N: 0.06, R: 0.032, SR: 0.01, SSR: 0.0022, UR: 0.00035, MYTHIC: 0.00006 },
  },
  {
    id: 'rbox_gold',
    kind: 'reel',
    name: 'Hộp Máy Câu Hoàng Kim VIP',
    emoji: '👑',
    price: 0,
    gems: 40,
    desc: 'Rương máy câu VIP thượng hạng (bỏ phẩm N, rơi R → MYTHIC) — quay thuần ngẫu nhiên săn máy hiếm.',
    odds: { R: 0.07, SR: 0.03, SSR: 0.0085, UR: 0.0018, MYTHIC: 0.0003 },
  },
  {
    id: 'rbox_mythic',
    kind: 'reel',
    name: 'Hộp Máy Câu Thiên Hà Thần Thoại',
    emoji: '🌌',
    price: 0,
    gems: 105,
    desc: 'Rương Thần Khí tối thượng (bỏ N/R, rơi SR → MYTHIC) — quay thuần ngẫu nhiên săn 4 Máy MYTHIC độc bản.',
    odds: { SR: 0.08, SSR: 0.028, UR: 0.006, MYTHIC: 0.0012 },
  },
];

export const BOBBER_BOXES: GearBoxDef[] = [
  {
    id: 'bbox_wood',
    kind: 'bobber',
    name: 'Hộp Phao Câu Mộc Sơ Cấp',
    emoji: '🎈',
    price: 2000,
    desc: 'Hộp phao câu sơ cấp quay thuần ngẫu nhiên (N → UR) — phao càng VIP tỉ lệ càng hiếm.',
    odds: { N: 0.05, R: 0.016, SR: 0.0035, SSR: 0.0005, UR: 0.00008 },
  },
  {
    id: 'bbox_silver',
    kind: 'bobber',
    name: 'Hộp Phao Câu San Hô Bạc',
    emoji: '🫧',
    price: 14500,
    desc: 'Hộp phao câu biển sâu (N → MYTHIC) — quay thuần ngẫu nhiên, mở khóa cơ hội MYTHIC cực hiếm.',
    odds: { N: 0.06, R: 0.032, SR: 0.01, SSR: 0.0022, UR: 0.00035, MYTHIC: 0.00006 },
  },
  {
    id: 'bbox_gold',
    kind: 'bobber',
    name: 'Hộp Phao Câu Ngọc Rồng VIP',
    emoji: '🏮',
    price: 0,
    gems: 36,
    desc: 'Rương phao câu VIP thượng hạng (bỏ phẩm N, rơi R → MYTHIC) — quay thuần ngẫu nhiên săn phao hiếm.',
    odds: { R: 0.07, SR: 0.03, SSR: 0.0085, UR: 0.0018, MYTHIC: 0.0003 },
  },
  {
    id: 'bbox_mythic',
    kind: 'bobber',
    name: 'Hộp Phao Câu Tinh Cầu Thần Thoại',
    emoji: '🪐',
    price: 0,
    gems: 95,
    desc: 'Rương Tinh Cầu tối thượng (bỏ N/R, rơi SR → MYTHIC) — quay thuần ngẫu nhiên săn 4 Phao MYTHIC độc bản.',
    odds: { SR: 0.08, SSR: 0.028, UR: 0.006, MYTHIC: 0.0012 },
  },
];

export const REEL_BOX_BY_ID: Record<string, GearBoxDef> = Object.fromEntries(REEL_BOXES.map((b) => [b.id, b]));
export const BOBBER_BOX_BY_ID: Record<string, GearBoxDef> = Object.fromEntries(BOBBER_BOXES.map((b) => [b.id, b]));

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
  /** 'starter' = bộ miễn phí khởi đầu; 'luxury' = bộ sưu tập cao cấp / sự kiện; 'box' = bộ độc quyền mở hộp */
  collection?: 'starter' | 'luxury' | 'box';
  /** Với bộ collection='box': hộp khuyến nghị để săn bộ này */
  recommendedBoxId?: string;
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
  // ---------------- 2 BỘ TUYỆT TÁC ĐỘC QUYỀN MỞ HỘP THỜI TRANG ----------------
  {
    id: 'preset_jade_dragon_box',
    name: 'Thanh Long Thủy Cung',
    badge: '🎁 Độc Quyền Hộp',
    desc: 'Bộ tuyệt tác Thanh Long Ngọc Bích chỉ nhận khi mở Hộp Thời Trang — không bán thẳng!',
    collection: 'box',
    recommendedBoxId: 'fbox_mythic_outfit',
    accent: '#10b981',
    slots: {
      hat: 'hat_jade_dragon_crown',
      top: 'top_jade_emperor_robe',
      bottom: 'bottom_jade_dragon_silk',
      shoes: 'shoes_cloud_stepper',
      neck: 'neck_dragon_pearl',
      back: 'back_celestial_lantern',
      wings: 'wings_celestial_seraph',
      pet: 'pet_celestial_dragon',
      face: null,
      ear: null,
    },
  },
  {
    id: 'preset_crimson_moon_box',
    name: 'Huyết Nguyệt Hoa Thần',
    badge: '🎁 Độc Quyền Hộp',
    desc: 'Bộ lễ phục Huyết Nguyệt Hoa Thần & phụ kiện Tinh Tú chỉ có trong Hộp Thời Trang!',
    collection: 'box',
    recommendedBoxId: 'fbox_mythic_outfit',
    accent: '#fb7185',
    slots: {
      hat: 'hat_crimson_moon_veil',
      top: 'top_crimson_moon_kimono',
      bottom: 'bottom_moonlight_tulle',
      shoes: 'shoes_ruby_slippers',
      ear: 'ear_eclipse_crystal',
      face: 'face_celestial_monocle',
      back: 'back_celestial_lantern',
      neck: null,
      wings: null,
      pet: null,
    },
  },
];

export const STARTER_OUTFIT_PRESETS = OUTFIT_PRESETS.filter((p) => !p.collection || p.collection === 'starter');
export const LUXURY_OUTFIT_PRESETS = OUTFIT_PRESETS.filter((p) => p.collection === 'luxury');
export const BOX_OUTFIT_PRESETS = OUTFIT_PRESETS.filter((p) => p.collection === 'box');

const STARTER_COSMETIC_SET = new Set(STARTER_COSMETICS);

/** Khung giá Vàng (🪙 bán cá) cho từng bậc phẩm cấp tại Tiệm Thời Trang */
const COSMETIC_TIER_RANGE: Record<RodRarity, { min: number; max: number; step: number }> = {
  N: { min: 1_500, max: 4_500, step: 100 },
  R: { min: 6_500, max: 18_000, step: 500 },
  SR: { min: 25_000, max: 68_000, step: 1_000 },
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
  // N (Đời Thường: 1.500 – 4.500 🪙)
  ear_silver: 1_500,
  shoes_canvas_cream: 1_800,
  shoes_shark_slides: 2_000,
  bottom_sport_shorts: 2_200,
  neck_silver: 2_300,
  bottom_khaki: 2_400,
  top_tee_green: 2_600,
  top_apron: 2_800,
  top_blouse: 3_000,
  top_plaid_shirt: 3_200,
  wings_leaf: 3_500,
  wings_butterfly: 3_800,
  wings_dragonfly: 4_000,
  pet_chick: 3_700,
  pet_duck: 3_900,
  pet_slime_green: 4_100,
  pet_cat: 4_300,
  pet_dog: 4_500,

  // R (Thời Trang: 6.500 – 18.000 🪙)
  ear_gold: 6_500,
  face_sun: 7_000,
  face_star: 7_500,
  face_cat_eye: 8_200,
  shoes_loafer: 8_000,
  shoes_red: 8_600,
  shoes_neon_sneaker: 9_600,
  bottom_black: 9_000,
  bottom_skirt: 9_400,
  bottom_cargo: 10_000,
  bottom_ripped_jeans: 10_800,
  hat_bow: 9_200,
  hat_beanie: 9_800,
  hat_cat_ears: 11_200,
  hat_beret_paris: 11_600,
  hat_cowboy: 12_400,
  neck_gold: 11_500,
  back_rod_tube: 12_600,
  back_lifebuoy: 13_600,
  top_hoodie_black: 12_000,
  top_denim: 13_000,
  top_cozy_knit: 13_500,
  top_cardigan_cream: 14_200,
  top_bomber_street: 15_000,
  wings_angel: 15_800,
  wings_bat: 16_200,
  wings_moth: 16_600,
  wings_frost: 17_400,
  pet_slime: 16_000,
  pet_penguin: 16_400,
  pet_bunny: 16_800,
  pet_cat_black: 17_500,
  pet_husky: 18_000,

  // SR (Cao Cấp: 25.000 – 68.000 🪙)
  ear_pearl: 25_000,
  ear_ruby: 27_500,
  ear_coral_drop: 30_500,
  face_heart: 28_500,
  shoes_black: 31_500,
  shoes_pearl_heels: 35_000,
  shoes_arctic_boots: 37_500,
  bottom_white: 33_000,
  bottom_pleat: 35_000,
  bottom_plaid_skirt: 39_000,
  neck_ruby: 36_500,
  neck_pearl_strand: 42_000,
  hat_knight: 36_000,
  hat_wizard: 39_500,
  hat_captain: 41_500,
  hat_bunny_ears: 43_500,
  hat_lotus_band: 46_000,
  back_shark_pack: 47_500,
  back_cat_plush: 49_500,
  back_panda_pack: 52_500,
  top_suit: 43_000,
  top_dress: 45_500,
  top_aodai_white: 47_000,
  top_aodai: 49_000,
  top_aodai_nam: 49_000,
  top_mage: 51_000,
  top_kimono_summer: 53_000,
  top_captain_coat: 55_000,
  top_rainbow_rain: 57_000,
  top_hanbok_royal: 60_000,
  wings_sakura: 61_500,
  wings_seraph: 64_000,
  wings_thunder: 66_000,
  pet_fox: 61_000,
  pet_fox_snow: 63_000,
  pet_slime_crystal: 65_000,
  pet_cat_lucky: 68_000,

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
  face_aurora_shades: 34_000,
  hat_master_beret: 50_000,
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

/**
 * Bảng giá Kim Cương (💎) hợp lý cho các món Hàng Hiệu Điểm Nhấn (SSR chọn lọc, UR Hoàng Gia & MYTHIC mua thẳng).
 * - Đồ N / R / SR và đa số SSR vẫn bán bằng 🪙 Vàng bán cá để người chơi F2P thoải mái phối đồ.
 * - Các món có `boxOnly: true` KHÔNG bán thẳng (chỉ mở Hộp Thời Trang); `craftOnly: true` chỉ rèn tại Lò Rèn.
 */
export const COSMETIC_GEM_PRICES: Record<string, number> = {
  // SSR Hàng Hiệu Tuyển Chọn (34 – 58 💎)
  shoes_hermes_wings: 34,
  back_treasure_chest: 38,
  top_princess: 42,
  top_prince: 42,
  top_sakura_kimono: 46,
  top_admiral_coat: 48,
  wings_phoenix: 52,
  pet_unicorn: 52,
  wings_dragon: 55,
  pet_phoenix: 58,

  // UR Hoàng Gia Thượng Lưu (68 – 135 💎)
  ear_diamond: 68,
  shoes_glass: 75,
  bottom_imperial_silk: 84,
  bottom_starfall_silk: 88,
  neck_diamond: 92,
  hat_coral_tiara: 96,
  hat_sunset_halo: 102,
  hat_starfall_tiara: 106,
  hat_crown: 108,
  top_galaxy_tuxedo: 115,
  top_holy: 118,
  top_sunset_cloak: 120,
  pet_nebula_jelly: 122,
  top_dragonrobe: 125,
  wings_void: 128,
  pet_dragon_dark: 130,
  wings_rainbow: 132,
  pet_kitsune: 135,

  // MYTHIC Tuyệt Tác Mua Thẳng (165 – 245 💎)
  shoes_aurora_royal: 165,
  bottom_nebula_skirt: 178,
  hat_aurora_halo: 192,
  back_aurora_orb: 205,
  neck_ocean_heart: 215,
  wings_sunburst: 220,
  wings_galaxy_ribbon: 228,
  pet_solar_phoenix: 230,
  top_aurora_empress: 240,
  top_nebula_coat: 245,
};

export type CosmeticAcquisition = 'free' | 'gold' | 'gems' | 'box' | 'forge';

/** Phân loại nguồn sở hữu rõ ràng của từng món thời trang */
export function getCosmeticAcquisition(c: CosmeticDef): CosmeticAcquisition {
  if (STARTER_COSMETIC_SET.has(c.id)) return 'free';
  if (c.craftOnly) return 'forge';
  if (c.boxOnly) return 'box';
  if ((COSMETIC_GEM_PRICES[c.id] ?? 0) > 0) return 'gems';
  return 'gold';
}

/** Giá mua trực tiếp Vĩnh viễn (🪙 Vàng hoặc 💎 Kim Cương). Trả về `{}` nếu là đồ Độc Quyền Hộp hoặc Lò Rèn! */
export function cosmeticDirectPrice(c: CosmeticDef): { gold?: number; gems?: number } {
  if (STARTER_COSMETIC_SET.has(c.id)) return { gold: 0 };
  if (c.boxOnly || c.craftOnly) return {};

  const gemPrice = COSMETIC_GEM_PRICES[c.id];
  if (gemPrice && gemPrice > 0) {
    return { gems: gemPrice };
  }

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

// =========================================================================
// 🎁 4 HỘP THỜI TRANG PHÂN LOẠI RÕ RÀNG TẠI TIỆM THỜI TRANG CÔ LINH
// =========================================================================

export const FASHION_PITY_MAX = 100;

export interface FashionBoxDef {
  id: string;
  name: string;
  shortName: string;
  emoji: string;
  badge: string;
  onlyTag: string;
  accent: string;
  priceGold?: number;
  priceGems?: number;
  /** Các ô trang phục có thể rơi trong hộp này */
  kinds: CosmeticKind[];
  /** Tỉ lệ phẩm cấp (chỉ gồm các phẩm thực sự rơi) */
  odds: Partial<Record<RodRarity, number>>;
  /** Điểm Khí Vận cộng thêm mỗi lượt mở (đầy 100/100 chắc chắn nổ 1 món Độc Quyền Hộp chưa sở hữu!) */
  pityGain: number;
  /** Xác suất ưu tiên bốc từ nhóm Độc Quyền Hộp (boxOnly) khi phẩm quay ra có món boxOnly (0..1) */
  exclusiveWeightBoost: number;
  desc: string;
}

export const FASHION_BOXES: FashionBoxDef[] = [
  {
    id: 'fbox_casual',
    name: 'Túi Mù Phối Đồ Phố Thị',
    shortName: 'Túi Phố Thị',
    emoji: '🛍️',
    badge: '🪙 Hộp Vàng Sơ Cấp',
    onlyTag: 'CHỈ RƠI QUẦN ÁO & PHỤ KIỆN (R → SSR)',
    accent: '#38bdf8',
    priceGold: 12_000,
    kinds: ['hat', 'top', 'bottom', 'shoes', 'back', 'face', 'neck', 'ear'],
    odds: { R: 0.56, SR: 0.31, SSR: 0.13 },
    pityGain: 10,
    exclusiveWeightBoost: 0.35,
    desc: 'Mở bằng Vàng bán cá — rơi Vĩnh Viễn quần áo & phụ kiện R → SSR kèm cơ hội nổ 4 món Độc Quyền Hộp SR/SSR!',
  },
  {
    id: 'fbox_royal',
    name: 'Rương Dạ Hội Hoàng Gia',
    shortName: 'Rương Dạ Hội',
    emoji: '🎀',
    badge: '🪙 Hộp Vàng Cao Cấp',
    onlyTag: 'CHỈ RƠI TRANG PHỤC (SR → UR · BỎ N/R)',
    accent: '#c084fc',
    priceGold: 48_000,
    kinds: ['hat', 'top', 'bottom', 'shoes', 'back', 'face', 'neck', 'ear'],
    odds: { SR: 0.5, SSR: 0.35, UR: 0.15 },
    pityGain: 15,
    exclusiveWeightBoost: 0.45,
    desc: 'Loại bỏ hoàn toàn đồ N/R — săn đồ dạ hội SR → UR và 10 mẫu Độc Quyền Hộp từ Chiến Bào Viễn Dương đến Ma Tặc & Thanh Long!',
  },
  {
    id: 'fbox_mythic_outfit',
    name: 'Rương Tuyệt Tác Long Nguyệt VIP',
    shortName: 'Long Nguyệt VIP',
    emoji: '👑',
    badge: '💎 Rương VIP Quần Áo',
    onlyTag: 'CHỈ RƠI QUẦN ÁO & PHỤ KIỆN (SSR → MYTHIC)',
    accent: '#fb7185',
    priceGems: 45,
    kinds: ['hat', 'top', 'bottom', 'shoes', 'back', 'face', 'neck', 'ear'],
    odds: { SSR: 0.5, UR: 0.34, MYTHIC: 0.16 },
    pityGain: 20,
    exclusiveWeightBoost: 0.62,
    desc: 'Đảm bảo từ SSR+ trở lên — nguồn săn chính 5 Tuyệt Tác MYTHIC Độc Quyền (Long Cẩm Bào, Mũ Long Vương, Huyết Nguyệt, Đèn Lồng, Long Châu)!',
  },
  {
    id: 'fbox_wings_pet',
    name: 'Rương Thánh Dực & Linh Thú VIP',
    shortName: 'Cánh & Thú VIP',
    emoji: '🪽',
    badge: '💎 Rương VIP Cánh/Thú',
    onlyTag: 'CHỈ RƠI 🪽 CÁNH & 🐾 THÚ CƯNG (SR → MYTHIC)',
    accent: '#f59e0b',
    priceGems: 55,
    kinds: ['wings', 'pet'],
    odds: { SR: 0.36, SSR: 0.34, UR: 0.2, MYTHIC: 0.1 },
    pityGain: 20,
    exclusiveWeightBoost: 0.65,
    desc: 'Tách riêng hoàn toàn khỏi quần áo — chỉ rơi Cánh & Thú Cưng SR → MYTHIC, săn 2 siêu phẩm Độc Quyền Thiên Dực Thánh Quang & Thanh Long Ngọc Bích!',
  },
];

export const FASHION_BOX_BY_ID: Record<string, FashionBoxDef> = Object.fromEntries(
  FASHION_BOXES.map((b) => [b.id, b]),
);

/** Hoàn thưởng khi mở trùng món thời trang Vĩnh Viễn (Hộp Kim Cương hoàn thêm Kim Cương ở bậc SSR+) */
export const FASHION_DUP_REFUND: Record<RodRarity, { gold: number; vipGems: number }> = {
  N: { gold: 1_200, vipGems: 0 },
  R: { gold: 3_500, vipGems: 0 },
  SR: { gold: 10_000, vipGems: 4 },
  SSR: { gold: 28_000, vipGems: 10 },
  UR: { gold: 75_000, vipGems: 22 },
  MYTHIC: { gold: 185_000, vipGems: 45 },
};

/** Tìm chiếc Hộp Thời Trang tối ưu nhất để săn 1 món Độc Quyền Hộp cụ thể */
export function findBestFashionBoxForItem(c: CosmeticDef): FashionBoxDef {
  if (c.kind === 'wings' || c.kind === 'pet') {
    return FASHION_BOX_BY_ID.fbox_wings_pet ?? FASHION_BOXES[3];
  }
  if (c.rarity === 'MYTHIC') {
    return FASHION_BOX_BY_ID.fbox_mythic_outfit ?? FASHION_BOXES[2];
  }
  if (c.rarity === 'UR') {
    return FASHION_BOX_BY_ID.fbox_royal ?? FASHION_BOXES[1];
  }
  if (c.rarity === 'SSR') {
    return FASHION_BOX_BY_ID.fbox_royal ?? FASHION_BOXES[1];
  }
  return FASHION_BOX_BY_ID.fbox_casual ?? FASHION_BOXES[0];
}
