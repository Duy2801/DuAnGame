/**
 * Cấu hình Đại Hội Ngư Vương — 5 Hạng Mục Đua Top Tuần, 6 Bậc Hạng Mùa Giải,
 * 5 Rương Mốc Điểm Tuần và Bộ Thể Lệ & Thủ Tục Thi Đấu chính thức.
 */

export type TournamentCategoryId =
  | 'weekly_points'
  | 'biggest_fish'
  | 'mutation_mythic'
  | 'mastery_collector'
  | 'combo_boss';

export interface TournamentCategoryDef {
  id: TournamentCategoryId;
  name: string;
  shortName: string;
  icon: string;
  accent: string;
  unit: string;
  formulaShort: string;
  formulaDetail: string;
  desc: string;
  stageEyebrow: string;
  tip: string;
}

export const TOURNAMENT_REGISTRATION_BONUS = 0.15;
export const TOURNAMENT_REGISTRATION_STARTER = {
  baitId: 'bait_shrimp',
  baitQty: 5,
  chumBuckets: 1,
  welcomePoints: 100,
} as const;

export const TOURNAMENT_DAILY_CHECKIN_REWARD = {
  points: 120,
  gold: 300,
  shells: 2,
} as const;

export const TOURNAMENT_CATEGORIES: TournamentCategoryDef[] = [
  {
    id: 'weekly_points',
    name: 'Tổng Điểm Tuần',
    shortName: 'Điểm Tuần',
    icon: '👑',
    accent: '#fbbf24',
    unit: 'đ',
    formulaShort: 'Giá trị × Cỡ × Đột Biến × Hoàn Hảo (+15% Ghi Danh)',
    formulaDetail:
      'Điểm = Giá trị cá × Hệ số cỡ × (0.5 + %kích cỡ) × Thần Ngư (×10) × Đột Biến × Giật Hoàn Hảo (×1.2) × (+15% nếu đã Ghi Danh tuần).',
    desc: 'Bảng vàng danh giá nhất tuần — quyết định Bậc Hạng Mùa Giải, 5 Rương Mốc Tuần, Top 1–30 và Danh Hiệu Top 1–5 Ngư Vương.',
    stageEyebrow: '🏛️ ĐẠI SẢNH VINH QUANG · TỔNG ĐIỂM TUẦN',
    tip: 'Ghi danh miễn phí (+15% điểm), Điểm Danh hằng ngày (+120đ) và ưu tiên câu cá quý khi Sốt Đàn Cá Vàng!',
  },
  {
    id: 'biggest_fish',
    name: 'Tranh Cúp Cự Ngư',
    shortName: 'Cự Ngư cm',
    icon: '🐋',
    accent: '#38bdf8',
    unit: 'cm',
    formulaShort: 'Xếp hạng theo chiều dài con cá lớn nhất (cm)',
    formulaDetail:
      'Ghi nhận con cá dài nhất (cm) bạn từng khuất phục trên toàn 6 Thế Giới. Chiều dài càng khủng, vị thế trên bục càng cao!',
    desc: 'Cuộc đọ sức của những tay săn thủy quái biển sâu — nơi một cú kéo Khổng Lồ có thể định đoạt ngôi vương.',
    stageEyebrow: '🐋 TRANH CÚP CỰ NGƯ · KỶ LỤC CHIỀU DÀI (CM)',
    tip: 'Dùng Cần câu có chỉ số Cỡ Cá cao, Phù Phép Khổng Lồ và chọn Tầng Đáy Sâu tại Vực Thẳm hoặc Biển Sâu!',
  },
  {
    id: 'mutation_mythic',
    name: 'Thợ Săn Đột Biến & Thần Ngư',
    shortName: 'Đột Biến',
    icon: '✨',
    accent: '#c084fc',
    unit: 'đ',
    formulaShort: 'Thần Thoại 600đ · Đột Biến 250đ · Vương Miện Vàng 200đ · Huyền Thoại 180đ',
    formulaDetail:
      'Điểm Săn Quý tổng hợp từ Kho Cá, Thủy Cung & Album Kỷ Niệm (không mất điểm khi bán cá): Thần Thoại ×600đ + Cá Đột Biến ×250đ + Vương Miện Vàng ×200đ + Huyền Thoại ×180đ.',
    desc: 'Vinh danh các thợ săn kỳ ngư sở hữu nhiều cá Thần Thoại, Đột Biến Nhật Thực / Tinh Vân và Vương Miện Vàng nhất.',
    stageEyebrow: '✨ THỢ SĂN ĐỘT BIẾN & THẦN NGƯ',
    tip: 'Săn tại Đảo Ảo Ảnh Hoàng Hôn, Đầm Sao Băng hoặc kích hoạt Vật Tổ Đột Biến kết hợp Điểm Sủi Bọt!',
  },
  {
    id: 'mastery_collector',
    name: 'Bách Khoa & Tinh Thông',
    shortName: 'Bách Khoa',
    icon: '📖',
    accent: '#2dd4bf',
    unit: 'đ',
    formulaShort: 'Loài ×30đ + Sao ★ ×25đ + Chai Thư ×50đ + Vương Miện ×60đ',
    formulaDetail:
      'Điểm Sưu Tập = Số loài cá đã mở ×30đ + Tổng Sao Tinh Thông (★/★★/★★★) ×25đ + Chai Thư Đại Dương ×50đ + Tổng Vương Miện Vàng/Tí Hon ×60đ.',
    desc: 'Bảng vàng dành cho nhà thám hiểm Bách Khoa Toàn Thư — chinh phục trọn vẹn 6 thế giới và nâng sao Tinh Thông.',
    stageEyebrow: '📖 BÁCH KHOA & TINH THÔNG 6 THẾ GIỚI',
    tip: 'Khám phá đủ 22 Vùng Câu, câu lặp loài lên 5 con (★★) / 15 con (★★★) và chú ý vớt Chai Thư ở Tầng Mặt!',
  },
  {
    id: 'combo_boss',
    name: 'Cao Thủ Combo & Thủy Quái',
    shortName: 'Combo & Boss',
    icon: '🔥',
    accent: '#fb7185',
    unit: 'đ',
    formulaShort: 'Combo kỷ lục ×40đ + Hạ Thủy Quái ×350đ + Trục Vớt ×120đ + Đơn Hàng ×30đ',
    formulaDetail:
      'Điểm Chiến Tích = Chuỗi Combo kỷ lục ×40đ + Số lần Hạ Thủy Quái ×350đ + Trục Vớt Tàu Đắm ×120đ + Hoàn thành Đơn Hàng cá ×30đ.',
    desc: 'Đấu trường kỹ năng thuần túy: giữ chuỗi giật chuẩn không đứt đoạn, săn Boss Thủy Quái và trục vớt kho báu đại dương.',
    stageEyebrow: '🔥 CAO THỦ COMBO & SĂN THỦY QUÁI',
    tip: 'Duy trì chuỗi Combo câu cá liên tiếp, tích Lệnh Thủy Quái để săn Boss và giao Đơn Hàng dân làng mỗi ngày!',
  },
];

