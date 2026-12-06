import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { heroLook } from '../art/heroLook';
import { clockText, isNight } from '../game/clock';
import { getEffectiveWeather } from '../game/config/weather';
import { BUFF_INFO } from '../game/config/buffs';
import {
  formatDailyEventClock,
  getDailyEventRemainingMs,
  getTodayDailyEvent,
} from '../game/config/dailyEvents';
import {
  TIMED_MAPS_CONFIG,
  formatEventCountdown,
  formatLongCountdown,
  getActiveLakeEvent,
  getTimedMapStatus,
  isTimedMap,
  type EventMapId,
} from '../game/config/events';
import { ALL_FISH_SPECIES } from '../game/config/fishingZones';
import { CHESTS, DAILY_BY_ID } from '../game/config/meta';
import { getCurrentSeason } from '../game/config/seasons';
import { NPC_DEFS } from '../game/config/story';
import { activeBuffs } from '../game/logic/buffs';
import { calcAquariumPrestige } from '../game/logic/life';
import { loginState, weeklyReadyCount } from '../game/logic/meta';
import { countUnclaimedDailyEventRewards } from '../game/logic/dailyEvents';
import { countReadyCollectionEvents } from '../game/logic/fishCollectionEvents';
import { countUnclaimedPhase7Rewards, getTopLiveEventBanner } from '../game/logic/phase7Events';
import { ROOM_BLESSING_BY_ID } from '../game/config/phase8Features';
import { getActiveRoomBlessing, getEquippedBoat } from '../game/logic/phase8Features';
import { getAnglerCareerRank, getBoatStats } from '../game/logic/fishingFeatures';
import { getBobberStatus, getReelStatus, getRodStatus } from '../game/logic/rodUpgrade';
import { resolveProfileChibiId } from '../game/logic/player';
import { TITLE_BY_ID } from '../game/config/titles';
import { onlineGiftReadyCount } from '../game/logic/rewards';
import { currentStory, goalText } from '../game/logic/story';
import { fmt, fmtTime } from '../game/utils';
import { ONLINE } from '../services/config';
import { useOnline } from '../services/online';
import { resolveFriendPresence, selectSocialAlertCount, useSocialStore } from '../services/socialApi';
import { useGame } from '../store';
import { bus, worldInfo, type PanelId } from '../world/bus';
import { MAPS, isMapOpen, type TownMapId } from '../world/map';
import { isMuted, setMuted, sfx } from '../world/sfx';
import { AccountSection } from './AuthPanel';
import { AvatarView } from './AvatarView';
import { Modal } from './common';
import { useEmoteWheel } from './EmoteWheel';
import { hasUnclaimedStarterVault } from './GiftcodeView';
import { MinimapWidget } from './MinimapWidget';
import { fishingAchClaimableCount } from './QuestsView';
import { TitleBadge } from './TitleBadge';

type MoreItemId = PanelId | 'photo' | 'settings';

const SHOP_MORE_ITEMS: {
  id: MoreItemId;
  icon: string;
  label: string;
  keyLabel?: string;
}[] = [
  { id: 'fishmarket', icon: '🐟', label: 'Chợ Cá' },
  { id: 'fishing', icon: '🪱', label: 'Tiệm Mồi' },
  { id: 'gachashop', icon: '🎁', label: 'Hộp Báu' },
  { id: 'enchantshop', icon: '🔮', label: 'Phù Phép' },
  { id: 'rodshop', icon: '⚒️', label: 'Luyện Cần', keyLabel: 'Z' },
];

const MORE_ITEMS: {
  id: MoreItemId;
  icon: string;
  label: string;
  keyLabel?: string;
}[] = [
  { id: 'forge', icon: '⛵', label: 'Xưởng & Rèn', keyLabel: 'O' },
  { id: 'traps', icon: '🦀', label: 'Lồng Cua' },
  { id: 'aquarium', icon: '🏛️', label: 'Thủy Cung' },
  { id: 'fishrank', icon: '🏆', label: 'Xếp Hạng', keyLabel: 'R' },
  { id: 'moments', icon: '📸', label: 'Lưu Niệm', keyLabel: 'P' },
  { id: 'quests', icon: '📜', label: 'Nhiệm Vụ', keyLabel: 'N' },
  { id: 'giftcode', icon: '🎁', label: 'Quà & Code', keyLabel: 'G' },
  { id: 'photo', icon: '📷', label: 'Chụp Ảnh', keyLabel: 'F9' },
  { id: 'settings', icon: '⚙️', label: 'Cài Đặt' },
];

const HUD_WORLDS: {
  id: TownMapId;
  cls: 'lake' | 'coral' | 'lantern' | 'aurora' | 'sunset' | 'starfall';
  icon: string;
  short: string;
}[] = [
  { id: 'lake', cls: 'lake', icon: '🏞️', short: 'Vịnh Thanh Bình' },
  { id: 'coral_island', cls: 'coral', icon: '🏝️', short: 'Đảo San Hô' },
  { id: 'lantern_town', cls: 'lantern', icon: '🏮', short: 'Phố Hoa Đăng' },
  { id: 'aurora_fjord', cls: 'aurora', icon: '🌌', short: 'Vịnh Cực Quang' },
  { id: 'sunset_mirage', cls: 'sunset', icon: '🌅', short: 'Ảo Ảnh Hoàng Hôn' },
  { id: 'starfall_abyss', cls: 'starfall', icon: '🌠', short: 'Đầm Sao Băng' },
];

function normalizeHudMap(raw: unknown): TownMapId {
  if (raw === 'coral_island') return 'coral_island';
  if (raw === 'lantern_town') return 'lantern_town';
  if (raw === 'aurora_fjord') return 'aurora_fjord';
  if (raw === 'sunset_mirage') return 'sunset_mirage';
  if (raw === 'starfall_abyss') return 'starfall_abyss';
  return 'lake';
}

function worldMetaFor(mapId: EventMapId | TownMapId) {
  return HUD_WORLDS.find((w) => w.id === mapId) ?? HUD_WORLDS[0];
}

function compactMinutes(ms: number): string {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  if (sec < 60) return `${sec}s`;
  return `${Math.ceil(sec / 60)}p`;
}

/* ==================== CRISP HANDCRAFTED INLINE SVG ICONS ==================== */

function IconGoldCoin() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="9.5" fill="url(#ghCoinG)" stroke="#a16207" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="6.3" stroke="#fef08a" strokeWidth="1.1" opacity="0.85" />
      <path d="M12 7.8l1.2 2.7 2.8.3-2.1 1.9.6 2.8-2.5-1.5-2.5 1.5.6-2.8-2.1-1.9 2.8-.3L12 7.8Z" fill="#fffbeb" />
      <defs>
        <linearGradient id="ghCoinG" x1="4" y1="3" x2="20" y2="21" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fde047" />
          <stop offset="0.55" stopColor="#f59e0b" />
          <stop offset="1" stopColor="#c26b0c" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function IconGemDiamond() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6.5 4.5h11l4 5.5L12 21 2.5 10l4-5.5Z"
        fill="url(#ghGemG)"
        stroke="#0369a1"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M2.5 10h19M8.5 4.5 7 10l5 11 5-11-1.5-5.5" stroke="#e0f2fe" strokeWidth="1.15" strokeLinejoin="round" />
      <defs>
        <linearGradient id="ghGemG" x1="4" y1="4" x2="19" y2="20" gradientUnits="userSpaceOnUse">
          <stop stopColor="#bae6fd" />
          <stop offset="0.48" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#0284c7" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function IconFishBagDock() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M19.5 12c-2.2 3.4-5.5 5-9.2 4.7-2-.2-3.7-1.1-5-2.4L3 16.3V7.7l2.3 2c1.3-1.3 3-2.2 5-2.4 3.7-.3 7 1.3 9.2 4.7Z"
        fill="#bae6fd"
        stroke="#0369a1"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <circle cx="15.2" cy="11.2" r="1.2" fill="#0c4a6e" />
      <path d="M11 8.4c-.7 2.2-.7 5 0 7.2" stroke="#0284c7" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function IconEventsDock() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.2 14.3 9l6.1.5-4.7 3.9 1.5 5.9L12 16l-5.2 3.3 1.5-5.9-4.7-3.9 6.1-.5L12 3.2Z"
        fill="#fde68a"
        stroke="#b45309"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function IconFriendsDock() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="9" cy="8.2" r="3.2" fill="#fde68a" stroke="#92400e" strokeWidth="1.65" />
      <path
        d="M3.6 19.2c.5-3.2 2.7-4.8 5.4-4.8s4.9 1.6 5.4 4.8"
        fill="#a7f3d0"
        stroke="#047857"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
      <circle cx="16.4" cy="9.2" r="2.5" fill="#fed7aa" stroke="#9a3412" strokeWidth="1.5" />
      <path
        d="M14.8 14.5c2.2.2 4.1 1.5 4.8 4.4"
        stroke="#047857"
        strokeWidth="1.65"
        strokeLinecap="round"
      />
    </svg>
  );
}

