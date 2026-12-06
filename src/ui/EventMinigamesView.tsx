import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { RodVisual } from '../art/fishingVisuals';
import {
  CARD_FLIP_CLASSIC_GEMS,
  CARD_FLIP_CLASSIC_TOKENS,
  CARD_FLIP_MILESTONES,
  CARD_FLIP_MYTHIC_GEMS,
  CARD_FLIP_MYTHIC_TOKENS,
  CARD_FLIP_ROD_RATES,
  CARD_FLIP_SHUFFLE_GOLD,
  EVENT_RARE_ROD_POOL_R,
  EVENT_RARE_ROD_POOL_SR,
  EVENT_RARE_ROD_POOL_SSR,
  EVENT_WHEEL_ROD_RATES,
  MYTHIC_WHEEL,
  MYTHIC_WHEEL_COST_GEMS,
  MYTHIC_WHEEL_COST_TOKENS,
  WHEEL,
  WHEEL_COST_GEMS,
  WHEEL_COST_TOKENS,
  WHEEL_MAX_SPINS,
} from '../game/config/meta';
import { RARITY_COLOR, ROD_BY_ID, type RodRarity } from '../game/config/shops';
import { rewardText } from '../game/logic/core';
import {
  cardFlipFreeReady,
  claimCardFlipMilestone,
  ensureCardFlipState,
  ensureMythicWheelState,
  flipMysteryCard,
  shuffleCardFlipBoard,
  spinMythicWheel,
  spinWheel,
  wheelReward,
  wheelSpinsToday,
} from '../game/logic/rewards';
import type { CardFlipSlotState, CardFlipTier, GameState } from '../game/types';
import { fmt } from '../game/utils';
import { syncActiveCharacterToDb } from '../services/characterApi';
import { pushAllDebounced } from '../services/online';
import { useGame } from '../store';
import { sfx } from '../world/sfx';

function persistAll() {
  useGame.getState().saveNow();
  pushAllDebounced();
  void syncActiveCharacterToDb(useGame.getState().game);
}

const RARITY_TIER_TITLE: Record<'R' | 'SR' | 'SSR', string> = {
  R: 'Hiếm [R]',
  SR: 'Siêu Hiếm [SR]',
  SSR: 'Cực Hiếm [SSR]',
};

function safeRarityTag(r: RodRarity): string {
  if (r === 'SSR' || r === 'SR' || r === 'R' || r === 'N') return r;
  return 'SSR';
}

// ============================================================================
// 🎡 1. ĐÀI VÒNG QUAY SỰ KIỆN (VÒNG QUAY KHO BÁU & VÒNG QUAY THƯỜNG)
// ============================================================================

const W_CENTER = 170;
const W_R = 138;
const W_SEG = 360 / 8;

const W_BULBS = Array.from({ length: 24 }, (_, i) => {
  const a = i * (360 / 24) * (Math.PI / 180);
  return {
    cx: Number((W_CENTER + 153 * Math.cos(a)).toFixed(2)),
    cy: Number((W_CENTER + 153 * Math.sin(a)).toFixed(2)),
    even: i % 2 === 0,
  };
});

/** Bảng màu Twilight Ocean Glass + Vàng Mật Ong cho 8 ô bánh xe */
const CLASSIC_PALETTES = [
  { top: '#b45309', bot: '#5c2808', acc: '#fef08a' },
  { top: '#0f766e', bot: '#042f2e', acc: '#99f6e4' },
  { top: '#0369a1', bot: '#082f49', acc: '#bae6fd' },
  { top: '#1d4ed8', bot: '#172554', acc: '#bfdbfe' },
  { top: '#9a3412', bot: '#431407', acc: '#fed7aa' },
  { top: '#5b21b6', bot: '#2e1065', acc: '#ddd6fe' },
  { top: '#15803d', bot: '#052e16', acc: '#bbf7d0' },
  { top: '#ca8a04', bot: '#713f12', acc: '#fef9c3' },
];

const TREASURE_PALETTES = [
  { top: '#0e4f7a', bot: '#07243d', acc: '#bae6fd' },
  { top: '#0f5c6e', bot: '#062b36', acc: '#a5f3fc' },
  { top: '#0f6a63', bot: '#052e2b', acc: '#99f6e4' },
  { top: '#4338ca', bot: '#1e1b4b', acc: '#c7d2fe' },
  { top: '#6d28d9', bot: '#2e1065', acc: '#e9d5ff' },
  { top: '#1d4ed8', bot: '#172554', acc: '#93c5fd' },
  { top: '#9333ea', bot: '#3b0764', acc: '#f5d0fe' },
  { top: '#d97706', bot: '#713f12', acc: '#fef08a' },
];

const SLICE_PATHS = Array.from({ length: 8 }, (_, i) => {
  const a1 = (-90 + i * W_SEG) * (Math.PI / 180);
  const a2 = (-90 + (i + 1) * W_SEG) * (Math.PI / 180);
  const x1 = Number((W_CENTER + W_R * Math.cos(a1)).toFixed(2));
  const y1 = Number((W_CENTER + W_R * Math.sin(a1)).toFixed(2));
  const x2 = Number((W_CENTER + W_R * Math.cos(a2)).toFixed(2));
  const y2 = Number((W_CENTER + W_R * Math.sin(a2)).toFixed(2));
  return { i, d: `M ${W_CENTER} ${W_CENTER} L ${x1} ${y1} A ${W_R} ${W_R} 0 0 1 ${x2} ${y2} Z`, x1, y1 };
});

function classicSliceLabel(g: GameState, i: number) {
  const s = WHEEL[i];
  const rw = wheelReward(g, i);
  if (s.goldX && rw.gold) {
    return { top: `+${fmt(rw.gold)}`, sub: 'Vàng', detail: rewardText(rw) };
  }
  if (s.jackpot) {
    return { top: 'KHO BÁU', sub: '45💎·6🐚·25🎫', detail: rewardText(rw) };
  }
  return { top: s.shortName, sub: rewardText(rw).split(' · ')[0] ?? '', detail: rewardText(rw) };
}

type WheelRodTab = 'featured' | 'SSR' | 'SR' | 'R';

