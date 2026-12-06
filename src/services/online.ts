import { createClient, type RealtimeChannel, type User } from '@supabase/supabase-js';
import { create } from 'zustand';
import { FISH_BY_ID, detectFishingZone } from '../game/config/fishingZones';
import { PARTY_GOAL_CATCHES, PARTY_GOAL_RARE, PARTY_MAX_MEMBERS, ROOM_BLESSING_BY_ID } from '../game/config/phase8Features';
import { fitsGender } from '../game/config/shops';
import { migratePhase3State, migratePhase4State, migratePhase8State, migrateProfileChibiId, migrateShellRodState } from '../game/state';
import { applyRemoteSeaBossHit, buildDuelOpponentFromProfile } from '../game/logic/phase7Events';
import { applyIncomingRoomBlessing, claimPartyChestReward, getActivePetFishingBonuses, getEquippedBoat } from '../game/logic/phase8Features';
import { inferDefaultChibiId, isPlayableChibiIdForGender, resolveProfileChibiId } from '../game/logic/player';
import { myWeeklyScores, remote, type RemoteRow } from '../game/logic/remote';
import { syncTopTitles } from '../game/logic/ranks';
import type { CustomBoatId, DuelOpponentSpec, GameState, PlayableChibiId, RoomBlessingKind } from '../game/types';
import { weekKey } from '../game/utils';
import { useGame } from '../store';
import { bus, worldInfo } from '../world/bus';
import type { TownMapId } from '../world/map';
import { EMAIL_DOMAIN, ONLINE, SUPABASE_KEY, SUPABASE_URL } from './config';
import { refreshChest, resetChest, syncWallet } from './fishingApi';
import { loadCharacters, resetCharactersLocalState, syncActiveCharacterToDb, useCharacters } from './characterApi';
import { devError, devWarn, safeUiError } from './safeError';
import {
  clampFinite,
  createRemoteRateLimiter,
  isSafeHexColor,
  isValidUuid,
  sanitizeGameState,
  sanitizeRealtimeText,
  verifySaveIntegrity,
} from './security';

// Bản online (Supabase): đăng nhập bằng tên + mật khẩu, lưu tiến trình lên mây, đẩy điểm lên BXH chung
// và gặp gỡ, nhìn thấy nhau, rủ nhau đi câu cá, trò chuyện, đốt lửa trại & gảy đàn Kalimba trực tiếp theo thời gian thực!
// Bảng dữ liệu & quyền: supabase/schema.sql. Cách dựng: ONLINE.md.

export const db = ONLINE
  ? createClient(SUPABASE_URL, SUPABASE_KEY, {
      realtime: { params: { eventsPerSecond: 20 } },
    })
  : null;

/** chủ của save đang nằm trong máy — để 2 tài khoản dùng chung 1 máy không lấy nhầm tiến trình của nhau */
const OWNER_KEY = 'nong-trai-mao-hiem:owner';
/** lưu số lần đăng nhập sai liên tiếp để chống dò mật khẩu */
const FAIL_KEY = 'nong-trai-mao-hiem:auth-fail';
/** đồng bộ điểm + save mỗi chừng này */
const SYNC_MS = 30_000;
const PASS_MAX = 72;

export const USERNAME_RE = /^[a-z0-9_]{3,16}$/;
const RESERVED_NAMES = new Set(['admin', 'root', 'system', 'mod', 'moderator', 'support', 'gm']);
const emailOf = (username: string) => `${username}@${EMAIL_DOMAIN}`;
const usernameOf = (u: User) => (u.user_metadata?.username as string | undefined) ?? u.email?.split('@')[0] ?? '';

interface FailRecord {
  count: number;
  until: number;
}

function readFail(): FailRecord {
  try {
    const raw = localStorage.getItem(FAIL_KEY);
    if (!raw) return { count: 0, until: 0 };
    const parsed = JSON.parse(raw) as Partial<FailRecord>;
    return {
      count: typeof parsed.count === 'number' ? parsed.count : 0,
      until: typeof parsed.until === 'number' ? parsed.until : 0,
    };
  } catch {
    return { count: 0, until: 0 };
  }
}

function writeFail(rec: FailRecord) {
  try {
    if (rec.count === 0 && rec.until === 0) localStorage.removeItem(FAIL_KEY);
    else localStorage.setItem(FAIL_KEY, JSON.stringify(rec));
  } catch {
    // bỏ qua lỗi localStorage (ẩn danh / đầy bộ nhớ)
  }
}

/** ghi nhận 1 lần thất bại; từ lần thứ 5 khóa 30s, mỗi lần sau nhân đôi tối đa 15 phút */
export function recordAuthFail(): number {
  const cur = readFail();
  const count = cur.count + 1;
  const lockMs = count < 5 ? 0 : Math.min(15 * 60_000, 30_000 * 2 ** (count - 5));
  const until = lockMs > 0 ? Date.now() + lockMs : 0;
  writeFail({ count, until });
  useOnline.setState({ lockedUntil: until });
  return until;
}

function clearAuthFail() {
  writeFail({ count: 0, until: 0 });
  useOnline.setState({ lockedUntil: 0 });
}

type Status = 'offline' | 'checking' | 'out' | 'loading' | 'in';

export interface OnlineCosmeticSlots {
  hat: string | null;
  top: string | null;
  bottom: string | null;
  shoes: string | null;
  neck: string | null;
  ear: string | null;
  face: string | null;
  back: string | null;
  wings: string | null;
  pet: string | null;
}

export interface OnlinePlayerAppearance {
  chibiId: PlayableChibiId;
  gender: 'm' | 'f';
  hair: number;
  hairStyle: string;
  skin: number;
  eyes: number;
  eyeStyle: string;
  cloth: number;
  rodId: string;
  cosmetics: OnlineCosmeticSlots;
}

export interface RemoteFishingState {
  phase: 'cast' | 'wait' | 'reel' | 'catch';
  bx: number;
  by: number;
  bobberId?: string;
  tension?: number;
  fishEmoji?: string;
  rarity?: string;
}

export interface OnlinePlayerProfileMeta {
  speciesCount: number;
  totalFish: number;
  biggestId?: string;
  biggestName?: string;
  biggestEmoji?: string;
  biggestCm?: number;
  reelId?: string;
  bobberId?: string;
  rodEnchant?: string | null;
}

export interface OnlinePlayerBroadcast {
  userId: string;
  name: string;
  level: number;
  map: string;
  x: number;
  y: number;
  dir?: string;
  appearance: OnlinePlayerAppearance;
  updatedAt: number;
  /** Danh hiệu đang đeo để hiển thị màu/hào quang trên đầu nhân vật */
  titleId?: string | null;
  /** true khi đang chèo thuyền trên mặt nước */
  inBoat?: boolean;
  /** ⛵ Mẫu thuyền đang lái để mọi người trong phòng thấy đúng thuyền huyền thoại của nhau (Phase 8) */
  boatId?: CustomBoatId;
  /** 🐾 Cấp tiến hóa thú cưng đang đeo (Lv.5+ mở Hào Quang Tinh Tú, Lv.10 mở Huyền Thoại) (Phase 8) */
  petEvoLv?: number;
  /** 🤝 ID Tổ Đội hiện tại để hiện huy hiệu đồng đội trên đầu nhân vật (Phase 8) */
  partyId?: string | null;
  /** Trạng thái thả câu & tọa độ phao trực tiếp để người khác thấy dây câu + phao nổi */
  fishing?: RemoteFishingState | null;
  /** Tóm tắt hồ sơ câu cá để xem thẻ thông tin khi bấm vào nhân vật */
  meta?: OnlinePlayerProfileMeta;
  /** Biểu cảm / bóng chat nhanh đang nổi trên đầu nhân vật */
  activeEmote?: string | null;
  chatText?: string | null;
  emoteAt?: number;
}

export interface WorldLobbyPlayer {
  userId: string;
  name: string;
  level: number;
  map: string;
  tx?: number;
  ty?: number;
  zoneId?: number;
  chibiId: PlayableChibiId;
  titleId?: string | null;
  rodId?: string;
  inBoat?: boolean;
  isFishing?: boolean;
  onlineAt: number;
}

export interface FishingInvite {
  id: string;
  fromId: string;
  fromName: string;
  fromLevel: number;
  fromChibiId: PlayableChibiId;
  toId: string; // userId cụ thể hoặc 'all' (rủ cả thế giới)
  map: string;
  tx: number;
  ty: number;
  zoneId: number;
  zoneName: string;
  note?: string;
  at: number;
  expiresAt: number;
}

export type ChatMessageKind = 'chat' | 'emote' | 'catch' | 'system' | 'interact';

export interface RoomChatMessage {
  id: string;
  kind: ChatMessageKind;
  userId: string;
  name: string;
  text: string;
  emoji?: string;
  at: number;
  map?: string;
  highlight?: boolean;
}

export type RoomConnStatus = 'offline' | 'connecting' | 'connected' | 'error';

export interface PartyMemberInfo {
  userId: string;
  name: string;
  level: number;
  chibiId: PlayableChibiId;
  map?: string;
  rodId?: string;
  isLeader?: boolean;
  catches: number;
}

export interface ActivePartyState {
  id: string;
  leaderId: string;
  leaderName: string;
  members: PartyMemberInfo[];
  catches: number;
  rareCatches: number;
  goalCatches: number;
  goalRare: number;
  chestReady: boolean;
  chestClaimed: boolean;
  createdAt: number;
  isOfflineSolo?: boolean;
}

export interface IncomingPartyInvite {
  id: string;
  partyId: string;
  fromId: string;
  fromName: string;
  fromLevel: number;
  fromChibiId: PlayableChibiId;
  memberCount: number;
  at: number;
  expiresAt: number;
}

export interface IncomingPvpInvite {
  id: string;
  duelId: string;
  fromId: string;
  fromName: string;
  fromLevel: number;
  fromChibiId: PlayableChibiId;
  fromGender: 'm' | 'f';
  fromRodId: string;
  fromCosmetics?: OnlineCosmeticSlots;
  fromTitle?: string | null;
  stakeGold: number;
  at: number;
  expiresAt: number;
}

export interface LivePvpRoundEntry {
  round: number;
  fishName: string;
  rarity: string;
  sizeCm: number;
  score: number;
}

export interface LivePvpDuelState {
  duelId: string;
  opponent: DuelOpponentSpec;
  startedAt: number;
  myRounds: LivePvpRoundEntry[];
  oppRounds: LivePvpRoundEntry[];
  oppConnected: boolean;
}

/** Chuẩn hóa ngoại hình nhân vật (gồm `chibiId` cố định + đủ 10 ô trang phục + cần câu) để đồng bộ / broadcast online */
export function serializeOnlineAppearance(g: GameState): OnlinePlayerAppearance {
  const p = g.profile;
  const c = g.cosmetics;
  const gender: 'm' | 'f' = p.gender === 'f' ? 'f' : 'm';
  const fit = (id: string | null | undefined) => (fitsGender(id, gender) ? (id ?? null) : null);
  return {
    chibiId: resolveProfileChibiId(p),
    gender,
    hair: p.hair ?? 0,
    hairStyle: p.hairStyle || 'short',
    skin: p.skin ?? 1,
    eyes: p.eyes ?? 0,
    eyeStyle: p.eyeStyle || 'sparkle',
    cloth: p.cloth ?? 0,
    rodId: g.fishingGear?.rodDrawn ? (g.fishingGear.rod || 'rod_bamboo') : '',
    cosmetics: {
      hat: fit(c.hat),
      top: fit(c.top),
      bottom: fit(c.bottom),
      shoes: fit(c.shoes),
      neck: fit(c.neck),
      ear: fit(c.ear),
      face: fit(c.face),
      back: fit(c.back ?? null),
      wings: fit(c.wings),
      pet: fit(c.pet),
    },
  };
}

/** Tóm tắt hồ sơ câu cá gọn nhẹ để hiển thị trong thẻ xem nhân vật */
export function buildOnlineProfileMeta(g: GameState): OnlinePlayerProfileMeta {
  const bestMap = g.fishing?.best ?? {};
  const speciesCount = Object.keys(bestMap).length;
  const totalFish = g.stats?.fish ?? 0;
  const biggest = g.fishing?.biggest;
  const bigFish = biggest?.id ? FISH_BY_ID[biggest.id] : undefined;
  const equippedRod = g.fishingGear?.rod || 'rod_bamboo';
  return {
    speciesCount,
    totalFish,
    biggestId: biggest?.id,
    biggestName: bigFish?.name,
    biggestEmoji: bigFish?.emoji,
    biggestCm: biggest?.cm,
    reelId: g.fishingGear?.reel ?? 'reel_wood',
    bobberId: g.fishingGear?.bobber ?? 'bobber_classic',
    rodEnchant: g.rodEnchants?.[equippedRod] ?? null,
  };
}

/** Tạo gói dữ liệu trạng thái người chơi trực tuyến đầy đủ (`chibiId` + toàn bộ ô trang phục + danh hiệu + thuyền + câu cá) */
export function buildOnlinePlayerBroadcast(
  g: GameState,
  dir?: string,
  extra?: { inBoat?: boolean; fishing?: RemoteFishingState | null },
): OnlinePlayerBroadcast {
  const activeMap = (worldInfo.map || g.player.map || 'lake') as string;
  const liveX = worldInfo.map === activeMap && worldInfo.px > 0 ? Math.round(worldInfo.px * 16) : g.player.x;
  const liveY = worldInfo.map === activeMap && worldInfo.py > 0 ? Math.round(worldInfo.py * 16) : g.player.y;
  const boat = getEquippedBoat(g);
  const petBonus = getActivePetFishingBonuses(g);
  const partyId = useOnline.getState().party?.id ?? null;
  return {
    userId: user?.id ?? 'local',
    name: g.profile.name || 'Cần Thủ',
    level: g.player.level ?? 1,
    map: activeMap,
    x: liveX,
    y: liveY,
    ...(dir ? { dir } : {}),
    appearance: serializeOnlineAppearance(g),
    titleId: g.titles?.active ?? null,
    inBoat: Boolean(extra?.inBoat),
    boatId: boat.id,
    petEvoLv: petBonus.evoLv,
    partyId,
    fishing: extra?.fishing ?? null,
    meta: buildOnlineProfileMeta(g),
    updatedAt: Date.now(),
  };
}

interface OnlineState {
  status: Status;
  /** Phân biệt đăng xuất chủ động ('manual') với rớt phiên/hết hạn ('expired') để tránh đá văng đột ngột khi đang chơi */
  authOutReason: 'none' | 'manual' | 'expired';
  username: string;
  error: string;
  /** lần cuối tải BXH thành công (Date.now) */
  syncedAt: number;
  /** thời điểm mở khóa đăng nhập (Date.now) */
  lockedUntil: number;
  /** ảnh chụp ngoại hình trực tuyến mới nhất (`chibiId` cố định + 10 ô trang phục + cần câu) */
  appearance: OnlinePlayerAppearance | null;
  /** bản đồ đang kết nối phòng Realtime (null khi offline) */
  roomMapId: string | null;
  /** trạng thái kết nối phòng Realtime hiện tại */
  roomStatus: RoomConnStatus;
  /** danh sách người chơi cùng phòng Realtime trên bản đồ hiện tại */
  peers: OnlinePlayerBroadcast[];
  /** danh sách tất cả người chơi khác đang online trên toàn 6 thế giới */
  worldPlayers: WorldLobbyPlayer[];
  /** nhật ký chat phòng + sự kiện cộng đồng gần nhất */
  chatMessages: RoomChatMessage[];
  /** số tin nhắn chưa đọc khi khung chat đang thu gọn */
  unreadChat: number;
  /** lời mời rủ đi câu cá trực tiếp đang chờ phản hồi */
  pendingInvites: FishingInvite[];
  /** thông báo câu trúng cá khủng gần nhất từ phòng Realtime */
  lastCatchAlert: { text: string; at: number; userId?: string; emoji?: string; rarity?: string } | null;
  /** 🤝 Tổ Đội Câu Cá hiện tại (Phase 8 — hỗ trợ online & offline solo) */
  party: ActivePartyState | null;
  /** 🤝 Lời mời gia nhập Tổ Đội đang chờ phản hồi (Phase 8) */
  incomingPartyInvite: IncomingPartyInvite | null;
  /** ⚔️ Lời mời Thách Đấu 1v1 Trực Tuyến đang chờ phản hồi (Phase 8) */
  incomingPvpInvite: IncomingPvpInvite | null;
  /** ⚡ Trận Thách Đấu 1v1 Trực Tuyến đang diễn ra (Phase 8) */
  activeLiveDuel: LivePvpDuelState | null;
}

export const useOnline = create<OnlineState>()(() => ({
  status: ONLINE ? 'checking' : 'offline',
  authOutReason: 'none',
  username: '',
  error: '',
  syncedAt: 0,
  lockedUntil: readFail().until,
  appearance: null,
  roomMapId: null,
  roomStatus: 'offline',
  peers: [],
  worldPlayers: [],
  chatMessages: [],
  unreadChat: 0,
  pendingInvites: [],
  lastCatchAlert: null,
  party: null,
  incomingPartyInvite: null,
  incomingPvpInvite: null,
  activeLiveDuel: null,
}));

/** Alias tương thích cho các component import `useOnlineStore` */
export const useOnlineStore = useOnline;

const ERRORS: [RegExp, string][] = [
  [/captcha/i, 'Xác minh chưa thành công, thử lại nhé'],
  [/invalid login credentials/i, 'Sai tên đăng nhập hoặc mật khẩu'],
  [/already registered|already exists/i, 'Tên đăng nhập này đã có người dùng'],
  [/at least \d+|password should/i, 'Mật khẩu chưa đủ mạnh (≥ 8 ký tự, gồm chữ & số)'],
  [/database error saving new user/i, 'Tên đăng nhập không hợp lệ hoặc đã được dùng'],
  [/email not confirmed/i, 'Tài khoản chưa sẵn sàng, vui lòng thử lại sau'],
  [/signups not allowed|signup.*disabled/i, 'Hiện tạm ngưng đăng ký tài khoản mới'],
  [/rate limit|too many/i, 'Thử lại quá nhiều lần, đợi một lát nhé'],
  [/failed to fetch|network/i, 'Kết nối mạng chập chờn — kiểm tra mạng rồi thử lại'],
];
const viError = (msg: string) =>
  ERRORS.find(([re]) => re.test(msg))?.[1] ?? safeUiError(msg, 'Không thể kết nối lúc này, vui lòng thử lại sau.');

