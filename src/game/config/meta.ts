import type { DailyQuestDef, Reward, WeeklyQuestDef } from '../types';

export const DAILY_COUNT = 6;
export const QUEST_GOLD = 350;

/** Nhóm nhiệm vụ ngày (6 nhóm đa dạng, mỗi ngày bốc 1 nhiệm vụ từ mỗi nhóm → luôn đủ 6 nhiệm vụ khác nhau!) */
export const DAILY_GROUPS: DailyQuestDef[][] = [
  // Nhóm 1: Câu cá khởi động
  [
    {
      id: 'fish3',
      text: 'Câu 6 con cá bất kỳ',
      hint: 'Thả cần ở bất kỳ hồ câu nào trên 6 thế giới',
      category: 'fishing',
      icon: '🎣',
      event: 'fish',
      target: 6,
      points: 20,
      reward: { gold: 260, rodMaterials: { mat_wax: 2 } },
    },
    {
      id: 'fish5',
      text: 'Câu 10 con cá bất kỳ',
      hint: 'Khởi động ngày mới với 10 lượt câu thành công',
      category: 'fishing',
      icon: '🎣',
      event: 'fish',
      target: 10,
      points: 20,
      reward: { gold: 340, rodMaterials: { fuel_resin: 2 } },
    },
  ],
  // Nhóm 2: Săn cá nâng cao / Cá Hiếm
  [
    {
      id: 'fish10',
      text: 'Câu 18 con cá trong ngày',
      hint: 'Tích lũy sản lượng câu hôm nay',
      category: 'fishing',
      icon: '🐟',
      event: 'fish',
      target: 18,
      points: 20,
      reward: { gold: 480, rodMaterials: { mat_carbon_fiber: 1 } },
    },
    {
      id: 'rare2',
      text: 'Câu 4 con cá Hiếm (Rare+) trở lên',
      hint: 'Dùng mồi tốt hoặc câu tại vùng nước sâu / Sốt Cá',
      category: 'fishing',
      icon: '✨',
      event: 'rare_fish',
      target: 4,
      points: 20,
      reward: { gold: 460, rodMaterials: { mat_carbon_fiber: 2 } },
    },
  ],
  // Nhóm 3: Kỹ năng giật chuẩn
  [
    {
      id: 'perfect2',
      text: 'Giật Hoàn Hảo 4 lần',
      hint: 'Canh chuẩn vùng vàng khi cá cắn phao',
      category: 'skill',
      icon: '🎯',
      event: 'perfect',
      target: 4,
      points: 20,
      reward: { gems: 5, rodMaterials: { fuel_gear_oil: 2 } },
    },
    {
      id: 'perfect4',
      text: 'Giật Hoàn Hảo 7 lần',
      hint: 'Giật chuẩn liên tiếp để tăng tỉ lệ cá quý',
      category: 'skill',
      icon: '🎯',
      event: 'perfect',
      target: 7,
      points: 20,
      reward: { gems: 8, rodMaterials: { mat_titanium_ring: 1 } },
    },
  ],
  // Nhóm 4: Bán cá kiếm vàng
  [
    {
      id: 'sell500',
      text: 'Bán cá thu về 1.200 vàng',
      hint: 'Mở Kho Cá [B] và bán các con cá chưa khóa',
      category: 'economy',
      icon: '💰',
      event: 'sell',
      target: 1200,
      points: 20,
      reward: { gold: 320, items: { bait_shrimp: 4 } },
    },
    {
      id: 'sell1800',
      text: 'Bán cá thu về 3.500 vàng',
      hint: 'Bán cá trong khung Triều Vàng +18% để lời hơn',
      category: 'economy',
      icon: '💰',
      event: 'sell',
      target: 3500,
      points: 20,
      reward: { shells: 2, rodMaterials: { fuel_abyss_oil: 1 } },
    },
  ],
  // Nhóm 5: Cải tiến cần hoặc Đơn hàng / Nấu ăn
  [
    {
      id: 'upgrade1',
      text: 'Cải tiến hoặc bảo dưỡng cần 1 lần',
      hint: 'Ghé Tiệm Câu Ông Năm → tab Cải Tiến / Sửa Cần',
      category: 'upgrade',
      icon: '⚒️',
      event: 'upgrade',
      target: 1,
      points: 20,
      reward: { gold: 400, rodMaterials: { mat_repair_kit: 1 } },
    },
    {
      id: 'order1',
      text: 'Giao 2 Đơn Hàng cá hoặc nấu 2 món',
      hint: 'Mở Quán Sushi [J] hoặc thu hoạch Lồng Cua',
      category: 'upgrade',
      icon: '🍣',
      event: 'order',
      target: 2,
      points: 20,
      reward: { gold: 450, chumBuckets: 1, rodMaterials: { mat_wax: 2 } },
    },
  ],
  // Nhóm 6: Hoạt động Sự Kiện
  [
    {
      id: 'event1',
      text: 'Tham gia 2 lượt hoạt động Sự Kiện',
      hint: 'Săn Thủy Quái, Đấu 1v1, Rương ven bờ, Quay hoặc Lật Thẻ',
      category: 'event',
      icon: '🎉',
      event: 'event_play',
      target: 2,
      points: 20,
      reward: { gems: 5, eventTokens: 10 },
    },
    {
      id: 'event2',
      text: 'Tham gia 4 lượt hoạt động Sự Kiện',
      hint: 'Mở Trung Tâm Sự Kiện [K] và chơi bất kỳ mục nào',
      category: 'event',
      icon: '🎉',
      event: 'event_play',
      target: 4,
      points: 20,
      reward: { gems: 8, eventTokens: 15, salvageParts: 1 },
    },
  ],
];

