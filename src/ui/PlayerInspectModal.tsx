import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { FishVisual } from '../art/fishArt';
import { BobberVisual, ReelVisual, RodEnchantBadge, RodVisual } from '../art/fishingVisuals';
import { isNight, isRaining } from '../game/clock';
import { FISH_MUTATIONS, formatLongCountdown, getTimedMapStatus, isTimedMap } from '../game/config/events';
import { detectFishingZone } from '../game/config/fishingZones';
import { FISH_BY_ID, fishKg } from '../game/config/life';
import { buildDuelOpponentFromProfile } from '../game/logic/phase7Events';
import {
  COSMETIC_BY_ID,
  RARITY_COLOR,
  RARITY_NAME,
  ROD_BY_ID,
  type RodRarity,
} from '../game/config/shops';
import { BOBBER_BY_ID, REEL_BY_ID } from '../game/config/tackle';
import { TIER_COLOR, TITLE_BY_ID } from '../game/config/titles';
import { fmt } from '../game/utils';
import { inviteToParty, sendFishingInvite, sendPvpDuelInvite, useOnlineStore } from '../services/online';
import {
  acceptFriendRequest,
  anglerToAvatarLook,
  buildSelfAnglerProfile,
  fetchAnglerProfile,
  getAffinityInfo,
  removeFriend,
  resolveFriendPresence,
  sendFriendGift,
  sendFriendRequest,
  toggleAnglerLike,
  type CosmeticSlotKey,
  type PublicAnglerProfile,
  type PublicAnglerSummary,
} from '../services/socialApi';
import { useGame } from '../store';
import { bus, worldInfo } from '../world/bus';
import { MAPS, isMapOpen, type TownMapId } from '../world/map';
import { sfx } from '../world/sfx';
import { HeroDoll, type DollView } from './HeroDoll';
import { CosmeticThumb } from './WardrobeView';

export interface PlayerInspectModalProps {
  targetId: string;
  fallbackHint?: Partial<PublicAnglerSummary> | null;
  onClose: () => void;
  onSocialChange?: () => void;
}

const SLOT_ORDER: readonly { key: CosmeticSlotKey; label: string }[] = [
  { key: 'hat', label: 'Mũ' },
  { key: 'top', label: 'Áo' },
  { key: 'bottom', label: 'Quần' },
  { key: 'shoes', label: 'Giày' },
  { key: 'back', label: 'Ba-lô' },
  { key: 'face', label: 'Kính' },
  { key: 'neck', label: 'Cổ' },
  { key: 'ear', label: 'Tai' },
  { key: 'wings', label: 'Cánh' },
  { key: 'pet', label: 'Thú' },
];

const RARITY_ORDER: readonly RodRarity[] = ['N', 'R', 'SR', 'SSR', 'UR', 'MYTHIC'];

function highestCosmeticTier(cosmetics: PublicAnglerProfile['cosmetics']): RodRarity | null {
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
  return best && bestRank >= 2 ? best : null;
}

