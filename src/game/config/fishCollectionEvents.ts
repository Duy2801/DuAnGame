// =========================================================================
// 🐟 SỰ KIỆN THU THẬP BỘ CÁ ĐỔI CẦN & VẬT PHẨM + LUẬT TRAO ĐỔI CÁ (≥ 2 CON)
// =========================================================================

import type { FishRarity } from './fishingZones';
import type { RodMaterialId } from './rodUpgrade';

export interface FishCollectionReward {
  /** Cần câu phần thưởng (nếu đã sở hữu sẽ quy đổi sang dupRodShells 🐚 Sò Biển) */
  rodId?: string;
  /** Số Sò Biển hoàn trả nếu đã sở hữu cây cần thưởng */
  dupRodShells?: number;
  /** Vật phẩm sửa chữa / cường hóa quý hiếm */
  materials?: Partial<Record<RodMaterialId, number>>;
  /** Sò Biển */
  shells?: number;
  /** Kim cương */
  gems?: number;
  /** Vàng */
  gold?: number;
}

export interface FishCollectionEventDef {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  emoji: string;
  accent: string;
  tier: 'starter' | 'grand' | 'mythic' | 'weekly';
  /** 'once' = 1 lần/tài khoản, 'weekly' = đặt lại mỗi tuần theo weekKey */
  repeatable: 'once' | 'weekly';
  /** Danh sách loài cá bắt buộc (mỗi loài nộp 1 con chưa khóa trong Túi Cá) */
  requiredFishIds: string[];
  /** 1–2 loài Cá Chốt sự kiện bị ghìm tỉ lệ câu thực tế trong rollFish() (rất khó ra!) */
  chaseFishIds: string[];
  rewards: FishCollectionReward;
}

/**
 * 🔥 HỆ SỐ GHÌM TỈ LỆ RA CỦA CÁ CHỐT SỰ KIỆN (áp trực tiếp vào rollFish trong life.ts)
 * Các loài này vốn đã là cá Huyền Thoại (trọng số nền 0.5), nay bị ghìm thêm ×0.22 – ×0.38
 * khiến tỉ lệ thực tế chỉ còn ~0.12% – 0.45% (khó gấp ~2.6 – 4.5 lần cá Huyền Thoại thường!).
 * Người chơi vừa phải săn đúng vùng/thời tiết/cần xịn, vừa có động lực trao đổi cá dư (≥ 2 con) với bạn bè.
 */
export const EVENT_CHASE_FISH_WEIGHT_MULT: Record<string, number> = {
  fish_dragon_butterfly: 0.35, // V2 · Cá chép bướm tiên (khó ×2.9 so với Huyền Thoại thường)
  fish_giant_manta: 0.38,      // V5 · Cá đuối quỷ biển khơi (khó ×2.6 · lại cần bão!)
  fish_coelacanth: 0.30,       // V3 · Cá vây tay cổ sinh (khó ×3.3)
  fish_ice_whale_mini: 0.26,   // V6 · Cá voi trắng băng phong (khó ×3.8)
  fish_crystal_nautilus: 0.24, // V9 · Ốc Anh Vũ Pha Lê (khó ×4.2)
  fish_arctic_oarfish: 0.22,   // V18 · Cá Mái Chèo Băng Hà (khó ×4.5)
};

export interface ChaseFishMeta {
  fishId: string;
  mult: number;
  hardFactorText: string;
  tierLabel: string;
}

export function getEventChaseFishInfo(fishId: string): ChaseFishMeta | null {
  const mult = EVENT_CHASE_FISH_WEIGHT_MULT[fishId];
  if (!mult) return null;
  const factor = Math.round((1 / mult) * 10) / 10;
  return {
    fishId,
    mult,
    hardFactorText: `Khó ×${factor}`,
    tierLabel: mult <= 0.26 ? 'CỰC HIẾM SỰ KIỆN' : 'CÁ CHỐT KHÓ RA',
  };
}

/**
 * Danh sách 4 sự kiện thu thập bộ cá đổi cần & vật phẩm độ bền quý hiếm.
 * - Có 2 Đại Hội 10 Loài (thưởng Cần SSR & Cần UR + vật phẩm sửa độ bền cao cấp)
 * - Có 1 Bộ Khởi Đầu 6 Loài (thưởng Cần R + Bộ Dụng Cụ Sửa Cần)
 * - Có 1 Lệnh Thu Gom Tuần 5 Loài (lặp lại mỗi tuần để farm vật phẩm sửa độ bền & Sò)
 */