export const DAILY_POOL: DailyQuestDef[] = DAILY_GROUPS.flat();

// Giữ tương thích với save cũ nếu còn lưu id nhiệm vụ cũ
const LEGACY_DAILY: DailyQuestDef[] = [
  { id: 'fish8', text: 'Câu 8 con cá trong ngày', hint: 'Thả câu tại bất kỳ hồ câu nào', category: 'fishing', icon: '🎣', event: 'fish', target: 8, points: 20, reward: { gold: 400, rodMaterials: { mat_carbon_fiber: 1 } } },
  { id: 'sell300', text: 'Bán cá thu về 300 vàng', hint: 'Mở Kho Cá [B] và bán cá', category: 'economy', icon: '💰', event: 'sell', target: 300, points: 20, reward: { gold: 250, items: { bait_shrimp: 3 } } },
  { id: 'sell1500', text: 'Bán cá thu về 1.500 vàng', hint: 'Mở Kho Cá [B] và bán cá', category: 'economy', icon: '💰', event: 'sell', target: 1500, points: 20, reward: { gold: 450, rodMaterials: { fuel_gear_oil: 2 } } },
  { id: 'harvest10', text: 'Câu 3 con cá', category: 'fishing', icon: '🎣', event: 'fish', target: 3, points: 20, reward: { gold: 250, rodMaterials: { mat_wax: 2 } } },
  { id: 'harvest30', text: 'Câu 5 con cá', category: 'fishing', icon: '🎣', event: 'fish', target: 5, points: 20, reward: { gold: 300, rodMaterials: { mat_wax: 2 } } },
  { id: 'plant12', text: 'Câu 4 con cá', category: 'fishing', icon: '🎣', event: 'fish', target: 4, points: 20, reward: { gold: 280, rodMaterials: { fuel_resin: 2 } } },
  { id: 'cook2', text: 'Câu 2 con cá', category: 'fishing', icon: '🎣', event: 'fish', target: 2, points: 20, reward: { gold: 220, rodMaterials: { mat_wax: 1 } } },
  { id: 'mission3', text: 'Câu 3 con cá', category: 'fishing', icon: '🎣', event: 'fish', target: 3, points: 20, reward: { gold: 250, rodMaterials: { mat_wax: 2 } } },
  { id: 'mission6', text: 'Câu 6 con cá', category: 'fishing', icon: '🎣', event: 'fish', target: 6, points: 20, reward: { gold: 350, rodMaterials: { mat_carbon_fiber: 1 } } },
  { id: 'recruit1', text: 'Câu 2 con cá', category: 'fishing', icon: '🎣', event: 'fish', target: 2, points: 20, reward: { gold: 220, rodMaterials: { mat_wax: 1 } } },
  { id: 'kill15', text: 'Câu 5 con cá', category: 'fishing', icon: '🎣', event: 'fish', target: 5, points: 20, reward: { gold: 300, rodMaterials: { fuel_resin: 2 } } },
  { id: 'kill40', text: 'Câu 8 con cá', category: 'fishing', icon: '🎣', event: 'fish', target: 8, points: 20, reward: { gold: 400, rodMaterials: { mat_carbon_fiber: 1 } } },
  { id: 'upgrade2', text: 'Bán cá thu 500 vàng', category: 'economy', icon: '💰', event: 'sell', target: 500, points: 20, reward: { gold: 300, items: { bait_shrimp: 3 } } },
];