export const TOURNAMENT_CATEGORY_BY_ID: Record<TournamentCategoryId, TournamentCategoryDef> =
  Object.fromEntries(TOURNAMENT_CATEGORIES.map((c) => [c.id, c])) as Record<
    TournamentCategoryId,
    TournamentCategoryDef
  >;

// ============================================================================
// 6 BẬC HẠNG MÙA GIẢI (RANKED SEASONAL LEAGUES)
// ============================================================================

export interface RankedLeagueDef {
  id: 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'legend';
  name: string;
  shortName: string;
  emblem: string;
  minPoints: number;
  color: string;
  glow: string;
  perk: string;
}

export const RANKED_LEAGUES: RankedLeagueDef[] = [
  {
    id: 'bronze',
    name: 'Tập Sự Đồng',
    shortName: 'Đồng',
    emblem: '🥉',
    minPoints: 0,
    color: '#fb923c',
    glow: 'rgba(251, 146, 60, 0.36)',
    perk: 'Mở quyền tham chiến đủ 5 Bảng Đua Top Tuần & 5 Rương Mốc Tự Nhận.',
  },
  {
    id: 'silver',
    name: 'Cao Thủ Bạc',
    shortName: 'Bạc',
    emblem: '🥈',
    minPoints: 600,
    color: '#e2e8f0',
    glow: 'rgba(226, 232, 240, 0.42)',
    perk: 'Huy hiệu Bạc Ánh Kim trên BXH · Bước đệm chạm mốc Top 30 nhận thưởng tuần.',
  },
  {
    id: 'gold',
    name: 'Tinh Anh Vàng',
    shortName: 'Vàng',
    emblem: '🥇',
    minPoints: 2000,
    color: '#fde047',
    glow: 'rgba(253, 224, 71, 0.48)',
    perk: 'Hào quang Tinh Anh Hoàng Kim · Ứng viên sáng giá của Top 10 Cao Thủ.',
  },
  {
    id: 'platinum',
    name: 'Bạch Kim Đại Dương',
    shortName: 'Bạch Kim',
    emblem: '💠',
    minPoints: 5500,
    color: '#22d3ee',
    glow: 'rgba(34, 211, 238, 0.5)',
    perk: 'Khung Bạch Kim Đại Dương · Ghi danh nhóm Đại Cao Thủ liên vùng.',
  },
  {
    id: 'diamond',
    name: 'Kim Cương Ngư Phủ',
    shortName: 'Kim Cương',
    emblem: '💎',
    minPoints: 14000,
    color: '#a78bfa',
    glow: 'rgba(167, 139, 250, 0.54)',
    perk: 'Hào quang Kim Cương Vũ Trụ · Sẵn sàng tranh ngôi Á Quân & Quán Quân Top 3.',
  },
  {
    id: 'legend',
    name: 'Truyền Kỳ Ngư Vương',
    shortName: 'Truyền Kỳ',
    emblem: '👑',
    minPoints: 32000,
    color: '#f472b6',
    glow: 'rgba(244, 114, 182, 0.58)',
    perk: 'Đỉnh cao Truyền Kỳ Hoàng Gia · Uy danh tuyệt đối tại Đại Sảnh Ngư Vương.',
  },
];

