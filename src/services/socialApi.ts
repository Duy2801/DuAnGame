import { create } from 'zustand';
import { lookOf, type AvatarLook, type HairStyle } from '../art/avatar';
import { CHIBI_MODELS, isPlayableChibiId, type PlayableChibiId } from '../art/chibiSprites';
import { ALL_FISH_SPECIES } from '../game/config/fishingZones';
import { FISH_BY_ID, fishKg } from '../game/config/life';
import { fitsGender, ROD_BY_ID } from '../game/config/shops';
import { TITLE_BY_ID } from '../game/config/titles';
import { giveReward, rewardText } from '../game/logic/core';
import { FISH_BOT_NAMES } from '../game/logic/fishrank';
import { gainXp, inferDefaultChibiId, isPlayableChibiIdForGender, resolveProfileChibiId } from '../game/logic/player';
import { getRankedLeagueInfo } from '../game/logic/tournaments';
import type { CaughtFish, FishMutationId, GameState, Reward, RodEnchantId, TrophyMomentKind } from '../game/types';
import { WEEK_MS, hashStr, mulberry32, weekKey, weekStart } from '../game/utils';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { ONLINE } from './config';
import { devWarn, safeUiError } from './safeError';
import {
  db,
  getActiveUser,
  pushAllDebounced,
  sendFriendSignal,
  sendFriendWhisper,
  useOnline,
  type OnlinePlayerBroadcast,
  type WorldLobbyPlayer,
} from './online';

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
  affinityXp?: number;
  isPinned?: boolean;
  giftSentToday?: boolean;
  /** Huy hiệu Top / Bậc Hạng nổi bật để trưng bày trong modal */
  topBadges: string[];
}

export interface FriendEntry extends PublicAnglerSummary {
  since?: string;
  affinityXp: number;
  isPinned: boolean;
  giftSentToday: boolean;
  unclaimedGiftId?: string | null;
}

export interface FriendsState {
  friends: FriendEntry[];
  incoming: FriendEntry[];
  outgoing: FriendEntry[];
  source: 'db' | 'local';
}

export type FriendGiftKind = 'bait_pack' | 'lucky_gold' | 'shell_pearl';

export const MAX_DAILY_FRIEND_GIFTS = 5;

export interface FriendGiftDef {
  kind: FriendGiftKind;
  name: string;
  shortName: string;
  emoji: string;
  color: string;
  costGold: number;
  desc: string;
  buildReward: (tierLevel: number) => { reward: Reward; xp: number };
}

export interface IncomingFriendGift {
  id: string;
  senderId: string;
  senderName: string;
  senderGender: 'm' | 'f';
  senderChibiId: PlayableChibiId;
  senderCosmetics: EquippedCosmeticsMap;
  senderLevel: number;
  giftKind: FriendGiftKind;
  note: string;
  dayKey: string;
  createdAt: string;
  affinityXp: number;
}

export interface FriendGiftsState {
  incoming: IncomingFriendGift[];
  sentTodayIds: string[];
  dailySent: number;
  dayKey: string;
  source: 'db' | 'local';
}

export interface AffinityTierInfo {
  level: 1 | 2 | 3 | 4 | 5;
  name: string;
  emoji: string;
  color: string;
  glow: string;
  minXp: number;
  nextXp: number | null;
  progressPct: number;
  perk: string;
}

export interface DirectMessage {
  id: string;
  peerId: string;
  fromId: string;
  fromName: string;
  text: string;
  at: number;
  isMine: boolean;
}

export interface FriendPresenceInfo {
  online: boolean;
  sameMap: boolean;
  mapId?: string;
  zoneId?: number;
  tx?: number;
  ty?: number;
  isFishing?: boolean;
  isReeling?: boolean;
  inBoat?: boolean;
  peer?: OnlinePlayerBroadcast;
  worldPlayer?: WorldLobbyPlayer;
  statusLabel: string;
}

export const FRIEND_GIFT_DEFS: readonly FriendGiftDef[] = [
  {
    kind: 'bait_pack',
    name: 'Túi Mồi Ngon',
    shortName: 'Mồi Ngon',
    emoji: '🦐',
    color: '#38bdf8',
    costGold: 150,
    desc: 'Phí 150🪙 · Gửi Mồi Tôm & Vàng nhỏ · +15 Độ Thân Mật (tối đa 5 lượt/ngày)',
    buildReward: (tier) => ({
      reward: {
        gold: 90 + tier * 20,
        items: { bait_shrimp: tier >= 4 ? 3 : 2 },
      },
      xp: 15 + tier * 5,
    }),
  },
  {
    kind: 'lucky_gold',
    name: 'Lì Xì Tài Lộc',
    shortName: 'Lì Xì Vàng',
    emoji: '🪙',
    color: '#fbbf24',
    costGold: 250,
    desc: 'Phí 250🪙 · Gửi lì xì Vàng thân tình · +15 Độ Thân Mật (tối đa 5 lượt/ngày)',
    buildReward: (tier) => ({
      reward: { gold: 180 + tier * 35 },
      xp: 20 + tier * 6,
    }),
  },
  {
    kind: 'shell_pearl',
    name: 'Hộp Ngọc Sò Biển',
    shortName: 'Ngọc Sò',
    emoji: '🐚',
    color: '#c084fc',
    costGold: 200,
    desc: 'Phí 200🪙 · Gửi 1 Sò Biển kỷ niệm · +15 Độ Thân Mật (tối đa 5 lượt/ngày)',
    buildReward: (tier) => ({
      reward: { shells: 1, gold: 60 + tier * 15 },
      xp: 18 + tier * 5,
    }),
  },
];

export const FRIEND_GIFT_BY_KIND: Record<FriendGiftKind, FriendGiftDef> = {
  bait_pack: FRIEND_GIFT_DEFS[0],
  lucky_gold: FRIEND_GIFT_DEFS[1],
  shell_pearl: FRIEND_GIFT_DEFS[2],
};

export const AFFINITY_TIERS: readonly Omit<AffinityTierInfo, 'progressPct'>[] = [
  {
    level: 1,
    name: 'Mới Quen',
    emoji: '🌱',
    color: '#94a3b8',
    glow: 'rgba(148, 163, 184, 0.25)',
    minXp: 0,
    nextXp: 50,
    perk: 'Mở Tặng Quà Hằng Ngày & Nhắn Riêng',
  },
  {
    level: 2,
    name: 'Đồng Hành',
    emoji: '🤝',
    color: '#34d399',
    glow: 'rgba(52, 211, 153, 0.35)',
    minXp: 50,
    nextXp: 150,
    perk: 'Khung Xanh Ngọc · Quà +20% thưởng',
  },
  {
    level: 3,
    name: 'Tri Kỷ',
    emoji: '💙',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.42)',
    minXp: 150,
    nextXp: 350,
    perk: 'Khung Tinh Tú · Quà thêm Mồi Hiếm',
  },
  {
    level: 4,
    name: 'Huynh Đệ',
    emoji: '🌟',
    color: '#fbbf24',
    glow: 'rgba(251, 191, 36, 0.48)',
    minXp: 350,
    nextXp: 700,
    perk: 'Khung Hoàng Kim · Quà thêm Sò & Mồi Mực',
  },
  {
    level: 5,
    name: 'Huyền Thoại Đôi',
    emoji: '👑',
    color: '#f472b6',
    glow: 'rgba(244, 114, 182, 0.56)',
    minXp: 700,
    nextXp: null,
    perk: 'Hào Quang Mythic · Quà tối đa cấp 5',
  },
];