function IconRoomDock() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 4.2c-4.7 0-8.4 3.1-8.4 7 0 1.85.85 3.55 2.25 4.8L4.9 19.6l3.95-1.35c1 .3 2.05.45 3.15.45 4.7 0 8.4-3.1 8.4-7 0-3.9-3.7-7.5-8.4-7.5Z"
        fill="#bbf7d0"
        stroke="#047857"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="8.8" cy="11.3" r="1.15" fill="#065f46" />
      <circle cx="12" cy="11.3" r="1.15" fill="#065f46" />
      <circle cx="15.2" cy="11.3" r="1.15" fill="#065f46" />
    </svg>
  );
}

function IconMenuDock() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 7h15M4.5 12h15M4.5 17h15" stroke="#4a2e1b" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function Hud() {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const peers = useOnline((s) => s.peers);
  const worldPlayers = useOnline((s) => s.worldPlayers);
  const roomStatus = useOnline((s) => s.roomStatus);
  const unreadChat = useOnline((s) => s.unreadChat);
  const activeParty = useOnline((s) => s.party);
  const socialFriends = useSocialStore((s) => s.friends);
  const socialAlertCount = useSocialStore(selectSocialAlertCount);
  const [zone, setZone] = useState<{ name: string; level: string; mapId: TownMapId } | null>(null);
  const [roomOpen, setRoomOpen] = useState(false);

  useEffect(() => {
    void useSocialStore.getState().refreshAll({ silent: true });
    try {
      const params = new URLSearchParams(window.location.search);
      const rawCode = params.get('add_friend')?.trim();
      if (rawCode && rawCode.length >= 2 && rawCode.length <= 40) {
        sessionStorage.setItem('htb:pending_add_friend', rawCode);
        params.delete('add_friend');
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
        window.setTimeout(() => {
          bus.emit('friends_tab', { tab: 'discover' });
        }, 450);
      }
    } catch {
      /* ignore URL parsing issues */
    }
  }, []);
  const [activeMap, setActiveMap] = useState<TownMapId>(() => normalizeHudMap(worldInfo.map || g.player.map));
  const [settings, setSettings] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [photoMode, setPhotoMode] = useState(false);
  const [nearCampfire, setNearCampfire] = useState(() => Boolean(worldInfo.nearCampfire));
  const [nearbyPeers, setNearbyPeers] = useState(() => Number(worldInfo.nearbyPeers ?? 0));
  const [onBoat, setOnBoat] = useState(() => Boolean(worldInfo.onBoat));
  const [canBoardBoat, setCanBoardBoat] = useState(() => Boolean(worldInfo.canBoardBoat));
  const zoneTimer = useRef<number>();
  const moreWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const offZone = bus.on('zone', (z) => {
      const m = normalizeHudMap(worldInfo.map);
      setActiveMap(m);
      setZone({ ...z, mapId: m });
      clearTimeout(zoneTimer.current);
      zoneTimer.current = window.setTimeout(() => setZone(null), 1800);
    });
    const offTp = bus.on('teleport', (tp) => {
      setActiveMap(normalizeHudMap(tp.map));
    });
    const offPhoto = bus.on('photomode', (ev) => {
      const active = Boolean(ev.active);
      setPhotoMode(active);
      if (active) setMoreOpen(false);
    });
    const offPanel = bus.on('panel', () => setMoreOpen(false));
    const offFish = bus.on('fishing', () => setMoreOpen(false));
    const onPopoverOpen = (ev: Event) => {
      const detail = (ev as CustomEvent<{ source?: string }>).detail;
      if (detail?.source && detail.source !== 'more') {
        setMoreOpen(false);
      }
    };
    const onSocialHubState = (ev: Event) => {
      const detail = (ev as CustomEvent<{ open?: boolean }>).detail;
      setRoomOpen(Boolean(detail?.open));
    };
    window.addEventListener('htb:popover-open', onPopoverOpen);
    window.addEventListener('htb:social-hub-state', onSocialHubState);
    return () => {
      offZone();
      offTp();
      offPhoto();
      offPanel();
      offFish();
      window.removeEventListener('htb:popover-open', onPopoverOpen);
      window.removeEventListener('htb:social-hub-state', onSocialHubState);
      clearTimeout(zoneTimer.current);
    };
  }, []);

  // Đóng menu ☰ Thêm khi bấm ra ngoài hoặc nhấn Esc
  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (moreWrapRef.current && !moreWrapRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onEsc);
    };
  }, [moreOpen]);

  // Đồng bộ class body cho Photo Mode để ẩn mượt toàn bộ HUD/Hotbar/Controls
  useEffect(() => {
    document.body.classList.toggle('photo-mode-active', photoMode);
    return () => {
      document.body.classList.remove('photo-mode-active');
    };
  }, [photoMode]);

  // Đồng bộ tức thì trạng thái Lửa Trại, Bạn Bè Xung Quanh & Lái Thuyền từ Phaser worldInfo
  useEffect(() => {
    const id = window.setInterval(() => {
      const cf = Boolean(worldInfo.nearCampfire);
      const boat = Boolean(worldInfo.onBoat);
      const canBoard = Boolean(worldInfo.canBoardBoat);
      const np = Number(worldInfo.nearbyPeers ?? 0);
      setNearCampfire((prev) => (prev === cf ? prev : cf));
      setOnBoat((prev) => (prev === boat ? prev : boat));
      setCanBoardBoat((prev) => (prev === canBoard ? prev : canBoard));
      setNearbyPeers((prev) => (prev === np ? prev : np));
    }, 220);
    return () => window.clearInterval(id);
  }, []);

  // Phím tắt toàn cục: T mở EmoteWheel, F9 bật/tắt Photo Mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput = Boolean(
        target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable),
      );
      if (isInput || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.code === 'F9') {
        e.preventDefault();
        if (photoMode) {
          sfx.click();
          bus.emit('photomode', { active: false });
          return;
        }
        if (document.querySelector('.panel-backdrop, .backdrop, .dialog-backdrop, .fish-hud, .pim-backdrop')) return;
        sfx.open();
        setMoreOpen(false);
        useEmoteWheel.getState().close();
        bus.emit('photomode', { active: true });
        return;
      }

      if (e.code === 'KeyT' && !photoMode) {
        if (document.querySelector('.panel-backdrop, .backdrop, .dialog-backdrop, .fish-hud, .pim-backdrop')) return;
        e.preventDefault();
        sfx.click();
        setMoreOpen(false);
        useEmoteWheel.getState().toggle();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [photoMode]);

  useEffect(() => {
    const m = normalizeHudMap(worldInfo.map || g.player.map);
    setActiveMap((cur) => (cur === m ? cur : m));
  }, [g.player.map, now]);

  const activeTitleDef = g.titles.active ? TITLE_BY_ID[g.titles.active] : null;
  const careerRank = getAnglerCareerRank(g).current;
  const equippedBoat = getEquippedBoat(g);
  const hudChibiId = resolveProfileChibiId(g.profile);
  const hudLookKey = [
    hudChibiId,
    g.profile.gender,
    g.profile.skin,
    g.profile.hair,
    g.profile.hairStyle ?? '',
    g.profile.eyes,
    g.profile.cloth,
    g.cosmetics.hat ?? '',
    g.cosmetics.top ?? '',
    g.cosmetics.bottom ?? '',
    g.cosmetics.shoes ?? '',
    g.cosmetics.face ?? '',
    g.cosmetics.neck ?? '',
    g.cosmetics.ear ?? '',
  ].join('|');
  const hudLook = useMemo(() => heroLook(useGame.getState().game), [hudLookKey]);
  const story = currentStory(g);
  const showStory = Boolean(story && story.goal.type === 'fish');
  const night = isNight(now);
  const season = getCurrentSeason(now);
  const buffs = activeBuffs(g, now);
  const hudWeather = getEffectiveWeather(activeMap, now, night);
  const readyTraps = (g.crabTraps ?? []).filter((t) => now >= t.readyAt).length;
  const aquariumInfo = calcAquariumPrestige(g, now);
  const museumReady = aquariumInfo.pendingGold >= 50;
  const lakeEvent = getActiveLakeEvent(now);
  const todayDailyEvent = getTodayDailyEvent(now);
  const dailyEventRemMs = getDailyEventRemainingMs(now);
  const liveEventBanner = getTopLiveEventBanner(g, now);
  const phase7Unclaimed =
    countUnclaimedPhase7Rewards(g, now) +
    countUnclaimedDailyEventRewards(g, now) +
    countReadyCollectionEvents(g, now);
  const activeBlessing = getActiveRoomBlessing(g, now);
  const activeBlessingDef = activeBlessing ? ROOM_BLESSING_BY_ID[activeBlessing.kind] : null;
  const sunsetStatus = getTimedMapStatus('sunset_mirage', now, g.mapPasses);
  const starfallStatus = getTimedMapStatus('starfall_abyss', now, g.mapPasses);
  const openTimedPill = sunsetStatus.open
    ? { id: 'sunset_mirage' as const, cfg: TIMED_MAPS_CONFIG.sunset_mirage, st: sunsetStatus }
    : starfallStatus.open
      ? { id: 'starfall_abyss' as const, cfg: TIMED_MAPS_CONFIG.starfall_abyss, st: starfallStatus }
      : null;

  const quickSwitchWorld = (targetMap: TownMapId) => {
    if (!isMapOpen(targetMap)) return;
    if (isTimedMap(targetMap)) {
      const status = getTimedMapStatus(targetMap, now, g.mapPasses);
      if (!status.open) {
        sfx.open();
        bus.emit('panel', 'events');
        return;
      }
    }
    if (targetMap === activeMap) {
      sfx.open();
      bus.emit('panel', 'map');
      return;
    }
    const info = MAPS[targetMap];
    sfx.open();
    setActiveMap(targetMap);
    bus.emit('teleport', { map: targetMap, x: info.spawn[0], y: info.spawn[1] });
  };

  const questBadge =
    g.daily.quests.filter((q) => {
      const def = DAILY_BY_ID[q.id];
      return def && !q.claimed && q.progress >= def.target;
    }).length +
    CHESTS.filter((c, i) => !g.daily.chests.includes(i) && g.daily.points >= c.points).length +
    weeklyReadyCount(g, now) +
    (loginState(g, now).canClaim ? 1 : 0) +
    fishingAchClaimableCount(g) +
    onlineGiftReadyCount(g);
  const starterVaultReady = hasUnclaimedStarterVault(g);
  const equippedRodStatus = getRodStatus(g, g.fishingGear?.rod || 'rod_bamboo');
  const equippedReelStatus = getReelStatus(g, g.fishingGear?.reel || 'reel_wood');
  const equippedBobberStatus = getBobberStatus(g, g.fishingGear?.bobber || 'bobber_classic');
  const anyGearLow = equippedRodStatus.isLow || equippedReelStatus.isLow || equippedBobberStatus.isLow;
  const hasMoreAlert =
    questBadge > 0 ||
    starterVaultReady ||
    readyTraps > 0 ||
    museumReady ||
    anyGearLow;
  const onlineFriendsCount = socialFriends.filter((f) => resolveFriendPresence(f.userId, peers, worldPlayers).online).length;

  const showPeerMicroPill = Boolean(ONLINE && peers.length > 0);
  const showTimedMicroPill = Boolean(openTimedPill && liveEventBanner.kind !== 'timed_map');
  const totalWorldOnline = ONLINE ? Math.max(worldPlayers.length, peers.length) + 1 : 1;
  const hasMicroPills = true;

  const handleMoreAction = (id: MoreItemId) => {
    setMoreOpen(false);
    sfx.open();
    if (id === 'photo') {
      useEmoteWheel.getState().close();
      bus.emit('photomode', { active: true });
      return;
    }
    if (id === 'settings') {
      setSettings(true);
      return;
    }
    bus.emit('panel', id);
  };

  return (
    <>
      <style>{HUD_LAYOUT_CSS}</style>

      {/* ==================== TOP-LEFT: GHIBLI GOLD-RINGED ANGLER CREST ==================== */}
      <div className="hud-tl-stack">
        <div
          className="gh-crest"
          role="button"
          tabIndex={0}
          onClick={() => {
            sfx.open();
            bus.emit('panel', 'character');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              sfx.open();
              bus.emit('panel', 'character');
            }
          }}
          title={`Mở Hồ sơ Cần thủ · ${activeTitleDef ? activeTitleDef.name : careerRank.name}`}
        >
          {/* Overlapping Gold-Rimmed Avatar Medallion */}
          <div className="gh-avatar-ring">
            <div className="gh-avatar-mask">
              <AvatarView chibiId={hudChibiId} look={hudLook} scale={2.4} head />
            </div>
          </div>

          {/* Sleek Warm-Ivory Nameplate (2 clean rows: Name+Time, Active Title / Angler Rank) */}
          <div className="gh-nameplate">
            <div className="gh-np-top">
              <span className="gh-pname">{g.profile.name || 'Cần Thủ'}</span>
              <span
                className="gh-time-pill"
                title={`${hudWeather.displayEmoji} ${hudWeather.displayName} (đổi sau ${hudWeather.remainingText} → ${hudWeather.nextDisplayEmoji} ${hudWeather.nextDisplayName})\n• ${hudWeather.def.summary}\n• ${season.emoji} ${season.name}: ${season.bonusDesc} (đổi sau ${season.timeLeftStr})\n💡 Bấm vào để xem nhanh · Mở Kho Cá [B] → Cẩm Nang để đọc Hướng Dẫn Thời Tiết`}
                onClick={(e) => {
                  e.stopPropagation();
                  sfx.click();
                  useGame.getState().toast(
                    `${hudWeather.displayEmoji} ${hudWeather.displayName} (${hudWeather.def.summary}) · Đổi sau ${hudWeather.remainingText} → ${hudWeather.nextDisplayEmoji} ${hudWeather.nextDisplayName} · ${season.emoji} ${season.name}`,
                  );
                }}
              >
                <span aria-hidden="true" style={{ fontSize: '12px', lineHeight: 1 }}>
                  {hudWeather.displayEmoji}
                </span>
                <span>{clockText(now)}</span>
              </span>
            </div>

            <div className="gh-sub-rank">
              {activeTitleDef ? (
                <TitleBadge title={activeTitleDef} size="xs" />
              ) : (
                <span className="gh-sub-career">
                  {careerRank.emoji} {careerRank.name}
                </span>
              )}
              <span className="gh-sub-fish">🐟 {fmt(g.stats.fish)}</span>
            </div>
          </div>
        </div>

        {/* Flush-Left Warm-Ivory Contextual Ribbon Tags (ONLY rendered when active!) */}
        {hasMicroPills && (
          <div className="gh-ribbon-row" aria-label="Trạng thái đang hoạt động">
            {showPeerMicroPill && (
              <button
                type="button"
                className="gh-ribbon"
                style={
                  {
                    ['--rib' as string]:
                      roomStatus === 'connected' ? '#10b981' : roomStatus === 'connecting' ? '#f59e0b' : '#64748b',
                  } as CSSProperties
                }
                onClick={() => {
                  sfx.open();
                  bus.emit('open_online_list', true);
                }}
                title={`${peers.length + 1} cần thủ tại đây · ${totalWorldOnline} trên toàn thế giới`}
              >
                {roomStatus === 'connected' ? '🟢' : roomStatus === 'connecting' ? '🟡' : '⚪'}{' '}
                {peers.length + 1} tại đây
              </button>
            )}

            {nearbyPeers > 0 && (
              <button
                type="button"
                className="gh-ribbon"
                style={{ ['--rib' as string]: '#0ea5e9' } as CSSProperties}
                onClick={() => {
                  sfx.open();
                  bus.emit('open_online_list', true);
                }}
                title={`Câu Chung Ven Hồ (${nearbyPeers} cần thủ đang đứng gần): +10% tốc độ cắn & +8% may mắn cá hiếm!`}
              >
                🎣 Câu Chung +8%
              </button>
            )}

            {nearCampfire && (
              <button
                type="button"
                className="gh-ribbon"
                style={{ ['--rib' as string]: '#ea580c' } as CSSProperties}
                onClick={() => {
                  sfx.click();
                  useEmoteWheel.getState().toggle();
                }}
                title="Hơi Ấm Lửa Trại: +15% tỉ lệ cá hiếm & cắn nhanh 15%"
              >
                🔥 +15%
              </button>
            )}

            <button
              type="button"
              className="gh-ribbon"
              style={{ ['--rib' as string]: todayDailyEvent.accent } as CSSProperties}
              onClick={() => {
                sfx.open();
                bus.emit('events_tab', 'overview');
              }}
              title={`Sự Kiện 1 Ngày (${todayDailyEvent.weekdayLabel}) · ${todayDailyEvent.title}\n${todayDailyEvent.buff.summary}\nKết thúc lúc 00:00 (còn ${formatDailyEventClock(dailyEventRemMs)})`}
            >
              {todayDailyEvent.emoji} {todayDailyEvent.weekdayShort}: {todayDailyEvent.shortTitle}
            </button>

            {lakeEvent.active && (
              <button
                type="button"
                className="gh-ribbon"
                style={{ ['--rib' as string]: '#d97706' } as CSSProperties}
                onClick={() => {
                  sfx.open();
                  bus.emit('panel', 'events');
                }}
                title={`Sốt Cá Vàng · ${lakeEvent.mapName} Vùng ${lakeEvent.zoneId} (${lakeEvent.zoneName}) · ×${lakeEvent.rareMult} hiếm · Còn ${formatEventCountdown(lakeEvent.remainingMs)}`}
              >
                ⚡ Sốt V{lakeEvent.zoneId}
              </button>
            )}

            {showTimedMicroPill && openTimedPill && (
              <button
                type="button"
                className="gh-ribbon"
                style={{ ['--rib' as string]: '#10b981' } as CSSProperties}
                onClick={() => quickSwitchWorld(openTimedPill.id)}
                title={`${openTimedPill.cfg.name} (${formatLongCountdown(openTimedPill.st.remainingMs)})`}
              >
                {openTimedPill.cfg.emoji} {openTimedPill.cfg.shortName} Mở
              </button>
            )}

            {readyTraps > 0 && (
              <button
                type="button"
                className="gh-ribbon"
                style={{ ['--rib' as string]: '#e11d48' } as CSSProperties}
                onClick={() => {
                  sfx.open();
                  bus.emit('panel', 'traps');
                }}
                title={`${readyTraps} lồng cua đã sẵn sàng thu hoạch`}
              >
                🦀 {readyTraps} Lồng
              </button>
            )}

            {buffs.map(([id, b]) => (
              <span
                key={id}
                className="gh-ribbon static"
                style={{ ['--rib' as string]: '#0d9488' } as CSSProperties}
                title={`${BUFF_INFO[id].name}: ${BUFF_INFO[id].desc(b.value)} (${fmtTime(b.until - now)})`}
              >
                {BUFF_INFO[id].emoji} {compactMinutes(b.until - now)}
              </span>
            ))}
          </div>
        )}

        {/* Active Starter/Story Quest Ribbon (1-line, flush left, ONLY when active) */}
        {showStory && story && (
          <button
            type="button"
            className="gh-ribbon gh-quest-ribbon"
            style={
              {
                ['--rib' as string]:
                  g.story.accepted && g.story.progress >= story.goal.n ? '#10b981' : '#0284c7',
              } as CSSProperties
            }
            onClick={() => {
              sfx.open();
              bus.emit('panel', 'quests');
            }}
            title={
              g.story.accepted
                ? `${story.title}: ${goalText(g)} (${g.story.progress}/${story.goal.n})`
                : `${story.title}: Gặp ${NPC_DEFS[story.giver]?.name ?? 'Ông Năm'} để bắt đầu`
            }
          >
            <span className="gh-rib-ico" aria-hidden="true">
              {g.story.accepted && g.story.progress >= story.goal.n ? '✅' : '📋'}
            </span>
            <span className="gh-rib-txt">
              {g.story.accepted ? `${story.title} (${g.story.progress}/${story.goal.n})` : story.title}
            </span>
          </button>
        )}

        {/* Live Event Radar Pill (1 compact Ghibli warm-ivory pill, max 214px) */}
        <div
          className="gh-ribbon hud-event-radar"
          style={{ ['--rib' as string]: liveEventBanner.color } as CSSProperties}
          title={`${liveEventBanner.icon} ${liveEventBanner.label} · ${liveEventBanner.sub}`}
        >
          <button
            type="button"
            className="her-main"
            onClick={() => {
              sfx.open();
              bus.emit('events_tab', liveEventBanner.tab);
            }}
          >
            <span className="her-dot" aria-hidden="true" />
            <span className="her-ico" aria-hidden="true">
              {liveEventBanner.icon}
            </span>
            <span className="her-lbl">{liveEventBanner.label}</span>
          </button>
          {liveEventBanner.teleport && (
            <button
              type="button"
              className="her-go"
              onClick={(e) => {
                e.stopPropagation();
                sfx.open();
                bus.emit('world_event_teleport', liveEventBanner.teleport!);
              }}
              title={`Dịch chuyển 1 chạm tới ${liveEventBanner.teleport.label}`}
              aria-label={`Tới ${liveEventBanner.teleport.label}`}
            >
              🚀
            </button>
          )}
        </div>

        {/* Active Room Blessing Pill (ONLY when Fireworks / Sky Lantern / Golden Feast is live!) */}
        {activeBlessing && activeBlessingDef && (
          <button
            type="button"
            className="gh-ribbon hud-blessing-pill"
            style={{ ['--rib' as string]: activeBlessingDef.color } as CSSProperties}
            onClick={() => {
              sfx.open();
              bus.emit('forge_tab', 'forge');
            }}
            title={`${activeBlessingDef.emoji} ${activeBlessingDef.name} (${activeBlessing.hostName}): ${activeBlessingDef.summary}`}
          >
            <span className="gh-rib-ico" aria-hidden="true">
              {activeBlessingDef.emoji}
            </span>
            <span className="gh-rib-txt">
              {activeBlessingDef.shortName} · {formatEventCountdown(activeBlessing.until - now)}
            </span>
          </button>
        )}

        {/* Active Party Quick Ribbon (ONLY when actively in a Co-op Party!) */}
        {activeParty && (
          <button
            type="button"
            className={`gh-ribbon hud-party-pill ${activeParty.chestReady ? 'is-ready' : ''}`}
            style={{ ['--rib' as string]: activeParty.chestReady ? '#f59e0b' : '#10b981' } as CSSProperties}
            onClick={() => {
              sfx.open();
              window.dispatchEvent(new CustomEvent('htb:social-hub', { detail: { tab: 'party' } }));
            }}
            title={`Tổ Đội (${activeParty.members.length}/4) · +15% Hiếm & Vàng · Mục tiêu: ${activeParty.catches}/${activeParty.goalCatches} cá`}
          >
            <span className="gh-rib-ico" aria-hidden="true">
              {activeParty.chestReady ? '🎁' : '🤝'}
            </span>
            <span className="gh-rib-txt">
              {activeParty.chestReady
                ? 'Rương Tổ Đội Sẵn Sàng!'
                : `Tổ Đội ${activeParty.members.length}/4 · ${activeParty.catches}/${activeParty.goalCatches}`}
            </span>
          </button>
        )}
      </div>

      {/* ==================== TOP-RIGHT: UNIFIED ARCHITECTURAL COLUMN ==================== */}
      <div className={`gh-right-col ${moreOpen ? 'is-drawer-open' : ''}`}>
        {/* 1. Unified Warm-Ivory Wallet Bar */}
        <div className="gh-wallet-card" aria-label="Tài nguyên hiện có">
          <span className="gh-w-cell gold" title="Vàng hiện có">
            <IconGoldCoin />
            <CountUp value={g.gold} />
          </span>
          <span className="gh-w-div" aria-hidden="true" />
          <span className="gh-w-cell gem" title="Kim cương hiện có">
            <IconGemDiamond />
            <CountUp value={g.gems} />
          </span>
        </div>

        {/* 2. Pixel-Aligned Warm-Ivory Minimap */}
        <MinimapWidget />

        {/* 3. Single Unified 5-Button Ghibli Quick Dock (Kho Cá · Sự Kiện · Bạn Bè · Phòng · Thêm) */}
        <div className="gh-dock-wrap" ref={moreWrapRef}>
          <div className="gh-dock-tray" role="toolbar" aria-label="Thanh chức năng nhanh">
            <button
              type="button"
              className="gh-dock-btn"
              onClick={() => {
                setMoreOpen(false);
                sfx.open();
                bus.emit('panel', 'fishbag');
              }}
              title={`Kho Cá · ${ALL_FISH_SPECIES.length} loài (B)`}
              aria-label="Kho Cá"
            >
              <IconFishBagDock />
              <span className="gh-dock-lbl">Kho Cá</span>
            </button>

            <button
              type="button"
              className={`gh-dock-btn ${lakeEvent.active || phase7Unclaimed > 0 ? 'is-live' : ''}`}
              onClick={() => {
                setMoreOpen(false);
                sfx.open();
                bus.emit('panel', 'events');
              }}
              title={
                phase7Unclaimed > 0
                  ? `Trung Tâm Sự Kiện (K) — ${phase7Unclaimed} quà sẵn sàng nhận!`
                  : `Trung Tâm Sự Kiện (K) — ${liveEventBanner.icon} ${liveEventBanner.label}`
              }
              aria-label="Sự Kiện"
            >
              <IconEventsDock />
              <span className="gh-dock-lbl">Sự Kiện</span>
              {phase7Unclaimed > 0 ? (
                <em className="gh-dock-badge">{phase7Unclaimed > 9 ? '9+' : phase7Unclaimed}</em>
              ) : lakeEvent.active ? (
                <span className="gh-dot gold" aria-hidden="true" />
              ) : null}
            </button>

            <button
              type="button"
              className={`gh-dock-btn ${socialAlertCount > 0 ? 'is-live' : ''}`}
              onClick={() => {
                setMoreOpen(false);
                sfx.open();
                bus.emit('panel', 'friends');
              }}
              title={
                socialAlertCount > 0
                  ? `Hội Bạn Bè (H) — ${socialAlertCount} thông báo mới (Lời mời / Quà / Tin nhắn)`
                  : onlineFriendsCount > 0
                    ? `Hội Bạn Bè (H) — ${onlineFriendsCount} bạn đang trực tuyến`
                    : 'Hội Bạn Bè (H)'
              }
              aria-label="Bạn Bè"
            >
              <IconFriendsDock />
              <span className="gh-dock-lbl">Bạn Bè</span>
              {socialAlertCount > 0 ? (
                <em className="gh-dock-badge">{socialAlertCount > 9 ? '9+' : socialAlertCount}</em>
              ) : onlineFriendsCount > 0 ? (
                <span className="gh-dot emerald" aria-hidden="true" />
              ) : null}
            </button>

            <button
              type="button"
              data-social-hub-trigger="1"
              className={`gh-dock-btn room ${roomOpen ? 'on' : ''} ${activeParty?.chestReady ? 'is-live' : ''}`}
              onClick={() => {
                sfx.click();
                setMoreOpen(false);
                window.dispatchEvent(new CustomEvent('htb:social-hub', { detail: { tab: 'toggle' } }));
              }}
              title={`Phòng (${peers.length + 1} tại đây)`}
              aria-label="Phòng và Cộng Đồng"
              aria-expanded={roomOpen}
            >
              <IconRoomDock />
              <span className="gh-dock-lbl">Phòng</span>
              {unreadChat > 0 ? (
                <em className="gh-dock-badge">{unreadChat > 9 ? '9+' : unreadChat}</em>
              ) : activeParty?.chestReady ? (
                <em className="gh-dock-badge is-gold">!</em>
              ) : peers.length > 0 || (ONLINE && roomStatus === 'connected') ? (
                <span className="gh-dot emerald" aria-hidden="true" />
              ) : null}
            </button>

            <button
              type="button"
              className={`gh-dock-btn menu ${moreOpen ? 'on' : ''}`}
              onClick={() => {
                sfx.click();
                setMoreOpen((v) => {
                  const next = !v;
                  if (next) {
                    window.dispatchEvent(new CustomEvent('htb:popover-open', { detail: { source: 'more' } }));
                  }
                  return next;
                });
              }}
              title="Phố Cửa Hàng & Tiện Ích"
              aria-label="Mở menu Thêm"
              aria-expanded={moreOpen}
            >
              <IconMenuDock />
              <span className="gh-dock-lbl">Thêm</span>
              {hasMoreAlert && <span className="gh-dot coral" aria-hidden="true" />}
            </button>
          </div>

          {/* Slide-Left Warm-Ivory Grouped More Drawer: Phố Cửa Hàng Cố Định + Tiện Ích */}
          {moreOpen && (
            <div className="gh-more-drawer" role="menu" aria-label="Phố cửa hàng và tiện ích">
              <div className="gh-more-sec-title">🏪 Phố Cửa Hàng Cố Định</div>
              {SHOP_MORE_ITEMS.map((it) => {
                const dot = it.id === 'rodshop' && anyGearLow;
                const fishCount = it.id === 'fishmarket' ? (g.fishing?.fishBag?.length ?? 0) : 0;
                return (
                  <button
                    key={it.id}
                    type="button"
                    role="menuitem"
                    className={`gh-more-item is-shop ${dot ? 'has-alert' : ''}`}
                    onClick={() => handleMoreAction(it.id)}
                  >
                    <span className="gh-mi-ico" aria-hidden="true">
                      {it.icon}
                    </span>
                    <span className="gh-mi-lbl">{it.label}</span>
                    {dot ? (
                      <span className="gh-mi-dot" aria-hidden="true" />
                    ) : fishCount > 0 ? (
                      <em className="gh-mi-count">{fishCount}</em>
                    ) : it.keyLabel ? (
                      <kbd className="gh-mi-key">{it.keyLabel}</kbd>
                    ) : null}
                  </button>
                );
              })}

              <div className="gh-more-sec-title">🧭 Tiện Ích &amp; Khám Phá</div>
              {MORE_ITEMS.map((it) => {
                const count =
                  it.id === 'traps'
                    ? readyTraps
                    : it.id === 'quests'
                      ? questBadge
                      : 0;
                const dot =
                  (it.id === 'aquarium' && museumReady) ||
                  (it.id === 'giftcode' && starterVaultReady);
                return (
                  <button
                    key={it.id}
                    type="button"
                    role="menuitem"
                    className={`gh-more-item ${it.id === 'forge' ? 'is-featured' : ''} ${count > 0 || dot ? 'has-alert' : ''}`}
                    onClick={() => handleMoreAction(it.id)}
                  >
                    <span className="gh-mi-ico" aria-hidden="true">
                      {it.icon}
                    </span>
                    <span className="gh-mi-lbl">{it.label}</span>
                    {count > 0 ? (
                      <em className="gh-mi-badge">{count}</em>
                    ) : dot ? (
                      <span className="gh-mi-dot" aria-hidden="true" />
                    ) : it.keyLabel ? (
                      <kbd className="gh-mi-key">{it.keyLabel}</kbd>
                    ) : null}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ---- Boat Launch / Sailing / Shipyard Controls (hiện rõ ngay khi đứng gần mép nước hoặc đang trên thuyền!) ---- */}
      {(onBoat || canBoardBoat) && (
        <div className="hud-boat-pills">
          {onBoat ? (
            <>
              <button
                type="button"
                className="hud-disembark-pill"
                onClick={() => {
                  sfx.click();
                  bus.emit('boat_toggle', undefined);
                }}
                title="Áp sát bờ hoặc cầu gỗ rồi bấm để lên bờ (V)"
                aria-label="Lên bờ"
              >
                <span className="hud-sonar-ico" aria-hidden="true">⚓</span>
                <span className="hud-sonar-txt">Lên bờ</span>
                <kbd className="hud-sonar-key">V</kbd>
              </button>
              <button
                type="button"
                className="hud-shipyard-pill"
                onClick={() => {
                  sfx.open();
                  bus.emit('forge_tab', 'shipyard');
                }}
                title={`${equippedBoat.name}: +${Math.round((equippedBoat.deepRareBonus + getBoatStats(g).boatRareUpgradeBonus) * 100)}% Cá Hiếm · +${Math.round((equippedBoat.boatSizeBonus + getBoatStats(g).boatSizeUpgradeBonus) * 100)}% Cỡ Cá · Chèo ra vùng nước lấp lánh ngoài khơi (+38% Hiếm)! Bấm để đổi thuyền.`}
                aria-label="Đổi thuyền"
              >
                <span className="hud-sonar-ico" aria-hidden="true">{equippedBoat.emoji}</span>
                <span className="hud-sonar-txt">
                  {equippedBoat.shortName} · +{Math.round((equippedBoat.deepRareBonus + getBoatStats(g).boatRareUpgradeBonus) * 100)}%
                </span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="hud-launch-pill"
                onClick={() => {
                  sfx.click();
                  bus.emit('boat_toggle', undefined);
                }}
                title={`Hạ thủy ${equippedBoat.name} ra mặt nước để lái thuyền & câu giữa hồ (V)`}
                aria-label="Hạ thủy thuyền"
              >
                <span className="hud-sonar-ico" aria-hidden="true">{equippedBoat.emoji}</span>
                <span className="hud-sonar-txt">Hạ thủy · {equippedBoat.shortName}</span>
                <kbd className="hud-sonar-key">V</kbd>
              </button>
              <button
                type="button"
                className="hud-shipyard-pill"
                onClick={() => {
                  sfx.open();
                  bus.emit('forge_tab', 'shipyard');
                }}
                title="Mở Xưởng Thuyền để đóng thuyền mới hoặc đổi chiếc thuyền đang trang bị"
                aria-label="Mở Xưởng Thuyền"
              >
                <span className="hud-sonar-ico" aria-hidden="true">🛠️</span>
                <span className="hud-sonar-txt">Xưởng thuyền</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* ---- Sleek Compact 1-Line Warm-Ivory District Arrival Ribbon (1.8s) ---- */}
      {zone && (
        <div className={`zone-banner is-${worldMetaFor(zone.mapId).cls}`} key={`${zone.mapId}:${zone.name}`}>
          <span className="zone-banner-ico" aria-hidden="true">
            {worldMetaFor(zone.mapId).icon}
          </span>
          <b>{zone.name}</b>
        </div>
      )}

      {settings && <SettingsModal onClose={() => setSettings(false)} />}
    </>
  );
}

/** Số đếm tăng dần + bong bóng "+N" khi nhận thưởng */
function CountUp({ value, quiet = 0 }: { value: number; quiet?: number }) {
  const [shown, setShown] = useState(value);
  const [pops, setPops] = useState<{ id: number; d: number }[]>([]);
  const prev = useRef(value);
  const seq = useRef(0);

  useEffect(() => {
    const from = prev.current;
    prev.current = value;
    const d = Math.floor(value) - Math.floor(from);
    if (d === 0) return;
    if (d > quiet) {
      const id = ++seq.current;
      setPops((list) => [...list.slice(-1), { id, d }]);
      window.setTimeout(() => setPops((list) => list.filter((x) => x.id !== id)), 1100);
    }
    const t0 = performance.now();
    const dur = Math.min(700, 200 + Math.abs(d) * 4);
    let raf = 0;
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur);
      setShown(from + (value - from) * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, quiet]);

  return (
    <b className="count-up">
      {fmt(shown)}
      {pops.map((p) => (
        <em key={p.id} className="coin-pop">
          +{fmt(p.d)}
        </em>
      ))}
    </b>
  );
}

type SettingsTab = 'general' | 'keys';
const SETTINGS_TABS: [SettingsTab, string][] = [
  ['general', '⚙️ Chung'],
  ['keys', '⌨️ Phím tắt'],
];

const KEY_GROUPS: { title: string; keys: [string[], string][] }[] = [
  {
    title: '🎣 Di chuyển & Câu cá',
    keys: [
      [['W', 'A', 'S', 'D'], 'Di chuyển (hoặc mũi tên)'],
      [['Shift'], 'Chạy nhanh'],
      [['E', 'Space'], 'Thả câu / Tương tác'],
      [['V'], 'Lên & xuống thuyền'],
      [['R'], 'Bảng Xếp Hạng'],
      [['Enter'], 'Mở Chat phòng'],
      [['U'], 'Danh sách Cần Thủ quanh đây'],
      [['T'], 'Biểu cảm & Lửa Trại'],
      [['F9'], 'Chụp Ảnh Tự Do'],
      [['1', '…', '6'], 'Đổi nhanh cần câu'],
      [['Esc'], 'Đóng cửa sổ'],
    ],
  },
  {
    title: '🌊 Bảng chức năng',
    keys: [
      [['C'], 'Hồ Sơ · Tủ Đồ Cá Nhân'],
      [['B'], 'Kho Cá'],
      [['K'], 'Sự Kiện'],
      [['M'], 'Hải Đồ'],
      [['O'], 'Xưởng & Rèn'],
      [['H'], 'Bạn Bè'],
      [['P'], 'Lưu Niệm'],
      [['N'], 'Nhiệm Vụ'],
      [['G'], 'Quà & Code'],
    ],
  },
];

function SettingsModal({ onClose }: { onClose: () => void }) {
  const [muted, setM] = useState(isMuted());
  const [tab, setTab] = useState<SettingsTab>('general');
  useEffect(() => () => bus.emit('typing', false), []);

  return (
    <Modal title="⚙️ Cài Đặt" onClose={onClose} className="st-sheet">
      <div className="st-tabs" role="tablist">
        {SETTINGS_TABS.map(([id, label]) => (
          <button
            type="button"
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={`st-tab ${tab === id ? 'on' : ''}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="st-body">
        {tab === 'general' && (
          <div className="st-pane">
            <div className="st-row">
              <div>
                <b>{muted ? '🔇' : '🔊'} Âm thanh</b>
                <small>Nhạc nền &amp; hiệu ứng câu cá</small>
              </div>
              <button
                type="button"
                className={`st-switch ${muted ? '' : 'on'}`}
                aria-pressed={!muted}
                onClick={() => {
                  setMuted(!muted);
                  setM(!muted);
                }}
              >
                <i />
              </button>
            </div>

            <AccountSection />
          </div>
        )}

        {tab === 'keys' && (
          <div className="st-pane">
            {KEY_GROUPS.map((grp) => (
              <section key={grp.title} className="st-keygroup">
                <h4>{grp.title}</h4>
                <div className="st-keys">
                  {grp.keys.map(([keys, label]) => (
                    <div key={label} className="st-key">
                      <span className="st-caps">
                        {keys.map((k) => (
                          <kbd key={k}>{k}</kbd>
                        ))}
                      </span>
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

const HUD_LAYOUT_CSS = `
/* ============================================================================
   GHIBLI WARM-IVORY & HONEY-GOLD UNIFIED CORNER HUD
   ============================================================================ */

/* ---- TOP-LEFT: RPG Gold-Ringed Angler Crest ---- */
.hud-tl-stack {
  position: absolute;
  top: calc(14px + env(safe-area-inset-top));
  left: 16px;
  z-index: 20;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  pointer-events: none;
}

.gh-crest {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  cursor: pointer;
  user-select: none;
  padding-bottom: 4px;
  transition: transform 0.16s ease;
}
.gh-crest:hover {
  transform: translateY(-1px);
}

.gh-avatar-ring {
  position: relative;
  z-index: 2;
  width: 48px;
  height: 48px;
  border-radius: 50%;
  background: radial-gradient(circle at 35% 28%, #fffdf8 0%, #f1e2c2 100%);
  border: 2.5px solid #d8a24a;
  box-shadow:
    0 6px 16px rgba(42, 26, 12, 0.26),
    0 0 0 1.5px rgba(255, 250, 239, 0.72),
    inset 0 1px 2px rgba(255, 255, 255, 0.9);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.gh-avatar-mask {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
}

.gh-lv-badge {
  position: absolute;
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3;
  padding: 1px 7px;
  border-radius: 999px;
  background: linear-gradient(180deg, #f8cf6c 0%, #d48926 100%);
  border: 1.5px solid #fffaf0;
  color: #3b2007;
  font-family: var(--font-ui);
  font-size: 9.5px;
  font-weight: 900;
  line-height: 1.3;
  letter-spacing: 0.01em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  box-shadow: 0 2px 6px rgba(42, 26, 12, 0.28);
}

.gh-nameplate {
  position: relative;
  z-index: 1;
  margin-left: -14px;
  min-height: 46px;
  height: auto;
  min-width: 198px;
  max-width: 248px;
  padding: 5px 13px 5px 22px;
  box-sizing: border-box;
  overflow: hidden;
  border-radius: 0 15px 15px 0;
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.96) 0%, rgba(248, 239, 220, 0.93) 100%);
  border: 1.5px solid #d4a664;
  border-left: none;
  box-shadow:
    0 6px 18px rgba(42, 26, 12, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.88);
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
}

.gh-np-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-width: 0;
}

.gh-pname {
  font-family: var(--font-display);
  font-size: 13.2px;
  font-weight: 800;
  color: #3a2415;
  letter-spacing: -0.01em;
  line-height: 1.15;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.gh-time-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 999px;
  background: #f3e6cb;
  border: 1px solid #dfc08c;
  color: #6e4b26;
  font-family: var(--font-ui);
  font-size: 10.5px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  line-height: 1.15;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease;
}
.gh-time-pill:hover {
  background: #faefd7;
  border-color: #d49a45;
}

.gh-sub-rank {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
  font-size: 10.2px;
  font-weight: 800;
  line-height: 1.15;
}
.gh-sub-title,
.gh-sub-career {
  color: #7c4d1a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gh-sub-fish {
  color: #0f766e;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  flex-shrink: 0;
}

.gh-xp-track {
  width: 100%;
  height: 5px;
  border-radius: 999px;
  background: #e6d8be;
  overflow: hidden;
  box-shadow: inset 0 1px 2px rgba(58, 36, 21, 0.16);
}
.gh-xp-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #27ae7a 0%, #52c683 55%, #eab308 100%);
  transition: width 0.3s ease;
}

/* Flush-Left Warm-Ivory Contextual Ribbons */
.gh-ribbon-row {
  pointer-events: none;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  max-width: min(310px, calc(100vw - 32px));
}

.gh-ribbon {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 25px;
  padding: 0 10px 0 8px;
  border-radius: 8px;
  background: rgba(255, 250, 239, 0.94);
  border: 1px solid #d9b578;
  border-left: 3.5px solid var(--rib, #d98a2b);
  color: #3a2415;
  font-family: var(--font-ui);
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  cursor: pointer;
  box-shadow:
    0 4px 12px rgba(42, 26, 12, 0.18),
    inset 0 1px 0 rgba(255, 255, 255, 0.85);
  transition: transform 0.14s ease, background 0.14s ease, border-color 0.14s ease;
}
.gh-ribbon:hover:not(.static) {
  transform: translateY(-1px);
  background: #fffdf7;
  border-color: #c99443;
}
.gh-ribbon.static {
  cursor: default;
}
.gh-ribbon.is-dur-low {
  background: linear-gradient(135deg, #fef3c7, #fde68a);
  border-color: #f59e0b;
  border-left-color: #ea580c;
  color: #7c2d12;
}
.gh-ribbon.is-dur-crit {
  background: linear-gradient(135deg, #ef4444, #b91c1c);
  border-color: #fecdd3;
  border-left-color: #fef08a;
  color: #ffffff;
  box-shadow: 0 4px 16px rgba(220, 38, 38, 0.55);
  animation: ghCritPulse 1.2s ease-in-out infinite;
}
@keyframes ghCritPulse {
  0%, 100% { filter: brightness(1); }
  50% { filter: brightness(1.14); }
}
.gh-quest-ribbon {
  max-width: min(256px, calc(100vw - 32px));
}
.gh-rib-ico {
  font-size: 11.5px;
  line-height: 1;
  flex-shrink: 0;
}
.gh-rib-txt {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* ---- TOP-RIGHT: ONE SINGLE PIXEL-ALIGNED 228PX ARCHITECTURAL COLUMN ---- */
.gh-right-col {
  position: absolute;
  top: calc(14px + env(safe-area-inset-top));
  right: 16px;
  z-index: 22;
  width: 228px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  pointer-events: none;
}
.gh-right-col.is-drawer-open {
  z-index: 45;
}
.gh-right-col .mm-card {
  width: 100%;
}

/* 1. Unified Warm-Ivory Wallet Bar (176px) */
.gh-wallet-card {
  pointer-events: auto;
  width: 100%;
  height: 36px;
  padding: 0 8px;
  box-sizing: border-box;
  border-radius: 12px;
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.96) 0%, rgba(248, 239, 220, 0.93) 100%);
  border: 1.5px solid #d4a664;
  box-shadow:
    0 6px 18px rgba(42, 26, 12, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.88);
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 4px;
}

.gh-w-cell {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4.5px;
  font-family: var(--font-ui);
  font-size: 12.2px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  min-width: 0;
}
.gh-w-cell.gold {
  color: #8c520a;
}
.gh-w-cell.gem {
  color: #0e6f9e;
}
.gh-w-cell .count-up {
  position: relative;
  display: inline-block;
  font-weight: 800;
}
.gh-w-div {
  width: 1px;
  height: 18px;
  background: #dfc79c;
  border-radius: 999px;
}

/* 3. Single Unified 4-Button Custom SVG Quick Dock (196px) */
.gh-dock-wrap {
  position: relative;
  width: 100%;
  pointer-events: none;
}

.gh-dock-tray {
  pointer-events: auto;
  width: 100%;
  padding: 4px;
  box-sizing: border-box;
  border-radius: 13px;
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.96) 0%, rgba(248, 239, 220, 0.93) 100%);
  border: 1.5px solid #d4a664;
  box-shadow:
    0 6px 18px rgba(42, 26, 12, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.88);
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 3px;
}

.gh-dock-btn {
  position: relative;
  height: 42px;
  min-width: 0;
  padding: 3px 1px 2px;
  border-radius: 9px;
  border: 1px solid #e7d5b2;
  background: #f5ebd7;
  color: #4a2e1b;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  cursor: pointer;
  transition: transform 0.14s ease, background 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}
.gh-dock-btn svg {
  width: 17px;
  height: 17px;
  flex-shrink: 0;
}
.gh-dock-lbl {
  font-family: var(--font-ui);
  font-size: 9.2px;
  font-weight: 800;
  line-height: 1;
  color: #4a2e1b;
  letter-spacing: -0.02em;
  white-space: nowrap;
}
.gh-dock-btn:hover {
  transform: translateY(-1px);
  background: #fffaf0;
  border-color: #d49a45;
  box-shadow: 0 3px 10px rgba(180, 118, 30, 0.20);
}
.gh-dock-btn:active {
  transform: translateY(0) scale(0.96);
}
.gh-dock-btn.is-live {
  background: linear-gradient(180deg, #fffbeb 0%, #fdecc8 100%);
  border-color: #df9e38;
}
.gh-dock-btn.on {
  background: linear-gradient(180deg, #f8d47b 0%, #de9733 100%);
  border-color: #b8731a;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65);
}

.gh-dot {
  position: absolute;
  top: -2.5px;
  right: -2.5px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: 1.5px solid #fffaf0;
  pointer-events: none;
}
.gh-dot.gold {
  background: #f59e0b;
  box-shadow: 0 0 6px rgba(245, 158, 11, 0.9);
  animation: ghDotPulse 1.6s ease-in-out infinite;
}
.gh-dot.emerald {
  background: #10b981;
  box-shadow: 0 0 6px rgba(16, 185, 129, 0.85);
}
.gh-dot.coral {
  background: #e11d48;
  box-shadow: 0 0 6px rgba(225, 29, 72, 0.7);
}
.gh-dock-badge {
  position: absolute;
  top: -5px;
  right: -5px;
  min-width: 15px;
  height: 15px;
  padding: 0 3.5px;
  border-radius: 999px;
  background: #e11d48;
  border: 1.5px solid #fffaf0;
  color: #ffffff;
  font-style: normal;
  font-size: 9px;
  font-weight: 900;
  line-height: 12px;
  text-align: center;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
  box-shadow: 0 2px 6px rgba(225, 29, 72, 0.55);
}
.gh-dock-badge.is-gold {
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #fffbeb;
  box-shadow: 0 2px 6px rgba(234, 88, 12, 0.55);
}
@keyframes ghDotPulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.22); opacity: 0.75; }
}

/* Slide-Left Warm-Ivory 2×5 More Drawer (anchored top-down so it never clips top viewport!) */
.gh-more-drawer {
  pointer-events: auto;
  position: fixed;
  top: calc(14px + env(safe-area-inset-top));
  right: calc(228px + 26px + env(safe-area-inset-right));
  bottom: auto;
  width: min(330px, calc(100vw - 270px - env(safe-area-inset-left) - env(safe-area-inset-right)));
  max-height: calc(100dvh - 28px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 8px;
  box-sizing: border-box;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.98) 0%, rgba(248, 240, 222, 0.96) 100%);
  border: 1.5px solid #d4a664;
  box-shadow:
    0 14px 36px rgba(42, 26, 12, 0.28),
    inset 0 1px 0 rgba(255, 255, 255, 0.92);
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  z-index: 44;
  animation: ghDrawerIn 0.15s cubic-bezier(0.22, 1, 0.36, 1);
}
.gh-more-sec-title {
  grid-column: 1 / -1;
  font-size: 10.2px;
  font-weight: 900;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: #8c520a;
  padding: 4px 4px 1px;
  border-bottom: 1px dashed rgba(180, 122, 46, 0.28);
}
.gh-more-sec-title:not(:first-child) {
  margin-top: 4px;
}
.gh-more-item.is-shop {
  background: linear-gradient(180deg, #fffaf0 0%, #f7e6c4 100%);
  border-color: #dab16f;
}
.gh-mi-count {
  font-style: normal;
  font-size: 10px;
  font-weight: 900;
  padding: 1px 6px;
  border-radius: 999px;
  background: #0284c7;
  color: #fff;
  font-variant-numeric: tabular-nums;
}
@keyframes ghDrawerIn {
  from { opacity: 0; transform: translateX(8px) scale(0.97); }
  to { opacity: 1; transform: translateX(0) scale(1); }
}

.gh-more-item {
  position: relative;
  display: flex;
  align-items: center;
  gap: 7px;
  height: 36px;
  padding: 0 9px;
  border-radius: 10px;
  border: 1px solid #e4cfa7;
  background: #f6eddb;
  color: #3a2415;
  font-family: var(--font-ui);
  font-size: 11.8px;
  font-weight: 800;
  cursor: pointer;
  text-align: left;
  min-width: 0;
  transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease;
}
.gh-more-item:hover {
  background: #fffdf7;
  border-color: #d49a45;
  transform: translateY(-1px);
  box-shadow: 0 4px 10px rgba(42, 26, 12, 0.12);
}
.gh-more-item.has-alert {
  border-color: #e09638;
  background: #fdf4df;
}
.gh-mi-ico {
  font-size: 15px;
  line-height: 1;
  flex-shrink: 0;
}
.gh-mi-lbl {
  flex: 1;
  min-width: 0;
  white-space: nowrap;
}
.gh-mi-key {
  font: inherit;
  font-size: 9px;
  font-weight: 800;
  color: #7a4c18;
  background: #f2e2c2;
  border: 1px solid #d9b273;
  border-radius: 5px;
  padding: 1px 4.5px;
  line-height: 1.3;
  flex-shrink: 0;
}
.gh-mi-badge {
  font-style: normal;
  font-size: 9.8px;
  font-weight: 900;
  min-width: 18px;
  height: 18px;
  padding: 0 4.5px;
  border-radius: 999px;
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #fffbeb;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.gh-mi-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #e11d48;
  box-shadow: 0 0 6px rgba(225, 29, 72, 0.55);
  flex-shrink: 0;
}

.hud-boat-pills {
  position: absolute;
  right: calc(16px + env(safe-area-inset-right));
  bottom: calc(74px + env(safe-area-inset-bottom));
  z-index: 27;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  pointer-events: none;
  transition: opacity 0.22s ease, transform 0.22s ease;
}
.hud-boat-pills .hud-sonar-pill {
  position: static;
  right: auto;
  bottom: auto;
  pointer-events: auto;
}
.hud-disembark-pill,
.hud-launch-pill,
.hud-shipyard-pill {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 12px 8px 10px;
  border-radius: 999px;
  border: 1.5px solid #d4a664;
  background: linear-gradient(135deg, #1882c2 0%, #0e68a0 100%);
  color: #fffdf7;
  font-family: var(--font-ui);
  font-size: 12.2px;
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  box-shadow: 0 8px 20px rgba(14, 104, 160, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.32);
  transition: transform 0.14s ease, filter 0.15s ease;
}
.hud-launch-pill {
  background: linear-gradient(135deg, #0d9488 0%, #0284c7 100%);
  border-color: #f6cf78;
  box-shadow: 0 8px 22px rgba(2, 132, 199, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.35);
}
.hud-shipyard-pill {
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.96) 0%, rgba(246, 236, 215, 0.94) 100%);
  border-color: #d4a664;
  color: #4a2e16;
  box-shadow: 0 6px 16px rgba(42, 26, 12, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.85);
}
.hud-disembark-pill:hover,
.hud-launch-pill:hover,
.hud-shipyard-pill:hover {
  transform: translateY(-2px);
  filter: brightness(1.06);
}
body.photo-mode-active .hud-boat-pills,
body.fishing-active .hud-boat-pills {
  opacity: 0 !important;
  pointer-events: none !important;
}

@media (max-width: 640px) {
  .hud-tl-stack {
    top: calc(8px + env(safe-area-inset-top));
    left: calc(8px + env(safe-area-inset-left));
    max-width: calc(100vw - 190px - env(safe-area-inset-left) - env(safe-area-inset-right));
    gap: 4px;
  }
  .gh-ribbon-row {
    max-width: 100%;
    gap: 3.5px;
  }
  .gh-ribbon {
    height: 21px;
    padding: 0 7px 0 6px;
    font-size: 9.8px;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .gh-quest-ribbon,
  .hud-event-radar,
  .hud-blessing-pill,
  .hud-party-pill {
    max-width: 100%;
  }
  .gh-avatar-ring {
    width: 38px;
    height: 38px;
  }
  .gh-avatar-mask {
    width: 32px;
    height: 32px;
  }
  .gh-lv-badge {
    font-size: 8.5px;
    padding: 1px 5px;
    bottom: -5px;
  }
  .gh-nameplate {
    min-height: 38px;
    height: auto;
    min-width: 0;
    width: clamp(98px, calc(100vw - 220px - env(safe-area-inset-left) - env(safe-area-inset-right)), 166px);
    max-width: calc(100vw - 220px - env(safe-area-inset-left) - env(safe-area-inset-right));
    padding: 3px 7px 3px 15px;
    margin-left: -11px;
    gap: 3px;
    overflow: hidden;
  }
  .gh-np-top {
    gap: 4px;
  }
  .gh-pname {
    font-size: 11.2px;
  }
  .gh-time-pill {
    font-size: 9px;
    padding: 1.5px 4.5px;
    gap: 2.5px;
  }
  .gh-sub-rank {
    font-size: 9px;
    gap: 3.5px;
  }
  .gh-sub-rank .htb-tb {
    min-width: 0;
    flex: 0 1 auto;
  }
  .gh-right-col {
    top: calc(8px + env(safe-area-inset-top));
    right: calc(8px + env(safe-area-inset-right));
    width: 174px;
    gap: 4px;
  }
  .gh-wallet-card {
    height: 30px;
    padding: 0 5px;
    border-radius: 10px;
  }
  .gh-w-cell {
    font-size: 10.4px;
    gap: 3px;
  }
  .gh-w-cell svg {
    width: 13px;
    height: 13px;
  }
  .gh-dock-tray {
    padding: 3px;
    gap: 2.5px;
    border-radius: 11px;
  }
  .gh-dock-btn {
    height: 38px;
    border-radius: 8px;
    padding: 2.5px 1px 2px;
    gap: 1.5px;
  }
  .gh-dock-btn svg {
    width: 15px;
    height: 15px;
  }
  .gh-dock-lbl {
    font-size: 8.2px;
    letter-spacing: -0.025em;
  }
  .gh-more-drawer {
    position: fixed;
    right: calc(8px + env(safe-area-inset-right));
    bottom: auto;
    top: calc(204px + env(safe-area-inset-top));
    width: min(304px, calc(100vw - 16px - env(safe-area-inset-left) - env(safe-area-inset-right)));
    max-height: calc(100dvh - 220px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    overflow-y: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }
  .gh-more-item {
    height: 38px;
    font-size: 11.5px;
  }
  .gh-mi-key,
  .hud-sonar-key {
    display: none;
  }
  .hud-boat-pills {
    right: calc(10px + env(safe-area-inset-right));
    bottom: calc(122px + env(safe-area-inset-bottom));
    flex-direction: row;
    align-items: center;
    gap: 6px;
  }
  .hud-boat-pills .hud-sonar-pill,
  .hud-disembark-pill,
  .hud-launch-pill,
  .hud-shipyard-pill {
    padding: 7px 11px;
    font-size: 11.5px;
  }
  body.chat-open .hud-boat-pills {
    opacity: 0 !important;
    pointer-events: none !important;
  }
}

@media (max-width: 480px) {
  .gh-ribbon-row {
    gap: 3px;
    max-height: 44px;
    overflow: hidden;
  }
  .gh-ribbon {
    height: 20px;
    padding: 0 6px 0 5px;
    font-size: 9.4px;
  }
}

@media (max-width: 400px) {
  .gh-right-col {
    width: 162px;
  }
  .gh-dock-lbl {
    font-size: 7.7px;
  }
  .hud-tl-stack {
    max-width: calc(100vw - 178px - env(safe-area-inset-left) - env(safe-area-inset-right));
  }
  .gh-nameplate {
    width: calc(100vw - 208px - env(safe-area-inset-left) - env(safe-area-inset-right));
    max-width: calc(100vw - 208px - env(safe-area-inset-left) - env(safe-area-inset-right));
  }
}

@media (max-width: 359px) {
  .gh-right-col {
    width: 148px;
  }
  .gh-dock-lbl {
    font-size: 7.2px;
  }
  .hud-tl-stack {
    max-width: calc(100vw - 164px - env(safe-area-inset-left) - env(safe-area-inset-right));
  }
  .gh-nameplate {
    width: calc(100vw - 194px - env(safe-area-inset-left) - env(safe-area-inset-right));
    max-width: calc(100vw - 194px - env(safe-area-inset-left) - env(safe-area-inset-right));
  }
}

@media (max-height: 500px) {
  .hud-tl-stack {
    top: calc(6px + env(safe-area-inset-top));
    left: calc(10px + env(safe-area-inset-left));
    max-width: calc(100vw - 206px - env(safe-area-inset-left) - env(safe-area-inset-right));
    gap: 3.5px;
  }
  .gh-avatar-ring {
    width: 36px;
    height: 36px;
  }
  .gh-avatar-mask {
    width: 30px;
    height: 30px;
  }
  .gh-nameplate {
    min-height: 36px;
    height: auto;
    min-width: 136px;
    max-width: 204px;
    padding: 3px 9px 3px 16px;
    margin-left: -10px;
    gap: 2.5px;
    overflow: hidden;
  }
  .gh-pname { font-size: 11.5px; }
  .gh-time-pill { font-size: 9.5px; padding: 1px 5px; }
  .gh-sub-rank { font-size: 9px; gap: 4px; }
  .gh-ribbon {
    height: 20px;
    font-size: 9.6px;
    padding: 0 7px 0 6px;
  }
  .gh-right-col {
    top: calc(6px + env(safe-area-inset-top));
    right: calc(10px + env(safe-area-inset-right));
    width: 184px;
    gap: 4px;
  }
  .gh-wallet-card {
    height: 28px;
    padding: 0 5px;
  }
  .gh-w-cell { font-size: 10.4px; gap: 3px; }
  .gh-dock-tray { padding: 2.5px; gap: 2px; border-radius: 10px; }
  .gh-dock-btn { height: 34px; flex-direction: column; padding: 2px 1px; gap: 1px; border-radius: 7px; }
  .gh-dock-btn svg { width: 13.5px; height: 13.5px; }
  .gh-dock-lbl { display: block; font-size: 7.6px; letter-spacing: -0.025em; }
  .gh-more-drawer {
    position: fixed;
    top: calc(6px + env(safe-area-inset-top));
    right: calc(184px + 18px + env(safe-area-inset-right));
    bottom: auto;
    width: min(308px, calc(100vw - 216px - env(safe-area-inset-left) - env(safe-area-inset-right)));
    max-height: calc(100dvh - 14px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
    overflow-y: auto;
    overscroll-behavior: contain;
  }
  .hud-boat-pills {
    right: calc(12px + env(safe-area-inset-right));
    bottom: calc(64px + env(safe-area-inset-bottom));
    flex-direction: row;
    gap: 5px;
  }
  .hud-boat-pills .hud-sonar-pill,
  .hud-disembark-pill {
    padding: 6px 10px;
    font-size: 11px;
  }
}

@media (pointer: coarse) {
  .gh-mi-key,
  .hud-sonar-key {
    display: none;
  }
  .hud-boat-pills {
    right: calc(10px + env(safe-area-inset-right));
    bottom: calc(122px + env(safe-area-inset-bottom));
    flex-direction: row;
    align-items: center;
    gap: 6px;
  }
}
@media (pointer: coarse) and (max-height: 500px) {
  .hud-boat-pills {
    right: calc(12px + env(safe-area-inset-right));
    bottom: calc(64px + env(safe-area-inset-bottom));
    flex-direction: row;
  }
}
`;