// ============================================================================
// 5 RƯƠNG MỐC ĐIỂM TUẦN TỰ NHẬN (WEEKLY POINT MILESTONE CHESTS)
// ============================================================================

export interface WeeklyTournamentTierDef {
  id: 'wk_t1' | 'wk_t2' | 'wk_t3' | 'wk_t4' | 'wk_t5';
  name: string;
  icon: string;
  points: number;
  gold: number;
  shells: number;
  gems: number;
  chumBuckets?: number;
  enchantRelics?: number;
  bossTokens?: number;
  cosmicRelics?: number;
  chips: { label: string; tone: 'gold' | 'shell' | 'gem' | 'rare' | 'mythic' }[];
  tone: 'bronze' | 'silver' | 'gold' | 'platinum' | 'mythic';
}

export const WEEKLY_TOURNAMENT_TIERS: WeeklyTournamentTierDef[] = [
  {
    id: 'wk_t1',
    name: 'Rương Khởi Hành',
    icon: '🧰',
    points: 300,
    gold: 1500,
    shells: 4,
    gems: 15,
    chips: [
      { label: '🪙 1.500', tone: 'gold' },
      { label: '🐚 4', tone: 'shell' },
      { label: '💎 15', tone: 'gem' },
    ],
    tone: 'bronze',
  },
  {
    id: 'wk_t2',
    name: 'Rương Cao Thủ',
    icon: '🎁',
    points: 1200,
    gold: 4000,
    shells: 8,
    gems: 35,
    chumBuckets: 1,
    chips: [
      { label: '🪙 4.000', tone: 'gold' },
      { label: '🐚 8', tone: 'shell' },
      { label: '💎 35', tone: 'gem' },
      { label: '🫧 +1 Xô Thính', tone: 'rare' },
    ],
    tone: 'silver',
  },
  {
    id: 'wk_t3',
    name: 'Rương Tinh Anh',
    icon: '🏅',
    points: 3500,
    gold: 9000,
    shells: 14,
    gems: 65,
    enchantRelics: 1,
    chips: [
      { label: '🪙 9.000', tone: 'gold' },
      { label: '🐚 14', tone: 'shell' },
      { label: '💎 65', tone: 'gem' },
      { label: '🔮 +1 Cổ Vật', tone: 'rare' },
    ],
    tone: 'gold',
  },
  {
    id: 'wk_t4',
    name: 'Rương Bạch Kim',
    icon: '💎',
    points: 9000,
    gold: 18000,
    shells: 24,
    gems: 120,
    bossTokens: 1,
    chips: [
      { label: '🪙 18.000', tone: 'gold' },
      { label: '🐚 24', tone: 'shell' },
      { label: '💎 120', tone: 'gem' },
      { label: '🗿 +1 Lệnh Thủy Quái', tone: 'rare' },
    ],
    tone: 'platinum',
  },
  {
    id: 'wk_t5',
    name: 'Rương Ngư Vương',
    icon: '👑',
    points: 22000,
    gold: 40000,
    shells: 45,
    gems: 260,
    cosmicRelics: 1,
    chips: [
      { label: '🪙 40.000', tone: 'gold' },
      { label: '🐚 45', tone: 'shell' },
      { label: '💎 260', tone: 'gem' },
      { label: '🌌 +1 Cổ Vật Vũ Trụ', tone: 'mythic' },
    ],
    tone: 'mythic',
  },
];

