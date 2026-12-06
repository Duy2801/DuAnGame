import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { isNight } from '../game/clock';
import { getEffectiveWeather } from '../game/config/weather';
import {
  FISHING_DEPTHS,
  FISHING_DEPTH_LIST,
  checkBaitAffinity,
  getActiveMicroEvent,
  getFishBehavior,
} from '../game/config/fishingFeatures';
import {
  consumeChumBucket,
  getBoatStats,
  getWorldMasteryBuffs,
  grantMidReelTreasure,
  type MidReelTreasureLoot,
} from '../game/logic/fishingFeatures';
import { buffValue } from '../game/logic/buffs';
import { ITEMS } from '../game/config/farm';
import { BITE_MAX_SEC, BITE_MIN_SEC, SIZE_TIERS, fishKg, sizeTierOf } from '../game/config/life';
import { getCurrentSeason } from '../game/config/seasons';
import {
  ALL_FISH_SPECIES,
  FISHING_ZONES,
  FISH_BY_ID as SPECIES_BY_ID,
  ZONE_BY_ID,
} from '../game/config/fishingZones';
import {
  FISH_MUTATIONS,
  MAP_DISPLAY_NAME,
  formatEventCountdown,
  formatLongCountdown,
  getActiveLakeEvent,
  getGoldenTideStatus,
  getTimedMapStatus,
  isTimedMap,
} from '../game/config/events';
import { DUEL_ROUNDS, getActiveSeaBossSchedule, type BossBonusDropEntry } from '../game/config/phase7Events';
import {
  applySeaBossCatchDamage,
  formatBossBonusDropsSummary,
  getActiveGoldenSpotBuff,
  resolveDuelMatch,
  rollDuelOpponentCatch,
  scoreDuelCatch,
  type DuelMatchResolution,
  type DuelOpponentCatchRoll,
} from '../game/logic/phase7Events';
import { ROOM_BLESSING_BY_ID, getPartyBonusSummary } from '../game/config/phase8Features';
import {
  getActivePetFishingBonuses,
  getActiveRoomBlessing,
  getEquippedBoat,
} from '../game/logic/phase8Features';
import {
  BAITS,
  RARITY_COLOR,
  getRareTier,
  getSizeTier,
  type RodDef,
} from '../game/config/shops';
import { earnGold, itemCount } from '../game/logic/core';
import {
  BOBBER_SNAP_DURABILITY_WEAR,
  LINE_SNAP_DURABILITY_WEAR,
  REEL_SNAP_DURABILITY_WEAR,
} from '../game/config/rodUpgrade';
import {
  damageBobberDurability,
  damageReelDurability,
  damageRodDurability,
  getBobberStatus,
  getReelStatus,
  getRodStatus,
  type RodWearOutcome,
  type TackleWearOutcome,
} from '../game/logic/rodUpgrade';
import {
  activeTackle,
  catchFish,
  effectiveFishSellGold,
  getComboBonus,
  lineSnapChance,
  recordServerCatch,
  resetFishingCombo,
  resolveSnagJunkCatch,
  rollFish,
  sellFish,
  spendBait,
  type CastInfo,
  type CatchResult,
  type FishOvertakeInfo,
  type FishRoll,
  type ServerCatchResult,
} from '../game/logic/life';
import { summarizeRodEnchantLines } from '../game/config/enchants';
import {
  pickDoubleCatchBonusFish,
  pickPredatorAmbushFish,
  rollCastEncounter,
  shouldTriggerDoubleCatch,
  type CastEncounterPlan,
} from '../game/config/fishingEncounters';
import { downloadMomentPostcard, recordTrophyMoment, togglePinMoment } from '../game/logic/moments';
import { resolveProfileChibiId } from '../game/logic/player';
import type { FishingDepthId, TrophyMoment, WorldSeaBossState } from '../game/types';
import {
  FISH_RARITY_COLOR,
  FISH_RARITY_NAME,
  fishFinish,
  fishStart,
  itemInfo,
  refreshChest,
  removeFishFromChestIfPresent,
  useChest,
  useServerFishing,
  type FishFinishResult,
} from '../services/fishingApi';
import {
  broadcastCatchAlert,
  broadcastLiveDuelCatch,
  broadcastSeaBossHit,
  clearActiveLiveDuel,
  pushAll,
  reportPartyCatch,
  useOnline,
} from '../services/online';
import { useGame } from '../store';
import { bus, worldInfo, type FishingRequest, type FishFxEvent } from '../world/bus';
import { TIER_COLOR, TITLE_BY_ID } from '../game/config/titles';
import { sfx } from '../world/sfx';
import { heroLook } from '../art/heroLook';
import {
  BaitVisual,
  BobberVisual,
  ReelVisual,
  RodEnchantBadge,
  RodVisual,
  SplashBurstSvg,
  WORLD_FISHING_META,
  ZoneFishingBackdrop,
  ZoneWaterTrackArt,
  getZoneFishingTheme,
} from '../art/fishingVisuals';
import {
  CatchShowcaseCard,
  DuelArenaHeader,
  DuelResultOverlay,
  FishingPhase7Styles,
  SeaBossRaidBanner,
  type DuelRoundEntry,
  type SeaBossLastHit,
} from './FishingPhase7Widgets';

type Phase = 'bait' | 'aim' | 'cast' | 'wait' | 'bite' | 'reel' | 'land' | 'win' | 'lose';

interface ServerCast {
  castId: string;
  difficulty: number;
  zone: number;
  slow: number;
}

type ServerCatch = Extract<FishFinishResult, { caught: true }>;

interface HitPop {
  seq: number;
  kind: 'hit' | 'miss' | 'perfect';
  xPct: number;
  label?: string;
}