export const DAILY_BY_ID: Record<string, DailyQuestDef> = Object.fromEntries(
  [...LEGACY_DAILY, ...DAILY_POOL].map((q) => [q.id, q]),
);

/** 4 Rương Mốc Năng Động Hằng Ngày — gọn nhẹ, tập trung vật liệu nâng cấp & tài nguyên vừa phải */
export const CHESTS: { points: number; name: string; reward: Reward }[] = [
  {
    points: 20,
    name: 'Rương Khởi Động',
    reward: { gold: 500, rodMaterials: { mat_wax: 2, fuel_resin: 1 } },
  },
  {
    points: 40,
    name: 'Rương Thợ Rèn',
    reward: { gold: 900, gems: 6, rodMaterials: { mat_carbon_fiber: 2 } },
  },
  {
    points: 70,
    name: 'Rương Tinh Luyện',
    reward: { gold: 1500, gems: 12, rodMaterials: { mat_titanium_ring: 1 }, enchantRelics: 1 },
  },
  {
    points: 100,
    name: 'Đại Rương Ngày',
    reward: { gold: 2500, gems: 20, shells: 3, rodMaterials: { mat_protect_charm: 1 }, eventTokens: 15 },
  },
];

// ============================================================================
// 🗓️ NHIỆM VỤ TUẦN (6 NHIỆM VỤ ĐA DẠNG + 3 RƯƠNG TUẦN — LÀM MỚI MỖI THỨ HAI)
// ============================================================================

export const WEEKLY_POOL: WeeklyQuestDef[] = [
  {
    id: 'wk_fish_25',
    text: 'Câu 65 con cá trong tuần',
    hint: 'Tích lũy sản lượng cá câu được suốt tuần',
    category: 'fishing',
    icon: '🎣',
    event: 'fish',
    target: 65,
    reward: { gold: 2000, rodMaterials: { mat_carbon_fiber: 3 } },
  },
  {
    id: 'wk_rare_6',
    text: 'Câu 16 con cá phẩm Hiếm (Rare+) trở lên',
    hint: 'Ưu tiên câu ở vùng sâu hoặc khung giờ Sốt Cá Vàng',
    category: 'fishing',
    icon: '✨',
    event: 'rare_fish',
    target: 16,
    reward: { gems: 16, rodMaterials: { mat_titanium_ring: 2 } },
  },
  {
    id: 'wk_perfect_8',
    text: 'Giật Hoàn Hảo 20 lần',
    hint: 'Canh chuẩn vùng vàng khi cá cắn câu',
    category: 'skill',
    icon: '🎯',
    event: 'perfect',
    target: 20,
    reward: { gold: 1800, rodMaterials: { fuel_gear_oil: 2, mat_repair_kit: 1 } },
  },
  {
    id: 'wk_sell_6000',
    text: 'Bán cá thu về 18.000 vàng',
    hint: 'Bán cá trong Kho Cá [B] hoặc canh Triều Vàng +18%',
    category: 'economy',
    icon: '💰',
    event: 'sell',
    target: 18000,
    reward: { shells: 4, rodMaterials: { fuel_abyss_oil: 2 } },
  },
  {
    id: 'wk_upgrade_3',
    text: 'Cải tiến hoặc bảo dưỡng cần 5 lần',
    hint: 'Nâng cấp bậc cần hoặc sửa độ bền tại Tiệm Câu',
    category: 'upgrade',
    icon: '⚒️',
    event: 'upgrade',
    target: 5,
    reward: { gems: 18, rodMaterials: { mat_dragon_scale: 1, mat_protect_charm: 1 } },
  },
  {
    id: 'wk_event_5',
    text: 'Tham gia 12 lượt Sự Kiện bất kỳ',
    hint: 'Săn Thủy Quái, Đấu 1v1, Vòng Quay, Lật Thẻ hoặc Rương ven bờ',
    category: 'event',
    icon: '🎉',
    event: 'event_play',
    target: 12,
    reward: { gems: 20, eventTokens: 30, enchantRelics: 1 },
  },
];