export function getAffinityInfo(rawXp: number | undefined): AffinityTierInfo {
  const xp = Math.max(0, Math.floor(Number(rawXp) || 0));
  let tier = AFFINITY_TIERS[0];
  for (const t of AFFINITY_TIERS) {
    if (xp >= t.minXp) tier = t;
  }
  const progressPct =
    tier.nextXp === null
      ? 100
      : Math.min(100, Math.max(0, Math.round(((xp - tier.minXp) / Math.max(1, tier.nextXp - tier.minXp)) * 100)));
  return { ...tier, progressPct };
}

export function getTodayDayKeyVn(): string {
  const vnNow = new Date(Date.now() + 7 * 3600_000);
  return vnNow.toISOString().slice(0, 10);
}

/** Mã Bạn Bè ngắn gọn dễ chia sẻ (VD: #A1B2C3D4) */
export function getMyFriendCode(): string {
  const u = getActiveUser();
  if (u?.id) return `#${u.id.slice(0, 8).toUpperCase()}`;
  const name = useGame.getState().game.profile?.name || 'angler';
  const h = (hashStr(`code:${name}`) >>> 0).toString(16).padStart(8, '0').slice(0, 8).toUpperCase();
  return `#${h}`;
}

export function formatLastSeen(iso?: string): string {
  if (!iso) return 'Ngoại tuyến';
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Ngoại tuyến';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60_000));
  if (diffMin < 5) return 'Vừa online';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} giờ trước`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 30) return `${diffDay} ngày trước`;
  return 'Lâu chưa online';
}

const PRESENCE_MAP_SHORT: Record<string, string> = {
  lake: 'Vịnh Thanh Bình',
  coral_island: 'Đảo San Hô',
  lantern_town: 'Phố Hoa Đăng',
  aurora_fjord: 'Vịnh Cực Quang',
  sunset_mirage: 'Ảo Ảnh Hoàng Hôn',
  starfall_abyss: 'Đầm Sao Băng',
};

export function resolveFriendPresence(
  userId: string,
  peers: OnlinePlayerBroadcast[],
  worldPlayers: WorldLobbyPlayer[],
): FriendPresenceInfo {
  const peer = peers.find((p) => p.userId === userId);
  if (peer) {
    const mapLabel = PRESENCE_MAP_SHORT[peer.map] ?? 'Hồ Thanh Bình';
    const isReeling = peer.fishing?.phase === 'reel';
    const isFishing = Boolean(peer.fishing);
    const statusLabel = isReeling
      ? `⚡ Đang giật cá · ${mapLabel}`
      : isFishing
        ? `🎣 Đang câu · ${mapLabel}`
        : peer.inBoat
          ? `⛵ Chèo thuyền · ${mapLabel}`
          : `🟢 Cùng map · ${mapLabel}`;
    return {
      online: true,
      sameMap: true,
      mapId: peer.map,
      tx: Math.round(peer.x / 16),
      ty: Math.round(peer.y / 16),
      isFishing,
      isReeling,
      inBoat: peer.inBoat,
      peer,
      statusLabel,
    };
  }
  const wp = worldPlayers.find((w) => w.userId === userId);
  if (wp) {
    const mapLabel = PRESENCE_MAP_SHORT[wp.map] ?? 'Hồ Thanh Bình';
    const statusLabel = wp.isFishing
      ? `🎣 Đang câu · ${mapLabel}`
      : wp.inBoat
        ? `⛵ Chèo thuyền · ${mapLabel}`
        : `🟢 Trực tuyến · ${mapLabel}`;
    return {
      online: true,
      sameMap: false,
      mapId: wp.map,
      zoneId: wp.zoneId,
      tx: wp.tx,
      ty: wp.ty,
      isFishing: wp.isFishing,
      inBoat: wp.inBoat,
      worldPlayer: wp,
      statusLabel,
    };
  }
  return {
    online: false,
    sameMap: false,
    statusLabel: '⚪ Ngoại tuyến',
  };
}

// ----------------------------------------------------------------------------
// Helpers chuẩn hóa & tiện ích Avatar
// ----------------------------------------------------------------------------

const LOCAL_SOCIAL_KEY_PREFIX = 'ho-thanh-binh:social:v2:';
const LEGACY_LOCAL_SOCIAL_KEY = 'ho-thanh-binh:social:v1';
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
  friends: Record<string, { since: string; hint?: Partial<PublicAnglerSummary>; affinityXp?: number; pinned?: boolean }>;
  incoming: Record<string, { since: string; hint?: Partial<PublicAnglerSummary> }>;
  outgoing: Record<string, { since: string; hint?: Partial<PublicAnglerSummary> }>;
  likes: Record<string, boolean>;
  /** dayKey -> danh sách userId đã gửi quà hôm nay (chế độ cục bộ) */
  giftsSentByDay: Record<string, string[]>;
  /** Hộp quà cục bộ (chế độ Offline) */
  localGifts: IncomingFriendGift[];
  /** Nhật ký tin nhắn riêng 1-1 theo peerId */
  dms: Record<string, DirectMessage[]>;
  /** Số tin nhắn riêng chưa đọc theo peerId */
  unreadDmByUser: Record<string, number>;
}

function activeLocalSocialKey(): string {
  const uid = getActiveUser()?.id;
  return `${LOCAL_SOCIAL_KEY_PREFIX}${uid || 'local'}`;
}

function emptyLocalSocial(): LocalSocialStore {
  return {
    initialized: true,
    friends: {},
    incoming: {},
    outgoing: {},
    likes: {},
    giftsSentByDay: {},
    localGifts: [],
    dms: {},
    unreadDmByUser: {},
  };
}

function readLocalSocial(): LocalSocialStore {
  const key = activeLocalSocialKey();
  const isOnlineAccount = Boolean(getActiveUser()?.id && ONLINE);
  try {
    const raw = localStorage.getItem(key) ?? (!isOnlineAccount ? localStorage.getItem(LEGACY_LOCAL_SOCIAL_KEY) : null);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalSocialStore>;
      return {
        initialized: Boolean(parsed.initialized),
        friends: parsed.friends && typeof parsed.friends === 'object' ? parsed.friends : {},
        incoming: parsed.incoming && typeof parsed.incoming === 'object' ? parsed.incoming : {},
        outgoing: parsed.outgoing && typeof parsed.outgoing === 'object' ? parsed.outgoing : {},
        likes: parsed.likes && typeof parsed.likes === 'object' ? parsed.likes : {},
        giftsSentByDay: parsed.giftsSentByDay && typeof parsed.giftsSentByDay === 'object' ? parsed.giftsSentByDay : {},
        localGifts: Array.isArray(parsed.localGifts) ? parsed.localGifts : [],
        dms: parsed.dms && typeof parsed.dms === 'object' ? parsed.dms : {},
        unreadDmByUser: parsed.unreadDmByUser && typeof parsed.unreadDmByUser === 'object' ? parsed.unreadDmByUser : {},
      };
    }
  } catch {
    // bỏ qua lỗi localStorage
  }

  // Tài khoản Online: KHÔNG bao giờ nhồi bot ảo chi_ha vào danh sách lời mời!
  if (isOnlineAccount) {
    const fresh = emptyLocalSocial();
    writeLocalSocial(fresh);
    return fresh;
  }

  // Chế độ Offline cục bộ: tặng sẵn 1 người bạn (Ông Năm) + 1 hộp quà chào mừng + 1 lời mời (Chị Hà) để trải nghiệm đầy đủ tính năng
  const today = getTodayDayKeyVn();
  const seeded: LocalSocialStore = {
    initialized: true,
    friends: {
      ong_nam: { since: new Date(Date.now() - 86_400_000 * 3).toISOString(), affinityXp: 65, pinned: true },
    },
    incoming: {
      chi_ha: { since: new Date(Date.now() - 3600_000).toISOString() },
    },
    outgoing: {},
    likes: {},
    giftsSentByDay: {},
    localGifts: [
      {
        id: 'welcome_gift_ong_nam',
        senderId: 'ong_nam',
        senderName: 'Ông Năm',
        senderGender: 'm',
        senderChibiId: 'm_angler',
        senderCosmetics: normalizeCosmetics({ hat: 'hat_nonla', top: 'top_angler_vest' }, 'm'),
        senderLevel: 46,
        giftKind: 'bait_pack',
        note: 'Chào mừng con ra bến Hồ Thanh Bình! Cầm ít mồi tôm đi câu cá lớn nhé!',
        dayKey: today,
        createdAt: new Date(Date.now() - 1800_000).toISOString(),
        affinityXp: 65,
      },
    ],
    dms: {
      ong_nam: [
        {
          id: 'dm_seed_1',
          peerId: 'ong_nam',
          fromId: 'ong_nam',
          fromName: 'Ông Năm',
          text: 'Chào cháu! Hôm nay mặt hồ êm ả, thử sang Đầm Sen hoặc Đảo San Hô thả cần xem sao nhé 🎣',
          at: Date.now() - 900_000,
          isMine: false,
        },
      ],
    },
    unreadDmByUser: { ong_nam: 1 },
  };
  writeLocalSocial(seeded);
  return seeded;
}

function writeLocalSocial(store: LocalSocialStore) {
  try {
    localStorage.setItem(activeLocalSocialKey(), JSON.stringify(store));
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
    affinityXp: Math.max(0, Number(raw.affinity_xp) || 0),
    isPinned: Boolean(raw.is_pinned),
    giftSentToday: Boolean(raw.gift_sent_today),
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
              summary.activeTitle = selfProfile.activeTitle;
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
      devWarn('[socialApi] fetchRichLeaderboard error:', e);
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

// ----------------------------------------------------------------------------
// IN-MEMORY PROFILE CACHE (45s TTL) + INSTANT SEED FOR ZERO-LAG INSPECT
// ----------------------------------------------------------------------------

const PROFILE_CACHE_TTL_MS = 45_000;
const profileCache = new Map<string, { data: PublicAnglerProfile; at: number }>();

/** Trả về hồ sơ đã cache (nếu còn mới trong 45s) để mở thẻ đối phương tức thì 0ms */
export function getCachedAnglerProfile(targetId: string): PublicAnglerProfile | null {
  const hit = profileCache.get(targetId);
  if (!hit) return null;
  if (Date.now() - hit.at > PROFILE_CACHE_TTL_MS) {
    profileCache.delete(targetId);
    return null;
  }
  return hit.data;
}

/** Cập nhật cục bộ 1 phần hồ sơ đang cache (ví dụ khi vừa thả tim/kết bạn/tặng quà) */
export function patchCachedAnglerProfile(targetId: string, patch: Partial<PublicAnglerProfile>): void {
  const hit = profileCache.get(targetId);
  if (!hit) return;
  profileCache.set(targetId, { data: { ...hit.data, ...patch }, at: Date.now() });
}

/** Xóa cache hồ sơ 1 người hoặc toàn bộ (khi đăng xuất / đổi phiên) */
export function invalidateAnglerProfileCache(targetId?: string): void {
  if (targetId) profileCache.delete(targetId);
  else profileCache.clear();
}

/** Dựng bản xem trước tức thì 0ms từ dữ liệu live peer / fallbackHint / cache trong lúc tải bổ sung DB */
export function buildInstantProfileSeed(
  targetId: string,
  fallbackHint?: Partial<PublicAnglerSummary>,
  livePeer?: OnlinePlayerBroadcast | null,
  gInput?: GameState,
): PublicAnglerProfile | null {
  const meId = getActiveUser()?.id ?? null;
  if (targetId === 'self' || (meId && targetId === meId)) {
    return buildSelfAnglerProfile(gInput ?? useGame.getState().game);
  }
  const cached = getCachedAnglerProfile(targetId);
  if (cached) return cached;

  const localStore = readLocalSocial();
  const wk = weekKey(Date.now());
  const blueprints = buildShowcaseBlueprints(wk);
  const byId = blueprints.find((b) => b.userId === targetId);
  if (byId) return blueprintToProfile(byId, localStore, fallbackHint);

  if (livePeer) {
    const social = useSocialStore.getState();
    const fEntry = social.friends.find((f) => f.userId === targetId);
    const fStatus: FriendStatus = fEntry
      ? 'accepted'
      : social.incoming.some((f) => f.userId === targetId)
        ? 'pending_received'
        : social.outgoing.some((f) => f.userId === targetId)
          ? 'pending_sent'
          : 'none';
    const peerChibi = isPlayableChibiId(livePeer.appearance.chibiId) ? livePeer.appearance.chibiId : 'm_angler';
    const seed = synthesizeFallbackProfile(
      targetId,
      {
        ...fallbackHint,
        userId: targetId,
        name: livePeer.name,
        gender: livePeer.appearance.gender === 'f' ? 'f' : 'm',
        chibiId: peerChibi,
        cosmetics: {
          hat: livePeer.appearance.cosmetics?.hat ?? null,
          top: livePeer.appearance.cosmetics?.top ?? null,
          bottom: livePeer.appearance.cosmetics?.bottom ?? null,
          shoes: livePeer.appearance.cosmetics?.shoes ?? null,
          back: livePeer.appearance.cosmetics?.back ?? null,
          face: livePeer.appearance.cosmetics?.face ?? null,
          neck: livePeer.appearance.cosmetics?.neck ?? null,
          ear: livePeer.appearance.cosmetics?.ear ?? null,
          wings: livePeer.appearance.cosmetics?.wings ?? null,
          pet: livePeer.appearance.cosmetics?.pet ?? null,
        },
        rodId: livePeer.appearance.rodId || fallbackHint?.rodId || 'rod_bamboo',
        rodEnchant: (livePeer.meta?.rodEnchant as RodEnchantId | null | undefined) ?? fallbackHint?.rodEnchant ?? null,
        reelId: livePeer.meta?.reelId || fallbackHint?.reelId || 'reel_wood',
        bobberId: livePeer.meta?.bobberId || fallbackHint?.bobberId || 'bobber_classic',
        level: livePeer.level,
        activeTitle: livePeer.titleId ?? fallbackHint?.activeTitle ?? null,
        fishCount: Math.max(livePeer.meta?.totalFish ?? 0, fallbackHint?.fishCount ?? 0),
        speciesCount: Math.max(livePeer.meta?.speciesCount ?? 0, fallbackHint?.speciesCount ?? 0),
        biggestCm: Math.max(livePeer.meta?.biggestCm ?? 0, fallbackHint?.biggestCm ?? 0),
        friendStatus: fStatus,
      },
      localStore,
    );
    seed.appearance = {
      chibiId: peerChibi,
      hair: livePeer.appearance.hair ?? seed.appearance.hair,
      hairStyle: livePeer.appearance.hairStyle || seed.appearance.hairStyle,
      skin: livePeer.appearance.skin ?? seed.appearance.skin,
      eyes: livePeer.appearance.eyes ?? seed.appearance.eyes,
      eyeStyle: livePeer.appearance.eyeStyle || seed.appearance.eyeStyle,
      cloth: livePeer.appearance.cloth ?? seed.appearance.cloth,
    };
    if (livePeer.meta?.biggestName) seed.biggestFishName = livePeer.meta.biggestName;
    if (fEntry) {
      seed.affinityXp = fEntry.affinityXp;
      seed.isPinned = fEntry.isPinned;
      seed.giftSentToday = fEntry.giftSentToday;
    }
    return seed;
  }

  if (fallbackHint?.name) {
    const norm = stripVietnamese(fallbackHint.name);
    const byName = blueprints.find((b) => stripVietnamese(b.name) === norm);
    if (byName) return blueprintToProfile(byName, localStore, fallbackHint);
    return synthesizeFallbackProfile(targetId, fallbackHint, localStore);
  }
  return null;
}

/** Lấy hồ sơ công khai đầy đủ của 1 cần thủ bất kỳ (để mở `PlayerInspectModal`, có cache 45s) */
export async function fetchAnglerProfile(
  targetId: string,
  fallbackHint?: Partial<PublicAnglerSummary>,
  gInput?: GameState,
  opts?: { forceRefresh?: boolean },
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
    profileCache.set(targetId, { data: selfProf, at: Date.now() });
    return selfProf;
  }

  if (!opts?.forceRefresh) {
    const cached = getCachedAnglerProfile(targetId);
    if (cached) return cached;
  }

  if (isUuid(targetId) && isOnlineReady() && db) {
    try {
      const { data, error } = await db.rpc('get_public_angler_profile', { p_target_id: targetId });
      if (!error && data && typeof data === 'object') {
        const mapped = mapDbProfile(data as Record<string, unknown>, meId);
        profileCache.set(targetId, { data: mapped, at: Date.now() });
        return mapped;
      }
    } catch (e) {
      devWarn('[socialApi] fetchAnglerProfile error:', e);
    }
  }

  const wk = weekKey(Date.now());
  const blueprints = buildShowcaseBlueprints(wk);
  const byId = blueprints.find((b) => b.userId === targetId);
  if (byId) {
    const prof = blueprintToProfile(byId, localStore, fallbackHint);
    profileCache.set(targetId, { data: prof, at: Date.now() });
    return prof;
  }

  if (fallbackHint?.name) {
    const norm = stripVietnamese(fallbackHint.name);
    const byName = blueprints.find((b) => stripVietnamese(b.name) === norm);
    if (byName) {
      const prof = blueprintToProfile(byName, localStore, fallbackHint);
      profileCache.set(targetId, { data: prof, at: Date.now() });
      return prof;
    }
  }

  const synth = synthesizeFallbackProfile(targetId, fallbackHint, localStore);
  profileCache.set(targetId, { data: synth, at: Date.now() });
  return synth;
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
      devWarn('[socialApi] searchAnglers error:', e);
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
  const todayKey = getTodayDayKeyVn();
  const sentTodaySet = new Set(localStore.giftsSentByDay[todayKey] ?? []);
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
      if (error) {
        devWarn('[socialApi] list_friends error:', error.message);
      } else if (data && typeof data === 'object') {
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
              affinityXp: Math.max(0, Number(raw.affinity_xp) || 0),
              isPinned: Boolean(raw.is_pinned),
              giftSentToday: Boolean(raw.gift_sent_today),
              unclaimedGiftId: typeof raw.unclaimed_gift_id === 'string' ? raw.unclaimed_gift_id : null,
            });
          }
        };
        parseList(obj.friends, friends);
        parseList(obj.incoming, incoming);
        parseList(obj.outgoing, outgoing);
      }
    } catch (e) {
      devWarn('[socialApi] fetchFriendsState error:', e);
    }
  }

  // Gộp bạn bè cục bộ CHỈ khi đang ở chế độ Offline (hoặc các Tuyển Thủ Showcase do chính người chơi chủ động kết bạn)
  // Ở chế độ Online DB: tuyệt đối KHÔNG bao giờ nhồi bot ảo chi_ha vào incoming!
  const resolveLocalEntry = (
    id: string,
    meta: { since: string; hint?: Partial<PublicAnglerSummary>; affinityXp?: number; pinned?: boolean },
    status: FriendStatus,
  ): FriendEntry => {
    const bp = bpMap.get(id);
    const prof = bp ? blueprintToProfile(bp, localStore, meta.hint) : synthesizeFallbackProfile(id, meta.hint, localStore);
    const giftMatch = localStore.localGifts.find((x) => x.senderId === id);
    return {
      ...prof,
      friendStatus: status,
      since: meta.since,
      affinityXp: Math.max(0, Math.floor(Number(meta.affinityXp) || 0)),
      isPinned: Boolean(meta.pinned),
      giftSentToday: sentTodaySet.has(id),
      unclaimedGiftId: giftMatch?.id ?? null,
    };
  };

  for (const [id, meta] of Object.entries(localStore.friends)) {
    if (source === 'db' && isUuid(id)) continue;
    if (seen.has(id)) continue;
    seen.add(id);
    friends.push(resolveLocalEntry(id, meta, 'accepted'));
  }
  if (source !== 'db') {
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
  }

  friends.sort(
    (a, b) =>
      Number(b.isPinned) - Number(a.isPinned) ||
      b.affinityXp - a.affinityXp ||
      b.weekPoints - a.weekPoints ||
      b.level - a.level,
  );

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

  if (isUuid(targetId) && ONLINE) {
    if (!isOnlineReady() || !db) {
      return { ok: false, status: 'none', message: 'Mạng đang chập chờn — thử lại sau giây lát nhé!' };
    }
    try {
      const { data, error } = await db.rpc('send_friend_request', { p_target_id: targetId });
      if (error) {
        return { ok: false, status: 'none', message: safeUiError(error.message, 'Không gửi được lời mời kết bạn') };
      }
      const status = normalizeFriendStatus((data as Record<string, unknown> | null)?.status ?? 'pending_sent');
      const label = summaryHint?.name || 'cần thủ';
      sendFriendSignal(targetId, status === 'accepted' ? 'accepted' : 'request');
      void useSocialStore.getState().refreshAll({ silent: true });
      return {
        ok: true,
        status,
        message:
          status === 'accepted'
            ? `💚 Đã trở thành bạn bè với ${label}!`
            : `✉️ Đã gửi lời mời kết bạn tới ${label}!`,
      };
    } catch (e) {
      return { ok: false, status: 'none', message: safeUiError(e, 'Kết nối chập chờn, vui lòng thử lại') };
    }
  }

  // Offline / Tuyển Thủ Showcase -> kết bạn ngay để trải nghiệm tức thì
  const store = readLocalSocial();
  const nowIso = new Date().toISOString();
  delete store.incoming[targetId];
  delete store.outgoing[targetId];
  store.friends[targetId] = {
    since: nowIso,
    hint: summaryHint,
    affinityXp: store.friends[targetId]?.affinityXp ?? 10,
    pinned: store.friends[targetId]?.pinned ?? false,
  };
  writeLocalSocial(store);
  void useSocialStore.getState().refreshAll({ silent: true });
  const label = summaryHint?.name || 'cần thủ';
  return { ok: true, status: 'accepted', message: `💚 Đã kết bạn với ${label}!` };
}

/** Chấp nhận lời mời kết bạn */
export async function acceptFriendRequest(
  requesterId: string,
): Promise<{ ok: boolean; status: FriendStatus; message: string }> {
  if (isUuid(requesterId) && ONLINE) {
    if (!isOnlineReady() || !db) {
      return { ok: false, status: 'none', message: 'Mạng đang chập chờn — thử lại sau giây lát nhé!' };
    }
    try {
      const { data, error } = await db.rpc('accept_friend_request', { p_requester_id: requesterId });
      if (error) {
        void useSocialStore.getState().refreshAll({ silent: true });
        return { ok: false, status: 'none', message: safeUiError(error.message, 'Không thể chấp nhận lời mời') };
      }
      const status = normalizeFriendStatus((data as Record<string, unknown> | null)?.status ?? 'accepted');
      sendFriendSignal(requesterId, 'accepted');
      void useSocialStore.getState().refreshAll({ silent: true });
      return { ok: true, status, message: '💚 Đã đồng ý kết bạn!' };
    } catch (e) {
      return { ok: false, status: 'none', message: safeUiError(e, 'Kết nối chập chờn, vui lòng thử lại') };
    }
  }

  const store = readLocalSocial();
  const prev = store.incoming[requesterId];
  delete store.incoming[requesterId];
  delete store.outgoing[requesterId];
  store.friends[requesterId] = {
    since: new Date().toISOString(),
    hint: prev?.hint,
    affinityXp: 15,
    pinned: false,
  };
  writeLocalSocial(store);
  void useSocialStore.getState().refreshAll({ silent: true });
  return { ok: true, status: 'accepted', message: '💚 Đã đồng ý kết bạn!' };
}

/** Hủy kết bạn / Từ chối lời mời / Rút lời mời đã gửi (dọn sạch cả DB lẫn localStorage) */
export async function removeFriend(
  otherId: string,
): Promise<{ ok: boolean; status: FriendStatus; message: string }> {
  if (isUuid(otherId) && ONLINE) {
    if (!isOnlineReady() || !db) {
      return { ok: false, status: 'none', message: 'Mạng đang chập chờn — thử lại sau giây lát nhé!' };
    }
    try {
      const { error } = await db.rpc('remove_friend', { p_other_id: otherId });
      if (error) {
        return { ok: false, status: 'none', message: safeUiError(error.message, 'Không thể cập nhật danh sách bạn bè') };
      }
      sendFriendSignal(otherId, 'removed');
    } catch (e) {
      return { ok: false, status: 'none', message: safeUiError(e, 'Kết nối chập chờn, vui lòng thử lại') };
    }
  }

  // Luôn dọn luôn bản lưu cục bộ để tránh "bạn bè bóng ma" hồi sinh!
  invalidateAnglerProfileCache(otherId);
  const store = readLocalSocial();
  delete store.friends[otherId];
  delete store.incoming[otherId];
  delete store.outgoing[otherId];
  writeLocalSocial(store);
  void useSocialStore.getState().refreshAll({ silent: true });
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

  if (isUuid(targetId) && ONLINE) {
    if (!isOnlineReady() || !db) {
      return { ok: false, liked: false, likesCount: 0 };
    }
    try {
      const { data, error } = await db.rpc('toggle_angler_like', { p_target_id: targetId });
      if (error || !data || typeof data !== 'object') {
        devWarn('[socialApi] toggleAnglerLike error:', error?.message);
        return { ok: false, liked: false, likesCount: 0 };
      }
      const obj = data as Record<string, unknown>;
      const liked = Boolean(obj.liked);
      const likesCount = Math.max(0, Number(obj.likes_count) || 0);
      patchCachedAnglerProfile(targetId, { isLikedByMe: liked, likesCount });
      void useSocialStore.getState().refreshAll({ silent: true });
      return {
        ok: true,
        liked,
        likesCount,
      };
    } catch (e) {
      devWarn('[socialApi] toggleAnglerLike error:', e);
      return { ok: false, liked: false, likesCount: 0 };
    }
  }

  const store = readLocalSocial();
  const nextLiked = !store.likes[targetId];
  if (nextLiked) {
    store.likes[targetId] = true;
    if (store.friends[targetId]) {
      store.friends[targetId].affinityXp = (store.friends[targetId].affinityXp ?? 0) + 5;
    }
  } else {
    delete store.likes[targetId];
  }
  writeLocalSocial(store);

  const bp = buildShowcaseBlueprints(weekKey(Date.now())).find((b) => b.userId === targetId);
  const baseLikes = bp ? bp.baseLikes : 8 + (hashStr(`fallback:${targetId}:`) % 35);
  void useSocialStore.getState().refreshAll({ silent: true });
  return { ok: true, liked: nextLiked, likesCount: baseLikes + (nextLiked ? 1 : 0) };
}

// ============================================================================
// ⭐ GHIM BẠN THÂN, ĐỘ THÂN MẬT, QUÀ TẶNG HẰNG NGÀY, GỢI Ý & NHẮN RIÊNG 1-1
// ============================================================================

/** ⭐ Ghim hoặc bỏ ghim 1 người bạn thân lên đầu danh sách */
export async function togglePinFriend(
  friendId: string,
): Promise<{ ok: boolean; pinned: boolean; message: string }> {
  if (isUuid(friendId) && isOnlineReady() && db) {
    try {
      const { data, error } = await db.rpc('toggle_pin_friend', { p_friend_id: friendId });
      if (error) {
        return { ok: false, pinned: false, message: safeUiError(error.message, 'Không thể ghim bạn thân') };
      }
      const pinned = Boolean((data as Record<string, unknown> | null)?.pinned);
      void useSocialStore.getState().refreshAll({ silent: true });
      return { ok: true, pinned, message: pinned ? '⭐ Đã ghim lên đầu Bạn Thân!' : 'Đã bỏ ghim bạn bè' };
    } catch (e) {
      return { ok: false, pinned: false, message: safeUiError(e, 'Kết nối chập chờn, vui lòng thử lại') };
    }
  }

  const store = readLocalSocial();
  const entry = store.friends[friendId];
  if (!entry) return { ok: false, pinned: false, message: 'Chưa kết bạn với cần thủ này!' };
  entry.pinned = !entry.pinned;
  writeLocalSocial(store);
  void useSocialStore.getState().refreshAll({ silent: true });
  return { ok: true, pinned: entry.pinned, message: entry.pinned ? '⭐ Đã ghim lên đầu Bạn Thân!' : 'Đã bỏ ghim bạn bè' };
}

/** 💖 Cộng điểm Độ Thân Mật khi đi câu chung, tổ đội hoặc thách đấu cùng nhau */
export async function addFriendAffinity(friendId: string, points = 5): Promise<void> {
  if (!friendId) return;
  const pts = Math.max(1, Math.min(25, Math.floor(points)));
  if (isUuid(friendId) && isOnlineReady() && db) {
    try {
      await db.rpc('add_friend_affinity', { p_friend_id: friendId, p_points: pts });
      void useSocialStore.getState().refreshAll({ silent: true });
      return;
    } catch {
      // bỏ qua âm thầm
    }
  }
  const store = readLocalSocial();
  if (store.friends[friendId]) {
    store.friends[friendId].affinityXp = (store.friends[friendId].affinityXp ?? 0) + pts;
    writeLocalSocial(store);
    void useSocialStore.getState().refreshAll({ silent: true });
  }
}

/** 🎁 Tải Hộp Quà Bạn Bè chờ nhận & danh sách đã gửi hôm nay */
export async function fetchFriendGifts(): Promise<FriendGiftsState> {
  const todayKey = getTodayDayKeyVn();
  const localStore = readLocalSocial();
  const localSent = localStore.giftsSentByDay[todayKey] ?? [];

  if (isOnlineReady() && db) {
    try {
      const { data, error } = await db.rpc('list_friend_gifts');
      if (!error && data && typeof data === 'object') {
        const obj = data as Record<string, unknown>;
        const rawIncoming = Array.isArray(obj.incoming) ? obj.incoming : [];
        const incoming: IncomingFriendGift[] = rawIncoming
          .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
          .map((r) => {
            const gender: 'm' | 'f' = r.sender_gender === 'f' ? 'f' : 'm';
            const kindRaw = String(r.gift_kind || 'bait_pack');
            const giftKind: FriendGiftKind =
              kindRaw === 'lucky_gold' || kindRaw === 'shell_pearl' ? kindRaw : 'bait_pack';
            return {
              id: String(r.id ?? ''),
              senderId: String(r.sender_id ?? ''),
              senderName: String(r.sender_name || 'Bạn Bè'),
              senderGender: gender,
              senderChibiId: normalizeChibiId(r.sender_chibi_id, gender),
              senderCosmetics: normalizeCosmetics(r.sender_cosmetics, gender),
              senderLevel: Math.max(1, Number(r.sender_level) || 1),
              giftKind,
              note: typeof r.note === 'string' ? r.note : '',
              dayKey: typeof r.day_key === 'string' ? r.day_key : todayKey,
              createdAt: typeof r.created_at === 'string' ? r.created_at : new Date().toISOString(),
              affinityXp: Math.max(0, Number(r.affinity_xp) || 0),
            };
          })
          .filter((x) => Boolean(x.id));

        const sentDb = Array.isArray(obj.sent_today_ids)
          ? obj.sent_today_ids.filter((x): x is string => typeof x === 'string')
          : [];
        return {
          incoming,
          sentTodayIds: Array.from(new Set([...sentDb, ...localSent])),
          dailySent: Math.max(Number(obj.daily_sent) || 0, sentDb.length),
          dayKey: typeof obj.day_key === 'string' ? obj.day_key : todayKey,
          source: 'db',
        };
      }
    } catch (e) {
      devWarn('[socialApi] fetchFriendGifts error:', e);
    }
  }

  return {
    incoming: localStore.localGifts,
    sentTodayIds: localSent,
    dailySent: localSent.length,
    dayKey: todayKey,
    source: 'local',
  };
}

/** 🎁 Gửi Quà Bạn Bè Hằng Ngày (tốn phí Vàng thật, tối đa 5 lượt/ngày · +15 Độ Thân Mật) */
export async function sendFriendGift(
  targetId: string,
  kind: FriendGiftKind = 'bait_pack',
  note = '',
  targetName?: string,
): Promise<{ ok: boolean; message: string; affinityXp?: number }> {
  const def = FRIEND_GIFT_BY_KIND[kind] ?? FRIEND_GIFT_DEFS[0];
  const label = targetName || 'bạn bè';
  const curSocial = useSocialStore.getState();
  if (curSocial.dailySent >= MAX_DAILY_FRIEND_GIFTS) {
    return { ok: false, message: `Bạn đã đạt giới hạn tặng ${MAX_DAILY_FRIEND_GIFTS} phần quà hôm nay!` };
  }
  const curGold = Math.floor(Number(useGame.getState().game.gold) || 0);
  if (curGold < def.costGold) {
    return {
      ok: false,
      message: `Cần 🪙 ${def.costGold} Vàng để mua ${def.name} gửi tặng ${label} (hiện có 🪙 ${curGold})!`,
    };
  }

  if (isUuid(targetId) && ONLINE) {
    if (!isOnlineReady() || !db) {
      return { ok: false, message: 'Mạng đang chập chờn — thử lại sau nhé!' };
    }
    try {
      const { data, error } = await db.rpc('send_friend_gift', {
        p_target_id: targetId,
        p_gift_kind: def.kind,
        p_note: note.trim().slice(0, 80),
      });
      if (error) {
        return { ok: false, message: safeUiError(error.message, 'Không gửi được quà hôm nay') };
      }
      useGame.getState().apply((draft) => {
        draft.gold = Math.max(0, Math.floor(draft.gold - def.costGold));
      });
      useGame.getState().saveNow();
      const aff = Math.max(0, Number((data as Record<string, unknown> | null)?.affinity_xp) || 0);
      sendFriendSignal(targetId, 'gift', { giftKind: def.kind, note });
      void useSocialStore.getState().refreshAll({ silent: true });
      return {
        ok: true,
        affinityXp: aff,
        message: `🎁 Đã gửi ${def.emoji} ${def.name} (-${def.costGold}🪙) cho ${label} (+15 💖 Thân Mật)!`,
      };
    } catch (e) {
      return { ok: false, message: safeUiError(e, 'Kết nối chập chờn, vui lòng thử lại') };
    }
  }

  // Offline / Showcase friend gift (chỉ tăng Thân Mật — KHÔNG tự in quà ngược miễn phí từ bot!)
  const store = readLocalSocial();
  const today = getTodayDayKeyVn();
  const sentToday = store.giftsSentByDay[today] ?? [];
  if (sentToday.includes(targetId)) {
    return { ok: false, message: `Hôm nay bạn đã gửi quà cho ${label} rồi!` };
  }
  if (sentToday.length >= MAX_DAILY_FRIEND_GIFTS) {
    return { ok: false, message: `Bạn đã gửi tối đa ${MAX_DAILY_FRIEND_GIFTS} phần quà hôm nay!` };
  }
  useGame.getState().apply((draft) => {
    draft.gold = Math.max(0, Math.floor(draft.gold - def.costGold));
  });
  useGame.getState().saveNow();
  store.giftsSentByDay[today] = [...sentToday, targetId];
  const fMeta = store.friends[targetId];
  if (fMeta) {
    fMeta.affinityXp = (fMeta.affinityXp ?? 0) + 15;
  }
  writeLocalSocial(store);
  void useSocialStore.getState().refreshAll({ silent: true });
  return {
    ok: true,
    affinityXp: fMeta?.affinityXp ?? 15,
    message: `🎁 Đã gửi ${def.emoji} ${def.name} (-${def.costGold}🪙) cho ${label} (+15 💖 Thân Mật)!`,
  };
}

/** 🎁 Mở & Nhận 1 phần quà từ bạn bè (cộng Vàng/Sò/Mồi/XP thật vào tài khoản!) */
export async function claimFriendGift(gift: IncomingFriendGift): Promise<{ ok: boolean; message: string }> {
  const tier = getAffinityInfo(gift.affinityXp).level;
  const def = FRIEND_GIFT_BY_KIND[gift.giftKind] ?? FRIEND_GIFT_DEFS[0];
  const { reward, xp } = def.buildReward(tier);

  if (isUuid(gift.id) && ONLINE) {
    if (!isOnlineReady() || !db) {
      return { ok: false, message: 'Mạng đang chập chờn — thử lại sau nhé!' };
    }
    try {
      const { error } = await db.rpc('claim_friend_gift', { p_gift_id: gift.id });
      if (error) {
        return { ok: false, message: safeUiError(error.message, 'Không thể nhận phần quà này') };
      }
    } catch (e) {
      return { ok: false, message: safeUiError(e, 'Kết nối chập chờn, vui lòng thử lại') };
    }
  } else {
    const store = readLocalSocial();
    const idx = store.localGifts.findIndex((x) => x.id === gift.id);
    if (idx < 0) return { ok: false, message: 'Phần quà này đã được nhận rồi!' };
    store.localGifts.splice(idx, 1);
    if (store.friends[gift.senderId]) {
      store.friends[gift.senderId].affinityXp = (store.friends[gift.senderId].affinityXp ?? 0) + 10;
    }
    writeLocalSocial(store);
  }

  useGame.getState().apply((draft) => {
    giveReward(draft, reward);
    gainXp(draft, xp);
  });
  useGame.getState().saveNow();
  pushAllDebounced(400);
  void useSocialStore.getState().refreshAll({ silent: true });
  return {
    ok: true,
    message: `🎁 Quà từ ${gift.senderName}: ${rewardText(reward)} · +${xp} XP (+10 💖)!`,
  };
}

/** 🎁 Nhận Nhanh Tất Cả quà đang chờ trong hộp quà */
export async function claimAllFriendGifts(): Promise<{ ok: boolean; claimed: number; message: string }> {
  const list = [...useSocialStore.getState().incomingGifts];
  if (list.length === 0) return { ok: false, claimed: 0, message: 'Hộp quà hiện đang trống!' };
  let claimed = 0;
  for (const g of list) {
    const res = await claimFriendGift(g);
    if (res.ok) claimed++;
  }
  return {
    ok: claimed > 0,
    claimed,
    message: claimed > 0 ? `🎁 Đã mở thành công ${claimed} hộp quà bạn bè!` : 'Không có quà nào nhận được',
  };
}

/** ✨ Tặng Nhanh Tất Cả bạn bè chưa nhận quà hôm nay (1 chạm!) */
export async function sendAllFriendGifts(
  kind: FriendGiftKind = 'bait_pack',
): Promise<{ ok: boolean; sent: number; message: string }> {
  const st = useSocialStore.getState();
  const sentSet = new Set(st.sentTodayIds);
  const eligible = st.friends.filter((f) => !f.giftSentToday && !sentSet.has(f.userId)).slice(0, Math.max(0, MAX_DAILY_FRIEND_GIFTS - st.dailySent));
  if (eligible.length === 0) {
    return { ok: false, sent: 0, message: 'Bạn đã tặng quà cho tất cả bạn bè hôm nay rồi!' };
  }
  let sent = 0;
  for (const f of eligible) {
    const res = await sendFriendGift(f.userId, kind, 'Chúc bạn câu toàn cá Thần Thoại! 🎣', f.name);
    if (res.ok) sent++;
  }
  return {
    ok: sent > 0,
    sent,
    message: sent > 0 ? `🎁 Đã gửi quà cho ${sent} người bạn (+${sent * 15} 💖 Thân Mật)!` : 'Không gửi được quà nào',
  };
}

/** ✨ Gợi ý kết bạn thông minh: ưu tiên người đang Online + cần thủ thật năng động + Showcase */
export async function fetchSuggestedAnglers(gInput?: GameState): Promise<PublicAnglerSummary[]> {
  const g = gInput ?? useGame.getState().game;
  const meId = getActiveUser()?.id ?? null;
  const localStore = readLocalSocial();
  const selfNameNorm = stripVietnamese(g.profile?.name || '');
  const st = useSocialStore.getState();
  const excludedIds = new Set<string>([
    ...st.friends.map((x) => x.userId),
    ...st.incoming.map((x) => x.userId),
    ...st.outgoing.map((x) => x.userId),
  ]);
  if (meId) excludedIds.add(meId);

  const out: PublicAnglerSummary[] = [];
  const seen = new Set<string>(excludedIds);

  // 1. Ưu tiên cần thủ đang online ngay trong thế giới!
  const { peers, worldPlayers } = useOnline.getState();
  for (const p of peers) {
    if (seen.has(p.userId)) continue;
    seen.add(p.userId);
    out.push({
      userId: p.userId,
      name: p.name,
      gender: p.appearance.gender,
      chibiId: normalizeChibiId(p.appearance.chibiId, p.appearance.gender),
      cosmetics: normalizeCosmetics(p.appearance.cosmetics, p.appearance.gender),
      rodId: p.appearance.rodId && ROD_BY_ID[p.appearance.rodId] ? p.appearance.rodId : 'rod_bamboo',
      rodEnchant: normalizeEnchant(p.meta?.rodEnchant),
      reelId: p.meta?.reelId || 'reel_wood',
      bobberId: p.meta?.bobberId || 'bobber_classic',
      level: p.level,
      activeTitle: p.titleId ?? null,
      fishCount: p.meta?.totalFish ?? 0,
      speciesCount: p.meta?.speciesCount ?? 0,
      biggestCm: p.meta?.biggestCm ?? 0,
      biggestFishId: p.meta?.biggestId ?? null,
      weekPoints: 0,
      likesCount: 0,
      friendStatus: 'none',
      isBot: false,
      isSelf: false,
    });
  }
  for (const wp of worldPlayers) {
    if (seen.has(wp.userId)) continue;
    seen.add(wp.userId);
    const gender: 'm' | 'f' = wp.chibiId?.startsWith('f_') ? 'f' : 'm';
    out.push({
      userId: wp.userId,
      name: wp.name,
      gender,
      chibiId: normalizeChibiId(wp.chibiId, gender),
      cosmetics: emptyCosmetics(),
      rodId: wp.rodId && ROD_BY_ID[wp.rodId] ? wp.rodId : 'rod_bamboo',
      rodEnchant: null,
      reelId: 'reel_wood',
      bobberId: 'bobber_classic',
      level: wp.level,
      activeTitle: wp.titleId ?? null,
      fishCount: 0,
      speciesCount: 0,
      biggestCm: 0,
      biggestFishId: null,
      weekPoints: 0,
      likesCount: 0,
      friendStatus: 'none',
      isBot: false,
      isSelf: false,
    });
  }

  // 2. Lấy thêm cần thủ thật hoạt động gần đây từ DB
  if (isOnlineReady() && db) {
    try {
      const { data, error } = await db.rpc('list_suggested_anglers', { p_limit: 12 });
      if (!error && Array.isArray(data)) {
        for (const raw of data) {
          if (!raw || typeof raw !== 'object') continue;
          const mapped = mapDbSummary(raw as Record<string, unknown>, meId);
          if (seen.has(mapped.userId) || mapped.isSelf) continue;
          seen.add(mapped.userId);
          out.push(mapped);
        }
      }
    } catch (e) {
      devWarn('[socialApi] list_suggested_anglers error:', e);
    }
  }

  // 3. Nếu đang Offline (hoặc server ít người) thì thêm Tuyển Thủ Showcase để luôn vui
  if (out.length < 6) {
    const blueprints = buildShowcaseBlueprints(weekKey(Date.now()));
    for (const bp of blueprints) {
      if (seen.has(bp.userId)) continue;
      if (selfNameNorm && stripVietnamese(bp.name) === selfNameNorm) continue;
      if (localFriendStatusOf(localStore, bp.userId) !== 'none') continue;
      seen.add(bp.userId);
      out.push(blueprintToProfile(bp, localStore));
      if (out.length >= 10) break;
    }
  }

  return out.slice(0, 12);
}

// ============================================================================
// 💬 TIN NHẮN RIÊNG 1-1 (PRIVATE WHISPER DM — CROSS-WORLD REALTIME + OFFLINE)
// ============================================================================

const NPC_DM_REPLIES = [
  'Haha nghe tuyệt quá! Lúc nào rảnh qua Đầm Sen câu cá Thần Thoại chung nha 🎣✨',
  'Mình mới đổi cần xịn xong, hôm nay nhất định phá kỷ lục 400cm! 🏆',
  'Cảm ơn bạn nhiều nhé! Nhớ nhận quà hằng ngày trong hộp quà bạn bè nha 🎁',
  'Trời đang đẹp quá, rủ nhau lập Tổ Đội +15% cá hiếm liền thôi! 🤝',
  'Đỉnh thật sự! Gặp nhau ở Bến Đảo San Hô nhé 🏝️🌊',
];

let dmSeq = 0;

export function sendDirectMessage(
  targetId: string,
  targetName: string,
  rawText: string,
): { ok: boolean; msg?: DirectMessage; error?: string } {
  const clean = rawText.replace(/\s+/g, ' ').trim().slice(0, 140);
  if (!clean) return { ok: false, error: 'Hãy nhập nội dung tin nhắn!' };
  const g = useGame.getState().game;
  const meId = getActiveUser()?.id ?? 'self';
  const myName = g.profile?.name || 'Bạn';
  const now = Date.now();

  const msg: DirectMessage = {
    id: `dm_${now}_${++dmSeq}`,
    peerId: targetId,
    fromId: meId,
    fromName: myName,
    text: clean,
    at: now,
    isMine: true,
  };

  // Lưu lịch sử DM cục bộ theo tài khoản
  const store = readLocalSocial();
  const prev = store.dms[targetId] ?? [];
  store.dms[targetId] = [...prev.slice(-39), msg];
  writeLocalSocial(store);

  // Phát Realtime xuyên toàn 6 thế giới nếu là tài khoản thật online
  if (isUuid(targetId) && isOnlineReady()) {
    sendFriendWhisper(targetId, targetName, clean);
  } else if (!isUuid(targetId)) {
    // Bạn Showcase hồi âm tự nhiên sau 1.1s để trải nghiệm chat cực sinh động!
    window.setTimeout(() => {
      const replyText = NPC_DM_REPLIES[hashStr(`${targetId}:${clean}:${now}`) % NPC_DM_REPLIES.length];
      const reply: DirectMessage = {
        id: `dm_bot_${Date.now()}_${++dmSeq}`,
        peerId: targetId,
        fromId: targetId,
        fromName: targetName,
        text: replyText,
        at: Date.now(),
        isMine: false,
      };
      useSocialStore.getState().receiveDirectMessage(reply, false);
    }, 1100);
  }

  useSocialStore.setState((s) => ({
    dms: { ...s.dms, [targetId]: [...(s.dms[targetId] ?? []).slice(-39), msg] },
  }));

  return { ok: true, msg };
}

// ============================================================================
// ⚡ CENTRALIZED REACTIVE SOCIAL STORE (ĐỒNG BỘ TỨC THÌ TOÀN GAME)
// ============================================================================

export interface SocialStoreState {
  friends: FriendEntry[];
  incoming: FriendEntry[];
  outgoing: FriendEntry[];
  source: 'db' | 'local';
  loading: boolean;
  loadedAt: number;
  incomingGifts: IncomingFriendGift[];
  sentTodayIds: string[];
  dailySent: number;
  suggestions: PublicAnglerSummary[];
  dms: Record<string, DirectMessage[]>;
  unreadDmByUser: Record<string, number>;
  activeDmUserId: string | null;
  rev: number;
  refreshAll: (opts?: { silent?: boolean; withSuggestions?: boolean }) => Promise<void>;
  refreshSuggestions: () => Promise<void>;
  setActiveDmUser: (userId: string | null) => void;
  markDmRead: (userId: string) => void;
  receiveDirectMessage: (msg: DirectMessage, countUnread?: boolean) => void;
  bumpRev: () => void;
  reset: () => void;
}

function hydrateLocalDms(): { dms: Record<string, DirectMessage[]>; unreadDmByUser: Record<string, number> } {
  const s = readLocalSocial();
  return { dms: s.dms ?? {}, unreadDmByUser: s.unreadDmByUser ?? {} };
}

let socialSessionEpoch = 0;

export const useSocialStore = create<SocialStoreState>()((set, get) => ({
  friends: [],
  incoming: [],
  outgoing: [],
  source: 'local',
  loading: false,
  loadedAt: 0,
  incomingGifts: [],
  sentTodayIds: [],
  dailySent: 0,
  suggestions: [],
  dms: {},
  unreadDmByUser: {},
  activeDmUserId: null,
  rev: 0,

  refreshAll: async (opts) => {
    const epoch = socialSessionEpoch;
    const expectedUid = getActiveUser()?.id ?? null;
    if (!opts?.silent) set({ loading: true });
    try {
      const [fr, gifts] = await Promise.all([fetchFriendsState(), fetchFriendGifts()]);
      if (epoch !== socialSessionEpoch || (getActiveUser()?.id ?? null) !== expectedUid) return;
      const dmSnap = hydrateLocalDms();
      const sentSet = new Set(gifts.sentTodayIds);
      const enrichedFriends = fr.friends.map((f) => ({
        ...f,
        giftSentToday: f.giftSentToday || sentSet.has(f.userId),
      }));
      set((s) => ({
        friends: enrichedFriends,
        incoming: fr.incoming,
        outgoing: fr.outgoing,
        source: fr.source,
        incomingGifts: gifts.incoming,
        sentTodayIds: gifts.sentTodayIds,
        dailySent: gifts.dailySent,
        dms: dmSnap.dms,
        unreadDmByUser: dmSnap.unreadDmByUser,
        loadedAt: Date.now(),
        rev: s.rev + 1,
      }));
      if (opts?.withSuggestions) {
        const sug = await fetchSuggestedAnglers();
        if (epoch !== socialSessionEpoch || (getActiveUser()?.id ?? null) !== expectedUid) return;
        set({ suggestions: sug });
      }
    } catch (e) {
      devWarn('[socialApi] refreshAll lỗi:', e);
    } finally {
      if (!opts?.silent && epoch === socialSessionEpoch) set({ loading: false });
    }
  },

  refreshSuggestions: async () => {
    const epoch = socialSessionEpoch;
    try {
      const sug = await fetchSuggestedAnglers();
      if (epoch !== socialSessionEpoch) return;
      set({ suggestions: sug });
    } catch (e) {
      devWarn('[socialApi] refreshSuggestions lỗi:', e);
    }
  },

  setActiveDmUser: (userId) => {
    set({ activeDmUserId: userId });
    if (userId) get().markDmRead(userId);
  },

  markDmRead: (userId) => {
    const cur = get().unreadDmByUser;
    if (!cur[userId]) return;
    const next = { ...cur };
    delete next[userId];
    const store = readLocalSocial();
    store.unreadDmByUser = next;
    writeLocalSocial(store);
    set({ unreadDmByUser: next });
  },

  receiveDirectMessage: (msg, countUnread = true) => {
    const active = get().activeDmUserId;
    const shouldCount = countUnread && active !== msg.peerId;
    const store = readLocalSocial();
    const prev = store.dms[msg.peerId] ?? [];
    store.dms[msg.peerId] = [...prev.slice(-39), msg];
    if (shouldCount) {
      store.unreadDmByUser[msg.peerId] = Math.min(99, (store.unreadDmByUser[msg.peerId] ?? 0) + 1);
    }
    writeLocalSocial(store);
    set((s) => ({
      dms: { ...s.dms, [msg.peerId]: [...(s.dms[msg.peerId] ?? []).slice(-39), msg] },
      unreadDmByUser: shouldCount
        ? { ...s.unreadDmByUser, [msg.peerId]: Math.min(99, (s.unreadDmByUser[msg.peerId] ?? 0) + 1) }
        : s.unreadDmByUser,
    }));
  },

  bumpRev: () => set((s) => ({ rev: s.rev + 1 })),

  reset: () => {
    socialSessionEpoch++;
    set({
      friends: [],
      incoming: [],
      outgoing: [],
      source: 'local',
      loading: false,
      loadedAt: 0,
      incomingGifts: [],
      sentTodayIds: [],
      dailySent: 0,
      suggestions: [],
      dms: {},
      unreadDmByUser: {},
      activeDmUserId: null,
      rev: 0,
    });
  },
}));

/** Đếm tổng thông báo Bạn Bè chưa xử lý (Lời mời đến + Quà chưa mở + Tin nhắn riêng chưa đọc) */
export function selectSocialAlertCount(s: SocialStoreState): number {
  const unreadDm = Object.values(s.unreadDmByUser).reduce((acc, n) => acc + (n || 0), 0);
  return s.incoming.length + s.incomingGifts.length + unreadDm;
}

// Lắng nghe tín hiệu Realtime xuyên bản đồ + đăng nhập/đăng xuất để đồng bộ tức thì toàn UI!
bus.on('social_signal', (ev) => {
  if (ev.kind === 'auth_out') {
    invalidateAnglerProfileCache();
    useSocialStore.getState().reset();
    return;
  }
  if (ev.kind === 'auth_in') {
    void useSocialStore.getState().refreshAll({ silent: true });
    return;
  }
  if (ev.kind === 'whisper' && ev.fromId && ev.text) {
    useSocialStore.getState().receiveDirectMessage(
      {
        id: `dm_in_${ev.at}_${++dmSeq}`,
        peerId: ev.fromId,
        fromId: ev.fromId,
        fromName: ev.fromName || 'Bạn Bè',
        text: ev.text,
        at: ev.at,
        isMine: false,
      },
      true,
    );
    return;
  }
  if (
    ev.kind === 'friend_request' ||
    ev.kind === 'friend_accepted' ||
    ev.kind === 'friend_gift' ||
    ev.kind === 'friend_removed'
  ) {
    void useSocialStore.getState().refreshAll({ silent: true });
  }
});
