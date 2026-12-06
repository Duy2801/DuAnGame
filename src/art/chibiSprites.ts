import { NPC_LOOKS, type AvatarLook, type HairStyle } from './avatar';
import type { CosmeticKind } from '../game/config/shops';

/**
 * Hệ thống nhân vật 2D Chibi Anime minh họa chất lượng studio (MapleStory × Blue Archive SD × Cozy Fishing)
 * Toàn bộ 15 sprite PNG trong suốt (384×480, căn chân chuẩn 95.5%) nằm tại public/assets/chars/*.png
 */

export type PlayableChibiId =
  | 'f_lotus'
  | 'f_angler'
  | 'f_sailor'
  | 'f_rainy'
  | 'f_kimono'
  | 'f_cozy'
  | 'm_angler'
  | 'm_sailor'
  | 'm_rainy'
  | 'm_aloha'
  | 'm_captain'
  | 'm_casual';

export type NpcChibiId = 'npc_fisher' | 'npc_stylist' | 'npc_boatman';
export type ChibiSpriteId = PlayableChibiId | NpcChibiId;

export const PLAYABLE_CHIBI_IDS: PlayableChibiId[] = [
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
];

const PLAYABLE_CHIBI_SET = new Set<ChibiSpriteId>(PLAYABLE_CHIBI_IDS);

export const ALL_CHIBI_IDS: ChibiSpriteId[] = [
  ...PLAYABLE_CHIBI_IDS,
  'npc_fisher',
  'npc_stylist',
  'npc_boatman',
];

export const chibiSpriteUrl = (id: ChibiSpriteId): string => `./assets/chars/${id}.png`;

export const chibiBaseSpriteUrl = (id: ChibiSpriteId): string | null =>
  PLAYABLE_CHIBI_SET.has(id) ? `./assets/chars/base_${id}.png` : null;

export const chibiBackSpriteUrl = (id: ChibiSpriteId): string | null =>
  PLAYABLE_CHIBI_SET.has(id) ? `./assets/chars/${id}_back.png` : null;

export function isPlayableChibiId(id?: string | null): id is PlayableChibiId {
  return Boolean(id && PLAYABLE_CHIBI_SET.has(id as ChibiSpriteId));
}

export function isNpcSprite(id?: string | null): id is NpcChibiId {
  return id === 'npc_fisher' || id === 'npc_stylist' || id === 'npc_boatman';
}

export interface ChibiModelDef {
  id: PlayableChibiId;
  gender: 'm' | 'f';
  name: string;
  tag: string;
  desc: string;
  accent: string;
  /** Bộ hairStyle + trang phục khởi đầu đồng bộ khi chọn mẫu nhân vật này */
  hairStyle: HairStyle;
  hair: number;
  eyes: number;
  slots: Partial<Record<CosmeticKind, string | null>>;
}