export const WEEKLY_BY_ID: Record<string, WeeklyQuestDef> = Object.fromEntries(
  WEEKLY_POOL.map((q) => [q.id, q]),
);

export const WEEKLY_CHESTS: { doneReq: number; name: string; reward: Reward }[] = [
  {
    doneReq: 2,
    name: 'Rương Tuần I',
    reward: { gold: 2000, gems: 12, rodMaterials: { fuel_abyss_oil: 2 } },
  },
  {
    doneReq: 4,
    name: 'Rương Tuần II',
    reward: { gems: 25, shells: 5, rodMaterials: { mat_dragon_scale: 2 }, enchantRelics: 1 },
  },
  {
    doneReq: 6,
    name: 'Rương Tổng Kết Tuần',
    reward: { gems: 45, shells: 8, rodMaterials: { mat_star_crystal: 1 }, eventTokens: 35 },
  },
];

// ============================================================================
// 📅 ĐÓNG DẤU RA KHƠI 7 NGÀY — YÊU CẦU CÂU ĐỦ 5 CÁ/NGÀY · KHÔNG PHÁT TRANG BỊ FREE
// ============================================================================

export const LOGIN_REWARDS: Reward[] = [
  { gold: 200, items: { bait_shrimp: 3 } },
  { gold: 300, rodMaterials: { mat_wax: 2 } },
  { gold: 400, gems: 3, rodMaterials: { fuel_resin: 2 } },
  { gold: 500, gems: 4, rodMaterials: { mat_carbon_fiber: 2 } },
  { gold: 650, gems: 5, shells: 1, rodMaterials: { fuel_gear_oil: 2 } },
  { gold: 800, gems: 6, shells: 2, rodMaterials: { mat_repair_kit: 1 } },
  { gold: 1200, gems: 10, shells: 3, rodMaterials: { mat_titanium_ring: 1 } },
];

export const WEEK_REWARDS: { top: number; gems: number; gold: number; reward: Reward; badge: string }[] = [
  {
    top: 1,
    gems: 650,
    gold: 60000,
    badge: '👑 Quán Quân',
    reward: { gems: 650, gold: 60000, rod: 'rod_diamond', cosmetic: 'wings_phoenix', items: { bait_abyss: 4 } },
  },
  {
    top: 3,
    gems: 320,
    gold: 28000,
    badge: '🥈 Top 3',
    reward: { gems: 320, gold: 28000, reel: 'reel_dragon', items: { bait_abyss: 2 } },
  },
  {
    top: 10,
    gems: 140,
    gold: 12000,
    badge: '🥉 Top 10',
    reward: { gems: 140, gold: 12000, items: { bait_dragon_blood: 4 } },
  },
  {
    top: 30,
    gems: 50,
    gold: 4500,
    badge: '⭐ Top 30',
    reward: { gems: 50, gold: 4500, items: { bait_gold: 4 } },
  },
];

export const BOT_NAMES = [
  'LãoNgưÔngNăm', 'CầnThủSôngQuê', 'TrăngĐầmSen', 'SănThủyQuái', 'BếnThuyềnChiều', 'MèoCâuCá',
  'TiểuThưHoaSen', 'VuaCáKoi', 'NgưPhủĐôngHải', 'GióVịnhSanHô', 'SươngĐomĐóm', 'CầnTreHuyềnThoại',
  'SóngThácBăng', 'ChúSáuLáiĐò', 'CôGáiNónLá', 'PhaoĐỏLậpLòe', 'ThầnCâuBìnhMinh', 'VảyBạcLấpLánh',
  'KỳLânBiểnKhơi', 'LongNgưHuyềnBí', 'CáChépVượtVũMôn', 'SănCáHoàngHôn', 'LướiBạcMùaThu', 'TuyếtHồBăng',
];

