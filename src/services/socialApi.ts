import { lookOf, type AvatarLook, type HairStyle } from '../art/avatar';
import { CHIBI_MODELS, isPlayableChibiId, type PlayableChibiId } from '../art/chibiSprites';
import { ALL_FISH_SPECIES } from '../game/config/fishingZones';
import { FISH_BY_ID, fishKg } from '../game/config/life';
import { fitsGender, ROD_BY_ID } from '../game/config/shops';
import { TITLE_BY_ID } from '../game/config/titles';
import { FISH_BOT_NAMES } from '../game/logic/fishrank';
import { inferDefaultChibiId, isPlayableChibiIdForGender, resolveProfileChibiId } from '../game/logic/player';
import { getRankedLeagueInfo } from '../game/logic/tournaments';
import type { CaughtFish, FishMutationId, GameState, RodEnchantId, TrophyMomentKind } from '../game/types';
import { WEEK_MS, hashStr, mulberry32, weekKey, weekStart } from '../game/utils';
import { useGame } from '../store';
import { ONLINE } from './config';
import { db, getActiveUser, useOnline } from './online';

// ============================================================================
// 🌐 SOCIAL API — BẢNG XẾP HẠNG CHI TIẾT, HỒ SƠ CẦN THỦ, KẾT BẠN & THẢ TIM
// Hỗ trợ đồng bộ mượt mà cả 2 chế độ: Supabase RPC Online & Hybrid/Offline Local
// ============================================================================

export type RichBoardKind = 'points' | 'biggest' | 'rare' | 'species' | 'level';

export type FriendStatus = 'self' | 'none' | 'pending_sent' | 'pending_received' | 'accepted';

export type CosmeticSlotKey =
  | 'hat'
  | 'top'
  | 'bottom'
  | 'shoes'
  | 'back'
  | 'face'
  | 'neck'
  | 'ear'
  | 'wings'
  | 'pet';

export type EquippedCosmeticsMap = Record<CosmeticSlotKey, string | null>;

export interface PublicAnglerAppearance {
  chibiId: PlayableChibiId;
  hair: number;
  hairStyle: string;
  skin: number;
  eyes: number;
  eyeStyle?: string;
  cloth: number;
}

export interface PublicPinnedMoment {
  id: string;
  kind: TrophyMomentKind;
  title: string;
  caption: string;
  fishId?: string;
  fishName?: string;
  fishEmoji?: string;
  rarity?: CaughtFish['rarity'];
  mutation?: FishMutationId;
  cm?: number;
  kg?: number;
  zoneName?: string;
  mapName?: string;
  createdAt: number;
  pinned?: boolean;
  chibiId?: PlayableChibiId;
}

export interface PublicAnglerSummary {
  userId: string;
  name: string;
  gender: 'm' | 'f';
  chibiId: PlayableChibiId;
  cosmetics: EquippedCosmeticsMap;
  rodId: string;
  rodEnchant: RodEnchantId | null;
  reelId: string;
  bobberId: string;
  level: number;
  activeTitle: string | null;
  fishCount: number;
  speciesCount: number;
  biggestCm: number;
  biggestFishId: string | null;
  weekPoints: number;
  likesCount: number;
  isLikedByMe?: boolean;
  friendStatus: FriendStatus;
  isBot?: boolean;
  isSelf?: boolean;
  updatedAt?: string;
}

export interface RichLeaderboardRow extends PublicAnglerSummary {
  rank: number;
  score: number;
  unit: string;
  subtitle?: string;
}

export interface PublicAnglerProfile extends PublicAnglerSummary {
  appearance: PublicAnglerAppearance;
  biggestFishName: string | null;
  rareScore: number;
  titlesOwned: string[];
  pinnedMoments: PublicPinnedMoment[];
  aquariumCount: number;
  comboBest: number;
  isLikedByMe: boolean;
  /** Huy hiệu Top / Bậc Hạng nổi bật để trưng bày trong modal */
  topBadges: string[];
}

export interface FriendEntry extends PublicAnglerSummary {
  since?: string;
}

export interface FriendsState {
  friends: FriendEntry[];
  incoming: FriendEntry[];
  outgoing: FriendEntry[];
  source: 'db' | 'local';
}

// ----------------------------------------------------------------------------
// Helpers chuẩn hóa & tiện ích Avatar
// ----------------------------------------------------------------------------

const LOCAL_SOCIAL_KEY = 'ho-thanh-binh:social:v1';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COSMETIC_SLOTS: CosmeticSlotKey[] = [
  'hat',
  'top',
  'bottom',
  'shoes',
  'back',
  'face',
  'neck',
  'ear',
  'wings',
  'pet',
];

const ALL_FISH_MAP = Object.fromEntries(ALL_FISH_SPECIES.map((f) => [f.id, f]));

const VALID_ENCHANTS = new Set<RodEnchantId>([
  'swift',
  'resilient',
  'colossal',
  'lucky',
  'gilded',
  'focus',
  'blessed',
  'oceanic',
  'frenzied',
  'divine',
]);

function isUuid(id: string | null | undefined): id is string {
  return Boolean(id && UUID_RE.test(id));
}

function isOnlineReady(): boolean {
  return ONLINE && !!db && !!getActiveUser() && useOnline.getState().status === 'in';
}

function emptyCosmetics(): EquippedCosmeticsMap {
  return {
    hat: null,
    top: null,
    bottom: null,
    shoes: null,
    back: null,
    face: null,
    neck: null,
    ear: null,
    wings: null,
    pet: null,
  };
}

function normalizeCosmetics(raw: unknown, gender: 'm' | 'f'): EquippedCosmeticsMap {
  const out = emptyCosmetics();
  if (!raw || typeof raw !== 'object') return out;
  const src = raw as Record<string, unknown>;
  for (const k of COSMETIC_SLOTS) {
    const val = src[k];
    if (typeof val === 'string' && val && fitsGender(val, gender)) {
      out[k] = val;
    }
  }
  return out;
}

function normalizeChibiId(raw: unknown, gender: 'm' | 'f', hairStyle?: string | null): PlayableChibiId {
  if (typeof raw === 'string' && isPlayableChibiIdForGender(raw, gender)) return raw;
  if (typeof raw === 'string' && isPlayableChibiId(raw)) return raw;
  return inferDefaultChibiId(gender, hairStyle);
}

function normalizeEnchant(raw: unknown): RodEnchantId | null {
  if (typeof raw === 'string' && VALID_ENCHANTS.has(raw as RodEnchantId)) {
    return raw as RodEnchantId;
  }
  return null;
}

function normalizeFriendStatus(raw: unknown): FriendStatus {
  if (
    raw === 'self' ||
    raw === 'none' ||
    raw === 'pending_sent' ||
    raw === 'pending_received' ||
    raw === 'accepted'
  ) {
    return raw;
  }
  return 'none';
}

function resolveFishName(fishId: string | null | undefined, fallbackName?: string | null): string | null {
  if (fallbackName && fallbackName.trim()) return fallbackName.trim();
  if (!fishId) return null;
  return ALL_FISH_MAP[fishId]?.name ?? FISH_BY_ID[fishId]?.name ?? null;
}

function stripVietnamese(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .trim();
}

function boardUnit(board: RichBoardKind): string {
  switch (board) {
    case 'biggest':
      return 'cm';
    case 'species':
      return 'loài';
    case 'level':
      return 'cấp';
    case 'rare':
    case 'points':
    default:
      return 'đ';
  }
}

function computeTopBadges(opts: {
  weekPoints: number;
  level: number;
  biggestCm: number;
  titlesOwned: string[];
  activeTitle: string | null;
  rank?: number;
}): string[] {
  const badges: string[] = [];
  const league = getRankedLeagueInfo(opts.weekPoints).current;
  badges.push(`${league.emblem} ${league.name}`);

  if (opts.rank === 1) badges.push('🥇 Top 1 Điểm Tuần');
  else if (opts.rank === 2) badges.push('🥈 Top 2 Điểm Tuần');
  else if (opts.rank === 3) badges.push('🥉 Top 3 Điểm Tuần');

  const topTitle = opts.titlesOwned.find((t) => t.startsWith('top_fish_'));
  if (topTitle && TITLE_BY_ID[topTitle] && !badges.some((b) => b.includes('Top '))) {
    const r = topTitle.split('_').pop();
    badges.push(`🏆 Top ${r} Câu Cá`);
  }

  const mythicTitle = opts.titlesOwned.find((t) => TITLE_BY_ID[t]?.tier === 'mythic' && !t.startsWith('top_'));
  if (mythicTitle && TITLE_BY_ID[mythicTitle]) {
    badges.push(`👑 ${TITLE_BY_ID[mythicTitle].name}`);
  } else if (opts.biggestCm >= 200) {
    badges.push(`🐋 Cự Ngư ${Math.round(opts.biggestCm)}cm`);
  }

  return badges.slice(0, 3);
}

