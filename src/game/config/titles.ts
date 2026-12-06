import { ACHIEVEMENTS } from './achievements';
import { FISH } from './life';

// =========================================================================
// 👑 HỆ THỐNG DANH HIỆU CAO CẤP — KHÓ CHINH PHỤC · 12 PHONG CÁCH ĐỘC BẢN
// =========================================================================

export type TitleTier = 'common' | 'rare' | 'epic' | 'legend' | 'mythic';

export const TIER_COLOR: Record<TitleTier, string> = {
  common: '#d8d4c8',
  rare: '#5aa8ff',
  epic: '#c080ff',
  legend: '#ffd23a',
  mythic: '#ff5a7a',
};

export const TIER_NAME: Record<TitleTier, string> = {
  common: 'Thường',
  rare: 'Hiếm',
  epic: 'Sử thi',
  legend: 'Huyền thoại',
  mythic: 'Thần thoại',
};

export const TIER_ORDER: TitleTier[] = ['common', 'rare', 'epic', 'legend', 'mythic'];

/** 12 Phong Cách Thiết Kế Độc Bản — mỗi nhóm danh hiệu mang hình dáng khung, huy hiệu SVG, sắc màu & hào quang riêng */
export type TitleStyleId =
  | 'royal_crown'
  | 'champion_crest'
  | 'ocean_sovereign'
  | 'dragon_inferno'
  | 'frost_aurora'
  | 'cosmic_void'
  | 'solar_eclipse'
  | 'imperial_jade'
  | 'pearl_radiance'
  | 'prism_mutation'
  | 'forge_ember'
  | 'duel_lightning';

export type TitleCategory = 'super' | 'top' | 'prestige' | 'milestone' | 'achievement';

export interface TitleStyleMeta {
  id: TitleStyleId;
  label: string;
  accent: string;
  secondary: string;
  textColor: string;
  worldStroke: string;
  worldShadow: string;
  prefix: string;
  suffix: string;
  /** true = hiệu ứng chuyển sắc nhẹ trên đầu nhân vật trong Phaser */
  animatedTint?: boolean;
}

export const TITLE_STYLES: Record<TitleStyleId, TitleStyleMeta> = {
  royal_crown: {
    id: 'royal_crown',
    label: 'Hoàng Gia Độc Tôn',
    accent: '#fbbf24',
    secondary: '#fef08a',
    textColor: '#fef9c3',
    worldStroke: '#451a03',
    worldShadow: '#f59e0b',
    prefix: '👑 ',
    suffix: ' 👑',
    animatedTint: true,
  },
  champion_crest: {
    id: 'champion_crest',
    label: 'Nguyệt Quế Vinh Quang',
    accent: '#f59e0b',
    secondary: '#fde68a',
    textColor: '#fffbeb',
    worldStroke: '#422006',
    worldShadow: '#d97706',
    prefix: '🏆 ',
    suffix: '',
  },
  ocean_sovereign: {
    id: 'ocean_sovereign',
    label: 'Thủy Thần Biển Sâu',
    accent: '#22d3ee',
    secondary: '#38bdf8',
    textColor: '#cffafe',
    worldStroke: '#082f49',
    worldShadow: '#06b6d4',
    prefix: '🔱 ',
    suffix: ' 🌊',
    animatedTint: true,
  },
  dragon_inferno: {
    id: 'dragon_inferno',
    label: 'Long Viêm Phượng Hỏa',
    accent: '#fb923c',
    secondary: '#ef4444',
    textColor: '#ffedd5',
    worldStroke: '#450a0a',
    worldShadow: '#f97316',
    prefix: '🔥 ',
    suffix: ' 🔥',
    animatedTint: true,
  },
  frost_aurora: {
    id: 'frost_aurora',
    label: 'Hàn Băng Cực Quang',
    accent: '#67e8f9',
    secondary: '#34d399',
    textColor: '#ecfeff',
    worldStroke: '#083344',
    worldShadow: '#2dd4bf',
    prefix: '❄️ ',
    suffix: ' ✦',
    animatedTint: true,
  },
  cosmic_void: {
    id: 'cosmic_void',
    label: 'Tinh Vân Hố Đen',
    accent: '#c084fc',
    secondary: '#f472b6',
    textColor: '#f3e8ff',
    worldStroke: '#2e1065',
    worldShadow: '#a855f7',
    prefix: '🌌 ',
    suffix: ' ✧',
    animatedTint: true,
  },
  solar_eclipse: {
    id: 'solar_eclipse',
    label: 'Nhật Thực Nguyệt Ảnh',
    accent: '#f59e0b',
    secondary: '#a855f7',
    textColor: '#fef3c7',
    worldStroke: '#1e1b4b',
    worldShadow: '#d97706',
    prefix: '🌒 ',
    suffix: ' ☀',
    animatedTint: true,
  },
  imperial_jade: {
    id: 'imperial_jade',
    label: 'Hoàng Triều Ngọc Bích',
    accent: '#34d399',
    secondary: '#facc15',
    textColor: '#d1fae5',
    worldStroke: '#052e16',
    worldShadow: '#10b981',
    prefix: '🐉 ',
    suffix: ' ❖',
  },
  pearl_radiance: {
    id: 'pearl_radiance',
    label: 'Ngọc Trai Xà Cừ',
    accent: '#f9a8d4',
    secondary: '#fde68a',
    textColor: '#fdf2f8',
    worldStroke: '#500724',
    worldShadow: '#ec4899',
    prefix: '🦪 ',
    suffix: ' ✨',
  },
  prism_mutation: {
    id: 'prism_mutation',
    label: 'Dị Biến Quang Phổ',
    accent: '#38bdf8',
    secondary: '#f43f5e',
    textColor: '#f0f9ff',
    worldStroke: '#1e1b4b',
    worldShadow: '#e879f9',
    prefix: '💠 ',
    suffix: ' 💠',
    animatedTint: true,
  },
  forge_ember: {
    id: 'forge_ember',
    label: 'Lò Rèn Thần Khí',
    accent: '#f97316',
    secondary: '#facc15',
    textColor: '#fef3c7',
    worldStroke: '#431407',
    worldShadow: '#ea580c',
    prefix: '⚒️ ',
    suffix: '',
  },
  duel_lightning: {
    id: 'duel_lightning',
    label: 'Lôi Đình Chiến Thần',
    accent: '#60a5fa',
    secondary: '#f43f5e',
    textColor: '#e0f2fe',
    worldStroke: '#172554',
    worldShadow: '#3b82f6',
    prefix: '⚡ ',
    suffix: ' ⚔️',
  },
};

