import type { DailyQuestDef, Reward } from '../types';

export const DAILY_COUNT = 4;
export const QUEST_GOLD = 600;

// Nhiệm vụ hằng ngày thuần Câu Cá
export const DAILY_POOL: DailyQuestDef[] = [
  { id: 'fish3', text: 'Câu được 3 con cá bất kỳ', event: 'fish', target: 3, points: 25 },
  { id: 'fish8', text: 'Câu được 8 con cá trong ngày', event: 'fish', target: 8, points: 25 },
  { id: 'sell300', text: 'Bán cá thu về 300 vàng', event: 'sell', target: 300, points: 25 },
  { id: 'sell1500', text: 'Bán cá thu về 1.500 vàng', event: 'sell', target: 1500, points: 25 },
];

// Giữ tương thích với save cũ nếu còn lưu id nhiệm vụ cũ
const LEGACY_DAILY: DailyQuestDef[] = [
  { id: 'harvest10', text: 'Câu được 3 con cá', event: 'fish', target: 3, points: 20 },
  { id: 'harvest30', text: 'Câu được 5 con cá', event: 'fish', target: 5, points: 20 },
  { id: 'plant12', text: 'Câu được 4 con cá', event: 'fish', target: 4, points: 20 },
  { id: 'cook2', text: 'Câu được 2 con cá', event: 'fish', target: 2, points: 20 },
  { id: 'mission3', text: 'Câu được 3 con cá', event: 'fish', target: 3, points: 20 },
  { id: 'mission6', text: 'Câu được 6 con cá', event: 'fish', target: 6, points: 20 },
  { id: 'recruit1', text: 'Câu được 2 con cá', event: 'fish', target: 2, points: 20 },
  { id: 'kill15', text: 'Câu được 5 con cá', event: 'fish', target: 5, points: 20 },
  { id: 'kill40', text: 'Câu được 8 con cá', event: 'fish', target: 8, points: 20 },
  { id: 'upgrade2', text: 'Bán cá thu 500 vàng', event: 'sell', target: 500, points: 20 },
];

export const DAILY_BY_ID: Record<string, DailyQuestDef> = Object.fromEntries(
  [...LEGACY_DAILY, ...DAILY_POOL].map((q) => [q.id, q]),
);

/** Rương Battle-Pass hoạt động câu cá hằng ngày (Giải thưởng giá trị cao!) */
export const CHESTS: { points: number; reward: Reward }[] = [
  { points: 25, reward: { gold: 1200, gems: 8, items: { bait_shrimp: 10 } } },
  { points: 50, reward: { gold: 2800, gems: 18, items: { bait_glow: 8 } } },
  { points: 75, reward: { gold: 5500, gems: 35, items: { bait_gold: 5 } } },
  { points: 100, reward: { gold: 12000, gems: 80, items: { bait_dragon_blood: 3, bait_abyss: 1 } } },
];

/** Điểm danh 7 ngày Hoàng Kim — Tặng thật Phao Hoa Sen, Guồng San Hô, Cần Hoàng Kim [SSR] & Cánh Anh Đào! */
export const LOGIN_REWARDS: Reward[] = [
  { gold: 2000, gems: 15, items: { bait_shrimp: 15 } },
  { gold: 3500, gems: 25, items: { bait_glow: 10 } },
  { gold: 3000, gems: 40, bobber: 'bobber_lotus' },
  { gold: 6500, gems: 55, items: { bait_gold: 6 } },
  { gold: 5000, gems: 70, reel: 'reel_coral', items: { bait_dragon_blood: 3 } },
  { gold: 14000, gems: 100, items: { bait_abyss: 3 } },
  { gold: 25000, gems: 250, rod: 'rod_gold', cosmetic: 'wings_sakura' },
];

export const WEEK_REWARDS: { top: number; gems: number; gold: number; reward: Reward; badge: string }[] = [
  {
    top: 1,
    gems: 1200,
    gold: 120000,
    badge: '👑 Quán Quân',
    reward: { gems: 1200, gold: 120000, rod: 'rod_diamond', cosmetic: 'wings_phoenix', items: { bait_abyss: 5 } },
  },
  {
    top: 3,
    gems: 600,
    gold: 55000,
    badge: '🥈 Top 3',
    reward: { gems: 600, gold: 55000, reel: 'reel_dragon', items: { bait_abyss: 3 } },
  },
  {
    top: 10,
    gems: 260,
    gold: 20000,
    badge: '🥉 Top 10',
    reward: { gems: 260, gold: 20000, items: { bait_dragon_blood: 6 } },
  },
  {
    top: 30,
    gems: 90,
    gold: 8000,
    badge: '⭐ Top 30',
    reward: { gems: 90, gold: 8000, items: { bait_gold: 6 } },
  },
];

export const BOT_NAMES = [
  'LãoNgưÔngNăm', 'CầnThủSôngQuê', 'TrăngĐầmSen', 'SănThủyQuái', 'BếnThuyềnChiều', 'MèoCâuCá',
  'TiểuThưHoaSen', 'VuaCáKoi', 'NgưPhủĐôngHải', 'GióVịnhSanHô', 'SươngĐomĐóm', 'CầnTreHuyềnThoại',
  'SóngThácBăng', 'ChúSáuLáiĐò', 'CôGáiNónLá', 'PhaoĐỏLậpLòe', 'ThầnCâuBìnhMinh', 'VảyBạcLấpLánh',
  'KỳLânBiểnKhơi', 'LongNgưHuyềnBí', 'CáChépVượtVũMôn', 'SănCáHoàngHôn', 'LướiBạcMùaThu', 'TuyếtHồBăng',
];

/** Quà online theo thời gian thả câu trong ngày — giá trị cao, tặng cả Mồi Huyết Long & Long Châu! */
export const ONLINE_GIFTS: { min: number; reward: Reward }[] = [
  { min: 5, reward: { gold: 1500, gems: 12, items: { bait_shrimp: 10 } } },
  { min: 15, reward: { gold: 3500, gems: 28, items: { bait_glow: 8 } } },
  { min: 30, reward: { gold: 7500, gems: 55, items: { bait_gold: 5, bait_dragon_blood: 2 } } },
  { min: 60, reward: { gold: 16000, gems: 120, items: { bait_abyss: 3 } } },
];

export const WHEEL_COST_GEMS = 10;
export const WHEEL_MAX_SPINS = 6;
export const WHEEL: { label: string; color: string; weight: number; goldX?: number; reward?: Reward; jackpot?: boolean }[] = [
  { label: '🪙 1.500+', color: '#eab308', weight: 22, goldX: 12 },
  { label: '💎 25 KC', color: '#0ea5e9', weight: 17, reward: { gems: 25 } },
  { label: '🦐 Tôm ×12', color: '#f97316', weight: 15, reward: { items: { bait_shrimp: 12 }, gold: 800 } },
  { label: '✨ Kim Thiền ×6', color: '#a855f7', weight: 14, reward: { items: { bait_gold: 6 } } },
  { label: '🪙 5.000+', color: '#f59e0b', weight: 11, goldX: 38 },
  { label: '💎 65 KC', color: '#14b8a6', weight: 9, reward: { gems: 65 } },
  { label: '🔥 Huyết Long ×4', color: '#e11d48', weight: 8, reward: { items: { bait_dragon_blood: 4 }, gems: 20 } },
  { label: '👑 JACKPOT', color: '#ec4899', weight: 4, jackpot: true, reward: { gems: 200, gold: 15000, items: { bait_abyss: 2 } } },
];