export function PlayerInspectModal({
  targetId,
  fallbackHint,
  onClose,
  onSocialChange,
}: PlayerInspectModalProps) {
  const gLevel = useGame((s) => s.game.player.level);
  const gFish = useGame((s) => s.game.stats.fish);
  const gBiggestCm = useGame((s) => s.game.fishing.biggest?.cm ?? 0);
  const gGold = useGame((s) => s.game.gold);
  const toast = useGame((s) => s.toast);
  const onlinePeers = useOnlineStore((s) => s.peers);
  const worldPlayers = useOnlineStore((s) => s.worldPlayers);

  const [profile, setProfile] = useState<PublicAnglerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadSeq, setReloadSeq] = useState(0);
  const [busyFriend, setBusyFriend] = useState(false);
  const [busyLike, setBusyLike] = useState(false);
  const [busyGift, setBusyGift] = useState(false);
  const [likePop, setLikePop] = useState(false);
  const [confirmUnfriend, setConfirmUnfriend] = useState(false);
  const [dir, setDir] = useState<DollView>('down');
  const [compactLandscape, setCompactLandscape] = useState(
    () => typeof window !== 'undefined' && window.innerHeight <= 500,
  );
  const hintRef = useRef(fallbackHint);
  hintRef.current = fallbackHint;

  useEffect(() => {
    const onResize = () => setCompactLandscape(window.innerHeight <= 500);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const mySelf = useMemo(
    () => buildSelfAnglerProfile(useGame.getState().game),
    [gLevel, gFish, gBiggestCm],
  );

  useEffect(() => {
    if (!confirmUnfriend) return;
    const id = window.setTimeout(() => setConfirmUnfriend(false), 4000);
    return () => window.clearTimeout(id);
  }, [confirmUnfriend]);

  // Chặn phím Escape chỉ đóng modal xem hồ sơ mà không đóng bảng Xếp Hạng phía sau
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

  // Chỉ tải hồ sơ khi targetId hoặc reloadSeq thay đổi (tuyệt đối KHÔNG phụ thuộc `g` đang tick mỗi giây!)
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setLoadFailed(false);
    setConfirmUnfriend(false);
    void fetchAnglerProfile(targetId, hintRef.current ?? undefined, useGame.getState().game)
      .then((res) => {
        if (!alive) return;
        setProfile(res);
        if (!res) setLoadFailed(true);
      })
      .catch(() => {
        if (alive) setLoadFailed(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [targetId, reloadSeq]);

  const avatarLook = useMemo(() => (profile ? anglerToAvatarLook(profile) : null), [profile]);
  const stageAura = useMemo(() => (profile ? highestCosmeticTier(profile.cosmetics) : null), [profile]);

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
  const targetPresence = useMemo(
    () =>
      profile && !isViewingSelf
        ? resolveFriendPresence(profile.userId, onlinePeers, worldPlayers)
        : null,
    [profile, isViewingSelf, onlinePeers, worldPlayers],
  );
  const isTargetOnline = Boolean(targetPresence?.online);
  const affinityInfo = useMemo(
    () => (profile?.friendStatus === 'accepted' ? getAffinityInfo(profile.affinityXp) : null),
    [profile?.friendStatus, profile?.affinityXp],
  );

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
        if (res.liked) {
          setLikePop(true);
          window.setTimeout(() => setLikePop(false), 450);
          toast(`❤️ Đã thả tim cho ${profile.name}!`);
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
        setProfile((cur) =>
          cur
            ? {
                ...cur,
                giftSentToday: true,
                affinityXp: res.affinityXp ?? (cur.affinityXp ?? 0) + 15,
              }
            : cur,
        );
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
    if (!profile || !targetPresence?.online || !targetPresence.mapId) return;
    const raw = targetPresence.mapId;
    const mapId: TownMapId =
      raw === 'coral_island' ||
      raw === 'lantern_town' ||
      raw === 'aurora_fjord' ||
      raw === 'sunset_mirage' ||
      raw === 'starfall_abyss'
        ? raw
        : 'lake';
    if (!isMapOpen(mapId)) return;
    if (isTimedMap(mapId)) {
      const st = getTimedMapStatus(mapId, Date.now(), useGame.getState().game.mapPasses);
      if (!st.open) {
        toast(`🔒 Bản đồ này đang đóng (mở sau ${formatLongCountdown(st.nextOpenMs)}). Dùng Vé Mở Cổng 15p để sang gặp!`, 'err');
        onClose();
        bus.emit('panel', 'events');
        return;
      }
    }
    const info = MAPS[mapId];
    const tx = typeof targetPresence.tx === 'number' && targetPresence.tx >= 2 ? targetPresence.tx : info.spawn[0];
    const ty = typeof targetPresence.ty === 'number' && targetPresence.ty >= 2 ? targetPresence.ty : info.spawn[1];
    sfx.open();
    onClose();
    bus.emit('teleport', { map: mapId, x: tx, y: ty });
    toast(`📍 Đang sang gặp ${profile.name}!`);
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
          toast(res.message);
          onSocialChange?.();
        } else {
          toast(res.message, 'err');
        }
      } else if (profile.friendStatus === 'pending_received') {
        const res = await acceptFriendRequest(profile.userId);
        if (res.ok) {
          setProfile((cur) => (cur ? { ...cur, friendStatus: res.status } : cur));
          toast(res.message);
          onSocialChange?.();
        } else {
          toast(res.message, 'err');
        }
      } else {
        const res = await removeFriend(profile.userId);
        if (res.ok) {
          setProfile((cur) => (cur ? { ...cur, friendStatus: 'none' } : cur));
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
        toast(res.message);
        onSocialChange?.();
      }
    } finally {
      setBusyFriend(false);
    }
  };

  const rodDef = profile ? ROD_BY_ID[profile.rodId] ?? ROD_BY_ID.rod_bamboo : null;
  const reelDef = profile ? REEL_BY_ID[profile.reelId] ?? REEL_BY_ID.reel_wood : null;
  const bobberDef = profile ? BOBBER_BY_ID[profile.bobberId] ?? BOBBER_BY_ID.bobber_classic : null;
  const activeTitleDef = profile?.activeTitle ? TITLE_BY_ID[profile.activeTitle] : null;
  const bigFishDef = profile?.biggestFishId ? FISH_BY_ID[profile.biggestFishId] : null;

  const h2hRows = profile
    ? [
        { label: 'Cấp độ', icon: '⭐', theirs: profile.level, mine: mySelf.level, suffix: '' },
        { label: 'Tổng cá', icon: '🐟', theirs: profile.fishCount, mine: mySelf.fishCount, suffix: '' },
        { label: 'Loài mở', icon: '📖', theirs: profile.speciesCount, mine: mySelf.speciesCount, suffix: '' },
        { label: 'Cá lớn nhất', icon: '📏', theirs: Number(profile.biggestCm.toFixed(1)), mine: Number(mySelf.biggestCm.toFixed(1)), suffix: 'cm' },
      ]
    : [];

  const titleBadges = useMemo(() => {
    if (!profile) return [];
    const ids = [...new Set([...(profile.activeTitle ? [profile.activeTitle] : []), ...profile.titlesOwned])];
    return ids
      .map((id) => TITLE_BY_ID[id])
      .filter((t): t is NonNullable<typeof t> => Boolean(t))
      .slice(0, 6);
  }, [profile]);

  const modalNode = (
    <div className="pim-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Hồ sơ cần thủ">
      <style>{INSPECT_MODAL_CSS}</style>
      <div className="pim-shell" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="pim-close" onClick={onClose} aria-label="Đóng hồ sơ">
          ✕
        </button>

        {loading ? (
          <div className="pim-loading">
            <span className="pim-spinner" aria-hidden="true" />
            <b>Đang tải hồ sơ cần thủ…</b>
          </div>
        ) : loadFailed || !profile || !avatarLook ? (
          <div className="pim-loading">
            <span style={{ fontSize: 30 }}>🌊</span>
            <b>Không thể tải hồ sơ cần thủ này</b>
            <button
              type="button"
              className="pim-btn duel"
              style={{ width: 'auto', padding: '0 18px' }}
              onClick={() => setReloadSeq((n) => n + 1)}
            >
              ↻ Thử lại
            </button>
          </div>
        ) : (
          <div className="pim-grid">
            {/* ==================== LEFT SHOWCASE COLUMN ==================== */}
            <aside className="pim-left">
              <div className="pim-stage">
                <div className="pim-stage-glow" aria-hidden="true" />
                <HeroDoll
                  look={avatarLook}
                  chibiId={profile.chibiId}
                  held={profile.rodId}
                  wings={profile.cosmetics.wings}
                  pet={profile.cosmetics.pet}
                  scale={compactLandscape ? 2.85 : 3.65}
                  dir={dir}
                  onDirChange={setDir}
                  rarityAura={stageAura}
                  showControls={false}
                />

                <div className="pim-dir-bar" role="group" aria-label="Xoay hướng">
                  <button
                    type="button"
                    className={dir !== 'up' ? 'on' : ''}
                    onClick={() => {
                      sfx.click();
                      setDir((cur) => (cur === 'down' ? 'side' : cur === 'side' ? 'left' : 'down'));
                    }}
                    title="Xoay trước / nghiêng"
                  >
                    {dir === 'side' ? 'Nghiêng ▶' : dir === 'left' ? '◀ Nghiêng' : 'Trước'}
                  </button>
                  <button
                    type="button"
                    className={dir === 'up' ? 'on' : ''}
                    onClick={() => {
                      sfx.click();
                      setDir('up');
                    }}
                    title="Xem mặt sau"
                  >
                    Sau
                  </button>
                </div>
              </div>

              <div className="pim-id-block">
                <div className="pim-name-row">
                  <h3 title={profile.name}>{profile.name}</h3>
                  <span className="pim-lv">Lv.{profile.level}</span>
                  {isViewingSelf && <span className="pim-self-tag">BẠN</span>}
                </div>

                {!isViewingSelf && targetPresence && (
                  <span className={`pim-live-tag ${targetPresence.online ? 'on' : 'off'}`}>
                    {targetPresence.statusLabel}
                  </span>
                )}

                {affinityInfo && (
                  <span
                    className="pim-aff-pill"
                    style={{ color: affinityInfo.color, borderColor: `${affinityInfo.color}66` }}
                    title={affinityInfo.perk}
                  >
                    {affinityInfo.emoji} Thân Mật Lv.{affinityInfo.level} · {affinityInfo.name} ({fmt(profile.affinityXp ?? 0)}💖)
                  </span>
                )}

                {activeTitleDef && (
                  <span
                    className="pim-title-rib"
                    style={{
                      color: TIER_COLOR[activeTitleDef.tier],
                      borderColor: `${TIER_COLOR[activeTitleDef.tier]}88`,
                    }}
                  >
                    {activeTitleDef.tier === 'mythic' ? `👑 ${activeTitleDef.name}` : `« ${activeTitleDef.name} »`}
                  </span>
                )}

                {profile.topBadges.length > 0 && (
                  <div className="pim-top-badges">
                    {profile.topBadges.slice(0, 3).map((b) => (
                      <span key={b} className="pim-top-badge">
                        {b}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Social Actions (Hidden when viewing self) */}
              {!isViewingSelf && (
                <div className="pim-social-actions">
                  {isTargetOnline && (
                    <div className="pim-online-split">
                      <button
                        type="button"
                        className="pim-btn accept"
                        onClick={handleWarpToTarget}
                        title={`Dịch chuyển sang gặp ${profile.name}`}
                      >
                        📍 Sang Gặp
                      </button>
                      <button
                        type="button"
                        className="pim-btn live-pvp"
                        onClick={() => {
                          sfx.open();
                          sendFishingInvite(profile.userId, profile.name);
                        }}
                        title={`Rủ ${profile.name} tới câu cá cùng bạn`}
                      >
                        🎣 Rủ Câu
                      </button>
                    </div>
                  )}

                  <div className="pim-online-split">
                    <button
                      type="button"
                      className="pim-btn duel"
                      onClick={() => {
                        const stake = gGold >= 500 ? 500 : 0;
                        sfx.open();
                        const nowMs = Date.now();
                        const curMap = worldInfo.map || useGame.getState().game.player.map || 'lake';
                        const tx = Math.max(2, Math.round(worldInfo.px > 0 ? worldInfo.px : useGame.getState().game.player.x / 16));
                        const ty = Math.max(2, Math.round(worldInfo.py > 0 ? worldInfo.py : useGame.getState().game.player.y / 16));
                        const zone = detectFishingZone(curMap, tx, ty);
                        const duel = buildDuelOpponentFromProfile(profile, stake);
                        onClose();
                        bus.emit('fishing', {
                          privatePond: false,
                          night: isNight(nowMs),
                          rain: isRaining(nowMs),
                          zoneId: zone.id,
                          duel,
                        });
                      }}
                      title="Thách đấu câu cá 1v1 (3 lượt) ngay với cần thủ này!"
                    >
                      ⚔️ Đấu 1v1
                    </button>
                    <button
                      type="button"
                      className="pim-btn party-inv"
                      onClick={() => {
                        sfx.click();
                        onClose();
                        bus.emit('friends_tab', { tab: 'chat', dmUserId: profile.userId });
                      }}
                      title={`Nhắn riêng 1-1 cho ${profile.name}`}
                    >
                      💬 Nhắn Riêng
                    </button>
                  </div>

                  {isTargetOnline && (
                    <div className="pim-online-split">
                      <button
                        type="button"
                        className="pim-btn live-pvp"
                        onClick={() => {
                          const stake = gGold >= 500 ? 500 : 0;
                          sfx.open();
                          const opp = buildDuelOpponentFromProfile(profile, stake);
                          sendPvpDuelInvite(profile.userId, profile.name, stake, opp);
                          onClose();
                        }}
                        title="Gửi lời mời Thách Đấu 1v1 Trực Tuyến (Live Realtime)"
                      >
                        ⚡ 1v1 Live
                      </button>
                      <button
                        type="button"
                        className="pim-btn party-inv"
                        onClick={() => {
                          sfx.open();
                          inviteToParty(profile.userId, profile.name);
                        }}
                        title="Mời gia nhập Tổ Đội Câu Cá (+15% Hiếm · +15% Vàng)"
                      >
                        🤝 Tổ Đội
                      </button>
                    </div>
                  )}

                  {profile.friendStatus === 'accepted' && (
                    <button
                      type="button"
                      className={`pim-btn ${profile.giftSentToday ? 'friend st-pending_sent' : 'duel'}`}
                      disabled={busyGift || profile.giftSentToday}
                      onClick={() => void handleQuickGift()}
                    >
                      {profile.giftSentToday ? '✅ Đã Tặng Quà Hôm Nay' : '🎁 Tặng Quà Miễn Phí (+15 💖)'}
                    </button>
                  )}

                  {profile.friendStatus === 'pending_received' ? (
                    <div className="pim-friend-split">
                      <button
                        type="button"
                        className="pim-btn accept"
                        disabled={busyFriend}
                        onClick={() => void handleFriendPrimary()}
                      >
                        ✅ Đồng Ý
                      </button>
                      <button
                        type="button"
                        className="pim-btn decline"
                        disabled={busyFriend}
                        onClick={() => void handleDeclineIncoming()}
                        title="Từ chối lời mời"
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className={`pim-btn friend st-${profile.friendStatus} ${confirmUnfriend ? 'confirm' : ''}`}
                      disabled={busyFriend}
                      onClick={() => void handleFriendPrimary()}
                    >
                      {profile.friendStatus === 'none'
                        ? '➕ Kết Bạn'
                        : profile.friendStatus === 'pending_sent'
                          ? '⏳ Đã Gửi (Thu hồi)'
                          : confirmUnfriend
                            ? '✕ Bấm Lần Nữa Để Hủy Bạn'
                            : '💚 Bạn Bè'}
                    </button>
                  )}

                  <button
                    type="button"
                    className={`pim-btn like ${profile.isLikedByMe ? 'on' : ''} ${likePop ? 'pop' : ''}`}
                    disabled={busyLike}
                    onClick={() => void handleToggleLike()}
                  >
                    <span>{profile.isLikedByMe ? '💖' : '🤍'}</span>
                    <span>{profile.isLikedByMe ? `Đã Thích (${fmt(profile.likesCount)})` : `Thả Tim (${fmt(profile.likesCount)})`}</span>
                  </button>
                </div>
              )}

              {isViewingSelf && (
                <div className="pim-self-likes">
                  ❤️ {fmt(profile.likesCount)} lượt thả tim · ⭐ {fmt(profile.weekPoints)}đ tuần
                </div>
              )}
            </aside>

            {/* ==================== RIGHT COMPETITIVE SHOWCASE COLUMN ==================== */}
            <section className="pim-right">
              {/* 1. ⚔️ Head-to-Head Rivalry Comparison */}
              <div className="pim-card">
                <div className="pim-card-head">
                  <h4>{isViewingSelf ? '📊 Chỉ Số Của Bạn' : '⚔️ So Sánh Với Bạn'}</h4>
                  {!isViewingSelf && (
                    <div className="pim-legend">
                      <span className="lg-them">● {profile.name}</span>
                      <span className="lg-me">● Bạn</span>
                    </div>
                  )}
                </div>

                <div className="pim-h2h-list">
                  {h2hRows.map((row) => {
                    const maxVal = Math.max(1, row.theirs, row.mine);
                    const theirPct = Math.max(6, Math.round((row.theirs / maxVal) * 100));
                    const myPct = Math.max(6, Math.round((row.mine / maxVal) * 100));
                    const diff = row.mine - row.theirs;
                    const verdict = diff > 0 ? 'win' : diff < 0 ? 'lose' : 'tie';

                    return (
                      <div key={row.label} className="pim-h2h-row">
                        <div className="pim-h2h-top">
                          <span className="pim-h2h-lbl">
                            {row.icon} {row.label}
                          </span>
                          <div className="pim-h2h-vals">
                            <b className="val-them">
                              {fmt(row.theirs)}
                              {row.suffix}
                            </b>
                            {!isViewingSelf && (
                              <>
                                <em className="val-vs">vs</em>
                                <b className={`val-me ${verdict}`}>
                                  {fmt(row.mine)}
                                  {row.suffix}
                                </b>
                                <span className={`pim-verdict ${verdict}`}>
                                  {verdict === 'win' ? 'Hơn' : verdict === 'lose' ? 'Kém' : 'Hòa'}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="pim-bars">
                          <div className="pim-bar-track">
                            <div className="pim-bar-fill them" style={{ width: `${theirPct}%` }} />
                          </div>
                          {!isViewingSelf && (
                            <div className="pim-bar-track">
                              <div className={`pim-bar-fill me ${verdict}`} style={{ width: `${myPct}%` }} />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 2. 🎣 Equipped Fishing Gear (Rod + Enchant + Reel + Bobber) */}
              <div className="pim-card">
                <div className="pim-card-head">
                  <h4>🎣 Đồ Câu Đang Dùng</h4>
                  {rodDef && (
                    <span className="pim-rar-tag" style={{ color: RARITY_COLOR[rodDef.rarity], borderColor: `${RARITY_COLOR[rodDef.rarity]}66` }}>
                      {rodDef.rarity}
                    </span>
                  )}
                </div>

                <div className="pim-gear-grid">
                  <div className="pim-gear-rod">
                    <div className="pim-gear-art">
                      <RodVisual
                        rodId={profile.rodId}
                        rarity={rodDef?.rarity ?? 'N'}
                        width={76}
                        height={42}
                        animated
                        reelId={profile.reelId}
                      />
                    </div>
                    <div className="pim-gear-meta">
                      <b>{rodDef?.name ?? 'Cần Tre'}</b>
                      <div className="pim-gear-tags">
                        {profile.rodEnchant ? (
                          <RodEnchantBadge enchantId={profile.rodEnchant} size="xs" showRarity />
                        ) : (
                          <span className="pim-no-enc">Chưa phù phép</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="pim-gear-sub" title={reelDef?.name ?? 'Máy câu'}>
                    <ReelVisual reelId={profile.reelId} size={30} />
                    <span>{reelDef?.name ?? 'Guồng Gỗ'}</span>
                  </div>

                  <div className="pim-gear-sub" title={bobberDef?.name ?? 'Phao câu'}>
                    <BobberVisual bobberId={profile.bobberId} size={28} animated />
                    <span>{bobberDef?.name ?? 'Phao Tròn'}</span>
                  </div>
                </div>
              </div>

              {/* 3. 👗 Equipped Fashion Grid */}
              <div className="pim-card">
                <div className="pim-card-head">
                  <h4>👗 Trang Phục Đang Mặc ({equippedList.length})</h4>
                </div>
                {equippedList.length === 0 ? (
                  <div className="pim-empty-inline">Đang mặc trang phục mặc định.</div>
                ) : (
                  <div className="pim-cos-grid">
                    {equippedList.map((item) => {
                      const col = RARITY_COLOR[item.rarity];
                      return (
                        <div
                          key={item.slot}
                          className="pim-cos-tile"
                          style={{ ['--rc' as string]: col } as CSSProperties}
                          title={`${item.name} [${RARITY_NAME[item.rarity]}] (${item.label})`}
                        >
                          <CosmeticThumb kind={item.slot} id={item.id} size={42} />
                          <span className="pim-cos-lbl">{item.label}</span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 4. 🏆 Achievements, Biggest Catch, Titles & Pinned Moments */}
              <div className="pim-card">
                <div className="pim-card-head">
                  <h4>🏆 Thành Tích &amp; Kỷ Lục</h4>
                  <div className="pim-ach-pills">
                    <span>🔥 ×{profile.comboBest}</span>
                    <span>🏛️ {profile.aquariumCount} cá</span>
                  </div>
                </div>

                <div className="pim-record-row">
                  <div className="pim-big-fish">
                    {bigFishDef ? (
                      <FishVisual fish={bigFishDef} width={88} height={50} animated />
                    ) : (
                      <span className="pim-big-ico">🐋</span>
                    )}
                    <div className="pim-big-meta">
                      <small>Kỷ lục lớn nhất</small>
                      <b>{profile.biggestFishName || bigFishDef?.name || 'Chưa có kỷ lục'}</b>
                      <span>
                        {profile.biggestCm > 0
                          ? `📏 ${profile.biggestCm.toFixed(1)}cm · ⚖️ ${fishKg(profile.biggestCm)}kg`
                          : '—'}
                      </span>
                    </div>
                  </div>

                  {titleBadges.length > 0 && (
                    <div className="pim-titles-wrap">
                      {titleBadges.map((t) => (
                        <span
                          key={t.id}
                          className="pim-title-chip"
                          style={{
                            color: TIER_COLOR[t.tier],
                            borderColor: `${TIER_COLOR[t.tier]}66`,
                          }}
                          title={`${t.name} — ${t.desc}`}
                        >
                          {t.tier === 'mythic' ? '👑 ' : ''}
                          {t.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {profile.pinnedMoments.length > 0 && (
                  <div className="pim-moments-row">
                    {profile.pinnedMoments.slice(0, 3).map((m) => {
                      const mut = m.mutation ? FISH_MUTATIONS[m.mutation] : null;
                      const fDef = m.fishId ? FISH_BY_ID[m.fishId] : null;
                      return (
                        <div
                          key={m.id}
                          className="pim-moment-chip"
                          style={mut ? ({ ['--mc' as string]: mut.color } as CSSProperties) : undefined}
                          title={`${m.title} — ${m.caption}`}
                        >
                          <div className="pim-mom-art">
                            {fDef ? <FishVisual fish={fDef} width={44} height={26} /> : <span>{m.fishEmoji || '🏆'}</span>}
                          </div>
                          <div className="pim-mom-meta">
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
  background: rgba(2, 6, 23, 0.78);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  display: grid;
  place-items: center;
  padding:
    calc(12px + env(safe-area-inset-top))
    calc(12px + env(safe-area-inset-right))
    calc(12px + env(safe-area-inset-bottom))
    calc(12px + env(safe-area-inset-left));
  animation: pimFade 0.16s ease-out;
}
@keyframes pimFade {
  from { opacity: 0; }
  to { opacity: 1; }
}

.pim-shell {
  position: relative;
  width: min(860px, 94vw);
  max-height: min(740px, 90vh);
  max-height: min(740px, calc(100dvh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom)));
  border-radius: 22px;
  background: linear-gradient(175deg, rgba(13, 22, 42, 0.98) 0%, rgba(7, 12, 26, 0.99) 100%);
  border: 1px solid rgba(250, 204, 21, 0.36);
  box-shadow:
    0 32px 84px rgba(0, 0, 0, 0.78),
    0 0 40px rgba(14, 165, 233, 0.16),
    inset 0 1px 0 rgba(255, 255, 255, 0.16);
  color: #f8fafc;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.pim-close {
  position: absolute;
  top: 12px;
  right: 12px;
  z-index: 6;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid rgba(250, 204, 21, 0.36);
  background: rgba(15, 23, 42, 0.9);
  color: #fef3c7;
  font-size: 13px;
  font-weight: 900;
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: transform 0.16s ease, border-color 0.16s ease, background 0.16s ease;
}
.pim-close:hover {
  transform: scale(1.08) rotate(90deg);
  border-color: #fde047;
  background: rgba(250, 204, 21, 0.25);
}

.pim-loading {
  min-height: 340px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: #cbd5e1;
  font-size: 13.5px;
}
.pim-spinner {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 3px solid rgba(56, 189, 248, 0.25);
  border-top-color: #fbbf24;
  animation: pimSpin 0.8s linear infinite;
}
@keyframes pimSpin {
  to { transform: rotate(360deg); }
}

.pim-grid {
  display: grid;
  grid-template-columns: 274px minmax(0, 1fr);
  gap: 14px;
  padding: 16px;
  min-height: 0;
  overflow-y: auto;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
}

/* ---- Left Showcase Column ---- */
.pim-left {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(20, 32, 60, 0.82), rgba(9, 15, 32, 0.94));
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.pim-stage {
  position: relative;
  min-height: 236px;
  border-radius: 14px;
  background: radial-gradient(ellipse 80% 72% at 50% 62%, rgba(56, 189, 248, 0.20), rgba(8, 14, 30, 0.92));
  border: 1px solid rgba(125, 211, 252, 0.24);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  padding: 14px 8px 10px;
  overflow: hidden;
}
.pim-stage-glow {
  position: absolute;
  bottom: 24px;
  width: 170px;
  height: 54px;
  border-radius: 50%;
  background: radial-gradient(ellipse, rgba(250, 204, 21, 0.24), transparent 72%);
  pointer-events: none;
}

.pim-dir-bar {
  position: relative;
  z-index: 4;
  display: inline-grid;
  grid-template-columns: 1fr 1fr;
  gap: 2px;
  padding: 2px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.14);
  margin-top: 4px;
}
.pim-dir-bar button {
  border: none;
  border-radius: 999px;
  padding: 3px 11px;
  background: transparent;
  color: #94a3b8;
  font: inherit;
  font-size: 10.5px;
  font-weight: 800;
  cursor: pointer;
}
.pim-dir-bar button.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
}

.pim-id-block {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 6px;
}
.pim-name-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  max-width: 100%;
}
.pim-name-row h3 {
  margin: 0;
  font-size: 16.5px;
  font-weight: 900;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pim-lv {
  font-size: 10.5px;
  font-weight: 900;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(250, 204, 21, 0.20);
  border: 1px solid rgba(250, 204, 21, 0.45);
  color: #fde047;
  flex-shrink: 0;
}
.pim-self-tag {
  font-size: 9.5px;
  font-weight: 900;
  padding: 2px 6px;
  border-radius: 999px;
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
  flex-shrink: 0;
}
.pim-title-rib {
  font-size: 11px;
  font-weight: 800;
  padding: 2.5px 10px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(250, 204, 21, 0.45);
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pim-top-badges {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 4px;
}
.pim-top-badge {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.22), rgba(168, 85, 247, 0.22));
  border: 1px solid rgba(251, 191, 36, 0.44);
  color: #fef3c7;
}

.pim-social-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: auto;
}
.pim-friend-split {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 6px;
}
.pim-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 12px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  font: inherit;
  font-size: 12.2px;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.14s ease, filter 0.14s ease, background 0.15s ease;
}
.pim-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.08);
}
.pim-btn:disabled {
  opacity: 0.6;
  cursor: progress;
}
.pim-btn.st-none {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(125, 211, 252, 0.6);
  color: #ffffff;
}
.pim-btn.st-pending_sent {
  background: rgba(245, 158, 11, 0.18);
  border-color: rgba(251, 191, 36, 0.5);
  color: #fde68a;
}
.pim-btn.st-accepted {
  background: rgba(16, 185, 129, 0.20);
  border-color: rgba(52, 211, 153, 0.52);
  color: #a7f3d0;
}
.pim-btn.st-accepted.confirm {
  background: rgba(244, 63, 94, 0.26);
  border-color: rgba(251, 113, 133, 0.72);
  color: #ffe4e6;
}
.pim-btn.accept {
  background: linear-gradient(135deg, #10b981, #059669);
  border-color: rgba(110, 231, 183, 0.6);
  color: #ffffff;
}
.pim-btn.decline {
  width: 36px;
  padding: 0;
  background: rgba(244, 63, 94, 0.22);
  border-color: rgba(251, 113, 133, 0.48);
  color: #fda4af;
}
.pim-btn.duel {
  background: linear-gradient(135deg, #f59e0b 0%, #ea580c 100%);
  border-color: rgba(254, 240, 138, 0.72);
  color: #fffbeb;
  box-shadow: 0 6px 18px rgba(234, 88, 12, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.34);
  letter-spacing: 0.01em;
}
.pim-btn.duel:hover {
  filter: brightness(1.08);
  box-shadow: 0 8px 22px rgba(245, 158, 11, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.42);
}

.pim-online-split {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.pim-btn.live-pvp {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.28), rgba(99, 102, 241, 0.28));
  border-color: rgba(125, 211, 252, 0.56);
  color: #e0f2fe;
  font-size: 11px;
  padding: 7px 6px;
}
.pim-btn.party-inv {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.26), rgba(20, 184, 166, 0.24));
  border-color: rgba(52, 211, 153, 0.54);
  color: #a7f3d0;
  font-size: 11px;
  padding: 7px 6px;
}

.pim-btn.like {
  background: rgba(30, 41, 59, 0.76);
  border-color: rgba(244, 114, 182, 0.34);
  color: #fce7f3;
}
.pim-btn.like.on {
  background: linear-gradient(135deg, rgba(244, 63, 94, 0.32), rgba(236, 72, 153, 0.24));
  border-color: rgba(251, 113, 133, 0.74);
  color: #fff1f2;
}
.pim-btn.like.pop {
  animation: pimPop 0.36s ease;
}
@keyframes pimPop {
  0% { transform: scale(1); }
  45% { transform: scale(1.07); }
  100% { transform: scale(1); }
}
.pim-self-likes {
  text-align: center;
  font-size: 11.2px;
  font-weight: 700;
  color: #cbd5e1;
  padding: 7px 8px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.08);
  margin-top: auto;
}

/* ---- Right Showcase Column ---- */
.pim-right {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding-right: 4px;
}

.pim-card {
  padding: 11px 13px;
  border-radius: 15px;
  background: rgba(15, 23, 42, 0.74);
  border: 1px solid rgba(148, 163, 184, 0.16);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pim-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.pim-right > .pim-card:first-child > .pim-card-head {
  padding-right: 36px;
}
.pim-card-head h4 {
  margin: 0;
  font-size: 12.8px;
  font-weight: 800;
  color: #f8fafc;
}
.pim-legend {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 10.5px;
  font-weight: 700;
}
.pim-legend .lg-them { color: #fbbf24; }
.pim-legend .lg-me { color: #38bdf8; }

/* H2H Comparison */
.pim-h2h-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 14px;
}
.pim-h2h-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pim-h2h-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11px;
}
.pim-h2h-lbl {
  color: #cbd5e1;
  font-weight: 700;
  white-space: nowrap;
}
.pim-h2h-vals {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-variant-numeric: tabular-nums;
}
.pim-h2h-vals .val-them { color: #fde68a; font-weight: 800; }
.pim-h2h-vals .val-vs { font-style: normal; font-size: 9.5px; color: #64748b; }
.pim-h2h-vals .val-me.win { color: #34d399; font-weight: 800; }
.pim-h2h-vals .val-me.lose { color: #fb923c; font-weight: 800; }
.pim-h2h-vals .val-me.tie { color: #7dd3fc; font-weight: 800; }
.pim-verdict {
  font-size: 9px;
  font-weight: 900;
  padding: 1px 5px;
  border-radius: 999px;
}
.pim-verdict.win { background: rgba(16, 185, 129, 0.22); color: #6ee7b7; }
.pim-verdict.lose { background: rgba(249, 115, 22, 0.22); color: #fdba74; }
.pim-verdict.tie { background: rgba(56, 189, 248, 0.18); color: #bae6fd; }

.pim-bars {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.pim-bar-track {
  height: 5px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.65);
  overflow: hidden;
}
.pim-bar-fill {
  height: 100%;
  border-radius: 999px;
  transition: width 0.3s ease;
}
.pim-bar-fill.them { background: linear-gradient(90deg, #f59e0b, #fde047); }
.pim-bar-fill.me.win { background: linear-gradient(90deg, #10b981, #34d399); }
.pim-bar-fill.me.lose { background: linear-gradient(90deg, #0ea5e9, #38bdf8); }
.pim-bar-fill.me.tie { background: linear-gradient(90deg, #38bdf8, #818cf8); }

/* Fishing Gear */
.pim-rar-tag {
  font-size: 10px;
  font-weight: 900;
  padding: 1.5px 7px;
  border-radius: 999px;
  border: 1px solid;
  background: rgba(2, 6, 23, 0.55);
}
.pim-gear-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.8fr) minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}
.pim-gear-rod {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 10px;
  border-radius: 12px;
  background: rgba(30, 41, 59, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.10);
  min-width: 0;
}
.pim-gear-art {
  flex-shrink: 0;
}
.pim-gear-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.pim-gear-meta b {
  font-size: 12px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pim-gear-tags {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}
.pim-no-enc {
  font-size: 10px;
  color: #64748b;
  font-weight: 600;
}
.pim-gear-sub {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  padding: 6px 8px;
  border-radius: 12px;
  background: rgba(30, 41, 59, 0.50);
  border: 1px solid rgba(255, 255, 255, 0.08);
  text-align: center;
  min-width: 0;
}
.pim-gear-sub span {
  font-size: 10.2px;
  font-weight: 700;
  color: #cbd5e1;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Equipped Cosmetics */
.pim-empty-inline {
  font-size: 11.5px;
  color: #94a3b8;
}
.pim-cos-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.pim-cos-tile {
  width: 58px;
  padding: 5px 4px 4px;
  border-radius: 11px;
  background: rgba(30, 41, 59, 0.62);
  border: 1px solid color-mix(in srgb, var(--rc, #94a3b8) 60%, rgba(255, 255, 255, 0.14));
  box-shadow: 0 0 10px color-mix(in srgb, var(--rc, #94a3b8) 18%, transparent);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
}
.pim-cos-lbl {
  font-size: 9.5px;
  font-weight: 800;
  color: #cbd5e1;
}

/* Records & Titles */
.pim-ach-pills {
  display: inline-flex;
  gap: 6px;
}
.pim-ach-pills span {
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(30, 41, 59, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.10);
  color: #e2e8f0;
}
.pim-record-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.pim-big-fish {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border-radius: 12px;
  background: rgba(30, 41, 59, 0.55);
  border: 1px solid rgba(250, 204, 21, 0.24);
  flex: 1;
  min-width: 210px;
}
.pim-big-ico {
  font-size: 30px;
}
.pim-big-meta {
  display: flex;
  flex-direction: column;
  gap: 1.5px;
  min-width: 0;
}
.pim-big-meta small {
  font-size: 9.8px;
  font-weight: 700;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.pim-big-meta b {
  font-size: 12.8px;
  font-weight: 800;
  color: #fef3c7;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pim-big-meta span {
  font-size: 11px;
  font-weight: 700;
  color: #7dd3fc;
  font-variant-numeric: tabular-nums;
}
.pim-titles-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  flex: 1;
  min-width: 180px;
}
.pim-title-chip {
  font-size: 10.2px;
  font-weight: 800;
  padding: 2.5px 8px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.52);
  border: 1px solid;
  white-space: nowrap;
}

.pim-moments-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.pim-moment-chip {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 5px 8px;
  border-radius: 10px;
  background: rgba(30, 41, 59, 0.56);
  border: 1px solid color-mix(in srgb, var(--mc, #38bdf8) 45%, rgba(255, 255, 255, 0.12));
  min-width: 0;
}
.pim-mom-art {
  flex-shrink: 0;
  display: grid;
  place-items: center;
}
.pim-mom-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.pim-mom-meta b {
  font-size: 10.8px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pim-mom-meta small {
  font-size: 9.6px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.pim-live-tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2.5px 9px;
  border-radius: 999px;
  font-size: 10.6px;
  font-weight: 800;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pim-live-tag.on {
  background: rgba(16, 185, 129, 0.2);
  border: 1px solid rgba(52, 211, 153, 0.52);
  color: #a7f3d0;
}
.pim-live-tag.off {
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.22);
  color: #94a3b8;
}
.pim-aff-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 2.5px 9px;
  border-radius: 999px;
  font-size: 10.4px;
  font-weight: 800;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.pim-btn {
  min-height: 36px;
  height: auto !important;
  padding: 6px 9px !important;
  line-height: 1.2;
}
.pim-legend .lg-them {
  max-width: 150px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pim-h2h-top {
  flex-wrap: wrap;
  gap: 4px;
}

@media (max-width: 760px) {
  .pim-backdrop {
    padding:
      calc(8px + env(safe-area-inset-top))
      calc(8px + env(safe-area-inset-right))
      calc(8px + env(safe-area-inset-bottom))
      calc(8px + env(safe-area-inset-left));
  }
  .pim-shell {
    width: 100%;
    max-height: calc(100dvh - 16px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    border-radius: 18px;
  }
  .pim-close {
    width: 36px;
    height: 36px;
    top: 10px;
    right: 10px;
  }
  .pim-grid {
    grid-template-columns: 1fr;
    padding: 12px;
    gap: 10px;
  }
  .pim-stage {
    min-height: 196px;
  }
  .pim-dir-bar button {
    min-height: 32px;
    padding: 5px 12px;
    font-size: 11px;
  }
  .pim-right > .pim-card:first-child > .pim-card-head {
    padding-right: 0;
  }
  .pim-card-head,
  .pim-h2h-top {
    flex-wrap: wrap;
    gap: 6px;
  }
  .pim-btn {
    min-height: 38px;
    height: auto;
    padding: 6px 10px;
  }
  .pim-big-fish,
  .pim-titles-wrap {
    min-width: 0;
    flex-basis: 100%;
  }
  .pim-h2h-list,
  .pim-gear-grid,
  .pim-moments-row {
    grid-template-columns: 1fr;
  }
}
@media (max-height: 500px) {
  .pim-backdrop {
    padding: 6px calc(8px + env(safe-area-inset-right)) 6px calc(8px + env(safe-area-inset-left));
  }
  .pim-shell {
    max-height: calc(100dvh - 12px);
    border-radius: 16px;
  }
  .pim-grid {
    grid-template-columns: 230px minmax(0, 1fr);
    padding: 10px;
    gap: 10px;
  }
  .pim-right > .pim-card:first-child > .pim-card-head {
    padding-right: 40px;
  }
  .pim-stage {
    min-height: 164px;
  }
  .pim-gear-grid {
    grid-template-columns: 1fr;
  }
}
`;