/** 🎣 Mốc Cần Thủ Trong Ngày — thay thế Quà Online AFK: phải câu đủ số cá thực tế trong ngày! */
export const ONLINE_GIFTS: { min: number; catches: number; label: string; reward: Reward }[] = [
  { min: 10, catches: 10, label: 'Mốc 10 Cá Hôm Nay', reward: { gold: 220, items: { bait_shrimp: 2 } } },
  { min: 25, catches: 25, label: 'Mốc 25 Cá Hôm Nay', reward: { gold: 450, gems: 3, rodMaterials: { mat_wax: 1 } } },
  { min: 50, catches: 50, label: 'Mốc 50 Cá Hôm Nay', reward: { gold: 800, gems: 5, rodMaterials: { fuel_resin: 2 }, eventTokens: 5 } },
  { min: 100, catches: 100, label: 'Mốc 100 Cá Hôm Nay', reward: { gold: 1400, gems: 8, shells: 1, eventTokens: 10 } },
];

// ============================================================================
// 🎡 VÒNG QUAY MAY MẮN (THƯỜNG HẰNG NGÀY & VÒNG QUAY THẦN THOẠI SỰ KIỆN)
// ============================================================================

export const WHEEL_COST_GEMS = 10;
export const WHEEL_COST_TOKENS = 15;
export const WHEEL_MAX_SPINS = 6;

export interface ClassicWheelSlice {
  label: string;
  shortName: string;
  emoji: string;
  color: string;
  weight: number;
  goldX?: number;
  reward?: Reward;
  jackpot?: boolean;
}

export const WHEEL: ClassicWheelSlice[] = [
  { label: '🪙 Vàng Bội Thu', shortName: 'Vàng Bội Thu', emoji: '🪙', color: '#eab308', weight: 22, goldX: 7 },
  { label: '🕯️ Sáp + Nhựa', shortName: 'Sáp & Nhựa', emoji: '🕯️', color: '#22c55e', weight: 18, reward: { rodMaterials: { mat_wax: 2, fuel_resin: 2 } } },
  { label: '💎 15 KC', shortName: 'Kim Cương', emoji: '💎', color: '#0ea5e9', weight: 15, reward: { gems: 15 } },
  { label: '🧵 Carbon ×2', shortName: 'Sợi Carbon', emoji: '🧵', color: '#3b82f6', weight: 14, reward: { rodMaterials: { mat_carbon_fiber: 2 }, gold: 400 } },
  { label: '🦐 Tôm Bạc ×6', shortName: 'Mồi Tôm', emoji: '🦐', color: '#f97316', weight: 12, reward: { items: { bait_shrimp: 6 }, gold: 350 } },
  { label: '🔮 Cổ Vật ×1', shortName: 'Cổ Vật', emoji: '🔮', color: '#a855f7', weight: 9, reward: { enchantRelics: 1, eventTokens: 10 } },
  { label: '🛡️ Bùa Bảo Hộ', shortName: 'Bùa Bảo Hộ', emoji: '🛡️', color: '#14b8a6', weight: 6, reward: { rodMaterials: { mat_protect_charm: 1 }, gems: 12 } },
  {
    label: '👑 JACKPOT',
    shortName: 'Kho Báu Vàng',
    emoji: '👑',
    color: '#ec4899',
    weight: 4,
    jackpot: true,
    reward: { gems: 45, shells: 6, rodMaterials: { mat_titanium_ring: 2 }, eventTokens: 25 },
  },
];

/** 💎 VÒNG QUAY KHO BÁU — Thuần ngẫu nhiên không bảo hiểm: Cần Hiếm [R/SR/SSR] tỉ lệ thấp theo độ VIP (1.77%, 0% UR/MYTHIC) */
export const MYTHIC_WHEEL_COST_GEMS = 45;
export const MYTHIC_WHEEL_COST_TOKENS = 60;

export const EVENT_RARE_ROD_POOL_R = ['rod_coral', 'rod_amber', 'rod_abyss_stone'] as const;
export const EVENT_RARE_ROD_POOL_SR = ['rod_crystal', 'rod_aurora', 'rod_amethyst', 'rod_topaz'] as const;
export const EVENT_RARE_ROD_POOL_SSR = ['rod_jade', 'rod_ruby'] as const;