// ---------- Bảng xếp hạng: CHỈ Top 1–3 đạt ngưỡng điểm tối thiểu mới được vinh danh ----------

export type BoardId = 'gold' | 'farm' | 'kite' | 'fish' | 'hunt' | 'level';

export interface BoardDef {
  id: BoardId;
  name: string;
  icon: string;
  unit: string;
  desc: string;
  /** true: tính theo tuần, chốt bảng cuối tuần */
  weekly: boolean;
  /** danh hiệu Top 1 → Top 5 (chỉ Top 1–3 đang phát; Top 4–5 lưu legacy) */
  titles: [string, string, string, string, string];
}

export const BOARDS: BoardDef[] = [
  {
    id: 'gold',
    name: 'Đại Gia',
    icon: '🪙',
    unit: 'vàng',
    desc: 'Vàng kiếm được trong tuần',
    weekly: true,
    titles: ['Đệ Nhất Phú Hộ', 'Đại Phú Hào', 'Triệu Phú Thị Trấn', 'Thương Gia Giàu Có', 'Người Có Của Ăn Của Để'],
  },
  {
    id: 'farm',
    name: 'Nông Dân Chăm Chỉ',
    icon: '🌾',
    unit: 'ô',
    desc: 'Số ô ruộng thu hoạch trong tuần',
    weekly: true,
    titles: ['Thần Nông', 'Lão Nông Tri Điền', 'Nông Dân Kiểu Mẫu', 'Bàn Tay Vàng Nhà Nông', 'Nông Dân Chăm Chỉ'],
  },
  {
    id: 'hunt',
    name: 'Thợ Săn Quái',
    icon: '⚔️',
    unit: 'quái',
    desc: 'Số quái vật hạ gục trong tuần',
    weekly: true,
    titles: ['Diệt Thế Ma Thần', 'Đồ Tể Quái Vật', 'Thợ Săn Huyền Thoại', 'Kiếm Khách Lừng Danh', 'Thợ Săn Quái'],
  },
  {
    id: 'fish',
    name: 'Câu Cá',
    icon: '🎣',
    unit: 'điểm',
    desc: 'Điểm câu cá trong tuần',
    weekly: true,
    titles: ['Long Vương Biển Cả', 'Vua Câu Cá', 'Cần Thủ Huyền Thoại', 'Ngư Phủ Lão Luyện', 'Cao Thủ Câu Cá'],
  },
  {
    id: 'kite',
    name: 'Thả Diều',
    icon: '🪁',
    unit: 'm',
    desc: 'Độ cao thả diều kỷ lục trong tuần',
    weekly: true,
    titles: ['Chúa Tể Bầu Trời', 'Kẻ Cưỡi Gió', 'Vua Thả Diều', 'Cánh Diều Tuổi Thơ', 'Người Yêu Gió'],
  },
  {
    id: 'level',
    name: 'Cao Thủ',
    icon: '⭐',
    unit: 'cấp',
    desc: 'Cấp độ nhân vật (cũ)',
    weekly: false,
    titles: ['Thiên Hạ Đệ Nhất', 'Võ Lâm Chí Tôn', 'Cao Thủ Tuyệt Đỉnh', 'Đại Hiệp', 'Hiệp Khách'],
  },
];
export const BOARD_BY_ID = Object.fromEntries(BOARDS.map((b) => [b.id, b])) as Record<BoardId, BoardDef>;