/** Chuyển đổi hồ sơ bất kỳ thành `AvatarLook` sẵn sàng truyền thẳng vào `<HeroDoll>` / `<AvatarView>` */
export function anglerToAvatarLook(
  angler: Pick<PublicAnglerSummary, 'gender' | 'chibiId' | 'cosmetics'> & {
    appearance?: Partial<PublicAnglerAppearance>;
  },
): AvatarLook {
  const gender: 'm' | 'f' = angler.gender === 'f' ? 'f' : 'm';
  const chibiId = normalizeChibiId(angler.appearance?.chibiId ?? angler.chibiId, gender, angler.appearance?.hairStyle);
  const model = CHIBI_MODELS.find((m) => m.id === chibiId);
  const cos = normalizeCosmetics(angler.cosmetics, gender);
  return lookOf({
    chibiId,
    gender,
    skin: angler.appearance?.skin ?? 1,
    hair: angler.appearance?.hair ?? model?.hair ?? 0,
    hairStyle: ((angler.appearance?.hairStyle || model?.hairStyle || 'short') as HairStyle),
    eyes: angler.appearance?.eyes ?? model?.eyes ?? 0,
    eyeStyle: angler.appearance?.eyeStyle ?? 'sparkle',
    cloth: angler.appearance?.cloth ?? 0,
    armor: null,
    cosmetics: cos,
  });
}

// ----------------------------------------------------------------------------
// Kho lưu trữ Social Cục Bộ (`localStorage`) cho Bạn Bè & Thả Tim Offline/Hybrid
// ----------------------------------------------------------------------------

interface LocalSocialStore {
  initialized: boolean;
  friends: Record<string, { since: string; hint?: Partial<PublicAnglerSummary> }>;
  incoming: Record<string, { since: string; hint?: Partial<PublicAnglerSummary> }>;
  outgoing: Record<string, { since: string; hint?: Partial<PublicAnglerSummary> }>;
  likes: Record<string, boolean>;
}

function readLocalSocial(): LocalSocialStore {
  try {
    const raw = localStorage.getItem(LOCAL_SOCIAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalSocialStore>;
      return {
        initialized: Boolean(parsed.initialized),
        friends: parsed.friends && typeof parsed.friends === 'object' ? parsed.friends : {},
        incoming: parsed.incoming && typeof parsed.incoming === 'object' ? parsed.incoming : {},
        outgoing: parsed.outgoing && typeof parsed.outgoing === 'object' ? parsed.outgoing : {},
        likes: parsed.likes && typeof parsed.likes === 'object' ? parsed.likes : {},
      };
    }
  } catch {
    // bỏ qua lỗi localStorage
  }
  const seeded: LocalSocialStore = {
    initialized: true,
    friends: {},
    incoming: {
      chi_ha: { since: new Date(Date.now() - 3600_000).toISOString() },
    },
    outgoing: {},
    likes: {},
  };
  writeLocalSocial(seeded);
  return seeded;
}

function writeLocalSocial(store: LocalSocialStore) {
  try {
    localStorage.setItem(LOCAL_SOCIAL_KEY, JSON.stringify(store));
  } catch {
    // bỏ qua lỗi localStorage
  }
}

function localFriendStatusOf(store: LocalSocialStore, id: string): FriendStatus {
  if (store.friends[id]) return 'accepted';
  if (store.incoming[id]) return 'pending_received';
  if (store.outgoing[id]) return 'pending_sent';
  return 'none';
}

// ----------------------------------------------------------------------------
// Hồ sơ Tuyển Thủ Nổi Bật & Đối Thủ Showcase (Offline & Hybrid Fallback)
// ----------------------------------------------------------------------------

interface ShowcaseBlueprint {
  userId: string;
  name: string;
  gender: 'm' | 'f';
  chibiId: PlayableChibiId;
  cosmetics: Partial<EquippedCosmeticsMap>;
  rodId: string;
  rodEnchant: RodEnchantId | null;
  reelId: string;
  bobberId: string;
  level: number;
  activeTitle: string | null;
  titlesOwned: string[];
  fishCount: number;
  speciesCount: number;
  biggestCm: number;
  biggestFishId: string;
  weekPoints: number;
  rareScore: number;
  aquariumCount: number;
  comboBest: number;
  baseLikes: number;
  pinnedMoments: PublicPinnedMoment[];
}