// ============================================================================
// THỦ TỤC 4 BƯỚC & THỂ LỆ CHÍNH THỨC ĐẠI HỘI NGƯ VƯƠNG
// ============================================================================

export interface TournamentProcedureStep {
  step: number;
  icon: string;
  title: string;
  desc: string;
  highlight: string;
}

export const TOURNAMENT_PROCEDURE_STEPS: TournamentProcedureStep[] = [
  {
    step: 1,
    icon: '🎟️',
    title: 'Ghi Danh Miễn Phí',
    desc: 'Xác nhận Lệnh Bài Tham Chiến mỗi tuần hoàn toàn miễn phí.',
    highlight: '+5 Mồi Tôm · +1 Xô Thính · +15% Điểm Tuần',
  },
  {
    step: 2,
    icon: '🎣',
    title: 'Chọn Cúp & Thả Câu',
    desc: 'Mọi con cá đều đồng thời tính điểm cho 5 Bảng Tuần & 2 Giải Nước Rút.',
    highlight: '5 Bảng Tuần · Giải 15p · Giải Theo Giờ',
  },
  {
    step: 3,
    icon: '🎁',
    title: 'Điểm Danh & Mở Rương',
    desc: 'Điểm danh mỗi ngày lấy +120đ và tự mở 5 Rương Mốc Điểm Tuần ngay khi đạt.',
    highlight: 'Lên tới 72.500🪙 · 95🐚 · 495💎 · Cổ Vật',
  },
  {
    step: 4,
    icon: '👑',
    title: 'Chốt Bảng Thứ 2',
    desc: '00:00 Thứ Hai tự động tổng kết, phát kho báu Top 1–30 và luân chuyển Danh Hiệu.',
    highlight: 'Cần Kim Cương SSR · Cánh Phượng Hoàng',
  },
];

export interface TournamentRuleSection {
  id: string;
  icon: string;
  badge: string;
  title: string;
  accent: string;
  bullets: string[];
}