let authListenerRegistered = false;
let initOnlinePromise: Promise<void> | null = null;
let manualLogoutInProgress = false;

function teardownLocalSession(reason: 'manual' | 'expired') {
  if (pushDebounceTimer !== undefined) {
    window.clearTimeout(pushDebounceTimer);
    pushDebounceTimer = undefined;
  }
  pushDeadline = 0;
  pushInFlight = false;
  user = null;
  stopSync();
  leaveMapRoom();
  leaveWorldLobby();
  remote.me = '';
  remote.weeks = {};
  remote.levels = null;
  resetChest();
  if (reason === 'manual') {
    resetCharactersLocalState();
    try {
      localStorage.removeItem(OWNER_KEY);
    } catch {
      // bỏ qua
    }
    useGame.getState().resetGame();
  }
  sessionRodsOwner = '';
  sessionPermRods.clear();
  sessionLockedChibiId = null;
  lastAppearanceSig = '';
  lastLocalSnapshot = null;
  lastScores = '';
  lastSavePushAt = 0;
  lastScorePushAt = 0;
  lastWalletSyncAt = 0;
  lastPushedMutationRev = -1;
  seenInviteIds.clear();
  seenReplyIds.clear();
  seenPhase8Ids.clear();
  pendingOutgoingPvp.clear();
  lastInviteSentMap.clear();
  remoteRate.clear();
  useOnline.setState({
    status: 'out',
    authOutReason: reason,
    username: '',
    error: '',
    appearance: null,
    chatMessages: [],
    unreadChat: 0,
    lastCatchAlert: null,
    pendingInvites: [],
    party: null,
    incomingPartyInvite: null,
    incomingPvpInvite: null,
    activeLiveDuel: null,
  });
  bus.emit('social_signal', { kind: 'auth_out', at: Date.now() });
}

/** mở game: còn phiên đăng nhập cũ thì vào thẳng (idempotent — chống gọi trùng) */
export function initOnline(): Promise<void> {
  if (!db) return Promise.resolve();
  if (initOnlinePromise) return initOnlinePromise;
  initOnlinePromise = initOnlineImpl().finally(() => {
    initOnlinePromise = null;
  });
  return initOnlinePromise;
}

async function initOnlineImpl(): Promise<void> {
  if (!db) return;
  if (!authListenerRegistered) {
    authListenerRegistered = true;
    db.auth.onAuthStateChange((event, session) => {
      // Bỏ qua INITIAL_SESSION để tránh race đá văng người chơi vừa bấm đăng nhập
      if (event === 'INITIAL_SESSION') return;

      if (event === 'SIGNED_OUT') {
        if (manualLogoutInProgress) return;
        // Xác minh lại trước khi hủy phiên: lỗi mạng/refresh token tạm thời KHÔNG được lập tức đá văng người đang chơi
        void (async () => {
          if (!db || manualLogoutInProgress || !user) return;
          try {
            const { data: check } = await db.auth.getSession();
            if (check?.session?.user) {
              user = check.session.user;
              useOnline.setState({ status: 'in', authOutReason: 'none' });
              return;
            }
            if (typeof navigator === 'undefined' || navigator.onLine !== false) {
              const { data: refreshed } = await db.auth.refreshSession();
              if (refreshed?.session?.user) {
                user = refreshed.session.user;
                useOnline.setState({ status: 'in', authOutReason: 'none' });
                return;
              }
            }
          } catch {
            // Nếu rớt mạng thoáng qua, vẫn lưu cục bộ an toàn trước khi đánh dấu hết hạn phiên
          }
          if (!manualLogoutInProgress && user) {
            useGame.getState().saveNow();
            teardownLocalSession('expired');
          }
        })();
        return;
      }

      if ((event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN') && session?.user) {
        if (!user || user.id === session.user.id) {
          user = session.user;
          if (useOnline.getState().status === 'out' && useOnline.getState().authOutReason === 'expired') {
            useOnline.setState({ status: 'in', authOutReason: 'none' });
            startSync();
          }
        }
      }
    });
  }
  try {
    const { data, error } = await db.auth.getSession();
    if (error) {
      devWarn('[online] getSession lỗi:', error.message);
    }
    if (data?.session?.user) {
      await startSession(data.session.user);
    } else if (!user) {
      useOnline.setState({ status: 'out', authOutReason: 'none' });
    }
  } catch (e) {
    devWarn('[online] Không đọc được phiên đăng nhập:', e);
    if (!user) {
      useOnline.setState({ status: 'out', authOutReason: 'none', error: '' });
    }
  }
}

/** đăng nhập hoặc tạo tài khoản; lỗi thì ghi vào useOnline.error */
export async function login(usernameRaw: string, passwordRaw: string, create: boolean, captchaToken?: string): Promise<boolean> {
  if (!db) return false;
  const now = Date.now();
  const { until } = readFail();
  if (until > now) {
    const sec = Math.ceil((until - now) / 1000);
    useOnline.setState({ lockedUntil: until, error: `Thử sai quá nhiều lần, vui lòng đợi ${sec}s` });
    return false;
  }

  const username = usernameRaw.trim().toLowerCase().slice(0, 16);
  const password = passwordRaw.slice(0, PASS_MAX);

  if (!USERNAME_RE.test(username)) {
    useOnline.setState({ error: 'Tên đăng nhập 3–16 ký tự: chữ thường không dấu, số hoặc _' });
    return false;
  }
  if (create && RESERVED_NAMES.has(username)) {
    useOnline.setState({ error: 'Tên đăng nhập này đã được hệ thống giữ chỗ' });
    return false;
  }
  if (passwordRaw.length > PASS_MAX) {
    useOnline.setState({ error: `Mật khẩu tối đa ${PASS_MAX} ký tự` });
    return false;
  }
  if (create) {
    if (password.length < 8 || !/[a-zA-Z]/.test(password) || !/\d/.test(password)) {
      useOnline.setState({ error: 'Mật khẩu đăng ký cần ít nhất 8 ký tự, gồm cả chữ và số' });
      return false;
    }
  } else if (password.length < 6) {
    useOnline.setState({ error: 'Mật khẩu cần ít nhất 6 ký tự' });
    return false;
  }

  useOnline.setState({ status: 'loading', error: '' });
  const token = captchaToken || undefined;

  try {
    if (create) {
      const res = await db.auth.signUp({
        email: emailOf(username),
        password,
        options: { data: { username }, captchaToken: token },
      });
      const alreadyExists =
        res.data.user && Array.isArray(res.data.user.identities) && res.data.user.identities.length === 0;
      if (res.error || !res.data.user || alreadyExists) {
        recordAuthFail();
        const raw = alreadyExists ? 'already registered' : res.error?.message ?? 'Đăng ký không thành công';
        useOnline.setState({ status: 'out', authOutReason: 'none', error: viError(raw) });
        return false;
      }
      clearAuthFail();
      // Đăng ký thành công: chỉ đăng xuất cục bộ nếu có phiên tạm để không ảnh hưởng thiết bị/tab khác
      if (res.data.session) {
        manualLogoutInProgress = true;
        try {
          await db.auth.signOut({ scope: 'local' });
        } finally {
          manualLogoutInProgress = false;
        }
      }
      useOnline.setState({ status: 'out', authOutReason: 'none', error: '' });
      return true;
    }

    const res = await db.auth.signInWithPassword({
      email: emailOf(username),
      password,
      options: { captchaToken: token },
    });
    if (res.error || !res.data.user || !res.data.session) {
      recordAuthFail();
      useOnline.setState({ status: 'out', authOutReason: 'none', error: viError(res.error?.message ?? 'email not confirmed') });
      return false;
    }
    clearAuthFail();
    await startSession(res.data.user);
    return true;
  } catch (e) {
    useOnline.setState({
      status: 'out',
      authOutReason: 'none',
      error: viError(e instanceof Error ? e.message : 'Kết nối mạng chập chờn'),
    });
    return false;
  }
}

export async function logout() {
  if (!db) return;
  manualLogoutInProgress = true;
  try {
    if (pushDebounceTimer !== undefined) {
      window.clearTimeout(pushDebounceTimer);
      pushDebounceTimer = undefined;
    }
    pushDeadline = 0;
    try {
      await pushAll();
    } catch (e) {
      devError('Lỗi lưu tiến trình trước khi đăng xuất:', e);
    }
    try {
      const { error } = await db.auth.signOut({ scope: 'local' });
      if (error) {
        // Đảm bảo dọn token cục bộ kể cả khi offline
        try {
          for (const k of Object.keys(localStorage)) {
            if (k.startsWith('sb-') && k.endsWith('-auth-token')) localStorage.removeItem(k);
          }
        } catch {}
      }
    } catch {
      try {
        for (const k of Object.keys(localStorage)) {
          if (k.startsWith('sb-') && k.endsWith('-auth-token')) localStorage.removeItem(k);
        }
      } catch {}
    }
    teardownLocalSession('manual');
  } finally {
    manualLogoutInProgress = false;
  }
}

let user: User | null = null;
export const getActiveUser = () => user;

/** Theo dõi danh sách cần Vĩnh Viễn & `chibiId` cố định trong phiên để mirror/sync không bao giờ ghi đè nhầm */
let sessionRodsOwner = '';
const sessionPermRods = new Set<string>(['rod_bamboo']);
let sessionLockedChibiId: PlayableChibiId | null = null;
let restoringRods = false;
let lastAppearanceSig = '';

function syncOnlineAppearanceState(g: GameState) {
  if (!g.profile.created) {
    if (lastAppearanceSig !== '') {
      lastAppearanceSig = '';
      useOnline.setState({ appearance: null });
    }
    return;
  }
  const app = serializeOnlineAppearance(g);
  const sig = JSON.stringify(app);
  if (sig !== lastAppearanceSig) {
    lastAppearanceSig = sig;
    useOnline.setState({ appearance: app });
  }
}

function cleanRawSaveForShells(raw: any) {
  if (!raw || typeof raw !== 'object') return;
  raw.shells = Math.min(10_000_000, Math.max(0, Math.floor(Number(raw.shells) || 0)));
  raw.rodBoxResonance = Math.min(100, Math.max(0, Math.floor(Number(raw.rodBoxResonance) || 0)));
  if (raw.itemExpiry && typeof raw.itemExpiry === 'object') {
    for (const k of Object.keys(raw.itemExpiry)) {
      if (k.startsWith('rod_')) delete raw.itemExpiry[k];
    }
  }
}

/** Khóa `profile.chibiId` trên save thô cũ (trước khi `normalizeSave` trộn giá trị mặc định) chỉ dựa vào gender + hairStyle */
function ensureRawSaveChibiId(raw: any) {
  if (!raw || typeof raw !== 'object' || !raw.profile || typeof raw.profile !== 'object') return;
  const gender: 'm' | 'f' = raw.profile.gender === 'f' ? 'f' : 'm';
  raw.profile.gender = gender;
  if (!isPlayableChibiIdForGender(raw.profile.chibiId, gender)) {
    raw.profile.chibiId = inferDefaultChibiId(gender, raw.profile.hairStyle);
  }
}

/** Khóa `chibiId` chính thức của nhân vật vừa tạo / vừa chọn vào phiên hiện tại */
export function lockSessionChibiId(chibiId: PlayableChibiId | null) {
  sessionLockedChibiId = chibiId;
}

function seedSessionPermRods(ownerKey: string, rods: string[] | undefined, lockedChibiId?: PlayableChibiId | null) {
  sessionRodsOwner = ownerKey;
  sessionPermRods.clear();
  sessionPermRods.add('rod_bamboo');
  for (const id of rods ?? []) {
    if (typeof id === 'string' && id.startsWith('rod_')) sessionPermRods.add(id);
  }
  sessionLockedChibiId = lockedChibiId ?? null;
}

// Chạy migration 1 lần ngay khi boot để mọi save offline cũ đều bỏ hạn ngày của cần câu, khởi tạo Sò Biển & khóa `chibiId` cố định
{
  const g0 = useGame.getState().game;
  const hasRodExpiry = Boolean(g0.itemExpiry && Object.keys(g0.itemExpiry).some((k) => k.startsWith('rod_')));
  let legacyDerivedChibiId: PlayableChibiId | null = null;
  if (g0.profile.created) {
    try {
      const rawStr = localStorage.getItem('nong-trai-mao-hiem:save');
      if (rawStr) {
        const rawParsed = JSON.parse(rawStr);
        const rawGender: 'm' | 'f' = rawParsed?.profile?.gender === 'f' ? 'f' : 'm';
        if (rawParsed?.profile?.created && !isPlayableChibiIdForGender(rawParsed.profile.chibiId, rawGender)) {
          legacyDerivedChibiId = inferDefaultChibiId(rawGender, rawParsed.profile.hairStyle);
        }
      }
    } catch {
      // bỏ qua lỗi đọc localStorage
    }
  }
  const expectedChibiId = legacyDerivedChibiId ?? resolveProfileChibiId(g0.profile);
  const needsChibiFix = g0.profile.chibiId !== expectedChibiId;
  const needsPhase3 =
    !Array.isArray(g0.memories) ||
    !g0.mapPasses ||
    typeof g0.dailyFreePassDay !== 'string' ||
    !g0.fishingCombo ||
    !g0.derby;
  const needsPhase4 =
    !g0.rodEnchants ||
    !g0.rodEnchantLines ||
    !g0.rodEnchantCount ||
    typeof g0.enchantRelics !== 'number' ||
    typeof g0.cosmicRelics !== 'number' ||
    Boolean(g0.activeTotem) ||
    !Array.isArray(g0.crabTraps) ||
    typeof g0.crabTrapTier !== 'number' ||
    !g0.aquariumMuseum;
  const needsPhase8 =
    !g0.boats ||
    !g0.petLevels ||
    !g0.partyBlessings ||
    !Array.isArray(g0.forgedItems);
  if (
    hasRodExpiry ||
    typeof g0.shells !== 'number' ||
    typeof g0.rodBoxResonance !== 'number' ||
    needsChibiFix ||
    needsPhase3 ||
    needsPhase4 ||
    needsPhase8
  ) {
    useGame.getState().apply((draft) => {
      migrateShellRodState(draft);
      migratePhase3State(draft);
      migratePhase4State(draft);
      migratePhase8State(draft);
      if (legacyDerivedChibiId) {
        draft.profile.chibiId = legacyDerivedChibiId;
      } else {
        migrateProfileChibiId(draft);
      }
    });
    if (needsChibiFix && useGame.getState().game.profile.created) {
      useGame.getState().saveNow();
    }
  }
  const booted = useGame.getState().game;
  seedSessionPermRods(
    'local',
    booted.fishingGear?.rods,
    booted.profile.created ? resolveProfileChibiId(booted.profile) : null,
  );
  syncOnlineAppearanceState(booted);
}

/** sau khi đăng nhập: lấy tiến trình trên mây, tải BXH, bắt đầu đồng bộ định kỳ */
async function startSession(u: User) {
  if (!db) return;
  user = u;
  const username = usernameOf(u);
  useOnline.setState({ username, error: '' });
  try {
    const store = useGame.getState();
    const userSaveKey = `nong-trai-mao-hiem:save:${u.id}`;
    let userLocalSave: any = null;
    try {
      const rawUserSave = localStorage.getItem(userSaveKey);
      if (rawUserSave) userLocalSave = JSON.parse(rawUserSave);
    } catch {}

    // Lấy bản lưu từ Supabase (nếu lỗi mạng thì dùng bản lưu trên máy, TUYỆT ĐỐI không resetGame xóa save!)
    let cloud: any = null;
    let cloudFetchFailed = false;
    try {
      const { data: row, error: saveErr } = await db.from('saves').select('data').eq('user_id', u.id).maybeSingle();
      if (saveErr) {
        cloudFetchFailed = true;
        devWarn('[online] không tải được save:', saveErr.message);
      } else {
        cloud = row?.data;
      }
    } catch (err) {
      cloudFetchFailed = true;
      devWarn('[online] không tải được save, dùng bản lưu cục bộ:', err);
    }

    remote.me = u.id;

    cleanRawSaveForShells(cloud);
    cleanRawSaveForShells(userLocalSave);
    ensureRawSaveChibiId(cloud);
    ensureRawSaveChibiId(userLocalSave);

    // Nạp save ưu tiên (CHỐNG sửa localStorage đè save đám mây!):
    // Chỉ nhận userLocalSave khi chữ ký toàn vẹn hợp lệ, đồng hồ không vượt tương lai và chỉ số không nhảy bất thường so với đám mây
    if (cloud && cloud.profile?.created) {
      const nowMs = Date.now();
      const localTick = Number(userLocalSave?.lastTick ?? 0);
      const cloudTick = Number(cloud.lastTick ?? 0);
      const localGold = Number(userLocalSave?.gold ?? 0);
      const cloudGold = Number(cloud.gold ?? 0);
      const localGems = Number(userLocalSave?.gems ?? 0);
      const cloudGems = Number(cloud.gems ?? 0);
      const localLvl = Number(userLocalSave?.player?.level ?? 1);
      const cloudLvl = Number(cloud.player?.level ?? 1);
      const localTrusted =
        Boolean(userLocalSave && userLocalSave.profile?.created) &&
        verifySaveIntegrity(userLocalSave) &&
        Number.isFinite(localTick) &&
        localTick > cloudTick &&
        localTick <= nowMs + 60_000 &&
        localTick - cloudTick <= 7 * 86_400_000 &&
        localGold <= cloudGold + 500_000 &&
        localGems <= cloudGems + 250 &&
        localLvl <= cloudLvl + 5;

      if (localTrusted) {
        store.loadGame(userLocalSave);
      } else {
        if (!store.loadGame(cloud)) {
          devWarn('[online] Save lỗi, thử load bản dự phòng');
          if (userLocalSave && verifySaveIntegrity(userLocalSave)) store.loadGame(userLocalSave);
        }
      }
    }
    // 2. Mây chưa có nhưng bản lưu riêng của tài khoản này trên máy đã có nhân vật
    else if (userLocalSave && userLocalSave.profile?.created && (cloudFetchFailed || verifySaveIntegrity(userLocalSave))) {
      store.loadGame(userLocalSave);
    }
    // 3. Tài khoản mới chắc chắn chưa có nhân vật trên mây (không phải lỗi mạng): reset để vào màn tạo nhân vật
    else if (!cloudFetchFailed) {
      store.resetGame();
    }

    useGame.getState().apply((draft) => {
      migrateShellRodState(draft);
      migrateProfileChibiId(draft);
      migratePhase3State(draft);
      migratePhase4State(draft);
    });
    const loadedGame = useGame.getState().game;
    seedSessionPermRods(
      u.id,
      loadedGame.fishingGear?.rods,
      loadedGame.profile.created ? resolveProfileChibiId(loadedGame.profile) : null,
    );
    syncOnlineAppearanceState(loadedGame);

    try {
      const cleanSnap = sanitizeGameState(structuredClone(loadedGame));
      const snapStr = JSON.stringify(cleanSnap);
      localStorage.setItem(OWNER_KEY, u.id);
      localStorage.setItem(userSaveKey, snapStr);
      localStorage.setItem('nong-trai-mao-hiem:save', snapStr);
    } catch {
      // bỏ qua
    }

    // Vào thẳng màn chọn nhân vật với danh sách nhân vật tải trực tiếp từ DB!
    useOnline.setState({ status: 'in', authOutReason: 'none', username, error: '' });
    await loadCharacters();
    const activeChar = useCharacters.getState().list[0];
    if (activeChar && useGame.getState().game.profile.created) {
      const dbChibiId = activeChar.appearance.chibiId;
      if (isPlayableChibiIdForGender(dbChibiId, useGame.getState().game.profile.gender)) {
        sessionLockedChibiId = dbChibiId;
        if (useGame.getState().game.profile.chibiId !== dbChibiId) {
          useGame.getState().apply((draft) => {
            draft.profile.chibiId = dbChibiId;
          });
        }
        syncOnlineAppearanceState(useGame.getState().game);
      }
    }
    startSync();

    // Tải BXH từ server trước để đồng bộ điểm mới nhất, sau đó mới đẩy save
    void refreshBoards().then(() => {
      void pushAll();
    });
    void refreshChest({ quiet: true });
    bus.emit('social_signal', { kind: 'auth_in', at: Date.now() });
  } catch (e) {
    devError('[online] Lỗi trong startSession:', e);
    // Nếu vẫn có user/phiên hợp lệ, cho vào game bằng save cục bộ thay vì tự động đá văng ra màn đăng nhập
    if (user) {
      useOnline.setState({ status: 'in', authOutReason: 'none', username, error: '' });
      startSync();
    } else {
      useOnline.setState({ status: 'out', authOutReason: 'none', error: viError(e instanceof Error ? e.message : String(e)) });
    }
  }
}

// ---------------------------------------------------------------- đồng bộ

let timer: number | undefined;
let lastScores = '';
let pushDebounceTimer: number | undefined;
let pushDeadline = 0;
const SAVE_MIN_GAP_MS = 5600;
const WALLET_SYNC_GAP_MS = 30_000;
let lastSavePushAt = 0;
let lastScorePushAt = 0;
let lastWalletSyncAt = 0;
let lastPushedMutationRev = -1;
let pushInFlight = false;

/**
 * Đẩy save lên DB Supabase (tách biệt với localStorage debounce để không gây bão JSON.stringify mỗi giây):
 * - Chỉ gom các thay đổi thực tế (apply/act) sau delayMs rồi đẩy 1 lần lên mây
 */
export function pushAllDebounced(delayMs = 1500) {
  if (!user || !db) return;
  const targetTime = Date.now() + delayMs;
  if (pushDebounceTimer !== undefined && pushDeadline > 0 && pushDeadline <= targetTime) {
    return;
  }
  if (pushDebounceTimer !== undefined) {
    window.clearTimeout(pushDebounceTimer);
  }
  pushDeadline = targetTime;
  pushDebounceTimer = window.setTimeout(() => {
    pushDebounceTimer = undefined;
    pushDeadline = 0;
    void pushAll();
  }, Math.max(80, targetTime - Date.now()));
}

// Theo dõi thay đổi thực tế của game (mutationRev) — KHÔNG kích hoạt khi tick() 1s rảnh rỗi!
// Đồng thời tôn trọng cơ chế gãy mất cần (rodBrokenCount tăng) và không gọi apply() đồng bộ bên trong subscribe!
useGame.subscribe((s, prev) => {
  if (s.game === prev.game) return;
  const ownerKey = user?.id ?? 'local';
  if (!s.game.profile.created) {
    seedSessionPermRods(ownerKey, s.game.fishingGear?.rods, null);
    syncOnlineAppearanceState(s.game);
    return;
  }

  // Nếu vừa có cần câu bị gãy do hết độ bền, xóa cây cần đã gãy khỏi danh sách bảo vệ thay vì hồi sinh nó!
  const brokeRod = (s.game.rodBrokenCount ?? 0) > (prev.game.rodBrokenCount ?? 0);
  const currentChibi = resolveProfileChibiId(s.game.profile);
  if (ownerKey !== sessionRodsOwner || brokeRod) {
    seedSessionPermRods(ownerKey, s.game.fishingGear?.rods, currentChibi);
  } else {
    if (!sessionLockedChibiId || !isPlayableChibiIdForGender(sessionLockedChibiId, s.game.profile.gender)) {
      sessionLockedChibiId = currentChibi;
    }
    for (const id of s.game.fishingGear?.rods ?? []) {
      if (typeof id === 'string' && id.startsWith('rod_')) sessionPermRods.add(id);
    }
  }

  if (!restoringRods && !brokeRod && s.game.profile.created) {
    const hasRodExpiry = Boolean(s.game.itemExpiry && Object.keys(s.game.itemExpiry).some((k) => k.startsWith('rod_')));
    const missingFields = typeof s.game.shells !== 'number' || typeof s.game.rodBoxResonance !== 'number';
    const expectedChibi = sessionLockedChibiId ?? currentChibi;
    const chibiDrifted = s.game.profile.chibiId !== expectedChibi;
    if (hasRodExpiry || missingFields || chibiDrifted) {
      restoringRods = true;
      queueMicrotask(() => {
        try {
          useGame.getState().apply((draft) => {
            migrateShellRodState(draft);
            draft.profile.chibiId = expectedChibi;
          });
        } finally {
          restoringRods = false;
        }
      });
      return;
    }
  }

  syncOnlineAppearanceState(s.game);

  // Chỉ đẩy lên Supabase khi có thao tác thực sự thay đổi tiến trình (mutationRev tăng), KHÔNG đẩy vì tick() 1s!
  if (user && db && s.game.profile.created && s.mutationRev !== prev.mutationRev) {
    pushAllDebounced(5800);
  }
});

function startSync() {
  stopSync();
  timer = window.setInterval(() => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    const curRev = useGame.getState().mutationRev;
    if (curRev !== lastPushedMutationRev) {
      void pushAll().then(refreshBoards);
    } else {
      void refreshBoards();
    }
  }, SYNC_MS);
}

