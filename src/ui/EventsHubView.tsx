import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { BaitVisual, RodVisual } from '../art/fishingVisuals';
import { isNight, isRaining } from '../game/clock';
import {
  EVENT_ZONE_TELEPORT,
  TIMED_MAPS_CONFIG,
  TIMED_MAP_IDS,
  formatEventCountdown,
  formatLongCountdown,
  getActiveLakeEvent,
  getGoldenTideStatus,
  getHourlyDerby,
  getTimedMapStatus,
} from '../game/config/events';
import { FISHING_ZONES } from '../game/config/fishingZones';
import {
  DUEL_NPC_MASTERS,
  DUEL_STAKES,
  EVENT_PASS_TIERS,
  EVENT_TOKEN_SHOP,
  SEA_BOSS_ROSTER,
  getActiveSeaBossSchedule,
  getDriftingSalvageWave,
  type DuelNpcMaster,
  type DuelStakeGold,
} from '../game/config/phase7Events';
import { COSMETIC_BY_ID, RARITY_COLOR, ROD_BY_ID } from '../game/config/shops';
import { claimDerbyMilestone, ensureDerbyState } from '../game/logic/life';
import {
  buildDuelOpponentFromNpc,
  buildDuelOpponentFromProfile,
  buyEventShopItem,
  claimEventPassTier,
  claimSeaBossDefeatReward,
  claimSeaBossMilestone,
  ensureDuelStats,
  ensureEventPassState,
  ensureSeaBossState,
  getActiveGoldenSpotBuff,
} from '../game/logic/phase7Events';
import {
  buyTimedMapPass,
  canClaimFreeDailyWarpPass,
  claimFreeDailyWarpPass,
} from '../game/logic/shop';
import type { DuelOpponentSpec, FishingMapId, TimedMapId } from '../game/types';
import { fmt, weekKey } from '../game/utils';
import { syncActiveCharacterToDb } from '../services/characterApi';
import { pushAllDebounced } from '../services/online';
import {
  anglerToAvatarLook,
  fetchFriendsState,
  fetchRichLeaderboard,
  type EquippedCosmeticsMap,
  type PublicAnglerSummary,
} from '../services/socialApi';
import { useGame } from '../store';
import { bus, worldInfo } from '../world/bus';
import { sfx } from '../world/sfx';
import { AvatarView } from './AvatarView';
import { CosmeticThumb } from './WardrobeView';

export type EventsHubTab = 'boss' | 'duel' | 'salvage' | 'pass';

function persistAndSync() {
  useGame.getState().saveNow();
  pushAllDebounced();
  void syncActiveCharacterToDb(useGame.getState().game);
}

