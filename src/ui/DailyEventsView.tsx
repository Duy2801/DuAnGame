import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BaitVisual, BobberVisual, ReelVisual, RodVisual, WeatherTotemBadge } from '../art/fishingVisuals';
import {
  DAILY_EVENTS_7,
  DAY1_WHEEL_SLICES,
  DAY2_PEARL_FLOORS,
  DAY4_FORGE_TIERS,
  DAY6_OCEAN_DICE_TILES,
  formatDailyEventClock,
  getDailyEventIndex,
  getDailyEventRemainingMs,
  getMsUntilDailyEvent,
  getTodayDailyEvent,
  type DailyEventDef,
  type DailyEventId,
  type DailyEventShowcaseItem,
} from '../game/config/dailyEvents';
import { COSMETIC_BY_ID, RARITY_COLOR, type RodRarity } from '../game/config/shops';
import { BOBBER_BY_ID, REEL_BY_ID } from '../game/config/tackle';
import {
  buyDailyEventFlashOffer,
  cashOutDay2PearlDive,
  claimDailyEventMilestone,
  claimDailyEventMission,
  ensureDailyEventState,
  finishDay5LanternRun,
  flipDay3PirateCard,
  openDay7RoyalVault,
  pickDay2PearlShell,
  playDay1Wheel,
  rollDay6OceanDice,
  shuffleDay3PirateBoard,
  startDay2PearlDive,
  startDay5LanternRun,
  strikeDay4ForgeHammer,
  type ForgeStrikeQuality,
} from '../game/logic/dailyEvents';
import type { DailyPirateSlotState, WeatherTotemId } from '../game/types';
import { fmt } from '../game/utils';
import { syncActiveCharacterToDb } from '../services/characterApi';
import { pushAllDebounced } from '../services/online';
import { useGame } from '../store';
import { sfx } from '../world/sfx';
import { CosmeticThumb } from './WardrobeView';

const DAILY_EVENT_ART: Record<DailyEventId, string> = {
  day1_monday_wheel: './assets/events/stage_fortune_palace.jpg',
  day2_tuesday_pearl: './assets/events/stage_pearl_palace.jpg',
  day3_wednesday_pirate_flip: './assets/events/banner_quests.jpg',
  day4_thursday_forge_hammer: './assets/events/banner_sea_boss.jpg',
  day5_friday_lantern_catch: './assets/events/banner_sunset_mirage.jpg',
  day6_saturday_ocean_dice: './assets/events/banner_derby.jpg',
  day7_sunday_royal_vault: './assets/events/banner_vault.jpg',
};

const AOV_MOTES = [
  { left: '10%', delay: '0s', dur: '7.2s', size: 4 },
  { left: '28%', delay: '-2.1s', dur: '8.6s', size: 3 },
  { left: '52%', delay: '-4.2s', dur: '6.9s', size: 4.5 },
  { left: '74%', delay: '-1.5s', dur: '8.1s', size: 3.5 },
  { left: '89%', delay: '-3.4s', dur: '7.5s', size: 4 },
];

export function getDailyEventBannerArt(eventId: DailyEventId): string {
  return DAILY_EVENT_ART[eventId] ?? './assets/events/banner_frenzy.jpg';
}

function persistAll() {
  useGame.getState().saveNow();
  pushAllDebounced();
  void syncActiveCharacterToDb(useGame.getState().game);
}

// ============================================================================
// 🎨 THÀNH PHẦN HIỂN THỊ HÌNH ẢNH SẢN PHẨM ĐA DẠNG (CẦN · MÁY · PHAO · ĐỒ · VẬT TỔ)
// ============================================================================

export function DailyProductThumb({
  kind,
  refId,
  rarity = 'SR',
  emoji = '🎁',
  size = 44,
}: {
  kind: DailyEventShowcaseItem['kind'];
  refId?: string;
  rarity?: RodRarity;
  emoji?: string;
  size?: number;
}) {
  if (kind === 'rod' && refId) {
    return (
      <div className="de-vis-wrap">
        <RodVisual rodId={refId} rarity={rarity} width={Math.round(size * 2.1)} height={Math.round(size * 0.72)} animated />
      </div>
    );
  }
  if (kind === 'reel' && refId && REEL_BY_ID[refId]) {
    return (
      <div className="de-vis-wrap">
        <ReelVisual reelId={refId} size={size} />
      </div>
    );
  }
  if (kind === 'bobber' && refId && BOBBER_BY_ID[refId]) {
    return (
      <div className="de-vis-wrap">
        <BobberVisual bobberId={refId} size={size} />
      </div>
    );
  }
  if (kind === 'bait' && refId) {
    return (
      <div className="de-vis-wrap">
        <BaitVisual baitId={refId} size={Math.round(size * 0.9)} />
      </div>
    );
  }
  if (kind === 'cosmetic' && refId && COSMETIC_BY_ID[refId]) {
    return (
      <div className="de-vis-wrap">
        <CosmeticThumb kind={COSMETIC_BY_ID[refId].kind} id={refId} size={size} />
      </div>
    );
  }
  if (kind === 'totem' && refId) {
    return (
      <div className="de-vis-wrap">
        <WeatherTotemBadge totemId={refId as WeatherTotemId} size={size <= 32 ? 'xs' : 'sm'} />
      </div>
    );
  }
  return (
    <div className="de-vis-emoji" style={{ fontSize: Math.round(size * 0.68) }} aria-hidden="true">
      {emoji}
    </div>
  );
}

// ============================================================================
// 🎡 MINIGAME NGÀY 1 (THỨ 2): VÒNG QUAY KHAI TUẦN (8 Ô)
// ============================================================================

const D1_CENTER = 155;
const D1_R = 126;
const D1_SEG = 360 / 8;
const D1_SLICES_GEO = Array.from({ length: 8 }, (_, i) => {
  const a1 = (-90 + i * D1_SEG) * (Math.PI / 180);
  const a2 = (-90 + (i + 1) * D1_SEG) * (Math.PI / 180);
  const x1 = Number((D1_CENTER + D1_R * Math.cos(a1)).toFixed(2));
  const y1 = Number((D1_CENTER + D1_R * Math.sin(a1)).toFixed(2));
  const x2 = Number((D1_CENTER + D1_R * Math.cos(a2)).toFixed(2));
  const y2 = Number((D1_CENTER + D1_R * Math.sin(a2)).toFixed(2));
  return { i, d: `M ${D1_CENTER} ${D1_CENTER} L ${x1} ${y1} A ${D1_R} ${D1_R} 0 0 1 ${x2} ${y2} Z` };
});