/** 12 mẫu nhân vật 2D Chibi Anime siêu dễ thương (6 Nữ + 6 Nam) */
export const CHIBI_MODELS: ChibiModelDef[] = [
  // ---- 6 MẪU NỮ ----
  {
    id: 'f_lotus',
    gender: 'f',
    name: 'Nàng Thơ Đầm Sen',
    tag: '🌸 Duyên dáng',
    desc: 'Mũ rơm ruy-băng san hô, váy yếm hoa cúc vàng bơ & mái tóc nâu sóng bồng bềnh.',
    accent: '#fbbf24',
    hairStyle: 'wave',
    hair: 0,
    eyes: 2,
    slots: {
      hat: 'hat_sunhat_ribbon',
      top: 'top_sundress_daisy',
      bottom: 'bottom_denim_skirt',
      shoes: 'shoes_sandals',
      face: null,
      back: 'back_creel',
      neck: 'neck_shell',
    },
  },
  {
    id: 'f_angler',
    gender: 'f',
    name: 'Nữ Cần Thủ Năng Động',
    tag: '🎣 Chuẩn bài',
    desc: 'Mũ bucket xanh rêu gắn mồi cá, áo ghile nhiều túi & ủng vàng lấp lánh.',
    accent: '#34d399',
    hairStyle: 'bob',
    hair: 2,
    eyes: 1,
    slots: {
      hat: 'hat_bucket_angler',
      top: 'top_angler_vest',
      bottom: 'bottom_beach_shorts',
      shoes: 'shoes_rain_boots',
      face: null,
      back: 'back_creel',
      neck: null,
    },
  },
  {
    id: 'f_sailor',
    gender: 'f',
    name: 'Thủy Thủ Vịnh Xanh',
    tag: '⚓ Ngọt ngào',
    desc: 'Tóc hai bím hồng đào, mũ nồi thủy thủ & đồng phục hải quân thắt nơ san hô.',
    accent: '#f472b6',
    hairStyle: 'twintails',
    hair: 6,
    eyes: 1,
    slots: {
      hat: 'hat_cap',
      top: 'top_sailor',
      bottom: 'bottom_skirt',
      shoes: 'shoes_loafers',
      face: null,
      back: 'back_tackle_pack',
      neck: 'neck_shell',
    },
  },
  {
    id: 'f_rainy',
    gender: 'f',
    name: 'Cô Bé Áo Mưa Vàng',
    tag: '🌧️ Đáng yêu',
    desc: 'Áo mưa vàng túi hình ếch siêu cưng & ủng chống nước sẵn sàng săn cá ngày mưa.',
    accent: '#facc15',
    hairStyle: 'short',
    hair: 0,
    eyes: 0,
    slots: {
      hat: null,
      top: 'top_raincoat',
      bottom: 'bottom_beach_shorts',
      shoes: 'shoes_rain_boots',
      face: null,
      back: 'back_tackle_pack',
      neck: null,
    },
  },
  {
    id: 'f_kimono',
    gender: 'f',
    name: 'Yukata Anh Đào',
    tag: '🌺 Lễ hội',
    desc: 'Tóc hime đen ánh lam cài hoa anh đào & yukata xanh thiên thanh thắt nơ obi hồng.',
    accent: '#a78bfa',
    hairStyle: 'hime',
    hair: 1,
    eyes: 3,
    slots: {
      hat: 'hat_bow',
      top: 'top_kimono_summer',
      bottom: 'bottom_skirt',
      shoes: 'shoes_sandals',
      face: null,
      back: null,
      neck: null,
    },
  },
  {
    id: 'f_cozy',
    gender: 'f',
    name: 'Ngọt Ngào Ngày Đông',
    tag: '❄️ Ấm áp',
    desc: 'Tóc bạc bồng bềnh, mũ len quả bông đỏ mận & áo len dệt thừng cổ lọ cực xinh.',
    accent: '#38bdf8',
    hairStyle: 'long',
    hair: 4,
    eyes: 1,
    slots: {
      hat: 'hat_beanie',
      top: 'top_cozy_knit',
      bottom: 'bottom_skirt',
      shoes: 'shoes_boots',
      face: null,
      back: null,
      neck: null,
    },
  },

  // ---- 6 MẪU NAM ----
  {
    id: 'm_angler',
    gender: 'm',
    name: 'Cần Thủ Chuyên Nghiệp',
    tag: '🎣 Chuẩn bài',
    desc: 'Mũ bucket xanh ô-liu gắn phao câu, áo ghile đa túi & ủng vàng vượt mọi bờ hồ.',
    accent: '#34d399',
    hairStyle: 'short',
    hair: 0,
    eyes: 0,
    slots: {
      hat: 'hat_bucket_angler',
      top: 'top_angler_vest',
      bottom: 'bottom_waders',
      shoes: 'shoes_rain_boots',
      face: null,
      back: 'back_creel',
      neck: null,
    },
  },
  {
    id: 'm_sailor',
    gender: 'm',
    name: 'Thủy Thủ Vịnh Xanh',
    tag: '⚓ Biển cả',
    desc: 'Mũ lưỡi trai mỏ neo vàng, áo cổ thủy thủ thắt khăn san hô & giày thể thao năng động.',
    accent: '#38bdf8',
    hairStyle: 'swept',
    hair: 2,
    eyes: 1,
    slots: {
      hat: 'hat_cap',
      top: 'top_sailor',
      bottom: 'bottom_beach_shorts',
      shoes: 'shoes_sneaker',
      face: null,
      back: 'back_tackle_pack',
      neck: 'neck_shell',
    },
  },
  {
    id: 'm_rainy',
    gender: 'm',
    name: 'Ngày Mưa Rực Rỡ',
    tag: '🌧️ Ấm áp',
    desc: 'Kính tròn trí thức, áo mưa vàng có móc cá nhỏ & ủng chống nước cực dễ thương.',
    accent: '#facc15',
    hairStyle: 'bob',
    hair: 1,
    eyes: 2,
    slots: {
      hat: null,
      top: 'top_raincoat',
      bottom: 'bottom_jeans',
      shoes: 'shoes_rain_boots',
      face: 'face_round',
      back: 'back_tackle_pack',
      neck: null,
    },
  },
  {
    id: 'm_aloha',
    gender: 'm',
    name: 'Kỳ Nghỉ San Hô',
    tag: '🏝️ Nhiệt đới',
    desc: 'Mũ cói đi biển, áo sơ mi Hawaii hoa dâm bụt xanh ngọc & dép xăng-đan mát mẻ.',
    accent: '#2dd4bf',
    hairStyle: 'spiky',
    hair: 2,
    eyes: 2,
    slots: {
      hat: 'hat_straw',
      top: 'top_hawaii',
      bottom: 'bottom_beach_shorts',
      shoes: 'shoes_sandals',
      face: null,
      back: null,
      neck: 'neck_shell',
    },
  },
  {
    id: 'm_captain',
    gender: 'm',
    name: 'Thuyền Trưởng Hải Đăng',
    tag: '🧭 Lịch lãm',
    desc: 'Mũ thuyền trưởng viền vàng, áo khoác hải quân hai hàng cúc đồng oai phong cực cưng.',
    accent: '#60a5fa',
    hairStyle: 'wolf',
    hair: 4,
    eyes: 1,
    slots: {
      hat: 'hat_captain',
      top: 'top_captain_coat',
      bottom: 'bottom_jeans',
      shoes: 'shoes_boots',
      face: null,
      back: null,
      neck: null,
    },
  },
  {
    id: 'm_casual',
    gender: 'm',
    name: 'Cần Thủ Thanh Bình',
    tag: '☁️ Thư giãn',
    desc: 'Áo hoodie xanh pastel gắn huy hiệu chú cá cười, quần short jean & giày sneaker trẻ trung.',
    accent: '#7dd3fc',
    hairStyle: 'wolf',
    hair: 0,
    eyes: 0,
    slots: {
      hat: null,
      top: 'top_hoodie',
      bottom: 'bottom_beach_shorts',
      shoes: 'shoes_sneaker',
      face: null,
      back: 'back_tackle_pack',
      neck: null,
    },
  },
];

