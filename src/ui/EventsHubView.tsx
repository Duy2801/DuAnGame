import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BaitVisual, RodVisual } from '../art/fishingVisuals';
import {
  formatDailyEventClock,
  getDailyEventRemainingMs,
  getTodayDailyEvent,
} from '../game/config/dailyEvents';
import {
  TIMED_MAPS_CONFIG,
  TIMED_MAP_IDS,
  formatEventCountdown,
  formatLongCountdown,
  getActiveLakeEvent,
  getDailyEventTimeline,
  getGoldenTideStatus,
  getHourlyDerby,
  getTimedMapStatus,
  getUpcomingLakeEvents,
} from '../game/config/events';
import { FISHING_ZONES } from '../game/config/fishingZones';
import {
  EVENT_PASS_TIERS,
  EVENT_TOKEN_SHOP,
  SEA_BOSS_ROSTER,
  getActiveSeaBossSchedule,
  getBossTotalRodDropPct,
  getDriftingSalvageWave,
  type BossBonusDropEntry,
} from '../game/config/phase7Events';
import { COSMETIC_BY_ID, RARITY_COLOR, ROD_BY_ID } from '../game/config/shops';
import { countUnclaimedDailyEventRewards, ensureDailyEventState } from '../game/logic/dailyEvents';
import { countReadyCollectionEvents } from '../game/logic/fishCollectionEvents';
import { claimDerbyMilestone, ensureDerbyState } from '../game/logic/life';
import {
  buyEventShopItem,
  claimAllReadyEventPassTiers,
  claimEventPassTier,
  claimSeaBossDefeatReward,
  claimSeaBossMilestone,
  ensureEventPassState,
  ensureSeaBossState,
  getActiveGoldenSpotBuff,
} from '../game/logic/phase7Events';
import {
  buyTimedMapPass,
  canClaimFreeDailyWarpPass,
  claimFreeDailyWarpPass,
} from '../game/logic/shop';
import type { FishingMapId, TimedMapId } from '../game/types';
import { fmt } from '../game/utils';
import { syncActiveCharacterToDb } from '../services/characterApi';
import { pushAllDebounced } from '../services/online';
import { useGame } from '../store';
import { bus, worldInfo } from '../world/bus';
import { sfx } from '../world/sfx';
import { DailyEventStageView, getDailyEventBannerArt } from './DailyEventsView';
import { FishCollectionTradeTab } from './FishCollectionTradeTab';
import { CosmeticThumb } from './WardrobeView';

export type EventsHubTab = 'overview' | 'collection' | 'calendar' | 'wheel' | 'flip' | 'boss' | 'salvage' | 'pass';

const EVENT_ART = {
  frenzy: './assets/events/banner_frenzy.jpg',
  derby: './assets/events/banner_derby.jpg',
  vault: './assets/events/banner_vault.jpg',
  quests: './assets/events/banner_quests.jpg',
  fortunePalace: './assets/events/stage_fortune_palace.jpg',
  pearlPalace: './assets/events/stage_pearl_palace.jpg',
  hallOfFame: './assets/events/stage_hall_of_fame.jpg',
  seaBoss: './assets/events/banner_sea_boss.jpg',
  sunsetMirage: './assets/events/banner_sunset_mirage.jpg',
  starfallAbyss: './assets/events/banner_starfall_abyss.jpg',
} as const;

const TIMED_MAP_ART: Record<TimedMapId, string> = {
  sunset_mirage: EVENT_ART.sunsetMirage,
  starfall_abyss: EVENT_ART.starfallAbyss,
};

const MOTE_SEEDS = [
  { left: '12%', delay: '0s', dur: '7.5s', size: 4 },
  { left: '28%', delay: '-2.2s', dur: '9.2s', size: 3 },
  { left: '46%', delay: '-4.8s', dur: '6.8s', size: 5 },
  { left: '63%', delay: '-1.4s', dur: '8.4s', size: 3.5 },
  { left: '78%', delay: '-3.6s', dur: '7.1s', size: 4.5 },
  { left: '90%', delay: '-5.5s', dur: '8.9s', size: 3 },
];

