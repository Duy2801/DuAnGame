import { ROD_BY_ID, type RodRarity } from './shops';
import { BOBBER_BY_ID, REEL_BY_ID, STARTER_BOBBER_IDS, STARTER_REEL_IDS } from './tackle';

// =========================================================================
// HỆ THỐNG GACHA THUẦN NGẪU NHIÊN 🐚 SÒ BIỂN (TỐI ĐA ×5/HỘP) & ĐỔI TRANG BỊ VĨNH VIỄN
// Không có Khí Vận / Bảo Hiểm / Đếm lượt chắc chắn — tỉ lệ giảm mạnh theo độ VIP!
// =========================================================================

export type ShellDropAmount = 1 | 2 | 3 | 4 | 5;

/** Giới hạn cứng: mỗi lượt mở Hộp Quà rơi TỐI ĐA 5 🐚 Sò Biển */
export const MAX_SHELLS_PER_BOX: ShellDropAmount = 5;

/** Số 🐚 Sò Biển hoàn trả khi mở trùng Trang bị Vĩnh Viễn đã sở hữu */
export const DUP_PERM_ROD_SHELLS: Record<RodRarity, number> = {
  N: 5,
  R: 12,
  SR: 30,
  SSR: 75,
  UR: 180,
  MYTHIC: 400,
};

export interface RodShellBoxConfig {
  boxId: string;
  /** Trọng số rơi 🐚 Sò Biển (1..5, tuyệt đối không vượt quá ×5 mỗi hộp) khi không trúng trang bị */
  shellWeights: Partial<Record<ShellDropAmount, number>>;
  /** Khoảng rơi [min, max] để hiển thị trên thẻ hộp */
  shellRange: [ShellDropAmount, ShellDropAmount];
  /**
   * Tỉ lệ trực tiếp (Single-Roll Pure RNG) nổ Trang Bị Vĩnh Viễn theo từng bậc hiếm.
   * Phẩm càng VIP tỉ lệ càng thấp — phần còn lại (1 - tổng) rơi 🐚 Sò Biển.
   */
  permChanceByRarity: Partial<Record<RodRarity, number>>;
  /** Số 🐚 Sò Biển hoàn lại khi quay trùng Trang bị Vĩnh Viễn đã sở hữu */
  dupPermShells: Record<RodRarity, number>;
}