function stopSync() {
  if (timer !== undefined) window.clearInterval(timer);
  timer = undefined;
}

/** đẩy save + điểm của mình lên máy chủ (không mutate live state & luôn giữ chữ ký _sig hợp lệ) */
export async function pushAll(opts?: { light?: boolean }) {
  const activeUser = user;
  if (!db || !activeUser) return;
  const uid = activeUser.id;
  const nowIso = new Date().toISOString();
  const rawG = useGame.getState().game;

  // Chưa tạo nhân vật thì không đẩy save lên mây để tránh đè save trắng
  if (!rawG.profile.created) return;

  // Clone + sanitize để tính đúng chữ ký _sig khớp với lastTick mà KHÔNG mutate live React state
  const snap = structuredClone(rawG);
  migrateShellRodState(snap);
  migrateProfileChibiId(snap);
  migratePhase3State(snap);
  migratePhase4State(snap);
  migratePhase8State(snap);
  snap.lastTick = Math.max(snap.lastTick || 0, Date.now());
  const cleanSnap = sanitizeGameState(snap);

  // Luôn sao lưu bản đã ký _sig hợp lệ vào localStorage phòng ngừa rớt mạng
  try {
    const serialized = JSON.stringify(cleanSnap);
    localStorage.setItem(`nong-trai-mao-hiem:save:${uid}`, serialized);
    localStorage.setItem('nong-trai-mao-hiem:save', serialized);
    localStorage.setItem(OWNER_KEY, uid);
  } catch {}

  // Chống gửi trùng/gửi nhanh hơn giới hạn 5s của trigger DB (`P0429`)
  const nowMs = Date.now();
  if (pushInFlight) {
    pushAllDebounced(SAVE_MIN_GAP_MS);
    return;
  }
  const sinceSave = nowMs - lastSavePushAt;
  if (lastSavePushAt > 0 && sinceSave < SAVE_MIN_GAP_MS) {
    pushAllDebounced(SAVE_MIN_GAP_MS - sinceSave + 250);
    return;
  }

  pushInFlight = true;
  const revAtStart = useGame.getState().mutationRev;
  try {
    try {
      lastSavePushAt = Date.now();
      const res = await db.from('saves').upsert({ user_id: uid, data: cleanSnap, updated_at: nowIso });
      if (res.error) {
        if (res.error.code === 'P0429') {
          pushAllDebounced(SAVE_MIN_GAP_MS + 500);
        } else {
          devWarn('[online] lỗi lưu saves:', res.error);
        }
      } else {
        lastPushedMutationRev = revAtStart;
      }
      if (!opts?.light) {
        await syncActiveCharacterToDb(cleanSnap);
      }
    } catch (e) {
      devWarn('[online] lỗi lưu saves:', e);
    }

    if (opts?.light) return;

    // Đồng bộ ví server (tối đa mỗi 30s) & bảng xếp hạng điểm
    try {
      const walletNow = Date.now();
      if (walletNow - lastWalletSyncAt >= WALLET_SYNC_GAP_MS) {
        lastWalletSyncAt = walletNow;
        await syncWallet({ quiet: true });
      }
      const name = cleanSnap.profile.name;
      const weeks = myWeeklyScores(cleanSnap);
      const sig = JSON.stringify([name, cleanSnap.player.level, weeks]);
      if (sig === lastScores) return;
      const scoreNowMs = Date.now();
      if (lastScorePushAt > 0 && scoreNowMs - lastScorePushAt < SAVE_MIN_GAP_MS) {
        pushAllDebounced(SAVE_MIN_GAP_MS - (scoreNowMs - lastScorePushAt) + 250);
        return;
      }
      lastScorePushAt = scoreNowMs;
      const p1 = db.from('players').upsert({
        user_id: uid,
        username: usernameOf(activeUser),
        name,
        level: cleanSnap.player.level,
        updated_at: nowIso,
      });
      const p2 = db
        .from('weekly_scores')
        .upsert(
          Object.entries(weeks).map(([wk, scores]) => ({
            user_id: uid,
            week_key: wk,
            name,
            scores,
            updated_at: nowIso,
          })),
          { onConflict: 'user_id,week_key' },
        );
      const [r1, r2] = await Promise.all([p1, p2]);
      if (r1.error || r2.error) throw r1.error ?? r2.error;
      lastScores = sig;
    } catch (e) {
      devWarn('[online] đẩy ví/điểm lỗi', e);
    }
  } finally {
    pushInFlight = false;
  }
}

/** tải điểm mọi người: tuần hiện tại + các tuần cũ mà save còn chưa chốt */
export async function refreshBoards() {
  if (!db || !user) return;
  const uid = user.id;
  const g = useGame.getState().game;
  const keys = [...new Set([weekKey(Date.now()), g.week.key, g.weekStats.key, g.fishing.week.key])];
  try {
    const [w, p] = await Promise.all([
      db.from('weekly_scores').select('user_id,week_key,name,scores').in('week_key', keys).limit(2000),
      db.from('players').select('user_id,name,level').order('level', { ascending: false }).limit(500),
    ]);
    if (w.error || p.error) throw w.error ?? p.error;
    const weeks: Record<string, RemoteRow[]> = Object.fromEntries(keys.map((k) => [k, []]));
    for (const r of w.data) weeks[r.week_key]?.push({ id: r.user_id, name: r.name, scores: r.scores ?? {} });
    remote.weeks = weeks;
    remote.levels = p.data.map((r) => ({ id: r.user_id, name: r.name, scores: { level: r.level } }));

    // Chỉ cập nhật qua store.apply() khi thực sự có điểm tuần/kỷ lục từ server cao hơn (không mutate trực tiếp)
    const myFishRow = weeks[g.fishing.week.key]?.find((r) => r.id === uid);
    const needWeekPts = myFishRow?.scores?.fish !== undefined && myFishRow.scores.fish > g.fishing.week.points;
    const needBigCm = myFishRow?.scores?.fish_big !== undefined && myFishRow.scores.fish_big > (g.fishing.biggest?.cm ?? 0);
    if (needWeekPts || needBigCm) {
      useGame.getState().apply((draft, nowMs) => {
        if (needWeekPts && myFishRow?.scores?.fish !== undefined) {
          draft.fishing.week.points = myFishRow.scores.fish;
        }
        if (needBigCm && myFishRow?.scores?.fish_big !== undefined) {
          if (!draft.fishing.biggest) draft.fishing.biggest = { id: 'fish_perch', cm: myFishRow.scores.fish_big };
          else draft.fishing.biggest.cm = myFishRow.scores.fish_big;
        }
        syncTopTitles(draft, nowMs);
      });
    }

    useOnline.setState({ syncedAt: Date.now() });
  } catch (e) {
    devWarn('[online] tải BXH lỗi', e);
  }
}

if (db) {
  const flushSync = () => {
    if (pushDebounceTimer !== undefined) {
      window.clearTimeout(pushDebounceTimer);
      pushDebounceTimer = undefined;
    }
    pushDeadline = 0;
    useGame.getState().saveNow();
    if (user && useGame.getState().mutationRev !== lastPushedMutationRev) {
      void pushAll({ light: true });
    }
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushSync();
  });
  window.addEventListener('pagehide', flushSync);
  window.addEventListener('beforeunload', flushSync);
}

// =========================================================================
// 🌐 SUPABASE REALTIME MULTIPLAYER WORLD (LOBBY + MAP ROOM + PRESENCE + CHAT)
// =========================================================================

let activeRoomChannel: RealtimeChannel | null = null;
let activeRoomMap: string | null = null;
let activeRoomReady = false;
let roomReconnectTimer: number | undefined;
let roomSweeperTimer: number | undefined;
let lobbyChannel: RealtimeChannel | null = null;
let lobbyReady = false;
let lobbyReconnectTimer: number | undefined;
let lastLobbyTrackAt = 0;

const peerMap = new Map<string, OnlinePlayerBroadcast>();
const presentKeys = new Set<string>();
let lastBroadcastSentAt = 0;
let lastPresenceTrackAt = 0;
let lastKalimbaSentAt = 0;
let lastLocalSnapshot: OnlinePlayerBroadcast | null = null;
let chatSeq = 0;
let inviteSeq = 0;
const seenInviteIds = new Set<string>();
const seenReplyIds = new Set<string>();
const lastInviteSentMap = new Map<string, number>();

function normalizeOnlineMapId(raw?: string | null): TownMapId {
  if (raw === 'coral_island') return 'coral_island';
  if (raw === 'lantern_town') return 'lantern_town';
  if (raw === 'aurora_fjord') return 'aurora_fjord';
  if (raw === 'sunset_mirage') return 'sunset_mirage';
  if (raw === 'starfall_abyss') return 'starfall_abyss';
  return 'lake';
}

const MAX_ROOM_PEERS = 40;
const VALID_RARITIES = new Set(['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic']);
const VALID_DIRS = new Set(['down', 'up', 'left', 'right']);
const remoteRate = createRemoteRateLimiter(800);

function receiveFishingInvite(raw: unknown, myId: string) {
  if (!raw || typeof raw !== 'object') return;
  const inv = raw as Partial<FishingInvite>;
  if (!inv.id || !inv.fromId || inv.fromId === myId || !inv.map) return;
  if (!isValidUuid(inv.fromId)) return;
  if (!inv.toId || (inv.toId !== 'all' && inv.toId !== myId)) return;
  if (seenInviteIds.has(inv.id)) return;
  if (!remoteRate.allow('fishing_invite', inv.fromId, 4_000)) return;
  const now = Date.now();
  const rawExp = typeof inv.expiresAt === 'number' && Number.isFinite(inv.expiresAt) ? inv.expiresAt : now + 45_000;
  const expiresAt = Math.min(rawExp, now + 50_000);
  if (expiresAt <= now) return;
  seenInviteIds.add(inv.id);
  if (seenInviteIds.size > 120) {
    const first = seenInviteIds.values().next().value;
    if (first) seenInviteIds.delete(first);
  }
  const safeMap = normalizeOnlineMapId(inv.map);
  const safeName = sanitizeRealtimeText(inv.fromName, 24) || 'Cần Thủ';
  const normalized: FishingInvite = {
    id: sanitizeRealtimeText(inv.id, 64),
    fromId: inv.fromId,
    fromName: safeName,
    fromLevel: Math.round(clampFinite(inv.fromLevel, 1, 100, 1)),
    fromChibiId: (inv.fromChibiId as PlayableChibiId) || 'm_angler',
    toId: inv.toId === 'all' ? 'all' : myId,
    map: safeMap,
    tx: Math.round(clampFinite(inv.tx, 2, 250, 36)),
    ty: Math.round(clampFinite(inv.ty, 2, 250, 22)),
    zoneId: Math.round(clampFinite(inv.zoneId, 1, 22, 1)),
    zoneName: sanitizeRealtimeText(inv.zoneName, 40) || MAP_SHORT_LABEL[safeMap] || 'Vịnh Thanh Bình',
    note: sanitizeRealtimeText(inv.note, 80) || undefined,
    at: now,
    expiresAt,
  };
  useOnline.setState((s) => ({
    pendingInvites: [...s.pendingInvites.filter((x) => x.expiresAt > now && x.fromId !== normalized.fromId), normalized].slice(-3),
  }));
  appendChatMessage({
    kind: 'interact',
    userId: normalized.fromId,
    name: normalized.fromName,
    emoji: '🎣',
    text:
      normalized.toId === 'all'
        ? `đang rủ mọi người tới câu cùng tại ${MAP_SHORT_LABEL[normalized.map] ?? normalized.map} (V${normalized.zoneId})!`
        : `rủ bạn đi câu cá tại ${MAP_SHORT_LABEL[normalized.map] ?? normalized.map} (V${normalized.zoneId})!`,
    at: now,
    map: normalized.map,
    highlight: true,
  });
}