export function EventWheelStage() {
  const uid = useId().replace(/:/g, '');
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [mode, setMode] = useState<'treasure' | 'classic'>('treasure');
  const [payWith, setPayWith] = useState<'tokens' | 'gems'>('tokens');
  const [rodFilter, setRodFilter] = useState<WheelRodTab>('featured');
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [wonIdx, setWonIdx] = useState<number | null>(null);
  const [banner, setBanner] = useState<{
    title: string;
    detail: string;
    emoji: string;
    rarity: RodRarity;
    rodId?: string;
    jackpot: boolean;
  } | null>(null);
  const timerRef = useRef<number>();

  useEffect(() => {
    if (!g.mythicWheel) {
      apply((st) => {
        ensureMythicWheelState(st);
      });
    }
  }, [g.mythicWheel, apply]);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const usedClassic = wheelSpinsToday(g, now);
  const classicFree = usedClassic === 0;
  const classicLeft = Math.max(0, WHEEL_MAX_SPINS - usedClassic);
  const tokens = g.eventPass?.tokens ?? 0;
  const mw = g.mythicWheel ?? { pity: 0, totalSpins: 0, history: [] };
  const resourcePct = Number((100 - EVENT_WHEEL_ROD_RATES.totalRodPct).toFixed(2));

  const palettes = mode === 'treasure' ? TREASURE_PALETTES : CLASSIC_PALETTES;

  const slicesData = useMemo(() => {
    if (mode === 'treasure') {
      return MYTHIC_WHEEL.map((s) => ({
        emoji: s.emoji,
        top: s.shortName.replace(/\s*\(.*?\)/g, ''),
        sub: `${s.weight}%`,
        detail: s.label,
        rarity: s.rarity as RodRarity,
        jackpot: Boolean(s.jackpot || s.rodPool),
        isTopJackpot: Boolean(s.jackpot),
        weightPct: s.weight,
        color: s.color,
      }));
    }
    return WHEEL.map((s, idx) => {
      const info = classicSliceLabel(g, idx);
      return {
        emoji: s.emoji,
        top: info.top,
        sub: info.sub,
        detail: info.detail,
        rarity: (s.jackpot ? 'SSR' : idx >= 5 ? 'SR' : 'R') as RodRarity,
        jackpot: Boolean(s.jackpot),
        isTopJackpot: Boolean(s.jackpot),
        weightPct: null as number | null,
        color: s.color,
      };
    });
  }, [mode, g]);

  const showcaseItems = useMemo(() => {
    const tierByRarity = Object.fromEntries(EVENT_WHEEL_ROD_RATES.tiers.map((t) => [t.rarity, t])) as Record<
      'R' | 'SR' | 'SSR',
      (typeof EVENT_WHEEL_ROD_RATES.tiers)[number]
    >;
    if (rodFilter === 'featured') {
      const picks: { rodId: string; rarity: 'R' | 'SR' | 'SSR'; pct: number }[] = [
        { rodId: EVENT_RARE_ROD_POOL_SSR[0], rarity: 'SSR', pct: tierByRarity.SSR.chancePct },
        { rodId: EVENT_RARE_ROD_POOL_SSR[1] ?? EVENT_RARE_ROD_POOL_SR[0], rarity: EVENT_RARE_ROD_POOL_SSR[1] ? 'SSR' : 'SR', pct: EVENT_RARE_ROD_POOL_SSR[1] ? tierByRarity.SSR.chancePct : tierByRarity.SR.chancePct },
        { rodId: EVENT_RARE_ROD_POOL_SR[1] ?? EVENT_RARE_ROD_POOL_SR[0], rarity: 'SR', pct: tierByRarity.SR.chancePct },
        { rodId: EVENT_RARE_ROD_POOL_R[0], rarity: 'R', pct: tierByRarity.R.chancePct },
      ];
      return picks;
    }
    const entry = tierByRarity[rodFilter];
    return entry.pool.map((rid) => ({ rodId: rid, rarity: entry.rarity, pct: entry.chancePct }));
  }, [rodFilter]);

  const switchMode = (next: 'treasure' | 'classic') => {
    if (spinning || next === mode) return;
    sfx.click();
    setMode(next);
    setWonIdx(null);
    setBanner(null);
  };

  const handleSpin = () => {
    if (spinning) return;
    if (mode === 'classic') {
      if (classicLeft <= 0) {
        toast('Hôm nay đã hết 6 lượt Vòng Quay Thường!', 'err');
        return;
      }
      const res = apply((st, t) => spinWheel(st, t, payWith));
      if (!res) return;
      persistAll();
      const sDef = WHEEL[res.index];
      const info = classicSliceLabel(g, res.index);
      setSpinning(true);
      setWonIdx(null);
      setBanner(null);
      sfx.open();

      const target = 360 - (res.index * W_SEG + W_SEG / 2);
      setAngle((prev) => prev - (prev % 360) + 360 * 6 + target);

      window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setSpinning(false);
        setWonIdx(res.index);
        if (sDef.jackpot) sfx.bigCatch();
        else sfx.coin();
        toast(res.text, 'ok');
        setBanner({
          title: sDef.jackpot ? 'NỔ HŨ KHO BÁU VÀNG!' : sDef.shortName,
          detail: info.detail,
          emoji: sDef.emoji,
          rarity: sDef.jackpot ? 'SSR' : 'SR',
          jackpot: Boolean(sDef.jackpot),
        });
      }, 3600);
      return;
    }

    // Vòng Quay Kho Báu (chỉ Cần Hiếm R / SR / SSR — 2.2%)
    const res = apply((st, t) => spinMythicWheel(st, t, payWith));
    if (!res) return;
    persistAll();
    setSpinning(true);
    setWonIdx(null);
    setBanner(null);
    sfx.open();

    const target = 360 - (res.index * W_SEG + W_SEG / 2);
    setAngle((prev) => prev - (prev % 360) + 360 * 6 + target);

    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      setSpinning(false);
      setWonIdx(res.index);
      if (res.isJackpot || res.rarity === 'SSR') sfx.bigCatch();
      else if (res.rodId || res.rarity === 'SR') sfx.levelUp();
      else sfx.coin();
      toast(res.text, 'ok');
      const winPrefix = res.rodId
        ? res.rarity === 'SSR'
          ? '🏆 TRÚNG CẦN CỰC HIẾM [SSR]: '
          : res.rarity === 'SR'
            ? '✨ TRÚNG CẦN SIÊU HIẾM [SR]: '
            : '🎣 TRÚNG CẦN HIẾM [R]: '
        : '';
      setBanner({
        title: `${winPrefix}${res.label}`,
        detail: res.detail,
        emoji: res.emoji,
        rarity: res.rarity,
        rodId: res.rodId,
        jackpot: Boolean(res.isJackpot || res.rodId),
      });
    }, 3600);
  };

  const canAfford =
    mode === 'classic'
      ? classicLeft > 0 && (classicFree || (payWith === 'tokens' ? tokens >= WHEEL_COST_TOKENS : g.gems >= WHEEL_COST_GEMS))
      : payWith === 'tokens'
        ? tokens >= MYTHIC_WHEEL_COST_TOKENS
        : g.gems >= MYTHIC_WHEEL_COST_GEMS;

  return (
    <div className={`emg-wrap ${mode === 'treasure' ? 'is-treasure' : 'is-classic'}`}>
      <style>{EVENT_MINIGAMES_CSS}</style>

      {/* Thanh chọn chế độ + đơn vị thanh toán */}
      <div className="emg-top-bar">
        <div className="emg-mode-tabs">
          <button
            type="button"
            className={`emg-mode-btn treasure ${mode === 'treasure' ? 'on' : ''}`}
            onClick={() => switchMode('treasure')}
          >
            <span className="emg-m-ico">💎</span>
            <div>
              <b>Vòng Quay Kho Báu</b>
              <small>Cần Hiếm R · SR · SSR ({EVENT_WHEEL_ROD_RATES.totalRodPct}%)</small>
            </div>
          </button>
          <button
            type="button"
            className={`emg-mode-btn classic ${mode === 'classic' ? 'on' : ''}`}
            onClick={() => switchMode('classic')}
          >
            <span className="emg-m-ico">🎡</span>
            <div>
              <b>Vòng Quay Thường</b>
              <small>{classicFree ? '✨ Có 1 lượt FREE hôm nay!' : `Còn ${classicLeft}/${WHEEL_MAX_SPINS} lượt hôm nay`}</small>
            </div>
          </button>
        </div>

        <div className="emg-pay-toggle">
          <span>Dùng:</span>
          <button
            type="button"
            className={payWith === 'tokens' ? 'on' : ''}
            onClick={() => { sfx.click(); setPayWith('tokens'); }}
          >
            🎫 Xu ({fmt(tokens)})
          </button>
          <button
            type="button"
            className={payWith === 'gems' ? 'on' : ''}
            onClick={() => { sfx.click(); setPayWith('gems'); }}
          >
            💎 KC ({fmt(g.gems)})
          </button>
        </div>
      </div>

      {/* Sân khấu 2 cột: Bánh xe tinh xảo + Kệ Cần Hiếm & Bảng Tỉ Lệ */}
      <div className="emg-wheel-grid">
        {/* TRÁI: BÁNH XE TRÊN SÂN KHẤU CUNG ĐIỆN ĐÈN LỒNG + TIA SÁNG XOAY */}
        <div className="emg-wheel-col">
          <div className="emg-stage-scenery is-wheel" aria-hidden="true" />
          <div className="emg-stage-scrim is-wheel" aria-hidden="true" />
          <div className="emg-spark-layer is-gold" aria-hidden="true">
            <span style={{ left: '14%', animationDelay: '0s', animationDuration: '6.8s' }} />
            <span style={{ left: '34%', animationDelay: '-2.1s', animationDuration: '8.2s' }} />
            <span style={{ left: '66%', animationDelay: '-3.5s', animationDuration: '7.1s' }} />
            <span style={{ left: '84%', animationDelay: '-1.3s', animationDuration: '6.4s' }} />
            <span style={{ left: '50%', animationDelay: '-4.6s', animationDuration: '7.9s' }} />
          </div>
          <div className="emg-wheel-head-pill">
            {mode === 'treasure' ? (
              <span>⚖️ Tỉ lệ Cần Hiếm: <b>{EVENT_WHEEL_ROD_RATES.totalRodPct}%</b> · Nguyên liệu <b>{resourcePct}%</b></span>
            ) : (
              <span>✨ 1 lượt <b>FREE</b> mỗi ngày · Làm mới 00:00</span>
            )}
          </div>

          <div className={`emg-wheel-stage ${spinning ? 'is-spin' : ''}`}>
            <div className="emg-wheel-rays" aria-hidden="true" />
            <div className="emg-wheel-aura" aria-hidden="true" />
            <div className="emg-pointer" aria-hidden="true">
              <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
                <path d="M14 25L4 6.5C3.4 5.4 4.2 4 5.5 4H22.5C23.8 4 24.6 5.4 24 6.5L14 25Z" fill="#fde047" stroke="#78350f" strokeWidth="2" />
                <circle cx="14" cy="9" r="3" fill="#fffbeb" />
              </svg>
            </div>

            <svg className="emg-svg" viewBox="0 0 340 340" aria-label="Bánh xe Vòng Quay Sự Kiện">
              <defs>
                <linearGradient id={`rim_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef9c3" />
                  <stop offset="48%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor={mode === 'treasure' ? '#38bdf8' : '#b45309'} />
                </linearGradient>
                <radialGradient id={`bezel_${uid}`} cx="50%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#16294a" />
                  <stop offset="100%" stopColor="#060d1f" />
                </radialGradient>
                {SLICE_PATHS.map((s) => (
                  <linearGradient key={s.i} id={`sg_${uid}_${s.i}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={palettes[s.i].top} />
                    <stop offset="100%" stopColor={palettes[s.i].bot} />
                  </linearGradient>
                ))}
              </defs>

              {/* Khung ngoài viền vàng ánh kim */}
              <circle cx={W_CENTER} cy={W_CENTER} r="165" fill={`url(#bezel_${uid})`} stroke={`url(#rim_${uid})`} strokeWidth="4.2" />
              <circle cx={W_CENTER} cy={W_CENTER} r="143" fill="#040b18" stroke="rgba(254, 240, 138, 0.52)" strokeWidth="1.6" />

              {W_BULBS.map((b, idx) => (
                <circle
                  key={idx}
                  cx={b.cx}
                  cy={b.cy}
                  r="3.6"
                  fill={b.even ? '#fef08a' : mode === 'treasure' ? '#7dd3fc' : '#fcd34d'}
                  className={`emg-bulb ${b.even ? 'a' : 'b'}`}
                />
              ))}

              <g
                className="emg-disk"
                style={{
                  transform: `rotate(${angle}deg)`,
                  transformOrigin: `${W_CENTER}px ${W_CENTER}px`,
                }}
              >
                {SLICE_PATHS.map((s) => {
                  const info = slicesData[s.i];
                  const isWin = wonIdx === s.i && !spinning;
                  return (
                    <g key={s.i}>
                      <path
                        d={s.d}
                        fill={`url(#sg_${uid}_${s.i})`}
                        stroke={isWin ? '#fef9c3' : info.isTopJackpot ? '#fde047' : 'rgba(253, 224, 71, 0.45)'}
                        strokeWidth={isWin ? '3.4' : info.isTopJackpot ? '2.2' : '1.4'}
                      />
                      <g transform={`rotate(${(s.i + 0.5) * W_SEG}, ${W_CENTER}, ${W_CENTER})`}>
                        <text x={W_CENTER} y={53} textAnchor="middle" dominantBaseline="central" fontSize={info.isTopJackpot ? '22' : '18'}>
                          {info.emoji}
                        </text>
                        <text
                          x={W_CENTER}
                          y={75}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="10"
                          fontWeight="900"
                          fill={info.isTopJackpot ? '#fef08a' : '#f8fafc'}
                          stroke="#020617"
                          strokeWidth="2.8"
                          paintOrder="stroke fill"
                        >
                          {info.top}
                        </text>
                        <text
                          x={W_CENTER}
                          y={91}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="8.4"
                          fontWeight="800"
                          fill={palettes[s.i].acc}
                          stroke="#020617"
                          strokeWidth="2.2"
                          paintOrder="stroke fill"
                        >
                          {info.sub}
                        </text>
                      </g>
                    </g>
                  );
                })}
                <circle cx={W_CENTER} cy={W_CENTER} r="41" fill="#07142b" stroke={`url(#rim_${uid})`} strokeWidth="2.8" />
                <circle cx={W_CENTER} cy={W_CENTER} r="35" fill="none" stroke="rgba(254, 240, 138, 0.35)" strokeWidth="1" strokeDasharray="3 3" />
              </g>
            </svg>

            <button
              type="button"
              className={`emg-hub ${mode === 'treasure' ? 'treasure' : ''}`}
              disabled={spinning || !canAfford}
              onClick={handleSpin}
            >
              <span>{spinning ? '✦' : mode === 'treasure' ? '💎' : classicFree ? '✨' : '🎡'}</span>
              <b>{spinning ? '...' : mode === 'classic' && classicFree ? 'FREE' : 'QUAY'}</b>
            </button>
          </div>

          <button
            type="button"
            className={`emg-cta ${mode === 'treasure' ? 'treasure' : 'classic'}`}
            disabled={spinning || !canAfford}
            onClick={handleSpin}
          >
            {spinning
              ? '🌀 Đang quay vòng định mệnh…'
              : mode === 'classic'
                ? classicLeft <= 0
                  ? 'Hết 6/6 lượt hôm nay — hẹn 00:00!'
                  : classicFree
                    ? '✨ QUAY MIỄN PHÍ NGAY (1/1)'
                    : `🎡 QUAY TIẾP (${payWith === 'tokens' ? `🎫 ${WHEEL_COST_TOKENS} Xu` : `💎 ${WHEEL_COST_GEMS} KC`})`
                : `💎 QUAY KHO BÁU (${payWith === 'tokens' ? `🎫 ${MYTHIC_WHEEL_COST_TOKENS} Xu` : `💎 ${MYTHIC_WHEEL_COST_GEMS} KC`})`}
          </button>

          <p className="emg-wheel-foot">
            {mode === 'treasure'
              ? '+15⭐ Điểm Vé mỗi lượt · Ưu tiên mở Cần chưa sở hữu'
              : `Đã quay ${usedClassic}/${WHEEL_MAX_SPINS} lượt hôm nay · Cộng quà thẳng vào túi`}
          </p>
        </div>

        {/* PHẢI: KẾT QUẢ + KỆ TRƯNG BÀY CẦN HIẾM + BẢNG TỈ LỆ MINH BẠCH */}
        <div className="emg-side-col">
          {banner && (
            <div
              className={`emg-win ${banner.jackpot ? 'is-jp' : ''}`}
              style={{ ['--wc' as string]: RARITY_COLOR[banner.rarity] } as CSSProperties}
            >
              {banner.rodId ? (
                <div className="emg-win-rod">
                  <RodVisual rodId={banner.rodId} rarity={banner.rarity} width={104} height={36} animated />
                </div>
              ) : (
                <span className="emg-win-ico">{banner.emoji}</span>
              )}
              <div>
                <small>{banner.jackpot ? '🌟 TRÚNG THƯỞNG NỔI BẬT!' : '✨ ĐÃ NHẬN VÀO TÚI'}</small>
                <b>{banner.title}</b>
                <p>{banner.detail}</p>
              </div>
            </div>
          )}

          {/* Kệ Trưng Bày Cần Hiếm & Bảng Tỉ Lệ Chống Lạm Phát */}
          {mode === 'treasure' && (
            <div className="emg-showcase-box">
              <div className="emg-sb-head">
                <div className="emg-sb-title">
                  <span className="emg-badge treasure">💎 KỆ CẦN HIẾM SỰ KIỆN · R / SR / SSR</span>
                  <span className="emg-rate-chip">Tổng tỉ lệ Cần: <b>{EVENT_WHEEL_ROD_RATES.totalRodPct}%</b></span>
                </div>
                <span className="emg-pity-tag">
                  🎲 Thuần ngẫu nhiên · Không bảo hiểm
                </span>
              </div>

              {/* Thanh lọc bậc Cần + Tỉ lệ minh bạch */}
              <div className="emg-tier-pills" role="tablist" aria-label="Xem danh sách Cần Hiếm theo bậc">
                <button
                  type="button"
                  role="tab"
                  aria-selected={rodFilter === 'featured'}
                  className={`emg-tp ${rodFilter === 'featured' ? 'on' : ''}`}
                  onClick={() => { sfx.click(); setRodFilter('featured'); }}
                >
                  ✨ Nổi Bật
                </button>
                {[...EVENT_WHEEL_ROD_RATES.tiers].reverse().map((t) => (
                  <button
                    key={t.rarity}
                    type="button"
                    role="tab"
                    aria-selected={rodFilter === t.rarity}
                    className={`emg-tp ${rodFilter === t.rarity ? 'on' : ''}`}
                    style={{ ['--tc' as string]: RARITY_COLOR[t.rarity] } as CSSProperties}
                    onClick={() => { sfx.click(); setRodFilter(t.rarity); }}
                  >
                    <i className="emg-tp-dot" />
                    <span>[{t.rarity}]</span>
                    <b>{t.chancePct}%</b>
                  </button>
                ))}
              </div>

              {/* Kệ trưng bày <RodVisual> */}
              <div className={`emg-rod-shelf cols-${Math.min(4, Math.max(2, showcaseItems.length))}`}>
                {showcaseItems.map(({ rodId, rarity, pct }) => {
                  const rod = ROD_BY_ID[rodId];
                  const owned = g.fishingGear?.rods?.includes(rodId);
                  if (!rod) return null;
                  const rc = RARITY_COLOR[rarity] ?? '#38bdf8';
                  return (
                    <div
                      key={rodId}
                      className={`emg-rod-card ${owned ? 'owned' : ''}`}
                      style={{ ['--rc' as string]: rc } as CSSProperties}
                    >
                      <span className="emg-rc-rar">{rarity} · {pct}%</span>
                      <div className="emg-rc-vis">
                        <RodVisual rodId={rodId} rarity={rarity} width={86} height={30} animated={!owned} />
                      </div>
                      <b>{rod.name.replace(/^Cần\s+/i, '')}</b>
                      <small>{owned ? '✓ Đã sở hữu' : RARITY_TIER_TITLE[rarity]}</small>
                    </div>
                  );
                })}
              </div>

              <p className="emg-pity-note">
                Quay thuần ngẫu nhiên không tích bảo hiểm — cần càng VIP tỉ lệ rơi càng thấp (trùng quy đổi 💎 &amp; 🐚). <b>{resourcePct}%</b> còn lại rơi vật liệu rèn cần, sò biển &amp; mồi xịn.
              </p>
            </div>
          )}

          {/* Bảng 8 Ô Phần Thưởng */}
          <div className="emg-legend">
            <div className="emg-lg-head">
              <b>🏆 8 Ô Phần Thưởng {mode === 'treasure' ? 'Vòng Quay Kho Báu' : 'Vòng Quay Thường'}</b>
              <small>{mode === 'treasure' ? 'Tỉ lệ công khai · Không lạm phát' : 'Làm mới lượt Free lúc 00:00'}</small>
            </div>
            <div className="emg-lg-grid">
              {slicesData.map((s, idx) => (
                <div
                  key={idx}
                  className={`emg-lg-cell ${s.isTopJackpot ? 'is-jp' : ''} ${wonIdx === idx && !spinning ? 'is-hit' : ''}`}
                  style={{ ['--lc' as string]: RARITY_COLOR[s.rarity] ?? s.color } as CSSProperties}
                >
                  <span className="emg-lg-ico">{s.emoji}</span>
                  <div className="emg-lg-copy">
                    <div className="emg-lg-row">
                      <b>{s.top}</b>
                      {s.weightPct !== null && <em className="emg-lg-pct">{s.weightPct}%</em>}
                    </div>
                    <small>{s.detail}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Lịch sử quay gần nhất */}
          {mode === 'treasure' && mw.history && mw.history.length > 0 && (
            <div className="emg-hist">
              <span>📜 Gần nhất:</span>
              <div className="emg-hist-chips">
                {mw.history.slice(0, 4).map((h, i) => (
                  <em key={`${h.at}_${i}`} style={{ color: RARITY_COLOR[h.rarity] ?? '#fde047' }}>
                    [{safeRarityTag(h.rarity)}] {h.label}
                  </em>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 🃏 2. SỰ KIỆN LẬT THẺ BÁU VẬT 3×3 (BÀN KHO BÁU HIẾM 3×3 & BÀN THƯỜNG 3×3)
// ============================================================================

export function CardFlipEventStage() {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const act = useGame((s) => s.act);
  const toast = useGame((s) => s.toast);

  const [tier, setTier] = useState<CardFlipTier>('mythic');
  const [payWith, setPayWith] = useState<'tokens' | 'gems'>('tokens');
  const [lastFlip, setLastFlip] = useState<{
    label: string;
    detail: string;
    emoji: string;
    rarity: RodRarity;
    rodId?: string;
    isGrand: boolean;
  } | null>(null);

  useEffect(() => {
    if (!g.cardFlip) {
      apply((st) => {
        ensureCardFlipState(st, Date.now());
      });
    }
  }, [g.cardFlip, apply]);

  const cf = g.cardFlip;
  const freeClassic = cardFlipFreeReady(g, now);
  const board = tier === 'mythic' ? cf?.mythicBoard : cf?.classicBoard;
  const tokens = g.eventPass?.tokens ?? 0;
  const flippedCount = board ? board.slots.filter((s) => s.flipped).length : 0;
  const freeShuffle = Boolean(board && (board.grandFound || flippedCount >= 9));

  const flipCostTokens = tier === 'mythic' ? CARD_FLIP_MYTHIC_TOKENS : CARD_FLIP_CLASSIC_TOKENS;
  const flipCostGems = tier === 'mythic' ? CARD_FLIP_MYTHIC_GEMS : CARD_FLIP_CLASSIC_GEMS;
  const isFreeNext = tier === 'classic' && freeClassic;

  const rateInfo = CARD_FLIP_ROD_RATES[tier];
  const classicRates = CARD_FLIP_ROD_RATES.classic;
  const rareRates = CARD_FLIP_ROD_RATES.mythic;

  const handleFlip = (slotIdx: number) => {
    const res = apply((st, t) => flipMysteryCard(st, tier, slotIdx, t, payWith));
    if (!res) return;
    persistAll();
    if (res.rodId && res.rarity === 'SSR') sfx.bigCatch();
    else if (res.isGrand || res.rodId || res.rarity === 'SR') sfx.levelUp();
    else sfx.coin();
    toast(res.text, 'ok');
    setLastFlip({
      label: res.label,
      detail: res.detail,
      emoji: res.emoji,
      rarity: res.rarity,
      rodId: res.rodId,
      isGrand: res.isGrand,
    });
  };

  const handleShuffle = () => {
    const res = apply((st, t) => shuffleCardFlipBoard(st, tier, t));
    if (!res) return;
    sfx.open();
    persistAll();
    toast(res.msg, 'ok');
    setLastFlip(null);
  };

  const totalFlips = cf?.totalFlips ?? 0;
  const claimedMiles = cf?.claimedMilestones ?? [];

  // Danh sách Cần hiếm trưng bày trực tiếp từ CARD_FLIP_ROD_RATES[tier].tiers
  const showcaseRods = useMemo(() => {
    const out: { rodId: string; rarity: 'R' | 'SR' | 'SSR'; pct: number }[] = [];
    for (const entry of [...rateInfo.tiers].reverse()) {
      for (const rid of entry.pool) {
        out.push({ rodId: rid, rarity: entry.rarity, pct: entry.chancePct });
      }
    }
    return out;
  }, [rateInfo]);

  return (
    <div className={`emg-wrap ${tier === 'mythic' ? 'is-treasure' : 'is-classic'}`}>
      <style>{EVENT_MINIGAMES_CSS}</style>

      {/* Thanh chọn Bàn + Đơn vị thanh toán */}
      <div className="emg-top-bar">
        <div className="emg-mode-tabs">
          <button
            type="button"
            className={`emg-mode-btn treasure ${tier === 'mythic' ? 'on' : ''}`}
            onClick={() => { sfx.click(); setTier('mythic'); setLastFlip(null); }}
          >
            <span className="emg-m-ico">💎</span>
            <div>
              <b>Bàn Kho Báu Hiếm 3×3</b>
              <small>Cần SR · SSR ({rareRates.totalRodPct}%/lá) · Thuần ngẫu nhiên</small>
            </div>
          </button>
          <button
            type="button"
            className={`emg-mode-btn classic ${tier === 'classic' ? 'on' : ''}`}
            onClick={() => { sfx.click(); setTier('classic'); setLastFlip(null); }}
          >
            <span className="emg-m-ico">🃏</span>
            <div>
              <b>Bàn Thường 3×3</b>
              <small>
                {freeClassic
                  ? '✨ 1 lượt lật FREE hôm nay!'
                  : `Cần Hiếm [R] (${classicRates.totalRodPct}%/lá) & Vật liệu`}
              </small>
            </div>
          </button>
        </div>

        <div className="emg-pay-toggle">
          <span>Lật bằng:</span>
          <button
            type="button"
            className={payWith === 'tokens' ? 'on' : ''}
            onClick={() => { sfx.click(); setPayWith('tokens'); }}
          >
            🎫 Xu ({fmt(tokens)})
          </button>
          <button
            type="button"
            className={payWith === 'gems' ? 'on' : ''}
            onClick={() => { sfx.click(); setPayWith('gems'); }}
          >
            💎 KC ({fmt(g.gems)})
          </button>
        </div>
      </div>

      {/* Sân khấu 2 cột: Bàn 9 lá bài + Kệ Cần Hiếm & Mốc Tích Lũy */}
      <div className="cf-grid">
        {/* TRÁI: BÀN 3×3 TƯƠNG TÁC TRONG THỦY CUNG NGỌC TRAI */}
        <div className="cf-board-col">
          <div className="emg-stage-scenery is-pearl" aria-hidden="true" />
          <div className="emg-stage-scrim is-pearl" aria-hidden="true" />
          <div className="emg-spark-layer is-bubble" aria-hidden="true">
            <span style={{ left: '12%', animationDelay: '0s', animationDuration: '7.6s' }} />
            <span style={{ left: '30%', animationDelay: '-2.8s', animationDuration: '9.1s' }} />
            <span style={{ left: '54%', animationDelay: '-1.5s', animationDuration: '6.9s' }} />
            <span style={{ left: '74%', animationDelay: '-4.2s', animationDuration: '8.3s' }} />
            <span style={{ left: '88%', animationDelay: '-3.1s', animationDuration: '7.2s' }} />
          </div>
          <div className="cf-board-head">
            <div className="cf-bh-copy">
              <span className={`emg-badge ${tier === 'mythic' ? 'treasure' : 'classic'}`}>
                {tier === 'mythic' ? '💎 BÀN KHO BÁU HIẾM · 9 LÁ' : '🃏 BÀN THƯỜNG · 9 LÁ'}
              </span>
              <p className="cf-board-sub">
                {board?.grandFound
                  ? '🎉 Đã mở trúng Ô Đại Thưởng! Bấm Tráo Bàn Mới miễn phí.'
                  : isFreeNext
                    ? '✨ Chọn 1 trong 9 lá bài úp để lật MIỄN PHÍ hôm nay!'
                    : `Bấm vào 1 lá úp bất kỳ (${payWith === 'tokens' ? `🎫 ${flipCostTokens} Xu` : `💎 ${flipCostGems} KC`} / lá)`}
              </p>
            </div>
            <button
              type="button"
              className={`cf-shuffle-btn ${freeShuffle ? 'is-free' : ''}`}
              onClick={handleShuffle}
            >
              🔄 {freeShuffle ? 'Tráo Mới (FREE)' : `Tráo Mới (${fmt(CARD_FLIP_SHUFFLE_GOLD[tier])}🪙)`}
            </button>
          </div>

          <div className="cf-cards-3x3">
            {(board?.slots ?? Array.from({ length: 9 }, (_, i): CardFlipSlotState => ({ index: i, flipped: false }))).map((slot) => {
              const rc = slot.rarity ? RARITY_COLOR[slot.rarity] : '#38bdf8';
              const tagNum = String(slot.index + 1).padStart(2, '0');
              return (
                <button
                  key={`${board?.boardId ?? 1}_${slot.index}`}
                  type="button"
                  disabled={slot.flipped}
                  className={`cf-card ${slot.flipped ? 'is-flipped' : ''} ${slot.isGrand ? 'is-grand' : ''} ${tier === 'mythic' ? 'is-rare-board' : ''}`}
                  style={{ ['--cc' as string]: rc, ['--ci' as string]: slot.index } as CSSProperties}
                  onClick={() => handleFlip(slot.index)}
                >
                  <div className="cf-card-inner">
                    {/* MẶT ÚP HOA VĂN ÁNH KIM */}
                    <div className="cf-face cf-back">
                      <span className="cf-back-frame" aria-hidden="true" />
                      <span className="cf-back-num">{tagNum}</span>
                      <span className="cf-back-sigil">{tier === 'mythic' ? '❖' : '✦'}</span>
                      <small className={`cf-back-cost ${isFreeNext ? 'is-free' : ''}`}>
                        {isFreeNext ? 'FREE' : payWith === 'tokens' ? `${flipCostTokens}🎫` : `${flipCostGems}💎`}
                      </small>
                    </div>

                    {/* MẶT NGỬA ĐÃ MỞ */}
                    <div className="cf-face cf-front">
                      {slot.rarity && (
                        <span className="cf-front-rar">
                          {slot.isGrand ? '★ ĐẠI THƯỞNG' : safeRarityTag(slot.rarity)}
                        </span>
                      )}
                      {slot.rodId ? (
                        <RodVisual rodId={slot.rodId} rarity={slot.rarity ?? 'SR'} width={82} height={30} animated />
                      ) : (
                        <span className="cf-front-ico">{slot.emoji ?? '🎁'}</span>
                      )}
                      <b className="cf-front-lbl">{slot.label ?? 'Phần thưởng'}</b>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="cf-board-foot">
            <span>Đã lật bàn này: <b>{flippedCount}/9</b> lá</span>
            <span>Mỗi bàn ẩn đúng <b>1 Ô Đại Thưởng</b> ({rateInfo.grandSlotPct}%/lá)</span>
          </div>
        </div>

        {/* PHẢI: KỆ CẦN HIẾM + TỈ LỆ MINH BẠCH + MỐC 10/25/50 */}
        <div className="emg-side-col">
          {lastFlip && (
            <div
              className={`emg-win ${lastFlip.isGrand ? 'is-jp' : ''}`}
              style={{ ['--wc' as string]: RARITY_COLOR[lastFlip.rarity] } as CSSProperties}
            >
              {lastFlip.rodId ? (
                <div className="emg-win-rod">
                  <RodVisual rodId={lastFlip.rodId} rarity={lastFlip.rarity} width={100} height={34} animated />
                </div>
              ) : (
                <span className="emg-win-ico">{lastFlip.emoji}</span>
              )}
              <div>
                <small>{lastFlip.isGrand ? '🌟 MỞ TRÚNG Ô ĐẠI THƯỞNG!' : '✨ ĐÃ LẬT THẺ'}</small>
                <b>{lastFlip.label}</b>
                <p>{lastFlip.detail}</p>
              </div>
            </div>
          )}

          {/* Kệ Trưng Bày Cần Hiếm & Tỉ Lệ Minh Bạch */}
          <div className="emg-showcase-box">
            <div className="emg-sb-head">
              <div className="emg-sb-title">
                <span className={`emg-badge ${tier === 'mythic' ? 'treasure' : 'classic'}`}>
                  {tier === 'mythic' ? '💎 CẦN HIẾM BÀN KHO BÁU · SR / SSR' : '🃏 CẦN HIẾM BÀN THƯỜNG · R'}
                </span>
                <span className="emg-rate-chip">Tỉ lệ Cần: <b>{rateInfo.totalRodPct}%/lá</b></span>
              </div>
              <span className="emg-pity-tag">
                🎲 Thuần ngẫu nhiên
              </span>
            </div>

            {/* Thanh tỉ lệ chi tiết */}
            <div className="emg-rate-row">
              {[...rateInfo.tiers].reverse().map((t) => (
                <span
                  key={t.rarity}
                  className="emg-rate-pill"
                  style={{ ['--rc' as string]: RARITY_COLOR[t.rarity] } as CSSProperties}
                >
                  <i />
                  {t.label}: <b>{t.chancePct}%/lá</b>
                </span>
              ))}
              <span className="emg-rate-pill is-chest">
                🎁 Rương Đại Thưởng ({rateInfo.grandChestPct}% ô ĐT): <b>{rateInfo.grandChestSummary}</b>
              </span>
            </div>

            {/* Kệ trưng bày <RodVisual> */}
            <div className={`emg-rod-shelf cols-3`}>
              {showcaseRods.map(({ rodId, rarity, pct }) => {
                const rod = ROD_BY_ID[rodId];
                const owned = g.fishingGear?.rods?.includes(rodId);
                if (!rod) return null;
                const rc = RARITY_COLOR[rarity] ?? '#38bdf8';
                return (
                  <div
                    key={rodId}
                    className={`emg-rod-card ${owned ? 'owned' : ''}`}
                    style={{ ['--rc' as string]: rc } as CSSProperties}
                  >
                    <span className="emg-rc-rar">{rarity} · {pct}%</span>
                    <div className="emg-rc-vis">
                      <RodVisual rodId={rodId} rarity={rarity} width={84} height={28} animated={!owned} />
                    </div>
                    <b>{rod.name.replace(/^Cần\s+/i, '')}</b>
                    <small>{owned ? '✓ Đã sở hữu' : RARITY_TIER_TITLE[rarity]}</small>
                  </div>
                );
              })}
            </div>

            <p className="emg-pity-note">
              Mở Ô Đại Thưởng có <b>{100 - rateInfo.grandChestPct}%</b> ra Cần Hiếm (~<b>{rateInfo.totalRodPct}%/lá</b>) &amp; <b>{rateInfo.grandChestPct}%</b> ra Rương Kho Báu. Quay thuần ngẫu nhiên không tích bảo hiểm — cần càng VIP càng hiếm!
            </p>
          </div>

          {/* 3 Mốc Quà Tích Lũy 10 / 25 / 50 Lá */}
          <div className="emg-legend">
            <div className="emg-lg-head">
              <b>🎁 Quà Tích Lũy Lật Thẻ ({CARD_FLIP_MILESTONES.map((m) => m.flipsReq).join(' / ')} Lá)</b>
              <small>Đã lật tổng: <b style={{ color: '#fde047' }}>{totalFlips}</b> lá</small>
            </div>
            <div className="cf-miles-row">
              {CARD_FLIP_MILESTONES.map((m, idx) => {
                const claimed = claimedMiles.includes(idx);
                const ready = !claimed && totalFlips >= m.flipsReq;
                return (
                  <button
                    key={m.flipsReq}
                    type="button"
                    disabled={!ready}
                    className={`cf-mile-card ${claimed ? 'done' : ready ? 'ready' : ''}`}
                    onClick={() => {
                      if (act((st, t) => claimCardFlipMilestone(st, idx, t))) {
                        sfx.levelUp();
                        persistAll();
                      }
                    }}
                  >
                    <span className="cf-m-req">{m.label}</span>
                    <b>{rewardText(m.reward)}</b>
                    <em>{claimed ? '✓ Đã nhận' : ready ? '🎁 Nhận ngay!' : `${totalFlips}/${m.flipsReq} lá`}</em>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 🎨 TWILIGHT OCEAN GLASS + HONEY GOLD MINIGAME STYLES (100% RESPONSIVE)
// ============================================================================

const EVENT_MINIGAMES_CSS = `
.emg-wrap {
  display: flex;
  flex-direction: column;
  gap: 13px;
  color: #e2e8f0;
  min-width: 0;
}
.emg-wrap * { box-sizing: border-box; }

.emg-top-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.emg-mode-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  min-width: 0;
}
.emg-mode-btn {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 13px;
  border-radius: 13px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(9, 19, 39, 0.82);
  color: #cbd5e1;
  text-align: left;
  cursor: pointer;
  transition: all 0.16s ease;
}
.emg-mode-btn:hover {
  border-color: rgba(250, 204, 21, 0.42);
  background: rgba(14, 27, 54, 0.94);
}
.emg-m-ico { font-size: 20px; line-height: 1; flex-shrink: 0; }
.emg-mode-btn b { display: block; font-size: 12.8px; font-weight: 900; color: #f8fafc; }
.emg-mode-btn small { display: block; font-size: 10.8px; color: #94a3b8; margin-top: 1px; }
.emg-mode-btn.treasure.on {
  border-color: rgba(250, 204, 21, 0.72);
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.22), rgba(14, 116, 144, 0.26));
  box-shadow: 0 0 22px rgba(245, 158, 11, 0.18), inset 0 1px 0 rgba(254, 249, 195, 0.28);
}
.emg-mode-btn.treasure.on small { color: #fde68a; }
.emg-mode-btn.classic.on {
  border-color: rgba(56, 189, 248, 0.72);
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.22), rgba(15, 118, 110, 0.24));
  box-shadow: 0 0 20px rgba(56, 189, 248, 0.18), inset 0 1px 0 rgba(186, 230, 253, 0.28);
}
.emg-mode-btn.classic.on small { color: #bae6fd; }

.emg-pay-toggle {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 7px;
  border-radius: 11px;
  background: rgba(5, 11, 24, 0.85);
  border: 1px solid rgba(250, 204, 21, 0.2);
  font-size: 11px;
  color: #94a3b8;
  flex-shrink: 0;
}
.emg-pay-toggle button {
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  font-size: 11.2px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.14s ease;
}
.emg-pay-toggle button.on {
  background: linear-gradient(135deg, rgba(250, 204, 21, 0.24), rgba(245, 158, 11, 0.16));
  border-color: rgba(250, 204, 21, 0.55);
  color: #fef08a;
}

/* ==================== BÁNH XE VÒNG QUAY ==================== */
.emg-wheel-grid {
  display: grid;
  grid-template-columns: minmax(276px, 336px) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}
.emg-wheel-col {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 14px;
  border-radius: 20px;
  background: #060f22;
  border: 1px solid rgba(250, 204, 21, 0.42);
  box-shadow: 0 18px 38px rgba(2, 8, 23, 0.56), inset 0 1px 0 rgba(254, 249, 195, 0.22);
}
.emg-wheel-col > *:not(.emg-stage-scenery):not(.emg-stage-scrim):not(.emg-spark-layer),
.cf-board-col > *:not(.emg-stage-scenery):not(.emg-stage-scrim):not(.emg-spark-layer) {
  position: relative;
  z-index: 3;
}

.emg-stage-scenery {
  position: absolute;
  inset: 0;
  background-size: cover;
  background-position: center 42%;
  pointer-events: none;
  z-index: 0;
  animation: emgSceneDrift 24s ease-in-out infinite alternate;
}
.emg-stage-scenery.is-wheel {
  background-image: url('./assets/events/stage_fortune_palace.jpg');
}
.emg-stage-scenery.is-pearl {
  background-image: url('./assets/events/stage_pearl_palace.jpg');
}
.emg-stage-scrim {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 1;
}
.emg-stage-scrim.is-wheel {
  background:
    radial-gradient(circle at 50% 42%, rgba(250, 204, 21, 0.16), rgba(4, 10, 24, 0.72) 66%, rgba(4, 9, 22, 0.92) 100%);
}
.emg-stage-scrim.is-pearl {
  background:
    radial-gradient(circle at 50% 15%, rgba(56, 189, 248, 0.16), rgba(4, 12, 28, 0.74) 68%, rgba(4, 10, 24, 0.92) 100%);
}

@keyframes emgSceneDrift {
  0% { transform: scale(1); }
  100% { transform: scale(1.07); }
}
@keyframes emgRaysSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
@keyframes emgSparkRise {
  0% { transform: translateY(16px) scale(0.5); opacity: 0; }
  20% { opacity: 0.9; }
  80% { opacity: 0.65; }
  100% { transform: translateY(-280px) scale(1.2); opacity: 0; }
}
@keyframes emgCardGlint {
  0%, 74% { transform: translateX(-160%) skewX(-24deg); opacity: 0; }
  84% { opacity: 0.55; }
  100% { transform: translateX(260%) skewX(-24deg); opacity: 0; }
}
@keyframes emgPopIn {
  0% { transform: scale(0.92); opacity: 0; }
  65% { transform: scale(1.02); opacity: 1; }
  100% { transform: scale(1); opacity: 1; }
}

.emg-spark-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  overflow: hidden;
}
.emg-spark-layer span {
  position: absolute;
  bottom: -10px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  animation-name: emgSparkRise;
  animation-timing-function: ease-in-out;
  animation-iteration-count: infinite;
}
.emg-spark-layer.is-gold span {
  background: radial-gradient(circle, #fffbeb 0%, #fde047 60%, transparent 100%);
  box-shadow: 0 0 10px rgba(253, 224, 71, 0.88);
}
.emg-spark-layer.is-bubble span {
  width: 7px;
  height: 7px;
  background: radial-gradient(circle at 35% 35%, rgba(255, 255, 255, 0.9), rgba(56, 189, 248, 0.35) 65%, transparent 100%);
  border: 1px solid rgba(186, 230, 253, 0.6);
  box-shadow: 0 0 8px rgba(56, 189, 248, 0.5);
}

.emg-wheel-head-pill {
  width: 100%;
  text-align: center;
  padding: 5.5px 10px;
  border-radius: 99px;
  background: rgba(3, 9, 22, 0.78);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(250, 204, 21, 0.32);
  font-size: 11px;
  color: #e2e8f0;
}
.emg-wheel-head-pill b { color: #fde68a; }

.emg-wheel-stage {
  position: relative;
  width: min(296px, 100%);
  aspect-ratio: 1;
  display: grid;
  place-items: center;
}
.emg-wheel-rays {
  position: absolute;
  inset: -26px;
  border-radius: 50%;
  background: repeating-conic-gradient(
    from 0deg,
    rgba(253, 224, 71, 0.14) 0deg 10deg,
    transparent 10deg 22.5deg
  );
  -webkit-mask-image: radial-gradient(circle, #000 32%, transparent 70%);
  mask-image: radial-gradient(circle, #000 32%, transparent 70%);
  animation: emgRaysSpin 26s linear infinite;
  pointer-events: none;
  transition: opacity 0.3s ease;
}
.emg-wheel-stage.is-spin .emg-wheel-rays {
  background: repeating-conic-gradient(
    from 0deg,
    rgba(253, 224, 71, 0.28) 0deg 10deg,
    rgba(56, 189, 248, 0.12) 10deg 22.5deg
  );
  animation-duration: 5.5s;
}
.emg-wheel-aura {
  position: absolute;
  inset: -12px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(250, 204, 21, 0.28), rgba(56, 189, 248, 0.16) 46%, transparent 72%);
  pointer-events: none;
  transition: transform 0.3s ease, opacity 0.3s ease;
}
.emg-wheel-stage.is-spin .emg-wheel-aura {
  transform: scale(1.09);
  background: radial-gradient(circle, rgba(250, 204, 21, 0.42), rgba(56, 189, 248, 0.22) 50%, transparent 72%);
}
.emg-pointer {
  position: absolute;
  top: -7px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 5;
  line-height: 1;
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.8));
}
.emg-svg {
  width: 100%;
  height: 100%;
  display: block;
  filter: drop-shadow(0 12px 24px rgba(0, 0, 0, 0.58));
}
.emg-disk {
  transition: transform 3.55s cubic-bezier(0.14, 0.84, 0.22, 1);
}
@keyframes emgBlink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.32; }
}
.emg-bulb.a { animation: emgBlink 1.2s infinite; }
.emg-bulb.b { animation: emgBlink 1.2s 0.6s infinite; }

.emg-hub {
  position: absolute;
  width: 66px;
  height: 66px;
  border-radius: 50%;
  border: 2.5px solid #fef9c3;
  background: radial-gradient(circle at 35% 28%, #38bdf8, #0369a1 75%);
  color: #ffffff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  cursor: pointer;
  z-index: 4;
  box-shadow: 0 0 22px rgba(56, 189, 248, 0.55), inset 0 2px 4px rgba(255, 255, 255, 0.45);
  transition: transform 0.15s ease, filter 0.15s ease;
}
.emg-hub.treasure {
  background: radial-gradient(circle at 35% 28%, #fde047, #d97706 68%, #92400e 100%);
  color: #1c1002;
  box-shadow: 0 0 26px rgba(250, 204, 21, 0.6), inset 0 2px 4px rgba(255, 255, 255, 0.65);
}
.emg-hub:hover:not(:disabled) { transform: scale(1.07); filter: brightness(1.06); }
.emg-hub:disabled { opacity: 0.55; cursor: default; }
.emg-hub span { font-size: 17px; line-height: 1; }
.emg-hub b { font-size: 10px; font-weight: 900; letter-spacing: 0.06em; }

.emg-cta {
  width: 100%;
  padding: 11px 14px;
  border-radius: 12px;
  border: 1px solid rgba(254, 249, 195, 0.5);
  font-size: 12.8px;
  font-weight: 900;
  cursor: pointer;
  transition: transform 0.14s ease, filter 0.14s ease;
}
.emg-cta.treasure {
  background: linear-gradient(135deg, #fef08a 0%, #f59e0b 100%);
  color: #1c1002;
  box-shadow: 0 8px 22px rgba(245, 158, 11, 0.34);
}
.emg-cta.classic {
  background: linear-gradient(135deg, #7dd3fc 0%, #0284c7 100%);
  color: #ffffff;
  border-color: rgba(186, 230, 253, 0.55);
  box-shadow: 0 8px 22px rgba(14, 165, 233, 0.3);
}
.emg-cta:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.06); }
.emg-cta:disabled { opacity: 0.48; cursor: not-allowed; }

.emg-wheel-foot {
  margin: 0;
  font-size: 10.8px;
  color: #94a3b8;
  text-align: center;
  line-height: 1.35;
}

/* ==================== CỘT PHẢI: KỆ CẦN & BẢNG TỈ LỆ ==================== */
.emg-side-col {
  display: flex;
  flex-direction: column;
  gap: 11px;
  min-width: 0;
}

.emg-win {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 14px;
  border-radius: 15px;
  background: linear-gradient(125deg, color-mix(in srgb, var(--wc, #fbbf24) 24%, rgba(10, 20, 42, 0.96)), rgba(6, 12, 27, 0.98));
  border: 1.5px solid var(--wc, #fbbf24);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.44);
  animation: emgPopIn 0.36s cubic-bezier(0.22, 1, 0.36, 1);
}
.emg-win.is-jp::after {
  content: '';
  position: absolute;
  top: -25%;
  bottom: -25%;
  left: 0;
  width: 38%;
  background: linear-gradient(90deg, transparent, rgba(254, 249, 195, 0.4), transparent);
  animation: emgCardGlint 3.4s ease-in-out infinite;
  pointer-events: none;
}
.emg-win.is-jp {
  box-shadow: 0 0 26px color-mix(in srgb, var(--wc, #fbbf24) 40%, transparent);
}
.emg-win-ico { font-size: 30px; flex-shrink: 0; }
.emg-win-rod { flex-shrink: 0; }
.emg-win small { display: block; font-size: 9.8px; font-weight: 900; color: #fde047; letter-spacing: 0.05em; }
.emg-win b { display: block; font-size: 13.8px; color: #ffffff; }
.emg-win p { margin: 2px 0 0; font-size: 11.4px; color: #cbd5e1; }

.emg-showcase-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 14px;
  border-radius: 16px;
  background:
    radial-gradient(circle at 90% 8%, rgba(250, 204, 21, 0.12), transparent 52%),
    linear-gradient(155deg, rgba(11, 22, 46, 0.94), rgba(6, 13, 28, 0.98));
  border: 1px solid rgba(250, 204, 21, 0.28);
  box-shadow: 0 10px 26px rgba(2, 8, 23, 0.36);
}
.emg-sb-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.emg-sb-title {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.emg-badge {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 9.8px;
  font-weight: 900;
  letter-spacing: 0.04em;
  white-space: nowrap;
}
.emg-badge.treasure {
  background: rgba(245, 158, 11, 0.2);
  color: #fef08a;
  border: 1px solid rgba(250, 204, 21, 0.52);
}
.emg-badge.classic {
  background: rgba(56, 189, 248, 0.18);
  color: #bae6fd;
  border: 1px solid rgba(56, 189, 248, 0.48);
}
.emg-rate-chip {
  padding: 2.5px 8px;
  border-radius: 999px;
  background: rgba(2, 8, 23, 0.72);
  border: 1px solid rgba(125, 211, 252, 0.28);
  font-size: 10.5px;
  color: #cbd5e1;
  font-weight: 700;
}
.emg-rate-chip b { color: #7dd3fc; }
.emg-pity-tag {
  font-size: 11px;
  color: #cbd5e1;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.emg-pity-tag b { color: #fde047; }

.emg-tier-pills {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.emg-tp {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4.5px 9px;
  border-radius: 9px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(5, 11, 24, 0.78);
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.14s ease;
}
.emg-tp:hover { border-color: var(--tc, #fde047); color: #ffffff; }
.emg-tp.on {
  border-color: var(--tc, #fde047);
  background: color-mix(in srgb, var(--tc, #fde047) 20%, rgba(7, 15, 32, 0.94));
  color: #ffffff;
}
.emg-tp-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--tc, #fde047);
}
.emg-tp b { color: #fef08a; font-variant-numeric: tabular-nums; }

.emg-rate-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.emg-rate-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 8px;
  border-radius: 8px;
  background: rgba(4, 10, 23, 0.78);
  border: 1px solid color-mix(in srgb, var(--rc, #7dd3fc) 40%, rgba(148, 163, 184, 0.2));
  font-size: 10.6px;
  color: #cbd5e1;
}
.emg-rate-pill i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--rc, #38bdf8);
  flex-shrink: 0;
}
.emg-rate-pill b { color: #fef08a; }
.emg-rate-pill.is-chest {
  border-color: rgba(148, 163, 184, 0.22);
  color: #94a3b8;
}
.emg-rate-pill.is-chest b { color: #e2e8f0; font-weight: 700; }

.emg-rod-shelf {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.emg-rod-shelf.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.emg-rod-shelf.cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.emg-rod-card {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 8px 6px;
  border-radius: 13px;
  background:
    radial-gradient(circle at 50% 25%, color-mix(in srgb, var(--rc, #38bdf8) 22%, transparent), rgba(4, 10, 22, 0.9) 70%);
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 44%, rgba(255, 255, 255, 0.1));
  text-align: center;
  min-width: 0;
  transition: transform 0.16s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}
.emg-rod-card:hover {
  transform: translateY(-2px);
  border-color: var(--rc, #fde047);
  box-shadow: 0 8px 20px color-mix(in srgb, var(--rc, #38bdf8) 24%, transparent);
}
.emg-rod-card.owned { border-color: rgba(52, 211, 153, 0.45); opacity: 0.82; }
.emg-rc-rar {
  font-size: 9px;
  font-weight: 900;
  color: var(--rc, #fde047);
  letter-spacing: 0.03em;
}
.emg-rc-vis {
  height: 32px;
  display: grid;
  place-items: center;
}
.emg-rod-card b {
  font-size: 11px;
  color: #f8fafc;
  line-height: 1.2;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.emg-rod-card small {
  font-size: 9.5px;
  color: #94a3b8;
  font-weight: 700;
}
.emg-rod-card.owned small { color: #6ee7b7; }

.emg-pity-wrap { display: flex; flex-direction: column; gap: 6px; }
.emg-pity-bar {
  height: 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.9);
  overflow: hidden;
  border: 1px solid rgba(250, 204, 21, 0.28);
}
.emg-pity-bar > div {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #38bdf8, #a855f7, #fde047);
  transition: width 0.3s ease;
}
.emg-pity-note {
  margin: 0;
  font-size: 11.2px;
  color: #cbd5e1;
  line-height: 1.44;
}
.emg-pity-note b { color: #fef08a; }

.emg-legend {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 13px;
  border-radius: 15px;
  background: rgba(8, 16, 34, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.emg-lg-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.emg-lg-head b { font-size: 12.6px; color: #f8fafc; }
.emg-lg-head small { font-size: 10.8px; color: #94a3b8; }
.emg-lg-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 7px;
}
.emg-lg-cell {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  border-radius: 10px;
  background: rgba(12, 23, 46, 0.72);
  border: 1px solid color-mix(in srgb, var(--lc, #38bdf8) 32%, transparent);
  min-width: 0;
}
.emg-lg-cell.is-jp {
  background: linear-gradient(125deg, rgba(245, 158, 11, 0.2), rgba(14, 116, 144, 0.22));
  border-color: rgba(250, 204, 21, 0.65);
}
.emg-lg-cell.is-hit {
  box-shadow: 0 0 14px color-mix(in srgb, var(--lc, #fde047) 55%, transparent);
}
.emg-lg-ico { font-size: 17px; flex-shrink: 0; }
.emg-lg-copy { flex: 1; min-width: 0; }
.emg-lg-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.emg-lg-cell b {
  font-size: 11.2px;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.emg-lg-pct {
  font-style: normal;
  font-size: 9.8px;
  font-weight: 900;
  color: #fde68a;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}
.emg-lg-cell small {
  display: block;
  font-size: 10.2px;
  color: #94a3b8;
  line-height: 1.25;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.emg-hist {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 11px;
  border-radius: 11px;
  background: rgba(5, 11, 24, 0.76);
  border: 1px solid rgba(148, 163, 184, 0.14);
  font-size: 11px;
  color: #94a3b8;
}
.emg-hist-chips { display: flex; gap: 8px; flex-wrap: wrap; }
.emg-hist-chips em { font-style: normal; font-weight: 800; }

/* ==================== LẬT THẺ BÁU VẬT 3×3 ==================== */
.cf-grid {
  display: grid;
  grid-template-columns: minmax(296px, 1.06fr) minmax(0, 1fr);
  gap: 14px;
  align-items: start;
}
.cf-board-col {
  position: relative;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 14px;
  border-radius: 20px;
  background: #061124;
  border: 1px solid rgba(125, 211, 252, 0.4);
  box-shadow: 0 18px 36px rgba(2, 8, 23, 0.52), inset 0 1px 0 rgba(186, 230, 253, 0.22);
}
.cf-board-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.cf-bh-copy { flex: 1; min-width: 180px; }
.cf-board-sub {
  margin: 5px 0 0;
  font-size: 11.4px;
  color: #cbd5e1;
  line-height: 1.4;
}
.cf-shuffle-btn {
  padding: 7px 11px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.32);
  background: rgba(15, 23, 42, 0.88);
  color: #e2e8f0;
  font-size: 11.2px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.14s ease, filter 0.14s ease;
}
.cf-shuffle-btn:hover { transform: translateY(-1px); filter: brightness(1.08); }
.cf-shuffle-btn.is-free {
  border-color: #34d399;
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.28), rgba(6, 95, 70, 0.5));
  color: #d1fae5;
}

.cf-cards-3x3 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.cf-card {
  position: relative;
  height: 114px;
  padding: 0;
  border: none;
  background: transparent;
  perspective: 900px;
  cursor: pointer;
}
.cf-card:disabled { cursor: default; }
.cf-card-inner {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}
.cf-card:not(.is-flipped):hover .cf-card-inner {
  transform: translateY(-3px) rotateY(8deg);
}
.cf-card.is-flipped .cf-card-inner {
  transform: rotateY(180deg);
}
.cf-face {
  position: absolute;
  inset: 0;
  border-radius: 14px;
  backface-visibility: hidden;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 8px;
}
.cf-back {
  overflow: hidden;
  background:
    radial-gradient(circle at 50% 35%, rgba(56, 189, 248, 0.26), transparent 62%),
    linear-gradient(148deg, rgba(19, 44, 84, 0.92) 0%, rgba(8, 20, 44, 0.96) 100%);
  border: 1.5px solid rgba(125, 211, 252, 0.52);
  box-shadow: inset 0 0 18px rgba(56, 189, 248, 0.16), 0 8px 20px rgba(0, 0, 0, 0.44);
  backdrop-filter: blur(6px);
}
.cf-back::after {
  content: '';
  position: absolute;
  top: -20%;
  bottom: -20%;
  left: 0;
  width: 44%;
  background: linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.24), transparent);
  animation: emgCardGlint 6.2s ease-in-out infinite;
  animation-delay: calc(var(--ci, 0) * 0.48s);
  pointer-events: none;
}
.cf-card:not(.is-flipped):hover .cf-back {
  border-color: #fde047;
  box-shadow: inset 0 0 22px rgba(250, 204, 21, 0.24), 0 10px 24px rgba(2, 8, 23, 0.56), 0 0 18px rgba(250, 204, 21, 0.3);
}
.cf-card.is-rare-board .cf-back {
  background:
    radial-gradient(circle at 50% 32%, rgba(250, 204, 21, 0.26), transparent 60%),
    linear-gradient(148deg, rgba(31, 44, 86, 0.94) 0%, rgba(16, 22, 56, 0.96) 52%, rgba(10, 16, 38, 0.98) 100%);
  border-color: rgba(250, 204, 21, 0.64);
  box-shadow: inset 0 0 22px rgba(250, 204, 21, 0.18), 0 8px 22px rgba(0, 0, 0, 0.5);
}
.cf-back-frame {
  position: absolute;
  inset: 5px;
  border-radius: 10px;
  border: 1px dashed rgba(254, 240, 138, 0.26);
  pointer-events: none;
}
.cf-back-num {
  position: absolute;
  top: 7px;
  left: 9px;
  font-size: 9.5px;
  font-weight: 800;
  color: rgba(226, 232, 240, 0.48);
  font-variant-numeric: tabular-nums;
}
.cf-back-sigil {
  font-size: 27px;
  line-height: 1;
  color: #fde68a;
  filter: drop-shadow(0 0 10px rgba(253, 224, 71, 0.5));
}
.cf-back-cost {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.7);
  border: 1px solid rgba(250, 204, 21, 0.32);
  color: #fef08a;
  font-size: 10px;
  font-weight: 900;
}
.cf-back-cost.is-free {
  background: rgba(16, 185, 129, 0.26);
  border-color: rgba(52, 211, 153, 0.68);
  color: #a7f3d0;
}

.cf-front {
  transform: rotateY(180deg);
  background: linear-gradient(155deg, color-mix(in srgb, var(--cc, #38bdf8) 22%, #0a1630), #060e20);
  border: 1.5px solid var(--cc, #38bdf8);
  text-align: center;
}
.cf-card.is-grand .cf-front {
  box-shadow: 0 0 22px color-mix(in srgb, var(--cc, #fbbf24) 50%, transparent);
}
.cf-front-rar {
  font-size: 8.8px;
  font-weight: 900;
  letter-spacing: 0.04em;
  color: var(--cc, #fde047);
}
.cf-front-ico { font-size: 25px; line-height: 1; }
.cf-front-lbl {
  font-size: 10.6px;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.2;
}

.cf-board-foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 2px;
  font-size: 11px;
  color: #94a3b8;
}
.cf-board-foot b { color: #fde68a; }

.cf-miles-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.cf-mile-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 9px 7px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.2);
  background: rgba(12, 22, 44, 0.78);
  color: #e2e8f0;
  text-align: center;
  cursor: default;
  transition: transform 0.14s ease, border-color 0.14s ease;
}
.cf-mile-card.ready {
  cursor: pointer;
  border-color: #fde047;
  background: linear-gradient(150deg, rgba(250, 204, 21, 0.22), rgba(15, 23, 42, 0.92));
  box-shadow: 0 0 16px rgba(250, 204, 21, 0.25);
}
.cf-mile-card.ready:hover { transform: translateY(-2px); }
.cf-mile-card.done { opacity: 0.56; }
.cf-m-req { font-size: 10.2px; font-weight: 900; color: #7dd3fc; }
.cf-mile-card b { font-size: 10.2px; line-height: 1.3; color: #f8fafc; }
.cf-mile-card em { font-style: normal; font-size: 10.2px; font-weight: 900; color: #fde047; margin-top: auto; }
.cf-mile-card.done em { color: #6ee7b7; }

/* ==================== RESPONSIVE BREAKPOINTS ==================== */
@media (max-width: 1120px) {
  .emg-wheel-grid { grid-template-columns: minmax(248px, 286px) minmax(0, 1fr); gap: 11px; }
  .cf-grid { grid-template-columns: minmax(266px, 314px) minmax(0, 1fr); gap: 11px; }
  .emg-rod-shelf.cols-4 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
@media (max-width: 920px) {
  .emg-wheel-grid, .cf-grid { grid-template-columns: 1fr; }
}
@media (max-width: 640px) {
  .emg-mode-tabs { width: 100%; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .emg-mode-btn { padding: 7px 9px; gap: 7px; }
  .emg-mode-btn b { font-size: 11.8px; }
  .emg-mode-btn small { font-size: 9.8px; }
  .emg-pay-toggle { width: 100%; justify-content: space-between; }
  .emg-wheel-col, .cf-board-col { padding: 11px; }
  .emg-wheel-stage { width: min(264px, 100%); }
  .emg-rod-shelf, .emg-rod-shelf.cols-4, .emg-rod-shelf.cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .emg-lg-grid { grid-template-columns: 1fr; }
  .cf-cards-3x3 { gap: 7px; }
  .cf-card { height: 98px; }
  .cf-miles-row { grid-template-columns: 1fr; }
}
@media (max-height: 500px) {
  .emg-wheel-stage { width: min(230px, 100%); }
  .cf-card { height: 92px; }
}
`;