const FEATURED_SHOWCASE_BLUEPRINTS: ShowcaseBlueprint[] = [
  {
    userId: 'rival_poseidon_king',
    name: 'ThầnBiểnPoseidon',
    gender: 'm',
    chibiId: 'm_captain',
    cosmetics: {
      hat: 'hat_crown',
      top: 'top_dragonrobe',
      bottom: 'bottom_black',
      shoes: 'shoes_gold',
      back: 'back_aurora_orb',
      face: 'face_gold',
      neck: 'neck_ocean_heart',
      ear: 'ear_diamond',
      wings: 'wings_galaxy_ribbon',
      pet: 'pet_solar_phoenix',
    },
    rodId: 'rod_genesis',
    rodEnchant: 'divine',
    reelId: 'reel_celestial',
    bobberId: 'bobber_galaxy',
    level: 68,
    activeTitle: 'top_fish_1',
    titlesOwned: ['top_fish_1', 'title_void_star_leviathan', 'title_leviathan_conqueror', 'title_mutation_hunter', 'size_240', 'fish_2000'],
    fishCount: 2840,
    speciesCount: 118,
    biggestCm: 486,
    biggestFishId: 'fish_leviathan',
    weekPoints: 4850,
    rareScore: 4620,
    aquariumCount: 28,
    comboBest: 34,
    baseLikes: 142,
    pinnedMoments: [
      {
        id: 'm_pos_1',
        kind: 'mythic',
        title: 'Chinh Phục Thủy Quái Leviathan',
        caption: 'Phát giật cần hoàn hảo giữa đêm bão Vực Thẳm!',
        fishId: 'fish_leviathan',
        fishName: 'Thủy Quái Leviathan',
        fishEmoji: '🦑',
        rarity: 'mythic',
        mutation: 'nebula',
        cm: 486,
        kg: 1378,
        zoneName: 'Vực Thẳm Lòng Hồ',
        mapName: 'Vịnh Thanh Bình',
        createdAt: Date.now() - 86_400_000 * 2,
        pinned: true,
        chibiId: 'm_captain',
      },
      {
        id: 'm_pos_2',
        kind: 'mutation',
        title: 'Hải Hoàng Kỳ Lân Đột Biến Nhật Thực',
        caption: 'Ánh hào quang hoàng kim rực sáng cả Vịnh San Hô.',
        fishId: 'fish_kirin_sea',
        fishName: 'Hải Hoàng Kỳ Lân Ngư',
        fishEmoji: '🐲',
        rarity: 'mythic',
        mutation: 'solar',
        cm: 362,
        kg: 569,
        zoneName: 'Vịnh San Hô',
        mapName: 'Quần Đảo San Hô',
        createdAt: Date.now() - 86_400_000 * 5,
        pinned: true,
        chibiId: 'm_captain',
      },
    ],
  },
  {
    userId: 'chi_ha',
    name: 'Chị Hà Đảo Ngọc',
    gender: 'f',
    chibiId: 'f_lotus',
    cosmetics: {
      hat: 'hat_aurora_halo',
      top: 'top_holy',
      bottom: 'bottom_gown',
      shoes: 'shoes_glass',
      back: 'back_cat_plush',
      face: 'face_aurora_shades',
      neck: 'neck_diamond',
      ear: 'ear_astral_drop',
      wings: 'wings_sunburst',
      pet: 'pet_kitsune',
    },
    rodId: 'rod_galaxy',
    rodEnchant: 'blessed',
    reelId: 'reel_dragon',
    bobberId: 'bobber_lotus',
    level: 61,
    activeTitle: 'top_fish_2',
    titlesOwned: ['top_fish_2', 'title_lotus_spirit', 'title_pearl_empress', 'title_astral_kitsune_koi', 'size_240', 'fish_500'],
    fishCount: 1920,
    speciesCount: 106,
    biggestCm: 412,
    biggestFishId: 'fish_lotus_spirit',
    weekPoints: 4120,
    rareScore: 3890,
    aquariumCount: 25,
    comboBest: 29,
    baseLikes: 128,
    pinnedMoments: [
      {
        id: 'm_ha_1',
        kind: 'mythic',
        title: 'Hồng Liên Thần Ngư Tỏa Sáng',
        caption: 'Đầm Sen Cổ Thụ nở rộ ngay khoảnh khắc cá cắn câu.',
        fishId: 'fish_lotus_spirit',
        fishName: 'Hồng Liên Thần Ngư',
        fishEmoji: '🪷',
        rarity: 'mythic',
        mutation: 'golden',
        cm: 412,
        kg: 839,
        zoneName: 'Đầm Sen Cổ Thụ',
        mapName: 'Vịnh Thanh Bình',
        createdAt: Date.now() - 86_400_000,
        pinned: true,
        chibiId: 'f_lotus',
      },
    ],
  },
  {
    userId: 'an_si',
    name: 'Ẩn Sĩ Nguyệt Hồ',
    gender: 'm',
    chibiId: 'm_sailor',
    cosmetics: {
      hat: 'hat_sunset_halo',
      top: 'top_shadow',
      bottom: 'bottom_white',
      shoes: 'shoes_black',
      back: 'back_trophy_quiver',
      face: 'face_venice_mask',
      neck: 'neck_sun_crystal',
      ear: 'ear_star',
      wings: 'wings_void',
      pet: 'pet_nebula_jelly',
    },
    rodId: 'rod_chronos',
    rodEnchant: 'colossal',
    reelId: 'reel_celestial',
    bobberId: 'bobber_crystal',
    level: 57,
    activeTitle: 'top_fish_3',
    titlesOwned: ['top_fish_3', 'title_lunar_fish', 'title_celestial_whale', 'title_derby_champion', 'size_240'],
    fishCount: 1680,
    speciesCount: 98,
    biggestCm: 388,
    biggestFishId: 'fish_lunar_ancient',
    weekPoints: 3690,
    rareScore: 3440,
    aquariumCount: 22,
    comboBest: 27,
    baseLikes: 96,
    pinnedMoments: [
      {
        id: 'm_ansi_1',
        kind: 'mythic',
        title: 'Nguyệt Tinh Cổ Ngư Đêm Trăng',
        caption: 'Thả mồi Long Châu lúc nửa đêm tại Đầm Sương Đom Đóm.',
        fishId: 'fish_lunar_ancient',
        fishName: 'Nguyệt Tinh Cổ Ngư',
        fishEmoji: '🌙',
        rarity: 'mythic',
        mutation: 'crystal',
        cm: 388,
        kg: 701,
        zoneName: 'Đầm Sương Đom Đóm',
        mapName: 'Vịnh Thanh Bình',
        createdAt: Date.now() - 86_400_000 * 3,
        pinned: true,
        chibiId: 'm_sailor',
      },
    ],
  },
  {
    userId: 'thuyen_truong',
    name: 'Thuyền Trưởng Hải Tặc',
    gender: 'm',
    chibiId: 'm_captain',
    cosmetics: {
      hat: 'hat_pirate',
      top: 'top_captain_coat',
      bottom: 'bottom_cargo',
      shoes: 'shoes_boots',
      back: 'back_treasure_chest',
      face: 'face_sun',
      neck: 'neck_ruby',
      ear: 'ear_gold',
      wings: 'wings_dragon',
      pet: 'pet_dragon_dark',
    },
    rodId: 'rod_poseidon',
    rodEnchant: 'oceanic',
    reelId: 'reel_royal',
    bobberId: 'bobber_dragon',
    level: 52,
    activeTitle: 'title_kraken_pirate',
    titlesOwned: ['title_kraken_pirate', 'top_fish_4', 'title_kirin_sea', 'size_240', 'fish_500'],
    fishCount: 1490,
    speciesCount: 89,
    biggestCm: 356,
    biggestFishId: 'fish_kirin_sea',
    weekPoints: 3280,
    rareScore: 2980,
    aquariumCount: 19,
    comboBest: 24,
    baseLikes: 84,
    pinnedMoments: [
      {
        id: 'm_cap_1',
        kind: 'record',
        title: 'Bá Chủ Rạn San Hô Biển Đông',
        caption: 'Kéo liên tiếp 24 con không đứt chuỗi tại Xác Tàu Cổ!',
        fishId: 'fish_kirin_sea',
        fishName: 'Hải Hoàng Kỳ Lân Ngư',
        fishEmoji: '🔱',
        rarity: 'mythic',
        cm: 356,
        kg: 541,
        zoneName: 'Xác Tàu Hải Tặc Cổ',
        mapName: 'Quần Đảo San Hô',
        createdAt: Date.now() - 86_400_000 * 4,
        pinned: true,
        chibiId: 'm_captain',
      },
    ],
  },
  {
    userId: 'tien_nu',
    name: 'Tiên Nữ Ngọc Trai',
    gender: 'f',
    chibiId: 'f_sailor',
    cosmetics: {
      hat: 'hat_coral_tiara',
      top: 'top_princess',
      bottom: 'bottom_pleat',
      shoes: 'shoes_glass',
      back: 'back_shark_pack',
      face: 'face_heart',
      neck: 'neck_pearl_strand',
      ear: 'ear_coral_drop',
      wings: 'wings_rainbow',
      pet: 'pet_unicorn',
    },
    rodId: 'rod_valkyrie',
    rodEnchant: 'lucky',
    reelId: 'reel_coral',
    bobberId: 'bobber_starfish',
    level: 48,
    activeTitle: 'title_pearl_empress',
    titlesOwned: ['title_pearl_empress', 'top_fish_5', 'title_golden_manta', 'size_150'],
    fishCount: 1210,
    speciesCount: 84,
    biggestCm: 318,
    biggestFishId: 'fish_giant_manta',
    weekPoints: 2890,
    rareScore: 2560,
    aquariumCount: 21,
    comboBest: 22,
    baseLikes: 112,
    pinnedMoments: [
      {
        id: 'm_tn_1',
        kind: 'legendary',
        title: 'Cá Đuối Quỷ Biển Khơi 318cm',
        caption: 'Đôi cánh đại dương sải rộng dưới nắng Đền Ngọc Trai.',
        fishId: 'fish_giant_manta',
        fishName: 'Cá đuối quỷ biển khơi',
        fishEmoji: '🌊',
        rarity: 'legendary',
        mutation: 'frost',
        cm: 318,
        kg: 386,
        zoneName: 'Đền Ngọc Trai Huyền Ảo',
        mapName: 'Quần Đảo San Hô',
        createdAt: Date.now() - 86_400_000 * 2,
        pinned: true,
        chibiId: 'f_sailor',
      },
    ],
  },
  {
    userId: 'co_ut',
    name: 'Cô Út Phố Hội',
    gender: 'f',
    chibiId: 'f_kimono',
    cosmetics: {
      hat: 'hat_starfall_tiara',
      top: 'top_kimono_summer',
      bottom: 'bottom_skirt',
      shoes: 'shoes_sandals',
      back: 'back_panda_pack',
      face: 'face_star',
      neck: 'neck_jade',
      ear: 'ear_pearl',
      wings: 'wings_sakura',
      pet: 'pet_fox_snow',
    },
    rodId: 'rod_lotus',
    rodEnchant: 'gilded',
    reelId: 'reel_royal',
    bobberId: 'bobber_lantern',
    level: 44,
    activeTitle: 'title_imperial_arowana',
    titlesOwned: ['title_imperial_arowana', 'title_lantern_phoenix', 'fish_500'],
    fishCount: 980,
    speciesCount: 74,
    biggestCm: 284,
    biggestFishId: 'fish_purple_arowana',
    weekPoints: 2540,
    rareScore: 2180,
    aquariumCount: 17,
    comboBest: 19,
    baseLikes: 79,
    pinnedMoments: [
      {
        id: 'm_ut_1',
        kind: 'legendary',
        title: 'Cá Rồng Tím Dạ Quang Phố Cổ',
        caption: 'Lung linh ánh hoa đăng trên bến sông đêm.',
        fishId: 'fish_purple_arowana',
        fishName: 'Cá rồng tím dạ quang',
        fishEmoji: '🏮',
        rarity: 'legendary',
        cm: 284,
        kg: 275,
        zoneName: 'Bến Hoa Đăng Phố Cổ',
        mapName: 'Cổ Trấn Hoa Đăng',
        createdAt: Date.now() - 86_400_000 * 3,
        pinned: true,
        chibiId: 'f_kimono',
      },
    ],
  },
  {
    userId: 'ong_nam',
    name: 'Ông Năm',
    gender: 'm',
    chibiId: 'm_angler',
    cosmetics: {
      hat: 'hat_nonla',
      top: 'top_angler_vest',
      bottom: 'bottom_waders',
      shoes: 'shoes_boots',
      back: 'back_creel',
      face: 'face_angler_shades',
      neck: 'neck_gold',
      ear: null,
      wings: 'wings_phoenix',
      pet: 'pet_husky',
    },
    rodId: 'rod_dragon',
    rodEnchant: 'focus',
    reelId: 'reel_dragon',
    bobberId: 'bobber_koi',
    level: 46,
    activeTitle: 'title_carp_god',
    titlesOwned: ['title_carp_god', 'fish_2000', 'size_240'],
    fishCount: 2150,
    speciesCount: 81,
    biggestCm: 302,
    biggestFishId: 'fish_carp_god',
    weekPoints: 2410,
    rareScore: 2050,
    aquariumCount: 16,
    comboBest: 21,
    baseLikes: 91,
    pinnedMoments: [
      {
        id: 'm_nam_1',
        kind: 'mythic',
        title: 'Kim Giáp Long Điệp Ngư Bình Minh',
        caption: '50 năm cầm cần mới thấy một con rực rỡ đến vậy!',
        fishId: 'fish_carp_god',
        fishName: 'Kim Giáp Long Điệp Ngư',
        fishEmoji: '🎏',
        rarity: 'mythic',
        cm: 302,
        kg: 330,
        zoneName: 'Bờ Hồ Bình Minh',
        mapName: 'Vịnh Thanh Bình',
        createdAt: Date.now() - 86_400_000 * 6,
        pinned: true,
        chibiId: 'm_angler',
      },
    ],
  },
];