/** CHỈ Top 1–3 mới được cấp danh hiệu bảng xếp hạng! */
export const TOP_TITLE_COUNT = 3;
export const TOP_TIERS: TitleTier[] = ['mythic', 'legend', 'epic', 'rare', 'common'];
export const topTitleId = (board: BoardId, rank: number) => `top_${board}_${rank}`;

/**
 * Ngưỡng điểm tối thiểu để được nhận danh hiệu Top [Top 1, Top 2, Top 3]:
 * Chặn tình trạng mới câu 1–2 con trên bảng trống đã ăn ngay danh hiệu Top 1!
 */
export const MIN_BOARD_SCORE_FOR_TITLE: Partial<Record<BoardId, [number, number, number]>> = {
  fish: [12_000, 6_000, 2_500],
  gold: [800_000, 350_000, 150_000],
};

/** Chỉ các bảng câu cá & kinh tế chính thức mới phát danh hiệu Top động */
export const ACTIVE_TITLE_BOARDS: readonly BoardId[] = ['fish', 'gold'];

/** Mốc Cần Thủ Hardcore (ngừng phát mốc 10 & 100 cá đại trà — phải cày nghìn cá + mở đủ loài!) */
export interface CountTitleSpec {
  id: string;
  n: number;
  minSpecies: number;
  name: string;
  tier: TitleTier;
  style: TitleStyleId;
  desc: string;
}

export const COUNT_TITLES: CountTitleSpec[] = [
  {
    id: 'fish_500',
    n: 1000,
    minSpecies: 40,
    name: 'Bậc Thầy Câu Cá',
    tier: 'epic',
    style: 'forge_ember',
    desc: 'Câu đủ 1.000 con cá & mở khóa ít nhất 40 loài trong Sổ Cá',
  },
  {
    id: 'fish_2000',
    n: 5000,
    minSpecies: 90,
    name: 'Thần Câu Cố Đô',
    tier: 'legend',
    style: 'imperial_jade',
    desc: 'Câu đủ 5.000 con cá & mở khóa ít nhất 90 loài trong Sổ Cá',
  },
  {
    id: 'fish_10000',
    n: 15000,
    minSpecies: 150,
    name: 'Độc Tôn Ngư Đế',
    tier: 'mythic',
    style: 'royal_crown',
    desc: 'Câu đủ 15.000 con cá & sưu tầm từ 150 loài trở lên',
  },
];

/** Các mốc 10 / 100 cá cũ (chỉ lưu legacy để không lỗi save cũ, NGỪNG phát mới) */
const LEGACY_COUNT_TITLES: TitleDef[] = [
  { id: 'fish_10', name: 'Tập Sự Câu Cá', tier: 'common', style: 'champion_crest', category: 'milestone', desc: 'Mốc tân thủ cũ (đã ngừng phát)', legacy: true },
  { id: 'fish_100', name: 'Cần Thủ', tier: 'rare', style: 'champion_crest', category: 'milestone', desc: 'Mốc cũ 100 cá (đã ngừng phát)', legacy: true },
];

