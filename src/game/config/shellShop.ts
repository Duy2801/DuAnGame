import { ROD_BY_ID, type RodRarity } from './shops';

// =========================================================================
// HỆ THỐNG GACHA 🐚 SÒ BIỂN (TỐI ĐA ×5/HỘP), KHÍ VẬN THẦN NGƯ & ĐỔI CẦN VĨNH VIỄN
// =========================================================================

export type ShellDropAmount = 1 | 2 | 3 | 4 | 5;

/** Giới hạn cứng: mỗi lượt mở Hộp Cần Câu rơi TỐI ĐA 5 🐚 Sò Biển */
export const MAX_SHELLS_PER_BOX: ShellDropAmount = 5;

/** Mốc đầy thanh 🌟 Khí Vận Thần Ngư — chắc chắn bùng nổ 1 Cần Vĩnh Viễn theo phẩm hộp */
export const RESONANCE_MAX = 100;

/** Số 🐚 Sò Biển hoàn trả khi mở trùng Cần Vĩnh Viễn đã sở hữu */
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
  /** Trọng số rơi 🐚 Sò Biển (1..5, tuyệt đối không vượt quá ×5 mỗi hộp) */
  shellWeights: Partial<Record<ShellDropAmount, number>>;
  /** Khoảng rơi [min, max] để hiển thị trên thẻ hộp */
  shellRange: [ShellDropAmount, ShellDropAmount];
  /** Tỉ lệ cực hiếm rơi trực tiếp Cần Vĩnh Viễn khi quay vào bậc hiếm tương ứng */
  permChanceByRarity: Partial<Record<RodRarity, number>>;
  /** Lượng 🌟 Khí Vận Thần Ngư tích lũy mỗi lượt rơi Sò Biển */
  resonanceGain: number;
  /** Số 🐚 Sò Biển hoàn lại khi quay trùng Cần Vĩnh Viễn đã sở hữu */
  dupPermShells: Record<RodRarity, number>;
}

export const ROD_SHELL_BOX_CONFIG: Record<string, RodShellBoxConfig> = {
  box_wood: {
    boxId: 'box_wood',
    shellWeights: { 1: 48, 2: 32, 3: 13, 4: 5, 5: 2 },
    shellRange: [1, 5],
    permChanceByRarity: {
      N: 0.0035,
      R: 0.0015,
      SR: 0.0005,
      SSR: 0.00012,
      UR: 0.00002,
    },
    resonanceGain: 1,
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
  box_silver: {
    boxId: 'box_silver',
    shellWeights: { 1: 15, 2: 35, 3: 28, 4: 15, 5: 7 },
    shellRange: [1, 5],
    permChanceByRarity: {
      N: 0.006,
      R: 0.0028,
      SR: 0.001,
      SSR: 0.00025,
      UR: 0.00005,
      MYTHIC: 0.00001,
    },
    resonanceGain: 2,
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
  box_gold: {
    boxId: 'box_gold',
    shellWeights: { 2: 18, 3: 34, 4: 30, 5: 18 },
    shellRange: [2, 5],
    permChanceByRarity: {
      N: 0.011,
      R: 0.0055,
      SR: 0.0022,
      SSR: 0.0006,
      UR: 0.00015,
      MYTHIC: 0.000035,
    },
    resonanceGain: 6,
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
  box_mythic: {
    boxId: 'box_mythic',
    shellWeights: { 3: 20, 4: 40, 5: 40 },
    shellRange: [3, 5],
    permChanceByRarity: {
      N: 0.018,
      R: 0.0095,
      SR: 0.0042,
      SSR: 0.0014,
      UR: 0.0004,
      MYTHIC: 0.0001,
    },
    resonanceGain: 14,
    dupPermShells: DUP_PERM_ROD_SHELLS,
  },
};

export function getRodShellBoxConfig(boxId: string): RodShellBoxConfig {
  return ROD_SHELL_BOX_CONFIG[boxId] ?? ROD_SHELL_BOX_CONFIG.box_wood;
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