export const CHIBI_MODEL_BY_ID: Record<PlayableChibiId, ChibiModelDef> = Object.fromEntries(
  CHIBI_MODELS.map((m) => [m.id, m]),
) as Record<PlayableChibiId, ChibiModelDef>;

export interface ChibiToneDef {
  id: number;
  name: string;
  swatch: string;
  filter: string;
}

/** @deprecated Đã bỏ tùy chọn sắc thái ánh sáng — giữ stub tương thích */
export const CHIBI_TONES: ChibiToneDef[] = [
  { id: 0, name: 'Tự nhiên', swatch: '#f8fafc', filter: 'none' },
];

/** @deprecated Luôn trả về 'none' để giữ nguyên màu minh họa gốc */
export const chibiToneFilter = (_toneIndex?: number): string => 'none';

/** Vùng cắt chân dung khuôn mặt (tọa độ chuẩn hóa 0..1 trên ảnh 384×480) để Avatar tròn HUD & Thẻ nhân vật căn mắt chuẩn tuyệt đối */
export const CHIBI_HEAD_CROP: Record<ChibiSpriteId, [number, number, number, number]> = {
  f_lotus: [0.16, 0.08, 0.68, 0.54],
  f_angler: [0.18, 0.06, 0.64, 0.52],
  f_sailor: [0.17, 0.05, 0.66, 0.52],
  f_rainy: [0.19, 0.05, 0.62, 0.50],
  f_kimono: [0.18, 0.04, 0.64, 0.52],
  f_cozy: [0.19, 0.08, 0.62, 0.50],
  m_angler: [0.17, 0.06, 0.66, 0.52],
  m_sailor: [0.18, 0.05, 0.64, 0.52],
  m_rainy: [0.17, 0.04, 0.66, 0.52],
  m_aloha: [0.17, 0.06, 0.66, 0.52],
  m_captain: [0.17, 0.05, 0.66, 0.52],
  m_casual: [0.18, 0.05, 0.64, 0.52],
  npc_fisher: [0.17, 0.06, 0.66, 0.52],
  npc_stylist: [0.17, 0.05, 0.66, 0.52],
  npc_boatman: [0.18, 0.05, 0.64, 0.52],
};

