import type { GameState, Reward } from '../types';

// Thành tựu nhiều bậc: Đồng → Bạc → Vàng → Kim Cương.
// Thưởng tinh gọn: Kim Cương + vật phẩm nâng cấp số lượng nhỏ, bậc cuối tặng Danh Hiệu!

export const ACH_TIERS: { name: string; emoji: string; gems: number; bonus: Reward; bonusLabel: string }[] = [
  { name: 'Đồng', emoji: '🥉', gems: 5, bonus: { rodMaterials: { mat_wax: 2 } }, bonusLabel: '🕯️ Sáp ×2' },
  { name: 'Bạc', emoji: '🥈', gems: 12, bonus: { rodMaterials: { mat_carbon_fiber: 2 } }, bonusLabel: '🧵 Carbon ×2' },
  { name: 'Vàng', emoji: '🥇', gems: 22, bonus: { rodMaterials: { mat_titanium_ring: 1 } }, bonusLabel: '💍 Titan ×1' },
  { name: 'Kim Cương', emoji: '💠', gems: 40, bonus: { rodMaterials: { mat_protect_charm: 1 } }, bonusLabel: '🛡️ Bùa ×1' },
];

export interface AchievementDef {
  id: string;
  name: string;
  emoji: string;
  /** {n} được thay bằng mốc */
  desc: string;
  goals: [number, number, number, number];
  stat: (g: GameState) => number;
  /** danh hiệu nhận khi đạt bậc Kim Cương */
  title: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'harvest', name: 'Nhà Nông', emoji: '🌾', desc: 'Thu hoạch {n} ô ruộng', goals: [50, 500, 3000, 15000], stat: (g) => g.stats.harvested, title: 'Địa Chủ Ruộng Đồng' },
  { id: 'cook', name: 'Vào Bếp', emoji: '🍳', desc: 'Nấu {n} món ăn', goals: [10, 100, 500, 2000], stat: (g) => g.stats.cooked, title: 'Siêu Đầu Bếp' },
  { id: 'orders', name: 'Giao Hàng', emoji: '📦', desc: 'Hoàn thành {n} đơn hàng', goals: [10, 100, 500, 2000], stat: (g) => g.stats.orders, title: 'Thương Nhân Uy Tín' },
  { id: 'gold', name: 'Làm Giàu', emoji: '🪙', desc: 'Kiếm tổng cộng {n} vàng', goals: [10_000, 120_000, 1_000_000, 10_000_000], stat: (g) => g.stats.goldEarned, title: 'Phú Khả Địch Quốc' },
  { id: 'kills', name: 'Diệt Quái', emoji: '⚔️', desc: 'Hạ gục {n} quái vật', goals: [100, 1000, 8000, 40000], stat: (g) => g.stats.kills, title: 'Sát Thần Vạn Quái' },
  { id: 'zone', name: 'Thám Hiểm', emoji: '🧭', desc: 'Đặt chân tới khu quái thứ {n}', goals: [5, 10, 15, 20], stat: (g) => g.maxZone, title: 'Kẻ Chinh Phục Thế Giới' },
  { id: 'level', name: 'Trưởng Thành', emoji: '⭐', desc: 'Đạt cấp {n}', goals: [10, 25, 40, 55], stat: (g) => g.player.level, title: 'Bậc Thầy Ngư Đạo' },
  { id: 'fish', name: 'Cần Thủ', emoji: '🎣', desc: 'Câu được {n} con cá', goals: [20, 150, 600, 2500], stat: (g) => g.stats.fish, title: 'Ngư Ông Đắc Lợi' },
  { id: 'species', name: 'Sổ Cá', emoji: '📖', desc: 'Khám phá {n} loài cá khác nhau', goals: [10, 35, 80, 140], stat: (g) => Object.keys(g.fishing.best).length, title: 'Bách Khoa Thủy Sinh' },
  { id: 'rods', name: 'Sưu Tầm Cần', emoji: '🎋', desc: 'Sở hữu {n} cần câu', goals: [2, 5, 10, 18], stat: (g) => g.fishingGear.rods.length, title: 'Nhà Sưu Tầm Cần Câu' },
  { id: 'perfect_hooks', name: 'Giật Chuẩn Xác', emoji: '🎯', desc: 'Giật Hoàn Hảo {n} lần', goals: [5, 25, 100, 350], stat: (g) => g.fishingStats?.perfectHooks ?? 0, title: 'Thần Thủ Giật Chuẩn' },
  { id: 'boss_wins', name: 'Thợ Săn Thủy Quái', emoji: '🐉', desc: 'Hạ gục Thủy Quái {n} lần', goals: [1, 5, 15, 40], stat: (g) => g.bossHuntWins ?? 0, title: 'Kẻ Diệt Thủy Quái' },
  { id: 'duel_wins', name: 'Đấu Sĩ 1v1', emoji: '⚔️', desc: 'Thắng Đấu Câu 1v1 {n} trận', goals: [1, 5, 20, 60], stat: (g) => g.duelStats?.wins ?? 0, title: 'Độc Cô Cầu Câu' },
  { id: 'kites', name: 'Theo Gió', emoji: '🪁', desc: 'Thả diều {n} lần', goals: [5, 50, 300, 1500], stat: (g) => g.stats.kites, title: 'Đứa Con Của Gió' },
  { id: 'fashion', name: 'Điệu Đà', emoji: '👗', desc: 'Sở hữu {n} món thời trang', goals: [5, 15, 30, 50], stat: (g) => g.cosmetics.owned.length, title: 'Biểu Tượng Thời Trang' },
  { id: 'houses', name: 'Bất Động Sản', emoji: '🏡', desc: 'Sở hữu {n} căn nhà / căn hộ', goals: [1, 3, 6, 10], stat: (g) => g.houses.length, title: 'Ông Trùm Bất Động Sản' },
  { id: 'animals', name: 'Chăn Nuôi', emoji: '🐄', desc: 'Nuôi {n} con vật', goals: [1, 3, 6, 10], stat: (g) => g.animals.length, title: 'Chúa Tể Trang Trại' },
  { id: 'login', name: 'Chăm Chỉ', emoji: '⏰', desc: 'Nhận quà online {n} lần', goals: [4, 20, 80, 250], stat: (g) => g.stats.onlineGifts, title: 'Người Không Bỏ Cuộc' },
];
export const ACH_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));
