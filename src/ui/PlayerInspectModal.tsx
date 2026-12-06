import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { FishVisual } from '../art/fishArt';
import { BobberVisual, ReelVisual, RodEnchantBadge, RodVisual } from '../art/fishingVisuals';
import { FISH_MUTATIONS, formatLongCountdown, getTimedMapStatus, isTimedMap } from '../game/config/events';
import { FISH_BY_ID, fishKg } from '../game/config/life';
import { getRankedLeagueInfo } from '../game/logic/tournaments';
import {
  COSMETIC_BY_ID,
  RARITY_COLOR,
  RARITY_NAME,
  ROD_BY_ID,
  type RodRarity,
} from '../game/config/shops';
import { BOBBER_BY_ID, REEL_BY_ID } from '../game/config/tackle';
import { TITLE_BY_ID } from '../game/config/titles';
import { fmt } from '../game/utils';
import {
  inviteToParty,
  sendFishingInvite,
  sendPlayerInteract,
  useOnlineStore,
  type OnlinePlayerBroadcast,
} from '../services/online';
import {
  acceptFriendRequest,
  anglerToAvatarLook,
  buildInstantProfileSeed,
  fetchAnglerProfile,
  getAffinityInfo,
  patchCachedAnglerProfile,
  removeFriend,
  sendFriendGift,
  sendFriendRequest,
  toggleAnglerLike,
  type CosmeticSlotKey,
  type PublicAnglerProfile,
  type PublicAnglerSummary,
} from '../services/socialApi';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { MAPS, isMapOpen, type TownMapId } from '../world/map';
import { sfx } from '../world/sfx';
import { T } from '../world/textures';
import { HeroDoll, type DollView } from './HeroDoll';
import { TitleBadge } from './TitleBadge';
import { CosmeticThumb } from './WardrobeView';

export interface PlayerInspectModalProps {
  targetId: string;
  fallbackHint?: Partial<PublicAnglerSummary> | null;
  livePeer?: OnlinePlayerBroadcast | null;
  onClose: () => void;
  onSocialChange?: () => void;
}

const SLOT_ORDER: readonly { key: CosmeticSlotKey; label: string }[] = [
  { key: 'wings', label: 'Cánh' },
  { key: 'pet', label: 'Thú Cưng' },
  { key: 'hat', label: 'Mũ' },
  { key: 'top', label: 'Áo' },
  { key: 'bottom', label: 'Quần' },
  { key: 'shoes', label: 'Giày' },
  { key: 'back', label: 'Ba-lô' },
  { key: 'face', label: 'Kính' },
  { key: 'neck', label: 'Vòng Cổ' },
  { key: 'ear', label: 'Khuyên Tai' },
];

const RARITY_ORDER: readonly RodRarity[] = ['N', 'R', 'SR', 'SSR', 'UR', 'MYTHIC'];

const TURN_DIRS: readonly { dir: DollView; label: string }[] = [
  { dir: 'down', label: 'Trước' },
  { dir: 'side', label: 'Phải' },
  { dir: 'up', label: 'Sau' },
  { dir: 'left', label: 'Trái' },
];

const MAP_NAME: Record<TownMapId, string> = {
  lake: 'Vịnh Thanh Bình',
  coral_island: 'Đảo San Hô',
  lantern_town: 'Phố Hoa Đăng',
  aurora_fjord: 'Vịnh Cực Quang',
  sunset_mirage: 'Ảo Ảnh Hoàng Hôn',
  starfall_abyss: 'Đầm Sao Băng',
};

interface ShowcaseTheme {
  tier: RodRarity;
  badge: string;
  accent: string;
  accent2: string;
  glow: string;
  surface: string;
}

const SHOWCASE_THEMES: Record<RodRarity, ShowcaseTheme> = {
  MYTHIC: {
    tier: 'MYTHIC',
    badge: '✦ HUYỀN THOẠI',
    accent: '#22d3ee',
    accent2: '#c084fc',
    glow: 'rgba(34, 211, 238, 0.34)',
    surface: 'rgba(34, 211, 238, 0.14)',
  },
  UR: {
    tier: 'UR',
    badge: '◈ SIÊU VIỆT',
    accent: '#f43f5e',
    accent2: '#fde047',
    glow: 'rgba(244, 63, 94, 0.32)',
    surface: 'rgba(244, 63, 94, 0.13)',
  },
  SSR: {
    tier: 'SSR',
    badge: '★ HOÀNG KIM',
    accent: '#f59e0b',
    accent2: '#fef08a',
    glow: 'rgba(245, 158, 11, 0.3)',
    surface: 'rgba(245, 158, 11, 0.13)',
  },
  SR: {
    tier: 'SR',
    badge: '◆ TINH ANH',
    accent: '#a855f7',
    accent2: '#38bdf8',
    glow: 'rgba(168, 85, 247, 0.28)',
    surface: 'rgba(168, 85, 247, 0.12)',
  },
  R: {
    tier: 'R',
    badge: '● CAO THỦ',
    accent: '#38bdf8',
    accent2: '#2dd4bf',
    glow: 'rgba(56, 189, 248, 0.24)',
    surface: 'rgba(56, 189, 248, 0.11)',
  },
  N: {
    tier: 'N',
    badge: '🎣 NGƯ THỦ',
    accent: '#2dd4bf',
    accent2: '#38bdf8',
    glow: 'rgba(45, 212, 191, 0.22)',
    surface: 'rgba(45, 212, 191, 0.1)',
  },
};

function normalizeMapId(raw?: string | null): TownMapId {
  if (raw === 'coral_island') return 'coral_island';
  if (raw === 'lantern_town') return 'lantern_town';
  if (raw === 'aurora_fjord') return 'aurora_fjord';
  if (raw === 'sunset_mirage') return 'sunset_mirage';
  if (raw === 'starfall_abyss') return 'starfall_abyss';
  return 'lake';
}

function highestPrestigeRarity(profile: PublicAnglerProfile): RodRarity {
  let bestRank = 0;
  let best: RodRarity = 'N';
  const rodDef = ROD_BY_ID[profile.rodId];
  if (rodDef) {
    const rk = RARITY_ORDER.indexOf(rodDef.rarity);
    if (rk > bestRank) {
      bestRank = rk;
      best = rodDef.rarity;
    }
  }
  for (const { key } of SLOT_ORDER) {
    const id = profile.cosmetics[key];
    const def = id ? COSMETIC_BY_ID[id] : null;
    if (!def) continue;
    const rk = RARITY_ORDER.indexOf(def.rarity);
    if (rk > bestRank) {
      bestRank = rk;
      best = def.rarity;
    }
  }
  const tDef = profile.activeTitle ? TITLE_BY_ID[profile.activeTitle] : null;
  if (tDef?.tier === 'mythic' && bestRank < 5) return 'MYTHIC';
  if (tDef?.tier === 'legend' && bestRank < 3) return 'SSR';
  return best;
}