/** Vùng cắt chân dung chuẩn cho 12 mẫu nhân vật gốc `base_*.png` (giữ đủ không gian phía trên cho mũ/vương miện và phía dưới cho vòng cổ/cổ áo) */
export const CHIBI_BASE_HEAD_CROP: Record<PlayableChibiId, [number, number, number, number]> = {
  f_lotus: [0.17, 0.02, 0.66, 0.50],
  f_angler: [0.18, 0.02, 0.64, 0.49],
  f_sailor: [0.16, 0.03, 0.68, 0.52],
  f_rainy: [0.15, 0.04, 0.68, 0.53],
  f_kimono: [0.16, 0.03, 0.68, 0.53],
  f_cozy: [0.17, 0.03, 0.66, 0.51],
  m_angler: [0.16, 0.03, 0.68, 0.52],
  m_sailor: [0.17, 0.04, 0.66, 0.51],
  m_rainy: [0.14, 0.04, 0.72, 0.55],
  m_aloha: [0.17, 0.05, 0.66, 0.51],
  m_captain: [0.16, 0.05, 0.68, 0.52],
  m_casual: [0.15, 0.05, 0.70, 0.54],
};

/** Ánh xạ tên key NPC ngoài thế giới sang sprite chibi 2D minh họa tương ứng */
export const NPC_KEY_TO_CHIBI: Record<string, ChibiSpriteId> = {
  npc_fisher: 'npc_fisher',
  npc_elder: 'npc_fisher',
  npc_rancher: 'npc_fisher',
  npc_stylist: 'npc_stylist',
  npc_hatter: 'npc_stylist',
  npc_baker: 'npc_stylist',
  npc_flower: 'f_lotus',
  npc_boatman: 'npc_boatman',
  npc_fishmonger: 'f_cozy',
  npc_gachamaster: 'm_captain',
  npc_enchanter: 'f_kimono',
  npc_rodsmith: 'm_aloha',
  npc_questkeeper: 'f_angler',
  npc_rankmaster: 'm_sailor',
  npc_sailor: 'npc_boatman',
  npc_smith: 'npc_boatman',
  npc_carpenter: 'm_angler',
  npc_villager: 'f_lotus',
  npc_villager2: 'f_sailor',
  npc_villager3: 'm_aloha',
  npc_kid: 'f_rainy',
  npc_kid2: 'm_rainy',
  npc_healer: 'f_kimono',
  npc_merchant: 'f_cozy',
  npc_jeweler: 'm_captain',
  npc_blacksmith: 'npc_boatman',
  npc_armorer: 'm_captain',
  npc_alchemist: 'f_cozy',
  npc_guild: 'npc_fisher',
  npc_guard: 'm_captain',
  folk_angler: 'm_angler',
  folk_boy: 'm_aloha',
  folk_girl: 'f_sailor',
  folk_lady: 'f_kimono',
  folk_gent: 'm_captain',
  folk_farmer: 'm_casual',
  folk_miner: 'npc_boatman',
  folk_rookie: 'm_rainy',
  folk_huntress: 'f_angler',
};