const EXTRA_RODS = [
  'rod_phoenix',
  'rod_gold',
  'rod_jade',
  'rod_diamond',
  'rod_rainbow',
  'rod_aurora',
  'rod_pearl',
  'rod_carbon',
];
const EXTRA_ENCHANTS: (RodEnchantId | null)[] = [
  'lucky',
  'swift',
  'colossal',
  'gilded',
  'blessed',
  'oceanic',
  'focus',
  null,
];
const EXTRA_REELS = ['reel_royal', 'reel_coral', 'reel_carbon', 'reel_sport', 'reel_brass'];
const EXTRA_BOBBERS = ['bobber_crystal', 'bobber_koi', 'bobber_lantern', 'bobber_lotus', 'bobber_duck'];
const EXTRA_BIG_FISH = [
  'fish_frostwyrm',
  'fish_ice_whale_mini',
  'fish_coelacanth',
  'fish_dragon_butterfly',
  'fish_giant_manta',
  'fish_purple_arowana',
];
const EXTRA_TITLES = [
  'title_derby_champion',
  'title_mutation_hunter',
  'title_sunset_traveler',
  'title_starfall_voyager',
  'size_150',
  'fish_500',
  'fish_100',
];

const FEMALE_OUTFITS: Partial<EquippedCosmeticsMap>[] = [
  { hat: 'hat_lotus_band', top: 'top_aodai', bottom: 'bottom_white', shoes: 'shoes_sandals', back: 'back_cat_plush', neck: 'neck_pearl_strand', ear: 'ear_pearl', wings: 'wings_sakura', pet: 'pet_penguin' },
  { hat: 'hat_cat_ears', top: 'top_queen', bottom: 'bottom_gown', shoes: 'shoes_glass', back: 'back_panda_pack', face: 'face_heart', neck: 'neck_ruby', ear: 'ear_ruby', wings: 'wings_frost', pet: 'pet_fox_snow' },
  { hat: 'hat_coral_tiara', top: 'top_kimono_summer', bottom: 'bottom_pleat', shoes: 'shoes_neon_sneaker', back: 'back_shark_pack', face: 'face_star', neck: 'neck_jade', ear: 'ear_coral_drop', wings: 'wings_seraph', pet: 'pet_unicorn' },
];
const MALE_OUTFITS: Partial<EquippedCosmeticsMap>[] = [
  { hat: 'hat_captain', top: 'top_royal', bottom: 'bottom_black', shoes: 'shoes_gold', back: 'back_trophy_quiver', face: 'face_aurora_shades', neck: 'neck_jade', ear: 'ear_gold', wings: 'wings_phoenix', pet: 'pet_dragon' },
  { hat: 'hat_tophat', top: 'top_prince', bottom: 'bottom_white', shoes: 'shoes_black', back: 'back_rod_tube', face: 'face_sun', neck: 'neck_gold', ear: 'ear_star', wings: 'wings_seraph', pet: 'pet_husky' },
  { hat: 'hat_bucket_angler', top: 'top_aodai_nam', bottom: 'bottom_jeans', shoes: 'shoes_sneaker', back: 'back_creel', face: 'face_angler_shades', neck: 'neck_sun_crystal', ear: null, wings: 'wings_frost', pet: 'pet_phoenix' },
];

const FEATURED_NAME_SET = new Set(FEATURED_SHOWCASE_BLUEPRINTS.map((b) => stripVietnamese(b.name)));

function buildShowcaseBlueprints(wk: string): ShowcaseBlueprint[] {
  const frac = Math.min(1, Math.max(0.25, (Date.now() - weekStart(Date.now())) / WEEK_MS));
  const list: ShowcaseBlueprint[] = FEATURED_SHOWCASE_BLUEPRINTS.map((b) => ({
    ...b,
    weekPoints: Math.round(b.weekPoints * (0.72 + 0.28 * frac)),
  }));

  const rnd = mulberry32(hashStr(`social:showcase:${wk}`));
  const botNames = FISH_BOT_NAMES.filter((n) => !FEATURED_NAME_SET.has(stripVietnamese(n))).slice(0, 12);

  botNames.forEach((name, idx) => {
    const h = hashStr(`bot:${name}`);
    const gender: 'm' | 'f' = name.includes('Cô') || name.includes('Bé') || h % 3 === 0 ? 'f' : 'm';
    const genderModels = CHIBI_MODELS.filter((m) => m.gender === gender);
    const chibiId = genderModels[h % genderModels.length].id;
    const outfitPool = gender === 'f' ? FEMALE_OUTFITS : MALE_OUTFITS;
    const cosmetics = outfitPool[h % outfitPool.length];
    const tier = 1 - idx / Math.max(1, botNames.length);
    const level = Math.max(8, Math.round(14 + tier * 34 + rnd() * 6));
    const weekPoints = Math.max(240, Math.round((420 + tier * 1850) * (0.75 + 0.25 * frac) * (0.9 + rnd() * 0.2)));
    const biggestCm = Math.max(68, Math.round(92 + tier * 185 + rnd() * 28));
    const fishCount = Math.max(45, Math.round(110 + tier * 820 + rnd() * 90));
    const speciesCount = Math.min(95, Math.max(12, Math.round(18 + tier * 54 + rnd() * 8)));
    const rareScore = Math.max(180, Math.round(280 + tier * 1650 + rnd() * 240));
    const biggestFishId = EXTRA_BIG_FISH[h % EXTRA_BIG_FISH.length];
    const fishDef = ALL_FISH_MAP[biggestFishId] ?? FISH_BY_ID[biggestFishId];
    const activeTitle = EXTRA_TITLES[h % EXTRA_TITLES.length];
    const rodId = EXTRA_RODS[idx % EXTRA_RODS.length];
    const rodEnchant = EXTRA_ENCHANTS[h % EXTRA_ENCHANTS.length];

    list.push({
      userId: `bot_${idx}_${(h >>> 0).toString(36)}`,
      name,
      gender,
      chibiId,
      cosmetics,
      rodId,
      rodEnchant,
      reelId: EXTRA_REELS[h % EXTRA_REELS.length],
      bobberId: EXTRA_BOBBERS[h % EXTRA_BOBBERS.length],
      level,
      activeTitle,
      titlesOwned: [activeTitle, 'fish_100', ...(biggestCm >= 150 ? ['size_150'] : [])],
      fishCount,
      speciesCount,
      biggestCm,
      biggestFishId,
      weekPoints,
      rareScore,
      aquariumCount: Math.max(4, Math.round(5 + tier * 14)),
      comboBest: Math.max(4, Math.round(6 + tier * 15)),
      baseLikes: Math.max(6, Math.round(12 + tier * 58)),
      pinnedMoments: [
        {
          id: `mom_bot_${idx}`,
          kind: biggestCm >= 200 ? 'legendary' : 'record',
          title: `Kỷ Lục ${fishDef?.name ?? 'Cự Ngư'} ${biggestCm}cm`,
          caption: `Chiến lợi phẩm ấn tượng nhất tuần của ${name}!`,
          fishId: biggestFishId,
          fishName: fishDef?.name ?? 'Cá Khổng Lồ',
          fishEmoji: fishDef?.emoji ?? '🐟',
          rarity: (fishDef?.rarity as CaughtFish['rarity']) ?? 'legendary',
          cm: biggestCm,
          kg: fishKg(biggestCm),
          zoneName: 'Vịnh Thanh Bình',
          mapName: 'Hồ Thanh Bình',
          createdAt: Date.now() - 86_400_000 * ((idx % 5) + 1),
          pinned: true,
          chibiId,
        },
      ],
    });
  });

  return list;
}