const fmtSec = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, '0')}`;

// Bộ gọi âm thanh câu cá sắc nét (không trùng lặp với Phaser, dùng procedural SFX mới!)
const audio = {
  castWhoosh: () => sfx.castWhoosh(),
  waterPlop: () => sfx.waterPlop(),
  biteSplash: () => sfx.biteSplash(),
  reelClick: (t = 0.35) => sfx.reelClick(t),
  reelHit: (combo = 1, deadCenter = false) => (deadCenter ? sfx.centerHit(combo) : (sfx.reelClick(0.45), sfx.coin())),
  perfectHook: () => sfx.perfectHook(),
  treasure: () => sfx.treasureChest(),
  bottle: () => sfx.bottlePop(),
  comboMilestone: () => {
    sfx.coin();
    window.setTimeout(() => sfx.levelUp(), 95);
  },
  rarityCatch: (rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'mythic', mutated = false) =>
    sfx.rarityCatch(rarity, mutated),
  snap: () => sfx.lineSnap(),
};

const FishingGameStyles = memo(function FishingGameStyles() {
  return <style>{FISHING_GAME_CSS}</style>;
});

const SWEET_MIN = 0.81;
const SWEET_MAX = 0.89;

function getBiteTimings(rarity: string, perfectMsBonus: number): { windowMs: number; perfectMs: number } {
  switch (rarity) {
    case 'mythic':
      return { windowMs: 580, perfectMs: 180 + perfectMsBonus };
    case 'legendary':
      return { windowMs: 640, perfectMs: 200 + perfectMsBonus };
    case 'epic':
      return { windowMs: 710, perfectMs: 225 + perfectMsBonus };
    case 'rare':
      return { windowMs: 790, perfectMs: 255 + perfectMsBonus };
    default:
      return { windowMs: 880, perfectMs: 285 + perfectMsBonus };
  }
}

const RECOMMENDED_ROD_TIER: Record<number, { label: string; color: string }> = {
  1: { label: 'N', color: RARITY_COLOR.N },
  2: { label: 'R', color: RARITY_COLOR.R },
  3: { label: 'R+', color: '#60a5fa' },
  4: { label: 'SR', color: RARITY_COLOR.SR },
  5: { label: 'SSR', color: RARITY_COLOR.SSR },
  6: { label: 'UR', color: RARITY_COLOR.UR },
  7: { label: 'MYTHIC', color: RARITY_COLOR.MYTHIC },
};

/** Quy đổi phẩm cấp & sức mạnh Cần Câu sang thang Cấp 1–7 khớp với recommendedRodLevel của 22 vùng */
function getRodPowerLevel(rod: RodDef): number {
  switch (rod.rarity) {
    case 'MYTHIC':
      return 7;
    case 'UR':
      return 6;
    case 'SSR':
      return 5;
    case 'SR':
      return 4;
    case 'R':
      return rod.rare >= 1.35 ? 3 : 2;
    default:
      return rod.rare >= 1.1 ? 2 : 1;
  }
}

/** Tránh lặp emoji đối với tên Thần Ngư V11–V18 vốn đã có sẵn emoji ở đầu chuỗi */
function formatFishNameWithEmoji(name: string, emoji?: string): string {
  if (!emoji) return name;
  return name.startsWith(emoji) ? name : `${emoji} ${name}`;
}

/** Chuẩn hóa độ hiếm cá từ broadcast Live PvP sang thang rarity đối thủ */
function normalizeLiveDuelRarity(raw?: string): DuelOpponentCatchRoll['rarity'] {
  const k = String(raw ?? 'common').toLowerCase();
  if (k === 'mythic') return 'mythic';
  if (k === 'legendary' || k === 'ssr' || k === 'ur') return 'legendary';
  if (k === 'epic' || k === 'sr') return 'epic';
  if (k === 'rare' || k === 'r') return 'rare';
  return 'common';
}

function liveDuelRarityEmoji(r: DuelOpponentCatchRoll['rarity']): string {
  switch (r) {
    case 'mythic':
      return '👑';
    case 'legendary':
      return '🐲';
    case 'epic':
      return '🏮';
    case 'rare':
      return '🐠';
    default:
      return '🐟';
  }
}

export function FishingGame({ req, onClose }: { req: FishingRequest; onClose: () => void }) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const act = useGame((s) => s.act);
  const online = useServerFishing();
  const chestSlots = useChest((s) => s.slots);

  const tackle = activeTackle(g);
  const { rod, reel, bobber } = tackle;

  const [phase, setPhase] = useState<Phase>('bait');
  const [selectedBait, setSelectedBait] = useState<string | null>(() => g.selectedBaitId ?? null);
  const [lastBaitId, setLastBaitId] = useState<string | null>(() => g.selectedBaitId ?? null);
  const [depth, setDepth] = useState<FishingDepthId>(() => g.selectedDepth ?? 'mid');
  const depthDef = FISHING_DEPTHS[depth] ?? FISHING_DEPTHS.mid;
  const selectDepth = (d: FishingDepthId) => {
    sfx.click();
    setDepth(d);
    apply((st) => {
      st.selectedDepth = d;
    });
  };
  const [aimPower, setAimPower] = useState(0);
  const [castQuality, setCastQuality] = useState<'perfect' | 'good' | 'normal'>('normal');
  const aimRef = useRef(0);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  // Rương Báu trong lúc kéo cá (Stardew-style) + Pha Quẫy Mạnh (Apex Boss Surge) + Hợp Mồi!
  const [chestPos, setChestPos] = useState<number | null>(null);
  const [chestCaught, setChestCaught] = useState(false);
  const chestCaughtRef = useRef(false);
  const chestPosRef = useRef<number | null>(null);
  const [winTreasure, setWinTreasure] = useState<MidReelTreasureLoot | null>(null);
  const [surgeState, setSurgeState] = useState<'none' | 'warning' | 'danger' | 'exhausted'>('none');
  const surgeStateRef = useRef<'none' | 'warning' | 'danger' | 'exhausted'>('none');
  const [escapePct, setEscapePct] = useState(100);
  const escapePctRef = useRef(100);
  const escapedTriggeredRef = useRef(false);
  const zoneXRef = useRef(0.32);
  const zoneDriftDirRef = useRef<1 | -1>(1);
  const [baitAffinityBanner, setBaitAffinityBanner] = useState<string | null>(null);
  const [centerStreak, setCenterStreak] = useState(0);
  const centerStreakRef = useRef(0);
  const shadowTier = req.shadowTier ?? worldInfo.shadowTier ?? 'normal';

  // Tự động gắn class body.fishing-active để làm mờ gọn thanh Hotbar & nút Thả Câu bên dưới (không bị chồng đè!)
  useEffect(() => {
    document.body.classList.add('fishing-active');
    return () => {
      document.body.classList.remove('fishing-active');
    };
  }, []);

  const [cast, setCast] = useState<CastInfo | null>(null);
  const [castMode, setCastMode] = useState<'local' | 'server'>('local');
  const [roll, setRoll] = useState<FishRoll | null>(null);
  const [srv, setSrv] = useState<ServerCast | null>(null);
  const srvRef = useRef<ServerCast | null>(null);
  const [srvRes, setSrvRes] = useState<ServerCatch | null>(null);
  const [srvCatchMeta, setSrvCatchMeta] = useState<ServerCatchResult | null>(null);
  const [srvTitles, setSrvTitles] = useState<string[]>([]);
  const [topOvertake, setTopOvertake] = useState<FishOvertakeInfo | null>(null);
  const [loseMsg, setLoseMsg] = useState('');
  const [result, setResult] = useState<CatchResult | null>(null);
  const [caughtUuid, setCaughtUuid] = useState<string | null>(null);
  const [quickSold, setQuickSold] = useState<string | null>(null);
  const [isNewSpecies, setIsNewSpecies] = useState(false);
  const [caughtInFrenzy, setCaughtInFrenzy] = useState(false);
  const [winMoment, setWinMoment] = useState<TrophyMoment | null>(null);
  const [relicDroppedWin, setRelicDroppedWin] = useState(false);
  const [savingPng, setSavingPng] = useState<'idle' | 'saving' | 'saved'>('idle');

  // Phase 7 & Phase 8: World Sea Boss Raid (Co-op Sync) + 1v1 Duel Arena (NPC/Ghost & Live PvP Realtime)
  const duelOpponent = req.duel ?? null;
  const [activeLiveDuelId, setActiveLiveDuelId] = useState<string | null>(() => req.liveDuelId ?? null);
  const isLivePvp = Boolean(duelOpponent && activeLiveDuelId);
  const [duelRounds, setDuelRounds] = useState<DuelRoundEntry[]>([]);
  const [duelMatchResult, setDuelMatchResult] = useState<DuelMatchResolution | null>(null);
  const [showDuelSummary, setShowDuelSummary] = useState(false);
  const [waitingOppSec, setWaitingOppSec] = useState<number | null>(null);
  const [duelLastOppToast, setDuelLastOppToast] = useState<{ seq: number; text: string; perfect: boolean } | null>(null);
  const [winDuelRound, setWinDuelRound] = useState<{ round: number; myScore: number; oppScore: number; oppName: string } | null>(null);
  const [lastBossHit, setLastBossHit] = useState<SeaBossLastHit | null>(null);
  const [remoteBossTicker, setRemoteBossTicker] = useState<{ seq: number; text: string } | null>(null);
  const [remoteBossHpSync, setRemoteBossHpSync] = useState<{ bossId: string; hp: number } | null>(null);
  const [winBossDmg, setWinBossDmg] = useState<{
    damage: number;
    crit: boolean;
    justDefeated: boolean;
    bonusDrops?: BossBonusDropEntry[];
  } | null>(null);
  const duelSeedRef = useRef<number>(Date.now());
  const duelRoundsRef = useRef<DuelRoundEntry[]>([]);
  const duelMatchResultRef = useRef<DuelMatchResolution | null>(null);
  const duelRoundSettledRef = useRef<boolean>(false);
  const liveOppRoundsRef = useRef<Map<number, DuelOpponentCatchRoll>>(new Map());
  const liveWaitTimerRef = useRef<number>();
  const activeLiveDuelIdRef = useRef<string | null>(activeLiveDuelId);
  duelRoundsRef.current = duelRounds;
  duelMatchResultRef.current = duelMatchResult;
  activeLiveDuelIdRef.current = activeLiveDuelId;

  // Phase 8: Tổ Đội Realtime + Thuyền + Thú Cưng + Phúc Lành Phòng
  const party = useOnline((s) => s.party);
  const partyMemberCount = party ? Math.max(1, party.members.length) : 0;
  const isOnBoat = Boolean(req.onBoat || worldInfo.onBoat);

  const finalizeDuelMatchNow = (roundsToResolve: DuelRoundEntry[]): DuelMatchResolution | null => {
    if (!duelOpponent || duelMatchResultRef.current) return duelMatchResultRef.current;
    window.clearInterval(liveWaitTimerRef.current);
    setWaitingOppSec(null);
    const finalizedRounds = roundsToResolve.map((r) => {
      if (!r.oppPending) return r;
      const fallback = rollDuelOpponentCatch(duelOpponent, r.round, duelSeedRef.current + r.round * 131);
      return { ...r, oppScore: fallback.score, oppCatch: fallback, oppPending: false };
    });
    duelRoundsRef.current = finalizedRounds;
    setDuelRounds(finalizedRounds);
    const totalMy = finalizedRounds.reduce((s, r) => s + r.myScore, 0);
    const totalOpp = finalizedRounds.reduce((s, r) => s + r.oppScore, 0);
    const resolution = apply((st, now) => resolveDuelMatch(st, duelOpponent, totalMy, totalOpp, now));
    if (resolution) {
      duelMatchResultRef.current = resolution;
      setDuelMatchResult(resolution);
      useGame.getState().saveNow();
      void pushAll();
      if (resolution.outcome === 'win') sfx.levelUp();
      useGame.getState().toast(resolution.msg, resolution.outcome === 'lose' ? undefined : 'ok');
      return resolution;
    }
    return null;
  };

  useEffect(() => {
    window.clearInterval(liveWaitTimerRef.current);
    const nextLiveId = req.liveDuelId ?? null;
    setActiveLiveDuelId(nextLiveId);
    activeLiveDuelIdRef.current = nextLiveId;
    setDuelRounds([]);
    duelRoundsRef.current = [];
    setDuelMatchResult(null);
    duelMatchResultRef.current = null;
    setShowDuelSummary(false);
    setWaitingOppSec(null);
    setDuelLastOppToast(null);
    setWinDuelRound(null);
    setLastBossHit(null);
    setRemoteBossTicker(null);
    setRemoteBossHpSync(null);
    setWinBossDmg(null);
    duelSeedRef.current = Date.now();
    duelRoundSettledRef.current = false;

    const seeded = new Map<number, DuelOpponentCatchRoll>();
    if (nextLiveId) {
      const storeDuel = useOnline.getState().activeLiveDuel;
      if (storeDuel && storeDuel.duelId === nextLiveId) {
        for (const r of storeDuel.oppRounds) {
          const rar = normalizeLiveDuelRarity(r.rarity);
          seeded.set(r.round, {
            fishName: r.fishName,
            fishEmoji: liveDuelRarityEmoji(rar),
            rarity: rar,
            sizeCm: r.sizeCm,
            score: r.score,
            perfectHook: false,
          });
        }
      }
    }
    liveOppRoundsRef.current = seeded;
  }, [req]);

  // Phase 8: Lắng nghe điểm từng lượt từ đối thủ Live 1v1 PvP Realtime
  useEffect(() => {
    if (!activeLiveDuelId || !duelOpponent) return;
    return bus.on('live_duel_update', (ev) => {
      if (ev.duelId !== activeLiveDuelId) return;
      const rar = normalizeLiveDuelRarity(String(ev.rarity));
      const oppCatch: DuelOpponentCatchRoll = {
        fishName: ev.fishName,
        fishEmoji: liveDuelRarityEmoji(rar),
        rarity: rar,
        sizeCm: ev.sizeCm,
        score: ev.score,
        perfectHook: false,
      };
      liveOppRoundsRef.current.set(ev.round, oppCatch);

      const toastLine = `⚔️ ${ev.fromName} vừa lên ${oppCatch.fishEmoji} ${ev.fishName}${ev.sizeCm > 0 ? ` ${ev.sizeCm}cm` : ''} (+${ev.score.toLocaleString()}đ)!`;
      setDuelLastOppToast({ seq: Date.now(), text: toastLine, perfect: ev.score >= 450 });
      useGame.getState().toast(toastLine, 'ok');

      const curRounds = duelRoundsRef.current;
      if (curRounds.some((r) => r.round === ev.round)) {
        const patched = curRounds.map((r) =>
          r.round === ev.round ? { ...r, oppScore: oppCatch.score, oppCatch, oppPending: false } : r,
        );
        duelRoundsRef.current = patched;
        setDuelRounds(patched);
        if (patched.length >= DUEL_ROUNDS && !patched.some((r) => r.oppPending) && !duelMatchResultRef.current) {
          const resolved = finalizeDuelMatchNow(patched);
          if (resolved) setShowDuelSummary(true);
        }
      }
    });
  }, [activeLiveDuelId, duelOpponent]);

  // Phase 8: Đồng bộ sát thương Thủy Quái Đại Dương từ đồng đội trong cùng phòng Realtime
  useEffect(() => {
    return bus.on('remote_boss_hit', (ev) => {
      setRemoteBossHpSync({ bossId: ev.bossId, hp: ev.bossHp });
      setRemoteBossTicker({
        seq: Date.now(),
        text: `🤝 ${ev.fromName} vừa đánh -${ev.damage.toLocaleString()} DMG!`,
      });
    });
  }, []);

  // Hotspot, Deep-Water Rare Pool, Campfire, Nearby Friends, Totem, Combo pulse, Perfect Hook & Boss Tug micro-feedback
  const [hotspotActive, setHotspotActive] = useState<boolean>(() => Boolean(req.hotspot || worldInfo.hotspot));
  const [deepHotspotActive, setDeepHotspotActive] = useState<boolean>(() => Boolean(req.deepHotspot || worldInfo.deepHotspot));
  const nearCampfire = Boolean(worldInfo.nearCampfire);
  const nearbyPeers = Number(worldInfo.nearbyPeers ?? 0);
  const [perfectHooked, setPerfectHooked] = useState(false);
  const [perfectFlash, setPerfectFlash] = useState(false);
  const [biteElapsedMs, setBiteElapsedMs] = useState(0);
  const [comboPulseKey, setComboPulseKey] = useState(0);
  const [bossShakeSeq, setBossShakeSeq] = useState(0);

  // Reel & fight state
  const [hits, setHits] = useState(0);
  const [misses, setMisses] = useState(0);
  const [needle, setNeedle] = useState(0.5);
  const [needleDir, setNeedleDir] = useState<1 | -1>(1);
  const [tension, setTension] = useState(0.28);
  const [reelAngle, setReelAngle] = useState(0);
  const [sparkFlash, setSparkFlash] = useState<'none' | 'hit' | 'miss' | 'perfect'>('none');
  const [hitPop, setHitPop] = useState<HitPop | null>(null);
  const [biteLeftPct, setBiteLeftPct] = useState(100);
  const [elapsed, setElapsed] = useState(0);
  const [nibble, setNibble] = useState(false);
  const [nibbleCountSeen, setNibbleCountSeen] = useState(0);
  const [loseKind, setLoseKind] = useState<'fail' | 'no_bite' | 'snag'>('fail');
  const [ambushBanner, setAmbushBanner] = useState<string | null>(null);
  const [doubleCatchMsg, setDoubleCatchMsg] = useState<string | null>(null);
  const [extraNeedHits, setExtraNeedHits] = useState(0);

  const encounterPlanRef = useRef<CastEncounterPlan | null>(null);
  const ambushTriggeredRef = useRef(false);
  const fakeNibbleTimersRef = useRef<number[]>([]);

  const needleRef = useRef(0.5);
  const prevNeedleRef = useRef(0.5);
  const tensionRef = useRef(0.28);
  const reelTargetRef = useRef(0);
  const reelAngleRef = useRef(0);
  const biteStartRef = useRef(0);
  const perfectHookRef = useRef(false);
  const hitsRef = useRef(0);
  const needHitsRef = useRef(3);
  const loseEndTimer = useRef<number>();
  const prevComboRef = useRef(g.fishingCombo?.streak ?? 0);
  const timer = useRef<number>();
  const plopTimer = useRef<number>();
  const sparkTimer = useRef<number>();
  const popTimer = useRef<number>();
  const perfectTimer = useRef<number>();
  const popSeq = useRef(0);
  const castAt = useRef(0);
  const casts = useRef(0);

  useEffect(() => {
    setHotspotActive(Boolean(req.hotspot || worldInfo.hotspot));
    setDeepHotspotActive(Boolean(req.deepHotspot || worldInfo.deepHotspot));
  }, [req]);

  const liveComboStreak = g.fishingCombo?.streak ?? 0;
  const comboInfo = getComboBonus(liveComboStreak);

  useEffect(() => {
    if (liveComboStreak > prevComboRef.current && liveComboStreak >= 1) {
      setComboPulseKey((k) => k + 1);
      if (liveComboStreak === 3 || liveComboStreak === 5 || liveComboStreak === 10 || (liveComboStreak > 10 && liveComboStreak % 5 === 0)) {
        audio.comboMilestone();
      }
    }
    prevComboRef.current = liveComboStreak;
  }, [liveComboStreak]);

  const chestBaitQty = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of chestSlots) {
      if (s.kind === 'stack' && s.qty > 0 && (s.item_id.startsWith('bait_') || BAITS.some((b) => b.id === s.item_id))) {
        map[s.item_id] = (map[s.item_id] ?? 0) + s.qty;
      }
    }
    return map;
  }, [chestSlots]);

  // Hợp nhất mồi từ túi đồ chính (g.inventory) + rương server cũ (chestSlots) để người chơi online luôn thấy & chọn được mọi loại mồi!
  const baits = useMemo(() => {
    const seen = new Set<string>();
    const list: {
      id: string;
      emoji: string;
      name: string;
      n: number;
      localQty: number;
      serverQty: number;
      inLocalBag: boolean;
      inServerChest: boolean;
      rare: number;
      rarity: (typeof BAITS)[number]['rarity'];
      superRareMult: number;
      size: number;
      desc: string;
    }[] = [];

    for (const b of BAITS) {
      seen.add(b.id);
      const localQty = itemCount(g, b.id);
      const serverQty = chestBaitQty[b.id] ?? 0;
      const total = localQty + serverQty;
      if (total > 0) {
        list.push({
          id: b.id,
          emoji: ITEMS[b.id]?.emoji ?? b.emoji,
          name: ITEMS[b.id]?.name ?? b.name,
          n: total,
          localQty,
          serverQty,
          inLocalBag: localQty > 0,
          inServerChest: serverQty > 0,
          rare: b.rare,
          rarity: b.rarity,
          superRareMult: b.superRareMult,
          size: b.size,
          desc: b.desc,
        });
      }
    }

    for (const [id, serverQty] of Object.entries(chestBaitQty)) {
      if (seen.has(id) || serverQty <= 0) continue;
      const info = itemInfo(id, 'stack');
      list.push({
        id,
        emoji: info.emoji,
        name: info.name,
        n: serverQty,
        localQty: 0,
        serverQty,
        inLocalBag: false,
        inServerChest: true,
        rare: 1,
        rarity: 'N',
        superRareMult: 1,
        size: 0,
        desc: '',
      });
    }

    return list;
  }, [g, chestBaitQty]);

  const useSrv = castMode === 'server';

  useEffect(() => {
    if (online) void refreshChest({ quiet: true, skipSync: true });
  }, [online]);

  const activeZoneDef = req.zoneId ? ZONE_BY_ID[req.zoneId] ?? FISHING_ZONES[0] : FISHING_ZONES[0];
  const underTierGap = Math.max(0, activeZoneDef.recommendedRodLevel - getRodPowerLevel(rod));
  const underTierDiff = Math.min(0.14, underTierGap * 0.04);
  const rawDifficulty = useSrv ? srv?.difficulty ?? 0.3 : roll ? Math.min(0.96, roll.fish.difficulty + roll.pct * 0.18) : 0.3;
  const difficulty = Math.max(0.14, Math.min(0.98, rawDifficulty + underTierDiff + depthDef.pullDiffBonus));
  const currentFishRarity = useMemo(() => {
    if (useSrv) {
      if (rawDifficulty >= 0.88) return 'mythic';
      if (rawDifficulty >= 0.74) return 'legendary';
      if (rawDifficulty >= 0.56) return 'epic';
      if (rawDifficulty >= 0.38) return 'rare';
      return 'common';
    }
    if (!roll) return 'common';
    if (roll.isSuperRare) return 'mythic';
    return SPECIES_BY_ID[roll.fish.id]?.rarity ?? (roll.fish.rare ? 'rare' : 'common');
  }, [useSrv, rawDifficulty, roll]);
  const biteTimings = useMemo(
    () => getBiteTimings(currentFishRarity, tackle.perfectMsBonus ?? 0),
    [currentFishRarity, tackle.perfectMsBonus],
  );
  const effectiveBiteWindowMs = biteTimings.windowMs;
  const effectivePerfectHookMs = biteTimings.perfectMs;
  const sweetDriftSpeed =
    currentFishRarity === 'mythic'
      ? 0.105
      : currentFishRarity === 'legendary'
        ? 0.075
        : currentFishRarity === 'epic'
          ? 0.045
          : 0;
  // Cân bằng độ rộng vùng xanh chuẩn Flow Channel: cần xịn vẫn trợ lực rõ rệt nhưng mọi cú kéo đều đòi hỏi tập trung!
  const zoneW = Math.max(0.068, Math.min(0.22, 0.215 - difficulty * 0.145 + (useSrv ? srv?.zone ?? 0 : tackle.zone) * 0.28));
  const needHits = useMemo(() => {
    const base = useSrv
      ? difficulty >= 0.85
        ? 9
        : difficulty >= 0.72
          ? 7
          : difficulty >= 0.55
            ? 6
            : difficulty >= 0.4
              ? 5
              : 4
      : !roll
        ? 4
        : currentFishRarity === 'mythic'
          ? 10
          : currentFishRarity === 'legendary'
            ? 8
            : currentFishRarity === 'epic'
              ? 6
              : currentFishRarity === 'rare' || roll.tier >= 2
                ? 5
                : 4;
    return base + extraNeedHits;
  }, [useSrv, difficulty, roll, currentFishRarity, extraNeedHits]);
  const slow = useSrv ? srv?.slow || 1 : tackle.slow;
  const [zoneX, setZoneX] = useState(0.32);
  const fishBehavior = useMemo(() => {
    if (useSrv) return getFishBehavior('srv_fish', currentFishRarity, difficulty);
    if (!roll) return getFishBehavior('default', 'common', 0.3);
    return getFishBehavior(roll.fish.id, currentFishRarity, difficulty);
  }, [useSrv, roll, difficulty, currentFishRarity]);

  hitsRef.current = hits;
  needHitsRef.current = needHits;

  const emitFx = (ev: FishFxEvent) => bus.emit('fishfx', ev);

  const abandon = () => {
    const c = srvRef.current;
    srvRef.current = null;
    if (c) void fishFinish(c.castId, false, { quiet: true });
  };

  const startLiveDuelWaitFallback = () => {
    window.clearInterval(liveWaitTimerRef.current);
    let left = 12;
    setWaitingOppSec(left);
    liveWaitTimerRef.current = window.setInterval(() => {
      left -= 1;
      if (duelMatchResultRef.current) {
        window.clearInterval(liveWaitTimerRef.current);
        setWaitingOppSec(null);
        return;
      }
      if (left <= 0) {
        window.clearInterval(liveWaitTimerRef.current);
        setWaitingOppSec(null);
        const resolved = finalizeDuelMatchNow(duelRoundsRef.current);
        if (resolved) setShowDuelSummary(true);
        return;
      }
      setWaitingOppSec(left);
    }, 1000);
  };

  const settleDuelRound = (
    myCatch: {
      rarity: string;
      sizeCm: number;
      perfectHook: boolean;
      mutationId?: string | null;
      fishName: string;
      fishEmoji: string;
    } | null,
  ): DuelMatchResolution | null => {
    if (!duelOpponent || duelRoundSettledRef.current) return null;
    duelRoundSettledRef.current = true;
    const prevRounds = duelRoundsRef.current;
    if (prevRounds.length >= DUEL_ROUNDS) return null;

    const roundNum = prevRounds.length + 1;
    const myPts = myCatch
      ? scoreDuelCatch({
          rarity: myCatch.rarity,
          sizeCm: myCatch.sizeCm,
          perfectHook: myCatch.perfectHook,
          mutationId: myCatch.mutationId ?? null,
        })
      : 0;

    // Live 1v1 PvP Realtime: phát điểm thật sang đối thủ & chờ/ghép điểm thật theo lượt!
    const liveId = activeLiveDuelIdRef.current;
    if (liveId) {
      broadcastLiveDuelCatch(
        liveId,
        roundNum,
        myCatch ? myCatch.fishName : 'Sổng cá',
        myCatch ? myCatch.rarity : 'common',
        myCatch ? myCatch.sizeCm : 0,
        myPts,
      );
      const realOpp = liveOppRoundsRef.current.get(roundNum);
      const oppPending = !realOpp;
      const oppCatch: DuelOpponentCatchRoll = realOpp ?? {
        fishName: 'Đang câu…',
        fishEmoji: '🎣',
        rarity: 'common',
        sizeCm: 0,
        score: 0,
        perfectHook: false,
      };
      const entry: DuelRoundEntry = {
        round: roundNum,
        myScore: myPts,
        oppScore: oppCatch.score,
        myFishName: myCatch ? myCatch.fishName : 'Sổng cá',
        myFishEmoji: myCatch ? myCatch.fishEmoji : '💨',
        myCm: myCatch ? myCatch.sizeCm : 0,
        oppCatch,
        oppPending,
      };
      const nextRounds = [...prevRounds, entry];
      duelRoundsRef.current = nextRounds;
      setDuelRounds(nextRounds);
      setWinDuelRound({
        round: roundNum,
        myScore: myPts,
        oppScore: oppCatch.score,
        oppName: duelOpponent.name,
      });

      if (nextRounds.length >= DUEL_ROUNDS) {
        if (!nextRounds.some((r) => r.oppPending)) {
          return finalizeDuelMatchNow(nextRounds);
        }
        startLiveDuelWaitFallback();
      }
      return null;
    }

    // Chế độ NPC / Ghost Duel cục bộ (Phase 7)
    const oppCatch = rollDuelOpponentCatch(
      duelOpponent,
      roundNum,
      duelSeedRef.current + roundNum * 131,
    );
    const entry: DuelRoundEntry = {
      round: roundNum,
      myScore: myPts,
      oppScore: oppCatch.score,
      myFishName: myCatch ? myCatch.fishName : 'Sổng cá',
      myFishEmoji: myCatch ? myCatch.fishEmoji : '💨',
      myCm: myCatch ? myCatch.sizeCm : 0,
      oppCatch,
    };
    const nextRounds = [...prevRounds, entry];
    duelRoundsRef.current = nextRounds;
    setDuelRounds(nextRounds);
    setWinDuelRound({
      round: roundNum,
      myScore: myPts,
      oppScore: oppCatch.score,
      oppName: duelOpponent.name,
    });
    setDuelLastOppToast({
      seq: Date.now(),
      perfect: oppCatch.perfectHook,
      text: `${oppCatch.perfectHook ? '⚡ ' : ''}${duelOpponent.name}: ${oppCatch.fishEmoji} ${oppCatch.fishName} ${oppCatch.sizeCm}cm (+${oppCatch.score.toLocaleString()}đ)`,
    });

    if (nextRounds.length >= DUEL_ROUNDS) {
      return finalizeDuelMatchNow(nextRounds);
    }
    return null;
  };

  const handleDuelRematch = () => {
    sfx.click();
    window.clearInterval(liveWaitTimerRef.current);
    if (activeLiveDuelIdRef.current) {
      clearActiveLiveDuel();
      setActiveLiveDuelId(null);
      activeLiveDuelIdRef.current = null;
    }
    duelSeedRef.current = Date.now();
    duelRoundsRef.current = [];
    duelMatchResultRef.current = null;
    duelRoundSettledRef.current = false;
    liveOppRoundsRef.current = new Map();
    setDuelRounds([]);
    setDuelMatchResult(null);
    setShowDuelSummary(false);
    setWaitingOppSec(null);
    setDuelLastOppToast(null);
    setWinDuelRound(null);
    emitFx({ type: 'end' });
    setPhase('bait');
  };

  const notifyRodWear = (wear?: RodWearOutcome | null) => {
    if (!wear) return;
    if (wear.materialDrop) {
      const d = wear.materialDrop;
      useGame.getState().toast(`🔩 Rơi nguyên liệu: ${d.emoji} ${d.name} ×${d.qty} — dùng tại ⚒️ Xưởng Cần!`, 'ok');
    }
    if (wear.broken) {
      audio.snap();
      if (wear.bambooRenewed) {
        useGame.getState().toast(
          `💥 ${wear.rodName} đã hết độ bền và gãy vỡ! Ông Năm trao ngay ${wear.fallbackRodName} để tiếp tục câu.`,
          'err',
        );
      } else {
        useGame.getState().toast(
          `💥 CẦN CÂU ĐÃ GÃY MẤT! ${wear.rodName} hết độ bền và vỡ nát — đã chuyển sang ${wear.fallbackRodName}!`,
          'err',
        );
      }
      return;
    }
    if (wear.lowWarning) {
      const isCrit = wear.warningLevel === 'critical' || wear.pct <= 10 || wear.curDur <= 4;
      useGame.getState().toast(
        isCrit
          ? `🚨 KHẨN CẤP! ${wear.rodName} chỉ còn ${wear.curDur}/${wear.maxDur} (${wear.pct}%) độ bền — về 0 sẽ VỠ MẤT VĨNH VIỄN! Sửa ngay tại ⚒️ Xưởng Cần!`
          : `⚠️ Cảnh báo: ${wear.rodName} còn ${wear.curDur}/${wear.maxDur} (${wear.pct}%) độ bền — hãy sửa tại ⚒️ Xưởng Cần kẻo gãy mất!`,
        'err',
      );
    }
  };

  const notifyTackleWear = (wear?: TackleWearOutcome | null) => {
    if (!wear) return;
    const icon = wear.kind === 'reel' ? '⚙️' : '🎈';
    const typeLabel = wear.kind === 'reel' ? 'MÁY CÂU' : 'PHAO CÂU';
    if (wear.broken) {
      audio.snap();
      if (wear.starterRenewed) {
        useGame.getState().toast(
          `💥 ${icon} ${wear.itemName} đã hết độ bền và hỏng vỡ! Ông Năm trao ngay ${wear.fallbackName} để tiếp tục câu.`,
          'err',
        );
      } else {
        useGame.getState().toast(
          `💥 ${typeLabel} ĐÃ HỎNG MẤT! ${icon} ${wear.itemName} về 0 độ bền và vỡ nát — đã chuyển sang ${wear.fallbackName}!`,
          'err',
        );
      }
      return;
    }
    if (wear.lowWarning) {
      const isCrit = wear.warningLevel === 'critical' || wear.pct <= 10 || wear.curDur <= 4;
      useGame.getState().toast(
        isCrit
          ? `🚨 KHẨN CẤP! ${icon} ${wear.itemName} chỉ còn ${wear.curDur}/${wear.maxDur} (${wear.pct}%) — về 0 sẽ VỠ MẤT VĨNH VIỄN! Sửa ngay tại ⚒️ Xưởng Cần!`
          : `⚠️ Cảnh báo: ${icon} ${wear.itemName} còn ${wear.curDur}/${wear.maxDur} (${wear.pct}%) độ bền — ghé ⚒️ Xưởng Cần để sửa!`,
        'err',
      );
    }
  };

  const clearFakeNibbleTimers = () => {
    for (const id of fakeNibbleTimersRef.current) clearTimeout(id);
    fakeNibbleTimersRef.current = [];
  };

  /** Kết thúc lượt không hao độ bền & không phá chuỗi combo (dùng cho Lặng Sóng / Vớt Rác Tái Chế) */
  const endSoftOutcome = (msg: string, kind: 'no_bite' | 'snag') => {
    clearFakeNibbleTimers();
    abandon();
    emitFx({ type: 'end' });
    setLoseKind(kind);
    setLoseMsg(msg);
    setPhase('lose');
  };

  const lose = (msg: string, isLineSnap = false) => {
    clearFakeNibbleTimers();
    abandon();
    setLoseKind('fail');
    // Chỉ reset chuỗi khi thật sự hụt/đứt dây/sổng cá; nếu đứt dây trong pha kéo còn làm hao độ bền Cần, Máy & Phao!
    let snapWear: RodWearOutcome | null = null;
    let snapReelWear: TackleWearOutcome | null = null;
    let snapBobberWear: TackleWearOutcome | null = null;
    apply((st) => {
      resetFishingCombo(st);
      if (isLineSnap) {
        snapWear = damageRodDurability(st, st.fishingGear.rod || 'rod_bamboo', LINE_SNAP_DURABILITY_WEAR);
        snapReelWear = damageReelDurability(st, st.fishingGear.reel || 'reel_wood', REEL_SNAP_DURABILITY_WEAR);
        snapBobberWear = damageBobberDurability(st, st.fishingGear.bobber || 'bobber_classic', BOBBER_SNAP_DURABILITY_WEAR);
      }
    });
    if (snapWear || snapReelWear || snapBobberWear) {
      notifyRodWear(snapWear);
      notifyTackleWear(snapReelWear);
      notifyTackleWear(snapBobberWear);
      useGame.getState().saveNow();
      void pushAll();
    }
    emitFx({ type: 'lose' });
    // Thu dây & phao sạch sẽ sau hiệu ứng đứt cước để phao không bao giờ bị kẹt trên mặt nước!
    clearTimeout(loseEndTimer.current);
    loseEndTimer.current = window.setTimeout(() => emitFx({ type: 'end' }), 420);
    audio.snap();
    setLoseMsg(msg);
    if (duelOpponent) {
      const resolved = settleDuelRound(null);
      if (resolved) {
        setShowDuelSummary(true);
        setPhase('lose');
        return;
      }
    }
    setPhase('lose');
  };

  const resetRound = (nextZoneW?: number) => {
    const zw = nextZoneW ?? zoneW;
    const initX = 0.14 + Math.random() * Math.max(0.14, 0.72 - zw);
    zoneXRef.current = initX;
    zoneDriftDirRef.current = Math.random() < 0.5 ? 1 : -1;
    setZoneX(initX);
    setHits(0);
    hitsRef.current = 0;
    setMisses(0);
    setTension(0.26);
    tensionRef.current = 0.26;
    setEscapePct(100);
    escapePctRef.current = 100;
    escapedTriggeredRef.current = false;
    setResult(null);
    setSrvRes(null);
    setSrvCatchMeta(null);
    setSrvTitles([]);
    setTopOvertake(null);
    setCaughtUuid(null);
    setQuickSold(null);
    setIsNewSpecies(false);
    setCaughtInFrenzy(false);
    setWinMoment(null);
    setRelicDroppedWin(false);
    setWinTreasure(null);
    setWinBossDmg(null);
    setWinDuelRound(null);
    duelRoundSettledRef.current = false;
    setSavingPng('idle');
    setPerfectHooked(false);
    setPerfectFlash(false);
    perfectHookRef.current = false;
    setBiteElapsedMs(0);
    setHitPop(null);
    setCenterStreak(0);
    centerStreakRef.current = 0;
    setSurgeState('none');
    surgeStateRef.current = 'none';
    setAmbushBanner(null);
    setDoubleCatchMsg(null);
    setExtraNeedHits(0);
    setNibbleCountSeen(0);
    setLoseKind('fail');
    ambushTriggeredRef.current = false;
    // 13% bình thường / 24% Điểm Sủi Bọt & Sốt Cá × hệ số Tầng Nước (tối đa 38%) xuất hiện 🧰 Rương Báu trên thước kéo!
    const baseChestChance = hotspotActive || inFrenzy ? 0.24 : 0.13;
    const chestChance = Math.min(0.38, baseChestChance * depthDef.treasureMult);
    if (Math.random() < chestChance) {
      const cp = 0.16 + Math.random() * 0.68;
      setChestPos(cp);
      chestPosRef.current = cp;
    } else {
      setChestPos(null);
      chestPosRef.current = null;
    }
    setChestCaught(false);
    chestCaughtRef.current = false;
    castAt.current = Date.now();
    setElapsed(0);
    if (casts.current++ > 0) emitFx({ type: 'lose' });
  };

  const continueFishing = () => {
    if (duelOpponent && duelMatchResult) {
      setShowDuelSummary(true);
      return;
    }
    if (duelOpponent && duelRoundsRef.current.length >= DUEL_ROUNDS) {
      // Đang chờ đối thủ Live PvP hoàn thành lượt cuối
      return;
    }
    emitFx({ type: 'end' });
    setHotspotActive(Boolean(worldInfo.hotspot));
    setDeepHotspotActive(Boolean(worldInfo.deepHotspot));
    setPhase('bait');
  };

  // Chọn mồi -> lưu đồng bộ lên thanh nhanh Hotbar & chuyển sang bước Thanh Lực Quăng Cần (aim)
  const pickBaitForAim = (baitId: string | null) => {
    sfx.click();
    setSelectedBait(baitId);
    if (baitId) {
      setLastBaitId(baitId);
      apply((st) => {
        st.selectedBaitId = baitId;
      });
    }
    aimRef.current = 0.2;
    setAimPower(0.2);
    setPhase('aim');
  };

  const startLocalCast = (info: CastInfo, p: number, isBareHook = false) => {
    srvRef.current = null;
    setSrv(null);
    setCastMode('local');
    setBaitAffinityBanner(info.baitAffinityLabel ?? null);
    emitFx({ type: 'cast', power: p });
    audio.castWhoosh();
    clearTimeout(plopTimer.current);
    plopTimer.current = window.setTimeout(() => audio.waterPlop(), 240);
    setCast(info);
    const nowMs = Date.now();
    const stNow = useGame.getState().game;
    const zId = req.zoneId ?? 1;
    const zoneObj = ZONE_BY_ID[zId] ?? FISHING_ZONES[0];
    const liveW = getEffectiveWeather(zoneObj.mapId, nowMs, isNight(nowMs));
    const liveNight = liveW.isNightNow;
    const liveRain = liveW.isRainNow;
    const evNow = getActiveLakeEvent(nowMs);
    const frenzyActive = evNow.active && zId === evNow.zoneId;
    const mastery = getWorldMasteryBuffs(stNow, zoneObj.mapId);
    const boat = getBoatStats(stNow);
    const shadowRare = shadowTier === 'mythic' ? 2.2 : shadowTier === 'rare' ? 1.55 : shadowTier === 'large' ? 1.2 : 1;
    const shadowSize = shadowTier === 'mythic' ? 0.35 : shadowTier === 'large' ? 0.28 : shadowTier === 'rare' ? 0.16 : 0;
    const nightBoatMult = liveNight ? 1 + boat.nightRareBonus : 1;
    const hasLakehouse = stNow.houses?.includes('lakehouse') && zoneObj.mapId === 'lake';
    const hasNearbyFriends = Number(worldInfo.nearbyPeers ?? 0) > 0;
    const socialRareMult = hasNearbyFriends ? 1.08 : 1;
    const goldenSpotNow = Boolean(getActiveGoldenSpotBuff(stNow, zoneObj.mapId, zId, nowMs) || req.salvageBoost);
    // Chỉ truyền bonus Phase 8 vào rollFish khi câu không mồi (spendBait đã tự gộp vào info.rareMult để tránh cộng trùng!)
    const eqBoatNow = getEquippedBoat(stNow);
    const boatBonusBare = isBareHook && isOnBoat ? eqBoatNow.deepRareBonus + boat.boatRareUpgradeBonus : 0;
    const petBonusBare = isBareHook ? getActivePetFishingBonuses(stNow).rareBonus : 0;
    const blessingNow = isBareHook ? getActiveRoomBlessing(stNow, nowMs) : null;
    const blessingBonusBare = blessingNow ? (ROOM_BLESSING_BY_ID[blessingNow.kind]?.rareBonus ?? 0) : 0;
    const partyBonusBare = isBareHook ? getPartyBonusSummary(partyMemberCount).rareBonus : 0;
    const nextRoll = rollFish({
      ...req,
      night: liveNight,
      rain: liveRain,
      weatherId: liveW.id,
      privatePond: Boolean(req.privatePond || hasLakehouse),
      now: nowMs,
      hotspot: hotspotActive,
      deepHotspot: deepHotspotActive,
      goldenSpot: goldenSpotNow,
      salvageBoost: Boolean(req.salvageBoost),
      nearCampfire: Boolean(worldInfo.nearCampfire),
      comboStreak: stNow.fishingCombo?.streak ?? 0,
      depth,
      extraRareMult: (1 + mastery.rareBonus) * nightBoatMult * shadowRare * socialRareMult,
      rareMult: info.rareMult * (frenzyActive ? evNow.rareMult : 1),
      sizeBonus: info.sizeBonus + (frenzyActive ? 0.08 : 0) + shadowSize,
      superRareMult: (info.superRareMult ?? 1) * (frenzyActive ? 1.5 : 1),
      boatRareBonus: boatBonusBare,
      petRareBonus: petBonusBare,
      blessingRareBonus: blessingBonusBare,
      partyRareBonus: partyBonusBare,
    });
    const nextDiff = Math.max(
      0.14,
      Math.min(
        0.98,
        Math.min(0.96, nextRoll.fish.difficulty + nextRoll.pct * 0.18) +
          underTierDiff +
          depthDef.pullDiffBonus +
          liveW.def.diffBonus,
      ),
    );
    const nextZoneW = Math.max(0.068, Math.min(0.22, 0.215 - nextDiff * 0.145 + tackle.zone * 0.28));
    encounterPlanRef.current = rollCastEncounter({
      isBareHook,
      castPower: p,
      isPerfectCast: p >= SWEET_MIN && p <= SWEET_MAX,
      hotspot: hotspotActive,
      goldenSpot: goldenSpotNow,
      frenzy: frenzyActive,
      baitAffinity: Boolean(info.baitAffinityLabel),
      baitRarity: info.baitRarity,
      depth,
      weatherId: liveW.id,
      isDuel: Boolean(duelOpponent),
    });
    setRoll(nextRoll);
    resetRound(nextZoneW);
    setPhase('wait');
  };

  // Thả lưỡi câu không mồi (đủ 22 vùng / 206 loài — chờ cá cắn chậm hơn & dễ lặng sóng/rỉa hụt hơn so với có mồi!)
  const startBareHookCast = (p: number, powerBonus: number) => {
    const nowMs = Date.now();
    const st = useGame.getState().game;
    const t = activeTackle(st);
    const micro = getActiveMicroEvent(nowMs);
    const weakCastSlow = p < 0.35 ? 1.32 : 1.0;
    const castFast = (1 - Math.min(0.2, powerBonus * 0.2)) * weakCastSlow;
    const hotspotFast = deepHotspotActive ? 0.76 : hotspotActive ? 0.8 : 1.0;
    const campfireFast = worldInfo.nearCampfire ? 0.9 : 1.0;
    const socialFast = Number(worldInfo.nearbyPeers ?? 0) > 0 ? 0.92 : 1.0;
    const bareW = getEffectiveWeather(zoneInfo.mapId, nowMs, isNight(nowMs));
    const foodBiteFast = 1 - Math.min(0.32, buffValue(st, 'bite', nowMs));
    const microFast = micro.active ? micro.event.biteMult : 1.0;
    const raw = BITE_MIN_SEC + Math.random() * (20 - BITE_MIN_SEC);
    const waitMs =
      Math.min(
        BITE_MAX_SEC,
        Math.max(4.2, raw * 1.42 * t.bite * castFast * hotspotFast * campfireFast * socialFast * bareW.def.biteMult * foodBiteFast * microFast * depthDef.biteMult),
      ) * 1000;
    const luck = buffValue(st, 'luck', nowMs);
    const foodSize = buffValue(st, 'size', nowMs);
    const boatSizeBare = isOnBoat ? getEquippedBoat(st).boatSizeBonus + getBoatStats(st).boatSizeUpgradeBonus : 0;
    const bareInfo: CastInfo = {
      rareMult: 0.72 * t.rare * (1 + luck + powerBonus * 0.18),
      superRareMult: 0.45 * t.rare * (1 + luck),
      sizeBonus: t.size - 0.05 + luck + foodSize + powerBonus * 0.12 + boatSizeBare + (deepHotspotActive ? 0.12 : hotspotActive ? 0.08 : 0),
      waitMs,
      emptyBite: Math.random() < 0.18 * Math.max(0.32, t.miss),
      miss: t.miss,
    };
    startLocalCast(bareInfo, p, true);
  };

  const startCastOnline = async (baitId: string | null, powerVal: number, powerBonus: number) => {
    setPhase('cast');
    emitFx({ type: 'cast', power: powerVal });
    audio.castWhoosh();
    clearTimeout(plopTimer.current);
    plopTimer.current = window.setTimeout(() => audio.waterPlop(), 240);

    const res = await fishStart(baitId);
    if (!mountedRef.current) return;
    if (!res) {
      // Dự phòng mượt khi RPC server từ chối/lỗi: chuyển sang câu lưỡi trần trên vùng sinh thái hiện tại
      startBareHookCast(powerVal, powerBonus);
      return;
    }
    const c = { castId: res.cast_id, difficulty: res.difficulty, zone: res.zone, slow: res.slow };
    srvRef.current = c;
    setSrv(c);
    setCastMode('server');
    setRoll(null);
    setCast({ rareMult: 1, sizeBonus: 0, waitMs: Math.max(0, res.wait_ms), emptyBite: false, miss: 0 });
    resetRound();
    setPhase('wait');
  };

  const launchCast = (forcedPower?: number) => {
    if (phase === 'cast') return;
    const p = forcedPower ?? aimRef.current;
    const isPerfect = p >= SWEET_MIN && p <= SWEET_MAX;
    const isGood = !isPerfect && p >= 0.55;
    const powerBonus = isPerfect ? 1.0 : isGood ? 0.45 : 0.15;
    setCastQuality(isPerfect ? 'perfect' : isGood ? 'good' : 'normal');
    if (isPerfect) sfx.coin();

    // 1. Câu Không mồi ([0]) — luôn hoạt động mượt trên đủ 22 vùng sinh thái cả online lẫn offline
    if (!selectedBait) {
      startBareHookCast(p, powerBonus);
      return;
    }

    // 2. Ưu tiên tiêu thụ mồi từ túi đồ chính (g.inventory) và dùng bộ roll 22 vùng / 206 loài + đồng bộ cloud
    const latestGame = useGame.getState().game;
    if (itemCount(latestGame, selectedBait) > 0) {
      const nowMs = Date.now();
      const castW = getEffectiveWeather(zoneInfo.mapId, nowMs, isNight(nowMs));
      const info = apply((st, now) =>
        spendBait(st, selectedBait, powerBonus, {
          hotspot: hotspotActive,
          deepHotspot: deepHotspotActive,
          nearCampfire: Boolean(worldInfo.nearCampfire),
          now,
          zoneId: req.zoneId ?? 1,
          night: castW.isNightNow,
          rain: castW.isRainNow,
          weatherId: castW.id,
          depth,
          onBoat: isOnBoat,
          partyMemberCount,
          castPower: p,
        }),
      );
      if (!info) {
        setPhase('bait');
        return;
      }
      if (Number(worldInfo.nearbyPeers ?? 0) > 0) {
        info.waitMs = Math.max(1800, Math.round(info.waitMs * 0.9));
      }
      useGame.getState().saveNow();
      void pushAll();
      startLocalCast(info, p);
      return;
    }

    // 3. Nếu mồi chỉ còn trong rương server cũ (chestSlots) → gọi fishStart(selectedBait) với fallback an toàn
    if (online && (chestBaitQty[selectedBait] ?? 0) > 0) {
      void startCastOnline(selectedBait, p, powerBonus);
      return;
    }

    useGame.getState().toast('⚠️ Mồi này đã hết — chọn loại mồi khác hoặc câu Không mồi [0]!', 'err');
    setPhase('bait');
  };

  const landOnline = async () => {
    const c = srvRef.current;
    if (!c) return;
    srvRef.current = null;
    setPhase('land');
    const res = await fishFinish(c.castId, true);
    if (!mountedRef.current) return;
    if (!res) {
      lose('🌊 Kết nối chập chờn — con cá vừa vùng thoát mất…');
      return;
    }
    if (!res.caught) {
      lose(`💥 ${res.reason || 'Cá đã thoát!'}`);
      return;
    }
    const hadBefore = Boolean(useGame.getState().game.fishing?.best?.[res.fish_id]);
    let bossHitRes: ReturnType<typeof applySeaBossCatchDamage> | null = null;
    const catchRes =
      apply((st, now) => {
        const zId = req.zoneId ?? 1;
        const cr = recordServerCatch(st, res.fish_id, res.cm, res.points, now, {
          zoneId: req.zoneId,
          perfectHook: perfectHookRef.current,
          hotspot: hotspotActive,
          nearCampfire: Boolean(worldInfo.nearCampfire),
          depth,
        });
        const bossSched = getActiveSeaBossSchedule(now);
        const canHitBoss =
          !req.duel &&
          (req.seaBossId === bossSched.boss.id || (!req.seaBossId && bossSched.zoneId === zId));
        if (canHitBoss) {
          bossHitRes = applySeaBossCatchDamage(
            st,
            {
              rarity: res.rarity,
              sizeCm: res.cm,
              perfectHook: perfectHookRef.current,
              comboStreak: st.fishingCombo?.streak ?? 0,
              mutationId: cr.mutation ?? null,
              zoneId: zId,
              seaBossId: req.seaBossId ?? bossSched.boss.id,
              baitId: selectedBait,
            },
            now,
          );
        }
        return cr;
      }) ?? { titles: [] };
    const latestBag = catchRes.caught ?? useGame.getState().game.fishing?.fishBag?.[0];
    setIsNewSpecies(!hadBefore);
    setCaughtInFrenzy(false);
    setCaughtUuid(latestBag?.uuid ?? null);
    setSrvCatchMeta(catchRes);
    setWinMoment(catchRes.newMoment ?? null);
    setRelicDroppedWin(Boolean(catchRes.relicDropped));
    if (bossHitRes && (bossHitRes as ReturnType<typeof applySeaBossCatchDamage>).hit) {
      const bh = bossHitRes as ReturnType<typeof applySeaBossCatchDamage>;
      setLastBossHit({ seq: Date.now(), damage: bh.damage, crit: bh.crit, justDefeated: bh.justDefeated });
      setWinBossDmg({ damage: bh.damage, crit: bh.crit, justDefeated: bh.justDefeated, bonusDrops: bh.bonusDrops });
      setRemoteBossHpSync({ bossId: bh.bossId, hp: bh.bossHp });
      broadcastSeaBossHit(bh.bossId, bh.damage, bh.bossHp, bh.bossMaxHp);
      if (bh.justDefeated) {
        sfx.levelUp();
        useGame.getState().toast(`👑 Đã hạ gục ${bh.bossName}! Vào Sự Kiện để nhận rương thưởng!`, 'ok');
      } else if (bh.newlyUnlockedMilestones.length > 0) {
        useGame.getState().toast(`🎁 Đã mở khóa Mốc Rương ${bh.bossName} — bấm 🎁 nhận thưởng!`, 'ok');
      }
      if (bh.bonusDrops.length > 0) {
        const rodDrop = bh.bonusDrops.find((d) => d.kind === 'rod');
        const summary = formatBossBonusDropsSummary(bh.bonusDrops);
        if (rodDrop) {
          sfx.rarityCatch(rodDrop.rarity === 'MYTHIC' ? 'mythic' : 'legendary', true);
          const playerName = useGame.getState().game.profile?.name || 'Cần Thủ';
          broadcastCatchAlert(`🐉 ${playerName} đánh ${bh.bossName} rơi thẳng ${rodDrop.emoji} ${rodDrop.name} [${rodDrop.rarity}]!`, {
            emoji: rodDrop.emoji,
            rarity: rodDrop.rarity === 'MYTHIC' ? 'mythic' : 'legendary',
          });
        }
        useGame.getState().toast(`🌟 BOSS RƠI KHO BÁU: ${summary}!`, 'ok');
      }
    }
    reportPartyCatch(res.name, res.rarity);
    if (duelOpponent) {
      settleDuelRound({
        rarity: res.rarity,
        sizeCm: res.cm,
        perfectHook: perfectHookRef.current,
        mutationId: catchRes.mutation ?? null,
        fishName: res.name,
        fishEmoji: res.emoji,
      });
    }
    const titles = catchRes.titles ?? [];
    useGame.getState().saveNow();
    void pushAll();
    setSrvRes(res);
    setSrvTitles(titles);
    if (catchRes.rankOvertake) {
      setTopOvertake(catchRes.rankOvertake);
      const ro = catchRes.rankOvertake;
      useGame.getState().toast(`🎉 BỨT PHÁ TOP ${ro.newRank} BẢNG CÂU CÁ! Nhận danh hiệu « ${ro.title.name} »!`);
    }
    if (catchRes.relicDropped) {
      useGame.getState().toast('🔮 Nhặt được +1 Cổ Vật Phù Phép!', 'ok');
    }
    notifyRodWear(catchRes.rodWear);
    notifyTackleWear(catchRes.reelWear);
    notifyTackleWear(catchRes.bobberWear);
    const label = formatFishNameWithEmoji(res.name, res.emoji);
    const mutDef = catchRes.mutation ? FISH_MUTATIONS[catchRes.mutation] : undefined;
    const mutTag = mutDef ? ` · ${mutDef.emoji} ${mutDef.shortName}` : '';
    const perfTag = perfectHookRef.current ? ' · ⚡ HOÀN HẢO!' : '';
    if (res.rarity === 'mythic' || res.rarity === 'legendary' || Boolean(catchRes.mutation)) {
      const playerName = useGame.getState().game.profile?.name || 'Cần Thủ';
      broadcastCatchAlert(`🎉 ${playerName} vừa câu được ${label} ${res.cm}cm${mutTag}!`, {
        emoji: res.emoji,
        rarity: res.rarity,
      });
    }
    useGame.getState().toast(`🎣 ${label} ${res.cm}cm (${res.kg}kg)${mutTag}${perfTag} · +${res.points} điểm${res.record ? ' · 🏅 KỶ LỤC MỚI!' : ''}`);
    for (const id of titles) {
      const t = TITLE_BY_ID[id];
      if (t) useGame.getState().toast(`🏷️ Danh hiệu mới: ${t.name} — chọn ở 👤 Nhân vật`);
    }
    emitFx({ type: 'catch', emoji: res.emoji, fishId: res.fish_id, rarity: res.rarity });
    audio.rarityCatch((res.rarity as any) ?? 'common', Boolean(catchRes.mutation));
    setPhase('win');
  };

  // Phase AIM: Thanh lực quăng cần dao động nhanh & kịch tính (~0.78s mỗi nhịp)
  useEffect(() => {
    if (phase !== 'aim') return;
    let raf = 0;
    const start = performance.now();
    const loop = (t: number) => {
      const cycle = ((t - start) / 780) % 2;
      const v = cycle <= 1 ? cycle : 2 - cycle;
      const eased = 0.5 - 0.5 * Math.cos(v * Math.PI);
      aimRef.current = eased;
      setAimPower(eased);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // Phase WAIT: Chờ cá cắn + các nhịp Phao Nhấp Giả (thăm dò) + trường hợp Cá Không Cắn (Lặng Sóng)
  useEffect(() => {
    if (phase !== 'wait' || !cast) return;
    clearFakeNibbleTimers();
    setNibble(false);
    setNibbleCountSeen(0);
    const plan = encounterPlanRef.current;

    const tick = window.setInterval(() => {
      setElapsed(Date.now() - castAt.current);
    }, 200);

    // Lên lịch các nhịp Phao Nhấp Giả rõ rệt (cá thăm dò — ĐỪNG GIẬT!)
    const fracs = plan?.fakeNibbleFracs ?? [];
    for (const frac of fracs) {
      const atMs = Math.max(700, Math.round(cast.waitMs * frac));
      if (atMs >= cast.waitMs - 650) continue;
      const tOn = window.setTimeout(() => {
        setNibble(true);
        setNibbleCountSeen((c) => c + 1);
        emitFx({ type: 'nibble' });
        sfx.reelClick(0.2);
        const tOff = window.setTimeout(() => setNibble(false), 780);
        fakeNibbleTimersRef.current.push(tOff);
      }, atMs);
      fakeNibbleTimersRef.current.push(tOn);
    }

    timer.current = window.setTimeout(() => {
      clearFakeNibbleTimers();
      setNibble(false);
      if (plan?.kind === 'no_bite') {
        sfx.click();
        endSoftOutcome(
          '😶 Mặt nước tĩnh lặng — đợi mãi không có cá tới cắn mồi! Hãy dùng Mồi hợp vùng, canh Vạch Vàng hoặc chọn Điểm Sủi Bọt (không mất chuỗi & độ bền).',
          'no_bite',
        );
        return;
      }
      setBiteLeftPct(100);
      setPhase('bite');
      emitFx({ type: 'bite' });
      audio.biteSplash();
    }, cast.waitMs);
    return () => {
      clearTimeout(timer.current);
      clearInterval(tick);
      clearFakeNibbleTimers();
    };
  }, [phase, cast]);

  // Phase BITE: Cửa sổ giật cần thu hẹp theo độ hiếm cá + cửa sổ vàng Giật Hoàn Hảo
  useEffect(() => {
    if (phase !== 'bite') return;
    const start = performance.now();
    biteStartRef.current = start;
    setBiteElapsedMs(0);
    let raf = 0;
    const loop = (t: number) => {
      const dt = Math.max(0, t - start);
      setBiteElapsedMs(dt);
      const left = Math.max(0, 1 - dt / effectiveBiteWindowMs);
      setBiteLeftPct(left * 100);
      if (left > 0) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    timer.current = window.setTimeout(() => lose('🐟 Chậm tay một nhịp, cá nhả mồi bơi mất rồi!'), effectiveBiteWindowMs);
    return () => {
      clearTimeout(timer.current);
      cancelAnimationFrame(raf);
    };
  }, [phase, effectiveBiteWindowMs]);

  // Phase REEL: AI Cá đa dạng + Thanh Giữ Cá (chống AFK) + Cảnh Báo Trước Quẫy Mạnh + Vùng Xanh Trôi Nhẹ (Epic+)
  useEffect(() => {
    if (phase !== 'reel') return;
    let raf = 0;
    let lastT = performance.now();
    let lastEmit = 0;
    let phaseRad = 0;
    let elapsedMs = 0;
    const baseSpeed = (1.18 + difficulty * 2.05) * Math.max(0.68, slow) * fishBehavior.speedMult;
    const patienceDrainPerSec = 5.4 + difficulty * 4.8;

    const loop = (t: number) => {
      const dtSec = Math.min(0.05, Math.max(0.001, (t - lastT) / 1000));
      lastT = t;
      elapsedMs += dtSec * 1000;

      // Pha Quẫy Mạnh (Apex Surge) có cảnh báo sớm 0.55s: 2.25s bình thường -> 0.55s CẢNH BÁO -> 1.25s QUẪY ĐỎ -> 1.55s KIỆT SỨC ×2!
      let surgeSpeedMult = 1;
      if (fishBehavior.hasSurge) {
        const cycleMs = elapsedMs % 5600;
        const nextSurge: 'none' | 'warning' | 'danger' | 'exhausted' =
          cycleMs >= 2250 && cycleMs < 2800
            ? 'warning'
            : cycleMs >= 2800 && cycleMs < 4050
              ? 'danger'
              : cycleMs >= 4050
                ? 'exhausted'
                : 'none';
        if (nextSurge !== surgeStateRef.current) {
          surgeStateRef.current = nextSurge;
          setSurgeState(nextSurge);
          if (nextSurge === 'danger') {
            sfx.lineStress();
            setBossShakeSeq((s) => s + 1);
          }
        }
        if (nextSurge === 'warning') surgeSpeedMult = 1.15;
        else if (nextSurge === 'danger') surgeSpeedMult = 1.62;
        else if (nextSurge === 'exhausted') surgeSpeedMult = 0.66;
      }

      // Vùng xanh trôi nhẹ theo dòng nước trên cá Sử Thi / Huyền Thoại / Thần Thoại (tạm đứng yên lúc cá Kiệt Sức!)
      if (sweetDriftSpeed > 0 && surgeStateRef.current !== 'exhausted') {
        const minX = 0.06;
        const maxX = Math.max(minX + 0.04, 0.94 - zoneW);
        let nx = zoneXRef.current + zoneDriftDirRef.current * sweetDriftSpeed * dtSec;
        if (nx <= minX) {
          nx = minX;
          zoneDriftDirRef.current = 1;
        } else if (nx >= maxX) {
          nx = maxX;
          zoneDriftDirRef.current = -1;
        }
        zoneXRef.current = nx;
        setZoneX(nx);
      }

      // Thanh Kiên Nhẫn / Giữ Cá giảm dần liên tục — buộc người chơi canh nhịp chủ động thay vì đứng chờ vô hạn!
      const drainMult = surgeStateRef.current === 'danger' ? 0.55 : surgeStateRef.current === 'exhausted' ? 0.45 : 1;
      escapePctRef.current = Math.max(0, escapePctRef.current - patienceDrainPerSec * drainMult * dtSec);
      setEscapePct(escapePctRef.current);
      if (escapePctRef.current <= 0 && !escapedTriggeredRef.current) {
        escapedTriggeredRef.current = true;
        lose('🐟 Cá vùng vẫy quá lâu và tuột khỏi lưỡi câu rồi — hãy bắt nhịp kéo dứt khoát hơn!');
        return;
      }

      // Tính tốc độ tức thời theo tính cách từng loài cá
      let instMult = 1;
      if (fishBehavior.id === 'dart') {
        const pulse = (elapsedMs % 1200) / 1200;
        instMult = pulse < 0.36 ? 1.85 : 0.56;
      } else if (fishBehavior.id === 'erratic') {
        instMult = 0.94 + 0.68 * Math.sin(elapsedMs * 0.0056);
      } else if (fishBehavior.id === 'sinker') {
        const edgePull = Math.abs(needleRef.current - 0.5) * 2;
        instMult = 0.74 + edgePull * 0.88;
      }

      phaseRad += dtSec * baseSpeed * instMult * surgeSpeedMult * Math.PI;
      let v = (Math.sin(phaseRad) + 1) / 2;
      if (fishBehavior.id === 'erratic') {
        v = Math.max(0.03, Math.min(0.97, v + Math.sin(phaseRad * 2.5) * 0.095));
      } else if (fishBehavior.id === 'sinker') {
        // Nặng trì hay ghì sát 2 mép
        const centered = v * 2 - 1;
        v = (Math.sign(centered) * Math.pow(Math.abs(centered), 0.72) + 1) / 2;
      }

      const dir: 1 | -1 = v >= prevNeedleRef.current ? 1 : -1;
      prevNeedleRef.current = v;
      needleRef.current = v;
      setNeedle(v);
      setNeedleDir(dir);

      reelTargetRef.current += 0.55;
      reelAngleRef.current += (reelTargetRef.current - reelAngleRef.current) * 0.22;
      setReelAngle(reelAngleRef.current);

      const baseFloor = 0.24 + difficulty * 0.28;
      const wave = Math.sin(elapsedMs / 200) * 0.045;
      tensionRef.current = Math.max(baseFloor, tensionRef.current - 0.0014);
      const liveTension = Math.max(0.1, Math.min(1, tensionRef.current + wave));
      setTension(liveTension);

      if (t - lastEmit > 110) {
        lastEmit = t;
        emitFx({
          type: 'tension',
          tension: liveTension,
          progress: hitsRef.current / Math.max(1, needHitsRef.current),
        });
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, difficulty, slow, fishBehavior, sweetDriftSpeed, zoneW]);

  // Dọn sạch khi đóng
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      clearTimeout(plopTimer.current);
      clearTimeout(sparkTimer.current);
      clearTimeout(popTimer.current);
      clearTimeout(perfectTimer.current);
      clearTimeout(loseEndTimer.current);
      clearFakeNibbleTimers();
      window.clearInterval(liveWaitTimerRef.current);
      if (activeLiveDuelIdRef.current) clearActiveLiveDuel();
      abandon();
      emitFx({ type: 'end' });
    },
    [],
  );

  const flashFeedback = (kind: 'hit' | 'miss' | 'perfect', xVal?: number, label?: string) => {
    setSparkFlash(kind);
    clearTimeout(sparkTimer.current);
    sparkTimer.current = window.setTimeout(() => setSparkFlash('none'), kind === 'perfect' ? 420 : 280);
    if (typeof xVal === 'number') {
      setHitPop({
        seq: ++popSeq.current,
        kind,
        xPct: Math.max(16, Math.min(84, xVal * 100)),
        label,
      });
      clearTimeout(popTimer.current);
      popTimer.current = window.setTimeout(() => setHitPop(null), kind === 'perfect' ? 760 : 540);
    }
  };

  const lastPressAtRef = useRef(0);
  const press = () => {
    const tNow = performance.now();
    if (tNow - lastPressAtRef.current < 55) return;
    lastPressAtRef.current = tNow;
    if (phase === 'aim') {
      launchCast();
      return;
    }
    if (phase === 'wait') {
      lose(nibble ? '😅 Phao mới nhấp nhẹ thôi — giật sớm quá, cá hoảng chạy mất!' : '😅 Giật cần sớm quá, cá chưa kịp đớp mồi!');
      return;
    }
    if (phase === 'bite') {
      clearTimeout(timer.current);
      // Trường hợp Mắc Rong Rêu / Vướng Rác Đáy: vớt lên ngay với thưởng tái chế vàng/XP & cơ hội nhặt Sò!
      const plan = encounterPlanRef.current;
      if (plan?.kind === 'snag_junk' && plan.junkItem) {
        const junk = plan.junkItem;
        const snagRes = apply((st) => resolveSnagJunkCatch(st, junk));
        if (snagRes?.rodWear) notifyRodWear(snagRes.rodWear);
        useGame.getState().saveNow();
        void pushAll();
        audio.reelClick(0.6);
        const shellTxt = snagRes && snagRes.bonusShell > 0 ? ' · +1 🐚 Sò Biển!' : '';
        const wearTxt = junk.heavySnag ? ' · (-1 độ bền cần)' : '';
        const snagMsg = `${junk.emoji} Mắc phải ${junk.name}! ${junk.desc} (+🪙${junk.gold} · +${junk.xp} XP${shellTxt}${wearTxt})`;
        useGame.getState().toast(`${junk.emoji} Vớt được ${junk.name}: +🪙${junk.gold} tái chế${shellTxt}`);
        endSoftOutcome(snagMsg, 'snag');
        return;
      }
      if (cast?.emptyBite) {
        lose('🪱 Cá ranh mãnh rỉa sạch mồi rồi lặn mất… (nâng Cần, Máy Câu & Phao để hạn chế)');
        return;
      }
      const reactionMs = performance.now() - biteStartRef.current;
      const isPerfectHook = reactionMs <= effectivePerfectHookMs;
      perfectHookRef.current = isPerfectHook;
      setPerfectHooked(isPerfectHook);

      if (isPerfectHook) {
        audio.perfectHook();
        setPerfectFlash(true);
        clearTimeout(perfectTimer.current);
        perfectTimer.current = window.setTimeout(() => setPerfectFlash(false), 1150);
        flashFeedback('perfect', 0.5, '⚡ GIẬT HOÀN HẢO!');
      } else {
        audio.reelClick();
      }
      reelTargetRef.current += isPerfectHook ? 165 : 110;
      tensionRef.current = 0.35 + difficulty * 0.2;
      escapePctRef.current = 100;
      escapedTriggeredRef.current = false;
      setEscapePct(100);
      setPhase('reel');
      emitFx({ type: 'tension', tension: tensionRef.current, progress: 0 });
      return;
    }
    if (phase !== 'reel' || !cast || (!useSrv && !roll)) return;

    const v = needleRef.current;
    const liveZoneX = zoneXRef.current;
    const highTierFish = currentFishRarity === 'legendary' || currentFishRarity === 'mythic' || Boolean(roll?.isSuperRare);
    reelTargetRef.current += 135;

    // Kiểm tra pha QUẪY MẠNH đỏ của Thủy Quái: giật lúc cá đang quẫy dữ sẽ gây giật ngược & căng dây cực mạnh!
    if (surgeStateRef.current === 'danger') {
      audio.snap();
      const nextH = highTierFish ? Math.max(0, hits - 1) : hits;
      hitsRef.current = nextH;
      setHits(nextH);
      flashFeedback('miss', v, highTierFish && nextH < hits ? '⚡ QUẪY MẠNH (-1)!' : '⚡ CÁ ĐANG QUẪY MẠNH!');
      setBossShakeSeq((s) => s + 1);
      const m = misses + 1;
      tensionRef.current = Math.min(1, tensionRef.current + 0.42);
      setTension(tensionRef.current);
      escapePctRef.current = Math.max(0, escapePctRef.current - 16);
      setEscapePct(escapePctRef.current);
      setMisses(m);
      emitFx({ type: 'tension', tension: tensionRef.current, progress: nextH / Math.max(1, needHits) });
      if (m >= 3 || tensionRef.current >= 0.99 || escapePctRef.current <= 0) {
        lose('💥 Giật ngược pha Quẫy Mạnh — Thủy Quái giật đứt dây cước!', true);
      }
      return;
    }

    // Móc trúng Rương Báu Dưới Nước (nếu bóng cá đang lướt qua biểu tượng 🧰)!
    const curChest = chestPosRef.current;
    if (curChest !== null && !chestCaughtRef.current && Math.abs(v - curChest) <= 0.072) {
      chestCaughtRef.current = true;
      setChestCaught(true);
      audio.treasure();
      flashFeedback('perfect', curChest, '🧰 MÓC TRÚNG RƯƠNG BÁU!');
      if (v < liveZoneX || v > liveZoneX + zoneW) {
        return;
      }
    }

    if (v >= liveZoneX && v <= liveZoneX + zoneW) {
      const centerDist = Math.abs(v - (liveZoneX + zoneW / 2));
      const deadCenter = centerDist <= zoneW * 0.19;
      const inExhausted = surgeStateRef.current === 'exhausted';
      let gain = inExhausted ? 2 : 1;
      if (deadCenter) {
        centerStreakRef.current += 1;
        setCenterStreak(centerStreakRef.current);
        // Cần 3 lần Chuẩn Tâm liên tiếp mới thưởng +1 nhịp kéo thần tốc!
        if (!inExhausted && centerStreakRef.current % 3 === 0) gain = 2;
      } else {
        centerStreakRef.current = 0;
        setCenterStreak(0);
      }

      const h = Math.min(needHits, hits + gain);
      // Mỗi nhịp kéo trúng hồi thanh Giữ Cá (+14%, hoặc +22% Chuẩn Tâm / Kiệt Sức)!
      escapePctRef.current = Math.min(100, escapePctRef.current + (deadCenter || inExhausted ? 22 : 14));
      setEscapePct(escapePctRef.current);
      audio.reelHit(h, deadCenter || inExhausted);
      const hitLabel = inExhausted
        ? '💫 KIỆT SỨC ×2!'
        : deadCenter
          ? gain >= 2
            ? '⚡ CHUẨN TÂM ×2!'
            : '⚡ CHUẨN TÂM!'
          : '✨ CHUẨN!';
      flashFeedback(deadCenter || inExhausted ? 'perfect' : 'hit', v, hitLabel);
      const prog = Math.min(1, h / Math.max(1, needHits));
      tensionRef.current = Math.min(0.88, Math.max(0.28, tensionRef.current + (deadCenter ? 0.04 : 0.12)));
      if (difficulty >= 0.72 || roll?.isSuperRare) {
        setBossShakeSeq((s) => s + 1);
      }
      hitsRef.current = h;
      setHits(h);
      emitFx({ type: 'hit', tension: tensionRef.current, progress: prog });
      const nextZoneX = 0.08 + Math.random() * Math.max(0.12, 0.84 - zoneW);
      zoneXRef.current = nextZoneX;
      zoneDriftDirRef.current = Math.random() < 0.5 ? 1 : -1;
      setZoneX(nextZoneX);

      // 🦈 BIẾN CỐ GIỮA CHỪNG: CÁ LỚN CƯỚP MỒI! (khi đang kéo cá Thường/Hiếm đạt nửa chặng)
      if (
        !useSrv &&
        roll &&
        !duelOpponent &&
        !ambushTriggeredRef.current &&
        h >= 2 &&
        h < needHits &&
        (currentFishRarity === 'common' || currentFishRarity === 'rare') &&
        Math.random() < (encounterPlanRef.current?.ambushChance ?? 0)
      ) {
        const nowAmbush = Date.now();
        const ambushW = getEffectiveWeather(zoneInfo.mapId, nowAmbush, isNight(nowAmbush));
        const pred = pickPredatorAmbushFish(
          roll.zoneId,
          roll.season,
          roll.weatherId ?? ambushW.id,
          ambushW.isNightNow,
          null,
          roll.fish.id,
        );
        if (pred) {
          ambushTriggeredRef.current = true;
          const predPct = Math.min(0.99, 0.48 + Math.random() * 0.48);
          const predCm = Math.round((pred.cm[0] + (pred.cm[1] - pred.cm[0]) * predPct) * 10) / 10;
          setRoll({
            ...roll,
            fish: pred,
            cm: predCm,
            pct: predPct,
            tier: sizeTierOf(predPct),
          });
          setExtraNeedHits((x) => x + 2);
          escapePctRef.current = Math.min(100, escapePctRef.current + 36);
          setEscapePct(escapePctRef.current);
          setBossShakeSeq((s) => s + 1);
          sfx.lineStress();
          audio.biteSplash();
          const aMsg = `🦈 CÁ LỚN CƯỚP MỒI! ${pred.emoji} ${pred.name} vừa đớp mất mồi trên dây (+2 nhịp kéo)!`;
          setAmbushBanner(aMsg);
          flashFeedback('perfect', 0.5, '🦈 CƯỚP MỒI!');
          useGame.getState().toast(aMsg, 'ok');
          return;
        }
      }

      if (h >= needHits) {
        if (useSrv) {
          void landOnline();
          return;
        }
        if (!roll) return;

        // Kéo 0 lỗi chắc chắn lên cá; trượt 1 nhịp trên cá quý hoặc ≥2 nhịp sẽ có rủi ro đứt dây thực sự!
        const spRaritySnap = SPECIES_BY_ID[roll.fish.id]?.rarity ?? 'common';
        const riskyMiss = misses >= 2 || (misses >= 1 && (spRaritySnap === 'epic' || spRaritySnap === 'legendary' || spRaritySnap === 'mythic' || roll.isSuperRare));
        if (riskyMiss && Math.random() < lineSnapChance(roll.pct, cast.miss) * (misses >= 2 ? 0.85 : 0.35)) {
          lose(`💥 Cước căng cực đại do trượt nhịp! ${roll.fish.name} (${roll.cm}cm) giật đứt dây thoát mất…`, true);
          return;
        }

        const hadBefore = Boolean(useGame.getState().game.fishing?.best?.[roll.fish.id]);
        let wasFrenzyCatch = false;
        let treasureLoot: MidReelTreasureLoot | null = null;
        let bossHitLocal: ReturnType<typeof applySeaBossCatchDamage> | null = null;
        const spRar = (SPECIES_BY_ID[roll.fish.id]?.rarity ?? (roll.isSuperRare ? 'mythic' : 'common')) as
          | 'common'
          | 'rare'
          | 'epic'
          | 'legendary'
          | 'mythic';
        const res = apply((st, now) => {
          const evCatch = getActiveLakeEvent(now);
          const frenzyBonus = evCatch.active && roll.zoneId === evCatch.zoneId;
          wasFrenzyCatch = frenzyBonus;
          const r = catchFish(
            st,
            {
              id: roll.fish.id,
              cm: roll.cm,
              pct: roll.pct,
              zoneId: roll.zoneId,
              season: roll.season,
              isSuperRare: roll.isSuperRare,
              perfectHook: perfectHookRef.current,
              hotspot: hotspotActive,
              nearCampfire: Boolean(worldInfo.nearCampfire),
              depth,
              onBoat: isOnBoat,
              partyMemberCount,
              underTierGap,
            },
            now,
          );
          if (frenzyBonus) {
            const topFish = st.fishing?.fishBag?.[0];
            if (topFish && topFish.priceGold > 0) {
              topFish.priceGold = Math.round(topFish.priceGold * evCatch.goldMult);
            }
            const extraGold = Math.max(10, Math.round((topFish?.priceGold ?? roll.fish.price) * 0.1));
            earnGold(st, extraGold);
            const frenzyPct = Math.round((evCatch.goldMult - 1) * 100);
            r.msg = `${r.msg} · ⚡ Sốt Cá Vàng +${frenzyPct}% giá & +🪙${extraGold.toLocaleString()}`;
          }
          if (chestCaughtRef.current) {
            treasureLoot = grantMidReelTreasure(st, roll.zoneId, now);
          }
          const bossSched = getActiveSeaBossSchedule(now);
          const canHitBoss =
            !req.duel &&
            (req.seaBossId === bossSched.boss.id || (!req.seaBossId && bossSched.zoneId === roll.zoneId));
          if (canHitBoss) {
            bossHitLocal = applySeaBossCatchDamage(
              st,
              {
                rarity: spRar,
                sizeCm: roll.cm,
                perfectHook: perfectHookRef.current,
                comboStreak: st.fishingCombo?.streak ?? 0,
                mutationId: r.mutation ?? null,
                zoneId: roll.zoneId,
                seaBossId: req.seaBossId ?? bossSched.boss.id,
                baitId: selectedBait,
              },
              now,
            );
          }
          return r;
        });
        setIsNewSpecies(!hadBefore);
        setCaughtInFrenzy(wasFrenzyCatch);
        setWinTreasure(treasureLoot);
        if (bossHitLocal && (bossHitLocal as ReturnType<typeof applySeaBossCatchDamage>).hit) {
          const bh = bossHitLocal as ReturnType<typeof applySeaBossCatchDamage>;
          setLastBossHit({ seq: Date.now(), damage: bh.damage, crit: bh.crit, justDefeated: bh.justDefeated });
          setWinBossDmg({ damage: bh.damage, crit: bh.crit, justDefeated: bh.justDefeated, bonusDrops: bh.bonusDrops });
          setRemoteBossHpSync({ bossId: bh.bossId, hp: bh.bossHp });
          broadcastSeaBossHit(bh.bossId, bh.damage, bh.bossHp, bh.bossMaxHp);
          if (bh.justDefeated) {
            sfx.levelUp();
            useGame.getState().toast(`👑 Đã hạ gục ${bh.bossName}! Vào Sự Kiện để nhận rương thưởng!`, 'ok');
          } else if (bh.weaknessHit) {
            useGame.getState().toast(`🎯 KHẮC HỆ +35% DMG! Gây -${bh.damage.toLocaleString()} lên ${bh.bossName} [${bh.phaseLabel}]!`, 'ok');
          } else if (bh.newlyUnlockedMilestones.length > 0) {
            useGame.getState().toast(`🎁 Đã mở khóa Mốc Rương ${bh.bossName} — bấm 🎁 nhận thưởng!`, 'ok');
          }
          if (bh.bonusDrops.length > 0) {
            const rodDrop = bh.bonusDrops.find((d) => d.kind === 'rod');
            const summary = formatBossBonusDropsSummary(bh.bonusDrops);
            if (rodDrop) {
              sfx.rarityCatch(rodDrop.rarity === 'MYTHIC' ? 'mythic' : 'legendary', true);
              const playerName = useGame.getState().game.profile?.name || 'Cần Thủ';
              broadcastCatchAlert(`🐉 ${playerName} đánh ${bh.bossName} rơi thẳng ${rodDrop.emoji} ${rodDrop.name} [${rodDrop.rarity}]!`, {
                emoji: rodDrop.emoji,
                rarity: rodDrop.rarity === 'MYTHIC' ? 'mythic' : 'legendary',
              });
            }
            useGame.getState().toast(`🌟 BOSS RƠI KHO BÁU: ${summary}!`, 'ok');
          }
        }
        reportPartyCatch(roll.fish.name, spRar);
        if (duelOpponent) {
          settleDuelRound({
            rarity: spRar,
            sizeCm: roll.cm,
            perfectHook: perfectHookRef.current,
            mutationId: res?.mutation ?? null,
            fishName: roll.fish.name,
            fishEmoji: roll.fish.emoji,
          });
        }
        if (res) {
          const latestBag = res.caught ?? useGame.getState().game.fishing?.fishBag?.[0];
          setCaughtUuid(latestBag?.uuid ?? null);
          setWinMoment(res.newMoment ?? null);
          setRelicDroppedWin(Boolean(res.relicDropped));
          useGame.getState().saveNow();
          void pushAll();
          setResult(res);
          if (res.rankOvertake) {
            setTopOvertake(res.rankOvertake);
            const ro = res.rankOvertake;
            useGame.getState().toast(`🎉 BỨT PHÁ TOP ${ro.newRank} BẢNG CÂU CÁ! Nhận danh hiệu « ${ro.title.name} »!`);
          }
          if (res.relicDropped) {
            useGame.getState().toast('🔮 Nhặt được +1 Cổ Vật Phù Phép!', 'ok');
          }
          if (res.speciesStarUp && res.speciesStar) {
            useGame.getState().toast(
              `⭐ THĂNG CẤP TINH THÔNG LOÀI: ${roll.fish.name} đạt ${'★'.repeat(res.speciesStar)} (+${res.speciesStar === 3 ? '16' : res.speciesStar === 2 ? '9' : '4'}% giá bán & tăng đột biến)!`,
              'ok',
            );
          }
          if (res.bottleFound) {
            audio.bottle();
            useGame.getState().toast(`🍾 Vớt được Chai Thư "${res.bottleFound.title}"! Mở Kho Báu/Chai Thư để đọc & săn kho báu!`, 'ok');
          }
          // 🎉 KÉO ĐÔI THẦN SẦU: Giật Hoàn Hảo + kéo 0 lỗi (hoặc hưởng chỉ số VIP Kéo Đôi Song Ngư!)
          if (
            shouldTriggerDoubleCatch({
              perfectHook: perfectHookRef.current,
              misses,
              hotspot: hotspotActive,
              weatherId: roll.weatherId ?? liveWeather.id,
              isDuel: Boolean(duelOpponent),
              extraChance: activeTackle(useGame.getState().game).enchantDoubleCatchChance,
            })
          ) {
            const nowD = Date.now();
            const dW = getEffectiveWeather(zoneInfo.mapId, nowD, isNight(nowD));
            const bonusFish = pickDoubleCatchBonusFish(roll.zoneId, roll.season, dW.id, dW.isNightNow, null);
            if (bonusFish) {
              const bPct = 0.25 + Math.random() * 0.6;
              const bCm = Math.round((bonusFish.cm[0] + (bonusFish.cm[1] - bonusFish.cm[0]) * bPct) * 10) / 10;
              apply((st, now) => {
                catchFish(
                  st,
                  {
                    id: bonusFish.id,
                    cm: bCm,
                    pct: bPct,
                    zoneId: roll.zoneId,
                    season: roll.season,
                    perfectHook: true,
                    hotspot: hotspotActive,
                    depth,
                    onBoat: isOnBoat,
                  },
                  now,
                );
              });
              useGame.getState().saveNow();
              void pushAll();
              const dMsg = `🎉 KÉO ĐÔI THẦN SẦU! Trúng thêm ${bonusFish.emoji} ${bonusFish.name} (${bCm}cm) vào Giỏ Cá!`;
              setDoubleCatchMsg(dMsg);
              audio.comboMilestone();
              useGame.getState().toast(dMsg, 'ok');
            }
          }
          if (res.treasureClaimedMsg) {
            audio.treasure();
            useGame.getState().toast(res.treasureClaimedMsg, 'ok');
          }
          if (treasureLoot) {
            useGame.getState().toast((treasureLoot as MidReelTreasureLoot).summary, 'ok');
          }
          useGame.getState().toast(res.msg);
          notifyRodWear(res.rodWear);
          notifyTackleWear(res.reelWear);
          notifyTackleWear(res.bobberWear);
          for (const id of res.titles) {
            const t = TITLE_BY_ID[id];
            if (t) useGame.getState().toast(`🏷️ Danh hiệu mới: ${t.name} — chọn ở 👤 Nhân vật`);
          }
        }
        if (spRar === 'mythic' || spRar === 'legendary' || Boolean(res?.mutation)) {
          const playerName = useGame.getState().game.profile?.name || 'Cần Thủ';
          const winMut = res?.mutation ? FISH_MUTATIONS[res.mutation] : undefined;
          const mutLabel = winMut ? ` · ${winMut.emoji} ${winMut.shortName}` : '';
          broadcastCatchAlert(`🎉 ${playerName} vừa câu được ${formatFishNameWithEmoji(roll.fish.name, roll.fish.emoji)} ${roll.cm}cm${mutLabel}!`, {
            emoji: roll.fish.emoji,
            rarity: spRar,
          });
        }
        emitFx({ type: 'catch', emoji: roll.fish.emoji, fishId: roll.fish.id, rarity: spRar });
        audio.rarityCatch(spRar, Boolean(res?.mutation));
        setPhase('win');
      }
    } else {
      audio.snap();
      const nextH = highTierFish ? Math.max(0, hits - 1) : hits;
      hitsRef.current = nextH;
      setHits(nextH);
      flashFeedback('miss', v, highTierFish && nextH < hits ? '💥 TRƯỢT (-1)!' : '💥 TRƯỢT!');
      setBossShakeSeq((s) => s + 1);
      const m = misses + 1;
      tensionRef.current = Math.min(1, tensionRef.current + 0.32);
      setTension(tensionRef.current);
      escapePctRef.current = Math.max(0, escapePctRef.current - 14);
      setEscapePct(escapePctRef.current);
      setMisses(m);
      emitFx({ type: 'tension', tension: tensionRef.current, progress: nextH / Math.max(1, needHits) });
      if (m >= 3 || tensionRef.current >= 0.99 || escapePctRef.current <= 0) {
        lose('💥 Cước quá căng — cá quẫy mạnh giật đứt lưỡi câu thoát mất!', true);
      }
    }
  };

  // Tải bưu thiếp PNG lưu niệm 1-chạm từ Khoảnh Khắc Vinh Danh vừa tạo
  const handleDownloadPostcard = async () => {
    if (!winMoment || savingPng === 'saving') return;
    setSavingPng('saving');
    try {
      const activeTitleId = g.titles?.active;
      const activeTitleName = activeTitleId && TITLE_BY_ID[activeTitleId] ? TITLE_BY_ID[activeTitleId].name : null;
      await downloadMomentPostcard(winMoment, {
        playerName: g.profile?.name || 'Cần Thủ',
        activeTitle: activeTitleName,
      });
      sfx.coin();
      setSavingPng('saved');
      useGame.getState().toast('🖼️ Đã tải ảnh bưu thiếp PNG lưu niệm về máy!', 'ok');
    } catch {
      setSavingPng('idle');
      useGame.getState().toast('⚠️ Không thể xuất ảnh PNG lúc này — hãy thử mở trong Album!', 'err');
    }
  };

  // Bán nhanh con cá vừa câu được ngay tại màn hình Chiến Lợi Phẩm
  const handleQuickSell = () => {
    if (!caughtUuid || quickSold) return;
    const bagFish = (useGame.getState().game.fishing?.fishBag ?? []).find((f) => f.uuid === caughtUuid);
    if (!bagFish) return;
    if (bagFish.locked) {
      useGame.getState().toast(
        bagFish.mutation
          ? '🔒 Cá Đột Biến quý hiếm được tự động khóa bảo vệ — mở khóa trong 🐟 Kho Cá nếu muốn bán!'
          : '🔒 Cá Thần Thoại được tự động khóa bảo vệ — mở khóa trong 🐟 Kho Cá nếu muốn bán!',
      );
      return;
    }
    const fishId = bagFish.id;
    act((st) => {
      const sold = sellFish(st, caughtUuid);
      sfx.coin();
      const label = sold.gems > 0 ? `+💎${sold.gems} KC` : `+🪙${sold.gold.toLocaleString()}`;
      setQuickSold(label);
      useGame.getState().toast(sold.msg, 'ok');
    });
    useGame.getState().saveNow();
    void pushAll();
    void removeFishFromChestIfPresent(fishId, 1);
  };

  // Ghim / lưu 1 chạm Khoảnh Khắc từ thẻ Chiến Lợi Phẩm (hoạt động cho mọi con cá!)
  const handlePinWinMoment = () => {
    const fishId = useSrv ? srvRes?.fish_id : roll?.fish.id;
    const fishName = useSrv ? srvRes?.name : roll?.fish.name;
    const fishEmoji = useSrv ? srvRes?.emoji : roll?.fish.emoji;
    const fishCm = useSrv ? srvRes?.cm : roll?.cm;
    const fishKgVal = useSrv ? srvRes?.kg : roll ? fishKg(roll.cm) : undefined;
    if (!fishId || !fishName) return;

    const outcome = apply((st, now) => {
      let target = winMoment
        ? (st.memories ?? []).find((m) => m.id === winMoment.id) ?? null
        : null;
      if (!target) {
        const spDef = SPECIES_BY_ID[fishId];
        const mapName = MAP_DISPLAY_NAME[zoneInfo.mapId] ?? 'Vịnh Thanh Bình';
        target = recordTrophyMoment(st, {
          kind: winMutation
            ? 'mutation'
            : winFishRarity === 'mythic'
              ? 'mythic'
              : winFishRarity === 'legendary'
                ? 'legendary'
                : (useSrv ? srvRes?.record : result?.record)
                  ? 'record'
                  : 'snapshot',
          createdAt: now,
          zoneId: zoneInfo.id,
          zoneName: zoneInfo.name,
          mapId: zoneInfo.mapId,
          mapName,
          fishId,
          fishName,
          fishEmoji: fishEmoji ?? spDef?.emoji ?? '🐟',
          rarity: winFishRarity as 'common' | 'rare' | 'epic' | 'legendary' | 'mythic',
          cm: fishCm,
          kg: fishKgVal,
          priceGold: quickSellCalc?.finalGold ?? caughtBagItem?.priceGold,
          mutation: winMutation,
          title: `${fishName} · ${fishCm ?? 0}cm`,
          caption: `${st.profile?.name || 'Cần Thủ'} câu được tại ${zoneInfo.name} · ${mapName}`,
          pinned: false,
        });
      }
      const pinRes = togglePinMoment(st, target.id);
      return { moment: { ...target, pinned: pinRes.ok ? pinRes.pinned : target.pinned }, pinRes };
    });

    if (!outcome) return;
    setWinMoment(outcome.moment);
    useGame.getState().saveNow();
    void pushAll();
    if (outcome.pinRes.ok) {
      sfx.coin();
      useGame
        .getState()
        .toast(outcome.pinRes.pinned ? '📌 Đã ghim Khoảnh Khắc lên Hồ Sơ!' : 'Đã bỏ ghim Khoảnh Khắc', 'ok');
    } else {
      useGame.getState().toast(outcome.pinRes.reason || '📸 Đã lưu vào Phòng Lưu Niệm (đã đủ 3 ghim tối đa)!', 'ok');
    }
  };

  // Phím tắt ổn định bằng ref — tránh re-bind addEventListener 60 lần/giây khi thanh lực/cá chạy!
  const keyHandlerRef = useRef<(e: KeyboardEvent) => void>(() => undefined);
  keyHandlerRef.current = (e: KeyboardEvent) => {
    if (showDuelSummary && duelMatchResult) {
      if (e.code === 'Escape') {
        emitFx({ type: 'end' });
        onClose();
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        handleDuelRematch();
      }
      return;
    }
    if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') {
      e.preventDefault();
      if (phase === 'bait') return;
      if (phase === 'win' || phase === 'lose') {
        continueFishing();
      } else if (phase !== 'cast' && phase !== 'land') {
        press();
      }
    }
    if (phase === 'bait') {
      const num = parseInt(e.key, 10);
      if (!isNaN(num) && num >= 1 && num <= Math.min(9, baits.length)) {
        e.preventDefault();
        pickBaitForAim(baits[num - 1].id);
      } else if (e.key === '0') {
        e.preventDefault();
        pickBaitForAim(null);
      }
    }
    if (e.code === 'Escape') {
      emitFx({ type: 'end' });
      onClose();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandlerRef.current(e);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Thông tin Thế giới, Vùng Câu, Cảnh sắc 22 vùng, Sự kiện khung giờ, Tiến độ loài & Đề xuất Cần Câu
  const zoneInfo = req.zoneId ? ZONE_BY_ID[req.zoneId] ?? FISHING_ZONES[0] : FISHING_ZONES[0];
  const zoneTheme = getZoneFishingTheme(zoneInfo.id);
  const worldMeta = WORLD_FISHING_META[zoneTheme.worldId];
  const season = getCurrentSeason();
  const nowTick = useGame((s) => s.now);
  const liveEvent = getActiveLakeEvent(nowTick);
  const inFrenzy = liveEvent.active && zoneInfo.id === liveEvent.zoneId;
  const timedMapStatus = isTimedMap(zoneInfo.mapId)
    ? getTimedMapStatus(zoneInfo.mapId, nowTick, g.mapPasses)
    : null;
  // Phase 7: World Sea Boss Raid & Điểm Câu Hoàng Kim
  const activeSeaBossSched = getActiveSeaBossSchedule(nowTick);
  const isSeaBossActive =
    !duelOpponent &&
    (req.seaBossId === activeSeaBossSched.boss.id ||
      (!req.seaBossId && activeSeaBossSched.zoneId === zoneInfo.id));
  const seaBossState: WorldSeaBossState = useMemo(() => {
    const base: WorldSeaBossState =
      g.seaBoss &&
      g.seaBoss.cycleId === activeSeaBossSched.cycleId &&
      g.seaBoss.bossId === activeSeaBossSched.boss.id
        ? g.seaBoss
        : {
            cycleId: activeSeaBossSched.cycleId,
            bossId: activeSeaBossSched.boss.id,
            hp: activeSeaBossSched.boss.maxHp,
            maxHp: activeSeaBossSched.boss.maxHp,
            myDamage: 0,
            hits: 0,
            claimedMilestones: [],
            defeated: false,
            defeatClaimed: false,
          };
    if (remoteBossHpSync && remoteBossHpSync.bossId === base.bossId && remoteBossHpSync.hp < base.hp) {
      return { ...base, hp: remoteBossHpSync.hp, defeated: base.defeated || remoteBossHpSync.hp <= 0 };
    }
    return base;
  }, [g.seaBoss, activeSeaBossSched.cycleId, activeSeaBossSched.boss.id, activeSeaBossSched.boss.maxHp, remoteBossHpSync]);
  const activeRoomBlessing = getActiveRoomBlessing(g, nowTick);
  const activeBlessingDef = activeRoomBlessing ? ROOM_BLESSING_BY_ID[activeRoomBlessing.kind] : null;
  const partyBonus = getPartyBonusSummary(partyMemberCount);
  const equippedBoat = getEquippedBoat(g);
  const petBonuses = getActivePetFishingBonuses(g);
  const activeGoldenSpot = getActiveGoldenSpotBuff(g, zoneInfo.mapId, zoneInfo.id, nowTick);
  const isGoldenSpotActive = Boolean(activeGoldenSpot || req.salvageBoost);
  const playerLook = useMemo(() => heroLook(g), [g]);
  const playerChibiId = resolveProfileChibiId(g.profile);
  const playerName = g.profile?.name || 'Bạn';
  const duelMyTotal = duelRounds.reduce((s, r) => s + r.myScore, 0);
  const duelOppTotal = duelRounds.reduce((s, r) => s + r.oppScore, 0);
  const liveWinMomentPinned = useMemo(() => {
    if (!winMoment) return false;
    const found = (g.memories ?? []).find((m) => m.id === winMoment.id);
    return Boolean(found ? found.pinned : winMoment.pinned);
  }, [g.memories, winMoment]);
  // Đồng bộ Ngày/Đêm & Thời tiết ngẫu nhiên toàn thế giới theo bản đồ hiện tại
  const liveWeather = getEffectiveWeather(zoneInfo.mapId, nowTick, isNight(nowTick));
  const effectiveRain = liveWeather.isRainNow;
  const effectiveNight = liveWeather.isNightNow;
  const microEvent = getActiveMicroEvent(nowTick);
  const chumCount = Math.floor(Number(g.chumBuckets) || 0);
  const goldenTide = getGoldenTideStatus(nowTick);
  const caughtBagItem = caughtUuid ? (g.fishing?.fishBag ?? []).find((f) => f.uuid === caughtUuid) : undefined;
  const quickSellCalc = caughtBagItem ? effectiveFishSellGold(caughtBagItem, nowTick, g) : null;

  const zoneSpeciesStats = useMemo(() => {
    const species = ALL_FISH_SPECIES.filter(
      (f) => f.zoneId === zoneInfo.id || (f.zoneId === 0 && f.season === season.id),
    );
    const best = g.fishing?.best ?? {};
    const bagIds = new Set((g.fishing?.fishBag ?? []).map((f) => f.id));
    const discovered = species.filter((f) => Boolean(best[f.id]) || bagIds.has(f.id)).length;
    const mythic = SPECIES_BY_ID[zoneInfo.superRareFishId];
    return { total: species.length, discovered, mythic };
  }, [zoneInfo.id, zoneInfo.superRareFishId, season.id, g.fishing?.best, g.fishing?.fishBag]);

  const playerRodLevel = getRodPowerLevel(rod);
  const recRodLevel = zoneInfo.recommendedRodLevel;
  const rodReady = playerRodLevel >= recRodLevel;
  const recTier = RECOMMENDED_ROD_TIER[recRodLevel] ?? RECOMMENDED_ROD_TIER[1];

  // Thông tin cá chiến lợi phẩm (hỗ trợ đồng bộ cả offline và online!)
  const winFishId = useSrv ? srvRes?.fish_id : roll?.fish.id;
  const winSpeciesDef = winFishId ? SPECIES_BY_ID[winFishId] : undefined;
  const winFishRarity = useSrv
    ? srvRes?.rarity ?? 'common'
    : roll
      ? winSpeciesDef?.rarity ?? (roll.isSuperRare ? 'mythic' : roll.fish.rare ? 'rare' : 'common')
      : 'common';
  const winColor = FISH_RARITY_COLOR[winFishRarity] ?? '#38bdf8';
  const winMutation = caughtBagItem?.mutation ?? (useSrv ? srvCatchMeta?.mutation : result?.mutation);
  const winMutationDef = winMutation ? FISH_MUTATIONS[winMutation] : undefined;
  const winComboStreak = useSrv ? srvCatchMeta?.comboStreak : result?.comboStreak;
  const winSpeciesStar = useSrv ? srvCatchMeta?.speciesStar : result?.speciesStar;
  const winSpeciesStarUp = useSrv ? srvCatchMeta?.speciesStarUp : result?.speciesStarUp;
  const winBottleFound = useSrv ? srvCatchMeta?.bottleFound : result?.bottleFound;
  const winTreasureClaimed = useSrv ? srvCatchMeta?.treasureClaimedMsg : result?.treasureClaimedMsg;
  const inPerfectBiteWindow = phase === 'bite' && biteElapsedMs <= effectivePerfectHookMs;
  const perfectRingPct = Math.max(0, 1 - biteElapsedMs / effectivePerfectHookMs);
  const perfectBarSpanPct = Math.min(80, Math.round((effectivePerfectHookMs / effectiveBiteWindowMs) * 100));
  const isBossFight = phase === 'reel' && (difficulty >= 0.8 || Boolean(roll?.isSuperRare) || tension >= 0.78);

  const winTier = useMemo(() => {
    if (!useSrv && roll) return SIZE_TIERS[roll.tier] ?? null;
    if (useSrv && srvRes && winSpeciesDef) {
      const span = Math.max(1, winSpeciesDef.cm[1] - winSpeciesDef.cm[0]);
      const pct = Math.max(0, Math.min(1, (srvRes.cm - winSpeciesDef.cm[0]) / span));
      return SIZE_TIERS[sizeTierOf(pct)] ?? null;
    }
    return null;
  }, [useSrv, roll, srvRes, winSpeciesDef]);

  const mythicTeaserText = useMemo(() => {
    if (!zoneSpeciesStats.mythic) return '';
    const formatted = formatFishNameWithEmoji(zoneSpeciesStats.mythic.name, zoneSpeciesStats.mythic.emoji);
    return formatted.startsWith('👑') ? formatted : `👑 ${formatted}`;
  }, [zoneSpeciesStats.mythic]);

  const tensionPct = Math.round(tension * 100);
  const tensionColor = tension >= 0.78 ? '#ef4444' : tension >= 0.5 ? '#f59e0b' : '#10b981';
  const progressPct = Math.round((hits / Math.max(1, needHits)) * 100);
  const isPerfectAim = aimPower >= SWEET_MIN && aimPower <= SWEET_MAX;

  const shellBg =
    phase === 'bite'
      ? inPerfectBiteWindow
        ? `radial-gradient(circle at 50% 0%, rgba(253, 224, 71, 0.36), transparent 64%), linear-gradient(180deg, rgba(84, 24, 26, 0.96), rgba(28, 10, 16, 0.98))`
        : `radial-gradient(circle at 50% 0%, rgba(251, 113, 133, 0.34), transparent 64%), linear-gradient(180deg, rgba(84, 20, 28, 0.96), rgba(30, 10, 16, 0.98))`
      : phase === 'win'
        ? winMutationDef
          ? `radial-gradient(circle at 50% 8%, ${winMutationDef.color}42, transparent 62%), ${zoneTheme.panelBg}`
          : `radial-gradient(circle at 50% 10%, ${winColor}38, transparent 62%), ${zoneTheme.panelBg}`
        : zoneTheme.panelBg;

  const shellBorder =
    phase === 'bite'
      ? inPerfectBiteWindow
        ? '#fde047'
        : '#fb7185'
      : phase === 'win'
        ? winMutationDef
          ? winMutationDef.color
          : winColor
        : sparkFlash === 'perfect'
          ? '#fde047'
          : sparkFlash === 'hit'
            ? '#34d399'
            : sparkFlash === 'miss'
              ? '#ef4444'
              : hotspotActive
                ? 'rgba(103, 232, 249, 0.78)'
                : inFrenzy
                  ? 'rgba(250, 204, 21, 0.72)'
                  : zoneTheme.panelBorder;

  const shellShadow =
    phase === 'bite'
      ? inPerfectBiteWindow
        ? '0 0 36px rgba(253, 224, 71, 0.65), 0 14px 36px rgba(0, 0, 0, 0.7)'
        : '0 0 32px rgba(251, 113, 133, 0.58), 0 14px 36px rgba(0, 0, 0, 0.7)'
      : phase === 'win'
        ? winMutationDef
          ? `0 0 32px ${winMutationDef.color}66, 0 0 14px ${winMutationDef.glow}44, 0 18px 42px rgba(0, 0, 0, 0.74)`
          : `0 0 28px ${winColor}44, 0 18px 42px rgba(0, 0, 0, 0.72)`
        : sparkFlash === 'perfect'
          ? '0 0 32px rgba(253, 224, 71, 0.62), 0 16px 40px rgba(0, 0, 0, 0.7)'
          : inFrenzy
            ? `0 0 24px rgba(250, 204, 21, 0.28), 0 16px 40px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.16)`
            : `0 0 24px ${zoneTheme.panelGlow}, 0 16px 40px rgba(0, 0, 0, 0.7), inset 0 1px 0 rgba(255, 255, 255, 0.16)`;

  const cssVars = {
    '--fg-bg': shellBg,
    '--fg-border': shellBorder,
    '--fg-shadow': shellShadow,
    '--fg-accent': zoneTheme.accent,
    '--fg-secondary': zoneTheme.secondary,
  } as CSSProperties;

  return (
    <div className={`fish-hud fg-hud ${phase === 'wait' ? 'is-wait' : ''}`} style={cssVars}>
      <FishingGameStyles />
      <FishingPhase7Styles />

      <div
        className={`fishing compact fg-shell ${phase === 'bite' ? 'is-bite' : ''} ${isBossFight ? 'is-boss-tug' : ''}`}
        data-shake={bossShakeSeq}
      >
        {/* ==================== 1. HEADER SIÊU GỌN 1 HÀNG (V1–V22) ==================== */}
        <div className={`fg-hero ${phase === 'wait' || phase === 'win' ? 'compact' : ''}`}>
          <ZoneFishingBackdrop
            zoneId={zoneInfo.id}
            night={effectiveNight}
            rain={effectiveRain}
            frenzy={inFrenzy || isGoldenSpotActive || Boolean(timedMapStatus?.open)}
            phase={phase}
            height={phase === 'wait' || phase === 'win' ? 46 : 54}
            className="fg-hero-svg"
          />

          <div className="fg-hero-content">
            {/* TRÁI: Vùng câu gọn 1 dòng */}
            <div className="fg-zone-inline" title={`${worldMeta.shortName} · ${zoneInfo.name} — ${zoneInfo.sub}`}>
              <span className="fg-zone-emoji" aria-hidden="true">{zoneInfo.emoji}</span>
              <b className="fg-zone-label">V{zoneInfo.id} · {zoneInfo.name}</b>
              {phase === 'wait' && <span className="fg-timer-pill">⏱ {fmtSec(elapsed)}</span>}
            </div>

            {/* PHẢI: Micro-pills ngữ cảnh (chỉ hiện khi cần thiết) */}
            <div className="fg-meta-pills">
              {liveComboStreak >= 2 && (
                <span
                  key={comboPulseKey}
                  className={`fg-combo-pill ${liveComboStreak >= 5 ? 'hot' : ''}`}
                  title={`Chuỗi ×${liveComboStreak} (Kỷ lục ×${g.fishingCombo?.best ?? liveComboStreak}) · +${comboInfo.luckPct}% may mắn · +${Math.round((comboInfo.goldMult - 1) * 100)}% vàng`}
                >
                  🔥 ×{liveComboStreak}
                </span>
              )}
              {isGoldenSpotActive && (
                <span
                  className="fg-micro-pill frenzy"
                  title={`Điểm Câu Hoàng Kim: +32% cá hiếm, +45% Thần Ngư & +22% Đột Biến!${activeGoldenSpot ? ` Còn ${formatEventCountdown(Math.max(0, activeGoldenSpot.until - nowTick))}` : ''}`}
                >
                  🌟 Điểm Vàng
                </span>
              )}
              {hotspotActive && !isGoldenSpotActive && (
                <span
                  className="fg-micro-pill hotspot"
                  title={
                    deepHotspotActive
                      ? 'Vùng Nước Cá Hiếm Ngoài Khơi: Cắn nhanh -22% · +38% cá hiếm & +12% cỡ cá!'
                      : 'Điểm Sủi Bọt Cá Hiếm: Cắn nhanh -18% · +22% hiếm & đột biến'
                  }
                >
                  {deepHotspotActive ? '✨🐟 +38%' : '✨'}
                </span>
              )}
              {inFrenzy && (
                <span
                  className="fg-micro-pill frenzy"
                  title={`Sốt Cá Vàng +${Math.round((liveEvent.rareMult - 1) * 100)}% Hiếm · +${Math.round((liveEvent.goldMult - 1) * 100)}% giá · còn ${formatEventCountdown(liveEvent.remainingMs)}`}
                >
                  ⚡ Sốt Cá
                </span>
              )}
              {!duelOpponent && (
                <span
                  className={`fg-rod-rec ${rodReady ? 'ready' : 'warn'}`}
                  title={
                    rodReady
                      ? `Cần hiện tại (${rod.rarity}) đủ sức cho V${zoneInfo.id} (đề xuất ${recTier.label})`
                      : `Vượt Cấp! V${zoneInfo.id} đề xuất Cần ${recTier.label} (hiện tại ${rod.rarity}) — cá giằng mạnh hơn nhưng thưởng +20% XP!`
                  }
                >
                  {rodReady ? '✓' : '🔥'} {recTier.label}{!rodReady ? ' +20% XP' : ''}
                </span>
              )}
              <span
                className="fg-micro-pill"
                style={{
                  borderColor: `${liveWeather.def.color}88`,
                  background: liveWeather.def.bg,
                  color: '#f8fafc',
                }}
                title={`${liveWeather.displayEmoji} ${liveWeather.displayName} (đổi sau ${liveWeather.remainingText} → ${liveWeather.nextDisplayEmoji} ${liveWeather.nextDisplayName})\n• ${liveWeather.def.summary}\n• Độ khó kéo: +${Math.round(liveWeather.def.diffBonus * 100)}%\n• Cá ưa thích: ${liveWeather.def.fishHint}`}
              >
                {liveWeather.displayEmoji} {liveWeather.displayName}
              </span>
              <span
                className="fg-species-pill"
                title={`Đã khám phá ${zoneSpeciesStats.discovered}/${zoneSpeciesStats.total} loài tại ${zoneInfo.name}${mythicTeaserText ? ` · Thần Ngư: ${mythicTeaserText}` : ''}`}
              >
                🐟 {zoneSpeciesStats.discovered}/{zoneSpeciesStats.total}
              </span>
            </div>
          </div>
        </div>

        {/* ==================== 1B. PHASE 7/8: ⚔️ 1v1 DUEL ARENA / 🐉 SEA BOSS RAID HUD ==================== */}
        {duelOpponent && !showDuelSummary && (
          <DuelArenaHeader
            playerName={playerName}
            playerLook={playerLook}
            playerChibiId={playerChibiId}
            opponent={duelOpponent}
            myScore={duelMyTotal}
            oppScore={duelOppTotal}
            rounds={duelRounds}
            lastOppToast={duelLastOppToast}
            isLivePvp={isLivePvp}
            waitingOppSec={waitingOppSec}
          />
        )}

        {isSeaBossActive && (
          <SeaBossRaidBanner
            boss={activeSeaBossSched.boss}
            bossState={seaBossState}
            remainingMs={activeSeaBossSched.remainingMs}
            lastHit={lastBossHit}
            remoteHitTicker={remoteBossTicker}
            onOpenBossHub={() => {
              sfx.click();
              emitFx({ type: 'end' });
              onClose();
              bus.emit('events_tab', 'boss');
            }}
          />
        )}

        {/* ==================== 2. DẢI BUFF NGỮ CẢNH (CHỈ HIỆN KHI THỰC SỰ KÍCH HOẠT) ==================== */}
        {(nearCampfire ||
          nearbyPeers > 0 ||
          Boolean(activeBlessingDef) ||
          partyBonus.active ||
          isOnBoat ||
          Boolean(petBonuses.petId && petBonuses.level >= 1) ||
          (timedMapStatus && timedMapStatus.open && !inFrenzy)) && (
          <div className="fg-phase4-buff-strip">
            {activeBlessingDef && activeRoomBlessing && (
              <span
                className="fg-campfire-pill"
                style={{
                  borderColor: `${activeBlessingDef.color}99`,
                  background: `${activeBlessingDef.color}28`,
                  color: '#fef9c3',
                }}
                title={`${activeBlessingDef.name} (của ${activeRoomBlessing.hostName}): ${activeBlessingDef.summary} · còn ${formatEventCountdown(Math.max(0, activeRoomBlessing.until - nowTick))}`}
              >
                {activeBlessingDef.emoji} {activeBlessingDef.shortName}
              </span>
            )}
            {partyBonus.active && (
              <span
                className="fg-campfire-pill"
                style={{ borderColor: 'rgba(52, 211, 153, 0.65)', background: 'rgba(16, 185, 129, 0.24)', color: '#a7f3d0' }}
                title={`Tổ Đội (${partyBonus.memberCount} thành viên): ${partyBonus.label}`}
              >
                🤝 Tổ Đội
              </span>
            )}
            {isOnBoat && (() => {
              const bs = getBoatStats(g);
              const totalRare = Math.round((equippedBoat.deepRareBonus + bs.boatRareUpgradeBonus) * 100);
              const totalSize = Math.round((equippedBoat.boatSizeBonus + bs.boatSizeUpgradeBonus) * 100);
              return (
                <span
                  className="fg-campfire-pill"
                  style={{ borderColor: `${equippedBoat.glowColor}88`, background: `${equippedBoat.accentColor}26`, color: '#e0f2fe' }}
                  title={`${equippedBoat.name}: Tốc độ ×${equippedBoat.speedMult} · Cá hiếm +${totalRare}% · Cỡ cá +${totalSize}%`}
                >
                  ⛵ +{totalRare}% Hiếm{totalSize > 0 ? ` · +${totalSize}% Cỡ` : ''}
                </span>
              );
            })()}
            {petBonuses.petId && petBonuses.level >= 1 && (
              <span
                className="fg-campfire-pill"
                style={{
                  borderColor: petBonuses.evoTier >= 2 ? 'rgba(250, 204, 21, 0.78)' : 'rgba(192, 132, 252, 0.58)',
                  background: petBonuses.evoTier >= 2 ? 'rgba(234, 179, 8, 0.24)' : 'rgba(147, 51, 234, 0.22)',
                  color: petBonuses.evoTier >= 2 ? '#fef08a' : '#e9d5ff',
                }}
                title={`Thú Cưng ★${petBonuses.level}: +${Math.round(petBonuses.rareBonus * 100)}% Hiếm · +${Math.round(petBonuses.sellBonus * 100)}% Bán cá · +${Math.round(petBonuses.bossDmgBonus * 100)}% DMG Boss`}
              >
                🐾 Pet ★{petBonuses.level}
              </span>
            )}
            {nearCampfire && (
              <span
                className="fg-campfire-pill"
                title="Gần Lửa Trại: +8% cá hiếm & cắn nhanh hơn 10%"
              >
                🔥 Lửa trại +8%
              </span>
            )}
            {nearbyPeers > 0 && !partyBonus.active && (
              <span
                className="fg-campfire-pill"
                style={{ borderColor: 'rgba(52, 211, 153, 0.55)', background: 'rgba(16, 185, 129, 0.22)', color: '#a7f3d0' }}
                title={`Câu Cùng Bạn Bè (${nearbyPeers} người chơi đang đứng gần): +10% tốc độ cắn & +8% may mắn cá hiếm!`}
              >
                🤝 Bạn bè +8%
              </span>
            )}
            {timedMapStatus && timedMapStatus.open && !inFrenzy && (
              <span
                className="fg-timed-micro"
                style={{ borderColor: `${timedMapStatus.accent}88`, color: timedMapStatus.accent }}
                title={`${timedMapStatus.eventTitle}: ×${timedMapStatus.rareMult} Hiếm · +${Math.round((timedMapStatus.goldMult - 1) * 100)}% Vàng`}
              >
                {timedMapStatus.eventEmoji} ×{timedMapStatus.rareMult} · {formatLongCountdown(timedMapStatus.remainingMs)}
              </span>
            )}
          </div>
        )}

        {/* ==================== 3. THANH CẦN CÂU SIÊU GỌN 1 DÒNG (KÈM ĐỘ BỀN CẦN / MÁY / PHAO) ==================== */}
        {!showDuelSummary && phase !== 'wait' && phase !== 'win' && (() => {
          const rodSt = getRodStatus(g, rod.id);
          const reelSt = getReelStatus(g, reel.id);
          const bobberSt = getBobberStatus(g, bobber.id);
          const anyCrit = rodSt.isCritical || reelSt.isCritical || bobberSt.isCritical;
          const anyLow = rodSt.isLow || reelSt.isLow || bobberSt.isLow;
          const minPct = Math.min(rodSt.pct, reelSt.pct, bobberSt.pct);
          return (
          <div
            className="fg-tackle-bar"
            title={`${rod.name} [${rod.rarity}]${rodSt.plus > 0 ? ` (+${rodSt.plus})` : ''} · 🛡️ Cần ${rodSt.curDur}/${rodSt.maxDur}${tackle.enchantLines.length > 0 ? ` · 🔮 ${summarizeRodEnchantLines(tackle.enchantLines)}` : ''} · ⚙️ ${reel.name} (${reelSt.curDur}/${reelSt.maxDur}) · 🎈 ${bobber.name} (${bobberSt.curDur}/${bobberSt.maxDur}) · Thu hút: ${getRareTier(tackle.rare)} · Cỡ: ${getSizeTier(tackle.size)}`}
          >
            <div className="fg-tackle-left">
              <div
                className="fg-tackle-preview"
                style={{
                  borderColor: anyCrit
                    ? '#f43f5e'
                    : tackle.enchant
                      ? `${tackle.enchant.color}bb`
                      : `${RARITY_COLOR[rod.rarity]}66`,
                  boxShadow: tackle.enchant ? `0 0 10px ${tackle.enchant.glow}` : undefined,
                }}
              >
                <RodVisual rodId={rod.id} rarity={rod.rarity} reelId={reel.id} width={52} height={24} animated={false} />
              </div>
              <div className="fg-rod-name">
                <span>{rod.name}</span>
                {rodSt.plus > 0 && <span className="fg-plus-tag">+{rodSt.plus}</span>}
                <span className="fg-rarity-tag" style={{ color: RARITY_COLOR[rod.rarity], borderColor: `${RARITY_COLOR[rod.rarity]}66` }}>
                  {rod.rarity}
                </span>
                {(tackle.enchantLines.length > 0 || tackle.enchant) && (
                  <RodEnchantBadge lines={tackle.enchantLines} enchantId={tackle.enchant?.id} size="xs" />
                )}
              </div>
            </div>

            <div className="fg-tackle-actions">
              <button
                type="button"
                className={`fg-dur-pill ${anyCrit ? 'crit' : anyLow ? 'low' : 'ok'}`}
                onClick={() => {
                  sfx.open();
                  emitFx({ type: 'end' });
                  onClose();
                  const openTackle = !rodSt.isLow && (reelSt.isLow || bobberSt.isLow);
                  bus.emit('rodshop_tab', openTackle ? { tab: 'tackle' } : { tab: 'upgrade', rodId: rod.id });
                }}
                title={`Độ bền: 🎣 Cần ${rodSt.curDur}/${rodSt.maxDur} (${rodSt.pct}%) · ⚙️ Máy ${reelSt.curDur}/${reelSt.maxDur} (${reelSt.pct}%) · 🎈 Phao ${bobberSt.curDur}/${bobberSt.maxDur} (${bobberSt.pct}%) · Về 0 sẽ vỡ mất! Bấm để sửa ngay`}
              >
                <span>{anyCrit ? '⚠️' : '🛡️'} {rodSt.curDur}/{rodSt.maxDur} · ⚙️{reelSt.pct}% · 🎈{bobberSt.pct}%</span>
                <i className="fg-dur-track">
                  <b style={{ width: `${Math.max(4, minPct)}%` }} />
                </i>
              </button>
              {phase === 'bait' && chumCount > 0 && !hotspotActive && (
                <button
                  type="button"
                  className="fg-shop-mini-btn chum"
                  onClick={() => {
                    const res = apply((st) => consumeChumBucket(st));
                    if (res?.ok) {
                      sfx.waterPlop();
                      setHotspotActive(true);
                      worldInfo.hotspot = true;
                      bus.emit('chum_deploy', undefined);
                      useGame.getState().toast(res.msg, 'ok');
                    }
                  }}
                  title="Rải 1 Xô Thính tạo Điểm Sủi Bọt Cá Hiếm (+22% hiếm, -18% chờ, 3 phút)"
                >
                  🫧 ×{chumCount}
                </button>
              )}
            </div>
          </div>
          );
        })()}

        {/* ==================== 4. NỘI DUNG TỪNG PHA CÂU CÁ ==================== */}
        <div className="fg-body">
          {/* -------------------- TỔNG KẾT THÁCH ĐẤU 1v1 (SAU 3 LƯỢT) -------------------- */}
          {showDuelSummary && duelOpponent && duelMatchResult ? (
            <DuelResultOverlay
              playerName={playerName}
              playerLook={playerLook}
              playerChibiId={playerChibiId}
              opponent={duelOpponent}
              rounds={duelRounds}
              resolution={duelMatchResult}
              isLivePvp={isLivePvp}
              onRematch={handleDuelRematch}
              onClose={() => {
                if (activeLiveDuelIdRef.current) clearActiveLiveDuel();
                emitFx({ type: 'end' });
                onClose();
              }}
            />
          ) : (
            <>
          {/* -------------------- PHASE 1: CHỌN MỒI (BAIT PICKER) -------------------- */}
          {phase === 'bait' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {baits.length === 0 && (
                <div className="fg-empty-bait">
                  <span style={{ fontSize: 11.5, color: '#fecaca', fontWeight: 700 }}>
                    ⚠️ Đã hết mồi câu — chọn <b>🪝 Không mồi</b> hoặc ghé <b>Tiệm Mồi Ông Năm</b>.
                  </span>
                </div>
              )}

              <div className="fg-depth-strip" role="group" aria-label="Tầng nước">
                <div className="fg-depth-pills">
                  {FISHING_DEPTH_LIST.map((d) => {
                    const active = depth === d.id;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        className={`fg-depth-btn ${active ? 'active' : ''}`}
                        style={
                          active
                            ? { borderColor: d.color, background: `${d.color}24`, color: '#fff', boxShadow: `0 0 10px ${d.color}38` }
                            : undefined
                        }
                        onClick={() => selectDepth(d.id)}
                        title={d.desc}
                      >
                        <span>{d.emoji} {d.shortName}</span>
                        <small style={{ color: active ? d.color : '#94a3b8' }}>
                          {d.id === 'surface' ? 'Nhanh · Êm' : d.id === 'mid' ? 'Cân bằng' : '+24% Hiếm · Khó'}
                        </small>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="fg-bait-strip">
                {baits.map((b, idx) => {
                  const isRecent = (g.selectedBaitId ?? lastBaitId) === b.id;
                  const affinity = checkBaitAffinity(b.id, zoneInfo.id, effectiveNight, effectiveRain);
                  const keyCap = idx < 9 ? `[${idx + 1}]` : '';
                  const sizeTip = b.size > 0 ? ` · +${Math.round(b.size * 100)}% cỡ` : '';
                  return (
                    <button
                      key={b.id}
                      type="button"
                      className={`fg-bait-card ${isRecent ? 'recent' : ''} ${affinity.matched ? 'affinity' : ''}`}
                      onClick={() => pickBaitForAim(b.id)}
                      title={`${b.name} (${b.rarity}) · ×${b.rare} Hiếm${sizeTip}${b.desc ? ` — ${b.desc}` : ''}${affinity.matched ? `\n✨ ${affinity.label}` : ''}`}
                      style={{
                        borderColor: affinity.matched ? '#34d399' : isRecent ? '#fde047' : `${RARITY_COLOR[b.rarity]}88`,
                      }}
                    >
                      <div className="fg-bait-top">
                        <span className="fg-key-cap">{keyCap || '•'}</span>
                        {affinity.matched && <span className="fg-affinity-dot" title={affinity.label}>✨</span>}
                        <span className="fg-bait-qty">×{b.n}</span>
                      </div>
                      <BaitVisual baitId={b.id} size={32} />
                      <div className="fg-bait-name">{b.name.replace(/^Mồi\s+/i, '')}</div>
                      <span className="fg-bait-stat" style={{ color: RARITY_COLOR[b.rarity] }}>
                        ×{b.rare} Hiếm
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className="fg-bait-card nobait"
                  onClick={() => pickBaitForAim(null)}
                  title="Thả lưỡi không mồi [0] — miễn phí, cá cắn chậm hơn nhẹ"
                >
                  <div className="fg-bait-top">
                    <span className="fg-key-cap">[0]</span>
                    <span className="fg-bait-qty">∞</span>
                  </div>
                  <span style={{ fontSize: 22, lineHeight: '32px' }}>🪝</span>
                  <div className="fg-bait-name">Không mồi</div>
                  <span className="fg-bait-stat" style={{ color: '#94a3b8' }}>Miễn phí</span>
                </button>
              </div>
            </div>
          )}

          {/* -------------------- PHASE 2: THANH LỰC QUĂNG CẦN (POWER CAST) -------------------- */}
          {phase === 'aim' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="fg-aim-head">
                <span style={{ fontWeight: 800, color: '#fde047' }}>
                  🎯 CANH LỰC QUĂNG XUỐNG {zoneTheme.waterNoun.toUpperCase()}
                </span>
                <span
                  className="fg-aim-pct"
                  style={{ color: isPerfectAim ? '#fde047' : zoneTheme.accent }}
                >
                  {Math.round(aimPower * 100)}% {isPerfectAim ? '· ★ HOÀN HẢO!' : ''}
                </span>
              </div>

              <div className="fg-aim-track-wrap">
                <span
                  className="fg-aim-sweet-badge"
                  style={{ left: `${((SWEET_MIN + SWEET_MAX) / 2) * 100}%` }}
                >
                  ★ HOÀN HẢO
                </span>
                <div
                  className="fg-aim-track"
                  onPointerDown={() => launchCast()}
                  style={{
                    background: `linear-gradient(90deg, ${zoneTheme.waterDeep} 0%, ${zoneTheme.waterMid} 65%, ${zoneTheme.waterTop} 100%)`,
                    borderColor: `${zoneTheme.accent}88`,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      inset: '0 auto 0 0',
                      width: `${aimPower * 100}%`,
                      background: isPerfectAim
                        ? 'linear-gradient(90deg, #38bdf8, #fde047, #f59e0b)'
                        : zoneTheme.aimFill,
                      opacity: 0.78,
                    }}
                  />
                  <div
                    className="fg-aim-sweet"
                    style={{
                      left: `${SWEET_MIN * 100}%`,
                      width: `${(SWEET_MAX - SWEET_MIN) * 100}%`,
                    }}
                  />
                  <div
                    className="fg-aim-cursor"
                    style={{ left: `calc(${aimPower * 100}% - 4px)` }}
                  />
                </div>
              </div>

              <div className="fg-aim-actions">
                <button className="btn sm ghost" onClick={() => setPhase('bait')}>
                  ← Đổi mồi
                </button>
                <button
                  type="button"
                  className="btn gold fg-aim-cast-btn"
                  style={{ flex: 1, fontSize: 13.5, fontWeight: 900, padding: '8px 14px' }}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    launchCast();
                  }}
                >
                  🎣 QUĂNG CẦN NGAY! [Space]
                </button>
                <button
                  className="btn sm ghost"
                  onClick={() => launchCast(0.68)}
                  title="Quăng nhanh không cần canh"
                >
                  ⚡ Nhanh
                </button>
              </div>
            </div>
          )}

          {/* -------------------- PHASE 3: ĐANG QUĂNG / ĐANG NHẤC CÁ LÊN BỜ -------------------- */}
          {phase === 'cast' && (
            <div className="fg-transition-row">
              <BobberVisual
                bobberId={bobber.id}
                size={38}
                animated={true}
                state="wait"
                waterColor={zoneTheme.rippleColor}
                rippleColor={zoneTheme.foamColor}
              />
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 900, color: zoneTheme.accent }}>
                  🌊 Đang vung cần thả phao xuống {zoneTheme.waterNoun}…
                </div>
                {castQuality === 'perfect' && (
                  <div style={{ fontSize: 11, fontWeight: 800, color: '#fde047' }}>
                    ✨ Cú quăng HOÀN HẢO! (+15% cá hiếm & cá cắn nhanh)
                  </div>
                )}
              </div>
            </div>
          )}

          {phase === 'land' && (
            <div className="fg-transition-row">
              <SplashBurstSvg color={zoneTheme.rippleColor} accent="#fde047" size={38} />
              <div style={{ fontSize: 14, fontWeight: 900, color: '#fde047' }}>
                ✨ Tuyệt vời! Đang nhấc chiến lợi phẩm lên khỏi {zoneTheme.waterNoun}…
              </div>
            </div>
          )}

          {/* -------------------- PHASE 4: CHỜ CÁ CẮN (WAIT — SIÊU GỌN) -------------------- */}
          {phase === 'wait' && (
            <div className="fg-wait-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <BobberVisual
                  bobberId={bobber.id}
                  size={44}
                  animated={true}
                  state={nibble ? 'nibble' : 'wait'}
                  waterColor={zoneTheme.rippleColor}
                  rippleColor={zoneTheme.foamColor}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, color: nibble ? '#fde047' : '#f0f9ff' }}>
                    {nibble
                      ? `🫧 Phao nhấp thăm dò (nhịp ${Math.max(1, nibbleCountSeen)})… ĐỪNG GIẬT!`
                      : '🌊 Đang chờ cá cắn…'}
                  </div>
                  <div className="fg-wait-sub">
                    <span style={{ color: depthDef.color, fontWeight: 800 }}>
                      {depthDef.emoji} {depthDef.shortName}
                    </span>
                    {castQuality === 'perfect' && (
                      <span style={{ color: '#fde047', fontWeight: 800 }}>✨ Quăng Hoàn Hảo</span>
                    )}
                    {baitAffinityBanner && <span style={{ color: '#34d399', fontWeight: 800 }}>✨ Hợp mồi</span>}
                    {shadowTier !== 'normal' && (
                      <span style={{ color: '#facc15', fontWeight: 800 }}>
                        👁️ Bóng {shadowTier === 'mythic' ? 'Thần Thoại' : shadowTier === 'rare' ? 'Lấp Lánh' : 'Lớn'}
                      </span>
                    )}
                    {microEvent.active && (
                      <span style={{ color: microEvent.event.color, fontWeight: 800 }}>
                        {microEvent.event.emoji} {microEvent.event.name}
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <span className="fg-wait-pill">Chờ ❗ [Space]</span>
            </div>
          )}

          {/* -------------------- PHASE 5: CÁ CẮN CÂU (BITE — CỬA SỔ VÀNG PERFECT HOOK 550ms) -------------------- */}
          {phase === 'bite' && (
            <div
              className={`fg-bite-box ${inPerfectBiteWindow ? 'is-perfect-window' : ''}`}
              onPointerDown={press}
              role="button"
              tabIndex={0}
              aria-label="Cá cắn câu! Giật cần ngay"
            >
              <div className="fg-bite-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div className="fg-bite-bobber-wrap">
                    {inPerfectBiteWindow && (
                      <svg className="fg-perfect-ring" viewBox="0 0 64 64" width="60" height="60" aria-hidden="true">
                        <circle
                          cx="32"
                          cy="32"
                          r={16 + perfectRingPct * 13}
                          fill="none"
                          stroke="#fde047"
                          strokeWidth="2.8"
                          opacity={0.45 + perfectRingPct * 0.55}
                        />
                        <circle
                          cx="32"
                          cy="32"
                          r="22"
                          fill="none"
                          stroke="#fef08a"
                          strokeWidth="1.2"
                          strokeDasharray="4 4"
                          opacity="0.7"
                        />
                      </svg>
                    )}
                    <BobberVisual
                      bobberId={bobber.id}
                      size={48}
                      animated={true}
                      state="bite"
                      waterColor={zoneTheme.rippleColor}
                      rippleColor="#fef08a"
                    />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="fg-bite-title">
                      {inPerfectBiteWindow ? '⚡ GIẬT NGAY · HOÀN HẢO!' : '❗ CÁ CẮN! GIẬT NGAY!'}
                    </div>
                    <div className="fg-bite-sub">
                      {inPerfectBiteWindow ? (
                        <span style={{ color: '#fef08a', fontWeight: 800 }}>
                          ✨ Nhịp vàng {effectivePerfectHookMs}ms · +16% thưởng
                        </span>
                      ) : (
                        <>Chạm hoặc <b>[Space]</b> ngay!</>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className={`btn gold fg-bite-cta ${inPerfectBiteWindow ? 'is-perfect' : ''}`}
                  onClick={(e) => {
                    if (e.detail === 0) press();
                  }}
                >
                  {inPerfectBiteWindow ? '⚡ GIẬT HOÀN HẢO!' : '❗ GIẬT CẦN!'}
                </button>
              </div>
              <div className="fg-bite-bar">
                {/* Mốc cửa sổ vàng Perfect Hook (phần đầu của thanh đếm ngược khi còn > 59%) */}
                <span
                  className="fg-bite-perfect-mark"
                  style={{ left: `${100 - perfectBarSpanPct}%` }}
                  title="Giật trong vùng vàng bên phải vạch này để kích hoạt GIẬT HOÀN HẢO!"
                />
                <div
                  className={inPerfectBiteWindow ? 'perfect-fill' : ''}
                  style={{ width: `${biteLeftPct}%` }}
                />
              </div>
            </div>
          )}

          {/* -------------------- PHASE 6: KÉO CÁ (REEL + ZONE WATER FIGHT TRACK) -------------------- */}
          {phase === 'reel' && (roll || useSrv) && (
            <div className="fg-reel-layout">
              {/* TRÁI: Máy Câu / Lẫy Quay Tương Tác Trực Tiếp */}
              <button
                type="button"
                className="fg-reel-dial"
                onPointerDown={press}
                title="Bấm liên tục hoặc nhấn [Space] khi bóng cá vào vùng mục tiêu để quay máy kéo cá!"
                style={{
                  borderColor:
                    sparkFlash === 'perfect'
                      ? '#fde047'
                      : sparkFlash === 'hit'
                        ? '#34d399'
                        : sparkFlash === 'miss'
                          ? '#ef4444'
                          : `${reel.glowColor ?? zoneTheme.accent}aa`,
                  boxShadow:
                    sparkFlash === 'perfect'
                      ? '0 0 28px rgba(253, 224, 71, 0.88)'
                      : sparkFlash === 'hit'
                        ? '0 0 24px rgba(52, 211, 153, 0.78)'
                        : sparkFlash === 'miss'
                          ? '0 0 20px rgba(239, 68, 68, 0.7)'
                          : `inset 0 0 16px ${zoneTheme.accent}33, 0 4px 16px rgba(0,0,0,0.55)`,
                }}
              >
                <ReelVisual reelId={reel.id} size={78} spinAngle={reelAngle} />
                <span className="fg-reel-cap">QUAY! [Space]</span>
              </button>

              {/* PHẢI: Thước Đấu Cá Mang Cảnh Sắc Vùng + Sức Căng + Tiến Độ */}
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 7 }}>
                {ambushBanner && (
                  <div
                    style={{
                      padding: '4px 9px',
                      borderRadius: 9,
                      background: 'linear-gradient(90deg, rgba(225, 29, 72, 0.3), rgba(245, 158, 11, 0.25))',
                      border: '1px solid rgba(251, 113, 133, 0.7)',
                      color: '#fef08a',
                      fontSize: 11.5,
                      fontWeight: 800,
                    }}
                  >
                    {ambushBanner}
                  </div>
                )}
                <div className="fg-reel-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', minWidth: 0 }}>
                    <span
                      className="fg-behavior-chip"
                      style={{ color: fishBehavior.color, borderColor: `${fishBehavior.color}66` }}
                      title={fishBehavior.tip}
                    >
                      {fishBehavior.emoji} {fishBehavior.name}
                    </span>
                    <span
                      style={{
                        fontWeight: 900,
                        color:
                          surgeState === 'danger'
                            ? '#fda4af'
                            : surgeState === 'warning'
                              ? '#fdba74'
                              : surgeState === 'exhausted'
                                ? '#fde047'
                                : '#fef08a',
                      }}
                    >
                      {surgeState === 'danger'
                        ? '🔴 QUẪY MẠNH! CHỜ DỨT CƠN ĐỪNG GIẬT!'
                        : surgeState === 'warning'
                          ? '⚡ CÁ SẮP QUẪY! CHUẨN BỊ NGỪNG GIẬT!'
                          : surgeState === 'exhausted'
                            ? '💫 CÁ KIỆT SỨC! GIẬT NGAY ×2 TIẾN ĐỘ!'
                            : winTier && roll && roll.tier >= 2
                              ? `${winTier.emoji} Cá ${winTier.name.toLowerCase()} đang giằng co dữ dội!`
                              : '🎣 Canh bóng cá vào vùng sáng để quay lẫy!'}
                    </span>
                    {perfectHooked && (
                      <span className={`fg-perfect-chip ${perfectFlash ? 'flash' : ''}`}>
                        ⚡ GIẬT HOÀN HẢO!
                      </span>
                    )}
                    {centerStreak >= 1 && (
                      <span className="fg-center-chip">🎯 Tâm ×{centerStreak}</span>
                    )}
                    {chestCaught && (
                      <span className="fg-chest-chip">🧰 ĐÃ MÓC RƯƠNG BÁU!</span>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11.5, fontWeight: 800, flexShrink: 0 }}>
                    <span style={{ color: '#6ee7b7' }}>Kéo {hits}/{needHits}</span>
                    <span style={{ opacity: 0.4 }}>|</span>
                    <span title="Số nhịp sai còn lại trước khi tuột cá">
                      {[0, 1, 2].map((i) => (
                        <span key={i} style={{ marginLeft: 2, opacity: i < 3 - misses ? 1 : 0.22 }}>
                          🩵
                        </span>
                      ))}
                    </span>
                  </div>
                </div>

                {/* Thanh Đấu Cá Mặt Nước theo Palette Vùng + Rương Báu + Pha Quẫy Mạnh */}
                <div
                  className={`fg-fight-track ${sparkFlash !== 'none' ? `flash-${sparkFlash}` : ''} ${isBossFight ? 'is-boss' : ''} ${surgeState === 'danger' ? 'is-surge-danger' : surgeState === 'warning' ? 'is-surge-warning' : surgeState === 'exhausted' ? 'is-surge-exhausted' : ''}`}
                  onPointerDown={press}
                  style={{
                    borderColor:
                      surgeState === 'danger'
                        ? '#ef4444'
                        : surgeState === 'warning'
                          ? '#f59e0b'
                          : surgeState === 'exhausted'
                            ? '#fde047'
                            : `${zoneTheme.accent}77`,
                  }}
                >
                  <ZoneWaterTrackArt zoneId={zoneInfo.id} frenzy={inFrenzy} />

                  {/* Rương Báu Dưới Nước (Stardew-style: bấm khi bóng cá lướt qua để móc Rương!) */}
                  {chestPos !== null && !chestCaught && (
                    <div
                      className="fg-track-chest"
                      style={{ left: `${chestPos * 100}%` }}
                      title="Bấm [Space] khi bóng cá lướt qua Rương Báu để móc thêm Vàng, Sò Biển & Cổ Vật!"
                    >
                      🧰
                    </div>
                  )}

                  {/* Vùng Mục Tiêu (Sweet-Spot) */}
                  <div
                    className={`fg-sweet-zone ${sweetDriftSpeed > 0 ? 'drifting' : ''}`}
                    style={{
                      left: `${zoneX * 100}%`,
                      width: `${zoneW * 100}%`,
                      background: zoneTheme.sweetSpotBg,
                      borderColor: zoneTheme.sweetSpotBorder,
                      boxShadow: `0 0 16px ${zoneTheme.sweetSpotGlow}, inset 0 0 10px rgba(254, 240, 138, 0.32)`,
                    }}
                  />

                  {/* Bóng Cá Lao Lướt */}
                  <div
                    className="fg-fish-needle"
                    style={{
                      left: `${needle * 100}%`,
                      transform: `translate(-50%, -50%) scaleX(${needleDir})`,
                    }}
                  >
                    <svg width="36" height="22" viewBox="0 0 36 22">
                      <path d="M 8,11 L 1,4 C 4,11 1,18 1,18 Z" fill="#fde047" />
                      <path
                        d="M 8,11 C 13,3 24,3 34,11 C 24,19 13,19 8,11 Z"
                        fill={zoneTheme.fishSilhouetteFill}
                        stroke={zoneTheme.fishSilhouetteStroke}
                        strokeWidth="1.6"
                      />
                      <circle cx="27.5" cy="9.5" r="1.8" fill="#0f172a" />
                    </svg>
                  </div>

                  {/* Tia sáng phản hồi khi kéo trúng / Giật Hoàn Hảo */}
                  {hitPop && hitPop.kind !== 'miss' && (
                    <div
                      key={`sp_${hitPop.seq}`}
                      className={`fg-hit-sparks ${hitPop.kind}`}
                      style={{ left: `${hitPop.xPct}%` }}
                      aria-hidden="true"
                    >
                      <span className="s1" />
                      <span className="s2" />
                      <span className="s3" />
                      <span className="s4" />
                    </div>
                  )}

                  {/* Phản hồi bọt nước / chữ nổi khi bấm trúng, Giật Hoàn Hảo hoặc trượt */}
                  {hitPop && (
                    <div
                      key={hitPop.seq}
                      className={`fg-hit-pop ${hitPop.kind}`}
                      style={{ left: `${hitPop.xPct}%` }}
                    >
                      {hitPop.label ?? (hitPop.kind === 'hit' ? '✨ CHUẨN!' : hitPop.kind === 'perfect' ? '⚡ GIẬT HOÀN HẢO!' : '💥 TRƯỢT!')}
                    </div>
                  )}
                </div>

                {/* Sức Căng Dây · Giữ Cá (Chống AFK) · Tiến Độ Kéo */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <div>
                    <div className="fg-meter-head">
                      <span style={{ color: '#bae6fd' }}>⚡ Căng dây</span>
                      <span style={{ color: tensionColor }}>{tensionPct}%</span>
                    </div>
                    <div className={`fg-meter-bar ${tension >= 0.75 ? 'danger' : ''}`}>
                      <div
                        style={{
                          width: `${tensionPct}%`,
                          background:
                            tension >= 0.78
                              ? 'linear-gradient(90deg, #f59e0b, #ef4444)'
                              : tension >= 0.5
                                ? 'linear-gradient(90deg, #10b981, #f59e0b)'
                                : `linear-gradient(90deg, ${zoneTheme.accent}, #10b981)`,
                          transition: 'width 0.08s linear',
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="fg-meter-head">
                      <span style={{ color: '#bae6fd' }}>⏱️ Giữ cá</span>
                      <span style={{ color: escapePct <= 25 ? '#f87171' : escapePct <= 48 ? '#fbbf24' : '#38bdf8' }}>
                        {Math.round(escapePct)}%
                      </span>
                    </div>
                    <div className={`fg-meter-bar ${escapePct <= 25 ? 'danger' : ''}`}>
                      <div
                        style={{
                          width: `${Math.max(0, Math.min(100, escapePct))}%`,
                          background:
                            escapePct <= 25
                              ? 'linear-gradient(90deg, #ef4444, #fb7185)'
                              : escapePct <= 48
                                ? 'linear-gradient(90deg, #f59e0b, #fde047)'
                                : 'linear-gradient(90deg, #0ea5e9, #38bdf8, #34d399)',
                          transition: 'width 0.08s linear',
                        }}
                      />
                    </div>
                  </div>
                  <div>
                    <div className="fg-meter-head">
                      <span style={{ color: '#bae6fd' }}>🐟 Tiến độ</span>
                      <span style={{ color: '#fde047' }}>{progressPct}%</span>
                    </div>
                    <div className={`fg-meter-bar ${progressPct >= 66 ? 'hot-progress' : ''}`}>
                      <div
                        style={{
                          width: `${progressPct}%`,
                          background:
                            progressPct >= 66
                              ? `linear-gradient(90deg, #34d399, ${zoneTheme.accent}, #fde047)`
                              : `linear-gradient(90deg, ${zoneTheme.accent}, #fde047)`,
                          boxShadow: progressPct >= 50 ? `0 0 10px ${zoneTheme.accent}` : undefined,
                          transition: 'width 0.2s ease',
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* -------------------- PHASE 7: CHIẾN LỢI PHẨM (PHASE 7 CATCH SHOWCASE CARD) -------------------- */}
          {phase === 'win' && ((useSrv && srvRes) || (!useSrv && roll)) && (
            <>
              {(ambushBanner || doubleCatchMsg) && (
                <div
                  style={{
                    marginBottom: 6,
                    padding: '6px 10px',
                    borderRadius: 10,
                    background: 'linear-gradient(90deg, rgba(16, 185, 129, 0.22), rgba(250, 204, 21, 0.22))',
                    border: '1px solid rgba(250, 204, 21, 0.6)',
                    color: '#fef9c3',
                    fontSize: 11.8,
                    fontWeight: 800,
                    textAlign: 'center',
                  }}
                >
                  {doubleCatchMsg ?? '🦈 Hạ gục thành công cá lớn CƯỚP MỒI giữa chừng!'}
                </div>
              )}
              <CatchShowcaseCard
              fishProp={
                useSrv && srvRes
                  ? { id: srvRes.fish_id, name: srvRes.name, rarity: srvRes.rarity as any, mutation: winMutation }
                  : { ...roll!.fish, rarity: winFishRarity as any, mutation: winMutation }
              }
              name={useSrv ? srvRes!.name : roll!.fish.name}
              rarityLabel={FISH_RARITY_NAME[winFishRarity] ?? winFishRarity}
              color={winColor}
              rippleColor={zoneTheme.rippleColor}
              cm={useSrv ? srvRes!.cm : roll!.cm}
              kg={useSrv ? srvRes!.kg : fishKg(roll!.cm)}
              points={useSrv ? srvRes!.points : result?.points ?? 0}
              tierEmoji={winTier?.emoji}
              tierName={winTier?.name}
              mutation={winMutation}
              desc={winSpeciesDef?.desc}
              isNewSpecies={isNewSpecies}
              isRecord={Boolean(useSrv ? srvRes?.record : result?.record)}
              perfectHooked={perfectHooked}
              isSuperRare={Boolean(!useSrv && roll?.isSuperRare)}
              comboStreak={winComboStreak}
              crown={caughtBagItem?.crown}
              speciesStar={winSpeciesStar}
              speciesStarUp={winSpeciesStarUp}
              locked={caughtBagItem?.locked}
              caughtInFrenzy={caughtInFrenzy}
              relicDropped={relicDroppedWin}
              goldenSpotActive={isGoldenSpotActive}
              bossDamage={winBossDmg}
              duelRoundScore={winDuelRound}
              titles={(useSrv ? srvTitles : result?.titles ?? [])
                .map((id) => {
                  const t = TITLE_BY_ID[id];
                  return t ? { id, name: t.name, color: TIER_COLOR[t.tier] } : null;
                })
                .filter((x): x is { id: string; name: string; color: string } => x !== null)}
              sellGold={quickSellCalc?.finalGold ?? caughtBagItem?.priceGold ?? 0}
              sellGems={caughtBagItem?.priceGems ?? 0}
              hotFishMult={quickSellCalc?.hotFishMult}
              goldenTideActive={Boolean(quickSellCalc?.goldenTideActive || goldenTide.active)}
              quickSold={quickSold}
              canSell={Boolean(caughtBagItem && !caughtBagItem.locked)}
              momentPinned={liveWinMomentPinned}
              hasMoment={Boolean(winMoment)}
              savingPng={savingPng}
              winTreasure={winTreasure}
              winBottleFound={winBottleFound ? { title: winBottleFound.title } : null}
              winTreasureClaimed={winTreasureClaimed}
              topOvertake={
                topOvertake
                  ? {
                      newRank: topOvertake.newRank,
                      title: topOvertake.title,
                      tierColor: TIER_COLOR[topOvertake.title.tier],
                    }
                  : null
              }
              continueLabel={
                duelOpponent
                  ? duelMatchResult
                    ? '🏆 Xem Tổng Kết'
                    : waitingOppSec !== null
                      ? `⏳ Chờ đối thủ (${waitingOppSec}s)`
                      : `⚔️ Lượt ${Math.min(DUEL_ROUNDS, duelRounds.length + 1)}/${DUEL_ROUNDS}`
                  : '🎣 Câu Tiếp'
              }
              onContinue={continueFishing}
              onQuickSell={handleQuickSell}
              onPinMoment={handlePinWinMoment}
              onDownloadPng={() => void handleDownloadPostcard()}
              onOpenAlbum={() => {
                sfx.click();
                emitFx({ type: 'end' });
                onClose();
                bus.emit('panel', 'moments');
              }}
              onOpenBottles={() => {
                sfx.click();
                emitFx({ type: 'end' });
                onClose();
                bus.emit('panel', 'bottles');
              }}
              onOpenBossHub={() => {
                sfx.click();
                emitFx({ type: 'end' });
                onClose();
                bus.emit('events_tab', 'boss');
              }}
            />
            </>
          )}

          {/* -------------------- PHASE 8: SỔNG CÁ / LẶNG SÓNG / MẮC RÁC (LOSE) -------------------- */}
          {phase === 'lose' && (
            <div
              className="fg-lose-box"
              style={
                loseKind === 'snag'
                  ? { borderColor: 'rgba(52, 211, 153, 0.55)', background: 'rgba(6, 78, 59, 0.35)' }
                  : loseKind === 'no_bite'
                    ? { borderColor: 'rgba(56, 189, 248, 0.5)', background: 'rgba(12, 74, 110, 0.35)' }
                    : undefined
              }
            >
              <div className="fg-lose-main">
                <SplashBurstSvg
                  color={loseKind === 'snag' ? '#34d399' : loseKind === 'no_bite' ? '#38bdf8' : '#f87171'}
                  accent={loseKind === 'snag' ? '#a7f3d0' : loseKind === 'no_bite' ? '#bae6fd' : '#fca5a5'}
                  size={32}
                />
                <span>{loseMsg}</span>
              </div>
              {!rodReady && !duelOpponent && loseKind === 'fail' && (
                <div className="fg-lose-tip">
                  <span>
                    V{zoneInfo.id} đề xuất Cần bậc <b>{recTier.label}</b>
                  </span>
                </div>
              )}
            </div>
          )}

          {/* ==================== 5. THANH HÀNH ĐỘNG DƯỚI CÙNG ==================== */}
          {phase !== 'win' && (
            <div className="fg-footer">
              {phase === 'lose' && (
                <>
                  <button
                    className="btn sm gold"
                    disabled={Boolean(duelOpponent && waitingOppSec !== null && !duelMatchResult)}
                    onClick={continueFishing}
                  >
                    {duelOpponent
                      ? waitingOppSec !== null && !duelMatchResult
                        ? `⏳ Chờ đối thủ (${waitingOppSec}s)`
                        : `⚔️ Lượt ${Math.min(DUEL_ROUNDS, duelRounds.length + 1)}/${DUEL_ROUNDS} [Space]`
                      : '🎣 Thử lại [Space]'}
                  </button>
                  {!duelOpponent && (
                    <button
                      className="btn sm outline"
                      onClick={() => {
                        emitFx({ type: 'end' });
                        onClose();
                        bus.emit('panel', 'fishbag');
                      }}
                    >
                      🐟 Kho Cá
                    </button>
                  )}
                </>
              )}

              {phase === 'reel' && (
                <button
                  type="button"
                  className="btn gold fg-reel-cta"
                  style={{ minWidth: 185, fontSize: 14.5, fontWeight: 900, padding: '8px 22px' }}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    press();
                  }}
                >
                  🎣 QUAY LẪY KÉO CÁ! [Space]
                </button>
              )}

              <button
                className="btn sm ghost"
                onClick={() => {
                  emitFx({ type: 'end' });
                  onClose();
                }}
              >
                {duelOpponent ? 'Rời Đấu [Esc]' : 'Cất cần [Esc]'}
              </button>
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

const FISHING_GAME_CSS = `
div.fish-hud.fg-hud {
  position: fixed !important;
  z-index: 70 !important;
  left: 50% !important;
  right: auto !important;
  top: auto !important;
  bottom: calc(10px + env(safe-area-inset-bottom)) !important;
  transform: translateX(-50%) !important;
  width: min(680px, calc(100vw - 16px - env(safe-area-inset-left) - env(safe-area-inset-right))) !important;
  max-height: calc(100dvh - 16px - env(safe-area-inset-top) - env(safe-area-inset-bottom)) !important;
  overflow: visible !important;
  display: flex;
  flex-direction: column;
  pointer-events: none;
  transition: width 0.22s ease;
}

div.fish-hud.fg-hud.is-wait {
  width: min(540px, calc(100vw - 16px - env(safe-area-inset-left) - env(safe-area-inset-right))) !important;
}

div.fishing.compact.fg-shell {
  pointer-events: auto;
  padding: 0 !important;
  margin: 0 !important;
  border-radius: 20px !important;
  background: var(--fg-bg) !important;
  border: 1.5px solid var(--fg-border) !important;
  box-shadow: var(--fg-shadow) !important;
  backdrop-filter: blur(14px) !important;
  -webkit-backdrop-filter: blur(14px) !important;
  color: #f0f9ff !important;
  max-height: min(600px, calc(100dvh - 16px - env(safe-area-inset-top) - env(safe-area-inset-bottom))) !important;
  overflow-y: auto !important;
  overflow-x: hidden !important;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  touch-action: pan-y;
  scrollbar-width: thin;
  transition: border-color 0.18s ease, box-shadow 0.2s ease;
}

div.fishing.compact.fg-shell.is-bite {
  animation: fgBitePulse 0.55s ease-in-out infinite alternate;
}

div.fishing.compact.fg-shell.is-boss-tug {
  animation: fgBossShake 0.24s ease-in-out infinite alternate;
}

@keyframes fgBossShake {
  0% { transform: translateX(-1.2px) translateY(0.5px); }
  50% { transform: translateX(1.3px) translateY(-0.5px); }
  100% { transform: translateX(-0.8px) translateY(0.4px); }
}

@keyframes fgBitePulse {
  from { box-shadow: 0 0 22px rgba(251, 113, 133, 0.48), 0 14px 36px rgba(0,0,0,0.7); }
  to { box-shadow: 0 0 38px rgba(253, 224, 71, 0.72), 0 14px 36px rgba(0,0,0,0.72); }
}

.fg-combo-pill {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 10px;
  font-weight: 900;
  color: #fff7ed;
  background: linear-gradient(135deg, rgba(234, 88, 12, 0.9), rgba(245, 158, 11, 0.88));
  border: 1px solid rgba(254, 240, 138, 0.78);
  padding: 1.5px 8px;
  border-radius: 99px;
  white-space: nowrap;
  box-shadow: 0 0 12px rgba(249, 115, 22, 0.55);
  animation: fgComboPop 0.42s cubic-bezier(0.22, 1.4, 0.36, 1);
}
.fg-combo-pill.hot {
  background: linear-gradient(135deg, #e11d48, #f97316, #facc15);
  box-shadow: 0 0 16px rgba(250, 204, 21, 0.72);
}
.fg-plus-tag {
  font-size: 9.8px;
  font-weight: 900;
  color: #1c1002;
  background: linear-gradient(135deg, #fde047, #f59e0b);
  padding: 1px 5.5px;
  border-radius: 999px;
  line-height: 1.25;
}
.fg-dur-pill {
  display: inline-flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2.5px;
  padding: 3.5px 8px;
  border-radius: 10px;
  border: 1px solid rgba(52, 211, 153, 0.48);
  background: rgba(6, 20, 34, 0.78);
  color: #a7f3d0;
  font: inherit;
  font-size: 10px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease;
}
.fg-dur-pill:hover { transform: translateY(-1px); border-color: #fde047; }
.fg-dur-pill.low {
  border-color: rgba(251, 146, 60, 0.76);
  color: #fed7aa;
  background: rgba(124, 45, 18, 0.45);
}
.fg-dur-pill.crit {
  border-color: rgba(244, 63, 94, 0.92);
  color: #fecdd3;
  background: rgba(136, 19, 55, 0.56);
  animation: fgBitePulse 0.75s ease-in-out infinite alternate;
}
.fg-dur-track {
  display: block;
  width: 58px;
  height: 3.5px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.15);
  overflow: hidden;
}
.fg-dur-track b {
  display: block;
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #34d399, #2dd4bf);
}
.fg-dur-pill.low .fg-dur-track b { background: linear-gradient(90deg, #f59e0b, #fb923c); }
.fg-dur-pill.crit .fg-dur-track b { background: linear-gradient(90deg, #f43f5e, #fb7185); }
@keyframes fgComboPop {
  0% { transform: scale(0.84); filter: brightness(1.35); }
  55% { transform: scale(1.1); filter: brightness(1.18); }
  100% { transform: scale(1); filter: brightness(1); }
}

/* ---- HOTSPOT, PHASE 4 BUFF STRIP & TIMED WORLD BANNERS ---- */
.fg-phase4-buff-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 4px 14px;
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.16), rgba(168, 85, 247, 0.16), rgba(14, 165, 233, 0.14));
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
}
.fg-campfire-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 900;
  color: #fef3c7;
  background: linear-gradient(135deg, rgba(234, 88, 12, 0.72), rgba(180, 83, 9, 0.72));
  border: 1px solid rgba(253, 224, 71, 0.72);
  box-shadow: 0 0 10px rgba(249, 115, 22, 0.45);
  white-space: nowrap;
}
.fg-relic-win-pill {
  font-size: 10.5px;
  font-weight: 900;
  color: #f5d0fe;
  background: linear-gradient(135deg, rgba(126, 34, 206, 0.85), rgba(192, 38, 211, 0.85));
  border: 1px solid rgba(245, 208, 254, 0.82);
  padding: 1.5px 9px;
  border-radius: 99px;
  box-shadow: 0 0 12px rgba(192, 132, 252, 0.58);
}
.fg-hotspot-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 4px 14px;
  background: linear-gradient(90deg, rgba(6, 182, 212, 0.28), rgba(250, 204, 21, 0.24), rgba(168, 85, 247, 0.24));
  border-bottom: 1px solid rgba(103, 232, 249, 0.58);
  font-size: 11px;
}
.fg-hotspot-tag {
  font-weight: 900;
  font-size: 10px;
  color: #082f49;
  background: linear-gradient(135deg, #67e8f9, #fef08a);
  padding: 1.5px 8px;
  border-radius: 99px;
  letter-spacing: 0.02em;
  box-shadow: 0 0 10px rgba(103, 232, 249, 0.55);
}
.fg-hotspot-note {
  color: #e0f2fe;
  font-weight: 800;
}
.fg-timed-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 6px 8px;
  padding: 4.5px 14px;
  background: linear-gradient(90deg, rgba(192, 132, 252, 0.2), rgba(251, 146, 60, 0.22), rgba(56, 189, 248, 0.2));
  border-bottom: 1px solid rgba(253, 224, 71, 0.45);
  font-size: 11px;
}
.fg-timed-tag {
  flex-shrink: 0;
  font-weight: 900;
  color: #16091f;
  padding: 1.5px 8px;
  border-radius: 99px;
  font-size: 10px;
  letter-spacing: 0.02em;
}

/* ---- 1. SCENIC ZONE HEADER (SINGLE ULTRA-SLIM ROW) ---- */
.fg-hero {
  position: relative;
  min-height: 52px;
  overflow: hidden;
  border-bottom: 1px solid rgba(255, 255, 255, 0.14);
}
.fg-hero.compact {
  min-height: 44px;
}
.fg-hero-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100% !important;
  object-fit: cover;
}
.fg-hero-content {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 7px 14px;
  min-height: inherit;
  background: linear-gradient(90deg, rgba(2, 8, 22, 0.72) 0%, rgba(2, 8, 22, 0.34) 52%, rgba(2, 8, 22, 0.66) 100%);
}
.fg-zone-inline {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  flex: 1 1 200px;
}
.fg-zone-emoji {
  font-size: 16px;
  flex-shrink: 0;
}
.fg-zone-label {
  font-size: 14px;
  font-weight: 900;
  color: #ffffff;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.85);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fg-micro-pill {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 10px;
  font-weight: 900;
  padding: 2px 7px;
  border-radius: 99px;
  white-space: nowrap;
}
.fg-micro-pill.hotspot {
  color: #082f49;
  background: linear-gradient(135deg, #67e8f9, #fef08a);
  box-shadow: 0 0 10px rgba(103, 232, 249, 0.55);
}
.fg-micro-pill.frenzy {
  color: #1c1002;
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  box-shadow: 0 0 10px rgba(250, 204, 21, 0.55);
}
.fg-timed-micro {
  font-size: 10px;
  font-weight: 800;
  padding: 1.5px 8px;
  border-radius: 99px;
  background: rgba(2, 10, 22, 0.68);
  border: 1px solid;
  white-space: nowrap;
}
.fg-tackle-actions {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-shrink: 0;
}
.fg-bait-qty {
  color: #7dd3fc;
  font-weight: 900;
}
.fg-dot {
  opacity: 0.45;
}
.fg-album-chip-btn {
  font-size: 10px;
  font-weight: 800;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.22);
  border: 1px solid rgba(251, 191, 36, 0.56);
  padding: 1px 8px;
  border-radius: 99px;
  cursor: pointer;
}
.fg-album-chip-btn:hover {
  background: rgba(245, 158, 11, 0.38);
  color: #fff;
}
.fg-png-footer-btn {
  border-color: rgba(251, 191, 36, 0.65) !important;
  color: #fef08a !important;
}
.fg-zone-id {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1 1 230px;
}
.fg-zone-top {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.fg-world-pill {
  font-size: 10px;
  font-weight: 800;
  padding: 1.5px 7px;
  border-radius: 99px;
  border: 1px solid;
  backdrop-filter: blur(4px);
  white-space: nowrap;
}
.fg-zone-badge {
  font-size: 10px;
  font-weight: 900;
  padding: 1.5px 7px;
  border-radius: 99px;
  background: rgba(2, 10, 22, 0.74);
  border: 1px solid;
  white-space: nowrap;
}
.fg-timer-pill {
  font-size: 10.5px;
  font-weight: 900;
  color: #fde047;
  background: rgba(250, 204, 21, 0.18);
  border: 1px solid rgba(250, 204, 21, 0.5);
  padding: 1px 7px;
  border-radius: 99px;
  white-space: nowrap;
}
.fg-zone-title {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.2;
}
.fg-zone-title b {
  font-size: 14.5px;
  font-weight: 900;
  color: #ffffff;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.85);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fg-zone-sub {
  font-size: 10.5px;
  color: #dbeafe;
  opacity: 0.9;
  text-shadow: 0 1px 4px rgba(0, 0, 0, 0.85);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.fg-meta-pills {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 5px;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.fg-rod-rec {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 99px;
  white-space: nowrap;
  backdrop-filter: blur(4px);
}
.fg-rod-rec.ready {
  color: #a7f3d0;
  background: rgba(6, 78, 59, 0.76);
  border: 1px solid rgba(52, 211, 153, 0.55);
}
.fg-rod-rec.warn {
  color: #fde68a;
  background: rgba(120, 53, 15, 0.82);
  border: 1px solid rgba(251, 191, 36, 0.65);
}
.fg-species-pill,
.fg-season-pill,
.fg-weather-pill {
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 99px;
  background: rgba(2, 10, 22, 0.74);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: #e2e8f0;
  white-space: nowrap;
}

/* ---- 2. FRENZY EVENT BANNER ---- */
.fg-frenzy-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 14px;
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.32), rgba(234, 88, 12, 0.24), rgba(245, 158, 11, 0.32));
  border-bottom: 1px solid rgba(250, 204, 21, 0.55);
  font-size: 11px;
}
.fg-frenzy-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1;
}
.fg-frenzy-tag {
  flex-shrink: 0;
  font-weight: 900;
  color: #1c1002;
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  padding: 1.5px 8px;
  border-radius: 99px;
  font-size: 10px;
  letter-spacing: 0.02em;
}
.fg-frenzy-note {
  color: #fef3c7;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fg-frenzy-time {
  flex-shrink: 0;
  font-weight: 900;
  color: #fde047;
  background: rgba(0, 0, 0, 0.42);
  border: 1px solid rgba(250, 204, 21, 0.45);
  padding: 1px 7px;
  border-radius: 99px;
}

/* ---- 3. TACKLE BAR ---- */
.fg-tackle-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 6px 14px;
  background: rgba(2, 8, 20, 0.42);
  border-bottom: 1px solid rgba(255, 255, 255, 0.09);
}
.fg-tackle-left {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  flex: 1 1 240px;
}
.fg-tackle-preview {
  display: flex;
  align-items: center;
  gap: 3px;
  padding: 2px 6px;
  border-radius: 10px;
  background: rgba(2, 10, 22, 0.68);
  border: 1px solid;
  flex-shrink: 0;
}
.fg-tackle-copy {
  min-width: 0;
  line-height: 1.25;
}
.fg-rod-name {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 900;
  color: #fff8db;
  min-width: 0;
}
.fg-rod-name > span:first-child {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fg-rarity-tag {
  flex-shrink: 0;
  font-size: 9.5px;
  font-weight: 900;
  padding: 0.5px 5px;
  border-radius: 6px;
  border: 1px solid;
  background: rgba(0, 0, 0, 0.4);
}
.fg-online-tag {
  flex-shrink: 0;
  font-size: 9.5px;
  font-weight: 800;
  color: #7dd3fc;
}
.fg-sub-gear {
  font-size: 10.5px;
  color: #93c5fd;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fg-tackle-stats {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px 8px;
  font-size: 10.5px;
  color: #cbd5e1;
  flex-shrink: 1;
}

/* ---- 4. BODY & PHASES ---- */
.fg-body {
  padding: 10px 14px 12px;
}

.fg-bait-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: #bae6fd;
}
.fg-bait-head-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.fg-shop-mini-btn {
  font-size: 10.5px;
  font-weight: 800;
  color: #fef08a;
  background: rgba(245, 158, 11, 0.22);
  border: 1px solid rgba(251, 191, 36, 0.56);
  padding: 2px 8px;
  border-radius: 99px;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.12s ease, background 0.15s ease;
}
.fg-shop-mini-btn:hover {
  transform: translateY(-1px);
  background: rgba(245, 158, 11, 0.36);
  color: #ffffff;
}
.fg-mythic-teaser {
  font-size: 10.5px;
  font-weight: 800;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.42);
  padding: 1.5px 8px;
  border-radius: 99px;
  max-width: 260px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fg-other-frenzy {
  font-size: 10.5px;
  color: #fef08a;
  background: rgba(245, 158, 11, 0.12);
  border: 1px dashed rgba(250, 204, 21, 0.4);
  border-radius: 10px;
  padding: 4px 9px;
}
.fg-empty-bait {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(239, 68, 68, 0.16);
  border: 1px solid rgba(248, 113, 113, 0.45);
}
.fg-shop-mini-btn.chum {
  color: #a7f3d0;
  background: rgba(16, 185, 129, 0.24);
  border-color: rgba(52, 211, 153, 0.6);
}
.fg-shop-mini-btn.chum:hover {
  background: rgba(16, 185, 129, 0.42);
}
.fg-bait-strip {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
  gap: 7px;
  padding: 2px 1px 4px;
}
.fg-bait-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 6px 7px 7px;
  border-radius: 12px;
  background: linear-gradient(170deg, rgba(16, 36, 56, 0.88), rgba(8, 18, 32, 0.94));
  border: 1.5px solid rgba(148, 163, 184, 0.4);
  color: #f8fafc;
  cursor: pointer;
  text-align: center;
  transition: transform 0.13s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}
.fg-bait-card.affinity {
  background: linear-gradient(170deg, rgba(8, 52, 48, 0.92), rgba(6, 24, 32, 0.96));
  box-shadow: 0 0 14px rgba(52, 211, 153, 0.28);
}
.fg-affinity-dot {
  font-size: 8px;
  color: #022c22;
  background: linear-gradient(135deg, #6ee7b7, #34d399);
  padding: 0 4px;
  border-radius: 99px;
  font-weight: 900;
}
.fg-aim-track-wrap {
  position: relative;
  padding-top: 17px;
}
.fg-aim-sweet-badge {
  position: absolute;
  top: 0;
  transform: translateX(-50%);
  font-size: 9.5px;
  font-weight: 900;
  color: #fef08a;
  background: rgba(120, 53, 15, 0.9);
  border: 1px solid rgba(253, 224, 71, 0.72);
  padding: 0 6px;
  border-radius: 99px;
  line-height: 15px;
  white-space: nowrap;
  pointer-events: none;
  z-index: 3;
}
.fg-wait-pill {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 800;
  color: #7dd3fc;
  background: rgba(14, 165, 233, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.42);
  padding: 5px 10px;
  border-radius: 99px;
  animation: fgWaitPulse 1.6s ease-in-out infinite;
}
@keyframes fgWaitPulse {
  0%, 100% { opacity: 0.75; }
  50% { opacity: 1; }
}
.fg-behavior-chip {
  font-size: 10px;
  font-weight: 900;
  padding: 1px 7px;
  border-radius: 99px;
  border: 1px solid;
  background: rgba(2, 10, 22, 0.7);
}
.fg-center-chip {
  font-size: 10px;
  font-weight: 900;
  color: #fef08a;
  background: rgba(234, 179, 8, 0.24);
  border: 1px solid rgba(250, 204, 21, 0.65);
  padding: 1px 7px;
  border-radius: 99px;
}
.fg-chest-chip {
  font-size: 10px;
  font-weight: 900;
  color: #fef08a;
  background: linear-gradient(135deg, rgba(217, 119, 6, 0.4), rgba(234, 179, 8, 0.28));
  border: 1px solid #facc15;
  padding: 1px 7px;
  border-radius: 99px;
}
.fg-track-chest {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 16px;
  background: radial-gradient(circle, rgba(253, 224, 71, 0.92), rgba(217, 119, 6, 0.65));
  border: 2px solid #fef9c3;
  box-shadow: 0 0 16px rgba(250, 204, 21, 0.95);
  z-index: 4;
  animation: fgChestBob 0.9s ease-in-out infinite;
  pointer-events: none;
}
@keyframes fgChestBob {
  0%, 100% { transform: translate(-50%, -56%) scale(1); }
  50% { transform: translate(-50%, -44%) scale(1.12); }
}
.fg-fight-track.is-surge-warning {
  box-shadow: 0 0 22px rgba(245, 158, 11, 0.8), inset 0 0 14px rgba(251, 191, 36, 0.35) !important;
  animation: fgDangerPulse 0.45s ease-in-out infinite;
}
.fg-fight-track.is-surge-danger {
  box-shadow: 0 0 24px rgba(239, 68, 68, 0.85), inset 0 0 18px rgba(239, 68, 68, 0.45) !important;
  animation: fgDangerPulse 0.35s ease-in-out infinite;
}
@keyframes fgDangerPulse {
  0%, 100% { filter: brightness(1); }
  50% { filter: brightness(1.18) saturate(1.25); }
}
.fg-fight-track.is-surge-exhausted {
  box-shadow: 0 0 24px rgba(250, 204, 21, 0.85), inset 0 0 16px rgba(253, 224, 71, 0.35) !important;
}
.fg-crown-pill {
  font-size: 10.5px;
  font-weight: 900;
  padding: 2px 8px;
  border-radius: 99px;
}
.fg-crown-pill.king {
  color: #1c1002;
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  box-shadow: 0 0 12px rgba(250, 204, 21, 0.65);
}
.fg-crown-pill.mini {
  color: #fdf2f8;
  background: linear-gradient(135deg, #ec4899, #a855f7);
}
.fg-treasure-win-ribbon,
.fg-bottle-win-ribbon {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 7px 11px;
  border-radius: 12px;
  font-size: 11.5px;
  font-weight: 800;
}
.fg-treasure-win-ribbon {
  background: linear-gradient(135deg, rgba(180, 83, 9, 0.38), rgba(113, 63, 18, 0.46));
  border: 1px solid rgba(250, 204, 21, 0.68);
  color: #fef08a;
}
.fg-bottle-win-ribbon {
  background: linear-gradient(135deg, rgba(14, 116, 144, 0.42), rgba(30, 58, 138, 0.46));
  border: 1px solid rgba(56, 189, 248, 0.65);
  color: #e0f2fe;
}
.fg-bait-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.45);
}
.fg-bait-card.recent {
  box-shadow: 0 0 12px rgba(253, 224, 71, 0.25);
}
.fg-bait-card.nobait {
  flex: 0 0 100px;
  justify-content: center;
  gap: 4px;
  background: rgba(15, 23, 42, 0.72);
  border: 1.5px dashed #64748b;
  color: #cbd5e1;
}
.fg-bait-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 3px;
  font-size: 9.5px;
  font-weight: 800;
}
.fg-key-cap {
  color: #fde047;
  background: rgba(255, 255, 255, 0.12);
  padding: 0 4px;
  border-radius: 4px;
}
.fg-recent-dot {
  font-size: 8.5px;
  color: #1c1002;
  background: #fde047;
  padding: 0 4px;
  border-radius: 99px;
  font-weight: 900;
}
.fg-bait-name {
  font-size: 11px;
  font-weight: 800;
  line-height: 1.18;
  color: #fff8db;
  min-height: 26px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.fg-bait-pills {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  flex-wrap: wrap;
}
.fg-bait-stat {
  font-size: 9px;
  font-weight: 800;
  background: rgba(0, 0, 0, 0.42);
  padding: 1px 5px;
  border-radius: 99px;
}
.fg-bait-stat.size {
  color: #6ee7b7;
}

/* ---- AIM PHASE ---- */
.fg-aim-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11.5px;
}
.fg-aim-pct {
  font-size: 12px;
  font-weight: 900;
  white-space: nowrap;
}
.fg-aim-track {
  position: relative;
  height: 36px;
  border-radius: 12px;
  cursor: pointer;
  overflow: hidden;
  border: 2px solid;
  box-shadow: inset 0 2px 10px rgba(0, 0, 0, 0.65);
  touch-action: none;
  -webkit-touch-callout: none;
  user-select: none;
}
.fg-aim-sweet {
  position: absolute;
  top: 0;
  bottom: 0;
  background: linear-gradient(180deg, rgba(253, 224, 71, 0.56), rgba(245, 158, 11, 0.42));
  border-left: 2px solid #fef08a;
  border-right: 2px solid #fef08a;
  box-shadow: 0 0 14px rgba(250, 204, 21, 0.65);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 900;
  color: #fffbeb;
  text-shadow: 0 1px 2px #000;
}
.fg-aim-cursor {
  position: absolute;
  top: 2px;
  bottom: 2px;
  width: 8px;
  border-radius: 4px;
  background: #ffffff;
  box-shadow: 0 0 12px #ffffff, 0 0 4px #000;
}
.fg-aim-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.fg-aim-cast-btn,
.fg-reel-cta,
.fg-reel-dial,
.fg-fight-track,
.fg-bite-box {
  touch-action: none;
  -webkit-touch-callout: none;
  user-select: none;
  -webkit-user-select: none;
}

/* ---- CAST / LAND / WAIT ---- */
.fg-transition-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 4px 0;
}
.fg-wait-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}
.fg-wait-sub {
  font-size: 11px;
  color: #93c5fd;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 2px;
}

/* ---- BITE PHASE ---- */
.fg-bite-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  cursor: pointer;
}
.fg-bite-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.fg-bite-title {
  font-size: 16.5px;
  font-weight: 900;
  color: #fde047;
  text-shadow: 0 0 12px rgba(251, 113, 133, 0.9);
}
.fg-bite-sub {
  font-size: 11px;
  color: #fecdd3;
  margin-top: 1px;
}
.fg-bite-cta {
  font-size: 15.5px !important;
  font-weight: 900 !important;
  padding: 10px 22px !important;
  background: linear-gradient(135deg, #f97316, #ef4444) !important;
  border-color: #fef08a !important;
  box-shadow: 0 0 22px rgba(249, 115, 22, 0.78) !important;
  white-space: nowrap;
}
.fg-bite-bar {
  position: relative;
  height: 8px;
  border-radius: 99px;
  background: rgba(0, 0, 0, 0.55);
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.14);
}
.fg-bite-bar > div {
  height: 100%;
  background: linear-gradient(90deg, #ef4444, #f97316, #fde047);
  border-radius: 99px;
}
.fg-bite-bar > div.perfect-fill {
  background: linear-gradient(90deg, #f59e0b, #fde047, #ffffff);
  box-shadow: 0 0 12px rgba(253, 224, 71, 0.9);
}
.fg-bite-perfect-mark {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  background: #ffffff;
  box-shadow: 0 0 6px #fde047;
  z-index: 2;
}
.fg-bite-bobber-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.fg-perfect-ring {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  pointer-events: none;
}
.fg-bite-cta.is-perfect {
  background: linear-gradient(135deg, #eab308, #f97316) !important;
  box-shadow: 0 0 26px rgba(253, 224, 71, 0.92) !important;
}
.fg-perfect-chip {
  font-size: 10px;
  font-weight: 900;
  color: #1c1002;
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  border: 1px solid #ffffff;
  padding: 1.5px 8px;
  border-radius: 99px;
  box-shadow: 0 0 12px rgba(253, 224, 71, 0.72);
  white-space: nowrap;
}
.fg-perfect-chip.flash {
  animation: fgComboPop 0.45s cubic-bezier(0.22, 1.4, 0.36, 1);
}

/* ---- REEL PHASE ---- */
.fg-reel-layout {
  display: flex;
  align-items: center;
  gap: 12px;
}
.fg-reel-dial {
  position: relative;
  flex-shrink: 0;
  width: 92px;
  height: 92px;
  border-radius: 50%;
  border: 2.5px solid;
  background: radial-gradient(circle at 38% 32%, rgba(255, 255, 255, 0.14), rgba(6, 16, 30, 0.92));
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  padding: 0;
  transition: transform 0.08s ease, box-shadow 0.15s ease;
}
.fg-reel-dial:active {
  transform: scale(0.95);
}
.fg-reel-dial svg {
  width: 84%;
  height: 84%;
}
.fg-reel-cap {
  position: absolute;
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 9px;
  font-weight: 900;
  background: #0f172a;
  color: #fde047;
  border: 1px solid rgba(253, 224, 71, 0.55);
  padding: 1px 7px;
  border-radius: 99px;
  white-space: nowrap;
}
.fg-reel-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11.5px;
  gap: 6px;
  flex-wrap: wrap;
}
.fg-fight-track {
  position: relative;
  height: 46px;
  border-radius: 12px;
  cursor: pointer;
  overflow: hidden;
  border: 2px solid;
  box-shadow: inset 0 3px 10px rgba(0, 0, 0, 0.65);
}
.fg-fight-track.flash-hit {
  border-color: #34d399 !important;
  box-shadow: 0 0 18px rgba(52, 211, 153, 0.55), inset 0 3px 10px rgba(0, 0, 0, 0.55);
}
.fg-fight-track.flash-perfect {
  border-color: #fde047 !important;
  box-shadow: 0 0 24px rgba(253, 224, 71, 0.8), inset 0 3px 10px rgba(253, 224, 71, 0.22);
}
.fg-fight-track.flash-miss {
  border-color: #ef4444 !important;
  box-shadow: 0 0 18px rgba(239, 68, 68, 0.55), inset 0 3px 10px rgba(0, 0, 0, 0.55);
}
.fg-hit-sparks {
  position: absolute;
  top: 50%;
  width: 0;
  height: 0;
  z-index: 4;
  pointer-events: none;
}
.fg-hit-sparks span {
  position: absolute;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #67e8f9;
  box-shadow: 0 0 8px #67e8f9;
}
.fg-hit-sparks.perfect span {
  background: #fde047;
  box-shadow: 0 0 10px #fde047;
}
.fg-hit-sparks .s1 { animation: fgSpark1 0.42s ease-out forwards; }
.fg-hit-sparks .s2 { animation: fgSpark2 0.42s ease-out forwards; }
.fg-hit-sparks .s3 { animation: fgSpark3 0.42s ease-out forwards; }
.fg-hit-sparks .s4 { animation: fgSpark4 0.42s ease-out forwards; }
@keyframes fgSpark1 {
  0% { transform: translate(-3px, -3px) scale(1); opacity: 1; }
  100% { transform: translate(-24px, -16px) scale(0.2); opacity: 0; }
}
@keyframes fgSpark2 {
  0% { transform: translate(-3px, -3px) scale(1); opacity: 1; }
  100% { transform: translate(22px, -15px) scale(0.2); opacity: 0; }
}
@keyframes fgSpark3 {
  0% { transform: translate(-3px, -3px) scale(1); opacity: 1; }
  100% { transform: translate(-20px, 14px) scale(0.2); opacity: 0; }
}
@keyframes fgSpark4 {
  0% { transform: translate(-3px, -3px) scale(1); opacity: 1; }
  100% { transform: translate(20px, 14px) scale(0.2); opacity: 0; }
}
.fg-sweet-zone {
  position: absolute;
  top: 2px;
  bottom: 2px;
  border-radius: 8px;
  border: 2px solid;
  transition: left 0.16s ease-out;
  z-index: 2;
}
.fg-sweet-zone.drifting {
  transition: none;
}
.fg-fish-needle {
  position: absolute;
  top: 50%;
  pointer-events: none;
  z-index: 3;
  filter: drop-shadow(0 0 8px #fef08a) drop-shadow(0 2px 3px rgba(0, 0, 0, 0.85));
}
.fg-hit-pop {
  position: absolute;
  top: 4px;
  transform: translateX(-50%);
  z-index: 4;
  pointer-events: none;
  font-size: 10.5px;
  font-weight: 900;
  padding: 1px 7px;
  border-radius: 99px;
  white-space: nowrap;
  animation: fgFloatPop 0.5s ease-out forwards;
}
.fg-hit-pop.hit {
  color: #022c22;
  background: #6ee7b7;
  box-shadow: 0 0 10px rgba(52, 211, 153, 0.8);
}
.fg-hit-pop.perfect {
  color: #1c1002;
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  border: 1px solid #ffffff;
  box-shadow: 0 0 14px rgba(253, 224, 71, 0.92);
}
.fg-hit-pop.miss {
  color: #fff1f2;
  background: #ef4444;
  box-shadow: 0 0 10px rgba(239, 68, 68, 0.8);
}
.fg-meter-bar.danger {
  border-color: rgba(239, 68, 68, 0.65);
  box-shadow: 0 0 10px rgba(239, 68, 68, 0.35);
}
.fg-meter-bar.hot-progress {
  border-color: rgba(253, 224, 71, 0.55);
  box-shadow: 0 0 10px rgba(253, 224, 71, 0.25);
}
@keyframes fgFloatPop {
  0% { opacity: 1; transform: translate(-50%, 6px) scale(0.88); }
  45% { opacity: 1; transform: translate(-50%, -2px) scale(1.06); }
  100% { opacity: 0; transform: translate(-50%, -10px) scale(0.95); }
}

.fg-meter-head {
  display: flex;
  justify-content: space-between;
  font-size: 10.5px;
  font-weight: 800;
  margin-bottom: 3px;
}
.fg-meter-bar {
  height: 8px;
  border-radius: 99px;
  background: rgba(0, 0, 0, 0.5);
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.fg-meter-bar > div {
  height: 100%;
  border-radius: 99px;
}

/* ---- WIN TROPHY SHOWCASE ---- */
.fg-win-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  text-align: center;
  animation: fgTrophyIn 0.28s ease-out;
}
@keyframes fgTrophyIn {
  from { opacity: 0; transform: translateY(6px) scale(0.98); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}
.fg-mythic-banner {
  background: linear-gradient(90deg, #f59e0b, #ec4899, #8b5cf6);
  padding: 4px 14px;
  border-radius: 99px;
  color: #ffffff;
  font-weight: 900;
  font-size: 12px;
  box-shadow: 0 0 18px rgba(245, 158, 11, 0.7);
}
.fg-trophy-card {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14px;
  flex-wrap: wrap;
  width: 100%;
  padding: 10px 12px;
  border-radius: 14px;
  border: 1.5px solid;
}
.fg-trophy-art {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.fg-trophy-splash {
  position: absolute;
  bottom: -6px;
  left: 50%;
  transform: translateX(-50%);
  opacity: 0.55;
  pointer-events: none;
}
.fg-trophy-info {
  flex: 1 1 220px;
  min-width: 0;
  text-align: left;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.fg-trophy-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.fg-trophy-name {
  font-size: 18px;
  font-weight: 900;
  color: #ffffff;
  text-shadow: 0 2px 6px rgba(0, 0, 0, 0.78);
}
.fg-rarity-badge {
  font-size: 10.5px;
  font-weight: 900;
  background: rgba(0, 0, 0, 0.56);
  border: 1px solid;
  padding: 1px 8px;
  border-radius: 99px;
}
.fg-tier-badge {
  font-size: 10.5px;
  font-weight: 800;
  color: #fef08a;
  background: rgba(250, 204, 21, 0.16);
  border: 1px solid rgba(250, 204, 21, 0.45);
  padding: 1px 7px;
  border-radius: 99px;
}
.fg-new-badge {
  font-size: 10px;
  font-weight: 900;
  color: #022c22;
  background: linear-gradient(135deg, #6ee7b7, #34d399);
  padding: 1.5px 7px;
  border-radius: 99px;
}
.fg-trophy-metrics {
  font-size: 12.5px;
  color: #cbd5e1;
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  font-weight: 700;
}
.fg-trophy-metrics b {
  color: #ffffff;
}
.fg-trophy-desc {
  margin: 0;
  font-size: 11px;
  line-height: 1.35;
  color: #cbd5e1;
  opacity: 0.9;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.fg-trophy-reward {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 12px;
  color: #fde047;
  font-weight: 800;
}
.fg-trophy-tags {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  margin-top: 2px;
}
.fg-mutation-hero-row {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  animation: fgComboPop 0.48s cubic-bezier(0.22, 1.4, 0.36, 1);
}
.fg-trophy-card.has-mutation {
  border-width: 2px;
}
.fg-perfect-win-pill {
  font-size: 10.5px;
  font-weight: 900;
  color: #1c1002;
  background: linear-gradient(135deg, #fef08a, #fbbf24);
  padding: 1.5px 8px;
  border-radius: 99px;
}
.fg-combo-win-pill {
  font-size: 10.5px;
  font-weight: 900;
  color: #fff7ed;
  background: linear-gradient(135deg, rgba(234, 88, 12, 0.85), rgba(245, 158, 11, 0.85));
  border: 1px solid rgba(254, 240, 138, 0.6);
  padding: 1.5px 8px;
  border-radius: 99px;
}
.fg-hotspot-win-pill {
  font-size: 10.5px;
  font-weight: 800;
  color: #cffafe;
  background: rgba(6, 182, 212, 0.24);
  border: 1px solid rgba(103, 232, 249, 0.55);
  padding: 1.5px 8px;
  border-radius: 99px;
}
.fg-moment-ribbon {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 7px 11px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.2), rgba(236, 72, 153, 0.16), rgba(56, 189, 248, 0.18));
  border: 1px solid rgba(254, 240, 138, 0.56);
  box-shadow: 0 4px 16px rgba(250, 204, 21, 0.18);
}
.fg-moment-ribbon-copy {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  text-align: left;
}
.fg-moment-ribbon-badge {
  font-size: 11px;
  font-weight: 900;
  color: #fef08a;
  letter-spacing: 0.02em;
}
.fg-moment-ribbon-sub {
  font-size: 10.5px;
  color: #e2e8f0;
  opacity: 0.86;
}
.fg-moment-ribbon-btns {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.fg-moment-btn {
  border-radius: 9px;
  padding: 4.5px 10px;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.12s ease, filter 0.14s ease;
}
.fg-moment-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.08);
}
.fg-moment-btn:disabled {
  opacity: 0.6;
  cursor: wait;
}
.fg-moment-btn.album {
  background: linear-gradient(135deg, #6366f1, #ec4899);
  border: 1px solid rgba(245, 208, 254, 0.7);
  color: #ffffff;
}
.fg-moment-btn.png {
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  border: 1px solid rgba(255, 251, 235, 0.82);
  color: #1c1002;
}
.fg-record-pill {
  font-size: 10.5px;
  font-weight: 900;
  color: #1a0e02;
  background: linear-gradient(135deg, #fde047, #f59e0b);
  padding: 1.5px 8px;
  border-radius: 99px;
}
.fg-frenzy-win-pill {
  font-size: 10.5px;
  font-weight: 800;
  color: #fef08a;
  background: rgba(245, 158, 11, 0.24);
  border: 1px solid rgba(250, 204, 21, 0.55);
  padding: 1.5px 8px;
  border-radius: 99px;
}
.fg-cond-pill,
.fg-lock-pill,
.fg-title-pill {
  font-size: 10.5px;
  font-weight: 800;
  padding: 1.5px 8px;
  border-radius: 99px;
  background: rgba(0, 0, 0, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #e2e8f0;
}
.fg-lock-pill {
  color: #fde68a;
  border-color: rgba(251, 191, 36, 0.45);
}

/* ---- LOSE BOX ---- */
.fg-lose-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 12px;
  border-radius: 12px;
  background: rgba(239, 68, 68, 0.16);
  border: 1px solid rgba(248, 113, 113, 0.48);
}
.fg-lose-main {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  color: #fecaca;
  font-weight: 800;
  font-size: 13px;
  text-align: center;
}
.fg-lose-tip {
  font-size: 11px;
  color: #fde68a;
  text-align: center;
  padding-top: 5px;
  border-top: 1px dashed rgba(251, 191, 36, 0.3);
}

/* ---- FOOTER ---- */
.fg-footer {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 10px;
}
.fg-sold-chip {
  font-size: 12px;
  font-weight: 900;
  color: #4ade80;
  padding: 4px 10px;
  background: rgba(16, 185, 129, 0.2);
  border: 1px solid rgba(52, 211, 153, 0.4);
  border-radius: 8px;
}

/* ---- TẦNG NƯỚC THẢ PHAO & SAO TINH THÔNG LOÀI ---- */
.fg-depth-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 10px;
  background: rgba(6, 14, 28, 0.62);
  border: 1px solid rgba(148, 163, 184, 0.2);
  flex-wrap: wrap;
}
.fg-depth-label {
  font-size: 11px;
  font-weight: 800;
  color: #bae6fd;
  white-space: nowrap;
}
.fg-depth-pills {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  flex: 1;
  min-width: 220px;
}
.fg-depth-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  padding: 5px 6px;
  border-radius: 8px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.72);
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.16s ease, background 0.16s ease;
}
.fg-depth-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(248, 250, 252, 0.42);
}
.fg-depth-btn small {
  font-size: 9.5px;
  font-weight: 700;
  line-height: 1.1;
}
.fg-star-pill {
  font-size: 10.5px;
  font-weight: 900;
  padding: 2px 8px;
  border-radius: 999px;
  color: #fde047;
  background: rgba(250, 204, 21, 0.16);
  border: 1px solid rgba(250, 204, 21, 0.45);
}
.fg-star-pill.levelup {
  color: #1c1008;
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  border-color: #fef08a;
  box-shadow: 0 0 12px rgba(250, 204, 21, 0.55);
}

/* ---- RESPONSIVE POLISH ---- */
@media (pointer: coarse) {
  .fg-key-cap {
    display: none;
  }
  .fg-shop-mini-btn,
  .fg-album-chip-btn,
  .fg-dur-pill {
    min-height: 30px;
    padding: 4px 10px;
  }
}
@media (max-width: 640px) {
  .fg-hero-content {
    padding: 7px 10px;
    flex-wrap: wrap;
    gap: 5px;
  }
  .fg-meta-pills {
    flex-shrink: 1;
    max-width: 100%;
    justify-content: flex-start;
    gap: 4px;
  }
  .fg-rod-rec,
  .fg-species-pill,
  .fg-season-pill,
  .fg-weather-pill {
    font-size: 9.8px;
    padding: 1.5px 6px;
  }
  .fg-tackle-bar {
    padding: 6px 10px;
  }
  .fg-tackle-left {
    flex: 1 1 160px;
  }
  .fg-body {
    padding: 9px 10px 10px;
  }
  .fg-aim-sweet-badge {
    transform: translateX(-70%);
    font-size: 9px;
  }
  .fg-aim-track {
    height: 44px;
  }
  .fg-aim-cast-btn {
    min-height: 46px;
    width: 100%;
    order: -1;
    flex-basis: 100% !important;
  }
  .fg-wait-row {
    flex-wrap: wrap;
    gap: 6px;
  }
  .fg-reel-layout {
    flex-direction: column;
    gap: 7px;
  }
  .fg-reel-dial {
    display: none;
  }
  .fg-fight-track {
    height: 48px;
  }
  .fg-footer {
    flex-wrap: wrap;
    gap: 7px;
  }
  .fg-reel-cta {
    width: 100%;
    min-width: 0 !important;
    min-height: 48px;
    font-size: 15px !important;
  }
  .fg-bite-cta {
    width: 100%;
    min-height: 48px;
  }
  .fg-trophy-name {
    font-size: 16px;
  }
  .fg-depth-pills {
    min-width: 0;
    width: 100%;
  }
}
@media (max-height: 500px) {
  div.fish-hud.fg-hud {
    bottom: calc(6px + env(safe-area-inset-bottom)) !important;
    max-height: calc(100dvh - 12px - env(safe-area-inset-top) - env(safe-area-inset-bottom)) !important;
  }
  div.fishing.compact.fg-shell {
    max-height: calc(100dvh - 12px - env(safe-area-inset-top) - env(safe-area-inset-bottom)) !important;
    border-radius: 14px !important;
  }
  .fg-hero,
  .fg-hero.compact {
    min-height: 36px;
  }
  .fg-hero-content {
    padding: 4px 10px;
  }
  .fg-zone-label {
    font-size: 12.5px;
  }
  .fg-phase4-buff-strip {
    padding: 2px 10px;
    gap: 4px;
  }
  .fg-tackle-bar {
    padding: 3px 10px;
    gap: 6px;
  }
  .fg-tackle-preview {
    padding: 1px 4px;
  }
  .fg-body {
    padding: 5px 10px 6px;
    gap: 5px;
  }
  .fg-depth-strip {
    padding: 3px 5px;
    gap: 4px;
  }
  .fg-depth-pills {
    gap: 4px;
    min-width: 0;
  }
  .fg-depth-btn {
    flex-direction: row;
    justify-content: center;
    gap: 4px;
    padding: 3px 5px;
    font-size: 10px;
  }
  .fg-bait-strip {
    grid-template-columns: repeat(auto-fit, minmax(84px, 1fr));
    gap: 5px;
    padding: 1px 0 2px;
  }
  .fg-bait-card {
    padding: 4px 5px;
    gap: 1px;
    border-radius: 10px;
  }
  .fg-bait-card svg {
    width: 24px !important;
    height: 24px !important;
  }
  .fg-bait-name {
    font-size: 10.5px;
  }
  .fg-reel-dial {
    width: 64px;
    height: 64px;
  }
  .fg-fight-track {
    height: 38px;
  }
  .fg-footer {
    margin-top: 5px;
    padding: 0;
    gap: 6px;
  }
}
`;