/** Bảng tham chiếu nhanh đối tượng NPC_LOOKS -> ChibiSpriteId */
const NPC_LOOK_REF_MAP = new WeakMap<AvatarLook, ChibiSpriteId>();
for (const [k, lookObj] of Object.entries(NPC_LOOKS)) {
  const mapped = NPC_KEY_TO_CHIBI[k];
  if (mapped) NPC_LOOK_REF_MAP.set(lookObj, mapped);
}

/** Kiểm tra xem `look` có thuộc NPC / cư dân tĩnh hay không (để giữ nguyên sprite NPC gốc sắc nét) */
export function isNpcLook(look?: AvatarLook | null, explicitKey?: string): boolean {
  if (explicitKey && (isNpcSprite(explicitKey) || explicitKey in NPC_KEY_TO_CHIBI)) return true;
  if (!look) return false;
  return Boolean(NPC_LOOK_REF_MAP.has(look) || look.beard);
}

/**
 * Xác định danh tính nhân vật 2D Chibi vĩnh viễn.
 * TUYỆT ĐỐI KHÔNG đọc `look.top`, `look.hat`, `look.face`, `look.bottom` hay `look.shoes`
 * để đổi nhân vật — trang phục chỉ được mặc chồng lên chính nhân vật này qua Paper-Doll!
 * Thứ tự ưu tiên: explicitKey -> NPC_LOOK_REF_MAP -> look.beard -> look.chibiId -> fallback cố định theo female + hair.style.
 */
export function resolveChibiId(look?: AvatarLook | null, explicitKey?: string): ChibiSpriteId {
  if (explicitKey) {
    if (explicitKey in CHIBI_HEAD_CROP) return explicitKey as ChibiSpriteId;
    if (explicitKey in NPC_KEY_TO_CHIBI) return NPC_KEY_TO_CHIBI[explicitKey];
  }
  if (!look) return 'm_angler';

  const byNpcRef = NPC_LOOK_REF_MAP.get(look);
  if (byNpcRef) return byNpcRef;

  // Nhận diện NPC có râu (Ông Năm / Thuyền Trưởng NPC)
  if (look.beard) return 'npc_fisher';

  // Danh tính nhân vật cố định gắn với tài khoản
  if (look.chibiId && isPlayableChibiId(look.chibiId)) {
    return look.chibiId;
  }

  // Fallback tất định chỉ dựa trên giới tính + kiểu tóc (không bao giờ phụ thuộc trang phục!)
  const hairStyle: string = look.hair?.style ?? 'short';
  if (look.female) {
    if (hairStyle === 'hime') return 'f_kimono';
    if (hairStyle === 'twintails' || hairStyle === 'ponytail') return 'f_sailor';
    if (hairStyle === 'bob') return 'f_angler';
    if (hairStyle === 'short' || hairStyle === 'sidebraid' || hairStyle === 'bun') return 'f_rainy';
    if (hairStyle === 'long' || hairStyle === 'wolf' || hairStyle === 'spiky' || hairStyle === 'swept') {
      return 'f_cozy';
    }
    return 'f_lotus';
  }

  if (hairStyle === 'spiky') return 'm_aloha';
  if (hairStyle === 'swept' || hairStyle === 'wave') return 'm_sailor';
  if (hairStyle === 'bob' || hairStyle === 'ponytail') return 'm_rainy';
  if (hairStyle === 'long' || hairStyle === 'hime') return 'm_captain';
  if (hairStyle === 'wolf') return 'm_casual';
  return 'm_angler';
}

// ---------------------------------------------------------------- Bộ nhớ đệm tải ảnh PNG siêu mượt

const imgCache = new Map<ChibiSpriteId, HTMLImageElement>();
const imgLoaded = new Set<ChibiSpriteId>();
const waiters = new Map<ChibiSpriteId, Set<() => void>>();