function receiveFishingInviteReply(raw: unknown, myId: string) {
  if (!raw || typeof raw !== 'object') return;
  const r = raw as {
    inviteId?: string;
    fromId?: string;
    fromName?: string;
    toId?: string;
    accepted?: boolean;
    at?: number;
  };
  if (!r.fromId || r.fromId === myId || r.toId !== myId) return;
  if (!remoteRate.allow('fishing_invite_reply', r.fromId, 3_000)) return;
  const dedupKey = r.inviteId ? `${r.inviteId}:${r.fromId}` : `${r.fromId}:${r.at ?? 0}`;
  if (seenReplyIds.has(dedupKey)) return;
  seenReplyIds.add(dedupKey);
  if (seenReplyIds.size > 120) {
    const first = seenReplyIds.values().next().value;
    if (first) seenReplyIds.delete(first);
  }
  const who = sanitizeRealtimeText(r.fromName, 24) || 'Bạn bè';
  if (r.accepted) {
    useGame.getState().toast(`🎣 ${who} đã đồng ý lời rủ đi câu và đang tới chỗ bạn!`, 'ok');
    appendChatMessage({
      kind: 'interact',
      userId: r.fromId,
      name: who,
      emoji: '🤝',
      text: 'đã nhận lời rủ đi câu cùng bạn — đang tới ngay!',
      at: Date.now(),
      highlight: true,
    });
  }
}

const MAP_SHORT_LABEL: Record<string, string> = {
  lake: 'Vịnh Thanh Bình',
  coral_island: 'Đảo San Hô',
  lantern_town: 'Phố Hoa Đăng',
  aurora_fjord: 'Vịnh Cực Quang',
  sunset_mirage: 'Ảo Ảnh Hoàng Hôn',
  starfall_abyss: 'Đầm Sao Băng',
};

function appendChatMessage(msg: Omit<RoomChatMessage, 'id'>, countUnread = true) {
  const entry: RoomChatMessage = {
    ...msg,
    id: `m_${msg.at}_${++chatSeq}`,
  };
  useOnline.setState((s) => ({
    chatMessages: [...s.chatMessages.slice(-59), entry],
    unreadChat: countUnread ? Math.min(99, s.unreadChat + 1) : s.unreadChat,
  }));
}

export function clearUnreadChat(): void {
  if (useOnline.getState().unreadChat > 0) {
    useOnline.setState({ unreadChat: 0 });
  }
}

let peersPublishTimer: number | undefined;
let lastPeersPublishAt = 0;

function pruneStalePeers(): boolean {
  const now = Date.now();
  let removed = false;
  // Chỉ dọn người chơi khi đã mất mặt trong Presence lẫn không có gói broadcast > 55 giây
  for (const [uid, p] of peerMap.entries()) {
    if (!presentKeys.has(uid) && now - p.updatedAt > 55_000) {
      peerMap.delete(uid);
      removed = true;
    }
  }
  return removed;
}

function flushPeersStore() {
  if (peersPublishTimer !== undefined) {
    window.clearTimeout(peersPublishTimer);
    peersPublishTimer = undefined;
  }
  pruneStalePeers();
  lastPeersPublishAt = Date.now();
  useOnline.setState({ peers: Array.from(peerMap.values()) });
}

/** Đẩy danh sách peers vào Zustand: immediate=true cho join/leave/emote; gộp tối đa 4Hz (250ms) cho gói di chuyển để chống bão re-render */
function publishPeersStore(immediate = false) {
  if (immediate) {
    flushPeersStore();
    return;
  }
  const now = Date.now();
  const elapsed = now - lastPeersPublishAt;
  if (elapsed >= 240) {
    flushPeersStore();
    return;
  }
  if (peersPublishTimer === undefined) {
    peersPublishTimer = window.setTimeout(flushPeersStore, Math.max(40, 240 - elapsed));
  }
}

const DEFAULT_REMOTE_COSMETICS: OnlineCosmeticSlots = {
  hat: null,
  top: null,
  bottom: null,
  shoes: null,
  neck: null,
  ear: null,
  face: null,
  back: null,
  wings: null,
  pet: null,
};

function normalizeRemoteAppearance(
  raw: Partial<OnlinePlayerAppearance> | null | undefined,
  fallback?: OnlinePlayerAppearance | null,
): OnlinePlayerAppearance {
  const base = fallback ?? {
    chibiId: 'boy_1' as PlayableChibiId,
    gender: 'm' as const,
    hair: 0,
    hairStyle: 'short',
    skin: 1,
    eyes: 0,
    eyeStyle: 'sparkle',
    cloth: 0,
    rodId: '',
    cosmetics: { ...DEFAULT_REMOTE_COSMETICS },
  };
  if (!raw || typeof raw !== 'object') {
    return {
      ...base,
      cosmetics: { ...DEFAULT_REMOTE_COSMETICS, ...(base.cosmetics ?? {}) },
    };
  }
  const gender: 'm' | 'f' = raw.gender === 'f' ? 'f' : raw.gender === 'm' ? 'm' : base.gender;
  const chibiId = isPlayableChibiIdForGender(raw.chibiId, gender)
    ? raw.chibiId
    : isPlayableChibiIdForGender(base.chibiId, gender)
      ? base.chibiId
      : inferDefaultChibiId(gender, raw.hairStyle ?? base.hairStyle);
  const rawCos = raw.cosmetics && typeof raw.cosmetics === 'object' ? raw.cosmetics : null;
  const baseCos = base.cosmetics ?? DEFAULT_REMOTE_COSMETICS;
  const pickStr = (v: unknown, fb: string | null) =>
    v === null ? null : typeof v === 'string' && v.length <= 48 ? v : fb;
  return {
    chibiId,
    gender,
    hair: Math.round(clampFinite(raw.hair, 0, 20, base.hair)),
    hairStyle: typeof raw.hairStyle === 'string' && raw.hairStyle ? raw.hairStyle.slice(0, 32) : base.hairStyle,
    skin: Math.round(clampFinite(raw.skin, 0, 12, base.skin)),
    eyes: Math.round(clampFinite(raw.eyes, 0, 20, base.eyes)),
    eyeStyle: typeof raw.eyeStyle === 'string' && raw.eyeStyle ? raw.eyeStyle.slice(0, 32) : base.eyeStyle,
    cloth: Math.round(clampFinite(raw.cloth, 0, 20, base.cloth)),
    rodId: typeof raw.rodId === 'string' ? raw.rodId.slice(0, 48) : base.rodId,
    cosmetics: {
      hat: pickStr(rawCos?.hat, baseCos.hat),
      top: pickStr(rawCos?.top, baseCos.top),
      bottom: pickStr(rawCos?.bottom, baseCos.bottom),
      shoes: pickStr(rawCos?.shoes, baseCos.shoes),
      neck: pickStr(rawCos?.neck, baseCos.neck),
      ear: pickStr(rawCos?.ear, baseCos.ear),
      face: pickStr(rawCos?.face, baseCos.face),
      back: pickStr(rawCos?.back, baseCos.back),
      wings: pickStr(rawCos?.wings, baseCos.wings),
      pet: pickStr(rawCos?.pet, baseCos.pet),
    },
  };
}

function mergePresencePeer(raw: unknown, myId: string): OnlinePlayerBroadcast | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<OnlinePlayerBroadcast>;
  if (!p.userId || p.userId === myId || !p.appearance) return null;
  if (p.map && activeRoomMap && p.map !== activeRoomMap) return null;
  const existing = peerMap.get(p.userId);
  if (!existing && peerMap.size >= MAX_ROOM_PEERS) return null;
  const now = Date.now();
  // Giữ tọa độ mới nhất từ broadcast nếu mới nhận trong < 2.5s (tránh clock skew giữa 2 máy!)
  if (existing && now - existing.updatedAt < 2500 && !p.fishing) {
    const merged: OnlinePlayerBroadcast = {
      ...p,
      ...existing,
      appearance: existing.appearance ?? p.appearance,
      updatedAt: now,
    };
    peerMap.set(p.userId, merged);
    return merged;
  }
  const keepEmote = existing && existing.emoteAt && now - existing.emoteAt < 5000;
  const safeDir = typeof p.dir === 'string' && VALID_DIRS.has(p.dir) ? p.dir : existing?.dir ?? 'down';
  const normalized: OnlinePlayerBroadcast = {
    userId: p.userId,
    name: sanitizeRealtimeText(p.name, 24) || existing?.name || 'Cần Thủ',
    level: Math.round(clampFinite(p.level, 1, 100, existing?.level ?? 1)),
    map: normalizeOnlineMapId(p.map || activeRoomMap || 'lake'),
    x: clampFinite(p.x, 0, 4096, existing?.x ?? 36 * 16),
    y: clampFinite(p.y, 0, 4096, existing?.y ?? 20 * 16),
    dir: safeDir,
    appearance: normalizeRemoteAppearance(p.appearance, existing?.appearance),
    titleId: typeof p.titleId === 'string' ? p.titleId.slice(0, 48) : existing?.titleId ?? null,
    inBoat: Boolean(p.inBoat),
    boatId: p.boatId ?? existing?.boatId ?? 'boat_bamboo',
    petEvoLv: Math.round(clampFinite(p.petEvoLv, 0, 10, existing?.petEvoLv ?? 0)),
    partyId: p.partyId !== undefined ? p.partyId : existing?.partyId ?? null,
    fishing: p.fishing
      ? {
          phase: p.fishing.phase,
          bx: clampFinite(p.fishing.bx, 0, 4096, 0),
          by: clampFinite(p.fishing.by, 0, 4096, 0),
          bobberId: typeof p.fishing.bobberId === 'string' ? p.fishing.bobberId.slice(0, 40) : undefined,
          tension: clampFinite(p.fishing.tension, 0, 1, 0),
        }
      : null,
    meta: p.meta ?? existing?.meta,
    updatedAt: now,
    ...(keepEmote
      ? { activeEmote: existing.activeEmote, chatText: existing.chatText, emoteAt: existing.emoteAt }
      : {}),
  };
  peerMap.set(p.userId, normalized);
  return normalized;
}

function syncPresenceFromChannel(ch: RealtimeChannel, myId: string) {
  const state = ch.presenceState() as Record<string, unknown[]>;
  const nextKeys = new Set<string>();
  for (const [key, list] of Object.entries(state)) {
    if (!Array.isArray(list) || list.length === 0) continue;
    const latest = list[list.length - 1];
    const peer = mergePresencePeer(latest, myId);
    if (peer) nextKeys.add(peer.userId);
    else if (key && key !== myId && peerMap.has(key)) nextKeys.add(key);
  }
  presentKeys.clear();
  for (const k of nextKeys) presentKeys.add(k);
  // Xóa những peer đã thoát khỏi Presence quá 6 giây
  const now = Date.now();
  for (const [uid, p] of peerMap.entries()) {
    if (!presentKeys.has(uid) && now - p.updatedAt > 6_000) {
      peerMap.delete(uid);
    }
  }
  publishPeersStore();
}

function buildLobbyPresencePayload(g: GameState, mapId: string, extra?: { inBoat?: boolean; isFishing?: boolean }): WorldLobbyPlayer {
  const mId = normalizeOnlineMapId(mapId);
  const tx = Math.max(2, Math.round(worldInfo.map === mId && worldInfo.px > 0 ? worldInfo.px : g.player.x / 16));
  const ty = Math.max(2, Math.round(worldInfo.map === mId && worldInfo.py > 0 ? worldInfo.py : g.player.y / 16));
  const z = detectFishingZone(mId, tx, ty);
  return {
    userId: user?.id ?? 'local',
    name: g.profile.name || 'Cần Thủ',
    level: g.player.level ?? 1,
    map: mId,
    tx,
    ty,
    zoneId: z.id,
    chibiId: resolveProfileChibiId(g.profile),
    titleId: g.titles?.active ?? null,
    rodId: g.fishingGear?.rod || 'rod_bamboo',
    inBoat: Boolean(extra?.inBoat),
    isFishing: Boolean(extra?.isFishing),
    onlineAt: Date.now(),
  };
}

function syncLobbyPlayers(ch: RealtimeChannel, myId: string) {
  if (lobbyChannel !== ch) return;
  const state = ch.presenceState() as Record<string, unknown[]>;
  const byId = new Map<string, WorldLobbyPlayer>();
  for (const entries of Object.values(state)) {
    if (!Array.isArray(entries) || entries.length === 0) continue;
    const raw = entries[entries.length - 1] as Partial<WorldLobbyPlayer> | undefined;
    if (!raw || !raw.userId || raw.userId === myId) continue;
    byId.set(raw.userId, {
      userId: raw.userId,
      name: sanitizeRealtimeText(raw.name, 24) || 'Cần Thủ',
      level: Math.round(clampFinite(raw.level, 1, 100, 1)),
      map: normalizeOnlineMapId(raw.map),
      tx: typeof raw.tx === 'number' ? Math.round(clampFinite(raw.tx, 1, 250, 36)) : undefined,
      ty: typeof raw.ty === 'number' ? Math.round(clampFinite(raw.ty, 1, 250, 22)) : undefined,
      zoneId: typeof raw.zoneId === 'number' ? Math.round(clampFinite(raw.zoneId, 1, 22, 1)) : undefined,
      chibiId: (raw.chibiId as PlayableChibiId) || 'm_angler',
      titleId: typeof raw.titleId === 'string' ? raw.titleId.slice(0, 48) : null,
      rodId: typeof raw.rodId === 'string' ? raw.rodId.slice(0, 40) : 'rod_bamboo',
      inBoat: Boolean(raw.inBoat),
      isFishing: Boolean(raw.isFishing),
      onlineAt: raw.onlineAt ?? Date.now(),
    });
  }
  const list = Array.from(byId.values());
  list.sort((a, b) => {
    if (a.map === activeRoomMap && b.map !== activeRoomMap) return -1;
    if (b.map === activeRoomMap && a.map !== activeRoomMap) return 1;
    return b.level - a.level;
  });
  useOnline.setState({ worldPlayers: list });
}

let lobbyJoinSeq = 0;
let lobbyTeardownPromise: Promise<void> = Promise.resolve();
let lobbyRetryCount = 0;

/** Rời sảnh toàn thế giới (đợi removeChannel tuần tự tránh đụng topic) */
export function leaveWorldLobby(): void {
  lobbyJoinSeq++;
  lobbyRetryCount = 0;
  if (lobbyReconnectTimer !== undefined) {
    window.clearTimeout(lobbyReconnectTimer);
    lobbyReconnectTimer = undefined;
  }
  lobbyReady = false;
  const old = lobbyChannel;
  lobbyChannel = null;
  if (old && db) {
    const client = db;
    lobbyTeardownPromise = lobbyTeardownPromise.then(async () => {
      try {
        await old.untrack().catch(() => {});
        await client.removeChannel(old);
      } catch {
        // bỏ qua lỗi đóng kênh
      }
    });
  }
  useOnline.setState({ worldPlayers: [], pendingInvites: [] });
}

