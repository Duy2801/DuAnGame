// Nhân vật Modern Anime Chibi (Blue Archive SD × Genshin Chibi × Granblue SD)
// Lưới logic 30×46 (tâm CX = 15, FEET_Y = 43.5, AVATAR_RES = 6 => 180×276px vector sắc nét)
// Lineart màu tinh tế (pha 52% về tím-nâu ấm #2c1b2e, KHÔNG dùng viền đen dày kiểu sticker).

import type { PlayableChibiId } from './chibiSprites';

type Ctx = CanvasRenderingContext2D;
export type Dir = 'down' | 'up' | 'side';
export type AvatarPose = 'idle' | 'walk' | 'cast' | 'hold' | 'reel' | 'catch';
export type AvatarExpr = 'normal' | 'happy' | 'effort';
export type EyeStyle = 'sparkle' | 'cool' | 'gentle' | 'cheerful';

export interface AvatarDrawOpts {
  blink?: boolean;
  pose?: AvatarPose;
  /** -1..1 nhịp thở mềm khi đứng yên */
  breath?: number;
  expr?: AvatarExpr;
  /** -1..1 độ đung đưa nhẹ của tóc / ruy-băng / áo choàng */
  sway?: number;
}

export const FRAME_W = 30;
export const FRAME_H = 46;
/** khung logic 30×46; bàn chân chạm đất tại y = 43.5 */
export const FEET_Y = 43.5;
export const ORIGIN_Y = (FEET_Y - 8) / FRAME_H;
/** độ phân giải sprite ngoài thế giới: 6px/đơn vị logic (180×276px siêu nét) */
export const AVATAR_RES = 6;

const CX = FRAME_W / 2; // 15
const PLUM_INK = '#2c1b2e';
const LW = 0.3;

// ---------------------------------------------------------------- bảng màu, dáng mắt & 12 kiểu tóc hiện đại

export const EYE_STYLES: { id: EyeStyle; name: string }[] = [
  { id: 'sparkle', name: 'Long lanh' },
  { id: 'cool', name: 'Sắc sảo' },
  { id: 'gentle', name: 'Dịu dàng' },
  { id: 'cheerful', name: 'Tươi tắn' },
];

export const SKIN_TONES = [
  '#fff3ec', // Trắng sứ hồng hào
  '#fde6d4', // Tự nhiên tươi sáng
  '#f2c9a6', // Bánh mật ấm áp
  '#d69c6f', // Nắng biển rực rỡ
  '#9f6340', // Nâu khỏe khoắn
];

export const HAIR_COLORS = [
  '#5d3826', // Nâu hạt dẻ
  '#252a3b', // Đen tuyền ánh lam
  '#ebb93e', // Vàng mật ong
  '#dc464e', // Đỏ san hô
  '#e7edf7', // Bạch kim sương mai
  '#2d6ae0', // Xanh đại dương
  '#ef6ca2', // Hồng anh đào
  '#1d9862', // Xanh lá thông
  '#24b4a8', // Ngọc lam vịnh biển
  '#8c64f0', // Tím oải hương
];

export const EYE_COLORS = [
  '#8a481a', // Nâu hổ phách
  '#0ea5e9', // Lam ngọc biển
  '#10b981', // Lục bảo đầm sen
  '#8b5cf6', // Tím thạch anh
  '#e11d48', // Hồng ngọc ruby
  '#e69414', // Vàng nắng mai
];

export const CLOTH_COLORS = [
  '#0f9b8e', // Ngọc lam hồ câu
  '#2c62dc', // Xanh thủy thủ
  '#dc3252', // Đỏ san hô
  '#1d9a54', // Xanh rừng thông
  '#eba014', // Vàng nắng hạ
  '#7948e6', // Tím dạ quang
];

export type HairStyle =
  | 'short'
  | 'spiky'
  | 'swept'
  | 'bob'
  | 'wave'
  | 'long'
  | 'ponytail'
  | 'sidebraid'
  | 'twintails'
  | 'bun'
  | 'wolf'
  | 'hime'
  | 'bald';

export const HAIR_STYLES: { id: HairStyle; name: string }[] = [
  { id: 'short', name: 'Ngắn gọn' },
  { id: 'spiky', name: 'Tóc dựng' },
  { id: 'swept', name: 'Vuốt lệch' },
  { id: 'bob', name: 'Ngang vai' },
  { id: 'wave', name: 'Sóng lơi' },
  { id: 'long', name: 'Dài mượt' },
  { id: 'ponytail', name: 'Đuôi ngựa' },
  { id: 'sidebraid', name: 'Tết lệch' },
  { id: 'twintails', name: 'Hai bím' },
  { id: 'bun', name: 'Búi cao' },
  { id: 'wolf', name: 'Wolf Cut' },
  { id: 'hime', name: 'Tóc Hime' },
];

export type TopStyle =
  | 'angler_vest'
  | 'raincoat'
  | 'hawaii'
  | 'sundress_daisy'
  | 'cozy_knit'
  | 'captain_coat'
  | 'kimono_summer'
  | 'plaid_shirt'
  | 'cardigan'
  | 'bomber'
  | 'rainbow_rain'
  | 'hanbok'
  | 'sakura_kimono'
  | 'admiral_coat'
  | 'galaxy_tuxedo'
  | 'aurora_empress'
  | 'sunset_cloak'
  | 'nebula_coat'
  | 'master_jacket'
  | 'tunic'
  | 'tee'
  | 'hoodie'
  | 'jacket'
  | 'leather'
  | 'chain'
  | 'plate'
  | 'plate_dragon'
  | 'robe'
  | 'dress'
  | 'aodai'
  | 'sailor'
  | 'royal'
  | 'apron'
  | 'ribs'
  | 'blouse'
  | 'gown'
  | 'battledress'
  | 'idol'
  | 'street';

export type BottomStyle =
  | 'pants'
  | 'shorts'
  | 'skirt'
  | 'waders'
  | 'beach_shorts'
  | 'denim_skirt'
  | 'ripped_jeans'
  | 'sport_shorts'
  | 'plaid_skirt'
  | 'mermaid_skirt'
  | 'imperial_silk'
  | 'nebula_skirt'
  | 'sunset_silk'
  | 'starfall_silk'
  | 'none';
export type ShoeStyle =
  | 'boots'
  | 'shoes'
  | 'sneakers'
  | 'rain_boots'
  | 'sandals'
  | 'shark_slides'
  | 'canvas'
  | 'neon_sneaker'
  | 'pearl_heels'
  | 'arctic_boots'
  | 'hermes_wings'
  | 'aurora_royal'
  | 'sunset_sandals'
  | 'starlight_boots'
  | 'none';
export type PauldronStyle = 'light' | 'knight' | 'shadow' | 'royal' | 'mithril' | 'valkyrie' | 'dragon' | 'celestial';

export interface AvatarLook {
  /** Danh tính nhân vật chibi vĩnh viễn gắn với tài khoản (không bao giờ đổi khi thay quần áo) */
  chibiId?: PlayableChibiId;
  /** ID chính xác của từng món áo/quần/giày đang mặc (null = để trống -> hiện lớp nền gốc) */
  equippedCosmetics?: {
    top?: string | null;
    bottom?: string | null;
    shoes?: string | null;
  };
  female: boolean;
  skin: string;
  eyes: string;
  eyeStyle?: EyeStyle;
  hair: { style: HairStyle; color: string };
  top: { style: TopStyle; color: string; trim?: string };
  bottom: { style: BottomStyle; color: string; trim?: string };
  shoes: { style: ShoeStyle; color: string };
  cape?: string;
  scarf?: string;
  socks?: string;
  inner?: string;
  hat?: string;
  helm?: string;
  pauldrons?: PauldronStyle;
  crest?: string;
  gauntlets?: string;
  greaves?: string;
  neck?: string;
  ear?: string;
  face?: string;
  back?: string | null;
  wings?: string | null;
  pet?: string | null;
  beard?: string;
  ears?: 'goblin' | 'small';
  tusks?: boolean;
  skeleton?: boolean;
  glowEyes?: boolean;
}

// ---------------------------------------------------------------- đồ → hình (giáp & toàn bộ 100+ trang phục)

const ARMOR_LOOK: Record<string, Partial<AvatarLook>> = {
  leather: {
    top: { style: 'leather', color: '#78350f', trim: '#f59e0b' },
    bottom: { style: 'pants', color: '#27272a' },
    shoes: { style: 'boots', color: '#451a03' },
    cape: '#3f2305',
    pauldrons: 'light',
    crest: '#fbbf24',
    gauntlets: '#92400e',
    greaves: '#78350f',
    helm: 'helm_wolf',
  },
  chain: {
    top: { style: 'chain', color: '#64748b', trim: '#e2e8f0' },
    bottom: { style: 'pants', color: '#1e293b' },
    shoes: { style: 'boots', color: '#334155' },
    cape: '#1d4ed8',
    pauldrons: 'knight',
    crest: '#38bdf8',
    gauntlets: '#94a3b8',
    greaves: '#64748b',
    helm: 'helm_knight',
  },
  shadow_armor: {
    top: { style: 'plate_dragon', color: '#1e1b4b', trim: '#a855f7' },
    bottom: { style: 'pants', color: '#090d16' },
    shoes: { style: 'boots', color: '#312e81' },
    cape: '#0f172a',
    pauldrons: 'shadow',
    crest: '#e879f9',
    gauntlets: '#4c1d95',
    greaves: '#312e81',
    helm: 'helm_shadow',
  },
  steel: {
    top: { style: 'plate', color: '#94a3b8', trim: '#fbbf24' },
    bottom: { style: 'pants', color: '#334155' },
    shoes: { style: 'boots', color: '#475569' },
    cape: '#991b1b',
    pauldrons: 'royal',
    crest: '#ef4444',
    gauntlets: '#cbd5e1',
    greaves: '#94a3b8',
    helm: 'helm_royal',
  },
  mithril: {
    top: { style: 'plate', color: '#0284c7', trim: '#e0f2fe' },
    bottom: { style: 'pants', color: '#0c4a6e' },
    shoes: { style: 'boots', color: '#0369a1' },
    cape: '#075985',
    pauldrons: 'mithril',
    crest: '#67e8f9',
    gauntlets: '#7dd3fc',
    greaves: '#38bdf8',
    helm: 'helm_mithril',
  },
  valkyrie_armor: {
    top: { style: 'plate', color: '#f8fafc', trim: '#fbbf24' },
    bottom: { style: 'pants', color: '#334155' },
    shoes: { style: 'boots', color: '#eab308' },
    cape: '#be123c',
    pauldrons: 'valkyrie',
    crest: '#38bdf8',
    gauntlets: '#fde047',
    greaves: '#f8fafc',
    helm: 'helm_valkyrie',
  },
  dragon_armor: {
    top: { style: 'plate_dragon', color: '#991b1b', trim: '#fbbf24' },
    bottom: { style: 'pants', color: '#450a0a' },
    shoes: { style: 'boots', color: '#7f1d1d' },
    cape: '#ea580c',
    pauldrons: 'dragon',
    crest: '#fde047',
    gauntlets: '#dc2626',
    greaves: '#b91c1c',
    helm: 'helm_dragon',
  },
  celestial_armor: {
    top: { style: 'plate_dragon', color: '#312e81', trim: '#fde047' },
    bottom: { style: 'pants', color: '#1e1b4b' },
    shoes: { style: 'boots', color: '#eab308' },
    cape: '#4c1d95',
    pauldrons: 'celestial',
    crest: '#67e8f9',
    gauntlets: '#fde047',
    greaves: '#c084fc',
    helm: 'helm_celestial',
  },
};

function femaleArmor(a: Partial<AvatarLook>): Partial<AvatarLook> {
  if (!a.top) return a;
  const softT = a.top.style === 'tunic' || a.top.style === 'leather' || a.top.style === 'jacket';
  return {
    ...a,
    top: { ...a.top, style: a.top.style === 'tunic' ? 'idol' : softT ? a.top.style : 'battledress' },
    bottom: softT ? { style: 'skirt', color: a.bottom?.color ?? '#1e293b' } : { style: 'none', color: '#000' },
  };
}

type LookPatch = Partial<AvatarLook>;
type GenderedPatch = { m: LookPatch; f: LookPatch };
const isGendered = (x: LookPatch | GenderedPatch): x is GenderedPatch => 'm' in x && 'f' in x;

export const COSMETIC_LOOK: Record<string, LookPatch | GenderedPatch> = {
  // ---------------- áo câu cá & cozy hiện đại
  top_angler_vest: { top: { style: 'angler_vest', color: '#839162', trim: '#dca43d' }, inner: '#fcfaf4' },
  top_raincoat: { top: { style: 'raincoat', color: '#f8d247', trim: '#e08e1b' }, inner: '#fefce8' },
  top_hawaii: { top: { style: 'hawaii', color: '#12a8a5', trim: '#fb7185' }, inner: '#ffffff' },
  top_sundress_daisy: {
    top: { style: 'sundress_daisy', color: '#fde98c', trim: '#60a5fa' },
    inner: '#ffffff',
  },
  top_cozy_knit: { top: { style: 'cozy_knit', color: '#f5ecda', trim: '#c24964' } },
  top_captain_coat: { top: { style: 'captain_coat', color: '#1e3a5f', trim: '#f4c542' }, inner: '#ffffff' },
  top_kimono_summer: { top: { style: 'kimono_summer', color: '#2b4f92', trim: '#f472b6' } },

  // ---------------- áo thời trang kinh điển
  top_tee: { top: { style: 'tee', color: '#f9f8f4', trim: '#0f9b8e' } },
  top_hoodie: { top: { style: 'hoodie', color: '#dd4a40', trim: '#faf7f0' } },
  top_sailor: { top: { style: 'sailor', color: '#fbfbf9', trim: '#1f449c' } },
  top_suit: { top: { style: 'jacket', color: '#252b3d', trim: '#f8fafc' } },
  top_aodai: { top: { style: 'aodai', color: '#dc354a', trim: '#f4c430' }, bottom: { style: 'pants', color: '#faf8f2' } },
  top_royal: {
    m: { top: { style: 'royal', color: '#6b3ca4', trim: '#f4c430' }, cape: '#be2a36' },
    f: { top: { style: 'gown', color: '#6b3ca4', trim: '#f4c430' }, bottom: { style: 'none', color: '#000' }, cape: '#be2a36' },
  },
  top_tee_green: { top: { style: 'tee', color: '#4cb864', trim: '#faf8f2' } },
  top_apron: { top: { style: 'apron', color: '#faf7f0', trim: '#dd5550' } },
  top_hoodie_black: { top: { style: 'hoodie', color: '#262a36', trim: '#38bdf8' } },
  top_denim: { top: { style: 'jacket', color: '#4a72ad', trim: '#e0eeff' } },
  top_aodai_white: { top: { style: 'aodai', color: '#fafaf8', trim: '#7dd3fc' }, bottom: { style: 'pants', color: '#f8fafc' } },
  top_dress: { top: { style: 'dress', color: '#f59bc4', trim: '#ffffff' }, bottom: { style: 'none', color: '#000' } },
  top_mage: {
    m: { top: { style: 'robe', color: '#3b5ec0', trim: '#e2e8f0' }, bottom: { style: 'none', color: '#000' } },
    f: { top: { style: 'gown', color: '#3b5ec0', trim: '#e2e8f0' }, bottom: { style: 'none', color: '#000' } },
  },
  top_shadow: {
    m: { top: { style: 'robe', color: '#201e2e', trim: '#a855f7' }, bottom: { style: 'none', color: '#000' }, cape: '#181326' },
    f: { top: { style: 'gown', color: '#201e2e', trim: '#a855f7' }, bottom: { style: 'none', color: '#000' }, cape: '#181326' },
  },
  top_queen: { top: { style: 'aodai', color: '#f4c430', trim: '#c8302a' }, bottom: { style: 'pants', color: '#fdf5df' } },
  top_dragonrobe: {
    m: { top: { style: 'royal', color: '#c8302a', trim: '#f4c430' }, cape: '#f4c430' },
    f: { top: { style: 'gown', color: '#c8302a', trim: '#f4c430' }, bottom: { style: 'none', color: '#000' }, cape: '#f4c430' },
  },
  top_holy: {
    m: { top: { style: 'plate', color: '#f8fafc', trim: '#f4c430' }, cape: '#ffffff' },
    f: { top: { style: 'battledress', color: '#f8fafc', trim: '#f4c430' }, bottom: { style: 'none', color: '#000' }, cape: '#ffffff' },
  },
  top_aodai_nam: { top: { style: 'aodai', color: '#1e3a8a', trim: '#f4c430' }, bottom: { style: 'pants', color: '#f8fafc' } },
  top_prince: { top: { style: 'royal', color: '#f8fafc', trim: '#f4c430' }, cape: '#2563eb' },
  top_blouse: { top: { style: 'blouse', color: '#f9a8d4', trim: '#ffffff' } },
  top_princess: { top: { style: 'gown', color: '#f49ac2', trim: '#fff7fb' }, bottom: { style: 'none', color: '#000' } },

  // ---------------- áo thời trang mở rộng (boutique)
  top_plaid_shirt: { top: { style: 'plaid_shirt', color: '#d94848', trim: '#1e3a5f' }, inner: '#fffbeb' },
  top_cardigan_cream: { top: { style: 'cardigan', color: '#f5ead6', trim: '#c98a5b' }, inner: '#ffffff' },
  top_bomber_street: { top: { style: 'bomber', color: '#0f766e', trim: '#f8fafc' }, inner: '#1e293b' },
  top_rainbow_rain: { top: { style: 'rainbow_rain', color: '#38bdf8', trim: '#f472b6' }, inner: '#fef08a' },
  top_hanbok_royal: {
    top: { style: 'hanbok', color: '#fb7185', trim: '#f4c430' },
    inner: '#0d9488',
    bottom: { style: 'none', color: '#000' },
  },
  top_sakura_kimono: {
    m: { top: { style: 'sakura_kimono', color: '#be185d', trim: '#f4c430' }, bottom: { style: 'none', color: '#000' } },
    f: { top: { style: 'sakura_kimono', color: '#f9a8d4', trim: '#dc2626' }, bottom: { style: 'none', color: '#000' } },
  },
  top_admiral_coat: {
    top: { style: 'admiral_coat', color: '#f8fafc', trim: '#f4c430' },
    inner: '#0f294a',
    cape: '#0f294a',
  },
  top_galaxy_tuxedo: {
    m: { top: { style: 'galaxy_tuxedo', color: '#1e1b4b', trim: '#38bdf8' }, inner: '#e0f2fe', cape: '#312e81' },
    f: {
      top: { style: 'galaxy_tuxedo', color: '#1e1b4b', trim: '#c084fc' },
      inner: '#e0f2fe',
      bottom: { style: 'none', color: '#000' },
      cape: '#312e81',
    },
  },
  top_aurora_empress: {
    m: {
      top: { style: 'aurora_empress', color: '#e0f7fa', trim: '#fde047' },
      inner: '#67e8f9',
      bottom: { style: 'none', color: '#000' },
      cape: '#06b6d4',
    },
    f: {
      top: { style: 'aurora_empress', color: '#f0fdfa', trim: '#fde047' },
      inner: '#c084fc',
      bottom: { style: 'none', color: '#000' },
      cape: '#22d3ee',
    },
  },
  // ---------------- 3 bộ sưu tập cao cấp / sự kiện (Phase 3)
  top_sunset_cloak: {
    m: {
      top: { style: 'sunset_cloak', color: '#f97316', trim: '#fde047' },
      inner: '#fff7ed',
      cape: '#e11d48',
    },
    f: {
      top: { style: 'sunset_cloak', color: '#fb7185', trim: '#fde047' },
      inner: '#fffbeb',
      cape: '#f97316',
    },
  },
  top_nebula_coat: {
    m: {
      top: { style: 'nebula_coat', color: '#1e1b4b', trim: '#67e8f9' },
      inner: '#e0f2fe',
      cape: '#312e81',
    },
    f: {
      top: { style: 'nebula_coat', color: '#2e1065', trim: '#e879f9' },
      inner: '#f5f3ff',
      cape: '#1e1b4b',
    },
  },
  top_master_jacket: {
    top: { style: 'master_jacket', color: '#0f4c5c', trim: '#f4c430' },
    inner: '#fffdf7',
  },
  // ---------------- 🎁 Độc Quyền Mở Hộp Thời Trang
  top_jade_emperor_robe: {
    m: {
      top: { style: 'royal', color: '#065f46', trim: '#fde047' },
      inner: '#6ee7b7',
      cape: '#0ea5e9',
    },
    f: {
      top: { style: 'aurora_empress', color: '#047857', trim: '#fde047' },
      inner: '#a7f3d0',
      bottom: { style: 'none', color: '#000' },
      cape: '#10b981',
    },
  },
  top_crimson_moon_kimono: {
    m: {
      top: { style: 'sakura_kimono', color: '#7f1d1d', trim: '#fde047' },
      inner: '#fecdd3',
      cape: '#4c0519',
    },
    f: {
      top: { style: 'sakura_kimono', color: '#9f1239', trim: '#fde047' },
      inner: '#fff1f2',
      bottom: { style: 'none', color: '#000' },
      cape: '#881337',
    },
  },
  top_phantom_corsair: {
    top: { style: 'admiral_coat', color: '#111827', trim: '#38bdf8' },
    inner: '#e0f2fe',
    cape: '#1e1b4b',
  },

  // ---------------- quần / váy
  bottom_waders: { bottom: { style: 'waders', color: '#4f6a49', trim: '#d4a359' } },
  bottom_beach_shorts: { bottom: { style: 'beach_shorts', color: '#0ea5c6', trim: '#fef08a' } },
  bottom_denim_skirt: { bottom: { style: 'denim_skirt', color: '#4d76b2', trim: '#e4f0ff' } },
  bottom_cargo: { bottom: { style: 'pants', color: '#6b7a4a', trim: '#4b5732' } },
  bottom_jeans: { bottom: { style: 'pants', color: '#3f67a3', trim: '#98bce8' } },
  bottom_shorts: { bottom: { style: 'shorts', color: '#ca9a64' } },
  bottom_skirt: { bottom: { style: 'skirt', color: '#f486b8', trim: '#fff1f6' } },
  bottom_black: { bottom: { style: 'pants', color: '#262b38' } },
  bottom_khaki: { bottom: { style: 'pants', color: '#ccb586' } },
  bottom_pleat: { bottom: { style: 'skirt', color: '#223e8c', trim: '#ffffff' } },
  bottom_white: { bottom: { style: 'pants', color: '#f7f7f3' } },
  bottom_gown: { bottom: { style: 'skirt', color: '#6d3ba8', trim: '#f4c430' } },
  bottom_sport_shorts: { bottom: { style: 'sport_shorts', color: '#1e293b', trim: '#38bdf8' } },
  bottom_ripped_jeans: { bottom: { style: 'ripped_jeans', color: '#3b6ea5', trim: '#e2e8f0' } },
  bottom_plaid_skirt: { bottom: { style: 'plaid_skirt', color: '#b91c3a', trim: '#fef08a' } },
  bottom_mermaid_skirt: { bottom: { style: 'mermaid_skirt', color: '#14b8a6', trim: '#f0abfc' } },
  bottom_imperial_silk: { bottom: { style: 'imperial_silk', color: '#7f1d1d', trim: '#f4c430' } },
  bottom_nebula_skirt: { bottom: { style: 'nebula_skirt', color: '#312e81', trim: '#38bdf8' } },
  bottom_sunset_silk: {
    m: { bottom: { style: 'sunset_silk', color: '#c2410c', trim: '#fde047' } },
    f: { bottom: { style: 'sunset_silk', color: '#fb7185', trim: '#fde047' } },
  },
  bottom_starfall_silk: {
    m: { bottom: { style: 'starfall_silk', color: '#1e1b4b', trim: '#67e8f9' } },
    f: { bottom: { style: 'starfall_silk', color: '#312e81', trim: '#67e8f9' } },
  },
  bottom_jade_dragon_silk: {
    m: { bottom: { style: 'imperial_silk', color: '#065f46', trim: '#fde047' } },
    f: { bottom: { style: 'imperial_silk', color: '#047857', trim: '#fde047' } },
  },
  bottom_moonlight_tulle: { bottom: { style: 'nebula_skirt', color: '#881337', trim: '#fbcfe8' } },
  bottom_corsair_trousers: { bottom: { style: 'pants', color: '#1e293b', trim: '#f4c430' } },

  // ---------------- giày / ủng
  shoes_rain_boots: { shoes: { style: 'rain_boots', color: '#f8d247' } },
  shoes_sandals: { shoes: { style: 'sandals', color: '#c98e55' } },
  shoes_sneaker: { shoes: { style: 'sneakers', color: '#f8fafc' } },
  shoes_boots: { shoes: { style: 'boots', color: '#7c4c2c' } },
  shoes_loafer: { shoes: { style: 'shoes', color: '#4e2d1d' } },
  shoes_gold: { shoes: { style: 'shoes', color: '#f4c430' } },
  shoes_red: { shoes: { style: 'shoes', color: '#dc2638' } },
  shoes_black: { shoes: { style: 'boots', color: '#252832' } },
  shoes_glass: { shoes: { style: 'shoes', color: '#bae6fd' } },
  shoes_shark_slides: { shoes: { style: 'shark_slides', color: '#38bdf8' } },
  shoes_canvas_cream: { shoes: { style: 'canvas', color: '#f5efe2' } },
  shoes_neon_sneaker: { shoes: { style: 'neon_sneaker', color: '#18181b' } },
  shoes_pearl_heels: { shoes: { style: 'pearl_heels', color: '#fff1f5' } },
  shoes_arctic_boots: { shoes: { style: 'arctic_boots', color: '#60a5fa' } },
  shoes_hermes_wings: { shoes: { style: 'hermes_wings', color: '#f4c430' } },
  shoes_aurora_royal: { shoes: { style: 'aurora_royal', color: '#67e8f9' } },
  shoes_sunset_sandals: { shoes: { style: 'sunset_sandals', color: '#fb923c' } },
  shoes_starlight_boots: { shoes: { style: 'starlight_boots', color: '#312e81' } },
  shoes_cloud_stepper: { shoes: { style: 'aurora_royal', color: '#34d399' } },
  shoes_ruby_slippers: { shoes: { style: 'pearl_heels', color: '#e11d48' } },
};

export const NECK_COLOR: Record<string, [string, string]> = {
  neck_gold: ['#f4c430', '#fff4b8'],
  neck_ruby: ['#f4c430', '#e83042'],
  neck_jade: ['#e8edf5', '#34d399'],
  neck_diamond: ['#e8f4ff', '#7dd3fc'],
  neck_shell: ['#ead6bc', '#f9a8d4'],
  neck_silver: ['#cbd5e1', '#f8fafc'],
  neck_pearl_strand: ['#fffdf8', '#e0f2fe'],
  neck_ocean_heart: ['#e0f2fe', '#0284c7'],
  neck_sun_crystal: ['#fbbf24', '#fb7185'],
  neck_dragon_pearl: ['#fde047', '#10b981'],
};

export const EAR_COLOR: Record<string, string> = {
  ear_gold: '#f4c430',
  ear_pearl: '#fcfbf7',
  ear_silver: '#cbd5e1',
  ear_ruby: '#e83042',
  ear_star: '#7fe8ff',
  ear_diamond: '#bae6fd',
  ear_coral_drop: '#fb7185',
  ear_astral_drop: '#c084fc',
  ear_eclipse_crystal: '#fde047',
};

export const FACE_STYLE: Record<string, [string, string]> = {
  face_angler_shades: ['#1e293b', '#06b6d4'],
  face_round: ['#8a5a32', '#dff4ff'],
  face_sun: ['#1e1b28', '#27293c'],
  face_heart: ['#ec4899', '#f9a8d4'],
  face_star: ['#f59e0b', '#fef08a'],
  face_gold: ['#eab308', '#e0f2fe'],
  face_cat_eye: ['#be185d', '#fbcfe8'],
  face_venice_mask: ['#f4c430', '#4c1d95'],
  face_aurora_shades: ['#f4c430', '#22d3ee'],
  face_celestial_monocle: ['#fde047', '#38bdf8'],
};

export interface LookInput {
  chibiId?: PlayableChibiId | string | null;
  gender: 'm' | 'f';
  skin: number;
  hair: number;
  hairStyle: HairStyle;
  eyes: number;
  eyeStyle?: string;
  cloth: number;
  armor: string | null;
  cosmetics: Partial<
    Record<'hat' | 'top' | 'bottom' | 'shoes' | 'neck' | 'ear' | 'face' | 'back' | 'wings' | 'pet', string | null>
  >;
}

const VALID_PLAYABLE_CHIBI_IDS = new Set<PlayableChibiId>([
  'f_lotus',
  'f_angler',
  'f_sailor',
  'f_rainy',
  'f_kimono',
  'f_cozy',
  'm_angler',
  'm_sailor',
  'm_rainy',
  'm_aloha',
  'm_captain',
  'm_casual',
]);

export function cosmeticPatch(id: string, female: boolean): LookPatch | undefined {
  const p = COSMETIC_LOOK[id];
  if (!p) return undefined;
  return isGendered(p) ? (female ? p.f : p.m) : p;
}

const VALID_EYE_STYLES = new Set<EyeStyle>(['sparkle', 'cool', 'gentle', 'cheerful']);
function normalizeEyeStyle(s?: string): EyeStyle {
  return s && VALID_EYE_STYLES.has(s as EyeStyle) ? (s as EyeStyle) : 'sparkle';
}

const OUTFIT_F = [
  { bow: '#fb7185', skirt: '#234f6b' },
  { bow: '#f43f5e', skirt: '#223e8a' },
  { bow: '#fde047', skirt: '#7f202a' },
  { bow: '#f472b6', skirt: '#1a5634' },
  { bow: '#0ea5e9', skirt: '#783c18' },
  { bow: '#f9a8d4', skirt: '#411b6e' },
];
const OUTFIT_M = [
  { scarf: '#f4c430', print: '#0f9b8e' },
  { scarf: '#f4c430', print: '#2c62dc' },
  { scarf: '#f8fafc', print: '#dc3252' },
  { scarf: '#fb923c', print: '#1d9a54' },
  { scarf: '#0ea5e9', print: '#d97706' },
  { scarf: '#fde047', print: '#7948e6' },
];

export function lookOf(i: LookInput): AvatarLook {
  const female = i.gender === 'f';
  const cloth = CLOTH_COLORS[i.cloth] ?? CLOTH_COLORS[0];
  const of = OUTFIT_F[i.cloth] ?? OUTFIT_F[0];
  const om = OUTFIT_M[i.cloth] ?? OUTFIT_M[0];
  let look: AvatarLook = {
    chibiId:
      i.chibiId && VALID_PLAYABLE_CHIBI_IDS.has(i.chibiId as PlayableChibiId)
        ? (i.chibiId as PlayableChibiId)
        : undefined,
    equippedCosmetics: {
      top: i.cosmetics.top ?? null,
      bottom: i.cosmetics.bottom ?? null,
      shoes: i.cosmetics.shoes ?? null,
    },
    female,
    skin: SKIN_TONES[i.skin] ?? SKIN_TONES[1],
    eyes: EYE_COLORS[i.eyes] ?? EYE_COLORS[0],
    eyeStyle: normalizeEyeStyle(i.eyeStyle),
    hair: { style: (i.hairStyle || 'short') as HairStyle, color: HAIR_COLORS[i.hair] ?? HAIR_COLORS[0] },
    top: female ? { style: 'idol', color: cloth, trim: of.bow } : { style: 'street', color: cloth, trim: om.print },
    inner: '#fcfbf7',
    bottom: female
      ? { style: 'skirt', color: of.skirt, trim: '#ffffff' }
      : { style: 'pants', color: '#2b3e58', trim: '#84a8d9' },
    shoes: female ? { style: 'shoes', color: '#4c262a' } : { style: 'sneakers', color: '#f8fafc' },
    socks: female ? '#ffffff' : undefined,
    scarf: female ? undefined : om.scarf,
  };
  if (i.armor && ARMOR_LOOK[i.armor]) {
    look = { ...look, ...(female ? femaleArmor(ARMOR_LOOK[i.armor]) : ARMOR_LOOK[i.armor]) };
    look.scarf = undefined;
  }
  for (const slot of ['top', 'bottom', 'shoes'] as const) {
    const id = i.cosmetics[slot];
    const patch = id ? cosmeticPatch(id, female) : undefined;
    if (patch) {
      look = { ...look, ...patch };
      if (slot === 'top') look.scarf = undefined;
    }
  }
  if (['gown', 'robe', 'kimono_summer', 'hanbok', 'sakura_kimono', 'aurora_empress'].includes(look.top.style)) {
    look.socks = undefined;
  }
  if (look.top.style === 'galaxy_tuxedo' && female) look.socks = undefined;
  if (
    look.bottom.style === 'waders' ||
    look.bottom.style === 'mermaid_skirt' ||
    look.bottom.style === 'nebula_skirt' ||
    look.bottom.style === 'sunset_silk' ||
    look.bottom.style === 'starfall_silk' ||
    [
      'rain_boots',
      'sandals',
      'shark_slides',
      'pearl_heels',
      'hermes_wings',
      'arctic_boots',
      'aurora_royal',
      'sunset_sandals',
      'starlight_boots',
    ].includes(
      look.shoes.style,
    )
  ) {
    look.socks = undefined;
  }
  look.hat = i.cosmetics.hat ?? undefined;
  look.neck = i.cosmetics.neck ?? undefined;
  look.ear = i.cosmetics.ear ?? undefined;
  look.face = i.cosmetics.face ?? undefined;
  look.back = i.cosmetics.back ?? null;
  look.wings = i.cosmetics.wings ?? null;
  look.pet = i.cosmetics.pet ?? null;
  return look;
}

// ---------------------------------------------------------------- NPC & cư dân Hồ Thanh Bình

const base = (o: Partial<AvatarLook>): AvatarLook => ({
  female: false,
  skin: SKIN_TONES[1],
  eyes: EYE_COLORS[0],
  eyeStyle: 'sparkle',
  hair: { style: 'short', color: '#4e3628' },
  top: { style: 'tee', color: '#0f9b8e', trim: '#f8fafc' },
  bottom: { style: 'pants', color: '#3b4a5e' },
  shoes: { style: 'boots', color: '#4d301d' },
  ...o,
});

export const NPC_LOOKS: Record<string, AvatarLook> = {
  npc_fisher: base({
    skin: SKIN_TONES[2],
    eyes: EYE_COLORS[0],
    eyeStyle: 'gentle',
    hair: { style: 'short', color: '#e2e8f0' },
    beard: '#e2e8f0',
    top: { style: 'angler_vest', color: '#6f8254', trim: '#eab308' },
    inner: '#f8f5ec',
    bottom: { style: 'waders', color: '#4a6045', trim: '#d4a359' },
    shoes: { style: 'rain_boots', color: '#f8d247' },
    hat: 'hat_bucket_angler',
    back: 'back_creel',
  }),
  npc_hatter: base({
    female: true,
    skin: SKIN_TONES[0],
    eyes: EYE_COLORS[2],
    eyeStyle: 'sparkle',
    hair: { style: 'wave', color: '#7a4126' },
    top: { style: 'sundress_daisy', color: '#fde98c', trim: '#60a5fa' },
    inner: '#ffffff',
    bottom: { style: 'denim_skirt', color: '#4d76b2', trim: '#e0f2fe' },
    shoes: { style: 'sandals', color: '#c98e55' },
    hat: 'hat_sunhat_ribbon',
    ear: 'ear_pearl',
    neck: 'neck_shell',
  }),
  npc_boatman: base({
    skin: SKIN_TONES[3],
    eyes: EYE_COLORS[1],
    eyeStyle: 'cool',
    hair: { style: 'swept', color: '#64748b' },
    beard: '#94a3b8',
    top: { style: 'captain_coat', color: '#1e3a5f', trim: '#f4c542' },
    inner: '#ffffff',
    bottom: { style: 'pants', color: '#1e293b' },
    shoes: { style: 'boots', color: '#3b2416' },
    hat: 'hat_captain',
    back: 'back_lifebuoy',
  }),
  npc_fishmonger: base({
    female: true,
    skin: SKIN_TONES[1],
    eyes: EYE_COLORS[0],
    eyeStyle: 'cheerful',
    hair: { style: 'bun', color: '#4a2c18' },
    top: { style: 'apron', color: '#0d9488', trim: '#fef3c7' },
    inner: '#ffffff',
    bottom: { style: 'skirt', color: '#134e4a' },
    shoes: { style: 'sandals', color: '#8a5a2e' },
    ear: 'ear_pearl',
  }),
  npc_gachamaster: base({
    skin: SKIN_TONES[2],
    eyes: EYE_COLORS[1],
    eyeStyle: 'cool',
    hair: { style: 'wolf', color: '#1e293b' },
    beard: '#334155',
    top: { style: 'captain_coat', color: '#7c2d12', trim: '#facc15' },
    inner: '#fef9c3',
    bottom: { style: 'pants', color: '#1e293b' },
    shoes: { style: 'boots', color: '#451a03' },
    hat: 'hat_captain',
    neck: 'neck_shell',
  }),
  npc_enchanter: base({
    female: true,
    skin: SKIN_TONES[0],
    eyes: EYE_COLORS[2],
    eyeStyle: 'gentle',
    hair: { style: 'wave', color: '#312e81' },
    top: { style: 'robe', color: '#5b21b6', trim: '#e9d5ff' },
    inner: '#f5f3ff',
    bottom: { style: 'none', color: '#000' },
    ear: 'ear_pearl',
    neck: 'neck_diamond',
  }),
  npc_rodsmith: base({
    skin: SKIN_TONES[3],
    eyes: EYE_COLORS[0],
    eyeStyle: 'cheerful',
    hair: { style: 'spiky', color: '#292524' },
    beard: '#292524',
    top: { style: 'leather', color: '#9a3412', trim: '#fbbf24' },
    inner: '#fed7aa',
    bottom: { style: 'pants', color: '#292524' },
    shoes: { style: 'boots', color: '#451a03' },
    hat: 'hat_straw',
  }),
  npc_questkeeper: base({
    female: true,
    skin: SKIN_TONES[1],
    eyes: EYE_COLORS[1],
    eyeStyle: 'sparkle',
    hair: { style: 'ponytail', color: '#7c2d12' },
    top: { style: 'angler_vest', color: '#2563eb', trim: '#fde047' },
    inner: '#ffffff',
    bottom: { style: 'denim_skirt', color: '#1e3a8a' },
    shoes: { style: 'shoes', color: '#3b2416' },
    hat: 'hat_bucket_angler',
  }),
  npc_rankmaster: base({
    skin: SKIN_TONES[2],
    eyes: EYE_COLORS[1],
    eyeStyle: 'cool',
    hair: { style: 'swept', color: '#0f172a' },
    top: { style: 'jacket', color: '#0369a1', trim: '#facc15' },
    inner: '#f8fafc',
    bottom: { style: 'pants', color: '#0f172a' },
    shoes: { style: 'boots', color: '#1e293b' },
    face: 'face_gold',
  }),
  npc_guild: base({
    skin: SKIN_TONES[1],
    eyeStyle: 'gentle',
    hair: { style: 'bald', color: '#e8e8f0' },
    beard: '#e8e8f0',
    top: { style: 'robe', color: '#6d3ba8', trim: '#f4c430' },
    bottom: { style: 'none', color: '#000' },
  }),
  npc_merchant: base({
    female: true,
    eyeStyle: 'cheerful',
    hair: { style: 'bun', color: '#3b2416' },
    top: { style: 'apron', color: '#2f8f6a', trim: '#f4ecd8' },
    bottom: { style: 'skirt', color: '#5a3a24' },
  }),
  npc_smith: base({
    skin: SKIN_TONES[3],
    eyeStyle: 'cool',
    hair: { style: 'short', color: '#2b1b10' },
    beard: '#2b1b10',
    top: { style: 'leather', color: '#6a4228', trim: '#d97706' },
    bottom: { style: 'pants', color: '#3a3a42' },
  }),
  npc_armorer: base({
    eyeStyle: 'cool',
    hair: { style: 'wolf', color: '#4a3a2a' },
    top: { style: 'captain_coat', color: '#334155', trim: '#f4c430' },
    bottom: { style: 'pants', color: '#1e293b' },
    shoes: { style: 'boots', color: '#475569' },
  }),
  npc_rancher: base({
    eyeStyle: 'cheerful',
    hair: { style: 'short', color: '#8a5a2e' },
    beard: '#8a5a2e',
    top: { style: 'angler_vest', color: '#9a6b3c', trim: '#f4ecd8' },
    inner: '#fef3c7',
    bottom: { style: 'pants', color: '#3d5f9a' },
    hat: 'hat_straw',
  }),
  npc_kid: base({
    female: true,
    eyeStyle: 'cheerful',
    hair: { style: 'ponytail', color: '#3b2416' },
    eyes: EYE_COLORS[1],
    top: { style: 'raincoat', color: '#f8d247', trim: '#e08e1b' },
    bottom: { style: 'shorts', color: '#3f67a3' },
    shoes: { style: 'rain_boots', color: '#ef4444' },
  }),
  npc_jeweler: base({
    skin: SKIN_TONES[2],
    eyeStyle: 'cool',
    hair: { style: 'swept', color: '#cbd5e1' },
    beard: '#cbd5e1',
    top: { style: 'jacket', color: '#1e293b', trim: '#f4c430' },
    bottom: { style: 'pants', color: '#181822' },
    neck: 'neck_diamond',
    face: 'face_gold',
  }),
  npc_baker: base({
    female: true,
    skin: SKIN_TONES[1],
    eyeStyle: 'gentle',
    hair: { style: 'sidebraid', color: '#8a5a2e' },
    top: { style: 'apron', color: '#faf6ec', trim: '#f07c5a' },
    bottom: { style: 'skirt', color: '#f07c5a' },
    shoes: { style: 'shoes', color: '#8a3a2a' },
  }),
  npc_villager: base({
    female: true,
    eyeStyle: 'sparkle',
    hair: { style: 'wave', color: '#ebb93e' },
    eyes: EYE_COLORS[2],
    top: { style: 'sundress_daisy', color: '#fbcfe8', trim: '#ffffff' },
    bottom: { style: 'denim_skirt', color: '#4d76b2' },
    shoes: { style: 'sandals', color: '#a86b3a' },
  }),
  folk_angler: base({
    skin: SKIN_TONES[2],
    eyeStyle: 'cool',
    hair: { style: 'wolf', color: '#2b1b10' },
    top: { style: 'angler_vest', color: '#728557', trim: '#d9a441' },
    inner: '#faf7f0',
    bottom: { style: 'waders', color: '#4f6a49', trim: '#d4a359' },
    shoes: { style: 'rain_boots', color: '#f8d247' },
    hat: 'hat_bucket_angler',
    back: 'back_tackle_pack',
  }),
  folk_boy: base({
    skin: SKIN_TONES[0],
    eyeStyle: 'cheerful',
    hair: { style: 'spiky', color: '#2b1b10' },
    eyes: EYE_COLORS[1],
    top: { style: 'hawaii', color: '#12a8a5', trim: '#fb7185' },
    inner: '#ffffff',
    bottom: { style: 'beach_shorts', color: '#0284c7', trim: '#fef08a' },
    shoes: { style: 'sandals', color: '#c98e55' },
    hat: 'hat_cap',
    back: 'back_shark_pack',
  }),
  folk_girl: base({
    female: true,
    skin: SKIN_TONES[0],
    eyeStyle: 'sparkle',
    hair: { style: 'sidebraid', color: '#7a3e1d' },
    eyes: EYE_COLORS[3],
    top: { style: 'sailor', color: '#fbfbf9', trim: '#2563eb' },
    bottom: { style: 'skirt', color: '#1e3a8a', trim: '#ffffff' },
    shoes: { style: 'shoes', color: '#be123c' },
    socks: '#ffffff',
    hat: 'hat_cat_ears',
    back: 'back_creel',
  }),
  folk_lady: base({
    female: true,
    skin: SKIN_TONES[0],
    eyeStyle: 'gentle',
    hair: { style: 'hime', color: '#252a3b' },
    eyes: EYE_COLORS[0],
    top: { style: 'aodai', color: '#dc354a', trim: '#f4c430' },
    bottom: { style: 'pants', color: '#faf8f2' },
    shoes: { style: 'shoes', color: '#be123c' },
    hat: 'hat_nonla',
  }),
  folk_gent: base({
    skin: SKIN_TONES[1],
    eyeStyle: 'cool',
    hair: { style: 'swept', color: '#2b1b10' },
    eyes: EYE_COLORS[1],
    top: { style: 'cozy_knit', color: '#f5ecda', trim: '#0f9b8e' },
    bottom: { style: 'pants', color: '#27303f' },
    shoes: { style: 'shoes', color: '#3b2416' },
    face: 'face_angler_shades',
    back: 'back_rod_tube',
  }),
  folk_farmer: base({
    skin: SKIN_TONES[2],
    hair: { style: 'short', color: '#4a3a2a' },
    top: { style: 'apron', color: '#5fbf5a', trim: '#c8955a' },
    bottom: { style: 'pants', color: '#5a4028' },
    shoes: { style: 'boots', color: '#4a2e18' },
    hat: 'hat_straw',
  }),
  folk_miner: base({
    skin: SKIN_TONES[3],
    eyeStyle: 'cool',
    hair: { style: 'short', color: '#2b1b10' },
    beard: '#4a3a2a',
    top: { style: 'cozy_knit', color: '#b45309', trim: '#fef3c7' },
    bottom: { style: 'pants', color: '#3a3a48' },
    shoes: { style: 'boots', color: '#2a1a10' },
    hat: 'hat_beanie',
  }),
  folk_rookie: base({
    skin: SKIN_TONES[1],
    eyeStyle: 'cheerful',
    hair: { style: 'spiky', color: '#c8402f' },
    eyes: EYE_COLORS[1],
    top: { style: 'raincoat', color: '#f8d247', trim: '#e08e1b' },
    bottom: { style: 'pants', color: '#3f67a3' },
    shoes: { style: 'rain_boots', color: '#f8d247' },
  }),
  folk_huntress: base({
    female: true,
    skin: SKIN_TONES[0],
    eyeStyle: 'cool',
    hair: { style: 'ponytail', color: '#ebb93e' },
    eyes: EYE_COLORS[2],
    top: { style: 'kimono_summer', color: '#2b4f92', trim: '#f472b6' },
    bottom: { style: 'none', color: '#000' },
    shoes: { style: 'sandals', color: '#c98e55' },
  }),
  folk_knight: base({
    skin: SKIN_TONES[1],
    eyeStyle: 'cool',
    hair: { style: 'short', color: '#ebb93e' },
    eyes: EYE_COLORS[1],
    top: { style: 'chain', color: '#a9b0ba', trim: '#3d6fd1' },
    bottom: { style: 'pants', color: '#3a3a48' },
    shoes: { style: 'boots', color: '#5a5f69' },
    cape: '#3d6fd1',
    hat: 'hat_knight',
  }),
  folk_mage: base({
    female: true,
    skin: SKIN_TONES[0],
    eyeStyle: 'sparkle',
    hair: { style: 'long', color: '#ef6ca2' },
    eyes: EYE_COLORS[3],
    top: { style: 'robe', color: '#6b3ca4', trim: '#f4c430' },
    bottom: { style: 'none', color: '#000' },
    shoes: { style: 'shoes', color: '#4a2478' },
    hat: 'hat_wizard',
  }),
  folk_paladin: base({
    skin: SKIN_TONES[0],
    eyeStyle: 'gentle',
    hair: { style: 'swept', color: '#e8e8f0' },
    eyes: EYE_COLORS[1],
    top: { style: 'plate', color: '#d8dce4', trim: '#f4c430' },
    bottom: { style: 'pants', color: '#4a4f5a' },
    shoes: { style: 'boots', color: '#8a8f99' },
    cape: '#7b3fa0',
    hat: 'hat_crown',
  }),
  folk_dragonslayer: base({
    skin: SKIN_TONES[1],
    eyeStyle: 'cool',
    hair: { style: 'wolf', color: '#e8e8f0' },
    eyes: EYE_COLORS[4],
    top: { style: 'plate_dragon', color: '#c8302a', trim: '#f4c430' },
    bottom: { style: 'pants', color: '#5a1a14' },
    shoes: { style: 'boots', color: '#2a1a14' },
    cape: '#f2a020',
  }),
  goblin: base({
    skin: '#6fae3c',
    eyes: '#e8302a',
    glowEyes: true,
    hair: { style: 'bald', color: '#3e5e24' },
    ears: 'goblin',
    top: { style: 'leather', color: '#7a5a3a', trim: '#4a3020' },
    bottom: { style: 'shorts', color: '#5a4028' },
    shoes: { style: 'none', color: '#000' },
  }),
  skeleton: base({
    skin: '#e8e4d8',
    eyes: '#ff3a3a',
    glowEyes: true,
    skeleton: true,
    hair: { style: 'bald', color: '#e8e4d8' },
    top: { style: 'ribs', color: '#e8e4d8' },
    bottom: { style: 'none', color: '#000' },
    shoes: { style: 'none', color: '#000' },
  }),
  orc: base({
    skin: '#7a9a5a',
    eyes: '#ffd23a',
    glowEyes: true,
    hair: { style: 'spiky', color: '#2a1a10' },
    ears: 'small',
    tusks: true,
    top: { style: 'leather', color: '#6b4a2b', trim: '#3a2a1a' },
    bottom: { style: 'pants', color: '#4a3a2a' },
  }),
  dark_knight: base({
    skin: '#3a3a48',
    eyes: '#c060ff',
    glowEyes: true,
    hair: { style: 'bald', color: '#1e1e28' },
    top: { style: 'plate', color: '#2a2a38', trim: '#8a3ad8' },
    bottom: { style: 'pants', color: '#1e1e28' },
    shoes: { style: 'boots', color: '#14141c' },
    cape: '#5a1a8a',
    hat: 'helm_dark',
  }),
};

export const AVATAR_KEYS = ['hero', ...Object.keys(NPC_LOOKS)];

// ---------------------------------------------------------------- màu sắc & bút vẽ cel-shaded hiện đại

export function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1, 7), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}
function rgb(h: string) {
  const n = parseInt(h.slice(1, 7), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
function mix(a: string, b: string, t: number) {
  const A = rgb(a);
  const B = rgb(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}
function rgba(h: string, a: number) {
  const [r, g, b] = rgb(h);
  return `rgba(${r},${g},${b},${a})`;
}
/** Lineart màu tinh tế chuẩn anime hiện đại — pha 52% về tím-espresso ấm #2c1b2e */
const inkOf = (col: string, amt = 0.52) => mix(col, PLUM_INK, amt);
/** Bóng cel-shaded hơi ngả tím-lạnh tạo chiều sâu trong trẻo */
const coolShadow = (col: string, amt = -32) => mix(shade(col, amt), '#301d3e', 0.14);

let c!: Ctx;
type Fill = string | CanvasGradient;
const M = (x: number, y: number) => c.moveTo(x, y);
const Ln = (x: number, y: number) => c.lineTo(x, y);
const Q = (a: number, b: number, x: number, y: number) => c.quadraticCurveTo(a, b, x, y);
const B = (a: number, b: number, d: number, e: number, x: number, y: number) => c.bezierCurveTo(a, b, d, e, x, y);

function ell(cx: number, cy: number, rx: number, ry: number, rot = 0) {
  c.beginPath();
  c.ellipse(cx, cy, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
}
function fill(col: Fill) {
  c.fillStyle = col;
  c.fill();
}
function ink(col: Fill, w = LW) {
  c.lineWidth = w;
  c.strokeStyle = col;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.stroke();
}
function paint(col: string, grad?: Fill | null, w = LW) {
  fill(grad ?? col);
  if (w > 0) ink(inkOf(col), w);
}
function vg(y0: number, y1: number, stops: [number, string][]) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  for (const [o, s] of stops) g.addColorStop(o, s);
  return g;
}
function soft(col: string, y0: number, y1: number, lt = 26, dk = -30) {
  return vg(y0, y1, [
    [0, shade(col, lt)],
    [0.48, col],
    [1, coolShadow(col, dk)],
  ]);
}
function shape(build: () => void, col: string, grad?: Fill | null, w = LW) {
  c.beginPath();
  build();
  c.closePath();
  paint(col, grad, w);
}
function line(build: () => void, col: string, w = LW) {
  c.beginPath();
  build();
  ink(col, w);
}
function dot(x: number, y: number, r: number, col: Fill) {
  c.beginPath();
  c.arc(x, y, Math.max(0.01, r), 0, Math.PI * 2);
  fill(col);
}
function oval(cx: number, cy: number, rx: number, ry: number, col: string, grad?: Fill | null, w = LW, rot = 0) {
  ell(cx, cy, rx, ry, rot);
  paint(col, grad, w);
}
function rr(x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2);
  M(x + r, y);
  Ln(x + w - r, y);
  Q(x + w, y, x + w, y + r);
  Ln(x + w, y + h - r);
  Q(x + w, y + h, x + w - r, y + h);
  Ln(x + r, y + h);
  Q(x, y + h, x, y + h - r);
  Ln(x, y + r);
  Q(x, y, x + r, y);
}
/** Lật gương quanh trục giữa CX (15) */
function both(fn: () => void) {
  fn();
  c.save();
  c.translate(FRAME_W, 0);
  c.scale(-1, 1);
  fn();
  c.restore();
}
function clipped(build: () => void, inner: () => void) {
  c.save();
  c.beginPath();
  build();
  c.closePath();
  c.clip();
  inner();
  c.restore();
}
function sparkle(x: number, y: number, r: number, col = '#ffffff') {
  c.beginPath();
  M(x, y - r);
  Q(x, y, x + r, y);
  Q(x, y, x, y + r);
  Q(x, y, x - r, y);
  Q(x, y, x, y - r);
  fill(col);
}
function flower5(x: number, y: number, r: number, petalCol: string, centerCol = '#facc15') {
  for (let k = 0; k < 5; k++) {
    const a = (k * Math.PI * 2) / 5 - Math.PI / 2;
    dot(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.54, petalCol);
  }
  dot(x, y, r * 0.4, centerCol);
}
function bow(x: number, y: number, s: number, col: string) {
  const lt = shade(col, 24);
  const g = vg(y - s * 1.2, y + s * 1.2, [
    [0, lt],
    [1, coolShadow(col, -26)],
  ]);
  shape(() => (M(x, y), Q(x - 1.55 * s, y - 1.15 * s, x - 1.75 * s, y), Q(x - 1.55 * s, y + 1.15 * s, x, y)), col, g, 0.24);
  shape(() => (M(x, y), Q(x + 1.55 * s, y - 1.15 * s, x + 1.75 * s, y), Q(x + 1.55 * s, y + 1.15 * s, x, y)), col, g, 0.24);
  oval(x, y, 0.42 * s, 0.44 * s, shade(col, -20), null, 0.2);
}

/**
 * Vẽ chi thể thuôn mượt 2 đoạn (vai → khuỷu → cổ tay, hoặc hông → gối → cổ chân)
 * tạo đường nét thanh thoát tự nhiên thay cho ống hình trụ cứng nhắc!
 */
function buildJointLimbPath(
  x0: number,
  y0: number,
  mx: number,
  my: number,
  x1: number,
  y1: number,
  r0: number,
  rm: number,
  r1: number,
) {
  const d0x = mx - x0;
  const d0y = my - y0;
  const l0 = Math.hypot(d0x, d0y) || 1;
  const n0x = -d0y / l0;
  const n0y = d0x / l0;

  const d1x = x1 - mx;
  const d1y = y1 - my;
  const l1 = Math.hypot(d1x, d1y) || 1;
  const n1x = -d1y / l1;
  const n1y = d1x / l1;

  let nmx = n0x + n1x;
  let nmy = n0y + n1y;
  const lm = Math.hypot(nmx, nmy) || 1;
  nmx /= lm;
  nmy /= lm;

  const a0 = Math.atan2(n0y, n0x);
  const a1 = Math.atan2(n1y, n1x);

  c.arc(x0, y0, r0, a0, a0 + Math.PI, false);
  Q(mx - nmx * rm, my - nmy * rm, x1 - n1x * r1, y1 - n1y * r1);
  c.arc(x1, y1, r1, a1 + Math.PI, a1, false);
  Q(mx + nmx * rm, my + nmy * rm, x0 + n0x * r0, y0 + n0y * r0);
}

function drawJointLimb(
  x0: number,
  y0: number,
  mx: number,
  my: number,
  x1: number,
  y1: number,
  r0: number,
  rm: number,
  r1: number,
  col: string,
  grad?: Fill | null,
  w = LW,
) {
  c.beginPath();
  buildJointLimbPath(x0, y0, mx, my, x1, y1, r0, rm, r1);
  c.closePath();
  paint(col, grad ?? soft(col, Math.min(y0, y1) - r0, Math.max(y0, y1) + r1, 20, -24), w);
}

function drawTaperSeg(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  r0: number,
  r1: number,
  col: string,
  grad?: Fill | null,
  w = LW,
) {
  drawJointLimb(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2, x1, y1, r0, (r0 + r1) / 2, r1, col, grad, w);
}

// ---------------------------------------------------------------- hàm vẽ chính

/**
 * Vẽ 1 khung nhân vật chibi anime hiện đại vào (ox, oy) theo pixel canvas — f: 0 đứng, 1 & 2 bước chân.
 * Lưới logic 30×46 (không dùng outlineFrame viền đen dày; mọi lớp đều cel-shaded sắc nét).
 */
export function drawAvatar(
  ctx: Ctx,
  ox: number,
  oy: number,
  L: AvatarLook,
  dir: Dir,
  f: number,
  res = 1,
  opts?: AvatarDrawOpts,
) {
  const prev = c;
  c = ctx;
  try {
    c.save();
    c.translate(ox, oy);
    c.scale(res, res);
    c.beginPath();
    c.rect(0, 0, FRAME_W, FRAME_H);
    c.clip();

    const up = dir === 'up';
    const side = dir === 'side';
    const pose: AvatarPose = opts?.pose ?? 'idle';
    const breath = opts?.breath ?? 0;
    const sway = (opts?.sway ?? 0) * 0.55 + (f === 1 ? 0.52 : f === 2 ? -0.52 : 0);
    const poseBob = pose === 'catch' ? -0.68 : pose === 'cast' ? -0.22 : 0;
    const bob = (f ? -0.44 : 0) + breath * 0.22 + poseBob;
    const headSecondary = breath * 0.09;
    const lean = pose === 'reel' ? (side ? -0.075 : 0) : pose === 'cast' ? (side ? 0.055 : 0) : 0;

    // 1. Lớp sau (ba-lô / áo choàng / tóc sau & cánh tay xa khi nhìn nghiêng)
    c.save();
    c.translate(0, bob);
    if (lean) {
      c.translate(CX, 33);
      c.rotate(lean);
      c.translate(-CX, -33);
    }
    if (L.back && !up) drawBackGear(L.back, dir, f, false, sway);
    if (L.cape && !up) drawCape(L, dir, f, sway);
    if (!up) hairBack(L, dir, f, sway);
    if (side) drawBackArmSide(L, f, pose, breath);
    c.restore();

    // 2. Chân thon & giày điêu khắc
    drawLegs(L, dir, f, pose);

    // 3. Thân trên, quần/váy, áo, tay, cổ, đầu & phụ kiện
    c.save();
    c.translate(0, bob);
    if (lean) {
      c.translate(CX, 33);
      c.rotate(lean);
      c.translate(-CX, -33);
    }
    drawBottom(L, dir);
    drawTop(L, dir);
    if (L.back && !up) drawBackStraps(L.back, dir);
    drawArms(L, dir, f, pose, breath);
    drawPauldrons(L, dir);
    if (L.cape && up) drawCape(L, dir, f, sway);
    if (L.back && up) drawBackGear(L.back, dir, f, true, sway);
    drawNeckColumn(L, dir);
    drawNeck(L, dir);

    c.save();
    c.translate(0, headSecondary);
    drawHead(L, dir, f, opts, sway);
    if (pose === 'catch' && !up) {
      sparkle(5.2, 16.5, 1.15, '#fef08a');
      sparkle(24.8, 15.2, 0.95, '#7dd3fc');
      sparkle(22.6, 10.6, 0.62, '#fbcfe8');
    }
    c.restore();

    c.restore();
    c.restore();
  } finally {
    c = prev;
  }
}

// ---------------------------------------------------------------- ba-lô / giỏ cá đeo lưng

function drawBackStraps(backId: string, dir: Dir) {
  const strapMap: Record<string, string> = {
    back_creel: '#8d552c',
    back_tackle_pack: '#4f5f3c',
    back_rod_tube: '#334155',
    back_lifebuoy: '#f8fafc',
    back_shark_pack: '#38bdf8',
    back_cat_plush: '#fb923c',
    back_panda_pack: '#1e293b',
    back_treasure_chest: '#92400e',
    back_trophy_quiver: '#7c2d12',
  };
  const col = strapMap[backId];
  if (!col) return;
  if (dir === 'side') {
    if (backId === 'back_creel' || backId === 'back_rod_tube') {
      line(() => (M(14.5, 24.1), Q(15.9, 27.6, 17.0, 31.6)), inkOf(col), 0.95);
      line(() => (M(14.5, 24.1), Q(15.9, 27.6, 17.0, 31.6)), col, 0.56);
    } else {
      line(() => (M(13.0, 24.2), Q(14.0, 26.8, 12.1, 29.4)), inkOf(col), 0.92);
      line(() => (M(13.0, 24.2), Q(14.0, 26.8, 12.1, 29.4)), col, 0.54);
    }
    return;
  }
  if (backId === 'back_creel' || backId === 'back_rod_tube') {
    line(() => (M(11.6, 24.2), Q(15.0, 28.0, 18.6, 31.7)), inkOf(col), 0.96);
    line(() => (M(11.6, 24.2), Q(15.0, 28.0, 18.6, 31.7)), col, 0.58);
    dot(16.7, 29.7, 0.36, '#f4c430');
  } else {
    both(() => {
      line(() => (M(12.2, 24.2), Q(11.7, 27.4, 12.2, 30.2)), inkOf(col), 0.9);
      line(() => (M(12.2, 24.2), Q(11.7, 27.4, 12.2, 30.2)), col, 0.54);
    });
  }
}

export function drawBackGear(backId: string, dir: Dir, f: number, onBack: boolean, sway = 0, ctx?: Ctx) {
  const prev = c;
  if (ctx) c = ctx;
  try {
  const sw = sway * 0.45 + (f === 1 ? 0.25 : f === 2 ? -0.25 : 0);
  const side = dir === 'side';

  switch (backId) {
    case 'back_creel': {
      if (side) {
        const bx = 9.8;
        const by = 30.4 + sw * 0.35;
        shape(
          () => (M(bx - 0.5, by - 2.3), Ln(bx - 2.1, by - 4.2), Q(bx - 0.8, by - 3.6, bx + 0.1, by - 4.3), Ln(bx + 0.5, by - 2.3)),
          '#38bdf8',
          soft('#38bdf8', by - 4.3, by - 2.2),
          0.24,
        );
        shape(() => rr(bx - 2.3, by - 2.4, 4.5, 4.6, 1.25), '#d4a259', soft('#d4a259', by - 2.4, by + 2.2, 26, -28));
        for (const yy of [-0.9, 0.3, 1.4]) line(() => (M(bx - 2.0, by + yy), Ln(bx + 1.9, by + yy)), '#946328', 0.24);
        shape(() => rr(bx - 2.5, by - 2.7, 4.9, 1.15, 0.48), '#ba853e', null, 0.26);
        dot(bx - 0.2, by - 2.1, 0.28, '#fef08a');
      } else if (onBack) {
        const by = 29.8;
        shape(
          () => (M(16.1, by - 2.5), Ln(18.0, by - 4.6), Q(16.5, by - 4.1, 15.3, by - 4.8), Ln(14.6, by - 2.5)),
          '#38bdf8',
          soft('#38bdf8', by - 4.8, by - 2.4),
          0.26,
        );
        shape(() => rr(10.8, by - 2.4, 8.4, 5.2, 1.45), '#d4a259', soft('#d4a259', by - 2.4, by + 2.8, 26, -30));
        for (const yy of [-0.8, 0.5, 1.8]) line(() => (M(11.3, by + yy), Ln(18.7, by + yy)), '#946328', 0.26);
        for (const xx of [12.8, CX, 17.2]) line(() => (M(xx, by - 1.4), Ln(xx, by + 2.4)), '#9f6c2e', 0.2);
        shape(() => rr(10.5, by - 2.9, 9.0, 1.45, 0.58), '#ba853e', soft('#ba853e', by - 2.9, by - 1.4), 0.28);
        shape(() => rr(14.2, by - 2.2, 1.6, 2.0, 0.35), '#78350f', null, 0.22);
        dot(CX, by - 0.7, 0.28, '#f4c430');
      } else {
        shape(
          () => (M(19.6, 29.4), Ln(21.7, 27.3), Q(20.6, 28.4, 21.6, 29.3), Ln(19.4, 30.4)),
          '#38bdf8',
          soft('#38bdf8', 27.3, 30.4),
          0.24,
        );
        shape(() => rr(17.7, 29.2, 4.0, 4.3, 1.1), '#d4a259', soft('#d4a259', 29.2, 33.5, 22, -28));
        for (const yy of [30.6, 32.0]) line(() => (M(18.1, yy), Ln(21.3, yy)), '#946328', 0.24);
        shape(() => rr(17.5, 28.9, 4.4, 1.05, 0.42), '#ba853e', null, 0.24);
      }
      break;
    }
    case 'back_tackle_pack': {
      if (side) {
        shape(() => rr(7.6, 25.0, 4.6, 7.6, 1.35), '#5a7049', soft('#5a7049', 25.0, 32.6, 24, -28));
        shape(() => rr(7.2, 28.7, 2.9, 3.2, 0.78), '#ca9f62', null, 0.24);
        oval(9.9, 24.7, 2.1, 1.05, '#dca43d', soft('#dca43d', 23.6, 25.8));
        line(() => (M(8.0, 27.5), Ln(11.7, 27.5)), '#dca43d', 0.36);
      } else if (onBack) {
        shape(() => rr(10.6, 23.8, 8.8, 2.0, 0.95), '#dca43d', soft('#dca43d', 23.8, 25.8));
        shape(() => rr(10.3, 25.1, 9.4, 7.8, 1.75), '#5a7049', soft('#5a7049', 25.1, 32.9, 24, -30));
        shape(() => rr(11.7, 28.8, 6.6, 3.3, 0.88), '#ca9f62', soft('#ca9f62', 28.8, 32.1), 0.25);
        line(() => (M(11.2, 27.5), Ln(18.8, 27.5)), '#3c4d31', 0.3);
        for (const xx of [12.7, 17.3]) {
          line(() => (M(xx, 23.9), Ln(xx, 27.9)), '#7c4318', 0.5);
          dot(xx, 27.8, 0.3, '#f4c430');
        }
      } else {
        both(() => {
          shape(() => rr(8.9, 25.6, 2.1, 6.2, 0.78), '#5a7049', soft('#5a7049', 25.6, 31.8, 18, -30), 0.26);
          shape(() => rr(8.7, 28.7, 1.4, 2.4, 0.48), '#ca9f62', null, 0.22);
        });
      }
      break;
    }
    case 'back_rod_tube': {
      c.save();
      if (side) {
        c.translate(10.6, 28.2);
        c.rotate(0.42);
        shape(() => rr(-1.45, -7.2, 2.9, 14.4, 1.15), '#253347', soft('#334155', -7.2, 7.2, 32, -34));
        shape(() => rr(-1.55, -7.4, 3.1, 1.65, 0.58), '#0ea5e9', null, 0.24);
        line(() => (M(-1.25, 3.8), Ln(1.25, 3.8)), '#f4c430', 0.5);
      } else {
        c.translate(CX, 28.0);
        c.rotate(onBack ? -0.56 : 0.56);
        shape(() => rr(-1.55, -7.8, 3.1, 15.6, 1.25), '#253347', soft('#334155', -7.8, 7.8, 32, -34));
        shape(() => rr(-1.7, -8.0, 3.4, 1.85, 0.68), '#0ea5e9', null, 0.24);
        line(() => (M(-1.35, -3.5), Ln(1.35, -3.5)), '#38bdf8', 0.42);
        line(() => (M(-1.35, 4.2), Ln(1.35, 4.2)), '#f4c430', 0.5);
      }
      c.restore();
      break;
    }
    case 'back_lifebuoy': {
      if (side) {
        oval(10.2, 28.6, 1.95, 4.1, '#f8fafc', soft('#f8fafc', 24.4, 32.8, 10, -24));
        shape(() => rr(8.3, 27.6, 3.8, 2.0, 0.48), '#ef4444', null, 0.24);
        oval(10.2, 28.6, 0.68, 1.85, '#334155', null, 0.18);
      } else {
        const cx0 = CX;
        const cy0 = 28.7;
        const R0 = onBack ? 4.35 : 4.65;
        const rIn = onBack ? 2.05 : 2.25;
        c.beginPath();
        c.arc(cx0, cy0, R0, 0, Math.PI * 2);
        c.arc(cx0, cy0, rIn, 0, Math.PI * 2, true);
        paint('#f8fafc', soft('#f8fafc', cy0 - R0, cy0 + R0, 10, -24));
        for (const a of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
          c.beginPath();
          c.arc(cx0, cy0, R0, a - 0.34, a + 0.34);
          c.arc(cx0, cy0, rIn, a + 0.34, a - 0.34, true);
          c.closePath();
          paint('#ef4444', null, 0.2);
        }
        c.beginPath();
        c.arc(cx0, cy0, R0 + 0.32, 0, Math.PI * 2);
        ink('#e5c896', 0.32);
      }
      break;
    }
    case 'back_shark_pack': {
      if (side) {
        shape(() => (M(8.0, 26.8), Q(4.8, 26.0, 5.6, 23.6), Q(7.6, 24.4, 9.2, 25.8)), '#0284c7', null, 0.26);
        oval(9.6, 28.6, 2.8, 4.1, '#38bdf8', soft('#38bdf8', 24.4, 32.8, 24, -26));
        oval(10.5, 29.4, 1.35, 2.7, '#f0f9ff', null, 0.18);
        dot(8.5, 26.4, 0.34, '#1e2230');
        dot(8.4, 26.3, 0.12, '#ffffff');
      } else if (onBack) {
        both(() => {
          shape(() => (M(10.9, 27.8), Q(7.9, 29.0, 8.3, 30.8), Q(10.1, 30.4, 11.3, 29.4)), '#0284c7', null, 0.26);
        });
        shape(() => (M(CX, 32.2), Ln(12.6, 34.8), Q(CX, 33.6, 17.4, 34.8)), '#0284c7', null, 0.26);
        oval(CX, 28.5, 4.3, 4.7, '#38bdf8', soft('#38bdf8', 23.8, 33.2, 28, -26));
        shape(() => (M(CX, 23.8), Q(13.2, 22.2, 14.6, 21.2), Q(16.6, 22.4, 16.2, 24.4)), '#0284c7', null, 0.26);
        oval(CX, 29.9, 2.9, 2.1, '#f0f9ff', null, 0.2);
        for (const xx of [13.0, 17.0]) {
          dot(xx, 26.9, 0.42, '#1e2230');
          dot(xx - 0.13, 26.75, 0.15, '#ffffff');
        }
        line(() => (M(13.5, 28.8), Q(CX, 29.9, 16.5, 28.8)), '#1e2230', 0.26);
      } else {
        both(() => {
          shape(() => (M(10.4, 27.4), Q(7.6, 28.8, 8.2, 30.8), Q(10.0, 30.6, 11.0, 29.2)), '#38bdf8', soft('#38bdf8', 27.4, 30.8), 0.26);
        });
      }
      break;
    }
    case 'back_cat_plush': {
      // Ba-lô mèo cam bông ôm lưng siêu dễ thương
      const fur = '#fb923c';
      const cream = '#fff7ed';
      const stripe = '#c2410c';
      if (side) {
        line(() => (M(7.6, 31.4), Q(4.8, 30.2 + sw, 5.8, 27.6 + sw)), fur, 1.05);
        oval(9.6, 29.2, 2.7, 3.6, fur, soft(fur, 25.4, 32.8, 24, -24));
        oval(10.4, 29.8, 1.3, 2.2, cream, null, 0.16);
        shape(() => (M(8.2, 25.6), Ln(7.4, 23.0), Ln(10.2, 24.6)), fur, null, 0.24);
        shape(() => (M(8.5, 25.2), Ln(8.0, 23.7), Ln(9.6, 24.7)), '#fbcfe8', null, 0.12);
        oval(9.5, 25.6, 2.25, 2.0, fur, soft(fur, 23.6, 27.6, 26, -22));
        dot(8.5, 25.5, 0.34, '#26142a');
        dot(8.4, 25.38, 0.12, '#ffffff');
      } else if (onBack) {
        // Đuôi mèo uốn cong dưới đáy ba-lô
        line(() => (M(17.8, 31.6), Q(21.2, 31.8 + sw, 20.6, 28.6 + sw)), inkOf(fur), 1.3);
        line(() => (M(17.8, 31.6), Q(21.2, 31.8 + sw, 20.6, 28.6 + sw)), fur, 0.9);
        // Hai tay mèo bám gọn + thân tròn
        both(() => {
          oval(11.1, 28.0, 1.35, 1.0, fur, soft(fur, 27.0, 29.0), 0.24, -0.3);
          oval(11.5, 32.0, 1.25, 0.95, cream, null, 0.22);
        });
        oval(CX, 29.6, 3.6, 3.4, fur, soft(fur, 26.2, 33.0, 22, -26));
        oval(CX, 30.2, 2.1, 2.0, cream, null, 0.16);
        // Tai tam giác & đầu mèo tròn xinh
        both(() => {
          shape(() => (M(11.6, 24.8), Ln(11.0, 21.6), Ln(14.0, 23.4)), fur, soft(fur, 21.6, 24.8), 0.24);
          shape(() => (M(12.0, 24.3), Ln(11.6, 22.5), Ln(13.4, 23.5)), '#fbcfe8', null, 0.12);
        });
        oval(CX, 25.4, 3.55, 2.95, fur, soft(fur, 22.4, 28.4, 26, -24));
        for (const dx of [-0.9, 0, 0.9]) line(() => (M(CX + dx, 22.8), Ln(CX + dx, 23.8)), stripe, 0.3);
        for (const xx of [13.5, 16.5]) {
          dot(xx, 25.3, 0.42, '#26142a');
          dot(xx - 0.13, 25.15, 0.14, '#ffffff');
          ell(xx + (xx < CX ? -0.6 : 0.6), 26.1, 0.52, 0.28);
          fill(rgba('#fb7185', 0.45));
        }
        dot(CX, 25.85, 0.28, '#fb7185');
        line(() => (M(14.3, 26.35), Q(14.65, 26.75, CX, 26.35), Q(15.35, 26.75, 15.7, 26.35)), '#26142a', 0.24);
        // Nơ đỏ ở cổ mèo
        bow(CX, 28.1, 0.85, '#ef4444');
      } else {
        // Nhìn từ trước: đôi tai mèo & đuôi lấp ló cực cưng
        both(() => {
          shape(() => (M(10.0, 26.6), Ln(9.1, 24.0), Ln(11.4, 25.4)), fur, soft(fur, 24.0, 26.6), 0.24);
          oval(10.1, 27.8, 1.15, 1.65, fur, soft(fur, 26.2, 29.4), 0.24);
        });
        line(() => (M(19.0, 31.2), Q(21.4, 31.4 + sw, 21.0, 29.2 + sw)), inkOf(fur), 1.15);
        line(() => (M(19.0, 31.2), Q(21.4, 31.4 + sw, 21.0, 29.2 + sw)), fur, 0.78);
      }
      break;
    }
    case 'back_panda_pack': {
      // Ba-lô gấu trúc bông ôm cành trúc xanh
      const wht = '#f8fafc';
      const blk = '#1e293b';
      if (side) {
        oval(7.2, 31.2, 0.85, 0.85, blk, null, 0.2);
        oval(9.5, 29.2, 2.8, 3.6, wht, soft(wht, 25.6, 32.8, 8, -22));
        oval(10.4, 27.6, 1.5, 1.0, blk, null, 0.22);
        dot(8.5, 23.6, 1.0, blk);
        oval(9.5, 25.4, 2.35, 2.05, wht, soft(wht, 23.4, 27.4, 8, -20));
        oval(8.6, 25.4, 0.65, 0.55, blk, null, 0.14);
        dot(8.55, 25.35, 0.18, '#ffffff');
      } else if (onBack) {
        // Cành trúc xanh nhỏ cắm bên hông
        line(() => (M(18.6, 31.8), Ln(20.8, 25.0)), '#16a34a', 0.68);
        oval(21.0, 26.0, 1.15, 0.48, '#22c55e', null, 0.18, -0.5);
        oval(20.0, 27.8, 1.05, 0.44, '#4ade80', null, 0.18, 0.45);
        // Thân & chân tay gấu trúc
        both(() => {
          oval(11.1, 28.4, 1.35, 1.25, blk, null, 0.24);
          oval(11.9, 32.2, 1.3, 1.0, blk, null, 0.24);
          dot(11.9, 32.2, 0.42, '#f9a8d4');
        });
        oval(CX, 29.8, 3.7, 3.4, wht, soft(wht, 26.4, 33.2, 8, -22));
        shape(() => rr(11.4, 27.6, 7.2, 1.65, 0.6), blk, null, 0.22);
        // Đầu & tai tròn đen
        both(() => dot(11.8, 23.0, 1.28, blk));
        oval(CX, 25.5, 3.65, 3.0, wht, soft(wht, 22.5, 28.5, 8, -20));
        both(() => {
          oval(13.4, 25.4, 0.95, 0.78, blk, null, 0.16, -0.25);
          dot(13.5, 25.3, 0.3, '#ffffff');
          dot(13.45, 25.32, 0.16, '#1e293b');
          ell(12.5, 26.4, 0.55, 0.3);
          fill(rgba('#fb7185', 0.42));
        });
        oval(CX, 26.15, 0.42, 0.28, blk, null, 0.12);
        line(() => (M(14.4, 26.65), Q(CX, 27.15, 15.6, 26.65)), blk, 0.22);
      } else {
        both(() => {
          dot(9.7, 25.4, 1.15, blk);
          oval(10.0, 28.2, 1.25, 1.8, wht, soft(wht, 26.4, 30.0, 6, -22), 0.24);
        });
      }
      break;
    }
    case 'back_treasure_chest': {
      // Rương kho báu gỗ gụ bọc vàng tràn đầy châu báu & tiền vàng
      const wood = '#7c3a16';
      const gold = '#f4c430';
      if (side) {
        shape(() => rr(7.6, 26.6, 4.4, 5.4, 0.8), wood, soft(wood, 26.6, 32.0, 24, -30));
        shape(() => rr(7.4, 24.4, 4.8, 2.6, 0.95), shade(wood, 12), soft(wood, 24.4, 27.0, 30, -24));
        line(() => (M(7.6, 27.1), Ln(12.0, 27.1)), gold, 0.65);
        line(() => (M(9.8, 24.6), Ln(9.8, 31.8)), gold, 0.55);
        dot(8.2, 26.8, 0.55, '#fde047');
        dot(9.2, 26.6, 0.45, '#ef4444');
      } else if (onBack) {
        // Thân rương & nắp hơi hé lộ vàng bạc lấp lánh
        shape(() => rr(10.2, 26.6, 9.6, 5.8, 0.85), wood, soft(wood, 26.6, 32.4, 22, -32));
        // Kho báu tràn ở khe nắp
        for (const [cx0, cy0, col0] of [
          [12.2, 26.4, '#fde047'],
          [13.6, 26.1, '#ef4444'],
          [15.0, 26.0, '#fde047'],
          [16.4, 26.1, '#10b981'],
          [17.8, 26.4, '#fde047'],
        ] as [number, number, string][]) {
          dot(cx0, cy0, 0.72, col0);
        }
        // Nắp vòm rương
        shape(
          () => (M(10.0, 26.2), Q(10.2, 23.4, CX, 23.2), Q(19.8, 23.4, 20.0, 26.2), Ln(10.0, 26.2)),
          shade(wood, 14),
          soft(wood, 23.2, 26.4, 28, -26),
        );
        // Dải bọc vàng & ổ khóa huy hiệu
        for (const xx of [11.6, 18.4]) {
          line(() => (M(xx, 23.7), Ln(xx, 32.2)), gold, 0.75);
        }
        line(() => (M(10.2, 26.5), Ln(19.8, 26.5)), gold, 0.65);
        line(() => (M(10.3, 31.8), Ln(19.7, 31.8)), gold, 0.58);
        shape(() => rr(13.9, 25.8, 2.2, 2.4, 0.45), gold, soft(gold, 25.8, 28.2, 42, -26), 0.24);
        dot(CX, 27.0, 0.38, '#451a03');
        sparkle(13.0, 24.4, 0.72, '#fef08a');
        sparkle(17.4, 25.2, 0.58, '#ffffff');
      } else {
        both(() => {
          shape(() => rr(8.6, 26.2, 2.4, 5.4, 0.58), wood, soft(wood, 26.2, 31.6, 20, -30), 0.26);
          line(() => (M(8.7, 27.2), Ln(10.9, 27.2)), gold, 0.55);
          dot(9.3, 26.1, 0.48, '#fde047');
        });
        sparkle(9.0, 25.0, 0.58, '#fef08a');
        sparkle(21.0, 25.0, 0.58, '#fef08a');
      }
      break;
    }
    case 'back_aurora_orb': {
      // Tinh cầu cực quang lơ lửng phía sau với vòng quỹ đạo tinh thể xoay lấp lánh
      const lift = Math.sin(sway * 2.2) * 0.65 + (f ? -0.25 : 0);
      const oy = 26.6 + lift;
      c.save();
      c.shadowColor = '#38bdf8';
      c.shadowBlur = 2.0;
      if (side) {
        const ox = 8.4;
        c.beginPath();
        c.ellipse(ox, oy, 3.2, 1.15, -0.45, 0, Math.PI * 2);
        ink('#fde047', 0.45);
        const og = c.createRadialGradient(ox - 0.6, oy - 0.6, 0.2, ox, oy, 2.35);
        og.addColorStop(0, '#ffffff');
        og.addColorStop(0.35, '#67e8f9');
        og.addColorStop(0.75, '#a855f7');
        og.addColorStop(1, '#1e1b4b');
        oval(ox, oy, 2.2, 2.2, '#38bdf8', og, 0.24);
        sparkle(ox - 2.3, oy - 1.6, 0.72, '#fef08a');
        sparkle(ox + 2.0, oy + 1.8, 0.56, '#67e8f9');
      } else if (onBack) {
        // Hai vòng quỹ đạo cực quang đan chéo
        c.beginPath();
        c.ellipse(CX, oy, 5.4, 1.85, -0.35, 0, Math.PI * 2);
        ink('#67e8f9', 0.48);
        c.beginPath();
        c.ellipse(CX, oy, 5.4, 1.85, 0.35, 0, Math.PI * 2);
        ink('#f472b6', 0.44);
        // Lõi tinh cầu vũ trụ
        const og = c.createRadialGradient(CX - 0.9, oy - 0.9, 0.3, CX, oy, 3.1);
        og.addColorStop(0, '#ffffff');
        og.addColorStop(0.3, '#00f5d4');
        og.addColorStop(0.68, '#818cf8');
        og.addColorStop(1, '#312e81');
        oval(CX, oy, 2.95, 2.95, '#38bdf8', og, 0.28);
        // 3 mảnh tinh thể quay quanh
        for (const [px, py, col0] of [
          [9.9, oy - 1.8, '#67e8f9'],
          [20.1, oy - 1.4, '#f472b6'],
          [CX, oy + 3.8, '#fde047'],
        ] as [number, number, string][]) {
          shape(() => (M(px, py - 0.85), Ln(px + 0.55, py), Ln(px, py + 0.85), Ln(px - 0.55, py)), col0, null, 0.16);
        }
        sparkle(11.4, oy - 2.6, 0.78, '#ffffff');
        sparkle(18.8, oy + 2.2, 0.65, '#fef08a');
      } else {
        // Nhìn chính diện: hào quang quỹ đạo & 2 tinh thể lơ lửng tỏa sáng sau vai!
        c.beginPath();
        c.ellipse(CX, oy, 6.2, 2.2, -0.22, 0, Math.PI * 2);
        ink(rgba('#67e8f9', 0.88), 0.52);
        c.beginPath();
        c.ellipse(CX, oy, 6.2, 2.2, 0.22, 0, Math.PI * 2);
        ink(rgba('#f472b6', 0.8), 0.46);
        both(() => {
          shape(() => (M(8.6, oy - 1.6), Ln(9.3, oy - 0.5), Ln(8.6, oy + 0.6), Ln(7.9, oy - 0.5)), '#67e8f9', null, 0.18);
          sparkle(8.2, oy - 2.2, 0.72, '#fef08a');
        });
      }
      c.restore();
      break;
    }
    case 'back_trophy_quiver': {
      // Ống đựng cần hoàng kim Đại Sư: da gụ bọc đồng vàng, 2 cần câu vô địch & cờ đuôi nheo ánh sao!
      const leather = '#6e3219';
      const teal = '#0f4c5c';
      const gold = '#f4c430';
      c.save();
      if (side) {
        c.translate(10.0, 28.2);
        c.rotate(0.46);
        line(() => (M(-0.7, -5.8), Ln(-1.2, -10.2)), '#fde047', 0.56);
        line(() => (M(0.7, -5.8), Ln(1.3, -9.6)), '#38bdf8', 0.5);
        dot(-1.2, -10.2, 0.55, '#fef08a');
        shape(() => rr(-1.8, -6.2, 3.6, 12.8, 1.05), leather, soft(leather, -6.2, 6.6, 26, -28), 0.28);
        shape(() => rr(-2.0, -6.4, 4.0, 1.75, 0.55), teal, null, 0.24);
        for (const yy of [-4.4, 0.4, 4.6]) line(() => (M(-1.7, yy), Ln(1.7, yy)), gold, 0.56);
        dot(0, -1.8, 0.8, gold);
      } else {
        c.translate(CX, 28.0);
        c.rotate(onBack ? -0.48 : 0.48);
        // 2 cần câu vô địch ló khỏi miệng ống (vàng ròng + lam ngọc)
        line(() => (M(-0.9, -5.8), Ln(-1.7, -10.8)), '#f59e0b', 0.62);
        line(() => (M(0.9, -5.8), Ln(1.8, -10.2)), '#0ea5e9', 0.56);
        dot(-1.7, -10.8, 0.62, '#fef08a');
        dot(1.8, -10.2, 0.54, '#67e8f9');
        // Dải cờ đuôi nheo đỏ-vàng phấp phới
        shape(
          () => (M(1.5, -8.8), Q(4.2, -9.2 + sw * 0.4, 5.2, -7.4 + sw * 0.6), Ln(3.5, -7.8 + sw * 0.4), Ln(4.4, -6.2 + sw * 0.5), Ln(1.3, -7.2)),
          '#e11d48',
          vg(-9.2, -6.2, [[0, '#fb7185'], [1, '#be123c']]),
          0.18,
        );
        // Thân ống da gụ & đai vàng hoàng gia
        shape(() => rr(-2.1, -6.4, 4.2, 13.6, 1.15), leather, soft(leather, -6.4, 7.2, 28, -30), 0.28);
        shape(() => rr(-2.35, -6.8, 4.7, 1.9, 0.6), teal, soft(teal, -6.8, -4.9, 20, -20), 0.24);
        for (const yy of [-4.6, 0.6, 5.0]) line(() => (M(-2.0, yy), Ln(2.0, yy)), gold, 0.62);
        // Huy chương cúp cá vàng giữa thân ống
        if (onBack) {
          oval(0, -1.9, 1.15, 1.15, gold, soft(gold, -3.1, -0.7, 36, -24), 0.22);
          sparkle(0, -1.9, 0.68, '#ffffff');
        }
        sparkle(-1.9, -11.0, 0.65, '#fef08a');
      }
      c.restore();
      break;
    }
    case 'back_celestial_lantern': {
      // Đèn Lồng Tinh Tú Hộ Mệnh (MYTHIC Độc Quyền Hộp): đèn lồng lục giác pha lê vàng-lam lơ lửng phát quang
      const lift = Math.sin(sway * 2.1) * 0.65;
      const ly = 26.8 + lift;
      c.save();
      c.shadowColor = '#fde047';
      c.shadowBlur = 2.2;
      const drawLantern = (lx: number, scaleK = 1) => {
        c.save();
        c.translate(lx, ly);
        c.scale(scaleK, scaleK);
        // Vòng sáng hậu cảnh
        c.beginPath();
        c.arc(0, 0, 4.1, 0, Math.PI * 2);
        ink(rgba('#67e8f9', 0.45), 0.36);
        // Nắp chóp vàng
        shape(() => (M(-2.1, -2.5), Ln(0, -4.4), Ln(2.1, -2.5)), '#f59e0b', soft('#fde047', -4.4, -2.5, 30, -20), 0.2);
        // Thân đèn lồng pha lê phát sáng
        const lg = c.createRadialGradient(-0.4, -0.5, 0.2, 0, 0, 2.8);
        lg.addColorStop(0, '#ffffff');
        lg.addColorStop(0.45, '#fde047');
        lg.addColorStop(0.85, '#38bdf8');
        lg.addColorStop(1, '#1e3a8a');
        shape(() => rr(-2.1, -2.5, 4.2, 5.0, 0.9), '#fde047', lg, 0.28);
        // Đáy & tua rua đỏ vàng
        shape(() => rr(-1.6, 2.4, 3.2, 0.9, 0.3), '#d97706', null, 0.18);
        line(() => (M(0, 3.3), Ln(0, 5.4)), '#fb7185', 0.52);
        dot(0, 5.4, 0.48, '#fde047');
        sparkle(-2.4, -2.8, 0.62, '#ffffff');
        sparkle(2.5, 1.8, 0.56, '#67e8f9');
        c.restore();
      };
      if (side) {
        drawLantern(8.5, 0.92);
      } else if (onBack) {
        drawLantern(CX, 1.08);
      } else {
        drawLantern(8.4, 0.72);
        drawLantern(21.6, 0.72);
      }
      c.restore();
      break;
    }
  }
  } finally {
    c = prev;
  }
}

// ---------------------------------------------------------------- áo choàng

function drawCape(L: AvatarLook, dir: Dir, f: number, sway = 0) {
  const col = L.cape!;
  const trim = L.top.trim ?? shade(col, -40);
  const g = vg(23.5, 40.5, [
    [0, shade(col, 24)],
    [1, coolShadow(col, -38)],
  ]);
  if (dir === 'side') {
    const sw = (f ? 1.05 : 0) + sway * 0.45;
    shape(() => {
      M(13.2, 24.2);
      Q(14.6, 23.8, 15.8, 24.6);
      Q(13.4, 32.0, 12.6, 39.2);
      Q(10.2, 40.4, 7.2 - sw, 38.8);
      Q(9.2, 31.4, 13.2, 24.2);
    }, col, g);
    line(() => (M(7.2 - sw, 38.8), Q(10.2, 40.4, 12.6, 39.2)), trim, 0.65);
    return;
  }
  const sw = sway * 0.7;
  shape(() => {
    M(10.8, 24.2);
    Q(CX, 23.5, 19.2, 24.2);
    Ln(22.6 + sw, 39.0);
    Q(20.6, 40.2, 18.6, 39.3);
    Q(16.8, 40.2, CX, 39.3);
    Q(13.2, 40.2, 11.4, 39.3);
    Q(9.4, 40.2, 7.4 + sw, 39.0);
  }, col, g);
  line(() => {
    M(7.6 + sw, 38.9);
    Q(9.4, 40.0, 11.4, 39.2);
    Q(13.2, 40.0, CX, 39.2);
    Q(16.8, 40.0, 18.6, 39.2);
    Q(20.6, 40.0, 22.4 + sw, 38.9);
  }, trim, 0.68);
  if (dir === 'up') {
    for (const [x0, x1] of [
      [12.8, 11.2],
      [17.2, 18.8],
    ])
      line(() => (M(x0, 25.4), Q(x0 - 0.2, 32.0, x1, 38.5)), shade(col, -42), 0.26);
    dot(11.3, 24.8, 0.52, '#f4c430');
    dot(18.7, 24.8, 0.52, '#f4c430');
  }
}

// ---------------------------------------------------------------- chân anime thuôn dài & giày điêu khắc (y: 32.8 .. 43.4)

function drawLegs(L: AvatarLook, dir: Dir, f: number, pose: AvatarPose) {
  const side = dir === 'side';
  const bone = !!L.skeleton;
  const fullPant =
    L.bottom.style === 'pants' ||
    L.bottom.style === 'waders' ||
    L.bottom.style === 'ripped_jeans' ||
    L.bottom.style === 'imperial_silk';
  const legCol = fullPant ? L.bottom.color : L.skin;
  const catchLift = pose === 'catch' ? 0.45 : 0;

  interface LegSpec {
    hx: number;
    kx: number;
    ky: number;
    ax: number;
    ay: number;
    back: boolean;
    dirSign: number;
  }

  let legs: LegSpec[];
  if (side) {
    if (f === 0) {
      legs = [
        { hx: 14.3, kx: 14.4, ky: 37.5, ax: 14.2, ay: 41.2 - catchLift, back: true, dirSign: 1 },
        { hx: 15.6, kx: 15.8, ky: 37.5, ax: 15.6, ay: 41.3 - catchLift, back: false, dirSign: 1 },
      ];
    } else if (f === 1) {
      legs = [
        { hx: 14.3, kx: 13.3, ky: 37.4, ax: 12.1, ay: 40.7, back: true, dirSign: 1 },
        { hx: 15.6, kx: 17.2, ky: 37.3, ax: 17.6, ay: 41.2, back: false, dirSign: 1 },
      ];
    } else {
      legs = [
        { hx: 15.5, kx: 17.1, ky: 37.3, ax: 17.5, ay: 41.2, back: true, dirSign: 1 },
        { hx: 14.4, kx: 13.4, ky: 37.4, ax: 12.2, ay: 40.7, back: false, dirSign: 1 },
      ];
    }
  } else {
    const sp = L.female ? 1.82 : 2.02;
    const lLift = (f === 1 ? 1.05 : 0) + catchLift;
    const rLift = (f === 2 ? 1.05 : 0) + catchLift;
    legs = [
      {
        hx: CX - sp,
        kx: CX - sp - 0.12,
        ky: 37.5 - lLift * 0.45,
        ax: CX - sp - 0.16,
        ay: 41.3 - lLift,
        back: false,
        dirSign: -1,
      },
      {
        hx: CX + sp,
        kx: CX + sp + 0.12,
        ky: 37.5 - rLift * 0.45,
        ax: CX + sp + 0.16,
        ay: 41.3 - rLift,
        back: false,
        dirSign: 1,
      },
    ];
  }

  for (const lg of legs) {
    const col = lg.back ? coolShadow(legCol, -20) : legCol;
    const thighR = bone ? 0.56 : fullPant ? (L.female ? 1.38 : 1.48) : L.female ? 1.3 : 1.38;
    const kneeR = bone ? 0.48 : fullPant ? (L.female ? 1.18 : 1.28) : L.female ? 1.02 : 1.12;
    const ankleR = bone ? 0.44 : fullPant ? (L.female ? 1.06 : 1.16) : L.female ? 0.8 : 0.9;

    // Chân thuôn mượt chuẩn anime
    drawJointLimb(lg.hx, 32.8, lg.kx, lg.ky, lg.ax, lg.ay, thighR, kneeR, ankleR, col);

    // Bóng đổ nhẹ dưới gấu váy/quần lên đùi + điểm hồng nhẹ đầu gối khi chân trần
    if (!fullPant && !bone) {
      ell(lg.hx, 34.0, thighR * 0.82, 0.72);
      fill(rgba(coolShadow(L.skin, -38), 0.25));
      if (!lg.back) {
        ell(lg.kx, lg.ky + 0.1, kneeR * 0.58, 0.42);
        fill(rgba('#f28b82', 0.22));
      }
    }

    // Nếp quần thanh mảnh & đệm đầu gối quần yếm lội nước
    if (fullPant && !lg.back && !bone) {
      line(() => (M(lg.kx + 0.45, 34.0), Q(lg.kx + 0.35, lg.ky, lg.ax + 0.35, lg.ay - 0.5)), shade(legCol, -28), 0.24);
    }
    if (L.bottom.style === 'waders' && !bone) {
      shape(() => rr(lg.kx - 1.18, lg.ky - 0.85, 2.36, 1.75, 0.48), shade(col, -22), null, 0.22);
    }
    if (L.bottom.style === 'ripped_jeans' && !bone && !lg.back) {
      // Vết rách gối cá tính lộ da + sợi chỉ jean xước trắng
      shape(() => rr(lg.kx - 0.92, lg.ky - 0.65, 1.84, 1.15, 0.34), L.skin, null, 0.16);
      line(() => (M(lg.kx - 0.82, lg.ky - 0.32), Ln(lg.kx + 0.82, lg.ky - 0.32)), '#f1f5f9', 0.2);
      line(() => (M(lg.kx - 0.72, lg.ky + 0.14), Ln(lg.kx + 0.72, lg.ky + 0.14)), '#f1f5f9', 0.2);
      shape(() => rr(lg.ax - ankleR - 0.18, lg.ay - 1.15, (ankleR + 0.18) * 2, 0.95, 0.3), shade(col, 32), null, 0.2);
    }
    if (L.bottom.style === 'imperial_silk' && !bone) {
      // Gấu quần lụa đế vương thêu mây rồng vàng
      const trimGold = L.bottom.trim ?? '#f4c430';
      shape(() => rr(lg.ax - ankleR - 0.22, lg.ay - 1.45, (ankleR + 0.22) * 2, 1.2, 0.32), trimGold, soft(trimGold, lg.ay - 1.45, lg.ay - 0.25, 36, -24), 0.2);
      if (!lg.back) {
        line(() => (M(lg.kx - 0.55, lg.ky - 0.3), Q(lg.kx, lg.ky - 0.85, lg.kx + 0.55, lg.ky - 0.2)), trimGold, 0.28);
      }
    }

    // Quần short / quần short đi biển / quần short thể thao
    if (L.bottom.style === 'shorts' || L.bottom.style === 'beach_shorts' || L.bottom.style === 'sport_shorts') {
      const sc = lg.back ? coolShadow(L.bottom.color, -20) : L.bottom.color;
      drawTaperSeg(lg.hx, 32.6, lg.kx, 36.0 - (41.3 - lg.ay) * 0.25, thighR + 0.32, kneeR + 0.32, sc);
      const sy = 35.6 - (41.3 - lg.ay) * 0.25;
      if (L.bottom.style === 'beach_shorts') {
        line(() => (M(lg.kx - 1.25, sy), Ln(lg.kx + 1.25, sy)), L.bottom.trim ?? '#fef08a', 0.45);
      } else if (L.bottom.style === 'sport_shorts') {
        const stripeCol = L.bottom.trim ?? '#38bdf8';
        line(() => (M(lg.kx - 1.3, sy + 0.1), Q(lg.kx, sy + 0.5, lg.kx + 1.3, sy + 0.1)), '#ffffff', 0.32);
        const sx = side ? lg.kx - 0.15 : lg.kx + lg.dirSign * 1.05;
        line(() => (M(sx, 32.8), Ln(sx, sy)), stripeCol, 0.34);
      }
    }

    // Tất cổ ngắn / tất cao đầu gối chuẩn anime học viện
    if (L.socks && !fullPant) {
      const sc = lg.back ? coolShadow(L.socks, -24) : L.socks;
      const topY = lg.ky + 0.4;
      drawTaperSeg(lg.kx, topY, lg.ax, lg.ay, kneeR + 0.08, ankleR + 0.08, sc, soft(sc, topY, lg.ay, 8, -20), 0.26);
      line(() => (M(lg.kx - kneeR * 0.92, topY + 0.45), Ln(lg.kx + kneeR * 0.92, topY + 0.45)), L.top.trim ?? '#e11d48', 0.36);
    }

    // Gấu quần xắn gọn
    if (L.bottom.style === 'pants' && L.bottom.trim && !bone) {
      shape(
        () => rr(lg.ax - ankleR - 0.22, lg.ay - 1.25, (ankleR + 0.22) * 2, 1.05, 0.35),
        lg.back ? shade(L.bottom.trim!, -22) : L.bottom.trim!,
        null,
        0.22,
      );
    }

    // Giáp ống chân
    if (L.greaves) {
      drawTaperSeg(lg.kx, lg.ky - 0.4, lg.ax, lg.ay - 0.3, kneeR + 0.26, ankleR + 0.24, L.greaves, soft(L.greaves, lg.ky - 0.5, lg.ay, 34, -30), 0.26);
      line(() => (M(lg.kx - kneeR, lg.ky - 0.1), Ln(lg.kx + kneeR, lg.ky - 0.1)), L.top.trim ?? '#fbbf24', 0.42);
    }

    drawShoe(L, lg.ax, lg.ay, side, lg.back, lg.dirSign, ankleR);
  }
}

function drawShoe(L: AvatarLook, x: number, ay: number, side: boolean, back: boolean, dirSign: number, ankleR: number) {
  const s = L.shoes;
  const fx = side ? x + 0.62 : x + dirSign * 0.18;
  const soleY = ay + 1.92;

  if (s.style === 'none') {
    oval(fx, ay + 1.05, side ? 1.55 : 1.15, 0.72, back ? shade(L.skin, -18) : L.skin, null, 0.26);
    return;
  }
  const col = back ? coolShadow(s.color, -22) : s.color;
  const rx = side ? 2.05 : 1.54;

  if (s.style === 'rain_boots') {
    // Ủng cao su câu cá bóng mượt lên giữa bắp chân, đế dày có rãnh
    drawTaperSeg(x, ay - 2.9, x, ay + 0.5, ankleR + 0.44, ankleR + 0.38, col, soft(col, ay - 3.0, ay + 0.8, 34, -26), 0.28);
    shape(() => rr(x - ankleR - 0.55, ay - 3.25, (ankleR + 0.55) * 2, 0.78, 0.34), shade(col, -28), null, 0.22);
    shape(
      () => (
        M(fx - rx, ay + 1.25),
        Q(fx - rx, ay + 0.1, fx - 0.3, ay + 0.15),
        Q(fx + rx * 0.9, ay + 0.1, fx + rx, ay + 1.35),
        Q(fx, soleY + 0.38, fx - rx, ay + 1.25)
      ),
      col,
      soft(col, ay, soleY + 0.3, 32, -28),
      0.28,
    );
    line(() => (M(fx - rx + 0.12, soleY - 0.12), Q(fx, soleY + 0.42, fx + rx - 0.12, soleY - 0.12)), '#292228', 0.58);
    line(() => (M(x - ankleR * 0.65, ay - 2.2), Ln(x - ankleR * 0.65, ay - 0.1)), rgba('#ffffff', 0.62), 0.36);
    dot(fx + (side ? 0.68 : -0.35), ay + 0.72, 0.34, rgba('#ffffff', 0.75));
  } else if (s.style === 'sandals') {
    // Sandal bãi biển thanh thoát: bàn chân nhỏ xinh + đế gỗ bần + quai chéo & khóa vàng
    oval(fx, ay + 1.05, rx - 0.12, 0.78, back ? shade(L.skin, -16) : L.skin, null, 0.24);
    line(() => (M(fx - rx + 0.1, soleY - 0.25), Q(fx, soleY + 0.25, fx + rx - 0.1, soleY - 0.25)), shade(col, -34), 0.62);
    line(() => (M(fx - 1.05, ay + 0.72), Q(fx, ay + 0.36, fx + 1.05, ay + 0.72)), col, 0.5);
    line(() => (M(x - 1.0, ay - 0.05), Ln(x + 1.0, ay - 0.05)), col, 0.38);
    dot(x + (side ? 0.78 : dirSign * 0.78), ay - 0.05, 0.22, '#f4c430');
  } else if (s.style === 'boots') {
    drawTaperSeg(x, ay - 2.1, x, ay + 0.55, ankleR + 0.42, ankleR + 0.35, col, soft(col, ay - 2.1, ay + 0.8, 28, -28), 0.28);
    shape(
      () => (
        M(fx - rx, ay + 1.25),
        Q(fx - rx, ay + 0.15, fx, ay + 0.2),
        Q(fx + rx, ay + 0.2, fx + rx, ay + 1.35),
        Q(fx, soleY + 0.32, fx - rx, ay + 1.25)
      ),
      col,
      soft(col, ay, soleY + 0.3),
      0.28,
    );
    line(() => (M(fx - rx + 0.18, soleY - 0.15), Q(fx, soleY + 0.34, fx + rx - 0.18, soleY - 0.15)), shade(col, -52), 0.52);
    line(() => (M(x - ankleR - 0.28, ay - 1.85), Ln(x + ankleR + 0.28, ay - 1.85)), shade(col, 42), 0.46);
  } else if (s.style === 'sneakers') {
    // Sneaker hiện đại: đế trắng uốn cong, mảng màu bên hông & dây giày tinh tế
    const stripe = L.top.trim ?? '#0ea5e9';
    shape(
      () => (
        M(fx - rx - 0.05, ay + 1.25),
        Q(fx - rx, ay - 0.05, x, ay - 0.12),
        Q(fx + rx, ay + 0.05, fx + rx + 0.08, ay + 1.32),
        Q(fx, soleY + 0.34, fx - rx - 0.05, ay + 1.25)
      ),
      col,
      soft(col, ay - 0.2, soleY + 0.2, 16, -24),
      0.28,
    );
    line(() => (M(fx - rx, soleY - 0.28), Q(fx, soleY + 0.34, fx + rx, soleY - 0.28)), '#ffffff', 0.62);
    line(() => (M(fx - rx + 0.15, soleY - 0.04), Q(fx, soleY + 0.46, fx + rx - 0.15, soleY - 0.04)), shade(stripe, -24), 0.28);
    line(
      () =>
        side
          ? (M(fx - 1.25, ay + 0.95), Q(fx, ay + 0.42, fx + 1.05, ay + 1.08))
          : (M(fx - 1.05, ay + 1.08), Q(fx, ay + 0.58, fx + 1.05, ay + 1.08)),
      stripe,
      0.38,
    );
    line(() => (M(x - 0.52, ay + 0.22), Ln(x + 0.52, ay + 0.22)), shade(col, -52), 0.22);
    line(() => (M(x - 0.46, ay + 0.58), Ln(x + 0.46, ay + 0.58)), shade(col, -52), 0.22);
  } else if (s.style === 'shark_slides') {
    // Dép lê cá mập phồng mềm siêu cưng với hàm răng trắng & vây lưng nhỏ
    oval(fx, ay + 1.1, rx - 0.15, 0.72, back ? shade(L.skin, -16) : L.skin, null, 0.2);
    shape(
      () => (
        M(fx - rx - 0.08, ay + 1.32),
        Q(fx - rx * 0.8, ay + 0.05, fx, ay - 0.05),
        Q(fx + rx * 0.95, ay + 0.08, fx + rx + 0.1, ay + 1.36),
        Q(fx, soleY + 0.42, fx - rx - 0.08, ay + 1.32)
      ),
      col,
      soft(col, ay - 0.1, soleY + 0.35, 28, -24),
      0.26,
    );
    // Vây lưng mini
    shape(() => (M(x - 0.35, ay + 0.08), Q(x - 0.1, ay - 0.92, x + 0.48, ay + 0.08)), shade(col, -20), null, 0.2);
    // Răng cá mập trắng nhỏ & mắt tròn bóng
    const tx = side ? fx + 0.95 : fx;
    line(() => (M(tx - 0.75, ay + 1.25), Ln(tx - 0.4, ay + 0.92), Ln(tx, ay + 1.28), Ln(tx + 0.4, ay + 0.92), Ln(tx + 0.75, ay + 1.25)), '#ffffff', 0.26);
    dot(tx - 0.45, ay + 0.52, 0.22, '#1e2230');
    dot(tx + 0.45, ay + 0.52, 0.22, '#1e2230');
  } else if (s.style === 'canvas') {
    // Giày vải canvas kem tối giản, mũi cao su trắng & viền foxing nâu ấm
    shape(
      () => (
        M(fx - rx, ay + 1.24),
        Q(fx - rx, ay - 0.02, x, ay - 0.08),
        Q(fx + rx, ay + 0.08, fx + rx + 0.05, ay + 1.3),
        Q(fx, soleY + 0.32, fx - rx, ay + 1.24)
      ),
      col,
      soft(col, ay - 0.1, soleY + 0.2, 12, -22),
      0.26,
    );
    oval(fx + (side ? 1.15 : dirSign * 0.55), ay + 1.12, 0.82, 0.48, '#ffffff', null, 0.18);
    line(() => (M(fx - rx, soleY - 0.24), Q(fx, soleY + 0.32, fx + rx, soleY - 0.24)), '#ffffff', 0.62);
    line(() => (M(fx - rx + 0.15, soleY - 0.05), Q(fx, soleY + 0.42, fx + rx - 0.15, soleY - 0.05)), '#78350f', 0.24);
    line(() => (M(x - 0.48, ay + 0.28), Ln(x + 0.48, ay + 0.28)), '#a8a29e', 0.22);
    line(() => (M(x - 0.44, ay + 0.62), Ln(x + 0.44, ay + 0.62)), '#a8a29e', 0.22);
  } else if (s.style === 'neon_sneaker') {
    // Sneaker streetwear đen đế neon phát sáng xanh-hồng cực chất
    shape(
      () => (
        M(fx - rx - 0.08, ay + 1.28),
        Q(fx - rx, ay - 0.15, x, ay - 0.22),
        Q(fx + rx, ay + 0.05, fx + rx + 0.12, ay + 1.34),
        Q(fx, soleY + 0.38, fx - rx - 0.08, ay + 1.28)
      ),
      col,
      soft(col, ay - 0.25, soleY + 0.25, 22, -20),
      0.28,
    );
    line(() => (M(fx - rx, soleY - 0.22), Q(fx, soleY + 0.36, fx + rx, soleY - 0.22)), '#00f5d4', 0.6);
    line(() => (M(fx - rx * 0.72, ay + 0.85), Ln(fx, ay + 0.48), Ln(fx + rx * 0.68, ay + 0.95)), '#f43f5e', 0.42);
    line(() => (M(x - 0.46, ay + 0.18), Ln(x + 0.46, ay + 0.18)), '#00f5d4', 0.24);
    line(() => (M(x - 0.42, ay + 0.52), Ln(x + 0.42, ay + 0.52)), '#f43f5e', 0.24);
  } else if (s.style === 'pearl_heels') {
    // Giày cao gót lụa hồng ngọc trai quý cô
    shape(
      () => (
        M(fx - rx + 0.12, ay + 1.15),
        Q(fx - rx + 0.15, ay + 0.32, x, ay + 0.28),
        Q(fx + rx, ay + 0.25, fx + rx, ay + 1.3),
        Q(fx + 0.2, soleY + 0.22, fx - rx + 0.12, ay + 1.15)
      ),
      col,
      soft(col, ay + 0.2, soleY + 0.2, 16, -24),
      0.25,
    );
    // Quai cổ chân kết hạt ngọc trai
    line(() => (M(x - ankleR - 0.1, ay - 0.15), Q(x, ay + 0.18, x + ankleR + 0.1, ay - 0.15)), '#f4c430', 0.28);
    for (const dx of [-0.55, 0, 0.55]) dot(x + dx, ay + 0.02, 0.24, '#ffffff');
    line(() => (M(fx - rx + 0.25, soleY - 0.16), Q(fx, soleY + 0.24, fx + rx - 0.25, soleY - 0.16)), '#f472b6', 0.34);
    dot(fx + (side ? 0.85 : dirSign * 0.42), ay + 0.68, 0.3, '#f472b6');
  } else if (s.style === 'arctic_boots') {
    // Bốt tuyết xanh băng lót cổ lông cừu trắng bồng bềnh
    drawTaperSeg(x, ay - 2.2, x, ay + 0.55, ankleR + 0.46, ankleR + 0.4, col, soft(col, ay - 2.2, ay + 0.8, 28, -26), 0.28);
    shape(
      () => (
        M(fx - rx - 0.05, ay + 1.28),
        Q(fx - rx, ay + 0.12, fx, ay + 0.16),
        Q(fx + rx, ay + 0.18, fx + rx + 0.05, ay + 1.34),
        Q(fx, soleY + 0.36, fx - rx - 0.05, ay + 1.28)
      ),
      col,
      soft(col, ay, soleY + 0.3),
      0.28,
    );
    // Cổ lông cừu trắng bông mềm
    for (const dx of [-0.95, 0, 0.95]) oval(x + dx, ay - 2.05, 0.72, 0.58, '#ffffff', soft('#ffffff', ay - 2.6, ay - 1.5, 4, -18), 0.2);
    line(() => (M(fx - rx + 0.12, soleY - 0.12), Q(fx, soleY + 0.38, fx + rx - 0.12, soleY - 0.12)), '#e2e8f0', 0.56);
    line(() => (M(x - 0.42, ay - 0.85), Ln(x + 0.42, ay - 0.45)), '#f8fafc', 0.22);
    line(() => (M(x + 0.42, ay - 0.85), Ln(x - 0.42, ay - 0.45)), '#f8fafc', 0.22);
  } else if (s.style === 'hermes_wings') {
    // Giày chiến thần vàng mọc đôi cánh trắng nhỏ ở cổ chân
    const wingDir = side ? -1 : dirSign;
    shape(
      () => (
        M(x + wingDir * 0.6, ay - 0.4),
        Q(x + wingDir * 2.6, ay - 2.0, x + wingDir * 2.9, ay - 3.2),
        Q(x + wingDir * 1.9, ay - 2.1, x + wingDir * 2.2, ay - 1.3),
        Q(x + wingDir * 1.3, ay - 1.0, x + wingDir * 0.5, ay + 0.1)
      ),
      '#ffffff',
      soft('#ffffff', ay - 3.2, ay + 0.1, 6, -24),
      0.22,
    );
    drawTaperSeg(x, ay - 1.6, x, ay + 0.5, ankleR + 0.32, ankleR + 0.28, col, soft(col, ay - 1.6, ay + 0.6, 42, -26), 0.25);
    shape(
      () => (
        M(fx - rx, ay + 1.24),
        Q(fx - rx, ay + 0.15, fx, ay + 0.16),
        Q(fx + rx, ay + 0.18, fx + rx, ay + 1.32),
        Q(fx, soleY + 0.3, fx - rx, ay + 1.24)
      ),
      col,
      soft(col, ay, soleY + 0.3, 44, -28),
      0.26,
    );
    line(() => (M(x - 0.85, ay - 1.05), Ln(x + 0.85, ay - 0.45)), '#fef08a', 0.26);
    line(() => (M(x + 0.85, ay - 1.05), Ln(x - 0.85, ay - 0.45)), '#fef08a', 0.26);
  } else if (s.style === 'aurora_royal') {
    // Hài pha lê cực quang phát sáng chuyển sắc tinh tú
    const ag = vg(ay - 1.2, soleY + 0.3, [
      [0, '#f0fdfa'],
      [0.45, '#67e8f9'],
      [0.8, '#c084fc'],
      [1, '#f472b6'],
    ]);
    shape(
      () => (
        M(fx - rx, ay + 1.24),
        Q(fx - rx, ay + 0.05, x, ay - 0.06),
        Q(fx + rx, ay + 0.08, fx + rx + 0.05, ay + 1.32),
        Q(fx, soleY + 0.32, fx - rx, ay + 1.24)
      ),
      col,
      ag,
      0.26,
    );
    line(() => (M(x - ankleR - 0.15, ay - 0.35), Q(x, ay + 0.1, x + ankleR + 0.15, ay - 0.35)), '#fde047', 0.34);
    line(() => (M(fx - rx + 0.2, soleY - 0.16), Q(fx, soleY + 0.3, fx + rx - 0.2, soleY - 0.16)), '#fde047', 0.36);
    sparkle(fx + (side ? 0.65 : dirSign * 0.45), ay + 0.55, 0.48, '#ffffff');
  } else {
    // Giày Mary Jane / Loafer thanh lịch bóng sáng
    shape(
      () => (
        M(fx - rx + 0.05, ay + 1.2),
        Q(fx - rx + 0.05, ay + 0.08, x, ay + 0.05),
        Q(fx + rx, ay + 0.12, fx + rx, ay + 1.28),
        Q(fx, soleY + 0.26, fx - rx + 0.05, ay + 1.2)
      ),
      col,
      soft(col, ay, soleY + 0.2, 26, -30),
      0.28,
    );
    line(() => (M(fx - rx + 0.2, soleY - 0.22), Q(fx, soleY + 0.26, fx + rx - 0.2, soleY - 0.22)), shade(col, -52), 0.38);
    if (L.female) {
      line(() => (M(x - ankleR - 0.12, ay + 0.18), Q(x, ay + 0.42, x + ankleR + 0.12, ay + 0.18)), shade(col, -20), 0.36);
      dot(x + (side ? 0.72 : dirSign * 0.75), ay + 0.24, 0.22, '#f4c430');
    }
    dot(fx + (side ? 0.72 : -0.34), ay + 0.66, 0.32, rgba('#ffffff', 0.76));
  }
}

/** Phần hông quần / váy xếp ly / chân váy jean / váy cao cấp */
function drawBottom(L: AvatarLook, dir: Dir) {
  const side = dir === 'side';
  const b = L.bottom;
  if (
    b.style === 'pants' ||
    b.style === 'shorts' ||
    b.style === 'waders' ||
    b.style === 'beach_shorts' ||
    b.style === 'ripped_jeans' ||
    b.style === 'sport_shorts' ||
    b.style === 'imperial_silk'
  ) {
    shape(
      () => (side ? rr(11.9, 31.4, 6.2, 3.0, 1.05) : rr(10.8, 31.4, 8.4, 3.0, 1.05)),
      b.color,
      soft(b.color, 31.4, 34.4),
    );
    if (b.style === 'imperial_silk') {
      const gCol = b.trim ?? '#f4c430';
      shape(() => (side ? rr(11.8, 31.3, 6.4, 0.95, 0.3) : rr(10.7, 31.3, 8.6, 0.95, 0.3)), gCol, soft(gCol, 31.3, 32.3, 36, -24), 0.2);
      if (!side) {
        dot(CX, 31.8, 0.44, '#10b981');
      }
    }
  } else if (b.style === 'mermaid_skirt') {
    // Chân váy tiên cá ánh ngọc bích ôm eo xòe đuôi cá lấp lánh
    const col = b.color;
    const g = vg(31.2, 40.4, [
      [0, '#5eead4'],
      [0.45, col],
      [0.82, '#0284c7'],
      [1, b.trim ?? '#f0abfc'],
    ]);
    if (side) {
      shape(() => {
        M(12.3, 31.4);
        Ln(17.7, 31.4);
        Q(18.0, 35.0, 19.6, 39.2);
        Q(15.0, 40.4, 10.4, 39.2);
        Q(12.0, 35.0, 12.3, 31.4);
      }, col, g);
    } else {
      shape(() => {
        M(11.4, 31.4);
        Ln(18.6, 31.4);
        Q(18.4, 35.2, 21.8, 39.0);
        Q(18.5, 40.5, CX, 39.3);
        Q(11.5, 40.5, 8.2, 39.0);
        Q(11.6, 35.2, 11.4, 31.4);
      }, col, g);
      // Họa tiết vảy cá óng ánh & chuỗi ngọc trai eo
      for (const [sx, sy] of [
        [13.4, 34.0],
        [16.6, 34.0],
        [CX, 35.4],
        [12.8, 36.8],
        [17.2, 36.8],
      ]) {
        c.beginPath();
        c.arc(sx, sy, 0.95, 0.15 * Math.PI, 0.85 * Math.PI);
        ink(rgba('#ffffff', 0.56), 0.24);
      }
      for (const px of [12.0, 13.5, CX, 16.5, 18.0]) dot(px, 31.8, 0.34, '#fffdf8');
      sparkle(11.6, 38.2, 0.52, '#ffffff');
      sparkle(18.4, 38.0, 0.46, '#fef08a');
    }
  } else if (b.style === 'nebula_skirt') {
    // Váy tinh vân ngân hà đa tầng lấp lánh ánh sao vũ trụ
    const col = b.color;
    const g = vg(31.2, 38.4, [
      [0, '#1e1b4b'],
      [0.42, '#4338ca'],
      [0.74, '#0284c7'],
      [1, '#e879f9'],
    ]);
    if (side) {
      shape(() => {
        M(12.2, 31.4);
        Ln(17.8, 31.4);
        Q(19.8, 34.4, 20.6, 37.6);
        Q(15.0, 38.8, 9.4, 37.6);
        Q(10.2, 34.4, 12.2, 31.4);
      }, col, g);
    } else {
      shape(() => {
        M(11.1, 31.4);
        Ln(18.9, 31.4);
        Q(21.4, 34.4, 22.3, 37.6);
        Q(19.8, 38.6, 17.6, 37.8);
        Q(CX, 38.8, 12.4, 37.8);
        Q(10.2, 38.6, 7.7, 37.6);
        Q(8.6, 34.4, 11.1, 31.4);
      }, col, g);
      // Vệt sáng tinh vân & sao trời
      line(() => (M(9.2, 35.6), Q(CX, 34.2, 20.8, 36.2)), rgba('#67e8f9', 0.62), 0.55);
      line(() => (M(8.4, 37.2), Q(CX, 38.4, 21.6, 37.2)), '#fde047', 0.42);
      sparkle(11.6, 34.8, 0.55, '#fef08a');
      sparkle(18.2, 35.6, 0.58, '#ffffff');
      sparkle(CX, 36.8, 0.46, '#67e8f9');
      dot(13.4, 33.4, 0.22, '#ffffff');
      dot(16.8, 33.6, 0.22, '#fde047');
    }
  } else if (b.style === 'skirt' || b.style === 'denim_skirt' || b.style === 'plaid_skirt') {
    const col = b.color;
    const g = soft(col, 31.2, 37.4, 28, -34);
    if (side) {
      shape(() => {
        M(12.2, 31.4);
        Ln(17.8, 31.4);
        Q(19.4, 34.2, 20.1, 36.9);
        Q(15.0, 37.9, 9.9, 36.9);
        Q(10.6, 34.2, 12.2, 31.4);
      }, col, g);
      if (b.style === 'plaid_skirt') {
        line(() => (M(10.6, 34.2), Q(15.0, 34.8, 19.4, 34.2)), '#1e293b', 0.45);
        line(() => (M(10.1, 35.9), Q(15.0, 36.6, 19.9, 35.9)), b.trim ?? '#fef08a', 0.34);
      }
    } else {
      shape(() => {
        M(11.2, 31.4);
        Ln(18.8, 31.4);
        Q(20.9, 34.2, 21.7, 36.8);
        Q(19.9, 37.7, 18.2, 37.1);
        Q(16.6, 37.8, CX, 37.2);
        Q(13.4, 37.8, 11.8, 37.1);
        Q(10.1, 37.7, 8.3, 36.8);
        Q(9.1, 34.2, 11.2, 31.4);
      }, col, g);
      if (b.style === 'denim_skirt') {
        line(() => (M(CX, 31.8), Ln(CX, 36.9)), shade(col, -36), 0.26);
        for (const yy of [32.7, 34.2, 35.7]) dot(CX, yy, 0.26, '#e2c07a');
        line(() => (M(9.0, 36.3), Q(CX, 37.2, 21.0, 36.3)), '#e2c07a', 0.25);
      } else if (b.style === 'plaid_skirt') {
        // Kẻ caro học viện sắc nét (đường kẻ dọc đậm + sọc ngang vàng kem & xanh than)
        for (const [x0, x1] of [
          [12.2, 10.4],
          [13.6, 12.7],
          [CX, CX],
          [16.4, 17.3],
          [17.8, 19.6],
        ])
          line(() => (M(x0, 31.8), Ln(x1, 36.8)), '#1e293b', 0.32);
        line(() => (M(9.8, 33.8), Q(CX, 34.5, 20.2, 33.8)), '#1e293b', 0.42);
        line(() => (M(8.9, 35.7), Q(CX, 36.5, 21.1, 35.7)), b.trim ?? '#fef08a', 0.36);
        line(() => (M(13.2, 31.8), Ln(12.2, 36.8)), rgba(b.trim ?? '#fef08a', 0.78), 0.22);
        line(() => (M(16.8, 31.8), Ln(17.8, 36.8)), rgba(b.trim ?? '#fef08a', 0.78), 0.22);
      } else {
        for (const [x0, x1] of [
          [12.1, 10.3],
          [13.4, 12.5],
          [CX, CX],
          [16.6, 17.5],
          [17.9, 19.7],
        ])
          line(() => (M(x0, 32.1), Ln(x1, 36.7)), coolShadow(col, -32), 0.24);
        line(() => (M(8.9, 36.5), Q(CX, 37.5, 21.1, 36.5)), rgba('#ffffff', 0.34), 0.28);
      }
    }
    if (b.trim && b.style === 'skirt') {
      for (const y of [35.5, 36.25])
        line(
          () => (side ? (M(10.3, y - 0.1), Q(15.0, y + 0.65, 19.7, y - 0.1)) : (M(8.7, y), Q(CX, y + 0.82, 21.3, y))),
          b.trim!,
          0.26,
        );
    }
  }
}

// ---------------------------------------------------------------- thân áo & trang phục câu cá / thời trang (y: 23.5 .. 33.4)

function torsoPath(side: boolean, female = false) {
  if (female) {
    if (side) {
      M(12.6, 24.0);
      Q(15.0, 23.4, 17.4, 24.1);
      Q(18.1, 25.0, 17.8, 27.0);
      Q(17.1, 29.0, 17.3, 30.6);
      Q(18.2, 32.0, 18.0, 33.2);
      Q(15.0, 33.9, 12.0, 33.2);
      Q(11.9, 31.9, 12.6, 30.4);
      Q(12.9, 28.8, 12.3, 26.8);
      Q(12.0, 24.9, 12.6, 24.0);
    } else {
      M(11.6, 24.2);
      Q(CX, 23.4, 18.4, 24.2);
      Q(19.1, 24.9, 18.7, 26.8);
      Q(17.8, 28.9, 18.1, 30.5);
      Q(19.4, 32.0, 19.2, 33.2);
      Q(CX, 34.0, 10.8, 33.2);
      Q(10.6, 32.0, 11.9, 30.5);
      Q(12.2, 28.9, 11.3, 26.8);
      Q(10.9, 24.9, 11.6, 24.2);
    }
    return;
  }
  if (side) {
    M(12.3, 24.0);
    Q(15.0, 23.4, 17.7, 24.0);
    Q(18.4, 24.8, 18.2, 26.6);
    Ln(17.7, 30.6);
    Q(18.3, 32.0, 18.1, 33.2);
    Q(15.0, 33.9, 11.9, 33.2);
    Q(11.7, 32.0, 12.3, 30.6);
    Ln(11.9, 26.6);
    Q(11.7, 24.8, 12.3, 24.0);
  } else {
    M(11.1, 24.2);
    Q(CX, 23.4, 18.9, 24.2);
    Q(19.6, 24.8, 19.3, 26.6);
    Ln(18.6, 30.5);
    Q(19.3, 32.0, 19.1, 33.2);
    Q(CX, 34.0, 10.9, 33.2);
    Q(10.7, 32.0, 11.4, 30.5);
    Ln(10.7, 26.6);
    Q(10.4, 24.8, 11.1, 24.2);
  }
}

function belt(side: boolean, y = 30.4, col = '#4a2a14', buckle = '#f4c430') {
  c.beginPath();
  if (side) rr(11.8, y, 6.4, 1.15, 0.34);
  else rr(10.9, y, 8.2, 1.15, 0.34);
  fill(col);
  c.beginPath();
  if (side) rr(16.6, y - 0.1, 1.4, 1.38, 0.28);
  else rr(14.15, y - 0.1, 1.7, 1.38, 0.28);
  fill(buckle);
  dot(side ? 17.1 : 14.6, y + 0.3, 0.2, '#ffffff');
}

function drawTop(L: AvatarLook, dir: Dir) {
  const T = L.top;
  const side = dir === 'side';
  const up = dir === 'up';
  const col = T.color;
  const trim = T.trim ?? shade(col, -36);
  const dk = coolShadow(col, -34);
  const lt = shade(col, 34);

  // Phần tà dài vẽ trước thân trên
  if (T.style === 'robe') {
    const g = soft(col, 31.6, 41.2, 18, -40);
    shape(
      () =>
        side
          ? (M(12.2, 31.8), Ln(17.8, 31.8), Q(19.8, 36.2, 20.1, 40.5), Q(15.0, 41.4, 10.2, 40.5), Q(10.7, 36.2, 12.2, 31.8))
          : (M(11.1, 31.8), Ln(18.9, 31.8), Q(21.0, 36.2, 21.7, 40.6), Q(CX, 41.6, 8.3, 40.6), Q(9.0, 36.2, 11.1, 31.8)),
      col,
      g,
    );
    line(() => (side ? (M(10.4, 40.1), Q(15.0, 40.9, 19.9, 40.1)) : (M(8.5, 40.2), Q(CX, 41.1, 21.5, 40.2))), trim, 0.72);
    if (!up && !side) c.beginPath(), rr(14.15, 31.8, 1.7, 8.8, 0.28), fill(trim);
  } else if (T.style === 'kimono_summer') {
    const g = soft(col, 31.4, 40.8, 20, -36);
    shape(
      () =>
        side
          ? (M(12.2, 31.6), Ln(17.8, 31.6), Q(19.1, 36.0, 19.4, 40.2), Q(15.0, 41.0, 10.8, 40.2), Q(11.3, 36.0, 12.2, 31.6))
          : (M(11.1, 31.6), Ln(18.9, 31.6), Q(20.1, 36.0, 20.5, 40.3), Q(CX, 41.1, 9.5, 40.3), Q(9.9, 36.0, 11.1, 31.6)),
      col,
      g,
    );
    if (!side) {
      line(
        () => (M(9.9, 39.2), Q(11.6, 38.2, 13.3, 39.2), Q(CX, 38.2, 16.7, 39.2), Q(18.4, 38.2, 20.1, 39.2)),
        rgba('#ffffff', 0.6),
        0.32,
      );
      flower5(12.4, 36.4, 0.88, '#fbcfe8', '#fde047');
      flower5(17.5, 37.5, 0.78, '#fbcfe8', '#fde047');
      if (!up) line(() => (M(14.0, 31.8), Ln(15.6, 40.2)), shade(col, -42), 0.3);
    }
  } else if (T.style === 'dress' || T.style === 'sundress_daisy') {
    const g = soft(col, 30.2, 38.2, 26, -32);
    shape(
      () =>
        side
          ? (M(12.2, 30.4), Ln(17.8, 30.4), Q(20.2, 34.0, 20.6, 37.6), Q(15.0, 38.6, 9.8, 37.6), Q(10.5, 34.0, 12.2, 30.4))
          : (
              M(11.3, 30.4),
              Ln(18.7, 30.4),
              Q(21.8, 34.0, 22.4, 37.6),
              Q(20.5, 38.5, 18.7, 37.8),
              Q(16.8, 38.6, CX, 37.9),
              Q(13.2, 38.6, 11.3, 37.8),
              Q(9.5, 38.5, 7.6, 37.6),
              Q(8.2, 34.0, 11.3, 30.4)
            ),
      col,
      g,
    );
    line(() => (side ? (M(10.0, 37.3), Q(15.0, 38.2, 20.4, 37.3)) : (M(7.9, 37.3), Q(CX, 38.3, 22.1, 37.3))), trim, 0.58);
    if (!side && T.style === 'sundress_daisy') {
      flower5(11.6, 35.3, 0.82, '#ffffff', '#facc15');
      flower5(18.4, 35.1, 0.82, '#ffffff', '#facc15');
      flower5(CX, 36.2, 0.7, '#ffffff', '#facc15');
    } else if (!side) {
      for (const [x0, x1] of [
        [12.8, 11.3],
        [17.2, 18.7],
      ])
        line(() => (M(x0, 31.2), Ln(x1, 37.0)), shade(col, -26), 0.26);
    }
  } else if (T.style === 'gown') {
    const g = soft(col, 30.2, 41.2, 28, -36);
    shape(
      () =>
        side
          ? (M(12.2, 30.4), Ln(17.8, 30.4), Q(20.7, 35.8, 21.1, 40.6), Q(15.0, 41.6, 9.4, 40.6), Q(10.0, 35.8, 12.2, 30.4))
          : (
              M(11.4, 30.4),
              Ln(18.6, 30.4),
              Q(22.4, 35.8, 23.0, 40.6),
              Q(21.0, 41.5, 19.0, 40.8),
              Q(17.0, 41.6, CX, 40.9),
              Q(13.0, 41.6, 11.0, 40.8),
              Q(9.0, 41.5, 7.0, 40.6),
              Q(7.6, 35.8, 11.4, 30.4)
            ),
      col,
      g,
    );
    if (!side) {
      line(
        () => (M(8.4, 36.2), Q(10.0, 37.1, 11.7, 36.4), Q(13.3, 37.2, CX, 36.5), Q(16.7, 37.2, 18.3, 36.4), Q(20.0, 37.1, 21.6, 36.2)),
        trim,
        0.5,
      );
      sparkle(11.8, 38.4, 0.52, rgba('#ffffff', 0.85));
      sparkle(18.5, 37.8, 0.46, rgba('#ffffff', 0.85));
    }
    line(() => (side ? (M(9.6, 40.3), Q(15.0, 41.2, 20.9, 40.3)) : (M(7.3, 40.3), Q(CX, 41.4, 22.7, 40.3))), trim, 0.72);
  } else if (T.style === 'battledress') {
    const g = soft(col, 30.6, 37.8, 36, -34);
    shape(
      () =>
        side
          ? (M(12.2, 30.8), Ln(17.8, 30.8), Q(20.1, 34.4, 20.5, 37.4), Q(15.0, 38.2, 9.8, 37.4), Q(10.4, 34.4, 12.2, 30.8))
          : (M(11.2, 30.8), Ln(18.8, 30.8), Q(21.6, 34.4, 22.1, 37.4), Q(CX, 38.4, 7.9, 37.4), Q(8.4, 34.4, 11.2, 30.8)),
      col,
      g,
    );
    if (!side) for (const [x0, x1] of [[12.8, 11.2], [CX, CX], [17.2, 18.8]]) line(() => (M(x0, 31.2), Ln(x1, 37.5)), shade(col, -42), 0.3);
    line(() => (side ? (M(10.0, 37.2), Q(15.0, 38.0, 20.3, 37.2)) : (M(8.1, 37.2), Q(CX, 38.2, 21.9, 37.2))), trim, 0.72);
  } else if (T.style === 'aodai') {
    const g = soft(col, 31.6, 40.6, 22, -34);
    shape(
      () =>
        side
          ? (M(12.6, 32.2), Ln(17.5, 32.2), Q(18.6, 36.2, 19.4, 40.1), Ln(14.1, 40.3), Q(13.1, 36.2, 12.6, 32.2))
          : (M(12.0, 32.2), Ln(18.0, 32.2), Q(17.8, 36.4, 17.5, 40.3), Q(CX, 40.8, 12.5, 40.3), Q(12.2, 36.4, 12.0, 32.2)),
      col,
      g,
    );
    line(() => (side ? (M(14.1, 40.1), Ln(19.3, 39.9)) : (M(12.6, 40.1), Q(CX, 40.6, 17.4, 40.1))), trim, 0.65);
  } else if (T.style === 'hanbok') {
    // Váy chima cung đình bồng bềnh sắc ngọc lục bảo thêu gấm vàng
    const chima = L.inner ?? '#0d9488';
    const g = soft(chima, 29.4, 41.2, 26, -34);
    shape(
      () =>
        side
          ? (M(11.8, 29.6), Ln(18.2, 29.6), Q(21.0, 35.6, 21.4, 40.6), Q(15.0, 41.8, 8.8, 40.6), Q(9.6, 35.6, 11.8, 29.6))
          : (
              M(11.2, 29.6),
              Ln(18.8, 29.6),
              Q(22.8, 35.4, 23.4, 40.6),
              Q(20.6, 41.8, 18.0, 41.0),
              Q(CX, 41.8, 12.0, 41.0),
              Q(9.4, 41.8, 6.6, 40.6),
              Q(7.2, 35.4, 11.2, 29.6)
            ),
      chima,
      g,
    );
    if (!side) {
      for (const [x0, x1] of [[12.6, 10.0], [CX, CX], [17.4, 20.0]])
        line(() => (M(x0, 30.8), Ln(x1, 40.2)), coolShadow(chima, -30), 0.24);
    }
    line(() => (side ? (M(9.2, 40.1), Q(15.0, 41.3, 21.0, 40.1)) : (M(7.1, 40.2), Q(CX, 41.4, 22.9, 40.2))), trim, 0.72);
    if (!side) {
      for (const xx of [10.6, CX, 19.4]) dot(xx, 39.2, 0.34, '#fef08a');
    }
  } else if (T.style === 'sakura_kimono') {
    // Tà kimono hoa anh đào hoàng gia dài thướt tha rải hoa đào & viền sóng vàng
    const g = soft(col, 31.2, 41.0, 24, -34);
    shape(
      () =>
        side
          ? (M(12.2, 31.4), Ln(17.8, 31.4), Q(19.5, 36.2, 19.8, 40.4), Q(15.0, 41.3, 10.4, 40.4), Q(11.0, 36.2, 12.2, 31.4))
          : (M(11.0, 31.4), Ln(19.0, 31.4), Q(20.4, 36.2, 21.0, 40.5), Q(CX, 41.4, 9.0, 40.5), Q(9.6, 36.2, 11.0, 31.4)),
      col,
      g,
    );
    line(() => (side ? (M(10.6, 40.0), Q(15.0, 40.9, 19.6, 40.0)) : (M(9.2, 40.1), Q(CX, 41.0, 20.8, 40.1))), '#f4c430', 0.64);
    if (!side) {
      flower5(11.9, 36.2, 0.94, '#ffffff', '#f472b6');
      flower5(17.9, 37.8, 0.88, '#ffe4ef', '#facc15');
      flower5(14.8, 39.0, 0.72, '#ffffff', '#f472b6');
      if (!up) line(() => (M(13.8, 31.8), Ln(15.4, 40.4)), shade(col, -40), 0.28);
    }
  } else if (T.style === 'admiral_coat') {
    // Đuôi áo lễ phục Đô Đốc xẻ tà viền vàng oai phong
    const g = soft(col, 31.8, 37.2, 12, -24);
    shape(
      () =>
        side
          ? (M(11.6, 32.0), Ln(18.0, 32.0), Ln(18.6, 36.6), Q(14.8, 37.2, 10.8, 36.4))
          : (M(10.6, 32.0), Ln(19.4, 32.0), Ln(20.4, 36.8), Ln(16.0, 36.6), Ln(CX, 33.6), Ln(14.0, 36.6), Ln(9.6, 36.8)),
      col,
      g,
    );
    line(
      () => (side ? (M(11.0, 36.2), Q(14.8, 37.0, 18.4, 36.4)) : (M(9.9, 36.5), Ln(14.0, 36.4), M(16.0, 36.4), Ln(20.1, 36.5))),
      trim,
      0.56,
    );
  } else if (T.style === 'galaxy_tuxedo') {
    // Nữ: đầm dạ hội tinh tú bồng bềnh; Nam: đuôi áo đuôi tôm ngân hà lấp lánh
    if (L.female) {
      const g = vg(30.4, 41.2, [
        [0, '#1e1b4b'],
        [0.45, '#312e81'],
        [0.78, '#4c1d95'],
        [1, '#0ea5e9'],
      ]);
      shape(
        () =>
          side
            ? (M(12.2, 30.6), Ln(17.8, 30.6), Q(20.6, 36.0, 21.0, 40.6), Q(15.0, 41.6, 9.2, 40.6), Q(9.8, 36.0, 12.2, 30.6))
            : (M(11.3, 30.6), Ln(18.7, 30.6), Q(22.2, 36.0, 22.8, 40.6), Q(CX, 41.8, 7.2, 40.6), Q(7.8, 36.0, 11.3, 30.6)),
        col,
        g,
      );
      if (!side) {
        line(() => (M(8.4, 37.2), Q(CX, 35.4, 21.6, 37.6)), rgba('#67e8f9', 0.52), 0.56);
        sparkle(11.6, 35.8, 0.58, '#fef08a');
        sparkle(18.4, 36.4, 0.54, '#ffffff');
        sparkle(CX, 38.6, 0.5, '#67e8f9');
      }
      line(() => (side ? (M(9.5, 40.3), Q(15.0, 41.3, 20.8, 40.3)) : (M(7.6, 40.3), Q(CX, 41.5, 22.4, 40.3))), trim, 0.65);
    } else {
      const g = vg(32.0, 38.0, [
        [0, '#1e1b4b'],
        [1, '#312e81'],
      ]);
      shape(
        () =>
          side
            ? (M(11.8, 32.0), Ln(17.4, 32.0), Ln(17.2, 37.4), Ln(11.2, 37.6))
            : (M(10.8, 32.0), Ln(19.2, 32.0), Ln(20.2, 37.8), Ln(16.2, 37.2), Ln(CX, 33.4), Ln(13.8, 37.2), Ln(9.8, 37.8)),
        col,
        g,
      );
      if (!side) {
        sparkle(11.8, 35.8, 0.42, '#fef08a');
        sparkle(18.2, 35.8, 0.42, '#67e8f9');
      }
    }
  } else if (T.style === 'aurora_empress') {
    // Thiên Y Cực Quang Tối Thượng: tà tiên y chuyển sắc cực quang lung linh huyền thoại
    const ag = vg(30.0, 41.6, [
      [0, '#f0fdfa'],
      [0.34, '#67e8f9'],
      [0.68, '#c084fc'],
      [1, '#f472b6'],
    ]);
    shape(
      () =>
        side
          ? (M(12.0, 30.2), Ln(18.0, 30.2), Q(21.2, 35.8, 21.6, 40.8), Q(15.0, 41.8, 8.6, 40.8), Q(9.2, 35.8, 12.0, 30.2))
          : (
              M(11.0, 30.2),
              Ln(19.0, 30.2),
              Q(22.8, 35.8, 23.5, 40.8),
              Q(20.6, 41.9, 17.8, 41.1),
              Q(CX, 42.0, 12.2, 41.1),
              Q(9.4, 41.9, 6.5, 40.8),
              Q(7.2, 35.8, 11.0, 30.2)
            ),
      col,
      ag,
    );
    if (!side) {
      // Dải lụa sao cực quang chữ V giữa tà & ánh sao lấp lánh
      shape(() => (M(13.2, 30.8), Ln(16.8, 30.8), Ln(16.0, 41.1), Ln(14.0, 41.1)), '#ffffff', rgba('#ffffff', 0.46), 0.22);
      line(() => (M(7.2, 40.4), Q(CX, 41.7, 22.8, 40.4)), trim, 0.78);
      sparkle(10.8, 36.0, 0.64, '#ffffff');
      sparkle(19.2, 35.6, 0.58, '#fef08a');
      sparkle(CX, 38.4, 0.62, '#fef08a');
    } else {
      line(() => (M(8.9, 40.5), Q(15.0, 41.5, 21.3, 40.5)), trim, 0.72);
    }
  }

  // Thân áo chính
  const fem = L.female;
  const layered =
    (T.style === 'idol' ||
      T.style === 'street' ||
      T.style === 'angler_vest' ||
      T.style === 'hawaii' ||
      T.style === 'cardigan') &&
    !side &&
    !up;
  const bodyCol = layered ? L.inner ?? '#fcfbf7' : col;
  const gBody = soft(bodyCol, 23.6, 33.8, layered ? 8 : 26, layered ? -18 : -32);
  shape(() => torsoPath(side, fem), bodyCol, gBody);

  clipped(
    () => torsoPath(side, fem),
    () => {
      // Ánh sáng vành vai mềm
      if (!side) {
        ell(CX, 24.0, 4.8, 0.85);
        fill(rgba(lt, 0.34));
      }

      if (up) {
        if (T.style === 'hoodie' || T.style === 'raincoat' || T.style === 'rainbow_rain') {
          shape(() => (M(12.1, 24.0), Q(CX, 23.3, 17.9, 24.0), Q(17.6, 28.0, CX, 28.6), Q(12.4, 28.0, 12.1, 24.0)), dk, null, 0.28);
        }
        if (T.style === 'rainbow_rain') {
          const bands = ['#fb7185', '#fbbf24', '#4ade80', '#38bdf8', '#a78bfa'];
          bands.forEach((bc, idx) => line(() => (M(10.6, 28.4 + idx * 1.15), Ln(19.4, 28.4 + idx * 1.15)), bc, 1.05));
        }
        if (T.style === 'plaid_shirt') {
          for (const xx of [12.4, CX, 17.6]) line(() => (M(xx, 24.0), Ln(xx, 33.4)), trim, 0.45);
          for (const yy of [26.6, 29.6, 32.4]) line(() => (M(10.8, yy), Ln(19.2, yy)), trim, 0.45);
        }
        if (T.style === 'cardigan') {
          shape(() => rr(10.6, 32.0, 8.8, 1.4, 0.28), trim, null, 0.2);
        }
        if (T.style === 'bomber') {
          shape(() => rr(10.6, 31.8, 8.8, 1.6, 0.28), '#1e293b', null, 0.2);
          line(() => (M(10.8, 32.5), Ln(19.2, 32.5)), '#facc15', 0.34);
        }
        if (T.style === 'sakura_kimono') {
          shape(() => rr(10.6, 29.4, 8.8, 2.5, 0.38), trim, soft(trim, 29.4, 31.9), 0.26);
          bow(CX, 30.6, 1.55, shade(trim, 22));
        }
        if (T.style === 'hanbok') {
          shape(() => rr(10.6, 28.8, 8.8, 4.8, 0.3), L.inner ?? '#0d9488', null, 0.22);
        }
        if (T.style === 'admiral_coat') {
          line(() => (M(10.8, 30.4), Ln(19.2, 30.4)), trim, 0.78);
          for (const xx of [13.0, 17.0]) dot(xx, 30.4, 0.44, trim);
        }
        if (T.style === 'galaxy_tuxedo') {
          sparkle(13.2, 27.0, 0.55, '#fef08a');
          sparkle(17.0, 29.6, 0.48, '#67e8f9');
        }
        if (T.style === 'aurora_empress') {
          shape(() => rr(10.6, 29.4, 8.8, 1.8, 0.32), trim, soft(trim, 29.4, 31.2, 36, -24), 0.24);
          bow(CX, 30.3, 1.45, '#67e8f9');
        }
        if (T.style === 'angler_vest') {
          shape(() => rr(12.2, 26.6, 5.6, 4.4, 0.7), shade(col, -16), null, 0.24);
          line(() => (M(11.0, 31.4), Ln(19.0, 31.4)), trim, 0.46);
        }
        if (T.style === 'captain_coat') {
          line(() => (M(10.8, 30.6), Ln(19.2, 30.6)), trim, 0.74);
          for (const xx of [13.0, 17.0]) dot(xx, 30.6, 0.42, trim);
        }
        if (T.style === 'kimono_summer') {
          shape(() => rr(10.6, 29.6, 8.8, 2.3, 0.38), trim, soft(trim, 29.6, 31.9), 0.26);
          bow(CX, 30.7, 1.45, shade(trim, 20));
        }
        if (T.style === 'cozy_knit') {
          for (const xx of [12.6, CX, 17.4]) line(() => (M(xx, 25.0), Ln(xx, 32.8)), shade(col, -24), 0.26);
          shape(() => rr(10.6, 31.8, 8.8, 1.6, 0.28), trim, null, 0.2);
        }
        if (['tunic', 'leather', 'plate', 'plate_dragon', 'chain', 'royal'].includes(T.style)) {
          belt(false, 30.4, shade(trim, -55), trim);
        }
        if (T.style === 'apron') line(() => (M(10.8, 30.6), Ln(19.2, 30.6)), trim, 0.56), dot(CX, 30.6, 0.65, trim);
        if (T.style === 'chain') chainmail(side, lt);
        if (T.style === 'ribs') ribs(side, true);
        return;
      }

      if (side) {
        switch (T.style) {
          case 'angler_vest':
            c.beginPath(), rr(16.6, 24.0, 1.7, 9.5, 0.28), fill(L.inner ?? '#fcfaf4');
            shape(() => rr(13.1, 28.8, 2.8, 2.3, 0.48), shade(col, -18), null, 0.24);
            line(() => (M(13.1, 29.4), Ln(15.9, 29.4)), trim, 0.36);
            break;
          case 'raincoat':
            shape(() => (M(12.2, 24.0), Q(12.8, 27.2, 14.5, 27.4), Q(15.1, 25.8, 14.5, 24.0)), dk, null, 0.25);
            line(() => (M(16.7, 25.2), Ln(16.7, 33.0)), trim, 0.38);
            for (const yy of [26.4, 28.8, 31.2]) dot(17.1, yy, 0.38, '#78350f');
            line(() => (M(13.2, 25.4), Ln(13.2, 31.4)), rgba('#ffffff', 0.48), 0.48);
            break;
          case 'hawaii':
            c.beginPath(), rr(16.6, 24.0, 1.7, 9.5, 0.28), fill('#ffffff');
            flower5(14.1, 27.4, 0.9, trim, '#fef08a');
            flower5(15.7, 31.2, 0.8, '#fef08a', trim);
            break;
          case 'sundress_daisy':
            shape(() => (M(12.0, 24.0), Ln(18.0, 24.0), Ln(17.8, 26.6), Ln(12.2, 26.6)), '#ffffff', null, 0.2);
            line(() => (M(14.9, 24.0), Ln(14.9, 28.2)), col, 0.9);
            flower5(15.1, 29.4, 0.78, '#ffffff', '#facc15');
            break;
          case 'cozy_knit':
            shape(() => rr(12.6, 23.4, 4.9, 1.8, 0.58), trim, null, 0.24);
            for (const yy of [27.2, 29.6]) line(() => (M(12.0, yy), Q(15.0, yy + 0.55, 18.0, yy)), trim, 0.5);
            break;
          case 'captain_coat':
            c.beginPath(), rr(16.6, 24.0, 1.7, 9.5, 0.28), fill('#ffffff');
            line(() => (M(16.4, 24.2), Ln(16.4, 33.2)), trim, 0.45);
            for (const yy of [26.5, 28.9, 31.2]) dot(15.5, yy, 0.38, trim);
            break;
          case 'kimono_summer':
            shape(() => rr(11.6, 29.6, 6.8, 2.2, 0.38), trim, null, 0.24);
            dot(11.6, 30.6, 0.85, shade(trim, 20));
            break;
          case 'plaid_shirt':
            for (const xx of [13.6, 16.0]) line(() => (M(xx, 24.0), Ln(xx, 33.4)), trim, 0.44);
            for (const yy of [26.6, 29.4, 32.0]) line(() => (M(11.8, yy), Ln(18.2, yy)), trim, 0.44);
            line(() => (M(17.1, 24.4), Ln(17.1, 33.2)), '#fffbeb', 0.32);
            break;
          case 'cardigan':
            c.beginPath(), rr(16.6, 24.0, 1.7, 9.5, 0.28), fill(L.inner ?? '#ffffff');
            line(() => (M(16.4, 24.2), Ln(16.4, 33.2)), trim, 0.46);
            for (const yy of [27.4, 29.6, 31.8]) dot(16.0, yy, 0.34, '#78350f');
            break;
          case 'bomber':
            shape(() => rr(11.8, 31.8, 6.4, 1.55, 0.28), '#1e293b', null, 0.22);
            line(() => (M(11.8, 32.5), Ln(18.2, 32.5)), '#facc15', 0.36);
            line(() => (M(16.9, 24.2), Ln(16.9, 32.8)), '#e2e8f0', 0.38);
            break;
          case 'rainbow_rain': {
            const rb = ['#fb7185', '#fbbf24', '#4ade80', '#38bdf8', '#a78bfa'];
            rb.forEach((bc, idx) => line(() => (M(11.8, 25.4 + idx * 1.65), Ln(18.2, 25.4 + idx * 1.65)), bc, 1.35));
            for (const yy of [26.6, 29.0, 31.4]) dot(17.1, yy, 0.34, '#ffffff');
            break;
          }
          case 'hanbok':
            shape(() => rr(11.8, 28.6, 6.4, 4.9, 0.3), L.inner ?? '#0d9488', null, 0.22);
            line(() => (M(15.0, 24.0), Ln(17.4, 26.2)), '#ffffff', 0.56);
            line(() => (M(16.8, 27.6), Ln(17.4, 32.6)), '#e11d48', 0.6);
            break;
          case 'sakura_kimono':
            shape(() => rr(11.6, 29.4, 6.8, 2.5, 0.38), trim, null, 0.24);
            line(() => (M(11.6, 30.65), Ln(18.4, 30.65)), '#f4c430', 0.42);
            flower5(14.8, 27.2, 0.72, '#ffffff', '#f472b6');
            break;
          case 'admiral_coat':
            c.beginPath(), rr(16.6, 24.0, 1.7, 9.5, 0.28), fill(L.inner ?? '#0f294a');
            line(() => (M(16.4, 24.2), Ln(16.4, 33.2)), trim, 0.48);
            for (const yy of [26.4, 28.8, 31.2]) dot(15.6, yy, 0.38, trim);
            shape(() => rr(13.2, 23.6, 3.0, 1.05, 0.36), trim, soft(trim, 23.6, 24.7), 0.22);
            break;
          case 'galaxy_tuxedo':
            c.beginPath(), rr(16.5, 24.0, 1.8, 9.5, 0.28), fill('#e0f2fe');
            line(() => (M(16.3, 24.2), Ln(16.3, 33.2)), trim, 0.42);
            sparkle(14.2, 27.4, 0.5, '#fef08a');
            sparkle(15.0, 30.6, 0.42, '#67e8f9');
            break;
          case 'aurora_empress':
            shape(() => rr(11.6, 29.2, 6.8, 1.4, 0.32), trim, soft(trim, 29.2, 30.6), 0.22);
            line(() => (M(12.2, 25.0), Q(15.0, 27.2, 17.8, 25.0)), '#67e8f9', 0.48);
            sparkle(15.6, 27.2, 0.52, '#ffffff');
            break;
          case 'sunset_cloak':
            shape(() => rr(11.4, 24.0, 7.2, 3.6, 0.8), '#fb7185', vg(24.0, 27.6, [[0, '#fde047'], [0.55, '#fb923c'], [1, '#e11d48']]), 0.22);
            line(() => (M(11.6, 27.4), Q(15.0, 28.6, 18.4, 27.4)), '#fde047', 0.45);
            break;
          case 'nebula_coat':
            line(() => (M(16.2, 24.2), Ln(16.2, 33.2)), trim, 0.46);
            sparkle(14.0, 27.0, 0.52, '#67e8f9');
            sparkle(15.2, 30.6, 0.44, '#fde047');
            break;
          case 'master_jacket':
            c.beginPath(), rr(16.4, 24.0, 1.9, 9.4, 0.26), fill('#fffdf7');
            line(() => (M(16.2, 24.2), Ln(16.2, 33.2)), '#f4c430', 0.48);
            shape(() => rr(13.0, 23.6, 3.2, 1.05, 0.35), '#f4c430', null, 0.2);
            break;
          case 'tunic':
          case 'leather':
          case 'plate':
          case 'plate_dragon':
          case 'royal':
            belt(true);
            break;
          case 'chain':
            chainmail(true, lt);
            belt(true, 30.4, shade(trim, -50), trim);
            break;
          case 'jacket':
            c.beginPath(), rr(16.6, 24.0, 1.7, 9.6, 0.2), fill(trim);
            break;
          case 'sailor':
            shape(() => (M(12.6, 24.0), Ln(14.7, 24.0), Ln(13.9, 27.2), Ln(12.2, 26.2)), trim, null, 0.24);
            dot(17.1, 26.2, 0.6, '#e11d48');
            break;
          case 'apron':
            c.beginPath(), rr(16.4, 25.8, 1.9, 7.8, 0.38), fill(trim);
            break;
          case 'hoodie':
            shape(() => (M(12.2, 24.0), Q(12.8, 27.4, 14.3, 27.6), Q(14.9, 26.0, 14.3, 24.0)), dk, null, 0.24);
            break;
          case 'ribs':
            ribs(true, false);
            break;
          case 'blouse':
            c.beginPath(), rr(11.8, 29.4, 6.4, 4.2, 0.38), fill(shade(T.color, -52));
            dot(16.9, 25.4, 0.58, '#e8304a');
            break;
          case 'gown':
          case 'battledress':
            c.beginPath(), rr(11.8, 29.4, 6.4, 0.92, 0.28), fill(trim);
            break;
          case 'idol':
            shape(() => (M(16.2, 24.0), Q(17.6, 24.8, 18.2, 26.6), Ln(17.4, 28.8), Q(16.4, 27.0, 16.2, 24.0)), L.inner ?? '#ffffff', null, 0.24);
            bow(17.4, 25.4, 0.82, trim);
            break;
          case 'street':
            c.beginPath(), rr(16.6, 24.0, 1.7, 9.6, 0.28), fill(L.inner ?? '#f4f4f0');
            line(() => (M(16.5, 24.2), Ln(16.5, 33.2)), shade(col, -42), 0.28);
            line(() => (M(12.8, 31.6), Ln(15.5, 31.6)), shade(col, -38), 0.28);
            break;
        }
        return;
      }

      // ---- Nhìn chính diện (front)
      switch (T.style) {
        case 'angler_vest': {
          // Áo thun sọc/trắng bên trong + áo ghile cần thủ 2 vạt nhiều túi, khóa kéo đồng, phù hiệu & mồi câu giả
          shape(() => (M(13.2, 23.6), Q(CX, 25.5, 16.8, 23.6)), L.skin, null, 0.2);
          line(() => (M(13.1, 23.8), Q(CX, 25.7, 16.9, 23.8)), '#cbd5e1', 0.28);
          // sọc áo thun tinh tế
          for (const yy of [26.8, 28.6, 30.4]) line(() => (M(13.6, yy), Ln(16.4, yy)), rgba('#94a3b8', 0.35), 0.22);
          const gv = soft(col, 23.8, 33.6, 26, -30);
          both(() => {
            shape(
              () => (M(12.6, 23.7), Ln(10.5, 24.2), Ln(10.4, 33.4), Ln(14.1, 33.4), Ln(14.1, 26.2), Ln(12.6, 23.7)),
              col,
              gv,
              0.28,
            );
            shape(() => rr(11.1, 26.0, 2.35, 2.05, 0.38), shade(col, -16), null, 0.22);
            line(() => (M(11.1, 26.55), Ln(13.45, 26.55)), trim, 0.34);
            shape(() => rr(10.9, 29.2, 2.65, 2.85, 0.48), shade(col, -20), null, 0.22);
            line(() => (M(10.9, 29.8), Ln(13.55, 29.8)), trim, 0.36);
          });
          line(() => (M(14.25, 26.2), Ln(14.25, 33.2)), trim, 0.32);
          line(() => (M(15.75, 26.2), Ln(15.75, 33.2)), trim, 0.32);
          // mồi giả nhỏ & dây đeo thẻ câu
          oval(17.5, 27.1, 0.68, 0.35, '#fb7185', null, 0.16);
          dot(16.95, 27.1, 0.2, '#fef08a');
          break;
        }
        case 'raincoat': {
          // Áo mưa parka vàng nắng có cổ tròn, nẹp cúc gỗ & độ bóng vinyl
          shape(() => (M(11.8, 24.0), Q(13.2, 26.3, CX, 25.1), Q(16.8, 26.3, 18.2, 24.0), Q(CX, 24.6, 11.8, 24.0)), shade(col, 24), null, 0.28);
          line(() => (M(CX, 25.1), Ln(CX, 33.4)), trim, 0.38);
          for (const yy of [26.8, 29.0, 31.2]) {
            dot(CX, yy, 0.44, '#78350f');
            dot(CX - 0.13, yy - 0.13, 0.15, '#fef3c7');
          }
          both(() => {
            shape(() => rr(11.0, 29.4, 2.5, 2.55, 0.52), shade(col, -14), null, 0.22);
            line(() => (M(11.0, 29.9), Ln(13.5, 29.9)), trim, 0.32);
          });
          line(() => (M(11.9, 26.5), Ln(11.7, 28.5)), rgba('#ffffff', 0.64), 0.5);
          break;
        }
        case 'hawaii': {
          // Sơ mi aloha mở phanh thoáng mát trên áo tank trắng + hoa dâm bụt
          shape(() => (M(13.2, 23.6), Q(CX, 25.3, 16.8, 23.6)), L.skin, null, 0.2);
          const gh = soft(col, 23.6, 33.4, 24, -26);
          both(() => {
            shape(
              () => (M(12.4, 23.7), Ln(10.5, 24.2), Ln(10.4, 33.4), Ln(13.8, 33.4), Ln(13.8, 26.0), Ln(12.4, 23.7)),
              col,
              gh,
              0.28,
            );
            shape(() => (M(12.4, 23.8), Ln(11.2, 25.6), Ln(13.6, 26.4), Ln(13.2, 24.4)), shade(col, 22), null, 0.22);
          });
          flower5(12.0, 28.4, 0.86, trim, '#fef08a');
          flower5(17.9, 31.0, 0.86, trim, '#fef08a');
          flower5(18.0, 27.1, 0.68, '#fef08a', trim);
          flower5(12.1, 31.8, 0.68, '#fef08a', trim);
          break;
        }
        case 'sundress_daisy': {
          // Váy yếm cottagecore: áo trắng cổ mềm + yếm vàng bơ cài cúc + hoa cúc thêu
          shape(() => rr(10.6, 23.6, 8.8, 4.4, 0.58), '#ffffff', soft('#ffffff', 23.6, 28.0, 5, -16), 0.24);
          shape(() => (M(13.0, 23.6), Q(CX, 25.4, 17.0, 23.6)), L.skin, null, 0.2);
          shape(() => rr(11.8, 26.4, 6.4, 7.0, 0.68), col, soft(col, 26.4, 33.4, 22, -24), 0.26);
          both(() => {
            shape(() => rr(12.1, 23.8, 1.1, 3.1, 0.34), col, null, 0.2);
            dot(12.65, 26.9, 0.3, '#f59e0b');
          });
          c.beginPath(), rr(10.8, 30.1, 8.4, 1.05, 0.28), fill(trim);
          flower5(CX, 28.4, 0.88, '#ffffff', '#facc15');
          break;
        }
        case 'cozy_knit': {
          // Áo len cổ lọ dệt thừng hiện đại
          shape(() => rr(12.7, 22.8, 4.6, 2.3, 0.78), shade(col, -8), soft(col, 22.8, 25.1), 0.26);
          for (const xx of [13.4, 14.4, 15.6, 16.6]) line(() => (M(xx, 23.1), Ln(xx, 24.9)), shade(col, -32), 0.2);
          line(() => (M(11.0, 27.1), Ln(19.0, 27.1)), trim, 0.66);
          for (const xx of [12.0, 13.5, CX, 16.5, 18.0]) dot(xx, 28.3, 0.32, trim);
          line(() => (M(11.0, 29.5), Ln(19.0, 29.5)), trim, 0.42);
          for (const xx of [12.6, CX, 17.4]) line(() => (M(xx, 30.1), Ln(xx, 32.8)), shade(col, -24), 0.24);
          shape(() => rr(10.6, 32.0, 8.8, 1.45, 0.28), trim, null, 0.2);
          break;
        }
        case 'captain_coat': {
          // Áo khoác sĩ quan hải quân sắc sảo viền vàng
          shape(() => (M(13.2, 23.6), Ln(16.8, 23.6), Ln(CX, 27.5)), '#ffffff', null, 0.2);
          shape(() => (M(14.5, 24.3), Ln(15.5, 24.3), Ln(15.7, 26.5), Ln(CX, 27.3), Ln(14.3, 26.5)), '#0284c7', null, 0.18);
          both(() => {
            shape(() => (M(13.0, 23.7), Ln(11.1, 25.7), Ln(13.4, 27.5)), shade(col, -16), null, 0.24);
            line(() => (M(11.3, 25.7), Ln(13.4, 27.5)), trim, 0.38);
            for (const yy of [28.3, 30.1, 31.9]) dot(13.3, yy, 0.38, trim);
            shape(() => rr(10.8, 23.7, 2.3, 1.05, 0.38), trim, soft(trim, 23.7, 24.8), 0.22);
          });
          line(() => (M(11.5, 24.8), Q(12.5, 27.5, 14.0, 26.9)), trim, 0.32);
          break;
        }
        case 'kimono_summer': {
          shape(() => (M(12.6, 23.6), Ln(CX, 27.1), Ln(17.4, 23.6)), L.skin, null, 0.2);
          line(() => (M(12.4, 23.7), Ln(16.5, 29.7)), '#ffffff', 0.68);
          line(() => (M(17.6, 23.7), Ln(14.5, 27.5)), '#ffffff', 0.68);
          shape(() => rr(10.6, 29.5, 8.8, 2.45, 0.38), trim, soft(trim, 29.5, 32.0, 24, -24), 0.26);
          line(() => (M(10.7, 30.72), Ln(19.3, 30.72)), '#fef08a', 0.38);
          dot(CX, 30.72, 0.42, '#ffffff');
          break;
        }
        case 'plaid_shirt': {
          // Sơ mi flannel kẻ caro đỏ-xanh than trẻ trung, cổ bẻ & hàng cúc trắng
          for (const xx of [12.3, 14.1, 15.9, 17.7]) line(() => (M(xx, 23.8), Ln(xx, 33.4)), trim, 0.48);
          for (const yy of [26.2, 28.8, 31.4]) line(() => (M(10.6, yy), Ln(19.4, yy)), trim, 0.48);
          for (const xx of [13.2, 16.8]) line(() => (M(xx, 23.8), Ln(xx, 33.4)), rgba('#fffbeb', 0.55), 0.24);
          for (const yy of [27.5, 30.1]) line(() => (M(10.6, yy), Ln(19.4, yy)), rgba('#fffbeb', 0.55), 0.24);
          shape(() => (M(13.3, 23.6), Ln(CX, 25.6), Ln(16.7, 23.6)), L.skin, null, 0.18);
          both(() => shape(() => (M(13.1, 23.6), Ln(11.8, 25.4), Ln(14.5, 25.7)), shade(col, 16), null, 0.22));
          line(() => (M(CX, 25.5), Ln(CX, 33.4)), shade(col, -28), 0.28);
          for (const yy of [26.8, 28.9, 31.0]) dot(CX, yy, 0.28, '#fffbeb');
          shape(() => rr(11.4, 27.0, 2.2, 2.1, 0.35), shade(col, -12), null, 0.2);
          break;
        }
        case 'cardigan': {
          // Áo khoác len cardigan kem mở V ấm áp trên áo thun trắng + cúc gỗ nâu
          shape(() => (M(13.1, 23.6), Q(CX, 25.4, 16.9, 23.6)), L.skin, null, 0.18);
          const gc = soft(col, 23.6, 33.6, 16, -24);
          both(() => {
            shape(
              () => (M(12.5, 23.7), Ln(10.5, 24.2), Ln(10.4, 33.5), Ln(14.2, 33.5), Ln(14.2, 27.6), Ln(12.5, 23.7)),
              col,
              gc,
              0.26,
            );
            line(() => (M(12.6, 23.9), Ln(14.1, 27.6), Ln(14.1, 33.3)), trim, 0.45);
            shape(() => rr(11.1, 29.6, 2.3, 2.2, 0.45), shade(col, -12), null, 0.2);
          });
          for (const yy of [28.4, 30.2, 32.0]) dot(14.15, yy, 0.34, '#78350f');
          line(() => (M(10.6, 32.8), Ln(14.2, 32.8)), trim, 0.42);
          line(() => (M(15.8, 32.8), Ln(19.4, 32.8)), trim, 0.42);
          break;
        }
        case 'bomber': {
          // Áo khoác bomber xanh cổ vịt viền cổ & gấu sọc varsity vàng trắng
          shape(() => (M(12.8, 23.6), Q(CX, 25.2, 17.2, 23.6)), '#1e293b', null, 0.22);
          line(() => (M(12.8, 24.2), Q(CX, 25.6, 17.2, 24.2)), '#facc15', 0.34);
          line(() => (M(CX, 25.2), Ln(CX, 32.6)), '#e2e8f0', 0.42);
          both(() => {
            line(() => (M(11.2, 29.5), Ln(13.2, 31.2)), shade(col, -30), 0.34);
          });
          // Huy hiệu chữ / ngôi sao varsity ngực trái
          oval(17.1, 27.3, 1.05, 1.05, '#f8fafc', null, 0.18);
          sparkle(17.1, 27.3, 0.68, '#facc15');
          shape(() => rr(10.6, 32.0, 8.8, 1.5, 0.28), '#1e293b', null, 0.22);
          line(() => (M(10.8, 32.7), Ln(19.2, 32.7)), '#facc15', 0.36);
          break;
        }
        case 'rainbow_rain': {
          // Áo choàng mưa cầu vồng pastel bóng loáng siêu rực rỡ
          const rb = ['#fb7185', '#fbbf24', '#4ade80', '#38bdf8', '#a78bfa'];
          rb.forEach((bc, idx) => {
            shape(() => rr(10.4, 24.4 + idx * 1.8, 9.2, 1.9, 0.1), bc, null, 0);
          });
          shape(
            () => (M(11.8, 24.0), Q(13.3, 26.2, CX, 25.1), Q(16.7, 26.2, 18.2, 24.0), Q(CX, 24.6, 11.8, 24.0)),
            '#ffffff',
            soft('#ffffff', 24.0, 26.2, 4, -14),
            0.26,
          );
          line(() => (M(CX, 25.2), Ln(CX, 33.4)), rgba('#ffffff', 0.8), 0.38);
          for (const yy of [26.8, 29.0, 31.2]) {
            dot(CX, yy, 0.42, '#ffffff');
            dot(CX, yy, 0.22, '#f472b6');
          }
          line(() => (M(11.7, 26.0), Ln(11.5, 31.8)), rgba('#ffffff', 0.56), 0.52);
          break;
        }
        case 'hanbok': {
          // Áo ngắn jeogori hồng đào + cổ trắng dongjeong + dải nơ goreum đỏ vàng + chima ngọc lục bảo
          shape(() => rr(10.5, 28.4, 9.0, 5.4, 0.3), L.inner ?? '#0d9488', soft(L.inner ?? '#0d9488', 28.4, 33.8), 0.22);
          line(() => (M(10.6, 28.5), Ln(19.4, 28.5)), trim, 0.58);
          shape(() => (M(13.0, 23.6), Ln(CX, 26.4), Ln(17.0, 23.6)), L.skin, null, 0.18);
          line(() => (M(12.8, 23.7), Ln(15.6, 27.6)), '#ffffff', 0.72);
          line(() => (M(17.2, 23.7), Ln(14.8, 26.5)), '#ffffff', 0.72);
          // Dải goreum rủ dài thắt nơ cung đình
          shape(() => (M(15.8, 27.3), Q(16.9, 30.2, 17.5, 33.2), Ln(16.4, 33.2), Q(15.8, 30.2, 15.1, 27.6)), '#e11d48', null, 0.2);
          bow(15.6, 27.4, 0.95, '#e11d48');
          dot(15.6, 27.4, 0.3, trim);
          break;
        }
        case 'sakura_kimono': {
          // Kimono hoa anh đào hoàng gia: cổ xếp lớp trắng-vàng + đai obi gấm đỏ thêu vàng
          shape(() => (M(12.6, 23.6), Ln(CX, 27.0), Ln(17.4, 23.6)), L.skin, null, 0.18);
          line(() => (M(12.2, 23.7), Ln(16.4, 29.6)), '#f4c430', 0.96);
          line(() => (M(12.6, 23.7), Ln(16.2, 29.2)), '#ffffff', 0.62);
          line(() => (M(17.8, 23.7), Ln(14.5, 27.5)), '#f4c430', 0.96);
          line(() => (M(17.4, 23.7), Ln(14.7, 27.3)), '#ffffff', 0.62);
          flower5(12.2, 27.4, 0.76, '#ffffff', '#f472b6');
          shape(() => rr(10.6, 29.3, 8.8, 2.75, 0.38), trim, soft(trim, 29.3, 32.0, 24, -26), 0.26);
          line(() => (M(10.7, 30.65), Ln(19.3, 30.65)), '#fde047', 0.44);
          oval(CX, 30.65, 0.72, 0.56, '#fef08a', null, 0.18);
          dot(CX, 30.65, 0.28, '#f43f5e');
          break;
        }
        case 'admiral_coat': {
          // Áo Đô Đốc Đại Dương trắng tuyết: cổ đứng hải quân, dây lon vàng, hai hàng cúc & huân chương
          shape(() => (M(13.1, 23.6), Ln(16.9, 23.6), Ln(CX, 27.3)), L.inner ?? '#0f294a', null, 0.2);
          line(() => (M(13.1, 23.8), Ln(CX, 27.3), Ln(16.9, 23.8)), trim, 0.48);
          both(() => {
            shape(() => (M(12.9, 23.7), Ln(11.1, 25.8), Ln(13.4, 27.4)), '#e2e8f0', null, 0.22);
            line(() => (M(11.2, 25.8), Ln(13.4, 27.4)), trim, 0.4);
            for (const yy of [28.2, 30.0, 31.8]) dot(13.25, yy, 0.38, trim);
            shape(() => rr(10.7, 23.6, 2.4, 1.15, 0.38), trim, soft(trim, 23.6, 24.8, 38, -24), 0.22);
          });
          // Dây lon vàng chéo & huy hiệu sao biển
          line(() => (M(11.3, 24.8), Q(12.6, 27.9, 14.3, 27.2)), trim, 0.36);
          shape(() => rr(16.2, 26.2, 2.0, 0.9, 0.2), '#0284c7', null, 0.16);
          dot(17.2, 26.65, 0.26, '#fde047');
          belt(false, 31.2, '#0f294a', trim);
          break;
        }
        case 'galaxy_tuxedo': {
          // Lễ phục tinh tú ngân hà: ve áo lụa xanh tím phát sáng, nơ/cài áo ánh sao & dải sao lấp lánh
          shape(() => (M(13.3, 23.6), Ln(16.7, 23.6), Ln(CX, 28.4)), L.inner ?? '#e0f2fe', null, 0.2);
          both(() => {
            shape(() => (M(13.1, 23.6), Ln(11.4, 26.2), Ln(14.1, 28.7)), '#312e81', null, 0.24);
            line(() => (M(11.5, 26.2), Ln(14.1, 28.7)), trim, 0.42);
          });
          bow(CX, 24.8, 1.05, trim);
          dot(CX, 24.8, 0.28, '#fef08a');
          line(() => (M(11.0, 30.0), Q(CX, 30.9, 19.0, 30.0)), trim, 0.56);
          sparkle(12.3, 28.4, 0.5, '#fef08a');
          sparkle(17.7, 28.8, 0.45, '#67e8f9');
          dot(12.8, 31.6, 0.24, '#ffffff');
          dot(17.2, 31.8, 0.24, '#fef08a');
          break;
        }
        case 'aurora_empress': {
          // Thiên Y Cực Quang Tối Thượng: áo tiên y trắng ngọc chuyển sắc cực quang & viên ngọc tinh tú trước ngực
          const bg = vg(23.6, 33.6, [
            [0, '#ffffff'],
            [0.45, '#cffafe'],
            [0.8, '#e9d5ff'],
            [1, '#fbcfe8'],
          ]);
          shape(() => torsoPath(false, fem), col, bg, 0);
          shape(() => (M(12.4, 23.6), Q(13.6, 25.8, CX, 24.8), Q(16.4, 25.8, 17.6, 23.6)), L.skin, null, 0.18);
          line(() => (M(12.0, 23.9), Q(13.6, 26.2, CX, 25.2), Q(16.4, 26.2, 18.0, 23.9)), trim, 0.56);
          // Viền vàng hình cánh thiên thần trước ngực & viên tinh cầu cực quang
          both(() => {
            line(() => (M(11.4, 25.4), Q(12.6, 28.6, 14.3, 29.4)), trim, 0.42);
          });
          shape(() => (M(CX, 26.0), Ln(16.1, 27.5), Ln(CX, 29.0), Ln(13.9, 27.5)), '#06b6d4', vg(26.0, 29.0, [[0, '#ffffff'], [0.45, '#67e8f9'], [1, '#a855f7']]), 0.24);
          sparkle(CX, 27.5, 0.85, '#ffffff');
          shape(() => rr(11.0, 29.6, 8.0, 1.15, 0.35), trim, soft(trim, 29.6, 30.8, 40, -24), 0.22);
          bow(CX, 30.2, 0.95, '#67e8f9');
          break;
        }
        case 'sunset_cloak': {
          // Áo Choàng Ảo Ảnh Hoàng Hôn: chuyển sắc vàng nắng → san hô → hồng tím + khóa mặt trời vàng
          const sg = vg(23.6, 33.6, [
            [0, '#fef08a'],
            [0.32, '#fb923c'],
            [0.68, '#fb7185'],
            [1, '#9d174d'],
          ]);
          shape(() => torsoPath(false, fem), col, sg, 0);
          shape(() => (M(12.8, 23.6), Ln(17.2, 23.6), Ln(CX, 28.0)), L.inner ?? '#fffbeb', null, 0.18);
          shape(
            () => (M(10.6, 24.0), Q(CX, 25.6, 19.4, 24.0), Ln(19.6, 27.8), Q(CX, 29.4, 10.4, 27.8)),
            '#fb7185',
            vg(24.0, 29.4, [[0, '#fbbf24'], [0.55, '#fb7185'], [1, '#be123c']]),
            0.22,
          );
          line(() => (M(10.6, 27.6), Q(CX, 29.2, 19.4, 27.6)), '#fde047', 0.52);
          oval(CX, 25.8, 0.95, 0.95, '#fde047', soft('#fde047', 24.8, 26.8, 36, -20), 0.2);
          sparkle(CX, 25.8, 0.72, '#ffffff');
          belt(false, 30.8, '#be123c', '#fde047');
          break;
        }
        case 'nebula_coat': {
          // Áo Khoác Tinh Vân Sao Băng: nhung đêm chuyển sắc tím-lam + dải ngân hà & trâm sao bắc đẩu
          const ng = vg(23.6, 33.6, [
            [0, '#1e1b4b'],
            [0.45, '#4c1d95'],
            [0.82, '#1d4ed8'],
            [1, '#0891b2'],
          ]);
          shape(() => torsoPath(false, fem), col, ng, 0);
          shape(() => (M(13.2, 23.6), Ln(16.8, 23.6), Ln(CX, 28.6)), L.inner ?? '#e0f2fe', null, 0.18);
          both(() => {
            shape(() => (M(13.0, 23.6), Ln(11.1, 26.4), Ln(14.0, 28.8)), '#312e81', null, 0.22);
            line(() => (M(11.2, 26.4), Ln(14.0, 28.8)), trim, 0.42);
            dot(11.6, 24.4, 0.46, '#fde047');
          });
          sparkle(CX, 25.6, 0.9, '#67e8f9');
          sparkle(12.2, 29.0, 0.52, '#fef08a');
          sparkle(17.8, 29.6, 0.46, '#ffffff');
          line(() => (M(10.8, 31.2), Q(CX, 32.0, 19.2, 31.2)), '#fde047', 0.48);
          break;
        }
        case 'master_jacket': {
          // Áo Khoác Đại Sư Cần Thủ: xanh cổ vịt hoàng gia, cầu vai vàng, cà vạt đỏ & huân chương vô địch
          shape(() => (M(13.0, 23.6), Ln(17.0, 23.6), Ln(CX, 27.6)), '#fffdf7', null, 0.2);
          shape(() => (M(14.5, 24.4), Ln(15.5, 24.4), Ln(15.7, 26.8), Ln(CX, 27.6), Ln(14.3, 26.8)), '#e11d48', null, 0.14);
          both(() => {
            shape(() => (M(12.8, 23.7), Ln(11.2, 26.2), Ln(13.8, 27.8)), '#166579', null, 0.22);
            line(() => (M(11.3, 26.2), Ln(13.8, 27.8)), '#f4c430', 0.36);
            shape(() => rr(10.6, 23.6, 2.5, 1.15, 0.38), '#f4c430', soft('#f4c430', 23.6, 24.8, 34, -22), 0.22);
            for (const yy of [28.4, 30.2]) dot(13.3, yy, 0.36, '#f4c430');
          });
          shape(() => rr(16.0, 26.0, 2.2, 0.95, 0.2), '#f4c430', null, 0.16);
          dot(16.6, 26.48, 0.28, '#e11d48');
          dot(17.6, 26.48, 0.28, '#0ea5e9');
          belt(false, 31.2, '#451a03', '#f4c430');
          break;
        }
        case 'tunic':
          shape(() => (M(13.4, 23.6), Ln(CX, 26.9), Ln(16.6, 23.6)), L.skin, null, 0.22);
          line(() => (M(13.2, 23.8), Ln(CX, 27.1), Ln(16.8, 23.8)), trim, 0.44);
          belt(false);
          c.beginPath(), rr(10.6, 32.2, 8.8, 1.5, 0.2), fill(rgba(trim, 0.9));
          break;
        case 'tee':
          shape(() => (M(13.1, 23.6), Q(CX, 25.8, 16.9, 23.6)), L.skin, null, 0.22);
          line(() => (M(13.0, 23.8), Q(CX, 26.0, 17.0, 23.8)), T.trim ?? dk, 0.46);
          if (T.trim) {
            oval(CX - 0.3, 28.4, 1.25, 0.68, T.trim, null, 0.18);
            shape(() => (M(CX + 0.85, 28.4), Ln(CX + 1.8, 27.75), Ln(CX + 1.8, 29.05)), T.trim, null, 0.16);
            dot(CX - 0.85, 28.25, 0.2, '#ffffff');
          }
          break;
        case 'hoodie':
          shape(() => (M(12.2, 23.9), Q(CX, 27.1, 17.8, 23.9), Q(CX, 25.1, 12.2, 23.9)), dk, null, 0.28);
          line(() => (M(13.9, 25.4), Ln(13.7, 28.2)), trim, 0.34);
          line(() => (M(16.1, 25.4), Ln(16.3, 28.2)), trim, 0.34);
          dot(13.7, 28.3, 0.32, trim);
          dot(16.3, 28.3, 0.32, trim);
          line(() => (M(12.2, 32.1), Ln(12.6, 29.9), Ln(17.4, 29.9), Ln(17.8, 32.1)), dk, 0.34);
          break;
        case 'jacket':
          shape(() => (M(13.6, 23.6), Ln(16.4, 23.6), Ln(16.0, 33.8), Ln(14.0, 33.8)), trim, null, 0.18);
          if (L.female) bow(CX, 25.2, 0.92, '#e11d48');
          else shape(() => (M(14.6, 24.5), Ln(15.4, 24.5), Ln(15.65, 28.4), Ln(CX, 29.5), Ln(14.35, 28.4)), '#e11d48', null, 0.18);
          both(() => {
            shape(() => (M(13.4, 23.6), Ln(11.8, 26.1), Ln(13.6, 28.5)), dk, null, 0.24);
            dot(13.1, 30.5, 0.32, lt);
          });
          break;
        case 'leather':
          drawTaperSeg(11.3, 24.6, 18.6, 31.8, 0.48, 0.48, trim);
          dot(CX, 28.2, 0.54, '#f4c430');
          belt(false, 30.6, shade(trim, -50));
          line(() => (M(10.8, 33.0), Q(CX, 33.8, 19.2, 33.0)), trim, 0.58);
          break;
        case 'chain':
          chainmail(false, lt);
          shape(() => (M(12.8, 24.0), Ln(17.2, 24.0), Ln(16.8, 33.8), Ln(13.2, 33.8)), trim, soft(trim, 24.0, 33.8), 0.24);
          sparkle(CX, 27.4, 1.1, shade(trim, -56));
          belt(false, 30.6, shade(trim, -65), '#f4c430');
          break;
        case 'plate':
        case 'plate_dragon':
          shape(
            () => (M(11.8, 24.7), Q(CX, 24.0, 18.2, 24.7), Q(18.2, 28.8, CX, 30.0), Q(11.8, 28.8, 11.8, 24.7)),
            lt,
            vg(24.0, 30.0, [
              [0, shade(col, 68)],
              [1, col],
            ]),
            0.24,
          );
          line(() => (M(CX, 24.5), Ln(CX, 29.6)), dk, 0.28);
          line(() => (M(12.4, 25.3), Q(13.2, 24.9, 13.9, 25.1)), '#ffffff', 0.38);
          for (const y of [31.0, 32.1]) line(() => (M(11.2, y), Q(CX, y + 0.52, 18.8, y)), dk, 0.26);
          line(() => (M(10.8, 33.1), Q(CX, 33.9, 19.2, 33.1)), trim, 0.68);
          if (T.style === 'plate_dragon') {
            shape(() => (M(CX, 25.1), Q(16.7, 25.8, 16.2, 27.6), Q(CX, 26.9, 13.8, 27.6), Q(13.3, 25.8, CX, 25.1)), trim, null, 0.24);
          }
          break;
        case 'robe':
          shape(() => (M(13.2, 23.6), Ln(CX, 26.9), Ln(16.8, 23.6)), shade(col, -24), null, 0.18);
          c.beginPath(), rr(14.15, 26.5, 1.7, 7.4, 0.28), fill(trim);
          line(() => (M(13.0, 23.8), Ln(CX, 27.1), Ln(17.0, 23.8)), trim, 0.48);
          belt(false, 30.4, shade(trim, -50), trim);
          break;
        case 'dress':
          shape(() => (M(12.8, 23.6), Q(CX, 25.8, 17.2, 23.6)), L.skin, null, 0.22);
          line(() => (M(12.6, 23.8), Q(CX, 26.0, 17.4, 23.8)), trim, 0.5);
          c.beginPath(), rr(11.0, 29.5, 8.0, 1.05, 0.28), fill(trim);
          bow(CX, 30.1, 1.0, trim);
          break;
        case 'aodai':
          c.beginPath(), rr(13.2, 23.3, 3.6, 1.45, 0.42), fill(trim);
          line(() => (M(CX, 24.8), Q(16.8, 25.0, 18.5, 26.6)), trim, 0.48);
          for (const [x, y] of [
            [16.4, 25.3],
            [17.6, 25.8],
          ])
            dot(x, y, 0.28, '#ffffff');
          line(() => (M(12.6, 32.2), Q(CX, 32.7, 17.4, 32.2)), shade(col, -28), 0.28);
          break;
        case 'sailor':
          shape(() => (M(11.1, 24.0), Ln(18.9, 24.0), Ln(17.6, 27.6), Ln(CX, 26.0), Ln(12.4, 27.6)), trim, null, 0.24);
          line(() => (M(12.2, 26.5), Ln(CX, 25.2), Ln(17.8, 26.5)), '#ffffff', 0.32);
          bow(CX, 26.5, 1.2, '#e11d48');
          break;
        case 'royal':
          shape(() => (M(11.1, 23.8), Q(CX, 22.9, 18.9, 23.8), Q(18.7, 25.8, CX, 26.1), Q(11.3, 25.8, 11.1, 23.8)), '#f8fafc', null, 0.24);
          for (const x of [12.5, CX, 17.5]) dot(x, 24.6, 0.28, '#1e1b28');
          c.beginPath(), rr(14.05, 25.9, 1.9, 7.6, 0.28), fill(trim);
          for (const y of [27.5, 29.2]) dot(CX, y, 0.34, '#ffffff');
          belt(false, 30.6, shade(trim, -60), trim);
          break;
        case 'apron':
          shape(() => (M(12.2, 25.9), Ln(17.8, 25.9), Ln(18.2, 33.8), Ln(11.8, 33.8)), trim, soft(trim, 25.9, 33.8, 18, -18), 0.24);
          line(() => (M(12.4, 26.0), Ln(11.4, 24.0)), trim, 0.48);
          line(() => (M(17.6, 26.0), Ln(18.6, 24.0)), trim, 0.48);
          shape(() => rr(13.5, 29.3, 3.0, 2.0, 0.42), shade(trim, -18), null, 0.22);
          break;
        case 'ribs':
          ribs(false, false);
          break;
        case 'blouse':
          shape(() => (M(12.2, 23.8), Q(13.3, 26.3, CX, 25.2), Q(16.7, 26.3, 17.8, 23.8), Q(CX, 24.6, 12.2, 23.8)), '#ffffff', null, 0.24);
          shape(() => (M(12.0, 29.3), Q(CX, 28.7, 18.0, 29.3), Ln(18.4, 33.4), Q(CX, 34.0, 11.6, 33.4)), shade(col, -48), soft(shade(col, -48), 29.3, 33.6), 0.24);
          for (const y of [30.3, 31.4, 32.5]) {
            line(() => (M(14.1, y), Ln(15.9, y + 0.52)), T.trim ?? '#ffffff', 0.22);
            line(() => (M(15.9, y), Ln(14.1, y + 0.52)), T.trim ?? '#ffffff', 0.22);
          }
          bow(CX, 25.4, 0.96, '#e8304a');
          break;
        case 'gown':
          shape(() => (M(12.2, 23.6), Q(13.5, 25.6, CX, 24.7), Q(16.5, 25.6, 17.8, 23.6)), L.skin, null, 0.22);
          line(() => (M(12.0, 23.9), Q(13.5, 26.0, CX, 25.1), Q(16.5, 26.0, 18.0, 23.9)), trim, 0.48);
          c.beginPath(), rr(11.4, 29.3, 7.2, 1.05, 0.28), fill(trim);
          gemDot(CX, 27.2, trim);
          bow(CX, 29.9, 0.82, trim);
          break;
        case 'idol': {
          // Áo blazer/gile học viện anime thanh lịch kèm sơ mi trắng & nơ lụa
          const g = soft(col, 23.6, 29.5, 30, -28);
          both(() => {
            shape(
              () => (M(12.1, 23.9), Q(10.8, 24.5, 10.9, 26.5), Q(11.2, 28.5, 11.6, 29.4), Q(12.8, 29.7, 13.6, 29.0), Q(13.4, 26.6, 14.0, 25.5), Q(13.5, 24.3, 12.1, 23.9)),
              col,
              g,
              0.28,
            );
            line(() => (M(13.8, 25.6), Q(13.4, 26.8, 13.6, 28.8)), '#ffffff', 0.26);
            dot(12.8, 27.5, 0.3, '#f4c430');
          });
          shape(() => (M(13.3, 23.8), Ln(14.6, 25.3), Ln(CX, 24.2), Ln(15.4, 25.3), Ln(16.7, 23.8)), L.inner ?? '#ffffff', null, 0.22);
          shape(() => (M(14.7, 25.3), Q(14.0, 26.7, 13.9, 27.8), Ln(14.6, 27.5), Ln(CX, 25.8)), trim, null, 0.2);
          shape(() => (M(15.3, 25.3), Q(16.0, 26.7, 16.1, 27.8), Ln(15.4, 27.5), Ln(CX, 25.8)), trim, null, 0.2);
          bow(CX, 25.4, 1.22, trim);
          dot(CX - 0.9, 25.0, 0.22, rgba('#ffffff', 0.72));
          break;
        }
        case 'street':
          shape(() => (M(13.4, 23.6), Q(CX, 25.4, 16.6, 23.6)), L.skin, null, 0.2);
          line(() => (M(13.3, 23.8), Q(CX, 25.6, 16.7, 23.8)), shade(L.inner ?? '#f4f4f0', -46), 0.32);
          shape(() => (M(CX, 26.5), Ln(16.2, 28.0), Ln(CX, 29.5), Ln(13.8, 28.0)), trim, null, 0.22);
          sparkle(CX, 28.0, 0.76, '#ffffff');
          c.beginPath(), rr(13.7, 30.1, 2.6, 0.45, 0.2), fill(trim);
          break;
        case 'battledress':
          shape(
            () => (M(12.2, 24.0), Q(CX, 23.4, 17.8, 24.0), Q(18.0, 28.6, CX, 29.8), Q(12.0, 28.6, 12.2, 24.0)),
            lt,
            vg(23.5, 29.8, [
              [0, shade(col, 68)],
              [1, col],
            ]),
            0.24,
          );
          line(() => (M(12.8, 24.9), Q(13.5, 24.4, 14.1, 24.7)), '#ffffff', 0.38);
          line(() => (M(11.8, 29.6), Q(CX, 30.7, 18.2, 29.6)), trim, 0.76);
          bow(CX, 29.8, 0.78, trim);
          break;
      }
    },
  );

  // Viền màu thanh mảnh cho thân áo
  c.beginPath();
  torsoPath(side, fem);
  c.closePath();
  ink(inkOf(col), LW);

  if (T.style === 'street') streetJacket(L, dir);
  if (T.style === 'idol') idolWaist(L, dir);
  if (
    L.bottom.style === 'waders' &&
    ![
      'robe',
      'gown',
      'kimono_summer',
      'dress',
      'sundress_daisy',
      'aodai',
      'hanbok',
      'sakura_kimono',
      'admiral_coat',
      'galaxy_tuxedo',
      'aurora_empress',
      'rainbow_rain',
    ].includes(T.style)
  ) {
    drawWaderBib(L, dir);
  }

  // Huy hiệu chiến giáp
  if (L.crest && !up) {
    if (side) {
      shape(() => (M(17.1, 26.5), Ln(17.9, 27.6), Ln(17.1, 28.7), Ln(16.3, 27.6)), trim, null, 0.22);
      dot(17.1, 27.6, 0.38, L.crest);
    } else {
      shape(() => (M(CX, 25.7), Ln(16.5, 27.6), Ln(CX, 29.5), Ln(13.5, 27.6)), trim, soft(trim, 25.7, 29.5), 0.26);
      const g = vg(26.5, 28.7, [
        [0, shade(L.crest, 68)],
        [1, shade(L.crest, -38)],
      ]);
      c.beginPath();
      M(CX, 26.5), Ln(15.8, 27.6), Ln(CX, 28.7), Ln(14.2, 27.6), c.closePath();
      fill(g);
      sparkle(14.7, 27.1, 0.56);
    }
  }
}

function drawWaderBib(L: AvatarLook, dir: Dir) {
  if (L.top.style === 'angler_vest' || L.top.style === 'raincoat' || L.top.style === 'captain_coat') return;
  const col = L.bottom.color;
  const buckle = L.bottom.trim ?? '#d4a359';
  if (dir === 'side') {
    shape(() => rr(12.3, 28.8, 5.4, 4.3, 0.5), col, soft(col, 28.8, 33.1), 0.26);
    line(() => (M(15.0, 24.0), Ln(15.2, 29.0)), shade(col, -24), 0.78);
    dot(15.2, 29.1, 0.34, buckle);
  } else {
    shape(() => rr(11.8, 28.7, 6.4, 4.4, 0.58), col, soft(col, 28.7, 33.1), 0.26);
    both(() => {
      line(() => (M(12.7, 23.9), Ln(12.9, 28.9)), shade(col, -24), 0.78);
      shape(() => rr(12.4, 28.5, 1.0, 0.88, 0.2), buckle, null, 0.18);
    });
    if (dir === 'down') {
      shape(() => rr(13.5, 29.7, 3.0, 1.75, 0.32), shade(col, -20), null, 0.2);
    }
  }
}

function chainmail(side: boolean, lt: string) {
  const [x0, x1] = side ? [11.6, 18.4] : [10.6, 19.4];
  for (let y = 24.8, row = 0; y < 33.2; y += 0.95, row++)
    for (let x = x0 + (row % 2) * 0.5; x < x1; x += 1.05) {
      c.beginPath();
      c.arc(x, y, 0.42, 0, Math.PI);
      ink(lt, 0.16);
    }
}
function ribs(side: boolean, back: boolean) {
  const dk = '#8a8678';
  if (!side) {
    c.beginPath(), rr(14.4, 24.0, 1.2, 9.2, 0.38), fill(back ? '#c8c4b4' : '#a8a494');
    for (const y of [25.8, 27.6, 29.4]) line(() => (M(11.3, y + 0.55), Q(CX, y - 0.55, 18.7, y + 0.55)), dk, 0.42);
  } else for (const y of [25.8, 27.6, 29.4]) line(() => (M(12.8, y), Q(15.2, y - 0.38, 17.6, y + 0.48)), dk, 0.42);
}

function streetJacket(L: AvatarLook, dir: Dir) {
  const col = L.top.color;
  const g = soft(col, 23.6, 34.4, 30, -34);
  if (dir === 'down') {
    both(() => {
      shape(
        () => (M(12.4, 23.7), Q(10.6, 24.2, 10.5, 26.2), Q(10.4, 30.8, 10.2, 34.3), Q(11.8, 34.9, 13.6, 34.3), Q(13.4, 29.2, 13.5, 26.5), Q(13.3, 24.9, 12.4, 23.7)),
        col,
        g,
        0.28,
      );
      line(() => (M(13.45, 26.5), Ln(13.5, 34.1)), shade(col, -46), 0.24);
      line(() => (M(10.8, 31.8), Q(11.8, 32.2, 12.9, 31.8)), shade(col, -42), 0.25);
      shape(() => (M(12.6, 23.5), Q(11.4, 23.3, 11.2, 24.4), Q(12.6, 25.5, 13.7, 26.3), Q(13.5, 24.6, 12.6, 23.5)), shade(col, -16), null, 0.22);
    });
    for (const x of [10.3, 16.4]) c.beginPath(), rr(x, 33.6, 3.3, 0.72, 0.28), fill(shade(col, -32));
  } else if (dir === 'side') {
    shape(() => (M(11.8, 33.1), Q(15.0, 34.0, 18.4, 33.1), Q(18.6, 34.1, 18.4, 34.5), Q(15.0, 35.2, 11.6, 34.5), Q(11.4, 34.0, 11.8, 33.1)), col, g, 0.28);
  } else {
    shape(() => (M(10.7, 32.9), Q(CX, 34.0, 19.3, 32.9), Ln(19.5, 34.4), Q(CX, 35.3, 10.5, 34.4)), col, g, 0.28);
    line(() => (M(CX, 24.4), Ln(CX, 34.1)), shade(col, -36), 0.25);
    shape(() => (M(12.0, 24.0), Q(CX, 23.3, 18.0, 24.0), Q(17.8, 27.0, CX, 27.4), Q(12.2, 27.0, 12.0, 24.0)), shade(col, -18), null, 0.28);
  }
}

function idolWaist(L: AvatarLook, dir: Dir) {
  if (L.bottom.style !== 'skirt' && L.bottom.style !== 'denim_skirt') return;
  const sk = L.bottom.color;
  const side = dir === 'side';
  shape(
    () => (side ? rr(11.8, 30.1, 6.4, 2.8, 0.48) : (M(11.7, 30.2), Q(CX, 29.7, 18.3, 30.2), Ln(18.9, 33.0), Q(CX, 33.6, 11.1, 33.0))),
    sk,
    soft(sk, 29.9, 33.2, 26, -18),
    0.28,
  );
  if (dir === 'down') for (const y of [30.9, 32.2]) dot(CX, y, 0.28, '#f4c430');
}

function gemDot(x: number, y: number, frame: string) {
  dot(x, y, 0.72, frame);
  dot(x, y, 0.44, '#e8304a');
  dot(x - 0.15, y - 0.16, 0.15, '#ffffff');
}

// ---------------------------------------------------------------- cánh tay khớp khuỷu thanh thoát & tư thế câu cá

function drawSingleArm(
  L: AvatarLook,
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  wx: number,
  wy: number,
  back = false,
) {
  const puff = ['blouse', 'gown', 'dress', 'sundress_daisy'].includes(L.top.style);
  const longS = ![
    'tee',
    'apron',
    'dress',
    'sundress_daisy',
    'ribs',
    'sailor',
    'blouse',
    'gown',
    'hawaii',
    'angler_vest',
    'plaid_shirt',
  ].includes(L.top.style);
  const sleeve =
    L.top.style === 'ribs'
      ? L.skin
      : L.top.style === 'angler_vest' || L.top.style === 'sundress_daisy'
      ? L.inner ?? '#ffffff'
      : L.top.style === 'bomber'
      ? L.top.trim ?? '#f8fafc'
      : L.top.color;

  const rUpper = L.skeleton ? 0.56 : L.female ? 0.94 : 1.08;
  const rMid = L.skeleton ? 0.48 : L.female ? 0.8 : 0.94;
  const rWrist = L.skeleton ? 0.42 : L.female ? 0.66 : 0.78;
  const sc = back ? coolShadow(sleeve, -24) : sleeve;
  const skinCol = back ? coolShadow(L.skin, -18) : L.skin;

  if (L.top.style === 'kimono_summer' || L.top.style === 'sakura_kimono' || L.top.style === 'aurora_empress') {
    // Tay áo rộng bay mềm thướt tha (Yukata / Furisode Sakura / Thiên Y Cực Quang)
    drawJointLimb(sx, sy, ex, ey, wx, wy, rUpper * 0.85, rMid * 0.85, rWrist, skinCol, null, 0.26);
    const sleeveGrad =
      L.top.style === 'aurora_empress'
        ? vg(sy - 0.5, ey + 3.0, [
            [0, '#ffffff'],
            [0.5, '#67e8f9'],
            [1, '#c084fc'],
          ])
        : soft(sc, sy - 0.4, ey + 2.9, 24, -28);
    shape(
      () => (
        M(sx - 0.5, sy - 0.45),
        Ln(ex + (wx - sx) * 0.32 + 0.55, ey - 0.35),
        Q(ex + (wx - sx) * 0.24 + 0.35, ey + 3.1, sx - 0.8, sy + 2.8)
      ),
      sc,
      sleeveGrad,
      0.26,
    );
    if (L.top.style === 'sakura_kimono' || L.top.style === 'aurora_empress') {
      line(
        () => (M(sx - 0.75, sy + 2.6), Q(ex + (wx - sx) * 0.2, ey + 2.9, ex + (wx - sx) * 0.3 + 0.45, ey - 0.1)),
        '#f4c430',
        0.34,
      );
    }
  } else if (longS) {
    drawJointLimb(sx, sy, ex, ey, wx, wy, rUpper + 0.08, rMid + 0.08, rWrist + 0.14, sc, soft(sc, Math.min(sy, wy) - 1, Math.max(sy, wy) + 1), 0.28);
    if (L.top.style === 'idol') {
      oval(sx + (ex - sx) * 0.15, sy + 0.2, 1.28, 1.12, sc, soft(sc, sy - 1, sy + 1.3, 34, -20), 0.24);
      const cx0 = ex + (wx - ex) * 0.7;
      const cy0 = ey + (wy - ey) * 0.7;
      drawTaperSeg(cx0, cy0, wx, wy, rWrist + 0.22, rWrist + 0.24, L.inner ?? '#ffffff', null, 0.24);
    } else if (L.top.style === 'street') {
      const cx0 = ex + (wx - ex) * 0.68;
      const cy0 = ey + (wy - ey) * 0.68;
      drawTaperSeg(cx0, cy0, wx, wy, rWrist + 0.24, rWrist + 0.22, shade(sc, -26), null, 0.24);
    } else if (
      L.top.style === 'captain_coat' ||
      L.top.style === 'raincoat' ||
      L.top.style === 'cozy_knit' ||
      L.top.style === 'cardigan' ||
      L.top.style === 'hanbok' ||
      L.top.style === 'admiral_coat' ||
      L.top.style === 'galaxy_tuxedo' ||
      L.top.style === 'rainbow_rain'
    ) {
      const cx0 = ex + (wx - ex) * 0.72;
      const cy0 = ey + (wy - ey) * 0.72;
      drawTaperSeg(cx0, cy0, wx, wy, rWrist + 0.22, rWrist + 0.22, L.top.trim ?? shade(sc, -26), null, 0.24);
    } else if (L.top.style === 'bomber') {
      const cx0 = ex + (wx - ex) * 0.7;
      const cy0 = ey + (wy - ey) * 0.7;
      drawTaperSeg(cx0, cy0, wx, wy, rWrist + 0.22, rWrist + 0.22, '#1e293b', null, 0.24);
    }
  } else {
    // Tay áo ngắn / tay phồng + cánh tay thanh mảnh
    drawJointLimb(sx, sy, ex, ey, wx, wy, rUpper * 0.88, rMid * 0.86, rWrist, skinCol, null, 0.26);
    if (puff) {
      oval(sx + (ex - sx) * 0.22, sy + 0.35, 1.4, 1.25, sc, soft(sc, sy - 0.9, sy + 1.6, 30, -22), 0.26);
    } else {
      const mx = sx + (ex - sx) * 0.78;
      const my = sy + (ey - sy) * 0.78;
      drawTaperSeg(sx, sy, mx, my, rUpper + 0.14, rMid + 0.18, sc, soft(sc, Math.min(sy, my) - 0.8, Math.max(sy, my) + 0.8), 0.26);
    }
  }

  if (L.gauntlets) {
    const gx = ex + (wx - ex) * 0.22;
    const gy = ey + (wy - ey) * 0.22;
    drawTaperSeg(gx, gy, wx, wy, rMid + 0.22, rWrist + 0.26, L.gauntlets, soft(L.gauntlets, Math.min(gy, wy), Math.max(gy, wy)), 0.26);
    line(() => (M(gx - 0.95, gy), Ln(gx + 0.95, gy)), L.top.trim ?? '#fbbf24', 0.38);
  }

  // Bàn tay anime nhỏ nhắn có ngón cái mềm mại
  const dx = wx - ex;
  const dy = wy - ey;
  const dl = Math.hypot(dx, dy) || 1;
  const hx = wx + (dx / dl) * 0.62;
  const hy = wy + (dy / dl) * 0.62;
  const handR = L.female ? 0.78 : 0.86;
  oval(hx, hy, handR, handR * 1.08, skinCol, null, 0.25, Math.atan2(dy, dx) - Math.PI / 2);
}

/** Cánh tay xa vẽ sau thân khi nhìn nghiêng (tạo chiều sâu 3D rõ nét) */
function drawBackArmSide(L: AvatarLook, f: number, pose: AvatarPose, breath: number) {
  if (pose === 'cast') {
    drawSingleArm(L, 15.6, 25.0, 17.5, 23.8, 19.6, 21.8, true);
  } else if (pose === 'hold') {
    drawSingleArm(L, 15.6, 25.0, 17.8, 27.0, 19.8, 27.6, true);
  } else if (pose === 'reel') {
    drawSingleArm(L, 15.6, 25.0, 17.4, 26.8, 19.3, 26.4 + breath * 0.25, true);
  } else if (pose === 'catch') {
    drawSingleArm(L, 15.6, 25.0, 17.8, 23.0, 19.2, 20.0, true);
  } else {
    const sw = f === 1 ? -1.45 : f === 2 ? 1.45 : -0.45;
    drawSingleArm(L, 15.5, 25.0, 15.5 + sw * 0.65, 28.6, 15.6 + sw, 32.0, true);
  }
}

function drawArms(L: AvatarLook, dir: Dir, f: number, pose: AvatarPose, breath: number) {
  const sh = L.female ? 0.45 : 0;

  if (dir === 'side') {
    if (pose === 'cast') {
      drawSingleArm(L, 14.8, 25.0, 17.2, 24.0, 19.8, 21.4);
    } else if (pose === 'hold') {
      drawSingleArm(L, 14.8, 25.0, 16.7, 27.8, 19.4, 27.6);
    } else if (pose === 'reel') {
      drawSingleArm(L, 14.8, 25.0, 16.5, 27.6, 18.9, 26.6 - breath * 0.3);
    } else if (pose === 'catch') {
      drawSingleArm(L, 14.8, 25.0, 17.0, 23.2, 18.6, 19.6);
    } else {
      const sw = f === 1 ? 1.65 : f === 2 ? -1.65 : 0.35;
      drawSingleArm(L, 14.8, 25.0, 14.6 + sw * 0.55, 28.7, 15.0 + sw, 32.1);
    }
    return;
  }

  const lx = 11.0 + sh;
  const rx = 19.0 - sh;
  const sy = 25.0;

  if (pose === 'catch') {
    drawSingleArm(L, lx, sy, lx - 2.3, 23.0, lx - 3.3, 19.4);
    drawSingleArm(L, rx, sy, rx + 2.3, 23.0, rx + 3.3, 19.4);
  } else if (pose === 'cast') {
    drawSingleArm(L, lx, sy, lx - 1.7, 28.4, lx - 1.2, 31.2);
    drawSingleArm(L, rx, sy, rx + 2.2, 23.4, rx + 3.1, 19.8);
  } else if (pose === 'hold') {
    drawSingleArm(L, lx, sy, lx - 0.8, 28.4, lx + 1.5, 29.8);
    drawSingleArm(L, rx, sy, rx + 1.4, 28.0, rx + 1.8, 29.2);
  } else if (pose === 'reel') {
    drawSingleArm(L, lx, sy, lx - 0.6, 28.2, lx + 2.3, 28.6 + breath * 0.25);
    drawSingleArm(L, rx, sy, rx + 0.8, 28.0, rx - 1.6, 28.2 - breath * 0.25);
  } else {
    const a = f === 1 ? 0.65 : f === 2 ? -0.65 : 0;
    const bSw = breath * 0.14;
    // Tay cong nhẹ tự nhiên ở khuỷu, không thõng thẳng đơ!
    drawSingleArm(L, lx, sy, lx - 1.45 - bSw, 28.7 + a * 0.5, lx - 1.15, 32.2 + a);
    drawSingleArm(L, rx, sy, rx + 1.45 + bSw, 28.7 - a * 0.5, rx + 1.15, 32.2 - a);
  }
}

function drawPauldrons(L: AvatarLook, dir: Dir) {
  const p = L.pauldrons;
  const side = dir === 'side';
  const trim = L.top.trim ?? '#fbbf24';
  const col = L.top.color;
  const gem = L.crest ?? trim;
  if (!p) {
    if (L.top.style === 'plate' || L.top.style === 'plate_dragon') {
      if (side) oval(14.8, 24.8, 1.75, 1.2, col, soft(col, 23.6, 26.0, 48));
      else both(() => oval(10.8, 24.7, 1.85, 1.25, col, soft(col, 23.4, 26.0, 48)));
    }
    return;
  }
  const big = p === 'light' ? 0 : p === 'knight' || p === 'mithril' || p === 'shadow' || p === 'valkyrie' ? 1 : 2;
  const fs = L.female ? 0.78 : 1;
  const rx = (1.8 + big * 0.34) * fs;
  const ry = (1.24 + big * 0.22) * fs;
  const one = (x: number, y: number) => {
    if (p === 'shadow') {
      shape(() => (M(x - 1.0, y - 0.6), Q(x - 2.3, y - 1.9, x - 2.5, y - 3.4), Q(x - 0.8, y - 2.1, x + 0.4, y - 1.0)), trim, null, 0.24);
    } else if (p === 'dragon') {
      shape(() => (M(x - 0.8, y - 0.8), Q(x - 2.6, y - 1.9, x - 2.5, y - 4.1), Q(x - 1.3, y - 2.6, x + 0.6, y - 1.1)), '#fef08a', vg(y - 4.1, y, [[0, '#fff7c0'], [1, trim]]), 0.24);
    } else if (p === 'valkyrie' || p === 'celestial') {
      const wc = p === 'valkyrie' ? '#f8fafc' : '#e0f2fe';
      shape(() => (M(x - 0.6, y - 0.6), Q(x - 3.0, y - 1.9, x - 3.2, y - 3.8), Q(x - 2.4, y - 2.5, x - 1.9, y - 2.7), Q(x - 1.9, y - 1.5, x + 0.4, y - 0.8)), wc, null, 0.24);
    } else if (p === 'royal') {
      dot(x - 1.3, y - 1.1, 0.65, trim);
    } else if (p === 'mithril') {
      shape(() => (M(x - 1.1, y - 0.4), Q(x - 2.6, y - 1.3, x - 2.8, y - 2.6), Q(x - 1.5, y - 1.7, x, y - 0.8)), '#e0f2fe', null, 0.24);
    }
    oval(x, y, rx, ry, col, vg(y - ry, y + ry, [[0, shade(col, 56)], [0.5, col], [1, coolShadow(col, -36)]]));
    c.beginPath();
    c.ellipse(x, y + 0.1, rx - 0.14, ry - 0.14, 0, Math.PI * 0.05, Math.PI * 0.95);
    ink(trim, 0.42);
    if (big) dot(x, y - 0.1, 0.38, gem);
  };
  if (side) one(14.8, 24.8);
  else both(() => one(L.female ? 11.4 : 10.9, 24.7));
}

/** Cổ thanh mảnh & bóng đổ dưới cằm tạo chiều sâu anime tinh tế */
function drawNeckColumn(L: AvatarLook, dir: Dir) {
  if (L.skeleton) return;
  const nx = dir === 'side' ? 14.9 : CX;
  const nw = L.female ? 2.18 : 2.52;
  shape(
    () => rr(nx - nw / 2, 21.0, nw, 3.3, 0.85),
    L.skin,
    vg(21.0, 24.3, [
      [0, coolShadow(L.skin, -26)],
      [0.45, L.skin],
      [1, shade(L.skin, 6)],
    ]),
    0.26,
  );
  // Bóng đổ sắc nét ngay dưới cằm
  ell(nx, 21.85, nw * 0.56, 0.78);
  fill(rgba(coolShadow(L.skin, -48), 0.44));
}

function drawScarf(L: AvatarLook, dir: Dir) {
  const col = L.scarf!;
  const g = soft(col, 22.9, 25.5, 26, -26);
  const fr = shade(col, -34);
  shape(() => (M(11.7, 23.6), Q(CX, 22.6, 18.3, 23.6), Q(18.5, 24.8, 17.7, 25.4), Q(CX, 26.2, 12.3, 25.4), Q(11.5, 24.8, 11.7, 23.6)), col, g, 0.28);
  line(() => (M(12.5, 24.5), Q(CX, 25.3, 17.5, 24.5)), fr, 0.24);
  if (dir === 'down') {
    shape(() => (M(12.5, 25.0), Q(11.7, 27.1, 12.1, 29.4), Ln(13.8, 29.4), Q(13.8, 27.1, 14.2, 25.4)), col, soft(col, 25.0, 29.4, 20, -28), 0.28);
    for (const x of [12.4, 13.0, 13.6]) line(() => (M(x, 29.4), Ln(x, 30.1)), col, 0.22);
    line(() => (M(12.1, 28.3), Ln(13.8, 28.3)), fr, 0.28);
  } else if (dir === 'side') {
    shape(() => (M(13.1, 24.3), Q(10.6, 23.9, 8.2, 25.4), Ln(7.8, 27.2), Q(10.4, 26.2, 12.7, 25.9)), col, g, 0.28);
    line(() => (M(8.2, 25.6), Ln(7.9, 27.0)), fr, 0.28);
  } else {
    shape(() => (M(15.9, 25.1), Q(16.7, 27.5, 16.1, 29.9), Ln(17.7, 30.1), Q(17.9, 27.3, 17.5, 24.9)), col, soft(col, 25.0, 30.1, 20, -28), 0.28);
  }
}

export function drawNeckAccessory(neckId: string, dir: Dir, ctx?: Ctx) {
  const prev = c;
  if (ctx) c = ctx;
  try {
    if (!NECK_COLOR[neckId] || dir === 'up') return;
    const [chain, gem] = NECK_COLOR[neckId];
    if (dir === 'side') {
      if (neckId === 'neck_pearl_strand') {
        for (const [px, py] of [
          [15.4, 24.1],
          [16.1, 24.75],
          [16.9, 25.0],
        ]) {
          dot(px, py, 0.42, '#fffdf8');
          dot(px - 0.1, py - 0.1, 0.14, '#ffffff');
        }
        return;
      }
      if (neckId === 'neck_ocean_heart') {
        c.save();
        c.shadowColor = '#38bdf8';
        c.shadowBlur = 1.2;
        line(() => (M(15.3, 23.9), Q(16.4, 25.3, 17.3, 24.9)), chain, 0.34);
        shape(() => (M(17.1, 24.9), Q(17.75, 24.5, 17.7, 25.3), Q(17.5, 25.85, 17.1, 26.25), Q(16.7, 25.85, 16.5, 25.3), Q(16.45, 24.5, 17.1, 24.9)), gem, null, 0.2);
        dot(16.95, 25.15, 0.16, '#ffffff');
        c.restore();
        return;
      }
      line(() => (M(15.3, 23.9), Q(16.4, 25.3, 17.3, 24.9)), chain, 0.3);
      dot(17.1, 25.3, 0.5, gem);
      return;
    }

    if (neckId === 'neck_pearl_strand') {
      // Chuỗi ngọc trai biển đông sáng bóng ôm cổ
      line(() => (M(12.5, 23.9), Q(CX, 26.4, 17.5, 23.9)), '#e2e8f0', 0.24);
      const pts: [number, number, number][] = [
        [12.75, 24.15, 0.38],
        [13.45, 24.78, 0.42],
        [14.22, 25.22, 0.46],
        [CX, 25.42, 0.54],
        [15.78, 25.22, 0.46],
        [16.55, 24.78, 0.42],
        [17.25, 24.15, 0.38],
      ];
      for (const [px, py, pr] of pts) {
        oval(px, py, pr, pr, '#fffdf8', soft('#fffdf8', py - pr, py + pr, 6, -24), 0.18);
        dot(px - pr * 0.28, py - pr * 0.28, pr * 0.28, '#ffffff');
      }
      dot(CX, 26.18, 0.34, '#f4c430');
      return;
    }

    if (neckId === 'neck_ocean_heart') {
      // Trái Tim Đại Dương Huyền Thoại: dây bạch kim kim cương + trái tim lam ngọc tỏa sáng
      c.save();
      c.shadowColor = '#38bdf8';
      c.shadowBlur = 1.4;
      line(() => (M(12.5, 23.85), Q(CX, 26.25, 17.5, 23.85)), '#e0f2fe', 0.38);
      for (const [dx, dy] of [
        [13.3, 24.5],
        [16.7, 24.5],
      ])
        dot(dx, dy, 0.22, '#ffffff');
      // Khung viền kim cương & lõi lam ngọc trái tim
      shape(
        () => (
          M(CX, 25.05),
          Q(15.75, 24.45, 16.0, 25.35),
          Q(15.95, 26.25, CX, 26.95),
          Q(14.05, 26.25, 14.0, 25.35),
          Q(14.25, 24.45, CX, 25.05)
        ),
        gem,
        vg(24.6, 27.0, [
          [0, '#67e8f9'],
          [0.45, '#0284c7'],
          [1, '#1e3a8a'],
        ]),
        0.26,
      );
      line(
        () => (
          M(CX, 25.05),
          Q(15.75, 24.45, 16.0, 25.35),
          Q(15.95, 26.25, CX, 26.95),
          Q(14.05, 26.25, 14.0, 25.35),
          Q(14.25, 24.45, CX, 25.05)
        ),
        '#ffffff',
        0.18,
      );
      sparkle(14.7, 25.35, 0.45, '#ffffff');
      c.restore();
      return;
    }

    if (neckId === 'neck_sun_crystal') {
      // Pha Lê Mặt Trời Hoàng Hôn: dây vàng hồng + viên tinh thể hổ phách tỏa tia nắng!
      c.save();
      c.shadowColor = '#fb923c';
      c.shadowBlur = 1.4;
      line(() => (M(12.5, 23.85), Q(CX, 26.2, 17.5, 23.85)), '#fde047', 0.36);
      for (const ang of [0, 0.78, 1.57, 2.35, 3.14, 3.92, 4.71, 5.5]) {
        line(() => (M(CX + Math.cos(ang) * 0.7, 25.85 + Math.sin(ang) * 0.7), Ln(CX + Math.cos(ang) * 1.25, 25.85 + Math.sin(ang) * 1.25)), '#fde047', 0.18);
      }
      oval(CX, 25.85, 0.78, 0.78, '#fb7185', vg(25.0, 26.7, [[0, '#fef08a'], [0.5, '#fb923c'], [1, '#e11d48']]), 0.22);
      dot(CX - 0.22, 25.6, 0.22, '#ffffff');
      c.restore();
      return;
    }

    line(() => (M(12.6, 23.9), Q(CX, 26.3, 17.4, 23.9)), chain, 0.32);
    if (neckId === 'neck_shell') {
      shape(() => (M(CX, 24.9), Q(15.85, 25.6, 15.65, 26.55), Q(CX, 26.95, 14.35, 26.55), Q(14.15, 25.6, CX, 24.9)), gem, null, 0.2);
      dot(CX, 26.0, 0.22, '#ffffff');
    } else {
      c.beginPath();
      M(CX, 24.8), Ln(15.75, 25.7), Ln(CX, 26.65), Ln(14.25, 25.7), c.closePath();
      fill(gem);
      ink(inkOf(chain), 0.2);
      dot(14.8, 25.5, 0.2, '#ffffff');
    }
  } finally {
    c = prev;
  }
}

function drawNeck(L: AvatarLook, dir: Dir) {
  if (L.scarf) drawScarf(L, dir);
  if (!L.neck || !NECK_COLOR[L.neck] || dir === 'up') return;
  drawNeckAccessory(L.neck, dir);
}

// ---------------------------------------------------------------- đầu & khuôn mặt Modern Anime Chibi

/** Khuôn mặt oval-trái tim thuôn cằm V mềm kiểu anime hiện đại (KHÔNG phải hình tròn bóng rổ!) */
function headPathFront(hx: number, female: boolean) {
  const rx = female ? 5.62 : 5.76;
  const cheek = female ? 5.42 : 5.6;
  M(hx, 6.4);
  B(hx + rx * 0.72, 6.4, hx + rx, 9.2, hx + rx, 13.8);
  B(hx + rx, 16.5, hx + cheek * 0.94, 18.6, hx + cheek * 0.56, 20.3);
  Q(hx + 1.35, 21.48, hx, 21.75);
  Q(hx - 1.35, 21.48, hx - cheek * 0.56, 20.3);
  B(hx - cheek * 0.94, 18.6, hx - rx, 16.5, hx - rx, 13.8);
  B(hx - rx, 9.2, hx - rx * 0.72, 6.4, hx, 6.4);
}

/** Góc nghiêng chuẩn anime với sống mũi nhỏ thanh tú & cằm thuôn duyên dáng */
function headPathSide(hx: number) {
  M(hx - 0.3, 6.4);
  B(hx + 3.8, 6.4, hx + 5.3, 9.4, hx + 5.2, 13.9);
  Q(hx + 5.15, 14.9, hx + 5.0, 15.45);
  Q(hx + 5.75, 16.15, hx + 5.82, 16.45);
  Q(hx + 5.72, 16.85, hx + 5.02, 17.05);
  Q(hx + 5.22, 17.95, hx + 4.95, 18.55);
  Q(hx + 5.1, 19.35, hx + 4.82, 19.95);
  Q(hx + 4.5, 21.05, hx + 3.45, 21.42);
  Q(hx + 0.5, 21.6, hx - 2.3, 19.3);
  B(hx - 5.2, 17.0, hx - 5.6, 13.6, hx - 5.4, 10.6);
  B(hx - 5.1, 7.6, hx - 3.2, 6.4, hx - 0.3, 6.4);
}

function drawHead(L: AvatarLook, dir: Dir, f: number, opts?: AvatarDrawOpts, sway = 0) {
  const side = dir === 'side';
  const up = dir === 'up';
  const sk = L.skin;
  const skInk = mix(sk, PLUM_INK, 0.5);
  const hx = side ? 14.8 : CX;

  // Tai đặc biệt (goblin/orc) hoặc đôi tai nhỏ gọn nép bên má
  if (L.ears === 'goblin') {
    if (!side) both(() => shape(() => (M(9.4, 14.4), Ln(4.6, 11.8), Q(6.4, 17.0, 9.6, 17.6)), sk, null, 0.28));
  } else if (L.ears === 'small' && !side) {
    both(() => shape(() => (M(9.4, 14.6), Ln(7.2, 12.8), Q(7.6, 16.6, 9.6, 17.4)), sk, null, 0.28));
  }
  if (!side && !up) {
    both(() => {
      oval(9.2, 16.1, 0.78, 1.24, sk, soft(sk, 14.8, 17.4, 8, -18), 0.26, -0.1);
      line(() => (M(9.35, 15.55), Q(8.95, 16.15, 9.35, 16.7)), mix(sk, '#c06c64', 0.45), 0.2);
    });
  }

  // Khối mặt sứ mịn 3 tầng sáng tối
  c.beginPath();
  if (side) headPathSide(hx);
  else headPathFront(hx, L.female);
  c.closePath();

  const g = c.createRadialGradient(hx - 1.6, 12.2, 0.8, hx, 14.4, 8.6);
  g.addColorStop(0, shade(sk, 12));
  g.addColorStop(0.65, sk);
  g.addColorStop(1, mix(shade(sk, -18), '#d4868c', 0.12));
  fill(g);
  ink(skInk, 0.3);

  if (up) {
    hairUp(L, f, sway);
    drawHeadwear(L, dir);
    return;
  }

  // Bóng mái tóc trong mờ đổ lên trán + bóng mềm quanh cằm dưới
  clipped(
    () => (side ? headPathSide(hx) : headPathFront(hx, L.female)),
    () => {
      ell(hx + (side ? 1.4 : 0), 11.4, 6.2, 2.75);
      fill(rgba(coolShadow(sk, -34), 0.26));
      // ánh rim sáng mỏng dọc thái dương trái
      if (!side) {
        c.beginPath();
        M(hx - 5.1, 11.4);
        Q(hx - 5.4, 15.2, hx - 4.4, 18.2);
        ink(rgba('#ffffff', 0.35), 0.45);
      }
    },
  );

  drawFace(L, side, hx, opts);
  hairFront(L, dir, f, sway);

  // Tai góc nghiêng (vẽ đè nhẹ lên mai tóc)
  if (side) {
    if (L.ears === 'goblin') {
      shape(() => (M(14.0, 15.2), Ln(8.2, 11.6), Q(9.6, 17.0, 13.7, 17.8)), sk, null, 0.28);
      line(() => (M(12.8, 15.7), Q(10.6, 14.2, 9.6, 13.2)), shade(sk, -32), 0.26);
    } else {
      oval(13.2, 16.3, 0.82, 1.24, sk, soft(sk, 15.0, 17.6, 8, -16), 0.25, -0.08);
      line(() => (M(13.38, 15.75), Q(12.95, 16.3, 13.38, 16.85)), mix(sk, '#c06c64', 0.48), 0.2);
    }
  }

  // Bông tai tinh tế
  if (L.ear && EAR_COLOR[L.ear]) {
    drawEarAccessory(L.ear, dir);
  }

  // Kính thời trang / kính phân cực cần thủ
  if (L.face) drawGlasses(L.face, side);

  // Mũ nón ôm khít tự nhiên vào đỉnh tóc
  drawHeadwear(L, dir);
}

export function drawEarAccessory(earId: string, dir: Dir, ctx?: Ctx) {
  const prev = c;
  if (ctx) c = ctx;
  try {
    if (dir === 'up') return;
    const ec = EAR_COLOR[earId];
    if (!ec) return;
    const side = dir === 'side';
    const earDrop = (x: number) => {
      if (earId === 'ear_coral_drop') {
        // Khuyên nhánh san hô cam hồng điểm viên ngọc trai nhỏ
        line(() => (M(x, 17.25), Ln(x, 18.65)), '#fb7185', 0.28);
        line(() => (M(x, 17.85), Ln(x - 0.42, 18.35)), '#f97316', 0.22);
        line(() => (M(x, 17.95), Ln(x + 0.42, 18.42)), '#fb7185', 0.22);
        dot(x, 18.85, 0.36, '#fffdf8');
        dot(x - 0.1, 18.74, 0.12, '#ffffff');
        return;
      }
      if (earId === 'ear_astral_drop') {
        // Khuyên Trăng Sao Tinh Vân: trăng lưỡi liềm vàng treo giọt sao lam tím
        c.beginPath();
        c.arc(x, 17.85, 0.42, Math.PI * 0.35, Math.PI * 1.65);
        ink('#fde047', 0.26);
        line(() => (M(x, 18.2), Ln(x, 18.85)), '#e0f2fe', 0.18);
        sparkle(x, 19.05, 0.62, '#67e8f9');
        dot(x, 19.05, 0.2, '#ffffff');
        return;
      }
      line(() => (M(x, 17.3), Ln(x, 18.1)), ec, 0.22);
      dot(x, 18.45, 0.48, ec);
      dot(x - 0.14, 18.3, 0.16, '#ffffff');
    };
    if (side) earDrop(13.2);
    else earDrop(9.2), earDrop(20.8);
  } finally {
    c = prev;
  }
}

export function drawGlasses(faceId: string, side: boolean, ctx?: Ctx) {
  const prev = c;
  if (ctx) c = ctx;
  try {
  const [frame, lens] = FACE_STYLE[faceId] ?? FACE_STYLE.face_round;
  if (faceId === 'face_cat_eye') {
    // Kính mắt mèo thời thượng vuốt đuôi nhọn + đinh tán vàng sang chảnh
    const catLens = (x: number, w: number, o: -1 | 1) => {
      c.beginPath();
      M(x - o * w * 0.85, 15.1);
      Q(x, 14.8, x + o * (w * 1.18), 14.35);
      Q(x + o * (w * 1.05), 16.95, x, 17.22);
      Q(x - o * w * 0.96, 17.0, x - o * w * 0.85, 15.1);
      c.closePath();
      fill(
        vg(14.3, 17.3, [
          [0, rgba('#be185d', 0.72)],
          [0.55, rgba('#f472b6', 0.56)],
          [1, rgba('#fbcfe8', 0.48)],
        ]),
      );
      ink(frame, 0.42);
      dot(x + o * (w * 0.96), 14.62, 0.22, '#f4c430');
      line(() => (M(x - o * w * 0.3, 15.15), Ln(x + o * w * 0.15, 16.5)), rgba('#ffffff', 0.75), 0.24);
    };
    if (side) {
      catLens(18.25, 1.48, -1);
      line(() => (M(16.6, 14.65), Ln(13.4, 15.05)), frame, 0.38);
    } else {
      catLens(12.05, 1.9, -1);
      catLens(17.95, 1.9, 1);
      line(() => (M(13.85, 15.35), Q(CX, 15.0, 16.15, 15.35)), frame, 0.38);
    }
    return;
  }

  if (faceId === 'face_venice_mask') {
    // Mặt nạ dạ hội Venice nhung tím viền hoa văn vàng, nạm ruby & lông vũ quý tộc
    const gold = '#f4c430';
    const velvet = '#4c1d95';
    if (side) {
      // Lông vũ nhỏ bên thái dương
      shape(() => (M(16.3, 14.2), Q(14.5, 11.4, 15.4, 9.6), Q(16.8, 11.4, 17.2, 14.2)), '#fffdf8', vg(9.6, 14.2, [[0, '#fef08a'], [1, '#e2e8f0']]), 0.2);
      shape(
        () => (M(16.2, 14.2), Q(18.4, 13.5, 20.1, 14.6), Q(20.1, 16.8, 18.6, 17.4), Q(16.4, 17.2, 16.2, 14.2)),
        velvet,
        soft(velvet, 13.6, 17.4, 24, -28),
        0.32,
      );
      oval(18.2, 15.85, 1.0, 0.82, '#ffffff', rgba('#ffffff', 0.12), 0.28);
      c.beginPath();
      c.ellipse(18.2, 15.85, 1.0, 0.82, 0, 0, Math.PI * 2);
      ink(gold, 0.34);
      line(() => (M(16.3, 15.4), Ln(13.4, 15.2)), gold, 0.34);
    } else {
      // Lông vũ trắng viền vàng duyên dáng góc phải mặt nạ
      shape(() => (M(19.6, 14.2), Q(22.4, 11.4, 21.8, 9.4), Q(20.0, 10.6, 18.8, 14.0)), '#fffdf8', vg(9.4, 14.2, [[0, '#fef08a'], [1, '#e2e8f0']]), 0.22);
      // Thân mặt nạ dạng cánh bướm phủ nửa mặt trên, chừa 2 ô mắt trong suốt
      c.save();
      c.beginPath();
      M(CX, 14.1);
      Q(17.8, 13.1, 20.5, 14.2);
      Q(20.7, 16.8, 18.8, 17.6);
      Q(16.8, 17.6, CX, 16.95);
      Q(13.2, 17.6, 11.2, 17.6);
      Q(9.3, 16.8, 9.5, 14.2);
      Q(12.2, 13.1, CX, 14.1);
      c.closePath();
      // Khoét 2 ô mắt hình hạnh nhân bằng evenodd để lộ đôi mắt long lanh!
      c.ellipse(12.15, 15.85, 1.52, 1.02, -0.06, 0, Math.PI * 2);
      c.ellipse(17.85, 15.85, 1.52, 1.02, 0.06, 0, Math.PI * 2);
      c.fillStyle = vg(13.3, 17.6, [
        [0, '#6d28d9'],
        [0.55, velvet],
        [1, '#2e1065'],
      ]);
      c.fill('evenodd');
      c.restore();
      // Viền chỉ vàng hoa văn baroque
      line(
        () => (
          M(CX, 14.1),
          Q(17.8, 13.1, 20.5, 14.2),
          Q(20.7, 16.8, 18.8, 17.6),
          Q(16.8, 17.6, CX, 16.95),
          Q(13.2, 17.6, 11.2, 17.6),
          Q(9.3, 16.8, 9.5, 14.2),
          Q(12.2, 13.1, CX, 14.1)
        ),
        gold,
        0.38,
      );
      for (const [ex, rot] of [
        [12.15, -0.06],
        [17.85, 0.06],
      ]) {
        c.beginPath();
        c.ellipse(ex, 15.85, 1.54, 1.04, rot, 0, Math.PI * 2);
        ink(gold, 0.34);
      }
      // Viên ruby trung tâm giữa trán
      shape(() => (M(CX, 13.55), Ln(15.65, 14.35), Ln(CX, 15.15), Ln(14.35, 14.35)), '#e11d48', null, 0.2);
      dot(14.85, 14.15, 0.16, '#ffffff');
    }
    return;
  }

  if (faceId === 'face_aurora_shades') {
    // Kính Phân Cực Cực Quang Đại Sư: gọng vàng kim vát cạnh + tròng gương chuyển sắc 4 tầng cực quang!
    const lensDraw = (x: number, w: number) => {
      c.beginPath();
      M(x - w * 1.04, 14.75);
      Ln(x + w * 1.04, 14.75);
      Ln(x + w * 0.92, 16.95);
      Q(x, 17.55, x - w * 0.92, 16.95);
      c.closePath();
      const ag = c.createLinearGradient(x - w, 14.7, x + w, 17.5);
      ag.addColorStop(0, rgba('#00f5d4', 0.84));
      ag.addColorStop(0.38, rgba('#0ea5e9', 0.82));
      ag.addColorStop(0.72, rgba('#a855f7', 0.82));
      ag.addColorStop(1, rgba('#f472b6', 0.84));
      fill(ag);
      ink('#f4c430', 0.42);
      line(() => (M(x - w * 0.56, 15.1), Ln(x - w * 0.06, 16.85)), rgba('#ffffff', 0.85), 0.32);
      line(() => (M(x + w * 0.08, 15.1), Ln(x + w * 0.38, 16.15)), rgba('#ffffff', 0.48), 0.2);
    };
    if (side) {
      lensDraw(18.2, 1.56);
      line(() => (M(16.6, 15.0), Ln(13.4, 15.05)), '#f4c430', 0.4);
    } else {
      lensDraw(12.15, 2.08);
      lensDraw(17.85, 2.08);
      line(() => (M(14.1, 14.95), Ln(15.9, 14.95)), '#f4c430', 0.42);
      line(() => (M(14.25, 15.5), Q(CX, 15.2, 15.75, 15.5)), '#fde047', 0.26);
      sparkle(10.4, 15.05, 0.58, '#ffffff');
      sparkle(19.65, 15.05, 0.52, '#fef08a');
    }
    return;
  }

  if (faceId === 'face_angler_shades') {
    const avi = (x: number, w: number) => {
      c.beginPath();
      M(x - w, 14.8);
      Ln(x + w, 14.8);
      Q(x + w * 1.04, 17.2, x + w * 0.16, 17.45);
      Q(x - w * 0.94, 17.35, x - w, 14.8);
      c.closePath();
      fill(
        vg(14.7, 17.5, [
          [0, rgba('#0f172a', 0.82)],
          [0.5, rgba('#0891b2', 0.72)],
          [1, rgba('#22d3ee', 0.62)],
        ]),
      );
      ink(frame, 0.34);
      line(() => (M(x - w * 0.52, 15.2), Ln(x - w * 0.08, 16.7)), rgba('#ffffff', 0.72), 0.3);
      line(() => (M(x + w * 0.12, 15.2), Ln(x + w * 0.42, 16.2)), rgba('#ffffff', 0.42), 0.2);
    };
    if (side) {
      avi(18.2, 1.55);
      line(() => (M(16.6, 15.1), Ln(13.4, 15.0)), frame, 0.36);
    } else {
      avi(12.15, 2.02);
      avi(17.85, 2.02);
      line(() => (M(14.15, 14.95), Ln(15.85, 14.95)), frame, 0.36);
      line(() => (M(14.25, 15.5), Q(CX, 15.15, 15.75, 15.5)), frame, 0.25);
    }
    return;
  }

  const glass = (x: number, rx: number) => {
    ell(x, 16.05, rx, 1.62);
    fill(rgba(lens, faceId === 'face_sun' ? 0.84 : 0.34));
    ink(frame, 0.36);
    line(() => (M(x - rx * 0.48, 15.18), Ln(x - rx * 0.08, 14.9)), rgba('#ffffff', 0.85), 0.25);
  };
  if (side) {
    glass(18.2, 1.38);
    line(() => (M(16.8, 15.55), Ln(13.5, 15.3)), frame, 0.34);
  } else {
    glass(12.15, 1.86);
    glass(17.85, 1.86);
    line(() => (M(14.0, 15.65), Q(CX, 15.25, 16.0, 15.65)), frame, 0.34);
  }
  if (faceId === 'face_heart' || faceId === 'face_star') {
    for (const x of side ? [18.2] : [12.15, 17.85]) sparkle(x + 0.78, 15.05, 0.52);
  }
  } finally {
    c = prev;
  }
}

function drawFace(L: AvatarLook, side: boolean, hx: number, opts?: AvatarDrawOpts) {
  const sk = L.skin;
  const expr: AvatarExpr = opts?.expr ?? 'normal';
  const blink = !!opts?.blink;
  const eyeStyle: EyeStyle = L.eyeStyle ?? 'sparkle';

  if (L.skeleton) {
    const sock = (x: number, rx: number) => {
      oval(x, 16.0, rx, 1.65, '#261f22');
      dot(x, 16.1, 0.48, L.eyes);
    };
    if (side) sock(18.1, 1.2);
    else sock(12.2, 1.55), sock(17.8, 1.55);
    shape(() => (side ? (M(19.6, 17.2), Ln(20.3, 18.1), Ln(19.4, 18.1)) : (M(CX, 17.4), Ln(15.6, 18.4), Ln(14.4, 18.4))), '#261f22', null, 0.18);
    const [x0, x1] = side ? [17.4, 20.0] : [12.7, 17.3];
    c.beginPath(), rr(x0, 19.0, x1 - x0, 1.15, 0.28), fill('#261f22');
    for (let x = x0 + 0.45; x < x1 - 0.2; x += 0.9) c.beginPath(), rr(x, 19.1, 0.64, 0.95, 0.18), fill(sk);
    return;
  }

  // Má hồng đào-san hô chuyển sắc mượt + 2 nét gạch sáng siêu mảnh chuẩn anime
  const drawBlush = (bx: number, by: number, rx: number, ry: number) => {
    const bg = c.createRadialGradient(bx, by, 0.08, bx, by, rx);
    const alpha = expr === 'happy' ? 0.56 : L.female ? 0.44 : 0.28;
    bg.addColorStop(0, rgba('#ff7b8a', alpha));
    bg.addColorStop(0.65, rgba('#ff95a1', alpha * 0.35));
    bg.addColorStop(1, rgba('#ff7b8a', 0));
    ell(bx, by, rx, ry);
    fill(bg);
    if (L.female || expr === 'happy' || eyeStyle === 'cheerful') {
      const hCol = rgba('#ff667c', expr === 'happy' ? 0.52 : 0.34);
      line(() => (M(bx - 0.35, by + 0.22), Ln(bx - 0.08, by - 0.22)), hCol, 0.16);
      line(() => (M(bx + 0.14, by + 0.22), Ln(bx + 0.41, by - 0.22)), hCol, 0.16);
    }
  };
  if (side) {
    drawBlush(18.05, 17.95, 1.28, 0.64);
  } else {
    drawBlush(10.85, 17.95, 1.4, 0.68);
    drawBlush(19.15, 17.95, 1.4, 0.68);
  }

  // Chân mày thanh mảnh đồng màu tóc & theo biểu cảm
  const browCol = mix(L.hair.color, PLUM_INK, 0.48);
  const browY = eyeStyle === 'cool' ? 13.75 : 13.45;
  if (side) {
    const tilt = expr === 'effort' ? 0.46 : expr === 'happy' ? -0.22 : eyeStyle === 'cool' ? 0.18 : 0;
    line(() => (M(16.7, browY - tilt), Q(17.85, browY - 0.48, 19.05, browY - 0.06 + tilt)), browCol, 0.3);
  } else {
    const tilt = expr === 'effort' ? 0.52 : expr === 'happy' ? -0.26 : eyeStyle === 'cool' ? 0.2 : eyeStyle === 'gentle' ? -0.14 : 0;
    line(() => (M(10.65, browY + 0.08 - tilt), Q(12.1, browY - 0.52, 13.45, browY + 0.04 + tilt)), browCol, 0.3);
    line(() => (M(19.35, browY + 0.08 - tilt), Q(17.9, browY - 0.52, 16.55, browY + 0.04 + tilt)), browCol, 0.3);
  }

  // Mắt ngọc anime 4 phong cách (sparkle / cool / gentle / cheerful)
  if (side) {
    eyeSide(L, 17.9, 16.05, blink, expr, eyeStyle);
  } else {
    eyeFront(L, 12.15, 16.1, -1, blink, expr, eyeStyle);
    eyeFront(L, 17.85, 16.1, 1, blink, expr, eyeStyle);
  }

  // Mũi anime siêu tinh tế & miệng duyên dáng
  const mouthCol = L.female ? '#b84b58' : '#9c4b44';
  if (side) {
    // bóng nhẹ dưới chóp mũi góc nghiêng
    line(() => (M(20.1, 16.82), Ln(19.72, 17.02)), rgba(coolShadow(sk, -45), 0.55), 0.18);
    if (expr === 'happy') {
      shape(() => (M(18.75, 18.85), Q(19.45, 20.1, 19.95, 18.75), Q(19.35, 19.0, 18.75, 18.85)), '#e26a7a', null, 0.2);
    } else if (expr === 'effort') {
      line(() => (M(18.8, 19.1), Q(19.4, 18.75, 19.9, 19.1)), mouthCol, 0.34);
    } else {
      line(() => (M(18.75, 19.05), Q(19.38, 19.42, 19.85, 18.92)), mouthCol, 0.28);
    }
  } else {
    // Chấm/nét mũi cực mảnh kiểu anime hiện đại
    line(() => (M(hx - 0.1, 17.92), Q(hx + 0.08, 18.08, hx - 0.04, 18.22)), rgba(coolShadow(sk, -46), 0.62), 0.2);
    if (expr === 'happy') {
      shape(() => (M(13.9, 19.1), Q(CX, 20.55, 16.1, 19.1), Q(CX, 19.35, 13.9, 19.1)), '#de6677', null, 0.22);
      ell(CX, 19.78, 0.52, 0.28);
      fill('#fda4af');
    } else if (expr === 'effort') {
      line(() => (M(14.1, 19.42), Q(14.55, 19.0, CX, 19.38), Q(15.45, 19.0, 15.9, 19.42)), mouthCol, 0.34);
    } else if (L.female) {
      line(() => (M(14.22, 19.22), Q(CX, 19.78, 15.78, 19.22)), mouthCol, 0.28);
      ell(CX, 19.52, 0.38, 0.14);
      fill(rgba('#f48fa0', 0.45));
    } else {
      line(() => (M(14.15, 19.28), Q(CX, 19.76, 15.85, 19.22)), mouthCol, 0.3);
    }
  }

  // Râu NPC
  if (L.beard) {
    const bc = L.beard;
    const g = soft(bc, 17.5, 23.6, 26, -26);
    if (side) {
      shape(
        () => (M(14.4, 17.6), Q(15.0, 22.6, 18.3, 23.0), Q(20.4, 22.4, 20.6, 19.4), Q(19.5, 19.1, 18.4, 19.6), Q(16.2, 19.5, 14.4, 17.6)),
        bc,
        g,
        0.26,
      );
      dot(19.6, 19.9, 0.32, '#8a3a36');
    } else {
      shape(
        () => (M(10.0, 17.3), Q(10.5, 22.6, CX, 23.5), Q(19.5, 22.6, 20.0, 17.3), Q(18.8, 19.6, 16.8, 19.2), Q(CX, 18.8, 13.2, 19.2), Q(11.2, 19.6, 10.0, 17.3)),
        bc,
        g,
        0.26,
      );
      shape(
        () => (M(CX, 19.0), Q(13.4, 18.3, 12.6, 19.7), Q(13.8, 19.9, CX, 19.4), Q(16.2, 19.9, 17.4, 19.7), Q(16.6, 18.3, CX, 19.0)),
        shade(bc, -10),
        null,
        0.22,
      );
      ell(CX, 20.25, 0.68, 0.28), fill('#8a3a36');
    }
  }

  if (L.tusks) {
    const tusk = (x: number) => shape(() => (M(x - 0.38, 19.6), Ln(x, 18.2), Ln(x + 0.38, 19.6)), '#f4f0e8', null, 0.2);
    if (side) tusk(19.5);
    else tusk(13.8), tusk(16.2);
  }
}

/**
 * Mắt ngọc anime hiện đại (Blue Archive / Genshin / Granblue):
 * - Mi trên cong vuốt mảnh có đuôi cánh duyên dáng (KHÔNG đóng khung tròn chữ O!)
 * - Nếp mí đôi siêu mảnh phía trên
 * - Bóng đổ xanh-tím dịu ở 25% đỉnh lòng trắng
 * - Tròng mắt ngọc 4 tầng sáng tối + vầng trăng khuyết phát sáng đáy mắt + đốm sáng sao/kép!
 */
function eyeFront(
  L: AvatarLook,
  x: number,
  y: number,
  o: -1 | 1,
  blink: boolean,
  expr: AvatarExpr,
  eyeStyle: EyeStyle,
) {
  const lashCol = '#26142a';
  const s = L.female ? 1.05 : 0.98;
  const rx = (eyeStyle === 'cool' ? 1.44 : 1.48) * s;
  const ry =
    (eyeStyle === 'cool' ? 1.28 : eyeStyle === 'gentle' ? 1.46 : eyeStyle === 'cheerful' ? 1.54 : 1.58) * s;
  const outerLift = eyeStyle === 'cool' ? -0.35 : eyeStyle === 'gentle' ? 0.32 : eyeStyle === 'cheerful' ? -0.18 : -0.1;

  if (expr === 'happy') {
    line(() => (M(x - rx * 0.92, y + 0.32), Q(x, y - 1.08, x + rx * 0.92, y + 0.32)), lashCol, 0.56);
    if (L.female) {
      line(() => (M(x + o * (rx * 0.78), y + 0.08), Ln(x + o * (rx * 1.18), y - 0.36)), lashCol, 0.3);
    }
    return;
  }
  if (blink) {
    line(() => (M(x - rx * 0.92, y + 0.22), Q(x, y + 0.92, x + rx * 0.92, y + 0.22)), lashCol, 0.54);
    if (L.female) {
      line(() => (M(x + o * (rx * 0.8), y + 0.28), Ln(x + o * (rx * 1.18), y - 0.1)), lashCol, 0.28);
    }
    return;
  }

  // Khung lòng trắng mềm hình hạnh nhân-thang nhẹ (không vẽ viền đen đóng kín!)
  const scleraPath = () => {
    const innerX = x - o * rx;
    const outerX = x + o * rx;
    const topY = y - ry * (expr === 'effort' ? 0.78 : 0.92);
    const botY = y + ry * 0.96;
    M(innerX, y + 0.12);
    Q(x - o * rx * 0.35, topY - 0.15, x + o * rx * 0.25, topY + outerLift * 0.35);
    Q(outerX, topY + outerLift + 0.32, outerX, y + 0.28 + outerLift * 0.25);
    Q(x + o * rx * 0.35, botY + 0.14, x - o * rx * 0.18, botY);
    Q(innerX, botY - 0.15, innerX, y + 0.12);
  };

  c.beginPath();
  scleraPath();
  c.closePath();
  fill(L.glowEyes ? '#1a1224' : '#ffffff');

  if (L.glowEyes) {
    c.save();
    c.shadowColor = L.eyes;
    c.shadowBlur = 1.5;
    ell(x, y + 0.15, rx * 0.68, ry * 0.56);
    fill(L.eyes);
    c.restore();
    dot(x - 0.28, y - 0.22, 0.32, '#ffffff');
  } else {
    clipped(scleraPath, () => {
      // 1. Bóng đổ mát ở 28% trên lòng trắng
      c.beginPath();
      c.rect(x - rx - 0.3, y - ry - 0.3, rx * 2 + 0.6, ry * 0.66);
      fill(rgba('#b4c4e2', 0.44));

      // 2. Tròng mắt ngọc 4 tầng chuyển sắc
      const ix = x - o * 0.06;
      const iy = y + 0.14;
      const irx = rx * 0.78;
      const iry = ry * 0.88;
      ell(ix, iy, irx, iry);
      fill(
        vg(iy - iry, iy + iry, [
          [0, mix(shade(L.eyes, -78), '#1c102e', 0.45)],
          [0.34, shade(L.eyes, -22)],
          [0.64, L.eyes],
          [1, shade(L.eyes, 105)],
        ]),
      );

      // Viền ngoài tròng mắt mảnh tinh tế
      ell(ix, iy, irx, iry);
      ink(mix(shade(L.eyes, -68), PLUM_INK, 0.4), 0.16);

      // 3. Vầng trăng khuyết phát sáng rực rỡ dưới đáy tròng mắt
      ell(ix, iy + iry * 0.48, irx * 0.62, iry * 0.34);
      fill(rgba(shade(L.eyes, 138), 0.82));

      // 4. Con ngươi nhung sâu ở tâm
      ell(ix, iy + 0.04, irx * 0.42, iry * 0.44);
      fill(mix(L.eyes, '#140b20', 0.86));

      // Đốm phản quang nhẹ bên trong nửa dưới tròng
      dot(ix + o * 0.24, iy + iry * 0.46, 0.22 * s, rgba('#ffffff', 0.55));
    });

    // 5. Đốm sáng lung linh (catchlights) theo từng dáng mắt
    if (eyeStyle === 'sparkle' || eyeStyle === 'cheerful') {
      sparkle(x - 0.44, y - 0.56, 0.58 * s, '#ffffff');
      dot(x + 0.42, y + 0.56, 0.28 * s, rgba('#ffffff', 0.94));
      dot(x + 0.44, y - 0.36, 0.14 * s, rgba('#ffffff', 0.72));
    } else if (eyeStyle === 'cool') {
      oval(x - 0.42, y - 0.42, 0.42 * s, 0.28 * s, '#ffffff', null, 0, -0.2);
      dot(x + 0.38, y + 0.42, 0.2 * s, rgba('#ffffff', 0.88));
    } else {
      // gentle
      dot(x - 0.42, y - 0.5, 0.46 * s, '#ffffff');
      dot(x + 0.38, y + 0.54, 0.26 * s, rgba('#ffffff', 0.92));
      dot(x - 0.1, y + 0.66, 0.14 * s, rgba('#ffffff', 0.65));
    }
  }

  // 6. Đường mi trên thư pháp vuốt dày ở đỉnh, mảnh dần vào khóe & hất cánh nhẹ ở đuôi mắt!
  const innerX = x - o * (rx + 0.05);
  const outerX = x + o * (rx + 0.14);
  const topY = y - ry * (expr === 'effort' ? 0.78 : 0.92);
  const wingX = outerX + o * (L.female ? 0.64 : 0.34);
  const wingY = topY + 0.42 + outerLift + (L.female ? -0.34 : -0.1);

  shape(
    () => (
      M(innerX, y - 0.12),
      Q(x, topY - 0.42, outerX, topY + 0.52 + outerLift),
      Q(wingX, wingY + 0.14, wingX + o * 0.14, wingY - 0.18),
      Q(outerX + o * 0.06, topY + 0.95 + outerLift, x + o * rx * 0.32, topY + 0.24 + outerLift * 0.3),
      Q(x - o * rx * 0.3, topY + 0.06, innerX, y - 0.12)
    ),
    lashCol,
    null,
    0,
  );
  if (L.female) {
    line(() => (M(outerX - o * 0.06, y - 0.2 + outerLift * 0.5), Ln(outerX + o * 0.44, y - 0.48 + outerLift * 0.5)), lashCol, 0.22);
  }

  // 7. Nếp mí đôi siêu mảnh phía trên
  line(
    () => (M(x - o * rx * 0.68, topY - 0.44), Q(x + o * rx * 0.08, topY - 0.88, x + o * rx * 0.82, topY - 0.34 + outerLift * 0.5)),
    rgba(mix(L.skin, PLUM_INK, 0.45), 0.62),
    0.18,
  );

  // 8. Nét mi dưới siêu mảnh tinh tế
  line(
    () => (M(x - o * rx * 0.32, y + ry * 0.98), Q(x + o * rx * 0.22, y + ry * 1.04, x + o * rx * 0.72, y + ry * 0.84)),
    rgba(mix(L.skin, '#6a2f3a', 0.52), 0.56),
    0.18,
  );
}

function eyeSide(
  L: AvatarLook,
  x: number,
  y: number,
  blink: boolean,
  expr: AvatarExpr,
  eyeStyle: EyeStyle,
) {
  const lashCol = '#26142a';
  const s = L.female ? 1.05 : 0.98;
  const rx = 1.02 * s;
  const ry = (eyeStyle === 'cool' ? 1.28 : 1.5) * s;

  if (expr === 'happy') {
    line(() => (M(x - rx * 0.85, y + 0.3), Q(x + 0.1, y - 1.02, x + rx * 0.9, y + 0.24)), lashCol, 0.54);
    return;
  }
  if (blink) {
    line(() => (M(x - rx * 0.85, y + 0.2), Q(x + 0.1, y + 0.88, x + rx * 0.9, y + 0.2)), lashCol, 0.52);
    return;
  }

  const scleraSide = () => {
    M(x - rx, y + 0.12);
    Q(x - rx * 0.1, y - ry, x + rx * 0.95, y - ry * 0.52);
    Q(x + rx * 1.06, y + 0.3, x + rx * 0.45, y + ry * 0.94);
    Q(x - rx * 0.75, y + ry * 0.88, x - rx, y + 0.12);
  };
  c.beginPath();
  scleraSide();
  c.closePath();
  fill(L.glowEyes ? '#1a1224' : '#ffffff');

  clipped(scleraSide, () => {
    c.beginPath();
    c.rect(x - rx - 0.2, y - ry - 0.2, rx * 2 + 0.4, ry * 0.62);
    fill(rgba('#b4c4e2', 0.42));

    const ix = x + 0.2;
    const iy = y + 0.12;
    ell(ix, iy, rx * 0.8, ry * 0.88);
    fill(
      L.glowEyes
        ? L.eyes
        : vg(iy - ry * 0.85, iy + ry * 0.85, [
            [0, mix(shade(L.eyes, -76), '#1c102e', 0.45)],
            [0.5, L.eyes],
            [1, shade(L.eyes, 102)],
          ]),
    );
    if (!L.glowEyes) {
      ell(ix + 0.04, iy + ry * 0.46, rx * 0.5, ry * 0.32);
      fill(rgba(shade(L.eyes, 136), 0.78));
      ell(ix + 0.06, iy + 0.04, rx * 0.4, ry * 0.42);
      fill(mix(L.eyes, '#140b20', 0.86));
    }
  });

  if (!L.glowEyes) {
    sparkle(x - 0.12, y - 0.54, 0.46 * s, '#ffffff');
    dot(x + 0.42, y + 0.52, 0.22 * s, rgba('#ffffff', 0.92));
  }

  // Mi trên góc nghiêng cong thanh thoát
  shape(
    () => (
      M(x - rx - 0.35, y - 0.32),
      Q(x - 0.1, y - ry - 0.38, x + rx + 0.1, y - ry * 0.42),
      Q(x + rx - 0.1, y - ry * 0.1, x - 0.1, y - ry + 0.18),
      Q(x - rx * 0.9, y - 0.05, x - rx - 0.35, y - 0.32)
    ),
    lashCol,
    null,
    0,
  );
  if (L.female) {
    line(() => (M(x - rx - 0.06, y - 0.46), Ln(x - rx - 0.62, y - 0.84)), lashCol, 0.26);
  }
  line(() => (M(x - rx * 0.5, y - ry - 0.52), Q(x + 0.2, y - ry - 0.85, x + rx * 0.85, y - ry * 0.72)), rgba(mix(L.skin, PLUM_INK, 0.45), 0.58), 0.16);
}

// ---------------------------------------------------------------- tóc anime đa tầng 12 kiểu mượt mà (KHÔNG khối mũ bảo hiểm!)

interface HairInk {
  h: string;
  hl: string;
  hd: string;
  line: string;
}
function hairInk(col: string): HairInk {
  return {
    h: col,
    hl: shade(col, 46),
    hd: coolShadow(col, -42),
    line: mix(col, PLUM_INK, 0.56),
  };
}

/** Dải bóng lụa halo nhiều phân đoạn kiểu anime hiện đại */
function drawHairShine(cx0: number, cy0: number, rx: number, ry: number) {
  const segs: [number, number, number][] = [
    [1.14, 1.32, 0.66],
    [1.36, 1.48, 0.48],
    [1.54, 1.72, 0.64],
    [1.76, 1.86, 0.42],
  ];
  for (const [a0, a1, w] of segs) {
    c.beginPath();
    c.ellipse(cx0, cy0, rx, ry, 0, Math.PI * a0, Math.PI * a1);
    ink(rgba('#ffffff', 0.42), w);
  }
}

function hairShape(build: () => void, H: HairInk, y0: number, y1: number, shine = true, shineCx = CX) {
  c.beginPath();
  build();
  c.closePath();
  fill(
    vg(y0, y1, [
      [0, H.hl],
      [0.34, H.h],
      [1, H.hd],
    ]),
  );
  if (shine) {
    c.save();
    c.clip();
    drawHairShine(shineCx, 10.6, 5.5, 3.8);
    c.restore();
    c.beginPath();
    build();
    c.closePath();
  }
  ink(H.line, 0.28);
}

export const FULL_COVER_HATS = new Set([
  'hat_bucket_angler',
  'hat_sunhat_ribbon',
  'hat_straw',
  'hat_nonla',
  'hat_beanie',
  'hat_cap',
  'hat_cat_ears',
  'hat_captain',
  'hat_wizard',
  'hat_knight',
  'hat_tophat',
  'hat_beret_paris',
  'hat_cowboy',
  'hat_bunny_ears',
  'hat_pirate',
  'helm_dark',
  'helm_knight',
  'helm_shadow',
  'helm_royal',
  'helm_dragon',
]);

function drawBraidStrand(x: number, y0: number, H: HairInk, sw: number) {
  for (let i = 0; i < 4; i++) {
    const yy = y0 + i * 2.0;
    const xx = x + (i % 2 === 0 ? -0.32 : 0.32) + sw * i * 0.14;
    oval(xx, yy, 1.18, 1.12, H.h, soft(H.h, yy - 1.1, yy + 1.1, 28, -28), 0.26);
  }
  const ey = y0 + 8.2;
  const ex = x + sw * 0.55;
  shape(() => (M(ex - 0.72, ey - 0.55), Q(ex, ey + 1.95, ex + 0.78, ey - 0.48)), H.h, soft(H.h, ey - 0.5, ey + 1.8), 0.26);
  bow(ex, ey - 0.42, 0.76, '#fb7185');
}

function hairBack(L: AvatarLook, dir: Dir, f: number, sway: number) {
  const s = L.hair.style;
  if (s === 'bald') return;
  const H = hairInk(L.hair.color);
  const D = hairInk(coolShadow(L.hair.color, -14));
  const sw = sway;

  if (dir === 'side') {
    if (s === 'long') {
      hairShape(
        () => (
          M(9.2, 9.6),
          Q(6.2, 19.6, 6.8 - sw * 0.6, 30.8),
          Ln(8.4 - sw * 0.4, 32.8),
          Q(9.8, 30.4, 10.6, 32.2),
          Q(12.2, 30.2, 13.0, 29.0),
          Q(13.2, 22.0, 13.6, 16.5)
        ),
        D,
        9.6,
        32.8,
        false,
      );
    } else if (s === 'hime') {
      hairShape(
        () => (
          M(9.2, 9.6),
          Q(7.0, 20.4, 6.9 - sw * 0.4, 32.6),
          Q(10.0, 33.4, 12.8, 32.2),
          Q(13.2, 23.0, 13.5, 16.4)
        ),
        D,
        9.6,
        33.4,
        false,
      );
    } else if (s === 'wave') {
      hairShape(
        () => (
          M(9.2, 9.8),
          Q(6.8, 15.2, 8.2, 19.8),
          Q(6.2, 24.4, 7.8 - sw * 0.5, 29.8),
          Q(10.6, 30.8, 12.8, 28.6),
          Q(13.4, 22.4, 13.6, 16.4)
        ),
        D,
        9.8,
        30.6,
        false,
      );
    } else if (s === 'wolf') {
      hairShape(
        () => (
          M(9.2, 10.2),
          Q(6.8, 16.6, 7.6, 21.6),
          Ln(5.9 - sw * 0.4, 25.0),
          Ln(8.2, 24.4),
          Ln(7.3 - sw * 0.5, 28.4),
          Q(10.2, 27.6, 12.2, 26.8),
          Ln(13.4, 21.2)
        ),
        D,
        10.2,
        28.4,
        false,
      );
    } else if (s === 'ponytail') {
      const psw = sw * 0.9 + (f === 1 ? 0.5 : 0);
      hairShape(
        () => (
          M(9.8, 8.2),
          Q(4.2 - psw, 9.4, 4.4 - psw, 18.2),
          Q(4.8 - psw, 22.8, 6.8 - psw, 26.2),
          Q(7.2, 21.8, 8.0, 23.6),
          Q(8.6, 18.4, 9.8, 14.8),
          Q(10.6, 12.2, 11.2, 10.6)
        ),
        H,
        8.2,
        26.2,
        false,
      );
      bow(9.8, 9.2, 0.85, '#fb7185');
    } else if (s === 'sidebraid') {
      hairShape(() => (M(9.2, 10.2), Q(7.4, 18.2, 9.4, 22.0), Q(11.8, 22.4, 13.6, 20.6), Ln(13.6, 13.4)), D, 10.2, 22.4, false);
    } else if (s === 'twintails') {
      hairShape(
        () => (
          M(9.8, 9.8),
          Q(5.6 - sw * 0.5, 13.6, 6.2 - sw * 0.6, 20.8),
          Q(6.4 - sw * 0.6, 25.4, 8.6 - sw * 0.5, 29.0),
          Q(8.8, 23.2, 9.8, 19.6),
          Q(10.8, 15.6, 11.6, 12.6)
        ),
        H,
        9.8,
        29.0,
        false,
      );
    } else if (s === 'bob') {
      hairShape(() => (M(8.8, 10.6), Q(7.2, 19.4, 9.4, 22.4), Q(11.8, 23.0, 13.6, 21.4), Ln(13.6, 13.4)), D, 10.6, 23.0, false);
    } else if (s === 'bun') {
      hairShape(() => ell(9.6, 6.4, 2.55, 2.55), H, 3.8, 9.0, false);
    }
    return;
  }

  // ---- Nhìn chính diện (front back-hair layers với đuôi tóc tỉa nhọn thanh thoát)
  if (s === 'long') {
    hairShape(
      () => (
        M(8.2, 11.2),
        Q(6.4, 21.2, 6.8 + sw * 0.5, 31.2),
        Ln(8.4 + sw * 0.4, 33.4),
        Q(10.2, 31.4, 11.8, 33.0),
        Q(CX, 32.0, 18.2, 33.0),
        Q(19.8, 31.4, 21.6 + sw * 0.4, 33.4),
        Ln(23.2 + sw * 0.5, 31.2),
        Q(23.6, 21.2, 21.8, 11.2)
      ),
      D,
      11.2,
      33.5,
      false,
    );
    line(() => (M(10.4, 23.5), Q(9.8, 28.0, 10.2 + sw * 0.25, 31.6)), H.hd, 0.22);
    line(() => (M(19.6, 23.5), Q(20.2, 28.0, 19.8 + sw * 0.25, 31.6)), H.hd, 0.22);
  } else if (s === 'hime') {
    hairShape(
      () => (
        M(8.3, 11.2),
        Q(7.1, 22.0, 7.2 + sw * 0.35, 33.4),
        Q(CX, 34.4, 22.8 + sw * 0.35, 33.4),
        Q(22.9, 22.0, 21.7, 11.2)
      ),
      D,
      11.2,
      34.4,
      false,
    );
    // ánh bóng tầng dưới cho tóc Hime dài suôn thẳng
    line(() => (M(8.4, 28.5), Q(CX, 29.4, 21.6, 28.5)), rgba('#ffffff', 0.25), 0.55);
  } else if (s === 'wave') {
    hairShape(
      () => (
        M(8.4, 11.2),
        Q(6.4, 16.4, 8.0, 21.2),
        Q(5.8, 26.2, 7.8 + sw * 0.5, 30.8),
        Q(10.4, 32.2, 12.6, 30.8),
        Q(CX, 32.2, 17.4, 30.8),
        Q(19.6, 32.2, 22.2 + sw * 0.5, 30.8),
        Q(24.2, 26.2, 22.0, 21.2),
        Q(23.6, 16.4, 21.6, 11.2)
      ),
      D,
      11.2,
      32.2,
      false,
    );
  } else if (s === 'wolf') {
    // Wolf Cut tầng tỉa lông vũ bay nhẹ hai bên vai!
    hairShape(
      () => (
        M(8.4, 11.6),
        Q(7.4, 18.2, 8.4, 22.2),
        Ln(6.2 + sw * 0.3, 25.4),
        Q(8.2, 25.0, 9.2, 24.4),
        Ln(7.8 + sw * 0.45, 28.6),
        Q(10.8, 27.2, 12.4, 28.4),
        Q(CX, 27.0, 17.6, 28.4),
        Q(19.2, 27.2, 22.2 + sw * 0.45, 28.6),
        Ln(20.8, 24.4),
        Q(21.8, 25.0, 23.8 + sw * 0.3, 25.4),
        Ln(21.6, 22.2),
        Q(22.6, 18.2, 21.6, 11.6)
      ),
      D,
      11.6,
      28.8,
      false,
    );
  } else if (s === 'bob') {
    hairShape(
      () => (M(8.2, 12.2), Q(7.2, 21.2, 9.8, 22.8), Q(CX, 23.4, 20.2, 22.8), Q(22.8, 21.2, 21.8, 12.2)),
      D,
      12.2,
      23.4,
      false,
    );
  } else if (s === 'ponytail') {
    hairShape(
      () => (
        M(19.8, 7.6),
        Q(26.4 + sw, 9.2, 25.6 + sw, 18.0),
        Q(25.0 + sw, 23.4, 22.2 + sw, 26.8),
        Q(22.6, 22.4, 21.6, 24.6),
        Q(22.8, 19.6, 21.6, 15.2),
        Q(20.8, 12.0, 18.8, 10.2)
      ),
      H,
      7.6,
      26.8,
      false,
    );
  } else if (s === 'twintails') {
    both(() =>
      hairShape(
        () => (
          M(9.2, 8.6),
          Q(3.2 - sw * 0.8, 11.2, 3.6 - sw * 0.8, 19.6),
          Q(4.0 - sw * 0.8, 26.0, 6.8 - sw * 0.7, 29.8),
          Q(6.4, 24.4, 7.6, 20.0),
          Q(8.8, 16.0, 9.6, 12.0)
        ),
        H,
        8.6,
        29.8,
        false,
      ),
    );
  } else if (s === 'sidebraid') {
    hairShape(() => (M(8.4, 12.2), Q(7.8, 20.4, 10.4, 22.2), Ln(19.6, 22.2), Q(22.2, 20.4, 21.6, 12.2)), D, 12.2, 22.4, false);
  } else if (s === 'short' || s === 'swept' || s === 'spiky') {
    // Đuôi tóc gáy nhẹ hai bên cổ cho tóc ngắn thêm độ dày tự nhiên
    hairShape(
      () => (
        M(9.0, 14.0),
        Q(8.6, 19.4, 10.2, 21.2),
        Ln(11.6, 20.4),
        Ln(18.4, 20.4),
        Ln(19.8, 21.2),
        Q(21.4, 19.4, 21.0, 14.0)
      ),
      D,
      14.0,
      21.4,
      false,
    );
  }
}

function hairFront(L: AvatarLook, dir: Dir, f: number, sway: number) {
  const s = L.hair.style;
  const H = hairInk(L.hair.color);
  const side = dir === 'side';
  const sw = sway;
  const stepLift = f ? 0.28 : 0;
  const hasFullHat = !!(L.hat && FULL_COVER_HATS.has(L.hat)) || !!(L.helm && FULL_COVER_HATS.has(L.helm));

  if (s === 'bald') {
    if (L.skeleton || L.ears) return;
    if (side) hairShape(() => (M(11.0, 13.6), Q(10.3, 16.0, 11.7, 17.6), Q(12.6, 15.4, 12.0, 13.6)), H, 13.6, 17.6, false);
    else both(() => hairShape(() => (M(9.2, 12.2), Q(8.8, 15.0, 9.7, 16.6), Q(10.4, 14.6, 10.2, 12.4)), H, 12.2, 16.6, false));
    return;
  }

  // ---- Góc nghiêng (side)
  if (side) {
    hairShape(
      () => {
        M(20.6, 14.5);
        if (s === 'spiky') {
          Ln(21.4, 10.2);
          Ln(22.8, 8.2);
          Ln(20.6, 7.2);
          Ln(20.4, 4.4);
          Ln(17.8, 5.4);
          Ln(16.2, 2.8);
          Ln(14.3, 5.1);
          Ln(11.4, 3.8);
          Ln(11.4, 6.4);
          Ln(8.2, 6.2);
          Ln(9.2, 8.8);
          Ln(6.4, 10.4);
          Ln(8.2, 12.6);
          Ln(7.0, 15.2);
          Ln(8.8, 17.6);
        } else {
          const topY = s === 'swept' ? 4.4 : 4.9;
          Q(21.2, 6.2, 14.8, topY);
          B(9.2, topY, 7.4, 10.6, s === 'bob' || s === 'wave' || s === 'wolf' ? 8.2 : 8.6, 17.8);
        }
        Q(10.6, 19.2, 12.6, 17.8);
        if (s === 'hime') {
          // Lọn tóc Hime cắt bằng sắc nét bên má!
          Ln(12.8, 21.6);
          Ln(14.9, 21.6);
          Q(15.2, 16.2, 15.2, 13.8);
        } else if (s === 'long' || s === 'wave' || s === 'wolf') {
          Q(12.8, 20.6, 13.8, 23.0 + (s === 'long' ? 1.8 : 0));
          Q(14.8, 20.4, 14.6, 14.2);
        } else {
          Q(13.2, 15.4, 14.4, 13.8);
        }
        // Mái lọn tỉa nhọn kiểu anime
        if (s === 'swept') {
          Q(15.8, 11.2, 18.2, 11.8);
          Q(20.2, 12.6, 20.6, 14.5);
        } else if (s === 'hime') {
          Q(16.8, 13.4, 18.4, 13.7);
          Q(19.6, 13.9, 20.6, 14.5);
        } else if (s === 'spiky') {
          Ln(16.0, 11.8), Ln(16.7, 13.8), Ln(17.9, 11.6), Ln(18.8, 14.2), Ln(19.7, 12.0), Ln(20.6, 14.5);
        } else {
          Q(15.8, 12.2, 16.9, 13.8);
          Q(17.8, 11.6, 18.9, 14.1);
          Q(19.7, 12.4, 20.6, 14.5);
        }
      },
      H,
      4.0,
      23.5,
      true,
      14.8,
    );
    if (s === 'twintails') bow(10.6, 10.6, 0.85, '#fb7185');
    if (s === 'bun') line(() => (M(7.6, 5.0), Ln(11.4, 7.6)), '#f59e0b', 0.42);
    if (s === 'sidebraid') drawBraidStrand(15.0, 20.4, H, sw);
    if (s === 'wave') flower5(14.8, 11.2, 0.56, '#fef08a', '#fb7185');
    if (!hasFullHat && (s === 'short' || s === 'swept' || s === 'wolf' || s === 'ponytail')) {
      line(() => (M(14.4, 4.9), Q(13.2, 2.8, 11.2, 3.6)), H.h, 0.46);
    }
    return;
  }

  // ---- Nhìn chính diện (front): Mái đa tầng + lọn ôm má tỉa nhọn sắc nét!
  if (s === 'bun') {
    hairShape(() => ell(CX, 4.4, 2.75, 2.45), H, 1.9, 7.0, false);
    line(() => (M(16.6, 2.6), Ln(19.4, 1.4)), '#f59e0b', 0.42);
    dot(19.5, 1.4, 0.44, '#fb7185');
  }

  hairShape(
    () => {
      if (s === 'spiky') {
        // Tóc dựng shounen năng động với các lọn nhọn vuốt cong tự nhiên
        M(8.4, 16.8);
        Q(7.4, 13.0, 7.8, 11.0);
        Ln(5.8, 9.6);
        Q(7.4, 8.6, 8.6, 8.4);
        Ln(7.6, 5.4);
        Q(9.8, 6.2, 10.8, 6.4);
        Ln(11.4, 3.0);
        Q(13.0, 4.8, 13.8, 5.1);
        Ln(15.2, 2.0);
        Q(16.2, 4.4, 16.8, 5.0);
        Ln(19.2, 3.2);
        Q(19.2, 5.8, 19.6, 6.4);
        Ln(22.4, 5.6);
        Q(21.6, 8.0, 21.4, 8.6);
        Ln(24.2, 9.8);
        Q(22.4, 11.2, 22.2, 11.8);
        Q(22.5, 14.0, 21.6, 16.8);
        // Mái dựng so le mềm mại
        Q(20.6, 14.6, 20.1, 12.2);
        Ln(18.9, 14.8);
        Ln(17.7, 11.8);
        Ln(16.3, 15.0);
        Ln(15.0, 11.6);
        Ln(13.6, 14.9);
        Ln(12.2, 11.8);
        Ln(10.8, 14.7);
        Ln(9.8, 12.2);
        Q(9.2, 14.6, 8.4, 16.8);
        return;
      }

      if (s === 'hime') {
        // Tóc Hime kinh điển: đỉnh mượt + 2 lọn mai cắt bằng sắc sảo + mái ngang thoáng
        M(8.2, 21.2);
        B(7.4, 11.6, 9.8, 4.8, CX, 4.8);
        B(20.2, 4.8, 22.6, 11.6, 21.8, 21.2);
        Ln(19.9, 21.2);
        Q(20.1, 16.0, 19.7, 12.8);
        // mái ngang hime hơi xẻ thoáng tinh tế
        Ln(18.2, 13.7);
        Ln(17.5, 12.0);
        Ln(16.6, 13.8);
        Ln(15.5, 12.4);
        Ln(14.8, 13.8);
        Ln(13.5, 12.3);
        Ln(12.5, 13.8);
        Ln(11.6, 12.0);
        Ln(10.3, 12.8);
        Q(9.9, 16.0, 10.1, 21.2);
        Ln(8.2, 21.2);
        return;
      }

      if (s === 'bob') {
        // Tóc Bob ngang cằm ôm mặt bồng bềnh + mái thưa tinh tế
        M(8.1, 21.4);
        B(7.0, 11.6, 9.8, 4.8, CX, 4.8);
        B(20.2, 4.8, 23.0, 11.6, 21.9, 21.4);
        Q(20.8, 22.4, 19.6, 21.0);
        Q(20.5, 16.2, 19.7, 12.4);
        Q(18.6, 14.4, 17.4, 14.2);
        Q(16.8, 12.2, 15.8, 11.6);
        Q(15.2, 13.8, 14.1, 14.0);
        Q(13.4, 12.0, 12.6, 11.8);
        Q(11.8, 14.0, 10.3, 12.4);
        Q(9.5, 16.2, 10.4, 21.0);
        Q(9.2, 22.4, 8.1, 21.4);
        return;
      }

      if (s === 'swept') {
        // Tóc vuốt lệch phong trần: mái chéo bay mượt qua trán + mai tỉa nhọn
        M(8.4, 18.2);
        B(7.4, 11.4, 9.8, 4.4, CX, 4.4);
        B(20.2, 4.4, 22.6, 11.4, 21.6, 18.2);
        Q(20.7, 15.6, 20.1, 12.6);
        Q(18.4, 10.8, 16.0, 11.4);
        Q(13.2, 12.6, 11.0, 15.4);
        Q(11.0, 13.0, 10.3, 12.2);
        Q(9.6, 14.6, 8.4, 18.2);
        return;
      }

      // Các kiểu còn lại: short, long, wave, ponytail, sidebraid, twintails, bun, wolf
      const isLongSide = s === 'long' || s === 'wave' || s === 'wolf';
      const sideY = s === 'long' ? 25.4 : s === 'wave' ? 24.0 : s === 'wolf' ? 22.4 : 18.4;
      const topY = s === 'wolf' ? 4.5 : 4.8;
      M(isLongSide ? 7.9 : 8.4, sideY);
      B(7.2, 11.6, 9.8, topY, CX, topY);
      B(20.2, topY, 22.8, 11.6, isLongSide ? 22.1 : 21.6, sideY);

      if (isLongSide) {
        Q(20.9, sideY + 1.0 + sw * 0.25 + stepLift, 20.0, sideY - 1.2);
        Q(20.7, 16.4, 19.8, 12.2);
      } else {
        Q(20.7, 15.2, 19.9, 12.2);
      }

      // Mái đa lọn tỉa nhọn so le mềm mại (5 lọn rõ nét)
      Q(19.0, 14.4, 17.7, 14.5);
      Q(17.2, 12.2, 16.1, 11.5);
      Q(15.4, 14.2, 14.0, 14.3);
      Q(13.4, 12.2, 12.4, 11.6);
      Q(11.6, 14.1, 10.2, 12.2);

      if (isLongSide) {
        Q(9.3, 16.4, 10.0, sideY - 1.2);
        Q(9.1, sideY + 1.0 - sw * 0.25 + stepLift, 7.9, sideY);
      } else {
        Q(9.3, 15.2, 8.4, sideY);
      }
    },
    H,
    4.2,
    s === 'long' || s === 'wave' ? 26.2 : 21.6,
    true,
    CX,
  );

  // Nét tỉa sợi tóc bên trong tinh tế (tạo cảm giác nhiều lọn mềm thay vì mảng phẳng)
  if (s !== 'spiky') {
    line(() => (M(15.6, 5.8), Q(16.1, 8.8, 16.2, 11.3)), rgba(H.hd, 0.72), 0.2);
    line(() => (M(12.8, 6.3), Q(12.3, 9.0, 12.4, 11.4)), rgba(H.hd, 0.72), 0.2);
    line(() => (M(18.0, 6.8), Q(18.9, 9.4, 19.4, 11.8)), rgba(H.hd, 0.55), 0.18);
  }

  // Sợi tóc mai nhọn bay nhẹ (wolf cut) & chỏm ahoge năng động
  if (s === 'wolf') {
    both(() => {
      shape(() => (M(9.2, 17.4), Q(8.0, 19.6, 9.4, 21.6), Q(10.0, 19.6, 9.8, 17.6)), H.h, null, 0.22);
    });
  }
  if (!hasFullHat && ['short', 'swept', 'wolf', 'ponytail', 'bob'].includes(s)) {
    line(() => (M(14.5, 4.9), Q(15.5, 2.7, 17.5, 3.5)), H.h, 0.48);
    line(() => (M(14.5, 4.9), Q(15.5, 2.7, 17.5, 3.5)), H.line, 0.18);
  }
  if (s === 'wave') {
    flower5(18.9, 11.2, 0.68, '#fef08a', '#fb7185');
  }
  if (s === 'sidebraid') {
    drawBraidStrand(19.6, 20.2, H, sw);
  }
  if (s === 'twintails') both(() => bow(9.1, 9.2, 0.84, '#fb7185'));
  if (s === 'ponytail') dot(20.4, 8.6, 0.78, '#fb7185');
}

function hairUp(L: AvatarLook, f: number, sway: number) {
  const s = L.hair.style;
  if (s === 'bald') return;
  const H = hairInk(L.hair.color);
  const sw = sway;

  if (s === 'long') {
    hairShape(
      () => (
        M(8.4, 12.2),
        Q(6.8, 22.0, 7.2 + sw * 0.4, 31.4),
        Ln(8.8 + sw * 0.35, 33.4),
        Q(10.6, 31.4, 12.4, 33.0),
        Q(CX, 32.0, 17.6, 33.0),
        Q(19.4, 31.4, 21.2 + sw * 0.35, 33.4),
        Ln(22.8 + sw * 0.4, 31.4),
        Q(23.2, 22.0, 21.6, 12.2)
      ),
      H,
      12.2,
      33.5,
      false,
    );
  } else if (s === 'hime') {
    hairShape(
      () => (M(8.4, 12.2), Q(7.2, 22.4, 7.3 + sw * 0.3, 33.4), Q(CX, 34.4, 22.7 + sw * 0.3, 33.4), Q(22.8, 22.4, 21.6, 12.2)),
      H,
      12.2,
      34.4,
      false,
    );
    line(() => (M(8.6, 28.4), Q(CX, 29.4, 21.4, 28.4)), rgba('#ffffff', 0.28), 0.56);
  } else if (s === 'wave') {
    hairShape(
      () => (
        M(8.4, 12.2),
        Q(6.6, 17.2, 8.1, 21.6),
        Q(6.2, 26.0, 8.2 + sw * 0.4, 30.8),
        Q(CX, 32.4, 21.8 + sw * 0.4, 30.8),
        Q(23.8, 26.0, 21.9, 21.6),
        Q(23.4, 17.2, 21.6, 12.2)
      ),
      H,
      12.2,
      32.4,
      false,
    );
  } else if (s === 'wolf') {
    hairShape(
      () => (
        M(8.4, 12.2),
        Q(7.4, 18.6, 8.5, 22.6),
        Ln(6.4 + sw * 0.3, 25.8),
        Ln(9.2, 24.8),
        Ln(8.0 + sw * 0.4, 28.8),
        Q(11.4, 27.4, CX, 28.8),
        Q(18.6, 27.4, 22.0 + sw * 0.4, 28.8),
        Ln(20.8, 24.8),
        Ln(23.6 + sw * 0.3, 25.8),
        Ln(21.5, 22.6),
        Q(22.6, 18.6, 21.6, 12.2)
      ),
      H,
      12.2,
      29.0,
      false,
    );
  } else if (s === 'bob') {
    hairShape(() => (M(8.4, 12.4), Q(7.4, 21.4, 10.0, 22.8), Q(CX, 23.4, 20.0, 22.8), Q(22.6, 21.4, 21.6, 12.4)), H, 12.4, 23.4, false);
  } else if (s === 'twintails') {
    both(() =>
      hairShape(
        () => (
          M(9.2, 8.6),
          Q(3.2 - sw * 0.8, 11.2, 3.6 - sw * 0.8, 19.6),
          Q(4.0 - sw * 0.8, 26.0, 6.8 - sw * 0.7, 29.8),
          Q(6.4, 24.4, 7.6, 20.0),
          Q(8.8, 16.0, 9.6, 12.0)
        ),
        H,
        8.6,
        29.8,
        false,
      ),
    );
  }

  hairShape(
    () => {
      if (s === 'spiky') {
        M(8.8, 18.0);
        for (const [x, y] of [
          [7.8, 11.4],
          [5.8, 9.6],
          [8.6, 8.4],
          [7.6, 5.4],
          [10.8, 6.4],
          [11.4, 3.0],
          [13.8, 5.1],
          [15.2, 2.0],
          [16.8, 5.0],
          [19.2, 3.2],
          [19.6, 6.4],
          [22.4, 5.6],
          [21.4, 8.6],
          [24.2, 9.8],
          [22.2, 11.8],
          [21.2, 18.0],
        ])
          Ln(x, y);
        Q(CX, 21.6, 8.8, 18.0);
        return;
      }
      M(8.6, 14.4);
      B(8.4, 7.8, 11.2, 4.8, CX, 4.8);
      B(18.8, 4.8, 21.6, 7.8, 21.4, 14.4);
      Q(21.2, 19.6, 18.4, 21.2);
      Q(CX, 22.2, 11.6, 21.2);
      Q(8.8, 19.6, 8.6, 14.4);
    },
    H,
    4.4,
    22.0,
    true,
    CX,
  );

  line(() => (M(15.6, 8.8), Q(14.1, 8.4, 14.5, 9.9), Q(15.4, 10.8, 16.2, 9.7)), rgba(H.hd, 0.7), 0.25);
  line(() => (M(11.8, 14.2), Q(12.5, 17.6, 12.0, 20.4)), rgba(H.hd, 0.65), 0.22);
  line(() => (M(18.2, 14.2), Q(17.5, 17.6, 18.0, 20.4)), rgba(H.hd, 0.65), 0.22);

  if (s === 'ponytail') {
    hairShape(
      () => (
        M(13.6, 11.2),
        Q(12.4, 18.2, 13.8 + sw, 26.2),
        Q(15.0 + sw, 27.6, 16.2 + sw, 25.8),
        Q(17.6, 18.2, 16.4, 11.2)
      ),
      H,
      11.0,
      27.6,
      false,
    );
    bow(CX, 11.2, 1.05, '#fb7185');
  }
  if (s === 'sidebraid') {
    drawBraidStrand(11.4, 20.4, H, sw);
  }
  if (s === 'bun') {
    hairShape(() => ell(CX, 7.2, 2.7, 2.45), H, 4.7, 9.8, false);
    line(() => (M(12.2, 6.4), Ln(17.8, 7.8)), '#f59e0b', 0.42);
  }
  if (s === 'twintails') both(() => bow(9.1, 9.2, 0.84, '#fb7185'));
  void f;
}

// ---------------------------------------------------------------- mũ nón ôm tự nhiên vào đỉnh tóc (KHÔNG bay lơ lửng!)

function drawHeadwear(L: AvatarLook, dir: Dir) {
  const id = L.hat ?? L.helm;
  if (!id) return;
  if (L.female && TIARA[id]) tiara(TIARA[id], dir);
  else drawHat(id, dir);
}

type TiaraSpec = [metal: string, gem: string, extra: 'none' | 'feather' | 'horns' | 'flower'];
const TIARA: Record<string, TiaraSpec> = {
  helm_band: ['#f59e0b', '#38bdf8', 'flower'],
  helm_knight: ['#cbd5e1', '#38bdf8', 'feather'],
  helm_shadow: ['#7c3aed', '#e879f9', 'horns'],
  helm_royal: ['#f4c430', '#ef4444', 'feather'],
  helm_dragon: ['#f4c430', '#dc2626', 'horns'],
  hat_crown: ['#f4c430', '#e8302a', 'none'],
};

function tiara([metal, gemCol, extra]: TiaraSpec, dir: Dir) {
  const side = dir === 'side';
  const front = dir !== 'up';
  const g = vg(4.2, 10.6, [
    [0, shade(metal, 78)],
    [0.5, metal],
    [1, shade(metal, -46)],
  ]);
  if (extra === 'horns')
    both(() => shape(() => (M(10.6, 8.6), Q(8.4, 7.4, 8.4, 4.6), Q(9.8, 6.2, 11.8, 7.6)), shade(metal, 28), vg(4.6, 8.6, [[0, '#fde68a'], [1, metal]]), 0.24));
  if (extra === 'feather') {
    shape(() => (M(19.6, 8.8), Q(22.6, 6.8, 22.8, 3.8), Q(20.8, 5.0, 19.0, 8.0)), '#f8fafc', vg(3.8, 8.8, [[0, '#ffffff'], [1, '#cbd5e1']]), 0.24);
    line(() => (M(19.4, 8.4), Q(21.4, 6.6, 22.4, 4.2)), '#94a3b8', 0.18);
  }
  line(() => (M(8.5, 10.6), Q(CX, 7.4, 21.5, 10.6)), shade(metal, -38), 0.9);
  line(() => (M(8.5, 10.6), Q(CX, 7.4, 21.5, 10.6)), metal, 0.54);
  if (!front) return;
  const cx = side ? 18.0 : CX;
  shape(() => (M(cx - 2.9, 9.0), Ln(cx - 2.3, 6.7), Ln(cx - 1.1, 7.8), Ln(cx, 4.9), Ln(cx + 1.1, 7.8), Ln(cx + 2.3, 6.7), Ln(cx + 2.9, 9.0), Q(cx, 8.1, cx - 2.9, 9.0)), metal, g, 0.24);
  for (const x of [cx - 2.3, cx, cx + 2.3]) dot(x, x === cx ? 4.9 : 6.7, 0.38, '#fff7d0');
  c.beginPath();
  M(cx, 6.7), Ln(cx + 0.66, 7.5), Ln(cx, 8.3), Ln(cx - 0.66, 7.5), c.closePath();
  fill(vg(6.7, 8.3, [[0, shade(gemCol, 78)], [1, shade(gemCol, -38)]]));
  dot(cx - 0.18, 7.2, 0.15, '#ffffff');
  if (extra === 'flower') {
    for (const x of side ? [14.0] : [10.6, 19.4]) flower5(x, 9.4, 0.72, '#fbcfe8', '#fde047');
  }
}

export function drawHat(id: string, dir: Dir, ctx?: Ctx) {
  const prev = c;
  if (ctx) c = ctx;
  try {
  const side = dir === 'side';
  const up = dir === 'up';
  const front = !up;
  const gx = side ? 18.4 : CX;

  const gem = (x: number, y: number, col: string, r = 0.74) => {
    if (!front) return;
    c.beginPath();
    M(x, y - r), Ln(x + r * 0.85, y), Ln(x, y + r), Ln(x - r * 0.85, y), c.closePath();
    fill(vg(y - r, y + r, [[0, shade(col, 78)], [1, shade(col, -38)]]));
    ink(inkOf(col), 0.2);
    dot(x - r * 0.24, y - r * 0.28, r * 0.24, '#ffffff');
  };
  const metalCap = (col: string, rimCol: string, rimY = 11.2) => {
    shape(() => (M(8.2, rimY), B(8.2, 3.6, 21.8, 3.6, 21.8, rimY), Q(CX, rimY - 1.1, 8.2, rimY)), col, vg(4.2, rimY, [[0, shade(col, 56)], [0.6, col], [1, coolShadow(col, -34)]]));
    line(() => (M(8.4, rimY - 0.2), Q(CX, rimY - 1.3, 21.6, rimY - 0.2)), rimCol, 0.82);
    line(() => (M(10.8, 6.8), Q(12.2, 5.5, 13.8, 5.3)), rgba('#ffffff', 0.68), 0.42);
  };
  const plume = (col: string, h = 4.0) => {
    const g = vg(5.0 - h, 5.2, [[0, shade(col, 38)], [1, shade(col, -28)]]);
    shape(() => (M(14.3, 5.4), Q(13.5, 5.0 - h * 0.6, 15.3, 5.0 - h), Q(18.2, 4.4 - h * 0.4, 17.0, 3.2), Q(16.4, 4.6, 15.7, 5.4)), col, g);
  };
  const wing = (x: number, y: number, col: string, tip: string) => {
    both(() =>
      shape(
        () => (M(x, y), Q(x - 2.8, y - 0.9, x - 3.4, y - 4.2), Q(x - 2.2, y - 3.3, x - 1.5, y - 3.5), Q(x - 1.5, y - 2.4, x - 0.6, y - 2.4), Q(x - 0.8, y - 1.3, x + 0.5, y - 0.9)),
        col,
        vg(y - 4.2, y, [[0, tip], [1, col]]),
      ),
    );
  };
  const horn = (col: string, tip: string, big = false) => {
    const k = big ? 1.2 : 1;
    both(() => shape(() => (M(10.0, 7.8), Q(7.0, 6.6, 6.6, 3.4 - k), Q(8.4, 4.9 - k * 0.4, 11.8, 6.4)), col, vg(1.8, 7.8, [[0, tip], [1, col]])));
  };

  switch (id) {
    case 'hat_bucket_angler': {
      // Mũ Bucket Cần Thủ vành xuôi thời trang ôm gọn đỉnh tóc + móc mồi cá mini!
      shape(
        () => (M(6.0, 11.2), Q(CX, 8.1, 24.0, 11.2), Q(22.8, 12.5, CX, 10.7), Q(7.2, 12.5, 6.0, 11.2)),
        '#8c9868',
        soft('#8c9868', 8.4, 12.4, 24, -28),
      );
      shape(
        () => (M(8.8, 9.6), Ln(9.9, 5.1), Q(CX, 4.3, 20.1, 5.1), Ln(21.2, 9.6), Q(CX, 10.4, 8.8, 9.6)),
        '#9ca876',
        soft('#9ca876', 4.4, 10.2, 26, -24),
      );
      line(() => (M(9.0, 8.6), Q(CX, 9.4, 21.0, 8.6)), '#525d3a', 1.05);
      line(() => (M(7.3, 11.1), Q(CX, 9.7, 22.7, 11.1)), '#6d774c', 0.24);
      if (!up) {
        const lx = side ? 17.0 : 18.6;
        oval(lx, 8.0, 1.25, 0.6, '#fb7185', soft('#fb7185', 7.3, 8.7, 28, -24), 0.2);
        dot(lx - 0.58, 7.9, 0.22, '#fef08a');
        line(() => (M(lx + 1.1, 8.0), Q(lx + 1.85, 7.2, lx + 1.75, 8.5)), '#e2e8f0', 0.26);
      }
      break;
    }
    case 'hat_sunhat_ribbon': {
      // Mũ rơm rộng vành bay bổng + ruy-băng lụa hồng rủ mềm
      oval(CX, 9.4, 11.4, 2.55, '#f2d68d', vg(6.8, 12.0, [[0, '#fdf2be'], [1, '#cfa456']]));
      line(() => (M(5.6, 9.9), Q(CX, 11.4, 24.4, 9.9)), '#c99b49', 0.22);
      shape(
        () => (M(9.6, 9.1), B(9.6, 3.6, 20.4, 3.6, 20.4, 9.1), Q(CX, 10.0, 9.6, 9.1)),
        '#f2d68d',
        vg(3.8, 9.8, [[0, '#fff3c4'], [1, '#dab262']]),
      );
      line(() => (M(9.7, 8.3), Q(CX, 9.2, 20.3, 8.3)), '#f472b6', 1.05);
      const bx = side ? 11.4 : 19.6;
      shape(() => (M(bx, 8.5), Q(bx + 1.3, 10.8, bx + 1.9, 12.8), Ln(bx + 0.85, 12.6), Ln(bx - 0.15, 8.9)), '#f472b6', null, 0.2);
      bow(bx, 8.4, 0.94, '#f9a8d4');
      flower5(bx - 1.3, 8.1, 0.62, '#ffffff', '#facc15');
      break;
    }
    case 'hat_cat_ears': {
      // Mũ len tai mèo bông siêu dễ thương
      const col = '#f48fb1';
      both(() => {
        shape(() => (M(9.0, 7.0), Ln(8.2, 2.8), Ln(12.6, 5.2)), col, soft(col, 2.8, 7.0, 28, -22));
        if (!up) shape(() => (M(9.4, 6.2), Ln(8.9, 3.9), Ln(11.4, 5.3)), '#ffe4ef', null, 0.15);
      });
      shape(() => (M(8.0, 10.9), B(8.0, 3.8, 22.0, 3.8, 22.0, 10.9), Q(CX, 10.1, 8.0, 10.9)), col, soft(col, 4.0, 10.9, 26, -26));
      shape(() => (M(7.8, 9.4), Q(CX, 8.3, 22.2, 9.4), Ln(22.2, 11.4), Q(CX, 10.5, 7.8, 11.4)), '#fff1f5', null, 0.26);
      for (let x = 9.2; x < 21.2; x += 1.35) line(() => (M(x, 9.2), Ln(x, 10.9)), '#fbcfe8', 0.22);
      break;
    }
    case 'hat_captain': {
      shape(
        () => (M(8.6, 8.3), Ln(7.4, 5.0), Q(CX, 3.2, 22.6, 5.0), Ln(21.4, 8.3), Q(CX, 9.2, 8.6, 8.3)),
        '#f8fafc',
        vg(3.4, 8.9, [[0, '#ffffff'], [0.7, '#e2e8f0'], [1, '#cbd5e1']]),
      );
      shape(() => (M(8.6, 7.9), Q(CX, 8.8, 21.4, 7.9), Ln(21.4, 10.0), Q(CX, 10.9, 8.6, 10.0)), '#1e3a5f', null, 0.28);
      line(() => (M(8.8, 9.5), Q(CX, 10.4, 21.2, 9.5)), '#f4c430', 0.6);
      if (side) {
        shape(() => (M(19.0, 9.6), Q(24.0, 9.4, 24.2, 11.1), Q(21.2, 11.6, 19.0, 10.7)), '#141a2b', null);
      } else if (front) {
        oval(CX, 10.6, 6.8, 1.35, '#141a2b', vg(9.3, 12.0, [[0, '#334155'], [1, '#0c101c']]));
      }
      if (front) {
        const ax = side ? 18.4 : CX;
        oval(ax, 7.0, 1.4, 1.25, '#1e3a5f', null, 0.22);
        line(() => (M(ax, 6.2), Ln(ax, 7.8)), '#f4c430', 0.44);
        line(() => (M(ax - 0.65, 6.8), Ln(ax + 0.65, 6.8)), '#f4c430', 0.34);
        line(() => (M(ax - 0.65, 7.55), Q(ax, 8.1, ax + 0.65, 7.55)), '#f4c430', 0.34);
      }
      break;
    }
    case 'hat_straw':
      oval(CX, 9.3, 10.6, 2.35, '#ebd07c', vg(7.0, 11.6, [[0, '#fae6a2'], [1, '#c89e4c']]));
      shape(() => (M(9.8, 9.3), B(9.8, 3.6, 20.2, 3.6, 20.2, 9.3), Q(CX, 10.0, 9.8, 9.3)), '#ebd07c', vg(4.0, 9.6, [[0, '#fae6a2'], [1, '#d8b060']]));
      line(() => (M(9.9, 8.3), Q(CX, 9.1, 20.1, 8.3)), '#dc3545', 0.96);
      for (const x of [11.6, 13.8, 16.2, 18.4]) line(() => (M(x, 5.1), Ln(x - 0.18, 7.8)), '#c8a050', 0.18);
      break;
    case 'hat_nonla':
      shape(() => (M(CX, 1.9), Ln(25.6, 9.8), Q(CX, 12.0, 4.4, 9.8)), '#f4e6b8', vg(1.9, 11.2, [[0, '#fff7dc'], [1, '#d8c588']]));
      for (const t of [0.34, 0.62, 0.85]) line(() => (M(CX - 10.6 * t, 1.9 + 7.9 * t), Q(CX, 1.9 + 10.1 * t, CX + 10.6 * t, 1.9 + 7.9 * t)), '#c4aa68', 0.2);
      if (front) line(() => (M(8.8, 10.7), Q(CX, 22.8, 21.2, 10.7)), '#e11d48', 0.24);
      break;
    case 'hat_wizard':
      oval(CX, 9.0, 9.6, 2.0, '#6b3ca4', vg(7.0, 11.0, [[0, '#8a5ac0'], [1, '#4a2478']]));
      shape(() => (M(10.0, 8.8), Q(11.6, 4.8, 14.4, 2.8), Q(17.6, 0.8, 21.2, 2.3), Q(17.8, 2.9, 18.0, 4.8), Q(19.0, 6.8, 20.0, 8.8), Q(CX, 9.7, 10.0, 8.8)), '#6b3ca4', vg(1.2, 9.2, [[0, '#9a6ad0'], [1, '#5a2e8a']]));
      line(() => (M(10.2, 7.8), Q(CX, 9.0, 19.8, 7.8)), '#f4c430', 0.88);
      if (front) sparkle(gx - 0.35, 5.5, 1.15, '#fde047');
      dot(21.2, 2.3, 0.52, '#fde047');
      break;
    case 'hat_knight':
    case 'helm_dark': {
      const m = id === 'hat_knight' ? '#a9b0ba' : '#2a2a38';
      const g = c.createRadialGradient(12.8, 8.8, 0.5, CX, 13.0, 8.4);
      g.addColorStop(0, shade(m, 76));
      g.addColorStop(0.5, m);
      g.addColorStop(1, shade(m, -44));
      oval(CX, 13.0, 7.6, 7.8, m, g);
      if (front) {
        c.beginPath();
        if (side) rr(16.0, 13.8, 6.4, 2.2, 0.75);
        else rr(8.6, 13.8, 12.8, 2.2, 0.75);
        fill('#14141c');
        if (id === 'helm_dark') for (const x of side ? [19.4] : [12.2, 17.8]) dot(x, 14.9, 0.52, '#c060ff');
        line(() => (side ? (M(19.8, 16.4), Ln(19.8, 20.0)) : (M(CX, 16.4), Ln(CX, 20.6))), shade(m, -38), 0.36);
      }
      line(() => (M(10.2, 8.4), Q(11.8, 6.4, 14.0, 5.8)), rgba('#ffffff', 0.58), 0.45);
      plume(id === 'hat_knight' ? '#c8402f' : '#8a3ad8', 4.0);
      break;
    }
    case 'hat_beanie':
      shape(() => (M(8.0, 11.2), B(8.0, 3.6, 22.0, 3.6, 22.0, 11.2), Q(CX, 10.4, 8.0, 11.2)), '#d63636', vg(4.2, 11.0, [[0, '#ef5a5a'], [1, '#a8201a']]));
      shape(() => (M(7.9, 9.6), Q(CX, 8.5, 22.1, 9.6), Ln(22.1, 11.7), Q(CX, 10.7, 7.9, 11.7)), '#8f1d1d', null);
      for (let x = 9.2; x < 21.4; x += 1.35) line(() => (M(x, 9.4), Ln(x, 11.1)), '#6a1010', 0.2);
      oval(CX, 3.8, 1.9, 1.8, '#f8fafc', vg(2.0, 5.6, [[0, '#ffffff'], [1, '#d8d8d0']]));
      break;
    case 'hat_cap':
      if (up) shape(() => rr(12.8, 10.0, 4.4, 1.15, 0.48), '#1e40af', null);
      shape(() => (M(8.2, 10.6), B(8.2, 4.0, 21.8, 4.0, 21.8, 10.6), Q(CX, 9.8, 8.2, 10.6)), '#2563eb', vg(4.4, 10.6, [[0, '#60a5fa'], [1, '#1d4ed8']]));
      if (side) shape(() => (M(19.4, 9.8), Q(24.6, 9.4, 24.8, 11.1), Q(22.0, 11.7, 19.4, 10.9)), '#1e3a8a', null);
      else if (front) oval(CX, 10.7, 6.8, 1.4, '#1e3a8a', null);
      if (front) {
        c.beginPath();
        if (side) rr(16.8, 6.4, 2.3, 2.3, 0.55);
        else rr(13.7, 6.2, 2.6, 2.4, 0.55);
        fill('#ffffff');
        dot(side ? 17.95 : CX, side ? 7.55 : 7.4, 0.56, '#ef4444');
      }
      dot(CX, 4.6, 0.46, '#1e3a8a');
      break;
    case 'hat_bow': {
      const bx = side ? 16.4 : 19.0;
      shape(() => (M(bx, 6.2), Q(bx - 2.8, 3.0, bx - 3.2, 6.0), Q(bx - 2.8, 8.8, bx, 6.2)), '#f484b6', vg(3.2, 8.8, [[0, '#ffb4d8'], [1, '#d8609a']]));
      shape(() => (M(bx, 6.2), Q(bx + 2.8, 3.0, bx + 3.2, 6.0), Q(bx + 2.8, 8.8, bx, 6.2)), '#f484b6', vg(3.2, 8.8, [[0, '#ffb4d8'], [1, '#d8609a']]));
      oval(bx, 6.2, 0.92, 1.0, '#c8407a');
      dot(bx - 1.8, 5.1, 0.38, '#ffd0e4');
      break;
    }
    case 'hat_tophat':
      oval(CX, 8.2, 7.8, 1.65, '#22222c', vg(6.5, 9.8, [[0, '#3a3a4a'], [1, '#14141c']]));
      shape(() => rr(10.6, 1.0, 8.8, 7.2, 0.78), '#22222c', vg(1.0, 8.2, [[0, '#3a3a4a'], [0.5, '#22222c'], [1, '#1a1a22']]));
      c.beginPath(), rr(10.6, 5.8, 8.8, 1.45, 0.2), fill('#dc2626');
      oval(CX, 1.1, 4.4, 0.84, '#2e2e3c');
      line(() => (M(11.6, 2.2), Ln(11.6, 5.4)), rgba('#ffffff', 0.34), 0.45);
      if (front) sparkle(side ? 18.0 : 17.2, 6.5, 0.85, '#fde047');
      break;
    case 'hat_crown': {
      const g = vg(2.2, 9.0, [[0, '#fff2a0'], [0.5, '#f4c430'], [1, '#b8860b']]);
      shape(() => (M(9.6, 9.0), Ln(9.0, 4.1), Ln(11.8, 6.4), Ln(CX, 2.4), Ln(18.2, 6.4), Ln(21.0, 4.1), Ln(20.4, 9.0), Q(CX, 9.9, 9.6, 9.0)), '#f4c430', g);
      for (const [x, y] of [[9.0, 3.9], [CX, 2.2], [21.0, 3.9]]) dot(x, y, 0.58, '#fff2a0');
      line(() => (M(9.7, 8.0), Q(CX, 8.9, 20.3, 8.0)), '#b8860b', 0.32);
      gem(gx, 6.9, '#e8302a', 0.88);
      if (!side) gem(11.8, 7.6, '#0ea5e9', 0.56), gem(18.2, 7.6, '#0ea5e9', 0.56);
      break;
    }
    case 'helm_band':
      line(() => (M(8.4, 11.4), Q(CX, 8.8, 21.6, 11.4)), '#f59e0b', 0.92);
      gem(gx, 9.7, '#38bdf8', 0.88);
      break;
    case 'helm_wolf':
      both(() => {
        shape(() => (M(9.0, 8.6), Ln(8.6, 3.2), Ln(12.6, 5.8)), '#92400e', vg(3.2, 8.6, [[0, '#b45a1e'], [1, '#78350f']]));
        shape(() => (M(9.6, 7.4), Ln(9.4, 4.7), Ln(11.4, 6.0)), '#f0a0a0', null, 0.14);
      });
      line(() => (M(8.4, 11.4), Q(CX, 8.8, 21.6, 11.4)), '#78350f', 1.1);
      gem(gx, 9.7, '#fbbf24', 0.84);
      break;
    case 'helm_knight':
      metalCap('#94a3b8', '#cbd5e1');
      if (front && !side) shape(() => rr(14.4, 10.0, 1.2, 3.8, 0.38), '#94a3b8', null, 0.24);
      plume('#3b82f6', 3.9);
      gem(gx, 8.5, '#38bdf8', 0.66);
      break;
    case 'helm_shadow':
      horn('#a855f7', '#e879f9');
      metalCap('#1e1b4b', '#a855f7');
      gem(gx, 8.5, '#e879f9', 0.78);
      break;
    case 'helm_royal':
      metalCap('#cbd5e1', '#fbbf24');
      plume('#dc2626', 4.6);
      gem(gx, 8.5, '#ef4444', 0.78);
      break;
    case 'helm_mithril':
      wing(8.8, 10.0, '#e0f2fe', '#ffffff');
      line(() => (M(8.4, 11.4), Q(CX, 8.8, 21.6, 11.4)), '#38bdf8', 1.0);
      gem(gx, 9.5, '#67e8f9', 0.92);
      break;
    case 'helm_valkyrie':
      wing(9.0, 10.2, '#f8fafc', '#fef08a');
      line(() => (M(8.4, 11.4), Q(CX, 8.8, 21.6, 11.4)), '#fbbf24', 1.0);
      gem(gx, 9.5, '#38bdf8', 0.92);
      break;
    case 'helm_dragon':
      horn('#f59e0b', '#fef08a', true);
      metalCap('#991b1b', '#fbbf24');
      gem(gx, 8.5, '#fde047', 0.84);
      break;
    case 'helm_celestial':
      c.save();
      c.shadowColor = '#fde047';
      c.shadowBlur = 1.2;
      c.beginPath();
      c.ellipse(CX, 3.0, 4.4, 1.05, 0, 0, Math.PI * 2);
      ink('#fde047', 0.68);
      c.restore();
      wing(8.8, 10.0, '#e0f2fe', '#ffffff');
      line(() => (M(8.4, 11.4), Q(CX, 8.8, 21.6, 11.4)), '#fde047', 1.0);
      gem(gx, 9.5, '#67e8f9', 0.92);
      break;
    case 'hat_beret_paris': {
      // Mũ Beret Pháp thanh lịch màu hồng dâu pastel nghiêng duyên dáng + trâm sao vàng
      const berry = '#d9587a';
      const darkBerry = '#9c2d4d';
      // Đai mũ ôm sát chân tóc
      shape(() => (M(8.4, 9.8), Q(CX, 8.6, 21.4, 10.2), Ln(21.1, 11.1), Q(CX, 9.6, 8.7, 10.7)), darkBerry, null, 0.24);
      // Thân mũ beret bồng mềm nghiêng nhẹ sang phải (hoặc nghiêng ra sau khi nhìn nghiêng)
      const tilt = side ? -1.4 : 1.15;
      shape(
        () => (
          M(7.6, 9.8),
          B(6.6, 5.2, 11.4 + tilt, 3.0, CX + tilt, 3.3),
          B(20.8 + tilt, 3.6, 24.0 + tilt * 0.4, 6.2, 22.0, 10.2),
          Q(CX, 9.0, 7.6, 9.8)
        ),
        berry,
        vg(3.2, 10.4, [
          [0, '#f48aa8'],
          [0.52, berry],
          [1, darkBerry],
        ]),
      );
      // Nếp gấp vải mềm & cuống nhỏ trên đỉnh beret
      line(() => (M(10.0, 7.4), Q(CX + tilt * 0.5, 5.8, 20.6, 7.9)), rgba('#ffffff', 0.34), 0.32);
      line(() => (M(CX + tilt * 0.85, 3.3), Q(CX + tilt * 1.15, 2.0, CX + tilt * 1.45, 2.2)), darkBerry, 0.65);
      if (front) {
        const bx = side ? 17.8 : 11.5;
        dot(bx, 7.6, 0.52, '#f4c430');
        sparkle(bx, 7.6, 0.72, '#fef08a');
      }
      break;
    }
    case 'hat_cowboy': {
      // Mũ Cao Bồi Thảo Nguyên da lộn vàng nâu vành cong hai bên + đai da khóa đồng
      const suede = '#c98a4b';
      const band = '#4a2511';
      // Vành mũ cong vểnh cao hai đầu đặc trưng miền Tây
      shape(
        () => (
          M(3.8, 8.3),
          Q(6.2, 11.4, CX, 10.7),
          Q(23.8, 11.4, 26.2, 8.3),
          Q(23.4, 9.8, 20.4, 9.2),
          Q(CX, 9.9, 9.6, 9.2),
          Q(6.6, 9.8, 3.8, 8.3)
        ),
        suede,
        vg(8.0, 11.4, [
          [0, '#e5b072'],
          [0.55, suede],
          [1, '#8c5522'],
        ]),
      );
      // Chóp mũ lõm đỉnh cowboy cổ điển
      shape(
        () => (
          M(9.2, 9.2),
          Ln(10.4, 4.4),
          Q(12.2, 3.6, CX, 4.8),
          Q(17.8, 3.6, 19.6, 4.4),
          Ln(20.8, 9.2),
          Q(CX, 10.1, 9.2, 9.2)
        ),
        suede,
        vg(3.8, 9.8, [
          [0, '#ecc088'],
          [0.5, suede],
          [1, '#965d28'],
        ]),
      );
      // Dây đai da sẫm & khóa vàng vuông
      line(() => (M(9.4, 8.4), Q(CX, 9.3, 20.6, 8.4)), band, 1.08);
      if (front) {
        const bx = side ? 18.2 : CX;
        shape(() => rr(bx - 0.95, 7.85, 1.9, 1.35, 0.25), '#f4c430', soft('#f4c430', 7.8, 9.2, 36, -24), 0.22);
        dot(bx, 8.52, 0.3, band);
      }
      break;
    }
    case 'hat_bunny_ears': {
      // Mũ Tai Thỏ Bông Mềm trắng hồng siêu cưng với 1 tai dựng + 1 tai cụp thắt nơ!
      const fluff = '#fff9fb';
      const innerPink = '#f9a8d4';
      const cuff = '#fbcfe8';
      // Tai trái dựng cao thon mềm
      shape(
        () => (M(10.0, 6.6), B(8.2, 2.2, 9.8, 0.4, 11.4, 0.8), B(12.9, 1.2, 13.4, 3.6, 12.6, 6.2)),
        fluff,
        soft(fluff, 0.6, 6.6, 6, -20),
        0.28,
      );
      if (!up) {
        shape(() => (M(10.5, 5.8), B(9.6, 2.9, 10.4, 1.6, 11.2, 1.8), B(12.0, 2.1, 12.3, 3.6, 11.8, 5.6)), innerPink, null, 0.14);
      }
      // Tai phải hơi gập đáng yêu
      shape(
        () => (
          M(17.4, 6.2),
          B(17.4, 2.4, 19.4, 0.8, 21.2, 2.0),
          B(22.6, 3.0, 23.0, 5.2, 21.2, 6.0),
          Q(19.8, 5.0, 19.2, 6.6)
        ),
        fluff,
        soft(fluff, 1.2, 6.6, 6, -20),
        0.28,
      );
      if (!up) {
        shape(() => (M(18.2, 5.4), Q(19.4, 2.4, 20.9, 3.2), Q(21.4, 4.4, 20.2, 5.0)), innerPink, null, 0.14);
      }
      // Chỏm mũ len trắng bồng
      shape(() => (M(8.0, 10.9), B(8.0, 3.8, 22.0, 3.8, 22.0, 10.9), Q(CX, 10.1, 8.0, 10.9)), fluff, soft(fluff, 4.0, 10.9, 6, -20));
      // Viền gập hồng phấn có gân len
      shape(() => (M(7.8, 9.4), Q(CX, 8.3, 22.2, 9.4), Ln(22.2, 11.5), Q(CX, 10.5, 7.8, 11.5)), cuff, soft(cuff, 8.3, 11.5, 16, -20), 0.26);
      for (let x = 9.2; x < 21.2; x += 1.35) line(() => (M(x, 9.2), Ln(x, 10.9)), '#f472b6', 0.2);
      if (front) bow(side ? 17.6 : 18.2, 6.4, 0.82, '#f472b6');
      break;
    }
    case 'hat_lotus_band': {
      // Băng đô Hoa Sen Ngọc bích dịu dàng kèm đóa sen nở & lá sen xanh
      const jade = '#10b981';
      line(() => (M(8.4, 10.8), Q(CX, 7.0, 21.6, 10.8)), '#047857', 0.96);
      line(() => (M(8.4, 10.8), Q(CX, 7.0, 21.6, 10.8)), '#fde68a', 0.42);
      const lx = side ? 17.8 : 18.4;
      const ly = side ? 7.9 : 7.5;
      // 2 chiếc lá sen xanh ngọc đỡ hai bên
      oval(lx - 1.9, ly + 0.55, 1.35, 0.62, jade, soft(jade, ly, ly + 1.2), 0.22, -0.35);
      oval(lx + 1.7, ly + 0.65, 1.25, 0.58, '#34d399', soft('#34d399', ly, ly + 1.2), 0.22, 0.35);
      // Cánh hoa sen ngoài hồng tươi + cánh trong hồng phấn + nhụy vàng
      for (const [dx, dy, rot] of [
        [-1.35, 0.1, -0.55],
        [1.35, 0.1, 0.55],
        [-0.75, -0.55, -0.25],
        [0.75, -0.55, 0.25],
      ]) {
        oval(lx + dx, ly + dy, 0.72, 1.45, '#f472b6', soft('#f472b6', ly - 1.8, ly + 1.2, 24, -22), 0.2, rot);
      }
      oval(lx, ly - 0.75, 0.84, 1.65, '#ffe4ef', vg(ly - 2.4, ly + 0.8, [[0, '#ffffff'], [0.6, '#fbcfe8'], [1, '#f472b6']]), 0.22);
      dot(lx, ly + 0.15, 0.48, '#facc15');
      dot(lx - 0.15, ly, 0.16, '#ffffff');
      break;
    }
    case 'hat_pirate': {
      // Mũ Thuyền Trưởng Hải Tặc ba góc đen nhung viền vàng ròng + lông vũ đỏ thẫm rực lửa
      const blk = '#1f1c29';
      const gold = '#f4c430';
      // Lông vũ đỏ thẫm uốn cong phía sau phải
      shape(
        () => (M(18.0, 5.2), Q(22.8, 1.4, 24.4, 4.4), Q(22.2, 4.4, 21.4, 6.2), Q(20.0, 5.2, 18.6, 6.2)),
        '#e11d48',
        vg(1.4, 6.2, [
          [0, '#fb7185'],
          [0.55, '#e11d48'],
          [1, '#881337'],
        ]),
        0.24,
      );
      // Vành mũ tricorne rộng uy dũng uốn cánh cung 3 góc
      shape(
        () => (
          M(4.8, 9.6),
          Q(6.2, 4.6, 10.6, 5.4),
          Q(CX, 2.0, 19.4, 5.4),
          Q(23.8, 4.6, 25.2, 9.6),
          Q(21.2, 11.2, CX, 9.8),
          Q(8.8, 11.2, 4.8, 9.6)
        ),
        blk,
        vg(2.2, 10.8, [
          [0, '#3a354d'],
          [0.55, blk],
          [1, '#0f0d16'],
        ]),
      );
      // Viền vàng baroque dọc sống cánh mũ
      line(() => (M(5.3, 9.3), Q(6.6, 5.0, 10.8, 5.6), Q(CX, 2.4, 19.2, 5.6), Q(23.4, 5.0, 24.7, 9.3)), gold, 0.58);
      if (front) {
        // Huy hiệu đầu lâu / mỏ neo hải tặc vàng ròng
        const px = side ? 18.4 : CX;
        line(() => (M(px - 1.5, 6.1), Ln(px + 1.5, 7.9)), '#fef08a', 0.38);
        line(() => (M(px + 1.5, 6.1), Ln(px - 1.5, 7.9)), '#fef08a', 0.38);
        oval(px, 6.8, 1.08, 0.92, '#fffdf8', null, 0.22);
        dot(px - 0.36, 6.72, 0.22, blk);
        dot(px + 0.36, 6.72, 0.22, blk);
      }
      break;
    }
    case 'hat_coral_tiara': {
      // Vương Miện San Hô Ngọc Trai: nhánh san hô hồng rực đan khung vàng & ngọc trai biển sâu
      const coral = '#fb7185';
      const gold = '#f4c430';
      // Đai vương miện vàng ôm đỉnh tóc
      line(() => (M(8.5, 10.4), Q(CX, 7.5, 21.5, 10.4)), '#b45309', 0.94);
      line(() => (M(8.5, 10.4), Q(CX, 7.5, 21.5, 10.4)), gold, 0.56);
      // Nhánh san hô vươn cao thành vương miện đại dương
      const cx0 = side ? 17.8 : CX;
      const drawBranch = (bx: number, by: number, dirS: -1 | 1) => {
        line(() => (M(bx, by), Q(bx + dirS * 1.4, by - 2.2, bx + dirS * 2.2, by - 3.6)), coral, 0.72);
        line(() => (M(bx + dirS * 0.9, by - 1.6), Ln(bx + dirS * 2.6, by - 2.0)), '#f43f5e', 0.52);
        line(() => (M(bx + dirS * 1.5, by - 2.4), Ln(bx + dirS * 0.8, by - 3.8)), '#fda4af', 0.44);
        dot(bx + dirS * 2.2, by - 3.6, 0.34, '#fffdf8');
      };
      drawBranch(cx0 - 1.8, 8.6, -1);
      drawBranch(cx0 + 1.8, 8.6, 1);
      // Tháp đỉnh san hô & ngọc lam đại dương ở tâm
      shape(
        () => (M(cx0 - 1.6, 8.4), Q(cx0 - 1.0, 5.4, cx0, 3.8), Q(cx0 + 1.0, 5.4, cx0 + 1.6, 8.4)),
        coral,
        vg(3.8, 8.4, [
          [0, '#fda4af'],
          [0.5, coral],
          [1, '#e11d48'],
        ]),
        0.24,
      );
      if (front) {
        gem(cx0, 6.7, '#22d3ee', 0.95);
        for (const dx of [-3.2, -1.6, 1.6, 3.2]) {
          oval(cx0 + dx, 8.6 + Math.abs(dx) * 0.14, 0.46, 0.46, '#fffdf8', soft('#fffdf8', 8.0, 9.4, 4, -22), 0.18);
        }
        sparkle(cx0, 3.7, 0.65, '#ffffff');
      }
      break;
    }
    case 'hat_aurora_halo': {
      // Vòng Hào Quang Cực Quang (MYTHIC): vòng tinh tú kép phát sáng + 5 tinh thể cực quang lơ lửng
      c.save();
      c.shadowColor = '#38bdf8';
      c.shadowBlur = 1.9;
      // Vòng hào quang chính chuyển sắc cực quang lơ lửng phía trên đỉnh đầu
      const hg = c.createLinearGradient(8.4, 2.0, 21.6, 5.4);
      hg.addColorStop(0, '#00f5d4');
      hg.addColorStop(0.35, '#38bdf8');
      hg.addColorStop(0.7, '#c084fc');
      hg.addColorStop(1, '#f472b6');
      c.beginPath();
      c.ellipse(CX, 3.9, 6.3, 1.45, 0, 0, Math.PI * 2);
      ink(hg, 0.78);
      c.beginPath();
      c.ellipse(CX, 3.9, 5.1, 1.05, 0, 0, Math.PI * 2);
      ink(rgba('#fef08a', 0.9), 0.34);
      // 5 tinh thể pha lê cực quang sắp thành vòng vương miện nổi
      const shards: [number, number, number, string][] = [
        [9.8, 5.0, 0.9, '#00f5d4'],
        [12.2, 3.4, 1.05, '#38bdf8'],
        [CX, 2.2, 1.45, '#ffffff'],
        [17.8, 3.4, 1.05, '#c084fc'],
        [20.2, 5.0, 0.9, '#f472b6'],
      ];
      for (const [sx, sy, sr, scol] of shards) {
        shape(
          () => (M(sx, sy - sr), Ln(sx + sr * 0.56, sy), Ln(sx, sy + sr * 0.82), Ln(sx - sr * 0.56, sy)),
          scol,
          vg(sy - sr, sy + sr, [
            [0, '#ffffff'],
            [0.45, scol],
            [1, '#312e81'],
          ]),
          0.18,
        );
      }
      // Ngôi sao hào quang trung tâm & đốm sáng
      sparkle(CX, 2.2, 1.1, '#fef08a');
      sparkle(9.0, 3.1, 0.56, '#67e8f9');
      sparkle(21.0, 3.1, 0.56, '#f472b6');
      c.restore();
      break;
    }
    case 'hat_sunset_halo': {
      // Vòng Hào Quang Ảo Ảnh Hoàng Hôn: đĩa hào quang vàng-san hô lơ lửng kèm 7 tia mặt trời & ngọc hoàng hôn!
      c.save();
      c.shadowColor = '#fb923c';
      c.shadowBlur = 1.9;
      for (let i = -3; i <= 3; i++) {
        const ang = -Math.PI / 2 + i * 0.34;
        const r0 = 2.6;
        const r1 = i === 0 ? 5.6 : Math.abs(i) % 2 === 1 ? 4.3 : 4.9;
        const bx = CX + Math.cos(ang) * r0;
        const by = 5.4 + Math.sin(ang) * r0 * 0.65;
        const tx = CX + Math.cos(ang) * r1 * 1.4;
        const ty = 5.2 + Math.sin(ang) * r1 * 0.82;
        const px = -Math.sin(ang) * 0.52;
        const py = Math.cos(ang) * 0.32;
        shape(
          () => (M(bx - px, by - py), Ln(tx, ty), Ln(bx + px, by + py)),
          '#fbbf24',
          vg(ty, by, [[0, '#fef9c3'], [0.55, '#fb923c'], [1, '#e11d48']]),
          0.16,
        );
      }
      const sg = c.createLinearGradient(8.0, 3.0, 22.0, 6.4);
      sg.addColorStop(0, '#fde047');
      sg.addColorStop(0.45, '#fb923c');
      sg.addColorStop(0.8, '#fb7185');
      sg.addColorStop(1, '#fde047');
      c.beginPath();
      c.ellipse(CX, 4.9, 6.6, 1.55, 0, 0, Math.PI * 2);
      ink(sg, 0.84);
      c.beginPath();
      c.ellipse(CX, 4.9, 5.3, 1.05, 0, 0, Math.PI * 2);
      ink(rgba('#fffbeb', 0.92), 0.34);
      oval(CX, 3.3, 1.25, 1.25, '#fb7185', vg(2.0, 4.6, [[0, '#ffffff'], [0.45, '#fde047'], [1, '#e11d48']]), 0.22);
      sparkle(CX, 3.3, 0.95, '#ffffff');
      dot(10.0, 5.3, 0.52, '#fef08a');
      dot(20.0, 5.3, 0.52, '#fef08a');
      c.restore();
      break;
    }
    case 'hat_starfall_tiara': {
      // Vương Miện Sao Băng Tinh Vân: cung bạc-tím lưỡi liềm ôm tóc, sao Bắc Đẩu pha lê & sao băng!
      c.save();
      c.shadowColor = '#a855f7';
      c.shadowBlur = 1.6;
      const bandGrad = c.createLinearGradient(8.4, 7.6, 21.6, 10.6);
      bandGrad.addColorStop(0, '#67e8f9');
      bandGrad.addColorStop(0.5, '#e0f2fe');
      bandGrad.addColorStop(1, '#e879f9');
      line(() => (M(8.4, 10.5), Q(CX, 7.2, 21.6, 10.5)), '#312e81', 1.02);
      c.save();
      c.beginPath();
      M(8.4, 10.5);
      Q(CX, 7.2, 21.6, 10.5);
      c.strokeStyle = bandGrad;
      c.lineWidth = 0.56;
      c.lineCap = 'round';
      c.stroke();
      c.restore();
      const tx = side ? 17.8 : CX;
      for (const s of [-1, 1]) {
        shape(
          () => (M(tx + s * 1.4, 8.6), Q(tx + s * 4.4, 7.0, tx + s * 5.2, 4.4), Q(tx + s * 3.0, 5.8, tx + s * 2.2, 8.4)),
          '#6366f1',
          vg(4.4, 8.6, [[0, '#67e8f9'], [0.5, '#6366f1'], [1, '#1e1b4b']]),
          0.2,
        );
        sparkle(tx + s * 4.8, 4.3, 0.65, s === -1 ? '#67e8f9' : '#f0abfc');
      }
      shape(
        () => (M(tx - 1.9, 6.2), Q(tx, 9.2, tx + 1.9, 6.2), Q(tx, 7.8, tx - 1.9, 6.2)),
        '#fde047',
        soft('#fde047', 6.2, 8.6, 36, -22),
        0.18,
      );
      shape(
        () => (M(tx, 2.2), Ln(tx + 0.95, 5.0), Ln(tx, 7.2), Ln(tx - 0.95, 5.0)),
        '#67e8f9',
        vg(2.2, 7.2, [[0, '#ffffff'], [0.45, '#67e8f9'], [1, '#a855f7']]),
        0.2,
      );
      sparkle(tx, 4.7, 1.45, '#ffffff');
      c.restore();
      break;
    }
    case 'hat_master_beret': {
      // Mũ Nồi Đại Sư Cần Thủ: nhung xanh cổ vịt viền tết chỉ vàng + huy hiệu cá vàng + lông chim vàng trắng!
      const teal = '#0f4c5c';
      const darkTeal = '#082f3a';
      const gold = '#f4c430';
      const tilt = side ? -1.3 : 1.1;
      shape(
        () => (M(10.8, 6.2), Q(7.2, 3.0, 6.4, 1.6), Q(8.8, 1.8, 12.2, 5.2)),
        '#fffdf7',
        vg(1.6, 6.2, [[0, '#fef08a'], [0.5, '#ffffff'], [1, '#cbd5e1']]),
        0.22,
      );
      shape(() => (M(8.2, 9.8), Q(CX, 8.5, 21.8, 10.1), Ln(21.4, 11.2), Q(CX, 9.7, 8.6, 10.9)), darkTeal, null, 0.24);
      line(() => (M(8.5, 10.35), Q(CX, 9.15, 21.5, 10.65)), gold, 0.45);
      shape(
        () => (
          M(7.4, 9.8),
          B(6.6, 5.0, 11.2 + tilt, 2.9, CX + tilt, 3.2),
          B(21.0 + tilt, 3.5, 24.4 + tilt * 0.3, 6.1, 22.2, 10.1),
          Q(CX, 8.9, 7.4, 9.8)
        ),
        teal,
        vg(3.0, 10.3, [[0, '#1d788f'], [0.55, teal], [1, darkTeal]]),
      );
      line(() => (M(9.8, 7.0), Q(CX + tilt * 0.5, 5.4, 20.8, 7.5)), rgba('#ffffff', 0.28), 0.32);
      if (front) {
        const bx = side ? 18.0 : 12.0;
        oval(bx, 7.5, 1.4, 1.15, darkTeal, null, 0.2);
        oval(bx - 0.15, 7.5, 0.72, 0.42, gold, null, 0.12);
        shape(() => (M(bx + 0.45, 7.5), Ln(bx + 0.95, 7.05), Ln(bx + 0.95, 7.95)), gold, null, 0.1);
        sparkle(bx - 0.5, 6.9, 0.52, '#fef08a');
      }
      break;
    }
    case 'hat_jade_dragon_crown': {
      // Mũ Long Vương Ngọc Bích (MYTHIC Độc Quyền Hộp): vương miện vàng ròng + 2 sừng thanh long ngọc bích + Long Châu phát quang
      c.save();
      c.shadowColor = '#10b981';
      c.shadowBlur = 1.8;
      // Đôi sừng Thanh Long uốn cong hai bên
      both(() => {
        shape(
          () => (M(10.6, 8.6), Q(7.2, 6.2, 6.2, 2.2), Q(8.0, 3.6, 9.6, 5.4), Q(10.8, 6.4, 12.0, 8.2)),
          '#10b981',
          vg(2.2, 8.6, [[0, '#a7f3d0'], [0.55, '#10b981'], [1, '#064e3b']]),
          0.22,
        );
      });
      // Đai vương miện vàng ròng
      shape(
        () => (M(9.2, 10.2), Ln(9.6, 6.6), Ln(12.2, 8.0), Ln(CX, 4.6), Ln(17.8, 8.0), Ln(20.4, 6.6), Ln(20.8, 10.2), Q(CX, 9.3, 9.2, 10.2)),
        '#f59e0b',
        vg(4.6, 10.2, [[0, '#fef08a'], [0.5, '#f59e0b'], [1, '#92400e']]),
        0.24,
      );
      // Viên Long Châu Ngọc Bích trung tâm
      oval(CX, 6.9, 1.35, 1.35, '#10b981', vg(5.5, 8.3, [[0, '#ffffff'], [0.45, '#34d399'], [1, '#065f46']]), 0.22);
      sparkle(CX, 4.6, 1.05, '#fef08a');
      sparkle(7.4, 2.8, 0.56, '#6ee7b7');
      sparkle(22.6, 2.8, 0.56, '#6ee7b7');
      c.restore();
      break;
    }
    case 'hat_crimson_moon_veil': {
      // Trâm Nguyệt Hoa Huyết Ngọc (UR Độc Quyền Hộp): vầng trăng khuyết vàng hồng + 2 đóa hoa trà đỏ thẫm
      c.save();
      c.shadowColor = '#fb7185';
      c.shadowBlur = 1.6;
      // Cung băng đô lụa đỏ viền vàng
      line(() => (M(8.8, 10.1), Q(CX, 7.2, 21.2, 10.1)), '#9f1239', 1.15);
      line(() => (M(9.2, 9.8), Q(CX, 7.1, 20.8, 9.8)), '#fde047', 0.42);
      // Vầng trăng khuyết huyết nguyệt trung tâm
      shape(
        () => (M(CX - 2.3, 5.0), Q(CX, 7.6, CX + 2.3, 5.0), Q(CX, 6.2, CX - 2.3, 5.0)),
        '#fde047',
        vg(4.6, 7.6, [[0, '#fffbeb'], [0.55, '#fde047'], [1, '#f43f5e']]),
        0.2,
      );
      oval(CX, 5.0, 0.95, 0.95, '#e11d48', vg(4.0, 6.0, [[0, '#fda4af'], [0.6, '#e11d48'], [1, '#4c0519']]), 0.16);
      // 2 đóa hoa trà đỏ thắm hai bên
      both(() => {
        oval(10.8, 8.2, 1.45, 1.25, '#e11d48', soft('#fb7185', 7.0, 9.5, 22, -26), 0.2);
        dot(10.8, 8.2, 0.45, '#fde047');
      });
      sparkle(CX, 3.8, 0.9, '#fef08a');
      c.restore();
      break;
    }
    case 'hat_astral_fedora': {
      // Mũ Phớt Tinh Vân Hoàng Kim (SSR Độc Quyền Hộp): mũ phớt nhung tím sẫm đai vàng + lông sao lam phát sáng
      const deep = '#2e1065';
      const mid = '#581c87';
      const gold = '#fde047';
      // Lông chim ánh sao cắm bên mũ
      shape(
        () => (M(18.6, 8.0), Q(22.4, 5.4, 23.4, 2.8), Q(21.4, 4.0, 17.6, 7.2)),
        '#38bdf8',
        vg(2.8, 8.0, [[0, '#ffffff'], [0.45, '#67e8f9'], [1, '#3b82f6']]),
        0.2,
      );
      // Vành mũ phớt cong lịch lãm
      shape(
        () => (M(6.8, 9.8), Q(CX, 11.4, 23.2, 9.8), Q(CX, 8.4, 6.8, 9.8)),
        deep,
        vg(8.4, 11.2, [[0, mid], [1, '#0f0728']]),
        0.26,
      );
      // Chóp mũ phớt
      shape(
        () => (M(9.8, 9.3), Ln(10.8, 4.6), Q(CX, 5.4, 19.2, 4.6), Ln(20.2, 9.3), Q(CX, 10.1, 9.8, 9.3)),
        mid,
        vg(4.6, 9.8, [[0, '#7e22ce'], [0.6, mid], [1, deep]]),
        0.24,
      );
      // Đai lụa hoàng kim + sao tinh vân
      line(() => (M(10.0, 8.7), Q(CX, 9.5, 20.0, 8.7)), gold, 0.78);
      sparkle(18.2, 7.8, 0.72, '#fef08a');
      sparkle(22.6, 3.3, 0.56, '#e0f2fe');
      break;
    }
  }
  } finally {
    c = prev;
  }
}

/**
 * Helper tự quản lý context `ctx` cho Track B2 hoặc UI gắn trực tiếp phụ kiện (mũ/kính/vòng cổ/khuyên tai/ba-lô)
 * lên hệ tọa độ chuẩn 30×46 của nhân vật Chibi mà không cần gọi full `drawAvatar`.
 */
export function drawCosmeticPart(
  ctx: Ctx,
  kind: 'hat' | 'face' | 'neck' | 'ear' | 'back',
  id: string,
  dir: Dir = 'down',
  opts?: { f?: number; onBack?: boolean; sway?: number; female?: boolean },
) {
  const prev = c;
  c = ctx;
  try {
    if (kind === 'hat') {
      if (opts?.female && TIARA[id]) tiara(TIARA[id], dir);
      else drawHat(id, dir);
    } else if (kind === 'face') {
      if (dir !== 'up') drawGlasses(id, dir === 'side');
    } else if (kind === 'neck') {
      drawNeckAccessory(id, dir);
    } else if (kind === 'ear') {
      drawEarAccessory(id, dir);
    } else if (kind === 'back') {
      drawBackGear(id, dir, opts?.f ?? 0, opts?.onBack ?? dir === 'up', opts?.sway ?? 0);
    }
  } finally {
    c = prev;
  }
}

// ---------------------------------------------------------------- CÁNH VECTOR ANIME (15 loại)

interface WingSpec {
  style:
    | 'feather'
    | 'fairy'
    | 'membrane'
    | 'bolt'
    | 'rainbow'
    | 'leaf'
    | 'sunburst'
    | 'galaxy_ribbon'
    | 'leviathan'
    | 'phoenix_crown';
  primary: string;
  secondary: string;
  edge: string;
  glow?: string;
}

const WING_SPEC: Record<string, WingSpec> = {
  wings_leaf: { style: 'leaf', primary: '#4ade80', secondary: '#bbf7d0', edge: '#15803d' },
  wings_butterfly: { style: 'fairy', primary: '#f472b6', secondary: '#7dd3fc', edge: '#9333ea', glow: '#f472b6' },
  wings_dragonfly: { style: 'fairy', primary: '#bae6fd', secondary: '#ffffff', edge: '#38bdf8' },
  wings_angel: { style: 'feather', primary: '#ffffff', secondary: '#e2e8f0', edge: '#94a3b8', glow: '#e0f2fe' },
  wings_bat: { style: 'membrane', primary: '#4c1d95', secondary: '#7c3aed', edge: '#1e1b4b' },
  wings_moth: { style: 'fairy', primary: '#6366f1', secondary: '#c084fc', edge: '#312e81', glow: '#a855f7' },
  wings_frost: { style: 'feather', primary: '#bae6fd', secondary: '#ffffff', edge: '#0284c7', glow: '#38bdf8' },
  wings_sakura: { style: 'fairy', primary: '#fbcfe8', secondary: '#fff1f2', edge: '#ec4899', glow: '#f472b6' },
  wings_seraph: { style: 'feather', primary: '#fef9c3', secondary: '#ffffff', edge: '#eab308', glow: '#facc15' },
  wings_thunder: { style: 'bolt', primary: '#facc15', secondary: '#38bdf8', edge: '#1d4ed8', glow: '#fde047' },
  wings_phoenix: { style: 'feather', primary: '#f97316', secondary: '#fde047', edge: '#dc2626', glow: '#fb923c' },
  wings_dragon: { style: 'membrane', primary: '#dc2626', secondary: '#7f1d1d', edge: '#facc15', glow: '#ef4444' },
  wings_demon: { style: 'membrane', primary: '#991b1b', secondary: '#450a0a', edge: '#18181b', glow: '#dc2626' },
  wings_void: { style: 'fairy', primary: '#3b0764', secondary: '#c084fc', edge: '#090514', glow: '#a855f7' },
  wings_rainbow: { style: 'rainbow', primary: '#f43f5e', secondary: '#38bdf8', edge: '#facc15', glow: '#fde047' },
  wings_sunburst: { style: 'sunburst', primary: '#fb923c', secondary: '#fef08a', edge: '#e11d48', glow: '#fbbf24' },
  wings_galaxy_ribbon: { style: 'galaxy_ribbon', primary: '#6366f1', secondary: '#67e8f9', edge: '#e879f9', glow: '#38bdf8' },
  wings_leviathan_crest: {
    style: 'leviathan',
    primary: '#0ea5e9',
    secondary: '#a5f3fc',
    edge: '#1e3a8a',
    glow: '#38bdf8',
  },
  wings_phoenix_crown: {
    style: 'phoenix_crown',
    primary: '#f97316',
    secondary: '#fef08a',
    edge: '#be123c',
    glow: '#fbbf24',
  },
  wings_celestial_seraph: {
    style: 'phoenix_crown',
    primary: '#fef9c3',
    secondary: '#67e8f9',
    edge: '#eab308',
    glow: '#fde047',
  },
};

export function drawWingsVector(ctx: Ctx, wingsId: string, cx: number, cy: number, scale: number, flap = 0) {
  const spec = WING_SPEC[wingsId] ?? WING_SPEC.wings_angel;
  const prev = c;
  c = ctx;
  try {
    c.save();
    c.translate(cx, cy);
    c.scale(scale, scale);

    if (spec.glow) {
      c.shadowColor = spec.glow;
      c.shadowBlur = 3.0;
    }

    const drawOneSide = (side: -1 | 1) => {
      c.save();
      c.scale(side, 1);
      c.rotate(flap * 0.16);

      if (spec.style === 'fairy') {
        const g1 = c.createLinearGradient(0, -10, 16, 4);
        g1.addColorStop(0, rgba(spec.secondary, 0.92));
        g1.addColorStop(0.55, rgba(spec.primary, 0.84));
        g1.addColorStop(1, rgba(spec.edge, 0.78));
        c.beginPath();
        M(1.2, -0.5);
        B(5.5, -10.5, 16.5, -10.5, 16.8, -2.8);
        B(17.0, 2.2, 8.8, 3.6, 1.2, 1.2);
        c.closePath();
        fill(g1);
        ink(inkOf(spec.edge, 0.4), 0.5);

        c.beginPath();
        M(1.2, 1.4);
        B(7.5, 1.8, 13.8, 4.6, 11.4, 9.6);
        B(9.2, 13.4, 3.2, 9.2, 1.2, 3.0);
        c.closePath();
        fill(g1);
        ink(inkOf(spec.edge, 0.4), 0.45);

        line(() => (M(2.6, -0.6), Q(8.5, -5.2, 13.8, -4.4)), rgba('#ffffff', 0.65), 0.42);
        line(() => (M(2.8, 2.2), Q(7.2, 4.8, 9.4, 7.6)), rgba('#ffffff', 0.55), 0.35);
        dot(11.6, -4.6, 1.4, rgba(spec.secondary, 0.85));
        dot(7.8, 6.2, 0.95, rgba(spec.secondary, 0.8));
        if (wingsId === 'wings_void' || wingsId === 'wings_sakura') {
          sparkle(9.6, -3.5, 1.15, wingsId === 'wings_void' ? '#fde047' : '#ffffff');
          sparkle(13.2, -1.2, 0.78, wingsId === 'wings_void' ? '#e879f9' : '#fff1f2');
        }
      } else if (spec.style === 'leaf') {
        const gl = c.createLinearGradient(0, -8, 15, 6);
        gl.addColorStop(0, spec.secondary);
        gl.addColorStop(0.6, spec.primary);
        gl.addColorStop(1, spec.edge);
        shape(() => (M(1.2, 0), B(5.5, -9.0, 14.5, -8.5, 16.5, -2.5), B(13.0, 4.2, 6.0, 5.2, 1.2, 1.5)), spec.primary, gl, 0.52);
        shape(() => (M(1.4, 1.6), B(6.2, 2.2, 12.0, 5.2, 11.2, 9.4), B(7.2, 9.8, 3.2, 6.2, 1.4, 2.8)), spec.primary, gl, 0.46);
        line(() => (M(2.2, 0.2), Q(8.4, -3.2, 14.4, -2.6)), spec.edge, 0.38);
      } else if (spec.style === 'membrane') {
        const gm = c.createLinearGradient(0, -9, 16, 8);
        gm.addColorStop(0, spec.secondary);
        gm.addColorStop(0.5, spec.primary);
        gm.addColorStop(1, spec.edge);
        c.beginPath();
        M(1.0, -1.0);
        Q(7.5, -10.8, 16.6, -8.2);
        Q(13.4, -2.0, 14.8, 2.6);
        Q(11.4, 0.6, 9.8, 5.8);
        Q(7.0, 2.4, 4.8, 7.6);
        Q(3.4, 3.8, 1.0, 2.4);
        c.closePath();
        fill(gm);
        ink(inkOf(spec.edge, 0.45), 0.56);
        line(() => (M(1.4, -0.8), Q(7.8, -9.8, 16.4, -8.0)), spec.edge, 0.8);
        line(() => (M(7.4, -6.2), Ln(14.4, 2.0)), rgba(spec.edge, 0.72), 0.42);
        line(() => (M(5.6, -4.6), Ln(9.6, 5.4)), rgba(spec.edge, 0.72), 0.42);
        dot(8.2, -7.8, 0.82, '#fef08a');
      } else if (spec.style === 'bolt') {
        const gb = c.createLinearGradient(0, -8, 16, 6);
        gb.addColorStop(0, '#ffffff');
        gb.addColorStop(0.45, spec.primary);
        gb.addColorStop(1, spec.secondary);
        shape(
          () => (
            M(1.0, -1.0),
            Ln(9.2, -9.6),
            Ln(8.4, -4.4),
            Ln(17.2, -7.2),
            Ln(11.4, -0.4),
            Ln(15.6, 2.2),
            Ln(7.6, 4.8),
            Ln(9.2, 8.8),
            Ln(1.2, 2.8)
          ),
          spec.primary,
          gb,
          0.52,
        );
      } else if (spec.style === 'sunburst') {
        // Cánh Nhật Thực Hoàng Kim: vòng hào quang mặt trời + 2 tầng lông vũ vàng-cam-san hô lộng lẫy!
        c.beginPath();
        c.arc(0.4, 0, 7.6 + flap * 0.45, -Math.PI * 0.42, Math.PI * 0.42);
        ink(rgba('#fde047', 0.72), 0.7);
        const outerCols = ['#fef08a', '#fbbf24', '#fb923c', '#fb7185', '#f43f5e', '#e11d48'];
        const drawSolarPlume = (len: number, ang: number, yOff: number, w: number, tipCol: string) => {
          c.save();
          c.translate(1.2, yOff);
          c.rotate(ang);
          const gp = c.createLinearGradient(0, 0, len, 0);
          gp.addColorStop(0, '#fffbeb');
          gp.addColorStop(0.35, '#fde047');
          gp.addColorStop(0.75, tipCol);
          gp.addColorStop(1, '#be123c');
          c.beginPath();
          M(0, -w);
          Q(len * 0.62, -w * 1.95, len, 0);
          Q(len * 0.62, w * 1.75, 0, w * 0.9);
          c.closePath();
          fill(gp);
          ink(inkOf('#b45309', 0.42), 0.34);
          line(() => (M(1.2, 0), Ln(len * 0.84, 0)), rgba('#ffffff', 0.65), 0.24);
          c.restore();
        };
        for (let i = 5; i >= 0; i--) {
          const t = i / 5;
          drawSolarPlume(18.0 - t * 6.2, -0.66 + t * 1.18, -2.2 + t * 4.8, 1.45, outerCols[i]);
        }
        for (let i = 3; i >= 0; i--) {
          const t = i / 3;
          drawSolarPlume(11.6 - t * 2.8, -0.45 + t * 0.95, -1.2 + t * 3.0, 1.05, '#fb923c');
        }
        sparkle(14.8, -6.2, 1.25, '#ffffff');
        sparkle(11.4, 4.6, 0.9, '#fef08a');
      } else if (spec.style === 'galaxy_ribbon') {
        // Cánh Dải Lụa Ngân Hà: 2 dải lụa cực quang chuyển sắc uốn lượn mềm mại + tinh tú lơ lửng!
        const wave = flap * 1.8;
        const gTop = c.createLinearGradient(0, -10, 18, 4);
        gTop.addColorStop(0, rgba('#e0f2fe', 0.92));
        gTop.addColorStop(0.32, rgba('#67e8f9', 0.88));
        gTop.addColorStop(0.68, rgba('#818cf8', 0.86));
        gTop.addColorStop(1, rgba('#e879f9', 0.84));
        c.beginPath();
        M(1.0, -1.2);
        B(5.2, -10.8 - wave * 0.5, 11.8, -11.4 + wave * 0.4, 17.8, -5.4 - wave * 0.6);
        Q(16.6, -1.6 - wave * 0.4, 15.2, -1.0 - wave * 0.3);
        B(11.0, -6.2 + wave * 0.3, 6.2, -5.8 - wave * 0.3, 1.0, 1.1);
        c.closePath();
        fill(gTop);
        ink('#fde047', 0.38);
        const gBot = c.createLinearGradient(0, 0, 15, 10);
        gBot.addColorStop(0, rgba('#c4b5fd', 0.9));
        gBot.addColorStop(0.5, rgba('#6366f1', 0.84));
        gBot.addColorStop(1, rgba('#22d3ee', 0.82));
        c.beginPath();
        M(1.0, 1.2);
        B(6.6, 0.8 + wave * 0.3, 12.6, 3.2 - wave * 0.4, 14.8, 8.6 + wave * 0.5);
        Q(12.2, 10.6 + wave * 0.3, 10.2, 9.2 + wave * 0.2);
        B(8.4, 5.2 - wave * 0.2, 4.6, 4.2, 1.0, 3.2);
        c.closePath();
        fill(gBot);
        ink('#e0f2fe', 0.34);
        line(() => (M(2.4, -0.4), Q(9.2, -7.8, 16.0, -3.4 - wave * 0.4)), rgba('#ffffff', 0.72), 0.32);
        sparkle(9.6, -6.4, 1.25, '#ffffff');
        sparkle(16.4, -4.6 - wave * 0.5, 1.05, '#fef08a');
        sparkle(12.2, 6.8 + wave * 0.3, 0.95, '#67e8f9');
        dot(6.2, -4.4, 0.55, '#fde047');
        dot(13.6, -1.8, 0.45, '#f0abfc');
      } else if (spec.style === 'leviathan') {
        // Cánh Vây Hải Vương Leviathan [MYTHIC]: vây pha lê xanh biếc + dải sóng năng lượng & tinh thể đại dương
        const wave = flap * 1.4;
        const gFin = c.createLinearGradient(0, -11, 18, 8);
        gFin.addColorStop(0, rgba('#ecfeff', 0.94));
        gFin.addColorStop(0.32, rgba('#67e8f9', 0.9));
        gFin.addColorStop(0.68, rgba('#0284c7', 0.88));
        gFin.addColorStop(1, rgba('#1e3a8a', 0.9));
        c.beginPath();
        M(1.0, -1.0);
        B(5.2, -11.4, 13.0, -12.6, 18.4, -7.2 - wave * 0.4);
        Q(14.8, -3.2, 16.8, -0.6 - wave * 0.25);
        Q(12.8, 0.8, 14.2, 4.6 + wave * 0.2);
        Q(9.8, 3.6, 8.8, 8.4 + wave * 0.3);
        Q(4.8, 5.4, 1.0, 2.6);
        c.closePath();
        fill(gFin);
        ink('#a5f3fc', 0.55);

        // Luminous crystal fin ribs radiating from shoulder
        line(() => (M(1.6, -0.6), Q(9.2, -8.4, 17.6, -6.9 - wave * 0.35)), rgba('#ffffff', 0.84), 0.55);
        line(() => (M(1.8, 0.4), Q(9.2, -3.4, 16.0, -0.7 - wave * 0.2)), rgba('#e0f2fe', 0.72), 0.42);
        line(() => (M(1.8, 1.4), Q(8.0, 1.2, 13.4, 4.2 + wave * 0.2)), rgba('#bae6fd', 0.68), 0.38);

        // Swirling oceanic energy wave ribbon around wingtips
        const gWave = c.createLinearGradient(2, -10, 18, 6);
        gWave.addColorStop(0, rgba('#38bdf8', 0.2));
        gWave.addColorStop(0.5, rgba('#a5f3fc', 0.92));
        gWave.addColorStop(1, rgba('#67e8f9', 0.25));
        c.save();
        c.beginPath();
        M(3.0, -6.8);
        B(8.5, -13.4 - wave * 0.5, 16.4, -10.8, 18.8, -2.6 + wave * 0.4);
        c.strokeStyle = gWave;
        c.lineWidth = 0.92;
        c.lineCap = 'round';
        c.stroke();
        c.restore();

        // Golden oceanic crest clasp near shoulder root
        dot(2.4, 0.6, 1.1, '#fde047');
        dot(2.4, 0.6, 0.5, '#ffffff');
        sparkle(15.6, -7.2 - wave * 0.3, 1.35, '#ffffff');
        sparkle(12.6, 3.4 + wave * 0.2, 1.0, '#67e8f9');
        dot(8.8, -6.2, 0.52, '#fef08a');
      } else if (spec.style === 'phoenix_crown') {
        // Thiên Dực Phượng Hoàng Lửa [MYTHIC]: vòng vương miện mặt trời + 2 tầng lông vũ lửa vàng-cam-đỏ rực rỡ
        const wave = flap * 1.3;
        // Radiant imperial golden sun-crown arc
        c.beginPath();
        c.arc(0.4, -0.8, 8.2 + flap * 0.4, -Math.PI * 0.46, Math.PI * 0.36);
        ink(rgba('#fef08a', 0.85), 0.82);

        const drawFlamePlume = (len: number, ang: number, yOff: number, w: number, tipCol: string, coreCol: string) => {
          c.save();
          c.translate(1.2, yOff);
          c.rotate(ang);
          const gp = c.createLinearGradient(0, 0, len, 0);
          gp.addColorStop(0, '#fffbeb');
          gp.addColorStop(0.28, coreCol);
          gp.addColorStop(0.68, tipCol);
          gp.addColorStop(1, '#9f1239');
          c.beginPath();
          M(0, -w);
          Q(len * 0.52, -w * 2.15, len, -w * 0.25);
          Q(len * 0.64, w * 1.85, 0, w * 0.95);
          c.closePath();
          fill(gp);
          ink(inkOf('#9a3412', 0.45), 0.36);
          line(() => (M(1.2, 0), Ln(len * 0.82, -w * 0.1)), rgba('#fffbeb', 0.78), 0.28);
          c.restore();
        };

        const outerFire = ['#fef08a', '#fbbf24', '#fb923c', '#f97316', '#ef4444', '#e11d48'];
        for (let i = 5; i >= 0; i--) {
          const t = i / 5;
          drawFlamePlume(
            19.2 - t * 6.4,
            -0.72 + t * 1.24 - wave * 0.04,
            -2.4 + t * 5.0,
            1.58,
            outerFire[i],
            '#fde047',
          );
        }
        // Upper fiery inner wing crest
        for (let i = 3; i >= 0; i--) {
          const t = i / 3;
          drawFlamePlume(12.2 - t * 2.6, -0.52 + t * 0.96, -1.5 + t * 3.0, 1.12, '#fb923c', '#fffbeb');
        }

        // Dancing flame energy ribbon above upper feathers
        line(
          () => (M(2.6, -4.4), B(8.4, -12.6 - wave * 0.5, 14.8, -11.4, 18.8, -6.2 - wave * 0.4)),
          rgba('#fde047', 0.85),
          0.78,
        );
        // Ruby-gold shoulder jewel + ember sparks
        dot(2.3, 0.2, 1.15, '#fde047');
        dot(2.3, 0.2, 0.55, '#ef4444');
        sparkle(16.6, -7.8 - wave * 0.4, 1.4, '#ffffff');
        sparkle(13.2, 4.4 + wave * 0.2, 1.05, '#fef08a');
        dot(10.6, -8.8, 0.55, '#fb923c');
      } else {
        const rainbowCols = ['#ef4444', '#f97316', '#facc15', '#22c55e', '#0ea5e9', '#8b5cf6'];
        const drawPlume = (len: number, ang: number, yOff: number, col: string) => {
          c.save();
          c.translate(1.2, yOff);
          c.rotate(ang);
          const gp = c.createLinearGradient(0, 0, len, 0);
          gp.addColorStop(0, spec.secondary);
          gp.addColorStop(0.55, col);
          gp.addColorStop(1, spec.style === 'rainbow' ? col : spec.edge);
          c.beginPath();
          M(0, -1.5);
          Q(len * 0.65, -2.8, len, 0);
          Q(len * 0.65, 2.6, 0, 1.4);
          c.closePath();
          fill(gp);
          ink(inkOf(spec.style === 'rainbow' ? '#f59e0b' : spec.edge, 0.4), 0.36);
          c.restore();
        };
        const count = 6;
        for (let i = count - 1; i >= 0; i--) {
          const t = i / (count - 1);
          const col = spec.style === 'rainbow' ? rainbowCols[i % rainbowCols.length] : i % 2 === 0 ? spec.primary : spec.secondary;
          drawPlume(16.5 - t * 6.5, -0.58 + t * 1.05, -2.0 + t * 4.5, col);
        }
      }

      c.restore();
    };

    drawOneSide(-1);
    drawOneSide(1);
    c.restore();
  } finally {
    c = prev;
  }
}

// ---------------------------------------------------------------- THÚ CƯNG VECTOR ANIME CHIBI (19 loài)

interface PetSpec {
  kind: 'bird' | 'cat' | 'dog' | 'bunny' | 'slime' | 'fox' | 'dragon' | 'unicorn' | 'penguin' | 'jelly';
  body: string;
  accent: string;
  belly?: string;
  eye?: string;
  tails?: number;
  glow?: string;
}

const PET_SPEC: Record<string, PetSpec> = {
  pet_chick: { kind: 'bird', body: '#fde047', accent: '#f97316', belly: '#fef9c3' },
  pet_duck: { kind: 'bird', body: '#fafaf9', accent: '#f97316', belly: '#ffffff' },
  pet_penguin: { kind: 'penguin', body: '#1e293b', accent: '#f59e0b', belly: '#f8fafc' },
  pet_phoenix: { kind: 'bird', body: '#ef4444', accent: '#fde047', belly: '#fb923c', glow: '#f97316' },
  pet_solar_phoenix: { kind: 'bird', body: '#fb7185', accent: '#fde047', belly: '#fffbeb', eye: '#7c2d12', glow: '#fbbf24' },
  pet_nebula_jelly: { kind: 'jelly', body: '#6366f1', accent: '#67e8f9', belly: '#e879f9', eye: '#ffffff', glow: '#38bdf8' },
  pet_cat: { kind: 'cat', body: '#fb923c', accent: '#c2410c', belly: '#fff7ed' },
  pet_cat_black: { kind: 'cat', body: '#27272a', accent: '#09090b', belly: '#3f3f46', eye: '#facc15' },
  pet_cat_lucky: { kind: 'cat', body: '#fffbeb', accent: '#ef4444', belly: '#fef3c7', glow: '#facc15' },
  pet_dog: { kind: 'dog', body: '#d99a5b', accent: '#8a5228', belly: '#fef3c7' },
  pet_husky: { kind: 'dog', body: '#94a3b8', accent: '#334155', belly: '#f8fafc', eye: '#38bdf8' },
  pet_unicorn: { kind: 'unicorn', body: '#faf5ff', accent: '#f472b6', belly: '#ffffff', glow: '#fde047' },
  pet_bunny: { kind: 'bunny', body: '#fffbf7', accent: '#f9a8d4', belly: '#ffffff' },
  pet_slime: { kind: 'slime', body: '#f472b6', accent: '#fbcfe8', glow: '#f472b6' },
  pet_slime_green: { kind: 'slime', body: '#4ade80', accent: '#bbf7d0' },
  pet_slime_crystal: { kind: 'slime', body: '#38bdf8', accent: '#e0f2fe', glow: '#7dd3fc' },
  pet_fox: { kind: 'fox', body: '#ea580c', accent: '#fff7ed', belly: '#ffedd5', tails: 1 },
  pet_fox_snow: { kind: 'fox', body: '#f1f5f9', accent: '#7dd3fc', belly: '#ffffff', tails: 1, glow: '#bae6fd' },
  pet_kitsune: { kind: 'fox', body: '#facc15', accent: '#ffffff', belly: '#fef9c3', tails: 3, glow: '#fde047' },
  pet_dragon: { kind: 'dragon', body: '#8b5cf6', accent: '#c4b5fd', belly: '#ede9fe', eye: '#fde047', glow: '#a855f7' },
  pet_dragon_dark: { kind: 'dragon', body: '#272030', accent: '#dc2626', belly: '#450a0a', eye: '#ef4444', glow: '#dc2626' },
  pet_celestial_dragon: { kind: 'dragon', body: '#10b981', accent: '#fde047', belly: '#d1fae5', eye: '#fef08a', glow: '#34d399' },
};

export function drawPetVector(
  ctx: Ctx,
  petId: string,
  cx: number,
  cy: number,
  scale: number,
  frame = 0,
  evoLv = 0,
) {
  const sp = PET_SPEC[petId] ?? PET_SPEC.pet_cat;
  const prev = c;
  c = ctx;
  try {
    const hop = Math.abs(Math.sin(frame)) * 1.4;
    const wag = Math.sin(frame * 2) * 0.9;
    c.save();
    c.translate(cx, cy);
    c.scale(scale, scale);

    ell(0, 6.2, 5.0 - hop * 0.38, 1.4);
    fill('rgba(32, 18, 38, 0.2)');

    // Hào quang tiến hóa thú cưng (Lv.5+ Tinh Tú / Lv.10 Huyền Thoại) vẽ sau thân thú cưng
    if (evoLv >= 10) {
      c.save();
      c.translate(0, 0.4 - hop * 0.5);
      const auraG = c.createRadialGradient(0, 0, 1.4, 0, 0, 10.6);
      auraG.addColorStop(0, 'rgba(254, 240, 138, 0.42)');
      auraG.addColorStop(0.55, 'rgba(192, 132, 252, 0.28)');
      auraG.addColorStop(1, 'rgba(192, 132, 252, 0)');
      c.fillStyle = auraG;
      c.beginPath();
      c.arc(0, 0, 10.6, 0, Math.PI * 2);
      c.fill();

      c.rotate(frame * 0.35);
      for (let i = 0; i < 8; i++) {
        c.save();
        c.rotate((i * Math.PI) / 4);
        c.fillStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.72)' : 'rgba(232, 121, 249, 0.65)';
        c.beginPath();
        M(0, -10.0);
        Q(1.3, -7.4, 0, -5.8);
        Q(-1.3, -7.4, 0, -10.0);
        c.closePath();
        c.fill();
        c.restore();
      }
      c.strokeStyle = 'rgba(253, 224, 71, 0.88)';
      c.lineWidth = 0.62;
      c.beginPath();
      c.arc(0, 0, 7.6, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = 'rgba(240, 171, 252, 0.78)';
      c.lineWidth = 0.36;
      c.beginPath();
      c.arc(0, 0, 6.2, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    } else if (evoLv >= 5) {
      c.save();
      c.translate(0, 0.6 - hop * 0.5);
      const auraG = c.createRadialGradient(0, 0, 1.2, 0, 0, 8.8);
      auraG.addColorStop(0, 'rgba(103, 232, 249, 0.30)');
      auraG.addColorStop(0.6, 'rgba(253, 224, 71, 0.16)');
      auraG.addColorStop(1, 'rgba(56, 189, 248, 0)');
      c.fillStyle = auraG;
      c.beginPath();
      c.arc(0, 0, 8.8, 0, Math.PI * 2);
      c.fill();

      c.rotate(frame * 0.42);
      c.strokeStyle = 'rgba(103, 232, 249, 0.78)';
      c.lineWidth = 0.52;
      c.beginPath();
      c.arc(0, 0, 7.2, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        sparkle(Math.cos(a) * 7.2, Math.sin(a) * 7.2, 1.15, i % 2 === 0 ? '#fef08a' : '#a5f3fc');
      }
      c.restore();
    }

    c.translate(0, -hop);
    if (sp.glow || evoLv >= 5) {
      c.shadowColor = evoLv >= 10 ? '#fde047' : sp.glow ?? '#38bdf8';
      c.shadowBlur = evoLv >= 10 ? 3.2 : 2.4;
    }

    const eyeCol = sp.eye ?? '#26142a';
    const cuteEyes = (x1: number, x2: number, y: number) => {
      for (const xx of [x1, x2]) {
        dot(xx, y, 0.88, eyeCol);
        dot(xx - 0.28, y - 0.28, 0.32, '#ffffff');
        dot(xx + 0.24, y + 0.28, 0.15, rgba('#ffffff', 0.85));
      }
      for (const bx of [x1 - 1.0, x2 + 1.0]) {
        const bg = c.createRadialGradient(bx, y + 1.1, 0.05, bx, y + 1.1, 0.85);
        bg.addColorStop(0, 'rgba(255,115,138,0.52)');
        bg.addColorStop(1, 'rgba(255,115,138,0)');
        ell(bx, y + 1.1, 0.85, 0.48);
        fill(bg);
      }
    };

    if (sp.kind === 'slime') {
      const sq = Math.sin(frame) * 0.55;
      shape(
        () => (
          M(-6.0 - sq, 4.6),
          B(-6.5 - sq, -3.4 + sq, -3.5, -5.8 + sq, 0, -5.8 + sq),
          B(3.5, -5.8 + sq, 6.5 + sq, -3.4 + sq, 6.0 + sq, 4.6),
          Q(0, 6.0, -6.0 - sq, 4.6)
        ),
        sp.body,
        soft(sp.body, -5.8, 5.6, 34, -24),
        0.48,
      );
      oval(-2.4, -2.5 + sq * 0.5, 1.6, 0.9, rgba('#ffffff', 0.68), null, 0);
      cuteEyes(-2.0, 2.0, 0.8 + sq * 0.4);
      line(() => (M(-0.8, 2.1 + sq * 0.4), Q(0, 2.9 + sq * 0.4, 0.8, 2.1 + sq * 0.4)), '#26142a', 0.42);
      if (petId === 'pet_slime_crystal') sparkle(3.6, -4.4, 1.3, '#ffffff');
    } else if (sp.kind === 'jelly') {
      // Sứa Tinh Vân phát quang lơ lửng: vòm bán trong suốt chuyển sắc cực quang + 4 xúc tu lụa & bụi sao!
      const pulse = Math.sin(frame * 1.15) * 0.65;
      const floatY = -1.6 + Math.sin(frame * 0.9) * 0.8;
      c.save();
      c.translate(0, floatY);
      const tentCols = ['#67e8f9', '#e879f9', '#c084fc', '#67e8f9'];
      for (let i = 0; i < 4; i++) {
        const tx = -3.0 + i * 2.0;
        const ph = frame * 1.8 + i * 1.1;
        line(
          () => (M(tx, 1.4), Q(tx + Math.sin(ph) * 1.2, 3.8, tx - Math.sin(ph) * 0.9, 6.4)),
          tentCols[i],
          0.72,
        );
        dot(tx - Math.sin(ph) * 0.9, 6.4, 0.36, '#fef08a');
      }
      const jg = c.createRadialGradient(-1.4, -3.2, 0.4, 0, -1.2, 6.4);
      jg.addColorStop(0, rgba('#ffffff', 0.95));
      jg.addColorStop(0.32, rgba('#67e8f9', 0.88));
      jg.addColorStop(0.68, rgba('#818cf8', 0.86));
      jg.addColorStop(1, rgba('#a855f7', 0.9));
      c.beginPath();
      M(-5.4 - pulse, 1.2);
      B(-5.8 - pulse, -4.8 + pulse * 0.5, -2.8, -6.2 + pulse * 0.5, 0, -6.2 + pulse * 0.5);
      B(2.8, -6.2 + pulse * 0.5, 5.8 + pulse, -4.8 + pulse * 0.5, 5.4 + pulse, 1.2);
      Q(3.4, 2.4, 1.8, 1.3);
      Q(0, 2.5, -1.8, 1.3);
      Q(-3.4, 2.4, -5.4 - pulse, 1.2);
      c.closePath();
      fill(jg);
      ink('#312e81', 0.44);
      sparkle(0, -3.9 + pulse * 0.3, 1.15, '#fef08a');
      oval(-2.4, -3.4, 1.2, 0.65, rgba('#ffffff', 0.72), null, 0, -0.3);
      for (const xx of [-1.9, 1.9]) {
        dot(xx, -0.8, 0.86, '#1e1b4b');
        dot(xx - 0.25, -1.08, 0.34, '#ffffff');
        dot(xx + 0.2, -0.58, 0.16, '#67e8f9');
      }
      line(() => (M(-0.7, 0.1), Q(0, 0.7, 0.7, 0.1)), '#1e1b4b', 0.36);
      sparkle(-5.6, -4.4, 0.85, '#67e8f9');
      sparkle(5.4, -3.6, 0.75, '#f0abfc');
      c.restore();
    } else if (sp.kind === 'bird' || sp.kind === 'penguin') {
      if (petId === 'pet_solar_phoenix') {
        shape(() => (M(-3.6, 2.8), Q(-7.8, 1.4 + wag, -8.2, -1.8 + wag), Q(-5.8, 0.2, -4.0, 1.2)), '#fb923c', vg(-1.8, 2.8, [[0, '#fef08a'], [1, '#e11d48']]), 0.3);
        shape(() => (M(-3.2, 3.6), Q(-6.8, 4.2 - wag * 0.5, -7.2, 1.6 - wag * 0.5), Q(-4.8, 2.6, -3.4, 2.4)), '#fde047', null, 0.26);
        c.beginPath();
        c.ellipse(0, -8.2, 2.7, 0.65, 0, 0, Math.PI * 2);
        ink('#fde047', 0.52);
      }
      oval(-5.0, 1.2 - wag * 0.5, 1.8, 2.6, petId === 'pet_solar_phoenix' ? '#fbbf24' : sp.body, null, 0.42);
      oval(5.0, 1.2 + wag * 0.5, 1.8, 2.6, petId === 'pet_solar_phoenix' ? '#fbbf24' : sp.body, null, 0.42);
      const bodyFill =
        petId === 'pet_solar_phoenix'
          ? vg(-4.6, 5.8, [[0, '#fde047'], [0.45, '#fb923c'], [1, '#e11d48']])
          : soft(sp.body, -4.6, 5.8, 24, -22);
      oval(0, 0.6, 5.0, 5.2, sp.body, bodyFill, 0.48);
      if (sp.belly) oval(0, 2.0, 3.3, 3.4, sp.belly, null, 0.22);
      if (petId === 'pet_phoenix' || petId === 'pet_solar_phoenix') {
        shape(() => (M(-1.6, -4.2), Ln(-2.4, -6.6), Ln(-0.4, -4.8), Ln(0, -7.6), Ln(0.6, -4.8), Ln(2.4, -6.5), Ln(1.6, -4.2)), '#fde047', null, 0.34);
      }
      if (petId === 'pet_solar_phoenix') {
        sparkle(4.8, -5.2 - hop * 0.5, 0.9, '#fef08a');
        dot(-4.6, -4.4 + wag * 0.4, 0.46, '#fb923c');
      }
      shape(() => (M(-1.2, 0.6), Ln(1.2, 0.6), Ln(0, 2.1)), sp.accent, null, 0.32);
      cuteEyes(-2.1, 2.1, -0.8);
      for (const lx of [-1.8, 1.8]) line(() => (M(lx, 5.4), Ln(lx, 6.2)), sp.accent, 0.75);
    } else if (sp.kind === 'bunny') {
      oval(-2.2, -6.2 + wag * 0.3, 1.4, 3.8, sp.body, null, 0.44);
      oval(-2.2, -6.0 + wag * 0.3, 0.65, 2.4, sp.accent, null, 0);
      oval(2.2, -6.2 - wag * 0.3, 1.4, 3.8, sp.body, null, 0.44);
      oval(2.2, -6.0 - wag * 0.3, 0.65, 2.4, sp.accent, null, 0);
      dot(-5.2, 3.2, 1.7, '#ffffff');
      oval(0, 1.8, 4.6, 3.9, sp.body, soft(sp.body, -2, 5.6, 10, -18), 0.46);
      oval(0, -1.6, 4.2, 3.6, sp.body, soft(sp.body, -5, 2, 12, -14), 0.46);
      cuteEyes(-1.8, 1.8, -1.8);
      dot(0, -0.6, 0.5, sp.accent);
    } else if (sp.kind === 'fox') {
      const nTails = sp.tails ?? 1;
      for (let t = 0; t < nTails; t++) {
        const ang = (t - (nTails - 1) / 2) * 0.42 + wag * 0.12;
        c.save();
        c.translate(-3.4, 2.4);
        c.rotate(ang);
        oval(-3.0, -1.6, 3.4, 1.8, sp.body, null, 0.42);
        oval(-5.2, -2.0, 1.3, 1.2, sp.accent, null, 0.22);
        c.restore();
      }
      oval(0, 2.4, 4.0, 3.1, sp.body, soft(sp.body, -0.5, 5.5, 22, -24), 0.44);
      if (sp.belly) oval(0.4, 2.8, 2.3, 2.2, sp.belly, null, 0.18);
      shape(() => (M(-3.8, -3.4), Ln(-4.6, -7.2), Ln(-1.2, -4.6)), sp.body, null, 0.42);
      shape(() => (M(3.8, -3.4), Ln(4.6, -7.2), Ln(1.2, -4.6)), sp.body, null, 0.42);
      oval(0, -1.8, 4.4, 3.6, sp.body, soft(sp.body, -5.4, 1.8, 24, -22), 0.46);
      oval(0, -0.3, 2.6, 1.6, sp.accent, null, 0.16);
      cuteEyes(-1.9, 1.9, -2.0);
      dot(0, -0.7, 0.45, '#26142a');
    } else if (sp.kind === 'dragon') {
      shape(() => (M(-3.6, 0.8), Ln(-8.2, -3.4 + wag), Ln(-6.0, 2.4)), sp.accent, null, 0.4);
      shape(() => (M(3.6, 0.8), Ln(8.2, -3.4 - wag), Ln(6.0, 2.4)), sp.accent, null, 0.4);
      oval(0, 2.4, 3.8, 3.2, sp.body, soft(sp.body, -0.8, 5.6, 26, -24), 0.46);
      if (sp.belly) oval(0, 2.8, 2.2, 2.4, sp.belly, null, 0.18);
      shape(() => (M(-2.4, -4.4), Ln(-3.6, -7.2), Ln(-1.0, -4.8)), '#fde047', null, 0.38);
      shape(() => (M(2.4, -4.4), Ln(3.6, -7.2), Ln(1.0, -4.8)), '#fde047', null, 0.38);
      oval(0, -1.8, 4.3, 3.6, sp.body, soft(sp.body, -5.4, 1.8, 28, -24), 0.46);
      cuteEyes(-1.9, 1.9, -2.0);
      line(() => (M(-1.0, -0.2), Q(0, 0.6, 1.0, -0.2)), '#26142a', 0.38);
    } else if (sp.kind === 'unicorn') {
      oval(-4.8, 2.6 + wag * 0.3, 2.0, 2.8, '#f472b6', null, 0.38);
      oval(0, 2.4, 4.2, 3.2, sp.body, soft(sp.body, -0.8, 5.6, 8, -16), 0.46);
      shape(() => (M(-1.0, -4.8), Ln(0, -8.8), Ln(1.0, -4.8)), '#facc15', soft('#facc15', -8.8, -4.8, 38, -20), 0.38);
      oval(-2.8, -4.6, 1.1, 2.0, sp.body, null, 0.38);
      oval(2.8, -4.6, 1.1, 2.0, sp.body, null, 0.38);
      oval(0, -1.6, 4.3, 3.6, sp.body, soft(sp.body, -5.2, 2.0, 10, -14), 0.46);
      oval(-0.6, -4.2, 2.2, 1.2, sp.accent, null, 0.28);
      cuteEyes(-1.8, 1.8, -1.6);
      sparkle(0, -8.8, 1.2, '#fef08a');
    } else {
      line(() => (M(-3.6, 3.0), Q(-6.8, 1.2 + wag, -5.8, -1.8 + wag)), sp.body, 1.5);
      oval(0, 2.5, 4.0, 3.1, sp.body, soft(sp.body, -0.6, 5.6, 22, -24), 0.46);
      if (sp.belly) oval(0, 2.9, 2.3, 2.2, sp.belly, null, 0.18);

      if (sp.kind === 'cat') {
        shape(() => (M(-3.6, -3.4), Ln(-4.2, -6.8), Ln(-1.2, -4.6)), sp.body, null, 0.42);
        shape(() => (M(3.6, -3.4), Ln(4.2, -6.8), Ln(1.2, -4.6)), sp.body, null, 0.42);
      } else {
        oval(-4.2, -1.2, 1.5, 2.8, sp.accent, null, 0.42);
        oval(4.2, -1.2, 1.5, 2.8, sp.accent, null, 0.42);
      }
      oval(0, -1.6, 4.4, 3.7, sp.body, soft(sp.body, -5.3, 2.1, 24, -22), 0.46);
      if (petId === 'pet_cat_lucky') {
        line(() => (M(-2.8, 1.4), Q(0, 2.2, 2.8, 1.4)), '#ef4444', 0.95);
        dot(0, 2.2, 0.82, '#facc15');
      } else if (sp.kind === 'cat') {
        line(() => (M(-1.2, -4.4), Ln(-1.2, -3.4)), sp.accent, 0.4);
        line(() => (M(0, -4.6), Ln(0, -3.3)), sp.accent, 0.4);
        line(() => (M(1.2, -4.4), Ln(1.2, -3.4)), sp.accent, 0.4);
      }
      cuteEyes(-1.9, 1.9, -1.8);
      dot(0, -0.6, 0.45, sp.kind === 'cat' ? '#fb7185' : '#26142a');
      line(() => (M(-1.0, 0.1), Q(-0.5, 0.7, 0, 0.1), Q(0.5, 0.7, 1.0, 0.1)), '#26142a', 0.34);
    }

    // Tia sao lấp lánh tiền cảnh cho thú cưng Tiến Hóa (Lv.5+ / Lv.10)
    if (evoLv >= 10) {
      sparkle(-6.4, -4.8 + Math.sin(frame * 1.6) * 0.7, 1.4, '#fef08a');
      sparkle(6.6, -3.2 + Math.cos(frame * 1.8) * 0.7, 1.25, '#f0abfc');
      sparkle(5.2, 4.0, 0.9, '#ffffff');
    } else if (evoLv >= 5) {
      sparkle(5.8, -4.2 + Math.sin(frame * 1.5) * 0.6, 1.15, '#a5f3fc');
    }

    c.restore();
  } finally {
    c = prev;
  }
}

// ---------------------------------------------------------------- BIỂU TƯỢNG TRANG PHỤC VECTOR SẮC NÉT CHO TỦ ĐỒ

export function drawCosmeticIcon(ctx: Ctx, kind: string, id: string, size: number) {
  const prev = c;
  c = ctx;
  try {
    c.save();
    c.clearRect(0, 0, size, size);
    const s = size / 24;

    if (kind === 'wings') {
      drawWingsVector(ctx, id, size / 2, size / 2, size / 38, 0.15);
      return;
    }
    if (kind === 'pet') {
      drawPetVector(ctx, id, size / 2, size * 0.56, size / 21, 0.35);
      return;
    }

    c.scale(s, s);

    if (kind === 'hat') {
      c.save();
      c.translate(12, 13.4);
      const sc =
        id === 'hat_bow'
          ? 1.52
          : id === 'hat_nonla' || id === 'hat_cowboy' || id === 'hat_pirate'
          ? 0.92
          : id === 'hat_bunny_ears'
          ? 1.0
          : id === 'hat_aurora_halo' || id === 'hat_sunset_halo'
          ? 1.15
          : id === 'hat_coral_tiara' || id === 'hat_lotus_band' || id === 'hat_starfall_tiara' || id === 'hat_crimson_moon_veil'
          ? 1.06
          : id === 'hat_jade_dragon_crown'
          ? 0.96
          : 1.02;
      c.scale(sc, sc);
      const tx = id === 'hat_bow' ? -19.0 : -CX;
      const ty =
        id === 'hat_bow'
          ? -6.2
          : id === 'hat_bunny_ears'
          ? -6.6
          : id === 'hat_aurora_halo'
          ? -4.0
          : id === 'hat_sunset_halo'
          ? -4.6
          : id === 'hat_coral_tiara' || id === 'hat_starfall_tiara' || id === 'hat_crimson_moon_veil'
          ? -7.2
          : id === 'hat_jade_dragon_crown'
          ? -6.4
          : id === 'hat_pirate' || id === 'hat_astral_fedora'
          ? -7.0
          : id === 'hat_beret_paris' || id === 'hat_master_beret'
          ? -7.2
          : -8.0;
      c.translate(tx, ty);
      drawHat(id, 'down');
      c.restore();
      return;
    }

    if (kind === 'back') {
      c.save();
      c.translate(12, 12.2);
      const sc =
        id === 'back_aurora_orb' || id === 'back_celestial_lantern'
          ? 1.55
          : id === 'back_cat_plush' || id === 'back_panda_pack'
          ? 1.48
          : id === 'back_trophy_quiver'
          ? 1.24
          : 1.42;
      c.scale(sc, sc);
      const ty =
        id === 'back_aurora_orb' || id === 'back_celestial_lantern'
          ? -26.8
          : id === 'back_cat_plush' || id === 'back_panda_pack'
          ? -27.8
          : id === 'back_treasure_chest'
          ? -28.0
          : id === 'back_trophy_quiver'
          ? -26.6
          : -28.6;
      c.translate(-CX, ty);
      drawBackGear(id, 'up', 0, true, 0);
      c.restore();
      return;
    }

    if (kind === 'face') {
      c.save();
      c.translate(12, id === 'face_venice_mask' ? 13.6 : 12.2);
      const sc = id === 'face_venice_mask' ? 1.52 : 1.75;
      c.scale(sc, sc);
      c.translate(-CX, id === 'face_venice_mask' ? -15.2 : -16.1);
      drawGlasses(id, false);
      c.restore();
      return;
    }

    if (kind === 'neck') {
      const [chain, gemCol] = NECK_COLOR[id] ?? ['#f4c430', '#38bdf8'];
      if (id === 'neck_pearl_strand') {
        // Icon chuỗi ngọc trai biển đông sáng bóng
        c.beginPath();
        c.ellipse(12, 9.8, 6.8, 7.2, 0, Math.PI * 0.08, Math.PI * 0.92);
        ink('#cbd5e1', 0.8);
        const pearlAngles = [0.14, 0.26, 0.38, 0.5, 0.62, 0.74, 0.86];
        for (const a of pearlAngles) {
          const px = 12 + Math.cos(Math.PI * a) * 6.8;
          const py = 9.8 + Math.sin(Math.PI * a) * 7.2;
          const pr = a === 0.5 ? 2.15 : Math.abs(a - 0.5) < 0.2 ? 1.85 : 1.55;
          oval(px, py, pr, pr, '#fffdf8', soft('#fffdf8', py - pr, py + pr, 6, -26), 0.45);
          dot(px - pr * 0.3, py - pr * 0.3, pr * 0.32, '#ffffff');
        }
        oval(12, 19.6, 1.3, 1.55, '#fffdf8', soft('#fffdf8', 18.0, 21.2, 6, -26), 0.42);
        dot(11.6, 19.1, 0.45, '#ffffff');
        return;
      }
      if (id === 'neck_ocean_heart') {
        // Icon Trái Tim Đại Dương Huyền Thoại lấp lánh hào quang lam ngọc
        c.save();
        c.shadowColor = '#38bdf8';
        c.shadowBlur = 2.6;
        c.beginPath();
        c.ellipse(12, 9.2, 6.2, 6.2, 0, Math.PI * 0.12, Math.PI * 0.88);
        ink('#e0f2fe', 1.1);
        shape(
          () => (
            M(12, 13.8),
            Q(15.2, 11.4, 16.4, 14.4),
            Q(16.6, 17.6, 12, 21.0),
            Q(7.4, 17.6, 7.6, 14.4),
            Q(8.8, 11.4, 12, 13.8)
          ),
          '#0284c7',
          vg(12.0, 21.0, [
            [0, '#67e8f9'],
            [0.45, '#0284c7'],
            [1, '#1e3a8a'],
          ]),
          0.65,
        );
        // Viền kim cương & ánh sao
        line(
          () => (
            M(12, 13.8),
            Q(15.2, 11.4, 16.4, 14.4),
            Q(16.6, 17.6, 12, 21.0),
            Q(7.4, 17.6, 7.6, 14.4),
            Q(8.8, 11.4, 12, 13.8)
          ),
          '#ffffff',
          0.42,
        );
        sparkle(10.2, 15.2, 1.7, '#ffffff');
        sparkle(16.2, 12.6, 1.2, '#67e8f9');
        c.restore();
        return;
      }
      if (id === 'neck_sun_crystal') {
        c.save();
        c.shadowColor = '#fb923c';
        c.shadowBlur = 2.6;
        c.beginPath();
        c.ellipse(12, 9.2, 6.2, 6.2, 0, Math.PI * 0.12, Math.PI * 0.88);
        ink('#fde047', 1.15);
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          line(() => (M(12 + Math.cos(a) * 2.5, 16.6 + Math.sin(a) * 2.5), Ln(12 + Math.cos(a) * 4.5, 16.6 + Math.sin(a) * 4.5)), '#fde047', 0.62);
        }
        oval(12, 16.6, 2.8, 2.8, '#fb7185', vg(13.8, 19.4, [[0, '#fef9c3'], [0.48, '#fb923c'], [1, '#e11d48']]), 0.58);
        sparkle(10.8, 15.6, 1.4, '#ffffff');
        c.restore();
        return;
      }
      c.beginPath();
      c.ellipse(12, 9.6, 6.2, 6.6, 0, Math.PI * 0.12, Math.PI * 0.88);
      ink(inkOf(chain), 1.35);
      c.beginPath();
      c.ellipse(12, 9.6, 6.2, 6.6, 0, Math.PI * 0.12, Math.PI * 0.88);
      ink(chain, 0.88);
      if (id === 'neck_shell') {
        shape(() => (M(12, 13.6), Q(16.0, 15.6, 15.2, 19.2), Q(12, 20.6, 8.8, 19.2), Q(8.0, 15.6, 12, 13.6)), gemCol, soft(gemCol, 13.6, 20.4, 28, -24), 0.56);
        for (const dx of [-1.6, 0, 1.6]) line(() => (M(12, 14.2), Ln(12 + dx, 19.2)), shade(gemCol, -34), 0.28);
      } else {
        shape(() => (M(12, 13.2), Ln(15.2, 16.8), Ln(12, 20.8), Ln(8.8, 16.8)), gemCol, soft(gemCol, 13.2, 20.8, 52, -32), 0.58);
        sparkle(10.8, 15.8, 1.4, '#ffffff');
      }
      return;
    }

    if (kind === 'ear') {
      const ec = EAR_COLOR[id] ?? '#f4c430';
      for (const sx of [7.6, 16.4]) {
        c.beginPath();
        c.arc(sx, 6.8, 2.0, Math.PI * 0.85, Math.PI * 2.15);
        ink('#f8fafc', 0.68);
        if (id === 'ear_coral_drop') {
          line(() => (M(sx, 8.6), Ln(sx, 16.2)), '#fb7185', 1.15);
          line(() => (M(sx, 11.4), Ln(sx - 2.3, 14.2)), '#f97316', 0.92);
          line(() => (M(sx, 12.2), Ln(sx + 2.3, 14.8)), '#fb7185', 0.92);
          oval(sx, 17.6, 1.9, 2.0, '#fffdf8', soft('#fffdf8', 15.6, 19.6, 6, -24), 0.46);
          dot(sx - 0.6, 16.9, 0.58, '#ffffff');
        } else if (id === 'ear_astral_drop') {
          c.beginPath();
          c.arc(sx, 11.4, 2.1, Math.PI * 0.35, Math.PI * 1.65);
          ink('#fde047', 1.15);
          line(() => (M(sx, 13.4), Ln(sx, 15.8)), '#e0f2fe', 0.62);
          sparkle(sx, 17.5, 3.0, '#67e8f9');
          dot(sx, 17.5, 0.95, '#ffffff');
        } else {
          line(() => (M(sx, 8.6), Ln(sx, 12.2)), ec, 0.68);
          if (id === 'ear_star') {
            sparkle(sx, 15.4, 3.4, ec);
            dot(sx, 15.4, 1.1, '#ffffff');
          } else if (id === 'ear_diamond' || id === 'ear_ruby') {
            shape(() => (M(sx, 11.8), Ln(sx + 2.6, 15.2), Ln(sx, 18.8), Ln(sx - 2.6, 15.2)), ec, soft(ec, 11.8, 18.8, 48, -28), 0.52);
            dot(sx - 0.8, 14.3, 0.65, '#ffffff');
          } else {
            oval(sx, 15.2, 2.6, 2.7, ec, soft(ec, 12.5, 18.0, 42, -26), 0.54);
            dot(sx - 0.9, 14.2, 0.75, '#ffffff');
          }
        }
      }
      return;
    }

    if (kind === 'top') {
      const preferFemale = id === 'top_hanbok_royal' || id === 'top_aurora_empress' || id === 'top_sakura_kimono';
      const patch = cosmeticPatch(id, preferFemale) ?? cosmeticPatch(id, !preferFemale);
      const mockLook: AvatarLook = {
        female: preferFemale,
        skin: '#fde6d4',
        eyes: '#0ea5e9',
        hair: { style: 'bald', color: '#5d3826' },
        top: patch?.top ?? { style: 'tee', color: '#0f9b8e', trim: '#ffffff' },
        inner: patch?.inner ?? '#fcfbf7',
        bottom: { style: 'none', color: '#000' },
        shoes: { style: 'none', color: '#000' },
        cape: patch?.cape,
      };
      const isLong = [
        'robe',
        'gown',
        'aodai',
        'dress',
        'sundress_daisy',
        'kimono_summer',
        'battledress',
        'hanbok',
        'sakura_kimono',
        'aurora_empress',
      ].includes(mockLook.top.style);
      c.save();
      c.translate(12, isLong ? 11.4 : 12.4);
      const sc = isLong ? 1.04 : 1.52;
      c.scale(sc, sc);
      c.translate(-CX, isLong ? -32.2 : -28.6);
      if (mockLook.cape) drawCape(mockLook, 'down', 0, 0);
      const st = mockLook.top.style;
      const sleeve =
        st === 'angler_vest' || st === 'sundress_daisy'
          ? mockLook.inner ?? '#ffffff'
          : st === 'bomber'
          ? mockLook.top.trim ?? '#f8fafc'
          : mockLook.top.color;
      both(() => {
        const shortEnd = st === 'tee' || st === 'hawaii' || st === 'angler_vest' || st === 'plaid_shirt' ? 27.8 : 30.4;
        drawTaperSeg(11.1, 25.0, 9.2, shortEnd, 1.08, 0.92, sleeve);
      });
      drawTop(mockLook, 'down');
      c.restore();
      return;
    }

    if (kind === 'bottom') {
      const patch = cosmeticPatch(id, false) ?? cosmeticPatch(id, true);
      const b = patch?.bottom ?? { style: 'pants', color: '#3f67a3' };
      const col = b.color;
      const trim = b.trim;
      if (b.style === 'mermaid_skirt') {
        const mg = vg(4.4, 20.6, [
          [0, '#5eead4'],
          [0.48, col],
          [0.82, '#0284c7'],
          [1, trim ?? '#f0abfc'],
        ]);
        shape(
          () => (M(7.6, 4.4), Ln(16.4, 4.4), Q(16.2, 11.8, 21.0, 18.8), Q(16.5, 21.2, 12, 19.2), Q(7.5, 21.2, 3.0, 18.8), Q(7.8, 11.8, 7.6, 4.4)),
          col,
          mg,
          0.6,
        );
        for (const px of [8.6, 10.3, 12, 13.7, 15.4]) dot(px, 5.2, 0.65, '#fffdf8');
        for (const [sx, sy] of [[10, 10.6], [14, 10.6], [12, 13.2]]) {
          c.beginPath();
          c.arc(sx, sy, 1.6, 0.15 * Math.PI, 0.85 * Math.PI);
          ink(rgba('#ffffff', 0.6), 0.42);
        }
        sparkle(8.4, 17.6, 1.2, '#ffffff');
        sparkle(16.2, 17.2, 1.0, '#fef08a');
      } else if (b.style === 'sunset_silk') {
        const sg = vg(4.8, 20.0, [
          [0, '#fde047'],
          [0.35, '#fb923c'],
          [0.72, '#fb7185'],
          [1, '#9d174d'],
        ]);
        shape(
          () => (M(6.8, 4.8), Ln(17.2, 4.8), Q(20.6, 11.8, 21.6, 18.8), Q(12, 21.0, 2.4, 18.8), Q(3.4, 11.8, 6.8, 4.8)),
          col,
          sg,
          0.6,
        );
        line(() => (M(6.8, 6.2), Ln(17.2, 6.2)), '#fde047', 1.0);
        line(() => (M(3.4, 17.8), Q(12, 20.2, 20.6, 17.8)), '#fde047', 0.85);
        sparkle(9.2, 12.6, 1.25, '#fffbeb');
        sparkle(15.6, 14.8, 1.1, '#fde047');
      } else if (b.style === 'nebula_skirt' || b.style === 'starfall_silk') {
        const ng = vg(4.8, 20.0, [
          [0, '#1e1b4b'],
          [0.42, '#4338ca'],
          [0.74, '#0284c7'],
          [1, '#e879f9'],
        ]);
        shape(
          () => (M(6.8, 4.8), Ln(17.2, 4.8), Q(20.6, 11.8, 21.6, 18.8), Q(12, 21.0, 2.4, 18.8), Q(3.4, 11.8, 6.8, 4.8)),
          col,
          ng,
          0.6,
        );
        line(() => (M(4.8, 14.0), Q(12, 11.2, 19.2, 15.2)), rgba('#67e8f9', 0.7), 1.1);
        line(() => (M(3.4, 18.0), Q(12, 20.2, 20.6, 18.0)), '#fde047', 0.72);
        sparkle(8.5, 11.8, 1.3, '#fef08a');
        sparkle(16.0, 13.8, 1.4, '#ffffff');
        sparkle(12.0, 16.4, 1.1, '#67e8f9');
      } else if (b.style === 'skirt' || b.style === 'denim_skirt' || b.style === 'plaid_skirt') {
        shape(
          () => (M(7.0, 5.2), Ln(17.0, 5.2), Q(20.0, 12.0, 21.0, 18.6), Q(12, 20.6, 3.0, 18.6), Q(4.0, 12.0, 7.0, 5.2)),
          col,
          soft(col, 5.2, 19.6, 30, -34),
          0.6,
        );
        if (b.style === 'denim_skirt') {
          line(() => (M(12, 5.8), Ln(12, 19.4)), shade(col, -36), 0.45);
          for (const yy of [8.2, 11.8, 15.4]) dot(12, yy, 0.52, '#e2c07a');
        } else if (b.style === 'plaid_skirt') {
          for (const [x0, x1] of [[9.0, 6.4], [12, 12], [15.0, 17.6]]) line(() => (M(x0, 5.8), Ln(x1, 18.8)), '#1e293b', 0.65);
          line(() => (M(5.0, 11.8), Q(12, 13.2, 19.0, 11.8)), '#1e293b', 0.85);
          line(() => (M(3.8, 16.2), Q(12, 18.0, 20.2, 16.2)), trim ?? '#fef08a', 0.72);
        } else {
          for (const [x0, x1] of [[9.0, 6.6], [12, 12], [15.0, 17.4]]) line(() => (M(x0, 6.4), Ln(x1, 18.6)), coolShadow(col, -34), 0.42);
          if (trim) line(() => (M(3.8, 17.4), Q(12, 19.4, 20.2, 17.4)), trim, 0.58);
        }
      } else if (b.style === 'waders') {
        shape(() => rr(7.6, 6.6, 8.8, 6.6, 1.1), col, soft(col, 6.6, 13.2, 24, -26), 0.58);
        for (const side of [-1, 1] as const) {
          c.save();
          if (side === 1) {
            c.translate(24, 0);
            c.scale(-1, 1);
          }
          line(() => (M(9.2, 2.4), Ln(9.4, 7.0)), shade(col, -25), 1.2);
          shape(() => rr(8.6, 6.4, 1.6, 1.4, 0.3), trim ?? '#d4a359', null, 0.34);
          shape(() => rr(7.4, 12.4, 4.1, 9.0, 1.1), col, soft(col, 12.4, 21.4, 20, -28), 0.58);
          shape(() => rr(7.8, 16.0, 3.3, 2.2, 0.5), shade(col, -24), null, 0.32);
          c.restore();
        }
      } else {
        const isShort = b.style === 'shorts' || b.style === 'beach_shorts' || b.style === 'sport_shorts';
        const h = isShort ? 10.6 : 16.8;
        shape(
          () => (M(6.0, 4.2), Ln(18.0, 4.2), Ln(19.0, 4.2 + h), Ln(13.2, 4.2 + h), Ln(12.0, 11.2), Ln(10.8, 4.2 + h), Ln(5.0, 4.2 + h)),
          col,
          soft(col, 4.2, 4.2 + h, 26, -30),
          0.6,
        );
        line(() => (M(6.2, 6.0), Ln(17.8, 6.0)), b.style === 'imperial_silk' ? '#f4c430' : shade(col, -34), b.style === 'imperial_silk' ? 1.1 : 0.42);
        if (b.style === 'ripped_jeans') {
          for (const rx of [6.4, 14.0]) {
            shape(() => rr(rx, 12.4, 3.4, 2.2, 0.5), '#fde6d4', null, 0.3);
            line(() => (M(rx + 0.3, 13.1), Ln(rx + 3.1, 13.1)), '#ffffff', 0.42);
            line(() => (M(rx + 0.4, 14.0), Ln(rx + 3.0, 14.0)), '#ffffff', 0.42);
          }
        } else if (b.style === 'sport_shorts') {
          line(() => (M(6.2, 5.2), Ln(5.4, 13.8)), trim ?? '#38bdf8', 0.9);
          line(() => (M(17.8, 5.2), Ln(18.6, 13.8)), trim ?? '#38bdf8', 0.9);
          line(() => (M(5.2, 13.8), Ln(10.6, 13.8)), '#ffffff', 0.62);
          line(() => (M(13.4, 13.8), Ln(18.8, 13.8)), '#ffffff', 0.62);
        } else if (b.style === 'imperial_silk') {
          dot(12, 6.0, 0.95, '#10b981');
          line(() => (M(5.3, 19.2), Ln(10.7, 19.2)), '#f4c430', 1.35);
          line(() => (M(13.3, 19.2), Ln(18.7, 19.2)), '#f4c430', 1.35);
        } else if (trim) {
          line(() => (M(5.3, 4.2 + h - 1.4), Ln(10.6, 4.2 + h - 1.4)), trim, 0.82);
          line(() => (M(13.4, 4.2 + h - 1.4), Ln(18.7, 4.2 + h - 1.4)), trim, 0.82);
        }
      }
      return;
    }

    if (kind === 'shoes') {
      const patch = cosmeticPatch(id, false) ?? cosmeticPatch(id, true);
      const sh = patch?.shoes ?? { style: 'shoes', color: '#f8d247' };
      const col = sh.color;
      const drawOne = (ox: number, oy: number) => {
        c.save();
        c.translate(ox, oy);
        if (sh.style === 'rain_boots' || sh.style === 'boots' || sh.style === 'arctic_boots') {
          shape(() => rr(-3.2, -6.2, 5.2, 8.6, 1.2), col, soft(col, -6.2, 2.4, 32, -26), 0.58);
          oval(0.5, 3.0, 4.4, 2.1, col, soft(col, 1, 5, 28, -28), 0.58);
          line(() => (M(-3.6, 4.5), Q(0.6, 5.6, 4.6, 4.5)), sh.style === 'arctic_boots' ? '#e2e8f0' : '#292228', 0.92);
          if (sh.style === 'rain_boots') {
            shape(() => rr(-3.4, -6.4, 5.6, 1.5, 0.5), shade(col, -28), null, 0.38);
            line(() => (M(-1.6, -4.4), Ln(-1.6, 0.6)), rgba('#ffffff', 0.65), 0.68);
          } else if (sh.style === 'arctic_boots') {
            for (const dx of [-2.0, -0.5, 1.1]) oval(dx, -5.8, 1.7, 1.35, '#ffffff', soft('#ffffff', -7.2, -4.4, 4, -18), 0.42);
            line(() => (M(-1.6, -2.2), Ln(0.6, -0.8)), '#ffffff', 0.45);
            line(() => (M(0.6, -2.2), Ln(-1.6, -0.8)), '#ffffff', 0.45);
          }
        } else if (sh.style === 'shark_slides') {
          shape(() => (M(-0.4, -0.8), Q(0.6, -4.2, 2.4, -0.6)), '#0284c7', null, 0.46);
          oval(0, 1.8, 5.0, 2.7, col, soft(col, -1.0, 4.6, 28, -24), 0.58);
          line(() => (M(-2.6, 3.4), Ln(-1.4, 2.0), Ln(0, 3.4), Ln(1.4, 2.0), Ln(2.6, 3.4)), '#ffffff', 0.72);
          dot(-1.6, 0.6, 0.6, '#1e2230');
          dot(1.6, 0.6, 0.6, '#1e2230');
        } else if (sh.style === 'neon_sneaker') {
          oval(0, 1.8, 4.9, 2.8, col, soft(col, -1.0, 4.6, 20, -22), 0.58);
          line(() => (M(-4.5, 3.8), Q(0, 5.1, 4.5, 3.8)), '#00f5d4', 1.15);
          line(() => (M(-3.0, 2.2), Ln(0.2, 0.4), Ln(3.0, 2.4)), '#f43f5e', 0.92);
        } else if (sh.style === 'pearl_heels') {
          oval(0, 2.2, 4.6, 2.2, col, soft(col, 0, 4.4, 16, -24), 0.54);
          line(() => (M(-4.0, 3.6), Q(0, 4.6, 4.0, 3.6)), '#f472b6', 0.72);
          for (const dx of [-2.2, -0.7, 0.8]) dot(dx, -0.6, 0.72, '#ffffff');
          dot(2.2, 1.4, 0.88, '#f472b6');
        } else if (sh.style === 'hermes_wings') {
          shape(() => (M(-1.6, 0.4), Q(-5.8, -2.4, -6.2, -5.6), Q(-3.4, -3.4, -2.8, -1.6), Q(-1.6, -1.0, -0.4, 0.8)), '#ffffff', soft('#ffffff', -5.6, 0.8, 6, -24), 0.48);
          oval(0.4, 2.0, 4.6, 2.6, col, soft(col, -0.8, 4.6, 42, -26), 0.56);
          line(() => (M(-3.8, 4.0), Q(0.4, 5.1, 4.4, 4.0)), '#b45309', 0.8);
        } else if (sh.style === 'sunset_sandals') {
          oval(0, 2.6, 4.9, 2.1, '#f59e0b', vg(0.5, 4.7, [[0, '#fde047'], [1, '#be123c']]), 0.56);
          line(() => (M(-3.2, 1.8), Q(0, -1.8, 3.2, 1.8)), '#fde047', 1.15);
          line(() => (M(-2.4, -0.4), Ln(2.4, -2.6)), '#fb7185', 0.72);
          line(() => (M(2.4, -0.4), Ln(-2.4, -2.6)), '#fb7185', 0.72);
          dot(0, 0.1, 0.82, '#fb7185');
          sparkle(0, 0.1, 0.85, '#ffffff');
        } else if (sh.style === 'starlight_boots') {
          const bg = vg(-6.2, 4.8, [
            [0, '#1e1b4b'],
            [0.48, '#4c1d95'],
            [0.85, '#1d4ed8'],
            [1, '#22d3ee'],
          ]);
          shape(() => rr(-3.2, -6.0, 5.2, 8.4, 1.2), '#312e81', bg, 0.58);
          oval(0.5, 3.0, 4.4, 2.1, '#312e81', bg, 0.58);
          line(() => (M(-3.6, 4.5), Q(0.6, 5.6, 4.6, 4.5)), '#67e8f9', 0.96);
          shape(() => rr(-3.4, -6.2, 5.6, 1.35, 0.45), '#fde047', null, 0.34);
          sparkle(-0.6, -2.0, 1.25, '#ffffff');
        } else if (sh.style === 'aurora_royal') {
          const ag = vg(-1.4, 4.8, [
            [0, '#f0fdfa'],
            [0.45, '#67e8f9'],
            [0.8, '#c084fc'],
            [1, '#f472b6'],
          ]);
          oval(0, 1.8, 4.8, 2.7, col, ag, 0.56);
          line(() => (M(-4.3, 3.8), Q(0, 5.0, 4.3, 3.8)), '#fde047', 0.85);
          sparkle(1.8, 0.6, 1.4, '#ffffff');
        } else if (sh.style === 'canvas') {
          oval(0, 1.8, 4.8, 2.8, col, soft(col, -1.0, 4.6, 14, -22), 0.58);
          oval(2.8, 2.2, 2.0, 1.5, '#ffffff', null, 0.4);
          line(() => (M(-4.4, 3.8), Q(0, 5.0, 4.4, 3.8)), '#ffffff', 1.0);
          line(() => (M(-4.0, 4.3), Q(0, 5.3, 4.0, 4.3)), '#78350f', 0.42);
        } else if (sh.style === 'sandals') {
          oval(0, 2.8, 5.0, 2.0, shade(col, -30), null, 0.56);
          line(() => (M(-3.2, 2.0), Q(0, -1.6, 3.4, 2.0)), col, 1.2);
          dot(0, 0.0, 0.72, '#f4c430');
        } else {
          oval(0, 1.8, 4.8, 2.8, col, soft(col, -1.0, 4.6, 30, -26), 0.58);
          line(() => (M(-4.4, 3.8), Q(0, 5.0, 4.4, 3.8)), sh.style === 'sneakers' ? '#f8fafc' : shade(col, -48), 0.92);
          dot(-1.6, 0.8, 0.78, rgba('#ffffff', 0.75));
        }
        c.restore();
      };
      drawOne(8.2, 13.0);
      drawOne(15.6, 14.8);
    }
  } finally {
    c.restore();
    c = prev;
  }
}

// ---------------------------------------------------------------- tương thích viền (NO-OP!) & sprite sheet

export const outlineT = (res: number) => Math.max(1, Math.round(res * 0.25));

/**
 * Giữ export tương thích nhưng KHÔNG dập viền đen dày kiểu sticker nữa!
 * Nhân vật mới dùng lineart màu vector trực tiếp siêu mượt.
 */
export function outlineFrame(
  _cx: Ctx,
  _x0: number,
  _y0: number,
  _w: number,
  _h: number,
  _t = 1,
  _col = PLUM_INK,
) {
  // Cố ý để trống (no-op) để giữ nguyên đường nét vector anime thanh thoát.
}

export const AVATAR_DIRS: Dir[] = ['down', 'up', 'side'];

/** Vẽ cả sprite sheet 9 khung (down/up/side × 3) ở độ phân giải res (mặc định AVATAR_RES = 6 => 180×276px/khung) */
export function drawAvatarSheet(cx: Ctx, look: AvatarLook, res = AVATAR_RES) {
  const fw = FRAME_W * res;
  const fh = FRAME_H * res;
  cx.clearRect(0, 0, fw * 9, fh);
  AVATAR_DIRS.forEach((d, di) => {
    for (let f = 0; f < 3; f++) {
      const ox = (di * 3 + f) * fw;
      drawAvatar(cx, ox, 0, look, d, f, res);
    }
  });
}

/** Toạ độ các khung trên sprite sheet (pixel texture, đã nhân res) */
export const avatarFrames = (res = AVATAR_RES) =>
  AVATAR_DIRS.flatMap((d, di) =>
    [0, 1, 2].map((f) => ({
      name: `${d}_${f}`,
      x: (di * 3 + f) * FRAME_W * res,
      y: 0,
      w: FRAME_W * res,
      h: FRAME_H * res,
    })),
  );