function blueprintToProfile(
  bp: ShowcaseBlueprint,
  localStore: LocalSocialStore,
  override?: Partial<PublicAnglerSummary>,
): PublicAnglerProfile {
  const gender: 'm' | 'f' = override?.gender ?? bp.gender;
  const chibiId = normalizeChibiId(override?.chibiId ?? bp.chibiId, gender);
  const model = CHIBI_MODELS.find((m) => m.id === chibiId);
  const isLiked = Boolean(localStore.likes[bp.userId]);
  const likesCount = bp.baseLikes + (isLiked ? 1 : 0);
  const friendStatus = localFriendStatusOf(localStore, bp.userId);
  const biggestCm = override?.biggestCm ?? bp.biggestCm;
  const biggestFishId = override?.biggestFishId ?? bp.biggestFishId;
  const weekPoints = override?.weekPoints ?? bp.weekPoints;
  const level = override?.level ?? bp.level;
  const activeTitle = override?.activeTitle !== undefined ? override.activeTitle : bp.activeTitle;

  return {
    userId: bp.userId,
    name: override?.name ?? bp.name,
    gender,
    chibiId,
    appearance: {
      chibiId,
      hair: model?.hair ?? 0,
      hairStyle: model?.hairStyle ?? 'short',
      skin: 1,
      eyes: model?.eyes ?? 0,
      eyeStyle: 'sparkle',
      cloth: 0,
    },
    cosmetics: normalizeCosmetics(override?.cosmetics ?? bp.cosmetics, gender),
    rodId: override?.rodId && ROD_BY_ID[override.rodId] ? override.rodId : bp.rodId,
    rodEnchant: override?.rodEnchant !== undefined ? override.rodEnchant : bp.rodEnchant,
    reelId: override?.reelId ?? bp.reelId,
    bobberId: override?.bobberId ?? bp.bobberId,
    level,
    activeTitle,
    fishCount: override?.fishCount ?? bp.fishCount,
    speciesCount: override?.speciesCount ?? bp.speciesCount,
    biggestCm,
    biggestFishId,
    biggestFishName: resolveFishName(biggestFishId),
    weekPoints,
    rareScore: bp.rareScore,
    titlesOwned: bp.titlesOwned,
    pinnedMoments: bp.pinnedMoments,
    aquariumCount: bp.aquariumCount,
    comboBest: bp.comboBest,
    likesCount,
    isLikedByMe: isLiked,
    friendStatus,
    topBadges: computeTopBadges({
      weekPoints,
      level,
      biggestCm,
      titlesOwned: bp.titlesOwned,
      activeTitle,
    }),
    isBot: true,
    isSelf: false,
    updatedAt: new Date().toISOString(),
  };
}

function synthesizeFallbackProfile(
  targetId: string,
  hint: Partial<PublicAnglerSummary> | undefined,
  localStore: LocalSocialStore,
): PublicAnglerProfile {
  const name = hint?.name?.trim() || 'Cần Thủ Bí Ẩn';
  const h = hashStr(`fallback:${targetId}:${name}`);
  const gender: 'm' | 'f' = hint?.gender === 'f' || hint?.chibiId?.startsWith('f_') ? 'f' : 'm';
  const genderModels = CHIBI_MODELS.filter((m) => m.gender === gender);
  const chibiId = normalizeChibiId(hint?.chibiId ?? genderModels[h % genderModels.length].id, gender);
  const outfitPool = gender === 'f' ? FEMALE_OUTFITS : MALE_OUTFITS;
  const biggestFishId = hint?.biggestFishId ?? EXTRA_BIG_FISH[h % EXTRA_BIG_FISH.length];
  const biggestCm = Math.max(0, Math.round(hint?.biggestCm ?? 95 + (h % 140)));
  const weekPoints = Math.max(0, Math.round(hint?.weekPoints ?? 450 + (h % 1400)));
  const level = Math.max(1, Math.round(hint?.level ?? 12 + (h % 32)));
  const activeTitle = hint?.activeTitle ?? EXTRA_TITLES[h % EXTRA_TITLES.length];
  const bp: ShowcaseBlueprint = {
    userId: targetId,
    name,
    gender,
    chibiId,
    cosmetics: hint?.cosmetics ?? outfitPool[h % outfitPool.length],
    rodId: hint?.rodId && ROD_BY_ID[hint.rodId] ? hint.rodId : EXTRA_RODS[h % EXTRA_RODS.length],
    rodEnchant: hint?.rodEnchant ?? EXTRA_ENCHANTS[h % EXTRA_ENCHANTS.length],
    reelId: hint?.reelId ?? EXTRA_REELS[h % EXTRA_REELS.length],
    bobberId: hint?.bobberId ?? EXTRA_BOBBERS[h % EXTRA_BOBBERS.length],
    level,
    activeTitle,
    titlesOwned: activeTitle ? [activeTitle, 'fish_100'] : ['fish_100'],
    fishCount: hint?.fishCount ?? 85 + (h % 450),
    speciesCount: hint?.speciesCount ?? 18 + (h % 48),
    biggestCm,
    biggestFishId,
    weekPoints,
    rareScore: 300 + (h % 1500),
    aquariumCount: 4 + (h % 14),
    comboBest: 5 + (h % 16),
    baseLikes: 8 + (h % 35),
    pinnedMoments: [],
  };
  return blueprintToProfile(bp, localStore, hint);
}

// ----------------------------------------------------------------------------
// Bản thân người chơi hiện tại (`buildSelfAnglerProfile`)
// ----------------------------------------------------------------------------

function computeLocalRareScore(g: GameState): number {
  let score = 0;
  for (const m of g.memories ?? []) {
    if (m.rarity === 'mythic') score += 600;
    else if (m.rarity === 'legendary') score += 180;
    else if (m.rarity === 'epic') score += 60;
    if (m.mutation) score += 250;
  }
  for (const c of Object.values(g.fishCrowns ?? {})) {
    if (c?.king) score += 200;
    if (c?.mini) score += 80;
  }
  for (const f of g.fishing?.fishBag ?? []) {
    if (f.rarity === 'mythic') score += 500;
    else if (f.rarity === 'legendary') score += 150;
    else if (f.rarity === 'epic') score += 40;
    if (f.mutation) score += 200;
  }
  return score;
}

export function buildSelfAnglerProfile(g: GameState, now: number = Date.now()): PublicAnglerProfile {
  const gender: 'm' | 'f' = g.profile?.gender === 'f' ? 'f' : 'm';
  const chibiId = resolveProfileChibiId(g.profile);
  const rodId = g.fishingGear?.rod || 'rod_bamboo';
  const rodEnchant = normalizeEnchant(g.rodEnchants?.[rodId]);
  const reelId = g.fishingGear?.reel || 'reel_wood';
  const bobberId = g.fishingGear?.bobber || 'bobber_classic';
  const wk = weekKey(now);
  const weekPoints = g.fishing?.week?.key === wk ? Math.max(0, Math.floor(g.fishing.week.points || 0)) : 0;
  const biggestCm = Math.max(0, Math.round((g.fishing?.biggest?.cm ?? 0) * 10) / 10);
  const biggestFishId = g.fishing?.biggest?.id ?? null;
  const fishCount = Math.max(g.stats?.fish ?? 0, g.fishing?.fishBag?.length ?? 0);
  const speciesSet = new Set<string>(Object.keys(g.fishing?.best ?? {}));
  for (const f of g.fishing?.fishBag ?? []) speciesSet.add(f.id);
  const speciesCount = speciesSet.size;
  const rareScore = computeLocalRareScore(g);
  const titlesOwned = Array.isArray(g.titles?.owned) ? [...g.titles.owned] : [];
  const activeTitle = g.titles?.active ?? null;
  const level = Math.max(1, g.player?.level ?? 1);
  const aquariumCount = Object.values(g.aquariumMuseum?.tanks ?? {}).reduce(
    (sum, arr) => sum + (Array.isArray(arr) ? arr.length : 0),
    0,
  );
  const comboBest = Math.max(0, g.fishingCombo?.best ?? 0);

  const pinnedMoments: PublicPinnedMoment[] = [...(g.memories ?? [])]
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || (b.createdAt ?? 0) - (a.createdAt ?? 0))
    .slice(0, 3)
    .map((m) => ({
      id: m.id,
      kind: m.kind,
      title: m.title,
      caption: m.caption,
      fishId: m.fishId,
      fishName: m.fishName,
      fishEmoji: m.fishEmoji,
      rarity: m.rarity,
      mutation: m.mutation,
      cm: m.cm,
      kg: m.kg,
      zoneName: m.zoneName,
      mapName: m.mapName,
      createdAt: m.createdAt,
      pinned: m.pinned,
      chibiId: m.chibiId,
    }));

  const meId = getActiveUser()?.id ?? 'self';

  return {
    userId: meId,
    name: g.profile?.name || 'Bạn',
    gender,
    chibiId,
    appearance: {
      chibiId,
      hair: g.profile?.hair ?? 0,
      hairStyle: g.profile?.hairStyle || 'short',
      skin: g.profile?.skin ?? 1,
      eyes: g.profile?.eyes ?? 0,
      eyeStyle: g.profile?.eyeStyle || 'sparkle',
      cloth: g.profile?.cloth ?? 0,
    },
    cosmetics: normalizeCosmetics(g.cosmetics, gender),
    rodId,
    rodEnchant,
    reelId,
    bobberId,
    level,
    activeTitle,
    fishCount,
    speciesCount,
    biggestCm,
    biggestFishId,
    biggestFishName: resolveFishName(biggestFishId),
    weekPoints,
    rareScore,
    titlesOwned,
    pinnedMoments,
    aquariumCount,
    comboBest,
    likesCount: 0,
    isLikedByMe: false,
    friendStatus: 'self',
    topBadges: computeTopBadges({
      weekPoints,
      level,
      biggestCm,
      titlesOwned,
      activeTitle,
    }),
    isBot: false,
    isSelf: true,
    updatedAt: new Date(now).toISOString(),
  };
}