function npcToAvatarLook(npc: DuelNpcMaster) {
  const cos: EquippedCosmeticsMap = {
    hat: npc.cosmetics?.hat ?? null,
    top: npc.cosmetics?.top ?? null,
    bottom: npc.cosmetics?.bottom ?? null,
    shoes: npc.cosmetics?.shoes ?? null,
    back: npc.cosmetics?.back ?? null,
    face: npc.cosmetics?.face ?? null,
    neck: npc.cosmetics?.neck ?? null,
    ear: npc.cosmetics?.ear ?? null,
    wings: npc.cosmetics?.wings ?? null,
    pet: npc.cosmetics?.pet ?? null,
  };
  return anglerToAvatarLook({
    gender: npc.gender === 'f' || npc.gender === 'female' ? 'f' : 'm',
    chibiId: npc.chibiId,
    cosmetics: cos,
  });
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

  const [tab, setTab] = useState<EventsHubTab>(initialTab ?? 'boss');
  const [stake, setStake] = useState<DuelStakeGold>(500);
  const [liveNow, setLiveNow] = useState(() => Date.now());
  const [socialChallengers, setSocialChallengers] = useState<
    { angler: PublicAnglerSummary; badge: string }[]
  >([]);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const id = window.setInterval(() => setLiveNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const currentNow = Math.max(now, liveNow);
  const wk = weekKey(currentNow);
  const bossSched = useMemo(() => getActiveSeaBossSchedule(currentNow), [currentNow]);
  const salvageWave = useMemo(() => getDriftingSalvageWave(currentNow), [currentNow]);
  const hourlyDerby = useMemo(() => getHourlyDerby(currentNow), [currentNow]);
  const frenzy = useMemo(() => getActiveLakeEvent(currentNow), [currentNow]);
  const tide = useMemo(() => getGoldenTideStatus(currentNow), [currentNow]);
  const goldenSpot = useMemo(() => getActiveGoldenSpotBuff(g, undefined, undefined, currentNow), [g, currentNow]);

  // Lazy-init trạng thái Boss, Event Pass, Duel & Derby khi mở Trung Tâm Sự Kiện
  useEffect(() => {
    const needBoss = !g.seaBoss || g.seaBoss.cycleId !== bossSched.cycleId;
    const needEp = !g.eventPass;
    const needDuel = !g.duelStats;
    const needDerby = g.derby?.hourKey !== hourlyDerby.hourKey;
    if (needBoss || needEp || needDuel || needDerby) {
      apply((st) => {
        ensureSeaBossState(st, Date.now());
        ensureEventPassState(st, Date.now());
        ensureDuelStats(st);
        ensureDerbyState(st, Date.now());
      });
    }
  }, [g.seaBoss?.cycleId, bossSched.cycleId, g.eventPass, g.duelStats, g.derby?.hourKey, hourlyDerby.hourKey, apply]);

  // Nạp Cao Thủ BXH & Bạn Bè để Thách Đấu 1v1 trực tiếp
  useEffect(() => {
    if (tab !== 'duel') return;
    let alive = true;
    void Promise.all([fetchFriendsState(g), fetchRichLeaderboard('points', wk, g)]).then(([fr, lb]) => {
      if (!alive) return;
      const seen = new Set<string>();
      const out: { angler: PublicAnglerSummary; badge: string }[] = [];
      for (const f of fr.friends) {
        if (f.isSelf || seen.has(f.userId)) continue;
        seen.add(f.userId);
        out.push({ angler: f, badge: '💚 Bạn bè' });
      }
      for (const row of lb.rows) {
        if (row.isSelf || seen.has(row.userId)) continue;
        seen.add(row.userId);
        out.push({ angler: row, badge: `🏆 #${row.rank} Tuần` });
        if (out.length >= 6) break;
      }
      setSocialChallengers(out.slice(0, 6));
    });
    return () => {
      alive = false;
    };
  }, [tab, wk]);

  // --- Read-only snapshots ---
  const boss = bossSched.boss;
  const bossState = useMemo(() => {
    if (g.seaBoss && g.seaBoss.cycleId === bossSched.cycleId) return g.seaBoss;
    return {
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
  }, [g.seaBoss, bossSched.cycleId, boss.id, boss.maxHp]);

  const bossHpPct = Math.max(0, Math.min(100, Math.round((bossState.hp / Math.max(1, bossState.maxHp)) * 100)));
  const bossClaimableCount = useMemo(() => {
    let c = 0;
    for (const m of boss.milestones) {
      const req = Math.round(bossState.maxHp * m.pct);
      if (bossState.myDamage >= req && !bossState.claimedMilestones.includes(m.index)) c++;
    }
    if (bossState.defeated && !bossState.defeatClaimed) c++;
    return c;
  }, [boss.milestones, bossState]);

  const duelStats = g.duelStats ?? {
    wins: 0,
    losses: 0,
    streak: 0,
    bestStreak: 0,
    trophies: 0,
    lastPlayedAt: 0,
  };

  const ep = g.eventPass ?? {
    seasonKey: wk.slice(0, 7),
    points: 0,
    tokens: 0,
    claimedTiers: [] as number[],
    shopBought: {} as Record<string, number>,
  };

  const passClaimableCount = useMemo(
    () => EVENT_PASS_TIERS.filter((t) => ep.points >= t.pointsReq && !ep.claimedTiers.includes(t.tier)).length,
    [ep.points, ep.claimedTiers],
  );
  const passMaxPoints = EVENT_PASS_TIERS[EVENT_PASS_TIERS.length - 1]?.pointsReq ?? 2500;
  const passPct = Math.min(100, Math.round((ep.points / Math.max(1, passMaxPoints)) * 100));

  const freePassAvail = canClaimFreeDailyWarpPass(g, currentNow);
  const hourlyState =
    g.derby?.hourKey === hourlyDerby.hourKey
      ? g.derby
      : { hourKey: hourlyDerby.hourKey, progress: 0, claimed: [] as number[] };
  const hourlyMax = hourlyDerby.tiers[2].target;
  const hourlyPct = Math.min(100, Math.round((hourlyState.progress / Math.max(1, hourlyMax)) * 100));
  const hourlyText =
    hourlyDerby.kind === 'total_kg' ? hourlyState.progress.toFixed(1) : String(Math.floor(hourlyState.progress));

  // --- Handlers ---
  const teleportToEvent = (map: FishingMapId, zoneId: number, label?: string, x?: number, y?: number) => {
    sfx.open();
    onClose?.();
    bus.emit('world_event_teleport', { map, zoneId, x, y, label });
  };

  const handleClaimBossMilestone = (index: number) => {
    const res = apply((st) => claimSeaBossMilestone(st, index, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    persistAndSync();
  };

  const handleClaimBossDefeat = () => {
    const res = apply((st) => claimSeaBossDefeatReward(st, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    persistAndSync();
  };

  const launchDuel = (opponent: DuelOpponentSpec) => {
    if (opponent.stakeGold > 0 && g.gold < opponent.stakeGold) {
      toast(`Cần ít nhất ${fmt(opponent.stakeGold)}🪙 để cược mức này (hoặc chọn Miễn phí)!`, 'err');
      return;
    }
    sfx.open();
    const nowMs = Date.now();
    const curMap = (worldInfo.map || g.player.map || 'lake') as FishingMapId;
    const zoneId = FISHING_ZONES.find((z) => z.mapId === curMap)?.id ?? 1;
    onClose?.();
    bus.emit('fishing', {
      privatePond: false,
      night: isNight(nowMs),
      rain: isRaining(nowMs),
      zoneId,
      duel: opponent,
    });
  };

  const handleClaimHourly = (tierIdx: number) => {
    const res = apply((st) => claimDerbyMilestone(st, tierIdx, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    persistAndSync();
  };

  const handleFreePass = (mapId: TimedMapId) => {
    const res = apply((st) => claimFreeDailyWarpPass(st, mapId, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    persistAndSync();
  };

  const handleBuyPass = (mapId: TimedMapId, cur: 'gold' | 'shells') => {
    const res = apply((st) => buyTimedMapPass(st, mapId, cur, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.coin();
    toast(res.msg);
    persistAndSync();
  };

  const handleClaimPassTier = (tierIdx: number) => {
    const res = apply((st) => claimEventPassTier(st, tierIdx, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    persistAndSync();
  };

  const handleBuyShop = (itemId: string) => {
    const res = apply((st) => buyEventShopItem(st, itemId, Date.now()));
    if (!res) return;
    if (!res.ok) {
      toast(res.msg, 'err');
      return;
    }
    sfx.levelUp();
    toast(res.msg);
    persistAndSync();
  };

  const curMap = (worldInfo.map || g.player.map || 'lake') as FishingMapId;
  const curMapZone = FISHING_ZONES.find((z) => z.mapId === curMap)?.id ?? 1;

  return (
    <div className="ev7-root">
      <style>{EVENTS_HUB_CSS}</style>

      {/* ================================================================= */}
      {/* TOP HEADER BAR — BRAND + 4 TABS + EVENT TOKENS                    */}
      {/* ================================================================= */}
      <header className="ev7-top-bar">
        <nav className="ev7-tabs" role="tablist" aria-label="Chế độ & sự kiện">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'boss'}
            className={`ev7-tab ${tab === 'boss' ? 'on is-boss' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('boss');
            }}
          >
            <i className="ev7-live-dot" aria-hidden="true" />
            <span>🐉 Săn Thủy Quái</span>
            {bossClaimableCount > 0 && <em className="ev7-badge">{bossClaimableCount}</em>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'duel'}
            className={`ev7-tab ${tab === 'duel' ? 'on is-duel' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('duel');
            }}
          >
            <span>⚔️ Thách Đấu 1v1</span>
            {duelStats.streak > 0 && <em className="ev7-badge is-fire">🔥{duelStats.streak}</em>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'salvage'}
            className={`ev7-tab ${tab === 'salvage' ? 'on is-salvage' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('salvage');
            }}
          >
            <span>🏴‍☠️ Kho Báu &amp; Cổng Giờ</span>
            {(goldenSpot || freePassAvail) && <em className="ev7-badge is-gold">✨</em>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'pass'}
            className={`ev7-tab ${tab === 'pass' ? 'on is-pass' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('pass');
            }}
          >
            <span>🎫 Vé Sự Kiện &amp; Shop</span>
            {passClaimableCount > 0 && <em className="ev7-badge is-emerald">{passClaimableCount}</em>}
          </button>
        </nav>

        <div className="ev7-wallet">
          <span className="ev7-cur-pill is-pts ev7-num" title="Điểm Vé Sự Kiện mùa này">
            ⭐ {fmt(ep.points)}đ
          </span>
          <span className="ev7-cur-pill is-tok ev7-num" title="Xu Sự Kiện dùng đổi đồ trong Shop">
            🎫 {fmt(ep.tokens)} Xu
          </span>
        </div>
      </header>

      {/* ================================================================= */}
      {/* TAB 1: 🐉 SĂN THỦY QUÁI (WORLD SEA BOSS RAID)                     */}
      {/* ================================================================= */}
      {tab === 'boss' && (
        <div className="ev7-body">
          {/* Radiant Boss Hero Banner */}
          <section
            className="ev7-boss-hero"
            style={{ ['--boss-col' as string]: boss.color, ['--boss-acc' as string]: boss.accent } as CSSProperties}
          >
            <div className="ev7-boss-hero-top">
              <div className="ev7-boss-id">
                <div className="ev7-boss-orb">
                  <span className="ev7-boss-big">{boss.emoji}</span>
                  <span className="ev7-boss-mini">{boss.badge}</span>
                </div>
                <div className="ev7-boss-meta">
                  <div className="ev7-boss-tags">
                    <span className="ev7-pill-live">
                      <i className="ev7-live-dot" aria-hidden="true" />
                      {bossState.defeated ? 'ĐÃ HẠ GỤC' : 'ĐANG XUẤT HIỆN'}
                    </span>
                    <span className="ev7-pill-loc">
                      📍 {boss.mapName} · {boss.zoneName}
                    </span>
                  </div>
                  <h3>{boss.name}</h3>
                  <div className="ev7-boss-sub">
                    <span>{boss.title}</span>
                    <span className="ev7-num">⚔️ Sát thương của bạn: {fmt(bossState.myDamage)} DMG ({bossState.hits} cú)</span>
                  </div>
                </div>
              </div>

              <div className="ev7-boss-cta-col">
                <div className="ev7-boss-timer ev7-num">
                  <small>Đổi Boss sau</small>
                  <b>⏱️ {formatEventCountdown(bossSched.remainingMs)}</b>
                </div>
                <button
                  type="button"
                  className="ev7-cta-primary"
                  onClick={() =>
                    teleportToEvent(
                      bossSched.mapId,
                      bossSched.zoneId,
                      boss.zoneName,
                      bossSched.teleport.x,
                      bossSched.teleport.y,
                    )
                  }
                >
                  🚀 Tới Bờ Boss
                </button>
              </div>
            </div>

            {/* Live HP Bar + 3 Milestone Ticks */}
            <div className="ev7-hp-wrap">
              <div className="ev7-hp-head ev7-num">
                <span>❤️ Sinh Lực Thủy Quái</span>
                <b>
                  {fmt(bossState.hp)} / {fmt(bossState.maxHp)} HP ({bossHpPct}%)
                </b>
              </div>
              <div className="ev7-hp-track">
                <div className="ev7-hp-fill" style={{ width: `${bossHpPct}%` }} />
                {boss.milestones.map((m) => (
                  <span
                    key={m.index}
                    className="ev7-hp-tick"
                    style={{ left: `${100 - Math.round(m.pct * 100)}%` }}
                    title={m.label}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* 4 Clickable Reward Chests (3 Milestones + 1 Defeat Chest) */}
          <section className="ev7-card">
            <div className="ev7-card-head">
              <h4>🎁 Rương Sát Thương &amp; Hạ Gục</h4>
              <span>Câu cá tại {boss.zoneName} để gây DMG</span>
            </div>

            <div className="ev7-boss-chests">
              {boss.milestones.map((m) => {
                const reqDmg = Math.round(bossState.maxHp * m.pct);
                const reached = bossState.myDamage >= reqDmg;
                const claimed = bossState.claimedMilestones.includes(m.index);
                const ready = reached && !claimed;

                return (
                  <button
                    key={m.index}
                    type="button"
                    disabled={!ready}
                    className={`ev7-chest-tile ${claimed ? 'is-claimed' : ready ? 'is-ready' : ''}`}
                    onClick={() => handleClaimBossMilestone(m.index)}
                  >
                    <div className="ev7-ct-top">
                      <b>{m.label}</b>
                      <span className="ev7-num">{fmt(reqDmg)} DMG</span>
                    </div>
                    <div className="ev7-ct-art">
                      <BaitVisual baitId={m.baitId} size={30} />
                    </div>
                    <div className="ev7-chips">
                      <span className="ev7-chip is-gold">🪙 {fmt(m.gold)}</span>
                      <span className="ev7-chip is-tok">🎫 {m.tokens}</span>
                      <span className="ev7-chip is-rare">×{m.baitQty} Mồi</span>
                    </div>
                    <span className="ev7-ct-btn">
                      {claimed ? '✅ Đã nhận' : ready ? '🎁 Nhận Ngay' : `🔒 ${fmt(bossState.myDamage)}/${fmt(reqDmg)}`}
                    </span>
                  </button>
                );
              })}

              {/* 4th Hero Chest: Defeat Boss */}
              <button
                type="button"
                disabled={!(bossState.defeated && !bossState.defeatClaimed)}
                className={`ev7-chest-tile is-hero ${
                  bossState.defeatClaimed ? 'is-claimed' : bossState.defeated ? 'is-ready' : ''
                }`}
                onClick={handleClaimBossDefeat}
              >
                <div className="ev7-ct-top">
                  <b>👑 Rương Hạ Gục</b>
                  <span>0 HP</span>
                </div>
                <div className="ev7-ct-art">
                  <span className="ev7-hero-chest-ico">🏆</span>
                </div>
                <div className="ev7-chips">
                  <span className="ev7-chip is-gold">🪙 {fmt(boss.defeatReward.gold)}</span>
                  <span className="ev7-chip is-gem">💎 {boss.defeatReward.gems}</span>
                  <span className="ev7-chip is-rare">🐉 {boss.defeatReward.bossScales} Vảy</span>
                  <span className="ev7-chip is-tok">🎫 {boss.defeatReward.tokens}</span>
                </div>
                <span className="ev7-ct-btn">
                  {bossState.defeatClaimed
                    ? '✅ Đã nhận'
                    : bossState.defeated
                      ? '👑 Nhận Kho Báu!'
                      : `🔒 Còn ${fmt(bossState.hp)} HP`}
                </span>
              </button>
            </div>
          </section>

          {/* 4-Boss Rotation Strip + Classic Boss Hunt Quick Card */}
          <div className="ev7-boss-bottom">
            <section className="ev7-card">
              <div className="ev7-card-head">
                <h4>🔄 Lịch Xoay Vòng 4 Thủy Quái (15p/lượt)</h4>
                <span>Kế tiếp: {bossSched.nextBoss.emoji} {bossSched.nextBoss.name}</span>
              </div>
              <div className="ev7-roster-4">
                {SEA_BOSS_ROSTER.map((b) => {
                  const isNow = b.id === boss.id;
                  const isNext = b.id === bossSched.nextBoss.id;
                  return (
                    <div
                      key={b.id}
                      className={`ev7-roster-pill ${isNow ? 'is-now' : isNext ? 'is-next' : ''}`}
                      style={{ ['--rc' as string]: b.color } as CSSProperties}
                    >
                      <span className="ev7-rp-ico">{b.emoji}</span>
                      <div className="ev7-rp-info">
                        <b>{b.name}</b>
                        <small>
                          {b.mapName} · V{b.zoneId}
                        </small>
                      </div>
                      <em className="ev7-rp-tag">{isNow ? '🟢 LIVE' : isNext ? '⏳ Tiếp' : `${fmt(b.maxHp)} HP`}</em>
                    </div>
                  );
                })}
              </div>
            </section>

            <aside className="ev7-classic-boss">
              <div className="ev7-cb-top">
                <span className="ev7-cb-ico">🐋</span>
                <div>
                  <b>Đấu Trường Boss Cổ Điển</b>
                  <small className="ev7-num">
                    🐉 {g.bossScales ?? 0} Vảy · 🗿 {g.bossTokens ?? 0} Lệnh
                  </small>
                </div>
              </div>
              <button
                type="button"
                className="ev7-btn-ghost is-full"
                onClick={() => {
                  sfx.open();
                  bus.emit('panel', 'bosshunt');
                }}
              >
                ⚔️ Vào Đấu Trường
              </button>
            </aside>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: ⚔️ THÁCH ĐẤU 1v1 (FISHING CLASH DUEL)                      */}
      {/* ================================================================= */}
      {tab === 'duel' && (
        <div className="ev7-body">
          {/* Top Arena Stats & Stake Picker */}
          <section className="ev7-duel-bar">
            <div className="ev7-duel-stats ev7-num">
              <span className="ev7-dstat is-trophy">🏆 {fmt(duelStats.trophies)} Cúp</span>
              <span className="ev7-dstat">
                ⚔️ {duelStats.wins}T – {duelStats.losses}B
              </span>
              <span className="ev7-dstat is-fire">
                🔥 Chuỗi ×{duelStats.streak} <small>(Max {duelStats.bestStreak})</small>
              </span>
            </div>

            <div className="ev7-stake-wrap" role="group" aria-label="Chọn mức cược vàng">
              <span className="ev7-stake-lbl">Mức cược:</span>
              {DUEL_STAKES.map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`ev7-stake-pill ev7-num ${stake === s ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setStake(s);
                  }}
                >
                  {s === 0 ? '🆓 Miễn phí' : `🪙 ${fmt(s)}`}
                </button>
              ))}
            </div>
          </section>

          {/* 6 NPC Masters Grid */}
          <section className="ev7-card">
            <div className="ev7-card-head">
              <h4>🥊 6 Cao Thủ Thách Đấu (3 Lượt · Tổng Điểm)</h4>
              <span>Thắng nhận ×2 cược + Cúp + Xu Sự Kiện</span>
            </div>

            <div className="ev7-npc-grid">
              {DUEL_NPC_MASTERS.map((npc) => {
                const rod = ROD_BY_ID[npc.rodId];
                const look = npcToAvatarLook(npc);
                return (
                  <article
                    key={npc.id}
                    className="ev7-npc-card"
                    style={{ ['--tc' as string]: npc.tierColor } as CSSProperties}
                  >
                    <div className="ev7-npc-head">
                      <span className="ev7-tier-tag">{npc.badge} {npc.tierLabel}</span>
                      <span className="ev7-pow-tag ev7-num">⚡ {npc.power.toFixed(1)}</span>
                    </div>

                    <div className="ev7-npc-mid">
                      <div className="ev7-npc-ava">
                        <AvatarView
                          look={look}
                          chibiId={npc.chibiId}
                          rodId={npc.rodId}
                          scale={2.05}
                          showWings
                          showPet
                          animate
                        />
                      </div>
                      <div className="ev7-npc-info">
                        <b title={npc.name}>{npc.name}</b>
                        <span className="ev7-npc-lv ev7-num">Lv.{npc.level} · {npc.title}</span>
                        <div className="ev7-npc-rod">
                          <RodVisual
                            rodId={npc.rodId}
                            rarity={rod?.rarity ?? 'N'}
                            width={34}
                            height={18}
                          />
                          <span>{rod?.name ?? 'Cần Tre'}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="ev7-cta-duel"
                      onClick={() => launchDuel(buildDuelOpponentFromNpc(npc.id, stake))}
                    >
                      ⚔️ Thách Đấu {stake > 0 ? `(${fmt(stake)}🪙)` : '(Tự do)'}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Social Challengers (Leaderboard & Friends) */}
          <section className="ev7-card">
            <div className="ev7-card-head">
              <h4>🌟 Thách Đấu Cao Thủ BXH &amp; Bạn Bè</h4>
              <button
                type="button"
                className="ev7-link-btn"
                onClick={() => {
                  sfx.click();
                  bus.emit('panel', 'fishrank');
                }}
              >
                🏆 Xem toàn bộ BXH →
              </button>
            </div>

            {socialChallengers.length === 0 ? (
              <div className="ev7-empty-inline">Đang tải đối thủ từ Bảng Xếp Hạng…</div>
            ) : (
              <div className="ev7-social-duel-grid">
                {socialChallengers.map(({ angler, badge }) => {
                  const rod = ROD_BY_ID[angler.rodId];
                  return (
                    <div key={angler.userId} className="ev7-sd-card">
                      <div className="ev7-sd-ava">
                        <AvatarView look={anglerToAvatarLook(angler)} chibiId={angler.chibiId} head scale={1.35} />
                      </div>
                      <div className="ev7-sd-info">
                        <div className="ev7-sd-top">
                          <b title={angler.name}>{angler.name}</b>
                          <span className="ev7-sd-badge">{badge}</span>
                        </div>
                        <small className="ev7-num">
                          Lv.{angler.level} · 🎣 {rod?.name ?? 'Cần Tre'}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="ev7-btn-duel-sm"
                        onClick={() => launchDuel(buildDuelOpponentFromProfile(angler, stake))}
                      >
                        ⚔️ Đấu
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: 🏴‍☠️ KHO BÁU & CỔNG GIỜ                                     */}
      {/* ================================================================= */}
      {tab === 'salvage' && (
        <div className="ev7-body">
          {/* Top 2-Column Row: Salvage Wave + Hourly Derby & Market Surge */}
          <div className="ev7-salvage-top">
            {/* Left: Drifting Salvage & Golden Spot */}
            <section className={`ev7-card ev7-salvage-card ${salvageWave.surgeActive ? 'is-surge' : ''}`}>
              <div className="ev7-card-head">
                <h4>🏴‍☠️ Kho Báu Trôi Dạt &amp; Chai Thư</h4>
                <span className={`ev7-surge-pill ev7-num ${salvageWave.surgeActive ? 'on' : ''}`}>
                  {salvageWave.surgeActive
                    ? `🔥 SÓNG ×2 · ${formatSecClock(salvageWave.endsInSec)}`
                    : `🌊 Đợt #${(salvageWave.waveIndex % 24) + 1} · ×2 sau ${formatSecClock(salvageWave.nextSurgeInSec)}`}
                </span>
              </div>

              <div className="ev7-chips is-left">
                <span className="ev7-chip is-gold">📦 {salvageWave.countPerMap} báu vật / map</span>
                <span className="ev7-chip is-rare">⚙️ {fmt(g.salvageParts ?? 0)} Mảnh Trục Vớt</span>
                <span className="ev7-chip is-tok">🗺️ {Math.round(salvageWave.goldenSpotChance * 100)}% mở Điểm Vàng</span>
              </div>

              {/* Golden Spot Live Banner */}
              {goldenSpot ? (
                <div className="ev7-golden-banner is-active">
                  <div>
                    <b>✨ Điểm Câu Hoàng Kim · {goldenSpot.zoneName}</b>
                    <small className="ev7-num">
                      ⏱️ Còn {formatEventCountdown(goldenSpot.until - currentNow)} · +120% SSR/MYTHIC
                    </small>
                  </div>
                  <button
                    type="button"
                    className="ev7-cta-primary is-sm"
                    onClick={() =>
                      teleportToEvent(goldenSpot.mapId, goldenSpot.zoneId, goldenSpot.zoneName)
                    }
                  >
                    🚀 Tới Điểm Vàng
                  </button>
                </div>
              ) : (
                <div className="ev7-golden-banner">
                  <div>
                    <b>✨ Săn Rương Chìm &amp; Chai Thư ven bờ</b>
                    <small>Lại gần nhấn [F] hoặc câu trúng để kích hoạt Điểm Hoàng Kim 3 phút!</small>
                  </div>
                  <button
                    type="button"
                    className="ev7-btn-sky is-sm"
                    onClick={() => teleportToEvent(curMap, curMapZone, 'Bờ Săn Báu Vật')}
                  >
                    🚀 Săn Ngay
                  </button>
                </div>
              )}

              <div className="ev7-quick-row">
                <button
                  type="button"
                  className="ev7-btn-ghost"
                  onClick={() => {
                    sfx.open();
                    bus.emit('panel', 'dredge');
                  }}
                >
                  ⚓ Trục Vớt Tàu Đắm
                </button>
                <button
                  type="button"
                  className="ev7-btn-ghost"
                  onClick={() => {
                    sfx.open();
                    bus.emit('panel', 'quests');
                  }}
                >
                  🎡 Vòng Quay &amp; Quà
                </button>
              </div>
            </section>

            {/* Right: Hourly Derby + Golden Frenzy/Tide */}
            <section className="ev7-card ev7-hourly-card">
              <div className="ev7-card-head">
                <h4>
                  {hourlyDerby.emoji} Giải Giờ: {hourlyDerby.title}
                </h4>
                <span className="ev7-em-pill ev7-num">⏱️ {formatEventCountdown(hourlyDerby.remainingMs)}</span>
              </div>

              <div className="ev7-hprog-wrap">
                <div className="ev7-hprog-top ev7-num">
                  <b>
                    {hourlyText} / {hourlyMax} {hourlyDerby.unit}
                  </b>
                  <span>{hourlyPct}%</span>
                </div>
                <div className="ev7-hprog-bar">
                  <div className="ev7-hprog-fill" style={{ width: `${hourlyPct}%` }} />
                </div>
                <div className="ev7-hchest-strip">
                  {hourlyDerby.tiers.map((t, i) => {
                    const reached = hourlyState.progress >= t.target;
                    const claimed = hourlyState.claimed.includes(t.tier);
                    const ready = reached && !claimed;
                    return (
                      <button
                        key={t.tier}
                        type="button"
                        disabled={!ready}
                        className={`ev7-mini-chest ${claimed ? 'is-claimed' : ready ? 'is-ready' : ''}`}
                        onClick={() => handleClaimHourly(t.tier)}
                        title={`${t.label} (${t.target} ${hourlyDerby.unit}): +${fmt(t.reward.gold ?? 0)}🪙 +${t.reward.gems ?? 0}💎`}
                      >
                        <span>{['🥉', '🥈', '🥇'][i]}</span>
                        <b className="ev7-num">
                          {claimed ? '✅' : ready ? 'Nhận!' : `${t.target}`}
                        </b>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="ev7-live-mini-pair">
                <div className={`ev7-mini-ev ${frenzy.active ? 'is-on' : ''}`}>
                  <div>
                    <b>⚡ Sốt Cá · V{frenzy.zoneId}</b>
                    <small className="ev7-num">
                      {frenzy.active ? `×2 Hiếm · ${formatEventCountdown(frenzy.remainingMs)}` : `Sắp mở · ${formatEventCountdown(frenzy.remainingMs)}`}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="ev7-tiny-go"
                    onClick={() => {
                      const tp = EVENT_ZONE_TELEPORT(frenzy.zoneId);
                      teleportToEvent(frenzy.mapId, frenzy.zoneId, frenzy.zoneName, tp.x, tp.y);
                    }}
                  >
                    🚀
                  </button>
                </div>

                <div className={`ev7-mini-ev ${tide.active ? 'is-on' : ''}`}>
                  <div>
                    <b>🪙 Triều Vàng +{tide.bonusPct}%</b>
                    <small className="ev7-num">
                      {tide.active ? `Bán cá lời! · ${formatEventCountdown(tide.remainingMs)}` : `Đợt sau ${tide.nextOpenLabel}`}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="ev7-tiny-go"
                    onClick={() => {
                      sfx.open();
                      bus.emit('panel', 'fishbag');
                    }}
                    title="Mở Kho Cá bán ngay"
                  >
                    🐟
                  </button>
                </div>
              </div>
            </section>
          </div>

          {/* Bottom 2-Column Row: 2 Timed Maps */}
          <section className="ev7-card">
            <div className="ev7-card-head">
              <h4>⏳ 2 Bản Đồ Khung Giờ Đặc Biệt</h4>
              <span>
                {freePassAvail ? '🎟️ Bạn có 1 Vé Miễn Phí 15p hôm nay!' : `🐚 Sò Biển hiện có: ${fmt(g.shells ?? 0)}`}
              </span>
            </div>

            <div className="ev7-timed-grid">
              {TIMED_MAP_IDS.map((tid) => {
                const cfg = TIMED_MAPS_CONFIG[tid];
                const st = getTimedMapStatus(tid, currentNow, g.mapPasses);
                return (
                  <article
                    key={tid}
                    className={`ev7-timed-card ${st.open ? 'is-open' : ''}`}
                    style={{ ['--tm-col' as string]: cfg.accent, ['--tm-sec' as string]: cfg.accentSecondary } as CSSProperties}
                  >
                    <div className="ev7-tm-head">
                      <div className="ev7-tm-title">
                        <span className="ev7-tm-ico">{cfg.emoji}</span>
                        <div>
                          <b>{cfg.name}</b>
                          <small>{cfg.scheduleText}</small>
                        </div>
                      </div>
                      <span className={`ev7-tm-status ev7-num ${st.open ? 'is-open' : ''}`}>
                        {st.open
                          ? `🟢 ${formatLongCountdown(st.remainingMs)}`
                          : `🔒 ${st.nextOpenLabel}`}
                      </span>
                    </div>

                    <div className="ev7-chips is-left">
                      <span className="ev7-chip is-rare">✨ ×{cfg.rareMult} Cá Hiếm</span>
                      <span className="ev7-chip is-tok">
                        {cfg.eventEmoji} Đột Biến ×{cfg.mutationMult}
                      </span>
                      <span className="ev7-chip is-gold">🪙 +{Math.round((cfg.goldMult - 1) * 100)}% Vàng</span>
                    </div>

                    <div className="ev7-tm-actions">
                      {st.open && (
                        <button
                          type="button"
                          className="ev7-cta-primary is-sm"
                          onClick={() =>
                            teleportToEvent(tid, cfg.entryZoneId, cfg.shortName, cfg.spawn[0], cfg.spawn[1])
                          }
                        >
                          🚀 Vào Ngay
                        </button>
                      )}
                      {freePassAvail && (
                        <button
                          type="button"
                          className="ev7-btn-emerald is-sm"
                          onClick={() => handleFreePass(tid)}
                        >
                          🎟️ Vé Miễn Phí (15p)
                        </button>
                      )}
                      <button
                        type="button"
                        className="ev7-btn-ghost is-sm ev7-num"
                        onClick={() => handleBuyPass(tid, 'gold')}
                      >
                        🪙 {fmt(cfg.passCost.gold)} (+15p)
                      </button>
                      <button
                        type="button"
                        className="ev7-btn-ghost is-sm ev7-num"
                        onClick={() => handleBuyPass(tid, 'shells')}
                      >
                        🐚 {cfg.passCost.shells} (+15p)
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: 🎫 VÉ SỰ KIỆN 10 MỐC & SHOP XU SỰ KIỆN                     */}
      {/* ================================================================= */}
      {tab === 'pass' && (
        <div className="ev7-body">
          {/* Event Pass 10 Tiers */}
          <section className="ev7-card">
            <div className="ev7-pass-head">
              <div>
                <h4>🎫 Vé Sự Kiện Mùa {ep.seasonKey} (10 Mốc)</h4>
                <div className="ev7-chips is-left">
                  <span className="ev7-chip">🐉 Boss</span>
                  <span className="ev7-chip">⚔️ 1v1</span>
                  <span className="ev7-chip">🏴‍☠️ Kho Báu</span>
                  <span className="ev7-chip">⚡ Sốt Cá</span>
                </div>
              </div>
              <div className="ev7-pass-prog ev7-num">
                <b>
                  {fmt(ep.points)} / {fmt(passMaxPoints)}đ
                </b>
                <div className="ev7-hprog-bar">
                  <div className="ev7-pass-fill" style={{ width: `${passPct}%` }} />
                </div>
              </div>
            </div>

            <div className="ev7-pass-grid">
              {EVENT_PASS_TIERS.map((tier) => {
                const reached = ep.points >= tier.pointsReq;
                const claimed = ep.claimedTiers.includes(tier.tier);
                const ready = reached && !claimed;
                const cosDef = tier.reward.cosmeticId ? COSMETIC_BY_ID[tier.reward.cosmeticId] : null;
                const rCol = RARITY_COLOR[tier.rarity] ?? '#94a3b8';

                return (
                  <button
                    key={tier.tier}
                    type="button"
                    disabled={!ready}
                    className={`ev7-tier-card rarity-glow-${tier.rarity} ${
                      claimed ? 'is-claimed' : ready ? 'is-ready' : ''
                    }`}
                    style={{ ['--rc' as string]: rCol } as CSSProperties}
                    onClick={() => handleClaimPassTier(tier.tier)}
                  >
                    <div className="ev7-tc-top ev7-num">
                      <span>Mốc {tier.tier + 1}</span>
                      <b>{fmt(tier.pointsReq)}đ</b>
                    </div>
                    <div className="ev7-tc-art">
                      {cosDef ? (
                        <CosmeticThumb kind={cosDef.kind} id={cosDef.id} size={38} />
                      ) : (
                        <span className="ev7-tc-emoji">{tier.emoji}</span>
                      )}
                    </div>
                    <b className="ev7-tc-name" title={tier.name}>
                      {tier.name}
                    </b>
                    <small className="ev7-tc-desc">{tier.rewardText}</small>
                    <span className="ev7-ct-btn">
                      {claimed ? '✅ Đã nhận' : ready ? '🎁 Nhận!' : `🔒 ${fmt(tier.pointsReq)}đ`}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Event Token Shop (8 Items) */}
          <section className="ev7-card">
            <div className="ev7-card-head">
              <h4>🛍️ Shop Đổi Xu Sự Kiện</h4>
              <span className="ev7-cur-pill is-tok ev7-num">🎫 Đang có: {fmt(ep.tokens)} Xu</span>
            </div>

            <div className="ev7-shop-grid">
              {EVENT_TOKEN_SHOP.map((item) => {
                const bought = ep.shopBought[item.id] ?? 0;
                const soldOut = item.maxBuys !== null && bought >= item.maxBuys;
                const canAfford = ep.tokens >= item.costTokens && !soldOut;
                const cosDef = item.reward.cosmeticId ? COSMETIC_BY_ID[item.reward.cosmeticId] : null;
                const rCol = RARITY_COLOR[item.rarity] ?? '#94a3b8';

                return (
                  <article
                    key={item.id}
                    className={`ev7-shop-card rarity-glow-${item.rarity} ${soldOut ? 'is-sold' : ''}`}
                    style={{ ['--rc' as string]: rCol } as CSSProperties}
                  >
                    <div className="ev7-sc-top">
                      <span className="ev7-sc-rar">{item.rarity}</span>
                      <span className="ev7-sc-lim ev7-num">
                        {item.maxBuys === null ? '♾️' : `${item.maxBuys - bought}/${item.maxBuys}`}
                      </span>
                    </div>
                    <div className="ev7-tc-art">
                      {cosDef ? (
                        <CosmeticThumb kind={cosDef.kind} id={cosDef.id} size={42} />
                      ) : (
                        <span className="ev7-tc-emoji">{item.emoji}</span>
                      )}
                    </div>
                    <b className="ev7-tc-name" title={item.name}>
                      {item.name}
                    </b>
                    <small className="ev7-tc-desc">{item.shortDesc}</small>
                    <button
                      type="button"
                      disabled={!canAfford}
                      className={`ev7-shop-btn ev7-num ${canAfford ? 'is-buy' : ''}`}
                      onClick={() => handleBuyShop(item.id)}
                    >
                      {soldOut ? '✅ Hết lượt' : `🎫 ${item.costTokens} · Đổi`}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// SCOPED CSS — ALL SELECTORS STRICTLY UNDER .ev7-root
// ============================================================================

const EVENTS_HUB_CSS = `
.ev7-root {
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: #f1f5f9;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
  min-width: 0;
  max-width: 100%;
  overflow-x: hidden;
  padding-bottom: 6px;
}

.ev7-root *,
.ev7-root *::before,
.ev7-root *::after {
  box-sizing: border-box;
}

.ev7-root .ev7-num {
  font-variant-numeric: tabular-nums;
}

/* ---------- TOP BAR ---------- */
.ev7-root .ev7-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 12px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(15, 29, 58, 0.94), rgba(8, 17, 36, 0.96));
  border: 1px solid rgba(250, 204, 21, 0.24);
  box-shadow: 0 8px 24px rgba(2, 6, 23, 0.38), inset 0 1px 0 rgba(254, 240, 138, 0.14);
}

.ev7-root .ev7-tabs {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  padding: 3px;
  border-radius: 12px;
  background: rgba(3, 8, 22, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.ev7-root .ev7-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 12px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: #cbd5e1;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.16s ease;
}

.ev7-root .ev7-tab:hover {
  color: #ffffff;
  background: rgba(148, 163, 184, 0.12);
}

.ev7-root .ev7-tab.on.is-boss {
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #ffffff;
  border-color: rgba(186, 230, 253, 0.55);
  box-shadow: 0 3px 12px rgba(14, 165, 233, 0.36);
}

.ev7-root .ev7-tab.on.is-duel {
  background: linear-gradient(135deg, #fb923c, #ea580c);
  color: #ffffff;
  border-color: rgba(254, 215, 170, 0.55);
  box-shadow: 0 3px 12px rgba(234, 88, 12, 0.36);
}

.ev7-root .ev7-tab.on.is-salvage {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #0f172a;
  border-color: rgba(254, 240, 138, 0.7);
  box-shadow: 0 3px 12px rgba(245, 158, 11, 0.35);
}

.ev7-root .ev7-tab.on.is-pass {
  background: linear-gradient(135deg, #34d399, #10b981);
  color: #052e16;
  border-color: rgba(167, 243, 208, 0.65);
  box-shadow: 0 3px 12px rgba(16, 185, 129, 0.35);
}

.ev7-root .ev7-live-dot {
  display: inline-block;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #4ade80;
  box-shadow: 0 0 8px #4ade80;
  animation: ev7Pulse 1.5s infinite;
}

@keyframes ev7Pulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.28); opacity: 0.55; }
}

.ev7-root .ev7-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  font-style: normal;
  font-size: 10px;
  font-weight: 900;
  background: #f43f5e;
  color: #ffffff;
}
.ev7-root .ev7-badge.is-fire { background: #ea580c; }
.ev7-root .ev7-badge.is-gold { background: #eab308; color: #0f172a; }
.ev7-root .ev7-badge.is-emerald { background: #10b981; color: #052e16; }
.ev7-root .ev7-tab.on.is-salvage .ev7-badge.is-gold {
  background: rgba(15, 23, 42, 0.84);
  color: #fde047;
  border: 1px solid rgba(254, 240, 138, 0.45);
}
.ev7-root .ev7-tab.on.is-pass .ev7-badge.is-emerald {
  background: rgba(5, 46, 22, 0.86);
  color: #6ee7b7;
  border: 1px solid rgba(167, 243, 208, 0.42);
}

.ev7-root .ev7-wallet {
  display: flex;
  align-items: center;
  gap: 7px;
}

.ev7-root .ev7-cur-pill {
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 900;
  white-space: nowrap;
}
.ev7-root .ev7-cur-pill.is-pts {
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.36);
  color: #bae6fd;
}
.ev7-root .ev7-cur-pill.is-tok {
  background: rgba(250, 204, 21, 0.18);
  border: 1px solid rgba(250, 204, 21, 0.44);
  color: #fef08a;
}

.ev7-root .ev7-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

/* ---------- SHARED CARD & CHIPS ---------- */
.ev7-root .ev7-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 16px;
  background: rgba(9, 18, 36, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.18);
  min-width: 0;
}

.ev7-root .ev7-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.ev7-root .ev7-card-head h4 {
  margin: 0;
  font-size: 13.5px;
  font-weight: 900;
  color: #ffffff;
}

.ev7-root .ev7-card-head span {
  font-size: 11.5px;
  font-weight: 700;
  color: #94a3b8;
}

.ev7-root .ev7-chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 5px;
}
.ev7-root .ev7-chips.is-left {
  justify-content: flex-start;
}

.ev7-root .ev7-chip {
  padding: 2.5px 7px;
  border-radius: 7px;
  font-size: 10.5px;
  font-weight: 800;
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid rgba(148, 163, 184, 0.22);
  color: #e2e8f0;
  white-space: nowrap;
}
.ev7-root .ev7-chip.is-gold { color: #fde68a; border-color: rgba(250, 204, 21, 0.34); }
.ev7-root .ev7-chip.is-gem { color: #bae6fd; border-color: rgba(56, 189, 248, 0.34); }
.ev7-root .ev7-chip.is-tok { color: #a7f3d0; border-color: rgba(52, 211, 153, 0.36); }
.ev7-root .ev7-chip.is-rare { color: #e9d5ff; border-color: rgba(192, 132, 252, 0.36); }

/* ---------- TAB 1: SEA BOSS ---------- */
.ev7-root .ev7-boss-hero {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 15px 16px;
  border-radius: 18px;
  background:
    radial-gradient(ellipse 60% 70% at 15% 20%, color-mix(in srgb, var(--boss-col) 26%, transparent), transparent 72%),
    linear-gradient(135deg, rgba(14, 28, 56, 0.96), rgba(7, 15, 34, 0.98));
  border: 1.5px solid color-mix(in srgb, var(--boss-col) 48%, transparent);
  box-shadow: 0 12px 30px rgba(2, 6, 23, 0.42);
}

.ev7-root .ev7-boss-hero-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.ev7-root .ev7-boss-id {
  display: flex;
  align-items: center;
  gap: 13px;
  min-width: 0;
}

.ev7-root .ev7-boss-orb {
  position: relative;
  width: 64px;
  height: 64px;
  border-radius: 18px;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--boss-col) 38%, #0f172a), #091326);
  border: 2px solid color-mix(in srgb, var(--boss-col) 70%, transparent);
  box-shadow: 0 0 24px color-mix(in srgb, var(--boss-col) 36%, transparent);
  flex-shrink: 0;
}

.ev7-root .ev7-boss-big { font-size: 34px; line-height: 1; }
.ev7-root .ev7-boss-mini {
  position: absolute;
  right: -5px;
  bottom: -5px;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  background: #0f172a;
  border: 1.5px solid var(--boss-col);
  display: grid;
  place-items: center;
  font-size: 13px;
}

.ev7-root .ev7-boss-meta {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.ev7-root .ev7-boss-tags {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.ev7-root .ev7-pill-live {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 900;
  background: rgba(16, 185, 129, 0.2);
  border: 1px solid rgba(52, 211, 153, 0.5);
  color: #a7f3d0;
}

.ev7-root .ev7-pill-loc {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.24);
  color: #e2e8f0;
}

.ev7-root .ev7-boss-meta h3 {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  color: #ffffff;
}

.ev7-root .ev7-boss-sub {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 12px;
  font-weight: 700;
  color: #bae6fd;
}

.ev7-root .ev7-boss-cta-col {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ev7-root .ev7-boss-timer {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding: 6px 11px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(148, 163, 184, 0.22);
}
.ev7-root .ev7-boss-timer small { font-size: 10px; color: #94a3b8; font-weight: 700; }
.ev7-root .ev7-boss-timer b { font-size: 15px; color: #fef08a; font-weight: 900; }

.ev7-root .ev7-hp-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ev7-root .ev7-hp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 800;
  color: #cbd5e1;
}
.ev7-root .ev7-hp-head b { color: #ffffff; }

.ev7-root .ev7-hp-track {
  position: relative;
  height: 14px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.14);
  overflow: hidden;
}

.ev7-root .ev7-hp-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--boss-acc, #0284c7), var(--boss-col, #38bdf8), #fef08a);
  transition: width 0.35s ease;
}

.ev7-root .ev7-hp-tick {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: rgba(255, 255, 255, 0.55);
  pointer-events: none;
}

.ev7-root .ev7-boss-chests {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}

.ev7-root .ev7-chest-tile {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  padding: 10px 8px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: #e2e8f0;
  cursor: default;
  transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}

.ev7-root .ev7-chest-tile.is-hero {
  border-color: rgba(250, 204, 21, 0.38);
  background: linear-gradient(180deg, rgba(250, 204, 21, 0.14), rgba(15, 23, 42, 0.88));
}

.ev7-root .ev7-chest-tile.is-ready {
  cursor: pointer;
  border-color: rgba(250, 204, 21, 0.78);
  box-shadow: 0 0 18px rgba(250, 204, 21, 0.26);
}
.ev7-root .ev7-chest-tile.is-ready:hover {
  transform: translateY(-2px);
}
.ev7-root .ev7-chest-tile.is-claimed {
  opacity: 0.72;
  border-color: rgba(52, 211, 153, 0.36);
}

.ev7-root .ev7-ct-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11.5px;
}
.ev7-root .ev7-ct-top b { color: #ffffff; }
.ev7-root .ev7-ct-top span { color: #94a3b8; font-weight: 800; }

.ev7-root .ev7-ct-art {
  height: 34px;
  display: grid;
  place-items: center;
}
.ev7-root .ev7-hero-chest-ico { font-size: 28px; line-height: 1; }

.ev7-root .ev7-ct-btn {
  width: 100%;
  margin-top: auto;
  text-align: center;
  padding: 5px 6px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 900;
  background: rgba(2, 6, 23, 0.56);
  color: #94a3b8;
}
.ev7-root .is-ready .ev7-ct-btn {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #0f172a;
}
.ev7-root .is-claimed .ev7-ct-btn {
  color: #6ee7b7;
}

.ev7-root .ev7-boss-bottom {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 232px;
  gap: 10px;
  align-items: stretch;
}

.ev7-root .ev7-roster-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 7px;
}

.ev7-root .ev7-roster-pill {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 9px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.ev7-root .ev7-roster-pill.is-now {
  border-color: var(--rc);
  background: color-mix(in srgb, var(--rc) 18%, rgba(15, 23, 42, 0.92));
}
.ev7-root .ev7-rp-ico { font-size: 20px; line-height: 1; }
.ev7-root .ev7-rp-info b { display: block; font-size: 11.5px; color: #ffffff; }
.ev7-root .ev7-rp-info small { font-size: 10px; color: #94a3b8; }
.ev7-root .ev7-rp-tag {
  font-style: normal;
  font-size: 10px;
  font-weight: 900;
  color: #cbd5e1;
}
.ev7-root .ev7-roster-pill.is-now .ev7-rp-tag { color: #6ee7b7; }

.ev7-root .ev7-classic-boss {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
  padding: 13px;
  border-radius: 16px;
  background: linear-gradient(160deg, rgba(88, 28, 135, 0.28), rgba(9, 18, 36, 0.92));
  border: 1px solid rgba(192, 132, 252, 0.34);
}
.ev7-root .ev7-cb-top { display: flex; align-items: center; gap: 9px; }
.ev7-root .ev7-cb-ico { font-size: 26px; }
.ev7-root .ev7-cb-top b { display: block; font-size: 12.5px; color: #ffffff; }
.ev7-root .ev7-cb-top small { font-size: 11px; color: #d8b4fe; font-weight: 700; }

/* ---------- TAB 2: 1v1 DUEL ---------- */
.ev7-root .ev7-duel-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 15px;
  background: linear-gradient(90deg, rgba(234, 88, 12, 0.2), rgba(9, 18, 36, 0.92));
  border: 1px solid rgba(251, 146, 60, 0.38);
}

.ev7-root .ev7-duel-stats {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ev7-root .ev7-dstat {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 900;
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.22);
  color: #f8fafc;
}
.ev7-root .ev7-dstat.is-trophy { color: #fde68a; border-color: rgba(250, 204, 21, 0.42); }
.ev7-root .ev7-dstat.is-fire { color: #fdba74; border-color: rgba(251, 146, 60, 0.44); }
.ev7-root .ev7-dstat small { color: #94a3b8; font-weight: 700; }

.ev7-root .ev7-stake-wrap {
  display: flex;
  align-items: center;
  gap: 5px;
}
.ev7-root .ev7-stake-lbl { font-size: 11.5px; font-weight: 800; color: #cbd5e1; margin-right: 2px; }
.ev7-root .ev7-stake-pill {
  padding: 5px 10px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.78);
  color: #cbd5e1;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
}
.ev7-root .ev7-stake-pill.on {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #0f172a;
  border-color: rgba(254, 240, 138, 0.72);
}

.ev7-root .ev7-npc-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.ev7-root .ev7-npc-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 11px;
  border-radius: 14px;
  background: linear-gradient(180deg, color-mix(in srgb, var(--tc) 14%, rgba(15, 23, 42, 0.9)), rgba(8, 15, 32, 0.94));
  border: 1px solid color-mix(in srgb, var(--tc) 38%, transparent);
  min-width: 0;
  transition: transform 0.15s ease, border-color 0.15s ease;
}
.ev7-root .ev7-npc-card:hover {
  transform: translateY(-2px);
  border-color: var(--tc);
}

.ev7-root .ev7-npc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.ev7-root .ev7-tier-tag {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 900;
  color: var(--tc);
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid color-mix(in srgb, var(--tc) 45%, transparent);
}

.ev7-root .ev7-pow-tag {
  font-size: 11px;
  font-weight: 900;
  color: #fde68a;
}

.ev7-root .ev7-npc-mid {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.ev7-root .ev7-npc-ava {
  width: 68px;
  height: 76px;
  border-radius: 12px;
  background: radial-gradient(circle at 50% 65%, color-mix(in srgb, var(--tc) 22%, transparent), rgba(2, 6, 23, 0.72));
  border: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  overflow: hidden;
  flex-shrink: 0;
}

.ev7-root .ev7-npc-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1;
}

.ev7-root .ev7-npc-info b {
  font-size: 13.5px;
  font-weight: 900;
  color: #ffffff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ev7-root .ev7-npc-lv {
  font-size: 11px;
  font-weight: 700;
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ev7-root .ev7-npc-rod {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 2px;
  font-size: 11px;
  font-weight: 700;
  color: #cbd5e1;
}

.ev7-root .ev7-cta-duel {
  width: 100%;
  padding: 7px 10px;
  border-radius: 10px;
  border: 1px solid rgba(254, 215, 170, 0.55);
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #fffbeb;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
  transition: filter 0.14s ease, transform 0.14s ease;
}
.ev7-root .ev7-cta-duel:hover { filter: brightness(1.08); transform: translateY(-1px); }

.ev7-root .ev7-social-duel-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}

.ev7-root .ev7-sd-card {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 10px;
  border-radius: 12px;
  background: rgba(15, 28, 52, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.18);
  min-width: 0;
}

.ev7-root .ev7-sd-ava {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: rgba(2, 6, 23, 0.7);
  border: 1px solid rgba(56, 189, 248, 0.36);
  display: grid;
  place-items: center;
  overflow: hidden;
  flex-shrink: 0;
}

.ev7-root .ev7-sd-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}
.ev7-root .ev7-sd-top { display: flex; align-items: center; gap: 5px; min-width: 0; }
.ev7-root .ev7-sd-top b {
  font-size: 12.5px;
  color: #ffffff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ev7-root .ev7-sd-badge {
  font-size: 9.5px;
  font-weight: 900;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.18);
  color: #bae6fd;
  white-space: nowrap;
}
.ev7-root .ev7-sd-info small {
  font-size: 10.5px;
  color: #94a3b8;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ev7-root .ev7-btn-duel-sm {
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid rgba(251, 146, 60, 0.52);
  background: rgba(234, 88, 12, 0.26);
  color: #ffedd5;
  font-size: 11.5px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
}
.ev7-root .ev7-btn-duel-sm:hover { background: rgba(234, 88, 12, 0.45); }

/* ---------- TAB 3: SALVAGE & TIMED MAPS ---------- */
.ev7-root .ev7-salvage-top {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
  gap: 10px;
}

.ev7-root .ev7-salvage-card.is-surge {
  border-color: rgba(249, 115, 22, 0.55);
  box-shadow: inset 0 1px 0 rgba(253, 186, 116, 0.24);
}

.ev7-root .ev7-surge-pill {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 900;
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.25);
  color: #cbd5e1;
}
.ev7-root .ev7-surge-pill.on {
  background: rgba(249, 115, 22, 0.25);
  border-color: rgba(251, 146, 60, 0.65);
  color: #fed7aa;
}

.ev7-root .ev7-golden-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.2);
}
.ev7-root .ev7-golden-banner.is-active {
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.24), rgba(15, 23, 42, 0.86));
  border-color: rgba(250, 204, 21, 0.62);
}
.ev7-root .ev7-golden-banner b { display: block; font-size: 12.5px; color: #fef08a; }
.ev7-root .ev7-golden-banner small { font-size: 11px; color: #cbd5e1; font-weight: 600; }

.ev7-root .ev7-quick-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ev7-root .ev7-em-pill {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 900;
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.44);
  color: #a7f3d0;
}

.ev7-root .ev7-hprog-wrap {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.ev7-root .ev7-hprog-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  color: #a7f3d0;
}
.ev7-root .ev7-hprog-bar {
  height: 9px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.18);
  overflow: hidden;
}
.ev7-root .ev7-hprog-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #10b981, #34d399);
}
.ev7-root .ev7-pass-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #38bdf8, #34d399, #fde047);
}

.ev7-root .ev7-hchest-strip {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.ev7-root .ev7-mini-chest {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 5px 6px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(15, 23, 42, 0.72);
  color: #cbd5e1;
  font-size: 11.5px;
  cursor: default;
}
.ev7-root .ev7-mini-chest.is-ready {
  cursor: pointer;
  background: linear-gradient(135deg, #34d399, #10b981);
  color: #052e16;
  border-color: rgba(167, 243, 208, 0.7);
}
.ev7-root .ev7-mini-chest.is-claimed { opacity: 0.65; }

.ev7-root .ev7-live-mini-pair {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}
.ev7-root .ev7-mini-ev {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 7px 9px;
  border-radius: 11px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.ev7-root .ev7-mini-ev.is-on {
  border-color: rgba(250, 204, 21, 0.5);
  background: rgba(250, 204, 21, 0.12);
}
.ev7-root .ev7-mini-ev b { display: block; font-size: 11.5px; color: #ffffff; }
.ev7-root .ev7-mini-ev small { font-size: 10px; color: #cbd5e1; }
.ev7-root .ev7-tiny-go {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  border: 1px solid rgba(250, 204, 21, 0.4);
  background: rgba(250, 204, 21, 0.18);
  cursor: pointer;
  flex-shrink: 0;
}

.ev7-root .ev7-timed-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.ev7-root .ev7-timed-card {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px 13px;
  border-radius: 15px;
  background: linear-gradient(145deg, color-mix(in srgb, var(--tm-col) 18%, rgba(12, 22, 46, 0.94)), rgba(8, 15, 32, 0.96));
  border: 1px solid color-mix(in srgb, var(--tm-col) 40%, transparent);
}
.ev7-root .ev7-timed-card.is-open {
  border-color: var(--tm-col);
  box-shadow: 0 0 18px color-mix(in srgb, var(--tm-col) 22%, transparent);
}

.ev7-root .ev7-tm-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ev7-root .ev7-tm-title { display: flex; align-items: center; gap: 9px; min-width: 0; }
.ev7-root .ev7-tm-ico { font-size: 26px; line-height: 1; }
.ev7-root .ev7-tm-title b { display: block; font-size: 14px; color: #ffffff; }
.ev7-root .ev7-tm-title small { font-size: 10.5px; color: #cbd5e1; }

.ev7-root .ev7-tm-status {
  padding: 4px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 900;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.24);
  color: #cbd5e1;
  white-space: nowrap;
}
.ev7-root .ev7-tm-status.is-open {
  background: rgba(16, 185, 129, 0.22);
  border-color: rgba(52, 211, 153, 0.56);
  color: #a7f3d0;
}

.ev7-root .ev7-tm-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

/* ---------- TAB 4: EVENT PASS & SHOP ---------- */
.ev7-root .ev7-pass-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.ev7-root .ev7-pass-head h4 { margin: 0 0 6px; font-size: 14px; color: #ffffff; }
.ev7-root .ev7-pass-prog {
  min-width: 220px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  text-align: right;
  font-size: 12px;
  color: #fde68a;
}

.ev7-root .ev7-pass-grid {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 8px;
}

.ev7-root .ev7-tier-card,
.ev7-root .ev7-shop-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 9px 8px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.8);
  border: 1px solid color-mix(in srgb, var(--rc, #94a3b8) 42%, transparent);
  color: #e2e8f0;
  text-align: center;
  min-width: 0;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.ev7-root .ev7-tier-card { cursor: default; }
.ev7-root .ev7-tier-card.is-ready {
  cursor: pointer;
  border-color: #fde047;
  box-shadow: 0 0 16px rgba(250, 204, 21, 0.28);
}
.ev7-root .ev7-tier-card.is-ready:hover { transform: translateY(-2px); }
.ev7-root .ev7-tier-card.is-claimed,
.ev7-root .ev7-shop-card.is-sold { opacity: 0.68; }

.ev7-root .ev7-tc-top,
.ev7-root .ev7-sc-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10.5px;
  font-weight: 800;
  color: #94a3b8;
}
.ev7-root .ev7-tc-top b { color: #fde68a; }
.ev7-root .ev7-sc-rar {
  color: var(--rc);
  font-weight: 900;
}

.ev7-root .ev7-tc-art {
  height: 40px;
  display: grid;
  place-items: center;
}
.ev7-root .ev7-tc-emoji { font-size: 28px; line-height: 1; }

.ev7-root .ev7-tc-name {
  font-size: 12px;
  font-weight: 900;
  color: #ffffff;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ev7-root .ev7-tc-desc {
  font-size: 10.5px;
  color: #cbd5e1;
  line-height: 1.3;
}

.ev7-root .ev7-shop-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}

.ev7-root .ev7-shop-btn {
  width: 100%;
  margin-top: auto;
  padding: 6px 8px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(2, 6, 23, 0.6);
  color: #94a3b8;
  font-size: 11.5px;
  font-weight: 900;
  cursor: default;
}
.ev7-root .ev7-shop-btn.is-buy {
  cursor: pointer;
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #0f172a;
  border-color: rgba(254, 240, 138, 0.72);
}
.ev7-root .ev7-shop-btn.is-buy:hover { filter: brightness(1.06); }

/* ---------- SHARED BUTTONS ---------- */
.ev7-root .ev7-cta-primary,
.ev7-root .ev7-btn-emerald,
.ev7-root .ev7-btn-sky,
.ev7-root .ev7-btn-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 8px 14px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 900;
  cursor: pointer;
  border: 1px solid transparent;
  white-space: nowrap;
  transition: transform 0.14s ease, filter 0.14s ease, border-color 0.14s ease;
}
.ev7-root .is-sm { padding: 6px 10px; font-size: 11.5px; }
.ev7-root .is-full { width: 100%; }

.ev7-root .ev7-cta-primary {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #0f172a;
  box-shadow: 0 5px 16px rgba(245, 158, 11, 0.34);
}
.ev7-root .ev7-cta-primary:hover { filter: brightness(1.06); transform: translateY(-1px); }

.ev7-root .ev7-btn-emerald {
  background: linear-gradient(135deg, #34d399, #10b981);
  color: #052e16;
}
.ev7-root .ev7-btn-sky {
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  color: #ffffff;
}
.ev7-root .ev7-btn-ghost {
  background: rgba(15, 23, 42, 0.8);
  border-color: rgba(148, 163, 184, 0.26);
  color: #e2e8f0;
}
.ev7-root .ev7-btn-ghost:hover { border-color: #38bdf8; color: #ffffff; }

.ev7-root .ev7-link-btn {
  border: none;
  background: transparent;
  color: #7dd3fc;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}
.ev7-root .ev7-empty-inline {
  padding: 12px;
  text-align: center;
  font-size: 12px;
  color: #94a3b8;
}

/* ---------- RESPONSIVE ---------- */
@media (max-width: 980px) {
  .ev7-root .ev7-boss-bottom,
  .ev7-root .ev7-salvage-top,
  .ev7-root .ev7-timed-grid {
    grid-template-columns: 1fr;
  }
  .ev7-root .ev7-npc-grid,
  .ev7-root .ev7-social-duel-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .ev7-root .ev7-pass-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .ev7-root .ev7-shop-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 680px) {
  .ev7-root .ev7-tabs {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
    padding-bottom: 2px;
  }
  .ev7-root .ev7-tabs::-webkit-scrollbar { display: none; }
  .ev7-root .ev7-tabs > * { flex: 0 0 auto; white-space: nowrap; min-height: 36px; }
  .ev7-root .ev7-stake-wrap,
  .ev7-root .ev7-golden-banner,
  .ev7-root .ev7-tm-head,
  .ev7-root .ev7-boss-cta-col {
    flex-wrap: wrap;
  }
  .ev7-root .ev7-pass-prog {
    min-width: 0;
    width: 100%;
    text-align: left;
  }
  .ev7-root .ev7-tiny-go {
    width: 34px;
    height: 34px;
  }
  .ev7-root .ev7-boss-chests,
  .ev7-root .ev7-roster-4,
  .ev7-root .ev7-pass-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .ev7-root .ev7-npc-grid,
  .ev7-root .ev7-social-duel-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 440px) {
  .ev7-root .ev7-live-mini-pair,
  .ev7-root .ev7-boss-chests,
  .ev7-root .ev7-roster-4,
  .ev7-root .ev7-pass-grid,
  .ev7-root .ev7-shop-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-height: 500px) {
  .ev7-root .ev7-tabs {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .ev7-root .ev7-tabs::-webkit-scrollbar { display: none; }
  .ev7-root .ev7-tabs > * { flex: 0 0 auto; }
}
`;
