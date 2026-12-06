import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { RodEnchantBadge, RodVisual } from '../art/fishingVisuals';
import { formatLongCountdown, getTimedMapStatus, isTimedMap } from '../game/config/events';
import { ROD_BY_ID } from '../game/config/shops';
import { TITLE_BY_ID } from '../game/config/titles';
import { fmt } from '../game/utils';
import {
  inviteToParty,
  sendFishingInvite,
  useOnline,
} from '../services/online';
import {
  AFFINITY_TIERS,
  FRIEND_GIFT_BY_KIND,
  FRIEND_GIFT_DEFS,
  MAX_DAILY_FRIEND_GIFTS,
  acceptFriendRequest,
  addFriendAffinity,
  anglerToAvatarLook,
  claimAllFriendGifts,
  claimFriendGift,
  formatLastSeen,
  getAffinityInfo,
  getMyFriendCode,
  removeFriend,
  resolveFriendPresence,
  searchAnglers,
  sendAllFriendGifts,
  sendDirectMessage,
  sendFriendGift,
  sendFriendRequest,
  toggleAnglerLike,
  togglePinFriend,
  useSocialStore,
  type FriendEntry,
  type FriendGiftKind,
  type IncomingFriendGift,
  type PublicAnglerSummary,
} from '../services/socialApi';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { MAPS, isMapOpen, type TownMapId } from '../world/map';
import { sfx } from '../world/sfx';
import { AvatarView } from './AvatarView';
import { FishCollectionTradeTab } from './FishCollectionTradeTab';
import { TitleBadge } from './TitleBadge';
import { PlayerInspectModal } from './PlayerInspectModal';

export type FriendsHubTab = 'list' | 'requests' | 'gifts' | 'discover' | 'chat' | 'trade';

export interface FriendsHubViewProps {
  initialTab?: FriendsHubTab;
  initialDmUserId?: string;
  embedded?: boolean;
  onClose?: () => void;
}

const MAP_NAME: Record<TownMapId, string> = {
  lake: 'Vịnh Thanh Bình',
  coral_island: 'Đảo San Hô',
  lantern_town: 'Phố Hoa Đăng',
  aurora_fjord: 'Vịnh Cực Quang',
  sunset_mirage: 'Ảo Ảnh Hoàng Hôn',
  starfall_abyss: 'Đầm Sao Băng',
};

const QUICK_DM_PHRASES = [
  '👋 Chào bạn nha!',
  '🎣 Qua câu cá cùng mình không?',
  '🤝 Vào Tổ Đội săn cá hiếm nào!',
  '🎁 Mình vừa gửi quà cho bạn đó!',
  '🔥 Đỉnh quá bạn ơi!',
];

function normalizeMap(raw?: string | null): TownMapId {
  if (raw === 'coral_island') return 'coral_island';
  if (raw === 'lantern_town') return 'lantern_town';
  if (raw === 'aurora_fjord') return 'aurora_fjord';
  if (raw === 'sunset_mirage') return 'sunset_mirage';
  if (raw === 'starfall_abyss') return 'starfall_abyss';
  return 'lake';
}

function foldVn(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();
}