/** Hạng Bảng Top Câu Cá tuần (bản cũ — chỉ hiện nếu đã có) */
export const RANK_TITLES = [
  { top: 30, id: 'rank_30', name: 'Ngư Phủ Top 30', tier: 'common' as TitleTier },
  { top: 10, id: 'rank_10', name: 'Ngư Phủ Lão Luyện', tier: 'rare' as TitleTier },
  { top: 3, id: 'rank_3', name: 'Cần Thủ Huyền Thoại', tier: 'epic' as TitleTier },
  { top: 1, id: 'rank_1', name: 'Vua Câu Cá', tier: 'legend' as TitleTier },
];

/** Mốc Cỡ Cá Quái Vật (nâng mạnh độ khó: 300cm / 500cm / 800cm+) */
export interface SizeTitleSpec {
  id: string;
  cm: number;
  name: string;
  tier: TitleTier;
  style: TitleStyleId;
  desc: string;
}

export const SIZE_TITLES: SizeTitleSpec[] = [
  {
    id: 'size_150',
    cm: 300,
    name: 'Kẻ Săn Thủy Quái',
    tier: 'epic',
    style: 'ocean_sovereign',
    desc: 'Chinh phục cá quái vật dài từ 300 cm trở lên',
  },
  {
    id: 'size_240',
    cm: 500,
    name: 'Chí Tôn Cự Ngư',
    tier: 'legend',
    style: 'ocean_sovereign',
    desc: 'Chinh phục cự ngư huyền thoại dài từ 500 cm trở lên',
  },
  {
    id: 'size_800',
    cm: 800,
    name: 'Ác Mộng Biển Sâu',
    tier: 'mythic',
    style: 'cosmic_void',
    desc: 'Chinh phục quái ngư thần thoại dài từ 800 cm trở lên',
  },
];