export const MYTHIC_WHEEL_R_POOL = EVENT_RARE_ROD_POOL_R;
export const MYTHIC_WHEEL_SR_POOL = EVENT_RARE_ROD_POOL_SR;
export const MYTHIC_WHEEL_SSR_POOL = EVENT_RARE_ROD_POOL_SSR;
/** Giữ tên export cũ cho tương thích — chỉ chứa Cần Hiếm (0% UR/MYTHIC) */
export const MYTHIC_WHEEL_ROD_POOL = EVENT_RARE_ROD_POOL_SSR;
export const MYTHIC_WHEEL_UR_POOL = EVENT_RARE_ROD_POOL_SR;

export interface MythicWheelSlice {
  id: string;
  label: string;
  shortName: string;
  emoji: string;
  rarity: 'R' | 'SR' | 'SSR' | 'UR' | 'MYTHIC';
  color: string;
  weight: number;
  reward?: Reward;
  rodPool?: readonly string[];
  jackpot?: boolean;
}

export const MYTHIC_WHEEL: MythicWheelSlice[] = [
  {
    id: 'mw_carbon',
    label: 'Carbon ×2 · Dầu ×2',
    shortName: 'Vật Liệu R',
    emoji: '🧵',
    rarity: 'R',
    color: '#38bdf8',
    weight: 29.23,
    reward: { rodMaterials: { mat_carbon_fiber: 2, fuel_gear_oil: 2 } },
  },
  {
    id: 'mw_shells',
    label: '🐚 4 Sò · 900🪙',
    shortName: 'Sò & Vàng',
    emoji: '🐚',
    rarity: 'R',
    color: '#0ea5e9',
    weight: 23.0,
    reward: { shells: 4, gold: 900 },
  },
  {
    id: 'mw_bait',
    label: '🦐 Tôm ×5 · Mực ×2',
    shortName: 'Mồi Biển',
    emoji: '🦐',
    rarity: 'R',
    color: '#14b8a6',
    weight: 18.0,
    reward: { items: { bait_shrimp: 5, bait_squid: 2 }, gold: 350 },
  },
  {
    id: 'mw_titan',
    label: 'Khoen Titan ×1',
    shortName: 'Khoen Titan',
    emoji: '💍',
    rarity: 'SR',
    color: '#8b5cf6',
    weight: 16.0,
    reward: { rodMaterials: { mat_titanium_ring: 1, fuel_abyss_oil: 1 } },
  },
  {
    id: 'mw_relic',
    label: '🔮 Cổ Vật · 🛡️ Bùa',
    shortName: 'Cổ Vật & Bùa',
    emoji: '🔮',
    rarity: 'SR',
    color: '#a855f7',
    weight: 12.0,
    reward: { enchantRelics: 1, rodMaterials: { mat_protect_charm: 1 }, gems: 8 },
  },
  {
    id: 'mw_r_rod',
    label: '🎣 Cần Hiếm [R]',
    shortName: 'Cần R (1.2%)',
    emoji: '🎣',
    rarity: 'R',
    color: '#2563eb',
    weight: 1.2,
    rodPool: EVENT_RARE_ROD_POOL_R,
  },
  {
    id: 'mw_sr_rod',
    label: '✨ Cần Siêu Hiếm [SR]',
    shortName: 'Cần SR (0.45%)',
    emoji: '✨',
    rarity: 'SR',
    color: '#c026d3',
    weight: 0.45,
    rodPool: EVENT_RARE_ROD_POOL_SR,
  },
  {
    id: 'mw_ssr_rod',
    label: '🏆 CẦN CỰC HIẾM [SSR]',
    shortName: 'Cần SSR (0.12%)',
    emoji: '🏆',
    rarity: 'SSR',
    color: '#f59e0b',
    weight: 0.12,
    rodPool: EVENT_RARE_ROD_POOL_SSR,
    jackpot: true,
  },
];

// ============================================================================
// 🃏 SỰ KIỆN LẬT THẺ BÁU VẬT 3×3 (THUẦN NGẪU NHIÊN: ~1.33%–1.67%/LÁ, KHÔNG BẢO HIỂM)
// ============================================================================