export const ROD_SHELL_BOX_CONFIG: Record<string, RodShellBoxConfig> = {
  // ---------------- HỘP CẦN CÂU (4 Bậc: Gỗ Sơ Cấp · Bạc Tinh Chế · Hoàng Kim VIP · Thần Thoại Vô Cực)
  box_wood: {
    boxId: 'box_wood',
    shellWeights: { 1: 48, 2: 32, 3: 13, 4: 5, 5: 2 },
    shellRange: [1, 5],
    permChanceByRarity: {
      N: 0.04,
      R: 0.012,
      SR: 0.0025,
      SSR: 0.0004,
      UR: 0.00005,
    },
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
  box_silver: {
    boxId: 'box_silver',
    shellWeights: { 1: 15, 2: 35, 3: 28, 4: 15, 5: 7 },
    shellRange: [1, 5],
    permChanceByRarity: {
      N: 0.05,
      R: 0.025,
      SR: 0.0075,
      SSR: 0.0016,
      UR: 0.00025,
      MYTHIC: 0.00004,
    },
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
  box_gold: {
    boxId: 'box_gold',
    shellWeights: { 2: 18, 3: 34, 4: 30, 5: 18 },
    shellRange: [2, 5],
    permChanceByRarity: {
      R: 0.06,
      SR: 0.024,
      SSR: 0.0065,
      UR: 0.0012,
      MYTHIC: 0.0002,
    },
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
  box_mythic: {
    boxId: 'box_mythic',
    shellWeights: { 3: 20, 4: 40, 5: 40 },
    shellRange: [3, 5],
    permChanceByRarity: {
      SR: 0.065,
      SSR: 0.022,
      UR: 0.0045,
      MYTHIC: 0.0008,
    },
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },

  // ---------------- HỘP MÁY CÂU (4 Bậc: Mộc · Bạc · Hoàng Kim VIP · Thiên Hà Thần Thoại)
  rbox_wood: {
    boxId: 'rbox_wood',
    shellWeights: { 1: 46, 2: 33, 3: 14, 4: 5, 5: 2 },
    shellRange: [1, 5],
    permChanceByRarity: {
      N: 0.05,
      R: 0.016,
      SR: 0.0035,
      SSR: 0.0005,
      UR: 0.00008,
    },
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
  rbox_silver: {
    boxId: 'rbox_silver',
    shellWeights: { 1: 16, 2: 34, 3: 28, 4: 15, 5: 7 },
    shellRange: [1, 5],
    permChanceByRarity: {
      N: 0.06,
      R: 0.032,
      SR: 0.01,
      SSR: 0.0022,
      UR: 0.00035,
      MYTHIC: 0.00006,
    },
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
  rbox_gold: {
    boxId: 'rbox_gold',
    shellWeights: { 2: 18, 3: 34, 4: 30, 5: 18 },
    shellRange: [2, 5],
    permChanceByRarity: {
      R: 0.07,
      SR: 0.03,
      SSR: 0.0085,
      UR: 0.0018,
      MYTHIC: 0.0003,
    },
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
  rbox_mythic: {
    boxId: 'rbox_mythic',
    shellWeights: { 3: 20, 4: 40, 5: 40 },
    shellRange: [3, 5],
    permChanceByRarity: {
      SR: 0.08,
      SSR: 0.028,
      UR: 0.006,
      MYTHIC: 0.0012,
    },
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },

  // ---------------- HỘP PHAO CÂU (4 Bậc: Mộc · San Hô Bạc · Ngọc Rồng VIP · Tinh Cầu Thần Thoại)
  bbox_wood: {
    boxId: 'bbox_wood',
    shellWeights: { 1: 46, 2: 33, 3: 14, 4: 5, 5: 2 },
    shellRange: [1, 5],
    permChanceByRarity: {
      N: 0.05,
      R: 0.016,
      SR: 0.0035,
      SSR: 0.0005,
      UR: 0.00008,
    },
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
  bbox_silver: {
    boxId: 'bbox_silver',
    shellWeights: { 1: 16, 2: 34, 3: 28, 4: 15, 5: 7 },
    shellRange: [1, 5],
    permChanceByRarity: {
      N: 0.06,
      R: 0.032,
      SR: 0.01,
      SSR: 0.0022,
      UR: 0.00035,
      MYTHIC: 0.00006,
    },
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
  bbox_gold: {
    boxId: 'bbox_gold',
    shellWeights: { 2: 18, 3: 34, 4: 30, 5: 18 },
    shellRange: [2, 5],
    permChanceByRarity: {
      R: 0.07,
      SR: 0.03,
      SSR: 0.0085,
      UR: 0.0018,
      MYTHIC: 0.0003,
    },
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
  bbox_mythic: {
    boxId: 'bbox_mythic',
    shellWeights: { 3: 20, 4: 40, 5: 40 },
    shellRange: [3, 5],
    permChanceByRarity: {
      SR: 0.08,
      SSR: 0.028,
      UR: 0.006,
      MYTHIC: 0.0012,
    },
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
};

export function getRodShellBoxConfig(boxId: string): RodShellBoxConfig {
  return ROD_SHELL_BOX_CONFIG[boxId] ?? ROD_SHELL_BOX_CONFIG.box_wood;
}

export const getGearShellBoxConfig = getRodShellBoxConfig;

/**
 * Trọng số VIP trong cùng 1 bậc hiếm: vật phẩm càng VIP (đứng sau / chỉ số cao hơn)
 * càng có tỉ lệ rơi thấp hơn — thuần ngẫu nhiên, không bảo hiểm!
 */
export function getVipTierWeights(count: number): number[] {
  if (count <= 0) return [];
  const raw = Array.from({ length: count }, (_, i) => 1 / (1 + i * 0.45));
  const sum = raw.reduce((s, w) => s + w, 0) || 1;
  return raw.map((w) => w / sum);
}

/** Bốc ngẫu nhiên 1 vật phẩm từ danh sách sắp xếp theo độ VIP tăng dần (VIP cao → tỉ lệ thấp hơn) */
export function pickWeightedByVipTier<T>(pool: readonly T[]): T {
  if (pool.length <= 1) return pool[0];
  const weights = getVipTierWeights(pool.length);
  let r = Math.random();
  for (let i = 0; i < pool.length; i++) {
    r -= weights[i];
    if (r <= 0) return pool[i];
  }
  return pool[pool.length - 1];
}

/**
 * Quay 1 lượt duy nhất (Single-Roll Pure RNG) theo tỉ lệ nổ thẳng từng bậc của hộp:
 * - Trúng 1 bậc hiếm → trả về RodRarity đó (nhận thẳng Trang Bị Vĩnh Viễn).
 * - Rơi vào phần còn lại (1 - tổng tỉ lệ trang bị) → trả về null (nhận 🐚 Sò Biển).
 */
export function rollDirectGearRarity(
  permChanceByRarity: Partial<Record<RodRarity, number>>,
): RodRarity | null {
  const order: RodRarity[] = ['MYTHIC', 'UR', 'SSR', 'SR', 'R', 'N'];
  let r = Math.random();
  for (const rar of order) {
    const p = permChanceByRarity[rar] ?? 0;
    if (p <= 0) continue;
    if (r < p) return rar;
    r -= p;
  }
  return null;
}

/** Tổng tỉ lệ rơi thẳng Trang Bị Vĩnh Viễn mỗi lượt mở (0..1) */
export function totalDirectGearChance(cfg: RodShellBoxConfig): number {
  return Object.values(cfg.permChanceByRarity).reduce((sum, p) => sum + (p ?? 0), 0);
}

/** Quay ngẫu nhiên số 🐚 Sò Biển theo trọng số hộp — bảo đảm cứng 1 <= qty <= 5 */
export function rollShellAmount(boxId: string): ShellDropAmount {
  const cfg = getRodShellBoxConfig(boxId);
  const entries = (Object.entries(cfg.shellWeights) as [string, number][])
    .map(([k, w]) => [Math.max(1, Math.min(MAX_SHELLS_PER_BOX, Number(k))) as ShellDropAmount, Math.max(0, w)] as const)
    .filter(([, w]) => w > 0);
  if (!entries.length) return 1;
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  let r = Math.random() * total;
  for (const [qty, w] of entries) {
    r -= w;
    if (r <= 0) return qty;
  }
  return entries[entries.length - 1][0];
}

/** Định dạng tỉ lệ phần trăm gọn đẹp cho bảng tỉ lệ vĩnh viễn (vd 0.35%, 0.012%, 0.001%) */
export function formatPermRatePct(prob: number): string {
  const v = prob * 100;
  if (!(v > 0)) return '0%';
  if (v >= 1) return `${Number(v.toFixed(2))}%`;
  if (v >= 0.1) return `${Number(v.toFixed(2))}%`;
  if (v >= 0.01) return `${Number(v.toFixed(3))}%`;
  return `${Number(v.toFixed(4))}%`;
}

// =========================================================================
// DANH MỤC TUYỂN CHỌN: CHỈ 16 MẪU CẦN VĨNH VIỄN ĐƯỢC ĐỔI BẰNG 🐚 SÒ BIỂN
// 33 mẫu còn lại (gồm toàn bộ 5 MYTHIC và 5/7 UR tối thượng) là 🔒 Độc Quyền Hộp Quà!
// =========================================================================

export interface ShellExchangeRodDef {
  rodId: string;
  costShells: number;
  rarity: Exclude<RodRarity, 'MYTHIC'>;
  featured?: boolean;
  tagline: string;
}

export const SHELL_EXCHANGE_RODS: ShellExchangeRodDef[] = [
  // N (3 mẫu)
  { rodId: 'rod_reed', costShells: 15, rarity: 'N', tagline: 'Khởi đầu êm tay cho tân cần thủ' },
  { rodId: 'rod_wood', costShells: 22, rarity: 'N', tagline: 'Thân gỗ lim bền chắc, dìm phao ổn định' },
  { rodId: 'rod_willow', costShells: 30, rarity: 'N', tagline: 'Uốn dẻo chống sẩy cá bờ suối' },

  // R (4 mẫu)
  { rodId: 'rod_iron', costShells: 45, rarity: 'R', tagline: 'Chịu lực tốt vùng nước chảy xiết' },
  { rodId: 'rod_fiber', costShells: 60, rarity: 'R', tagline: 'Cảm nhận cực nhạy từng nhịp rỉa mồi' },
  { rodId: 'rod_coral', costShells: 75, rarity: 'R', tagline: 'Hương san hô hút cá tầng giữa' },
  { rodId: 'rod_silver_plain', costShells: 95, rarity: 'R', tagline: 'Bạc trắng sáng bóng, lưỡi bén chống sẩy' },

  // SR (4 mẫu)
  { rodId: 'rod_carbon', costShells: 140, rarity: 'SR', tagline: 'Chuẩn giải đấu quốc tế, nhẹ mà mạnh' },
  { rodId: 'rod_crystal', costShells: 175, rarity: 'SR', tagline: 'Hàn khí pha lê làm chậm cá dữ' },
  { rodId: 'rod_platinum', costShells: 210, rarity: 'SR', tagline: 'Khí chất quý tộc săn cá thượng lưu' },
  { rodId: 'rod_pearl', costShells: 250, rarity: 'SR', featured: true, tagline: 'Ngọc trai phát quang dẫn lối cá khủng' },

  // SSR (3 mẫu)
  { rodId: 'rod_gold', costShells: 380, rarity: 'SSR', featured: true, tagline: 'Vàng khối 24K hút cá quý đầy thuyền' },
  { rodId: 'rod_thunder', costShells: 460, rarity: 'SSR', featured: true, tagline: 'Xung điện lôi đình áp chế cá khổng lồ' },
  { rodId: 'rod_diamond', costShells: 580, rarity: 'SSR', featured: true, tagline: 'Kim cương nguyên khối bất khả chiến bại' },

  // UR (CHỈ 2 mẫu UR tuyển chọn!)
  { rodId: 'rod_dragon', costShells: 950, rarity: 'UR', featured: true, tagline: 'Long Vương Trấn Hải — uy nghi vạn dặm' },
  { rodId: 'rod_phoenix', costShells: 1200, rarity: 'UR', featured: true, tagline: 'Chu Tước Niết Bàn — hào quang bất diệt' },
];

export const SHELL_EXCHANGE_BY_ID: Record<string, ShellExchangeRodDef> = Object.fromEntries(
  SHELL_EXCHANGE_RODS.map((r) => [r.rodId, r]),
);

/** Kiểm tra cây cần có nằm trong 16 mẫu được phép đổi bằng 🐚 Sò Biển hay không */
export function isShellExchangeableRod(id: string): boolean {
  return Boolean(SHELL_EXCHANGE_BY_ID[id]);
}

/** Kiểm tra cây cần có phải Tuyệt Phẩm 🔒 Độc Quyền Hộp Quà (không thể đổi bằng Sò) hay không */
export function isGachaExclusiveRod(id: string): boolean {
  return id !== 'rod_bamboo' && Boolean(ROD_BY_ID[id]) && !SHELL_EXCHANGE_BY_ID[id];
}

// =========================================================================
// DANH MỤC ĐỔI SÒ TUYỂN CHỌN CHO MÁY CÂU (10/30 MẪU) & PHAO CÂU (10/32 MẪU)
// Toàn bộ MYTHIC (4 Máy + 4 Phao Gacha) và 3/4 UR đều là 🔒 Độc Quyền Hộp Quà!
// =========================================================================

export interface ShellExchangeGearDef {
  id: string;
  costShells: number;
  rarity: Exclude<RodRarity, 'MYTHIC'>;
  featured?: boolean;
  tagline: string;
}

export const SHELL_EXCHANGE_REELS: ShellExchangeGearDef[] = [
  // N (2 mẫu)
  { id: 'reel_bamboo', costShells: 14, rarity: 'N', tagline: 'Guồng tre đan thủ công êm tay' },
  { id: 'reel_clay', costShells: 24, rarity: 'N', tagline: 'Trục gốm men ngọc quay mượt mặt hồ' },
  // R (2 mẫu)
  { id: 'reel_brass', costShells: 42, rarity: 'R', tagline: 'Bánh răng đồng thau giòn tan' },
  { id: 'reel_sport', costShells: 68, rarity: 'R', tagline: 'Hợp kim thể thao siêu nhẹ' },
  // SR (3 mẫu)
  { id: 'reel_carbon', costShells: 130, rarity: 'SR', tagline: 'Sợi carbon hãm lực chống đứt dây' },
  { id: 'reel_coral', costShells: 165, rarity: 'SR', tagline: 'Khảm san hô ngọc bích hút cá vịnh' },
  { id: 'reel_pearl', costShells: 220, rarity: 'SR', featured: true, tagline: 'Dạ Minh Châu phát quang tầng sâu' },
  // SSR (2 mẫu)
  { id: 'reel_royal', costShells: 360, rarity: 'SSR', featured: true, tagline: 'Bạch kim hoàng gia êm như lụa' },
  { id: 'reel_thunder', costShells: 450, rarity: 'SSR', featured: true, tagline: 'Xung điện lôi đình áp chế cự ngư' },
  // UR (CHỈ 1 mẫu UR tuyển chọn!)
  { id: 'reel_dragon', costShells: 880, rarity: 'UR', featured: true, tagline: 'Long Châu Lôi Đình trấn hải sâu' },
];

export const SHELL_EXCHANGE_REEL_BY_ID: Record<string, ShellExchangeGearDef> = Object.fromEntries(
  SHELL_EXCHANGE_REELS.map((r) => [r.id, r]),
);

export function isShellExchangeableReel(id: string): boolean {
  return Boolean(SHELL_EXCHANGE_REEL_BY_ID[id]);
}

export function isGachaExclusiveReel(id: string): boolean {
  return Boolean(REEL_BY_ID[id]) && !STARTER_REEL_IDS.has(id) && !SHELL_EXCHANGE_REEL_BY_ID[id];
}

export const SHELL_EXCHANGE_BOBBERS: ShellExchangeGearDef[] = [
  // N (2 mẫu)
  { id: 'bobber_cork', costShells: 12, rarity: 'N', tagline: 'Nút bần siêu nổi vững trước gió' },
  { id: 'bobber_leaf', costShells: 20, rarity: 'N', tagline: 'Ngụy trang lá xanh ven đầm sen' },
  // R (2 mẫu)
  { id: 'bobber_duck', costShells: 38, rarity: 'R', tagline: 'Vịt vàng bồng bềnh cực dễ thương' },
  { id: 'bobber_lotus', costShells: 60, rarity: 'R', tagline: 'Hoa sen hồng tỏa hương gọi cá' },
  // SR (3 mẫu)
  { id: 'bobber_lantern', costShells: 115, rarity: 'SR', tagline: 'Đèn lồng dạ quang sáng mặt hồ đêm' },
  { id: 'bobber_starfish', costShells: 150, rarity: 'SR', tagline: 'Sao biển san hô rực rỡ sắc vịnh' },
  { id: 'bobber_pearl', costShells: 205, rarity: 'SR', featured: true, tagline: 'Vỏ sò mở hé ngọc trai quý giá' },
  // SSR (2 mẫu)
  { id: 'bobber_crystal', costShells: 330, rarity: 'SSR', featured: true, tagline: 'Tinh thể băng giá lấp lánh mặt hồ' },
  { id: 'bobber_koi', costShells: 420, rarity: 'SSR', featured: true, tagline: 'Cá Koi tài lộc gọi cá cỡ đại' },
  // UR (CHỈ 1 mẫu UR tuyển chọn!)
  { id: 'bobber_dragon', costShells: 820, rarity: 'UR', featured: true, tagline: 'Long Châu rực cháy rung động đáy vực' },
];

export const SHELL_EXCHANGE_BOBBER_BY_ID: Record<string, ShellExchangeGearDef> = Object.fromEntries(
  SHELL_EXCHANGE_BOBBERS.map((b) => [b.id, b]),
);

export function isShellExchangeableBobber(id: string): boolean {
  return Boolean(SHELL_EXCHANGE_BOBBER_BY_ID[id]);
}

export function isGachaExclusiveBobber(id: string): boolean {
  const def = BOBBER_BY_ID[id];
  return Boolean(def) && !STARTER_BOBBER_IDS.has(id) && !def.craftOnly && !SHELL_EXCHANGE_BOBBER_BY_ID[id];
}
