import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { TitleBadge } from './TitleBadge';
import { lookOf, type AvatarLook, type HairStyle } from '../art/avatar';
import { isPlayableChibiId, type PlayableChibiId } from '../art/chibiSprites';
import { heroLook } from '../art/heroLook';
import { formatEventCountdown, formatLongCountdown, getTimedMapStatus, isTimedMap } from '../game/config/events';
import {
  PARTY_MAX_MEMBERS,
  ROOM_BLESSINGS,
  ROOM_BLESSING_BY_ID,
  getPartyBonusSummary,
} from '../game/config/phase8Features';
import { TITLE_BY_ID } from '../game/config/titles';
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
  broadcastRoomBlessing,
  claimCurrentPartyChest,
  clearUnreadChat,
  createParty,
  declinePartyInvite,
  inviteToParty,
  leaveParty,
  pushAllDebounced,
  respondFishingInvite,
  sendFishingInvite,
  sendRoomChat,
  useOnline,
  type FishingInvite,
  type OnlinePlayerAppearance,
  type OnlinePlayerBroadcast,
  type RoomChatMessage,
} from '../services/online';
import {
  acceptFriendRequest,
  removeFriend,
  sendFriendRequest,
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
import { PlayerInspectModal } from './PlayerInspectModal';

const MAP_META: Record<TownMapId, { icon: string; name: string }> = {
  lake: { icon: '🏞️', name: 'Vịnh Thanh Bình' },
  coral_island: { icon: '🏝️', name: 'Quần Đảo San Hô' },
  lantern_town: { icon: '🏮', name: 'Cổ Trấn Hoa Đăng' },
  aurora_fjord: { icon: '🌌', name: 'Vịnh Cực Quang' },
  sunset_mirage: { icon: '🌅', name: 'Đảo Ảo Ảnh Hoàng Hôn' },
  starfall_abyss: { icon: '🌠', name: 'Đầm Tinh Vân Sao Băng' },
};

type SocialHubTab = 'chat' | 'online' | 'party' | 'festival';

function normalizeMap(raw?: string | null): TownMapId {
  if (raw === 'coral_island') return 'coral_island';
  if (raw === 'lantern_town') return 'lantern_town';
  if (raw === 'aurora_fjord') return 'aurora_fjord';
  if (raw === 'sunset_mirage') return 'sunset_mirage';
  if (raw === 'starfall_abyss') return 'starfall_abyss';
  return 'lake';
}

const appearanceLookCache = new Map<string, AvatarLook>();

function lookFromAppearance(app?: Partial<OnlinePlayerAppearance> | null): AvatarLook {
  const safe = app ?? {};
  const key = JSON.stringify(safe);
  const cached = appearanceLookCache.get(key);
  if (cached) return cached;
  if (appearanceLookCache.size >= 64) {
    const oldest = appearanceLookCache.keys().next().value;
    if (oldest !== undefined) appearanceLookCache.delete(oldest);
  }
  const built = lookOf({
    chibiId: isPlayableChibiId(safe.chibiId) ? safe.chibiId : 'm_angler',
    gender: safe.gender === 'f' ? 'f' : 'm',
    skin: safe.skin ?? 1,
    hair: safe.hair ?? 0,
    hairStyle: (safe.hairStyle || 'short') as HairStyle,
    eyes: safe.eyes ?? 0,
    eyeStyle: safe.eyeStyle || 'sparkle',
    cloth: safe.cloth ?? 0,
    armor: null,
    cosmetics: {
      hat: safe.cosmetics?.hat ?? null,
      top: safe.cosmetics?.top ?? null,
      bottom: safe.cosmetics?.bottom ?? null,
      shoes: safe.cosmetics?.shoes ?? null,
      neck: safe.cosmetics?.neck ?? null,
      ear: safe.cosmetics?.ear ?? null,
      face: safe.cosmetics?.face ?? null,
      back: safe.cosmetics?.back ?? null,
      wings: safe.cosmetics?.wings ?? null,
      pet: safe.cosmetics?.pet ?? null,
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

  const [hubOpen, setHubOpen] = useState(false);
  const [hubTab, setHubTab] = useState<SocialHubTab>('chat');
  const [chatInput, setChatInput] = useState('');
  const [rosterTab, setRosterTab] = useState<'room' | 'world'>('room');
  const [fullInspectTarget, setFullInspectTarget] = useState<{
    userId: string;
    hint?: Partial<PublicAnglerSummary>;
    livePeer?: OnlinePlayerBroadcast | null;
  } | null>(null);
  const [busyFriendId, setBusyFriendId] = useState<string | null>(null);
  const [catchBanner, setCatchBanner] = useState<{ text: string; at: number; rarity?: string } | null>(null);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const hubOpenRef = useRef(hubOpen);
  const hubTabRef = useRef(hubTab);
  hubOpenRef.current = hubOpen;
  hubTabRef.current = hubTab;

  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const popoverPanelRef = useRef<HTMLDivElement>(null);
  const catchTimerRef = useRef<number>();
  const lastAlertAtRef = useRef<number>(0);
  const lastInviteIdRef = useRef<string>('');

  const closeHub = () => {
    inputRef.current?.blur();
    setHubOpen(false);
    bus.emit('typing', false);
  };

  const openHub = (targetTab: SocialHubTab, focusChat = false) => {
    setFullInspectTarget(null);
    setHubTab(targetTab);
    setHubOpen(true);
    window.dispatchEvent(new CustomEvent('htb:popover-open', { detail: { source: 'social_hub' } }));
    if (targetTab === 'chat') {
      clearUnreadChat();
      if (focusChat) {
        window.setTimeout(() => inputRef.current?.focus(), 25);
      }
    } else {
      inputRef.current?.blur();
      bus.emit('typing', false);
      if (targetTab === 'online') {
        void useSocialStore.getState().refreshAll({ silent: true });
      }
    }
  };

  const openUnifiedInspect = (
    userId: string,
    hint?: Partial<PublicAnglerSummary>,
    explicitPeer?: OnlinePlayerBroadcast | null,
  ) => {
    const livePeer = explicitPeer ?? useOnline.getState().peers.find((p) => p.userId === userId) ?? null;
    closeHub();
    setFullInspectTarget({ userId, hint, livePeer });
  };

  const storeFriends = useSocialStore((s) => s.friends);
  const storeIncoming = useSocialStore((s) => s.incoming);
  const storeOutgoing = useSocialStore((s) => s.outgoing);

  const friendStatusMap = useMemo(() => {
    const next: Record<string, FriendStatus> = {};
    for (const f of storeFriends) next[f.userId] = 'accepted';
    for (const f of storeIncoming) next[f.userId] = 'pending_received';
    for (const f of storeOutgoing) next[f.userId] = 'pending_sent';
    return next;
  }, [storeFriends, storeIncoming, storeOutgoing]);

  useEffect(() => {
    const isChatting = hubOpen && hubTab === 'chat';
    document.body.classList.toggle('chat-open', isChatting);
    window.dispatchEvent(new CustomEvent('htb:social-hub-state', { detail: { open: hubOpen } }));
    return () => {
      document.body.classList.remove('chat-open');
    };
  }, [hubOpen, hubTab]);

  const wasSocialModalRef = useRef(false);
  useEffect(() => {
    const modalOpen = Boolean(fullInspectTarget);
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
  }, [fullInspectTarget]);

  // Bấm bên ngoài popover Phòng → tự đóng gọn, không cản thao tác bản đồ
  useEffect(() => {
    if (!hubOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement | null;
      if (!t) return;
      if (popoverPanelRef.current?.contains(t)) return;
      if (t.closest('[data-social-hub-trigger]')) return;
      closeHub();
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, [hubOpen]);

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

  // Lắng nghe nút Phòng trên HUD + sự kiện mở thẻ người chơi, chat, online từ WorldScene & HUD
  useEffect(() => {
    const offInspect = bus.on('inspect_player', (uid) => {
      if (!uid) {
        setFullInspectTarget(null);
        return;
      }
      openUnifiedInspect(uid);
    });
    const offChat = bus.on('open_chat', (opts) => {
      if (opts?.prefill) setChatInput(opts.prefill);
      openHub('chat', opts?.focus !== false);
    });
    const offRoster = bus.on('open_online_list', (val) => {
      if (val === false) {
        if (hubOpenRef.current && hubTabRef.current === 'online') closeHub();
        return;
      }
      if (val === true) {
        openHub('online', false);
        return;
      }
      if (hubOpenRef.current && hubTabRef.current === 'online') {
        closeHub();
      } else {
        openHub('online', false);
      }
    });
    const offPanel = bus.on('panel', () => {
      closeHub();
      setFullInspectTarget(null);
    });
    const offFriendsTab = bus.on('friends_tab', () => {
      closeHub();
      setFullInspectTarget(null);
    });
    const offPhoto = bus.on('photomode', (ev) => {
      if (ev.active) {
        closeHub();
        setFullInspectTarget(null);
      }
    });
    const onPopoverOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ source?: string }>).detail;
      if (detail?.source === 'more') {
        closeHub();
      }
    };
    const onSocialHub = (ev: Event) => {
      const detail = (ev as CustomEvent<{ tab?: 'toggle' | SocialHubTab }>).detail;
      const req = detail?.tab ?? 'toggle';
      if (req === 'toggle') {
        if (hubOpenRef.current) {
          closeHub();
        } else {
          const nextTab: SocialHubTab =
            useOnline.getState().unreadChat > 0 ? 'chat' : hubTabRef.current;
          openHub(nextTab, false);
        }
        return;
      }
      openHub(req, req === 'chat');
    };
    window.addEventListener('htb:popover-open', onPopoverOpen);
    window.addEventListener('htb:social-hub', onSocialHub);
    return () => {
      offInspect();
      offChat();
      offRoster();
      offPanel();
      offFriendsTab();
      offPhoto();
      window.removeEventListener('htb:popover-open', onPopoverOpen);
      window.removeEventListener('htb:social-hub', onSocialHub);
    };
  }, []);

  // Cuộn mượt xuống tin nhắn mới nhất khi tab Chat mở
  useEffect(() => {
    if (hubOpen && hubTab === 'chat' && logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
      clearUnreadChat();
    }
  }, [hubOpen, hubTab, chatMessages.length]);

  // Phím tắt toàn cục: Enter mở/focus Chat Phòng, U bật/tắt tab Online, Esc đóng
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = Boolean(
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable),
      );

      if (e.key === 'Escape') {
        if (document.querySelector('.pim-backdrop')) return;
        if (hubOpen) {
          e.stopPropagation();
          closeHub();
          return;
        }
      }

      if (isInput || e.ctrlKey || e.metaKey || e.altKey) return;
      if (document.body.classList.contains('photo-mode-active')) return;
      if (document.querySelector('.panel-backdrop, .backdrop, .dialog-backdrop, .fish-hud, .pim-backdrop')) return;

      if (e.code === 'Enter') {
        e.preventDefault();
        openHub('chat', true);
        return;
      }

      if (e.code === 'KeyU') {
        e.preventDefault();
        sfx.open();
        if (hubOpen && hubTab === 'online') {
          closeHub();
        } else {
          openHub('online', false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hubOpen, hubTab]);

  // Đảm bảo mở khóa điều khiển bàn phím khi unmount
  useEffect(() => {
    return () => bus.emit('typing', false);
  }, []);

  const handleSubmitChat = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed) {
      closeHub();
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
        closeHub();
        setFullInspectTarget(null);
        bus.emit('panel', 'map');
        return;
      }
    }
    const tx = Math.max(2, Math.round(peer.x / T));
    const ty = Math.max(2, Math.round(peer.y / T));
    sfx.open();
    closeHub();
    setFullInspectTarget(null);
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
        closeHub();
        bus.emit('panel', 'events');
        return;
      }
    }
    const info = MAPS[targetMap];
    const destX = typeof tx === 'number' && tx >= 2 ? tx : info.spawn[0];
    const destY = typeof ty === 'number' && ty >= 2 ? ty : info.spawn[1];
    sfx.open();
    closeHub();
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
    closeHub();
    setFullInspectTarget(null);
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
      useGame.getState().toast('📋 Hãy sao chép đường dẫn để rủ bạn bè vào chơi cùng!');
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

  const curMap = normalizeMap(worldInfo.map);
  const gSelf = useGame((s) => s.game);
  const nowTick = useGame((s) => s.now);
  const applyGame = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);
  const recentIdleMsgs = useMemo(
    () => chatMessages.filter((m) => nowTick - m.at < 7500).slice(-2),
    [chatMessages, nowTick],
  );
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
    closeHub();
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
                  openUnifiedInspect(m.userId);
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

      {/* ==================== 1B. THẺ LỜI MỜI RỦ CÂU / TỔ ĐỘI ==================== */}
      {(pendingInvites.length > 0 || incomingPartyInvite) && (
        <div className="soc-invite-stack" role="region" aria-label="Thông báo lời mời trực tuyến">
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

      {/* ==================== 2. TIN NHẮN LƯỚT MỜ TỰ TẮT (0 CHẮN THAO TÁC) ==================== */}
      {!hubOpen && recentIdleMsgs.length > 0 && (
        <div className="soc-idle-feed" aria-live="polite">
          {recentIdleMsgs.map((m) => renderChatLine(m, true))}
        </div>
      )}

      {/* ==================== 2B. POPOVER CỘNG ĐỒNG 4 TAB (PHÒNG: CHAT · ONLINE · TỔ ĐỘI · PHÁO HOA) ==================== */}
      {hubOpen && (
        <div
          ref={popoverPanelRef}
          className={`soc-popover-panel is-tab-${hubTab}`}
          role="dialog"
          aria-label="Phòng và Cộng Đồng"
        >
          <div className="soc-hub-box">
            {/* Thanh tiêu đề nhỏ gọn */}
            <div className="soc-hub-head">
              <div className="soc-chat-title">
                <i className={`soc-dot ${roomStatus === 'connected' ? 'on' : roomStatus === 'connecting' ? 'wait' : 'off'}`} />
                <b>{MAP_META[curMap].icon} {MAP_META[curMap].name}</b>
                <span className="soc-chat-cnt">{peers.length + 1} tại đây</span>
              </div>
              <button
                type="button"
                className="soc-mini-btn"
                onClick={() => {
                  sfx.click();
                  closeHub();
                }}
                aria-label="Đóng bảng Phòng"
              >
                ✕
              </button>
            </div>

            {/* Thanh 4 tab rõ ràng tiếng Việt */}
            <div className="soc-hub-tabs" role="tablist" aria-label="Mục cộng đồng phòng">
              <button
                type="button"
                role="tab"
                aria-selected={hubTab === 'chat'}
                className={`soc-hub-tab ${hubTab === 'chat' ? 'on' : ''}`}
                onClick={() => {
                  sfx.click();
                  openHub('chat', false);
                }}
              >
                <span>💬 Chat</span>
                {unreadChat > 0 && hubTab !== 'chat' && (
                  <em className="soc-tab-badge is-red">{unreadChat > 9 ? '9+' : unreadChat}</em>
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={hubTab === 'online'}
                className={`soc-hub-tab ${hubTab === 'online' ? 'on' : ''}`}
                onClick={() => {
                  sfx.click();
                  openHub('online', false);
                }}
              >
                <span>🟢 Online ({peers.length + 1})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={hubTab === 'party'}
                className={`soc-hub-tab ${hubTab === 'party' ? 'on' : ''}`}
                onClick={() => {
                  sfx.click();
                  openHub('party', false);
                }}
              >
                <span>{party?.chestReady ? '🎁' : '🤝'} Tổ Đội</span>
                {party && (
                  <em className={`soc-tab-badge ${party.chestReady ? 'is-gold' : 'is-em'}`}>
                    {party.members.length}/{PARTY_MAX_MEMBERS}
                  </em>
                )}
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={hubTab === 'festival'}
                className={`soc-hub-tab ${hubTab === 'festival' ? 'on' : ''}`}
                onClick={() => {
                  sfx.click();
                  openHub('festival', false);
                }}
              >
                <span>🎆 Pháo Hoa</span>
                {totalBlessingItems > 0 && (
                  <em className="soc-tab-badge is-amber">{totalBlessingItems > 99 ? '99+' : totalBlessingItems}</em>
                )}
              </button>
            </div>

            {/* Nội dung từng tab */}
            <div className="soc-hub-body">
              {/* ---- TAB 1: 💬 CHAT PHÒNG ---- */}
              {hubTab === 'chat' && (
                <div className="soc-tab-pane is-chat">
                  <div className="soc-chat-log" ref={logRef}>
                    {chatMessages.length === 0 ? (
                      <div className="soc-chat-empty">
                        🌊 Bến câu đang yên bình — gửi lời chào để trò chuyện cùng mọi người nhé!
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

              {/* ---- TAB 3: 🤝 TỔ ĐỘI ---- */}
              {hubTab === 'party' && (
                <div className="soc-tab-pane is-party">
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
                              openHub('online', false);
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

              {/* ---- TAB 4: 🎆 PHÁO HOA & LỄ HỘI PHÒNG ---- */}
              {hubTab === 'festival' && (
                <div className="soc-tab-pane is-fest">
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

              {/* ---- TAB 2: 🟢 ONLINE (MAP NÀY · THẾ GIỚI — Bạn Bè quản lý cố định ở nút riêng trên HUD) ---- */}
              {hubTab === 'online' && (
                <div className="soc-tab-pane is-online">
                  <div className="soc-roster-tabs is-compact">
                    <button
                      type="button"
                      className={rosterTab === 'room' ? 'on' : ''}
                      onClick={() => {
                        sfx.click();
                        setRosterTab('room');
                      }}
                    >
                      📍 Map ({peers.length + 1})
                    </button>
                    <button
                      type="button"
                      className={rosterTab === 'world' ? 'on' : ''}
                      onClick={() => {
                        sfx.click();
                        setRosterTab('world');
                      }}
                    >
                      🌍 Thế giới ({totalOnline})
                    </button>
                  </div>

                  {ONLINE && (worldPlayers.length > 0 || peers.length > 0) && (
                    <button
                      type="button"
                      className="soc-call-all-btn"
                      onClick={() => {
                        sfx.open();
                        sendFishingInvite('all', 'mọi người');
                      }}
                    >
                      📣 Rủ Mọi Người Tới Câu Cùng (+8% Buff)
                    </button>
                  )}

                  <div className="soc-roster-body is-compact">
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
                      </div>
                      <div className="soc-peer-sub">
                        {selfTitle && <TitleBadge title={selfTitle} size="xs" />}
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
                          ? 'Mời bạn bè tham gia để gặp mặt, câu cá, đốt lửa trại và thưởng nhạc cùng nhau!'
                          : 'Hiện chưa có cần thủ nào khác quanh đây.'}
                      </p>
                      {ONLINE && (
                        <button type="button" className="soc-invite-btn" onClick={handleCopyInvite}>
                          {copiedInvite ? '✅ Đã chép link mời!' : '🔗 Chép link mời bạn bè'}
                        </button>
                      )}
                    </div>
                  ) : (
                    peers.map((peer) => {
                      const look = lookFromAppearance(peer.appearance);
                      const chibiId: PlayableChibiId = isPlayableChibiId(peer.appearance?.chibiId)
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
                          <div className="soc-peer-av" onClick={() => openUnifiedInspect(peer.userId, undefined, peer)}>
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
                                  openUnifiedInspect(peer.userId, undefined, peer);
                                }}
                              >
                                {peer.name}
                              </button>
                              {friendStatusMap[peer.userId] === 'accepted' && (
                                <span className="soc-friend-pill">💚 Bạn bè</span>
                              )}
                            </div>
                            <div className="soc-peer-sub">
                              {tDef && <TitleBadge title={tDef} size="xs" />}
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
                                openUnifiedInspect(peer.userId, undefined, peer);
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
              ) : (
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
                        <span className="soc-map-tag here">
                          {MAP_META[curMap].icon} {MAP_META[curMap].name}
                        </span>
                      </div>
                      <div className="soc-peer-sub">
                        {selfTitle && <TitleBadge title={selfTitle} size="xs" />}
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
                              openUnifiedInspect(wp.userId, wpHint, livePeer);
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
                                  openUnifiedInspect(wp.userId, wpHint, livePeer);
                                }}
                              >
                                {wp.name}
                              </button>
                              {fSt === 'accepted' && <span className="soc-friend-pill">💚 Bạn</span>}
                              <span className={`soc-map-tag ${sameMap ? 'here' : ''}`}>
                                {mMeta.icon} {mMeta.name}
                              </span>
                            </div>
                            <div className="soc-peer-sub">
                              {tDef && <TitleBadge title={tDef} size="xs" />}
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
              )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. THẺ XEM HỒ SƠ ĐỐI PHƯƠNG HỢP NHẤT (TỨC THÌ 0ms) ==================== */}
      {fullInspectTarget && (
        <PlayerInspectModal
          targetId={fullInspectTarget.userId}
          fallbackHint={fullInspectTarget.hint}
          livePeer={fullInspectTarget.livePeer}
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

/* ---- 2. UNIFIED 4-TAB COMMUNITY POPOVER (PHÒNG) + CLICK-THROUGH IDLE FEED ---- */
.soc-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
}
.soc-dot.on {
  background: #10b981;
  box-shadow: 0 0 7px rgba(16, 185, 129, 0.85);
}
.soc-dot.wait {
  background: #f59e0b;
  box-shadow: 0 0 7px rgba(245, 158, 11, 0.85);
}
.soc-dot.off {
  background: #94a3b8;
}

/* Unified Fixed Community Popover Anchor (Opens left of Top-Right HUD column on Desktop/Landscape, cleanly under HUD on Portrait) */
.soc-popover-panel {
  position: fixed;
  top: calc(14px + env(safe-area-inset-top));
  right: calc(228px + 24px + env(safe-area-inset-right));
  left: auto;
  bottom: auto;
  z-index: 45;
  width: min(372px, calc(100vw - 268px - env(safe-area-inset-left) - env(safe-area-inset-right)));
  max-height: calc(100dvh - 28px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  display: flex;
  flex-direction: column;
  pointer-events: auto;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}

/* Ephemeral Auto-Fading Chat Preview (Strictly click-through, bottom-left edge on Desktop only) */
.soc-idle-feed {
  position: fixed;
  left: calc(14px + env(safe-area-inset-left));
  bottom: calc(14px + env(safe-area-inset-bottom));
  z-index: 19;
  display: flex;
  flex-direction: column;
  gap: 3px;
  width: min(280px, calc(100vw - 32px));
  pointer-events: none !important;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}

.soc-hub-box {
  pointer-events: auto;
  width: 100%;
  max-height: inherit;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 11px;
  border-radius: 18px;
  background: linear-gradient(180deg, rgba(10, 18, 34, 0.96), rgba(6, 12, 24, 0.98));
  backdrop-filter: blur(20px) saturate(150%);
  -webkit-backdrop-filter: blur(20px) saturate(150%);
  border: 1.5px solid rgba(250, 204, 21, 0.40);
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.12);
  color: #f8fafc;
  overflow: hidden;
  animation: socPop 0.15s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes socPop {
  from { opacity: 0; transform: translateX(8px) scale(0.97); }
  to { opacity: 1; transform: translateX(0) scale(1); }
}

.soc-hub-head {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.soc-hub-tabs {
  flex-shrink: 0;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 4px;
  padding: 3px;
  border-radius: 12px;
  background: rgba(2, 8, 22, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.18);
  overflow-x: auto;
  scrollbar-width: none;
}
.soc-hub-tabs::-webkit-scrollbar {
  display: none;
}

.soc-hub-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  height: 30px;
  padding: 0 4px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: #cbd5e1;
  font: inherit;
  font-size: 10.4px;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}
.soc-hub-tab:hover {
  background: rgba(30, 41, 59, 0.75);
  color: #ffffff;
}
.soc-hub-tab.on {
  background: linear-gradient(135deg, #fde047 0%, #f59e0b 100%);
  border-color: #fef9c3;
  color: #1c1002;
  box-shadow: 0 2px 10px rgba(245, 158, 11, 0.36);
}
.soc-tab-badge {
  position: absolute;
  top: -5px;
  right: -2px;
  min-width: 14px;
  height: 14px;
  padding: 0 3px;
  border-radius: 999px;
  border: 1.5px solid #0b1326;
  font-style: normal;
  font-size: 8px;
  font-weight: 900;
  line-height: 11px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.soc-tab-badge.is-red { background: #e11d48; color: #ffffff; }
.soc-tab-badge.is-em { background: #059669; color: #ffffff; }
.soc-tab-badge.is-gold { background: linear-gradient(135deg, #f59e0b, #ea580c); color: #fffbeb; }
.soc-tab-badge.is-amber { background: #d97706; color: #fffbeb; }

.soc-hub-body {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
  scrollbar-color: rgba(250, 204, 21, 0.3) transparent;
}

.soc-tab-pane {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.soc-roster-tabs.is-compact {
  padding: 0;
  gap: 4px;
}
.soc-roster-tabs.is-compact button {
  min-height: 29px;
  padding: 4px 5px;
  font-size: 10.6px;
  border-radius: 9px;
}
.soc-roster-body.is-compact {
  padding: 0;
  gap: 6px;
  max-height: min(260px, 42dvh);
}
.soc-roster-body.is-compact .soc-peer-row {
  flex-wrap: wrap;
  gap: 7px;
  padding: 7px 9px;
  border-radius: 12px;
}
.soc-roster-body.is-compact .soc-peer-av {
  width: 34px;
  height: 34px;
}
.soc-roster-body.is-compact .soc-peer-acts {
  width: 100%;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 4px;
}
.soc-roster-body.is-compact .soc-act-btn {
  height: 26px;
  padding: 0 7px;
  font-size: 10.5px;
  border-radius: 8px;
}
.soc-roster-body.is-compact .soc-empty-card {
  padding: 14px 12px;
}
.soc-hub-foot-tip {
  padding: 6px 8px;
  border-radius: 9px;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(52, 211, 153, 0.28);
  font-size: 10.4px;
  color: #a7f3d0;
  text-align: center;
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
  background: rgba(8, 15, 30, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-left: 3px solid rgba(125, 211, 252, 0.75);
  backdrop-filter: blur(8px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.26);
  padding: 3.5px 8px;
  pointer-events: none !important;
  opacity: 0.9;
  animation: socIdleFadeIn 0.2s ease-out;
}
@keyframes socIdleFadeIn {
  from { opacity: 0; transform: translateY(4px); }
  to { opacity: 0.9; transform: translateY(0); }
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
    top: calc(198px + env(safe-area-inset-top));
    max-width: calc(100vw - 20px);
    padding: 5px 11px;
    font-size: 11px;
  }
  .soc-invite-stack {
    top: calc(204px + env(safe-area-inset-top));
    bottom: auto;
    width: calc(100vw - 20px);
  }
  body.chat-open .soc-invite-stack {
    top: auto;
    bottom: calc(68px + env(safe-area-inset-bottom));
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
  .soc-idle-feed {
    display: none;
  }
  .soc-chat-log {
    max-height: min(160px, 32dvh);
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
  .soc-act-btn,
  .soc-roster-body.is-compact .soc-act-btn {
    height: 34px;
    padding: 0 10px;
    font-size: 11px;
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

@media (max-width: 640px) {
  .soc-dot {
    width: 6px;
    height: 6px;
  }
  .soc-popover-panel {
    top: calc(204px + env(safe-area-inset-top));
    left: calc(10px + env(safe-area-inset-left));
    right: calc(10px + env(safe-area-inset-right));
    bottom: auto;
    width: auto;
    max-height: calc(100dvh - 278px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  }
  .soc-hub-tabs {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    touch-action: pan-x;
    -webkit-overflow-scrolling: touch;
  }
  .soc-hub-tab {
    flex: 1 0 auto;
    height: 34px;
    font-size: 10.6px;
    padding: 0 8px;
  }
}

@media (max-width: 370px) {
  .soc-hub-tab {
    font-size: 10px;
    padding: 0 6px;
  }
}

@media (pointer: coarse) {
  .soc-idle-feed {
    display: none;
  }
  .soc-chat-input {
    font-size: 16px;
    min-height: 36px;
  }
  .soc-roster-body.is-compact .soc-act-btn {
    height: 34px;
    padding: 0 10px;
  }
  .soc-quick-reacts button {
    min-height: 32px;
    min-width: 32px;
  }
}

@media (max-height: 500px) {
  .soc-idle-feed {
    display: none;
  }
  .soc-dot {
    width: 6px;
    height: 6px;
  }
  .soc-popover-panel {
    top: calc(6px + env(safe-area-inset-top));
    right: calc(184px + 18px + env(safe-area-inset-right));
    left: auto;
    bottom: auto;
    width: min(372px, calc(100vw - 216px - env(safe-area-inset-left) - env(safe-area-inset-right)));
    max-height: calc(100dvh - 14px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  }
  .soc-hub-box {
    padding: 7px 9px;
    gap: 5px;
    border-radius: 14px;
  }
  .soc-hub-tab {
    height: 30px;
    font-size: 10px;
  }
  .soc-chat-log {
    max-height: min(116px, 32dvh);
  }
  .soc-roster-body.is-compact {
    max-height: min(176px, 44dvh);
  }
  .soc-invite-stack {
    top: calc(46px + env(safe-area-inset-top));
    bottom: auto;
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

.soc-p8-pop {
  pointer-events: auto;
  width: 100%;
  box-sizing: border-box;
  padding: 10px 11px;
  border-radius: 16px;
  background: rgba(9, 18, 36, 0.96);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1.5px solid rgba(52, 211, 153, 0.48);
  box-shadow: 0 16px 38px rgba(2, 6, 23, 0.62);
  color: #f1f5f9;
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 0;
  animation: socPop 0.15s cubic-bezier(0.22, 1, 0.36, 1);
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
  .soc-p8-pop-head button {
    width: 32px;
    height: 32px;
  }
  .soc-p8-btn {
    min-height: 34px;
  }
}
`;