export const CARD_FLIP_CLASSIC_TOKENS = 22;
export const CARD_FLIP_CLASSIC_GEMS = 18;
export const CARD_FLIP_MYTHIC_TOKENS = 55;
export const CARD_FLIP_MYTHIC_GEMS = 45;
export const CARD_FLIP_SHUFFLE_GOLD = { classic: 1500, mythic: 4500 } as const;

/** Xác suất nổ Cần khi mở trúng Lá Đại Thưởng (1/9 bàn): Bàn Thường 12% [R]; Bàn Hiếm 12.3% [SR] + 2.7% [SSR] */
export const CARD_FLIP_CLASSIC_ROD_CHANCE = 0.12;
export const CARD_FLIP_RARE_SSR_CHANCE = 0.027;
export const CARD_FLIP_RARE_SR_CHANCE = 0.123;

export const CARD_FLIP_CLASSIC_GRAND_RODS = EVENT_RARE_ROD_POOL_R;
export const CARD_FLIP_SR_ROD_POOL = EVENT_RARE_ROD_POOL_SR;
export const CARD_FLIP_SSR_ROD_POOL = EVENT_RARE_ROD_POOL_SSR;
/** Giữ tên export cũ cho tương thích — chỉ chứa Cần Hiếm (0% UR/MYTHIC) */
export const CARD_FLIP_MYTHIC_ROD_POOL = EVENT_RARE_ROD_POOL_SSR;
export const CARD_FLIP_UR_ROD_POOL = EVENT_RARE_ROD_POOL_SR;

export interface EventRodRateEntry {
  rarity: 'R' | 'SR' | 'SSR';
  label: string;
  chancePct: number;
  pool: readonly string[];
}

/** Bảng tỉ lệ rơi Cần minh bạch của Vòng Quay Kho Báu (thuần ngẫu nhiên, tổng 1.77%, 0% UR/MYTHIC) */
export const EVENT_WHEEL_ROD_RATES: {
  totalRodPct: number;
  tiers: EventRodRateEntry[];
} = {
  totalRodPct: 1.77,
  tiers: [
    { rarity: 'R', label: 'Cần Hiếm [R]', chancePct: 1.2, pool: EVENT_RARE_ROD_POOL_R },
    { rarity: 'SR', label: 'Cần Siêu Hiếm [SR]', chancePct: 0.45, pool: EVENT_RARE_ROD_POOL_SR },
    { rarity: 'SSR', label: 'Cần Cực Hiếm [SSR]', chancePct: 0.12, pool: EVENT_RARE_ROD_POOL_SSR },
  ],
};

/** Bảng tỉ lệ rơi Cần minh bạch của Lật Thẻ 3×3 (thuần ngẫu nhiên ~1.33%–1.67%/lá, 0% UR/MYTHIC) */
export const CARD_FLIP_ROD_RATES: Record<
  'classic' | 'mythic',
  {
    boardTitle: string;
    grandSlotPct: number;
    totalRodPct: number;
    grandChestPct: number;
    grandChestSummary: string;
    tiers: EventRodRateEntry[];
  }
> = {
  classic: {
    boardTitle: 'Bàn Kho Báu Thường',
    grandSlotPct: 11.11,
    totalRodPct: 1.33,
    grandChestPct: 88,
    grandChestSummary: '20💎 · 3🐚 · Khoen Titan ×1 · Mồi Tôm ×4',
    tiers: [
      { rarity: 'R', label: 'Cần Hiếm [R]', chancePct: 1.33, pool: EVENT_RARE_ROD_POOL_R },
    ],
  },
  mythic: {
    boardTitle: 'Bàn Kho Báu Hiếm',
    grandSlotPct: 11.11,
    totalRodPct: 1.67,
    grandChestPct: 85,
    grandChestSummary: '1🔮 Cổ Vật · Vảy Long ×1 · Bùa ×1 · 30💎',
    tiers: [
      { rarity: 'SR', label: 'Cần Siêu Hiếm [SR]', chancePct: 1.37, pool: EVENT_RARE_ROD_POOL_SR },
      { rarity: 'SSR', label: 'Cần Cực Hiếm [SSR]', chancePct: 0.3, pool: EVENT_RARE_ROD_POOL_SSR },
    ],
  },
};