/** Danh hiệu Thần Thoại độc bản khi câu được 22 loài Thần Ngư 0.00001% — mỗi vùng 1 phong cách riêng! */
export const SUPER_FISH_TITLES: TitleDef[] = [
  { id: 'title_carp_god', name: 'Ngư Tiên Kim Giáp', tier: 'mythic', style: 'imperial_jade', category: 'super', desc: 'Câu được Kim Giáp Long Điệp Ngư (0.00001%) tại Bờ Hồ Bình Minh' },
  { id: 'title_lotus_spirit', name: 'Tịnh Tâm Ngư Sĩ', tier: 'mythic', style: 'imperial_jade', category: 'super', desc: 'Câu được Hồng Liên Thần Ngư (0.00001%) tại Đầm Sen Cổ Thụ' },
  { id: 'title_leviathan_conqueror', name: 'Kẻ Thao Túng Thủy Quái', tier: 'mythic', style: 'ocean_sovereign', category: 'super', desc: 'Câu được Thủy Quái Leviathan (0.00001%) tại Vực Thẳm Lòng Hồ' },
  { id: 'title_lunar_fish', name: 'Huyền Thoại Ánh Trăng', tier: 'mythic', style: 'solar_eclipse', category: 'super', desc: 'Câu được Nguyệt Tinh Cổ Ngư (0.00001%) tại Đầm Sương Đom Đóm' },
  { id: 'title_kirin_sea', name: 'Bá Chủ Hải Dương', tier: 'mythic', style: 'ocean_sovereign', category: 'super', desc: 'Câu được Hải Hoàng Kỳ Lân Ngư (0.00001%) tại Vịnh San Hô' },
  { id: 'title_ice_dragon_fish', name: 'Hàn Băng Thần Ngư Tôn', tier: 'mythic', style: 'frost_aurora', category: 'super', desc: 'Câu được Băng Long Thần Ngư (0.00001%) tại Thác Băng Cực Phong' },
  { id: 'title_golden_manta', name: 'Hoàng Kim Dực Vương', tier: 'mythic', style: 'pearl_radiance', category: 'super', desc: 'Câu được Cá Đuối Hoàng Kim (0.00001%) tại Bãi Biển Hải Đường' },
  { id: 'title_kraken_pirate', name: 'Chúa Tể Hải Tặc Biển Sâu', tier: 'mythic', style: 'ocean_sovereign', category: 'super', desc: 'Câu được Hải Tặc Bạch Tuộc Đế Vương (0.00001%) tại Xác Tàu Hải Tặc Cổ' },
  { id: 'title_pearl_empress', name: 'Thánh Hậu Ngọc Trai', tier: 'mythic', style: 'pearl_radiance', category: 'super', desc: 'Câu được Nữ Hoàng Ngọc Trai Biển Đông (0.00001%) tại Đền Ngọc Trai Huyền Ảo' },
  { id: 'title_magma_leviathan', name: 'Hỏa Diệm Long Vương', tier: 'mythic', style: 'dragon_inferno', category: 'super', desc: 'Câu được Cự Long Núi Lửa Đại Dương (0.00001%) tại Hố Sâu Núi Lửa Biển' },
  { id: 'title_imperial_arowana', name: 'Kim Long Hoàng Triều Tôn', tier: 'mythic', style: 'imperial_jade', category: 'super', desc: 'Câu được Kim Long Hoàng Triều (0.00001%) tại Bến Hoa Đăng Phố Cổ' },
  { id: 'title_bamboo_dragon', name: 'Thanh Long Trúc Lâm Sư', tier: 'mythic', style: 'imperial_jade', category: 'super', desc: 'Câu được Thanh Long Trúc Lâm (0.00001%) tại Rừng Trúc Sương Mù' },
  { id: 'title_lantern_phoenix', name: 'Phượng Hoàng Hoa Đăng', tier: 'mythic', style: 'dragon_inferno', category: 'super', desc: 'Câu được Phượng Hoàng Ngư Hoa Đăng (0.00001%) tại Đảo Hoa Sen Cổ Trấn' },
  { id: 'title_moon_kirin', name: 'Nguyệt Quang Kỳ Lân Vương', tier: 'mythic', style: 'solar_eclipse', category: 'super', desc: 'Câu được Nguyệt Quang Kỳ Lân Thủy Thần (0.00001%) tại Sông Ngân Hà Hoa Đăng' },
  { id: 'title_aurora_narwhal', name: 'Kỳ Lân Cực Quang Tôn', tier: 'mythic', style: 'frost_aurora', category: 'super', desc: 'Câu được Kỳ Lân Biển Cực Quang (0.00001%) tại Bến Cảng Cực Quang' },
  { id: 'title_frost_kraken', name: 'Chúa Tể Băng Hải Viking', tier: 'mythic', style: 'frost_aurora', category: 'super', desc: 'Câu được Bạch Tuộc Băng Giá Cổ Đại (0.00001%) tại Vịnh Chiến Thuyền Viking' },
  { id: 'title_onsen_phoenix_koi', name: 'Phượng Hoàng Tuyết Sơn', tier: 'mythic', style: 'dragon_inferno', category: 'super', desc: 'Câu được Linh Ngư Suối Nóng Tuyết Sơn (0.00001%) tại Đảo Suối Nóng Onsen Tuyết' },
  { id: 'title_celestial_whale', name: 'Tinh Tú Cự Kình Chí Tôn', tier: 'mythic', style: 'frost_aurora', category: 'super', desc: 'Câu được Cá Voi Tinh Tú Bắc Cực Quang (0.00001%) tại Vực Thẳm Sông Băng' },
  // 4 Thần Ngư Độc Quyền Bản Đồ Khung Giờ (V19–V22)
  { id: 'title_mirage_phoenix_ray', name: 'Phượng Dực Hoàng Hôn', tier: 'mythic', style: 'dragon_inferno', category: 'super', desc: 'Câu được Cá Đuối Phượng Hoàng Ảo Ảnh (0.00001%) tại Biển Gương Hoàng Hôn' },
  { id: 'title_solar_eclipse_dragon', name: 'Chí Tôn Nhật Thực', tier: 'mythic', style: 'solar_eclipse', category: 'super', desc: 'Câu được Thái Dương Nhật Thực Thần Long (0.00001%) tại Cổng Mặt Trời Chìm' },
  { id: 'title_astral_kitsune_koi', name: 'Cửu Vĩ Tinh Hà Tôn', tier: 'mythic', style: 'cosmic_void', category: 'super', desc: 'Câu được Cửu Vĩ Tinh Hà Thần Koi (0.00001%) tại Bến Thiên Hà Trôi' },
  { id: 'title_void_star_leviathan', name: 'Chúa Tể Hố Đen Tinh Vân', tier: 'mythic', style: 'cosmic_void', category: 'super', desc: 'Câu được Tinh Vân Hư Không Cự Long (0.00001%) tại Hố Đen Pha Lê Sao Băng' },
];