function EventMotes({ tone = 'gold' }: { tone?: 'gold' | 'cyan' | 'boss' }) {
  return (
    <div className={`ev7-motes is-${tone}`} aria-hidden="true">
      {MOTE_SEEDS.map((m, i) => (
        <span
          key={i}
          style={
            {
              left: m.left,
              width: m.size,
              height: m.size,
              animationDelay: m.delay,
              animationDuration: m.dur,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

function persistAndSync() {
  useGame.getState().saveNow();
  pushAllDebounced();
  void syncActiveCharacterToDb(useGame.getState().game);
}

function formatSecClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function EventsHubView({
  initialTab,
  onClose,
}: {
  initialTab?: EventsHubTab;
  onClose?: () => void;
} = {}) {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const normalizeHubTab = (t?: EventsHubTab): EventsHubTab =>
    !t || t === 'calendar' || t === 'wheel' || t === 'flip' ? 'overview' : t;

  const [tab, setTab] = useState<EventsHubTab>(() => normalizeHubTab(initialTab));
  const [liveNow, setLiveNow] = useState(() => Date.now());
  const [lastBossDrops, setLastBossDrops] = useState<{ title: string; drops: BossBonusDropEntry[] } | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialTab) setTab(normalizeHubTab(initialTab));
  }, [initialTab]);

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = 0;
    }
  }, [tab]);

  useEffect(() => {
    const id = window.setInterval(() => setLiveNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const currentNow = Math.max(now, liveNow);
  const todayDailyEv = useMemo(() => getTodayDailyEvent(currentNow), [currentNow]);
  const dailyRemMs = useMemo(() => getDailyEventRemainingMs(currentNow), [currentNow]);
  const bossSched = useMemo(() => getActiveSeaBossSchedule(currentNow), [currentNow]);
  const salvageWave = useMemo(() => getDriftingSalvageWave(currentNow), [currentNow]);
  const hourlyDerby = useMemo(() => getHourlyDerby(currentNow), [currentNow]);
  const frenzy = useMemo(() => getActiveLakeEvent(currentNow), [currentNow]);
  const upcomingFrenzies = useMemo(() => getUpcomingLakeEvents(currentNow, 3), [currentNow]);
  const dailyTimeline = useMemo(() => getDailyEventTimeline(currentNow), [currentNow]);
  const tide = useMemo(() => getGoldenTideStatus(currentNow), [currentNow]);
  const goldenSpot = useMemo(() => getActiveGoldenSpotBuff(g, undefined, undefined, currentNow), [g, currentNow]);

  // Lazy-init trạng thái Boss, Event Pass, Derby & Sự Kiện 1 Ngày (dùng currentNow ổn định để tránh vòng lặp #185)
  const hasEventPass = Boolean(g.eventPass);
  const dailyEvNeedInit = !g.dailyEvent || g.dailyEvent.eventId !== todayDailyEv.id;
  useEffect(() => {
    const needBoss = !g.seaBoss || g.seaBoss.cycleId !== bossSched.cycleId;
    const needEp = !hasEventPass;
    const needDerby = g.derby?.hourKey !== hourlyDerby.hourKey;
    if (needBoss || needEp || needDerby || dailyEvNeedInit) {
      apply((st) => {
        ensureSeaBossState(st, currentNow);
        ensureEventPassState(st, currentNow);
        ensureDerbyState(st, currentNow);
        ensureDailyEventState(st, currentNow);
      });
    }
  }, [g.seaBoss?.cycleId, bossSched.cycleId, hasEventPass, g.derby?.hourKey, hourlyDerby.hourKey, dailyEvNeedInit, currentNow, apply]);

  const boss = bossSched.boss;
  const bossState =
    g.seaBoss && g.seaBoss.cycleId === bossSched.cycleId
      ? g.seaBoss
      : {
          cycleId: bossSched.cycleId,
          bossId: boss.id,
          hp: boss.maxHp,
          maxHp: boss.maxHp,
          myDamage: 0,
          hits: 0,
          claimedMilestones: [] as number[],
          defeated: false,
          defeatClaimed: false,
        };
  const bossHpPct = Math.max(0, Math.min(100, (bossState.hp / Math.max(1, bossState.maxHp)) * 100));

  const bossUnclaimedCount = useMemo(() => {
    let n = 0;
    for (const m of boss.milestones) {
      if (bossState.myDamage >= Math.round(bossState.maxHp * m.pct) && !bossState.claimedMilestones.includes(m.index)) n++;
    }
    if (bossState.defeated && !bossState.defeatClaimed) n++;
    return n;
  }, [boss.milestones, bossState]);

  const ep = g.eventPass ?? { seasonKey: '', points: 0, tokens: 0, claimedTiers: [], shopBought: {} };
  const passMaxPts = EVENT_PASS_TIERS[EVENT_PASS_TIERS.length - 1]?.pointsReq ?? 3200;
  const passPct = Math.min(100, Math.round((ep.points / Math.max(1, passMaxPts)) * 100));
  const passUnclaimedCount = useMemo(
    () => EVENT_PASS_TIERS.filter((t) => ep.points >= t.pointsReq && !ep.claimedTiers.includes(t.tier)).length,
    [ep.points, ep.claimedTiers],
  );
  const grandPrizeTier = EVENT_PASS_TIERS[EVENT_PASS_TIERS.length - 1];
  const bossTotalRodPct = useMemo(() => getBossTotalRodDropPct(boss.lootTable), [boss.lootTable]);
  const bossFeaturedRods = useMemo(() => {
    return boss.lootTable.rodDrops
      .slice()
      .reverse()
      .map((tier) => ({
        rarity: tier.rarity,
        chancePct: Math.round(tier.chance * 10000) / 100,
        rod: ROD_BY_ID[tier.rodIds[0]],
        poolCount: tier.rodIds.length,
      }))
      .filter((x): x is { rarity: typeof x.rarity; chancePct: number; rod: NonNullable<typeof x.rod>; poolCount: number } => Boolean(x.rod));
  }, [boss.lootTable]);

  const derbyState =
    g.derby?.hourKey === hourlyDerby.hourKey ? g.derby : { hourKey: hourlyDerby.hourKey, progress: 0, claimed: [] as number[] };
  const derbyMaxTarget = hourlyDerby.tiers[2]?.target ?? 10;
  const derbyPct = Math.min(100, Math.round((derbyState.progress / Math.max(1, derbyMaxTarget)) * 100));
  const derbyUnclaimed = hourlyDerby.tiers.filter(
    (t) => derbyState.progress >= t.target && !derbyState.claimed.includes(t.tier),
  ).length;
  const derbyProgressLabel =
    hourlyDerby.kind === 'total_kg' ? derbyState.progress.toFixed(1) : String(Math.floor(derbyState.progress));

  const timedStatuses = useMemo(
    () =>
      TIMED_MAP_IDS.map((mid) => ({
        id: mid,
        cfg: TIMED_MAPS_CONFIG[mid],
        st: getTimedMapStatus(mid, currentNow, g.mapPasses),
      })),
    [currentNow, g.mapPasses],
  );
  const anyTimedOpen = timedStatuses.some((x) => x.st.open);
  const todayDailyArt = getDailyEventBannerArt(todayDailyEv.id);

  const dailyBadgeCount = countUnclaimedDailyEventRewards(g, currentNow);
  const collectionReadyCount = useMemo(() => countReadyCollectionEvents(g, currentNow), [g, currentNow]);
  const dailyFreeLeft =
    g.dailyEvent?.eventId === todayDailyEv.id ? g.dailyEvent.freePlaysLeft : todayDailyEv.starterFreePlays;

  const freeDailyWarpReady = canClaimFreeDailyWarpPass(g, currentNow);
  const curMap = ((worldInfo.map || g.player?.map || 'lake') as FishingMapId);
  const curZoneId = FISHING_ZONES.find((z) => z.mapId === curMap)?.id ?? 1;

  // ---------- ACTIONS ----------

  const switchTab = (next: EventsHubTab) => {
    sfx.click();
    setTab(next);
  };

  const teleportTo = (map: FishingMapId, zoneId: number, label?: string) => {
    sfx.open();
    bus.emit('world_event_teleport', { map, zoneId, label });
    onClose?.();
  };

  const openPanelShortcut = (panelId: 'bosshunt' | 'dredge' | 'fishbag' | 'quests') => {
    sfx.open();
    bus.emit('panel', panelId);
  };

  const handleClaimBossMilestone = (idx: number) => {
    const res = apply((st) => claimSeaBossMilestone(st, idx, Date.now()));
    if (!res) return;
    if (res.ok) {
      const hasRod = Boolean(res.bonusDrops?.some((d) => d.kind === 'rod'));
      if (hasRod) sfx.rarityCatch('legendary', true);
      else sfx.coin();
      if (res.bonusDrops && res.bonusDrops.length > 0) {
        setLastBossDrops({ title: `Rương Mốc ${idx + 1} · ${boss.name}`, drops: res.bonusDrops });
      }
      persistAndSync();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  const handleClaimBossDefeat = () => {
    const res = apply((st) => claimSeaBossDefeatReward(st, Date.now()));
    if (!res) return;
    if (res.ok) {
      const hasRod = Boolean(res.bonusDrops?.some((d) => d.kind === 'rod'));
      if (hasRod) sfx.rarityCatch('mythic', true);
      else sfx.levelUp();
      if (res.bonusDrops && res.bonusDrops.length > 0) {
        setLastBossDrops({ title: `👑 Rương Lớn Hạ Gục ${boss.name}`, drops: res.bonusDrops });
      }
      persistAndSync();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  const handleClaimPassTier = (tierIdx: number) => {
    const res = apply((st) => claimEventPassTier(st, tierIdx, Date.now()));
    if (!res) return;
    if (res.ok) {
      sfx.levelUp();
      persistAndSync();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  const handleClaimAllPassTiers = () => {
    const res = apply((st) => claimAllReadyEventPassTiers(st, Date.now()));
    if (!res) return;
    if (res.ok) {
      sfx.levelUp();
      persistAndSync();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  const handleBuyShopItem = (itemId: string) => {
    const res = apply((st) => buyEventShopItem(st, itemId, Date.now()));
    if (!res) return;
    if (res.ok) {
      sfx.buy();
      persistAndSync();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  const handleClaimDerby = (tierIdx: number) => {
    const res = apply((st) => claimDerbyMilestone(st, tierIdx, Date.now()));
    if (!res) return;
    if (res.ok) {
      sfx.coin();
      persistAndSync();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  const handleBuyWarp = (mapId: TimedMapId, currency: 'gold' | 'shells') => {
    const res = apply((st) => buyTimedMapPass(st, mapId, currency, Date.now()));
    if (!res) return;
    if (res.ok) {
      sfx.buy();
      persistAndSync();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  const handleFreeWarp = (mapId: TimedMapId) => {
    const res = apply((st) => claimFreeDailyWarpPass(st, mapId, Date.now()));
    if (!res) return;
    if (res.ok) {
      sfx.levelUp();
      persistAndSync();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  return (
    <div className="ev7-root" data-tab={tab}>
      <style>{EVENTS_HUB_CSS}</style>

      {/* ==================== CỘT TRÁI: DANH SÁCH SỰ KIỆN KIỂU LIÊN QUÂN MOBILE ==================== */}
      <aside className="ev7-sidebar" aria-label="Danh sách sự kiện đang mở">
        <div className="ev7-sb-aov-hd">
          <span className="ev7-sb-aov-dot" aria-hidden="true" />
          <b>SỰ KIỆN ĐANG MỞ</b>
          <em>{todayDailyEv.weekdayShort}</em>
        </div>

        <nav className="ev7-nav-scroll" role="tablist" aria-label="Danh mục Sự Kiện">
          {/* 1. SỰ KIỆN DUY NHẤT HÔM NAY */}
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'overview'}
            className={`ev7-nav-item is-aov-card ${tab === 'overview' ? 'is-active' : ''}`}
            style={{ ['--tab-art' as string]: `url('${todayDailyArt}')`, ['--tab-ac' as string]: todayDailyEv.accent } as CSSProperties}
            onClick={() => switchTab('overview')}
          >
            <span className="ev7-aov-bg" aria-hidden="true" />
            <span className="ev7-aov-scrim" aria-hidden="true" />
            <span className="ev7-ni-ico" aria-hidden="true">{todayDailyEv.emoji}</span>
            <span className="ev7-ni-copy">
              <b className="ev7-ni-txt">{todayDailyEv.shortTitle}</b>
              <small className="ev7-ni-sub">Hôm nay · {formatDailyEventClock(dailyRemMs)}</small>
            </span>
            {dailyBadgeCount > 0 ? (
              <em className="ev7-badge is-alert">{dailyBadgeCount}</em>
            ) : dailyFreeLeft > 0 ? (
              <em className="ev7-badge is-live">FREE</em>
            ) : (
              <em className="ev7-badge is-hot">HOT</em>
            )}
          </button>

          {/* 1b. ĐỔI BỘ CÁ & TRAO ĐỔI CÁ (≥ 2 CON) */}
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'collection'}
            className={`ev7-nav-item is-aov-card ${tab === 'collection' ? 'is-active' : ''}`}
            style={{ ['--tab-art' as string]: `url('${EVENT_ART.frenzy}')`, ['--tab-ac' as string]: '#34d399' } as CSSProperties}
            onClick={() => switchTab('collection')}
          >
            <span className="ev7-aov-bg" aria-hidden="true" />
            <span className="ev7-aov-scrim" aria-hidden="true" />
            <span className="ev7-ni-ico" aria-hidden="true">🐟</span>
            <span className="ev7-ni-copy">
              <b className="ev7-ni-txt">Đổi Bộ Cá</b>
              <small className="ev7-ni-sub">Bộ 10 loài · Đổi cá ≥ 2 con</small>
            </span>
            {collectionReadyCount > 0 ? (
              <em className="ev7-badge is-alert">{collectionReadyCount}</em>
            ) : (
              <em className="ev7-badge is-live">MỚI</em>
            )}
          </button>

          {/* 2. SĂN THỦY QUÁI */}
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'boss'}
            className={`ev7-nav-item is-aov-card ${tab === 'boss' ? 'is-active' : ''}`}
            style={{ ['--tab-art' as string]: `url('${EVENT_ART.seaBoss}')`, ['--tab-ac' as string]: boss.color } as CSSProperties}
            onClick={() => switchTab('boss')}
          >
            <span className="ev7-aov-bg" aria-hidden="true" />
            <span className="ev7-aov-scrim" aria-hidden="true" />
            <span className="ev7-ni-ico" aria-hidden="true">🐉</span>
            <span className="ev7-ni-copy">
              <b className="ev7-ni-txt">Săn Thủy Quái</b>
              <small className="ev7-ni-sub">
                {bossState.defeated ? 'Đã hạ gục' : `${boss.name} · ${Math.round(bossHpPct)}%`}
              </small>
            </span>
            {bossUnclaimedCount > 0 ? (
              <em className="ev7-badge is-alert">{bossUnclaimedCount}</em>
            ) : !bossState.defeated ? (
              <em className="ev7-badge is-live">LIVE</em>
            ) : null}
          </button>

          {/* 3. MAP GIỜ VÀNG & GIẢI ĐUA */}
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'salvage'}
            className={`ev7-nav-item is-aov-card ${tab === 'salvage' ? 'is-active' : ''}`}
            style={{ ['--tab-art' as string]: `url('${EVENT_ART.sunsetMirage}')`, ['--tab-ac' as string]: '#38bdf8' } as CSSProperties}
            onClick={() => switchTab('salvage')}
          >
            <span className="ev7-aov-bg" aria-hidden="true" />
            <span className="ev7-aov-scrim" aria-hidden="true" />
            <span className="ev7-ni-ico" aria-hidden="true">🗺️</span>
            <span className="ev7-ni-copy">
              <b className="ev7-ni-txt">Map Giờ Vàng</b>
              <small className="ev7-ni-sub">
                {anyTimedOpen ? 'Bản đồ đang mở!' : hourlyDerby.title}
              </small>
            </span>
            {derbyUnclaimed > 0 ? (
              <em className="ev7-badge is-alert">{derbyUnclaimed}</em>
            ) : anyTimedOpen ? (
              <em className="ev7-badge is-live">MỞ</em>
            ) : salvageWave.surgeActive ? (
              <em className="ev7-badge is-surge">×2</em>
            ) : null}
          </button>

          {/* 4. VÉ SỰ KIỆN & SHOP XU */}
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pass'}
            className={`ev7-nav-item is-aov-card ${tab === 'pass' ? 'is-active' : ''}`}
            style={{ ['--tab-art' as string]: `url('${EVENT_ART.vault}')`, ['--tab-ac' as string]: '#facc15' } as CSSProperties}
            onClick={() => switchTab('pass')}
          >
            <span className="ev7-aov-bg" aria-hidden="true" />
            <span className="ev7-aov-scrim" aria-hidden="true" />
            <span className="ev7-ni-ico" aria-hidden="true">🎁</span>
            <span className="ev7-ni-copy">
              <b className="ev7-ni-txt">Vé &amp; Shop Xu</b>
              <small className="ev7-ni-sub">Tiến độ {passPct}% · {fmt(ep.tokens)} Xu</small>
            </span>
            {passUnclaimedCount > 0 && <em className="ev7-badge is-alert">{passUnclaimedCount}</em>}
          </button>
        </nav>

        {/* Đáy cột trái: Ví Sự Kiện gọn 2×2 + 1 nút Sổ Nhiệm Vụ */}
        <div className="ev7-sb-foot">
          <div className="ev7-sb-wallet" aria-label="Ví tài nguyên sự kiện">
            <div className="ev7-wcell" title="Xu Sự Kiện dùng chơi sự kiện & đổi Shop Xu">
              <span className="ev7-wlbl"><span className="ev7-wico">🎫</span><span className="ev7-wtxt"> Xu</span></span>
              <b>{fmt(ep.tokens)}</b>
            </div>
            <div className="ev7-wcell" title="Điểm mở 10 mốc quà Vé Sự Kiện">
              <span className="ev7-wlbl"><span className="ev7-wico">⭐</span><span className="ev7-wtxt"> Điểm</span></span>
              <b>{fmt(ep.points)}</b>
            </div>
            <div className="ev7-wcell" title="Vảy Thủy Quái rèn Cần Cổ Đại">
              <span className="ev7-wlbl"><span className="ev7-wico">🐉</span><span className="ev7-wtxt"> Vảy</span></span>
              <b>{fmt(g.bossScales ?? 0)}</b>
            </div>
            <div className="ev7-wcell" title="Cổ Vật Phù Phép cường hóa & phù phép cần câu">
              <span className="ev7-wlbl"><span className="ev7-wico">🔮</span><span className="ev7-wtxt"> Cổ Vật</span></span>
              <b>{fmt(g.enchantRelics ?? 0)}</b>
            </div>
          </div>

          <button
            type="button"
            className="ev7-sb-quest-btn"
            onClick={() => openPanelShortcut('quests')}
          >
            <span>📜</span>
            <span>Sổ Nhiệm Vụ</span>
          </button>
        </div>
      </aside>

      {/* ==================== CỘT PHẢI: SÂN KHẤU TRỰC QUAN CUỘN ĐỘC LẬP ==================== */}
      <main className="ev7-stage" ref={scrollAreaRef}>
        {/* ===================================================================== */}
        {/* TAB 1: 🔥 SỰ KIỆN DUY NHẤT HÔM NAY (KIỂU LIÊN QUÂN MOBILE)           */}
        {/* ===================================================================== */}
        {tab === 'overview' && (
          <div className="ev7-pane is-overview">
            <DailyEventStageView />
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 2: 🐟 SỰ KIỆN ĐỔI BỘ CÁ (10 LOÀI) & TRAO ĐỔI CÁ (≥ 2 CON)         */}
        {/* ===================================================================== */}
        {tab === 'collection' && (
          <div className="ev7-pane">
            <FishCollectionTradeTab initialMode="events" onClose={onClose} />
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 4: 🐉 SĂN THỦY QUÁI (CINEMA BOSS BANNER + THANH BƯỚC TINH GỌN)    */}
        {/* ===================================================================== */}
        {tab === 'boss' && (
          <div className="ev7-pane">
            <div
              className={`ev7-boss-hero ${bossState.defeated ? 'is-defeated' : ''}`}
              style={{ '--bc': boss.color, '--ba': boss.accent } as CSSProperties}
            >
              <div
                className="ev7-art-bg is-kenburns is-right"
                style={{ backgroundImage: `url('${EVENT_ART.seaBoss}')` }}
                aria-hidden="true"
              />
              <div className="ev7-art-scrim is-boss" aria-hidden="true" />
              <EventMotes tone="boss" />
              <div className="ev7-hero-beam" />
              <div className="ev7-boss-hero-grid">
                <div className="ev7-boss-orb" aria-hidden="true">
                  <i className="ev7-orb-ring" />
                  <span>{boss.emoji}</span>
                </div>

                <div className="ev7-boss-main">
                  <div className="ev7-pill-row">
                    <span className={`ev7-live-tag ${bossState.defeated ? 'is-done' : ''}`}>
                      <i className="ev7-led" />
                      {bossState.defeated
                        ? `ĐÃ HẠ GỤC · Đổi Boss sau ${formatEventCountdown(bossSched.remainingMs)}`
                        : `ĐANG XUẤT HIỆN · Còn ${formatEventCountdown(bossSched.remainingMs)}`}
                    </span>
                    <span className="ev7-clock-tag">✨ {boss.elementName}</span>
                  </div>

                  <h2 className="ev7-boss-title">{boss.name}</h2>
                  <p className="ev7-boss-sub">
                    📍 Hồ: <b>{boss.zoneName}</b> ({boss.mapName}) · 💡 Mồi khắc hệ: <b>{boss.weakBaitLabel}</b> (+35% ST)
                  </p>

                  <div className="ev7-hp-block">
                    <div className="ev7-hp-head">
                      <span>Máu còn lại của Boss</span>
                      <b>
                        {fmt(bossState.hp)} / {fmt(bossState.maxHp)} ({Math.round(bossHpPct)}%)
                      </b>
                    </div>
                    <div className="ev7-hp-track">
                      <div className="ev7-hp-fill is-shimmer" style={{ width: `${bossHpPct}%` }} />
                      <i className="ev7-hp-tick" style={{ left: '20%' }} />
                      <i className="ev7-hp-tick" style={{ left: '50%' }} />
                      <i className="ev7-hp-tick" style={{ left: '85%' }} />
                    </div>
                    <div className="ev7-hp-foot">
                      <span>
                        ⚔️ Bạn đã đánh: <b>{fmt(bossState.myDamage)} sát thương</b> ({bossState.hits} lần câu)
                      </span>
                      <span>
                        Tiếp theo: <b>{bossSched.nextBoss.emoji} {bossSched.nextBoss.name}</b>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="ev7-boss-cta-col">
                  <button
                    type="button"
                    className="ev7-btn-gold is-lg is-full is-sheen"
                    onClick={() => teleportTo(boss.mapId, boss.zoneId, boss.zoneName)}
                  >
                    🚀 Tới Hồ Câu Boss
                  </button>
                </div>
              </div>
            </div>

            {/* Thanh hướng dẫn 1 dòng liền mạch — gọn nhẹ, không chia 3 khung cồng kềnh */}
            <div className="ev7-flow-strip" aria-label="Cách chơi Săn Thủy Quái">
              <div className="ev7-flow-step">
                <b>①</b>
                <span>Bấm <em>Tới Hồ Câu Boss</em></span>
              </div>
              <span className="ev7-flow-sep" aria-hidden="true">›</span>
              <div className="ev7-flow-step">
                <b>②</b>
                <span>Thả câu bình thường tự trừ máu Boss</span>
              </div>
              <span className="ev7-flow-sep" aria-hidden="true">›</span>
              <div className="ev7-flow-step">
                <b>③</b>
                <span>Đạt mốc mở Rương · Săn <em>Cần Hiếm &amp; Vật Phẩm Quý</em></span>
              </div>
            </div>

            {/* BANNER ĂN MỪNG KHO BÁU RƠI TỪ RƯƠNG BOSS (NẾU VỪA NHẬN) */}
            {lastBossDrops && lastBossDrops.drops.length > 0 && (
              <div className="ev7-boss-drop-banner" role="status">
                <div className="ev7-bdb-head">
                  <span>🌟 KHO BÁU RƠI THÊM · {lastBossDrops.title}</span>
                  <button type="button" onClick={() => setLastBossDrops(null)} aria-label="Đóng">✕</button>
                </div>
                <div className="ev7-bdb-list">
                  {lastBossDrops.drops.map((d, i) => {
                    const rc = RARITY_COLOR[d.rarity] ?? '#38bdf8';
                    return (
                      <div
                        key={`${d.id}-${i}`}
                        className={`ev7-bdb-chip ${d.kind === 'rod' ? 'is-rod' : ''}`}
                        style={{ '--rc': rc } as CSSProperties}
                      >
                        {d.kind === 'rod' ? (
                          <RodVisual rodId={d.id} rarity={d.rarity} width={66} height={24} animated />
                        ) : (
                          <span className="ev7-bdb-ico">{d.emoji}</span>
                        )}
                        <div className="ev7-bdb-copy">
                          <span className="ev7-bdb-rar" style={{ color: rc }}>[{d.rarity}]</span>
                          <b>
                            {d.kind === 'rod' || d.kind === 'cosmetic' ? d.name : `×${d.qty} ${d.name}`}
                          </b>
                          {d.kind === 'rod' && (
                            <small>{d.isNew ? '✨ Mở khóa vĩnh viễn!' : d.convertedText}</small>
                          )}
                          {d.kind === 'cosmetic' && (
                            <small>{d.isNew ? '✨ Trang bị mới!' : d.convertedText}</small>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="ev7-sec-head">
              <h3>🎁 Quà Theo Mức Sát Thương</h3>
              <span>Đạt mốc mở Rương 2/3 &amp; Rương Lớn có tỉ lệ rơi Cần Hiếm &amp; Vật Phẩm</span>
            </div>

            <div className="ev7-chests-grid">
              {boss.milestones.map((m, i) => {
                const req = Math.round(bossState.maxHp * m.pct);
                const reached = bossState.myDamage >= req;
                const claimed = bossState.claimedMilestones.includes(m.index);
                const pctDone = Math.min(100, Math.round((bossState.myDamage / Math.max(1, req)) * 100));
                return (
                  <button
                    key={m.index}
                    type="button"
                    disabled={!reached || claimed}
                    className={`ev7-chest-card ${claimed ? 'is-claimed' : reached ? 'is-ready' : ''}`}
                    onClick={() => handleClaimBossMilestone(m.index)}
                  >
                    <div className="ev7-cc-top">
                      <span className="ev7-cc-lbl">Rương {i + 1}</span>
                      <span className="ev7-cc-req">Đạt {fmt(req)} sát thương</span>
                    </div>
                    <div className="ev7-cc-art">
                      <BaitVisual baitId={m.baitId} size={34} />
                    </div>
                    <div className="ev7-cc-loot">
                      <b>+{fmt(m.gold)}🪙 Vàng</b>
                      <span>+{m.tokens}🎫 Xu · ×{m.baitQty} mồi</span>
                    </div>
                    <div className="ev7-cc-prog">
                      <div style={{ width: `${pctDone}%` }} />
                    </div>
                    <span className={`ev7-cc-status ${claimed ? 'done' : reached ? 'go' : ''}`}>
                      {claimed ? '✔ Đã Nhận' : reached ? '🎁 Nhận Quà' : `${pctDone}%`}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                disabled={!bossState.defeated || bossState.defeatClaimed}
                className={`ev7-chest-card is-finale ${bossState.defeatClaimed ? 'is-claimed' : bossState.defeated ? 'is-ready' : ''}`}
                onClick={handleClaimBossDefeat}
              >
                <div className="ev7-cc-top">
                  <span className="ev7-cc-lbl">👑 Rương Lớn</span>
                  <span className="ev7-cc-req">Khi Boss hết máu</span>
                </div>
                <div className="ev7-cc-art">
                  <span className="ev7-cc-crown">👑</span>
                </div>
                <div className="ev7-cc-loot">
                  <b>+{fmt(boss.defeatReward.gold)}🪙 · +{boss.defeatReward.gems}💎</b>
                  <span>+{boss.defeatReward.bossScales}🐉 Vảy · 🎣 {bossTotalRodPct}% Cần</span>
                </div>
                <div className="ev7-cc-prog">
                  <div style={{ width: `${100 - Math.round(bossHpPct)}%` }} />
                </div>
                <span className={`ev7-cc-status ${bossState.defeatClaimed ? 'done' : bossState.defeated ? 'go' : ''}`}>
                  {bossState.defeatClaimed
                    ? '✔ Đã Nhận'
                    : bossState.defeated
                      ? '🎁 Nhận Quà'
                      : `Còn ${Math.round(bossHpPct)}% máu`}
                </span>
              </button>
            </div>

            {/* BẢNG KHO BÁU HIẾM RƠI TỪ THỦY QUÁI (CẦN VĨNH VIỄN + NGUYÊN LIỆU + VẬT PHẨM QUÝ) */}
            <section className="ev7-boss-loot-panel" style={{ '--bc': boss.color } as CSSProperties}>
              <div className="ev7-bl-head">
                <div className="ev7-bl-title">
                  <span className="ev7-bl-tier">{boss.lootTable.tierLabel}</span>
                  <h3>💎 Kho Báu Hiếm Rơi Từ {boss.name}</h3>
                </div>
                <div className="ev7-bl-rates">
                  <span className="ev7-bl-pill is-gold">🎣 Rương Lớn: {bossTotalRodPct}% Cần Vĩnh Viễn</span>
                  <span className="ev7-bl-pill is-sky">⚡ Mỗi cú câu: {(boss.lootTable.catchHitRodChance * 100).toFixed(2)}% Cần · {Math.round(boss.lootTable.catchHitItemChance * 100)}% Vật Phẩm</span>
                </div>
              </div>

              <div className="ev7-bl-rods-grid">
                {bossFeaturedRods.map(({ rarity, chancePct, rod, poolCount }) => {
                  const rc = RARITY_COLOR[rarity] ?? '#38bdf8';
                  const owned = g.fishingGear?.rods?.includes(rod.id);
                  return (
                    <div key={rarity} className="ev7-bl-rod-card" style={{ '--rc': rc } as CSSProperties}>
                      <div className="ev7-bl-rc-top">
                        <span className="ev7-bl-rar" style={{ color: rc, borderColor: `${rc}66` }}>{rarity}</span>
                        <b className="ev7-bl-pct">{chancePct}%</b>
                      </div>
                      <div className="ev7-bl-rod-vis">
                        <RodVisual rodId={rod.id} rarity={rarity} width={88} height={30} animated />
                      </div>
                      <div className="ev7-bl-rod-name" title={rod.name}>
                        {rod.name.replace(/^Cần\s+/i, '')}
                      </div>
                      <small>
                        {poolCount > 1 ? `+${poolCount - 1} cần ${rarity} khác` : owned ? '✔ Đã có (đổi 💎)' : 'Cần vĩnh viễn'}
                      </small>
                    </div>
                  );
                })}
              </div>

              <div className="ev7-bl-items-wrap">
                <span className="ev7-bl-sub-lbl">🎒 Vật Phẩm Quý &amp; Trang Bị Có Thể Rơi:</span>
                <div className="ev7-bl-items-row">
                  {boss.lootTable.rareItems.slice(0, 6).map((it) => {
                    const rc = RARITY_COLOR[it.rarity] ?? '#38bdf8';
                    return (
                      <span key={it.id} className="ev7-bl-item-chip" style={{ borderColor: `${rc}44` }}>
                        <i>{it.emoji}</i>
                        <b>{it.label}</b>
                        <small>×{it.qty}</small>
                      </span>
                    );
                  })}
                  {boss.lootTable.cosmeticIds.map((cid) => {
                    const c = COSMETIC_BY_ID[cid];
                    if (!c) return null;
                    const rc = RARITY_COLOR[c.rarity] ?? '#c084fc';
                    return (
                      <span key={cid} className="ev7-bl-item-chip is-cos" style={{ borderColor: `${rc}77` }}>
                        <i>{c.emoji}</i>
                        <b>{c.name}</b>
                        <small style={{ color: rc }}>{c.rarity}</small>
                      </span>
                    );
                  })}
                </div>
              </div>

              <p className="ev7-bl-note">
                💡 Ưu tiên rơi <b>Cần chưa sở hữu</b> (vĩnh viễn); nếu trùng sẽ quy đổi hậu hĩnh sang <b>Kim Cương + 🔮 Cổ Vật</b>. Hạng sát thương <b>S / SS</b> tăng thêm tới <b>+22%</b> may mắn!
              </p>
            </section>

            <div className="ev7-sec-head">
              <h3>🌊 Lịch 4 Thủy Quái (Đổi hồ mỗi 15 phút)</h3>
              <span>Bậc Boss càng cao, tỉ lệ rơi Cần UR / MYTHIC &amp; nguyên liệu hiếm càng lớn</span>
            </div>

            <div className="ev7-roster-grid">
              {SEA_BOSS_ROSTER.map((b) => {
                const isCur = b.id === boss.id;
                const peakRar = b.lootTable.rodDrops[b.lootTable.rodDrops.length - 1]?.rarity ?? 'UR';
                return (
                  <div
                    key={b.id}
                    className={`ev7-roster-card ${isCur ? 'is-cur' : ''}`}
                    style={{ '--bc': b.color } as CSSProperties}
                  >
                    <div className="ev7-rc-head">
                      <span className="ev7-rc-ico">{b.emoji}</span>
                      {isCur ? (
                        <span className="ev7-rc-live">ĐANG CÓ</span>
                      ) : (
                        <span className="ev7-rc-tier" style={{ color: RARITY_COLOR[peakRar] }}>
                          SR–{peakRar}
                        </span>
                      )}
                    </div>
                    <b>{b.name}</b>
                    <small>📍 {b.zoneName}</small>
                    <div className="ev7-rc-meta">
                      <span>❤️ {fmt(b.maxHp)}</span>
                      <span>🎣 {getBossTotalRodDropPct(b.lootTable)}% Cần</span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="ev7-boss-solo-foot">
              <span>Muốn tự triệu hồi Boss để săn Cần Hiếm SR–MYTHIC ngay?</span>
              <button
                type="button"
                className="ev7-btn-ghost is-sm"
                onClick={() => openPanelShortcut('bosshunt')}
              >
                🐋 Vào Phòng Săn Boss Riêng
              </button>
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 5: 🗺️ MAP GIỜ VÀNG & RƯƠNG VEN BỜ (BƯU THIẾP PHONG CẢNH SẮC NÉT)  */}
        {/* ===================================================================== */}
        {tab === 'salvage' && (
          <div className="ev7-pane">
            {goldenSpot && (
              <div className="ev7-golden-hero">
                <div
                  className="ev7-art-bg is-right"
                  style={{ backgroundImage: `url('${EVENT_ART.frenzy}')` }}
                  aria-hidden="true"
                />
                <div className="ev7-art-scrim is-gold" aria-hidden="true" />
                <div className="ev7-gh-copy">
                  <span className="ev7-live-tag is-gold">✨ ĐIỂM CÂU VÀNG ĐANG BẬT</span>
                  <h3>{goldenSpot.zoneName} · +32% Cá Hiếm · +45% Cá Cực Hiếm!</h3>
                  <p>
                    Từ: {goldenSpot.source} · Còn lại <b>{formatEventCountdown(goldenSpot.until - currentNow)}</b>
                  </p>
                </div>
                <button
                  type="button"
                  className="ev7-btn-gold is-sheen"
                  onClick={() => teleportTo(goldenSpot.mapId, goldenSpot.zoneId, goldenSpot.zoneName)}
                >
                  🚀 Tới Ngay
                </button>
              </div>
            )}

            <div className="ev7-sec-head">
              <h3>🗺️ Bản Đồ Mở Theo Khung Giờ</h3>
              <span>
                {freeDailyWarpReady
                  ? '🎁 Hôm nay bạn có 1 Vé 15p miễn phí — mở theo giờ thực hoặc dùng Vé vào ngay!'
                  : 'Mở tự động theo giờ thực, hoặc bấm Vé 15p để vào bất cứ lúc nào'}
              </span>
            </div>

            <div className="ev7-timed-grid">
              {timedStatuses.map(({ id: mid, cfg, st }) => (
                <div
                  key={mid}
                  className={`ev7-timed-card ${st.open ? 'is-open' : ''}`}
                  style={{ background: cfg.bannerGradient }}
                >
                  <div
                    className="ev7-poster-art is-right"
                    style={{ backgroundImage: `url('${TIMED_MAP_ART[mid]}')` }}
                    aria-hidden="true"
                  />
                  <div className="ev7-timed-scrim" />
                  {st.open && <EventMotes tone={mid === 'sunset_mirage' ? 'gold' : 'cyan'} />}
                  <div className="ev7-timed-inner">
                    <div className="ev7-pill-row">
                      <span className={`ev7-live-tag ${st.open ? '' : 'is-dim'}`}>
                        <i className="ev7-led" />
                        {st.open ? (st.accessViaPass ? 'ĐANG MỞ (DÙNG VÉ)' : 'ĐANG MỞ') : `MỞ LÚC ${st.nextOpenLabel}`}
                      </span>
                      <span className="ev7-clock-tag">
                        ⏱ {formatLongCountdown(st.open ? st.remainingMs : st.nextOpenMs)}
                      </span>
                    </div>
                    <h4>{cfg.emoji} {cfg.name}</h4>
                    <p>{cfg.eventDesc}</p>
                    <div className="ev7-timed-tags">
                      <span>×{cfg.rareMult} Cá Hiếm</span>
                      <span>✨ Đột Biến ×{cfg.mutationMult}</span>
                      <span>+{Math.round((cfg.goldMult - 1) * 100)}% Vàng</span>
                    </div>
                    <div className="ev7-timed-actions">
                      {st.open ? (
                        <button
                          type="button"
                          className="ev7-btn-gold is-sm is-full is-sheen"
                          onClick={() => teleportTo(mid, cfg.entryZoneId, cfg.shortName)}
                        >
                          🚀 Vào {cfg.shortName} Ngay
                        </button>
                      ) : (
                        <>
                          {freeDailyWarpReady && (
                            <button type="button" className="ev7-btn-emerald is-sm" onClick={() => handleFreeWarp(mid)}>
                              🎁 Vé Free 15p
                            </button>
                          )}
                          <button type="button" className="ev7-btn-gold is-sm" onClick={() => handleBuyWarp(mid, 'gold')}>
                            🎟️ Vé 15p ({fmt(cfg.passCost.gold)}🪙)
                          </button>
                          <button type="button" className="ev7-btn-ghost is-sm" onClick={() => handleBuyWarp(mid, 'shells')}>
                            🐚 {cfg.passCost.shells}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="ev7-sec-head">
              <h3>🏴‍☠️ Rương &amp; Chai Thư Ven Bờ</h3>
              <span>Đi dạo sát bờ nhấn [E] nhặt để mở Điểm Câu Vàng 3 phút</span>
            </div>

            <div className={`ev7-salvage-card ${salvageWave.surgeActive ? 'is-surge' : ''}`}>
              <div
                className="ev7-art-bg is-right"
                style={{ backgroundImage: `url('${EVENT_ART.quests}')` }}
                aria-hidden="true"
              />
              <div className="ev7-art-scrim is-salvage" aria-hidden="true" />
              <div className="ev7-hero-beam" />
              <div className="ev7-salvage-inner">
                <div className="ev7-pill-row">
                  <span className={`ev7-live-tag ${salvageWave.surgeActive ? 'is-surge' : ''}`}>
                    <i className="ev7-led" />
                    {salvageWave.surgeActive ? 'ĐỢT KHO BÁU ×2 ĐANG DIỄN RA' : 'KHO BÁU VEN BỜ'}
                  </span>
                  <span className="ev7-clock-tag">
                    ⏱ {salvageWave.surgeActive ? formatSecClock(salvageWave.endsInSec) : `Đợt ×2 sau: ${formatSecClock(salvageWave.nextSurgeInSec)}`}
                  </span>
                </div>
                <h3>🏴‍☠️ Có {salvageWave.countPerMap} Rương &amp; Chai Thư đang nổi trên mỗi bản đồ</h3>
                <p>
                  Đi dạo sát bờ hoặc lái thuyền nhấn <b>[E]</b> nhặt để nhận <b>🎫 Xu · 🪙 Vàng · Mảnh</b> và kích hoạt <b>✨ Điểm Câu Vàng (+32% Cá Hiếm) trong 3 phút</b>!
                </p>
                <div className="ev7-salvage-actions">
                  <button
                    type="button"
                    className="ev7-btn-gold is-sm"
                    onClick={() => teleportTo(curMap, curZoneId, 'Bờ Săn Rương')}
                  >
                    🧭 Ra Bờ Nhặt Ngay
                  </button>
                  <button
                    type="button"
                    className="ev7-btn-sky is-sm"
                    onClick={() => openPanelShortcut('dredge')}
                  >
                    ⚓ Chơi Trục Vớt Tàu Đắm
                  </button>
                </div>
              </div>
            </div>

            <div className="ev7-sec-head">
              <h3>🏆 Giải Đua Mỗi Giờ &amp; Sốt Cá / Bán Cá +{tide.bonusPct}%</h3>
              <span>Cứ câu cá bình thường là tự cộng tiến độ</span>
            </div>

            <div className="ev7-world-bottom">
              <div className="ev7-derby-card">
                <div
                  className="ev7-art-bg is-right"
                  style={{ backgroundImage: `url('${EVENT_ART.derby}')` }}
                  aria-hidden="true"
                />
                <div className="ev7-art-scrim is-derby" aria-hidden="true" />
                <div className="ev7-derby-inner">
                  <div className="ev7-derby-head">
                    <div>
                      <div className="ev7-pill-row">
                        <span className={`ev7-live-tag ${hourlyDerby.active ? '' : 'is-dim'}`}>
                          <i className="ev7-led" />
                          {hourlyDerby.active ? 'ĐANG MỞ' : 'NGHỈ GIẢI LAO'}
                        </span>
                        <span className="ev7-clock-tag">⏱ {formatEventCountdown(hourlyDerby.remainingMs)}</span>
                      </div>
                      <h3>{hourlyDerby.emoji} {hourlyDerby.title}</h3>
                    </div>
                    <div className="ev7-derby-score">
                      <b>{derbyProgressLabel}</b>
                      <span>/ {derbyMaxTarget} {hourlyDerby.unit}</span>
                    </div>
                  </div>

                  <div className="ev7-derby-bar">
                    <div style={{ width: `${derbyPct}%` }} />
                  </div>

                  <div className="ev7-derby-tiers">
                    {hourlyDerby.tiers.map((t) => {
                      const reached = derbyState.progress >= t.target;
                      const claimed = derbyState.claimed.includes(t.tier);
                      return (
                        <button
                          key={t.tier}
                          type="button"
                          disabled={!reached || claimed}
                          className={`ev7-dtier ${claimed ? 'is-claimed' : reached ? 'is-ready' : ''}`}
                          onClick={() => handleClaimDerby(t.tier)}
                        >
                          <span className="ev7-dt-lbl">{t.label}</span>
                          <b>{t.target} {hourlyDerby.unit}</b>
                          <small>{claimed ? '✔ Đã Nhận' : reached ? '🎁 Nhận Quà' : 'Chưa đạt'}</small>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="ev7-live-pair">
                <div className={`ev7-mini-ev ${frenzy.active ? 'is-live' : ''}`} style={{ '--mc': frenzy.color } as CSSProperties}>
                  <div
                    className="ev7-poster-art is-right"
                    style={{ backgroundImage: `url('${EVENT_ART.frenzy}')` }}
                    aria-hidden="true"
                  />
                  <div className="ev7-mini-scrim" aria-hidden="true" />
                  <div className="ev7-mini-inner">
                    <div className="ev7-me-head">
                      <span>⚡ Sốt Cá Vàng</span>
                      <b>{formatEventCountdown(frenzy.remainingMs)}</b>
                    </div>
                    <div className="ev7-me-name">{frenzy.zoneName}</div>
                    <div className="ev7-me-sub">
                      {frenzy.active ? '+28% Cá Hiếm · +20% Vàng' : `Sắp mở · Vùng ${frenzy.zoneId}`}
                    </div>
                    <button
                      type="button"
                      className="ev7-btn-gold is-sm is-full"
                      onClick={() => teleportTo(frenzy.mapId, frenzy.zoneId, frenzy.zoneName)}
                    >
                      🚀 Tới Hồ Câu
                    </button>
                  </div>
                </div>

                <div className={`ev7-mini-ev ${tide.active ? 'is-live' : ''}`} style={{ '--mc': '#facc15' } as CSSProperties}>
                  <div
                    className="ev7-poster-art is-right"
                    style={{ backgroundImage: `url('${EVENT_ART.vault}')` }}
                    aria-hidden="true"
                  />
                  <div className="ev7-mini-scrim" aria-hidden="true" />
                  <div className="ev7-mini-inner">
                    <div className="ev7-me-head">
                      <span>🪙 Bán Cá +{tide.bonusPct}%</span>
                      <b>{formatEventCountdown(tide.active ? tide.remainingMs : tide.nextOpenMs)}</b>
                    </div>
                    <div className="ev7-me-name">{tide.active ? `Đang mở (+${tide.bonusPct}% giá)` : `Mở lúc ${tide.nextOpenLabel}`}</div>
                    <div className="ev7-me-sub">Phút :20–:30 &amp; :50–:00 mỗi giờ</div>
                    <button
                      type="button"
                      className="ev7-btn-ghost is-sm is-full"
                      onClick={() => openPanelShortcut('fishbag')}
                    >
                      🐟 Mở Kho Bán Cá
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="ev7-sec-head">
              <h3>🗓️ Lịch Mở Map 24 Giờ &amp; Sốt Cá Sắp Tới</h3>
              <span>Bấm vào 1 đợt Sốt Cá để tới trước</span>
            </div>

            <div className="ev7-forecast-row">
              {upcomingFrenzies.map((u) => (
                <button
                  key={u.cycleIndex}
                  type="button"
                  className="ev7-fc-pill"
                  style={{ '--mc': u.color } as CSSProperties}
                  onClick={() => teleportTo(u.mapId, u.zoneId, u.zoneName)}
                >
                  <span className="ev7-fc-ico">{u.emoji}</span>
                  <div className="ev7-fc-copy">
                    <b>{u.zoneName}</b>
                    <small>{u.mapName}</small>
                  </div>
                  <span className="ev7-fc-time">+{formatEventCountdown(u.startsInMs)}</span>
                </button>
              ))}
            </div>

            <div className="ev7-timeline-rail" aria-label="Lịch Sự Kiện 24 giờ">
              {dailyTimeline.hours.map((slot) => {
                const hasSunset = slot.sunsetNatural || slot.sunsetPortal;
                const hasStarfall = slot.starfallNatural || slot.starfallPortal;
                return (
                  <div key={slot.hour} className={`ev7-tl-cell ${slot.isCurrent ? 'is-now' : ''}`}>
                    <span className="ev7-tl-hr">{slot.label}</span>
                    <div className="ev7-tl-icons">
                      {hasSunset && <span title="Đảo Ảo Ảnh Hoàng Hôn mở cửa">🌅</span>}
                      {hasStarfall && <span title="Đầm Sao Băng mở cửa">🌠</span>}
                      {!hasSunset && !hasStarfall && <span title={`Giải Đua Giờ & Bán Cá +${tide.bonusPct}%`}>⚡</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ===================================================================== */}
        {/* TAB 7: 🎁 VÉ SỰ KIỆN & SHOP ĐỔI XU (KHO BÁU HOÀNG GIA)                */}
        {/* ===================================================================== */}
        {tab === 'pass' && (
          <div className="ev7-pane">
            <div className="ev7-pass-hero">
              <div
                className="ev7-art-bg is-kenburns is-right"
                style={{ backgroundImage: `url('${EVENT_ART.vault}')` }}
                aria-hidden="true"
              />
              <div className="ev7-art-scrim is-pass" aria-hidden="true" />
              <EventMotes tone="gold" />
              <div className="ev7-hero-beam" />
              <div className="ev7-ph-left">
                <div className="ev7-ph-orb">
                  <i className="ev7-orb-ring" />
                  {grandPrizeTier?.reward.cosmeticId && COSMETIC_BY_ID[grandPrizeTier.reward.cosmeticId] ? (
                    <CosmeticThumb
                      kind={COSMETIC_BY_ID[grandPrizeTier.reward.cosmeticId].kind}
                      id={grandPrizeTier.reward.cosmeticId}
                      size={52}
                    />
                  ) : (
                    <span>🔮</span>
                  )}
                </div>
                <div className="ev7-ph-copy">
                  <div className="ev7-pill-row">
                    <span className="ev7-live-tag is-accent">👑 QUÀ LỚN MỐC 10</span>
                    <span className="ev7-clock-tag">Mùa {ep.seasonKey || 'Hiện Tại'}</span>
                  </div>
                  <h3>{grandPrizeTier?.rewardText ?? 'Quả Cầu Cực Quang · +100💎 · Danh Hiệu'}</h3>
                  <p>Mọi hoạt động sự kiện đều tặng <b>⭐ Điểm</b> (mở 10 mốc quà Vé Sự Kiện) &amp; <b>🎫 Xu</b> đổi đồ hiếm bên dưới!</p>
                </div>
              </div>

              <div className="ev7-ph-right">
                <div className="ev7-ph-prog-head">
                  <span>Điểm Vé Sự Kiện</span>
                  <b>{fmt(ep.points)} / {fmt(passMaxPts)} ({passPct}%)</b>
                </div>
                <div className="ev7-hp-track is-pass">
                  <div className="ev7-hp-fill is-pass is-shimmer" style={{ width: `${passPct}%` }} />
                </div>
                {passUnclaimedCount > 0 ? (
                  <button type="button" className="ev7-btn-gold is-sm is-full is-sheen" onClick={handleClaimAllPassTiers}>
                    🎁 Nhận Tất Cả ({passUnclaimedCount} Mốc Sẵn Sàng!)
                  </button>
                ) : (
                  <span className="ev7-ph-hint">
                    Bạn đang có <b style={{ color: '#fde047' }}>{fmt(ep.tokens)} 🎫 Xu</b> để đổi đồ ở Shop bên dưới
                  </span>
                )}
              </div>
            </div>

            <div className="ev7-sec-head">
              <h3>⭐ 10 Mốc Quà Vé Sự Kiện</h3>
              <span className="ev7-swipe-hint">← Vuốt ngang xem đủ 10 mốc →</span>
            </div>

            <div className="ev7-pass-track">
              {EVENT_PASS_TIERS.map((t) => {
                const unlocked = ep.points >= t.pointsReq;
                const claimed = ep.claimedTiers.includes(t.tier);
                const rc = RARITY_COLOR[t.rarity] ?? '#38bdf8';
                const firstBaitId = t.reward.items ? Object.keys(t.reward.items)[0] : undefined;
                return (
                  <button
                    key={t.tier}
                    type="button"
                    disabled={!unlocked || claimed}
                    className={`ev7-tier-card ${claimed ? 'is-claimed' : unlocked ? 'is-ready' : ''} ${t.tier === 9 ? 'is-finale' : ''}`}
                    style={{ '--rc': rc } as CSSProperties}
                    onClick={() => handleClaimPassTier(t.tier)}
                  >
                    <div className="ev7-tc-top">
                      <span className="ev7-tc-lv">Mốc {t.tier + 1}</span>
                      <b>{fmt(t.pointsReq)}đ</b>
                    </div>
                    <div className="ev7-tc-art">
                      {t.reward.cosmeticId && COSMETIC_BY_ID[t.reward.cosmeticId] ? (
                        <CosmeticThumb kind={COSMETIC_BY_ID[t.reward.cosmeticId].kind} id={t.reward.cosmeticId} size={42} />
                      ) : firstBaitId ? (
                        <BaitVisual baitId={firstBaitId} size={36} />
                      ) : (
                        <span className="ev7-tc-emoji">{t.emoji}</span>
                      )}
                    </div>
                    <span className="ev7-tc-rar" style={{ color: rc }}>{t.rarity}</span>
                    <div className="ev7-tc-name">{t.name}</div>
                    <div className="ev7-tc-desc">{t.rewardText}</div>
                    <span className={`ev7-cc-status ${claimed ? 'done' : unlocked ? 'go' : ''}`}>
                      {claimed ? '✔ Đã Nhận' : unlocked ? '🎁 Nhận Quà' : 'Chưa đủ điểm'}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="ev7-sec-head">
              <h3>🛍️ Shop Đổi Xu Sự Kiện</h3>
              <span>Xu hiện có: <b style={{ color: '#fde047' }}>{fmt(ep.tokens)} 🎫</b></span>
            </div>

            <div className="ev7-shop-grid">
              {EVENT_TOKEN_SHOP.map((item) => {
                const bought = ep.shopBought[item.id] ?? 0;
                const soldOut = item.maxBuys !== null && bought >= item.maxBuys;
                const canAfford = !soldOut && ep.tokens >= item.costTokens;
                const rc = RARITY_COLOR[item.rarity] ?? '#38bdf8';
                const cosDef = item.reward.cosmeticId ? COSMETIC_BY_ID[item.reward.cosmeticId] : null;
                const firstBaitId = item.reward.items ? Object.keys(item.reward.items)[0] : undefined;
                return (
                  <div
                    key={item.id}
                    className={`ev7-shop-card ${soldOut ? 'is-sold' : ''}`}
                    style={{ '--rc': rc } as CSSProperties}
                  >
                    <div className="ev7-sc-top">
                      <span className="ev7-sc-rar">{item.rarity}</span>
                      <span>{item.maxBuys !== null ? `Đã đổi ${bought}/${item.maxBuys}` : 'Không giới hạn'}</span>
                    </div>
                    <div className="ev7-tc-art">
                      {cosDef ? (
                        <CosmeticThumb kind={cosDef.kind} id={cosDef.id} size={42} />
                      ) : firstBaitId ? (
                        <BaitVisual baitId={firstBaitId} size={36} />
                      ) : (
                        <span className="ev7-tc-emoji">{item.emoji}</span>
                      )}
                    </div>
                    <div className="ev7-tc-name">{item.name}</div>
                    <div className="ev7-tc-desc">{item.shortDesc}</div>
                    <button
                      type="button"
                      disabled={!canAfford}
                      className={`ev7-shop-btn ${canAfford ? 'is-buy' : ''}`}
                      onClick={() => handleBuyShopItem(item.id)}
                    >
                      {soldOut ? '✔ Đã Hết Lượt' : `🎫 Đổi (${fmt(item.costTokens)} Xu)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

/* ============================================================================
 * AAA EVENT CENTER STYLES — TWILIGHT OCEAN GLASS + HONEY GOLD ACCENT
 * Sidebar Trái (212px / 184px) + Sân Khấu Trực Quan Bên Phải
 * 0 Horizontal Overflow on 1280×800, 1024×640, 390×844 & 844×390
 * ========================================================================== */
const EVENTS_HUB_CSS = `
.ev7-root {
  display: grid;
  grid-template-columns: 226px minmax(0, 1fr);
  height: 100%;
  min-height: 0;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  color: #e2e8f0;
  background:
    radial-gradient(circle at 82% 8%, rgba(250, 204, 21, 0.1), transparent 46%),
    radial-gradient(circle at 18% 90%, rgba(14, 165, 233, 0.12), transparent 50%),
    linear-gradient(165deg, rgba(7, 15, 34, 0.98), rgba(4, 10, 22, 0.99));
  font-family: var(--font-ui, 'Be Vietnam Pro', sans-serif);
}
.ev7-root[data-tab='flip'] {
  background:
    radial-gradient(circle at 82% 10%, rgba(34, 211, 238, 0.14), transparent 48%),
    radial-gradient(circle at 16% 88%, rgba(56, 189, 248, 0.12), transparent 52%),
    linear-gradient(165deg, rgba(5, 17, 36, 0.98), rgba(3, 10, 24, 0.99));
}
.ev7-root[data-tab='boss'] {
  background:
    radial-gradient(circle at 84% 12%, rgba(56, 189, 248, 0.14), transparent 48%),
    radial-gradient(circle at 20% 88%, rgba(244, 63, 94, 0.1), transparent 52%),
    linear-gradient(165deg, rgba(7, 14, 34, 0.98), rgba(4, 9, 22, 0.99));
}
.ev7-root[data-tab='duel'] {
  background:
    radial-gradient(circle at 82% 10%, rgba(251, 191, 36, 0.12), transparent 46%),
    radial-gradient(circle at 18% 88%, rgba(56, 189, 248, 0.12), transparent 52%),
    linear-gradient(165deg, rgba(8, 15, 36, 0.98), rgba(5, 10, 24, 0.99));
}
.ev7-root[data-tab='pass'] {
  background:
    radial-gradient(circle at 82% 8%, rgba(250, 204, 21, 0.14), transparent 48%),
    radial-gradient(circle at 16% 88%, rgba(168, 85, 247, 0.12), transparent 52%),
    linear-gradient(165deg, rgba(10, 15, 38, 0.98), rgba(5, 9, 24, 0.99));
}
.ev7-root * { box-sizing: border-box; }

/* ---- Illustrated Sidebar Festival Header ---- */
.ev7-sb-brand {
  position: relative;
  margin: 10px 10px 2px;
  padding: 10px 11px;
  border-radius: 13px;
  overflow: hidden;
  background-image: var(--bg-img);
  background-size: cover;
  background-position: center 35%;
  border: 1px solid rgba(250, 204, 21, 0.34);
  box-shadow: 0 8px 20px rgba(2, 6, 23, 0.45), inset 0 1px 0 rgba(254, 249, 195, 0.25);
  flex-shrink: 0;
}
.ev7-sb-brand-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(125deg, rgba(5, 11, 26, 0.86) 0%, rgba(8, 18, 42, 0.52) 60%, rgba(245, 158, 11, 0.22) 100%);
  pointer-events: none;
}
.ev7-sb-brand-inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ev7-sb-kicker {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 9px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #fde68a;
}
.ev7-sb-brand-inner b {
  font-size: 13.5px;
  font-weight: 900;
  background: linear-gradient(95deg, #ffffff, #fef08a);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
}

/* ---- Cinema Artwork, Ken Burns, Scrims, Floating Motes & Foil Effects ---- */
@keyframes ev7KenBurns {
  0% { transform: scale(1) translate3d(0, 0, 0); }
  100% { transform: scale(1.08) translate3d(-1.5%, -1%, 0); }
}
@keyframes ev7MoteFloat {
  0% { transform: translate3d(0, 14px, 0) scale(0.6); opacity: 0; }
  20% { opacity: 0.9; }
  80% { opacity: 0.65; }
  100% { transform: translate3d(10px, -110px, 0) scale(1.15); opacity: 0; }
}
@keyframes ev7Sweep {
  0%, 72% { transform: translateX(-140%) skewX(-22deg); opacity: 0; }
  82% { opacity: 0.55; }
  100% { transform: translateX(260%) skewX(-22deg); opacity: 0; }
}
@keyframes ev7Float {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-4px); }
}
@keyframes ev7SpinSlow {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@keyframes ev7HpShine {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(260%); }
}

.ev7-art-bg,
.ev7-poster-art {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center center;
  pointer-events: none;
  z-index: 0;
  transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), filter 0.4s ease;
}
.ev7-art-bg.is-right,
.ev7-poster-art.is-right {
  background-position: right center;
}
.ev7-art-bg.is-kenburns {
  animation: ev7KenBurns 22s ease-in-out infinite alternate;
  will-change: transform;
}

.ev7-art-scrim,
.ev7-poster-scrim,
.ev7-ribbon-scrim,
.ev7-hr-scrim,
.ev7-mini-scrim {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
}
.ev7-art-scrim.is-hero {
  background:
    linear-gradient(96deg, rgba(4, 10, 24, 0.95) 0%, rgba(6, 14, 34, 0.84) 44%, rgba(8, 18, 42, 0.36) 76%, rgba(8, 16, 36, 0.58) 100%),
    radial-gradient(circle at 80% 35%, rgba(250, 204, 21, 0.16), transparent 58%);
}
.ev7-art-scrim.is-boss {
  background:
    linear-gradient(95deg, rgba(4, 9, 22, 0.94) 0%, rgba(6, 13, 30, 0.82) 52%, rgba(6, 14, 34, 0.34) 84%, rgba(4, 9, 22, 0.56) 100%),
    radial-gradient(circle at 82% 45%, color-mix(in srgb, var(--bc, #38bdf8) 28%, transparent), transparent 60%);
}
.ev7-art-scrim.is-duel {
  background:
    linear-gradient(96deg, rgba(5, 10, 24, 0.94) 0%, rgba(7, 15, 34, 0.82) 50%, rgba(7, 15, 34, 0.44) 85%, rgba(5, 10, 24, 0.62) 100%),
    radial-gradient(circle at 75% 30%, color-mix(in srgb, var(--mc, #fde047) 20%, transparent), transparent 55%);
}
.ev7-art-scrim.is-salvage {
  background:
    linear-gradient(96deg, rgba(4, 11, 26, 0.95) 0%, rgba(6, 15, 34, 0.82) 54%, rgba(6, 15, 34, 0.28) 86%, rgba(4, 11, 26, 0.45) 100%);
}
.ev7-art-scrim.is-derby {
  background:
    linear-gradient(100deg, rgba(5, 14, 28, 0.94) 0%, rgba(6, 16, 32, 0.82) 55%, rgba(6, 16, 32, 0.42) 100%);
}
.ev7-art-scrim.is-pass {
  background:
    linear-gradient(95deg, rgba(6, 11, 28, 0.94) 0%, rgba(9, 16, 38, 0.84) 55%, rgba(9, 16, 38, 0.38) 88%, rgba(6, 11, 28, 0.58) 100%);
}
.ev7-art-scrim.is-gold {
  background:
    linear-gradient(96deg, rgba(45, 22, 6, 0.92) 0%, rgba(78, 36, 8, 0.78) 55%, rgba(120, 53, 15, 0.34) 100%);
}

.ev7-poster-scrim {
  background:
    linear-gradient(98deg, rgba(4, 10, 24, 0.92) 0%, rgba(6, 14, 32, 0.76) 54%, rgba(6, 14, 32, 0.28) 100%),
    radial-gradient(circle at 90% 15%, color-mix(in srgb, var(--ac, #38bdf8) 26%, transparent), transparent 55%);
}
.ev7-ribbon-scrim {
  background: linear-gradient(96deg, rgba(7, 13, 30, 0.95) 0%, rgba(10, 17, 38, 0.82) 56%, rgba(10, 17, 38, 0.36) 100%);
}
.ev7-hr-scrim {
  background: linear-gradient(98deg, rgba(5, 11, 26, 0.93) 0%, rgba(6, 14, 32, 0.78) 58%, rgba(6, 14, 32, 0.34) 100%);
}
.ev7-mini-scrim {
  background: linear-gradient(170deg, rgba(5, 11, 26, 0.62) 0%, rgba(5, 11, 26, 0.88) 60%, rgba(4, 9, 22, 0.96) 100%);
}

.ev7-light-sweep {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  overflow: hidden;
}
.ev7-light-sweep::after {
  content: '';
  position: absolute;
  top: -20%;
  bottom: -20%;
  left: 0;
  width: 34%;
  background: linear-gradient(90deg, transparent, rgba(254, 249, 195, 0.22), transparent);
  animation: ev7Sweep 8.5s ease-in-out infinite;
}

.ev7-motes {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  overflow: hidden;
}
.ev7-motes span {
  position: absolute;
  bottom: -8px;
  border-radius: 50%;
  background: radial-gradient(circle, #fffbeb 0%, #fde047 55%, transparent 100%);
  box-shadow: 0 0 10px rgba(253, 224, 71, 0.85);
  animation-name: ev7MoteFloat;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}
.ev7-motes.is-cyan span {
  background: radial-gradient(circle, #ecfeff 0%, #38bdf8 55%, transparent 100%);
  box-shadow: 0 0 10px rgba(56, 189, 248, 0.85);
}
.ev7-motes.is-boss span {
  background: radial-gradient(circle, #ffffff 0%, var(--bc, #38bdf8) 55%, transparent 100%);
  box-shadow: 0 0 10px color-mix(in srgb, var(--bc, #38bdf8) 85%, transparent);
}

.ev7-orb-ring {
  position: absolute;
  inset: -6px;
  border-radius: inherit;
  border: 1.5px dashed color-mix(in srgb, var(--bc, var(--lc, #fde047)) 65%, transparent);
  animation: ev7SpinSlow 16s linear infinite;
  pointer-events: none;
}

.ev7-hp-fill.is-shimmer {
  position: relative;
  overflow: hidden;
}
.ev7-hp-fill.is-shimmer::after {
  content: '';
  position: absolute;
  inset: 0;
  width: 38%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.45), transparent);
  animation: ev7HpShine 2.6s ease-in-out infinite;
}
.ev7-hp-tick {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1.5px;
  background: rgba(255, 255, 255, 0.35);
  pointer-events: none;
}

/* ==================== CỘT TRÁI: LIÊN QUÂN EVENT BANNER LIST ==================== */
.ev7-sidebar {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  min-width: 0;
  background: linear-gradient(180deg, rgba(10, 20, 42, 0.97), rgba(5, 11, 25, 0.99));
  border-right: 1px solid rgba(250, 204, 21, 0.22);
  box-shadow: inset -1px 0 0 rgba(255, 255, 255, 0.04);
}
.ev7-sb-aov-hd {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 12px 12px 6px;
  flex-shrink: 0;
}
.ev7-sb-aov-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ef4444;
  box-shadow: 0 0 8px #ef4444;
  flex-shrink: 0;
}
.ev7-sb-aov-hd b {
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #fde68a;
  flex: 1;
}
.ev7-sb-aov-hd em {
  font-style: normal;
  font-size: 9.5px;
  font-weight: 900;
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(250, 204, 21, 0.16);
  border: 1px solid rgba(250, 204, 21, 0.36);
  color: #fef08a;
}

.ev7-nav-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 6px 10px 10px;
  display: flex;
  flex-direction: column;
  gap: 7px;
  scrollbar-width: none;
}
.ev7-nav-scroll::-webkit-scrollbar { display: none; }

.ev7-nav-item {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 11px 10px;
  border-radius: 13px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(11, 22, 46, 0.72);
  color: #cbd5e1 !important;
  font-size: 12.2px;
  font-weight: 800;
  text-align: left;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.16s ease, box-shadow 0.16s ease, filter 0.16s ease;
}
.ev7-aov-bg {
  position: absolute;
  inset: 0;
  background-image: var(--tab-art);
  background-size: cover;
  background-position: right center;
  opacity: 0.34;
  transition: opacity 0.2s ease, transform 0.35s ease;
  pointer-events: none;
  z-index: 0;
}
.ev7-aov-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(96deg, rgba(6, 13, 28, 0.94) 0%, rgba(8, 17, 36, 0.76) 62%, rgba(8, 17, 36, 0.32) 100%);
  pointer-events: none;
  z-index: 1;
}
.ev7-nav-item:hover .ev7-aov-bg,
.ev7-nav-item.is-active .ev7-aov-bg {
  opacity: 0.62;
  transform: scale(1.05);
}
.ev7-nav-item:hover,
.ev7-nav-item:focus-visible {
  border-color: color-mix(in srgb, var(--tab-ac, #facc15) 55%, transparent);
  color: #ffffff !important;
}
.ev7-nav-item.is-active,
.ev7-nav-item.is-active:hover {
  border-color: rgba(253, 224, 71, 0.8);
  color: #fffbeb !important;
  box-shadow: 0 6px 20px rgba(245, 158, 11, 0.22), inset 0 1px 0 rgba(254, 249, 195, 0.32);
}
.ev7-nav-item.is-active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 6px;
  bottom: 6px;
  width: 3.5px;
  border-radius: 0 99px 99px 0;
  background: linear-gradient(180deg, #fef08a, #f59e0b);
  box-shadow: 0 0 12px rgba(250, 204, 21, 0.9);
  z-index: 3;
}

.ev7-ni-ico,
.ev7-ni-copy,
.ev7-badge {
  position: relative;
  z-index: 2;
}
.ev7-ni-ico { font-size: 18px; line-height: 1; flex-shrink: 0; filter: drop-shadow(0 2px 6px rgba(0,0,0,0.65)); }
.ev7-ni-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ev7-ni-txt {
  font-size: 12.2px;
  font-weight: 900;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  color: inherit;
}
.ev7-ni-sub {
  font-size: 9.8px;
  font-weight: 700;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}
.ev7-nav-item.is-active .ev7-ni-sub {
  color: #fde68a;
}

.ev7-badge {
  font-style: normal;
  font-size: 9px;
  font-weight: 900;
  min-width: 18px;
  height: 18px;
  padding: 0 5.5px;
  border-radius: 99px;
  display: inline-grid;
  place-items: center;
  flex-shrink: 0;
}
.ev7-badge.is-alert {
  background: linear-gradient(135deg, #ef4444, #f97316);
  color: #ffffff;
  box-shadow: 0 0 10px rgba(239, 68, 68, 0.65);
}
.ev7-badge.is-live {
  background: linear-gradient(135deg, #10b981, #0ea5e9);
  color: #ecfdf5;
  box-shadow: 0 0 8px rgba(16, 185, 129, 0.5);
}
.ev7-badge.is-hot {
  background: linear-gradient(135deg, #f59e0b, #ef4444);
  color: #fffbeb;
}
.ev7-badge.is-surge {
  background: linear-gradient(135deg, #f97316, #f59e0b);
  color: #1c1002;
}
.ev7-nav-live {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-style: normal;
  font-size: 9.5px;
  font-weight: 800;
  color: #6ee7b7;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}
.ev7-led-sm {
  width: 5.5px;
  height: 5.5px;
  border-radius: 50%;
  background: #4ade80;
  box-shadow: 0 0 6px #4ade80;
  animation: ev7Blink 1.1s infinite alternate;
}
.ev7-nav-meta {
  font-style: normal;
  font-size: 12px;
  opacity: 0.85;
  flex-shrink: 0;
}

/* Đáy Sidebar: Ví Sự Kiện 2×2 + Nút Sổ Nhiệm Vụ */
.ev7-sb-foot {
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-top: 1px solid rgba(250, 204, 21, 0.16);
  background: rgba(4, 10, 23, 0.72);
}
.ev7-sb-wallet {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px;
}
.ev7-wcell {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 5px 7px;
  border-radius: 9px;
  background: rgba(11, 21, 44, 0.86);
  border: 1px solid rgba(250, 204, 21, 0.18);
  min-width: 0;
}
.ev7-wlbl {
  color: #94a3b8;
  font-weight: 700;
  font-size: 9.5px;
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.ev7-wcell b {
  color: #fef08a;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  font-weight: 900;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ev7-sb-quest-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 7px 10px;
  border-radius: 10px;
  border: 1px solid rgba(125, 211, 252, 0.28);
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.16), rgba(15, 23, 42, 0.9));
  color: #e0f2fe;
  font-size: 11.4px;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease;
}
.ev7-sb-quest-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(250, 204, 21, 0.55);
  color: #fef9c3;
}

/* ==================== CỘT PHẢI: SÂN KHẤU CUỘN MƯỢT ==================== */
.ev7-stage {
  height: 100%;
  min-height: 0;
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 18px 20px 22px;
  scrollbar-width: thin;
  scrollbar-color: rgba(250, 204, 21, 0.34) rgba(6, 11, 24, 0.4);
}
.ev7-stage::-webkit-scrollbar { width: 7px; }
.ev7-stage::-webkit-scrollbar-track { background: rgba(6, 11, 24, 0.4); border-radius: 999px; }
.ev7-stage::-webkit-scrollbar-thumb { background: linear-gradient(180deg, rgba(250, 204, 21, 0.44), rgba(56, 189, 248, 0.34)); border-radius: 999px; }

.ev7-pane { display: flex; flex-direction: column; gap: 14px; min-width: 0; }

/* ==================== SHARED COMPONENTS ==================== */
.ev7-hero-beam {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 2px;
  background: linear-gradient(90deg, transparent 0%, var(--bc, #facc15) 35%, #ffffff 50%, var(--bc, #38bdf8) 65%, transparent 100%);
  opacity: 0.9;
  pointer-events: none;
}

.ev7-intro-banner {
  padding: 9px 13px;
  border-radius: 12px;
  background: linear-gradient(90deg, rgba(14, 165, 233, 0.14), rgba(11, 22, 46, 0.88));
  border: 1px solid rgba(125, 211, 252, 0.28);
  font-size: 12px;
  line-height: 1.45;
  color: #e2e8f0;
}
.ev7-intro-banner b { color: #fef08a; }

.ev7-sec-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 2px;
}
.ev7-sec-head h3 { margin: 0; font-size: 14px; font-weight: 900; color: #f8fafc; }
.ev7-sec-head span { font-size: 11.2px; color: #94a3b8; font-weight: 600; }
.ev7-swipe-hint { display: none; }

.ev7-pill-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.ev7-live-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2.5px 9px;
  border-radius: 99px;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.03em;
  background: rgba(16, 185, 129, 0.2);
  border: 1px solid rgba(52, 211, 153, 0.6);
  color: #6ee7b7;
  white-space: nowrap;
}
.ev7-live-tag .ev7-led {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #4ade80;
  box-shadow: 0 0 8px #4ade80;
  animation: ev7Blink 1.1s infinite alternate;
}
@keyframes ev7Blink { from { opacity: 0.5; } to { opacity: 1; transform: scale(1.18); } }
.ev7-live-tag.is-surge { background: rgba(249, 115, 22, 0.24); border-color: #fb923c; color: #fed7aa; }
.ev7-live-tag.is-surge .ev7-led { background: #fb923c; box-shadow: 0 0 8px #fb923c; }
.ev7-live-tag.is-gold { background: rgba(245, 158, 11, 0.24); border-color: rgba(250, 204, 21, 0.65); color: #fef08a; }
.ev7-live-tag.is-accent {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.28), rgba(56, 189, 248, 0.26));
  border-color: rgba(254, 240, 138, 0.65);
  color: #fef9c3;
}
.ev7-live-tag.is-done { background: rgba(250, 204, 21, 0.22); border-color: #fde047; color: #fef08a; }
.ev7-live-tag.is-dim { background: rgba(51, 65, 85, 0.5); border-color: rgba(148, 163, 184, 0.35); color: #cbd5e1; }
.ev7-live-tag.is-dim .ev7-led { background: #94a3b8; box-shadow: none; animation: none; }

.ev7-clock-tag {
  font-size: 10px;
  font-weight: 900;
  padding: 2.5px 8px;
  border-radius: 99px;
  background: rgba(2, 8, 22, 0.78);
  border: 1px solid rgba(250, 204, 21, 0.38);
  color: #fde68a;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* ==================== TAB 1: ✨ NỔI BẬT (CINEMA HERO POSTER + 4 POSTER TRANH) ==================== */
.ev7-spotlight {
  position: relative;
  overflow: hidden;
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) auto;
  gap: 16px;
  align-items: center;
  min-height: 196px;
  padding: 20px 22px;
  border-radius: 22px;
  background: #071126;
  border: 1px solid rgba(250, 204, 21, 0.42);
  box-shadow: 0 20px 44px rgba(2, 8, 23, 0.56), inset 0 1px 0 rgba(254, 249, 195, 0.22);
}
.ev7-spotlight > .ev7-spot-copy,
.ev7-spotlight > .ev7-spot-rods {
  position: relative;
  z-index: 3;
}
.ev7-spot-copy {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.ev7-spot-title {
  margin: 0;
  font-size: 22.5px;
  font-weight: 900;
  line-height: 1.18;
  background: linear-gradient(95deg, #ffffff 0%, #fef08a 52%, #bae6fd 100%);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  filter: drop-shadow(0 2px 12px rgba(2, 8, 23, 0.7));
}
.ev7-spot-sub {
  margin: 0;
  font-size: 12.6px;
  line-height: 1.5;
  color: #e2e8f0;
  text-shadow: 0 1px 8px rgba(2, 6, 23, 0.78);
  max-width: 520px;
}
.ev7-spot-sub b { color: #fef08a; }
.ev7-spot-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 4px;
}

.ev7-spot-rods {
  display: flex;
  gap: 10px;
  flex-shrink: 0;
}
.ev7-spot-pedestal {
  position: relative;
  overflow: hidden;
  width: 128px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 10px 8px;
  border-radius: 16px;
  cursor: pointer;
  text-align: center;
  color: #f8fafc;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  animation: ev7Float 4.2s ease-in-out infinite;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}
.ev7-spot-pedestal.is-sr { animation-delay: -2.1s; }
.ev7-spot-pedestal:hover {
  animation-play-state: paused;
  transform: translateY(-4px) scale(1.03);
}
.ev7-spot-pedestal.is-ssr {
  background: radial-gradient(circle at 50% 25%, rgba(250, 204, 21, 0.28), rgba(6, 13, 28, 0.8) 72%);
  border: 1px solid rgba(250, 204, 21, 0.62);
  box-shadow: 0 12px 26px rgba(245, 158, 11, 0.22), inset 0 1px 0 rgba(254, 249, 195, 0.35);
}
.ev7-spot-pedestal.is-sr {
  background: radial-gradient(circle at 50% 25%, rgba(56, 189, 248, 0.28), rgba(6, 13, 28, 0.8) 72%);
  border: 1px solid rgba(56, 189, 248, 0.56);
  box-shadow: 0 12px 26px rgba(14, 165, 233, 0.2), inset 0 1px 0 rgba(186, 230, 253, 0.32);
}
.ev7-sp-tag {
  font-size: 9px;
  font-weight: 900;
  padding: 1.5px 7px;
  border-radius: 99px;
  background: rgba(2, 6, 23, 0.78);
  color: #fde047;
  letter-spacing: 0.04em;
}
.ev7-spot-pedestal.is-sr .ev7-sp-tag { color: #7dd3fc; }
.ev7-sp-vis { height: 38px; display: grid; place-items: center; }
.ev7-spot-pedestal b { font-size: 11.8px; font-weight: 900; line-height: 1.2; }
.ev7-spot-pedestal small { font-size: 9.8px; color: #cbd5e1; font-weight: 700; }

/* Lưới 4 Poster Hoạt Động Minh Họa Full-Bleed */
.ev7-act-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.ev7-act-tile {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 13px;
  min-height: 102px;
  padding: 15px 16px;
  border-radius: 18px;
  text-align: left;
  color: #f1f5f9;
  background: #071126;
  border: 1px solid color-mix(in srgb, var(--ac, #38bdf8) 42%, rgba(255, 255, 255, 0.14));
  box-shadow: 0 10px 26px rgba(2, 8, 23, 0.42);
  cursor: pointer;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
  min-width: 0;
}
.ev7-act-tile::after {
  content: '';
  position: absolute;
  top: -20%;
  bottom: -20%;
  left: -60%;
  width: 42%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.18), transparent);
  transform: skewX(-22deg);
  pointer-events: none;
  z-index: 2;
  transition: left 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}
.ev7-act-tile:hover::after { left: 130%; }
.ev7-act-tile:hover {
  transform: translateY(-3px);
  border-color: color-mix(in srgb, var(--ac, #fde047) 82%, #ffffff);
  box-shadow: 0 16px 34px rgba(2, 8, 23, 0.54), 0 0 24px color-mix(in srgb, var(--ac, #38bdf8) 26%, transparent);
}
.ev7-act-tile:hover .ev7-poster-art {
  transform: scale(1.08);
  filter: brightness(1.12);
}
.ev7-act-tile > .ev7-at-icon,
.ev7-act-tile > .ev7-at-body,
.ev7-act-tile > .ev7-at-arrow {
  position: relative;
  z-index: 3;
}
.ev7-at-icon {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  font-size: 24px;
  flex-shrink: 0;
  background: color-mix(in srgb, var(--ac, #38bdf8) 22%, rgba(4, 10, 23, 0.78));
  border: 1.5px solid color-mix(in srgb, var(--ac, #38bdf8) 58%, rgba(255, 255, 255, 0.2));
  box-shadow: 0 6px 16px rgba(2, 6, 23, 0.5), 0 0 16px color-mix(in srgb, var(--ac, #38bdf8) 28%, transparent);
  backdrop-filter: blur(8px);
}
.ev7-at-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.ev7-at-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ev7-at-top b {
  font-size: 14.2px;
  font-weight: 900;
  color: #ffffff;
  text-shadow: 0 1px 8px rgba(2, 6, 23, 0.85);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ev7-at-pill {
  font-size: 9.5px;
  font-weight: 900;
  padding: 2.5px 8px;
  border-radius: 99px;
  background: rgba(5, 11, 24, 0.82);
  border: 1px solid rgba(148, 163, 184, 0.35);
  color: #e2e8f0;
  backdrop-filter: blur(6px);
  white-space: nowrap;
  flex-shrink: 0;
}
.ev7-at-pill.is-live {
  background: rgba(16, 185, 129, 0.28);
  border-color: rgba(52, 211, 153, 0.75);
  color: #a7f3d0;
  box-shadow: 0 0 12px rgba(16, 185, 129, 0.32);
}
.ev7-at-pill.is-gold {
  background: rgba(245, 158, 11, 0.28);
  border-color: rgba(250, 204, 21, 0.68);
  color: #fef08a;
}
.ev7-at-stat {
  font-size: 11.4px;
  color: #cbd5e1;
  text-shadow: 0 1px 6px rgba(2, 6, 23, 0.8);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ev7-at-stat b { color: #fef08a; font-weight: 800; }
.ev7-mini-bar {
  height: 5.5px;
  width: 100%;
  border-radius: 99px;
  background: rgba(2, 6, 23, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.ev7-mini-bar > div {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #38bdf8, #fde047);
  transition: width 0.3s ease;
}
.ev7-mini-bar.is-pass > div {
  background: linear-gradient(90deg, #38bdf8, #a855f7, #fde047);
}
.ev7-at-arrow {
  font-size: 16px;
  font-weight: 900;
  color: rgba(254, 240, 138, 0.78);
  flex-shrink: 0;
  transition: transform 0.16s ease, color 0.16s ease;
}
.ev7-act-tile:hover .ev7-at-arrow { transform: translateX(4px); color: #fef08a; }

/* Dải Vé Sự Kiện có ảnh kho báu ánh vàng */
.ev7-pass-ribbon {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  width: 100%;
  padding: 13px 16px;
  border-radius: 16px;
  background: #081228;
  border: 1px solid rgba(250, 204, 21, 0.36);
  box-shadow: 0 10px 24px rgba(2, 8, 23, 0.38);
  color: #e2e8f0;
  text-align: left;
  cursor: pointer;
  transition: border-color 0.18s ease, transform 0.16s ease, box-shadow 0.18s ease;
}
.ev7-pass-ribbon > .ev7-pr-left,
.ev7-pass-ribbon > .ev7-pr-prog {
  position: relative;
  z-index: 3;
}
.ev7-pass-ribbon:hover {
  border-color: rgba(250, 204, 21, 0.76);
  transform: translateY(-2px);
  box-shadow: 0 14px 30px rgba(2, 8, 23, 0.48), 0 0 22px rgba(250, 204, 21, 0.18);
}
.ev7-pass-ribbon:hover .ev7-poster-art { transform: scale(1.06); }
.ev7-pass-ribbon.has-reward {
  border-color: rgba(250, 204, 21, 0.8);
  box-shadow: 0 0 22px rgba(250, 204, 21, 0.22);
}
.ev7-pr-left { display: flex; align-items: center; gap: 11px; min-width: 0; flex: 1; }
.ev7-pr-ico { font-size: 22px; flex-shrink: 0; filter: drop-shadow(0 2px 8px rgba(250, 204, 21, 0.5)); }
.ev7-pr-copy { display: flex; flex-direction: column; gap: 1.5px; min-width: 0; }
.ev7-pr-copy b { font-size: 13.5px; color: #ffffff; text-shadow: 0 1px 6px rgba(2, 6, 23, 0.8); }
.ev7-pr-copy small {
  font-size: 11.2px;
  color: #e2e8f0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ev7-pr-prog {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 190px;
}
.ev7-pr-prog .ev7-mini-bar { width: 96px; flex-shrink: 0; }
.ev7-pr-cta {
  font-size: 11.5px;
  font-weight: 900;
  padding: 4px 10px;
  border-radius: 99px;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(250, 204, 21, 0.42);
  color: #fef08a;
  white-space: nowrap;
}

/* Dải Cuối Trang: 3 Thẻ Ảnh Sự Kiện Trong Giờ Này */
.ev7-hourly-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.ev7-hr-card {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 13px;
  border-radius: 15px;
  background: #081228;
  border: 1px solid rgba(148, 163, 184, 0.24);
  color: #e2e8f0;
  text-align: left;
  cursor: pointer;
  transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
  min-width: 0;
}
.ev7-hr-card > .ev7-hr-ico,
.ev7-hr-card > .ev7-hr-copy,
.ev7-hr-card > .ev7-hr-go {
  position: relative;
  z-index: 3;
}
.ev7-hr-card:hover {
  transform: translateY(-2px);
  border-color: rgba(250, 204, 21, 0.65);
  box-shadow: 0 12px 24px rgba(2, 8, 23, 0.46);
}
.ev7-hr-card:hover .ev7-poster-art { transform: scale(1.08); }
.ev7-hr-card.is-live {
  border-color: rgba(250, 204, 21, 0.62);
  box-shadow: 0 8px 22px rgba(245, 158, 11, 0.16);
}
.ev7-hr-ico { font-size: 21px; flex-shrink: 0; filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.6)); }
.ev7-hr-copy { display: flex; flex-direction: column; gap: 1.5px; min-width: 0; flex: 1; }
.ev7-hr-k { font-size: 9.8px; font-weight: 800; color: #7dd3fc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ev7-hr-copy > b { font-size: 12.4px; color: #ffffff; text-shadow: 0 1px 6px rgba(2, 6, 23, 0.8); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ev7-hr-copy > small { font-size: 10.4px; color: #cbd5e1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ev7-hr-copy > small b { color: #fef08a; }
.ev7-hr-go { font-size: 14px; font-weight: 900; color: rgba(254, 240, 138, 0.78); flex-shrink: 0; }

/* ==================== TAB 4: 🐉 SĂN THỦY QUÁI (CINEMA RAID BANNER) ==================== */
.ev7-boss-hero {
  position: relative;
  overflow: hidden;
  padding: 20px 20px;
  border-radius: 20px;
  background: #060f24;
  border: 1.5px solid color-mix(in srgb, var(--bc) 56%, rgba(250, 204, 21, 0.2));
  box-shadow: 0 18px 40px rgba(0, 0, 0, 0.52), 0 0 28px color-mix(in srgb, var(--bc) 18%, transparent);
}
.ev7-boss-hero-grid {
  position: relative;
  z-index: 3;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  gap: 16px;
  align-items: center;
}
.ev7-boss-orb {
  position: relative;
  width: 76px;
  height: 76px;
  border-radius: 20px;
  display: grid;
  place-items: center;
  font-size: 40px;
  background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--bc) 38%, #0f172a), #030712);
  border: 2px solid color-mix(in srgb, var(--bc) 78%, #fff);
  box-shadow: 0 0 28px color-mix(in srgb, var(--bc) 48%, transparent);
  flex-shrink: 0;
}
.ev7-boss-main { display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.ev7-boss-title {
  margin: 0;
  font-size: 21px;
  font-weight: 900;
  color: #ffffff;
  text-shadow: 0 2px 12px rgba(2, 6, 23, 0.85);
}
.ev7-boss-sub { margin: 0; font-size: 12.2px; color: #e2e8f0; text-shadow: 0 1px 6px rgba(2, 6, 23, 0.85); }
.ev7-boss-sub b { color: #fef08a; }

.ev7-flow-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 14px;
  border-radius: 13px;
  background: linear-gradient(90deg, rgba(14, 165, 233, 0.12), rgba(10, 20, 42, 0.72), rgba(245, 158, 11, 0.12));
  border: 1px solid rgba(125, 211, 252, 0.22);
}
.ev7-flow-step {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.6px;
  color: #cbd5e1;
}
.ev7-flow-step b {
  color: #fde047;
  font-size: 14px;
  font-weight: 900;
}
.ev7-flow-step em { font-style: normal; color: #ffffff; font-weight: 800; }
.ev7-flow-sep { color: rgba(148, 163, 184, 0.55); font-size: 16px; font-weight: 900; }

.ev7-hp-block { display: flex; flex-direction: column; gap: 5px; margin-top: 2px; }
.ev7-hp-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11.4px;
  font-weight: 800;
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
}
.ev7-hp-head b { color: #f8fafc; font-size: 12.2px; }
.ev7-hp-track {
  position: relative;
  height: 12px;
  border-radius: 99px;
  background: rgba(2, 6, 23, 0.9);
  border: 1px solid rgba(255, 255, 255, 0.14);
  overflow: hidden;
}
.ev7-hp-fill {
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, var(--ba, #0284c7), var(--bc, #38bdf8), #fde047);
  box-shadow: 0 0 12px color-mix(in srgb, var(--bc, #38bdf8) 50%, transparent);
  transition: width 0.35s ease;
}
.ev7-hp-track.is-pass { height: 10px; }
.ev7-hp-fill.is-pass { background: linear-gradient(90deg, #38bdf8, #a855f7, #fde047); }
.ev7-hp-foot {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11.2px;
  color: #cbd5e1;
}
.ev7-hp-foot b { color: #fef08a; }
.ev7-boss-cta-col { min-width: 176px; }

.ev7-steps-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}
.ev7-step-card {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 12px;
  border-radius: 13px;
  background: rgba(10, 20, 42, 0.88);
  border: 1px solid rgba(125, 211, 252, 0.22);
}
.ev7-step-num { font-size: 17px; line-height: 1.1; color: #fde047; font-weight: 900; flex-shrink: 0; }
.ev7-step-card b { display: block; font-size: 12px; color: #ffffff; margin-bottom: 2px; }
.ev7-step-card p { margin: 0; font-size: 11px; line-height: 1.4; color: #94a3b8; }

.ev7-tip-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 13px;
  border-radius: 12px;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(250, 204, 21, 0.34);
  font-size: 12px;
  color: #fef3c7;
  line-height: 1.4;
}
.ev7-tip-bar b { color: #fde047; }

.ev7-chests-grid,
.ev7-roster-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}
.ev7-chest-card {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 11px 9px;
  border-radius: 15px;
  background: linear-gradient(165deg, rgba(12, 22, 44, 0.94), rgba(6, 12, 25, 0.98));
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: #e2e8f0;
  text-align: center;
  cursor: default;
  transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}
.ev7-chest-card.is-finale {
  background:
    linear-gradient(180deg, rgba(22, 16, 8, 0.55), rgba(6, 12, 26, 0.94) 68%),
    url('./assets/events/banner_vault.jpg') right center / cover no-repeat;
  border-color: rgba(250, 204, 21, 0.48);
}
.ev7-chest-card.is-ready {
  cursor: pointer;
  border-color: #fde047;
  box-shadow: 0 0 22px rgba(250, 204, 21, 0.38);
}
.ev7-chest-card.is-ready::after,
.ev7-tier-card.is-ready::after {
  content: '';
  position: absolute;
  top: -25%;
  bottom: -25%;
  left: 0;
  width: 42%;
  background: linear-gradient(90deg, transparent, rgba(254, 249, 195, 0.34), transparent);
  animation: ev7Sweep 4.2s ease-in-out infinite;
  pointer-events: none;
}
.ev7-chest-card.is-ready:hover { transform: translateY(-3px); }
.ev7-chest-card.is-claimed { opacity: 0.6; }
.ev7-cc-top { display: flex; flex-direction: column; align-items: center; gap: 2px; font-size: 10px; font-weight: 800; color: #94a3b8; }
.ev7-cc-lbl { color: #fde68a; font-weight: 900; font-size: 11px; }
.ev7-cc-req { color: #cbd5e1; font-size: 10.2px; }
.ev7-cc-art { height: 36px; display: grid; place-items: center; }
.ev7-cc-crown { font-size: 27px; filter: drop-shadow(0 0 10px rgba(250, 204, 21, 0.6)); }
.ev7-cc-loot { display: flex; flex-direction: column; gap: 2px; font-size: 10.6px; color: #cbd5e1; }
.ev7-cc-loot b { color: #fef08a; font-size: 11.6px; }
.ev7-cc-prog { width: 100%; height: 5px; border-radius: 99px; background: rgba(2, 6, 23, 0.8); overflow: hidden; }
.ev7-cc-prog > div { height: 100%; background: linear-gradient(90deg, #38bdf8, #fde047); }
.ev7-cc-status {
  width: 100%;
  margin-top: auto;
  padding: 5px 6px;
  border-radius: 8px;
  font-size: 10.6px;
  font-weight: 900;
  background: rgba(15, 23, 42, 0.85);
  color: #94a3b8;
}
.ev7-cc-status.go { background: linear-gradient(135deg, #fde047, #f59e0b); color: #1c1002; }
.ev7-cc-status.done { background: rgba(16, 185, 129, 0.2); color: #6ee7b7; }

.ev7-roster-card {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 11px;
  border-radius: 13px;
  background: rgba(9, 17, 36, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.18);
  min-width: 0;
}
.ev7-roster-card.is-cur {
  background: radial-gradient(circle at 85% 15%, color-mix(in srgb, var(--bc) 24%, transparent), rgba(9, 17, 36, 0.96) 65%);
  border-color: var(--bc);
}
.ev7-rc-head { display: flex; justify-content: space-between; align-items: center; }
.ev7-rc-ico { font-size: 21px; }
.ev7-rc-live { font-size: 8.8px; font-weight: 900; padding: 2px 6px; border-radius: 99px; background: #10b981; color: #022c22; }
.ev7-rc-tier { font-size: 9px; font-weight: 900; padding: 2px 6px; border-radius: 99px; background: rgba(2, 8, 22, 0.85); border: 1px solid currentColor; }
.ev7-roster-card b { font-size: 12px; color: #f8fafc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ev7-roster-card small { font-size: 10.2px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ev7-rc-meta { display: flex; justify-content: space-between; gap: 6px; font-size: 10px; font-weight: 800; color: #7dd3fc; margin-top: 3px; }
.ev7-rc-meta span:last-child { color: #fde68a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

/* ---- BOSS RARE LOOT TABLE & DROP BANNER ---- */
.ev7-boss-drop-banner {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px 13px;
  border-radius: 15px;
  background: radial-gradient(circle at 12% 0%, rgba(250, 204, 21, 0.28), transparent 58%),
              linear-gradient(145deg, rgba(24, 15, 42, 0.96), rgba(9, 14, 30, 0.98));
  border: 1.5px solid rgba(250, 204, 21, 0.72);
  box-shadow: 0 0 28px rgba(245, 158, 11, 0.26);
}
.ev7-bdb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  font-weight: 900;
  color: #fef08a;
  letter-spacing: 0.04em;
}
.ev7-bdb-head button {
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: rgba(15, 23, 42, 0.7);
  color: #cbd5e1;
  width: 22px;
  height: 22px;
  border-radius: 7px;
  cursor: pointer;
  font-size: 11px;
}
.ev7-bdb-list { display: flex; flex-wrap: wrap; gap: 8px; }
.ev7-bdb-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 12px;
  background: rgba(3, 9, 24, 0.86);
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 55%, transparent);
}
.ev7-bdb-chip.is-rod {
  background: linear-gradient(135deg, color-mix(in srgb, var(--rc, #fbbf24) 24%, rgba(12, 18, 38, 0.94)), rgba(5, 10, 24, 0.96));
  box-shadow: 0 0 18px color-mix(in srgb, var(--rc, #fbbf24) 35%, transparent);
}
.ev7-bdb-ico { font-size: 20px; line-height: 1; }
.ev7-bdb-copy { display: flex; flex-direction: column; gap: 1px; }
.ev7-bdb-rar { font-size: 9px; font-weight: 900; letter-spacing: 0.06em; }
.ev7-bdb-copy b { font-size: 12px; color: #ffffff; }
.ev7-bdb-copy small { font-size: 10px; color: #fde68a; font-weight: 700; }

.ev7-boss-loot-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 16px;
  background:
    radial-gradient(circle at 88% 0%, color-mix(in srgb, var(--bc, #38bdf8) 20%, transparent), transparent 55%),
    linear-gradient(165deg, rgba(11, 20, 42, 0.95), rgba(6, 11, 24, 0.98));
  border: 1px solid color-mix(in srgb, var(--bc, #38bdf8) 42%, rgba(250, 204, 21, 0.24));
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.36);
}
.ev7-bl-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.ev7-bl-title { display: flex; flex-direction: column; gap: 2px; }
.ev7-bl-tier {
  align-self: flex-start;
  font-size: 9.2px;
  font-weight: 900;
  letter-spacing: 0.09em;
  text-transform: uppercase;
  padding: 2px 7px;
  border-radius: 99px;
  background: color-mix(in srgb, var(--bc, #38bdf8) 20%, rgba(2, 8, 22, 0.85));
  border: 1px solid color-mix(in srgb, var(--bc, #38bdf8) 55%, transparent);
  color: #e0f2fe;
}
.ev7-bl-title h3 { margin: 2px 0 0; font-size: 14px; font-weight: 900; color: #fffbeb; }
.ev7-bl-rates { display: flex; gap: 6px; flex-wrap: wrap; }
.ev7-bl-pill {
  font-size: 10.2px;
  font-weight: 900;
  padding: 3.5px 9px;
  border-radius: 99px;
  white-space: nowrap;
}
.ev7-bl-pill.is-gold {
  background: rgba(245, 158, 11, 0.2);
  border: 1px solid rgba(250, 204, 21, 0.55);
  color: #fef08a;
}
.ev7-bl-pill.is-sky {
  background: rgba(14, 165, 233, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.44);
  color: #bae6fd;
}

.ev7-bl-rods-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(132px, 1fr));
  gap: 8px;
}
.ev7-bl-rod-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 9px 8px;
  border-radius: 13px;
  text-align: center;
  background:
    radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--rc, #38bdf8) 22%, transparent), transparent 65%),
    rgba(4, 10, 24, 0.86);
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 46%, rgba(255, 255, 255, 0.08));
}
.ev7-bl-rc-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.ev7-bl-rar {
  font-size: 9.2px;
  font-weight: 900;
  padding: 1px 6px;
  border-radius: 99px;
  border: 1px solid;
  background: rgba(2, 6, 23, 0.8);
}
.ev7-bl-pct { font-size: 11px; font-weight: 900; color: #fef08a; font-variant-numeric: tabular-nums; }
.ev7-bl-rod-vis { height: 32px; display: grid; place-items: center; }
.ev7-bl-rod-name {
  font-size: 11.4px;
  font-weight: 900;
  color: #f8fafc;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ev7-bl-rod-card small { font-size: 9.8px; color: #94a3b8; font-weight: 700; }

.ev7-bl-items-wrap { display: flex; flex-direction: column; gap: 6px; }
.ev7-bl-sub-lbl { font-size: 11px; font-weight: 800; color: #cbd5e1; }
.ev7-bl-items-row { display: flex; flex-wrap: wrap; gap: 6px; }
.ev7-bl-item-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  border-radius: 9px;
  background: rgba(3, 9, 24, 0.82);
  border: 1px solid rgba(148, 163, 184, 0.28);
  font-size: 10.8px;
  color: #e2e8f0;
}
.ev7-bl-item-chip.is-cos {
  background: linear-gradient(135deg, rgba(168, 85, 247, 0.2), rgba(15, 23, 42, 0.9));
}
.ev7-bl-item-chip i { font-style: normal; font-size: 13px; }
.ev7-bl-item-chip b { font-weight: 800; color: #f8fafc; }
.ev7-bl-item-chip small { font-size: 9.8px; font-weight: 900; color: #7dd3fc; }
.ev7-bl-note { margin: 0; font-size: 11px; color: #94a3b8; line-height: 1.42; }
.ev7-bl-note b { color: #fde68a; }

.ev7-boss-solo-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 13px;
  border-radius: 12px;
  background: rgba(9, 16, 34, 0.72);
  border: 1px dashed rgba(148, 163, 184, 0.28);
  font-size: 11.6px;
  color: #94a3b8;
}

/* ==================== TAB 5: 🗺️ MAP GIỜ VÀNG (ILLUSTRATED POSTCARDS) ==================== */
.ev7-golden-hero {
  position: relative;
  overflow: hidden;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding: 15px 17px;
  border-radius: 18px;
  background: #231105;
  border: 1.5px solid #fde047;
  box-shadow: 0 12px 30px rgba(250, 204, 21, 0.22);
}
.ev7-golden-hero > .ev7-gh-copy,
.ev7-golden-hero > button {
  position: relative;
  z-index: 3;
}
.ev7-golden-hero h3 { margin: 4px 0 2px; font-size: 15.2px; color: #fffbeb; text-shadow: 0 1px 8px rgba(0, 0, 0, 0.7); }
.ev7-golden-hero p { margin: 0; font-size: 11.8px; color: #fef3c7; }

.ev7-timed-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.ev7-timed-card {
  position: relative;
  overflow: hidden;
  min-height: 190px;
  border-radius: 18px;
  border: 1px solid rgba(255, 255, 255, 0.24);
  box-shadow: 0 14px 32px rgba(2, 8, 23, 0.48);
  transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
}
.ev7-timed-card:hover {
  transform: translateY(-2px);
  border-color: rgba(254, 240, 138, 0.65);
}
.ev7-timed-card:hover .ev7-poster-art { transform: scale(1.07); }
.ev7-timed-card.is-open {
  border-color: rgba(250, 204, 21, 0.72);
  box-shadow: 0 14px 34px rgba(2, 8, 23, 0.55), 0 0 22px rgba(250, 204, 21, 0.2);
}
.ev7-timed-scrim {
  position: absolute;
  inset: 0;
  z-index: 1;
  background: linear-gradient(105deg, rgba(4, 8, 20, 0.9) 0%, rgba(4, 8, 20, 0.7) 52%, rgba(4, 8, 20, 0.24) 100%);
}
.ev7-timed-inner {
  position: relative;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 15px 16px;
  height: 100%;
}
.ev7-timed-inner h4 { margin: 0; font-size: 16px; font-weight: 900; color: #fff; text-shadow: 0 2px 10px rgba(2, 6, 23, 0.85); }
.ev7-timed-inner p { margin: 0; font-size: 11.6px; color: #f1f5f9; line-height: 1.42; text-shadow: 0 1px 6px rgba(2, 6, 23, 0.8); max-width: 90%; }
.ev7-timed-tags { display: flex; gap: 5px; flex-wrap: wrap; }
.ev7-timed-tags span {
  font-size: 10px;
  font-weight: 900;
  padding: 2.5px 8px;
  border-radius: 8px;
  background: rgba(2, 8, 22, 0.76);
  backdrop-filter: blur(6px);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #fef08a;
}
.ev7-timed-actions { display: flex; gap: 6px; flex-wrap: wrap; margin-top: auto; padding-top: 6px; }

.ev7-salvage-card {
  position: relative;
  overflow: hidden;
  border-radius: 18px;
  background: #061228;
  border: 1px solid rgba(56, 189, 248, 0.4);
  box-shadow: 0 12px 30px rgba(2, 8, 23, 0.44);
}
.ev7-salvage-inner {
  position: relative;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 16px 18px;
}
.ev7-salvage-card.is-surge {
  --bc: #fb923c;
  border-color: rgba(251, 146, 60, 0.72);
  box-shadow: 0 12px 32px rgba(249, 115, 22, 0.22);
}
.ev7-salvage-card h3 { margin: 0; font-size: 15.2px; color: #fffbeb; text-shadow: 0 1px 8px rgba(2, 6, 23, 0.85); }
.ev7-salvage-card p { margin: 0; font-size: 11.8px; color: #e2e8f0; line-height: 1.48; max-width: 78%; text-shadow: 0 1px 6px rgba(2, 6, 23, 0.8); }
.ev7-salvage-actions { display: flex; gap: 8px; flex-wrap: wrap; padding-top: 4px; }

.ev7-world-bottom {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  gap: 11px;
}
.ev7-derby-card {
  position: relative;
  overflow: hidden;
  border-radius: 17px;
  background: #061224;
  border: 1px solid rgba(52, 211, 153, 0.42);
  box-shadow: 0 12px 26px rgba(2, 8, 23, 0.42);
}
.ev7-derby-inner {
  position: relative;
  z-index: 3;
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 14px 16px;
}
.ev7-derby-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
.ev7-derby-head h3 { margin: 4px 0 0; font-size: 14.8px; color: #fffbeb; text-shadow: 0 1px 8px rgba(2, 6, 23, 0.85); }
.ev7-derby-score { display: flex; align-items: baseline; gap: 4px; font-variant-numeric: tabular-nums; }
.ev7-derby-score b { font-size: 19px; color: #34d399; font-weight: 900; }
.ev7-derby-score span { font-size: 11.5px; color: #cbd5e1; font-weight: 700; }
.ev7-derby-bar { height: 8px; border-radius: 99px; background: rgba(2, 6, 23, 0.85); overflow: hidden; border: 1px solid rgba(255, 255, 255, 0.12); }
.ev7-derby-bar > div { height: 100%; background: linear-gradient(90deg, #10b981, #38bdf8, #fde047); transition: width 0.3s ease; }
.ev7-derby-tiers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
.ev7-dtier {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 8px 6px;
  border-radius: 11px;
  background: rgba(2, 8, 22, 0.78);
  backdrop-filter: blur(6px);
  border: 1px solid rgba(148, 163, 184, 0.24);
  color: #cbd5e1;
  cursor: default;
}
.ev7-dtier.is-ready { cursor: pointer; border-color: #fde047; background: rgba(245, 158, 11, 0.24); box-shadow: 0 0 14px rgba(250, 204, 21, 0.32); }
.ev7-dtier.is-claimed { opacity: 0.6; border-color: rgba(52, 211, 153, 0.4); }
.ev7-dt-lbl { font-size: 9.8px; font-weight: 800; color: #94a3b8; }
.ev7-dtier b { font-size: 12.5px; color: #fff; }
.ev7-dtier small { font-size: 9.8px; font-weight: 900; color: #fde68a; }

.ev7-live-pair { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
.ev7-mini-ev {
  position: relative;
  overflow: hidden;
  border-radius: 16px;
  background: #081228;
  border: 1px solid rgba(148, 163, 184, 0.24);
}
.ev7-mini-ev:hover .ev7-poster-art { transform: scale(1.07); }
.ev7-mini-inner {
  position: relative;
  z-index: 3;
  height: 100%;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 12px;
}
.ev7-mini-ev.is-live {
  border-color: color-mix(in srgb, var(--mc) 76%, transparent);
  box-shadow: 0 10px 24px color-mix(in srgb, var(--mc) 18%, transparent);
}
.ev7-me-head { display: flex; justify-content: space-between; align-items: center; gap: 4px; font-size: 10.6px; font-weight: 800; color: #94a3b8; }
.ev7-me-head b { color: #fde68a; font-variant-numeric: tabular-nums; }
.ev7-me-name { font-size: 13px; font-weight: 900; color: #ffffff; }
.ev7-me-sub { font-size: 10.8px; color: #cbd5e1; margin-bottom: auto; }

.ev7-forecast-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.ev7-fc-pill {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(9, 17, 36, 0.9);
  border: 1px solid color-mix(in srgb, var(--mc) 36%, rgba(148, 163, 184, 0.2));
  color: #e2e8f0;
  text-align: left;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease;
  min-width: 0;
}
.ev7-fc-pill:hover { transform: translateY(-1px); border-color: var(--mc); }
.ev7-fc-ico { font-size: 18px; flex-shrink: 0; }
.ev7-fc-copy { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.ev7-fc-copy b { font-size: 11.4px; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ev7-fc-copy small { font-size: 10px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.ev7-fc-time { font-size: 10.2px; font-weight: 900; color: #fde68a; font-variant-numeric: tabular-nums; flex-shrink: 0; }

.ev7-timeline-rail {
  display: flex;
  gap: 5px;
  overflow-x: auto;
  padding: 4px 2px 6px;
  scrollbar-width: thin;
}
.ev7-tl-cell {
  flex: 0 0 46px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 6px 4px;
  border-radius: 10px;
  background: rgba(9, 16, 34, 0.82);
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.ev7-tl-cell.is-now {
  background: linear-gradient(180deg, rgba(245, 158, 11, 0.34), rgba(15, 23, 42, 0.95));
  border-color: #fde047;
  box-shadow: 0 0 12px rgba(250, 204, 21, 0.32);
}
.ev7-tl-hr { font-size: 9.5px; font-weight: 900; color: #94a3b8; font-variant-numeric: tabular-nums; }
.ev7-tl-cell.is-now .ev7-tl-hr { color: #fef08a; }
.ev7-tl-icons { display: flex; gap: 2px; font-size: 12px; }

/* ==================== TAB 7: 🎁 VÉ & SHOP XU (ROYAL TREASURY BANNER) ==================== */
.ev7-pass-hero {
  position: relative;
  overflow: hidden;
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(220px, 1fr);
  gap: 16px;
  align-items: center;
  padding: 18px 20px;
  border-radius: 20px;
  --bc: #fde047;
  background: #081126;
  border: 1.5px solid rgba(250, 204, 21, 0.46);
  box-shadow: 0 18px 40px rgba(2, 8, 23, 0.52), 0 0 24px rgba(250, 204, 21, 0.14);
}
.ev7-pass-hero > .ev7-ph-left,
.ev7-pass-hero > .ev7-ph-right {
  position: relative;
  z-index: 3;
}
.ev7-ph-left { display: flex; align-items: center; gap: 13px; min-width: 0; }
.ev7-ph-orb {
  position: relative;
  width: 66px;
  height: 66px;
  border-radius: 18px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: radial-gradient(circle at 35% 30%, rgba(250, 204, 21, 0.38), #091228);
  border: 2px solid #fde047;
  box-shadow: 0 0 26px rgba(250, 204, 21, 0.44);
  font-size: 28px;
}
.ev7-ph-copy { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.ev7-ph-copy h3 { margin: 0; font-size: 15.6px; color: #fffbeb; font-weight: 900; text-shadow: 0 2px 10px rgba(2, 6, 23, 0.85); }
.ev7-ph-copy p { margin: 0; font-size: 11.6px; color: #e2e8f0; line-height: 1.42; text-shadow: 0 1px 6px rgba(2, 6, 23, 0.8); }
.ev7-ph-copy p b { color: #fef08a; }
.ev7-ph-right { display: flex; flex-direction: column; gap: 7px; }
.ev7-ph-prog-head { display: flex; justify-content: space-between; font-size: 11.2px; font-weight: 800; color: #e2e8f0; }
.ev7-ph-prog-head b { color: #fef08a; font-variant-numeric: tabular-nums; }
.ev7-ph-hint { font-size: 11.2px; color: #cbd5e1; text-align: right; }

.ev7-pass-track {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 9px;
}
.ev7-tier-card,
.ev7-shop-card {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 10px 9px;
  border-radius: 15px;
  background:
    radial-gradient(circle at 50% 12%, color-mix(in srgb, var(--rc, #38bdf8) 18%, transparent), transparent 60%),
    linear-gradient(165deg, rgba(12, 22, 44, 0.95), rgba(6, 11, 24, 0.98));
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 40%, rgba(255, 255, 255, 0.08));
  color: #e2e8f0;
  text-align: center;
  min-width: 0;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
}
.ev7-shop-card:hover:not(.is-sold) {
  transform: translateY(-2px);
  border-color: var(--rc, #fde047);
  box-shadow: 0 10px 24px rgba(2, 8, 23, 0.45);
}
.ev7-tier-card { cursor: default; }
.ev7-tier-card.is-finale {
  background: radial-gradient(circle at 50% 0%, rgba(250, 204, 21, 0.24), rgba(8, 14, 30, 0.98) 65%);
  border-color: rgba(254, 240, 138, 0.62);
}
.ev7-tier-card.is-ready {
  cursor: pointer;
  border-color: #fde047;
  box-shadow: 0 0 18px rgba(250, 204, 21, 0.34);
}
.ev7-tier-card.is-ready:hover { transform: translateY(-2px); }
.ev7-tier-card.is-claimed,
.ev7-shop-card.is-sold { opacity: 0.6; }

.ev7-tc-top,
.ev7-sc-top {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 9.8px;
  font-weight: 800;
  color: #94a3b8;
}
.ev7-tc-lv { color: #cbd5e1; font-weight: 900; }
.ev7-tc-top b { color: #fde68a; font-variant-numeric: tabular-nums; }
.ev7-sc-rar,
.ev7-tc-rar { font-size: 9.2px; font-weight: 900; color: var(--rc); letter-spacing: 0.04em; }
.ev7-tc-art { height: 42px; display: grid; place-items: center; }
.ev7-tc-emoji { font-size: 27px; line-height: 1; }
.ev7-tc-name {
  font-size: 11.8px;
  font-weight: 900;
  color: #ffffff;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ev7-tc-desc { font-size: 10.2px; color: #94a3b8; line-height: 1.3; margin-bottom: auto; }

.ev7-shop-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 9px; }
.ev7-shop-btn {
  width: 100%;
  margin-top: 4px;
  padding: 7px 8px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(2, 6, 23, 0.72);
  color: #94a3b8;
  font-size: 11px;
  font-weight: 900;
  cursor: default;
}
.ev7-shop-btn.is-buy {
  cursor: pointer;
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #1c1002;
  border-color: #fef08a;
}
.ev7-shop-btn.is-buy:hover { filter: brightness(1.06); }

/* ==================== BUTTONS ==================== */
.ev7-btn-gold,
.ev7-btn-emerald,
.ev7-btn-sky,
.ev7-btn-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 8.5px 13px;
  border-radius: 11px;
  font-size: 12.2px;
  font-weight: 900;
  cursor: pointer;
  border: 1px solid transparent;
  white-space: nowrap;
  transition: transform 0.14s ease, filter 0.14s ease;
  touch-action: manipulation;
}
.ev7-btn-gold:hover,
.ev7-btn-emerald:hover,
.ev7-btn-sky:hover,
.ev7-btn-ghost:hover { transform: translateY(-1px); filter: brightness(1.07); }
.ev7-btn-gold {
  position: relative;
  overflow: hidden;
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  color: #1c1002;
  border-color: #fef9c3;
  box-shadow: 0 6px 18px rgba(245, 158, 11, 0.36);
}
.ev7-btn-gold.is-sheen::after {
  content: '';
  position: absolute;
  top: -30%;
  bottom: -30%;
  left: 0;
  width: 38%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.65), transparent);
  animation: ev7Sweep 4.8s ease-in-out infinite;
  pointer-events: none;
}
.ev7-btn-emerald { background: linear-gradient(135deg, #34d399, #10b981); color: #052e16; }
.ev7-btn-sky { background: linear-gradient(135deg, #38bdf8, #0284c7); color: #ffffff; }
.ev7-btn-ghost { background: rgba(15, 23, 42, 0.85); border-color: rgba(148, 163, 184, 0.3); color: #e2e8f0; }
.is-lg { padding: 10.5px 15px; font-size: 13px; }
.is-sm { padding: 6px 10px; font-size: 11.2px; }
.is-full { width: 100%; }

/* ==================== LAPTOP COMPACT (<= 1060px, e.g. 1024×640) ==================== */
@media (max-width: 1060px) {
  .ev7-root { grid-template-columns: 184px minmax(0, 1fr); }
  .ev7-stage { padding: 14px 16px 18px; }
  .ev7-spotlight { padding: 15px 16px; gap: 12px; }
  .ev7-spot-title { font-size: 18.5px; }
  .ev7-spot-pedestal { width: 110px; padding: 8px 6px; }
  .ev7-boss-hero-grid { grid-template-columns: auto minmax(0, 1fr); }
  .ev7-boss-cta-col { grid-column: 1 / -1; min-width: 0; }
  .ev7-world-bottom,
  .ev7-pass-hero { grid-template-columns: 1fr; }
  .ev7-pass-track { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .ev7-shop-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (max-width: 920px) {
  .ev7-spotlight { grid-template-columns: 1fr; }
  .ev7-spot-rods { justify-content: flex-start; }
  .ev7-hourly-strip,
  .ev7-timed-grid { grid-template-columns: 1fr; }
}

/* ==================== MOBILE PORTRAIT (<= 768px, e.g. 390×844) ==================== */
@media (max-width: 768px) {
  .ev7-root {
    display: flex;
    flex-direction: column;
  }
  .ev7-sidebar {
    height: auto;
    flex-shrink: 0;
    border-right: none;
    border-bottom: 1px solid rgba(250, 204, 21, 0.22);
  }
  .ev7-sb-aov-hd { display: none; }
  .ev7-salvage-card p { max-width: 100%; }
  .ev7-timed-inner p { max-width: 100%; }
  .ev7-flow-strip { gap: 6px; padding: 8px 10px; }
  .ev7-flow-sep { display: none; }
  .ev7-nav-scroll {
    flex-direction: row;
    align-items: center;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 8px 10px 6px;
    gap: 6px;
    -webkit-overflow-scrolling: touch;
  }
  .ev7-nav-item {
    width: auto;
    flex-shrink: 0;
    min-height: 36px;
    padding: 6.5px 11px;
    font-size: 11.5px;
    border-radius: 99px;
    gap: 6px;
  }
  .ev7-ni-ico { font-size: 14px; }
  .ev7-ni-sub { display: none; }
  .ev7-nav-item.is-active::before { display: none; }

  .ev7-sb-foot {
    flex-direction: row;
    align-items: center;
    gap: 6px;
    padding: 0 10px 8px;
    border-top: none;
    background: transparent;
  }
  .ev7-sb-wallet {
    flex: 1;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 4px;
  }
  .ev7-wcell {
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 3px;
    padding: 4px 3px;
    border-radius: 8px;
  }
  .ev7-wtxt { display: none; }
  .ev7-wlbl { font-size: 10.5px; }
  .ev7-wcell b { font-size: 10.8px; }
  .ev7-sb-quest-btn {
    width: auto;
    flex-shrink: 0;
    padding: 5px 8px;
    font-size: 10.5px;
  }
  .ev7-sb-quest-btn span:last-child { display: none; }

  .ev7-stage {
    flex: 1;
    padding: 11px 11px calc(16px + env(safe-area-inset-bottom));
  }
  .ev7-pane { gap: 11px; }

  .ev7-spotlight { padding: 14px; border-radius: 16px; }
  .ev7-spot-title { font-size: 17px; }
  .ev7-spot-sub { font-size: 11.6px; }
  .ev7-spot-rods { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); width: 100%; }
  .ev7-spot-pedestal { width: 100%; }

  .ev7-act-grid { grid-template-columns: 1fr; gap: 8px; }
  .ev7-act-tile { padding: 11px 12px; gap: 10px; }
  .ev7-at-icon { width: 38px; height: 38px; font-size: 19px; border-radius: 11px; }
  .ev7-at-top b { font-size: 13px; }
  .ev7-at-stat { font-size: 11px; }

  .ev7-pass-ribbon { padding: 10px 11px; gap: 8px; }
  .ev7-pr-prog { width: 100%; justify-content: space-between; min-width: 0; }
  .ev7-pr-prog .ev7-mini-bar { flex: 1; width: auto; }

  .ev7-boss-hero { padding: 12px; border-radius: 15px; }
  .ev7-boss-hero-grid { grid-template-columns: 1fr; gap: 10px; }
  .ev7-boss-orb { width: 52px; height: 52px; font-size: 28px; border-radius: 13px; }
  .ev7-boss-title { font-size: 17px; }
  .ev7-steps-3 { grid-template-columns: 1fr; gap: 6px; }
  .ev7-chests-grid,
  .ev7-roster-grid,
  .ev7-shop-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
  .ev7-boss-loot-panel { padding: 10px; gap: 8px; }
  .ev7-bl-rods-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .ev7-bl-pill { font-size: 9.5px; padding: 2.5px 7px; white-space: normal; }
  .ev7-bl-item-chip { font-size: 10px; padding: 3px 6px; }

  .ev7-salvage-actions { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .ev7-salvage-actions > * {
    width: 100%;
    min-height: 38px;
    font-size: 10.6px;
    padding: 7px 6px;
    white-space: normal;
    text-align: center;
    line-height: 1.25;
  }
  .ev7-forecast-row { grid-template-columns: 1fr; gap: 6px; }

  .ev7-pass-hero { padding: 12px; gap: 10px; }
  .ev7-ph-orb { width: 50px; height: 50px; border-radius: 13px; }
  .ev7-ph-hint { text-align: left; }
  .ev7-swipe-hint { display: inline; color: #7dd3fc; font-size: 10.5px; }
  .ev7-pass-track {
    display: flex;
    overflow-x: auto;
    scroll-snap-type: x mandatory;
    -webkit-overflow-scrolling: touch;
    gap: 8px;
    padding: 2px 2px 8px;
  }
  .ev7-pass-track .ev7-tier-card { flex: 0 0 142px; scroll-snap-align: start; padding: 9px 8px; }
}

/* ==================== MOBILE LANDSCAPE (max-height: 500px & width >= 640px, e.g. 844×390) ==================== */
@media (max-height: 500px) and (min-width: 640px) {
  .ev7-root {
    display: grid;
    grid-template-columns: 172px minmax(0, 1fr);
  }
  .ev7-sidebar {
    height: 100%;
    border-right: 1px solid rgba(250, 204, 21, 0.2);
    border-bottom: none;
  }
  .ev7-sb-aov-hd { display: none; }
  .ev7-nav-scroll {
    flex-direction: column;
    align-items: stretch;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 6px 7px;
    gap: 4px;
  }
  .ev7-nav-item {
    width: 100%;
    padding: 6.5px 8px;
    font-size: 11px;
    border-radius: 9px;
  }
  .ev7-nav-item.is-active::before { display: block; top: 5px; bottom: 5px; }
  .ev7-ni-ico { font-size: 13.5px; }
  .ev7-ni-sub { display: none; }

  .ev7-sb-foot {
    flex-direction: column;
    gap: 4px;
    padding: 6px 7px;
    border-top: 1px solid rgba(250, 204, 21, 0.16);
    background: rgba(4, 10, 23, 0.72);
  }
  .ev7-sb-wallet {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 3px;
  }
  .ev7-wcell {
    flex-direction: row;
    justify-content: space-between;
    padding: 3px 5px;
  }
  .ev7-wtxt { display: none; }
  .ev7-wcell b { font-size: 10.5px; }
  .ev7-sb-quest-btn {
    width: 100%;
    padding: 4.5px 6px;
    font-size: 10.2px;
  }
  .ev7-sb-quest-btn span:last-child { display: inline; }

  .ev7-stage { padding: 10px 12px 14px; }
  .ev7-spotlight { grid-template-columns: minmax(0, 1.3fr) auto; padding: 12px 14px; gap: 10px; }
  .ev7-spot-title { font-size: 16px; }
  .ev7-spot-sub { font-size: 11.2px; }
  .ev7-spot-pedestal { width: 96px; padding: 7px 5px; }
  .ev7-act-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
  .ev7-hourly-strip { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
  .ev7-steps-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 7px; }
}
@media (max-height: 500px) and (max-width: 780px) {
  .ev7-root { grid-template-columns: 152px minmax(0, 1fr); }
  .ev7-spotlight { grid-template-columns: 1fr; }
  .ev7-spot-rods { justify-content: flex-start; }
  .ev7-hourly-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 390px) {
  .ev7-salvage-actions { grid-template-columns: 1fr; }
  .ev7-sb-wallet { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (pointer: coarse) {
  .ev7-bdb-head button { width: 34px; height: 34px; }
}
`;