// ----------------------------------------------------------------------------
// Chuẩn hóa dữ liệu RPC từ Supabase
// ----------------------------------------------------------------------------

function mapDbSummary(raw: Record<string, unknown>, meId: string | null): PublicAnglerSummary {
  const userId = String(raw.user_id ?? '');
  const gender: 'm' | 'f' = raw.gender === 'f' ? 'f' : 'm';
  const chibiId = normalizeChibiId(raw.chibi_id, gender);
  const isSelf = Boolean(meId && userId === meId);
  const rodId = typeof raw.rod_id === 'string' && ROD_BY_ID[raw.rod_id] ? raw.rod_id : 'rod_bamboo';
  const biggestFishId =
    typeof raw.biggest_fish_id === 'string' && raw.biggest_fish_id
      ? raw.biggest_fish_id
      : typeof raw.biggest_fish === 'string' && raw.biggest_fish
        ? raw.biggest_fish
        : null;

  return {
    userId,
    name: String(raw.name || 'Cần Thủ'),
    gender,
    chibiId,
    cosmetics: normalizeCosmetics(raw.cosmetics, gender),
    rodId,
    rodEnchant: normalizeEnchant(raw.rod_enchant),
    reelId: typeof raw.reel_id === 'string' && raw.reel_id ? raw.reel_id : 'reel_wood',
    bobberId: typeof raw.bobber_id === 'string' && raw.bobber_id ? raw.bobber_id : 'bobber_classic',
    level: Math.max(1, Number(raw.level) || 1),
    activeTitle: typeof raw.active_title === 'string' && raw.active_title ? raw.active_title : null,
    fishCount: Math.max(0, Number(raw.fish_count) || 0),
    speciesCount: Math.max(0, Number(raw.species_count) || 0),
    biggestCm: Math.max(0, Math.round((Number(raw.biggest_cm) || 0) * 10) / 10),
    biggestFishId,
    weekPoints: Math.max(0, Math.floor(Number(raw.week_points) || 0)),
    likesCount: Math.max(0, Number(raw.likes_count) || 0),
    isLikedByMe: Boolean(raw.is_liked_by_me),
    friendStatus: isSelf ? 'self' : normalizeFriendStatus(raw.friend_status),
    isBot: false,
    isSelf,
    updatedAt: typeof raw.updated_at === 'string' ? raw.updated_at : undefined,
  };
}

function mapDbProfile(raw: Record<string, unknown>, meId: string | null): PublicAnglerProfile {
  const base = mapDbSummary(raw, meId);
  const appRaw = raw.appearance && typeof raw.appearance === 'object' ? (raw.appearance as Record<string, unknown>) : {};
  const model = CHIBI_MODELS.find((m) => m.id === base.chibiId);
  const titlesOwned = Array.isArray(raw.titles_owned)
    ? raw.titles_owned.filter((x): x is string => typeof x === 'string' && x.length > 0)
    : [];
  const pinnedMoments: PublicPinnedMoment[] = Array.isArray(raw.pinned_moments)
    ? raw.pinned_moments
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .map((m, idx) => ({
          id: typeof m.id === 'string' && m.id ? m.id : `m_${idx}`,
          kind: (typeof m.kind === 'string' ? m.kind : 'record') as TrophyMomentKind,
          title: typeof m.title === 'string' ? m.title : '',
          caption: typeof m.caption === 'string' ? m.caption : '',
          fishId: typeof m.fishId === 'string' ? m.fishId : undefined,
          fishName: typeof m.fishName === 'string' ? m.fishName : undefined,
          fishEmoji: typeof m.fishEmoji === 'string' ? m.fishEmoji : undefined,
          rarity: typeof m.rarity === 'string' ? (m.rarity as CaughtFish['rarity']) : undefined,
          mutation: typeof m.mutation === 'string' ? (m.mutation as FishMutationId) : undefined,
          cm: typeof m.cm === 'number' ? m.cm : undefined,
          kg: typeof m.kg === 'number' ? m.kg : undefined,
          zoneName: typeof m.zoneName === 'string' ? m.zoneName : undefined,
          mapName: typeof m.mapName === 'string' ? m.mapName : undefined,
          createdAt: typeof m.createdAt === 'number' ? m.createdAt : 0,
          pinned: Boolean(m.pinned),
          chibiId: typeof m.chibiId === 'string' && isPlayableChibiId(m.chibiId) ? m.chibiId : base.chibiId,
        }))
    : [];

  return {
    ...base,
    appearance: {
      chibiId: base.chibiId,
      hair: typeof appRaw.hair === 'number' ? appRaw.hair : model?.hair ?? 0,
      hairStyle: typeof appRaw.hairStyle === 'string' && appRaw.hairStyle ? appRaw.hairStyle : model?.hairStyle ?? 'short',
      skin: typeof appRaw.skin === 'number' ? appRaw.skin : 1,
      eyes: typeof appRaw.eyes === 'number' ? appRaw.eyes : model?.eyes ?? 0,
      eyeStyle: typeof appRaw.eyeStyle === 'string' && appRaw.eyeStyle ? appRaw.eyeStyle : 'sparkle',
      cloth: typeof appRaw.cloth === 'number' ? appRaw.cloth : 0,
    },
    biggestFishName: resolveFishName(
      base.biggestFishId,
      typeof raw.biggest_fish_name === 'string' ? raw.biggest_fish_name : null,
    ),
    rareScore: Math.max(0, Number(raw.rare_score) || 0),
    titlesOwned,
    pinnedMoments,
    aquariumCount: Math.max(0, Number(raw.aquarium_count) || 0),
    comboBest: Math.max(0, Number(raw.combo_best) || 0),
    isLikedByMe: Boolean(raw.is_liked_by_me),
    topBadges: computeTopBadges({
      weekPoints: base.weekPoints,
      level: base.level,
      biggestCm: base.biggestCm,
      titlesOwned,
      activeTitle: base.activeTitle,
    }),
  };
}

function scoreForBoard(p: Pick<PublicAnglerProfile, 'weekPoints' | 'biggestCm' | 'rareScore' | 'speciesCount' | 'level'>, board: RichBoardKind): number {
  switch (board) {
    case 'biggest':
      return Math.round(p.biggestCm);
    case 'rare':
      return Math.round(p.rareScore);
    case 'species':
      return Math.round(p.speciesCount);
    case 'level':
      return Math.round(p.level);
    case 'points':
    default:
      return Math.round(p.weekPoints);
  }
}