function Day1WheelArena({
  ev,
  payWith,
  freeLeft,
  extraLeft,
}: {
  ev: DailyEventDef;
  payWith: 'tokens' | 'gems';
  freeLeft: number;
  extraLeft: number;
}) {
  const uid = useId().replace(/:/g, '');
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [wonIdx, setWonIdx] = useState<number | null>(null);
  const [lastWin, setLastWin] = useState<{ emoji: string; label: string; detail: string; rodId?: string; rarity: RodRarity } | null>(null);
  const timerRef = useRef<number>();

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const handleSpin = () => {
    if (spinning) return;
    const res = apply((st, t) => playDay1Wheel(st, payWith, t));
    if (!res) return;
    persistAll();
    setSpinning(true);
    setWonIdx(null);
    setLastWin(null);
    sfx.open();

    const target = 360 - (res.index * D1_SEG + D1_SEG / 2);
    setAngle((prev) => prev - (prev % 360) + 360 * 5 + target);

    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setSpinning(false);
      setWonIdx(res.index);
      if (res.isJackpot) sfx.bigCatch();
      else if (res.rodId) sfx.levelUp();
      else sfx.coin();
      toast(res.msg, 'ok');
      setLastWin({
        emoji: res.emoji,
        label: res.label,
        detail: `${res.detail} (+${res.scoreGain}đ)`,
        rodId: res.rodId,
        rarity: res.rarity,
      });
    }, 3200);
  };

  const exhausted = freeLeft <= 0 && extraLeft <= 0;

  return (
    <div className="de-arena-2col">
      <div className="de-wheel-col">
        <div className={`de-wheel-stage ${spinning ? 'is-spin' : ''}`}>
          <div className="de-wheel-ptr" aria-hidden="true">▼</div>
          <svg className="de-wheel-svg" viewBox="0 0 310 310" aria-label="Vòng Quay Khai Tuần">
            <defs>
              <linearGradient id={`d1rim_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#fef08a" />
                <stop offset="50%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#34d399" />
              </linearGradient>
            </defs>
            <circle cx={D1_CENTER} cy={D1_CENTER} r="146" fill="#071529" stroke={`url(#d1rim_${uid})`} strokeWidth="4" />
            <g
              className="de-wheel-disk"
              style={{ transform: `rotate(${angle}deg)`, transformOrigin: `${D1_CENTER}px ${D1_CENTER}px` }}
            >
              {D1_SLICES_GEO.map((geo) => {
                const s = DAY1_WHEEL_SLICES[geo.i];
                const isWin = wonIdx === geo.i && !spinning;
                return (
                  <g key={s.id}>
                    <path
                      d={geo.d}
                      fill={s.color}
                      fillOpacity={s.jackpot ? 0.92 : 0.76}
                      stroke={isWin ? '#fef9c3' : 'rgba(255,255,255,0.28)'}
                      strokeWidth={isWin ? 3.5 : 1.4}
                    />
                    <g transform={`rotate(${(geo.i + 0.5) * D1_SEG}, ${D1_CENTER}, ${D1_CENTER})`}>
                      <text x={D1_CENTER} y={50} textAnchor="middle" dominantBaseline="central" fontSize={s.jackpot ? '21' : '17'}>
                        {s.emoji}
                      </text>
                      <text
                        x={D1_CENTER}
                        y={72}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="9.5"
                        fontWeight="900"
                        fill="#fff"
                        stroke="#020617"
                        strokeWidth="2.6"
                        paintOrder="stroke fill"
                      >
                        {s.shortName}
                      </text>
                    </g>
                  </g>
                );
              })}
              <circle cx={D1_CENTER} cy={D1_CENTER} r="36" fill="#071529" stroke="#fde047" strokeWidth="2.5" />
            </g>
          </svg>
          <button
            type="button"
            className="de-wheel-hub"
            disabled={spinning || exhausted}
            onClick={handleSpin}
          >
            <span>{spinning ? '✦' : freeLeft > 0 ? '✨' : '🎡'}</span>
            <b>{spinning ? '...' : freeLeft > 0 ? 'FREE' : 'QUAY'}</b>
          </button>
        </div>

        <button
          type="button"
          className="de-btn-primary is-full"
          disabled={spinning || exhausted}
          onClick={handleSpin}
        >
          {spinning
            ? '🌀 Đang quay Vòng Quay Khai Tuần…'
            : exhausted
              ? 'Đã hết lượt hôm nay — Hẹn 00:00 sang Thứ 3!'
              : freeLeft > 0
                ? `✨ QUAY MIỄN PHÍ NGAY (Còn ${freeLeft} lượt FREE)`
                : `🎡 QUAY TIẾP (${payWith === 'tokens' ? `🎫 ${ev.extraPlayCostTokens} Xu` : `💎 ${ev.extraPlayCostGems} KC`})`}
        </button>
      </div>

      <div className="de-side-panel">
        {lastWin && (
          <div className="de-win-card" style={{ '--wc': RARITY_COLOR[lastWin.rarity] } as CSSProperties}>
            {lastWin.rodId ? (
              <RodVisual rodId={lastWin.rodId} rarity={lastWin.rarity} width={92} height={32} animated />
            ) : (
              <span className="de-win-ico">{lastWin.emoji}</span>
            )}
            <div>
              <small>🌟 PHẦN THƯỞNG VỪA NHẬN</small>
              <b>{lastWin.label}</b>
              <p>{lastWin.detail}</p>
            </div>
          </div>
        )}
        <div className="de-legend-head">
          <b>🏆 8 Ô Vòng Quay Thứ 2 (Chuyên Cần Câu)</b>
          <small>Cộng thẳng điểm mở 4 Mốc Quà</small>
        </div>
        <div className="de-wheel-legend">
          {DAY1_WHEEL_SLICES.map((s, idx) => (
            <div
              key={s.id}
              className={`de-wl-cell ${s.jackpot ? 'is-jp' : ''} ${wonIdx === idx && !spinning ? 'is-hit' : ''}`}
              style={{ '--lc': RARITY_COLOR[s.rarity] } as CSSProperties}
            >
              <span>{s.emoji}</span>
              <div>
                <b>{s.shortName}</b>
                <small>{s.label}</small>
              </div>
              <em>{s.weight}%</em>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 🦪 MINIGAME NGÀY 2 (THỨ 3): LẶN SÒ NGỌC TRAI (PUSH-YOUR-LUCK 5 TẦNG SÂU)
// ============================================================================

function Day2PearlDiveArena({
  ev,
  payWith,
  freeLeft,
  extraLeft,
}: {
  ev: DailyEventDef;
  payWith: 'tokens' | 'gems';
  freeLeft: number;
  extraLeft: number;
}) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);
  const dive = g.dailyEvent?.pearlDive;
  const [reveal, setReveal] = useState<{
    picked: number;
    crab: number;
    safe: boolean;
    msg: string;
    bobberId?: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const handleStart = () => {
    const res = apply((st, t) => startDay2PearlDive(st, payWith, t));
    if (!res) return;
    sfx.open();
    persistAll();
    setReveal(null);
    toast(res.msg, 'ok');
  };

  const handlePick = (idx: number) => {
    if (busy || !dive?.active) return;
    const res = apply((st, t) => pickDay2PearlShell(st, idx, t));
    if (!res) return;
    persistAll();
    setReveal({ picked: idx, crab: res.crabSlot, safe: res.safe, msg: res.msg, bobberId: res.bobberId });
    if (res.completedAll5) {
      sfx.bigCatch();
      toast(res.msg, 'ok');
    } else if (res.safe) {
      sfx.coin();
      setBusy(true);
      window.setTimeout(() => {
        setReveal(null);
        setBusy(false);
      }, 950);
    } else {
      sfx.click();
      toast(res.msg, 'err');
    }
  };

  const handleCashOut = () => {
    const res = apply((st, t) => cashOutDay2PearlDive(st, t));
    if (!res) return;
    sfx.levelUp();
    persistAll();
    setReveal(null);
    toast(res.msg, 'ok');
  };

  const isDiving = Boolean(dive?.active);
  const curFloor = dive?.floor ?? 1;
  const curFloorDef = DAY2_PEARL_FLOORS[curFloor - 1] ?? DAY2_PEARL_FLOORS[0];
  const exhausted = freeLeft <= 0 && extraLeft <= 0;

  return (
    <div className="de-pearl-wrap">
      {/* Thang độ sâu 5 tầng */}
      <div className="de-depth-ladder" aria-label="5 Tầng Lặn Biển">
        {DAY2_PEARL_FLOORS.map((f) => {
          const isCur = isDiving && curFloor === f.floor;
          const isPassed = isDiving && curFloor > f.floor;
          return (
            <div key={f.floor} className={`de-depth-step ${isCur ? 'is-cur' : ''} ${isPassed ? 'is-done' : ''}`}>
              <span className="de-ds-num">Tầng {f.floor}</span>
              <b>×{f.mult.toFixed(1)}</b>
              <small>{f.label}</small>
            </div>
          );
        })}
      </div>

      {/* Giỏ Ngọc đang giữ + Sân khấu 4 con sò */}
      <div className="de-pearl-stage">
        <div className="de-pearl-hud">
          <div>
            <span className="de-ph-tag">
              {isDiving ? `🤿 ĐANG LẶN TẦNG ${curFloor}/5 · ${curFloorDef.label} (-${curFloorDef.depthM}m)` : '🦪 BÃI SÒ NGỌC TRAI ĐÁY BIỂN'}
            </span>
            <p className="de-ph-sub">
              {isDiving
                ? `3 con chứa +${curFloorDef.basePearls}🦪 · +${fmt(curFloorDef.baseGold)}🪙 · +${curFloorDef.baseShells}🐚 — 1 con ẩn 🦀 Cua Kẹp!`
                : 'Lặn qua 5 tầng nhân quà tới ×5.0! Chạm Tầng 5 có cơ hội nổ thẳng Phao Cá Koi [SSR] & Phao Ngọc Trai [SR]!'}
            </p>
          </div>
          <div className="de-pearl-basket">
            <span>Giỏ Ngọc Đang Giữ</span>
            <b>
              🦪 {fmt(dive?.bankedPearls ?? 0)} · 🪙 {fmt(dive?.bankedGold ?? 0)} · 🐚 {dive?.bankedShells ?? 0}
            </b>
          </div>
        </div>

        <div className="de-shells-4">
          {[0, 1, 2, 3].map((idx) => {
            const showRev = reveal !== null;
            const isPicked = reveal?.picked === idx;
            const isCrab = showRev && reveal.crab === idx;
            return (
              <button
                key={idx}
                type="button"
                disabled={!isDiving || busy}
                className={`de-shell-btn ${isDiving ? 'is-live' : ''} ${isPicked ? (reveal?.safe ? 'is-ok' : 'is-crab') : ''} ${showRev && isCrab ? 'is-crab-reveal' : ''}`}
                onClick={() => handlePick(idx)}
              >
                <span className="de-shell-ico">{showRev ? (isCrab ? '🦀' : '🦪') : '🐚'}</span>
                <b>
                  {showRev
                    ? isCrab
                      ? 'Cua Kẹp!'
                      : `+${curFloorDef.basePearls} Ngọc`
                    : `Sò #${idx + 1}`}
                </b>
                <small>{isDiving ? 'Bấm cạy sò' : 'Chờ lặn'}</small>
              </button>
            );
          })}
        </div>

        {reveal && (
          <div className={`de-inline-note ${reveal.safe ? 'is-ok' : 'is-warn'}`}>
            {reveal.bobberId && <BobberVisual bobberId={reveal.bobberId} size={32} />}
            <span>{reveal.msg}</span>
          </div>
        )}

        <div className="de-pearl-actions">
          {!isDiving ? (
            <button
              type="button"
              className="de-btn-primary"
              disabled={exhausted}
              onClick={handleStart}
            >
              {exhausted
                ? 'Đã hết lượt lặn hôm nay — Hẹn 00:00 sang Thứ 4!'
                : freeLeft > 0
                  ? `🤿 BẮT ĐẦU LẶN MIỄN PHÍ (Còn ${freeLeft} lượt)`
                  : `🤿 BẮT ĐẦU LẶN (${payWith === 'tokens' ? `🎫 ${ev.extraPlayCostTokens} Xu` : `💎 ${ev.extraPlayCostGems} KC`})`}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="de-btn-emerald"
                disabled={(dive?.bankedPearls ?? 0) <= 0 || busy}
                onClick={handleCashOut}
              >
                💎 Chốt Giỏ Ngọc An Toàn (+{dive?.bankedPearls ?? 0}🦪 · +{fmt(dive?.bankedGold ?? 0)}🪙 · +{dive?.bankedShells ?? 0}🐚)
              </button>
              <span className="de-pearl-hint">Hoặc bấm chọn 1 con sò bên trên để lặn tiếp xuống Tầng {curFloor}!</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 🃏 MINIGAME NGÀY 3 (THỨ 4): LẬT THẺ HẢI TẶC 3×3 (CÓ ẤN NHÂN ĐÔI ×2!)
// ============================================================================

function Day3PirateFlipArena({
  ev,
  payWith,
  freeLeft,
  extraLeft,
}: {
  ev: DailyEventDef;
  payWith: 'tokens' | 'gems';
  freeLeft: number;
  extraLeft: number;
}) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);
  const board = g.dailyEvent?.pirateBoard;
  const [lastCard, setLastCard] = useState<{ emoji: string; label: string; detail: string; rarity: RodRarity; reelId?: string } | null>(null);

  const flippedCount = board ? board.slots.filter((s) => s.flipped).length : 0;
  const canShuffle = Boolean(board && (board.grandFound || flippedCount >= 9));
  const exhausted = freeLeft <= 0 && extraLeft <= 0;

  const handleFlip = (idx: number) => {
    const res = apply((st, t) => flipDay3PirateCard(st, idx, payWith, t));
    if (!res) return;
    persistAll();
    if (res.kind === 'grand' || res.reelId) sfx.bigCatch();
    else if (res.kind === 'double' || res.doubled) sfx.levelUp();
    else sfx.coin();
    toast(res.msg, 'ok');
    setLastCard({ emoji: res.emoji, label: res.label, detail: res.detail, rarity: res.rarity, reelId: res.reelId });
  };

  const handleShuffle = () => {
    const res = apply((st, t) => shuffleDay3PirateBoard(st, t));
    if (!res) return;
    sfx.open();
    persistAll();
    setLastCard(null);
    toast(res.msg, 'ok');
  };

  return (
    <div className="de-arena-2col">
      <div className="de-pirate-col">
        <div className="de-pirate-head">
          <span className={`de-double-pill ${board?.doubleNext ? 'is-armed' : ''}`}>
            {board?.doubleNext ? '⚡ ẤN NHÂN ĐÔI ×2 ĐANG BẬT — LÁ SAU NHẬN ×2!' : '🗺️ Ẩn 1 Rương Thuyền Trưởng & 1 Ấn ×2'}
          </span>
          <button
            type="button"
            className="de-btn-ghost is-sm"
            disabled={!canShuffle}
            onClick={handleShuffle}
          >
            🔄 Tráo Bàn Mới (FREE)
          </button>
        </div>

        <div className="de-pirate-grid">
          {(board?.slots ?? Array.from({ length: 9 }, (_, index): DailyPirateSlotState => ({ index, flipped: false }))).map((slot) => {
            const rc = slot.rarity ? RARITY_COLOR[slot.rarity] : '#fb923c';
            return (
              <button
                key={`${board?.boardId ?? 1}_${slot.index}`}
                type="button"
                disabled={slot.flipped || exhausted}
                className={`de-pcard ${slot.flipped ? 'is-open' : ''} ${slot.kind === 'grand' ? 'is-grand' : ''} ${slot.kind === 'double' ? 'is-double' : ''}`}
                style={{ '--pc': rc } as CSSProperties}
                onClick={() => handleFlip(slot.index)}
              >
                {!slot.flipped ? (
                  <div className="de-pcard-back">
                    <span>🏴‍☠️</span>
                    <b>#{slot.index + 1}</b>
                    <small>{freeLeft > 0 ? 'FREE' : payWith === 'tokens' ? `${ev.extraPlayCostTokens}🎫` : `${ev.extraPlayCostGems}💎`}</small>
                  </div>
                ) : (
                  <div className="de-pcard-front">
                    {slot.doubled && <em className="de-x2-chip">×2!</em>}
                    <span>{slot.emoji ?? '🎁'}</span>
                    <b>{slot.label}</b>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="de-side-panel">
        {lastCard && (
          <div className="de-win-card" style={{ '--wc': RARITY_COLOR[lastCard.rarity] } as CSSProperties}>
            {lastCard.reelId && REEL_BY_ID[lastCard.reelId] ? (
              <ReelVisual reelId={lastCard.reelId} size={46} />
            ) : (
              <span className="de-win-ico">{lastCard.emoji}</span>
            )}
            <div>
              <small>🏴‍☠️ VỪA LẬT ĐƯỢC</small>
              <b>{lastCard.label}</b>
              <p>{lastCard.detail}</p>
            </div>
          </div>
        )}

        <div className="de-rule-box">
          <h4>🧭 Chiến Thuật Hải Tặc Thứ 4</h4>
          <ul>
            <li>⚡ Lật trúng <b>Ấn Nhân Đôi ×2</b> → Lá bài kế tiếp bạn lật sẽ <b>nhân đôi toàn bộ Vàng, Kim Cương, Sò, Mảnh & Điểm Bản Đồ</b>!</li>
            <li>🏴‍☠️ Mở trúng <b>Rương Thuyền Trưởng</b> → Có cơ hội nổ <b>Máy Hoàng Kim 24K [SSR]</b>, <b>Máy Carbon [SR]</b>, <b>Mũ Hải Tặc [SSR]</b> & mở khóa Tráo Bàn Mới miễn phí!</li>
            <li>🪙 Đừng quên bán cá trong Kho Cá hôm nay để nhận <b>+18% Vàng cả ngày</b>!</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// ⚒️ MINIGAME NGÀY 4 (THỨ 5): LÒ RÈN LONG VIÊM — CANH NHỊP ĐẬP BÚA
// ============================================================================

function Day4ForgeHammerArena({
  ev,
  payWith,
  freeLeft,
  extraLeft,
}: {
  ev: DailyEventDef;
  payWith: 'tokens' | 'gems';
  freeLeft: number;
  extraLeft: number;
}) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [needle, setNeedle] = useState(50);
  const needleRef = useRef(50);
  const [flash, setFlash] = useState<{ quality: ForgeStrikeQuality; text: string; seq: number } | null>(null);

  const forge = g.dailyEvent?.forge ?? { tierIndex: 0, hp: 100, maxHp: 100, combo: 0, shatteredCount: 0 };
  const tierDef = DAY4_FORGE_TIERS[forge.tierIndex] ?? DAY4_FORGE_TIERS[0];
  const hpPct = Math.max(0, Math.min(100, Math.round((forge.hp / Math.max(1, forge.maxHp)) * 100)));
  const exhausted = freeLeft <= 0 && extraLeft <= 0;

  // Vòng lặp animation thanh nhiệt đập búa siêu mượt
  useEffect(() => {
    let rafId = 0;
    const speed = 1.45 + forge.tierIndex * 0.22; // Tầng càng cao tốc độ càng kịch tính
    const t0 = performance.now();
    const tick = (nowT: number) => {
      const phase = ((nowT - t0) / 1000) * speed;
      const val = 50 + Math.sin(phase * Math.PI) * 48;
      needleRef.current = val;
      setNeedle(val);
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [forge.tierIndex]);

  const handleStrike = () => {
    if (exhausted) return;
    const pos = needleRef.current;
    const quality: ForgeStrikeQuality =
      pos >= 42 && pos <= 58 ? 'perfect' : pos >= 28 && pos <= 72 ? 'good' : 'normal';
    const res = apply((st, t) => strikeDay4ForgeHammer(st, quality, payWith, t));
    if (!res) return;
    persistAll();
    if (res.shattered) sfx.bigCatch();
    else if (res.quality === 'perfect') sfx.levelUp();
    else sfx.coin();
    toast(res.msg, 'ok');
    setFlash({
      quality: res.quality,
      text: res.shattered ? `💥 VỠ ${res.shatteredTierName}!` : res.quality === 'perfect' ? `🔥 CHÍ MẠNG -${res.damage}!` : res.quality === 'good' ? `✨ CHUẨN -${res.damage}` : `🔨 -${res.damage}`,
      seq: Date.now(),
    });
  };

  return (
    <div className="de-forge-wrap">
      <div className="de-forge-tiers">
        {DAY4_FORGE_TIERS.map((t, i) => (
          <div key={t.tier} className={`de-ft-pill ${i === forge.tierIndex ? 'is-cur' : ''}`} style={{ '--fc': t.color } as CSSProperties}>
            <span>{t.emoji}</span>
            <div>
              <b>Tầng {i + 1}: {t.name}</b>
              <small>{t.rewardText}</small>
            </div>
          </div>
        ))}
      </div>

      <div className={`de-forge-anvil ${flash ? `is-${flash.quality}` : ''}`} style={{ '--fc': tierDef.color } as CSSProperties}>
        <div className="de-fa-top">
          <div className="de-fa-ingot">
            <span>{tierDef.emoji}</span>
            {flash && <em key={flash.seq} className="de-fa-pop">{flash.text}</em>}
          </div>
          <div className="de-fa-info">
            <div className="de-fa-badges">
              <span className="de-fa-tag">🔥 PHÔI ĐANG TÔI (Tầng {forge.tierIndex + 1}/4)</span>
              <span className="de-fa-combo">⚡ Combo ×{forge.combo}</span>
              <span className="de-fa-done">💥 Đã tôi vỡ: {forge.shatteredCount}</span>
            </div>
            <h3>{tierDef.name}</h3>
            <p>Quà khi đập vỡ: <b>{tierDef.rewardText}</b></p>
            <div className="de-hp-bar">
              <div style={{ width: `${hpPct}%`, background: `linear-gradient(90deg, #ef4444, ${tierDef.color})` }} />
              <span>Độ cứng phôi: {forge.hp}/{forge.maxHp}</span>
            </div>
          </div>
        </div>

        {/* Thanh Canh Nhịp Đập Búa */}
        <div className="de-timing-box">
          <div className="de-timing-labels">
            <span>Thường</span>
            <span className="is-good">Tốt ×1.5</span>
            <span className="is-perf">🔥 VÀNG KIM ×2.5 + COMBO</span>
            <span className="is-good">Tốt ×1.5</span>
            <span>Thường</span>
          </div>
          <div className="de-timing-track">
            <div className="de-tz-good" />
            <div className="de-tz-perf" />
            <div className="de-tz-needle" style={{ left: `${needle}%` }} />
          </div>
        </div>

        <button
          type="button"
          className="de-btn-primary is-lg is-full"
          disabled={exhausted}
          onClick={handleStrike}
        >
          {exhausted
            ? 'Đã hết lượt đập búa hôm nay — Hẹn 00:00 sang Thứ 6!'
            : freeLeft > 0
              ? `🔨 ĐẬP BÚA MIỄN PHÍ! (Còn ${freeLeft} lượt FREE)`
              : `🔨 ĐẬP BÚA NGAY! (${payWith === 'tokens' ? `🎫 ${ev.extraPlayCostTokens} Xu` : `💎 ${ev.extraPlayCostGems} KC`})`}
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 🏮 MINIGAME NGÀY 5 (THỨ 6): ĐÊM HỘI HÁI LỘC HOA ĐĂNG (20 GIÂY PHẢN XẠ)
// ============================================================================

interface FlyingLantern {
  id: number;
  x: number; // % 8..92
  y: number; // % 105 -> -12
  speed: number; // % / sec
  kind: 'red' | 'lotus' | 'gold' | 'phoenix' | 'storm';
  emoji: string;
  pts: number;
  size: number;
}

function Day5LanternCatchArena({
  ev,
  payWith,
  freeLeft,
  extraLeft,
}: {
  ev: DailyEventDef;
  payWith: 'tokens' | 'gems';
  freeLeft: number;
  extraLeft: number;
}) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [playing, setPlaying] = useState(false);
  const [timeLeft, setTimeLeft] = useState(20);
  const [runScore, setRunScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [lanterns, setLanterns] = useState<FlyingLantern[]>([]);
  const [pops, setPops] = useState<{ id: number; x: number; y: number; text: string; bad?: boolean }[]>([]);
  const [lastResult, setLastResult] = useState<{ rank: string; score: number; detail: string } | null>(null);

  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const nextIdRef = useRef(1);
  const exhausted = freeLeft <= 0 && extraLeft <= 0;

  const startRun = () => {
    if (playing) return;
    const res = apply((st, t) => startDay5LanternRun(st, payWith, t));
    if (!res) return;
    persistAll();
    sfx.open();
    scoreRef.current = 0;
    comboRef.current = 0;
    setRunScore(0);
    setCombo(0);
    setTimeLeft(20);
    setLanterns([]);
    setPops([]);
    setLastResult(null);
    setPlaying(true);
  };

  useEffect(() => {
    if (!playing) return;
    const startTs = performance.now();
    let lastTs = startTs;
    let spawnAcc = 0;
    let rafId = 0;
    let finished = false;

    const spawnOne = (): FlyingLantern => {
      const r = Math.random();
      const id = nextIdRef.current++;
      const x = 10 + Math.random() * 80;
      if (r < 0.07) return { id, x, y: 106, speed: 34 + Math.random() * 14, kind: 'phoenix', emoji: '🔥', pts: 65, size: 46 };
      if (r < 0.23) return { id, x, y: 106, speed: 29 + Math.random() * 12, kind: 'gold', emoji: '✨', pts: 38, size: 42 };
      if (r < 0.42) return { id, x, y: 106, speed: 26 + Math.random() * 12, kind: 'storm', emoji: '⛈️', pts: -15, size: 40 };
      if (r < 0.7) return { id, x, y: 106, speed: 24 + Math.random() * 10, kind: 'lotus', emoji: '🪷', pts: 22, size: 40 };
      return { id, x, y: 106, speed: 22 + Math.random() * 10, kind: 'red', emoji: '🏮', pts: 12, size: 38 };
    };

    const loop = (nowTs: number) => {
      const dt = Math.min(0.08, (nowTs - lastTs) / 1000);
      lastTs = nowTs;
      const elapsed = (nowTs - startTs) / 1000;
      const rem = Math.max(0, 20 - elapsed);
      setTimeLeft(Number(rem.toFixed(1)));

      spawnAcc += dt;
      let toAdd: FlyingLantern[] = [];
      while (spawnAcc >= 0.48) {
        spawnAcc -= 0.48;
        toAdd.push(spawnOne());
      }

      setLanterns((prev) => {
        const moved = prev
          .map((l) => ({ ...l, y: l.y - l.speed * dt }))
          .filter((l) => l.y > -14);
        return toAdd.length ? [...moved, ...toAdd] : moved;
      });

      if (rem <= 0 && !finished) {
        finished = true;
        setPlaying(false);
        setLanterns([]);
        const fin = apply((st, t) => finishDay5LanternRun(st, scoreRef.current, t));
        if (fin) {
          persistAll();
          if (fin.rank === 'SS' || fin.rank === 'S') sfx.bigCatch();
          else sfx.levelUp();
          toast(fin.msg, 'ok');
          setLastResult({ rank: fin.rank, score: fin.runScore, detail: fin.detail });
        }
        return;
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, apply, toast]);

  const catchLantern = (l: FlyingLantern) => {
    if (!playing) return;
    setLanterns((prev) => prev.filter((item) => item.id !== l.id));
    if (l.kind === 'storm') {
      sfx.click();
      comboRef.current = 0;
      scoreRef.current = Math.max(0, scoreRef.current - 15);
      setCombo(0);
      setRunScore(scoreRef.current);
      const pid = nextIdRef.current++;
      setPops((p) => [...p.slice(-5), { id: pid, x: l.x, y: l.y, text: '-15 ⛈️', bad: true }]);
      return;
    }
    sfx.coin();
    const nextCombo = comboRef.current + 1;
    comboRef.current = nextCombo;
    const mult = nextCombo >= 10 ? 1.8 : nextCombo >= 5 ? 1.4 : 1.0;
    const add = Math.round(l.pts * mult);
    scoreRef.current += add;
    setCombo(nextCombo);
    setRunScore(scoreRef.current);
    const pid = nextIdRef.current++;
    setPops((p) => [...p.slice(-5), { id: pid, x: l.x, y: l.y, text: `+${add}` }]);
  };

  return (
    <div className="de-lantern-wrap">
      <div className="de-lantern-hud">
        <span>⏱️ Thời gian: <b>{timeLeft.toFixed(1)}s</b></span>
        <span>🏮 Điểm phiên: <b style={{ color: '#fde047' }}>{runScore}</b></span>
        <span>🔥 Combo: <b style={{ color: '#fb7185' }}>×{combo}</b></span>
        <span>🏆 Kỷ lục hôm nay: <b>{g.dailyEvent?.lanternBest ?? 0}</b></span>
      </div>

      <div className={`de-sky-canvas ${playing ? 'is-live' : ''}`}>
        <div className="de-sky-stars" aria-hidden="true" />
        {playing ? (
          <>
            {lanterns.map((l) => (
              <button
                key={l.id}
                type="button"
                className={`de-fly-lantern is-${l.kind}`}
                style={{ left: `${l.x}%`, top: `${l.y}%`, width: l.size, height: l.size }}
                onPointerDown={(e) => {
                  e.preventDefault();
                  catchLantern(l);
                }}
              >
                <span>{l.emoji}</span>
              </button>
            ))}
            {pops.map((p) => (
              <span key={p.id} className={`de-sky-pop ${p.bad ? 'is-bad' : ''}`} style={{ left: `${p.x}%`, top: `${p.y}%` }}>
                {p.text}
              </span>
            ))}
          </>
        ) : (
          <div className="de-sky-idle">
            {lastResult ? (
              <div className="de-sky-res">
                <span className="de-rank-badge">HẠNG {lastResult.rank}</span>
                <h4>+{lastResult.score} 🏮 Lộc Hoa Đăng!</h4>
                <p>{lastResult.detail}</p>
              </div>
            ) : (
              <div className="de-sky-intro">
                <span className="de-si-ico">🏮✨🪷</span>
                <h4>Đêm Hội Hái Lộc Hoa Đăng (20 Giây)</h4>
                <p>Chạm nhanh vào 🏮 (+12) · 🪷 (+22) · ✨ (+38) · 🔥 (+65) và tránh ⛈️ (-15)!</p>
              </div>
            )}
            <button
              type="button"
              className="de-btn-primary"
              disabled={exhausted}
              onClick={startRun}
            >
              {exhausted
                ? 'Đã hết lượt Hái Lộc hôm nay — Hẹn 00:00 sang Thứ 7!'
                : freeLeft > 0
                  ? `🏮 BẮT ĐẦU HÁI LỘC MIỄN PHÍ (Còn ${freeLeft} lượt)`
                  : `🏮 CHƠI TIẾP 20 GIÂY (${payWith === 'tokens' ? `🎫 ${ev.extraPlayCostTokens} Xu` : `💎 ${ev.extraPlayCostGems} KC`})`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 🎲 MINIGAME NGÀY 6 (THỨ 7): HẢI TRÌNH XÚC XẮC 12 Ô
// ============================================================================

const DICE_FACES = ['🎲', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

function Day6OceanDiceArena({
  ev,
  payWith,
  freeLeft,
  extraLeft,
}: {
  ev: DailyEventDef;
  payWith: 'tokens' | 'gems';
  freeLeft: number;
  extraLeft: number;
}) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const diceSt = g.dailyEvent?.dice ?? { pos: 0, laps: 0, lastRoll: 0 };
  const [rolling, setRolling] = useState(false);
  const [dispRoll, setDispRoll] = useState(diceSt.lastRoll || 6);
  const [lastMsg, setLastMsg] = useState<string | null>(null);
  const exhausted = freeLeft <= 0 && extraLeft <= 0;

  const handleRoll = () => {
    if (rolling || exhausted) return;
    setRolling(true);
    sfx.open();
    let ticks = 0;
    const iv = window.setInterval(() => {
      ticks++;
      setDispRoll(1 + Math.floor(Math.random() * 6));
      if (ticks >= 7) {
        window.clearInterval(iv);
        const res = apply((st, t) => rollDay6OceanDice(st, payWith, t));
        setRolling(false);
        if (!res) return;
        setDispRoll(res.roll);
        setLastMsg(res.msg);
        persistAll();
        if (res.lapCompleted || res.petId) sfx.bigCatch();
        else sfx.coin();
        toast(res.msg, 'ok');
      }
    }, 80);
  };

  return (
    <div className="de-dice-wrap">
      <div className="de-dice-board">
        {DAY6_OCEAN_DICE_TILES.map((tile) => {
          const isHere = diceSt.pos === tile.index;
          return (
            <div
              key={tile.index}
              className={`de-dtile ${isHere ? 'is-here' : ''} is-${tile.kind}`}
              style={{ '--tc': tile.accent } as CSSProperties}
            >
              <span className="de-dt-num">{tile.index + 1}</span>
              <span className="de-dt-ico">{tile.emoji}</span>
              <b>{tile.shortName}</b>
              {isHere && <em className="de-ship-pin" title="Vị trí tàu của bạn">⛵</em>}
            </div>
          );
        })}
      </div>

      <div className="de-dice-ctrl">
        <div className="de-dice-face-box">
          <span className={`de-die-glyph ${rolling ? 'is-roll' : ''}`}>{DICE_FACES[dispRoll] ?? '🎲'}</span>
          <div>
            <b>Vị trí hiện tại: Ô {diceSt.pos + 1}/12 · {DAY6_OCEAN_DICE_TILES[diceSt.pos]?.name}</b>
            <small>🏆 Đã hoàn thành <b>{diceSt.laps} vòng</b> hải trình (mỗi vòng tặng +15💎 + 2🔮 Cổ Vật + 15🎫!)</small>
          </div>
        </div>

        {lastMsg && <div className="de-inline-note is-ok">{lastMsg}</div>}

        <button
          type="button"
          className="de-btn-primary is-full"
          disabled={rolling || exhausted}
          onClick={handleRoll}
        >
          {rolling
            ? '🎲 Đang lắc Xúc Xắc Hải Trình…'
            : exhausted
              ? 'Đã hết lượt xúc xắc hôm nay — Hẹn 00:00 sang Chủ Nhật!'
              : freeLeft > 0
                ? `🎲 LẮC XÚC XẮC MIỄN PHÍ! (Còn ${freeLeft} lượt FREE)`
                : `🎲 LẮC XÚC XẮC (${payWith === 'tokens' ? `🎫 ${ev.extraPlayCostTokens} Xu` : `💎 ${ev.extraPlayCostGems} KC`})`}
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// 👑 MINIGAME NGÀY 7 (CHỦ NHẬT): HẦM KHO BÁU HOÀNG GIA (PICK-1-OF-3 + SIÊU LỘC)
// ============================================================================

const CHEST_THEMES = [
  { name: 'Rương Đồng Vàng', emoji: '🪙', color: '#f59e0b' },
  { name: 'Rương Ngọc Bích', emoji: '💚', color: '#10b981' },
  { name: 'Rương Tinh Tú', emoji: '🌌', color: '#c084fc' },
];

function Day7RoyalVaultArena({
  ev,
  payWith,
  freeLeft,
  extraLeft,
}: {
  ev: DailyEventDef;
  payWith: 'tokens' | 'gems';
  freeLeft: number;
  extraLeft: number;
}) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const vault = g.dailyEvent?.royalVault ?? { round: 1, fever: 0 };
  const [reveal, setReveal] = useState(vault.lastReveal ?? null);
  const [readyNext, setReadyNext] = useState(!vault.lastReveal);
  const exhausted = freeLeft <= 0 && extraLeft <= 0;

  const handleOpenChest = (idx: number) => {
    if (exhausted || !readyNext) return;
    const res = apply((st, t) => openDay7RoyalVault(st, idx, payWith, t));
    if (!res) return;
    persistAll();
    if (res.tier === 'royal') sfx.bigCatch();
    else if (res.tier === 'great') sfx.levelUp();
    else sfx.coin();
    toast(res.msg, 'ok');
    setReveal({ pickedIndex: res.pickedIndex, wasFever: false, chests: res.chests });
    setReadyNext(false);
  };

  return (
    <div className="de-vault-wrap">
      <div className="de-vault-3">
        {[0, 1, 2].map((idx) => {
          const theme = CHEST_THEMES[idx];
          const rev = !readyNext && reveal ? reveal.chests[idx] : null;
          const isPicked = !readyNext && reveal?.pickedIndex === idx;
          return (
            <button
              key={idx}
              type="button"
              disabled={exhausted || !readyNext}
              className={`de-vchest ${rev ? 'is-open' : ''} ${isPicked ? 'is-picked' : ''} ${rev?.tier === 'royal' ? 'is-royal' : ''}`}
              style={{ '--vc': theme.color } as CSSProperties}
              onClick={() => handleOpenChest(idx)}
            >
              {!rev ? (
                <>
                  <span className="de-vc-tag">{theme.name}</span>
                  <span className="de-vc-ico">🎁</span>
                  <b>Bấm Chọn Mở Rương</b>
                  <small>{freeLeft > 0 ? '✨ Miễn phí' : payWith === 'tokens' ? `🎫 ${ev.extraPlayCostTokens} Xu` : `💎 ${ev.extraPlayCostGems} KC`}</small>
                </>
              ) : (
                <>
                  <span className="de-vc-tag">
                    {isPicked ? '✔ BẠN ĐÃ CHỌN' : '👁️ RƯƠNG CÒN LẠI'}
                  </span>
                  <span className="de-vc-ico">{rev.emoji}</span>
                  <b>{rev.label}</b>
                  <small>{rev.detail}</small>
                </>
              )}
            </button>
          );
        })}
      </div>

      {!readyNext && (
        <div className="de-vault-next">
          <button
            type="button"
            className="de-btn-primary"
            disabled={exhausted}
            onClick={() => {
              sfx.click();
              setReadyNext(true);
            }}
          >
            {exhausted ? 'Đã hết lượt hôm nay — Hẹn 00:00 sang Thứ 2!' : '🔄 Xếp 3 Rương Hoàng Gia Mới!'}
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 🌟 VIEW CHÍNH KIỂU LIÊN QUÂN MOBILE — CHỈ HIỂN THỊ SỰ KIỆN HÔM NAY (24H)
// Bố cục 3 tầng cực rõ: Banner Key-Art + Quà Trọng Tâm → Thanh Mốc Quà Ngang → 3 Tab Gọn
// ============================================================================

type DailySubTab = 'play' | 'missions' | 'shop';

export function DailyEventStageView({
  initialViewDayIndex,
  onOpenCalendar,
}: {
  initialViewDayIndex?: number;
  onOpenCalendar?: () => void;
} = {}) {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [liveNow, setLiveNow] = useState(() => Date.now());
  const [payWith, setPayWith] = useState<'tokens' | 'gems'>('tokens');
  const [subTab, setSubTab] = useState<DailySubTab>('play');
  const [showRule, setShowRule] = useState(false);
  const [previewDayIdx, setPreviewDayIdx] = useState<number | undefined>(initialViewDayIndex);

  useEffect(() => {
    setPreviewDayIdx(initialViewDayIndex);
  }, [initialViewDayIndex]);

  useEffect(() => {
    const id = window.setInterval(() => setLiveNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const curNow = Math.max(now, liveNow);
  const realTodayEv = getTodayDailyEvent(curNow);
  const todayEv =
    previewDayIdx !== undefined && DAILY_EVENTS_7[previewDayIdx]
      ? DAILY_EVENTS_7[previewDayIdx]
      : realTodayEv;
  const isTodayActive = todayEv.dayIndex === realTodayEv.dayIndex;
  const remMs = isTodayActive
    ? getDailyEventRemainingMs(curNow)
    : getMsUntilDailyEvent(todayEv.dayIndex, curNow);
  const heroArt = getDailyEventBannerArt(todayEv.id);

  // Tự đồng bộ trạng thái sự kiện hôm nay (tự động đổi sự kiện ngay khi qua 00:00!)
  const expectedDayKey = useMemo(() => {
    const d = new Date(curNow);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, [curNow]);

  useEffect(() => {
    if (!g.dailyEvent || g.dailyEvent.dayKey !== expectedDayKey || g.dailyEvent.eventId !== realTodayEv.id) {
      apply((st) => {
        ensureDailyEventState(st, curNow);
      });
    }
  }, [g.dailyEvent?.dayKey, g.dailyEvent?.eventId, expectedDayKey, realTodayEv.id, curNow, apply]);

  const st =
    isTodayActive && g.dailyEvent && g.dailyEvent.dayKey === expectedDayKey && g.dailyEvent.eventId === realTodayEv.id
      ? g.dailyEvent
      : {
          dayKey: expectedDayKey,
          eventId: todayEv.id,
          score: 0,
          freePlaysLeft: isTodayActive ? todayEv.starterFreePlays : 0,
          playsUsed: 0,
          extraPlaysUsed: 0,
          missionProgress: {} as Record<string, number>,
          claimedMissions: [] as string[],
          claimedMilestones: [] as number[],
          flashBought: {} as Record<string, number>,
          recentLogs: [] as { emoji: string; label: string; detail: string; at: number }[],
        };

  const tokens = g.eventPass?.tokens ?? 0;
  const extraLeft = Math.max(0, todayEv.maxExtraPlaysPerDay - st.extraPlaysUsed);
  const maxScore = todayEv.milestones[todayEv.milestones.length - 1]?.scoreReq ?? 400;
  const scorePct = Math.min(100, Math.round((st.score / Math.max(1, maxScore)) * 100));

  const readyMilestoneCount = useMemo(
    () =>
      todayEv.milestones.filter(
        (ms) => st.score >= ms.scoreReq && !st.claimedMilestones.includes(ms.index),
      ).length,
    [todayEv.milestones, st.score, st.claimedMilestones],
  );

  const readyMissionCount = useMemo(
    () =>
      todayEv.missions.filter((m) => {
        const prog = st.missionProgress[m.id] ?? 0;
        return prog >= m.target && !st.claimedMissions.includes(m.id);
      }).length,
    [todayEv.missions, st.missionProgress, st.claimedMissions],
  );

  const affordableShopCount = useMemo(
    () =>
      todayEv.flashShop.filter((o) => {
        const bought = st.flashBought[o.id] ?? 0;
        return bought < o.maxBuys && tokens >= o.costTokens;
      }).length,
    [todayEv.flashShop, st.flashBought, tokens],
  );

  const handleClaimMission = (missionId: string) => {
    const res = apply((state, t) => claimDailyEventMission(state, missionId, t));
    if (!res) return;
    if (res.ok) {
      sfx.levelUp();
      persistAll();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  const handleClaimMilestone = (idx: number) => {
    const res = apply((state, t) => claimDailyEventMilestone(state, idx, t));
    if (!res) return;
    if (res.ok) {
      sfx.bigCatch();
      persistAll();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  const handleBuyFlash = (offerId: string) => {
    const res = apply((state, t) => buyDailyEventFlashOffer(state, offerId, t));
    if (!res) return;
    if (res.ok) {
      sfx.buy();
      persistAll();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  return (
    <div className="de-root" style={{ '--ac': todayEv.accent, '--ac2': todayEv.accentSecondary } as CSSProperties}>
      <style>{DAILY_EVENTS_CSS}</style>

      {/* ================================================================= */}
      {/* TẦNG 1: BANNER KEY-ART SỰ KIỆN HÔM NAY + KỆ QUÀ TRỌNG TÂM        */}
      {/* ================================================================= */}
      <section className="de-aov-hero" style={{ background: todayEv.bannerGradient }}>
        <div
          className="de-aov-hero-bg"
          style={{ backgroundImage: `url('${heroArt}')` }}
          aria-hidden="true"
        />
        <div className="de-aov-hero-scrim" aria-hidden="true" />
        <div className="de-aov-sweep" aria-hidden="true" />
        <div className="de-aov-motes" aria-hidden="true">
          {AOV_MOTES.map((m, i) => (
            <span
              key={i}
              style={{
                left: m.left,
                width: m.size,
                height: m.size,
                animationDelay: m.delay,
                animationDuration: m.dur,
              }}
            />
          ))}
        </div>

        <div className="de-aov-hero-inner">
          <div className="de-aov-hero-left">
            <div className="de-pill-row">
              <span className={`de-status-pill ${isTodayActive ? 'is-live' : 'is-preview'}`}>
                <i className="de-dot" />
                {isTodayActive
                  ? `HÔM NAY · ${todayEv.weekdayLabel.toUpperCase()}`
                  : `XEM TRƯỚC · ${todayEv.weekdayLabel.toUpperCase()}`}
              </span>
              <span className="de-clock-pill" title="Sự kiện tự động đổi mới vào 00:00 mỗi ngày">
                ⏱ {isTodayActive ? 'Còn' : 'Mở sau'} {formatDailyEventClock(remMs)}
              </span>
              {!isTodayActive && (
                <button
                  type="button"
                  className="de-cal-pill-btn is-today"
                  onClick={() => {
                    sfx.click();
                    setPreviewDayIdx(undefined);
                  }}
                >
                  🔥 Về Hôm Nay
                </button>
              )}
              {onOpenCalendar && (
                <button
                  type="button"
                  className="de-cal-pill-btn"
                  onClick={() => {
                    sfx.click();
                    onOpenCalendar();
                  }}
                >
                  📅 Lịch 7 Ngày →
                </button>
              )}
            </div>

            <h2 className="de-aov-title">
              <span>{todayEv.emoji}</span>
              <span>{todayEv.title}</span>
            </h2>
            <p className="de-aov-sub">{todayEv.subtitle}</p>

            <div className="de-aov-buff" title={todayEv.buff.summary}>
              <span className="de-aov-buff-lbl">✨ BUFF 24H</span>
              <b>{todayEv.buff.badge}</b>
            </div>
          </div>

          <div className="de-aov-prizes" aria-label="Quà đặc biệt hôm nay">
            <div className="de-aov-prizes-hd">🌟 QUÀ ĐẶC BIỆT HÔM NAY</div>
            <div className="de-showcase-grid">
              {todayEv.showcase.map((item) => (
                <div
                  key={item.id}
                  className="de-sc-card"
                  style={{ '--rc': RARITY_COLOR[item.rarity] } as CSSProperties}
                  title={`${item.name} [${item.rarity}] — ${item.tag}`}
                >
                  <span className="de-sc-rar">{item.rarity}</span>
                  <DailyProductThumb
                    kind={item.kind}
                    refId={item.refId}
                    rarity={item.rarity}
                    emoji={item.emoji}
                    size={34}
                  />
                  <b>{item.shortLabel}</b>
                  <small>{item.tag}</small>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* TẦNG 2: THANH TIẾN ĐỘ 4 MỐC QUÀ NGANG KIỂU LIÊN QUÂN MOBILE      */}
      {/* ================================================================= */}
      <section className="de-aov-track-box" aria-label="4 Mốc quà tích lũy hôm nay">
        <div className="de-aov-track-hd">
          <div className="de-aov-track-title">
            <b>🏆 Mốc Quà Chắc Chắn</b>
            {readyMilestoneCount > 0 && (
              <span className="de-aov-claim-tag">✨ {readyMilestoneCount} quà chờ nhận!</span>
            )}
          </div>
          <div className="de-aov-score-pill">
            <span>{todayEv.scoreEmoji}</span>
            <b>{fmt(st.score)}</b>
            <small>/ {fmt(maxScore)} {todayEv.scoreUnit}</small>
          </div>
        </div>

        <div className="de-aov-rail-wrap">
          <div className="de-aov-rail">
            <div className="de-aov-rail-fill" style={{ width: `${scorePct}%` }} />
          </div>

          <div className="de-aov-nodes">
            {todayEv.milestones.map((ms) => {
              const unlocked = st.score >= ms.scoreReq;
              const claimed = st.claimedMilestones.includes(ms.index);
              const rc = RARITY_COLOR[ms.rarity];
              return (
                <button
                  key={ms.index}
                  type="button"
                  disabled={!unlocked || claimed}
                  className={`de-aov-node ${claimed ? 'is-claimed' : unlocked ? 'is-ready' : ''}`}
                  style={{ '--rc': rc } as CSSProperties}
                  title={`${ms.name} [${ms.rarity}]: ${ms.rewardText}`}
                  onClick={() => handleClaimMilestone(ms.index)}
                >
                  <span className="de-an-pip">
                    {claimed ? '✓' : unlocked ? '★' : ms.index + 1}
                  </span>
                  <div className="de-an-body">
                    <div className="de-an-vis">
                      <DailyProductThumb
                        kind={ms.visualKind}
                        refId={ms.visualRefId}
                        rarity={ms.rarity}
                        emoji={ms.emoji}
                        size={32}
                      />
                    </div>
                    <div className="de-an-copy">
                      <span className="de-an-req">
                        {fmt(ms.scoreReq)} {todayEv.scoreEmoji}
                      </span>
                      <b>{ms.name}</b>
                      <small>{ms.rewardText}</small>
                    </div>
                  </div>
                  <span className={`de-an-cta ${claimed ? 'done' : unlocked ? 'go' : ''}`}>
                    {claimed ? '✔ Đã Nhận' : unlocked ? '🎁 NHẬN NGAY' : `Mốc ${ms.index + 1}`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* TẦNG 3: 3 TAB HÀNH ĐỘNG GỌN GÀNG (CHƠI NGAY | NHIỆM VỤ | ĐỔI QUÀ)*/}
      {/* ================================================================= */}
      <div className="de-aov-deck">
        <div className="de-aov-subtabs" role="tablist" aria-label="Chức năng sự kiện hôm nay">
          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'play'}
            className={`de-aov-stab ${subTab === 'play' ? 'is-active' : ''}`}
            onClick={() => {
              sfx.click();
              setSubTab('play');
            }}
          >
            <span className="de-st-ico">🎮</span>
            <span className="de-st-lbl">Chơi Ngay</span>
            {st.freePlaysLeft > 0 && <em className="de-st-badge is-free">FREE ×{st.freePlaysLeft}</em>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'missions'}
            className={`de-aov-stab ${subTab === 'missions' ? 'is-active' : ''}`}
            onClick={() => {
              sfx.click();
              setSubTab('missions');
            }}
          >
            <span className="de-st-ico">📋</span>
            <span className="de-st-lbl">Nhiệm Vụ (+Lượt)</span>
            {readyMissionCount > 0 ? (
              <em className="de-st-badge is-alert">{readyMissionCount}</em>
            ) : (
              <em className="de-st-badge is-dim">{st.claimedMissions.length}/3</em>
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={subTab === 'shop'}
            className={`de-aov-stab ${subTab === 'shop' ? 'is-active' : ''}`}
            onClick={() => {
              sfx.click();
              setSubTab('shop');
            }}
          >
            <span className="de-st-ico">🛍️</span>
            <span className="de-st-lbl">Đổi Quà Hôm Nay</span>
            <em className={`de-st-badge ${affordableShopCount > 0 ? 'is-gold' : 'is-dim'}`}>
              🎫 {fmt(tokens)}
            </em>
          </button>
        </div>

        {/* ---- TAB CON 1: SÂN CHƠI TƯƠNG TÁC ---- */}
        {subTab === 'play' && (
          <section className="de-stage-box">
            <div className="de-aov-ctrl-bar">
              <div className="de-aov-ctrl-left">
                <span className="de-sh-eyebrow">{todayEv.mechanicLabel}</span>
                <button
                  type="button"
                  className={`de-rule-toggle ${showRule ? 'is-open' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setShowRule((v) => !v);
                  }}
                >
                  {showRule ? '✕ Ẩn luật' : '❓ Luật chơi'}
                </button>
              </div>

              <div className="de-aov-ctrl-right">
                <span className={`de-qchip ${st.freePlaysLeft > 0 ? 'is-free' : ''}`}>
                  🎟️ Free: <b>{st.freePlaysLeft}</b>
                </span>
                <span className="de-qchip">
                  ➕ Thêm: <b>{extraLeft}</b>
                </span>
                <div className="de-pay-switch" title="Loại tiền dùng khi hết lượt miễn phí">
                  <button
                    type="button"
                    className={payWith === 'tokens' ? 'on' : ''}
                    onClick={() => {
                      sfx.click();
                      setPayWith('tokens');
                    }}
                  >
                    🎫 {fmt(tokens)}
                  </button>
                  <button
                    type="button"
                    className={payWith === 'gems' ? 'on' : ''}
                    onClick={() => {
                      sfx.click();
                      setPayWith('gems');
                    }}
                  >
                    💎 {fmt(g.gems)}
                  </button>
                </div>
                {st.freePlaysLeft === 0 && readyMissionCount > 0 ? (
                  <button
                    type="button"
                    className="de-btn-emerald is-sm"
                    onClick={() => {
                      sfx.click();
                      setSubTab('missions');
                    }}
                  >
                    🎁 Nhận +Lượt ({readyMissionCount})
                  </button>
                ) : st.freePlaysLeft === 0 && st.claimedMissions.length < todayEv.missions.length ? (
                  <button
                    type="button"
                    className="de-btn-ghost is-sm"
                    onClick={() => {
                      sfx.click();
                      setSubTab('missions');
                    }}
                  >
                    📋 Kiếm thêm lượt FREE
                  </button>
                ) : null}
              </div>
            </div>

            {showRule && (
              <div className="de-rule-drawer">
                <span>💡</span>
                <p>{todayEv.mechanicHowTo}</p>
              </div>
            )}

            {!isTodayActive ? (
              <div className="de-preview-lock">
                <div className="de-pl-ico" aria-hidden="true">{todayEv.emoji}</div>
                <div className="de-pl-copy">
                  <b>Sự kiện {todayEv.weekdayLabel} sẽ tự động mở khóa vào 00:00!</b>
                  <p>{todayEv.mechanicHowTo}</p>
                </div>
                <button
                  type="button"
                  className="de-btn-emerald is-sm"
                  onClick={() => {
                    sfx.click();
                    setPreviewDayIdx(undefined);
                  }}
                >
                  🔥 Chơi Sự Kiện Hôm Nay ({realTodayEv.weekdayLabel})
                </button>
              </div>
            ) : (
              <>
                {todayEv.mechanic === 'fortune_wheel' && (
                  <Day1WheelArena ev={todayEv} payWith={payWith} freeLeft={st.freePlaysLeft} extraLeft={extraLeft} />
                )}
                {todayEv.mechanic === 'pearl_dive' && (
                  <Day2PearlDiveArena ev={todayEv} payWith={payWith} freeLeft={st.freePlaysLeft} extraLeft={extraLeft} />
                )}
                {todayEv.mechanic === 'pirate_flip' && (
                  <Day3PirateFlipArena ev={todayEv} payWith={payWith} freeLeft={st.freePlaysLeft} extraLeft={extraLeft} />
                )}
                {todayEv.mechanic === 'forge_hammer' && (
                  <Day4ForgeHammerArena ev={todayEv} payWith={payWith} freeLeft={st.freePlaysLeft} extraLeft={extraLeft} />
                )}
                {todayEv.mechanic === 'lantern_catch' && (
                  <Day5LanternCatchArena ev={todayEv} payWith={payWith} freeLeft={st.freePlaysLeft} extraLeft={extraLeft} />
                )}
                {todayEv.mechanic === 'ocean_dice' && (
                  <Day6OceanDiceArena ev={todayEv} payWith={payWith} freeLeft={st.freePlaysLeft} extraLeft={extraLeft} />
                )}
                {todayEv.mechanic === 'royal_vault' && (
                  <Day7RoyalVaultArena ev={todayEv} payWith={payWith} freeLeft={st.freePlaysLeft} extraLeft={extraLeft} />
                )}
              </>
            )}
          </section>
        )}

        {/* ---- TAB CON 2: DANH SÁCH NHIỆM VỤ HÀNG NGANG KIỂU LIÊN QUÂN ---- */}
        {subTab === 'missions' && (
          <section className="de-stage-box">
            <div className="de-sec-head">
              <h3>📋 Nhiệm Vụ Kiếm Lượt Chơi ({todayEv.weekdayLabel})</h3>
              <span>Chơi câu cá bình thường tự cộng tiến độ · Reset lúc 00:00</span>
            </div>

            <div className="de-aov-qlist">
              {todayEv.missions.map((m) => {
                const prog = Math.min(m.target, st.missionProgress[m.id] ?? 0);
                const done = prog >= m.target;
                const claimed = st.claimedMissions.includes(m.id);
                const pct = Math.min(100, Math.round((prog / Math.max(1, m.target)) * 100));
                return (
                  <div
                    key={m.id}
                    className={`de-qrow ${claimed ? 'is-claimed' : done ? 'is-ready' : ''}`}
                  >
                    <div className="de-qr-ico" aria-hidden="true">{m.icon}</div>

                    <div className="de-qr-main">
                      <div className="de-qr-head">
                        <b>{m.title}</b>
                        <span className="de-qr-num">{fmt(prog)}/{fmt(m.target)}</span>
                      </div>
                      <small className="de-qr-hint">{m.hint}</small>
                      <div className="de-mis-track">
                        <div style={{ width: `${pct}%` }} />
                      </div>
                    </div>

                    <div className="de-qr-side">
                      <div className="de-qr-rewards">
                        <span>🎟️ +{m.freePlays} Lượt</span>
                        <span>{todayEv.scoreEmoji} +{m.scoreBonus}</span>
                      </div>
                      <button
                        type="button"
                        className={`de-qr-btn ${claimed ? 'done' : done ? 'go' : ''}`}
                        disabled={!done || claimed}
                        onClick={() => handleClaimMission(m.id)}
                      >
                        {claimed ? '✔ Đã Nhận' : done ? '🎁 Nhận Ngay' : `${pct}%`}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ---- TAB CON 3: QUẦY ĐỔI QUÀ ĐỘC QUYỀN HÔM NAY ---- */}
        {subTab === 'shop' && (
          <section className="de-stage-box">
            <div className="de-sec-head">
              <h3>🛍️ Quầy Đổi Quà Độc Quyền {todayEv.weekdayLabel}</h3>
              <span>
                Đang có: <b style={{ color: '#fde047' }}>{fmt(tokens)} 🎫 Xu Sự Kiện</b> · Hết hạn lúc 00:00
              </span>
            </div>

            <div className="de-flash-grid">
              {todayEv.flashShop.map((offer) => {
                const bought = st.flashBought[offer.id] ?? 0;
                const left = Math.max(0, offer.maxBuys - bought);
                const soldOut = left <= 0;
                const canBuy = !soldOut && tokens >= offer.costTokens;
                const rc = RARITY_COLOR[offer.rarity];
                return (
                  <div
                    key={offer.id}
                    className={`de-flash-card ${soldOut ? 'is-sold' : canBuy ? 'is-canbuy' : ''}`}
                    style={{ '--rc': rc } as CSSProperties}
                  >
                    <div className="de-fc-top">
                      <span className="de-fc-rar">{offer.rarity}</span>
                      <span>Còn {left}/{offer.maxBuys}</span>
                    </div>
                    <DailyProductThumb
                      kind={offer.visualKind}
                      refId={offer.visualRefId}
                      rarity={offer.rarity}
                      emoji={offer.emoji}
                      size={40}
                    />
                    <b>{offer.name}</b>
                    <small>{offer.shortDesc}</small>
                    <button
                      type="button"
                      className={`de-fc-btn ${isTodayActive && canBuy ? 'is-buy' : ''}`}
                      disabled={!isTodayActive || !canBuy}
                      onClick={() => handleBuyFlash(offer.id)}
                    >
                      {!isTodayActive
                        ? `Mở ${todayEv.weekdayLabel}`
                        : soldOut
                          ? '✔ Hết Lượt'
                          : `🎫 Đổi (${offer.costTokens} Xu)`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 📅 LỊCH 7 NGÀY — 7 LỄ HỘI ĐỘC BẢN LUÂN PHIÊN TỰ ĐỘNG MỖI 00:00
// ============================================================================

export function DailyEventsCalendarView({
  onSelectDay,
}: {
  onSelectDay?: (dayIdx: number) => void;
} = {}) {
  const now = useGame((s) => s.now);
  const [liveNow, setLiveNow] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setLiveNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const curNow = Math.max(now, liveNow);
  const todayIdx = getDailyEventIndex(curNow);
  const todayEv = DAILY_EVENTS_7[todayIdx] ?? DAILY_EVENTS_7[0];
  const todayRemMs = getDailyEventRemainingMs(curNow);

  return (
    <div className="de-root de-cal-root">
      <style>{DAILY_EVENTS_CSS}</style>

      <section className="de-cal-header">
        <div className="de-cal-hd-copy">
          <span className="de-status-pill is-live">
            <i className="de-dot" />
            CHU KỲ 7 NGÀY · TỰ ĐỔI LÚC 00:00
          </span>
          <h2>📅 Lịch 7 Lễ Hội Độc Bản Trong Tuần</h2>
          <p>
            Hôm nay đang mở <b>{todayEv.emoji} {todayEv.title}</b> ({todayEv.weekdayLabel}) — còn{' '}
            <b>{formatDailyEventClock(todayRemMs)}</b> trước khi chuyển sang ngày tiếp theo!
          </p>
        </div>
        {onSelectDay && (
          <button
            type="button"
            className="de-btn-emerald is-sm"
            onClick={() => {
              sfx.click();
              onSelectDay(todayIdx);
            }}
          >
            🔥 Vào Sự Kiện Hôm Nay →
          </button>
        )}
      </section>

      <div className="de-cal-grid">
        {DAILY_EVENTS_7.map((ev) => {
          const isToday = ev.dayIndex === todayIdx;
          const waitMs = isToday ? todayRemMs : getMsUntilDailyEvent(ev.dayIndex, curNow);
          const art = getDailyEventBannerArt(ev.id);
          return (
            <button
              key={ev.id}
              type="button"
              className={`de-cal-card ${isToday ? 'is-today' : ''}`}
              style={{ '--ac': ev.accent, '--ac2': ev.accentSecondary } as CSSProperties}
              onClick={() => {
                sfx.click();
                onSelectDay?.(ev.dayIndex);
              }}
            >
              <div
                className="de-cal-bg"
                style={{ backgroundImage: `url('${art}')` }}
                aria-hidden="true"
              />
              <div className="de-cal-scrim" aria-hidden="true" />

              <div className="de-cal-inner">
                <div className="de-cal-top">
                  <span className={`de-cal-day ${isToday ? 'is-today' : ''}`}>
                    {isToday ? `🔥 HÔM NAY · ${ev.weekdayLabel.toUpperCase()}` : `${ev.weekdayLabel} · Ngày ${ev.dayNumber}`}
                  </span>
                  <span className="de-cal-clock">
                    {isToday ? `⏱ Còn ${formatDailyEventClock(waitMs)}` : `⏳ Sau ${formatDailyEventClock(waitMs)}`}
                  </span>
                </div>

                <div className="de-cal-title-row">
                  <span className="de-cal-ico">{ev.emoji}</span>
                  <div>
                    <b>{ev.title}</b>
                    <small>{ev.mechanicLabel} · {ev.productFocusLabel}</small>
                  </div>
                </div>

                <div className="de-cal-buff">
                  <span>✨</span>
                  <span>{ev.buff.badge}</span>
                </div>

                <div className="de-cal-prizes">
                  {ev.showcase.slice(0, 3).map((item) => (
                    <div
                      key={item.id}
                      className="de-cal-chip"
                      style={{ '--rc': RARITY_COLOR[item.rarity] } as CSSProperties}
                      title={`${item.name} [${item.rarity}]`}
                    >
                      <DailyProductThumb
                        kind={item.kind}
                        refId={item.refId}
                        rarity={item.rarity}
                        emoji={item.emoji}
                        size={26}
                      />
                      <span>{item.shortLabel}</span>
                    </div>
                  ))}
                </div>

                <div className="de-cal-foot">
                  <span>🎟️ Làm nhiệm vụ kiếm lượt · 4 mốc quà</span>
                  <strong>{isToday ? 'Chơi Ngay →' : 'Xem Trước →'}</strong>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ============================================================================
// 🎨 AAA STYLES — TWILIGHT OCEAN GLASS + DYNAMIC DAILY ACCENT
// ============================================================================

const DAILY_EVENTS_CSS = `
.de-root {
  display: flex;
  flex-direction: column;
  gap: 13px;
  min-width: 0;
  color: #e2e8f0;
}
.de-root * { box-sizing: border-box; }

.de-vis-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 36px;
}
.de-vis-emoji {
  display: grid;
  place-items: center;
  min-height: 36px;
  line-height: 1;
  filter: drop-shadow(0 3px 10px rgba(0, 0, 0, 0.45));
}

/* ---- KEYFRAMES ---- */
@keyframes deKenBurns {
  0% { transform: scale(1) translate3d(0, 0, 0); }
  100% { transform: scale(1.07) translate3d(-1.2%, -0.8%, 0); }
}
@keyframes deSweep {
  0%, 74% { transform: translateX(-140%) skewX(-22deg); opacity: 0; }
  84% { opacity: 0.45; }
  100% { transform: translateX(260%) skewX(-22deg); opacity: 0; }
}
@keyframes deMoteFloat {
  0% { transform: translate3d(0, 12px, 0) scale(0.6); opacity: 0; }
  22% { opacity: 0.85; }
  80% { opacity: 0.55; }
  100% { transform: translate3d(8px, -100px, 0) scale(1.1); opacity: 0; }
}
@keyframes deReadyPulse {
  0%, 100% { box-shadow: 0 0 0 1px rgba(250, 204, 21, 0.72), 0 6px 18px rgba(250, 204, 21, 0.24); }
  50% { box-shadow: 0 0 0 2px #fde047, 0 8px 26px rgba(250, 204, 21, 0.44); }
}

/* ---- TẦNG 1: BANNER KEY-ART KIỂU LIÊN QUÂN MOBILE ---- */
.de-aov-hero {
  position: relative;
  border-radius: 18px;
  overflow: hidden;
  border: 1.5px solid color-mix(in srgb, var(--ac, #facc15) 56%, rgba(254, 240, 138, 0.3));
  box-shadow: 0 16px 38px rgba(2, 6, 23, 0.58), inset 0 1px 0 rgba(254, 249, 195, 0.28);
}
.de-aov-hero-bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center 35%;
  animation: deKenBurns 24s ease-in-out infinite alternate;
  will-change: transform;
  pointer-events: none;
  z-index: 0;
}
.de-aov-hero-scrim {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background:
    linear-gradient(102deg, rgba(5, 10, 24, 0.94) 0%, rgba(8, 16, 36, 0.8) 48%, rgba(6, 12, 28, 0.56) 100%),
    radial-gradient(circle at 82% 20%, color-mix(in srgb, var(--ac, #facc15) 26%, transparent), transparent 56%);
}
.de-aov-sweep {
  position: absolute;
  inset: 0;
  z-index: 1;
  width: 34%;
  pointer-events: none;
  background: linear-gradient(90deg, transparent, rgba(254, 249, 195, 0.16), transparent);
  animation: deSweep 9s ease-in-out infinite;
}
.de-aov-motes {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  overflow: hidden;
}
.de-aov-motes span {
  position: absolute;
  bottom: -6px;
  border-radius: 50%;
  background: radial-gradient(circle, #fef9c3, #f59e0b);
  box-shadow: 0 0 8px rgba(250, 204, 21, 0.75);
  animation: deMoteFloat linear infinite;
}
.de-aov-hero-inner {
  position: relative;
  z-index: 2;
  padding: 15px 17px;
  display: grid;
  grid-template-columns: minmax(0, 1.32fr) minmax(0, 1fr);
  gap: 14px;
  align-items: center;
}
.de-aov-hero-left {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}
.de-pill-row {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  align-items: center;
}
.de-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3.5px 10px;
  border-radius: 999px;
  font-size: 10.2px;
  font-weight: 900;
  letter-spacing: 0.05em;
  background: rgba(220, 38, 38, 0.28);
  border: 1px solid rgba(252, 165, 165, 0.58);
  color: #fecaca;
  backdrop-filter: blur(6px);
}
.de-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #f87171;
  box-shadow: 0 0 8px #ef4444;
}
.de-clock-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3.5px 10px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(250, 204, 21, 0.48);
  color: #fde68a;
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  backdrop-filter: blur(6px);
}
.de-aov-title {
  margin: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 20px;
  font-weight: 900;
  line-height: 1.2;
  color: #fffbeb;
  text-shadow: 0 3px 14px rgba(0, 0, 0, 0.7);
}
.de-aov-sub {
  margin: 0;
  font-size: 12px;
  line-height: 1.45;
  color: #e2e8f0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.65);
}
.de-aov-buff {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  align-self: flex-start;
  padding: 5.5px 11px;
  border-radius: 10px;
  background: linear-gradient(95deg, rgba(245, 158, 11, 0.24), rgba(2, 6, 23, 0.68));
  border: 1px solid rgba(250, 204, 21, 0.46);
  font-size: 11.4px;
  color: #fef9c3;
  backdrop-filter: blur(6px);
  max-width: 100%;
}
.de-aov-buff-lbl {
  font-size: 9.8px;
  font-weight: 900;
  letter-spacing: 0.05em;
  color: #1c1002;
  background: linear-gradient(135deg, #fde047, #f59e0b);
  padding: 2px 6px;
  border-radius: 6px;
  flex-shrink: 0;
}
.de-aov-buff b {
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Kệ 4 Quà Trọng Tâm bên phải Hero */
.de-aov-prizes {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px;
  border-radius: 14px;
  background: rgba(5, 11, 26, 0.62);
  border: 1px solid rgba(254, 240, 138, 0.22);
  backdrop-filter: blur(8px);
}
.de-aov-prizes-hd {
  font-size: 9.8px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #fde68a;
  text-align: center;
}
.de-showcase-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.de-sc-card {
  position: relative;
  padding: 7px 6px;
  border-radius: 11px;
  background: linear-gradient(160deg, color-mix(in srgb, var(--rc, #38bdf8) 16%, rgba(8, 17, 36, 0.9)), rgba(5, 10, 24, 0.92));
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 48%, transparent);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  text-align: center;
  transition: transform 0.16s ease, border-color 0.16s ease;
}
.de-sc-card:hover {
  transform: translateY(-2px);
  border-color: var(--rc, #38bdf8);
}
.de-sc-rar {
  position: absolute;
  top: 4px;
  right: 5px;
  font-size: 8.5px;
  font-weight: 900;
  color: var(--rc, #38bdf8);
}
.de-sc-card b {
  font-size: 10.8px;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.de-sc-card small {
  font-size: 9.4px;
  color: #94a3b8;
}

/* ---- TẦNG 2: THANH TIẾN ĐỘ 4 MỐC QUÀ NGANG KIỂU LIÊN QUÂN ---- */
.de-aov-track-box {
  padding: 12px 14px;
  border-radius: 16px;
  background: linear-gradient(160deg, rgba(11, 22, 46, 0.95), rgba(6, 13, 28, 0.98));
  border: 1px solid rgba(250, 204, 21, 0.28);
  box-shadow: 0 10px 26px rgba(2, 6, 23, 0.42);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.de-aov-track-hd {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.de-aov-track-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.de-aov-track-title b {
  font-size: 13.5px;
  font-weight: 900;
  color: #fef9c3;
}
.de-aov-claim-tag {
  font-size: 10.4px;
  font-weight: 900;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.24);
  border: 1px solid rgba(253, 224, 71, 0.65);
  color: #fef08a;
}
.de-aov-score-pill {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 3.5px 10px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.68);
  border: 1px solid rgba(250, 204, 21, 0.34);
  font-variant-numeric: tabular-nums;
}
.de-aov-score-pill b { font-size: 13px; color: #fde047; font-weight: 900; }
.de-aov-score-pill small { font-size: 10.6px; color: #94a3b8; font-weight: 700; }

.de-aov-rail-wrap {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.de-aov-rail {
  height: 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.16);
  overflow: hidden;
}
.de-aov-rail-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--ac, #f59e0b), #fde047, var(--ac2, #38bdf8));
  box-shadow: 0 0 12px color-mix(in srgb, var(--ac, #f59e0b) 60%, transparent);
  transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
.de-aov-nodes {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.de-aov-node {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 9px;
  border-radius: 13px;
  background: rgba(9, 18, 38, 0.88);
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 32%, rgba(148, 163, 184, 0.2));
  color: #f8fafc;
  text-align: left;
  cursor: default;
  transition: transform 0.15s ease, border-color 0.16s ease, box-shadow 0.16s ease;
  min-width: 0;
}
.de-aov-node.is-ready {
  cursor: pointer;
  border-color: #fde047;
  background: linear-gradient(155deg, rgba(245, 158, 11, 0.24), rgba(10, 20, 42, 0.96));
  animation: deReadyPulse 2s ease-in-out infinite;
}
.de-aov-node.is-ready:hover {
  transform: translateY(-2px);
}
.de-aov-node.is-claimed {
  opacity: 0.56;
  border-color: rgba(52, 211, 153, 0.35);
}
.de-an-pip {
  position: absolute;
  top: -7px;
  right: 8px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 9.5px;
  font-weight: 900;
  background: #0f172a;
  border: 1.5px solid rgba(148, 163, 184, 0.45);
  color: #94a3b8;
}
.de-aov-node.is-ready .de-an-pip {
  background: #f59e0b;
  border-color: #fef9c3;
  color: #1c1002;
}
.de-aov-node.is-claimed .de-an-pip {
  background: #10b981;
  border-color: #a7f3d0;
  color: #022c22;
}
.de-an-body {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}
.de-an-vis {
  flex-shrink: 0;
  width: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.de-an-copy {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.de-an-req {
  font-size: 9.8px;
  font-weight: 900;
  color: #fde68a;
}
.de-an-copy b {
  font-size: 11.2px;
  font-weight: 800;
  color: #fff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.de-an-copy small {
  font-size: 9.8px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.de-an-cta {
  width: 100%;
  text-align: center;
  padding: 4px 6px;
  border-radius: 8px;
  font-size: 10.4px;
  font-weight: 900;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.22);
  color: #94a3b8;
}
.de-an-cta.go {
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  border-color: #fef08a;
  color: #1c1002;
}
.de-an-cta.done {
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.35);
}

/* ---- TẦNG 3: 3 TAB HÀNH ĐỘNG KIỂU LIÊN QUÂN ---- */
.de-aov-deck {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.de-aov-subtabs {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  padding: 5px;
  border-radius: 15px 15px 0 0;
  background: rgba(5, 11, 26, 0.92);
  border: 1px solid color-mix(in srgb, var(--ac, #facc15) 34%, rgba(148, 163, 184, 0.22));
  border-bottom: none;
}
.de-aov-stab {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 9px 10px;
  border-radius: 11px;
  border: 1px solid transparent;
  background: rgba(15, 23, 42, 0.45);
  color: #94a3b8;
  font-size: 12.2px;
  font-weight: 900;
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
  min-width: 0;
}
.de-aov-stab:hover {
  color: #f8fafc;
  background: rgba(30, 41, 59, 0.65);
}
.de-aov-stab.is-active {
  color: #fffbeb;
  background: linear-gradient(135deg, color-mix(in srgb, var(--ac, #f59e0b) 28%, rgba(15, 29, 58, 0.96)), rgba(10, 21, 45, 0.98));
  border-color: color-mix(in srgb, var(--ac, #facc15) 68%, rgba(254, 240, 138, 0.4));
  box-shadow: 0 4px 16px color-mix(in srgb, var(--ac, #f59e0b) 24%, transparent), inset 0 -2px 0 #fde047;
}
.de-st-ico { font-size: 15px; flex-shrink: 0; }
.de-st-lbl { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.de-st-badge {
  font-style: normal;
  font-size: 9.8px;
  font-weight: 900;
  padding: 2px 6px;
  border-radius: 999px;
  flex-shrink: 0;
}
.de-st-badge.is-free {
  background: #10b981;
  color: #022c22;
}
.de-st-badge.is-alert {
  background: #ef4444;
  color: #fff;
  box-shadow: 0 0 10px rgba(239, 68, 68, 0.65);
}
.de-st-badge.is-gold {
  background: rgba(250, 204, 21, 0.22);
  border: 1px solid rgba(250, 204, 21, 0.55);
  color: #fef08a;
}
.de-st-badge.is-dim {
  background: rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
}

/* ---- INTERACTIVE STAGE CONTAINER ---- */
.de-stage-box {
  border-radius: 0 0 17px 17px;
  padding: 14px;
  background: linear-gradient(165deg, rgba(10, 21, 45, 0.96), rgba(6, 13, 29, 0.98));
  border: 1px solid color-mix(in srgb, var(--ac, #facc15) 34%, rgba(148, 163, 184, 0.22));
  border-top: 1px solid rgba(250, 204, 21, 0.18);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.de-aov-ctrl-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-bottom: 10px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.14);
}
.de-aov-ctrl-left {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.de-sh-eyebrow {
  display: inline-block;
  font-size: 11.4px;
  font-weight: 900;
  letter-spacing: 0.03em;
  color: #fef08a;
}
.de-rule-toggle {
  padding: 3.5px 9px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.34);
  background: rgba(15, 23, 42, 0.78);
  color: #cbd5e1;
  font-size: 10.6px;
  font-weight: 800;
  cursor: pointer;
  transition: border-color 0.14s ease, color 0.14s ease;
}
.de-rule-toggle:hover,
.de-rule-toggle.is-open {
  border-color: #fde047;
  color: #fef08a;
}
.de-rule-drawer {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 9px 12px;
  border-radius: 12px;
  background: rgba(250, 204, 21, 0.1);
  border: 1px solid rgba(250, 204, 21, 0.32);
  font-size: 11.6px;
  color: #fef9c3;
  line-height: 1.48;
}
.de-rule-drawer p { margin: 0; }
.de-aov-ctrl-right {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.de-qchip {
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.25);
  font-size: 11.2px;
  color: #e2e8f0;
}
.de-qchip.is-free {
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(52, 211, 153, 0.6);
  color: #a7f3d0;
}
.de-pay-switch {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px;
  border-radius: 9px;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.24);
}
.de-pay-switch button {
  padding: 3.5px 8px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  font-size: 10.8px;
  font-weight: 800;
  cursor: pointer;
}
.de-pay-switch button.on {
  border-color: rgba(250, 204, 21, 0.7);
  background: rgba(250, 204, 21, 0.22);
  color: #fef08a;
}

/* ---- BUTTONS ---- */
.de-btn-primary,
.de-btn-emerald,
.de-btn-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 10px 16px;
  border-radius: 12px;
  font-size: 12.6px;
  font-weight: 900;
  cursor: pointer;
  border: 1px solid transparent;
  transition: transform 0.14s ease, filter 0.15s ease, box-shadow 0.15s ease;
}
.de-btn-primary {
  background: linear-gradient(135deg, #f59e0b, #fbbf24 55%, #f97316);
  color: #1c1002;
  border-color: rgba(254, 240, 138, 0.72);
  box-shadow: 0 6px 20px rgba(245, 158, 11, 0.34);
}
.de-btn-primary:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.06); }
.de-btn-primary:disabled { opacity: 0.48; cursor: not-allowed; box-shadow: none; }
.de-btn-emerald {
  background: linear-gradient(135deg, #059669, #10b981);
  color: #ecfdf5;
  border-color: rgba(110, 231, 183, 0.6);
  box-shadow: 0 6px 18px rgba(16, 185, 129, 0.32);
}
.de-btn-emerald:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.08); }
.de-btn-emerald:disabled { opacity: 0.45; cursor: not-allowed; }
.de-btn-ghost {
  background: rgba(15, 29, 58, 0.85);
  color: #e2e8f0;
  border-color: rgba(148, 163, 184, 0.32);
}
.de-btn-ghost:hover:not(:disabled) { border-color: rgba(250, 204, 21, 0.55); color: #fff; }
.de-btn-ghost:disabled { opacity: 0.45; cursor: not-allowed; }
.is-sm { padding: 6px 11px; font-size: 11.4px; border-radius: 9px; }
.is-lg { padding: 12px 18px; font-size: 13.5px; }
.is-full { width: 100%; }

/* ---- 2-COL ARENA (DAY 1 WHEEL / DAY 3 PIRATE) ---- */
.de-arena-2col {
  display: grid;
  grid-template-columns: minmax(0, 320px) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}
.de-wheel-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}
.de-wheel-stage {
  position: relative;
  width: 276px;
  height: 276px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  transition: filter 0.3s ease;
}
.de-wheel-stage.is-spin {
  filter: drop-shadow(0 0 22px rgba(250, 204, 21, 0.52));
}
.de-wheel-ptr {
  position: absolute;
  top: -4px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 3;
  font-size: 20px;
  color: #fde047;
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.8));
}
.de-wheel-svg { width: 100%; height: 100%; display: block; }
.de-wheel-disk { transition: transform 3.2s cubic-bezier(0.14, 0.86, 0.2, 1); }
.de-wheel-hub {
  position: absolute;
  z-index: 2;
  width: 62px;
  height: 62px;
  border-radius: 50%;
  border: 2.5px solid #fde047;
  background: radial-gradient(circle at 35% 30%, #f59e0b, #78350f);
  color: #fffbeb;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-weight: 900;
  cursor: pointer;
  box-shadow: 0 0 18px rgba(250, 204, 21, 0.48);
}
.de-wheel-hub span { font-size: 16px; line-height: 1; }
.de-wheel-hub b { font-size: 10.5px; letter-spacing: 0.05em; }
.de-wheel-hub:disabled { opacity: 0.55; cursor: not-allowed; }

.de-side-panel { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.de-win-card {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 12px;
  border-radius: 13px;
  background: linear-gradient(120deg, color-mix(in srgb, var(--wc, #facc15) 22%, rgba(9, 19, 40, 0.94)), rgba(6, 13, 28, 0.96));
  border: 1.5px solid var(--wc, #facc15);
}
.de-win-ico { font-size: 28px; }
.de-win-card small { display: block; font-size: 9.8px; font-weight: 900; color: #fde047; }
.de-win-card b { display: block; font-size: 13.5px; color: #fff; }
.de-win-card p { margin: 2px 0 0; font-size: 11.4px; color: #e2e8f0; }

.de-legend-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 12px;
}
.de-legend-head small { color: #94a3b8; font-size: 10.8px; }
.de-wheel-legend {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.de-wl-cell {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 8px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid color-mix(in srgb, var(--lc, #38bdf8) 32%, transparent);
}
.de-wl-cell.is-jp { border-color: rgba(250, 204, 21, 0.7); background: rgba(245, 158, 11, 0.16); }
.de-wl-cell.is-hit { box-shadow: 0 0 0 1.5px #fef08a; }
.de-wl-cell > span { font-size: 17px; flex-shrink: 0; }
.de-wl-cell > div { min-width: 0; flex: 1; }
.de-wl-cell b { display: block; font-size: 11px; color: #f8fafc; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.de-wl-cell small { display: block; font-size: 9.8px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.de-wl-cell em { font-style: normal; font-size: 10.2px; font-weight: 900; color: #fde047; }

/* ---- DAY 2 PEARL DIVE ---- */
.de-pearl-wrap { display: flex; flex-direction: column; gap: 11px; }
.de-depth-ladder {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}
.de-depth-step {
  padding: 7px 6px;
  border-radius: 11px;
  background: rgba(8, 22, 42, 0.78);
  border: 1px solid rgba(45, 212, 191, 0.2);
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.de-depth-step.is-cur {
  border-color: #2dd4bf;
  background: linear-gradient(155deg, rgba(45, 212, 191, 0.26), rgba(15, 23, 42, 0.9));
  box-shadow: 0 0 14px rgba(45, 212, 191, 0.28);
}
.de-depth-step.is-done {
  border-color: rgba(52, 211, 153, 0.55);
  background: rgba(16, 185, 129, 0.16);
}
.de-ds-num { font-size: 9.8px; font-weight: 800; color: #94a3b8; }
.de-depth-step b { font-size: 13.5px; color: #5eead4; }
.de-depth-step small { font-size: 9.8px; color: #cbd5e1; }
.de-pearl-stage {
  padding: 12px;
  border-radius: 14px;
  background: radial-gradient(ellipse at 50% 0%, rgba(13, 148, 136, 0.22), rgba(4, 15, 32, 0.92));
  border: 1px solid rgba(45, 212, 191, 0.28);
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.de-pearl-hud {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.de-ph-tag { font-size: 11px; font-weight: 900; color: #5eead4; }
.de-ph-sub { margin: 2px 0 0; font-size: 11.5px; color: #cbd5e1; }
.de-pearl-basket {
  padding: 7px 12px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid rgba(244, 114, 182, 0.45);
  text-align: right;
}
.de-pearl-basket span { display: block; font-size: 9.8px; color: #f9a8d4; font-weight: 800; }
.de-pearl-basket b { font-size: 12.4px; color: #fff; }
.de-shells-4 {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}
.de-shell-btn {
  padding: 14px 8px;
  border-radius: 14px;
  border: 1.5px solid rgba(45, 212, 191, 0.28);
  background: linear-gradient(160deg, rgba(15, 39, 64, 0.9), rgba(7, 17, 36, 0.95));
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}
.de-shell-btn.is-live:hover:not(:disabled) {
  transform: translateY(-3px);
  border-color: #2dd4bf;
  box-shadow: 0 8px 20px rgba(45, 212, 191, 0.25);
}
.de-shell-btn:disabled { opacity: 0.58; cursor: default; }
.de-shell-btn.is-ok { border-color: #34d399; background: rgba(16, 185, 129, 0.25); }
.de-shell-btn.is-crab,
.de-shell-btn.is-crab-reveal { border-color: #f43f5e; background: rgba(244, 63, 94, 0.24); }
.de-shell-ico { font-size: 30px; line-height: 1; }
.de-shell-btn b { font-size: 12px; }
.de-shell-btn small { font-size: 10px; color: #94a3b8; }
.de-pearl-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.de-pearl-hint { font-size: 11.4px; color: #99f6e4; }

.de-inline-note {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 11px;
  border-radius: 11px;
  font-size: 11.8px;
  font-weight: 700;
}
.de-inline-note.is-ok { background: rgba(16, 185, 129, 0.18); border: 1px solid rgba(52, 211, 153, 0.45); color: #a7f3d0; }
.de-inline-note.is-warn { background: rgba(244, 63, 94, 0.16); border: 1px solid rgba(251, 113, 133, 0.45); color: #fecdd3; }

/* ---- DAY 3 PIRATE FLIP ---- */
.de-pirate-col { display: flex; flex-direction: column; gap: 9px; }
.de-pirate-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.de-double-pill {
  padding: 5px 10px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(251, 146, 60, 0.35);
  font-size: 10.8px;
  font-weight: 800;
  color: #fed7aa;
}
.de-double-pill.is-armed {
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.35), rgba(236, 72, 153, 0.32));
  border-color: #fde047;
  color: #fef9c3;
  box-shadow: 0 0 14px rgba(250, 204, 21, 0.4);
}
.de-pirate-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.de-pcard {
  position: relative;
  min-height: 88px;
  padding: 8px 6px;
  border-radius: 13px;
  border: 1.5px solid rgba(251, 146, 60, 0.38);
  background: linear-gradient(155deg, rgba(43, 21, 12, 0.92), rgba(15, 23, 42, 0.96));
  color: #fff;
  cursor: pointer;
  display: grid;
  place-items: center;
  transition: transform 0.14s ease, border-color 0.15s ease;
}
.de-pcard:hover:not(:disabled) { transform: translateY(-2px); border-color: #fde047; }
.de-pcard.is-open {
  cursor: default;
  border-color: var(--pc, #fb923c);
  background: linear-gradient(155deg, color-mix(in srgb, var(--pc, #fb923c) 24%, rgba(12, 22, 42, 0.95)), rgba(6, 13, 28, 0.96));
}
.de-pcard.is-grand { box-shadow: 0 0 18px rgba(250, 204, 21, 0.35); }
.de-pcard.is-double { border-color: #fde047; }
.de-pcard-back,
.de-pcard-front {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  text-align: center;
}
.de-pcard-back span { font-size: 22px; }
.de-pcard-back b { font-size: 11px; color: #fde68a; }
.de-pcard-back small { font-size: 10px; color: #94a3b8; }
.de-pcard-front span { font-size: 24px; }
.de-pcard-front b { font-size: 10.6px; line-height: 1.25; }
.de-x2-chip {
  position: absolute;
  top: 4px;
  right: 5px;
  font-style: normal;
  padding: 1px 5px;
  border-radius: 6px;
  background: #fde047;
  color: #1c1002;
  font-size: 9px;
  font-weight: 900;
}
.de-rule-box {
  padding: 12px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.2);
}
.de-rule-box h4 { margin: 0 0 7px; font-size: 13px; color: #fde68a; }
.de-rule-box ul { margin: 0; padding-left: 16px; display: flex; flex-direction: column; gap: 6px; font-size: 11.6px; color: #cbd5e1; line-height: 1.45; }

/* ---- DAY 4 FORGE HAMMER ---- */
.de-forge-wrap { display: flex; flex-direction: column; gap: 10px; }
.de-forge-tiers {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}
.de-ft-pill {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 8px;
  border-radius: 11px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.18);
  min-width: 0;
}
.de-ft-pill.is-cur {
  border-color: var(--fc, #f97316);
  background: color-mix(in srgb, var(--fc, #f97316) 18%, rgba(15, 23, 42, 0.92));
}
.de-ft-pill > span { font-size: 19px; flex-shrink: 0; }
.de-ft-pill > div { min-width: 0; }
.de-ft-pill b { display: block; font-size: 10.6px; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.de-ft-pill small { display: block; font-size: 9.4px; color: #94a3b8; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.de-forge-anvil {
  padding: 13px;
  border-radius: 14px;
  background: radial-gradient(ellipse at 50% 0%, rgba(234, 88, 12, 0.24), rgba(15, 10, 14, 0.94));
  border: 1.5px solid color-mix(in srgb, var(--fc, #f97316) 52%, transparent);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.de-fa-top { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; }
.de-fa-ingot {
  position: relative;
  width: 78px;
  height: 78px;
  border-radius: 18px;
  background: radial-gradient(circle at 40% 30%, rgba(251, 146, 60, 0.32), rgba(20, 10, 10, 0.9));
  border: 1.5px solid var(--fc, #f97316);
  display: grid;
  place-items: center;
  font-size: 38px;
  flex-shrink: 0;
}
.de-fa-pop {
  position: absolute;
  top: -10px;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  font-style: normal;
  padding: 2px 7px;
  border-radius: 999px;
  background: #fde047;
  color: #1c1002;
  font-size: 10.5px;
  font-weight: 900;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
}
.de-fa-info { flex: 1; min-width: 200px; }
.de-fa-badges { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 4px; font-size: 10.5px; font-weight: 900; }
.de-fa-tag { color: #fb923c; }
.de-fa-combo { color: #fde047; }
.de-fa-done { color: #94a3b8; }
.de-fa-info h3 { margin: 0 0 3px; font-size: 16px; color: #fff; }
.de-fa-info p { margin: 0 0 7px; font-size: 11.6px; color: #fed7aa; }
.de-hp-bar {
  position: relative;
  height: 18px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.14);
  overflow: hidden;
}
.de-hp-bar > div {
  height: 100%;
  border-radius: 999px;
  transition: width 0.25s ease;
}
.de-hp-bar > span {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 10.5px;
  font-weight: 900;
  color: #fff;
  text-shadow: 0 1px 4px #000;
}
.de-timing-box { display: flex; flex-direction: column; gap: 5px; }
.de-timing-labels {
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  font-weight: 800;
  color: #94a3b8;
}
.de-timing-labels .is-good { color: #fb923c; }
.de-timing-labels .is-perf { color: #fde047; }
.de-timing-track {
  position: relative;
  height: 26px;
  border-radius: 999px;
  background: linear-gradient(90deg, #1e293b 0%, #431407 28%, #9a3412 50%, #431407 72%, #1e293b 100%);
  border: 1.5px solid rgba(251, 146, 60, 0.5);
  overflow: hidden;
}
.de-tz-good {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 28%;
  width: 44%;
  background: rgba(249, 115, 22, 0.35);
}
.de-tz-perf {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 42%;
  width: 16%;
  background: linear-gradient(90deg, rgba(250, 204, 21, 0.55), rgba(254, 240, 138, 0.85), rgba(250, 204, 21, 0.55));
  border-left: 1.5px solid #fef08a;
  border-right: 1.5px solid #fef08a;
}
.de-tz-needle {
  position: absolute;
  top: -2px;
  bottom: -2px;
  width: 6px;
  transform: translateX(-50%);
  border-radius: 4px;
  background: #ffffff;
  box-shadow: 0 0 12px #fff, 0 0 6px #fde047;
}

/* ---- DAY 5 LANTERN CATCH ---- */
.de-lantern-wrap { display: flex; flex-direction: column; gap: 9px; }
.de-lantern-hud {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 11px;
  background: rgba(43, 7, 49, 0.65);
  border: 1px solid rgba(251, 113, 133, 0.35);
  font-size: 12px;
}
.de-sky-canvas {
  position: relative;
  height: 270px;
  border-radius: 15px;
  overflow: hidden;
  background: radial-gradient(ellipse at 50% 100%, rgba(190, 24, 93, 0.38), rgba(15, 10, 38, 0.96) 72%);
  border: 1.5px solid rgba(251, 113, 133, 0.42);
  user-select: none;
  touch-action: manipulation;
}
.de-sky-stars {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(254, 240, 138, 0.5) 1px, transparent 1px);
  background-size: 28px 28px;
  opacity: 0.22;
  pointer-events: none;
}
.de-fly-lantern {
  position: absolute;
  transform: translate(-50%, -50%);
  border-radius: 50%;
  border: 1.5px solid rgba(254, 240, 138, 0.72);
  background: radial-gradient(circle at 35% 30%, rgba(251, 191, 36, 0.55), rgba(190, 18, 60, 0.85));
  display: grid;
  place-items: center;
  font-size: 22px;
  cursor: pointer;
  box-shadow: 0 0 18px rgba(251, 146, 60, 0.58);
  transition: transform 0.08s ease;
}
.de-fly-lantern:active { transform: translate(-50%, -50%) scale(0.86); }
.de-fly-lantern.is-phoenix {
  border-color: #fde047;
  background: radial-gradient(circle, #fde047, #f97316);
  box-shadow: 0 0 24px rgba(250, 204, 21, 0.85);
}
.de-fly-lantern.is-storm {
  border-color: #94a3b8;
  background: radial-gradient(circle, #475569, #0f172a);
  box-shadow: 0 0 14px rgba(56, 189, 248, 0.35);
}
.de-sky-pop {
  position: absolute;
  transform: translate(-50%, -50%);
  font-size: 13px;
  font-weight: 900;
  color: #fde047;
  text-shadow: 0 2px 6px #000;
  pointer-events: none;
}
.de-sky-pop.is-bad { color: #fb7185; }
.de-sky-idle {
  position: relative;
  z-index: 2;
  height: 100%;
  padding: 16px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  text-align: center;
}
.de-si-ico { font-size: 32px; }
.de-sky-intro h4,
.de-sky-res h4 { margin: 4px 0; font-size: 16px; color: #fff; }
.de-sky-intro p,
.de-sky-res p { margin: 0; font-size: 12px; color: #fbcfe8; max-width: 440px; }
.de-rank-badge {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 999px;
  background: linear-gradient(135deg, #f59e0b, #ec4899);
  color: #fff;
  font-size: 12px;
  font-weight: 900;
}

/* ---- DAY 6 OCEAN DICE ---- */
.de-dice-wrap { display: flex; flex-direction: column; gap: 11px; }
.de-dice-board {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 7px;
}
.de-dtile {
  position: relative;
  padding: 9px 6px;
  border-radius: 12px;
  background: rgba(10, 22, 46, 0.85);
  border: 1px solid color-mix(in srgb, var(--tc, #38bdf8) 38%, transparent);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  text-align: center;
  min-height: 74px;
}
.de-dtile.is-here {
  border-color: #fde047;
  background: linear-gradient(155deg, rgba(56, 189, 248, 0.28), rgba(15, 23, 42, 0.96));
  box-shadow: 0 0 16px rgba(250, 204, 21, 0.35);
}
.de-dt-num { position: absolute; top: 4px; left: 6px; font-size: 9px; font-weight: 900; color: #94a3b8; }
.de-dt-ico { font-size: 22px; }
.de-dtile b { font-size: 10.2px; color: #f8fafc; line-height: 1.2; }
.de-ship-pin {
  position: absolute;
  top: -7px;
  right: -4px;
  font-style: normal;
  font-size: 18px;
  filter: drop-shadow(0 2px 6px rgba(0, 0, 0, 0.7));
}
.de-dice-ctrl { display: flex; flex-direction: column; gap: 9px; }
.de-dice-face-box {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 13px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(56, 189, 248, 0.32);
}
.de-die-glyph { font-size: 38px; line-height: 1; }
.de-die-glyph.is-roll { animation: deShake 0.2s linear infinite; }
@keyframes deShake { 0% { transform: rotate(-10deg); } 50% { transform: rotate(10deg); } 100% { transform: rotate(-10deg); } }
.de-dice-face-box b { display: block; font-size: 12.6px; color: #fff; }
.de-dice-face-box small { display: block; font-size: 11.2px; color: #93c5fd; margin-top: 2px; }

/* ---- DAY 7 ROYAL VAULT ---- */
.de-vault-wrap { display: flex; flex-direction: column; gap: 11px; }
.de-fever-bar {
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(46, 16, 101, 0.55);
  border: 1px solid rgba(236, 72, 153, 0.42);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.de-fever-bar.is-max {
  border-color: #fde047;
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.28), rgba(236, 72, 153, 0.28));
  box-shadow: 0 0 18px rgba(250, 204, 21, 0.32);
}
.de-fb-head { display: flex; justify-content: space-between; font-size: 11.5px; font-weight: 900; color: #fef08a; }
.de-vault-3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.de-vchest {
  position: relative;
  overflow: hidden;
  padding: 16px 10px;
  border-radius: 15px;
  border: 1.5px solid color-mix(in srgb, var(--vc, #f59e0b) 55%, transparent);
  background: linear-gradient(160deg, color-mix(in srgb, var(--vc, #f59e0b) 20%, rgba(14, 21, 46, 0.94)), rgba(7, 12, 28, 0.96));
  color: #fff;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  text-align: center;
  cursor: pointer;
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
}
.de-vchest::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(115deg, transparent 35%, rgba(254, 249, 195, 0.16) 50%, transparent 65%);
  transform: translateX(-140%);
  transition: transform 0.6s ease;
}
.de-vchest:hover:not(:disabled)::after { transform: translateX(140%); }
.de-vchest:hover:not(:disabled) { transform: translateY(-3px); box-shadow: 0 10px 24px rgba(245, 158, 11, 0.25); }
.de-vchest.is-fever { border-color: #fde047; box-shadow: 0 0 18px rgba(250, 204, 21, 0.32); }
.de-vchest.is-picked { box-shadow: 0 0 0 2px #fde047, 0 8px 24px rgba(250, 204, 21, 0.28); }
.de-vchest.is-open:not(.is-picked) { opacity: 0.68; }
.de-vchest.is-royal { background: linear-gradient(160deg, rgba(245, 158, 11, 0.32), rgba(157, 23, 77, 0.88)); }
.de-vc-tag { font-size: 10px; font-weight: 900; color: #fde68a; }
.de-vc-ico { font-size: 36px; line-height: 1.1; }
.de-vchest b { font-size: 12.6px; }
.de-vchest small { font-size: 10.6px; color: #cbd5e1; line-height: 1.3; }
.de-vault-next { display: flex; justify-content: center; }

/* ---- SECTION HEADS, LIÊN QUÂN QUEST ROWS & FLASH SHOP ---- */
.de-sec-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.de-sec-head h3 { margin: 0; font-size: 14px; font-weight: 900; color: #fef9c3; }
.de-sec-head span { font-size: 11.4px; color: #94a3b8; }

.de-aov-qlist {
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.de-qrow {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 13px;
  border-radius: 14px;
  background: linear-gradient(105deg, rgba(13, 25, 52, 0.94), rgba(8, 16, 36, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.22);
  transition: border-color 0.16s ease, transform 0.14s ease;
}
.de-qrow.is-ready {
  border-color: rgba(52, 211, 153, 0.72);
  background: linear-gradient(105deg, rgba(16, 185, 129, 0.18), rgba(10, 21, 44, 0.96));
  box-shadow: 0 6px 20px rgba(16, 185, 129, 0.16);
}
.de-qrow.is-claimed {
  opacity: 0.56;
}
.de-qr-ico {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  font-size: 22px;
  flex-shrink: 0;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(250, 204, 21, 0.28);
}
.de-qr-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.de-qr-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.de-qr-head b { font-size: 13px; font-weight: 800; color: #f8fafc; }
.de-qr-num { font-size: 11.4px; font-weight: 900; color: #7dd3fc; font-variant-numeric: tabular-nums; flex-shrink: 0; }
.de-qr-hint { font-size: 11px; color: #94a3b8; line-height: 1.3; }
.de-mis-track {
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.8);
  overflow: hidden;
  margin-top: 2px;
}
.de-mis-track > div {
  height: 100%;
  background: linear-gradient(90deg, #38bdf8, #34d399);
  border-radius: 999px;
  transition: width 0.3s ease;
}
.de-qr-side {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.de-qr-rewards {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 3px;
  font-size: 10.6px;
  font-weight: 800;
  color: #fde68a;
}
.de-qr-btn {
  min-width: 98px;
  padding: 8px 12px;
  border-radius: 10px;
  font-size: 11.4px;
  font-weight: 900;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.85);
  color: #94a3b8;
}
.de-qr-btn.go {
  background: linear-gradient(135deg, #10b981, #34d399);
  border-color: #a7f3d0;
  color: #022c22;
  cursor: pointer;
  box-shadow: 0 4px 16px rgba(16, 185, 129, 0.34);
}
.de-qr-btn.go:hover { filter: brightness(1.08); transform: translateY(-1px); }
.de-qr-btn.done {
  color: #34d399;
  border-color: rgba(52, 211, 153, 0.36);
}

.de-flash-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}
.de-flash-card {
  position: relative;
  overflow: hidden;
  padding: 11px 10px;
  border-radius: 14px;
  background: linear-gradient(165deg, color-mix(in srgb, var(--rc, #38bdf8) 12%, rgba(10, 20, 42, 0.92)), rgba(6, 12, 28, 0.96));
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 38%, rgba(148, 163, 184, 0.22));
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
  transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}
.de-flash-card.is-canbuy:hover {
  transform: translateY(-2px);
  border-color: #fde047;
  box-shadow: 0 10px 24px rgba(2, 6, 23, 0.5), 0 0 18px color-mix(in srgb, var(--rc, #facc15) 26%, transparent);
}
.de-flash-card.is-sold { opacity: 0.54; }
.de-fc-top {
  width: 100%;
  display: flex;
  justify-content: space-between;
  font-size: 10px;
  color: #94a3b8;
  font-weight: 800;
}
.de-fc-rar { font-size: 9.8px; font-weight: 900; color: var(--rc, #38bdf8); }
.de-flash-card > b { font-size: 12px; font-weight: 800; color: #fff; line-height: 1.25; }
.de-flash-card > small { font-size: 10.4px; color: #cbd5e1; line-height: 1.3; flex: 1; }
.de-fc-btn {
  width: 100%;
  padding: 7px 8px;
  border-radius: 9px;
  font-size: 11.2px;
  font-weight: 900;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(15, 23, 42, 0.85);
  color: #94a3b8;
}
.de-fc-btn.is-buy {
  background: linear-gradient(135deg, #f59e0b, #fbbf24);
  border-color: #fef08a;
  color: #1c1002;
  cursor: pointer;
  box-shadow: 0 4px 14px rgba(245, 158, 11, 0.28);
}
.de-fc-btn.is-buy:hover { filter: brightness(1.07); }

/* ---- RESPONSIVE ---- */
@media (max-width: 920px) {
  .de-aov-hero-inner,
  .de-arena-2col {
    grid-template-columns: 1fr;
  }
  .de-aov-nodes,
  .de-flash-grid,
  .de-forge-tiers {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .de-dice-board {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}
@media (max-width: 640px) {
  .de-aov-title { font-size: 17px; }
  .de-aov-subtabs { gap: 4px; padding: 4px; }
  .de-aov-stab {
    flex-direction: column;
    gap: 3px;
    padding: 7px 5px;
    font-size: 10.8px;
  }
  .de-qrow {
    flex-wrap: wrap;
    gap: 8px;
  }
  .de-qr-side {
    width: 100%;
    justify-content: space-between;
  }
  .de-qr-rewards {
    flex-direction: row;
    gap: 8px;
  }
  .de-depth-ladder {
    grid-template-columns: repeat(5, minmax(76px, 1fr));
    overflow-x: auto;
  }
  .de-shells-4 {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .de-vault-3 {
    grid-template-columns: 1fr;
  }
  .de-dice-board {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .de-wheel-legend {
    grid-template-columns: 1fr;
  }
}

/* ---- CALENDAR 7 NGÀY & PREVIEW BAR ---- */
.de-status-pill.is-preview {
  background: rgba(56, 189, 248, 0.22);
  border-color: rgba(125, 211, 252, 0.58);
  color: #bae6fd;
}
.de-cal-pill-btn {
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(250, 204, 21, 0.42);
  background: rgba(10, 20, 42, 0.78);
  color: #fef08a;
  font-size: 10.5px;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.14s ease, filter 0.14s ease;
}
.de-cal-pill-btn:hover { transform: translateY(-1px); filter: brightness(1.1); }
.de-cal-pill-btn.is-today {
  background: linear-gradient(135deg, #10b981, #34d399);
  border-color: #a7f3d0;
  color: #022c22;
}

.de-preview-lock {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 16px;
  border-radius: 14px;
  background: linear-gradient(145deg, rgba(13, 25, 52, 0.92), rgba(7, 14, 30, 0.96));
  border: 1px dashed rgba(125, 211, 252, 0.42);
}
.de-pl-ico { font-size: 32px; flex-shrink: 0; }
.de-pl-copy { flex: 1; min-width: 200px; }
.de-pl-copy b { display: block; font-size: 13.5px; color: #fef9c3; margin-bottom: 4px; }
.de-pl-copy p { margin: 0; font-size: 11.8px; color: #cbd5e1; line-height: 1.45; }

.de-cal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 15px 17px;
  border-radius: 18px;
  background: linear-gradient(135deg, rgba(14, 29, 58, 0.95), rgba(7, 15, 34, 0.98));
  border: 1.5px solid rgba(250, 204, 21, 0.34);
}
.de-cal-hd-copy { display: flex; flex-direction: column; gap: 5px; flex: 1; min-width: 220px; }
.de-cal-hd-copy h2 { margin: 0; font-size: 18px; font-weight: 900; color: #fef9c3; }
.de-cal-hd-copy p { margin: 0; font-size: 12px; color: #cbd5e1; line-height: 1.45; }
.de-cal-hd-copy p b { color: #fde047; }

.de-cal-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
}
.de-cal-card {
  position: relative;
  overflow: hidden;
  padding: 0;
  border-radius: 16px;
  border: 1.5px solid color-mix(in srgb, var(--ac, #38bdf8) 38%, rgba(255, 255, 255, 0.1));
  background: rgba(8, 16, 36, 0.95);
  color: #f8fafc;
  text-align: left;
  cursor: pointer;
  transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}
.de-cal-card:hover {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--ac, #fde047) 75%, #fff);
  box-shadow: 0 12px 26px rgba(2, 6, 23, 0.5);
}
.de-cal-card.is-today {
  border-color: #fde047;
  box-shadow: 0 0 24px rgba(250, 204, 21, 0.28);
}
.de-cal-bg {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center;
  opacity: 0.28;
  pointer-events: none;
}
.de-cal-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(155deg, rgba(6, 13, 30, 0.86) 0%, rgba(5, 11, 24, 0.94) 100%);
  pointer-events: none;
}
.de-cal-inner {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 13px 14px;
  height: 100%;
}
.de-cal-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.de-cal-day {
  font-size: 10px;
  font-weight: 900;
  padding: 2.5px 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.86);
  border: 1px solid rgba(148, 163, 184, 0.3);
  color: #cbd5e1;
}
.de-cal-day.is-today {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  border-color: #fef9c3;
  color: #1c1002;
}
.de-cal-clock {
  font-size: 10px;
  font-weight: 800;
  color: #fde68a;
  font-variant-numeric: tabular-nums;
}
.de-cal-title-row {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}
.de-cal-ico { font-size: 26px; line-height: 1; flex-shrink: 0; }
.de-cal-title-row b { display: block; font-size: 14px; font-weight: 900; color: #ffffff; }
.de-cal-title-row small { display: block; font-size: 10.8px; color: #94a3b8; margin-top: 1px; }
.de-cal-buff {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  border-radius: 9px;
  background: rgba(2, 8, 22, 0.72);
  border: 1px solid color-mix(in srgb, var(--ac, #fde047) 36%, transparent);
  font-size: 10.8px;
  font-weight: 800;
  color: #fef08a;
  align-self: flex-start;
}
.de-cal-prizes {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.de-cal-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px 4px;
  border-radius: 10px;
  background: rgba(4, 10, 23, 0.78);
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 38%, transparent);
  text-align: center;
  min-width: 0;
}
.de-cal-chip > span {
  font-size: 9.8px;
  font-weight: 800;
  color: #e2e8f0;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.de-cal-foot {
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 4px;
  border-top: 1px solid rgba(148, 163, 184, 0.14);
  font-size: 10.8px;
  color: #94a3b8;
}
.de-cal-foot strong { color: #fef08a; font-weight: 900; }

@media (max-width: 780px) {
  .de-cal-grid { grid-template-columns: 1fr; }
}
`;
