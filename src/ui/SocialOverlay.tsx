import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { lookOf, type AvatarLook, type HairStyle } from '../art/avatar';
import { isPlayableChibiId, type PlayableChibiId } from '../art/chibiSprites';
import { heroLook } from '../art/heroLook';
import { ROD_ENCHANT_BY_ID } from '../game/config/enchants';
import { formatEventCountdown, formatLongCountdown, getTimedMapStatus, isTimedMap } from '../game/config/events';
import {
  PARTY_MAX_MEMBERS,
  ROOM_BLESSINGS,
  ROOM_BLESSING_BY_ID,
  getPartyBonusSummary,
} from '../game/config/phase8Features';
import { COSMETIC_BY_ID, RARITY_COLOR, ROD_BY_ID, type RodRarity } from '../game/config/shops';
import { BOBBER_BY_ID, REEL_BY_ID } from '../game/config/tackle';
import { TIER_COLOR, TITLE_BY_ID } from '../game/config/titles';
import { buildDuelOpponentFromProfile } from '../game/logic/phase7Events';
import {
  buyRoomBlessing,
  getActiveRoomBlessing,
  triggerRoomBlessing,
} from '../game/logic/phase8Features';
import { resolveProfileChibiId } from '../game/logic/player';
import type { RoomBlessingKind } from '../game/types';
import { fmt } from '../game/utils';
import { ONLINE } from '../services/config';
import {
  acceptPartyInvite,
  acceptPvpDuelInvite,
  broadcastRoomBlessing,
  claimCurrentPartyChest,
  clearUnreadChat,
  createParty,
  declinePartyInvite,
  declinePvpDuelInvite,
  inviteToParty,
  leaveParty,
  pushAllDebounced,
  respondFishingInvite,
  sendFishingInvite,
  sendPlayerInteract,
  sendPvpDuelInvite,
  sendRoomChat,
  useOnline,
  type FishingInvite,
  type OnlinePlayerAppearance,
  type OnlinePlayerBroadcast,
  type RoomChatMessage,
} from '../services/online';
import {
  acceptFriendRequest,
  anglerToAvatarLook,
  removeFriend,
  resolveFriendPresence,
  selectSocialAlertCount,
  sendFriendRequest,
  toggleAnglerLike,
  useSocialStore,
  type FriendStatus,
  type PublicAnglerSummary,
} from '../services/socialApi';
import { useGame } from '../store';
import { bus, worldInfo } from '../world/bus';
import { MAPS, isMapOpen, type TownMapId } from '../world/map';
import { sfx } from '../world/sfx';
import { T } from '../world/textures';
import { AvatarView } from './AvatarView';
import { HeroDoll, type DollView } from './HeroDoll';
import { PlayerInspectModal } from './PlayerInspectModal';

const MAP_META: Record<TownMapId, { icon: string; name: string }> = {
  lake: { icon: '🏞️', name: 'Vịnh Thanh Bình' },
  coral_island: { icon: '🏝️', name: 'Quần Đảo San Hô' },
  lantern_town: { icon: '🏮', name: 'Cổ Trấn Hoa Đăng' },
  aurora_fjord: { icon: '🌌', name: 'Vịnh Cực Quang' },
  sunset_mirage: { icon: '🌅', name: 'Đảo Ảo Ảnh Hoàng Hôn' },
  starfall_abyss: { icon: '🌠', name: 'Đầm Tinh Vân Sao Băng' },
};

const RARITY_ORDER: readonly RodRarity[] = ['N', 'R', 'SR', 'SSR', 'UR', 'MYTHIC'];

function IconChatSvg({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      <path d="M8 9h8M8 13h5" />
    </svg>
  );
}