/** 10 Danh Hiệu Danh Giá & Kỳ Tích Hardcore — mỗi cái 1 trường phái thiết kế riêng biệt! */
export const PRESTIGE_TITLES: TitleDef[] = [
  {
    id: 'title_forge_master',
    name: 'Thợ Rèn Thần Khí',
    tier: 'legend',
    style: 'forge_ember',
    category: 'prestige',
    desc: 'Cải tiến bất kỳ cây cần câu phẩm UR (+6) hoặc MYTHIC (+6 → +8) đạt mốc +6 trở lên tại Xưởng Luyện Cần',
  },
  {
    id: 'title_abyss_slayer',
    name: 'Đồ Long Thủy Quái',
    tier: 'legend',
    style: 'duel_lightning',
    category: 'prestige',
    desc: 'Chiến thắng Săn Thủy Quái Biển Sâu đủ 10 lần',
  },
  {
    id: 'title_duel_emperor',
    name: 'Độc Cô Cần Vương',
    tier: 'legend',
    style: 'duel_lightning',
    category: 'prestige',
    desc: 'Thắng đủ 15 trận Thách Đấu Câu Cá 1v1',
  },
  {
    id: 'title_dex_grandmaster',
    name: 'Bách Khoa Đại Dương',
    tier: 'mythic',
    style: 'ocean_sovereign',
    category: 'prestige',
    desc: 'Khám phá & ghi danh ít nhất 160 loài cá khác nhau vào Sổ Cá',
  },
  {
    id: 'title_mutation_hunter',
    name: 'Thợ Săn Dị Biến',
    tier: 'legend',
    style: 'prism_mutation',
    category: 'prestige',
    desc: 'Sưu tầm đủ 20 cá Đột Biến hoặc câu trúng cá Huyền Thoại+ mang đột biến Nhật Thực / Tinh Vân',
  },
  {
    id: 'title_collector_ur',
    name: 'Kho Tàng Thần Khí',
    tier: 'epic',
    style: 'pearl_radiance',
    category: 'prestige',
    desc: 'Sở hữu đồng thời từ 3 cây cần phẩm Huyền Thoại (UR) hoặc Thần Thoại (MYTHIC) trở lên',
  },
  {
    id: 'title_iron_streak',
    name: 'Chuỗi Thần Thủ',
    tier: 'epic',
    style: 'imperial_jade',
    category: 'prestige',
    desc: 'Đạt chuỗi câu liên tiếp không trượt từ 25 lần trở lên (Combo ×25)',
  },
  {
    id: 'title_derby_champion',
    name: 'Quán Quân Giải Câu Giờ',
    tier: 'epic',
    style: 'champion_crest',
    category: 'prestige',
    desc: 'Chinh phục trọn vẹn mốc tối thượng của Giải Đấu Câu Cá Theo Giờ',
  },
  {
    id: 'title_sunset_traveler',
    name: 'Lữ Khách Hoàng Hôn',
    tier: 'epic',
    style: 'solar_eclipse',
    category: 'prestige',
    desc: 'Câu đủ 30 con cá (gồm ít nhất 1 cá Sử Thi+) tại Đảo Ảo Ảnh Hoàng Hôn',
  },
  {
    id: 'title_starfall_voyager',
    name: 'Nhà Du Hành Sao Băng',
    tier: 'legend',
    style: 'cosmic_void',
    category: 'prestige',
    desc: 'Câu đủ 50 con cá (gồm ít nhất 1 cá Huyền Thoại+) tại Đầm Tinh Vân Sao Băng',
  },
];

const speciesTier = (i: number, giant: boolean): TitleTier => {
  const base = i < 3 ? 0 : i < 6 ? 1 : i < 8 ? 2 : 3;
  return TIER_ORDER[Math.min(3, base + (giant ? 1 : 0))];
};

const ACH_STYLE_MAP: Record<string, TitleStyleId> = {
  fish: 'ocean_sovereign',
  species: 'imperial_jade',
  rods: 'forge_ember',
  perfect_hooks: 'duel_lightning',
  boss_wins: 'dragon_inferno',
  duel_wins: 'duel_lightning',
  gold: 'royal_crown',
  fashion: 'pearl_radiance',
  login: 'champion_crest',
};