export const TOURNAMENT_RULES: TournamentRuleSection[] = [
  {
    id: 'registration',
    icon: '🎟️',
    badge: 'BƯỚC 1 · MIỄN PHÍ',
    title: 'Thủ Tục Ghi Danh Mùa Giải Tuần',
    accent: '#fbbf24',
    bullets: [
      'Mỗi tuần mới (từ 00:00 Thứ Hai), cần thủ bấm "Ghi Danh Ngay" hoàn toàn miễn phí 1 lần/tuần.',
      'Nhận ngay Gói Khởi Động gồm +5 🦐 Mồi Tôm Bạc, +1 🫧 Xô Thính Dụ Cá và +100 điểm Khởi Động.',
      'Kích hoạt đặc quyền Lệnh Bài Tham Chiến: nhận thêm +15% Điểm Đua Top Tuần trong suốt mùa giải đó.',
      'Mở khóa quyền Điểm Danh Thi Đấu Hằng Ngày để tích điểm đều đặn mỗi ngày.',
    ],
  },
  {
    id: 'daily_checkin',
    icon: '⚡',
    badge: 'BƯỚC 2 · MỖI NGÀY',
    title: 'Điểm Danh Thi Đấu Hằng Ngày',
    accent: '#38bdf8',
    bullets: [
      'Áp dụng cho tất cả cần thủ đã hoàn tất Ghi Danh mùa giải tuần hiện tại.',
      'Mỗi ngày (reset 00:00), bấm 1 chạm "Điểm Danh Hôm Nay" để nhận ngay +120đ Đua Top, +300 🪙 Vàng và +2 🐚 Sò Biển.',
      'Điểm danh đủ 7 ngày/tuần mang về +840đ thưởng thẳng — giúp mở sớm Rương Khởi Hành & Rương Cao Thủ!',
      'Mọi lượt điểm danh và mở rương đều tự động lưu máy & đồng bộ lên mây an toàn.',
    ],
  },
  {
    id: 'scoring',
    icon: '📊',
    badge: 'MINH BẠCH · 5 HẠNG MỤC',
    title: 'Công Thức Tính Điểm & Hệ Số Nhân',
    accent: '#c084fc',
    bullets: [
      '👑 Tổng Điểm Tuần: Giá trị cá × Hệ số cỡ × Đột Biến × Hoàn Hảo (×1.2) × Thần Ngư (×10) × (+15% Ghi Danh).',
      '🐋 Cúp Cự Ngư: Xếp hạng trực tiếp theo chiều dài (cm) con cá lớn nhất từng câu được.',
      '✨ Đột Biến & Thần Ngư: Thần Thoại 600đ · Đột Biến 250đ · Vương Miện Vàng 200đ · Huyền Thoại 180đ.',
      '📖 Bách Khoa & 🔥 Combo/Boss: Tính rõ từng Loài (×30đ), Sao ★ (×25đ), Chai Thư (×50đ), Vương Miện (×60đ), Combo (×40đ), Hạ Boss (×350đ), Trục Vớt (×120đ), Đơn Hàng (×30đ).',
    ],
  },
  {
    id: 'schedule_rewards',
    icon: '⏰',
    badge: 'LỊCH CHỐT BẢNG & QUÀ',
    title: 'Lịch Chốt Bảng & Quy Chế Trao Thưởng',
    accent: '#2dd4bf',
    bullets: [
      'Bảng Tuần chốt tự động lúc 00:00 Thứ Hai hàng tuần: phát quà Top 1, Top 2–3, Top 4–10 và Top 11–30 ngay khi vào game.',
      'Giải Nước Rút 15 Phút diễn ra liên tục 24/7, luân phiên 4 Cúp (Cá Lớn · San Hô · Hoa Đăng · Huyền Thoại) với 4 mốc quà nhận tức thì.',
      'Giải Đấu Theo Giờ mở vào phút :00–:45 mỗi giờ (nghỉ tổng kết :45–:00) với 3 Rương Đồng/Bạc/Vàng & tặng thêm +1 Cổ Vật Phù Phép ở Rương Vàng.',
      'Cơ chế Danh Hiệu Top 1–5 Ngư Vương tự động trao hào quang ngay khi bạn bứt phá vượt hạng trong tuần!',
    ],
  },
];