function IconUsersSvg({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function normalizeMap(raw?: string | null): TownMapId {
  if (raw === 'coral_island') return 'coral_island';
  if (raw === 'lantern_town') return 'lantern_town';
  if (raw === 'aurora_fjord') return 'aurora_fjord';
  if (raw === 'sunset_mirage') return 'sunset_mirage';
  if (raw === 'starfall_abyss') return 'starfall_abyss';
  return 'lake';
}

const appearanceLookCache = new Map<string, AvatarLook>();

function lookFromAppearance(app: OnlinePlayerAppearance): AvatarLook {
  const key = JSON.stringify(app);
  const cached = appearanceLookCache.get(key);
  if (cached) return cached;
  const built = lookOf({
    chibiId: isPlayableChibiId(app.chibiId) ? app.chibiId : 'm_angler',
    gender: app.gender === 'f' ? 'f' : 'm',
    skin: app.skin ?? 1,
    hair: app.hair ?? 0,
    hairStyle: (app.hairStyle || 'short') as HairStyle,
    eyes: app.eyes ?? 0,
    eyeStyle: app.eyeStyle || 'sparkle',
    cloth: app.cloth ?? 0,
    armor: null,
    cosmetics: {
      hat: app.cosmetics?.hat ?? null,
      top: app.cosmetics?.top ?? null,
      bottom: app.cosmetics?.bottom ?? null,
      shoes: app.cosmetics?.shoes ?? null,
      neck: app.cosmetics?.neck ?? null,
      ear: app.cosmetics?.ear ?? null,
      face: app.cosmetics?.face ?? null,
      back: app.cosmetics?.back ?? null,
      wings: app.cosmetics?.wings ?? null,
      pet: app.cosmetics?.pet ?? null,
    },
  });
  if (appearanceLookCache.size > 64) {
    const firstKey = appearanceLookCache.keys().next().value;
    if (firstKey !== undefined) appearanceLookCache.delete(firstKey);
  }
  appearanceLookCache.set(key, built);
  return built;
}

function fmtClockShort(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function bestAuraFromAppearance(app: OnlinePlayerAppearance): string | null {
  let bestIdx = -1;
  let best: RodRarity | null = null;
  const slots = app.cosmetics ? Object.values(app.cosmetics) : [];
  for (const id of slots) {
    const def = id ? COSMETIC_BY_ID[id] : null;
    if (!def) continue;
    const idx = RARITY_ORDER.indexOf(def.rarity);
    if (idx > bestIdx) {
      bestIdx = idx;
      best = def.rarity;
    }
  }
  return best && bestIdx >= 2 ? best : null;
}

/** Hệ thống Giao Lưu Trực Tuyến: Chat Phòng (Enter), Danh Sách Cần Thủ Online (U), Thẻ Hồ Sơ Người Chơi & Thông Báo Cá Khủng */
export function SocialOverlay() {
  const peers = useOnline((s) => s.peers);
  const worldPlayers = useOnline((s) => s.worldPlayers);
  const roomStatus = useOnline((s) => s.roomStatus);
  const chatMessages = useOnline((s) => s.chatMessages);
  const unreadChat = useOnline((s) => s.unreadChat);
  const pendingInvites = useOnline((s) => s.pendingInvites);
  const lastCatchAlert = useOnline((s) => s.lastCatchAlert);
  const party = useOnline((s) => s.party);
  const incomingPartyInvite = useOnline((s) => s.incomingPartyInvite);
  const incomingPvpInvite = useOnline((s) => s.incomingPvpInvite);

  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [rosterOpen, setRosterOpen] = useState(false);
  const [rosterTab, setRosterTab] = useState<'room' | 'world' | 'friends'>('room');
  const [partyPopOpen, setPartyPopOpen] = useState(false);
  const [festivalPopOpen, setFestivalPopOpen] = useState(false);
  const [inspectId, setInspectId] = useState<string | null>(null);
  const [fullInspectTarget, setFullInspectTarget] = useState<{
    userId: string;
    hint?: Partial<PublicAnglerSummary>;
  } | null>(null);
  const [inspectDir, setInspectDir] = useState<DollView>('down');
  const [busyFriendId, setBusyFriendId] = useState<string | null>(null);
  const [catchBanner, setCatchBanner] = useState<{ text: string; at: number; rarity?: string } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [compactScreen, setCompactScreen] = useState(
    () => typeof window !== 'undefined' && (window.innerWidth <= 680 || window.innerHeight <= 500),
  );

  const storeFriends = useSocialStore((s) => s.friends);
  const storeIncoming = useSocialStore((s) => s.incoming);
  const storeOutgoing = useSocialStore((s) => s.outgoing);
  const socialAlertCount = useSocialStore(selectSocialAlertCount);

  const friendStatusMap = useMemo(() => {
    const next: Record<string, FriendStatus> = {};
    for (const f of storeFriends) next[f.userId] = 'accepted';
    for (const f of storeIncoming) next[f.userId] = 'pending_received';
    for (const f of storeOutgoing) next[f.userId] = 'pending_sent';
    return next;
  }, [storeFriends, storeIncoming, storeOutgoing]);

  const onlineFriendsList = useMemo(
    () =>
      storeFriends
        .map((f) => ({ friend: f, presence: resolveFriendPresence(f.userId, peers, worldPlayers) }))
        .sort((a, b) => Number(b.presence.online) - Number(a.presence.online) || Number(b.friend.isPinned) - Number(a.friend.isPinned)),
    [storeFriends, peers, worldPlayers],
  );
  const onlineFriendsCount = useMemo(
    () => onlineFriendsList.filter((x) => x.presence.online).length,
    [onlineFriendsList],
  );

  useEffect(() => {
    const onResize = () => setCompactScreen(window.innerWidth <= 680 || window.innerHeight <= 500);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('chat-open', chatOpen);
    return () => {
      document.body.classList.remove('chat-open');
    };
  }, [chatOpen]);

  const wasSocialModalRef = useRef(false);
  useEffect(() => {
    const modalOpen = Boolean(rosterOpen || inspectId || fullInspectTarget);
    if (modalOpen) {
      wasSocialModalRef.current = true;
      bus.emit('pause', true);
      void useSocialStore.getState().refreshAll({ silent: true });
    } else if (wasSocialModalRef.current) {
      wasSocialModalRef.current = false;
      const otherUiOpen = Boolean(
        document.querySelector('.panel-backdrop, .dialog-backdrop, .fish-hud, .chest-backdrop, .pim-backdrop'),
      );
      if (!otherUiOpen) {
        bus.emit('pause', false);
      }
    }
  }, [rosterOpen, inspectId, fullInspectTarget]);

  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const catchTimerRef = useRef<number>();
  const lastAlertAtRef = useRef<number>(0);
  const lastInviteIdRef = useRef<string>('');

  // Phát âm báo dễ chịu khi nhận được lời mời rủ đi câu mới từ bạn bè
  useEffect(() => {
    const latest = pendingInvites[pendingInvites.length - 1];
    if (!latest || latest.id === lastInviteIdRef.current) return;
    lastInviteIdRef.current = latest.id;
    sfx.open();
  }, [pendingInvites]);

  // Hiện dải ăn mừng cá khủng toàn phòng trong 4.8s
  useEffect(() => {
    if (!lastCatchAlert || lastCatchAlert.at === lastAlertAtRef.current) return;
    if (Date.now() - lastCatchAlert.at > 8000) return;
    lastAlertAtRef.current = lastCatchAlert.at;
    setCatchBanner({ text: lastCatchAlert.text, at: lastCatchAlert.at, rarity: lastCatchAlert.rarity });
    clearTimeout(catchTimerRef.current);
    catchTimerRef.current = window.setTimeout(() => setCatchBanner(null), 4800);
    return () => clearTimeout(catchTimerRef.current);
  }, [lastCatchAlert]);

  // Lắng nghe sự kiện mở thẻ người chơi, mở chat, mở danh sách online từ WorldScene & HUD
  useEffect(() => {
    const offInspect = bus.on('inspect_player', (uid) => {
      setInspectDir('down');
      setInspectId(uid);
      if (uid) setRosterOpen(false);
    });
    const offChat = bus.on('open_chat', (opts) => {
      setRosterOpen(false);
      setInspectId(null);
      setChatOpen(true);
      clearUnreadChat();
      if (opts?.prefill) setChatInput(opts.prefill);
      if (opts?.focus !== false) {
        window.setTimeout(() => inputRef.current?.focus(), 30);
      }
    });
    const offRoster = bus.on('open_online_list', (val) => {
      setInspectId(null);
      setRosterOpen((prev) => (typeof val === 'boolean' ? val : !prev));
    });
    const offPanel = bus.on('panel', () => {
      setRosterOpen(false);
      setPartyPopOpen(false);
      setFestivalPopOpen(false);
      setInspectId(null);
      setFullInspectTarget(null);
    });
    const offFriendsTab = bus.on('friends_tab', () => {
      setRosterOpen(false);
      setPartyPopOpen(false);
      setFestivalPopOpen(false);
      setInspectId(null);
      setFullInspectTarget(null);
      setChatOpen(false);
    });
    const offPhoto = bus.on('photomode', (ev) => {
      if (ev.active) {
        setRosterOpen(false);
        setPartyPopOpen(false);
        setFestivalPopOpen(false);
        setInspectId(null);
        setFullInspectTarget(null);
        setChatOpen(false);
      }
    });
    return () => {
      offInspect();
      offChat();
      offRoster();
      offPanel();
      offFriendsTab();
      offPhoto();
    };
  }, []);

  // Cuộn mượt xuống tin nhắn mới nhất khi khung chat mở
  useEffect(() => {
    if (chatOpen && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
      clearUnreadChat();
    }
  }, [chatOpen, chatMessages.length]);

  // Phím tắt toàn cục: Enter mở/focus Chat Phòng, U bật/tắt Danh Sách Cần Thủ Online, Esc đóng
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = Boolean(
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable),
      );

      if (e.key === 'Escape') {
        if (document.querySelector('.pim-backdrop')) return;
        if (partyPopOpen || festivalPopOpen) {
          e.stopPropagation();
          setPartyPopOpen(false);
          setFestivalPopOpen(false);
          return;
        }
        if (inspectId) {
          e.stopPropagation();
          setInspectId(null);
          return;
        }
        if (rosterOpen) {
          e.stopPropagation();
          setRosterOpen(false);
          return;
        }
        if (chatOpen) {
          e.stopPropagation();
          inputRef.current?.blur();
          setChatOpen(false);
          bus.emit('typing', false);
          return;
        }
      }

      if (isInput || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.body.classList.contains('photo-mode-active')) return;
      if (document.querySelector('.panel-backdrop, .backdrop, .dialog-backdrop, .fish-hud, .pim-backdrop')) return;

      if (e.code === 'Enter') {
        e.preventDefault();
        setChatOpen(true);
        clearUnreadChat();
        window.setTimeout(() => inputRef.current?.focus(), 20);
        return;
      }

      if (e.code === 'KeyU') {
        e.preventDefault();
        sfx.open();
        setRosterOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chatOpen, rosterOpen, inspectId, partyPopOpen, festivalPopOpen]);

  // Đảm bảo mở khóa điều khiển bàn phím khi unmount
  useEffect(() => {
    return () => bus.emit('typing', false);
  }, []);

  const inspectedPeer: OnlinePlayerBroadcast | null = useMemo(
    () => (inspectId ? peers.find((p) => p.userId === inspectId) ?? null : null),
    [inspectId, peers],
  );

  // Tự đóng thẻ xem nếu người chơi đó vừa rời bản đồ
  useEffect(() => {
    if (inspectId && !inspectedPeer) {
      setInspectId(null);
    }
  }, [inspectId, inspectedPeer]);

  const handleSubmitChat = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) {
      inputRef.current?.blur();
      setChatOpen(false);
      bus.emit('typing', false);
      return;
    }
    sendRoomChat(trimmed);
    setChatInput('');
    inputRef.current?.blur();
    bus.emit('typing', false);
  };

  const quickSendEmoji = (emoji: string, text: string) => {
    sfx.click();
    sendRoomChat(text, emoji);
  };

  const teleportNearPeer = (peer: OnlinePlayerBroadcast) => {
    const targetMap = normalizeMap(peer.map);
    if (!isMapOpen(targetMap)) return;
    const gNow = useGame.getState().game;
    if (isTimedMap(targetMap)) {
      const st = getTimedMapStatus(targetMap, Date.now(), gNow.mapPasses);
      if (!st.open) {
        useGame
          .getState()
          .toast(
            `🔒 ${MAP_META[targetMap].name} đang đóng (mở sau ${formatLongCountdown(st.nextOpenMs)}). Dùng Vé Mở Cổng 15p để sang gặp bạn ấy nhé!`,
            'err',
          );
        setRosterOpen(false);
        setInspectId(null);
        bus.emit('panel', 'map');
        return;
      }
    }
    const tx = Math.max(2, Math.round(peer.x / T));
    const ty = Math.max(2, Math.round(peer.y / T));
    sfx.open();
    setRosterOpen(false);
    setInspectId(null);
    bus.emit('teleport', { map: targetMap, x: tx, y: ty });
    useGame.getState().toast(`🧭 Đã tới cạnh ${peer.name}!`, 'ok');
  };

  const teleportToWorld = (rawMap: string, whoName: string, tx?: number, ty?: number, userId?: string) => {
    const targetMap = normalizeMap(rawMap);
    if (!isMapOpen(targetMap)) return;
    const peerOnThisMap = userId
      ? peers.find((p) => p.userId === userId)
      : peers.find((p) => p.map === targetMap && p.name === whoName);
    if (peerOnThisMap) {
      teleportNearPeer(peerOnThisMap);
      return;
    }
    const gNow = useGame.getState().game;
    if (isTimedMap(targetMap)) {
      const st = getTimedMapStatus(targetMap, Date.now(), gNow.mapPasses);
      if (!st.open) {
        useGame
          .getState()
          .toast(
            `🔒 ${MAP_META[targetMap].name} đang đóng · Cần Vé Mở Cổng 15p để sang gặp ${whoName}!`,
            'err',
          );
        setRosterOpen(false);
        bus.emit('panel', 'events');
        return;
      }
    }
    const info = MAPS[targetMap];
    const destX = typeof tx === 'number' && tx >= 2 ? tx : info.spawn[0];
    const destY = typeof ty === 'number' && ty >= 2 ? ty : info.spawn[1];
    sfx.open();
    setRosterOpen(false);
    bus.emit('teleport', { map: targetMap, x: destX, y: destY });
    useGame.getState().toast(`⛵ Đang sang ${MAP_META[targetMap].name} gặp ${whoName}!`, 'ok');
  };

  const handleAcceptInvite = (inv: FishingInvite) => {
    const targetMap = normalizeMap(inv.map);
    if (!isMapOpen(targetMap)) return;
    const gNow = useGame.getState().game;
    if (isTimedMap(targetMap)) {
      const st = getTimedMapStatus(targetMap, Date.now(), gNow.mapPasses);
      if (!st.open) {
        useGame
          .getState()
          .toast(
            `🔒 ${MAP_META[targetMap].name} đang đóng (mở sau ${formatLongCountdown(st.nextOpenMs)}). Hãy dùng Vé Mở Cổng 15p để đi câu cùng ${inv.fromName}!`,
            'err',
          );
        respondFishingInvite(inv, false);
        bus.emit('panel', 'map');
        return;
      }
    }
    respondFishingInvite(inv, true);
    sfx.levelUp();
    setRosterOpen(false);
    setInspectId(null);
    bus.emit('teleport', { map: targetMap, x: inv.tx, y: inv.ty });
    useGame.getState().toast(`🎣 Đang tới câu cá cùng ${inv.fromName} tại ${MAP_META[targetMap].name}!`, 'ok');
  };

  const handleCopyInvite = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedInvite(true);
      sfx.open();
      useGame.getState().toast('🔗 Đã chép link game! Gửi cho bạn bè để vào câu cá cùng nhau nhé!', 'ok');
      window.setTimeout(() => setCopiedInvite(false), 2400);
    } catch {
      useGame.getState().toast('📋 Hãy sao chép đường dẫn trên trình duyệt để rủ bạn bè vào chơi cùng!');
    }
  };

  const handleFriendQuickAction = async (
    targetId: string,
    hint: Partial<PublicAnglerSummary>,
  ) => {
    if (busyFriendId) return;
    const cur = friendStatusMap[targetId] ?? 'none';
    if (cur === 'accepted') return;
    setBusyFriendId(targetId);
    sfx.click();
    try {
      const res =
        cur === 'pending_received'
          ? await acceptFriendRequest(targetId)
          : cur === 'pending_sent'
            ? await removeFriend(targetId)
            : await sendFriendRequest(targetId, hint);
      if (res.ok) {
        useGame.getState().toast(res.message, 'ok');
      } else {
        useGame.getState().toast(res.message, 'err');
      }
    } finally {
      setBusyFriendId(null);
    }
  };

  const handleFriendAction = async (peer: OnlinePlayerBroadcast) => {
    await handleFriendQuickAction(peer.userId, {
      userId: peer.userId,
      name: peer.name,
      gender: peer.appearance.gender,
      chibiId: isPlayableChibiId(peer.appearance.chibiId) ? peer.appearance.chibiId : 'm_angler',
      level: peer.level,
      activeTitle: peer.titleId ?? null,
    });
  };

  const recentIdleMsgs = chatMessages.slice(-4);
  const curMap = normalizeMap(worldInfo.map);
  const gSelf = useGame((s) => s.game);
  const nowTick = useGame((s) => s.now);
  const applyGame = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);
  const selfLook = useMemo(() => heroLook(gSelf), [gSelf.profile, gSelf.cosmetics]);
  const selfChibiId = resolveProfileChibiId(gSelf.profile);
  const selfTitle = gSelf.titles.active ? TITLE_BY_ID[gSelf.titles.active] : null;
  const totalOnline = ONLINE ? Math.max(worldPlayers.length, peers.length) + 1 : 1;
  const activeBlessing = getActiveRoomBlessing(gSelf, nowTick);
  const activeBlessingDef = activeBlessing ? ROOM_BLESSING_BY_ID[activeBlessing.kind] : null;
  const blessingBag = gSelf.partyBlessings ?? {};
  const totalBlessingItems =
    (blessingBag.fireworks ?? 0) + (blessingBag.sky_lantern ?? 0) + (blessingBag.golden_feast ?? 0);
  const partyBonus = getPartyBonusSummary(party?.members.length ?? 0);

  const handleLaunchBlessing = (kind: RoomBlessingKind) => {
    const res = applyGame((st) => triggerRoomBlessing(st, kind, curMap, st.profile.name, Date.now()));
    if (!res) return;
    if (!res.ok || !res.blessing) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    useGame.getState().saveNow();
    pushAllDebounced();
    broadcastRoomBlessing(res.blessing.kind, curMap, res.blessing.until, res.blessing.hostName);
    setFestivalPopOpen(false);
  };

  const handleBuyBlessing = (kind: RoomBlessingKind) => {
    const res = applyGame((st) => buyRoomBlessing(st, kind));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.coin();
    toast(res.msg);
    useGame.getState().saveNow();
    pushAllDebounced();
  };

  const handleClaimPartyChest = () => {
    const res = claimCurrentPartyChest();
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    pushAllDebounced();
  };

  const renderChatLine = (m: RoomChatMessage, compact = false) => {
    const canInspect = peers.some((p) => p.userId === m.userId);
    return (
      <div
        key={m.id}
        className={`soc-msg kind-${m.kind} ${m.highlight ? 'is-hi' : ''} ${compact ? 'is-compact' : ''}`}
      >
        {!compact && <span className="soc-msg-time">{fmtClockShort(m.at)}</span>}
        {m.emoji && (
          <span className="soc-msg-ico" aria-hidden="true">
            {m.emoji}
          </span>
        )}
        {m.kind === 'catch' ? (
          <span className="soc-msg-txt">{m.text}</span>
        ) : (
          <>
            <button
              type="button"
              className={`soc-msg-name ${canInspect ? 'clickable' : ''}`}
              disabled={!canInspect}
              onClick={() => {
                if (canInspect) {
                  sfx.click();
                  setInspectId(m.userId);
                }
              }}
            >
              {m.name}
            </button>
            <span className="soc-msg-txt">
              {m.kind === 'system' || m.kind === 'interact' ? ` ${m.text}` : `: ${m.text}`}
            </span>
          </>
        )}
      </div>
    );
  };

  return (
    <>
      <style>{SOCIAL_OVERLAY_CSS}</style>

      {/* ==================== 1. DẢI ĂN MỪNG CÁ KHỦNG TOÀN PHÒNG ==================== */}
      {catchBanner && (
        <div
          key={catchBanner.at}
          className={`soc-catch-banner r-${catchBanner.rarity || 'legendary'}`}
          role="status"
          aria-live="polite"
        >
          <span className="soc-cb-spark" aria-hidden="true">
            ✨
          </span>
          <b>{catchBanner.text}</b>
        </div>
      )}

      {/* ==================== 1B. THẺ LỜI MỜI RỦ CÂU / LIVE 1v1 / TỔ ĐỘI ==================== */}
      {(pendingInvites.length > 0 || incomingPvpInvite || incomingPartyInvite) && (
        <div className="soc-invite-stack" role="region" aria-label="Thông báo lời mời trực tuyến">
          {incomingPvpInvite && (
            <div className="soc-invite-card is-pvp">
              <div className="soc-inv-av">
                <AvatarView
                  chibiId={isPlayableChibiId(incomingPvpInvite.fromChibiId) ? incomingPvpInvite.fromChibiId : 'm_angler'}
                  scale={2.0}
                  head
                />
              </div>
              <div className="soc-inv-body">
                <div className="soc-inv-head">
                  <b>⚔️ {incomingPvpInvite.fromName}</b>
                  <span className="soc-lv">Lv.{incomingPvpInvite.fromLevel}</span>
                  <span className="soc-inv-loc is-pvp">
                    {incomingPvpInvite.stakeGold > 0 ? `🪙 Cược ${fmt(incomingPvpInvite.stakeGold)}` : '🆓 Giao hữu'}
                  </span>
                </div>
                <p>Mời bạn đấu 1v1 Trực Tuyến 3 lượt ngay lúc này!</p>
              </div>
              <div className="soc-inv-acts">
                <button
                  type="button"
                  className="soc-inv-yes is-pvp"
                  onClick={() => {
                    sfx.levelUp();
                    acceptPvpDuelInvite();
                  }}
                >
                  ⚡ Chấp Nhận
                </button>
                <button
                  type="button"
                  className="soc-inv-no"
                  onClick={() => {
                    sfx.click();
                    declinePvpDuelInvite();
                  }}
                  aria-label="Từ chối thách đấu"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {incomingPartyInvite && (
            <div className="soc-invite-card is-party">
              <div className="soc-inv-av">
                <AvatarView
                  chibiId={isPlayableChibiId(incomingPartyInvite.fromChibiId) ? incomingPartyInvite.fromChibiId : 'm_angler'}
                  scale={2.0}
                  head
                />
              </div>
              <div className="soc-inv-body">
                <div className="soc-inv-head">
                  <b>🤝 {incomingPartyInvite.fromName}</b>
                  <span className="soc-lv">Lv.{incomingPartyInvite.fromLevel}</span>
                  <span className="soc-inv-loc is-party">
                    Đội {incomingPartyInvite.memberCount}/{PARTY_MAX_MEMBERS}
                  </span>
                </div>
                <p>Mời bạn vào Tổ Đội Câu Cá (+15% Hiếm · +15% Vàng · Rương Đội)!</p>
              </div>
              <div className="soc-inv-acts">
                <button
                  type="button"
                  className="soc-inv-yes is-party"
                  onClick={() => {
                    sfx.levelUp();
                    acceptPartyInvite();
                  }}
                >
                  🤝 Tham Gia
                </button>
                <button
                  type="button"
                  className="soc-inv-no"
                  onClick={() => {
                    sfx.click();
                    declinePartyInvite();
                  }}
                  aria-label="Bỏ qua lời mời tổ đội"
                >
                  ✕
                </button>
              </div>
            </div>
          )}

          {pendingInvites.slice(-2).map((inv) => {
            const mInfo = MAP_META[normalizeMap(inv.map)];
            const invPeer = peers.find((p) => p.userId === inv.fromId);
            return (
              <div key={inv.id} className="soc-invite-card">
                <div className="soc-inv-av">
                  <AvatarView
                    chibiId={isPlayableChibiId(inv.fromChibiId) ? inv.fromChibiId : 'm_angler'}
                    look={invPeer ? lookFromAppearance(invPeer.appearance) : undefined}
                    scale={2.0}
                    head
                  />
                </div>
                <div className="soc-inv-body">
                  <div className="soc-inv-head">
                    <b>🎣 {inv.fromName}</b>
                    <span className="soc-lv">Lv.{inv.fromLevel}</span>
                    <span className="soc-inv-loc">
                      {mInfo.icon} {mInfo.name} · V{inv.zoneId}
                    </span>
                  </div>
                  <p>{inv.note || 'Rủ bạn tới câu cá cùng (+8% buff bạn bè)!'}</p>
                </div>
                <div className="soc-inv-acts">
                  <button
                    type="button"
                    className="soc-inv-yes"
                    onClick={() => handleAcceptInvite(inv)}
                  >
                    ⛵ Đi Ngay
                  </button>
                  <button
                    type="button"
                    className="soc-inv-no"
                    onClick={() => {
                      sfx.click();
                      respondFishingInvite(inv, false);
                    }}
                    aria-label="Từ chối lời mời"
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== 2. KHUNG CHAT PHÒNG GÓC DƯỚI-TRÁI ==================== */}
      <div className={`soc-chat-wrap ${chatOpen ? 'is-open' : 'is-idle'}`}>
        {!chatOpen ? (
          <>
            {recentIdleMsgs.length > 0 && (
              <div className="soc-idle-feed" aria-live="polite">
                {recentIdleMsgs.map((m) => renderChatLine(m, true))}
              </div>
            )}
            {partyPopOpen && (
              <div className="soc-p8-pop" role="dialog" aria-label="Tổ Đội Câu Cá">
                <div className="soc-p8-pop-head">
                  <b>🤝 Tổ Đội Câu Cá</b>
                  <button type="button" onClick={() => setPartyPopOpen(false)} aria-label="Đóng">
                    ✕
                  </button>
                </div>
                {!party ? (
                  <div className="soc-p8-party-empty">
                    <p>Tạo Tổ Đội (2–4 người) nhận <b>+15% Hiếm · +15% Vàng</b> &amp; săn <b>Rương Tổ Đội</b>!</p>
                    <button
                      type="button"
                      className="soc-p8-btn is-em"
                      onClick={() => {
                        sfx.levelUp();
                        createParty();
                      }}
                    >
                      🤝 Tạo Tổ Đội Ngay
                    </button>
                  </div>
                ) : (
                  <div className="soc-p8-party-body">
                    <div className="soc-p8-party-meta">
                      <span className="soc-p8-buff">{partyBonus.label}</span>
                      <span className="soc-p8-cnt">
                        {party.members.length}/{PARTY_MAX_MEMBERS} người
                      </span>
                    </div>

                    <div className="soc-p8-members">
                      {party.members.map((m) => (
                        <span key={m.userId} className="soc-p8-mem">
                          {m.isLeader ? '👑' : '🎣'} {m.name} <em>🐟{m.catches}</em>
                        </span>
                      ))}
                    </div>

                    <div className="soc-p8-goal">
                      <div className="soc-p8-goal-top">
                        <span>🎯 Mục tiêu Rương Tổ Đội</span>
                        <b>
                          {party.catches}/{party.goalCatches} cá · {party.rareCatches}/{party.goalRare} SR+
                        </b>
                      </div>
                      <div className="soc-p8-bar">
                        <div
                          className="soc-p8-fill"
                          style={{
                            width: `${Math.min(
                              100,
                              party.chestReady ? 100 : Math.round((party.catches / Math.max(1, party.goalCatches)) * 100),
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="soc-p8-acts">
                      {party.chestReady ? (
                        <button type="button" className="soc-p8-btn is-gold" onClick={handleClaimPartyChest}>
                          🎁 Nhận Rương Tổ Đội!
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="soc-p8-btn is-sky"
                          onClick={() => {
                            sfx.open();
                            setPartyPopOpen(false);
                            setRosterOpen(true);
                          }}
                        >
                          👥 Mời Đồng Đội
                        </button>
                      )}
                      <button
                        type="button"
                        className="soc-p8-btn is-ghost"
                        onClick={() => {
                          sfx.click();
                          leaveParty();
                        }}
                      >
                        Rời
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {festivalPopOpen && (
              <div className="soc-p8-pop is-fest" role="dialog" aria-label="Khai Tiệc Phòng">
                <div className="soc-p8-pop-head">
                  <b>🎆 Lễ Hội &amp; Phúc Lành Phòng</b>
                  <button type="button" onClick={() => setFestivalPopOpen(false)} aria-label="Đóng">
                    ✕
                  </button>
                </div>
                {activeBlessing && activeBlessingDef && (
                  <div className="soc-p8-live-bless">
                    <span>
                      {activeBlessingDef.emoji} <b>{activeBlessingDef.shortName}</b> ({activeBlessing.hostName})
                    </span>
                    <em>⏱️ {formatEventCountdown(activeBlessing.until - nowTick)}</em>
                  </div>
                )}
                <div className="soc-p8-bless-list">
                  {ROOM_BLESSINGS.map((b) => {
                    const count = Math.max(0, Math.floor(Number(blessingBag[b.kind]) || 0));
                    return (
                      <div key={b.kind} className="soc-p8-bless-row">
                        <div className="soc-p8-br-info">
                          <b>
                            {b.emoji} {b.shortName} <em>×{count}</em>
                          </b>
                          <small>{b.summary}</small>
                        </div>
                        {count > 0 ? (
                          <button
                            type="button"
                            className="soc-p8-btn is-gold is-xs"
                            onClick={() => handleLaunchBlessing(b.kind)}
                          >
                            🚀 Bắn!
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="soc-p8-btn is-ghost is-xs"
                            onClick={() => handleBuyBlessing(b.kind)}
                          >
                            🪙 {fmt(b.priceGold)}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="soc-idle-bar">
              <button
                type="button"
                className="soc-chat-pill"
                onClick={() => {
                  sfx.click();
                  setPartyPopOpen(false);
                  setFestivalPopOpen(false);
                  setChatOpen(true);
                  clearUnreadChat();
                  window.setTimeout(() => inputRef.current?.focus(), 20);
                }}
                title="Mở khung Chat Phòng trực tiếp (Enter)"
              >
                <span className="soc-chat-pill-ico" aria-hidden="true">
                  <IconChatSvg size={14} />
                </span>
                <span className="soc-chat-pill-txt">Chat phòng…</span>
                <kbd className="soc-chat-kbd">Enter</kbd>
                {unreadChat > 0 && <em className="soc-unread">{unreadChat}</em>}
              </button>
              <button
                type="button"
                className="soc-roster-mini"
                onClick={() => {
                  sfx.open();
                  setPartyPopOpen(false);
                  setFestivalPopOpen(false);
                  setRosterOpen(true);
                }}
                title="Xem Cần Thủ Online (U)"
              >
                <i className={`soc-dot ${roomStatus === 'connected' ? 'on' : roomStatus === 'connecting' ? 'wait' : 'off'}`} />
                <span>{peers.length + 1}</span>
              </button>
              <button
                type="button"
                className={`soc-p8-mini-btn is-friends-btn ${socialAlertCount > 0 ? 'is-ready' : ''}`}
                onClick={() => {
                  sfx.open();
                  setPartyPopOpen(false);
                  setFestivalPopOpen(false);
                  bus.emit('panel', 'friends');
                }}
                title={
                  socialAlertCount > 0
                    ? `Hội Bạn Bè (H) — ${socialAlertCount} thông báo mới (Lời mời / Quà / Tin nhắn)`
                    : `Hội Bạn Bè (H) · ${onlineFriendsCount}/${storeFriends.length} bạn online`
                }
              >
                <span>💚</span>
                {socialAlertCount > 0 ? (
                  <em className="soc-unread">{socialAlertCount > 9 ? '9+' : socialAlertCount}</em>
                ) : (
                  <b>{storeFriends.length}</b>
                )}
              </button>
              <button
                type="button"
                className={`soc-p8-mini-btn ${party ? 'is-on' : ''} ${party?.chestReady ? 'is-ready' : ''}`}
                onClick={() => {
                  sfx.click();
                  setFestivalPopOpen(false);
                  setPartyPopOpen((v) => !v);
                }}
                title={party ? `Tổ Đội (${party.members.length}/${PARTY_MAX_MEMBERS}) · Bấm xem mục tiêu` : 'Tổ Đội Câu Cá (+15% Hiếm & Vàng)'}
              >
                <span>{party?.chestReady ? '🎁' : '🤝'}</span>
                {party && <b>{party.members.length}/{PARTY_MAX_MEMBERS}</b>}
              </button>
              <button
                type="button"
                className={`soc-p8-mini-btn is-fest ${activeBlessing ? 'is-on' : ''}`}
                onClick={() => {
                  sfx.click();
                  setPartyPopOpen(false);
                  setFestivalPopOpen((v) => !v);
                }}
                title="Khai Tiệc Phòng: Pháo Hoa / Đèn Trời / Tiệc Thính cho tất cả người chơi!"
              >
                <span>🎆</span>
                {totalBlessingItems > 0 && <b>{totalBlessingItems}</b>}
              </button>
            </div>
          </>
        ) : (
          <div className="soc-chat-box" role="region" aria-label="Chat phòng câu cá trực tiếp">
            <div className="soc-chat-head">
              <div className="soc-chat-title">
                <i className={`soc-dot ${roomStatus === 'connected' ? 'on' : roomStatus === 'connecting' ? 'wait' : 'off'}`} />
                <b>💬 {MAP_META[curMap].name}</b>
                <span className="soc-chat-cnt">{peers.length + 1} tại đây</span>
              </div>
              <div className="soc-chat-head-acts">
                <button
                  type="button"
                  className="soc-mini-btn soc-mini-users"
                  onClick={() => {
                    sfx.open();
                    setRosterOpen(true);
                  }}
                  title="Danh sách Cần Thủ Online (U)"
                >
                  <IconUsersSvg size={12} />
                  <span>{totalOnline}</span>
                </button>
                <button
                  type="button"
                  className="soc-mini-btn"
                  onClick={() => {
                    inputRef.current?.blur();
                    setChatOpen(false);
                    bus.emit('typing', false);
                  }}
                  aria-label="Thu gọn chat"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="soc-chat-log" ref={logRef}>
              {chatMessages.length === 0 ? (
                <div className="soc-chat-empty">
                  {ONLINE
                    ? '🌊 Bến câu đang yên bình — gõ lời chào để bong bóng thoại hiện ngay trên đầu nhân vật nhé!'
                    : '⚪ Đang ở chế độ Offline — tin nhắn vẫn hiện bong bóng trên đầu nhân vật của bạn!'}
                </div>
              ) : (
                chatMessages.map((m) => renderChatLine(m, false))
              )}
            </div>

            <div className="soc-quick-reacts">
              <button type="button" onClick={() => quickSendEmoji('👋', 'Chào mọi người nha!')}>
                👋 Chào
              </button>
              <button
                type="button"
                className="is-invite"
                onClick={() => {
                  sfx.open();
                  sendFishingInvite('all', 'mọi người');
                }}
                title="Gửi lời rủ mọi người online tới câu cá tại vị trí của bạn!"
              >
                🎣 Rủ đi câu
              </button>
              <button type="button" onClick={() => quickSendEmoji('🔥', 'Lại gần lửa trại câu chung nào!')}>
                🔥 Lửa trại
              </button>
              <button type="button" onClick={() => quickSendEmoji('🎉', 'Đỉnh quá bạn ơi!')}>
                🎉 Đỉnh!
              </button>
            </div>

            <form className="soc-chat-form" onSubmit={handleSubmitChat}>
              <input
                ref={inputRef}
                type="text"
                className="soc-chat-input"
                value={chatInput}
                maxLength={90}
                placeholder="Nhắn tin với mọi người... (Enter)"
                onFocus={() => bus.emit('typing', true)}
                onBlur={() => bus.emit('typing', false)}
                onChange={(e) => setChatInput(e.target.value)}
              />
              <button type="submit" className="soc-chat-send" disabled={!chatInput.trim()}>
                Gửi
              </button>
            </form>
          </div>
        )}
      </div>

      {/* ==================== 3. BẢNG DANH SÁCH CẦN THỦ ONLINE (PHÍM U) ==================== */}
      {rosterOpen && (
        <div
          className="panel-backdrop is-cinema soc-backdrop"
          onClick={() => setRosterOpen(false)}
          role="dialog"
          aria-label="Danh sách Cần Thủ Online"
        >
          <div className="soc-roster-modal" onClick={(e) => e.stopPropagation()}>
            <div className="soc-modal-head">
              <div className="soc-mh-left">
                <span className="soc-mh-ico soc-mh-svg">
                  <IconUsersSvg size={20} />
                </span>
                <div>
                  <h3>Cần Thủ Đang Trực Tuyến</h3>
                  <small>
                    <i className={`soc-dot ${roomStatus === 'connected' ? 'on' : roomStatus === 'connecting' ? 'wait' : 'off'}`} />
                    {ONLINE
                      ? roomStatus === 'connected'
                        ? `Đang kết nối · ${peers.length + 1} tại ${MAP_META[curMap].name} · ${totalOnline} toàn 6 thế giới`
                        : roomStatus === 'connecting'
                          ? 'Đang nối phòng Realtime…'
                          : 'Đang tự động kết nối lại…'
                      : 'Chế độ Offline cục bộ — chưa nối máy chủ Supabase'}
                  </small>
                </div>
              </div>
              <button type="button" className="soc-close-x" onClick={() => setRosterOpen(false)} aria-label="Đóng">
                ✕
              </button>
            </div>

            <div className="soc-roster-tabs is-3">
              <button
                type="button"
                className={rosterTab === 'room' ? 'on' : ''}
                onClick={() => {
                  sfx.click();
                  setRosterTab('room');
                }}
              >
                📍 Map này ({peers.length + 1})
              </button>
              <button
                type="button"
                className={rosterTab === 'world' ? 'on' : ''}
                onClick={() => {
                  sfx.click();
                  setRosterTab('world');
                }}
              >
                🌍 6 Thế Giới ({totalOnline})
              </button>
              <button
                type="button"
                className={rosterTab === 'friends' ? 'on is-fr' : ''}
                onClick={() => {
                  sfx.click();
                  setRosterTab('friends');
                }}
              >
                💚 Bạn Bè ({onlineFriendsCount}/{storeFriends.length})
              </button>
            </div>

            {/* Thanh Tổ Đội Co-op gọn ngay đầu danh sách Online */}
            <div className="soc-roster-party-bar">
              {!party ? (
                <>
                  <span>🤝 <b>Tổ Đội Câu Cá</b> · +15% Hiếm &amp; Vàng · Săn Rương Tổ Đội</span>
                  <button
                    type="button"
                    className="soc-p8-btn is-em is-xs"
                    onClick={() => {
                      sfx.levelUp();
                      createParty();
                    }}
                  >
                    🤝 Tạo Tổ Đội
                  </button>
                </>
              ) : (
                <>
                  <span>
                    🤝 <b>Tổ Đội ({party.members.length}/{PARTY_MAX_MEMBERS})</b> · {partyBonus.label} · 🎯{' '}
                    {party.catches}/{party.goalCatches} cá
                  </span>
                  <div className="soc-rpb-acts">
                    {party.chestReady && (
                      <button type="button" className="soc-p8-btn is-gold is-xs" onClick={handleClaimPartyChest}>
                        🎁 Nhận Rương
                      </button>
                    )}
                    <button
                      type="button"
                      className="soc-p8-btn is-ghost is-xs"
                      onClick={() => {
                        sfx.click();
                        leaveParty();
                      }}
                    >
                      Rời đội
                    </button>
                  </div>
                </>
              )}
            </div>

            {ONLINE && (worldPlayers.length > 0 || peers.length > 0) && (
              <div className="soc-call-all-bar">
                <button
                  type="button"
                  className="soc-call-all-btn"
                  onClick={() => {
                    sfx.open();
                    sendFishingInvite('all', 'mọi người');
                  }}
                >
                  📣 Rủ Mọi Người Tới Câu Cùng Tại Vị Trí Của Bạn (+8% Buff Bạn Bè)
                </button>
              </div>
            )}

            <div className="soc-roster-body">
              {rosterTab === 'room' ? (
                <>
                  {/* Thẻ bản thân */}
                  <div className="soc-peer-row is-self">
                    <div className="soc-peer-av">
                      <AvatarView chibiId={selfChibiId} look={selfLook} scale={2.1} head />
                    </div>
                    <div className="soc-peer-info">
                      <div className="soc-peer-top">
                        <b>{gSelf.profile.name || 'Cần Thủ'}</b>
                        <span className="soc-self-tag">Bạn</span>
                        <span className="soc-lv">Lv.{gSelf.player.level}</span>
                      </div>
                      <div className="soc-peer-sub">
                        {selfTitle && (
                          <span className="soc-title-chip" style={{ color: TIER_COLOR[selfTitle.tier] }}>
                            « {selfTitle.name} »
                          </span>
                        )}
                        <span>{worldInfo.onBoat ? '⛵ Đang chèo thuyền' : '📍 Đang tại đây'}</span>
                      </div>
                    </div>
                  </div>

                  {peers.length === 0 ? (
                    <div className="soc-empty-card">
                      <div className="soc-empty-ico">🎣</div>
                      <b>Chưa có cần thủ nào khác tại {MAP_META[curMap].name}</b>
                      <p>
                        {ONLINE
                          ? 'Mời bạn bè mở cùng đường dẫn game và đăng nhập để gặp mặt, câu cá, đốt lửa trại & nghe đàn Kalimba cùng nhau ngay trên bản đồ!'
                          : 'Bật cấu hình Supabase trong .env.local để mọi người gặp nhau trực tiếp trên cùng bản đồ.'}
                      </p>
                      <button type="button" className="soc-invite-btn" onClick={handleCopyInvite}>
                        {copiedInvite ? '✅ Đã chép link mời!' : '🔗 Chép link mời bạn bè'}
                      </button>
                    </div>
                  ) : (
                    peers.map((peer) => {
                      const look = lookFromAppearance(peer.appearance);
                      const chibiId: PlayableChibiId = isPlayableChibiId(peer.appearance.chibiId)
                        ? peer.appearance.chibiId
                        : 'm_angler';
                      const tDef = peer.titleId ? TITLE_BY_ID[peer.titleId] : null;
                      const distTiles = Math.round(
                        Math.hypot(peer.x / T - (worldInfo.px || 0), peer.y / T - (worldInfo.py || 0)),
                      );
                      const statusLabel = peer.fishing
                        ? peer.fishing.phase === 'reel'
                          ? '⚡ Đang giật cá!'
                          : '🎣 Đang thả câu'
                        : peer.inBoat
                          ? '⛵ Đang chèo thuyền'
                          : '🚶 Đang dạo bờ';
                      return (
                        <div key={peer.userId} className="soc-peer-row">
                          <div className="soc-peer-av" onClick={() => setInspectId(peer.userId)}>
                            <AvatarView chibiId={chibiId} look={look} scale={2.1} head />
                            <i className="soc-av-online" />
                          </div>
                          <div className="soc-peer-info">
                            <div className="soc-peer-top">
                              <button
                                type="button"
                                className="soc-peer-name-btn"
                                onClick={() => {
                                  sfx.click();
                                  setInspectId(peer.userId);
                                }}
                              >
                                {peer.name}
                              </button>
                              <span className="soc-lv">Lv.{peer.level}</span>
                              {friendStatusMap[peer.userId] === 'accepted' && (
                                <span className="soc-friend-pill">💚 Bạn bè</span>
                              )}
                            </div>
                            <div className="soc-peer-sub">
                              {tDef && (
                                <span className="soc-title-chip" style={{ color: TIER_COLOR[tDef.tier] }}>
                                  « {tDef.name} »
                                </span>
                              )}
                              <span>{statusLabel}</span>
                              <span className="soc-dist-chip">
                                {distTiles <= 5 ? '📍 Ngay cạnh' : `📍 ~${distTiles} ô`}
                              </span>
                            </div>
                          </div>
                          <div className="soc-peer-acts">
                            {(() => {
                              const fSt = friendStatusMap[peer.userId] ?? 'none';
                              if (fSt === 'none' || fSt === 'pending_received') {
                                return (
                                  <button
                                    type="button"
                                    className="soc-act-btn is-party"
                                    disabled={busyFriendId === peer.userId}
                                    onClick={() => void handleFriendAction(peer)}
                                    title={fSt === 'pending_received' ? `Đồng ý kết bạn với ${peer.name}` : `Gửi lời mời kết bạn tới ${peer.name}`}
                                  >
                                    {fSt === 'pending_received' ? '✅' : '➕'}
                                  </button>
                                );
                              }
                              return null;
                            })()}
                            <button
                              type="button"
                              className="soc-act-btn is-pvp"
                              onClick={() => {
                                sfx.open();
                                const opp = buildDuelOpponentFromProfile(
                                  {
                                    userId: peer.userId,
                                    name: peer.name,
                                    chibiId,
                                    gender: peer.appearance.gender,
                                    level: peer.level,
                                    rodId: peer.appearance.rodId || 'rod_bamboo',
                                    cosmetics: peer.appearance.cosmetics,
                                    activeTitle: peer.titleId ?? null,
                                  },
                                  500,
                                );
                                sendPvpDuelInvite(peer.userId, peer.name, 500, opp);
                                setRosterOpen(false);
                              }}
                              title={`Mời ${peer.name} Thách Đấu 1v1 Trực Tuyến (500🪙)`}
                            >
                              ⚔️ 1v1
                            </button>
                            <button
                              type="button"
                              className="soc-act-btn is-party"
                              onClick={() => {
                                sfx.open();
                                inviteToParty(peer.userId, peer.name);
                              }}
                              title={`Mời ${peer.name} vào Tổ Đội Câu Cá`}
                            >
                              🤝 Đội
                            </button>
                            <button
                              type="button"
                              className="soc-act-btn invite"
                              onClick={() => {
                                sfx.open();
                                sendFishingInvite(peer.userId, peer.name);
                              }}
                              title={`Rủ ${peer.name} tới câu cá cùng bạn`}
                            >
                              🎣
                            </button>
                            <button
                              type="button"
                              className="soc-act-btn"
                              onClick={() => {
                                sfx.click();
                                setInspectId(peer.userId);
                              }}
                              title="Xem hồ sơ & trang phục"
                            >
                              👁️
                            </button>
                            <button
                              type="button"
                              className="soc-act-btn go"
                              onClick={() => teleportNearPeer(peer)}
                              title={`Dịch chuyển tới cạnh ${peer.name}`}
                            >
                              📍 Tới
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </>
              ) : rosterTab === 'world' ? (
                <>
                  {/* Thẻ bản thân để tổng số hiển thị khớp 100% với badge (N) */}
                  <div className="soc-peer-row is-self">
                    <div className="soc-peer-av">
                      <AvatarView chibiId={selfChibiId} look={selfLook} scale={2.1} head />
                      <i className="soc-av-online" />
                    </div>
                    <div className="soc-peer-info">
                      <div className="soc-peer-top">
                        <b>{gSelf.profile.name || 'Cần Thủ'}</b>
                        <span className="soc-self-tag">Bạn</span>
                        <span className="soc-lv">Lv.{gSelf.player.level}</span>
                        <span className="soc-map-tag here">
                          {MAP_META[curMap].icon} {MAP_META[curMap].name}
                        </span>
                      </div>
                      <div className="soc-peer-sub">
                        {selfTitle && (
                          <span className="soc-title-chip" style={{ color: TIER_COLOR[selfTitle.tier] }}>
                            « {selfTitle.name} »
                          </span>
                        )}
                        <span>{worldInfo.onBoat ? '⛵ Đang chèo thuyền' : '🟢 Đang trực tuyến'}</span>
                      </div>
                    </div>
                  </div>

                  {worldPlayers.length === 0 ? (
                    <div className="soc-empty-card">
                      <div className="soc-empty-ico">🌍</div>
                      <b>Hiện chỉ có mình bạn đang trực tuyến</b>
                      <p>
                        Gửi link game cho bạn bè — dù họ ở bất kỳ thế giới nào trong 6 vùng, bạn đều thấy họ tại đây và sang gặp chỉ với 1 chạm!
                      </p>
                      <button type="button" className="soc-invite-btn" onClick={handleCopyInvite}>
                        {copiedInvite ? '✅ Đã chép link mời!' : '🔗 Chép link mời bạn bè'}
                      </button>
                    </div>
                  ) : (
                    worldPlayers.map((wp) => {
                      const mId = normalizeMap(wp.map);
                      const mMeta = MAP_META[mId];
                      const sameMap = mId === curMap;
                      const livePeer = sameMap ? peers.find((p) => p.userId === wp.userId) : null;
                      const tDef = wp.titleId ? TITLE_BY_ID[wp.titleId] : null;
                      const wpChibi = isPlayableChibiId(wp.chibiId) ? wp.chibiId : 'm_angler';
                      const wpGender: 'm' | 'f' = wpChibi.startsWith('f_') ? 'f' : 'm';
                      const wpHint = {
                        userId: wp.userId,
                        name: wp.name,
                        gender: wpGender,
                        chibiId: wpChibi,
                        level: wp.level,
                        rodId: wp.rodId || 'rod_bamboo',
                        activeTitle: wp.titleId ?? null,
                      };
                      const fSt = friendStatusMap[wp.userId] ?? 'none';
                      return (
                        <div key={wp.userId} className="soc-peer-row">
                          <div
                            className="soc-peer-av"
                            onClick={() => {
                              sfx.click();
                              setRosterOpen(false);
                              setFullInspectTarget({ userId: wp.userId, hint: wpHint });
                            }}
                          >
                            <AvatarView
                              chibiId={wpChibi}
                              look={livePeer ? lookFromAppearance(livePeer.appearance) : undefined}
                              scale={2.1}
                              head
                            />
                            <i className="soc-av-online" />
                          </div>
                          <div className="soc-peer-info">
                            <div className="soc-peer-top">
                              <button
                                type="button"
                                className="soc-peer-name-btn"
                                onClick={() => {
                                  sfx.click();
                                  setRosterOpen(false);
                                  setFullInspectTarget({ userId: wp.userId, hint: wpHint });
                                }}
                              >
                                {wp.name}
                              </button>
                              <span className="soc-lv">Lv.{wp.level}</span>
                              {fSt === 'accepted' && <span className="soc-friend-pill">💚 Bạn</span>}
                              <span className={`soc-map-tag ${sameMap ? 'here' : ''}`}>
                                {mMeta.icon} {mMeta.name}
                              </span>
                            </div>
                            <div className="soc-peer-sub">
                              {tDef && (
                                <span className="soc-title-chip" style={{ color: TIER_COLOR[tDef.tier] }}>
                                  « {tDef.name} »
                                </span>
                              )}
                              <span>
                                {wp.isFishing ? '🎣 Đang câu cá' : wp.inBoat ? '⛵ Đang chèo thuyền' : '🟢 Đang trực tuyến'}
                              </span>
                            </div>
                          </div>
                          <div className="soc-peer-acts">
                            {(fSt === 'none' || fSt === 'pending_received') && (
                              <button
                                type="button"
                                className="soc-act-btn is-party"
                                disabled={busyFriendId === wp.userId}
                                onClick={() => void handleFriendQuickAction(wp.userId, wpHint)}
                                title={fSt === 'pending_received' ? 'Đồng ý kết bạn' : `Kết bạn với ${wp.name}`}
                              >
                                {fSt === 'pending_received' ? '✅' : '➕'}
                              </button>
                            )}
                            <button
                              type="button"
                              className="soc-act-btn is-pvp"
                              onClick={() => {
                                sfx.open();
                                const opp = buildDuelOpponentFromProfile(wpHint, 500);
                                sendPvpDuelInvite(wp.userId, wp.name, 500, opp);
                                setRosterOpen(false);
                              }}
                              title={`Mời ${wp.name} Thách Đấu 1v1 Trực Tuyến`}
                            >
                              ⚔️ 1v1
                            </button>
                            <button
                              type="button"
                              className="soc-act-btn is-party"
                              onClick={() => {
                                sfx.open();
                                inviteToParty(wp.userId, wp.name);
                              }}
                              title={`Mời ${wp.name} vào Tổ Đội Câu Cá`}
                            >
                              🤝 Đội
                            </button>
                            <button
                              type="button"
                              className="soc-act-btn invite"
                              onClick={() => {
                                sfx.open();
                                sendFishingInvite(wp.userId, wp.name);
                              }}
                              title={`Rủ ${wp.name} sang bản đồ của bạn câu cá cùng!`}
                            >
                              🎣
                            </button>
                            {livePeer ? (
                              <button
                                type="button"
                                className="soc-act-btn go"
                                onClick={() => teleportNearPeer(livePeer)}
                              >
                                📍 Tới
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="soc-act-btn go"
                                onClick={() => teleportToWorld(wp.map, wp.name, wp.tx, wp.ty, wp.userId)}
                              >
                                ⛵ Sang
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </>
              ) : (
                <>
                  <div className="soc-fr-hub-bar">
                    <span>
                      💚 <b>{onlineFriendsCount}</b>/{storeFriends.length} bạn bè đang trực tuyến
                      {socialAlertCount > 0 ? ` · 🔔 ${socialAlertCount} thông báo mới` : ''}
                    </span>
                    <button
                      type="button"
                      className="soc-p8-btn is-em is-xs"
                      onClick={() => {
                        sfx.open();
                        setRosterOpen(false);
                        bus.emit('panel', 'friends');
                      }}
                    >
                      🤝 Mở Hội Bạn Bè
                    </button>
                  </div>

                  {onlineFriendsList.length === 0 ? (
                    <div className="soc-empty-card">
                      <div className="soc-empty-ico">🤝</div>
                      <b>Bạn chưa kết bạn với ai</b>
                      <p>Mở Hội Bạn Bè để tìm kiếm theo tên/mã, nhận quà hằng ngày và lập Tổ Đội cùng nhau!</p>
                      <button
                        type="button"
                        className="soc-invite-btn"
                        onClick={() => {
                          sfx.open();
                          setRosterOpen(false);
                          bus.emit('friends_tab', { tab: 'discover' });
                        }}
                      >
                        ✨ Tìm &amp; Kết Bạn Ngay
                      </button>
                    </div>
                  ) : (
                    onlineFriendsList.map(({ friend: f, presence: pr }) => (
                      <div key={f.userId} className="soc-peer-row">
                        <div
                          className="soc-peer-av"
                          onClick={() => {
                            sfx.click();
                            setRosterOpen(false);
                            setFullInspectTarget({ userId: f.userId, hint: f });
                          }}
                        >
                          <AvatarView look={anglerToAvatarLook(f)} chibiId={f.chibiId} scale={2.1} head />
                          {pr.online && <i className="soc-av-online" />}
                        </div>
                        <div className="soc-peer-info">
                          <div className="soc-peer-top">
                            <button
                              type="button"
                              className="soc-peer-name-btn"
                              onClick={() => {
                                sfx.click();
                                setRosterOpen(false);
                                setFullInspectTarget({ userId: f.userId, hint: f });
                              }}
                            >
                              {f.isPinned ? '⭐ ' : ''}{f.name}
                            </button>
                            <span className="soc-lv">Lv.{f.level}</span>
                          </div>
                          <div className="soc-peer-sub">
                            <span>{pr.statusLabel}</span>
                          </div>
                        </div>
                        <div className="soc-peer-acts">
                          <button
                            type="button"
                            className="soc-act-btn"
                            onClick={() => {
                              sfx.click();
                              setRosterOpen(false);
                              bus.emit('friends_tab', { tab: 'chat', dmUserId: f.userId });
                            }}
                            title={`Nhắn riêng cho ${f.name}`}
                          >
                            💬
                          </button>
                          {pr.online && (
                            <>
                              <button
                                type="button"
                                className="soc-act-btn invite"
                                onClick={() => {
                                  sfx.open();
                                  sendFishingInvite(f.userId, f.name);
                                }}
                                title={`Rủ ${f.name} đi câu`}
                              >
                                🎣
                              </button>
                              <button
                                type="button"
                                className="soc-act-btn go"
                                onClick={() => {
                                  if (pr.peer) teleportNearPeer(pr.peer);
                                  else if (pr.mapId) teleportToWorld(pr.mapId, f.name, pr.tx, pr.ty, f.userId);
                                }}
                              >
                                📍 Sang
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}
            </div>

            <div className="soc-modal-foot">
              <span>🤝 Đứng gần bạn bè (≤ 8 ô) tự động bật buff <b>Câu Cùng Bạn (+10% cắn nhanh · +8% hiếm)</b>!</span>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. THẺ XEM HỒ SƠ & TƯƠNG TÁC NGƯỜI CHƠI ==================== */}
      {inspectedPeer && (() => {
        const peer = inspectedPeer;
        const look = lookFromAppearance(peer.appearance);
        const chibiId: PlayableChibiId = isPlayableChibiId(peer.appearance.chibiId)
          ? peer.appearance.chibiId
          : 'm_angler';
        const aura = bestAuraFromAppearance(peer.appearance);
        const titleDef = peer.titleId ? TITLE_BY_ID[peer.titleId] : null;
        const rodId = peer.appearance.rodId || 'rod_bamboo';
        const rodDef = ROD_BY_ID[rodId] ?? ROD_BY_ID.rod_bamboo;
        const encDef = peer.meta?.rodEnchant ? ROD_ENCHANT_BY_ID[peer.meta.rodEnchant as keyof typeof ROD_ENCHANT_BY_ID] : null;
        const reelDef = REEL_BY_ID[peer.meta?.reelId ?? 'reel_wood'] ?? REEL_BY_ID.reel_wood;
        const bobberDef = BOBBER_BY_ID[peer.meta?.bobberId ?? 'bobber_classic'] ?? BOBBER_BY_ID.bobber_classic;
        const wornItems = Object.values(peer.appearance.cosmetics ?? {})
          .filter((id): id is string => Boolean(id && COSMETIC_BY_ID[id]))
          .map((id) => COSMETIC_BY_ID[id]);
        const statusBadge = peer.fishing
          ? peer.fishing.phase === 'reel'
            ? '⚡ Đang giằng co kéo cá!'
            : '🎣 Đang thả câu'
          : peer.inBoat
            ? '⛵ Đang chèo thuyền'
            : `📍 ${MAP_META[normalizeMap(peer.map)].name}`;

        return (
          <div
            className="panel-backdrop is-cinema soc-backdrop"
            onClick={() => setInspectId(null)}
            role="dialog"
            aria-label={`Hồ sơ cần thủ ${peer.name}`}
          >
            <div className="soc-inspect-card" onClick={(e) => e.stopPropagation()}>
              <div className="soc-modal-head">
                <div className="soc-mh-left">
                  <span className="soc-mh-ico">🪪</span>
                  <div>
                    <h3>
                      {peer.name} <span className="soc-lv-big">Lv.{peer.level}</span>
                    </h3>
                    <small className="soc-inspect-sub">
                      {titleDef ? (
                        <span className="soc-inspect-title-pill" style={{ color: TIER_COLOR[titleDef.tier], borderColor: `${TIER_COLOR[titleDef.tier]}66` }}>
                          {titleDef.tier === 'mythic' ? `👑 ${titleDef.name} 👑` : `« ${titleDef.name} »`}
                        </span>
                      ) : (
                        <span>Cần Thủ Hồ Thanh Bình</span>
                      )}
                      <span className="soc-inspect-status-pill">{statusBadge}</span>
                    </small>
                  </div>
                </div>
                <button type="button" className="soc-close-x" onClick={() => setInspectId(null)} aria-label="Đóng">
                  ✕
                </button>
              </div>

              <div className="soc-inspect-grid">
                {/* Sân khấu nhân vật Paper-Doll xoay 4 hướng */}
                <div className="soc-inspect-stage">
                  <HeroDoll
                    look={look}
                    chibiId={chibiId}
                    wings={peer.appearance.cosmetics.wings}
                    pet={peer.appearance.cosmetics.pet}
                    held={peer.appearance.rodId || null}
                    scale={compactScreen ? 3.25 : 3.85}
                    dir={inspectDir}
                    onDirChange={setInspectDir}
                    rarityAura={aura}
                    showControls
                  />
                </div>

                {/* Thông số câu cá, đồ nghề & trang phục */}
                <div className="soc-inspect-info">
                  <div className="soc-stat-row">
                    <div className="soc-stat-box">
                      <b>{fmt(peer.meta?.totalFish ?? 0)}</b>
                      <small>🐟 Cá đã câu</small>
                    </div>
                    <div className="soc-stat-box">
                      <b>{peer.meta?.speciesCount ?? 0}</b>
                      <small>📖 Loài sưu tập</small>
                    </div>
                    <div className="soc-stat-box is-record" title={peer.meta?.biggestName || 'Kỷ lục'}>
                      <b>{peer.meta?.biggestCm ? `${peer.meta.biggestCm}cm` : '—'}</b>
                      <small>
                        {peer.meta?.biggestEmoji || '🏅'} {peer.meta?.biggestName || 'Kỷ lục'}
                      </small>
                    </div>
                  </div>

                  <div className="soc-gear-card">
                    <div className="soc-sec-lbl">🎣 Trang Bị Câu Cá</div>
                    <div className="soc-gear-line">
                      <span>Cần câu</span>
                      <b style={{ color: RARITY_COLOR[rodDef.rarity] }}>
                        {rodDef.emoji} {rodDef.name} [{rodDef.rarity}]
                      </b>
                    </div>
                    {encDef && (
                      <div className="soc-gear-line">
                        <span>Phù phép</span>
                        <b style={{ color: encDef.color }}>
                          {encDef.emoji} {encDef.name}
                        </b>
                      </div>
                    )}
                    <div className="soc-gear-line">
                      <span>Máy câu</span>
                      <b>⚙️ {reelDef.name}</b>
                    </div>
                    <div className="soc-gear-line">
                      <span>Phao câu</span>
                      <b>🎈 {bobberDef.name}</b>
                    </div>
                  </div>

                  <div className="soc-gear-card">
                    <div className="soc-sec-lbl">👗 Trang Phục Đang Diện ({wornItems.length})</div>
                    {wornItems.length === 0 ? (
                      <small className="soc-muted">Đang mặc trang phục mặc định gọn gàng</small>
                    ) : (
                      <div className="soc-cos-chips">
                        {wornItems.map((it) => (
                          <span
                            key={it.id}
                            className="soc-cos-chip"
                            style={{ ['--rar' as string]: RARITY_COLOR[it.rarity] } as CSSProperties}
                          >
                            {it.emoji} {it.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 4 Nút Tương Tác Trực Tiếp + Kết Bạn & Hồ Sơ Chi Tiết */}
                  <div className="soc-action-grid">
                    <button
                      type="button"
                      className="soc-big-act wave"
                      onClick={() => {
                        sendFishingInvite(peer.userId, peer.name);
                        setInspectId(null);
                      }}
                    >
                      🎣 Rủ Đi Câu
                    </button>
                    <button
                      type="button"
                      className="soc-big-act heart"
                      onClick={() => {
                        sfx.coin();
                        sendPlayerInteract(peer.userId, peer.name, 'heart');
                        void toggleAnglerLike(peer.userId);
                        setInspectId(null);
                      }}
                    >
                      ❤️ Thả Tim
                    </button>
                    <button
                      type="button"
                      className="soc-big-act chat"
                      onClick={() => {
                        sfx.click();
                        setInspectId(null);
                        bus.emit('friends_tab', { tab: 'chat', dmUserId: peer.userId });
                      }}
                    >
                      💬 Nhắn Riêng
                    </button>
                    <button
                      type="button"
                      className="soc-big-act go"
                      onClick={() => teleportNearPeer(peer)}
                    >
                      📍 Tới Cạnh
                    </button>
                  </div>

                  <div className="soc-sub-action-row">
                    <button
                      type="button"
                      className="soc-sub-act is-pvp"
                      onClick={() => {
                        sfx.open();
                        const opp = buildDuelOpponentFromProfile(
                          {
                            userId: peer.userId,
                            name: peer.name,
                            chibiId,
                            gender: peer.appearance.gender,
                            level: peer.level,
                            rodId: peer.appearance.rodId || 'rod_bamboo',
                            cosmetics: peer.appearance.cosmetics,
                            activeTitle: peer.titleId ?? null,
                          },
                          500,
                        );
                        sendPvpDuelInvite(peer.userId, peer.name, 500, opp);
                        setInspectId(null);
                      }}
                    >
                      ⚔️ Mời 1v1 Live
                    </button>
                    <button
                      type="button"
                      className="soc-sub-act is-party"
                      onClick={() => {
                        sfx.open();
                        inviteToParty(peer.userId, peer.name);
                        setInspectId(null);
                      }}
                    >
                      🤝 Mời Tổ Đội
                    </button>
                    {(() => {
                      const fSt = friendStatusMap[peer.userId] ?? 'none';
                      return (
                        <button
                          type="button"
                          className={`soc-sub-act ${fSt === 'accepted' ? 'is-friend' : ''}`}
                          disabled={busyFriendId === peer.userId || fSt === 'accepted'}
                          onClick={() => void handleFriendAction(peer)}
                        >
                          {fSt === 'accepted'
                            ? '💚 Bạn Bè'
                            : fSt === 'pending_sent'
                              ? '⏳ Thu Hồi'
                              : fSt === 'pending_received'
                                ? '✅ Đồng Ý'
                                : '➕ Kết Bạn'}
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      className="soc-sub-act"
                      onClick={() => {
                        sfx.open();
                        const hint: Partial<PublicAnglerSummary> = {
                          userId: peer.userId,
                          name: peer.name,
                          gender: peer.appearance.gender,
                          chibiId,
                          level: peer.level,
                          rodId: peer.appearance.rodId || 'rod_bamboo',
                          cosmetics: peer.appearance.cosmetics,
                          activeTitle: peer.titleId ?? null,
                        };
                        setInspectId(null);
                        setFullInspectTarget({ userId: peer.userId, hint });
                      }}
                    >
                      🪪 Hồ Sơ Chi Tiết
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== 5. HỒ SƠ CHI TIẾT & SO SÁNH (BRIDGE VỚI SOCIAL API) ==================== */}
      {fullInspectTarget && (
        <PlayerInspectModal
          targetId={fullInspectTarget.userId}
          fallbackHint={fullInspectTarget.hint}
          onClose={() => setFullInspectTarget(null)}
          onSocialChange={() => void useSocialStore.getState().refreshAll({ silent: true })}
        />
      )}
    </>
  );
}

const SOCIAL_OVERLAY_CSS = `
/* ---- 1. LIVE BIG-CATCH CELEBRATION BANNER ---- */
.soc-catch-banner {
  position: fixed;
  top: calc(14px + env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  z-index: 33;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  max-width: min(520px, calc(100vw - 32px));
  padding: 7px 16px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.94), rgba(30, 27, 75, 0.94));
  border: 1.5px solid rgba(250, 204, 21, 0.72);
  color: #fef9c3;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
  font-size: 12.2px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45), 0 0 22px rgba(250, 204, 21, 0.25);
  pointer-events: none;
  animation: socCatchPop 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}
.soc-catch-banner.r-mythic {
  border-color: rgba(232, 121, 249, 0.85);
  background: linear-gradient(135deg, rgba(36, 12, 64, 0.95), rgba(15, 23, 42, 0.95));
  color: #f5d0fe;
  box-shadow: 0 10px 32px rgba(192, 38, 211, 0.35), 0 0 26px rgba(232, 121, 249, 0.3);
}
.soc-catch-banner b {
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.soc-cb-spark {
  font-size: 14px;
  flex-shrink: 0;
}
@keyframes socCatchPop {
  from { opacity: 0; transform: translate(-50%, -10px) scale(0.95); }
  to { opacity: 1; transform: translate(-50%, 0) scale(1); }
}

/* ---- 1B. LIVE FISHING INVITE CARD STACK ---- */
.soc-invite-stack {
  position: fixed;
  top: calc(92px + env(safe-area-inset-top));
  left: 50%;
  transform: translateX(-50%);
  z-index: 43;
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: min(460px, calc(100vw - 24px));
  pointer-events: none;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}
.soc-invite-card {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(10, 22, 44, 0.96), rgba(8, 36, 46, 0.96));
  backdrop-filter: blur(20px) saturate(160%);
  -webkit-backdrop-filter: blur(20px) saturate(160%);
  border: 1.5px solid rgba(52, 211, 153, 0.68);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.56), 0 0 24px rgba(16, 185, 129, 0.25);
  color: #f8fafc;
  animation: socPop 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.soc-inv-av {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #1e3a5f, #0f172a);
  border: 2px solid #34d399;
  overflow: hidden;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.soc-inv-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.soc-inv-head {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.soc-inv-head b {
  font-size: 12.5px;
  font-weight: 900;
  color: #fef08a;
}
.soc-inv-loc {
  font-size: 10px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.2);
  border: 1px solid rgba(52, 211, 153, 0.48);
  color: #a7f3d0;
}
.soc-inv-body p {
  margin: 0;
  font-size: 11px;
  line-height: 1.35;
  color: #cbd5e1;
}
.soc-inv-acts {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}
.soc-inv-yes {
  height: 32px;
  padding: 0 11px;
  border-radius: 10px;
  border: 1px solid rgba(167, 243, 208, 0.65);
  background: linear-gradient(135deg, #10b981, #0ea5e9);
  color: #ffffff;
  font: inherit;
  font-size: 11.5px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
}
.soc-inv-yes:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}
.soc-inv-no {
  width: 28px;
  height: 32px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(15, 23, 42, 0.85);
  color: #94a3b8;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
}
.soc-inv-no:hover {
  color: #f8fafc;
  border-color: rgba(248, 113, 113, 0.6);
}
.soc-quick-reacts button.is-invite {
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(52, 211, 153, 0.55);
  color: #a7f3d0;
}
.soc-call-all-bar {
  padding: 6px 14px 2px;
}
.soc-call-all-btn {
  width: 100%;
  min-height: 34px;
  padding: 6px 12px;
  border-radius: 11px;
  border: 1px solid rgba(52, 211, 153, 0.55);
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.22), rgba(14, 165, 233, 0.2));
  color: #d1fae5;
  font: inherit;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
  transition: filter 0.14s ease, transform 0.12s ease;
}
.soc-call-all-btn:hover {
  filter: brightness(1.12);
  transform: translateY(-1px);
}
.soc-act-btn.invite {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(234, 88, 12, 0.22));
  border-color: rgba(251, 191, 36, 0.55);
  color: #fef08a;
}

/* ---- 2. BOTTOM-LEFT COZY ROOM CHAT ---- */
.soc-chat-wrap {
  position: fixed;
  left: 16px;
  bottom: calc(16px + env(safe-area-inset-bottom));
  z-index: 25;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  width: min(318px, calc(100vw - 32px));
  pointer-events: none;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}
.soc-chat-wrap.is-open {
  z-index: 44;
}

.soc-idle-feed {
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: 100%;
  pointer-events: none;
}

.soc-idle-bar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  pointer-events: auto;
}

.soc-chat-pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 33px;
  padding: 0 11px;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.94) 0%, rgba(248, 239, 220, 0.92) 100%);
  border: 1.5px solid #d4a664;
  color: #4a2e1b;
  font: inherit;
  font-size: 11.8px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(42, 26, 12, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.85);
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}
.soc-chat-pill:hover {
  transform: translateY(-1px);
  background: #fffdf8;
  border-color: #c88b32;
}
.soc-chat-pill-ico {
  display: inline-grid;
  place-items: center;
  color: #8c520a;
}
.soc-chat-kbd {
  font: inherit;
  font-size: 9.2px;
  font-weight: 900;
  padding: 1px 5px;
  border-radius: 5px;
  background: #f2e2c2;
  border: 1px solid #d9b273;
  color: #7a4c18;
}
.soc-unread {
  font-style: normal;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: linear-gradient(135deg, #f43f5e, #e11d48);
  color: #fff;
  font-size: 10px;
  font-weight: 900;
  display: grid;
  place-items: center;
}

.soc-roster-mini {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 33px;
  padding: 0 10px;
  border-radius: 999px;
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.94) 0%, rgba(248, 239, 220, 0.92) 100%);
  border: 1.5px solid #d4a664;
  color: #3a2415;
  font: inherit;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 6px 16px rgba(42, 26, 12, 0.20);
  transition: transform 0.14s ease, border-color 0.14s ease;
}
.soc-roster-mini:hover {
  transform: translateY(-1px);
  border-color: #10b981;
}

.soc-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.soc-dot.on {
  background: #10b981;
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.9);
}
.soc-dot.wait {
  background: #f59e0b;
  box-shadow: 0 0 8px rgba(245, 158, 11, 0.85);
}
.soc-dot.off {
  background: #94a3b8;
}

.soc-chat-box {
  pointer-events: auto;
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 11px;
  border-radius: 18px;
  background: linear-gradient(180deg, rgba(10, 18, 34, 0.93), rgba(6, 12, 24, 0.96));
  backdrop-filter: blur(20px) saturate(150%);
  -webkit-backdrop-filter: blur(20px) saturate(150%);
  border: 1px solid rgba(250, 204, 21, 0.32);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.12);
  color: #f8fafc;
  animation: socPop 0.14s ease-out;
}
@keyframes socPop {
  from { opacity: 0; transform: translateY(6px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.soc-chat-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-bottom: 6px;
  border-bottom: 1px solid rgba(250, 204, 21, 0.16);
}
.soc-chat-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.soc-chat-title b {
  font-size: 12px;
  font-weight: 800;
  color: #fef3c7;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.soc-chat-cnt {
  font-size: 10px;
  font-weight: 700;
  color: #a7f3d0;
  background: rgba(16, 185, 129, 0.16);
  border: 1px solid rgba(52, 211, 153, 0.35);
  border-radius: 999px;
  padding: 1px 6px;
  white-space: nowrap;
}
.soc-chat-head-acts {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.soc-mini-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 24px;
  padding: 0 7px;
  border-radius: 8px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(15, 23, 42, 0.88);
  color: #e2e8f0;
  font: inherit;
  font-size: 10.5px;
  font-weight: 800;
  cursor: pointer;
}
.soc-mini-users {
  color: #7dd3fc;
  border-color: rgba(56, 189, 248, 0.36);
}
.soc-mini-btn:hover {
  border-color: rgba(250, 204, 21, 0.55);
  color: #fef08a;
}

.soc-chat-log {
  max-height: 162px;
  overflow-y: auto;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 2px;
  scrollbar-width: thin;
  scrollbar-color: rgba(250, 204, 21, 0.3) transparent;
}
.soc-chat-empty {
  font-size: 11px;
  line-height: 1.45;
  color: #94a3b8;
  padding: 8px 4px;
}

.soc-msg {
  font-size: 11.4px;
  line-height: 1.38;
  color: #e2e8f0;
  word-break: break-word;
  padding: 2.5px 6px;
  border-radius: 8px;
}
.soc-msg.is-compact {
  background: rgba(8, 15, 30, 0.84);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-left: 3px solid rgba(125, 211, 252, 0.8);
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.34);
  padding: 3.5px 8px;
  pointer-events: auto;
}
.soc-msg.is-compact.kind-catch {
  background: rgba(42, 24, 6, 0.88);
  border-left-color: #facc15;
}
.soc-msg.is-compact.kind-interact {
  background: rgba(44, 12, 24, 0.86);
  border-left-color: #fb7185;
}
.soc-msg.is-compact.kind-system {
  background: rgba(8, 22, 36, 0.82);
  border-left-color: #34d399;
}
.soc-msg.kind-catch {
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(250, 204, 21, 0.35);
  color: #fef08a;
  font-weight: 700;
}
.soc-msg.kind-interact {
  background: rgba(244, 63, 94, 0.14);
  color: #fecdd3;
}
.soc-msg.kind-system {
  color: #93c5fd;
  font-size: 10.8px;
}
.soc-msg-time {
  font-size: 9.5px;
  color: #64748b;
  margin-right: 5px;
  font-variant-numeric: tabular-nums;
}
.soc-msg-ico {
  margin-right: 4px;
}
.soc-msg-name {
  all: unset;
  font-weight: 800;
  color: #7dd3fc;
}
.soc-msg.kind-emote .soc-msg-name {
  color: #fde68a;
}
.soc-msg-name.clickable {
  cursor: pointer;
  text-decoration: underline dotted rgba(125, 211, 252, 0.5);
}
.soc-msg-name.clickable:hover {
  color: #fef08a;
}

.soc-quick-reacts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.soc-quick-reacts button {
  padding: 3px 7px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 23, 42, 0.8);
  color: #cbd5e1;
  font: inherit;
  font-size: 10.2px;
  font-weight: 700;
  cursor: pointer;
}
.soc-quick-reacts button:hover {
  border-color: rgba(250, 204, 21, 0.55);
  color: #fef9c3;
}

.soc-chat-form {
  display: flex;
  gap: 5px;
}
.soc-chat-input {
  flex: 1;
  min-width: 0;
  height: 32px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(15, 23, 42, 0.9);
  color: #f8fafc;
  font: inherit;
  font-size: 11.8px;
  outline: none;
}
.soc-chat-input:focus {
  border-color: #facc15;
  box-shadow: 0 0 0 2px rgba(250, 204, 21, 0.18);
}
.soc-chat-send {
  height: 32px;
  padding: 0 12px;
  border-radius: 10px;
  border: 1px solid rgba(250, 204, 21, 0.55);
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: #1c1004;
  font: inherit;
  font-size: 11.5px;
  font-weight: 900;
  cursor: pointer;
}
.soc-chat-send:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* ---- 3. ONLINE ROSTER & PLAYER INSPECT MODALS ---- */
.soc-backdrop {
  z-index: 48 !important;
}
.soc-roster-modal,
.soc-inspect-card {
  width: min(560px, 95vw);
  max-height: min(760px, 90vh);
  max-height: min(760px, 90dvh);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-radius: 22px;
  background: linear-gradient(180deg, rgba(10, 17, 34, 0.97), rgba(6, 11, 24, 0.99));
  border: 1px solid rgba(250, 204, 21, 0.32);
  box-shadow: 0 28px 80px rgba(0, 0, 0, 0.78), inset 0 1px 0 rgba(254, 240, 138, 0.18);
  color: #f8fafc;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}
.soc-inspect-card {
  width: min(650px, 95vw);
}

.soc-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 13px 16px;
  background: linear-gradient(180deg, rgba(250, 204, 21, 0.10), rgba(14, 165, 233, 0.04));
  border-bottom: 1px solid rgba(250, 204, 21, 0.18);
}
.soc-mh-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.soc-mh-ico {
  font-size: 22px;
  line-height: 1;
}
.soc-mh-svg {
  width: 34px;
  height: 34px;
  border-radius: 11px;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.26), rgba(20, 184, 166, 0.22));
  border: 1px solid rgba(125, 211, 252, 0.45);
  color: #bae6fd;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.soc-inspect-sub {
  display: flex !important;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px !important;
  margin-top: 4px !important;
}
.soc-inspect-title-pill {
  font-size: 10.5px;
  font-weight: 800;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(250, 204, 21, 0.45);
  white-space: nowrap;
}
.soc-inspect-status-pill {
  font-size: 10.5px;
  font-weight: 700;
  color: #cbd5e1;
  white-space: nowrap;
}
.soc-dist-chip {
  font-size: 9.8px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.14);
  border: 1px solid rgba(56, 189, 248, 0.28);
  color: #bae6fd;
  white-space: nowrap;
}
.soc-modal-head h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 900;
  color: #fef9c3;
  display: flex;
  align-items: center;
  gap: 8px;
}
.soc-modal-head small {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.2px;
  color: #cbd5e1;
  margin-top: 2px;
}
.soc-close-x {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid rgba(250, 204, 21, 0.36);
  background: rgba(15, 23, 42, 0.9);
  color: #fef3c7;
  font-weight: 900;
  cursor: pointer;
  flex-shrink: 0;
}
.soc-close-x:hover {
  border-color: #fde047;
  background: rgba(250, 204, 21, 0.24);
}

.soc-roster-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
  padding: 10px 14px 4px;
}
.soc-roster-tabs.is-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.soc-fr-hub-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(52, 211, 153, 0.36);
  font-size: 11.5px;
  color: #d1fae5;
}
.soc-roster-tabs button {
  min-height: 36px;
  padding: 6px 8px;
  border-radius: 11px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.72);
  color: #cbd5e1;
  font: inherit;
  font-size: 11.8px;
  font-weight: 800;
  line-height: 1.25;
  cursor: pointer;
}
.soc-roster-tabs button.on {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.28), rgba(20, 184, 166, 0.24));
  border-color: rgba(56, 189, 248, 0.65);
  color: #e0f2fe;
}