export interface CardFlipPrizeDef {
  id: string;
  label: string;
  emoji: string;
  rarity: 'N' | 'R' | 'SR' | 'SSR' | 'UR' | 'MYTHIC';
  reward: Reward;
}

export const CARD_FLIP_CLASSIC_FILLERS: CardFlipPrizeDef[] = [
  { id: 'cf_wax', label: 'Sáp Dưỡng ×3', emoji: '🕯️', rarity: 'N', reward: { rodMaterials: { mat_wax: 3 } } },
  { id: 'cf_resin', label: 'Nhựa Thông ×3', emoji: '🪵', rarity: 'N', reward: { rodMaterials: { fuel_resin: 3 } } },
  { id: 'cf_gold', label: '900 Vàng · 6💎', emoji: '🪙', rarity: 'N', reward: { gold: 900, gems: 6 } },
  { id: 'cf_carbon', label: 'Sợi Carbon ×2', emoji: '🧵', rarity: 'R', reward: { rodMaterials: { mat_carbon_fiber: 2 } } },
  { id: 'cf_repair', label: 'Bộ Sửa Cần ×1', emoji: '🧰', rarity: 'R', reward: { rodMaterials: { mat_repair_kit: 1 }, gold: 400 } },
  { id: 'cf_shells', label: 'Sò Biển ×3', emoji: '🐚', rarity: 'R', reward: { shells: 3 } },
  { id: 'cf_titan', label: 'Khoen Titan ×1', emoji: '💍', rarity: 'SR', reward: { rodMaterials: { mat_titanium_ring: 1 } } },
  { id: 'cf_relic', label: 'Cổ Vật ×1', emoji: '🔮', rarity: 'SR', reward: { enchantRelics: 1 } },
];

export const CARD_FLIP_MYTHIC_FILLERS: CardFlipPrizeDef[] = [
  { id: 'cfm_carbon', label: 'Carbon ×3 · Dầu ×1', emoji: '🧵', rarity: 'R', reward: { rodMaterials: { mat_carbon_fiber: 3, fuel_gear_oil: 1 } } },
  { id: 'cfm_shells', label: 'Sò Biển ×5', emoji: '🐚', rarity: 'R', reward: { shells: 5 } },
  { id: 'cfm_bait', label: 'Mồi Sứa ×3 · Mực ×2', emoji: '🪼', rarity: 'R', reward: { items: { bait_glow: 3, bait_squid: 2 } } },
  { id: 'cfm_gems', label: '18💎 · 1.500🪙', emoji: '💎', rarity: 'SR', reward: { gems: 18, gold: 1500 } },
  { id: 'cfm_titan', label: 'Khoen Titan ×2', emoji: '💍', rarity: 'SR', reward: { rodMaterials: { mat_titanium_ring: 2 } } },
  { id: 'cfm_fire', label: 'Hỏa Long Viêm ×2', emoji: '🔥', rarity: 'SR', reward: { rodMaterials: { fuel_dragon_fire: 2 } } },
  { id: 'cfm_charm', label: 'Bùa Bảo Hộ ×1', emoji: '🛡️', rarity: 'SSR', reward: { rodMaterials: { mat_protect_charm: 1 }, gems: 8 } },
  { id: 'cfm_scale', label: 'Vảy Giao Long ×1', emoji: '🐉', rarity: 'SSR', reward: { rodMaterials: { mat_dragon_scale: 1 }, enchantRelics: 1 } },
];

export const CARD_FLIP_MILESTONES: { flipsReq: number; label: string; reward: Reward }[] = [
  { flipsReq: 10, label: 'Mốc 10 Lá', reward: { gold: 1200, eventTokens: 15, rodMaterials: { mat_carbon_fiber: 2 } } },
  { flipsReq: 25, label: 'Mốc 25 Lá', reward: { gold: 2200, shells: 4, enchantRelics: 1, rodMaterials: { mat_titanium_ring: 2 } } },
  { flipsReq: 50, label: 'Mốc 50 Lá', reward: { gold: 3500, shells: 6, enchantRelics: 2, rodMaterials: { mat_dragon_scale: 1, mat_protect_charm: 1 } } },
];