function fmtShortTime(ts: number): string {
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function FriendsHubView({
  initialTab,
  initialDmUserId,
  embedded = false,
  onClose,
}: FriendsHubViewProps) {
  const toast = useGame((s) => s.toast);
  const peers = useOnline((s) => s.peers);
  const worldPlayers = useOnline((s) => s.worldPlayers);

  const friends = useSocialStore((s) => s.friends);
  const incoming = useSocialStore((s) => s.incoming);
  const outgoing = useSocialStore((s) => s.outgoing);
  const loading = useSocialStore((s) => s.loading);
  const incomingGifts = useSocialStore((s) => s.incomingGifts);
  const sentTodayIds = useSocialStore((s) => s.sentTodayIds);
  const dailySent = useSocialStore((s) => s.dailySent);
  const suggestions = useSocialStore((s) => s.suggestions);
  const dms = useSocialStore((s) => s.dms);
  const unreadDmByUser = useSocialStore((s) => s.unreadDmByUser);
  const rev = useSocialStore((s) => s.rev);

  const [subTab, setSubTab] = useState<FriendsHubTab>(() => {
    if (initialDmUserId) return 'chat';
    if (initialTab) return initialTab;
    return 'list';
  });
  const [filterMode, setFilterMode] = useState<'all' | 'online' | 'pinned' | 'giftable'>('all');
  const [sortMode, setSortMode] = useState<'smart' | 'affinity' | 'points' | 'biggest'>('smart');
  const [localFilter, setLocalFilter] = useState('');
  const [giftKind, setGiftKind] = useState<FriendGiftKind>('bait_pack');
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  // Discover search
  const [searchQuery, setSearchQuery] = useState(() => {
    try {
      const pending = sessionStorage.getItem('htb:pending_add_friend');
      if (pending) {
        sessionStorage.removeItem('htb:pending_add_friend');
        return pending.startsWith('#') ? pending : `#${pending}`;
      }
    } catch {
      /* ignore */
    }
    return '';
  });
  const [searchResults, setSearchResults] = useState<PublicAnglerSummary[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // DM Chat state
  const [selectedDmId, setSelectedDmId] = useState<string | null>(initialDmUserId ?? null);
  const [dmInput, setDmInput] = useState('');
  const dmLogRef = useRef<HTMLDivElement>(null);

  // Busy & safe 2-step unfriend
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmUnfriendId, setConfirmUnfriendId] = useState<string | null>(null);

  // Inspect modal
  const [inspectTarget, setInspectTarget] = useState<{
    userId: string;
    hint?: Partial<PublicAnglerSummary>;
  } | null>(null);

  const myCode = useMemo(() => getMyFriendCode(), [rev]);
  const sentTodaySet = useMemo(() => new Set(sentTodayIds), [sentTodayIds]);
  const totalUnreadDm = useMemo(
    () => Object.values(unreadDmByUser).reduce((acc, n) => acc + (n || 0), 0),
    [unreadDmByUser],
  );

  // Sync initial props when re-opened via bus
  useEffect(() => {
    if (initialDmUserId) {
      setSubTab('chat');
      setSelectedDmId(initialDmUserId);
      useSocialStore.getState().setActiveDmUser(initialDmUserId);
    } else if (initialTab) {
      setSubTab(initialTab);
    }
  }, [initialTab, initialDmUserId]);

  // Initial fetch + refresh on mount
  useEffect(() => {
    void useSocialStore.getState().refreshAll({ withSuggestions: true });
    return () => {
      bus.emit('typing', false);
      useSocialStore.getState().setActiveDmUser(null);
    };
  }, []);

  // Track active DM thread for unread count suppression
  useEffect(() => {
    if (subTab === 'chat' && selectedDmId) {
      useSocialStore.getState().setActiveDmUser(selectedDmId);
    } else {
      useSocialStore.getState().setActiveDmUser(null);
    }
  }, [subTab, selectedDmId]);

  // Auto-reset confirmUnfriendId after 4 seconds (never gets stuck!)
  useEffect(() => {
    if (!confirmUnfriendId) return;
    const t = window.setTimeout(() => setConfirmUnfriendId(null), 4000);
    return () => window.clearTimeout(t);
  }, [confirmUnfriendId]);

  // Scroll DM thread to bottom
  const activeThreadMsgs = useMemo(
    () => (selectedDmId ? dms[selectedDmId] ?? [] : []),
    [dms, selectedDmId],
  );
  useEffect(() => {
    if (subTab === 'chat' && dmLogRef.current) {
      dmLogRef.current.scrollTop = dmLogRef.current.scrollHeight;
    }
  }, [subTab, selectedDmId, activeThreadMsgs.length]);

  // Debounced angler search
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults([]);
      setSearchLoading(false);
      return;
    }
    let alive = true;
    setSearchLoading(true);
    const t = window.setTimeout(() => {
      void searchAnglers(q, useGame.getState().game)
        .then((list) => {
          if (alive) setSearchResults(list);
        })
        .finally(() => {
          if (alive) setSearchLoading(false);
        });
    }, 210);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [searchQuery, rev]);

  const setBusy = useCallback((key: string, on: boolean) => {
    setBusyIds((prev) => ({ ...prev, [key]: on }));
  }, []);

  // Enrich friends with live online presence
  const enrichedFriends = useMemo(() => {
    return friends.map((f) => ({
      ...f,
      presence: resolveFriendPresence(f.userId, peers, worldPlayers),
      isGiftedToday: f.giftSentToday || sentTodaySet.has(f.userId),
      affinity: getAffinityInfo(f.affinityXp),
      unreadDm: unreadDmByUser[f.userId] ?? 0,
    }));
  }, [friends, peers, worldPlayers, sentTodaySet, unreadDmByUser]);

  const onlineFriendCount = useMemo(
    () => enrichedFriends.filter((f) => f.presence.online).length,
    [enrichedFriends],
  );

  const giftableFriendCount = useMemo(
    () => Math.min(Math.max(0, 20 - dailySent), enrichedFriends.filter((f) => !f.isGiftedToday).length),
    [enrichedFriends, dailySent],
  );

  const filteredFriends = useMemo(() => {
    const rawQ = localFilter.trim();
    const q = foldVn(rawQ);
    const codeQ = rawQ.replace(/^#/, '').toLowerCase();
    let list = enrichedFriends.filter((f) => {
      if (filterMode === 'online' && !f.presence.online) return false;
      if (filterMode === 'pinned' && !f.isPinned) return false;
      if (filterMode === 'giftable' && f.isGiftedToday) return false;
      if (q) {
        const nameMatch = foldVn(f.name).includes(q);
        const codeMatch = codeQ.length >= 2 && f.userId.toLowerCase().replace(/-/g, '').includes(codeQ);
        if (!nameMatch && !codeMatch) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortMode === 'affinity') {
        return b.affinityXp - a.affinityXp || Number(b.presence.online) - Number(a.presence.online);
      }
      if (sortMode === 'points') {
        return b.weekPoints - a.weekPoints || b.biggestCm - a.biggestCm;
      }
      if (sortMode === 'biggest') {
        return b.biggestCm - a.biggestCm || b.fishCount - a.fishCount;
      }
      // Smart: Pinned -> Online -> Unclaimed gift -> Affinity -> Week points
      return (
        Number(b.isPinned) - Number(a.isPinned) ||
        Number(b.presence.online) - Number(a.presence.online) ||
        Number(Boolean(b.unclaimedGiftId)) - Number(Boolean(a.unclaimedGiftId)) ||
        b.affinityXp - a.affinityXp ||
        b.weekPoints - a.weekPoints
      );
    });
    return list;
  }, [enrichedFriends, filterMode, sortMode, localFilter]);

  // DM contact list (friends + anyone who has sent a DM)
  const dmContacts = useMemo(() => {
    const map = new Map<
      string,
      {
        userId: string;
        name: string;
        level: number;
        chibiId: FriendEntry['chibiId'];
        gender: 'm' | 'f';
        cosmetics: FriendEntry['cosmetics'];
        online: boolean;
        statusLabel: string;
        unread: number;
        lastText: string;
        lastAt: number;
        friend?: (typeof enrichedFriends)[number];
      }
    >();
    for (const f of enrichedFriends) {
      const thread = dms[f.userId] ?? [];
      const last = thread[thread.length - 1];
      map.set(f.userId, {
        userId: f.userId,
        name: f.name,
        level: f.level,
        chibiId: f.chibiId,
        gender: f.gender,
        cosmetics: f.cosmetics,
        online: f.presence.online,
        statusLabel: f.presence.statusLabel,
        unread: unreadDmByUser[f.userId] ?? 0,
        lastText: last?.text ?? 'Chưa có tin nhắn — gửi lời chào ngay!',
        lastAt: last?.at ?? 0,
        friend: f,
      });
    }
    for (const [uid, thread] of Object.entries(dms)) {
      if (map.has(uid) || !thread.length) continue;
      const last = thread[thread.length - 1];
      const otherMsg = [...thread].reverse().find((m) => !m.isMine);
      const pr = resolveFriendPresence(uid, peers, worldPlayers);
      map.set(uid, {
        userId: uid,
        name: otherMsg?.fromName || pr.peer?.name || pr.worldPlayer?.name || 'Cần Thủ',
        level: pr.peer?.level ?? pr.worldPlayer?.level ?? 1,
        chibiId: pr.peer?.appearance.chibiId ?? pr.worldPlayer?.chibiId ?? 'm_angler',
        gender: pr.peer?.appearance.gender ?? 'm',
        cosmetics: {
          hat: null, top: null, bottom: null, shoes: null, back: null,
          face: null, neck: null, ear: null, wings: null, pet: null,
        },
        online: pr.online,
        statusLabel: pr.statusLabel,
        unread: unreadDmByUser[uid] ?? 0,
        lastText: last.text,
        lastAt: last.at,
      });
    }
    return Array.from(map.values()).sort(
      (a, b) =>
        b.unread - a.unread ||
        b.lastAt - a.lastAt ||
        Number(b.online) - Number(a.online) ||
        a.name.localeCompare(b.name),
    );
  }, [enrichedFriends, dms, unreadDmByUser, peers, worldPlayers]);

  const activeDmContact = useMemo(
    () => (selectedDmId ? dmContacts.find((c) => c.userId === selectedDmId) ?? null : null),
    [dmContacts, selectedDmId],
  );

  // ---- Handlers ----
  const handleCopy = async (kind: 'code' | 'link') => {
    const cleanCode = myCode.replace(/^#/, '');
    const inviteUrl = `${window.location.origin}${window.location.pathname}?add_friend=${encodeURIComponent(cleanCode)}`;
    const text = kind === 'code' ? myCode : inviteUrl;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      sfx.open();
      toast(
        kind === 'code'
          ? `📋 Đã chép Mã Bạn Bè ${myCode} — gửi bạn bè dán vào ô tìm kiếm!`
          : '🔗 Đã chép link game — gửi cho bạn bè cùng ra hồ câu cá!',
      );
      window.setTimeout(() => setCopiedType((cur) => (cur === kind ? null : cur)), 2200);
    } catch {
      toast(kind === 'code' ? `Mã Bạn Bè của bạn: ${myCode}` : 'Hãy chép đường dẫn để mời bạn nhé!');
    }
  };

  const handleWarpToFriend = (f: (typeof enrichedFriends)[number]) => {
    if (!f.presence.online || !f.presence.mapId) {
      toast(`${f.name} hiện đang ngoại tuyến!`, 'err');
      return;
    }
    const targetMap = normalizeMap(f.presence.mapId);
    if (!isMapOpen(targetMap)) return;
    if (isTimedMap(targetMap)) {
      const st = getTimedMapStatus(targetMap, Date.now(), useGame.getState().game.mapPasses);
      if (!st.open) {
        toast(
          `🔒 ${MAP_NAME[targetMap]} đang đóng (mở sau ${formatLongCountdown(st.nextOpenMs)}). Nhận Vé Mở Cổng 15p để sang gặp ${f.name}!`,
          'err',
        );
        onClose?.();
        bus.emit('panel', 'events');
        return;
      }
    }
    const info = MAPS[targetMap];
    const tx = typeof f.presence.tx === 'number' && f.presence.tx >= 2 ? f.presence.tx : info.spawn[0];
    const ty = typeof f.presence.ty === 'number' && f.presence.ty >= 2 ? f.presence.ty : info.spawn[1];
    sfx.open();
    onClose?.();
    bus.emit('teleport', { map: targetMap, x: tx, y: ty });
    void addFriendAffinity(f.userId, 3);
    toast(`📍 Đang sang ${MAP_NAME[targetMap]} gặp ${f.name}!`);
  };

  const handleSendGiftOne = async (targetId: string, targetName: string) => {
    const key = `gift:${targetId}`;
    if (busyIds[key]) return;
    setBusy(key, true);
    try {
      const res = await sendFriendGift(targetId, giftKind, 'Chúc bạn câu toàn cá khủng! 🎣', targetName);
      if (res.ok) {
        sfx.coin();
        toast(res.message);
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusy(key, false);
    }
  };

  const handleClaimGiftOne = async (gift: IncomingFriendGift) => {
    const key = `claim:${gift.id}`;
    if (busyIds[key]) return;
    setBusy(key, true);
    try {
      const res = await claimFriendGift(gift);
      if (res.ok) {
        sfx.levelUp();
        toast(res.message);
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusy(key, false);
    }
  };

  const handleClaimAll = async () => {
    if (bulkBusy || incomingGifts.length === 0) return;
    setBulkBusy(true);
    try {
      const res = await claimAllFriendGifts();
      if (res.ok) {
        sfx.levelUp();
        toast(res.message);
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const handleSendAll = async () => {
    if (bulkBusy || giftableFriendCount <= 0) return;
    setBulkBusy(true);
    try {
      const res = await sendAllFriendGifts(giftKind);
      if (res.ok) {
        sfx.coin();
        toast(res.message);
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBulkBusy(false);
    }
  };

  const handleAddFriend = async (u: PublicAnglerSummary) => {
    if (busyIds[u.userId]) return;
    setBusy(u.userId, true);
    try {
      const res = await sendFriendRequest(u.userId, u);
      if (res.ok) {
        sfx.coin();
        toast(res.message);
        void useSocialStore.getState().refreshSuggestions();
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusy(u.userId, false);
    }
  };

  const handleAcceptFriend = async (userId: string) => {
    if (busyIds[userId]) return;
    setBusy(userId, true);
    try {
      const res = await acceptFriendRequest(userId);
      if (res.ok) {
        sfx.levelUp();
        toast(res.message);
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusy(userId, false);
    }
  };

  const handleRemoveFriend = async (userId: string) => {
    if (busyIds[userId]) return;
    setBusy(userId, true);
    try {
      const res = await removeFriend(userId);
      if (res.ok) {
        sfx.click();
        setConfirmUnfriendId(null);
        toast(res.message);
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusy(userId, false);
    }
  };

  const handleToggleLike = async (userId: string, name: string) => {
    const key = `like:${userId}`;
    if (busyIds[key]) return;
    setBusy(key, true);
    try {
      const res = await toggleAnglerLike(userId);
      if (res.ok) {
        sfx.coin();
        if (res.liked) toast(`❤️ Đã thả tim cho ${name}!`);
      } else {
        toast('Không thể thả tim lúc này', 'err');
      }
    } finally {
      setBusy(key, false);
    }
  };

  const handleTogglePin = async (friendId: string) => {
    const key = `pin:${friendId}`;
    if (busyIds[key]) return;
    setBusy(key, true);
    try {
      const res = await togglePinFriend(friendId);
      if (res.ok) {
        sfx.click();
        toast(res.message);
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusy(key, false);
    }
  };

  const openChatWith = (userId: string) => {
    sfx.click();
    setSelectedDmId(userId);
    setSubTab('chat');
    useSocialStore.getState().setActiveDmUser(userId);
  };

  const handleSendDm = (e?: FormEvent, preset?: string) => {
    e?.preventDefault();
    if (!activeDmContact) return;
    const text = (preset ?? dmInput).trim();
    if (!text) return;
    const res = sendDirectMessage(activeDmContact.userId, activeDmContact.name, text);
    if (res.ok) {
      sfx.click();
      if (!preset) setDmInput('');
    } else if (res.error) {
      toast(res.error, 'err');
    }
  };

  return (
    <div className={`fhx-root ${embedded ? 'is-embedded' : ''}`}>
      <style>{FRIENDS_HUB_CSS}</style>

      {/* ==================== 1. LUMINOUS HERO COMMAND BANNER ==================== */}
      <header className="fhx-hero">
        <div className="fhx-hero-top">
          <div className="fhx-brand-col">
            <div className="fhx-eyebrow">
              <i className="fhx-pulse-dot" aria-hidden="true" />
              <span>TRUNG TÂM CỘNG ĐỒNG · XUYÊN 6 THẾ GIỚI</span>
            </div>
            <div className="fhx-title-row">
              <h3>🤝 HỘI BẠN BÈ CẦN THỦ</h3>
              <button
                type="button"
                className="fhx-code-chip"
                onClick={() => void handleCopy('code')}
                title="Bấm để sao chép Mã Bạn Bè của bạn"
              >
                <span className="fhx-code-lbl">MÃ CỦA BẠN</span>
                <b className="fhx-num">{myCode}</b>
                <span>{copiedType === 'code' ? '✅' : '📋'}</span>
              </button>
            </div>
          </div>

          <div className="fhx-hero-btns">
            <button
              type="button"
              className="fhx-pill-btn is-sky"
              onClick={() => void handleCopy('link')}
            >
              {copiedType === 'link' ? '✅ Đã chép link!' : '🔗 Chép Link Mời'}
            </button>
            <button
              type="button"
              className="fhx-icon-refresh"
              onClick={() => {
                sfx.click();
                void useSocialStore.getState().refreshAll({ withSuggestions: true });
              }}
              title="Làm mới danh sách bạn bè & quà tặng"
              aria-label="Làm mới"
            >
              ↻
            </button>
          </div>
        </div>

        {/* 4 Glowing Stat Counters + 1-Tap Quick Actions */}
        <div className="fhx-hero-bar">
          <div className="fhx-stats-row">
            <button
              type="button"
              className="fhx-stat-chip is-online"
              onClick={() => {
                sfx.click();
                setSubTab('list');
                setFilterMode('online');
              }}
            >
              <b className="fhx-num">{onlineFriendCount}</b>
              <span>🟢 Online</span>
            </button>
            <button
              type="button"
              className="fhx-stat-chip is-friends"
              onClick={() => {
                sfx.click();
                setSubTab('list');
                setFilterMode('all');
              }}
            >
              <b className="fhx-num">{friends.length}</b>
              <span>💚 Bạn Bè</span>
            </button>
            <button
              type="button"
              className={`fhx-stat-chip is-req ${incoming.length > 0 ? 'has-alert' : ''}`}
              onClick={() => {
                sfx.click();
                setSubTab('requests');
              }}
            >
              <b className="fhx-num">{incoming.length}</b>
              <span>💌 Lời Mời</span>
            </button>
            <button
              type="button"
              className={`fhx-stat-chip is-gift ${incomingGifts.length > 0 ? 'has-alert' : ''}`}
              onClick={() => {
                sfx.click();
                setSubTab('gifts');
              }}
            >
              <b className="fhx-num">{incomingGifts.length}</b>
              <span>🎁 Quà Chờ</span>
            </button>
          </div>

          <div className="fhx-quick-ctas">
            {incomingGifts.length > 0 && (
              <button
                type="button"
                className="fhx-cta is-gold"
                disabled={bulkBusy}
                onClick={() => void handleClaimAll()}
              >
                🎁 Mở Tất Cả ({incomingGifts.length})
              </button>
            )}
            {giftableFriendCount > 0 && (
              <button
                type="button"
                className="fhx-cta is-emerald"
                disabled={bulkBusy}
                onClick={() => void handleSendAll()}
              >
                ✨ Tặng Quà Tất Cả ({giftableFriendCount})
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ==================== 2. NAVIGATION PILL RAIL ==================== */}
      <nav className="fhx-tabs" role="tablist" aria-label="Mục Bạn Bè">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'list'}
          className={`fhx-tab ${subTab === 'list' ? 'on is-em' : ''}`}
          onClick={() => {
            sfx.click();
            setSubTab('list');
          }}
        >
          <span>💚 Bạn Bè</span>
          <em className="fhx-tab-cnt fhx-num">{friends.length}</em>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'requests'}
          className={`fhx-tab ${subTab === 'requests' ? 'on is-rose' : ''}`}
          onClick={() => {
            sfx.click();
            setSubTab('requests');
          }}
        >
          <span>💌 Lời Mời</span>
          {incoming.length > 0 && <em className="fhx-tab-alert fhx-num">{incoming.length}</em>}
          {incoming.length === 0 && outgoing.length > 0 && (
            <em className="fhx-tab-cnt fhx-num">{outgoing.length}</em>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'gifts'}
          className={`fhx-tab ${subTab === 'gifts' ? 'on is-gold' : ''}`}
          onClick={() => {
            sfx.click();
            setSubTab('gifts');
          }}
        >
          <span>🎁 Hộp Quà</span>
          {incomingGifts.length > 0 && (
            <em className="fhx-tab-alert is-gold fhx-num">{incomingGifts.length}</em>
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'discover'}
          className={`fhx-tab ${subTab === 'discover' ? 'on is-sky' : ''}`}
          onClick={() => {
            sfx.click();
            setSubTab('discover');
            void useSocialStore.getState().refreshSuggestions();
          }}
        >
          <span>✨ Tìm &amp; Gợi Ý</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'chat'}
          className={`fhx-tab ${subTab === 'chat' ? 'on is-violet' : ''}`}
          onClick={() => {
            sfx.click();
            setSubTab('chat');
          }}
        >
          <span>💬 Nhắn Riêng</span>
          {totalUnreadDm > 0 && <em className="fhx-tab-alert is-sky fhx-num">{totalUnreadDm}</em>}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'trade'}
          className={`fhx-tab ${subTab === 'trade' ? 'on is-em' : ''}`}
          onClick={() => {
            sfx.click();
            setSubTab('trade');
          }}
        >
          <span>🐟 Đổi Cá</span>
          <em className="fhx-tab-cnt">≥2</em>
        </button>
      </nav>

      {/* ==================== TAB A: 💚 DANH SÁCH BẠN BÈ ==================== */}
      {subTab === 'list' && (
        <section className="fhx-panel">
          <div className="fhx-toolbar">
            <div className="fhx-filter-pills">
              {(
                [
                  ['all', `Tất cả (${friends.length})`],
                  ['online', `🟢 Online (${onlineFriendCount})`],
                  ['pinned', '⭐ Bạn thân'],
                  ['giftable', `🎁 Chưa tặng (${giftableFriendCount})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`fhx-fchip ${filterMode === id ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setFilterMode(id);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="fhx-toolbar-right">
              <div className="fhx-mini-search">
                <span aria-hidden="true">🔎</span>
                <input
                  type="text"
                  className="fhx-search-input is-mini"
                  value={localFilter}
                  placeholder="Lọc tên bạn..."
                  onFocus={() => bus.emit('typing', true)}
                  onBlur={() => bus.emit('typing', false)}
                  onChange={(e) => setLocalFilter(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      e.stopPropagation();
                      setLocalFilter('');
                      (e.currentTarget as HTMLInputElement).blur();
                    }
                  }}
                />
              </div>

              <select
                className="fhx-sort-sel"
                value={sortMode}
                onChange={(e) => {
                  sfx.click();
                  setSortMode(e.target.value as typeof sortMode);
                }}
                aria-label="Sắp xếp bạn bè"
              >
                <option value="smart">✨ Ưu tiên Online &amp; Ghim</option>
                <option value="affinity">💖 Độ Thân Mật cao</option>
                <option value="points">🏆 Điểm Tuần cao</option>
                <option value="biggest">📏 Kỷ Lục Cá Lớn</option>
              </select>
            </div>
          </div>

          {loading && friends.length === 0 ? (
            <div className="fhx-empty">
              <span className="fhx-spin" aria-hidden="true" />
              <b>Đang tải danh sách bạn bè…</b>
            </div>
          ) : friends.length === 0 ? (
            <div className="fhx-empty">
              <span className="fhx-empty-ico">🤝</span>
              <b>Bạn chưa có người bạn nào!</b>
              <p>
                Tìm tên, nhập Mã Bạn Bè hoặc ghé mục Gợi Ý để kết nối với các cần thủ khắp 6 thế giới, tặng quà hằng ngày và lập Tổ Đội +15% cá hiếm!
              </p>
              <button
                type="button"
                className="fhx-cta is-sky"
                onClick={() => {
                  sfx.click();
                  setSubTab('discover');
                  void useSocialStore.getState().refreshSuggestions();
                }}
              >
                ✨ Tìm &amp; Kết Bạn Ngay
              </button>
            </div>
          ) : filteredFriends.length === 0 ? (
            <div className="fhx-empty is-compact">
              <span className="fhx-empty-ico">🌊</span>
              <b>Không có bạn bè nào khớp bộ lọc này</b>
              <button
                type="button"
                className="fhx-pill-btn"
                onClick={() => {
                  setFilterMode('all');
                  setLocalFilter('');
                }}
              >
                Xem tất cả bạn bè
              </button>
            </div>
          ) : (
            <div className="fhx-grid">
              {filteredFriends.map((f) => {
                const rodDef = ROD_BY_ID[f.rodId];
                const titleDef = f.activeTitle ? TITLE_BY_ID[f.activeTitle] : null;
                const isConfirm = confirmUnfriendId === f.userId;
                const busyLike = Boolean(busyIds[`like:${f.userId}`]);
                const busyGift = Boolean(busyIds[`gift:${f.userId}`]);
                const busyPin = Boolean(busyIds[`pin:${f.userId}`]);
                const busyRm = Boolean(busyIds[f.userId]);
                const pendingGiftObj = f.unclaimedGiftId
                  ? incomingGifts.find((g) => g.id === f.unclaimedGiftId)
                  : undefined;

                return (
                  <article
                    key={f.userId}
                    className={`fhx-card tier-${f.affinity.level} ${f.presence.online ? 'is-online' : ''} ${f.isPinned ? 'is-pinned' : ''}`}
                    style={
                      {
                        ['--aff-col' as string]: f.affinity.color,
                        ['--aff-glow' as string]: f.affinity.glow,
                      } as CSSProperties
                    }
                  >
                    {/* Card Top: Avatar + Identity + Star Pin */}
                    <div className="fhx-card-top">
                      <button
                        type="button"
                        className="fhx-ava-btn"
                        onClick={() => {
                          sfx.click();
                          setInspectTarget({ userId: f.userId, hint: f });
                        }}
                        title={`Xem hồ sơ ${f.name}`}
                      >
                        <AvatarView look={anglerToAvatarLook(f)} chibiId={f.chibiId} head scale={1.55} />
                        <i className={`fhx-status-dot ${f.presence.online ? 'on' : 'off'}`} />
                      </button>

                      <div className="fhx-card-id">
                        <div className="fhx-name-line">
                          <button
                            type="button"
                            className="fhx-name-btn"
                            onClick={() => {
                              sfx.click();
                              setInspectTarget({ userId: f.userId, hint: f });
                            }}
                            title={f.name}
                          >
                            {f.name}
                          </button>
                        </div>

                        <div className="fhx-status-row">
                          <span className={`fhx-live-pill ${f.presence.online ? 'on' : 'off'}`}>
                            {f.presence.online ? f.presence.statusLabel : `⚪ ${formatLastSeen(f.updatedAt)}`}
                          </span>
                          {titleDef && <TitleBadge title={titleDef} size="xs" />}
                        </div>

                        <div className="fhx-gear-line">
                          <RodVisual
                            rodId={f.rodId}
                            rarity={rodDef?.rarity ?? 'N'}
                            width={34}
                            height={18}
                            reelId={f.reelId}
                          />
                          <span className="fhx-rod-txt">{rodDef?.name ?? 'Cần Tre'}</span>
                          {f.rodEnchant && <RodEnchantBadge enchantId={f.rodEnchant} size="xs" />}
                          <span className="fhx-mini-stat fhx-num">📏 {f.biggestCm}cm</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        className={`fhx-pin-btn ${f.isPinned ? 'on' : ''}`}
                        disabled={busyPin}
                        onClick={() => void handleTogglePin(f.userId)}
                        title={f.isPinned ? 'Bỏ ghim Bạn Thân' : 'Ghim lên đầu Bạn Thân'}
                        aria-label="Ghim bạn thân"
                      >
                        {f.isPinned ? '⭐' : '☆'}
                      </button>
                    </div>

                    {/* Affinity Progress Bar */}
                    <div className="fhx-aff-strip" title={f.affinity.perk}>
                      <div className="fhx-aff-head">
                        <span className="fhx-aff-tier" style={{ color: f.affinity.color }}>
                          {f.affinity.emoji} Cấp {f.affinity.level} · {f.affinity.name}
                        </span>
                        <small className="fhx-num">
                          💖 {fmt(f.affinityXp)}
                          {f.affinity.nextXp ? `/${f.affinity.nextXp}` : ' MAX'}
                        </small>
                      </div>
                      <div className="fhx-aff-rail">
                        <div className="fhx-aff-fill" style={{ width: `${f.affinity.progressPct}%` }} />
                      </div>
                    </div>

                    {/* Live Online Quick Multiplayer Strip (Only when Online!) */}
                    {f.presence.online && (
                      <div className="fhx-live-acts">
                        <button
                          type="button"
                          className="fhx-act is-go"
                          onClick={() => handleWarpToFriend(f)}
                        >
                          📍 Sang Gặp
                        </button>
                        <button
                          type="button"
                          className="fhx-act is-sky"
                          onClick={() => {
                            sfx.open();
                            sendFishingInvite(f.userId, f.name);
                          }}
                        >
                          🎣 Rủ Câu
                        </button>
                        <button
                          type="button"
                          className="fhx-act is-party"
                          onClick={() => {
                            sfx.open();
                            inviteToParty(f.userId, f.name);
                            void addFriendAffinity(f.userId, 4);
                          }}
                        >
                          🤝 Tổ Đội
                        </button>
                      </div>
                    )}

                    {/* Core Social Action Row */}
                    <div className="fhx-card-acts">
                      {pendingGiftObj ? (
                        <button
                          type="button"
                          className="fhx-act is-gold is-pulse"
                          disabled={Boolean(busyIds[`claim:${pendingGiftObj.id}`])}
                          onClick={() => void handleClaimGiftOne(pendingGiftObj)}
                        >
                          🎁 Mở Quà!
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={`fhx-act ${f.isGiftedToday ? 'is-done' : 'is-gift'}`}
                          disabled={busyGift || f.isGiftedToday}
                          onClick={() => void handleSendGiftOne(f.userId, f.name)}
                          title={
                            f.isGiftedToday
                              ? 'Đã gửi quà hôm nay'
                              : `Gửi ${FRIEND_GIFT_BY_KIND[giftKind].name} (-🪙${FRIEND_GIFT_BY_KIND[giftKind].costGold})`
                          }
                        >
                          {f.isGiftedToday ? '✅ Đã Tặng' : `${FRIEND_GIFT_BY_KIND[giftKind].emoji} Tặng Quà`}
                        </button>
                      )}

                      <button
                        type="button"
                        className={`fhx-act is-dm ${f.unreadDm > 0 ? 'has-unread' : ''}`}
                        onClick={() => openChatWith(f.userId)}
                      >
                        💬 Nhắn{f.unreadDm > 0 ? ` (${f.unreadDm})` : ''}
                      </button>

                      <button
                        type="button"
                        className={`fhx-act is-like ${f.isLikedByMe ? 'on' : ''}`}
                        disabled={busyLike}
                        onClick={() => void handleToggleLike(f.userId, f.name)}
                      >
                        {f.isLikedByMe ? '💖' : '❤️'} {fmt(f.likesCount)}
                      </button>

                      <button
                        type="button"
                        className="fhx-act is-view"
                        onClick={() => {
                          sfx.click();
                          setInspectTarget({ userId: f.userId, hint: f });
                        }}
                      >
                        👁️ Hồ Sơ
                      </button>

                      <div className="fhx-rm-wrap">
                        {isConfirm ? (
                          <>
                            <button
                              type="button"
                              className="fhx-act is-danger"
                              disabled={busyRm}
                              onClick={() => void handleRemoveFriend(f.userId)}
                            >
                              Xác nhận?
                            </button>
                            <button
                              type="button"
                              className="fhx-act is-cancel"
                              onClick={() => {
                                sfx.click();
                                setConfirmUnfriendId(null);
                              }}
                            >
                              Thôi
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="fhx-act is-ghost-rm"
                            onClick={() => {
                              sfx.click();
                              setConfirmUnfriendId(f.userId);
                            }}
                            title="Hủy kết bạn"
                          >
                            ✕
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ==================== TAB B: 💌 LỜI MỜI KẾT BẠN ==================== */}
      {subTab === 'requests' && (
        <div className="fhx-stack">
          <section className="fhx-panel">
            <div className="fhx-sec-head">
              <h4>💌 Lời Mời Đến ({incoming.length})</h4>
            </div>

            {incoming.length === 0 ? (
              <div className="fhx-empty is-compact">
                <span className="fhx-empty-ico">📬</span>
                <b>Hiện chưa có lời mời kết bạn nào!</b>
                <p>Chép Mã Bạn Bè {myCode} gửi cho bạn bè hoặc tìm thêm chiến hữu ở mục Tìm &amp; Gợi Ý.</p>
                <button
                  type="button"
                  className="fhx-cta is-sky"
                  onClick={() => {
                    sfx.click();
                    setSubTab('discover');
                  }}
                >
                  ✨ Tìm Cần Thủ Ngay
                </button>
              </div>
            ) : (
              <div className="fhx-list">
                {incoming.map((req) => {
                  const busy = Boolean(busyIds[req.userId]);
                  const rodDef = ROD_BY_ID[req.rodId];
                  return (
                    <div key={req.userId} className="fhx-row-card">
                      <button
                        type="button"
                        className="fhx-row-user"
                        onClick={() => {
                          sfx.click();
                          setInspectTarget({ userId: req.userId, hint: req });
                        }}
                      >
                        <div className="fhx-ava-sm">
                          <AvatarView look={anglerToAvatarLook(req)} chibiId={req.chibiId} head scale={1.3} />
                        </div>
                        <div className="fhx-row-meta">
                          <b>{req.name}</b>
                          <span>
                            🎣 {rodDef?.name ?? 'Cần Tre'} · 📏 {req.biggestCm}cm · 🐟 {fmt(req.fishCount)} cá
                          </span>
                        </div>
                      </button>

                      <div className="fhx-row-btns">
                        <button
                          type="button"
                          className="fhx-act is-view"
                          onClick={() => {
                            sfx.click();
                            setInspectTarget({ userId: req.userId, hint: req });
                          }}
                        >
                          👁️ Xem
                        </button>
                        <button
                          type="button"
                          className="fhx-act is-go"
                          disabled={busy}
                          onClick={() => void handleAcceptFriend(req.userId)}
                        >
                          ✅ Đồng Ý
                        </button>
                        <button
                          type="button"
                          className="fhx-act is-danger"
                          disabled={busy}
                          onClick={() => void handleRemoveFriend(req.userId)}
                        >
                          ✕ Từ Chối
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="fhx-panel">
            <div className="fhx-sec-head">
              <h4>📤 Lời Mời Đã Gửi ({outgoing.length})</h4>
            </div>

            {outgoing.length === 0 ? (
              <div className="fhx-muted-line">Bạn chưa có lời mời nào đang chờ đối phương duyệt.</div>
            ) : (
              <div className="fhx-list">
                {outgoing.map((out) => (
                  <div key={out.userId} className="fhx-row-card">
                    <button
                      type="button"
                      className="fhx-row-user"
                      onClick={() => {
                        sfx.click();
                        setInspectTarget({ userId: out.userId, hint: out });
                      }}
                    >
                      <div className="fhx-ava-sm">
                        <AvatarView look={anglerToAvatarLook(out)} chibiId={out.chibiId} head scale={1.2} />
                      </div>
                      <div className="fhx-row-meta">
                        <b>{out.name}</b>
                        <span>⏳ Đang chờ đồng ý · 📏 {out.biggestCm}cm</span>
                      </div>
                    </button>
                    <div className="fhx-row-btns">
                      <button
                        type="button"
                        className="fhx-act is-danger"
                        disabled={Boolean(busyIds[out.userId])}
                        onClick={() => void handleRemoveFriend(out.userId)}
                      >
                        Thu hồi
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB C: 🎁 HỘP QUÀ & ĐỘ THÂN MẬT ==================== */}
      {subTab === 'gifts' && (
        <div className="fhx-stack">
          {/* Gift Selector & Daily Quota */}
          <section className="fhx-panel is-gift-hero">
            <div className="fhx-sec-head">
              <h4>🎁 Chọn Loại Quà Tình Bạn Hằng Ngày</h4>
              <span className="fhx-num">Hôm nay đã gửi: <b>{dailySent}/{MAX_DAILY_FRIEND_GIFTS}</b> lượt</span>
            </div>

            <div className="fhx-gift-picker">
              {FRIEND_GIFT_DEFS.map((gd) => (
                <button
                  key={gd.kind}
                  type="button"
                  className={`fhx-gift-opt ${giftKind === gd.kind ? 'on' : ''}`}
                  style={{ ['--gc' as string]: gd.color } as CSSProperties}
                  onClick={() => {
                    sfx.click();
                    setGiftKind(gd.kind);
                  }}
                >
                  <span className="fhx-go-ico">{gd.emoji}</span>
                  <div>
                    <b>{gd.name} · 🪙{gd.costGold}</b>
                    <small>{gd.desc}</small>
                  </div>
                </button>
              ))}
            </div>

            <div className="fhx-gift-bar-acts">
              <button
                type="button"
                className="fhx-cta is-emerald"
                disabled={bulkBusy || giftableFriendCount === 0}
                onClick={() => void handleSendAll()}
              >
                ✨ Tặng {FRIEND_GIFT_BY_KIND[giftKind].emoji} {FRIEND_GIFT_BY_KIND[giftKind].shortName} Cho Tất Cả ({giftableFriendCount})
              </button>
              {incomingGifts.length > 0 && (
                <button
                  type="button"
                  className="fhx-cta is-gold"
                  disabled={bulkBusy}
                  onClick={() => void handleClaimAll()}
                >
                  🎁 Mở Nhanh Tất Cả ({incomingGifts.length})
                </button>
              )}
            </div>
          </section>

          {/* Unclaimed Incoming Gifts */}
          <section className="fhx-panel">
            <div className="fhx-sec-head">
              <h4>📥 Quà Từ Bạn Bè Chờ Nhận ({incomingGifts.length})</h4>
              <span>Cấp Thân Mật càng cao, quà mở ra càng giá trị!</span>
            </div>

            {incomingGifts.length === 0 ? (
              <div className="fhx-empty is-compact">
                <span className="fhx-empty-ico">🎀</span>
                <b>Chưa có hộp quà nào đang chờ</b>
                <p>Gửi quà cho bạn bè (tối đa {MAX_DAILY_FRIEND_GIFTS} lượt/ngày) — mỗi lượt tặng cộng ngay +15 💖 Độ Thân Mật cho cả hai!</p>
              </div>
            ) : (
              <div className="fhx-list">
                {incomingGifts.map((gift) => {
                  const def = FRIEND_GIFT_BY_KIND[gift.giftKind] ?? FRIEND_GIFT_DEFS[0];
                  const aff = getAffinityInfo(gift.affinityXp);
                  const busy = Boolean(busyIds[`claim:${gift.id}`]);
                  return (
                    <div
                      key={gift.id}
                      className="fhx-row-card is-gift-row"
                      style={{ ['--gc' as string]: def.color } as CSSProperties}
                    >
                      <div className="fhx-row-user is-static">
                        <div className="fhx-ava-sm">
                          <AvatarView
                            look={anglerToAvatarLook({
                              gender: gift.senderGender,
                              chibiId: gift.senderChibiId,
                              cosmetics: gift.senderCosmetics,
                            })}
                            chibiId={gift.senderChibiId}
                            head
                            scale={1.25}
                          />
                        </div>
                        <div className="fhx-row-meta">
                          <b>
                            {def.emoji} {def.name} <small>từ {gift.senderName}</small>
                          </b>
                          <span>
                            {gift.note || `Quà tình bạn cấp ${aff.level} (${aff.emoji} ${aff.name})`}
                          </span>
                        </div>
                      </div>
                      <div className="fhx-row-btns">
                        <button
                          type="button"
                          className="fhx-act is-gold"
                          disabled={busy}
                          onClick={() => void handleClaimGiftOne(gift)}
                        >
                          🎁 Mở Quà
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 5 Affinity Tier Perks Showcase */}
          <section className="fhx-panel">
            <div className="fhx-sec-head">
              <h4>💖 5 Bậc Độ Thân Mật Tình Bạn</h4>
              <span>Tăng bằng Tặng Quà (+15), Mở Quà (+10), Thả Tim (+5), Tổ Đội &amp; Rủ Câu</span>
            </div>
            <div className="fhx-tiers-grid">
              {AFFINITY_TIERS.map((t) => (
                <div
                  key={t.level}
                  className="fhx-tier-card"
                  style={{ ['--tc' as string]: t.color } as CSSProperties}
                >
                  <div className="fhx-tc-top">
                    <span>{t.emoji}</span>
                    <b>Bậc {t.level} · {t.name}</b>
                  </div>
                  <small className="fhx-tc-req fhx-num">{t.minXp}+ 💖</small>
                  <p>{t.perk}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB D: ✨ TÌM KIẾM & GỢI Ý KẾT BẠN ==================== */}
      {subTab === 'discover' && (
        <div className="fhx-stack">
          <section className="fhx-panel">
            <div className="fhx-sec-head">
              <h4>🔍 Tìm Cần Thủ Theo Tên, Tài Khoản Hoặc Mã Bạn Bè</h4>
              <span>Hỗ trợ gõ không dấu tiếng Việt &amp; Mã {myCode}</span>
            </div>

            <div className="fhx-search-box">
              <span className="fhx-search-ico" aria-hidden="true">🔍</span>
              <input
                type="text"
                className="fhx-search-input"
                value={searchQuery}
                placeholder="Nhập tên cần thủ, username hoặc mã #A1B2C3D4..."
                onFocus={() => bus.emit('typing', true)}
                onBlur={() => bus.emit('typing', false)}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    e.stopPropagation();
                    setSearchQuery('');
                    (e.currentTarget as HTMLInputElement).blur();
                  }
                }}
                aria-label="Tìm cần thủ"
              />
              {searchQuery && (
                <button
                  type="button"
                  className="fhx-search-clear"
                  onClick={() => {
                    sfx.click();
                    setSearchQuery('');
                  }}
                  aria-label="Xóa từ khóa"
                >
                  ✕
                </button>
              )}
            </div>

            {searchQuery.trim() && (
              <div className="fhx-list fhx-mt">
                {searchLoading ? (
                  <div className="fhx-muted-line">Đang tìm kiếm cần thủ…</div>
                ) : searchResults.length === 0 ? (
                  <div className="fhx-muted-line">
                    Không tìm thấy cần thủ nào khớp "{searchQuery.trim()}".
                  </div>
                ) : (
                  searchResults.map((u) => {
                    const rodDef = ROD_BY_ID[u.rodId];
                    const busy = Boolean(busyIds[u.userId]);
                    const pr = resolveFriendPresence(u.userId, peers, worldPlayers);
                    return (
                      <div key={u.userId} className="fhx-row-card">
                        <button
                          type="button"
                          className="fhx-row-user"
                          onClick={() => {
                            sfx.click();
                            setInspectTarget({ userId: u.userId, hint: u });
                          }}
                        >
                          <div className="fhx-ava-sm">
                            <AvatarView look={anglerToAvatarLook(u)} chibiId={u.chibiId} head scale={1.25} />
                            {pr.online && <i className="fhx-status-dot on" />}
                          </div>
                          <div className="fhx-row-meta">
                            <b>{u.name}</b>
                            <span>
                              {pr.online ? `${pr.statusLabel} · ` : ''}🎣 {rodDef?.name ?? 'Cần Tre'} · 📏 {u.biggestCm}cm
                            </span>
                          </div>
                        </button>

                        <div className="fhx-row-btns">
                          <button
                            type="button"
                            className="fhx-act is-view"
                            onClick={() => {
                              sfx.click();
                              setInspectTarget({ userId: u.userId, hint: u });
                            }}
                          >
                            👁️ Xem
                          </button>

                          {!u.isSelf && u.friendStatus === 'none' && (
                            <button
                              type="button"
                              className="fhx-act is-go"
                              disabled={busy}
                              onClick={() => void handleAddFriend(u)}
                            >
                              ➕ Kết Bạn
                            </button>
                          )}
                          {!u.isSelf && u.friendStatus === 'pending_sent' && (
                            <button
                              type="button"
                              className="fhx-act is-cancel"
                              disabled={busy}
                              onClick={() => void handleRemoveFriend(u.userId)}
                              title="Bấm để thu hồi lời mời"
                            >
                              ⏳ Đã Gửi
                            </button>
                          )}
                          {!u.isSelf && u.friendStatus === 'pending_received' && (
                            <button
                              type="button"
                              className="fhx-act is-go"
                              disabled={busy}
                              onClick={() => void handleAcceptFriend(u.userId)}
                            >
                              ✅ Đồng Ý
                            </button>
                          )}
                          {!u.isSelf && u.friendStatus === 'accepted' && (
                            <span className="fhx-badge-ok">💚 Bạn Bè</span>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </section>

          {/* Suggested Active & Online Anglers */}
          <section className="fhx-panel">
            <div className="fhx-sec-head">
              <h4>✨ Gợi Ý Kết Bạn Năng Động ({suggestions.length})</h4>
              <button
                type="button"
                className="fhx-pill-btn is-sm"
                onClick={() => {
                  sfx.click();
                  void useSocialStore.getState().refreshSuggestions();
                }}
              >
                ↻ Đổi gợi ý
              </button>
            </div>

            {suggestions.length === 0 ? (
              <div className="fhx-muted-line">Bạn đã kết nối với hết tất cả cần thủ được gợi ý rồi! 🎉</div>
            ) : (
              <div className="fhx-sug-grid">
                {suggestions.map((u) => {
                  const rodDef = ROD_BY_ID[u.rodId];
                  const busy = Boolean(busyIds[u.userId]);
                  const pr = resolveFriendPresence(u.userId, peers, worldPlayers);
                  return (
                    <article key={u.userId} className={`fhx-sug-card ${pr.online ? 'is-online' : ''}`}>
                      <button
                        type="button"
                        className="fhx-sug-top"
                        onClick={() => {
                          sfx.click();
                          setInspectTarget({ userId: u.userId, hint: u });
                        }}
                      >
                        <div className="fhx-ava-sm">
                          <AvatarView look={anglerToAvatarLook(u)} chibiId={u.chibiId} head scale={1.35} />
                          <i className={`fhx-status-dot ${pr.online ? 'on' : 'off'}`} />
                        </div>
                        <div className="fhx-sug-meta">
                          <b>{u.name}</b>
                          <span className="fhx-num">
                            {pr.online ? '🟢 Đang Online' : `🐟 ${fmt(u.fishCount)} cá · 📏 ${u.biggestCm}cm`}
                          </span>
                          <small>🎣 {rodDef?.name ?? 'Cần Tre'}</small>
                        </div>
                      </button>

                      <div className="fhx-sug-acts">
                        <button
                          type="button"
                          className="fhx-act is-view"
                          onClick={() => {
                            sfx.click();
                            setInspectTarget({ userId: u.userId, hint: u });
                          }}
                        >
                          👁️ Xem
                        </button>
                        <button
                          type="button"
                          className="fhx-act is-go"
                          disabled={busy}
                          onClick={() => void handleAddFriend(u)}
                        >
                          ➕ Kết Bạn
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ==================== TAB E: 💬 NHẮN RIÊNG 1-1 (PRIVATE WHISPER DM) ==================== */}
      {subTab === 'chat' && (
        <section className={`fhx-dm-shell ${activeDmContact ? 'has-thread' : ''}`}>
          {/* Left Contact List */}
          <aside className="fhx-dm-sidebar">
            <div className="fhx-dm-side-head">
              <b>💬 Hội Thoại ({dmContacts.length})</b>
            </div>
            {dmContacts.length === 0 ? (
              <div className="fhx-dm-empty-side">
                Kết bạn trước để nhắn riêng xuyên 6 bản đồ!
              </div>
            ) : (
              <div className="fhx-dm-contacts">
                {dmContacts.map((c) => (
                  <button
                    key={c.userId}
                    type="button"
                    className={`fhx-dm-contact ${selectedDmId === c.userId ? 'on' : ''}`}
                    onClick={() => {
                      sfx.click();
                      setSelectedDmId(c.userId);
                      useSocialStore.getState().setActiveDmUser(c.userId);
                    }}
                  >
                    <div className="fhx-ava-xs">
                      <AvatarView
                        look={anglerToAvatarLook({ gender: c.gender, chibiId: c.chibiId, cosmetics: c.cosmetics })}
                        chibiId={c.chibiId}
                        head
                        scale={1.1}
                      />
                      <i className={`fhx-status-dot ${c.online ? 'on' : 'off'}`} />
                    </div>
                    <div className="fhx-dm-cmeta">
                      <div className="fhx-dm-ctop">
                        <b>{c.name}</b>
                        {c.unread > 0 && <em className="fhx-dm-badge fhx-num">{c.unread}</em>}
                      </div>
                      <small>{c.lastText}</small>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </aside>

          {/* Right Thread Area */}
          <div className="fhx-dm-main">
            {!activeDmContact ? (
              <div className="fhx-empty">
                <span className="fhx-empty-ico">💬</span>
                <b>Chọn một người bạn để nhắn riêng</b>
                <p>Tin nhắn riêng 1-1 bay xuyên toàn 6 thế giới ngay lập tức khi bạn bè đang trực tuyến!</p>
              </div>
            ) : (
              <>
                <div className="fhx-dm-head">
                  <button
                    type="button"
                    className="fhx-dm-back"
                    onClick={() => {
                      sfx.click();
                      setSelectedDmId(null);
                    }}
                    aria-label="Quay lại danh sách"
                  >
                    ←
                  </button>
                  <div className="fhx-dm-huser">
                    <b>{activeDmContact.name}</b>
                    <small className={activeDmContact.online ? 'on' : ''}>
                      {activeDmContact.statusLabel}
                    </small>
                  </div>
                  <div className="fhx-dm-hacts">
                    {activeDmContact.friend?.presence.online && (
                      <button
                        type="button"
                        className="fhx-act is-go"
                        onClick={() => handleWarpToFriend(activeDmContact.friend!)}
                      >
                        📍 Sang
                      </button>
                    )}
                    <button
                      type="button"
                      className="fhx-act is-sky"
                      onClick={() => {
                        sfx.open();
                        sendFishingInvite(activeDmContact.userId, activeDmContact.name);
                      }}
                    >
                      🎣 Rủ Câu
                    </button>
                    <button
                      type="button"
                      className="fhx-act is-view"
                      onClick={() => {
                        sfx.click();
                        setInspectTarget({ userId: activeDmContact.userId, hint: activeDmContact.friend });
                      }}
                    >
                      👁️
                    </button>
                  </div>
                </div>

                <div className="fhx-dm-log" ref={dmLogRef}>
                  {activeThreadMsgs.length === 0 ? (
                    <div className="fhx-dm-empty-log">
                      Bắt đầu cuộc trò chuyện riêng với <b>{activeDmContact.name}</b> ngay nào! 🌊
                    </div>
                  ) : (
                    activeThreadMsgs.map((m) => (
                      <div key={m.id} className={`fhx-dm-bubble ${m.isMine ? 'mine' : 'theirs'}`}>
                        <p>{m.text}</p>
                        <span>{fmtShortTime(m.at)}</span>
                      </div>
                    ))
                  )}
                </div>

                <div className="fhx-dm-quick">
                  {QUICK_DM_PHRASES.map((phrase) => (
                    <button
                      key={phrase}
                      type="button"
                      onClick={() => handleSendDm(undefined, phrase)}
                    >
                      {phrase}
                    </button>
                  ))}
                </div>

                <form className="fhx-dm-form" onSubmit={handleSendDm}>
                  <input
                    type="text"
                    className="fhx-search-input is-dm-input"
                    value={dmInput}
                    maxLength={140}
                    placeholder={`Nhắn riêng cho ${activeDmContact.name}...`}
                    onFocus={() => bus.emit('typing', true)}
                    onBlur={() => bus.emit('typing', false)}
                    onChange={(e) => setDmInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        e.stopPropagation();
                        (e.currentTarget as HTMLInputElement).blur();
                      }
                    }}
                  />
                  <button type="submit" className="fhx-cta is-sky" disabled={!dmInput.trim()}>
                    Gửi ➤
                  </button>
                </form>
              </>
            )}
          </div>
        </section>
      )}

      {/* ==================== TAB F: 🐟 TRAO ĐỔI CÁ CẦN THỦ (LUẬT ≥ 2 CON) ==================== */}
      {subTab === 'trade' && (
        <section className="fhx-panel">
          <FishCollectionTradeTab initialMode="trade" embeddedInFriends onClose={onClose} />
        </section>
      )}

      {/* ==================== PLAYER INSPECT MODAL ==================== */}
      {inspectTarget && (
        <PlayerInspectModal
          targetId={inspectTarget.userId}
          fallbackHint={inspectTarget.hint}
          onClose={() => setInspectTarget(null)}
          onSocialChange={() => void useSocialStore.getState().refreshAll({ silent: true })}
        />
      )}
    </div>
  );
}

const FRIENDS_HUB_CSS = `
.fhx-root {
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: #f1f5f9;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
  min-width: 0;
  max-width: 100%;
  padding-bottom: 6px;
}
.fhx-root *,
.fhx-root *::before,
.fhx-root *::after {
  box-sizing: border-box;
}
.fhx-num {
  font-variant-numeric: tabular-nums;
}

/* ---------- 1. HERO COMMAND BANNER ---------- */
.fhx-hero {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 18px;
  background:
    radial-gradient(ellipse 65% 110% at 8% 0%, rgba(16, 185, 129, 0.20), transparent 60%),
    radial-gradient(ellipse 55% 110% at 96% 100%, rgba(56, 189, 248, 0.18), transparent 62%),
    linear-gradient(135deg, rgba(13, 25, 50, 0.96) 0%, rgba(8, 15, 32, 0.98) 100%);
  border: 1px solid rgba(52, 211, 153, 0.34);
  box-shadow:
    0 12px 32px rgba(2, 6, 23, 0.45),
    inset 0 1px 0 rgba(167, 243, 208, 0.20);
}
.fhx-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.fhx-brand-col {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.fhx-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #6ee7b7;
}
.fhx-pulse-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #34d399;
  box-shadow: 0 0 10px #34d399;
  animation: fhxPulse 1.8s ease-in-out infinite;
}
@keyframes fhxPulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.35); opacity: 0.65; }
}
.fhx-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.fhx-title-row h3 {
  margin: 0;
  font-family: var(--font-display, inherit);
  font-size: 17px;
  font-weight: 900;
  letter-spacing: 0.02em;
  background: linear-gradient(180deg, #ffffff 0%, #a7f3d0 65%, #34d399 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
.fhx-code-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(56, 189, 248, 0.42);
  background: rgba(14, 165, 233, 0.14);
  color: #e0f2fe;
  font-size: 11.5px;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}
.fhx-code-chip:hover {
  transform: translateY(-1px);
  border-color: #7dd3fc;
  background: rgba(14, 165, 233, 0.24);
}
.fhx-code-lbl {
  font-size: 9.2px;
  font-weight: 800;
  color: #7dd3fc;
  letter-spacing: 0.05em;
}
.fhx-code-chip b {
  font-weight: 900;
  color: #ffffff;
}
.fhx-hero-btns {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
}
.fhx-pill-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 32px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: rgba(15, 23, 42, 0.82);
  color: #e2e8f0;
  font-size: 11.8px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.fhx-pill-btn:hover {
  border-color: #7dd3fc;
  color: #ffffff;
}
.fhx-pill-btn.is-sky {
  border-color: rgba(56, 189, 248, 0.5);
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.26), rgba(2, 132, 199, 0.34));
  color: #e0f2fe;
}
.fhx-pill-btn.is-sm {
  height: 28px;
  padding: 0 10px;
  font-size: 11px;
}
.fhx-icon-refresh {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: rgba(15, 23, 42, 0.85);
  color: #e2e8f0;
  font-size: 15px;
  font-weight: 900;
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: transform 0.2s ease, border-color 0.15s ease;
}
.fhx-icon-refresh:hover {
  transform: rotate(90deg);
  border-color: #34d399;
  color: #6ee7b7;
}

.fhx-hero-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.fhx-stats-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.fhx-stat-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 11px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.72);
  color: #cbd5e1;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease;
}
.fhx-stat-chip:hover {
  transform: translateY(-1px);
  border-color: rgba(255, 255, 255, 0.35);
}
.fhx-stat-chip b {
  font-size: 13px;
  font-weight: 900;
  color: #ffffff;
}
.fhx-stat-chip.is-online b { color: #34d399; }
.fhx-stat-chip.is-friends b { color: #6ee7b7; }
.fhx-stat-chip.has-alert {
  border-color: rgba(251, 113, 133, 0.65);
  background: rgba(244, 63, 94, 0.18);
  color: #ffe4e6;
}
.fhx-stat-chip.is-gift.has-alert {
  border-color: rgba(250, 204, 21, 0.68);
  background: rgba(245, 158, 11, 0.20);
  color: #fef3c7;
}
.fhx-quick-ctas {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.fhx-cta {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 34px;
  padding: 0 13px;
  border-radius: 11px;
  border: 1px solid transparent;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.14s ease, filter 0.14s ease;
}
.fhx-cta:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.06);
}
.fhx-cta:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.fhx-cta.is-gold {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #1c1004;
  box-shadow: 0 4px 16px rgba(245, 158, 11, 0.32);
}
.fhx-cta.is-emerald {
  background: linear-gradient(135deg, #34d399, #10b981);
  color: #052e16;
  box-shadow: 0 4px 16px rgba(16, 185, 129, 0.30);
}
.fhx-cta.is-sky {
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(14, 165, 233, 0.30);
}

/* ---------- 2. SUB-TABS RAIL ---------- */
.fhx-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px;
  border-radius: 14px;
  background: rgba(6, 12, 26, 0.82);
  border: 1px solid rgba(148, 163, 184, 0.18);
  overflow-x: auto;
  scrollbar-width: none;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-x;
}
.fhx-tabs::-webkit-scrollbar { display: none; }
.fhx-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
  padding: 8px 13px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: #cbd5e1;
  font-size: 12.2px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.fhx-tab:hover {
  color: #ffffff;
  background: rgba(148, 163, 184, 0.12);
}
.fhx-tab.on.is-em {
  background: linear-gradient(135deg, #34d399, #059669);
  color: #052e16;
  box-shadow: 0 4px 14px rgba(16, 185, 129, 0.34);
}
.fhx-tab.on.is-rose {
  background: linear-gradient(135deg, #fb7185, #e11d48);
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(244, 63, 94, 0.34);
}
.fhx-tab.on.is-gold {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #1c1004;
  box-shadow: 0 4px 14px rgba(245, 158, 11, 0.34);
}
.fhx-tab.on.is-sky {
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(14, 165, 233, 0.34);
}
.fhx-tab.on.is-violet {
  background: linear-gradient(135deg, #a78bfa, #7c3aed);
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(124, 58, 237, 0.34);
}
.fhx-tab-cnt {
  font-style: normal;
  font-size: 10.5px;
  font-weight: 900;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.32);
  color: inherit;
}
.fhx-tab-alert {
  font-style: normal;
  font-size: 10.5px;
  font-weight: 900;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  display: inline-grid;
  place-items: center;
  background: #f43f5e;
  color: #ffffff;
  box-shadow: 0 0 10px rgba(244, 63, 94, 0.65);
}
.fhx-tab-alert.is-gold {
  background: #f59e0b;
  color: #1c1004;
  box-shadow: 0 0 10px rgba(245, 158, 11, 0.65);
}
.fhx-tab-alert.is-sky {
  background: #0ea5e9;
  color: #ffffff;
  box-shadow: 0 0 10px rgba(14, 165, 233, 0.65);
}

/* ---------- 3. PANEL CONTAINER & TOOLBAR ---------- */
.fhx-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.fhx-panel {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 14px;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(13, 25, 50, 0.90), rgba(8, 15, 32, 0.95));
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.fhx-panel.is-gift-hero {
  border-color: rgba(250, 204, 21, 0.32);
  background:
    radial-gradient(ellipse 60% 90% at 10% 0%, rgba(250, 204, 21, 0.12), transparent 60%),
    linear-gradient(180deg, rgba(16, 28, 54, 0.94), rgba(8, 15, 32, 0.96));
}
.fhx-sec-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.fhx-sec-head h4 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 900;
  color: #f8fafc;
}
.fhx-sec-head span {
  font-size: 11.2px;
  color: #94a3b8;
}
.fhx-sec-head b {
  color: #fde047;
}

.fhx-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.fhx-filter-pills {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.fhx-fchip {
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.72);
  color: #cbd5e1;
  font-size: 11.4px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.14s ease;
}
.fhx-fchip:hover {
  border-color: rgba(52, 211, 153, 0.55);
  color: #ffffff;
}
.fhx-fchip.on {
  border-color: #34d399;
  background: rgba(16, 185, 129, 0.22);
  color: #a7f3d0;
}
.fhx-toolbar-right {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.fhx-mini-search {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 10px;
  height: 32px;
  border-radius: 10px;
  background: rgba(4, 10, 24, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.26);
}
.fhx-mini-search:focus-within {
  border-color: #38bdf8;
}
.fhx-sort-sel {
  height: 32px;
  padding: 0 10px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.26);
  background: rgba(4, 10, 24, 0.88);
  color: #e2e8f0;
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}

/* Override theme.css .panel input[type='text'] with higher specificity (0,3,1) so ZERO double borders! */
.panel .fhx-root input.fhx-search-input[type='text'],
.fhx-root input.fhx-search-input[type='text'] {
  flex: 1;
  min-width: 0;
  width: 100%;
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
  background: transparent !important;
  padding: 0 !important;
  margin: 0 !important;
  color: #f8fafc;
  font-family: inherit;
  font-size: 13px;
  font-weight: 600;
}
.panel .fhx-root input.fhx-search-input.is-mini[type='text'],
.fhx-root input.fhx-search-input.is-mini[type='text'] {
  width: 128px;
  font-size: 12px;
}
.panel .fhx-root input.fhx-search-input[type='text']::placeholder,
.fhx-root input.fhx-search-input[type='text']::placeholder {
  color: #64748b;
}

/* ---------- 4. LUMINOUS FRIEND CARDS ---------- */
.fhx-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
}
.fhx-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px;
  border-radius: 16px;
  background: linear-gradient(165deg, rgba(16, 30, 58, 0.92), rgba(7, 14, 30, 0.96));
  border: 1px solid color-mix(in srgb, var(--aff-col, #94a3b8) 38%, rgba(148, 163, 184, 0.22));
  box-shadow: 0 8px 22px rgba(2, 6, 23, 0.36);
  min-width: 0;
  transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}
.fhx-card::before {
  content: '';
  position: absolute;
  top: 0;
  left: 16px;
  right: 16px;
  height: 2px;
  border-radius: 999px;
  background: linear-gradient(90deg, transparent, var(--aff-col, #34d399), transparent);
  opacity: 0.72;
}
.fhx-card.is-online {
  border-color: rgba(52, 211, 153, 0.52);
  box-shadow: 0 8px 24px rgba(16, 185, 129, 0.14);
}
.fhx-card.tier-5 {
  border-color: rgba(244, 114, 182, 0.65);
  box-shadow: 0 0 24px rgba(244, 114, 182, 0.20), 0 8px 24px rgba(2, 6, 23, 0.45);
}
.fhx-card:hover {
  transform: translateY(-2px);
}

.fhx-card-top {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  min-width: 0;
}
.fhx-ava-btn,
.fhx-ava-sm,
.fhx-ava-xs {
  position: relative;
  flex-shrink: 0;
  border-radius: 14px;
  border: 1.5px solid rgba(56, 189, 248, 0.38);
  background: radial-gradient(circle at 50% 35%, rgba(56, 189, 248, 0.24), rgba(15, 23, 42, 0.92));
  display: grid;
  place-items: center;
  overflow: visible;
}
.fhx-ava-btn {
  width: 56px;
  height: 56px;
  padding: 0;
  cursor: pointer;
}
.fhx-card.is-online .fhx-ava-btn {
  border-color: #34d399;
  box-shadow: 0 0 14px rgba(52, 211, 153, 0.35);
}
.fhx-ava-sm {
  width: 44px;
  height: 44px;
  border-radius: 12px;
}
.fhx-ava-xs {
  width: 38px;
  height: 38px;
  border-radius: 11px;
}
.fhx-status-dot {
  position: absolute;
  right: -3px;
  bottom: -3px;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  border: 2px solid #081022;
}
.fhx-status-dot.on {
  background: #22c55e;
  box-shadow: 0 0 8px #22c55e;
}
.fhx-status-dot.off {
  background: #64748b;
}

.fhx-card-id {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.fhx-name-line {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.fhx-name-btn {
  all: unset;
  font-size: 14px;
  font-weight: 900;
  color: #ffffff;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fhx-name-btn:hover {
  color: #7dd3fc;
}
.fhx-lv {
  font-style: normal;
  flex-shrink: 0;
  font-size: 10.2px;
  font-weight: 900;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(250, 204, 21, 0.16);
  border: 1px solid rgba(250, 204, 21, 0.34);
  color: #fde68a;
}
.fhx-bot-tag {
  flex-shrink: 0;
  font-size: 9px;
  font-weight: 900;
  padding: 1px 5px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.18);
  color: #cbd5e1;
}
.fhx-status-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
}
.fhx-live-pill {
  font-size: 10.6px;
  font-weight: 800;
  padding: 1.5px 7px;
  border-radius: 999px;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fhx-live-pill.on {
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.44);
  color: #a7f3d0;
}
.fhx-live-pill.off {
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.18);
  color: #94a3b8;
}
.fhx-title-mini {
  font-size: 10.5px;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fhx-gear-line {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  font-size: 11px;
  color: #cbd5e1;
}
.fhx-rod-txt {
  font-weight: 700;
  color: #e2e8f0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 140px;
}
.fhx-mini-stat {
  font-size: 10.6px;
  font-weight: 800;
  color: #7dd3fc;
}

.fhx-pin-btn {
  width: 30px;
  height: 30px;
  flex-shrink: 0;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.72);
  color: #94a3b8;
  font-size: 14px;
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: transform 0.14s ease, border-color 0.14s ease;
}
.fhx-pin-btn:hover { transform: scale(1.08); border-color: #fbbf24; color: #fde047; }
.fhx-pin-btn.on {
  border-color: rgba(250, 204, 21, 0.62);
  background: rgba(245, 158, 11, 0.20);
  color: #fde047;
}

/* Affinity Bar */
.fhx-aff-strip {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 9px;
  border-radius: 10px;
  background: rgba(4, 10, 24, 0.56);
  border: 1px solid rgba(148, 163, 184, 0.14);
}
.fhx-aff-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 10.8px;
  font-weight: 800;
}
.fhx-aff-head small { color: #cbd5e1; font-weight: 800; }
.fhx-aff-rail {
  height: 5px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.9);
  overflow: hidden;
}
.fhx-aff-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--aff-col, #34d399), #fde047);
  transition: width 0.25s ease;
}

/* Action Buttons */
.fhx-live-acts {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
}
.fhx-card-acts {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.fhx-rm-wrap {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.fhx-act {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  min-height: 30px;
  padding: 4px 9px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.85);
  color: #e2e8f0;
  font-family: inherit;
  font-size: 11.2px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.12s ease, filter 0.12s ease, border-color 0.12s ease;
}
.fhx-act:hover:not(:disabled) {
  transform: translateY(-1px);
  border-color: rgba(255, 255, 255, 0.42);
}
.fhx-act:disabled {
  opacity: 0.52;
  cursor: not-allowed;
}
.fhx-act.is-go {
  background: linear-gradient(135deg, #34d399, #059669);
  border-color: rgba(167, 243, 208, 0.5);
  color: #052e16;
}
.fhx-act.is-sky {
  background: rgba(14, 165, 233, 0.22);
  border-color: rgba(56, 189, 248, 0.46);
  color: #bae6fd;
}
.fhx-act.is-party {
  background: rgba(16, 185, 129, 0.18);
  border-color: rgba(52, 211, 153, 0.46);
  color: #a7f3d0;
}
.fhx-act.is-pvp {
  background: rgba(234, 88, 12, 0.24);
  border-color: rgba(251, 146, 60, 0.52);
  color: #ffedd5;
}
.fhx-act.is-gold {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  border-color: rgba(254, 240, 138, 0.6);
  color: #1c1004;
}
.fhx-act.is-pulse {
  animation: fhxPulseBtn 1.5s ease-in-out infinite;
}
@keyframes fhxPulseBtn {
  0%, 100% { box-shadow: 0 0 0 0 rgba(250, 204, 21, 0.5); }
  50% { box-shadow: 0 0 14px 2px rgba(250, 204, 21, 0.45); }
}
.fhx-act.is-gift {
  background: rgba(245, 158, 11, 0.18);
  border-color: rgba(250, 204, 21, 0.46);
  color: #fef08a;
}
.fhx-act.is-done {
  background: rgba(15, 23, 42, 0.58);
  border-color: rgba(52, 211, 153, 0.25);
  color: #6ee7b7;
}
.fhx-act.is-dm {
  background: rgba(139, 92, 246, 0.20);
  border-color: rgba(167, 139, 250, 0.46);
  color: #ddd6fe;
}
.fhx-act.is-dm.has-unread {
  background: linear-gradient(135deg, #a78bfa, #7c3aed);
  color: #ffffff;
}
.fhx-act.is-like {
  background: rgba(244, 63, 94, 0.16);
  border-color: rgba(251, 113, 133, 0.36);
  color: #fda4af;
}
.fhx-act.is-like.on {
  background: rgba(244, 63, 94, 0.32);
  border-color: rgba(251, 113, 133, 0.72);
  color: #ffffff;
}
.fhx-act.is-view:hover {
  border-color: #38bdf8;
  color: #e0f2fe;
}
.fhx-act.is-danger {
  background: rgba(239, 68, 68, 0.26);
  border-color: rgba(248, 113, 113, 0.55);
  color: #fecaca;
}
.fhx-act.is-cancel {
  background: rgba(30, 41, 59, 0.8);
  color: #cbd5e1;
}
.fhx-act.is-ghost-rm {
  min-width: 30px;
  padding: 4px 7px;
  background: transparent;
  border-color: rgba(148, 163, 184, 0.16);
  color: #94a3b8;
}
.fhx-act.is-ghost-rm:hover {
  border-color: rgba(248, 113, 113, 0.5);
  color: #fda4af;
}

/* ---------- 5. LIST ROWS (REQUESTS / GIFTS / SEARCH) ---------- */
.fhx-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.fhx-mt { margin-top: 4px; }
.fhx-row-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.76);
  border: 1px solid rgba(148, 163, 184, 0.18);
  min-width: 0;
}
.fhx-row-card.is-gift-row {
  border-color: color-mix(in srgb, var(--gc, #fbbf24) 48%, rgba(148, 163, 184, 0.18));
  background: linear-gradient(90deg, color-mix(in srgb, var(--gc, #fbbf24) 12%, rgba(15, 23, 42, 0.85)), rgba(15, 23, 42, 0.8));
}
.fhx-row-user {
  all: unset;
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
}
.fhx-row-user.is-static { cursor: default; }
.fhx-row-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.fhx-row-meta b {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 13px;
  font-weight: 800;
  color: #f8fafc;
  min-width: 0;
  flex-wrap: wrap;
}
.fhx-row-meta b small {
  font-size: 11px;
  color: #cbd5e1;
  font-weight: 700;
}
.fhx-row-meta span {
  font-size: 11.2px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fhx-row-btns {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}
.fhx-badge-ok {
  font-size: 11.2px;
  font-weight: 800;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.44);
  color: #a7f3d0;
}

/* ---------- 6. GIFTS PICKER & AFFINITY TIERS ---------- */
.fhx-gift-picker {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.fhx-gift-opt {
  display: flex;
  align-items: center;
  gap: 9px;
  text-align: left;
  padding: 9px 11px;
  border-radius: 13px;
  border: 1.5px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.78);
  color: #f8fafc;
  cursor: pointer;
  transition: all 0.15s ease;
}
.fhx-gift-opt:hover {
  border-color: color-mix(in srgb, var(--gc, #fbbf24) 60%, #ffffff);
}
.fhx-gift-opt.on {
  border-color: var(--gc, #fbbf24);
  background: color-mix(in srgb, var(--gc, #fbbf24) 16%, rgba(15, 23, 42, 0.92));
  box-shadow: 0 0 18px color-mix(in srgb, var(--gc, #fbbf24) 24%, transparent);
}
.fhx-go-ico {
  font-size: 24px;
  flex-shrink: 0;
}
.fhx-gift-opt b {
  display: block;
  font-size: 12.5px;
  font-weight: 900;
  color: #ffffff;
}
.fhx-gift-opt small {
  display: block;
  font-size: 10.5px;
  color: #cbd5e1;
  line-height: 1.3;
  margin-top: 2px;
}
.fhx-gift-bar-acts {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.fhx-tiers-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 7px;
}
.fhx-tier-card {
  padding: 9px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid color-mix(in srgb, var(--tc, #94a3b8) 42%, rgba(148, 163, 184, 0.16));
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.fhx-tc-top {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--tc, #f8fafc);
}
.fhx-tc-req {
  font-size: 10.2px;
  font-weight: 800;
  color: #fde68a;
}
.fhx-tier-card p {
  margin: 0;
  font-size: 10.4px;
  color: #94a3b8;
  line-height: 1.35;
}

/* ---------- 7. DISCOVER SEARCH & SUGGESTIONS ---------- */
.fhx-search-box {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 0 12px;
  min-height: 42px;
  border-radius: 13px;
  background: rgba(4, 10, 24, 0.88);
  border: 1.5px solid rgba(56, 189, 248, 0.34);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}
.fhx-search-box:focus-within {
  border-color: #38bdf8;
  box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.18);
}
.fhx-search-ico { font-size: 15px; flex-shrink: 0; }
.fhx-search-clear {
  width: 26px;
  height: 26px;
  flex-shrink: 0;
  border-radius: 50%;
  border: none;
  background: rgba(148, 163, 184, 0.22);
  color: #e2e8f0;
  font-size: 11px;
  font-weight: 900;
  cursor: pointer;
  display: grid;
  place-items: center;
  padding: 0;
}
.fhx-sug-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}
.fhx-sug-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.18);
  min-width: 0;
}
.fhx-sug-card.is-online {
  border-color: rgba(52, 211, 153, 0.44);
}
.fhx-sug-top {
  all: unset;
  display: flex;
  align-items: center;
  gap: 9px;
  cursor: pointer;
  min-width: 0;
}
.fhx-sug-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.fhx-sug-meta b {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12.8px;
  font-weight: 800;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fhx-sug-meta span {
  font-size: 10.8px;
  font-weight: 700;
  color: #7dd3fc;
}
.fhx-sug-meta small {
  font-size: 10.4px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fhx-sug-acts {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 6px;
}

/* ---------- 8. PRIVATE WHISPER DM MESSENGER ---------- */
.fhx-dm-shell {
  display: grid;
  grid-template-columns: 245px minmax(0, 1fr);
  gap: 10px;
  min-height: 390px;
  max-height: 520px;
}
.fhx-dm-sidebar,
.fhx-dm-main {
  display: flex;
  flex-direction: column;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(13, 25, 50, 0.92), rgba(7, 14, 30, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.18);
  min-height: 0;
  overflow: hidden;
}
.fhx-dm-side-head {
  padding: 10px 12px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
  font-size: 12.5px;
  color: #f8fafc;
}
.fhx-dm-contacts {
  flex: 1;
  overflow-y: auto;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  padding: 6px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.fhx-dm-contact {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  text-align: left;
  padding: 8px;
  border-radius: 12px;
  border: 1px solid transparent;
  background: rgba(15, 23, 42, 0.55);
  color: #e2e8f0;
  cursor: pointer;
  transition: all 0.14s ease;
}
.fhx-dm-contact:hover {
  background: rgba(30, 41, 59, 0.72);
}
.fhx-dm-contact.on {
  border-color: rgba(167, 139, 250, 0.58);
  background: rgba(124, 58, 237, 0.22);
}
.fhx-dm-cmeta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.fhx-dm-ctop {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
}
.fhx-dm-ctop b {
  font-size: 12.2px;
  font-weight: 800;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fhx-dm-cmeta small {
  font-size: 10.6px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fhx-dm-badge {
  font-style: normal;
  font-size: 10px;
  font-weight: 900;
  min-width: 17px;
  height: 17px;
  padding: 0 5px;
  border-radius: 999px;
  display: inline-grid;
  place-items: center;
  background: #38bdf8;
  color: #06101f;
}
.fhx-dm-empty-side {
  padding: 20px 12px;
  font-size: 11.5px;
  color: #94a3b8;
  text-align: center;
}

.fhx-dm-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(15, 23, 42, 0.75);
}
.fhx-dm-back {
  display: none;
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.9);
  color: #f8fafc;
  font-size: 16px;
  font-weight: 900;
  cursor: pointer;
}
.fhx-dm-huser {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.fhx-dm-huser b {
  font-size: 13.5px;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fhx-dm-huser small {
  font-size: 10.8px;
  color: #94a3b8;
}
.fhx-dm-huser small.on { color: #6ee7b7; }
.fhx-dm-hacts {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}

.fhx-dm-log {
  flex: 1;
  min-height: 180px;
  overflow-y: auto;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.fhx-dm-empty-log {
  margin: auto;
  text-align: center;
  font-size: 12px;
  color: #94a3b8;
  padding: 16px;
}
.fhx-dm-bubble {
  max-width: 82%;
  padding: 8px 11px;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  word-break: break-word;
}
.fhx-dm-bubble p {
  margin: 0;
  font-size: 12.6px;
  line-height: 1.4;
}
.fhx-dm-bubble span {
  font-size: 9.8px;
  opacity: 0.72;
  align-self: flex-end;
}
.fhx-dm-bubble.mine {
  align-self: flex-end;
  background: linear-gradient(135deg, #0ea5e9, #0284c7);
  color: #ffffff;
  border-bottom-right-radius: 4px;
}
.fhx-dm-bubble.theirs {
  align-self: flex-start;
  background: rgba(30, 41, 59, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.22);
  color: #f1f5f9;
  border-bottom-left-radius: 4px;
}

.fhx-dm-quick {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 6px 10px 4px;
  overflow-x: auto;
  scrollbar-width: none;
  border-top: 1px solid rgba(148, 163, 184, 0.12);
}
.fhx-dm-quick::-webkit-scrollbar { display: none; }
.fhx-dm-quick button {
  flex-shrink: 0;
  padding: 4px 9px;
  border-radius: 999px;
  border: 1px solid rgba(56, 189, 248, 0.30);
  background: rgba(14, 165, 233, 0.12);
  color: #bae6fd;
  font-size: 10.8px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}
.fhx-dm-quick button:hover {
  background: rgba(14, 165, 233, 0.26);
  color: #ffffff;
}

.fhx-dm-form {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 8px 10px 10px;
  background: rgba(4, 10, 24, 0.7);
}
.fhx-dm-form .fhx-search-input.is-dm-input[type='text'] {
  padding: 8px 12px !important;
  border-radius: 11px !important;
  background: rgba(15, 23, 42, 0.9) !important;
  border: 1px solid rgba(148, 163, 184, 0.28) !important;
  min-height: 36px;
}
.fhx-dm-form .fhx-search-input.is-dm-input[type='text']:focus {
  border-color: #38bdf8 !important;
}

/* ---------- 9. EMPTY & LOADING ---------- */
.fhx-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  gap: 8px;
  padding: 28px 16px;
  color: #cbd5e1;
}
.fhx-empty.is-compact { padding: 18px 12px; }
.fhx-empty-ico { font-size: 32px; }
.fhx-empty p {
  margin: 0;
  font-size: 12px;
  color: #94a3b8;
  max-width: 440px;
  line-height: 1.45;
}
.fhx-muted-line {
  font-size: 12px;
  color: #94a3b8;
  padding: 8px 4px;
}
.fhx-spin {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  border: 3px solid rgba(52, 211, 153, 0.24);
  border-top-color: #34d399;
  animation: fhxSpin 0.8s linear infinite;
}
@keyframes fhxSpin {
  to { transform: rotate(360deg); }
}

/* ---------- 10. RESPONSIVE (TABLET & MOBILE PORTRAIT + LANDSCAPE) ---------- */
@media (max-width: 960px) {
  .fhx-grid {
    grid-template-columns: 1fr;
  }
  .fhx-gift-picker {
    grid-template-columns: 1fr;
  }
  .fhx-tiers-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .fhx-sug-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 720px) {
  .fhx-hero {
    padding: 11px 12px;
    border-radius: 15px;
  }
  .fhx-title-row h3 { font-size: 15px; }
  .fhx-panel { padding: 11px; border-radius: 14px; }
  .fhx-tab {
    padding: 8px 11px;
    min-height: 36px;
    font-size: 11.8px;
  }
  .fhx-fchip,
  .fhx-act,
  .fhx-cta,
  .fhx-pill-btn {
    min-height: 36px;
  }
  .fhx-icon-refresh {
    width: 36px;
    height: 36px;
  }
  .fhx-pin-btn {
    width: 34px;
    height: 34px;
  }
  .fhx-toolbar-right {
    width: 100%;
    flex-wrap: wrap;
    gap: 6px;
  }
  .fhx-mini-search {
    flex: 1 1 160px;
    min-width: 0;
    height: 36px;
  }
  .fhx-sort-sel {
    flex: 0 1 auto;
    max-width: 100%;
    height: 36px;
    font-size: 12px;
  }
  .panel .fhx-root input.fhx-search-input[type='text'],
  .fhx-root input.fhx-search-input[type='text'] {
    font-size: 16px !important;
  }
  .panel .fhx-root input.fhx-search-input.is-mini[type='text'],
  .fhx-root input.fhx-search-input.is-mini[type='text'] {
    width: 100%;
    font-size: 16px !important;
  }
  .fhx-live-acts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .fhx-row-card {
    flex-wrap: wrap;
    gap: 8px;
  }
  .fhx-row-btns {
    width: 100%;
    justify-content: flex-end;
    flex-wrap: wrap;
  }
  .fhx-tiers-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .fhx-sug-grid {
    grid-template-columns: 1fr;
  }
  /* Mobile DM Drill-Down */
  .fhx-dm-shell {
    grid-template-columns: 1fr;
    min-height: 0;
    height: min(360px, calc(100dvh - 190px));
    max-height: calc(100dvh - 190px);
  }
  .fhx-dm-shell.has-thread .fhx-dm-sidebar {
    display: none;
  }
  .fhx-dm-shell:not(.has-thread) .fhx-dm-main {
    display: none;
  }
  .fhx-dm-back {
    display: grid;
    place-items: center;
  }
}

@media (max-width: 520px) {
  .fhx-toolbar {
    gap: 7px;
  }
  .fhx-toolbar-right {
    width: 100%;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  .fhx-mini-search {
    flex: 1 1 100%;
    width: 100%;
    min-width: 0;
  }
  .fhx-sort-sel {
    flex: 1 1 100%;
    width: 100%;
  }
}

@media (max-width: 420px) {
  .fhx-stats-row {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .fhx-stat-chip {
    justify-content: center;
  }
  .fhx-quick-ctas {
    width: 100%;
  }
  .fhx-quick-ctas .fhx-cta {
    flex: 1;
  }
}

@media (max-height: 500px) {
  .fhx-hero {
    padding: 9px 12px;
    gap: 7px;
  }
  .fhx-dm-shell {
    min-height: 0;
    height: min(230px, calc(100dvh - 115px));
    max-height: calc(100dvh - 115px);
  }
  .fhx-dm-log {
    min-height: 80px;
  }
}
@media (pointer: coarse) {
  .fhx-dm-form input {
    font-size: 16px;
    min-height: 38px;
  }
  .fhx-dm-quick button {
    min-height: 32px;
    padding: 4px 9px;
  }
  .fhx-search-clear {
    width: 34px;
    height: 34px;
  }
}
`;