function highestCosmeticAura(cosmetics: PublicAnglerProfile['cosmetics'], rodRarity?: RodRarity): string | null {
  let best: RodRarity | null = null;
  let bestRank = -1;
  for (const { key } of SLOT_ORDER) {
    const id = cosmetics[key];
    const def = id ? COSMETIC_BY_ID[id] : null;
    if (!def) continue;
    const rk = RARITY_ORDER.indexOf(def.rarity);
    if (rk > bestRank) {
      bestRank = rk;
      best = def.rarity;
    }
  }
  if (rodRarity) {
    const rk = RARITY_ORDER.indexOf(rodRarity);
    if (rk > bestRank) {
      bestRank = rk;
      best = rodRarity;
    }
  }
  return best && bestRank >= 2 ? best : null;
}

export function PlayerInspectModal({
  targetId,
  fallbackHint,
  livePeer,
  onClose,
  onSocialChange,
}: PlayerInspectModalProps) {
  const myFish = useGame((s) => s.game.stats.fish);
  const mySpecies = useGame((s) => Object.keys(s.game.fishing.best).length);
  const myBiggestCm = useGame((s) => s.game.fishing.biggest?.cm ?? 0);
  const toast = useGame((s) => s.toast);

  // Selector chuỗi nguyên thủy: KHÔNG BAO GIỜ re-render khi tọa độ x/y người chơi thay đổi 15 lần/giây!
  const livePresenceKey = useOnlineStore((s) => {
    const p = s.peers.find((x) => x.userId === targetId);
    if (p) {
      const m = normalizeMapId(p.map);
      const act = p.fishing ? (p.fishing.phase === 'reel' ? 'reel' : 'cast') : p.inBoat ? 'boat' : 'idle';
      return `room|${m}|${act}`;
    }
    const w = s.worldPlayers.find((x) => x.userId === targetId);
    if (w) {
      const m = normalizeMapId(w.map);
      const act = w.isFishing ? 'cast' : w.inBoat ? 'boat' : 'idle';
      return `world|${m}|${act}`;
    }
    return 'off';
  });

  const hintRef = useRef(fallbackHint);
  hintRef.current = fallbackHint;
  const peerRef = useRef(livePeer);
  peerRef.current = livePeer;

  const initialSeed = useMemo(() => {
    const live =
      livePeer ?? useOnlineStore.getState().peers.find((x) => x.userId === targetId) ?? null;
    return buildInstantProfileSeed(targetId, fallbackHint ?? undefined, live, useGame.getState().game);
  }, [targetId]);

  const [profile, setProfile] = useState<PublicAnglerProfile | null>(initialSeed);
  const [hydrating, setHydrating] = useState(!initialSeed);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadSeq, setReloadSeq] = useState(0);
  const [busyFriend, setBusyFriend] = useState(false);
  const [busyLike, setBusyLike] = useState(false);
  const [busyGift, setBusyGift] = useState(false);
  const [likePop, setLikePop] = useState(false);
  const [confirmUnfriend, setConfirmUnfriend] = useState(false);
  const [dir, setDir] = useState<DollView>('down');
  const [compactLandscape, setCompactLandscape] = useState(
    () => typeof window !== 'undefined' && window.innerHeight <= 500 && window.innerWidth >= 600,
  );

  useEffect(() => {
    const onResize = () =>
      setCompactLandscape(window.innerHeight <= 500 && window.innerWidth >= 600);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!confirmUnfriend) return;
    const id = window.setTimeout(() => setConfirmUnfriend(false), 4000);
    return () => window.clearTimeout(id);
  }, [confirmUnfriend]);

  // Esc chỉ đóng thẻ hồ sơ đối phương, không đóng bảng phía sau
  useEffect(() => {
    const onKeyCapture = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyCapture, true);
    return () => window.removeEventListener('keydown', onKeyCapture, true);
  }, [onClose]);

  // Mở tức thì bằng seed/cache (0ms), đồng bộ nền từ DB để cập nhật đầy đủ kỷ lục & danh hiệu
  useEffect(() => {
    let alive = true;
    const live =
      peerRef.current ?? useOnlineStore.getState().peers.find((x) => x.userId === targetId) ?? null;
    const seed = buildInstantProfileSeed(
      targetId,
      hintRef.current ?? undefined,
      live,
      useGame.getState().game,
    );
    if (seed) {
      setProfile(seed);
      setHydrating(false);
    } else {
      setProfile(null);
      setHydrating(true);
    }
    setLoadFailed(false);
    setConfirmUnfriend(false);
    setDir('down');

    void fetchAnglerProfile(targetId, hintRef.current ?? undefined, useGame.getState().game, {
      forceRefresh: reloadSeq > 0,
    })
      .then((res) => {
        if (!alive) return;
        if (res) {
          // Giữ lại chỉ số live mới hơn nếu đối phương vừa câu ngay trong phòng mà chưa kịp push save
          const curPeer = useOnlineStore.getState().peers.find((x) => x.userId === targetId);
          if (curPeer) {
            res.fishCount = Math.max(res.fishCount, curPeer.meta?.totalFish ?? 0);
            res.speciesCount = Math.max(res.speciesCount, curPeer.meta?.speciesCount ?? 0);
            res.biggestCm = Math.max(res.biggestCm, curPeer.meta?.biggestCm ?? 0);
            if (!res.biggestFishName && curPeer.meta?.biggestName) {
              res.biggestFishName = curPeer.meta.biggestName;
            }
          }
          setProfile(res);
          setLoadFailed(false);
        } else if (!seed) {
          setLoadFailed(true);
        }
      })
      .catch(() => {
        if (alive && !seed) setLoadFailed(true);
      })
      .finally(() => {
        if (alive) setHydrating(false);
      });
    return () => {
      alive = false;
    };
  }, [targetId, reloadSeq]);

  const liveInfo = useMemo(() => {
    if (livePresenceKey === 'off') {
      return { online: false, sameMap: false, mapId: null as TownMapId | null, label: 'Ngoại tuyến' };
    }
    const [scope, rawMap, act] = livePresenceKey.split('|');
    const mapId = normalizeMapId(rawMap);
    const sameMap = scope === 'room';
    const actText =
      act === 'reel'
        ? '⚡ Đang giật cá'
        : act === 'cast'
          ? '🎣 Đang thả câu'
          : act === 'boat'
            ? '⛵ Đang chèo thuyền'
            : sameMap
              ? '📍 Cùng bản đồ'
              : '🟢 Trực tuyến';
    return {
      online: true,
      sameMap,
      mapId,
      label: `${actText} · ${MAP_NAME[mapId]}`,
    };
  }, [livePresenceKey]);

  const avatarLook = useMemo(() => (profile ? anglerToAvatarLook(profile) : null), [profile]);
  const rodDef = profile ? ROD_BY_ID[profile.rodId] ?? ROD_BY_ID.rod_bamboo : null;
  const reelDef = profile ? REEL_BY_ID[profile.reelId] ?? REEL_BY_ID.reel_wood : null;
  const bobberDef = profile ? BOBBER_BY_ID[profile.bobberId] ?? BOBBER_BY_ID.bobber_classic : null;
  const activeTitleDef = profile?.activeTitle ? TITLE_BY_ID[profile.activeTitle] : null;
  const bigFishDef = profile?.biggestFishId ? FISH_BY_ID[profile.biggestFishId] : null;
  const prestigeRarity = useMemo(() => (profile ? highestPrestigeRarity(profile) : 'N'), [profile]);
  const theme = SHOWCASE_THEMES[prestigeRarity];
  const stageAura = useMemo(
    () => (profile ? highestCosmeticAura(profile.cosmetics, rodDef?.rarity) : null),
    [profile, rodDef?.rarity],
  );
  const league = useMemo(
    () => (profile ? getRankedLeagueInfo(profile.weekPoints).current : null),
    [profile?.weekPoints],
  );

  const equippedList = useMemo(() => {
    if (!profile) return [];
    const out: { slot: CosmeticSlotKey; label: string; id: string; name: string; rarity: RodRarity }[] = [];
    for (const { key, label } of SLOT_ORDER) {
      const id = profile.cosmetics[key];
      const def = id ? COSMETIC_BY_ID[id] : null;
      if (id && def) {
        out.push({ slot: key, label, id, name: def.name, rarity: def.rarity });
      }
    }
    return out;
  }, [profile]);

  const isViewingSelf = Boolean(profile && (profile.isSelf || profile.friendStatus === 'self'));
  const affinityInfo = useMemo(
    () => (profile?.friendStatus === 'accepted' ? getAffinityInfo(profile.affinityXp) : null),
    [profile?.friendStatus, profile?.affinityXp],
  );

  const titleBadges = useMemo(() => {
    if (!profile) return [];
    const ids = [...new Set([...(profile.activeTitle ? [profile.activeTitle] : []), ...profile.titlesOwned])];
    return ids
      .map((id) => TITLE_BY_ID[id])
      .filter((t): t is NonNullable<typeof t> => Boolean(t))
      .slice(0, 6);
  }, [profile]);

  // ---- Action Handlers ----
  const handleToggleLike = async () => {
    if (!profile || isViewingSelf || busyLike) return;
    setBusyLike(true);
    sfx.click();
    try {
      const res = await toggleAnglerLike(profile.userId);
      if (res.ok) {
        setProfile((cur) =>
          cur ? { ...cur, isLikedByMe: res.liked, likesCount: res.likesCount } : cur,
        );
        patchCachedAnglerProfile(profile.userId, { isLikedByMe: res.liked, likesCount: res.likesCount });
        if (res.liked) {
          setLikePop(true);
          window.setTimeout(() => setLikePop(false), 450);
          if (liveInfo.sameMap) {
            sendPlayerInteract(profile.userId, profile.name, 'heart');
          }
          toast(`💖 Đã thả tim cho ${profile.name}!`);
        }
        onSocialChange?.();
      } else {
        toast('Không thể thả tim lúc này — thử lại sau nhé!', 'err');
      }
    } finally {
      setBusyLike(false);
    }
  };

  const handleQuickGift = async () => {
    if (!profile || isViewingSelf || busyGift || profile.giftSentToday) return;
    setBusyGift(true);
    sfx.click();
    try {
      const res = await sendFriendGift(profile.userId, 'bait_pack', 'Gửi bạn chút mồi ngon! 🎣', profile.name);
      if (res.ok) {
        sfx.coin();
        const nextXp = res.affinityXp ?? (profile.affinityXp ?? 0) + 15;
        setProfile((cur) =>
          cur ? { ...cur, giftSentToday: true, affinityXp: nextXp } : cur,
        );
        patchCachedAnglerProfile(profile.userId, { giftSentToday: true, affinityXp: nextXp });
        toast(res.message);
        onSocialChange?.();
      } else {
        toast(res.message, 'err');
      }
    } finally {
      setBusyGift(false);
    }
  };

  const handleWarpToTarget = () => {
    if (!profile || !liveInfo.online || !liveInfo.mapId) return;
    const onlineState = useOnlineStore.getState();
    const roomPeer = onlineState.peers.find((x) => x.userId === profile.userId);
    const worldPeer = onlineState.worldPlayers.find((x) => x.userId === profile.userId);
    const mapId = normalizeMapId(roomPeer?.map ?? worldPeer?.map ?? liveInfo.mapId);
    if (!isMapOpen(mapId)) return;
    if (isTimedMap(mapId)) {
      const st = getTimedMapStatus(mapId, Date.now(), useGame.getState().game.mapPasses);
      if (!st.open) {
        toast(
          `🔒 ${MAP_NAME[mapId]} đang đóng (mở sau ${formatLongCountdown(st.nextOpenMs)}). Dùng Vé Mở Cổng 15p để sang gặp!`,
          'err',
        );
        onClose();
        bus.emit('panel', 'events');
        return;
      }
    }
    const info = MAPS[mapId];
    let tx = info.spawn[0];
    let ty = info.spawn[1];
    if (roomPeer) {
      tx = Math.max(2, Math.min(info.w - 3, Math.round(roomPeer.x / T)));
      ty = Math.max(2, Math.min(info.h - 3, Math.round(roomPeer.y / T)));
    } else if (typeof worldPeer?.tx === 'number' && typeof worldPeer?.ty === 'number' && worldPeer.tx >= 2) {
      tx = Math.max(2, Math.min(info.w - 3, Math.round(worldPeer.tx)));
      ty = Math.max(2, Math.min(info.h - 3, Math.round(worldPeer.ty)));
    }
    sfx.open();
    onClose();
    bus.emit('teleport', { map: mapId, x: tx, y: ty });
    toast(roomPeer ? `📍 Đang tới cạnh ${profile.name}!` : `📍 Đang sang ${MAP_NAME[mapId]} gặp ${profile.name}!`);
  };

  const handleFriendPrimary = async () => {
    if (!profile || isViewingSelf || busyFriend) return;
    if (profile.friendStatus === 'accepted' && !confirmUnfriend) {
      sfx.click();
      setConfirmUnfriend(true);
      return;
    }
    setBusyFriend(true);
    sfx.click();
    try {
      if (profile.friendStatus === 'none') {
        const res = await sendFriendRequest(profile.userId, profile);
        if (res.ok) {
          setProfile((cur) => (cur ? { ...cur, friendStatus: res.status } : cur));
          patchCachedAnglerProfile(profile.userId, { friendStatus: res.status });
          toast(res.message);
          onSocialChange?.();
        } else {
          toast(res.message, 'err');
        }
      } else if (profile.friendStatus === 'pending_received') {
        const res = await acceptFriendRequest(profile.userId);
        if (res.ok) {
          setProfile((cur) => (cur ? { ...cur, friendStatus: res.status } : cur));
          patchCachedAnglerProfile(profile.userId, { friendStatus: res.status });
          toast(res.message);
          onSocialChange?.();
        } else {
          toast(res.message, 'err');
        }
      } else {
        const res = await removeFriend(profile.userId);
        if (res.ok) {
          setProfile((cur) => (cur ? { ...cur, friendStatus: 'none' } : cur));
          patchCachedAnglerProfile(profile.userId, { friendStatus: 'none' });
          setConfirmUnfriend(false);
          toast(res.message);
          onSocialChange?.();
        } else {
          toast(res.message, 'err');
        }
      }
    } finally {
      setBusyFriend(false);
    }
  };

  const handleDeclineIncoming = async () => {
    if (!profile || busyFriend) return;
    setBusyFriend(true);
    sfx.click();
    try {
      const res = await removeFriend(profile.userId);
      if (res.ok) {
        setProfile((cur) => (cur ? { ...cur, friendStatus: 'none' } : cur));
        patchCachedAnglerProfile(profile.userId, { friendStatus: 'none' });
        toast(res.message);
        onSocialChange?.();
      }
    } finally {
      setBusyFriend(false);
    }
  };

  const shellVars = {
    ['--pim-acc' as string]: theme.accent,
    ['--pim-acc2' as string]: theme.accent2,
    ['--pim-glow' as string]: theme.glow,
    ['--pim-surf' as string]: theme.surface,
  } as CSSProperties;

  const hasTrophySection = Boolean(
    profile && (profile.biggestCm > 0 || titleBadges.length > 0 || profile.pinnedMoments.length > 0),
  );

  const cmpTag = (mine: number, theirs: number) => {
    if (isViewingSelf) return null;
    if (mine > theirs) return <span className="pim-cmp win">Bạn hơn</span>;
    if (mine < theirs) return <span className="pim-cmp lose">Họ hơn</span>;
    if (mine > 0) return <span className="pim-cmp tie">Ngang</span>;
    return null;
  };

  const modalNode = (
    <div className="pim-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Hồ sơ cần thủ">
      <style>{INSPECT_MODAL_CSS}</style>
      <div className="pim-shell" style={shellVars} onClick={(e) => e.stopPropagation()}>
        <div className="pim-rim-top" aria-hidden="true" />

        {/* Thanh đầu gọn sạch — nút đóng ✕ tách hẳn, không bao giờ đè thẻ nội dung */}
        <header className="pim-topbar">
          <div className="pim-top-left">
            <span className="pim-tier-crest">{theme.badge}</span>
            {!isViewingSelf && (
              <span className={`pim-live-pill ${liveInfo.online ? 'on' : 'off'}`}>
                <i className="pim-live-dot" />
                {liveInfo.label}
              </span>
            )}
            {isViewingSelf && <span className="pim-self-pill">✨ Hồ sơ của bạn</span>}
          </div>
          <button type="button" className="pim-close" onClick={onClose} aria-label="Đóng hồ sơ">
            ✕
          </button>
        </header>

        {hydrating && !profile ? (
          <div className="pim-loading">
            <span className="pim-spinner" aria-hidden="true" />
            <b>Đang mở thẻ cần thủ…</b>
          </div>
        ) : loadFailed || !profile || !avatarLook ? (
          <div className="pim-loading">
            <span style={{ fontSize: 32 }}>🌊</span>
            <b>Không thể tải hồ sơ cần thủ này</b>
            <button
              type="button"
              className="pim-cta primary"
              style={{ width: 'auto', padding: '0 20px' }}
              onClick={() => setReloadSeq((n) => n + 1)}
            >
              ↻ Thử lại
            </button>
          </div>
        ) : (
          <div className="pim-body">
            {/* ==================== LEFT: HOLOGRAPHIC HERO SHOWCASE ==================== */}
            <aside className="pim-hero-col">
              <div className="pim-stage">
                <div className="pim-stage-beam" aria-hidden="true" />
                <div className="pim-stage-pedestal" aria-hidden="true" />
                <div className="pim-doll-wrap">
                  <HeroDoll
                    look={avatarLook}
                    chibiId={profile.chibiId}
                    held={profile.rodId}
                    wings={profile.cosmetics.wings}
                    pet={profile.cosmetics.pet}
                    scale={compactLandscape ? 2.35 : 3.75}
                    dir={dir}
                    onDirChange={setDir}
                    rarityAura={stageAura}
                    showControls={false}
                  />
                </div>
                <div className="pim-turn-bar" role="group" aria-label="Xoay góc nhìn">
                  {TURN_DIRS.map((d) => (
                    <button
                      key={d.dir}
                      type="button"
                      className={dir === d.dir ? 'on' : ''}
                      onClick={() => {
                        sfx.click();
                        setDir(d.dir);
                      }}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Khối định danh gọn đẹp — KHÔNG hiện Lv. */}
              <div className="pim-identity">
                <h2 className="pim-name" title={profile.name}>
                  {profile.name}
                </h2>

                <div className="pim-badge-line">
                  {activeTitleDef ? (
                    <TitleBadge title={activeTitleDef} size="md" />
                  ) : league ? (
                    <span className="pim-league-rib" style={{ color: league.color, borderColor: `${league.color}66` }}>
                      {league.emblem} {league.shortName}
                    </span>
                  ) : null}

                  {affinityInfo && (
                    <span
                      className="pim-aff-rib"
                      style={{ color: affinityInfo.color, borderColor: `${affinityInfo.color}66` }}
                      title={affinityInfo.perk}
                    >
                      {affinityInfo.emoji} {affinityInfo.name} · {fmt(profile.affinityXp ?? 0)}💖
                    </span>
                  )}
                </div>

                <div className="pim-meta-strip">
                  <span>❤️ {fmt(profile.likesCount)} tim</span>
                  {profile.weekPoints > 0 && <span>⭐ {fmt(profile.weekPoints)}đ tuần</span>}
                  {profile.comboBest > 0 && <span>🔥 ×{profile.comboBest}</span>}
                </div>
              </div>

              {/* Thanh thao tác thông minh gọn gàng */}
              {!isViewingSelf && (
                <div className="pim-actions">
                  <div className="pim-cta-row">
                    {profile.friendStatus === 'pending_received' ? (
                      <div className="pim-split-2">
                        <button
                          type="button"
                          className="pim-cta accept"
                          disabled={busyFriend}
                          onClick={() => void handleFriendPrimary()}
                        >
                          ✅ Đồng Ý
                        </button>
                        <button
                          type="button"
                          className="pim-cta decline"
                          disabled={busyFriend}
                          onClick={() => void handleDeclineIncoming()}
                          title="Từ chối"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={`pim-cta fr st-${profile.friendStatus} ${confirmUnfriend ? 'confirm' : ''}`}
                        disabled={busyFriend}
                        onClick={() => void handleFriendPrimary()}
                      >
                        {profile.friendStatus === 'none'
                          ? '➕ Kết Bạn'
                          : profile.friendStatus === 'pending_sent'
                            ? '⏳ Đã Gửi'
                            : confirmUnfriend
                              ? '✕ Xác Nhận Hủy'
                              : '💚 Bạn Bè'}
                      </button>
                    )}
                  </div>

                  {/* Dãy nút tương tác nhanh dạng lưới icon mượt mà */}
                  <div className="pim-quick-dock">
                    {liveInfo.online && (
                      <button
                        type="button"
                        className="pim-qbtn em"
                        onClick={handleWarpToTarget}
                        title={liveInfo.sameMap ? `Tới ngay cạnh ${profile.name}` : `Dịch chuyển sang bản đồ của ${profile.name}`}
                      >
                        <i>📍</i>
                        <span>{liveInfo.sameMap ? 'Tới Cạnh' : 'Sang Gặp'}</span>
                      </button>
                    )}
                    {liveInfo.online && (
                      <button
                        type="button"
                        className="pim-qbtn sky"
                        onClick={() => {
                          sfx.open();
                          sendFishingInvite(profile.userId, profile.name);
                        }}
                        title={`Rủ ${profile.name} đi câu cùng`}
                      >
                        <i>🎣</i>
                        <span>Rủ Câu</span>
                      </button>
                    )}
                    {liveInfo.online && (
                      <button
                        type="button"
                        className="pim-qbtn teal"
                        onClick={() => {
                          sfx.open();
                          inviteToParty(profile.userId, profile.name);
                        }}
                        title="Mời vào Tổ Đội Câu Cá (+15% Hiếm · +15% Vàng)"
                      >
                        <i>🤝</i>
                        <span>Tổ Đội</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="pim-qbtn violet"
                      onClick={() => {
                        sfx.click();
                        onClose();
                        bus.emit('friends_tab', { tab: 'chat', dmUserId: profile.userId });
                      }}
                      title={`Nhắn riêng cho ${profile.name}`}
                    >
                      <i>💬</i>
                      <span>Nhắn Tin</span>
                    </button>
                    {profile.friendStatus === 'accepted' && (
                      <button
                        type="button"
                        className={`pim-qbtn gold ${profile.giftSentToday ? 'done' : ''}`}
                        disabled={busyGift || profile.giftSentToday}
                        onClick={() => void handleQuickGift()}
                        title={profile.giftSentToday ? 'Hôm nay đã tặng quà' : 'Tặng quà tình bạn (-150🪙 · +15 Thân Mật)'}
                      >
                        <i>{profile.giftSentToday ? '✅' : '🎁'}</i>
                        <span>{profile.giftSentToday ? 'Đã Tặng' : 'Tặng Quà'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className={`pim-qbtn rose ${profile.isLikedByMe ? 'on' : ''} ${likePop ? 'pop' : ''}`}
                      disabled={busyLike}
                      onClick={() => void handleToggleLike()}
                      title={profile.isLikedByMe ? 'Bỏ thả tim' : `Thả tim cho ${profile.name}`}
                    >
                      <i>{profile.isLikedByMe ? '💖' : '🤍'}</i>
                      <span>{profile.isLikedByMe ? 'Đã Thích' : 'Thả Tim'}</span>
                    </button>
                  </div>
                </div>
              )}
            </aside>

            {/* ==================== RIGHT: SLEEK ANGLER SHOWCASE DECK ==================== */}
            <section className="pim-deck">
              {/* 1. Bộ 3 Chỉ Số Câu Cá Nổi Bật (Gọn, không rối thanh so sánh) */}
              <div className="pim-stat-trio">
                <div className="pim-stat-card">
                  <div className="pim-st-top">
                    <span>🐟 Cá Đã Câu</span>
                    {cmpTag(myFish, profile.fishCount)}
                  </div>
                  <b className="pim-st-val">{fmt(profile.fishCount)}</b>
                </div>

                <div className="pim-stat-card">
                  <div className="pim-st-top">
                    <span>📖 Loài Mở</span>
                    {cmpTag(mySpecies, profile.speciesCount)}
                  </div>
                  <b className="pim-st-val">{fmt(profile.speciesCount)}</b>
                </div>

                <div className="pim-stat-card is-accent">
                  <div className="pim-st-top">
                    <span>📏 Kỷ Lục</span>
                    {cmpTag(myBiggestCm, profile.biggestCm)}
                  </div>
                  <b className="pim-st-val">
                    {profile.biggestCm > 0 ? `${profile.biggestCm.toFixed(1)}cm` : '—'}
                  </b>
                </div>
              </div>

              {/* 2. Bộ Đồ Câu Chuyên Dụng */}
              <div className="pim-panel">
                <div className="pim-panel-head">
                  <h4>🎣 Bộ Đồ Câu</h4>
                  {rodDef && (
                    <span
                      className="pim-rar-pill"
                      style={{ color: RARITY_COLOR[rodDef.rarity], borderColor: `${RARITY_COLOR[rodDef.rarity]}66` }}
                    >
                      {RARITY_NAME[rodDef.rarity]} · {rodDef.rarity}
                    </span>
                  )}
                </div>

                <div className="pim-arsenal">
                  <div
                    className="pim-rod-hero"
                    style={
                      rodDef
                        ? ({ ['--rc' as string]: RARITY_COLOR[rodDef.rarity] } as CSSProperties)
                        : undefined
                    }
                  >
                    <div className="pim-rod-art">
                      <RodVisual
                        rodId={profile.rodId}
                        rarity={rodDef?.rarity ?? 'N'}
                        width={84}
                        height={46}
                        animated={false}
                        reelId={profile.reelId}
                      />
                    </div>
                    <div className="pim-rod-info">
                      <b>{rodDef?.name ?? 'Cần Tre'}</b>
                      {profile.rodEnchant ? (
                        <RodEnchantBadge enchantId={profile.rodEnchant} size="xs" showRarity />
                      ) : (
                        <small>Chưa phù phép</small>
                      )}
                    </div>
                  </div>

                  <div className="pim-tackle-pair">
                    <div className="pim-tackle-chip" title={reelDef?.name ?? 'Máy câu'}>
                      <ReelVisual reelId={profile.reelId} size={30} />
                      <div>
                        <small>Máy câu</small>
                        <b>{reelDef?.name ?? 'Guồng Gỗ'}</b>
                      </div>
                    </div>
                    <div className="pim-tackle-chip" title={bobberDef?.name ?? 'Phao câu'}>
                      <BobberVisual bobberId={profile.bobberId} size={28} animated={false} />
                      <div>
                        <small>Phao câu</small>
                        <b>{bobberDef?.name ?? 'Phao Tròn'}</b>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* 3. Phong Cách Thời Trang */}
              <div className="pim-panel">
                <div className="pim-panel-head">
                  <h4>👗 Trang Phục ({equippedList.length})</h4>
                  {profile.aquariumCount > 0 && (
                    <span className="pim-sub-tag">🏛️ Thủy cung {profile.aquariumCount} cá</span>
                  )}
                </div>

                {equippedList.length === 0 ? (
                  <div className="pim-clean-note">✨ Đang diện phong cách tối giản tự nhiên.</div>
                ) : (
                  <div className="pim-style-grid">
                    {equippedList.map((item) => {
                      const col = RARITY_COLOR[item.rarity];
                      return (
                        <div
                          key={item.slot}
                          className="pim-style-tile"
                          style={{ ['--rc' as string]: col } as CSSProperties}
                          title={`${item.name} [${RARITY_NAME[item.rarity]}]`}
                        >
                          <CosmeticThumb kind={item.slot} id={item.id} size={40} />
                          <b className="pim-style-name">{item.name}</b>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 4. Kỷ Lục & Dấu Ấn Vinh Danh (Ẩn phần rỗng để thẻ luôn gọn gàng, đẹp mắt) */}
              {hasTrophySection ? (
                <div className="pim-panel is-trophy">
                  <div className="pim-panel-head">
                    <h4>🏆 Kỷ Lục &amp; Vinh Danh</h4>
                    {profile.biggestCm > 0 && (
                      <span className="pim-sub-tag gold">⚖️ {fishKg(profile.biggestCm)}kg</span>
                    )}
                  </div>

                  {profile.biggestCm > 0 && (
                    <div className="pim-big-catch">
                      <div className="pim-big-art">
                        {bigFishDef ? (
                          <FishVisual fish={bigFishDef} width={92} height={52} />
                        ) : (
                          <span className="pim-big-emoji">🐋</span>
                        )}
                      </div>
                      <div className="pim-big-info">
                        <small>KỶ LỤC LỚN NHẤT</small>
                        <b>{profile.biggestFishName || bigFishDef?.name || 'Cự Ngư Kỷ Lục'}</b>
                        <span>📏 {profile.biggestCm.toFixed(1)}cm · ⚖️ {fishKg(profile.biggestCm)}kg</span>
                      </div>
                    </div>
                  )}

                  {titleBadges.length > 0 && (
                    <div className="pim-titles-strip">
                      {titleBadges.map((t) => (
                        <TitleBadge key={t.id} title={t} size="xs" />
                      ))}
                    </div>
                  )}

                  {profile.pinnedMoments.length > 0 && (
                    <div className="pim-moments-grid">
                      {profile.pinnedMoments.slice(0, 3).map((m) => {
                        const mut = m.mutation ? FISH_MUTATIONS[m.mutation] : null;
                        const fDef = m.fishId ? FISH_BY_ID[m.fishId] : null;
                        return (
                          <div
                            key={m.id}
                            className="pim-moment-card"
                            style={mut ? ({ ['--mc' as string]: mut.color } as CSSProperties) : undefined}
                            title={`${m.title} — ${m.caption}`}
                          >
                            <div className="pim-mom-art">
                              {fDef ? <FishVisual fish={fDef} width={44} height={26} /> : <span>{m.fishEmoji || '🏆'}</span>}
                            </div>
                            <div className="pim-mom-txt">
                              <b>{m.title}</b>
                              <small>
                                {m.cm ? `${m.cm.toFixed(1)}cm` : m.zoneName || 'Khoảnh khắc'}
                                {mut ? ` · ${mut.emoji}` : ''}
                              </small>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="pim-fresh-banner">
                  <span>🌊</span>
                  <div>
                    <b>Cần thủ mới ra khơi</b>
                    <small>Hãy kết bạn, rủ đi câu hoặc lập Tổ Đội cùng nhau chinh phục hồ cá nhé!</small>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}

const INSPECT_MODAL_CSS = `
.pim-backdrop {
  position: fixed;
  inset: 0;
  z-index: 95;
  background: radial-gradient(circle at 50% 25%, rgba(10, 22, 48, 0.8), rgba(2, 6, 18, 0.92));
  display: grid;
  place-items: center;
  padding:
    calc(12px + env(safe-area-inset-top))
    calc(12px + env(safe-area-inset-right))
    calc(12px + env(safe-area-inset-bottom))
    calc(12px + env(safe-area-inset-left));
  animation: pimFade 0.14s ease-out;
}
@keyframes pimFade {
  from { opacity: 0; }
  to { opacity: 1; }
}

.pim-shell {
  position: relative;
  width: min(900px, 95vw);
  max-height: min(740px, calc(100dvh - 20px - env(safe-area-inset-top) - env(safe-area-inset-bottom)));
  border-radius: 24px;
  background:
    radial-gradient(ellipse 68% 42% at 22% 0%, var(--pim-surf, rgba(45, 212, 191, 0.12)), transparent 65%),
    radial-gradient(ellipse 52% 38% at 88% 100%, rgba(56, 189, 248, 0.08), transparent 64%),
    linear-gradient(172deg, #0b1428 0%, #070d1c 56%, #050914 100%);
  border: 1px solid color-mix(in srgb, var(--pim-acc, #38bdf8) 44%, rgba(255, 255, 255, 0.14));
  box-shadow:
    0 28px 80px rgba(0, 0, 0, 0.84),
    0 0 42px var(--pim-glow, rgba(56, 189, 248, 0.22)),
    inset 0 1px 0 rgba(255, 255, 255, 0.18);
  color: #f8fafc;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  animation: pimPop 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}
@keyframes pimPop {
  from { opacity: 0; transform: translateY(10px) scale(0.975); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.pim-rim-top {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2.5px;
  background: linear-gradient(90deg, transparent 0%, var(--pim-acc, #38bdf8) 28%, var(--pim-acc2, #fde047) 68%, transparent 100%);
  pointer-events: none;
  z-index: 4;
}

.pim-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 11px 16px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(4, 9, 20, 0.56);
  flex-shrink: 0;
}
.pim-top-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}
.pim-tier-crest {
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #04101f;
  background: linear-gradient(135deg, var(--pim-acc, #38bdf8), var(--pim-acc2, #fde047));
  padding: 3.5px 10px;
  border-radius: 999px;
  box-shadow: 0 0 14px var(--pim-glow, rgba(56, 189, 248, 0.32));
  white-space: nowrap;
}
.pim-live-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 800;
  padding: 3px 10px;
  border-radius: 999px;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pim-live-pill.on {
  background: rgba(16, 185, 129, 0.16);
  border: 1px solid rgba(52, 211, 153, 0.45);
  color: #6ee7b7;
}
.pim-live-pill.off {
  background: rgba(148, 163, 184, 0.1);
  border: 1px solid rgba(148, 163, 184, 0.24);
  color: #94a3b8;
}
.pim-live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  background: currentColor;
}
.pim-live-pill.on .pim-live-dot {
  box-shadow: 0 0 8px #34d399;
}
.pim-self-pill {
  font-size: 11px;
  font-weight: 800;
  color: #bae6fd;
  background: rgba(14, 165, 233, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.38);
  padding: 3px 10px;
  border-radius: 999px;
}

.pim-close {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.18);
  background: rgba(15, 23, 42, 0.85);
  color: #f8fafc;
  font-size: 14px;
  font-weight: 900;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.16s ease, background 0.14s ease, border-color 0.14s ease;
}
.pim-close:hover {
  background: rgba(244, 63, 94, 0.32);
  border-color: rgba(251, 113, 133, 0.72);
  transform: scale(1.06) rotate(90deg);
}

.pim-loading {
  min-height: 300px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #bae6fd;
  padding: 20px;
}
.pim-spinner {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: 3px solid rgba(56, 189, 248, 0.2);
  border-top-color: var(--pim-acc, #38bdf8);
  animation: pimSpin 0.7s linear infinite;
}
@keyframes pimSpin { to { transform: rotate(360deg); } }

.pim-body {
  display: grid;
  grid-template-columns: 296px minmax(0, 1fr);
  gap: 14px;
  padding: 14px 16px 16px;
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  scrollbar-width: thin;
  scrollbar-color: rgba(148, 163, 184, 0.34) transparent;
}

/* ==================== LEFT HERO COLUMN ==================== */
.pim-hero-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 20px;
  background:
    radial-gradient(ellipse 95% 48% at 50% 8%, var(--pim-surf, rgba(56, 189, 248, 0.12)), transparent 65%),
    linear-gradient(180deg, rgba(16, 26, 48, 0.88), rgba(6, 11, 24, 0.96));
  border: 1px solid color-mix(in srgb, var(--pim-acc, #38bdf8) 28%, rgba(255, 255, 255, 0.1));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
}

.pim-stage {
  position: relative;
  min-height: 226px;
  border-radius: 16px;
  background:
    radial-gradient(circle at 50% 42%, color-mix(in srgb, var(--pim-acc, #38bdf8) 20%, transparent), transparent 68%),
    linear-gradient(180deg, #091326 0%, #040915 100%);
  border: 1px solid color-mix(in srgb, var(--pim-acc, #38bdf8) 32%, rgba(255, 255, 255, 0.1));
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding: 10px 8px 8px;
  overflow: hidden;
}
.pim-stage-beam {
  position: absolute;
  top: -18px;
  left: 50%;
  transform: translateX(-50%);
  width: 78%;
  height: 76%;
  background: linear-gradient(180deg, color-mix(in srgb, var(--pim-acc, #38bdf8) 26%, transparent) 0%, transparent 100%);
  clip-path: polygon(22% 0%, 78% 0%, 100% 100%, 0% 100%);
  pointer-events: none;
}
.pim-stage-pedestal {
  position: absolute;
  bottom: 34px;
  left: 50%;
  transform: translateX(-50%);
  width: 148px;
  height: 26px;
  border-radius: 50%;
  background: radial-gradient(ellipse at center, color-mix(in srgb, var(--pim-acc, #38bdf8) 42%, transparent) 0%, transparent 72%);
  border: 1px solid color-mix(in srgb, var(--pim-acc, #38bdf8) 45%, transparent);
  pointer-events: none;
}
.pim-doll-wrap {
  position: relative;
  z-index: 2;
  width: 100%;
  display: flex;
  justify-content: center;
  margin-bottom: 6px;
}

.pim-turn-bar {
  position: relative;
  z-index: 3;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 3px;
  width: 100%;
  padding: 3px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.pim-turn-bar button {
  border: none;
  border-radius: 7px;
  padding: 4px 2px;
  background: transparent;
  color: #94a3b8;
  font: inherit;
  font-size: 10.8px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}
.pim-turn-bar button.on {
  background: linear-gradient(135deg, var(--pim-acc, #0ea5e9), var(--pim-acc2, #14b8a6));
  color: #04101f;
}

.pim-identity {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
}
.pim-name {
  margin: 0;
  font-size: 19px;
  font-weight: 900;
  letter-spacing: -0.01em;
  background: linear-gradient(180deg, #ffffff 0%, #fef3c7 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pim-badge-line {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 5px;
}
.pim-title-rib,
.pim-league-rib,
.pim-aff-rib {
  font-size: 11px;
  font-weight: 800;
  padding: 2.5px 9px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.68);
  border: 1px solid currentColor;
}
.pim-meta-strip {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  font-size: 11px;
  font-weight: 800;
  color: #cbd5e1;
  font-variant-numeric: tabular-nums;
}

/* ---- Action Dock ---- */
.pim-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: auto;
}
.pim-cta-row {
  display: grid;
  grid-template-columns: 1fr;
  gap: 6px;
}
.pim-split-2 {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 36px;
  gap: 4px;
}
.pim-cta {
  min-height: 38px;
  padding: 6px 10px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  font: inherit;
  font-size: 12px;
  font-weight: 900;
  color: #ffffff;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
  transition: transform 0.14s ease, filter 0.14s ease;
}
.pim-cta:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.08); }
.pim-cta:disabled { opacity: 0.55; cursor: not-allowed; }
.pim-cta.primary {
  background: linear-gradient(135deg, #f97316, #ea580c);
  border-color: rgba(253, 186, 116, 0.72);
  box-shadow: 0 6px 18px rgba(234, 88, 12, 0.36);
}
.pim-cta.fr.st-none {
  background: linear-gradient(135deg, #0ea5e9, #0d9488);
  border-color: rgba(125, 211, 252, 0.6);
}
.pim-cta.fr.st-pending_sent {
  background: rgba(100, 116, 139, 0.25);
  border-color: rgba(148, 163, 184, 0.42);
  color: #cbd5e1;
}
.pim-cta.fr.st-accepted {
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(52, 211, 153, 0.55);
  color: #6ee7b7;
}
.pim-cta.fr.confirm {
  background: rgba(244, 63, 94, 0.28);
  border-color: rgba(251, 113, 133, 0.75);
  color: #fecdd3;
}
.pim-cta.accept {
  background: linear-gradient(135deg, #10b981, #059669);
  border-color: rgba(110, 231, 183, 0.62);
}
.pim-cta.decline {
  background: rgba(244, 63, 94, 0.24);
  border-color: rgba(251, 113, 133, 0.58);
  color: #fecdd3;
  padding: 0;
}

.pim-quick-dock {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
}
.pim-qbtn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 6px 4px;
  min-height: 46px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 23, 42, 0.72);
  color: #e2e8f0;
  font: inherit;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}
.pim-qbtn i { font-style: normal; font-size: 15px; line-height: 1; }
.pim-qbtn span { font-size: 10.2px; font-weight: 800; line-height: 1.1; white-space: nowrap; }
.pim-qbtn:hover:not(:disabled) { transform: translateY(-1px); background: rgba(30, 41, 59, 0.9); }
.pim-qbtn:disabled { opacity: 0.5; cursor: not-allowed; }
.pim-qbtn.em { border-color: rgba(52, 211, 153, 0.42); color: #a7f3d0; }
.pim-qbtn.sky { border-color: rgba(56, 189, 248, 0.42); color: #bae6fd; }
.pim-qbtn.teal { border-color: rgba(45, 212, 191, 0.42); color: #99f6e4; }
.pim-qbtn.violet { border-color: rgba(168, 85, 247, 0.42); color: #e9d5ff; }
.pim-qbtn.gold { border-color: rgba(250, 204, 21, 0.44); color: #fef08a; }
.pim-qbtn.gold.done { border-color: rgba(148, 163, 184, 0.24); color: #94a3b8; }
.pim-qbtn.rose { border-color: rgba(251, 113, 133, 0.36); color: #fecdd3; }
.pim-qbtn.rose.on {
  background: rgba(244, 63, 94, 0.24);
  border-color: rgba(251, 113, 133, 0.72);
  color: #fff1f2;
}
.pim-qbtn.rose.pop { animation: pimHeartPop 0.38s ease; }
@keyframes pimHeartPop {
  0% { transform: scale(1); }
  45% { transform: scale(1.09); }
  100% { transform: scale(1); }
}

/* ==================== RIGHT SHOWCASE DECK ==================== */
.pim-deck {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.pim-stat-trio {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.pim-stat-card {
  padding: 10px 11px;
  border-radius: 15px;
  background: linear-gradient(168deg, rgba(22, 34, 60, 0.85), rgba(10, 16, 32, 0.94));
  border: 1px solid rgba(255, 255, 255, 0.11);
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.pim-stat-card.is-accent {
  border-color: color-mix(in srgb, var(--pim-acc, #38bdf8) 42%, rgba(255, 255, 255, 0.12));
  background:
    radial-gradient(circle at 85% 15%, var(--pim-surf, rgba(56, 189, 248, 0.14)), transparent 70%),
    linear-gradient(168deg, rgba(22, 34, 60, 0.88), rgba(10, 16, 32, 0.96));
}
.pim-st-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  font-size: 10.6px;
  font-weight: 800;
  color: #94a3b8;
}
.pim-st-val {
  font-size: 20px;
  font-weight: 900;
  color: #ffffff;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pim-cmp {
  font-size: 9.2px;
  font-weight: 900;
  padding: 1px 6px;
  border-radius: 999px;
  white-space: nowrap;
}
.pim-cmp.win { background: rgba(16, 185, 129, 0.2); color: #6ee7b7; }
.pim-cmp.lose { background: rgba(244, 63, 94, 0.2); color: #fda4af; }
.pim-cmp.tie { background: rgba(148, 163, 184, 0.2); color: #cbd5e1; }

.pim-panel {
  padding: 11px 12px;
  border-radius: 16px;
  background: rgba(12, 20, 38, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.pim-panel.is-trophy {
  border-color: rgba(250, 204, 21, 0.28);
  background:
    radial-gradient(ellipse 70% 50% at 100% 0%, rgba(250, 204, 21, 0.08), transparent 65%),
    rgba(12, 20, 38, 0.86);
}
.pim-panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.pim-panel-head h4 {
  margin: 0;
  font-size: 12.6px;
  font-weight: 900;
  color: #fef3c7;
}
.pim-rar-pill,
.pim-sub-tag {
  font-size: 10.2px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.64);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #cbd5e1;
}
.pim-sub-tag.gold { color: #fde047; border-color: rgba(250, 204, 21, 0.36); }

/* Arsenal */
.pim-arsenal {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 8px;
}
.pim-rod-hero {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 13px;
  background:
    radial-gradient(circle at 20% 50%, color-mix(in srgb, var(--rc, #38bdf8) 18%, transparent), transparent 72%),
    rgba(4, 10, 22, 0.72);
  border: 1px solid color-mix(in srgb, var(--rc, #94a3b8) 42%, rgba(255, 255, 255, 0.1));
  min-width: 0;
}
.pim-rod-art {
  flex-shrink: 0;
  display: grid;
  place-items: center;
}
.pim-rod-info {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.pim-rod-info b {
  font-size: 13px;
  font-weight: 900;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pim-rod-info small { font-size: 10.5px; color: #64748b; }

.pim-tackle-pair {
  display: grid;
  grid-template-rows: repeat(2, 1fr);
  gap: 6px;
}
.pim-tackle-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 9px;
  border-radius: 11px;
  background: rgba(4, 10, 22, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.08);
  min-width: 0;
}
.pim-tackle-chip > div {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.pim-tackle-chip small { font-size: 9.5px; color: #94a3b8; font-weight: 700; }
.pim-tackle-chip b {
  font-size: 11.4px;
  font-weight: 800;
  color: #e2e8f0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Style Lookbook */
.pim-clean-note {
  font-size: 11.6px;
  color: #94a3b8;
  padding: 4px 2px;
}
.pim-style-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
  gap: 6px;
}
.pim-style-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 7px 6px 6px;
  border-radius: 12px;
  background: rgba(4, 10, 22, 0.65);
  border: 1px solid color-mix(in srgb, var(--rc, #94a3b8) 44%, rgba(255, 255, 255, 0.1));
  text-align: center;
  min-width: 0;
}
.pim-style-name {
  font-size: 10px;
  font-weight: 800;
  color: #e2e8f0;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Trophy Spotlight */
.pim-big-catch {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 9px 12px;
  border-radius: 13px;
  background: linear-gradient(135deg, rgba(250, 204, 21, 0.11), rgba(14, 165, 233, 0.08));
  border: 1px solid rgba(250, 204, 21, 0.34);
}
.pim-big-art {
  flex-shrink: 0;
  display: grid;
  place-items: center;
}
.pim-big-emoji { font-size: 32px; }
.pim-big-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.pim-big-info small {
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.07em;
  color: #fde047;
}
.pim-big-info b {
  font-size: 14px;
  font-weight: 900;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pim-big-info span { font-size: 11.4px; font-weight: 800; color: #7dd3fc; }

.pim-titles-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.pim-title-chip {
  font-size: 10.6px;
  font-weight: 800;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.66);
  border: 1px solid currentColor;
}

.pim-moments-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.pim-moment-card {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  border-radius: 11px;
  background: rgba(4, 10, 22, 0.66);
  border: 1px solid color-mix(in srgb, var(--mc, #fbbf24) 44%, rgba(255, 255, 255, 0.1));
  min-width: 0;
}
.pim-mom-art { flex-shrink: 0; display: grid; place-items: center; }
.pim-mom-txt { display: flex; flex-direction: column; min-width: 0; }
.pim-mom-txt b {
  font-size: 10.4px;
  font-weight: 800;
  color: #fef3c7;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pim-mom-txt small { font-size: 9.4px; color: #94a3b8; }

.pim-fresh-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 13px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.12), rgba(16, 185, 129, 0.08));
  border: 1px dashed rgba(56, 189, 248, 0.34);
}
.pim-fresh-banner > span { font-size: 22px; flex-shrink: 0; }
.pim-fresh-banner > div { display: flex; flex-direction: column; gap: 2px; }
.pim-fresh-banner b { font-size: 12.2px; color: #e0f2fe; }
.pim-fresh-banner small { font-size: 11px; color: #94a3b8; line-height: 1.35; }

/* ==================== RESPONSIVE: MOBILE PORTRAIT & LANDSCAPE ==================== */
@media (max-width: 780px) {
  .pim-shell {
    width: 100%;
    max-width: 100%;
    max-height: calc(100dvh - 14px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    border-radius: 18px;
  }
  .pim-body {
    grid-template-columns: 1fr;
    padding: 10px 10px calc(14px + env(safe-area-inset-bottom));
    gap: 10px;
  }
  .pim-stage { min-height: 196px; }
  .pim-arsenal { grid-template-columns: 1fr; }
  .pim-tackle-pair { grid-template-rows: none; grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pim-moments-grid { grid-template-columns: 1fr; }
  .pim-style-grid { grid-template-columns: repeat(auto-fill, minmax(78px, 1fr)); }
  .pim-st-val { font-size: 17px; }
}

@media (max-width: 440px) {
  .pim-stat-trio {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .pim-stat-trio > :last-child {
    grid-column: 1 / -1;
  }
  .pim-st-top {
    flex-wrap: wrap;
    gap: 3px;
  }
}

@media (max-height: 500px) and (min-width: 600px) {
  .pim-backdrop {
    padding:
      max(4px, env(safe-area-inset-top))
      max(8px, env(safe-area-inset-right))
      max(4px, env(safe-area-inset-bottom))
      max(8px, env(safe-area-inset-left));
  }
  .pim-shell {
    width: min(940px, 100%);
    max-height: calc(100dvh - 8px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    border-radius: 15px;
  }
  .pim-topbar { padding: 7px 12px; }
  .pim-body {
    grid-template-columns: 236px minmax(0, 1fr);
    gap: 10px;
    padding: 8px 12px 10px;
  }
  .pim-hero-col { padding: 9px; gap: 7px; }
  .pim-stage { min-height: 140px; padding: 6px; }
  .pim-name { font-size: 15.5px; }
  .pim-cta { min-height: 36px; font-size: 11px; }
  .pim-qbtn { min-height: 38px; padding: 4px 2px; }
  .pim-st-val { font-size: 16px; }
}
@media (pointer: coarse) {
  .pim-turn-bar button { min-height: 32px; }
  .pim-cta { min-height: 36px; }
}
`;