const baseImgCache = new Map<PlayableChibiId, HTMLImageElement>();
const baseImgLoaded = new Set<PlayableChibiId>();
const baseWaiters = new Map<PlayableChibiId, Set<() => void>>();

const backImgCache = new Map<ChibiSpriteId, HTMLImageElement>();
const backImgLoaded = new Set<ChibiSpriteId>();
const backWaiters = new Map<ChibiSpriteId, Set<() => void>>();

/** Lấy ảnh PNG nhân vật gốc không trang phục (`base_<id>.png`) cho Paper-Doll 12 nhân vật người chơi */
export function getChibiBaseImage(id: ChibiSpriteId, onReady?: () => void): HTMLImageElement | null {
  if (!isPlayableChibiId(id)) return null;
  const existing = baseImgCache.get(id);
  if (existing && baseImgLoaded.has(id) && existing.naturalWidth > 0) {
    return existing;
  }
  if (onReady) {
    let set = baseWaiters.get(id);
    if (!set) {
      set = new Set();
      baseWaiters.set(id, set);
    }
    set.add(onReady);
  }
  if (!existing && typeof Image !== 'undefined') {
    const url = chibiBaseSpriteUrl(id);
    if (!url) return null;
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      baseImgLoaded.add(id);
      const set = baseWaiters.get(id);
      if (set) {
        baseWaiters.delete(id);
        set.forEach((fn) => fn());
      }
    };
    img.onerror = () => {
      baseWaiters.delete(id);
    };
    img.src = url;
    baseImgCache.set(id, img);
  }
  return null;
}

/** Lấy ảnh PNG mặt trước đã cache (tự kích tải nếu chưa có và gọi onReady ngay khi sẵn sàng) */
export function getChibiImage(id: ChibiSpriteId, onReady?: () => void): HTMLImageElement | null {
  const existing = imgCache.get(id);
  if (existing && imgLoaded.has(id) && existing.naturalWidth > 0) {
    return existing;
  }
  if (onReady) {
    let set = waiters.get(id);
    if (!set) {
      set = new Set();
      waiters.set(id, set);
    }
    set.add(onReady);
  }
  if (!existing && typeof Image !== 'undefined') {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      imgLoaded.add(id);
      const set = waiters.get(id);
      if (set) {
        waiters.delete(id);
        set.forEach((fn) => fn());
      }
    };
    img.onerror = () => {
      waiters.delete(id);
    };
    img.src = chibiSpriteUrl(id);
    imgCache.set(id, img);
  }
  return null;
}

/** Lấy ảnh PNG góc nhìn sau lưng (`*_back.png`) đã cache (chỉ dùng cho NPC/fallback tĩnh) */
export function getChibiBackImage(id: ChibiSpriteId, onReady?: () => void): HTMLImageElement | null {
  const url = chibiBackSpriteUrl(id);
  if (!url) return null;

  const existing = backImgCache.get(id);
  if (existing && backImgLoaded.has(id) && existing.naturalWidth > 0) {
    return existing;
  }
  if (onReady) {
    let set = backWaiters.get(id);
    if (!set) {
      set = new Set();
      backWaiters.set(id, set);
    }
    set.add(onReady);
  }
  if (!existing && typeof Image !== 'undefined') {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      backImgLoaded.add(id);
      const set = backWaiters.get(id);
      if (set) {
        backWaiters.delete(id);
        set.forEach((fn) => fn());
      }
    };
    img.onerror = () => {
      backWaiters.delete(id);
    };
    img.src = url;
    backImgCache.set(id, img);
  }
  return null;
}

/** Tải trước toàn bộ 12 mannequin gốc `base_*.png` + 15 sprite NPC/nhân vật để đổi đồ & chuyển hướng mượt tức thì */
export function preloadChibiSprites() {
  if (typeof Image === 'undefined') return;
  for (const id of PLAYABLE_CHIBI_IDS) getChibiBaseImage(id);
  for (const id of ALL_CHIBI_IDS) getChibiImage(id);
}