function subtitleForBoard(p: PublicAnglerSummary & { rareScore?: number }, board: RichBoardKind): string {
  switch (board) {
    case 'biggest': {
      const fname = resolveFishName(p.biggestFishId);
      return p.biggestCm > 0 ? `${fname ?? 'Cự Ngư'} · ${fishKg(p.biggestCm)}kg` : 'Chưa có kỷ lục';
    }
    case 'species':
      return `📖 ${p.speciesCount} loài · 🐟 ${p.fishCount} cá`;
    case 'level':
      return `⭐ Cấp ${p.level} · 🐟 ${p.fishCount} cá`;
    case 'rare':
      return `✨ Thợ săn cá hiếm · 🐟 ${p.fishCount}`;
    case 'points':
    default: {
      const league = getRankedLeagueInfo(p.weekPoints).current;
      return `${league.emblem} ${league.shortName}`;
    }
  }
}

// ----------------------------------------------------------------------------
// PUBLIC API EXPORTS
// ----------------------------------------------------------------------------

/** Lấy Bảng Xếp Hạng chi tiết (có avatar Paper-Doll, cần câu, phù phép, danh hiệu & trạng thái bạn bè) */
export async function fetchRichLeaderboard(
  board: RichBoardKind,
  week?: string,
  gInput?: GameState,
): Promise<{ rows: RichLeaderboardRow[]; source: 'db' | 'hybrid' | 'local' }> {
  const g = gInput ?? useGame.getState().game;
  const wk = week || weekKey(Date.now());
  const unit = boardUnit(board);
  const localStore = readLocalSocial();
  const selfProfile = buildSelfAnglerProfile(g);
  const meId = getActiveUser()?.id ?? null;

  let dbRows: RichLeaderboardRow[] = [];

  if (isOnlineReady() && db) {
    try {
      const { data, error } = await db.rpc('get_leaderboard_rich', {
        p_board: board,
        p_week: wk,
        p_limit: 50,
      });
      if (!error && Array.isArray(data)) {
        dbRows = data
          .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === 'object'))
          .map((raw) => {
            const summary = mapDbSummary(raw, meId);
            const rawRare = Math.max(0, Number(raw.rare_score) || 0);
            let score = Math.round(Number(raw.score) || 0);
            if (summary.isSelf) {
              // Luôn đồng bộ với tiến trình mới nhất trên máy của chính mình
              summary.weekPoints = Math.max(summary.weekPoints, selfProfile.weekPoints);
              summary.biggestCm = Math.max(summary.biggestCm, selfProfile.biggestCm);
              summary.speciesCount = Math.max(summary.speciesCount, selfProfile.speciesCount);
              summary.fishCount = Math.max(summary.fishCount, selfProfile.fishCount);
              summary.level = Math.max(summary.level, selfProfile.level);
              summary.rodId = selfProfile.rodId;
              summary.rodEnchant = selfProfile.rodEnchant;
              summary.reelId = selfProfile.reelId;
              summary.bobberId = selfProfile.bobberId;
              summary.cosmetics = selfProfile.cosmetics;
              summary.chibiId = selfProfile.chibiId;
              if (selfProfile.activeTitle) summary.activeTitle = selfProfile.activeTitle;
              score = Math.max(score, scoreForBoard({ ...selfProfile, rareScore: Math.max(rawRare, selfProfile.rareScore) }, board));
            }
            return {
              ...summary,
              rank: 0,
              score,
              unit,
              subtitle: subtitleForBoard({ ...summary, rareScore: rawRare }, board),
            };
          });
      }
    } catch (e) {
      console.warn('[socialApi] fetchRichLeaderboard error:', e);
    }
  }

  const combined: RichLeaderboardRow[] = [...dbRows];
  let source: 'db' | 'hybrid' | 'local' = dbRows.length > 0 ? 'db' : 'local';

  // Đảm bảo bản thân luôn xuất hiện trên BXH
  if (!combined.some((r) => r.isSelf)) {
    combined.push({
      ...selfProfile,
      rank: 0,
      score: scoreForBoard(selfProfile, board),
      unit,
      subtitle: subtitleForBoard(selfProfile, board),
    });
  }

  // Nếu offline hoặc máy chủ chưa đủ 5 cần thủ thật -> bổ sung Tuyển Thủ Showcase để bảng luôn sôi động & đua top hấp dẫn
  if (dbRows.length < 5) {
    source = dbRows.length > 0 ? 'hybrid' : 'local';
    const seenNames = new Set(combined.map((r) => stripVietnamese(r.name)));
    const blueprints = buildShowcaseBlueprints(wk);
    for (const bp of blueprints) {
      if (seenNames.has(stripVietnamese(bp.name))) continue;
      const prof = blueprintToProfile(bp, localStore);
      combined.push({
        ...prof,
        rank: 0,
        score: scoreForBoard(prof, board),
        unit,
        subtitle: subtitleForBoard(prof, board),
      });
      seenNames.add(stripVietnamese(bp.name));
    }
  }

  combined.sort(
    (a, b) =>
      b.score - a.score ||
      b.weekPoints - a.weekPoints ||
      b.biggestCm - a.biggestCm ||
      b.level - a.level ||
      (a.isSelf ? -1 : b.isSelf ? 1 : a.name.localeCompare(b.name)),
  );

  const ranked = combined.map((row, idx) => ({ ...row, rank: idx + 1 }));
  return { rows: ranked, source };
}

/** Lấy hồ sơ công khai đầy đủ của 1 cần thủ bất kỳ (để mở `PlayerInspectModal`) */
export async function fetchAnglerProfile(
  targetId: string,
  fallbackHint?: Partial<PublicAnglerSummary>,
  gInput?: GameState,
): Promise<PublicAnglerProfile | null> {
  const g = gInput ?? useGame.getState().game;
  const meId = getActiveUser()?.id ?? null;
  const localStore = readLocalSocial();

  if (targetId === 'self' || (meId && targetId === meId)) {
    const selfProf = buildSelfAnglerProfile(g);
    if (isOnlineReady() && db && meId) {
      try {
        const { data, error } = await db.rpc('get_public_angler_profile', { p_target_id: meId });
        if (!error && data && typeof data === 'object') {
          const dbSelf = mapDbProfile(data as Record<string, unknown>, meId);
          selfProf.likesCount = dbSelf.likesCount;
        }
      } catch {
        // giữ nguyên local self profile
      }
    }
    return selfProf;
  }

  if (isUuid(targetId) && isOnlineReady() && db) {
    try {
      const { data, error } = await db.rpc('get_public_angler_profile', { p_target_id: targetId });
      if (!error && data && typeof data === 'object') {
        return mapDbProfile(data as Record<string, unknown>, meId);
      }
    } catch (e) {
      console.warn('[socialApi] fetchAnglerProfile error:', e);
    }
  }

  const wk = weekKey(Date.now());
  const blueprints = buildShowcaseBlueprints(wk);
  const byId = blueprints.find((b) => b.userId === targetId);
  if (byId) return blueprintToProfile(byId, localStore, fallbackHint);

  if (fallbackHint?.name) {
    const norm = stripVietnamese(fallbackHint.name);
    const byName = blueprints.find((b) => stripVietnamese(b.name) === norm);
    if (byName) return blueprintToProfile(byName, localStore, fallbackHint);
  }

  return synthesizeFallbackProfile(targetId, fallbackHint, localStore);
}

/** Tìm kiếm cần thủ theo tên (Online Supabase + Showcase fallback) */
export async function searchAnglers(query: string, gInput?: GameState): Promise<PublicAnglerSummary[]> {
  const g = gInput ?? useGame.getState().game;
  const qNorm = stripVietnamese(query);
  const meId = getActiveUser()?.id ?? null;
  const localStore = readLocalSocial();
  const selfNameNorm = stripVietnamese(g.profile?.name || '');

  const results: PublicAnglerSummary[] = [];
  const seenIds = new Set<string>();
  const seenNames = new Set<string>();

  if (isOnlineReady() && db) {
    try {
      const { data, error } = await db.rpc('search_anglers', {
        p_query: query.trim(),
        p_limit: 15,
      });
      if (!error && Array.isArray(data)) {
        for (const raw of data) {
          if (!raw || typeof raw !== 'object') continue;
          const mapped = mapDbSummary(raw as Record<string, unknown>, meId);
          if (mapped.isSelf) continue;
          results.push(mapped);
          seenIds.add(mapped.userId);
          seenNames.add(stripVietnamese(mapped.name));
        }
      }
    } catch (e) {
      console.warn('[socialApi] searchAnglers error:', e);
    }
  }

  if (results.length < 8) {
    const blueprints = buildShowcaseBlueprints(weekKey(Date.now()));
    for (const bp of blueprints) {
      const nameNorm = stripVietnamese(bp.name);
      if (seenIds.has(bp.userId) || seenNames.has(nameNorm) || (selfNameNorm && nameNorm === selfNameNorm)) {
        continue;
      }
      if (!qNorm || nameNorm.includes(qNorm) || bp.userId.toLowerCase().includes(qNorm)) {
        results.push(blueprintToProfile(bp, localStore));
        seenIds.add(bp.userId);
        seenNames.add(nameNorm);
        if (results.length >= 15) break;
      }
    }
  }

  return results;
}