export const FISH_COLLECTION_EVENTS: FishCollectionEventDef[] = [
  {
    id: 'evt_lotus_dawn',
    title: 'Hội Sưu Tập Bình Minh Sen Hồ',
    subtitle: 'Thu thập đủ 6 loài đặc sản vùng Vịnh Thanh Bình để đổi Cần San Hô [R] & Bộ Sửa Cần.',
    badge: '6 LOÀI · TÂN THỦ',
    emoji: '🪷',
    accent: '#38bdf8',
    tier: 'starter',
    repeatable: 'once',
    requiredFishIds: [
      'fish_crucian',
      'fish_carp',
      'fish_snakehead',
      'fish_koi',
      'fish_angler',
      'fish_dragon_butterfly',
    ],
    chaseFishIds: ['fish_dragon_butterfly'],
    rewards: {
      rodId: 'rod_coral',
      dupRodShells: 18,
      materials: {
        mat_repair_kit: 3,
        mat_temper_oil: 1,
      },
      shells: 15,
      gold: 12000,
    },
  },
  {
    id: 'evt_ten_lakes',
    title: 'Đại Hội 10 Loài — Vịnh Thanh Bình',
    subtitle: 'Sở hữu đủ 10 loài tinh hoa từ V1 đến V6 (gồm 2 Cá Chốt cực khó) để rinh Cần Nguyệt Ảnh U Linh [SSR]!',
    badge: '10 LOÀI · ĐẠI HỘI SSR',
    emoji: '🌙',
    accent: '#c084fc',
    tier: 'grand',
    repeatable: 'once',
    requiredFishIds: [
      'fish_betta',
      'fish_koi_kohaku',
      'fish_mekong_catfish',
      'fish_arapaima',
      'fish_moonfish',
      'fish_purple_arowana',
      'fish_sailfish',
      'fish_crystal_cod',
      'fish_coelacanth',
      'fish_ice_whale_mini',
    ],
    chaseFishIds: ['fish_coelacanth', 'fish_ice_whale_mini'],
    rewards: {
      rodId: 'rod_moon_shadow',
      dupRodShells: 45,
      materials: {
        mat_temper_oil: 3,
        mat_aegis_elixir: 1,
      },
      shells: 35,
      gems: 80,
      gold: 35000,
    },
  },
  {
    id: 'evt_ten_oceans',
    title: 'Đại Hội 10 Loài — Tứ Hải Viễn Dương',
    subtitle: 'Chinh phục 10 loài hiếm xuyên 4 hải vực (San Hô · Hoa Đăng · Cực Quang) đổi ngay Cần Kim Liên Bồ Đề [UR]!',
    badge: '10 LOÀI · CHÍ TÔN UR',
    emoji: '👑',
    accent: '#f59e0b',
    tier: 'mythic',
    repeatable: 'once',
    requiredFishIds: [
      'fish_starry_puffer',
      'fish_hammerhead_pup',
      'fish_moon_jelly',
      'fish_blue_marlin',
      'fish_redtail_catfish',
      'fish_emerald_gar',
      'fish_celestial_koi',
      'fish_ice_shark',
      'fish_crystal_nautilus',
      'fish_arctic_oarfish',
    ],
    chaseFishIds: ['fish_crystal_nautilus', 'fish_arctic_oarfish'],
    rewards: {
      rodId: 'rod_lotus',
      dupRodShells: 90,
      materials: {
        mat_aegis_elixir: 3,
        mat_temper_oil: 4,
      },
      shells: 80,
      gems: 180,
      gold: 85000,
    },
  },
  {
    id: 'evt_weekly_harvest',
    title: 'Lệnh Thu Gom Tuần — Bảo Dưỡng Cần',
    subtitle: 'Nộp 5 loài cá tuyển chọn mỗi tuần để nhận Dầu Tôi, Tinh Chất Bảo Trì & Sò Biển (đặt lại thứ Hai).',
    badge: '5 LOÀI · MỖI TUẦN',
    emoji: '🧰',
    accent: '#34d399',
    tier: 'weekly',
    repeatable: 'weekly',
    requiredFishIds: [
      'fish_rohu',
      'fish_elephant_ear',
      'fish_stingray',
      'fish_glacier_sturgeon',
      'fish_giant_manta',
    ],
    chaseFishIds: ['fish_giant_manta'],
    rewards: {
      materials: {
        mat_repair_kit: 2,
        mat_temper_oil: 2,
        mat_aegis_elixir: 1,
      },
      shells: 25,
      gold: 18000,
    },
  },
];

export const FISH_COLLECTION_BY_ID: Record<string, FishCollectionEventDef> = Object.fromEntries(
  FISH_COLLECTION_EVENTS.map((e) => [e.id, e]),
);

/** Tập toàn bộ loài cá đang được yêu cầu trong các sự kiện bộ cá */
export const ALL_EVENT_REQUIRED_FISH_IDS: string[] = Array.from(
  new Set(FISH_COLLECTION_EVENTS.flatMap((e) => e.requiredFishIds)),
);

// =========================================================================
// 🤝 LUẬT CHỐNG BUG & CHỐNG CÀY CHÉO KHI TRAO ĐỔI CÁ GIỮA CẦN THỦ
// =========================================================================

/** Luật thép: PHẢI sở hữu tối thiểu 2 con CÙNG LOÀI trong Túi Cá mới được đem trao đổi (luôn giữ lại ≥ 1 con!) */
export const MIN_FISH_COPIES_TO_TRADE = 2;

/** Giới hạn số lượt trao đổi cá thành công / gửi đề nghị mỗi ngày để chống bơm đồ */
export const MAX_DAILY_FISH_TRADES = 5;

/** Tối đa 3 lời đề nghị trao đổi đang chờ xử lý cùng lúc */
export const MAX_PENDING_OUTGOING_TRADES = 3;

/** Phí niêm phong giao dịch theo phẩm chất cá đưa đi (chống spam chuyển cá qua lại) */
export const FISH_TRADE_FEE_BY_RARITY: Record<FishRarity, number> = {
  common: 300,
  uncommon: 600,
  rare: 1200,
  epic: 2500,
  legendary: 6000,
  mythic: 12000,
};

/** Quy đổi cá dư (cũng bắt buộc ≥ 2 con cùng loại!) lấy 🐚 Sò Biển cho người chơi solo */
export const SURPLUS_BARTER_SHELLS_BY_RARITY: Partial<Record<FishRarity, number>> = {
  rare: 1,
  epic: 3,
  legendary: 8,
  mythic: 15,
};