/** Tham gia sảnh toàn 6 thế giới (`fishing-world:lobby`) — serialize teardown trước khi mở cùng topic */
export function joinWorldLobby(mapId: string): void {
  if (!db || !user || !ONLINE) {
    if (lobbyChannel) leaveWorldLobby();
    return;
  }
  const myId = user.id;
  if (lobbyChannel) {
    updateWorldLobbyPresence(mapId, undefined, true);
    return;
  }

  const seq = ++lobbyJoinSeq;
  void lobbyTeardownPromise.then(() => {
    if (seq !== lobbyJoinSeq || !db || !user || !ONLINE || lobbyChannel) return;
    try {
      const ch = db.channel('fishing-world:lobby', {
        config: { presence: { key: myId }, broadcast: { self: false } },
      });

      ch.on('presence', { event: 'sync' }, () => {
        if (lobbyChannel !== ch) return;
        syncLobbyPlayers(ch, myId);
      });
      ch.on('presence', { event: 'join' }, () => {
        if (lobbyChannel !== ch) return;
        syncLobbyPlayers(ch, myId);
      });
      ch.on('presence', { event: 'leave' }, () => {
        if (lobbyChannel !== ch) return;
        syncLobbyPlayers(ch, myId);
      });
      ch.on('broadcast', { event: 'fishing_invite' }, ({ payload }) => {
        if (lobbyChannel !== ch) return;
        receiveFishingInvite(payload, myId);
      });
      ch.on('broadcast', { event: 'fishing_invite_reply' }, ({ payload }) => {
        if (lobbyChannel !== ch) return;
        receiveFishingInviteReply(payload, myId);
      });
      registerPhase8ChannelListeners(ch, myId, false);

      lobbyChannel = ch;
      ch.subscribe((status) => {
        if (lobbyChannel !== ch) return;
        if (status === 'SUBSCRIBED') {
          lobbyReady = true;
          lobbyRetryCount = 0;
          const g = useGame.getState().game;
          if (g.profile.created) {
            lastLobbyTrackAt = Date.now();
            void ch.track(buildLobbyPresencePayload(g, activeRoomMap || mapId));
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          lobbyReady = false;
          if (lobbyReconnectTimer === undefined && user && ONLINE && lobbyRetryCount < 6) {
            const delay = Math.min(30_000, 4000 * 2 ** lobbyRetryCount);
            lobbyRetryCount++;
            lobbyReconnectTimer = window.setTimeout(() => {
              lobbyReconnectTimer = undefined;
              const curMap = activeRoomMap || mapId;
              leaveWorldLobby();
              if (activeRoomMap) joinWorldLobby(curMap);
            }, delay);
          }
        }
      });
    } catch (e) {
      devWarn('[online] Không kết nối được World Lobby:', e);
    }
  });
}

/** Cập nhật vị trí bản đồ / trạng thái trên sảnh toàn 6 thế giới */
export function updateWorldLobbyPresence(
  mapId: string,
  extra?: { inBoat?: boolean; isFishing?: boolean },
  force = false,
): void {
  if (!lobbyChannel || !lobbyReady || !user || !ONLINE) return;
  const now = Date.now();
  if (!force && now - lastLobbyTrackAt < 1800) return;
  const g = useGame.getState().game;
  if (!g.profile.created) return;
  lastLobbyTrackAt = now;
  void lobbyChannel.track(buildLobbyPresencePayload(g, mapId, extra));
}

let roomJoinSeq = 0;
let roomTeardownPromise: Promise<void> = Promise.resolve();
let roomRetryCount = 0;

/** Rời phòng Realtime hiện tại và dọn sạch kênh/peers (chờ removeChannel tuần tự tránh đụng topic) */
export function leaveMapRoom(): void {
  roomJoinSeq++;
  roomRetryCount = 0;
  if (roomReconnectTimer !== undefined) {
    window.clearTimeout(roomReconnectTimer);
    roomReconnectTimer = undefined;
  }
  if (roomSweeperTimer !== undefined) {
    window.clearInterval(roomSweeperTimer);
    roomSweeperTimer = undefined;
  }
  if (peersPublishTimer !== undefined) {
    window.clearTimeout(peersPublishTimer);
    peersPublishTimer = undefined;
  }
  activeRoomReady = false;
  const old = activeRoomChannel;
  activeRoomChannel = null;
  activeRoomMap = null;
  if (old && db) {
    const client = db;
    roomTeardownPromise = roomTeardownPromise.then(async () => {
      try {
        await old.untrack().catch(() => {});
        await client.removeChannel(old);
      } catch {
        // bỏ qua lỗi đóng kênh
      }
    });
  }
  peerMap.clear();
  presentKeys.clear();
  remoteRate.clear();
  useOnline.setState({
    roomMapId: null,
    roomStatus: 'offline',
    peers: [],
  });
}

/** Tham gia phòng câu cá Realtime theo bản đồ (`fishing-room:<mapId>`); tự động no-op nhẹ nhàng khi offline */
export function joinMapRoom(mapId: string): void {
  if (!db || !user || !ONLINE) {
    if (activeRoomMap) leaveMapRoom();
    useOnline.setState({ roomStatus: 'offline' });
    return;
  }
  if (activeRoomMap === mapId && activeRoomChannel) {
    joinWorldLobby(mapId);
    return;
  }

  leaveMapRoom();
  const seq = ++roomJoinSeq;
  const myId = user.id;
  activeRoomMap = mapId;
  useOnline.setState({ roomMapId: mapId, roomStatus: 'connecting', peers: [] });
  joinWorldLobby(mapId);

  void roomTeardownPromise.then(() => {
    if (seq !== roomJoinSeq || !db || !user || !ONLINE || activeRoomMap !== mapId) return;
    try {
      const ch = db.channel(`fishing-room:${mapId}`, {
        config: {
          presence: { key: myId },
          broadcast: { self: false },
        },
      });

      ch.on('presence', { event: 'sync' }, () => {
        if (activeRoomChannel !== ch) return;
        syncPresenceFromChannel(ch, myId);
      });

      ch.on('presence', { event: 'join' }, ({ key, newPresences }) => {
        if (activeRoomChannel !== ch || key === myId) return;
        const wasKnown = key ? peerMap.has(String(key)) : false;
        let joinedPeer: OnlinePlayerBroadcast | null = null;
        if (Array.isArray(newPresences)) {
          for (const raw of newPresences) {
            const p = mergePresencePeer(raw, myId);
            if (p) {
              presentKeys.add(p.userId);
              joinedPeer = p;
            }
          }
        }
        if (joinedPeer) {
          publishPeersStore(true);
          if (!wasKnown) {
            appendChatMessage(
              {
                kind: 'system',
                userId: joinedPeer.userId,
                name: joinedPeer.name,
                text: `vừa ghé ${MAP_SHORT_LABEL[mapId] ?? 'vùng nước này'}`,
                emoji: '✨',
                at: Date.now(),
                map: mapId,
              },
              false,
            );
          }
        }
        // Gửi ngay ảnh chụp trạng thái mới nhất để người mới vào thấy mình tức thì (<150ms)
        if (!wasKnown) {
          const g = useGame.getState().game;
          if (g.profile.created) {
            const snap = lastLocalSnapshot && lastLocalSnapshot.map === mapId
              ? { ...lastLocalSnapshot, updatedAt: Date.now() }
              : { ...buildOnlinePlayerBroadcast(g), map: mapId };
            broadcastPlayerState(snap, { force: true });
          }
        }
      });

      ch.on('presence', { event: 'leave' }, ({ key, currentPresences }) => {
        if (activeRoomChannel !== ch || !key) return;
        // Nếu người chơi chỉ cập nhật track() hoặc còn phiên khác thì KHÔNG xóa (tránh chớp tắt nhân vật!)
        if (Array.isArray(currentPresences) && currentPresences.length > 0) return;
        const uid = String(key);
        presentKeys.delete(uid);
        if (peerMap.delete(uid)) {
          publishPeersStore(true);
        }
      });

      ch.on('broadcast', { event: 'player_state' }, ({ payload }) => {
        if (activeRoomChannel !== ch) return;
        const p = payload as Partial<OnlinePlayerBroadcast> | undefined;
        if (!p || !p.userId || p.userId === myId || p.map !== activeRoomMap) return;
        if (!presentKeys.has(p.userId) && !isValidUuid(p.userId)) return;
        const existing = peerMap.get(p.userId);
        if (!existing && peerMap.size >= MAX_ROOM_PEERS) return;
        const now = Date.now();
        const keepEmote = existing && existing.emoteAt && now - existing.emoteAt < 5000;
        const safeDir = typeof p.dir === 'string' && VALID_DIRS.has(p.dir) ? p.dir : existing?.dir ?? 'down';
        const safeAppearance = normalizeRemoteAppearance(p.appearance, existing?.appearance);
        const phaseChanged = Boolean(existing?.fishing?.phase !== p.fishing?.phase);
        peerMap.set(p.userId, {
          ...existing,
          ...p,
          userId: p.userId,
          map: activeRoomMap,
          name: sanitizeRealtimeText(p.name, 24) || existing?.name || 'Cần Thủ',
          level: Math.round(clampFinite(p.level, 1, 100, existing?.level ?? 1)),
          x: clampFinite(p.x, 0, 4096, existing?.x ?? 36 * 16),
          y: clampFinite(p.y, 0, 4096, existing?.y ?? 20 * 16),
          dir: safeDir,
          appearance: safeAppearance,
          petEvoLv: Math.round(clampFinite(p.petEvoLv, 0, 10, existing?.petEvoLv ?? 0)),
          fishing: p.fishing
            ? {
                phase: p.fishing.phase,
                bx: clampFinite(p.fishing.bx, 0, 4096, 0),
                by: clampFinite(p.fishing.by, 0, 4096, 0),
                bobberId: typeof p.fishing.bobberId === 'string' ? p.fishing.bobberId.slice(0, 40) : undefined,
                tension: clampFinite(p.fishing.tension, 0, 1, 0),
              }
            : null,
          updatedAt: now,
          ...(keepEmote && !p.activeEmote
            ? { activeEmote: existing.activeEmote, chatText: existing.chatText, emoteAt: existing.emoteAt }
            : {}),
        });
        publishPeersStore(!existing || phaseChanged);
      });

    ch.on('broadcast', { event: 'fishing_invite' }, ({ payload }) => {
      if (activeRoomChannel !== ch) return;
      receiveFishingInvite(payload, myId);
    });

    ch.on('broadcast', { event: 'fishing_invite_reply' }, ({ payload }) => {
      if (activeRoomChannel !== ch) return;
      receiveFishingInviteReply(payload, myId);
    });
    registerPhase8ChannelListeners(ch, myId, true);

    ch.on('broadcast', { event: 'player_emote' }, ({ payload }) => {
      if (activeRoomChannel !== ch) return;
      const data = payload as { userId?: string; name?: string; emoji?: string; text?: string; at?: number } | undefined;
      if (!data?.userId || data.userId === myId) return;
      if (!remoteRate.allow('player_emote', data.userId, 700)) return;
      const existing = peerMap.get(data.userId);
      const at = Date.now();
      const cleanEmoji = sanitizeRealtimeText(data.emoji, 8) || null;
      const cleanText = sanitizeRealtimeText(data.text, 80) || null;
      const cleanName = sanitizeRealtimeText(data.name, 24) || existing?.name || 'Cần Thủ';
      if (existing) {
        peerMap.set(data.userId, {
          ...existing,
          activeEmote: cleanEmoji,
          chatText: cleanText,
          emoteAt: at,
          updatedAt: at,
        });
        publishPeersStore();
      }
      if (cleanText) {
        appendChatMessage({
          kind: 'emote',
          userId: data.userId,
          name: cleanName,
          emoji: cleanEmoji || '💬',
          text: cleanText,
          at,
          map: mapId,
        });
      }
    });

    ch.on('broadcast', { event: 'room_chat' }, ({ payload }) => {
      if (activeRoomChannel !== ch) return;
      const data = payload as { userId?: string; name?: string; text?: string; emoji?: string; at?: number } | undefined;
      if (!data?.userId || data.userId === myId) return;
      if (!remoteRate.allow('room_chat', data.userId, 800)) return;
      const clean = sanitizeRealtimeText(data.text, 90);
      if (!clean) return;
      const at = Date.now();
      const cleanEmoji = sanitizeRealtimeText(data.emoji, 8) || undefined;
      const existing = peerMap.get(data.userId);
      const cleanName = sanitizeRealtimeText(data.name, 24) || existing?.name || 'Cần Thủ';
      if (existing) {
        peerMap.set(data.userId, {
          ...existing,
          activeEmote: cleanEmoji ?? '💬',
          chatText: clean,
          emoteAt: at,
          updatedAt: at,
        });
        publishPeersStore();
      }
      appendChatMessage({
        kind: 'chat',
        userId: data.userId,
        name: cleanName,
        emoji: cleanEmoji,
        text: clean,
        at,
        map: mapId,
      });
    });

    ch.on('broadcast', { event: 'player_interact' }, ({ payload }) => {
      if (activeRoomChannel !== ch) return;
      const data = payload as
        | { fromId?: string; fromName?: string; toId?: string; toName?: string; kind?: 'wave' | 'heart' | 'cheer'; at?: number }
        | undefined;
      if (!data?.fromId || !data.toId || !data.kind || data.fromId === myId) return;
      if (data.kind !== 'wave' && data.kind !== 'heart' && data.kind !== 'cheer') return;
      if (!remoteRate.allow('player_interact', data.fromId, 1_500)) return;
      const fromName = sanitizeRealtimeText(data.fromName, 24) || peerMap.get(data.fromId)?.name || 'Cần Thủ';
      const toName =
        sanitizeRealtimeText(data.toName, 24) ||
        (data.toId === myId ? useGame.getState().game.profile.name || 'Bạn' : peerMap.get(data.toId)?.name || 'Cần Thủ');
      bus.emit('social_fx', { targetUserId: data.toId, fromName, kind: data.kind });

      const verb =
        data.kind === 'heart' ? 'đã thả tim cho' : data.kind === 'cheer' ? 'vừa cổ vũ' : 'vừa vẫy tay chào';
      const ico = data.kind === 'heart' ? '❤️' : data.kind === 'cheer' ? '🎉' : '👋';
      appendChatMessage({
        kind: 'interact',
        userId: data.fromId,
        name: fromName,
        emoji: ico,
        text: `${verb} ${data.toId === myId ? 'bạn' : toName}!`,
        at: Date.now(),
        map: mapId,
        highlight: data.toId === myId,
      });
      if (data.toId === myId) {
        useGame.getState().toast(`${ico} ${fromName} ${verb} bạn!`, 'ok');
      }
    });

    ch.on('broadcast', { event: 'campfire_deploy' }, ({ payload }) => {
      if (activeRoomChannel !== ch) return;
      const data = payload as { userId?: string; name?: string; x?: number; y?: number; expiresAt?: number } | undefined;
      if (!data?.userId || data.userId === myId || typeof data.x !== 'number' || typeof data.y !== 'number') return;
      if (!remoteRate.allow('campfire_deploy', data.userId, 15_000)) return;
      const now = Date.now();
      const exp = Math.min(clampFinite(data.expiresAt, now, now + 185_000, now + 180_000), now + 185_000);
      if (exp <= now) return;
      const who = sanitizeRealtimeText(data.name, 24) || peerMap.get(data.userId)?.name || 'Cần Thủ';
      bus.emit('remote_campfire', {
        userId: data.userId,
        name: who,
        x: clampFinite(data.x, 0, 4096, 0),
        y: clampFinite(data.y, 0, 4096, 0),
        expiresAt: exp,
      });
      appendChatMessage(
        {
          kind: 'system',
          userId: data.userId,
          name: who,
          emoji: '🔥',
          text: 'vừa nhóm Lửa Trại (+15% Hiếm cho cả nhóm xung quanh!)',
          at: now,
          map: mapId,
        },
        false,
      );
    });

    ch.on('broadcast', { event: 'chum_deploy' }, ({ payload }) => {
      if (activeRoomChannel !== ch) return;
      const data = payload as { userId?: string; name?: string; tx?: number; ty?: number; zoneId?: number; expiresAt?: number } | undefined;
      if (!data?.userId || data.userId === myId || typeof data.tx !== 'number' || typeof data.ty !== 'number') return;
      if (!remoteRate.allow('chum_deploy', data.userId, 15_000)) return;
      const now = Date.now();
      const exp = Math.min(clampFinite(data.expiresAt, now, now + 185_000, now + 180_000), now + 185_000);
      if (exp <= now) return;
      const who = sanitizeRealtimeText(data.name, 24) || peerMap.get(data.userId)?.name || 'Cần Thủ';
      bus.emit('remote_chum', {
        userId: data.userId,
        name: who,
        tx: Math.round(clampFinite(data.tx, 1, 256, 36)),
        ty: Math.round(clampFinite(data.ty, 1, 256, 20)),
        zoneId: Math.round(clampFinite(data.zoneId, 1, 22, 1)),
        expiresAt: exp,
      });
      appendChatMessage(
        {
          kind: 'system',
          userId: data.userId,
          name: who,
          emoji: '🫧',
          text: 'vừa rải Xô Thính dụ cá hiếm trên mặt hồ!',
          at: now,
          map: mapId,
        },
        false,
      );
    });

    ch.on('broadcast', { event: 'kalimba_note' }, ({ payload }) => {
      if (activeRoomChannel !== ch) return;
      const data = payload as
        | { userId?: string; x?: number; y?: number; noteIdx?: number; label?: string; color?: string; freq?: number }
        | undefined;
      if (!data?.userId || data.userId === myId || typeof data.freq !== 'number') return;
      if (!remoteRate.allow('kalimba_note', data.userId, 90)) return;
      const peer = peerMap.get(data.userId);
      bus.emit('remote_kalimba', {
        userId: data.userId,
        x: clampFinite(data.x, 0, 4096, peer?.x ?? 0),
        y: clampFinite(data.y, 0, 4096, peer?.y ?? 0),
        noteIdx: Math.round(clampFinite(data.noteIdx, 0, 24, 0)),
        label: sanitizeRealtimeText(data.label, 8) || '♪',
        color: isSafeHexColor(data.color, '#fde047'),
        freq: clampFinite(data.freq, 180, 2200, 440),
      });
    });

    ch.on('broadcast', { event: 'catch_alert' }, ({ payload }) => {
      if (activeRoomChannel !== ch) return;
      const data = payload as
        | { userId?: string; name?: string; text?: string; emoji?: string; rarity?: string; at?: number }
        | undefined;
      if (!data?.text || !data.userId || data.userId === myId) return;
      if (!remoteRate.allow('catch_alert', data.userId, 4_000)) return;
      const cleanText = sanitizeRealtimeText(data.text, 140);
      if (!cleanText) return;
      const cleanEmoji = sanitizeRealtimeText(data.emoji, 8) || '🎉';
      const safeRarity = typeof data.rarity === 'string' && VALID_RARITIES.has(data.rarity) ? data.rarity : 'legendary';
      const at = Date.now();
      useOnline.setState({
        lastCatchAlert: { text: cleanText, at, userId: data.userId, emoji: cleanEmoji, rarity: safeRarity },
      });
      appendChatMessage({
        kind: 'catch',
        userId: data.userId,
        name: sanitizeRealtimeText(data.name, 24) || peerMap.get(data.userId)?.name || 'Cần Thủ',
        emoji: cleanEmoji,
        text: cleanText,
        at,
        map: mapId,
        highlight: true,
      });
      bus.emit('remote_catch_pop', {
        userId: data.userId,
        emoji: cleanEmoji,
        label: cleanText,
        rarity: safeRarity,
      });
    });

      activeRoomChannel = ch;
      ch.subscribe((status) => {
        if (activeRoomChannel !== ch) return;
        if (status === 'SUBSCRIBED') {
          activeRoomReady = true;
          roomRetryCount = 0;
          useOnline.setState({ roomStatus: 'connected' });
          const g = useGame.getState().game;
          if (g.profile.created) {
            const initial = { ...buildOnlinePlayerBroadcast(g), map: mapId };
            lastLocalSnapshot = initial;
            lastPresenceTrackAt = Date.now();
            void ch.track(initial);
            broadcastPlayerState(initial, { force: true });
          }
          updateWorldLobbyPresence(mapId, undefined, true);
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          activeRoomReady = false;
          useOnline.setState({ roomStatus: 'error' });
          if (roomReconnectTimer === undefined && user && ONLINE && roomRetryCount < 6) {
            const retryMap = mapId;
            const delay = Math.min(30_000, 4000 * 2 ** roomRetryCount);
            roomRetryCount++;
            roomReconnectTimer = window.setTimeout(() => {
              roomReconnectTimer = undefined;
              if (activeRoomMap === retryMap) {
                leaveMapRoom();
                joinMapRoom(retryMap);
              }
            }, delay);
          }
        }
      });

      roomSweeperTimer = window.setInterval(() => {
        if (pruneStalePeers()) {
          flushPeersStore();
        }
        const nowMs = Date.now();
        const curState = useOnline.getState();
        if (curState.pendingInvites.some((inv) => inv.expiresAt <= nowMs)) {
          useOnline.setState({ pendingInvites: curState.pendingInvites.filter((inv) => inv.expiresAt > nowMs) });
        }
        if (curState.incomingPartyInvite && curState.incomingPartyInvite.expiresAt <= nowMs) {
          useOnline.setState({ incomingPartyInvite: null });
        }
        if (curState.incomingPvpInvite && curState.incomingPvpInvite.expiresAt <= nowMs) {
          useOnline.setState({ incomingPvpInvite: null });
        }
      }, 5_000);
    } catch (e) {
      devWarn('[online] Không kết nối được Realtime room:', e);
      useOnline.setState({ roomStatus: 'error' });
    }
  });
}

/** Phát vị trí, hướng, thuyền, câu cá & ngoại hình Paper-Doll (`chibiId` + 10 ô) cho người chơi khác (~8.5Hz) */
export function broadcastPlayerState(
  payload: OnlinePlayerBroadcast,
  opts?: { force?: boolean; trackPresence?: boolean },
): void {
  lastLocalSnapshot = { ...payload, userId: user?.id ?? 'local', updatedAt: Date.now() };
  if (!activeRoomChannel || !activeRoomReady || !db || !user || !ONLINE) return;
  const now = Date.now();
  if (!opts?.force && now - lastBroadcastSentAt < 115) return;
  lastBroadcastSentAt = now;
  const fullPayload: OnlinePlayerBroadcast = { ...payload, userId: user.id, updatedAt: now };
  void activeRoomChannel.send({
    type: 'broadcast',
    event: 'player_state',
    payload: fullPayload,
  });
  // Cập nhật định kỳ vào Presence phòng & Sảnh Thế Giới để bạn mới vào hoặc "Sang gặp" luôn đúng vị trí mới nhất
  if (opts?.trackPresence || now - lastPresenceTrackAt > 20_000) {
    lastPresenceTrackAt = now;
    void activeRoomChannel.track(fullPayload);
    updateWorldLobbyPresence(fullPayload.map, { inBoat: fullPayload.inBoat, isFishing: Boolean(fullPayload.fishing) });
  }
}

/** Gửi lời rủ đi câu cá trực tiếp (tới 1 bạn cụ thể hoặc 'all' toàn thế giới — hoạt động xuyên cả 6 bản đồ!) */
export function sendFishingInvite(
  targetUserId: string | 'all',
  targetName: string,
  customNote?: string,
): boolean {
  const g = useGame.getState().game;
  const now = Date.now();
  const cdMs = targetUserId === 'all' ? 15_000 : 4_000;
  const prevAt = lastInviteSentMap.get(targetUserId) ?? 0;
  if (now - prevAt < cdMs) {
    const left = Math.ceil((cdMs - (now - prevAt)) / 1000);
    useGame.getState().toast(`⏳ Đợi ${left}s trước khi gửi lời rủ tiếp nhé!`, 'err');
    return false;
  }
  lastInviteSentMap.set(targetUserId, now);

  const curMap = normalizeOnlineMapId(activeRoomMap || worldInfo.map || g.player.map);
  const tx = Math.max(2, Math.round(worldInfo.px > 0 ? worldInfo.px : g.player.x / 16));
  const ty = Math.max(2, Math.round(worldInfo.py > 0 ? worldInfo.py : g.player.y / 16));
  const zone = detectFishingZone(curMap, tx, ty);
  const myName = g.profile.name || 'Cần Thủ';
  const note =
    customNote?.trim().slice(0, 80) ||
    `Lại câu cùng mình tại V${zone.id} · ${zone.name} (+8% buff bạn bè)!`;

  const invite: FishingInvite = {
    id: `inv_${now}_${++inviteSeq}_${Math.random().toString(36).slice(2, 6)}`,
    fromId: user?.id ?? 'local',
    fromName: myName,
    fromLevel: g.player.level ?? 1,
    fromChibiId: resolveProfileChibiId(g.profile),
    toId: targetUserId,
    map: curMap,
    tx,
    ty,
    zoneId: zone.id,
    zoneName: zone.name,
    note,
    at: now,
    expiresAt: now + 45_000,
  };

  if (lobbyChannel && lobbyReady && db && user && ONLINE) {
    void lobbyChannel.send({ type: 'broadcast', event: 'fishing_invite', payload: invite });
  }
  if (activeRoomChannel && activeRoomReady && db && user && ONLINE) {
    void activeRoomChannel.send({ type: 'broadcast', event: 'fishing_invite', payload: invite });
  }

  bus.emit('emote', {
    emoji: '🎣',
    text: targetUserId === 'all' ? `Rủ cả nhà qua V${zone.id} câu chung nào!` : `Rủ ${targetName} đi câu cá cùng!`,
    skipBroadcast: true,
  });
  appendChatMessage(
    {
      kind: 'interact',
      userId: user?.id ?? 'local',
      name: myName,
      emoji: '🎣',
      text:
        targetUserId === 'all'
          ? `đang rủ mọi người tới câu cùng tại ${MAP_SHORT_LABEL[curMap]} (V${zone.id})!`
          : `đã gửi lời rủ đi câu tới ${targetName}!`,
      at: now,
      map: curMap,
    },
    false,
  );
  useGame
    .getState()
    .toast(
      targetUserId === 'all'
        ? `📣 Đã gửi lời rủ đi câu tới toàn thể cần thủ online!`
        : `🎣 Đã gửi lời rủ đi câu tới ${targetName}!`,
      'ok',
    );
  return true;
}

/** Bỏ qua 1 lời mời rủ đi câu */
export function dismissFishingInvite(inviteId: string): void {
  useOnline.setState((s) => ({
    pendingInvites: s.pendingInvites.filter((inv) => inv.id !== inviteId),
  }));
}

/** Phản hồi lời mời rủ đi câu (đồng ý sẽ báo cho bạn bè và đưa tới đúng vị trí của họ!) */
export function respondFishingInvite(invite: FishingInvite, accept: boolean): void {
  dismissFishingInvite(invite.id);
  const g = useGame.getState().game;
  const myName = g.profile.name || 'Cần Thủ';
  const payload = {
    inviteId: invite.id,
    fromId: user?.id ?? 'local',
    fromName: myName,
    toId: invite.fromId,
    accepted: accept,
    at: Date.now(),
  };
  if (lobbyChannel && lobbyReady && db && user && ONLINE) {
    void lobbyChannel.send({ type: 'broadcast', event: 'fishing_invite_reply', payload });
  }
  if (activeRoomChannel && activeRoomReady && db && user && ONLINE) {
    void activeRoomChannel.send({ type: 'broadcast', event: 'fishing_invite_reply', payload });
  }
}

/** Phát biểu cảm & chat nhanh lên phòng Realtime hiện tại */
export function broadcastEmote(emoji: string, text?: string): void {
  const g = useGame.getState().game;
  const myName = g.profile.name || 'Cần Thủ';
  const cleanText = text?.trim().slice(0, 80);
  const now = Date.now();
  if (cleanText) {
    appendChatMessage(
      {
        kind: 'emote',
        userId: user?.id ?? 'local',
        name: myName,
        emoji,
        text: cleanText,
        at: now,
        map: activeRoomMap ?? g.player.map,
      },
      false,
    );
  }
  if (!activeRoomChannel || !activeRoomReady || !db || !user || !ONLINE) return;
  void activeRoomChannel.send({
    type: 'broadcast',
    event: 'player_emote',
    payload: { userId: user.id, name: myName, emoji, text: cleanText, at: now },
  });
}

/** Gửi tin nhắn chat tự do lên phòng hiện tại + hiện bong bóng thoại ngay trên đầu nhân vật */
export function sendRoomChat(rawText: string, emoji?: string): boolean {
  const clean = rawText.replace(/\s+/g, ' ').trim().slice(0, 90);
  if (!clean) return false;
  const g = useGame.getState().game;
  const myName = g.profile.name || 'Cần Thủ';
  const now = Date.now();
  bus.emit('emote', { emoji: emoji || '💬', text: clean, skipBroadcast: true });
  appendChatMessage(
    {
      kind: 'chat',
      userId: user?.id ?? 'local',
      name: myName,
      emoji,
      text: clean,
      at: now,
      map: activeRoomMap ?? g.player.map,
    },
    false,
  );
  if (activeRoomChannel && activeRoomReady && db && user && ONLINE) {
    void activeRoomChannel.send({
      type: 'broadcast',
      event: 'room_chat',
      payload: { userId: user.id, name: myName, emoji, text: clean, at: now },
    });
  }
  return true;
}

/** Gửi tương tác trực tiếp (vẫy tay / thả tim / cổ vũ) tới một người chơi trên cùng bản đồ */
export function sendPlayerInteract(
  targetUserId: string,
  targetName: string,
  kind: 'wave' | 'heart' | 'cheer',
): void {
  const g = useGame.getState().game;
  const myName = g.profile.name || 'Cần Thủ';
  const now = Date.now();
  const ico = kind === 'heart' ? '❤️' : kind === 'cheer' ? '🎉' : '👋';
  const verb = kind === 'heart' ? 'đã thả tim cho' : kind === 'cheer' ? 'vừa cổ vũ' : 'vừa vẫy tay chào';

  bus.emit('social_fx', { targetUserId, fromName: myName, kind });
  appendChatMessage(
    {
      kind: 'interact',
      userId: user?.id ?? 'local',
      name: myName,
      emoji: ico,
      text: `${verb} ${targetName}!`,
      at: now,
      map: activeRoomMap ?? g.player.map,
    },
    false,
  );
  if (activeRoomChannel && activeRoomReady && db && user && ONLINE) {
    void activeRoomChannel.send({
      type: 'broadcast',
      event: 'player_interact',
      payload: { fromId: user.id, fromName: myName, toId: targetUserId, toName: targetName, kind, at: now },
    });
  }
}

/** Chia sẻ Lửa Trại vừa nhóm cho mọi người trên cùng bản đồ */
export function broadcastCampfire(x: number, y: number, expiresAt: number): void {
  if (!activeRoomChannel || !activeRoomReady || !db || !user || !ONLINE) return;
  const name = useGame.getState().game.profile.name || 'Cần Thủ';
  void activeRoomChannel.send({
    type: 'broadcast',
    event: 'campfire_deploy',
    payload: { userId: user.id, name, x: Math.round(x), y: Math.round(y), expiresAt },
  });
}

/** Chia sẻ Điểm Thính Dụ Cá vừa rải cho mọi người trên cùng bản đồ */
export function broadcastChumHotspot(tx: number, ty: number, zoneId: number, expiresAt: number): void {
  if (!activeRoomChannel || !activeRoomReady || !db || !user || !ONLINE) return;
  const name = useGame.getState().game.profile.name || 'Cần Thủ';
  void activeRoomChannel.send({
    type: 'broadcast',
    event: 'chum_deploy',
    payload: { userId: user.id, name, tx, ty, zoneId, expiresAt },
  });
}

/** Chia sẻ nốt đàn Kalimba Ven Hồ cho người chơi gần quanh */
export function broadcastKalimbaNote(
  x: number,
  y: number,
  noteIdx: number,
  label: string,
  color: string,
  freq: number,
): void {
  if (!activeRoomChannel || !activeRoomReady || !db || !user || !ONLINE) return;
  const now = Date.now();
  if (now - lastKalimbaSentAt < 60) return;
  lastKalimbaSentAt = now;
  void activeRoomChannel.send({
    type: 'broadcast',
    event: 'kalimba_note',
    payload: { userId: user.id, x: Math.round(x), y: Math.round(y), noteIdx, label, color, freq },
  });
}

/** Thông báo toàn phòng khi câu trúng cá Thần Thoại hoặc Đột Biến quý hiếm */
export function broadcastCatchAlert(msg: string, meta?: { emoji?: string; rarity?: string }): void {
  const clean = msg.slice(0, 140);
  const now = Date.now();
  const name = useGame.getState().game.profile.name || 'Cần Thủ';
  useOnline.setState({
    lastCatchAlert: { text: clean, at: now, userId: user?.id ?? 'local', emoji: meta?.emoji, rarity: meta?.rarity },
  });
  appendChatMessage(
    {
      kind: 'catch',
      userId: user?.id ?? 'local',
      name,
      emoji: meta?.emoji || '🎉',
      text: clean,
      at: now,
      map: activeRoomMap ?? useGame.getState().game.player.map,
      highlight: true,
    },
    false,
  );
  if (!activeRoomChannel || !activeRoomReady || !db || !user || !ONLINE) return;
  void activeRoomChannel.send({
    type: 'broadcast',
    event: 'catch_alert',
    payload: { userId: user.id, name, text: clean, emoji: meta?.emoji, rarity: meta?.rarity, at: now },
  });
}

// =========================================================================
// 🤝⚡🎆 PHASE 8: TỔ ĐỘI CO-OP, LIVE PVP 1v1, ĐỒNG BỘ BOSS & LỄ HỘI PHÒNG
// =========================================================================

let phase8Seq = 0;
const seenPhase8Ids = new Set<string>();
const pendingOutgoingPvp = new Map<string, { targetId: string; stakeGold: number; createdAt: number }>();

function markPhase8Seen(id: string | undefined): boolean {
  if (!id) return false;
  if (seenPhase8Ids.has(id)) return true;
  seenPhase8Ids.add(id);
  if (seenPhase8Ids.size > 200) {
    const first = seenPhase8Ids.values().next().value;
    if (first) seenPhase8Ids.delete(first);
  }
  return false;
}

function nextPhase8Id(prefix: string): string {
  return `${prefix}_${Date.now()}_${++phase8Seq}_${Math.random().toString(36).slice(2, 6)}`;
}

function sendBroadcastOnChannels(event: string, payload: Record<string, unknown>, includeLobby = true) {
  if (!db || !user || !ONLINE) return;
  if (includeLobby && lobbyChannel && lobbyReady) {
    void lobbyChannel.send({ type: 'broadcast', event, payload });
  }
  if (activeRoomChannel && activeRoomReady) {
    void activeRoomChannel.send({ type: 'broadcast', event, payload });
  }
}

function isRarePartyFish(rarity: string): boolean {
  const r = String(rarity || '').toLowerCase();
  return r === 'epic' || r === 'legendary' || r === 'mythic' || r === 'sr' || r === 'ssr' || r === 'ur';
}

function buildSelfPartyMember(g: GameState, isLeader = false): PartyMemberInfo {
  return {
    userId: user?.id ?? 'local',
    name: g.profile.name || 'Cần Thủ',
    level: g.player.level ?? 1,
    chibiId: resolveProfileChibiId(g.profile),
    map: normalizeOnlineMapId(activeRoomMap || worldInfo.map || g.player.map),
    rodId: g.fishingGear?.rod || 'rod_bamboo',
    isLeader,
    catches: 0,
  };
}

/** 🤝 Tạo Tổ Đội Câu Cá mới (hoạt động mượt cả Online lẫn chế độ Offline/Solo để trải nghiệm & mở Rương Tổ Đội!) */
export function createParty(): ActivePartyState {
  const existing = useOnline.getState().party;
  if (existing) return existing;
  const g = useGame.getState().game;
  const selfMember = buildSelfPartyMember(g, true);
  const now = Date.now();
  const isOnlineLive = Boolean(db && user && ONLINE && useOnline.getState().status === 'in');
  const party: ActivePartyState = {
    id: nextPhase8Id('party'),
    leaderId: selfMember.userId,
    leaderName: selfMember.name,
    members: [selfMember],
    catches: 0,
    rareCatches: 0,
    goalCatches: PARTY_GOAL_CATCHES,
    goalRare: PARTY_GOAL_RARE,
    chestReady: false,
    chestClaimed: false,
    createdAt: now,
    isOfflineSolo: !isOnlineLive,
  };
  useOnline.setState({ party });
  if (lastLocalSnapshot) {
    broadcastPlayerState({ ...lastLocalSnapshot, partyId: party.id }, { force: true });
  }
  useGame.getState().toast('🤝 Đã tạo Tổ Đội Câu Cá (+15% Hiếm · +15% Vàng)!', 'ok');
  return party;
}

/** 🤝 Mời người chơi vào Tổ Đội hiện tại (tự tạo Tổ Đội nếu chưa có) */
export function inviteToParty(targetUserId: string, targetName: string): boolean {
  const meId = user?.id ?? 'local';
  if (!targetUserId || targetUserId === meId) return false;
  const party = useOnline.getState().party ?? createParty();
  if (party.members.length >= PARTY_MAX_MEMBERS) {
    useGame.getState().toast(`Tổ Đội đã đủ ${PARTY_MAX_MEMBERS}/${PARTY_MAX_MEMBERS} thành viên!`, 'err');
    return false;
  }
  if (party.members.some((m) => m.userId === targetUserId)) {
    useGame.getState().toast(`${targetName} đã ở trong Tổ Đội rồi!`, 'ok');
    return true;
  }
  const g = useGame.getState().game;
  const now = Date.now();
  const inv: IncomingPartyInvite & { toId: string } = {
    id: nextPhase8Id('pinv'),
    partyId: party.id,
    fromId: meId,
    fromName: g.profile.name || 'Cần Thủ',
    fromLevel: g.player.level ?? 1,
    fromChibiId: resolveProfileChibiId(g.profile),
    memberCount: party.members.length,
    toId: targetUserId,
    at: now,
    expiresAt: now + 45_000,
  };

  if (db && user && ONLINE && useOnline.getState().status === 'in') {
    sendBroadcastOnChannels('party_invite', inv as unknown as Record<string, unknown>, true);
    useGame.getState().toast(`🤝 Đã gửi lời mời vào Tổ Đội tới ${targetName}!`, 'ok');
    return true;
  }

  // Offline / mô phỏng: thêm đồng đội AI/showcase vào Tổ Đội để người chơi thấy đủ đội hình!
  const peer = useOnline.getState().peers.find((p) => p.userId === targetUserId);
  const simMember: PartyMemberInfo = {
    userId: targetUserId,
    name: targetName || 'Đồng Đội',
    level: peer?.level ?? Math.max(5, (g.player.level ?? 1) + 2),
    chibiId: peer?.appearance.chibiId ?? 'f_lotus',
    map: normalizeOnlineMapId(worldInfo.map || g.player.map),
    rodId: peer?.appearance.rodId || 'rod_gold',
    isLeader: false,
    catches: 0,
  };
  useOnline.setState({
    party: { ...party, members: [...party.members, simMember] },
  });
  useGame.getState().toast(`🤝 ${simMember.name} đã gia nhập Tổ Đội của bạn!`, 'ok');
  return true;
}

/** 🤝 Chấp nhận lời mời vào Tổ Đội */
export function acceptPartyInvite(): boolean {
  const inv = useOnline.getState().incomingPartyInvite;
  if (!inv) return false;
  const g = useGame.getState().game;
  const me = buildSelfPartyMember(g, false);
  const leaderMember: PartyMemberInfo = {
    userId: inv.fromId,
    name: inv.fromName,
    level: inv.fromLevel,
    chibiId: inv.fromChibiId,
    isLeader: true,
    catches: 0,
  };
  const joined: ActivePartyState = {
    id: inv.partyId,
    leaderId: inv.fromId,
    leaderName: inv.fromName,
    members: [leaderMember, me],
    catches: 0,
    rareCatches: 0,
    goalCatches: PARTY_GOAL_CATCHES,
    goalRare: PARTY_GOAL_RARE,
    chestReady: false,
    chestClaimed: false,
    createdAt: Date.now(),
  };
  useOnline.setState({ party: joined, incomingPartyInvite: null });
  sendBroadcastOnChannels(
    'party_reply',
    {
      id: nextPhase8Id('prep'),
      partyId: inv.partyId,
      toId: inv.fromId,
      accepted: true,
      member: me,
    },
    true,
  );
  if (lastLocalSnapshot) {
    broadcastPlayerState({ ...lastLocalSnapshot, partyId: joined.id }, { force: true });
  }
  useGame.getState().toast(`🤝 Đã gia nhập Tổ Đội của ${inv.fromName}!`, 'ok');
  return true;
}

/** 🤝 Từ chối lời mời vào Tổ Đội */
export function declinePartyInvite(): void {
  const inv = useOnline.getState().incomingPartyInvite;
  useOnline.setState({ incomingPartyInvite: null });
  if (!inv) return;
  const g = useGame.getState().game;
  sendBroadcastOnChannels(
    'party_reply',
    {
      id: nextPhase8Id('prep'),
      partyId: inv.partyId,
      toId: inv.fromId,
      accepted: false,
      fromName: g.profile.name || 'Cần Thủ',
    },
    true,
  );
}

/** 🤝 Rời Tổ Đội hiện tại */
export function leaveParty(): void {
  const cur = useOnline.getState().party;
  if (!cur) return;
  const g = useGame.getState().game;
  useOnline.setState({ party: null });
  sendBroadcastOnChannels(
    'party_leave',
    {
      id: nextPhase8Id('pleave'),
      partyId: cur.id,
      userId: user?.id ?? 'local',
      name: g.profile.name || 'Cần Thủ',
    },
    true,
  );
  if (lastLocalSnapshot) {
    broadcastPlayerState({ ...lastLocalSnapshot, partyId: null }, { force: true });
  }
  useGame.getState().toast('Đã rời Tổ Đội Câu Cá', 'ok');
}

/** 🤝 Báo cáo mỗi lần lên cá cho Mục Tiêu Chung Tổ Đội (tự mở Rương Tổ Đội khi đủ 10 cá hoặc 1 SR+) */
export function reportPartyCatch(fishName: string, rarity: string): void {
  const cur = useOnline.getState().party;
  if (!cur) return;
  const meId = user?.id ?? 'local';
  const rare = isRarePartyFish(rarity);
  const nextCatches = cur.catches + 1;
  const nextRare = cur.rareCatches + (rare ? 1 : 0);
  const chestReady = cur.chestReady || nextCatches >= cur.goalCatches || nextRare >= cur.goalRare;
  const nextMembers = cur.members.map((m) => (m.userId === meId ? { ...m, catches: m.catches + 1 } : m));
  const updated: ActivePartyState = {
    ...cur,
    members: nextMembers,
    catches: nextCatches,
    rareCatches: nextRare,
    chestReady,
  };
  useOnline.setState({ party: updated });

  if (!cur.chestReady && chestReady) {
    useGame.getState().toast('🎁 Mục tiêu Tổ Đội đã hoàn thành — bấm mở Rương Tổ Đội ngay!', 'ok');
  }

  sendBroadcastOnChannels(
    'party_catch',
    {
      id: nextPhase8Id('pcatch'),
      partyId: cur.id,
      userId: meId,
      name: useGame.getState().game.profile.name || 'Cần Thủ',
      fishName,
      rarity,
    },
    true,
  );
}

/** 🎁 Mở Rương Tổ Đội khi hoàn thành mục tiêu chung (tự đặt lại vòng mục tiêu mới cho cả đội tiếp tục săn!) */
export function claimCurrentPartyChest(): { ok: boolean; msg: string } {
  const cur = useOnline.getState().party;
  if (!cur) return { ok: false, msg: 'Bạn chưa tham gia Tổ Đội nào!' };
  if (!cur.chestReady) {
    return {
      ok: false,
      msg: `Cần câu đủ ${cur.goalCatches} cá (đang ${cur.catches}/${cur.goalCatches}) hoặc 1 cá SR+ để mở Rương Tổ Đội!`,
    };
  }
  let res = { ok: false, msg: '' };
  useGame.getState().apply((draft) => {
    const r = claimPartyChestReward(draft, cur.members.length);
    res = { ok: r.ok, msg: r.msg };
  });
  if (res.ok) {
    useGame.getState().saveNow();
    useGame.getState().toast(res.msg, 'ok');
    useOnline.setState({
      party: {
        ...cur,
        catches: 0,
        rareCatches: 0,
        chestReady: false,
        chestClaimed: false,
      },
    });
  }
  return res;
}

/** ⚡ Gửi lời mời Thách Đấu 1v1 Trực Tuyến (Live PvP Realtime) tới 1 người chơi đang online */
export function sendPvpDuelInvite(
  targetUserId: string,
  targetName: string,
  stakeGold: number = 500,
  profileSnap?: Partial<DuelOpponentSpec>,
): boolean {
  const meId = user?.id ?? 'local';
  if (!targetUserId || targetUserId === meId) return false;
  const g = useGame.getState().game;
  const now = Date.now();
  const duelId = nextPhase8Id('duel');
  const app = serializeOnlineAppearance(g);
  const stake = Math.max(0, Math.floor(stakeGold || 0));

  pendingOutgoingPvp.set(duelId, { targetId: targetUserId, stakeGold: stake, createdAt: now });

  if (db && user && ONLINE && useOnline.getState().status === 'in') {
    sendBroadcastOnChannels(
      'pvp_duel_invite',
      {
        id: nextPhase8Id('pvpinv'),
        duelId,
        fromId: meId,
        fromName: g.profile.name || 'Cần Thủ',
        fromLevel: g.player.level ?? 1,
        fromChibiId: app.chibiId,
        fromGender: app.gender,
        fromRodId: g.fishingGear?.rod || 'rod_bamboo',
        fromCosmetics: app.cosmetics,
        fromTitle: g.titles?.active ?? null,
        toId: targetUserId,
        stakeGold: stake,
        at: now,
        expiresAt: now + 45_000,
      },
      true,
    );
    useGame.getState().toast(`⚔️ Đã gửi lời mời Thách Đấu 1v1 Trực Tuyến (${stake}🪙) tới ${targetName}!`, 'ok');
    return true;
  }

  // Fallback offline: vẫn cho mở đấu ngay với bản sao đối thủ
  const opp: DuelOpponentSpec = {
    id: targetUserId,
    name: targetName || profileSnap?.name || 'Đối Thủ',
    chibiId: profileSnap?.chibiId ?? 'm_captain',
    gender: profileSnap?.gender ?? 'm',
    level: profileSnap?.level ?? Math.max(10, g.player.level ?? 1),
    rodId: profileSnap?.rodId ?? 'rod_gold',
    cosmetics: profileSnap?.cosmetics,
    power: profileSnap?.power ?? 1.5,
    isNpc: true,
    stakeGold: stake,
    title: profileSnap?.title,
    badge: profileSnap?.badge ?? '⚔️',
  };
  const curMap = normalizeOnlineMapId(worldInfo.map || g.player.map);
  const tx = Math.max(2, Math.round(worldInfo.px > 0 ? worldInfo.px : g.player.x / 16));
  const ty = Math.max(2, Math.round(worldInfo.py > 0 ? worldInfo.py : g.player.y / 16));
  const zone = detectFishingZone(curMap, tx, ty);
  bus.emit('fishing', {
    privatePond: false,
    night: false,
    rain: false,
    zoneId: zone.id,
    duel: opp,
  });
  return true;
}

function launchLivePvpMatch(duelId: string, opponent: DuelOpponentSpec) {
  const g = useGame.getState().game;
  const curMap = normalizeOnlineMapId(activeRoomMap || worldInfo.map || g.player.map);
  const tx = Math.max(2, Math.round(worldInfo.px > 0 ? worldInfo.px : g.player.x / 16));
  const ty = Math.max(2, Math.round(worldInfo.py > 0 ? worldInfo.py : g.player.y / 16));
  const zone = detectFishingZone(curMap, tx, ty);

  useOnline.setState({
    incomingPvpInvite: null,
    activeLiveDuel: {
      duelId,
      opponent,
      startedAt: Date.now(),
      myRounds: [],
      oppRounds: [],
      oppConnected: true,
    },
  });
  bus.emit('fishing', {
    privatePond: false,
    night: false,
    rain: false,
    zoneId: zone.id,
    duel: opponent,
    liveDuelId: duelId,
    onBoat: Boolean(worldInfo.onBoat),
  });
}

/** ⚡ Chấp nhận lời mời Thách Đấu 1v1 Trực Tuyến và vào thẳng Đấu Trường cùng đối thủ */
export function acceptPvpDuelInvite(): boolean {
  const inv = useOnline.getState().incomingPvpInvite;
  if (!inv) return false;
  const g = useGame.getState().game;
  const app = serializeOnlineAppearance(g);
  const opponent = buildDuelOpponentFromProfile(
    {
      userId: inv.fromId,
      name: inv.fromName,
      chibiId: inv.fromChibiId,
      gender: inv.fromGender,
      level: inv.fromLevel,
      rodId: inv.fromRodId,
      cosmetics: inv.fromCosmetics,
      activeTitle: inv.fromTitle,
    },
    inv.stakeGold,
  );
  opponent.isNpc = false;

  sendBroadcastOnChannels(
    'pvp_duel_reply',
    {
      id: nextPhase8Id('pvprep'),
      duelId: inv.duelId,
      toId: inv.fromId,
      accepted: true,
      fromId: user?.id ?? 'local',
      fromName: g.profile.name || 'Cần Thủ',
      fromLevel: g.player.level ?? 1,
      fromChibiId: app.chibiId,
      fromGender: app.gender,
      fromRodId: g.fishingGear?.rod || 'rod_bamboo',
      fromCosmetics: app.cosmetics,
      fromTitle: g.titles?.active ?? null,
      stakeGold: inv.stakeGold,
    },
    true,
  );

  launchLivePvpMatch(inv.duelId, opponent);
  return true;
}

/** ⚡ Từ chối lời mời Thách Đấu 1v1 Trực Tuyến */
export function declinePvpDuelInvite(): void {
  const inv = useOnline.getState().incomingPvpInvite;
  useOnline.setState({ incomingPvpInvite: null });
  if (!inv) return;
  sendBroadcastOnChannels(
    'pvp_duel_reply',
    {
      id: nextPhase8Id('pvprep'),
      duelId: inv.duelId,
      toId: inv.fromId,
      accepted: false,
      fromName: useGame.getState().game.profile.name || 'Cần Thủ',
    },
    true,
  );
}

/** ⚡ Phát điểm 1 lượt câu trực tiếp cho đối thủ trong trận Live PvP 1v1 */
export function broadcastLiveDuelCatch(
  duelId: string,
  round: number,
  fishName: string,
  rarity: string,
  sizeCm: number,
  score: number,
): void {
  const cur = useOnline.getState().activeLiveDuel;
  if (cur && cur.duelId === duelId) {
    const entry: LivePvpRoundEntry = { round, fishName, rarity, sizeCm, score };
    const filtered = cur.myRounds.filter((r) => r.round !== round);
    useOnline.setState({
      activeLiveDuel: { ...cur, myRounds: [...filtered, entry].sort((a, b) => a.round - b.round) },
    });
  }
  const g = useGame.getState().game;
  sendBroadcastOnChannels(
    'live_duel_catch',
    {
      id: nextPhase8Id('dcat'),
      duelId,
      fromUserId: user?.id ?? 'local',
      fromName: g.profile.name || 'Cần Thủ',
      round,
      fishName,
      rarity,
      sizeCm,
      score,
    },
    true,
  );
}

/** Dọn trạng thái trận Live PvP 1v1 khi đóng màn hình câu */
export function clearActiveLiveDuel(): void {
  useOnline.setState({ activeLiveDuel: null });
}

/** 🐉 Phát sát thương vừa gây lên Thủy Quái Đại Dương để toàn phòng cùng thấy HP Boss tụt trực tiếp */
export function broadcastSeaBossHit(bossId: string, damage: number, bossHp: number, bossMaxHp: number): void {
  if (damage <= 0) return;
  const g = useGame.getState().game;
  sendBroadcastOnChannels(
    'sea_boss_hit',
    {
      id: nextPhase8Id('bhit'),
      userId: user?.id ?? 'local',
      fromName: g.profile.name || 'Cần Thủ',
      bossId,
      damage: Math.floor(damage),
      bossHp: Math.max(0, Math.floor(bossHp)),
      bossMaxHp: Math.max(1, Math.floor(bossMaxHp)),
    },
    false,
  );
}

/** 🎆 Phát hiệu ứng Lễ Hội / Phúc Lành Phòng (Pháo Hoa, Đèn Trời, Tiệc Thính) cho mình và toàn phòng Realtime */
export function broadcastRoomBlessing(
  kind: RoomBlessingKind,
  mapId: TownMapId,
  until: number,
  hostName?: string,
): void {
  const g = useGame.getState().game;
  const host = hostName || g.profile.name || 'Cần Thủ';
  const def = ROOM_BLESSING_BY_ID[kind];
  const now = Date.now();

  bus.emit('room_blessing_fx', { kind, hostName: host, mapId, until });
  appendChatMessage(
    {
      kind: 'system',
      userId: user?.id ?? 'local',
      name: host,
      emoji: def?.emoji ?? '🎆',
      text: `vừa khai tiệc ${def?.name ?? 'Lễ Hội'}! Cả phòng nhận ${def?.summary ?? 'buff sự kiện'}!`,
      at: now,
      map: mapId,
      highlight: true,
    },
    false,
  );

  sendBroadcastOnChannels(
    'room_blessing',
    {
      id: nextPhase8Id('bless'),
      userId: user?.id ?? 'local',
      hostName: host,
      kind,
      mapId,
      startedAt: now,
      until,
    },
    false,
  );
}

/** 💌 Phát tín hiệu Bạn Bè (gửi lời mời, đồng ý, tặng quà) xuyên toàn 6 thế giới qua Supabase Realtime */
export function sendFriendSignal(
  targetUserId: string,
  kind: 'request' | 'accepted' | 'gift' | 'removed',
  extra?: { giftKind?: string; note?: string },
): void {
  if (!db || !user || !ONLINE || !targetUserId || targetUserId === user.id) return;
  const g = useGame.getState().game;
  sendBroadcastOnChannels(
    'friend_signal',
    {
      id: nextPhase8Id('fsig'),
      fromId: user.id,
      fromName: g.profile.name || 'Cần Thủ',
      fromChibiId: resolveProfileChibiId(g.profile),
      toId: targetUserId,
      kind,
      giftKind: extra?.giftKind,
      note: extra?.note ? extra.note.slice(0, 80) : undefined,
      at: Date.now(),
    },
    true,
  );
}

/** 💬 Gửi tin nhắn riêng 1-1 (Whisper DM) xuyên toàn 6 thế giới tới 1 bạn bè đang trực tuyến */
export function sendFriendWhisper(
  targetUserId: string,
  _targetName: string,
  rawText: string,
): boolean {
  const clean = rawText.replace(/\s+/g, ' ').trim().slice(0, 140);
  if (!clean || !targetUserId) return false;
  if (!db || !user || !ONLINE || targetUserId === user.id) return false;
  const g = useGame.getState().game;
  sendBroadcastOnChannels(
    'friend_whisper',
    {
      id: nextPhase8Id('wdm'),
      fromId: user.id,
      fromName: g.profile.name || 'Cần Thủ',
      fromChibiId: resolveProfileChibiId(g.profile),
      toId: targetUserId,
      text: clean,
      at: Date.now(),
    },
    true,
  );
  return true;
}

function registerPhase8ChannelListeners(ch: RealtimeChannel, myId: string, isMapRoom: boolean) {
  ch.on('broadcast', { event: 'friend_signal' }, ({ payload }) => {
    const p = payload as
      | {
          id?: string;
          fromId?: string;
          fromName?: string;
          fromChibiId?: string;
          toId?: string;
          kind?: 'request' | 'accepted' | 'gift' | 'removed';
          giftKind?: string;
          at?: number;
        }
      | undefined;
    if (!p || !p.id || !p.fromId || p.fromId === myId || p.toId !== myId || !p.kind) return;
    if (!isValidUuid(p.fromId)) return;
    if (markPhase8Seen(p.id)) return;
    if (!remoteRate.allow('friend_signal', p.fromId, 1_500)) return;
    const safeName = sanitizeRealtimeText(p.fromName, 24) || 'Cần Thủ';
    const now = Date.now();
    if (p.kind === 'request') {
      useGame.getState().toast(`💌 ${safeName} vừa gửi lời mời kết bạn cho bạn!`, 'ok');
      bus.emit('social_signal', { kind: 'friend_request', fromId: p.fromId, fromName: safeName, fromChibiId: p.fromChibiId, at: now });
    } else if (p.kind === 'accepted') {
      useGame.getState().toast(`💚 ${safeName} đã đồng ý kết bạn với bạn!`, 'ok');
      bus.emit('social_signal', { kind: 'friend_accepted', fromId: p.fromId, fromName: safeName, fromChibiId: p.fromChibiId, at: now });
    } else if (p.kind === 'gift') {
      const ico = p.giftKind === 'lucky_gold' ? '🪙' : p.giftKind === 'shell_pearl' ? '🐚' : '🦐';
      useGame.getState().toast(`🎁 ${safeName} vừa gửi tặng bạn một hộp quà ${ico}!`, 'ok');
      bus.emit('social_signal', { kind: 'friend_gift', fromId: p.fromId, fromName: safeName, fromChibiId: p.fromChibiId, giftKind: p.giftKind, at: now });
    } else if (p.kind === 'removed') {
      bus.emit('social_signal', { kind: 'friend_removed', fromId: p.fromId, fromName: safeName, at: now });
    }
  });

  ch.on('broadcast', { event: 'friend_whisper' }, ({ payload }) => {
    const p = payload as
      | { id?: string; fromId?: string; fromName?: string; fromChibiId?: string; toId?: string; text?: string; at?: number }
      | undefined;
    if (!p || !p.id || !p.fromId || p.fromId === myId || p.toId !== myId) return;
    if (!isValidUuid(p.fromId)) return;
    if (markPhase8Seen(p.id)) return;
    if (!remoteRate.allow('friend_whisper', p.fromId, 500)) return;
    const safeName = sanitizeRealtimeText(p.fromName, 24) || 'Bạn Bè';
    const cleanText = sanitizeRealtimeText(p.text, 140);
    if (!cleanText) return;
    const now = Date.now();
    bus.emit('social_signal', {
      kind: 'whisper',
      fromId: p.fromId,
      fromName: safeName,
      fromChibiId: p.fromChibiId,
      text: cleanText,
      at: now,
    });
    useGame.getState().toast(`💬 ${safeName}: ${cleanText.slice(0, 56)}${cleanText.length > 56 ? '…' : ''}`, 'ok');
  });
  ch.on('broadcast', { event: 'party_invite' }, ({ payload }) => {
    const p = payload as (IncomingPartyInvite & { toId?: string }) | undefined;
    if (!p || !p.id || !p.fromId || p.fromId === myId || p.toId !== myId) return;
    if (!isValidUuid(p.fromId)) return;
    if (markPhase8Seen(p.id)) return;
    if (!remoteRate.allow('party_invite', p.fromId, 5_000)) return;
    const now = Date.now();
    const safeName = sanitizeRealtimeText(p.fromName, 24) || 'Cần Thủ';
    useOnline.setState({
      incomingPartyInvite: {
        ...p,
        fromName: safeName,
        fromLevel: Math.round(clampFinite(p.fromLevel, 1, 100, 1)),
        memberCount: Math.round(clampFinite(p.memberCount, 1, PARTY_MAX_MEMBERS, 1)),
        at: now,
        expiresAt: Math.min(clampFinite(p.expiresAt, now, now + 50_000, now + 45_000), now + 50_000),
      },
    });
    useGame.getState().toast(`🤝 ${safeName} mời bạn gia nhập Tổ Đội Câu Cá!`, 'ok');
  });

  ch.on('broadcast', { event: 'party_reply' }, ({ payload }) => {
    const p = payload as
      | { id?: string; partyId?: string; toId?: string; accepted?: boolean; fromName?: string; member?: PartyMemberInfo }
      | undefined;
    if (!p || !p.id || p.toId !== myId) return;
    if (markPhase8Seen(p.id)) return;
    const senderKey = p.member?.userId || p.partyId || 'party_reply';
    if (!remoteRate.allow('party_reply', senderKey, 2_000)) return;
    if (!p.accepted) {
      useGame.getState().toast(`${sanitizeRealtimeText(p.fromName, 24) || 'Bạn'} hiện bận chưa vào Tổ Đội`, 'ok');
      return;
    }
    const cur = useOnline.getState().party;
    if (!cur || cur.id !== p.partyId || !p.member || !p.member.userId) return;
    if (cur.members.some((m) => m.userId === p.member!.userId) || cur.members.length >= PARTY_MAX_MEMBERS) return;
    const safeMember: PartyMemberInfo = {
      ...p.member,
      name: sanitizeRealtimeText(p.member.name, 24) || 'Đồng Đội',
      level: Math.round(clampFinite(p.member.level, 1, 100, 1)),
      isLeader: false,
      catches: 0,
    };
    const nextParty: ActivePartyState = {
      ...cur,
      isOfflineSolo: false,
      members: [...cur.members, safeMember],
    };
    useOnline.setState({ party: nextParty });
    sendBroadcastOnChannels('party_sync', { id: nextPhase8Id('psync'), party: nextParty }, true);
    useGame.getState().toast(`🤝 ${safeMember.name} đã gia nhập Tổ Đội (${nextParty.members.length}/${PARTY_MAX_MEMBERS})!`, 'ok');
  });

  ch.on('broadcast', { event: 'party_sync' }, ({ payload }) => {
    const p = payload as { id?: string; party?: ActivePartyState } | undefined;
    if (!p || !p.id || !p.party || !Array.isArray(p.party.members)) return;
    if (markPhase8Seen(p.id)) return;
    const cur = useOnline.getState().party;
    if (!cur || cur.id !== p.party.id || p.party.leaderId !== cur.leaderId) return;
    if (!p.party.members.some((m) => m.userId === myId)) return;
    const safeMembers = p.party.members.slice(0, PARTY_MAX_MEMBERS).map((m) => ({
      ...m,
      name: sanitizeRealtimeText(m.name, 24) || 'Đồng Đội',
      level: Math.round(clampFinite(m.level, 1, 100, 1)),
      catches: Math.round(clampFinite(m.catches, 0, cur.goalCatches + 5, 0)),
    }));
    const safeCatches = Math.min(Math.round(clampFinite(p.party.catches, cur.catches, cur.catches + 2, cur.catches)), cur.goalCatches);
    const safeRare = Math.min(Math.round(clampFinite(p.party.rareCatches, cur.rareCatches, cur.rareCatches + 1, cur.rareCatches)), cur.goalRare);
    useOnline.setState({
      party: {
        ...cur,
        isOfflineSolo: false,
        members: safeMembers,
        catches: safeCatches,
        rareCatches: safeRare,
        chestReady: cur.chestReady || safeCatches >= cur.goalCatches || safeRare >= cur.goalRare,
      },
    });
  });

  ch.on('broadcast', { event: 'party_catch' }, ({ payload }) => {
    const p = payload as { id?: string; partyId?: string; userId?: string; name?: string; fishName?: string; rarity?: string } | undefined;
    if (!p || !p.id || !p.partyId || !p.userId || p.userId === myId) return;
    if (markPhase8Seen(p.id)) return;
    const cur = useOnline.getState().party;
    if (!cur || cur.id !== p.partyId) return;
    // Chỉ thành viên thực sự trong Tổ Đội mới được cộng tiến độ rương (chống spam giả mạo!)
    if (!cur.members.some((m) => m.userId === p.userId)) return;
    if (!remoteRate.allow('party_catch', p.userId, 3_000)) return;
    const rare = isRarePartyFish(p.rarity || '');
    const nextCatches = cur.catches + 1;
    const nextRare = cur.rareCatches + (rare ? 1 : 0);
    const chestReady = cur.chestReady || nextCatches >= cur.goalCatches || nextRare >= cur.goalRare;
    const members = cur.members.map((m) => (m.userId === p.userId ? { ...m, catches: m.catches + 1 } : m));
    useOnline.setState({
      party: { ...cur, members, catches: nextCatches, rareCatches: nextRare, chestReady },
    });
    if (!cur.chestReady && chestReady) {
      useGame.getState().toast(`🎁 Đồng đội ${sanitizeRealtimeText(p.name, 24) || ''} vừa chốt mục tiêu — mở Rương Tổ Đội ngay!`, 'ok');
    }
  });

  ch.on('broadcast', { event: 'party_leave' }, ({ payload }) => {
    const p = payload as { id?: string; partyId?: string; userId?: string; name?: string } | undefined;
    if (!p || !p.id || !p.partyId || !p.userId || p.userId === myId) return;
    if (markPhase8Seen(p.id)) return;
    const cur = useOnline.getState().party;
    if (!cur || cur.id !== p.partyId || !cur.members.some((m) => m.userId === p.userId)) return;
    const left = cur.members.filter((m) => m.userId !== p.userId);
    if (left.length === 0) {
      useOnline.setState({ party: null });
    } else {
      const leaderStillHere = left.some((m) => m.userId === cur.leaderId);
      const nextLeader = leaderStillHere ? cur.leaderId : left[0].userId;
      useOnline.setState({
        party: {
          ...cur,
          leaderId: nextLeader,
          leaderName: leaderStillHere ? cur.leaderName : left[0].name,
          members: left.map((m) => ({ ...m, isLeader: m.userId === nextLeader })),
        },
      });
    }
    useGame.getState().toast(`${sanitizeRealtimeText(p.name, 24) || 'Đồng đội'} đã rời Tổ Đội`, 'ok');
  });

  ch.on('broadcast', { event: 'pvp_duel_invite' }, ({ payload }) => {
    const p = payload as (IncomingPvpInvite & { toId?: string }) | undefined;
    if (!p || !p.id || !p.fromId || p.fromId === myId || p.toId !== myId) return;
    if (!isValidUuid(p.fromId)) return;
    if (markPhase8Seen(p.id)) return;
    if (!remoteRate.allow('pvp_duel_invite', p.fromId, 5_000)) return;
    const now = Date.now();
    const safeName = sanitizeRealtimeText(p.fromName, 24) || 'Đối Thủ';
    const safeStake = Math.round(clampFinite(p.stakeGold, 0, 50_000, 500));
    useOnline.setState({
      incomingPvpInvite: {
        ...p,
        fromName: safeName,
        fromLevel: Math.round(clampFinite(p.fromLevel, 1, 100, 1)),
        stakeGold: safeStake,
        at: now,
        expiresAt: Math.min(clampFinite(p.expiresAt, now, now + 50_000, now + 45_000), now + 50_000),
      },
    });
    useGame.getState().toast(`⚔️ ${safeName} gửi lời Thách Đấu 1v1 Trực Tuyến (${safeStake}🪙)!`, 'ok');
  });

  ch.on('broadcast', { event: 'pvp_duel_reply' }, ({ payload }) => {
    const p = payload as
      | {
          id?: string;
          duelId?: string;
          toId?: string;
          accepted?: boolean;
          fromId?: string;
          fromName?: string;
          fromLevel?: number;
          fromChibiId?: PlayableChibiId;
          fromGender?: 'm' | 'f';
          fromRodId?: string;
          fromCosmetics?: OnlineCosmeticSlots;
          fromTitle?: string | null;
          stakeGold?: number;
        }
      | undefined;
    if (!p || !p.id || p.toId !== myId || !p.duelId) return;
    if (markPhase8Seen(p.id)) return;
    const pending = pendingOutgoingPvp.get(p.duelId);
    // BẮT BUỘC phải khớp đúng lời mời thách đấu mà mình đã gửi & đúng đối tượng (chống ép mở PvP giả / sửa tiền cược!)
    if (!pending) return;
    if (p.accepted && p.fromId && pending.targetId !== p.fromId) return;
    if (Date.now() - pending.createdAt > 60_000) {
      pendingOutgoingPvp.delete(p.duelId);
      return;
    }
    pendingOutgoingPvp.delete(p.duelId);
    const safeName = sanitizeRealtimeText(p.fromName, 24) || 'Đối Thủ';
    if (!p.accepted) {
      useGame.getState().toast(`${safeName} đã từ chối lời mời Thách Đấu 1v1`, 'ok');
      return;
    }
    const opponent = buildDuelOpponentFromProfile(
      {
        userId: pending.targetId,
        name: safeName,
        chibiId: p.fromChibiId || 'm_angler',
        gender: p.fromGender === 'f' ? 'f' : 'm',
        level: Math.round(clampFinite(p.fromLevel, 1, 100, 1)),
        rodId: p.fromRodId || 'rod_bamboo',
        cosmetics: p.fromCosmetics,
        activeTitle: p.fromTitle,
      },
      pending.stakeGold,
    );
    opponent.isNpc = false;
    useGame.getState().toast(`⚡ ${opponent.name} đã chấp nhận — vào Đấu Trường 1v1 Trực Tuyến!`, 'ok');
    launchLivePvpMatch(p.duelId, opponent);
  });

  ch.on('broadcast', { event: 'live_duel_catch' }, ({ payload }) => {
    const p = payload as
      | {
          id?: string;
          duelId?: string;
          fromUserId?: string;
          fromName?: string;
          round?: number;
          fishName?: string;
          rarity?: string;
          sizeCm?: number;
          score?: number;
        }
      | undefined;
    if (!p || !p.id || !p.duelId || !p.fromUserId || p.fromUserId === myId) return;
    if (markPhase8Seen(p.id)) return;
    const cur = useOnline.getState().activeLiveDuel;
    if (!cur || cur.duelId !== p.duelId || p.fromUserId !== cur.opponent.id) return;
    if (!remoteRate.allow('live_duel_catch', p.fromUserId, 1_500)) return;
    const entry: LivePvpRoundEntry = {
      round: Math.round(clampFinite(p.round, 1, 5, 1)),
      fishName: sanitizeRealtimeText(p.fishName, 36) || 'Cá',
      rarity: typeof p.rarity === 'string' && VALID_RARITIES.has(p.rarity) ? p.rarity : 'common',
      sizeCm: Math.round(clampFinite(p.sizeCm, 0, 2000, 0) * 10) / 10,
      score: Math.round(clampFinite(p.score, 0, 25_000, 0)),
    };
    const filtered = cur.oppRounds.filter((r) => r.round !== entry.round);
    useOnline.setState({
      activeLiveDuel: { ...cur, oppRounds: [...filtered, entry].sort((a, b) => a.round - b.round) },
    });
    bus.emit('live_duel_update', {
      duelId: p.duelId,
      fromUserId: cur.opponent.id,
      fromName: sanitizeRealtimeText(p.fromName, 24) || cur.opponent.name,
      round: entry.round,
      fishName: entry.fishName,
      rarity: entry.rarity,
      sizeCm: entry.sizeCm,
      score: entry.score,
    });
  });

  if (isMapRoom) {
    ch.on('broadcast', { event: 'sea_boss_hit' }, ({ payload }) => {
      const p = payload as
        | { id?: string; userId?: string; fromName?: string; bossId?: string; damage?: number; bossHp?: number; bossMaxHp?: number }
        | undefined;
      if (!p || !p.id || !p.userId || p.userId === myId || !p.bossId || !p.damage) return;
      if (markPhase8Seen(p.id)) return;
      // Chống hack one-shot Boss từ xa: kẹp sát thương tối đa 250 / đòn và tối đa 1 đòn / 2.5s mỗi người
      if (!remoteRate.allow('sea_boss_hit', p.userId, 2_500)) return;
      const safeDamage = Math.round(clampFinite(p.damage, 1, 250, 0));
      if (safeDamage <= 0) return;
      const safeFrom = sanitizeRealtimeText(p.fromName, 24) || 'Đồng đội';
      let resHp = clampFinite(p.bossHp, 0, 100_000, 0);
      let resMax = clampFinite(p.bossMaxHp, 1, 100_000, 1800);
      useGame.getState().apply((draft) => {
        const applied = applyRemoteSeaBossHit(draft, safeDamage, safeFrom);
        if (applied.applied) {
          resHp = applied.bossHp;
          resMax = applied.bossMaxHp;
        }
      });
      bus.emit('remote_boss_hit', {
        bossId: sanitizeRealtimeText(p.bossId, 40),
        fromName: safeFrom,
        damage: safeDamage,
        bossHp: resHp,
        bossMaxHp: resMax,
      });
    });

    ch.on('broadcast', { event: 'room_blessing' }, ({ payload }) => {
      const p = payload as
        | { id?: string; userId?: string; hostName?: string; kind?: RoomBlessingKind; mapId?: TownMapId; startedAt?: number; until?: number }
        | undefined;
      if (!p || !p.id || !p.userId || p.userId === myId || !p.kind || !p.until) return;
      if (markPhase8Seen(p.id)) return;
      const def = ROOM_BLESSING_BY_ID[p.kind];
      if (!def) return;
      // Chống spam tiệc miễn phí / bơm buff vĩnh viễn: giới hạn 30s/lần và thời lượng tối đa 10 phút
      if (!remoteRate.allow('room_blessing', p.userId, 30_000)) return;
      const now = Date.now();
      const safeUntil = Math.min(clampFinite(p.until, now, now + 10 * 60_000, now + 5 * 60_000), now + 10 * 60_000);
      if (safeUntil <= now) return;
      const mId = normalizeOnlineMapId(p.mapId || activeRoomMap);
      const host = sanitizeRealtimeText(p.hostName, 24) || 'Đồng đội';
      useGame.getState().apply((draft) => {
        applyIncomingRoomBlessing(draft, { kind: p.kind!, hostName: host, mapId: mId, startedAt: now, until: safeUntil });
      });
      bus.emit('room_blessing_fx', { kind: p.kind, hostName: host, mapId: mId, until: safeUntil });
      useGame.getState().toast(`${def.emoji} ${host} vừa khai tiệc ${def.name}! (${def.summary})`, 'ok');
      appendChatMessage(
        {
          kind: 'system',
          userId: p.userId,
          name: host,
          emoji: def.emoji,
          text: `vừa khai tiệc ${def.name} (${def.summary})!`,
          at: now,
          map: mId,
          highlight: true,
        },
        false,
      );
    });
  }
}

if (import.meta.env.DEV) {
  (window as unknown as { __online: typeof useOnline }).__online = useOnline;
}