export interface TitleDef {
  id: string;
  name: string;
  tier: TitleTier;
  style: TitleStyleId;
  category: TitleCategory;
  desc: string;
  /** danh hiệu thứ hạng: chỉ giữ khi còn trong Top 1–3 (và đạt ngưỡng điểm tối thiểu) */
  board?: BoardId;
  rank?: number;
  /** danh hiệu cũ đã ngừng phát: ẩn nếu chưa có */
  legacy?: boolean;
}

export const TITLES: TitleDef[] = [
  ...SUPER_FISH_TITLES,
  ...PRESTIGE_TITLES,
  ...BOARDS.flatMap((b) =>
    b.titles.map((name, i) => {
      const rank = i + 1;
      const isActiveBoard = ACTIVE_TITLE_BOARDS.includes(b.id);
      const isLegacy = !isActiveBoard || rank > TOP_TITLE_COUNT;
      const minScore = MIN_BOARD_SCORE_FOR_TITLE[b.id]?.[i];
      const minText = minScore ? ` (tối thiểu ${minScore.toLocaleString('vi-VN')} ${b.unit})` : '';
      return {
        id: topTitleId(b.id, rank),
        name,
        tier: TOP_TIERS[i],
        style: rank === 1 ? 'royal_crown' : 'champion_crest',
        category: 'top' as TitleCategory,
        board: b.id,
        rank,
        legacy: isLegacy || undefined,
        desc: `Top ${rank} bảng ${b.name}${b.weekly ? ' tuần này' : ''}${minText}`,
      } as TitleDef;
    }),
  ),
  ...COUNT_TITLES.map((t) => ({
    id: t.id,
    name: t.name,
    tier: t.tier,
    style: t.style,
    category: 'milestone' as TitleCategory,
    desc: t.desc,
  })),
  ...LEGACY_COUNT_TITLES,
  ...RANK_TITLES.map((t) => ({
    id: t.id,
    name: t.name,
    tier: t.tier,
    style: 'champion_crest' as TitleStyleId,
    category: 'top' as TitleCategory,
    desc: `Lọt Top ${t.top} Bảng Câu Cá tuần (cũ)`,
    legacy: true,
  })),
  ...ACHIEVEMENTS.map((a) => ({
    id: `ach_${a.id}`,
    name: a.title,
    tier: 'epic' as TitleTier,
    style: ACH_STYLE_MAP[a.id] ?? 'champion_crest',
    category: 'achievement' as TitleCategory,
    desc: `Thành tựu ${a.name} bậc Kim Cương (${a.desc.replace('{n}', a.goals[3].toLocaleString('vi-VN'))})`,
    legacy: !['fish', 'species', 'rods', 'perfect_hooks', 'boss_wins', 'duel_wins', 'gold', 'fashion', 'login'].includes(a.id)
      ? true
      : undefined,
  })),
  ...SIZE_TITLES.map((t) => ({
    id: t.id,
    name: t.name,
    tier: t.tier,
    style: t.style,
    category: 'milestone' as TitleCategory,
    desc: t.desc,
  })),
  // Danh hiệu cỡ To / Khổng lồ từng loài cũ → ngừng phát đại trà (legacy: true để tương thích save cũ)
  ...FISH.flatMap((f, i) => [
    {
      id: `big_${f.id}`,
      name: `Thợ Săn ${f.name}`,
      tier: speciesTier(i, false),
      style: 'ocean_sovereign' as TitleStyleId,
      category: 'milestone' as TitleCategory,
      desc: `Câu được ${f.name} cỡ To (cũ)`,
      legacy: true,
    },
    {
      id: `giant_${f.id}`,
      name: `Vua ${f.name}`,
      tier: speciesTier(i, true),
      style: 'ocean_sovereign' as TitleStyleId,
      category: 'milestone' as TitleCategory,
      desc: `Câu được ${f.name} cỡ Khổng lồ (cũ)`,
      legacy: true,
    },
  ]),
];

export const TITLE_BY_ID: Record<string, TitleDef> = Object.fromEntries(TITLES.map((t) => [t.id, t]));

/** Tra cứu thông số mỹ thuật độc bản của 1 danh hiệu */
export function getTitleStyle(title: TitleDef | string | null | undefined): TitleStyleMeta {
  const def = typeof title === 'string' ? TITLE_BY_ID[title] : title;
  if (def && TITLE_STYLES[def.style]) return TITLE_STYLES[def.style];
  return TITLE_STYLES.champion_crest;
}