/** Tải danh sách Bạn Bè, Lời Mời Đang Chờ (Đến) & Đã Gửi (Đi) */
export async function fetchFriendsState(_gInput?: GameState): Promise<FriendsState> {
  const meId = getActiveUser()?.id ?? null;
  const localStore = readLocalSocial();
  const wk = weekKey(Date.now());
  const blueprints = buildShowcaseBlueprints(wk);
  const bpMap = new Map(blueprints.map((b) => [b.userId, b]));

  const friends: FriendEntry[] = [];
  const incoming: FriendEntry[] = [];
  const outgoing: FriendEntry[] = [];
  const seen = new Set<string>();
  let source: 'db' | 'local' = 'local';

  if (isOnlineReady() && db) {
    try {
      const { data, error } = await db.rpc('list_friends');
      if (!error && data && typeof data === 'object') {
        source = 'db';
        const obj = data as Record<string, unknown>;
        const parseList = (arr: unknown, target: FriendEntry[]) => {
          if (!Array.isArray(arr)) return;
          for (const item of arr) {
            if (!item || typeof item !== 'object') continue;
            const raw = item as Record<string, unknown>;
            const summary = mapDbSummary(raw, meId);
            seen.add(summary.userId);
            target.push({
              ...summary,
              since: typeof raw.since === 'string' ? raw.since : undefined,
            });
          }
        };
        parseList(obj.friends, friends);
        parseList(obj.incoming, incoming);
        parseList(obj.outgoing, outgoing);
      }
    } catch (e) {
      console.warn('[socialApi] fetchFriendsState error:', e);
    }
  }

  // Gộp các bạn bè / lời mời từ kho lưu cục bộ (chế độ Offline hoặc Tuyển Thủ Showcase)
  const resolveLocalEntry = (
    id: string,
    meta: { since: string; hint?: Partial<PublicAnglerSummary> },
    status: FriendStatus,
  ): FriendEntry => {
    const bp = bpMap.get(id);
    const prof = bp ? blueprintToProfile(bp, localStore, meta.hint) : synthesizeFallbackProfile(id, meta.hint, localStore);
    return {
      ...prof,
      friendStatus: status,
      since: meta.since,
    };
  };

  for (const [id, meta] of Object.entries(localStore.friends)) {
    if (seen.has(id)) continue;
    seen.add(id);
    friends.push(resolveLocalEntry(id, meta, 'accepted'));
  }
  for (const [id, meta] of Object.entries(localStore.incoming)) {
    if (seen.has(id)) continue;
    seen.add(id);
    incoming.push(resolveLocalEntry(id, meta, 'pending_received'));
  }
  for (const [id, meta] of Object.entries(localStore.outgoing)) {
    if (seen.has(id)) continue;
    seen.add(id);
    outgoing.push(resolveLocalEntry(id, meta, 'pending_sent'));
  }

  return { friends, incoming, outgoing, source };
}

/** Gửi lời mời kết bạn (Online UUID qua Supabase RPC; Showcase/Offline kết bạn ngay và lưu cục bộ) */
export async function sendFriendRequest(
  targetId: string,
  summaryHint?: Partial<PublicAnglerSummary>,
): Promise<{ ok: boolean; status: FriendStatus; message: string }> {
  const meId = getActiveUser()?.id ?? null;
  if (!targetId || targetId === 'self' || (meId && targetId === meId)) {
    return { ok: false, status: 'self', message: 'Không thể tự kết bạn với chính mình!' };
  }

  if (isUuid(targetId) && isOnlineReady() && db) {
    try {
      const { data, error } = await db.rpc('send_friend_request', { p_target_id: targetId });
      if (error) {
        return { ok: false, status: 'none', message: error.message || 'Không gửi được lời mời kết bạn' };
      }
      const status = normalizeFriendStatus((data as Record<string, unknown> | null)?.status ?? 'pending_sent');
      const label = summaryHint?.name || 'cần thủ';
      return {
        ok: true,
        status,
        message:
          status === 'accepted'
            ? `💚 Đã trở thành bạn bè với ${label}!`
            : `✉️ Đã gửi lời mời kết bạn tới ${label}!`,
      };
    } catch (e) {
      return { ok: false, status: 'none', message: e instanceof Error ? e.message : 'Lỗi kết nối máy chủ' };
    }
  }

  // Offline / Tuyển Thủ Showcase -> kết bạn ngay để trải nghiệm tức thì
  const store = readLocalSocial();
  const nowIso = new Date().toISOString();
  delete store.incoming[targetId];
  delete store.outgoing[targetId];
  store.friends[targetId] = { since: nowIso, hint: summaryHint };
  writeLocalSocial(store);
  const label = summaryHint?.name || 'cần thủ';
  return { ok: true, status: 'accepted', message: `💚 Đã kết bạn với ${label}!` };
}

/** Chấp nhận lời mời kết bạn */
export async function acceptFriendRequest(
  requesterId: string,
): Promise<{ ok: boolean; status: FriendStatus; message: string }> {
  if (isUuid(requesterId) && isOnlineReady() && db) {
    try {
      const { data, error } = await db.rpc('accept_friend_request', { p_requester_id: requesterId });
      if (error) {
        return { ok: false, status: 'none', message: error.message || 'Không thể chấp nhận lời mời' };
      }
      const status = normalizeFriendStatus((data as Record<string, unknown> | null)?.status ?? 'accepted');
      return { ok: true, status, message: '💚 Đã đồng ý kết bạn!' };
    } catch (e) {
      return { ok: false, status: 'none', message: e instanceof Error ? e.message : 'Lỗi kết nối máy chủ' };
    }
  }

  const store = readLocalSocial();
  const prev = store.incoming[requesterId];
  delete store.incoming[requesterId];
  delete store.outgoing[requesterId];
  store.friends[requesterId] = { since: new Date().toISOString(), hint: prev?.hint };
  writeLocalSocial(store);
  return { ok: true, status: 'accepted', message: '💚 Đã đồng ý kết bạn!' };
}

/** Hủy kết bạn / Từ chối lời mời / Rút lời mời đã gửi */
export async function removeFriend(
  otherId: string,
): Promise<{ ok: boolean; status: FriendStatus; message: string }> {
  if (isUuid(otherId) && isOnlineReady() && db) {
    try {
      const { error } = await db.rpc('remove_friend', { p_other_id: otherId });
      if (error) {
        return { ok: false, status: 'none', message: error.message || 'Không thể cập nhật quan hệ bạn bè' };
      }
      return { ok: true, status: 'none', message: 'Đã cập nhật danh sách bạn bè' };
    } catch (e) {
      return { ok: false, status: 'none', message: e instanceof Error ? e.message : 'Lỗi kết nối máy chủ' };
    }
  }

  const store = readLocalSocial();
  delete store.friends[otherId];
  delete store.incoming[otherId];
  delete store.outgoing[otherId];
  writeLocalSocial(store);
  return { ok: true, status: 'none', message: 'Đã cập nhật danh sách bạn bè' };
}

/** Thả Tim / Bỏ Tim hồ sơ cần thủ */
export async function toggleAnglerLike(
  targetId: string,
): Promise<{ ok: boolean; liked: boolean; likesCount: number }> {
  const meId = getActiveUser()?.id ?? null;
  if (!targetId || targetId === 'self' || (meId && targetId === meId)) {
    return { ok: false, liked: false, likesCount: 0 };
  }

  if (isUuid(targetId) && isOnlineReady() && db) {
    try {
      const { data, error } = await db.rpc('toggle_angler_like', { p_target_id: targetId });
      if (!error && data && typeof data === 'object') {
        const obj = data as Record<string, unknown>;
        return {
          ok: true,
          liked: Boolean(obj.liked),
          likesCount: Math.max(0, Number(obj.likes_count) || 0),
        };
      }
    } catch (e) {
      console.warn('[socialApi] toggleAnglerLike error:', e);
    }
  }

  const store = readLocalSocial();
  const nextLiked = !store.likes[targetId];
  if (nextLiked) store.likes[targetId] = true;
  else delete store.likes[targetId];
  writeLocalSocial(store);

  const bp = buildShowcaseBlueprints(weekKey(Date.now())).find((b) => b.userId === targetId);
  const baseLikes = bp ? bp.baseLikes : 8 + (hashStr(`fallback:${targetId}:`) % 35);
  return { ok: true, liked: nextLiked, likesCount: baseLikes + (nextLiked ? 1 : 0) };
}