.soc-roster-body {
  padding: 10px 14px 12px;
  overflow-y: auto;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.soc-peer-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.soc-peer-row.is-self {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.16), rgba(15, 23, 42, 0.84));
  border-color: rgba(56, 189, 248, 0.36);
}
.soc-peer-av {
  position: relative;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 30%, #1e3a5f, #0f172a);
  border: 2px solid rgba(250, 204, 21, 0.45);
  overflow: hidden;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  cursor: pointer;
}
.soc-av-online {
  position: absolute;
  right: 1px;
  bottom: 1px;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #10b981;
  border: 1.5px solid #0f172a;
}
.soc-peer-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.soc-peer-top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.soc-peer-name-btn {
  all: unset;
  font-size: 13.2px;
  font-weight: 800;
  color: #f8fafc;
  cursor: pointer;
}
.soc-peer-name-btn:hover {
  color: #fef08a;
}
.soc-self-tag {
  font-size: 9.5px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.24);
  color: #bae6fd;
}
.soc-lv {
  font-size: 10px;
  font-weight: 900;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(250, 204, 21, 0.16);
  border: 1px solid rgba(250, 204, 21, 0.36);
  color: #fde68a;
}
.soc-lv-big {
  font-size: 11px;
  font-weight: 900;
  padding: 2px 8px;
  border-radius: 999px;
  background: linear-gradient(135deg, #f59e0b, #d97706);
  color: #1c1004;
}
.soc-map-tag {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 7px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
}
.soc-map-tag.here {
  background: rgba(16, 185, 129, 0.2);
  color: #a7f3d0;
}
.soc-peer-sub {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  font-size: 11px;
  color: #94a3b8;
}
.soc-title-chip {
  font-weight: 800;
}
.soc-peer-acts {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}
.soc-act-btn {
  height: 30px;
  padding: 0 9px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(30, 41, 59, 0.86);
  color: #f8fafc;
  font: inherit;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
}
.soc-act-btn:hover {
  border-color: rgba(250, 204, 21, 0.65);
  transform: translateY(-1px);
}
.soc-act-btn.go {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(125, 211, 252, 0.6);
  color: #ffffff;
}

.soc-empty-card {
  text-align: center;
  padding: 20px 16px;
  border-radius: 16px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px dashed rgba(148, 163, 184, 0.28);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
}
.soc-empty-ico {
  font-size: 28px;
}
.soc-empty-card b {
  font-size: 13.5px;
  color: #fef3c7;
}
.soc-empty-card p {
  margin: 0;
  font-size: 11.8px;
  line-height: 1.5;
  color: #94a3b8;
  max-width: 400px;
}
.soc-invite-btn {
  margin-top: 4px;
  padding: 8px 16px;
  border-radius: 999px;
  border: 1px solid rgba(125, 211, 252, 0.55);
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.soc-modal-foot {
  padding: 9px 14px;
  border-top: 1px solid rgba(250, 204, 21, 0.14);
  background: rgba(15, 23, 42, 0.65);
  font-size: 11px;
  color: #a7f3d0;
  text-align: center;
}

/* ---- 4. PLAYER INSPECT GRID ---- */
.soc-inspect-grid {
  display: grid;
  grid-template-columns: 230px minmax(0, 1fr);
  gap: 14px;
  padding: 14px 16px 16px;
  overflow-y: auto;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}
.soc-inspect-stage {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 248px;
  border-radius: 18px;
  background: radial-gradient(circle at 50% 42%, rgba(56, 189, 248, 0.18), rgba(15, 23, 42, 0.92));
  border: 1px solid rgba(125, 211, 252, 0.26);
  padding: 14px 10px 12px;
  overflow: hidden;
  box-sizing: border-box;
}
.soc-inspect-info {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.soc-stat-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}
.soc-stat-box {
  padding: 8px 6px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid rgba(148, 163, 184, 0.2);
  text-align: center;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2px;
  min-width: 0;
}
.soc-stat-box b {
  font-size: 13.5px;
  color: #fef08a;
  font-variant-numeric: tabular-nums;
}
.soc-stat-box small {
  font-size: 9.8px;
  line-height: 1.25;
  color: #94a3b8;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.soc-gear-card {
  padding: 9px 11px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.74);
  border: 1px solid rgba(148, 163, 184, 0.18);
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.soc-sec-lbl {
  font-size: 10.5px;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #fde68a;
}
.soc-gear-line {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}
.soc-gear-line span {
  color: #94a3b8;
  white-space: nowrap;
  flex-shrink: 0;
}
.soc-gear-line b {
  color: #f8fafc;
  text-align: right;
  min-width: 0;
}
.soc-muted {
  font-size: 11px;
  color: #94a3b8;
}
.soc-cos-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.soc-cos-chip {
  font-size: 10.8px;
  font-weight: 700;
  padding: 2.5px 8px;
  border-radius: 999px;
  background: rgba(30, 41, 59, 0.9);
  border: 1px solid color-mix(in srgb, var(--rar, #94a3b8) 55%, transparent);
  color: #f1f5f9;
}

.soc-action-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
  margin-top: auto;
}
.soc-big-act {
  height: 36px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  font: inherit;
  font-size: 12.2px;
  font-weight: 800;
  color: #ffffff;
  cursor: pointer;
  transition: transform 0.14s ease, filter 0.14s ease;
}
.soc-big-act:hover {
  transform: translateY(-1px);
  filter: brightness(1.08);
}
.soc-big-act.wave {
  background: linear-gradient(135deg, #0284c7, #0ea5e9);
}
.soc-big-act.heart {
  background: linear-gradient(135deg, #e11d48, #f43f5e);
}
.soc-big-act.chat {
  background: linear-gradient(135deg, #d97706, #f59e0b);
  color: #1c1004;
}
.soc-big-act.go {
  background: linear-gradient(135deg, #059669, #10b981);
}
.soc-friend-pill {
  font-size: 9.6px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.22);
  border: 1px solid rgba(52, 211, 153, 0.52);
  color: #a7f3d0;
}
.soc-sub-action-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.soc-sub-act {
  height: 31px;
  padding: 0 9px;
  white-space: nowrap;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.86);
  color: #e2e8f0;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
}
.soc-sub-act:hover:not(:disabled) {
  border-color: rgba(250, 204, 21, 0.65);
  color: #fef9c3;
}
.soc-sub-act.is-friend,
.soc-sub-act:disabled {
  border-color: rgba(52, 211, 153, 0.45);
  color: #a7f3d0;
  opacity: 0.85;
  cursor: default;
}

@media (max-width: 680px) {
  .soc-catch-banner {
    top: calc(52px + env(safe-area-inset-top));
    max-width: calc(100vw - 20px);
    padding: 5px 11px;
    font-size: 11px;
  }
  .soc-invite-stack {
    top: calc(88px + env(safe-area-inset-top));
    bottom: auto;
    width: calc(100vw - 20px);
  }
  body.chat-open .soc-invite-stack {
    top: calc(54px + env(safe-area-inset-top));
    bottom: auto;
  }
  .soc-invite-card {
    padding: 8px 9px;
    gap: 8px;
  }
  .soc-inv-av {
    width: 34px;
    height: 34px;
  }
  .soc-inv-head {
    font-size: 11.4px;
  }
  .soc-inv-body p {
    font-size: 10.6px;
  }
  .soc-inv-yes {
    min-height: 34px;
    padding: 0 11px;
    font-size: 11.2px;
  }
  .soc-inv-no {
    width: 34px;
    height: 34px;
  }
  .soc-chat-wrap {
    left: calc(10px + env(safe-area-inset-left));
    bottom: calc(68px + env(safe-area-inset-bottom));
    width: auto;
    max-width: calc(100vw - 20px);
  }
  .soc-chat-wrap.is-open {
    left: calc(8px + env(safe-area-inset-left));
    right: calc(8px + env(safe-area-inset-right));
    bottom: calc(8px + env(safe-area-inset-bottom));
    width: auto;
    max-width: none;
  }
  .soc-chat-box {
    max-height: calc(100dvh - 20px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  }
  .soc-chat-log {
    max-height: min(160px, 34dvh);
  }
  .soc-chat-input {
    font-size: 16px;
    height: 38px;
  }
  .soc-chat-send {
    height: 38px;
    padding: 0 14px;
    font-size: 12px;
  }
  .soc-mini-btn {
    min-height: 32px;
    min-width: 32px;
    padding: 0 8px;
  }
  .soc-close-x {
    width: 36px;
    height: 36px;
  }
  .soc-chat-wrap.is-idle .soc-idle-feed {
    display: none;
  }
  .soc-idle-bar {
    flex-wrap: wrap;
    gap: 5px;
  }
  .soc-chat-pill {
    height: 34px;
    padding: 0 10px;
  }
  .soc-roster-mini,
  .soc-p8-mini-btn {
    height: 34px;
  }
  .soc-chat-pill-txt,
  .soc-chat-kbd {
    display: none;
  }
  .soc-p8-pop {
    width: min(306px, calc(100vw - 20px));
    max-height: min(320px, calc(100dvh - 210px));
    overflow-y: auto;
    touch-action: pan-y;
    overscroll-behavior: contain;
  }
  .soc-p8-pop-head button {
    width: 32px;
    height: 32px;
  }
  .soc-roster-tabs button {
    font-size: 11px;
    padding: 7px 6px;
    min-height: 34px;
  }
  .soc-peer-row {
    flex-wrap: wrap;
    gap: 8px;
    padding: 9px 10px;
  }
  .soc-peer-info {
    flex: 1 1 150px;
    min-width: 0;
  }
  .soc-peer-acts {
    width: 100%;
    justify-content: flex-end;
    flex-wrap: wrap;
    gap: 5px;
  }
  .soc-act-btn {
    height: 34px;
    padding: 0 10px;
  }
  .soc-inspect-grid {
    grid-template-columns: 1fr;
    gap: 10px;
    padding: 12px;
  }
  .soc-inspect-stage {
    min-height: 196px;
    padding: 10px 8px 8px;
  }
  .soc-sub-action-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .soc-sub-act {
    height: 36px;
    font-size: 11px;
    padding: 0 7px;
  }
}

@media (pointer: coarse) {
  .soc-chat-kbd {
    display: none;
  }
  .soc-chat-wrap.is-idle {
    left: calc(10px + env(safe-area-inset-left));
    bottom: calc(172px + env(safe-area-inset-bottom));
    width: auto;
  }
  .soc-chat-wrap.is-idle .soc-idle-feed {
    display: none;
  }
}

@media (max-height: 500px) {
  .soc-chat-wrap.is-idle {
    left: calc(12px + env(safe-area-inset-left));
    bottom: calc(104px + env(safe-area-inset-bottom));
    width: auto;
  }
  .soc-chat-wrap.is-idle .soc-idle-feed,
  .soc-chat-pill-txt,
  .soc-chat-kbd {
    display: none;
  }
  .soc-chat-wrap.is-open {
    left: calc(10px + env(safe-area-inset-left));
    right: calc(10px + env(safe-area-inset-right));
    bottom: calc(6px + env(safe-area-inset-bottom));
    width: auto;
    max-width: 520px;
  }
  .soc-chat-box {
    max-height: calc(100dvh - 14px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    padding: 7px 9px;
    gap: 5px;
  }
  .soc-chat-log {
    max-height: min(110px, 32dvh);
  }
  .soc-p8-pop {
    max-height: calc(100dvh - 120px);
    overflow-y: auto;
    touch-action: pan-y;
  }
  .soc-invite-stack {
    top: calc(46px + env(safe-area-inset-top));
    bottom: auto;
  }
  .soc-roster-modal,
  .soc-inspect-card {
    max-height: calc(100dvh - 12px);
  }
}

/* ==================== PHASE 8: CO-OP PARTY, LIVE PVP & FESTIVAL CONTROLS ==================== */
.soc-invite-card.is-pvp {
  pointer-events: auto;
  border-color: rgba(251, 146, 60, 0.72);
  box-shadow: 0 12px 32px rgba(234, 88, 12, 0.28);
}
.soc-invite-card.is-party {
  pointer-events: auto;
  border-color: rgba(52, 211, 153, 0.72);
  box-shadow: 0 12px 32px rgba(16, 185, 129, 0.24);
}
.soc-inv-loc.is-pvp { color: #fed7aa; background: rgba(234, 88, 12, 0.28); }
.soc-inv-loc.is-party { color: #a7f3d0; background: rgba(16, 185, 129, 0.24); }
.soc-inv-yes.is-pvp {
  background: linear-gradient(135deg, #fb923c, #ea580c);
  color: #fffbeb;
}
.soc-inv-yes.is-party {
  background: linear-gradient(135deg, #34d399, #10b981);
  color: #052e16;
}

.soc-p8-mini-btn {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 32px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1.5px solid #d4a664;
  background: rgba(255, 251, 240, 0.94);
  color: #3a2415;
  font-family: var(--font-ui);
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(42, 26, 12, 0.18);
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}
.soc-p8-mini-btn:hover {
  transform: translateY(-1px);
  background: #fffdf7;
  border-color: #c28735;
}
.soc-p8-mini-btn.is-on {
  border-color: #10b981;
  background: linear-gradient(180deg, #ecfdf5, #d1fae5);
  color: #065f46;
}
.soc-p8-mini-btn.is-fest.is-on {
  border-color: #f59e0b;
  background: linear-gradient(180deg, #fffbeb, #fef3c7);
  color: #92400e;
}
.soc-p8-mini-btn.is-ready {
  border-color: #f59e0b;
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #3b2007;
  animation: ghRadarPulse 1.6s ease-in-out infinite;
}

.soc-p8-pop {
  pointer-events: auto;
  width: min(306px, calc(100vw - 24px));
  padding: 10px 11px;
  border-radius: 15px;
  background: rgba(9, 18, 36, 0.96);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1.5px solid rgba(52, 211, 153, 0.48);
  box-shadow: 0 16px 38px rgba(2, 6, 23, 0.62);
  color: #f1f5f9;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 6px;
}
.soc-p8-pop.is-fest {
  border-color: rgba(250, 204, 21, 0.52);
}

.soc-p8-pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  color: #ffffff;
}
.soc-p8-pop-head button {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(15, 23, 42, 0.8);
  color: #cbd5e1;
  font-size: 11px;
  cursor: pointer;
}

.soc-p8-party-empty p {
  margin: 0 0 8px;
  font-size: 11.5px;
  color: #cbd5e1;
  line-height: 1.4;
}

.soc-p8-party-body {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.soc-p8-party-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
}
.soc-p8-buff {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.22);
  color: #6ee7b7;
  font-weight: 800;
}
.soc-p8-cnt { color: #94a3b8; font-weight: 800; }

.soc-p8-members {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.soc-p8-mem {
  padding: 3px 7px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.2);
  font-size: 11px;
  font-weight: 700;
  color: #f8fafc;
}
.soc-p8-mem em {
  font-style: normal;
  color: #7dd3fc;
  margin-left: 3px;
}

.soc-p8-goal {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.soc-p8-goal-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10.5px;
  color: #cbd5e1;
}
.soc-p8-goal-top b { color: #fde68a; }
.soc-p8-bar {
  height: 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.78);
  overflow: hidden;
}
.soc-p8-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #10b981, #fde047);
  transition: width 0.25s ease;
}

.soc-p8-acts {
  display: flex;
  align-items: center;
  gap: 6px;
}

.soc-p8-live-bless {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 5px 8px;
  border-radius: 9px;
  background: rgba(250, 204, 21, 0.16);
  border: 1px solid rgba(250, 204, 21, 0.42);
  font-size: 11px;
  color: #fef08a;
}
.soc-p8-live-bless em { font-style: normal; font-weight: 900; }

.soc-p8-bless-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.soc-p8-bless-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.soc-p8-br-info { min-width: 0; }
.soc-p8-br-info b { display: block; font-size: 11.5px; color: #ffffff; }
.soc-p8-br-info b em { font-style: normal; color: #fde68a; }
.soc-p8-br-info small { font-size: 10px; color: #94a3b8; }

.soc-p8-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 6px 11px;
  border-radius: 9px;
  border: 1px solid transparent;
  font-size: 11.5px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
}
.soc-p8-btn.is-em { background: linear-gradient(135deg, #34d399, #10b981); color: #052e16; flex: 1; }
.soc-p8-btn.is-gold { background: linear-gradient(135deg, #fde047, #f59e0b); color: #0f172a; flex: 1; }
.soc-p8-btn.is-sky { background: linear-gradient(135deg, #38bdf8, #0284c7); color: #ffffff; flex: 1; }
.soc-p8-btn.is-ghost { background: rgba(15, 23, 42, 0.8); border-color: rgba(148, 163, 184, 0.28); color: #cbd5e1; }
.soc-p8-btn.is-xs { padding: 4px 9px; font-size: 11px; flex: 0 0 auto; }

.soc-roster-party-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin: 0 14px 8px;
  padding: 8px 11px;
  border-radius: 12px;
  background: linear-gradient(90deg, rgba(16, 185, 129, 0.18), rgba(15, 23, 42, 0.85));
  border: 1px solid rgba(52, 211, 153, 0.36);
  font-size: 11.5px;
  color: #d1fae5;
}
.soc-rpb-acts { display: flex; align-items: center; gap: 6px; }
.soc-rpb-acts .soc-p8-btn { flex: 0 0 auto; }

.soc-act-btn.is-pvp {
  border-color: rgba(251, 146, 60, 0.52);
  background: rgba(234, 88, 12, 0.22);
  color: #ffedd5;
}
.soc-act-btn.is-party {
  border-color: rgba(52, 211, 153, 0.48);
  background: rgba(16, 185, 129, 0.18);
  color: #a7f3d0;
}
.soc-sub-act.is-pvp {
  border-color: rgba(251, 146, 60, 0.56);
  background: rgba(234, 88, 12, 0.24);
  color: #ffedd5;
}
.soc-sub-act.is-party {
  border-color: rgba(52, 211, 153, 0.52);
  background: rgba(16, 185, 129, 0.2);
  color: #a7f3d0;
}
@media (max-width: 680px) {
  .soc-invite-card {
    flex-wrap: wrap;
  }
  .soc-inv-acts {
    width: 100%;
    justify-content: flex-end;
  }
  .soc-p8-mini-btn {
    height: 34px;
  }
  .soc-p8-pop {
    width: min(306px, calc(100vw - 20px));
    max-height: min(290px, calc(100dvh - 235px));
    overflow-y: auto;
    touch-action: pan-y;
    -webkit-overflow-scrolling: touch;
    overscroll-behavior: contain;
  }
  .soc-p8-pop-head button {
    width: 32px;
    height: 32px;
  }
  .soc-p8-btn {
    min-height: 34px;
  }
}
@media (max-height: 500px) {
  .soc-p8-pop {
    max-height: calc(100dvh - 160px);
    overflow-y: auto;
    touch-action: pan-y;
  }
}
`;
