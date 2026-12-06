import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BaitVisual } from '../art/fishingVisuals';
import { ACH_TIERS, ACHIEVEMENTS } from '../game/config/achievements';
import { ITEMS } from '../game/config/farm';
import { ONLINE_GIFTS, WHEEL, WHEEL_COST_GEMS, WHEEL_MAX_SPINS } from '../game/config/meta';
import { rewardText } from '../game/logic/core';
import {
  achClaimable,
  achNextTier,
  claimAchievement,
  claimOnlineGift,
  onlineGiftReady,
  onlineGiftReward,
  spinWheel,
  wheelReward,
  wheelSpinsToday,
} from '../game/logic/rewards';
import type { GameState } from '../game/types';
import { fmt } from '../game/utils';
import { useGame } from '../store';
import { sfx } from '../world/sfx';
import { EventWheelStage } from './EventMinigamesView';
import { Bar } from './common';

export function AchievementsView() {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const list = [...ACHIEVEMENTS].sort((a, b) => Number(achClaimable(g, b.id)) - Number(achClaimable(g, a.id)));

  return (
    <>
      <p className="muted small">
        Mỗi thành tựu có 4 bậc {ACH_TIERS.map((t) => t.emoji).join(' ')} — bậc càng cao càng nhiều 💎. Đạt bậc Kim Cương nhận <b>danh hiệu Sử thi</b>.
      </p>
      <div className="list">
        {list.map((a) => {
          const t = achNextTier(g, a.id);
          const val = a.stat(g);
          const done = t < 0;
          const goal = done ? a.goals[3] : a.goals[t];
          const ready = achClaimable(g, a.id);
          return (
            <div key={a.id} className={`ach ${done ? 'done' : ''} ${ready ? 'ready' : ''}`}>
              <span className="ach-icon">{a.emoji}</span>
              <div className="grow">
                <div className="row between">
                  <b>{a.name}</b>
                  <span className="ach-tiers">
                    {ACH_TIERS.map((tt, i) => (
                      <i
                        key={tt.name}
                        className={i < (g.achievements[a.id] ?? 0) ? 'on' : ''}
                        title={`${tt.name}: ${fmt(a.goals[i])}`}
                      >
                        {tt.emoji}
                      </i>
                    ))}
                  </span>
                </div>
                <small>{a.desc.replace('{n}', fmt(goal))}</small>
                <Bar value={Math.min(1, val / goal)} tone={ready ? 'gold' : undefined} />
                <small className="muted">
                  {fmt(Math.min(val, goal))}/{fmt(goal)}
                  {t === 3 && <> · bậc cuối tặng « {a.title} »</>}
                </small>
              </div>
              {done ? (
                <span className="tag ok">✓ Hoàn thành</span>
              ) : (
                <button className="btn sm gold" disabled={!ready} onClick={() => act((state) => claimAchievement(state, a.id))}>
                  {ACH_TIERS[t].emoji} +💎{ACH_TIERS[t].gems}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

export function GiftsView() {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const mins = Math.floor(g.online.ms / 60_000);
  const maxMin = ONLINE_GIFTS[ONLINE_GIFTS.length - 1].min;

  return (
    <div className="gv-wrap">
      <style>{GIFTS_VIEW_CSS}</style>
      <section className="gv-online-card">
        <div className="gv-online-bg" aria-hidden="true" />
        <div className="gv-online-head">
          <div>
            <h2>⏰ Quà Online Hoàng Kim Hôm Nay</h2>
            <small>Chỉ tính khi đang mở game · Tặng vàng lớn, kim cương &amp; Mồi Long Châu · Làm mới lúc 0h</small>
          </div>
          <span className="gv-time-pill">⏱️ {mins} / {maxMin} phút</span>
        </div>

        <Bar value={Math.min(1, g.online.ms / (maxMin * 60_000))} tone="gold" />

        <div className="gv-gift-grid">
          {ONLINE_GIFTS.map((x, i) => {
            const claimed = g.online.claimed.includes(i);
            const ready = onlineGiftReady(g, i);
            const reward = onlineGiftReward(g, i);
            const baitEntries = Object.entries(reward.items ?? {});
            const firstBaitId = baitEntries[0]?.[0];
            return (
              <button
                key={x.min}
                type="button"
                className={`gv-gift-tile ${claimed ? 'claimed' : ready ? 'ready' : ''}`}
                disabled={!ready}
                onClick={() => {
                  if (act((state) => claimOnlineGift(state, i))) {
                    sfx.coin();
                    useGame.getState().saveNow();
                  }
                }}
              >
                <div className="gv-gift-top">
                  <span className="gv-gift-min">{x.min} phút</span>
                  <span className="gv-gift-state">{claimed ? '✅ Đã nhận' : ready ? '✨ Nhận!' : '🔒'}</span>
                </div>
                <div className="gv-gift-art">
                  {firstBaitId ? (
                    <BaitVisual baitId={firstBaitId} size={34} />
                  ) : (
                    <span className="gv-gift-emoji">{claimed ? '✅' : ready ? '🎁' : '📦'}</span>
                  )}
                </div>
                <div className="gv-gift-loot">
                  {reward.gold && <b className="gv-c-gold">+{fmt(reward.gold)} 🪙</b>}
                  {reward.gems && <b className="gv-c-gem">+{fmt(reward.gems)} 💎</b>}
                  {baitEntries.map(([bId, qty]) => (
                    <small key={bId}>
                      {ITEMS[bId]?.emoji ?? '🎣'} ×{qty}
                    </small>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section className="gv-wheel-shell">
        <LuckyWheel />
      </section>
    </div>
  );
}

/* ============================================================================
   🎡 LUXURY LUMINOUS GOLD-SAPPHIRE COASTAL PRIZE WHEEL (LuckyWheel)
   ============================================================================ */

const SEG = 360 / WHEEL.length;
const CENTER = 170;
const DISK_R = 142;

const BULBS = Array.from({ length: 24 }, (_, i) => {
  const angle = i * (360 / 24) * (Math.PI / 180);
  return {
    cx: Number((CENTER + 155 * Math.cos(angle)).toFixed(2)),
    cy: Number((CENTER + 155 * Math.sin(angle)).toFixed(2)),
    isEven: i % 2 === 0,
  };
});

const SLICE_PALETTES: Array<{ top: string; bot: string; accent: string }> = [
  { top: '#b45309', bot: '#78350f', accent: '#fde047' }, // 0: Gold 1.500+
  { top: '#0369a1', bot: '#0c2d48', accent: '#7dd3fc' }, // 1: 25 Gems
  { top: '#c2410c', bot: '#7c2d12', accent: '#fdba74' }, // 2: Shrimp x12 + 800g
  { top: '#6d28d9', bot: '#3b0764', accent: '#e9d5ff' }, // 3: Kim Thien x6
  { top: '#d97706', bot: '#92400e', accent: '#fef08a' }, // 4: Gold 5.000+
  { top: '#0f766e', bot: '#064e3b', accent: '#5eead4' }, // 5: 65 Gems
  { top: '#be123c', bot: '#6b0f2a', accent: '#fda4af' }, // 6: Huyet Long x4 + 20 Gems
  { top: '#db2777', bot: '#581c87', accent: '#fef08a' }, // 7: JACKPOT
];

const SLICES = WHEEL.map((w, i) => {
  const a1 = (-90 + i * SEG) * (Math.PI / 180);
  const a2 = (-90 + (i + 1) * SEG) * (Math.PI / 180);
  const x1 = Number((CENTER + DISK_R * Math.cos(a1)).toFixed(2));
  const y1 = Number((CENTER + DISK_R * Math.sin(a1)).toFixed(2));
  const x2 = Number((CENTER + DISK_R * Math.cos(a2)).toFixed(2));
  const y2 = Number((CENTER + DISK_R * Math.sin(a2)).toFixed(2));
  const d = `M ${CENTER} ${CENTER} L ${x1} ${y1} A ${DISK_R} ${DISK_R} 0 0 1 ${x2} ${y2} Z`;
  const pal = SLICE_PALETTES[i % SLICE_PALETTES.length];
  return { d, x1, y1, color: w.color, pal, i, isJackpot: Boolean(w.jackpot) };
});

interface WheelSliceInfo {
  emoji: string;
  value: string;
  name: string;
  detail: string;
  baitId?: string;
  isJackpot: boolean;
  isHighTier: boolean;
  accent: string;
}

function getWheelSliceInfo(g: GameState, i: number): WheelSliceInfo {
  const item = WHEEL[i];
  const r = wheelReward(g, i);
  const pal = SLICE_PALETTES[i % SLICE_PALETTES.length];

  if (item.jackpot) {
    const abyssQty = r.items?.bait_abyss ?? 2;
    return {
      emoji: '👑',
      value: 'JACKPOT',
      name: `${r.gems ?? 200}💎 · 15K🪙`,
      detail: `+${fmt(r.gems ?? 200)} 💎 · +${fmt(r.gold ?? 15000)} 🪙 · +${abyssQty} 🐉 Mồi Long Châu`,
      baitId: 'bait_abyss',
      isJackpot: true,
      isHighTier: true,
      accent: '#f472b6',
    };
  }

  if (item.goldX) {
    const gold = r.gold ?? Math.round(item.goldX * (100 + 30 * g.player.level));
    const big = item.goldX >= 30;
    return {
      emoji: big ? '💰' : '🪙',
      value: `+${fmt(gold)}`,
      name: big ? 'Đại Phú Gia' : 'Vàng Bội Thu',
      detail: `+${fmt(gold)} 🪙 Vàng`,
      isJackpot: false,
      isHighTier: big,
      accent: pal.accent,
    };
  }

  if (r.items?.bait_dragon_blood) {
    const qty = r.items.bait_dragon_blood;
    const gems = r.gems ?? 0;
    return {
      emoji: '🔥',
      value: `×${qty}${gems > 0 ? ` +${gems}💎` : ''}`,
      name: 'Huyết Long',
      detail: `+${qty} 🔥 Mồi Huyết Long${gems > 0 ? ` · +${gems} 💎` : ''}`,
      baitId: 'bait_dragon_blood',
      isJackpot: false,
      isHighTier: true,
      accent: '#fb7185',
    };
  }

  if (r.items?.bait_abyss) {
    const qty = r.items.bait_abyss;
    return {
      emoji: '🐉',
      value: `×${qty}`,
      name: 'Mồi Long Châu',
      detail: `+${qty} 🐉 Mồi Long Châu`,
      baitId: 'bait_abyss',
      isJackpot: false,
      isHighTier: true,
      accent: '#f472b6',
    };
  }

  if (r.items?.bait_gold) {
    const qty = r.items.bait_gold;
    return {
      emoji: '✨',
      value: `×${qty}`,
      name: 'Kim Thiền',
      detail: `+${qty} ✨ Mồi Kim Thiền 24K`,
      baitId: 'bait_gold',
      isJackpot: false,
      isHighTier: false,
      accent: '#c084fc',
    };
  }

  if (r.items?.bait_shrimp) {
    const qty = r.items.bait_shrimp;
    const gold = r.gold ?? 0;
    return {
      emoji: '🦐',
      value: `×${qty}`,
      name: gold > 0 ? `+${fmt(gold)}🪙` : 'Mồi Tôm',
      detail: `+${qty} 🦐 Mồi Tôm Bạc${gold > 0 ? ` · +${fmt(gold)} 🪙` : ''}`,
      baitId: 'bait_shrimp',
      isJackpot: false,
      isHighTier: false,
      accent: '#fb923c',
    };
  }

  if (r.gems) {
    const bigGem = r.gems >= 50;
    return {
      emoji: '💎',
      value: `+${r.gems}`,
      name: bigGem ? 'Đại Kim Cương' : 'Kim Cương',
      detail: `+${r.gems} 💎 Kim Cương`,
      isJackpot: false,
      isHighTier: bigGem,
      accent: bigGem ? '#2dd4bf' : '#38bdf8',
    };
  }

  return {
    emoji: '🎁',
    value: item.label,
    name: 'Phần thưởng',
    detail: rewardText(r),
    isJackpot: false,
    isHighTier: false,
    accent: pal.accent,
  };
}

export function LuckyWheel() {
  return <EventWheelStage />;
}

export function _LegacyLuckyWheel() {
  const uid = useId().replace(/:/g, '');
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [lastWonIdx, setLastWonIdx] = useState<number | null>(null);
  const [wonReward, setWonReward] = useState<{
    title: string;
    detail: string;
    emoji: string;
    baitId?: string;
    isJackpot: boolean;
  } | null>(null);
  const timer = useRef<number>();

  const used = wheelSpinsToday(g, now);
  const free = used === 0;
  const left = Math.max(0, WHEEL_MAX_SPINS - used);
  const sliceInfos = useMemo(() => WHEEL.map((_, i) => getWheelSliceInfo(g, i)), [g]);
  const jackpotIdx = useMemo(() => WHEEL.findIndex((w) => w.jackpot), []);
  const jackpotInfo = jackpotIdx >= 0 ? sliceInfos[jackpotIdx] : null;

  useEffect(() => {
    return () => window.clearTimeout(timer.current);
  }, []);

  const spin = () => {
    if (spinning || left <= 0) return;
    const res = apply((state, tNow) => spinWheel(state, tNow));
    if (!res) return;
    useGame.getState().saveNow();

    const wonInfo = getWheelSliceInfo(g, res.index);
    setSpinning(true);
    setWonReward(null);
    setLastWonIdx(null);
    sfx.open();

    // Kim chỉ ở hướng 12h: xoay thêm 6 vòng rồi dừng chính tâm ô trúng
    const target = 360 - (res.index * SEG + SEG / 2);
    const next = angle - (angle % 360) + 360 * 6 + target;
    setAngle(next);

    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setSpinning(false);
      setLastWonIdx(res.index);
      if (wonInfo.isJackpot) sfx.bigCatch();
      else if (wonInfo.isHighTier) sfx.levelUp();
      else sfx.coin();
      toast(res.text);
      setWonReward({
        title: wonInfo.isJackpot ? 'NỔ HŨ JACKPOT HOÀNG KIM!!' : wonInfo.name,
        detail: wonInfo.detail,
        emoji: wonInfo.emoji,
        baitId: wonInfo.baitId,
        isJackpot: wonInfo.isJackpot,
      });
    }, 3900);
  };

  return (
    <div className="lw-studio">
      <style>{LUCKY_WHEEL_CSS}</style>
      <div className="lw-palace-bg" aria-hidden="true" />
      <div className="lw-palace-trim" aria-hidden="true" />
      <div className="lw-palace-corner tl" aria-hidden="true" />
      <div className="lw-palace-corner tr" aria-hidden="true" />
      <div className="lw-palace-corner bl" aria-hidden="true" />
      <div className="lw-palace-corner br" aria-hidden="true" />

      {/* Header Strip */}
      <div className="lw-header">
        <div className="lw-title-group">
          <span className="lw-eyebrow">✦ ĐÀI THIÊN VĂN PHÚC LỘC HOÀNG GIA</span>
          <h2>🎡 Vòng Quay Siêu Cấp Hoàng Kim</h2>
        </div>
        <div className="lw-header-pills">
          <span className={`lw-cost-pill ${free ? 'free' : ''}`}>
            {free ? '✨ Lượt đầu MIỄN PHÍ' : `💎 ${WHEEL_COST_GEMS} Kim cương / lượt`}
          </span>
          <span className="lw-quota-pill">
            <i /> Còn <b>{left}/{WHEEL_MAX_SPINS}</b> lượt
          </span>
        </div>
      </div>

      {/* Main 2-Column Celestial Fortune Palace Stage */}
      <div className="lw-grid">
        {/* Left: Luminous Gold-Sapphire Coastal Prize Wheel */}
        <div className="lw-wheel-col">
          <div className={`lw-wheel-wrap ${spinning ? 'is-spinning' : ''} ${wonReward?.isJackpot ? 'is-jackpot' : ''}`}>
            <div className="lw-halo-ring" aria-hidden="true" />
            <div className="lw-halo" aria-hidden="true" />

            {/* Ornate Golden Compass Pointer (12h) */}
            <div className={`lw-pointer ${spinning ? 'is-spinning' : ''}`}>
              <svg viewBox="0 0 44 54" width="44" height="54" aria-hidden="true">
                <defs>
                  <linearGradient id={`ptrGold_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fef9c3" />
                    <stop offset="45%" stopColor="#fbbf24" />
                    <stop offset="100%" stopColor="#b45309" />
                  </linearGradient>
                  <radialGradient id={`ptrGem_${uid}`} cx="35%" cy="32%">
                    <stop offset="0%" stopColor="#e0f2fe" />
                    <stop offset="45%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#1d4ed8" />
                  </radialGradient>
                </defs>
                <path d="M 22 52 L 8 18 L 22 23 L 36 18 Z" fill={`url(#ptrGold_${uid})`} stroke="#451a03" strokeWidth="1.6" />
                <path d="M 22 50 L 22 23 L 35 19 Z" fill="rgba(120, 53, 15, 0.35)" />
                <circle cx="22" cy="15" r="13" fill={`url(#ptrGold_${uid})`} stroke="#78350f" strokeWidth="1.8" />
                <circle cx="22" cy="15" r="8.2" fill={`url(#ptrGem_${uid})`} stroke="#fef08a" strokeWidth="1.4" />
                <circle cx="19.5" cy="12" r="2.2" fill="#ffffff" opacity="0.9" />
              </svg>
            </div>

            {/* Wheel SVG */}
            <svg className="lw-svg" viewBox="0 0 340 340" aria-label="Vòng quay siêu cấp">
              <defs>
                <radialGradient id={`bezelOuter_${uid}`} cx="50%" cy="50%">
                  <stop offset="78%" stopColor="#081a36" />
                  <stop offset="88%" stopColor="#0c2d5e" />
                  <stop offset="94%" stopColor="#d97706" />
                  <stop offset="98%" stopColor="#fde047" />
                  <stop offset="100%" stopColor="#78350f" />
                </radialGradient>
                <linearGradient id={`goldRim_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="35%" stopColor="#f59e0b" />
                  <stop offset="70%" stopColor="#fde68a" />
                  <stop offset="100%" stopColor="#b45309" />
                </linearGradient>
                <radialGradient id={`glassGloss_${uid}`} cx="36%" cy="24%" r="72%">
                  <stop offset="0%" stopColor="#ffffff" stopOpacity="0.24" />
                  <stop offset="46%" stopColor="#38bdf8" stopOpacity="0.05" />
                  <stop offset="100%" stopColor="#020617" stopOpacity="0.32" />
                </radialGradient>
                {SLICES.map((s) => (
                  <linearGradient key={s.i} id={`sliceGrad_${uid}_${s.i}`} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={s.pal.top} />
                    <stop offset="100%" stopColor={s.pal.bot} />
                  </linearGradient>
                ))}
                <linearGradient id={`jackpotGrad_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#f43f5e" />
                  <stop offset="48%" stopColor="#db2777" />
                  <stop offset="100%" stopColor="#7e22ce" />
                </linearGradient>
              </defs>

              {/* Ornate Sapphire-Gold Outer Cabinet Rim */}
              <circle cx={CENTER} cy={CENTER} r="167" fill={`url(#bezelOuter_${uid})`} stroke={`url(#goldRim_${uid})`} strokeWidth="3.5" />
              <circle cx={CENTER} cy={CENTER} r="147" fill="none" stroke="rgba(253, 224, 71, 0.52)" strokeWidth="1.5" strokeDasharray="4 4" />
              <circle cx={CENTER} cy={CENTER} r="144" fill="#061226" stroke="#fbbf24" strokeWidth="2.5" />

              {/* 24 Sapphire & Champagne Marquee LED Bulbs */}
              {BULBS.map((b, idx) => (
                <circle
                  key={idx}
                  cx={b.cx}
                  cy={b.cy}
                  r="4"
                  fill={b.isEven ? '#fef08a' : '#7dd3fc'}
                  stroke="#082f49"
                  strokeWidth="1"
                  className={`lw-bulb ${b.isEven ? 'even' : 'odd'}`}
                />
              ))}

              {/* Rotating Prize Disk */}
              <g
                className="lw-disk"
                style={{
                  transform: `rotate(${angle}deg)`,
                  transformOrigin: `${CENTER}px ${CENTER}px`,
                }}
              >
                {SLICES.map((s) => {
                  const info = sliceInfos[s.i];
                  const isWin = lastWonIdx === s.i && !spinning;
                  return (
                    <g key={s.i}>
                      <path
                        d={s.d}
                        fill={s.isJackpot ? `url(#jackpotGrad_${uid})` : `url(#sliceGrad_${uid}_${s.i})`}
                        stroke={isWin ? '#fef08a' : 'rgba(253, 224, 71, 0.72)'}
                        strokeWidth={isWin ? '3' : '1.8'}
                      />
                      {/* Subtle golden rim highlight for Jackpot slice */}
                      {s.isJackpot && (
                        <path d={s.d} fill="rgba(254, 240, 138, 0.14)" stroke="#fef08a" strokeWidth="2.2" />
                      )}
                      {/* Rim Metallic Stud */}
                      <circle cx={s.x1} cy={s.y1} r="3.2" fill="#fef08a" stroke="#78350f" strokeWidth="1" />

                      {/* Slice Typography */}
                      <g transform={`rotate(${(s.i + 0.5) * SEG}, ${CENTER}, ${CENTER})`}>
                        <text
                          x={CENTER}
                          y={50}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={s.isJackpot ? '21' : '18'}
                          style={{ userSelect: 'none' }}
                        >
                          {info.emoji}
                        </text>
                        <text
                          x={CENTER}
                          y={71}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize={s.isJackpot ? '11.5' : '11.5'}
                          fontWeight="900"
                          fill={s.isJackpot ? '#fef08a' : '#ffffff'}
                          stroke="#0f172a"
                          strokeWidth="3"
                          paintOrder="stroke fill"
                          style={{ userSelect: 'none', letterSpacing: '0.15px' }}
                        >
                          {info.value}
                        </text>
                        <text
                          x={CENTER}
                          y={88}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontSize="8.4"
                          fontWeight="800"
                          fill={s.pal.accent}
                          stroke="#020617"
                          strokeWidth="2.3"
                          paintOrder="stroke fill"
                          style={{ userSelect: 'none' }}
                        >
                          {info.name}
                        </text>
                      </g>
                    </g>
                  );
                })}

                {/* 3D Glass Sheen & Filigree Inner Ring */}
                <circle cx={CENTER} cy={CENTER} r={DISK_R} fill={`url(#glassGloss_${uid})`} pointerEvents="none" />
                <circle cx={CENTER} cy={CENTER} r={DISK_R} fill="none" stroke={`url(#goldRim_${uid})`} strokeWidth="3.2" />
                <circle cx={CENTER} cy={CENTER} r="42" fill="#081b36" stroke="#fbbf24" strokeWidth="2.5" />
              </g>
            </svg>

            {/* Center Gold-Sapphire Medallion Hub Button */}
            <button
              type="button"
              className={`lw-hub-btn ${free && left > 0 ? 'is-free' : ''}`}
              disabled={spinning || left <= 0}
              onClick={spin}
              title={left > 0 ? (free ? 'Quay miễn phí ngay!' : `Quay (${WHEEL_COST_GEMS} 💎)`) : 'Hết lượt hôm nay'}
            >
              <span className="lw-hub-ico">{spinning ? '✦' : free ? '✨' : '⚓'}</span>
              <span className="lw-hub-lbl">{spinning ? '...' : free ? 'FREE' : 'QUAY'}</span>
            </button>
          </div>

          {/* Primary Holographic Spin CTA */}
          <button
            type="button"
            className={`lw-spin-cta ${free ? 'free' : ''} ${spinning ? 'busy' : ''}`}
            disabled={spinning || left <= 0}
            onClick={spin}
          >
            <span className="lw-spin-main">
              {spinning
                ? '🌀 Đang xoay vận may biển khơi…'
                : left <= 0
                ? '🌙 Đã hết 6/6 lượt hôm nay — Hẹn 0h!'
                : free
                ? '✨ QUAY MIỄN PHÍ NGAY'
                : `🎡 QUAY TIẾP (💎 ${WHEEL_COST_GEMS} Kim cương)`}
            </span>
            <small className="lw-spin-sub">
              {left <= 0
                ? 'Lượt quay tự động làm mới vào 00:00 mỗi ngày'
                : free
                ? '1 lượt miễn phí mỗi ngày · Nổ hũ 200 💎'
                : `Đang có 💎 ${fmt(g.gems)} · Còn ${left}/${WHEEL_MAX_SPINS} lượt hôm nay`}
            </small>
          </button>
        </div>

        {/* Right: Jackpot Spotlight + Win Popup + 8-Slice Prize Legend */}
        <div className="lw-side-col">
          {/* Holographic Win Celebration Banner */}
          {wonReward && (
            <div className={`lw-win-banner ${wonReward.isJackpot ? 'jackpot' : ''}`} role="status">
              <div className="lw-win-icon">
                {wonReward.baitId ? <BaitVisual baitId={wonReward.baitId} size={38} /> : <span>{wonReward.emoji}</span>}
              </div>
              <div className="lw-win-body">
                <span className="lw-win-kicker">
                  {wonReward.isJackpot ? '🌟 CHÚC MỪNG ĐẠI THẮNG JACKPOT!!' : '✨ PHẦN THƯỞNG ĐÃ CỘNG VÀO TÚI'}
                </span>
                <strong>{wonReward.title}</strong>
                <small>{wonReward.detail}</small>
              </div>
            </div>
          )}

          {/* Grand Jackpot Showcase Card */}
          {jackpotInfo && (
            <div className="lw-jackpot-card">
              <div className="lw-jackpot-art" aria-hidden="true" />
              <div className="lw-jackpot-sheen" aria-hidden="true" />
              <div className="lw-jackpot-inner">
                <div className="lw-jackpot-head">
                  <span className="lw-jp-tag">👑 GIẢI ĐẶC BIỆT JACKPOT</span>
                  <span className="lw-jp-rate">✦ SIÊU HIẾM</span>
                </div>
                <div className="lw-jackpot-loot">
                  <div className="lw-jp-visual">
                    <BaitVisual baitId="bait_abyss" size={38} />
                  </div>
                  <div className="lw-jp-chips">
                    <span className="jp-gem">💎 200 Kim Cương</span>
                    <span className="jp-gold">🪙 15.000 Vàng</span>
                    <span className="jp-bait">🐉 ×2 Mồi Long Châu</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 8-Slice Prize Showcase Legend */}
          <div className="lw-legend-box">
            <div className="lw-legend-head">
              <b>🏆 Bảng Phần Thưởng 8 Ô Vòng Quay</b>
              <small>Quà Vàng &amp; Mồi Hiếm mỗi ngày</small>
            </div>
            <div className="lw-legend-grid">
              {sliceInfos.map((info, i) => {
                const isWinner = lastWonIdx === i && !spinning;
                return (
                  <div
                    key={i}
                    className={`lw-legend-item ${info.isJackpot ? 'is-jp' : ''} ${isWinner ? 'is-win' : ''}`}
                    style={{ ['--lw-c' as string]: WHEEL[i].color } as CSSProperties}
                  >
                    <span className="lw-lg-dot" />
                    <span className="lw-lg-ico">
                      {info.baitId ? <BaitVisual baitId={info.baitId} size={22} /> : info.emoji}
                    </span>
                    <div className="lw-lg-txt">
                      <b>{info.isJackpot ? '👑 JACKPOT' : info.value}</b>
                      <small>{info.isJackpot ? '200💎 · 15K🪙 · ×2🐉' : info.name}</small>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

const GIFTS_VIEW_CSS = `
.gv-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
  color: #f8fafc;
}
.gv-online-card {
  position: relative;
  overflow: hidden;
  padding: 15px 16px;
  border-radius: 20px;
  background: linear-gradient(145deg, rgba(10, 21, 46, 0.94), rgba(13, 22, 42, 0.9));
  border: 1.5px solid rgba(251, 191, 36, 0.42);
  box-shadow: 0 14px 36px rgba(2, 6, 23, 0.44), inset 0 1px 0 rgba(254, 240, 138, 0.3);
  display: flex;
  flex-direction: column;
  gap: 11px;
}
.gv-online-bg {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(95deg, rgba(6, 15, 34, 0.94) 0%, rgba(9, 20, 44, 0.72) 52%, rgba(8, 17, 36, 0.36) 100%),
    url('/assets/events/banner_vault.jpg') right 45% / cover no-repeat;
  opacity: 0.72;
  pointer-events: none;
}
.gv-online-head {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.gv-online-head h2 {
  margin: 0 0 2px;
  font-size: 16px;
  font-weight: 900;
  color: #fef08a;
}
.gv-online-head small {
  font-size: 11.5px;
  color: #cbd5e1;
}
.gv-time-pill {
  padding: 5px 12px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid rgba(251, 191, 36, 0.45);
  color: #fde68a;
  font-size: 12px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}
.gv-gift-grid {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.gv-gift-tile {
  padding: 10px 8px;
  border-radius: 14px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.72);
  color: #f8fafc;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.16s ease, box-shadow 0.16s ease;
}
.gv-gift-tile.ready {
  border-color: rgba(251, 191, 36, 0.78);
  background: linear-gradient(155deg, rgba(251, 191, 36, 0.24), rgba(15, 23, 42, 0.84));
  box-shadow: 0 0 18px rgba(251, 191, 36, 0.28);
}
.gv-gift-tile.ready:hover { transform: translateY(-2px); }
.gv-gift-tile.claimed { opacity: 0.56; }
.gv-gift-tile:disabled { cursor: default; }
.gv-gift-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10.5px;
}
.gv-gift-min { font-weight: 900; color: #e2e8f0; }
.gv-gift-state { font-weight: 800; color: #fde68a; }
.gv-gift-art { height: 34px; display: grid; place-items: center; }
.gv-gift-emoji { font-size: 26px; line-height: 1; }
.gv-gift-loot {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  font-size: 11px;
}
.gv-c-gold { color: #fde047; }
.gv-c-gem { color: #7dd3fc; }
.gv-gift-loot small { color: #cbd5e1; font-size: 10.5px; font-weight: 700; }
.gv-wheel-shell {
  padding: 0;
  border-radius: 22px;
  background: transparent;
  border: none;
}
@media (max-width: 680px) {
  .gv-gift-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}
`;

const LUCKY_WHEEL_CSS = `
.lw-studio {
  position: relative;
  overflow: hidden;
  padding: 16px 18px 18px;
  border-radius: 22px;
  background: #060d24;
  border: 1.5px solid rgba(251, 191, 36, 0.48);
  box-shadow:
    0 20px 52px rgba(2, 6, 23, 0.6),
    0 0 28px rgba(245, 158, 11, 0.12),
    inset 0 1px 0 rgba(254, 240, 138, 0.38);
  display: flex;
  flex-direction: column;
  gap: 13px;
  color: #f8fafc;
}

.lw-palace-bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(ellipse at 27% 54%, rgba(6, 14, 42, 0.14) 0%, rgba(5, 12, 34, 0.52) 64%, rgba(4, 9, 26, 0.78) 100%),
    linear-gradient(180deg, rgba(6, 12, 34, 0.46) 0%, rgba(6, 14, 38, 0.24) 38%, rgba(5, 11, 28, 0.74) 100%),
    url('/assets/events/stage_fortune_palace.jpg') center 44% / cover no-repeat;
}

.lw-palace-trim {
  position: absolute;
  inset: 0 0 auto;
  height: 2px;
  pointer-events: none;
  z-index: 2;
  background: linear-gradient(90deg, transparent 4%, #fde047 26%, #f472b6 50%, #7dd3fc 74%, transparent 96%);
  opacity: 0.85;
}

.lw-palace-corner {
  position: absolute;
  width: 18px;
  height: 18px;
  pointer-events: none;
  z-index: 3;
  border-color: rgba(254, 240, 138, 0.68);
  border-style: solid;
}
.lw-palace-corner.tl { top: 8px; left: 8px; border-width: 2px 0 0 2px; border-radius: 4px 0 0 0; }
.lw-palace-corner.tr { top: 8px; right: 8px; border-width: 2px 2px 0 0; border-radius: 0 4px 0 0; }
.lw-palace-corner.bl { bottom: 8px; left: 8px; border-width: 0 0 2px 2px; border-radius: 0 0 0 4px; }
.lw-palace-corner.br { bottom: 8px; right: 8px; border-width: 0 2px 2px 0; border-radius: 0 0 4px 0; }

.lw-header {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.lw-title-group {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.lw-eyebrow {
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.14em;
  color: #fde047;
  text-shadow: 0 1px 6px rgba(2, 6, 23, 0.85);
}

.lw-title-group h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
  background: linear-gradient(90deg, #fffbeb 0%, #fef08a 46%, #f9a8d4 76%, #7dd3fc 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 2px 8px rgba(2, 6, 23, 0.72));
}

.lw-header-pills {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.lw-cost-pill,
.lw-quota-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 800;
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
}

.lw-cost-pill {
  background: rgba(18, 12, 34, 0.76);
  border: 1px solid rgba(251, 191, 36, 0.55);
  color: #fde68a;
}

.lw-cost-pill.free {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.32), rgba(6, 182, 212, 0.28));
  border-color: rgba(52, 211, 153, 0.75);
  color: #a7f3d0;
  box-shadow: 0 0 16px rgba(16, 185, 129, 0.34);
}

.lw-quota-pill {
  background: rgba(7, 15, 38, 0.78);
  border: 1px solid rgba(125, 211, 252, 0.42);
  color: #bae6fd;
  font-variant-numeric: tabular-nums;
}

.lw-quota-pill i {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  background: #38bdf8;
  box-shadow: 0 0 8px #38bdf8;
}

.lw-grid {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(268px, 290px) minmax(0, 1fr);
  gap: 18px;
  align-items: center;
}

.lw-wheel-col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.lw-wheel-wrap {
  position: relative;
  width: min(268px, 74vw);
  height: min(268px, 74vw);
  user-select: none;
  filter: drop-shadow(0 16px 32px rgba(2, 6, 23, 0.78));
}

.lw-halo-ring {
  position: absolute;
  inset: -16px;
  border-radius: 50%;
  pointer-events: none;
  background: conic-gradient(
    from 0deg,
    rgba(254, 240, 138, 0.36) 0deg,
    rgba(251, 191, 36, 0.04) 52deg,
    rgba(244, 114, 182, 0.24) 115deg,
    rgba(56, 189, 248, 0.05) 176deg,
    rgba(254, 240, 138, 0.38) 235deg,
    rgba(251, 191, 36, 0.04) 295deg,
    rgba(254, 240, 138, 0.36) 360deg
  );
  filter: blur(10px);
  animation: lwHaloOrbit 14s linear infinite;
}

.lw-wheel-wrap.is-spinning .lw-halo-ring {
  animation-duration: 2.2s;
  filter: blur(8px);
  opacity: 1;
}

@keyframes lwHaloOrbit {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}

.lw-halo {
  position: absolute;
  inset: -12px;
  border-radius: 50%;
  pointer-events: none;
  background: radial-gradient(circle, rgba(254, 240, 138, 0.28) 0%, rgba(245, 158, 11, 0.18) 46%, rgba(56, 189, 248, 0.1) 64%, transparent 76%);
  transition: opacity 0.3s ease;
}

.lw-wheel-wrap.is-spinning .lw-halo {
  background: radial-gradient(circle, rgba(254, 240, 138, 0.48) 0%, rgba(244, 114, 182, 0.24) 50%, transparent 76%);
  animation: lwHaloPulse 0.72s ease-in-out infinite alternate;
}

.lw-wheel-wrap.is-jackpot .lw-halo {
  background: radial-gradient(circle, rgba(244, 114, 182, 0.56) 0%, rgba(253, 224, 71, 0.44) 54%, transparent 78%);
}

@keyframes lwHaloPulse {
  from { transform: scale(0.96); opacity: 0.78; }
  to { transform: scale(1.05); opacity: 1; }
}

.lw-svg {
  position: relative;
  width: 100%;
  height: 100%;
  display: block;
}

.lw-disk {
  transition: transform 3.85s cubic-bezier(0.14, 0.91, 0.18, 1);
  will-change: transform;
}

.lw-pointer {
  position: absolute;
  top: -12px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 12;
  pointer-events: none;
  transform-origin: 50% 14px;
  filter: drop-shadow(0 5px 10px rgba(0, 0, 0, 0.68));
}

.lw-pointer.is-spinning {
  animation: lwPtrTick 0.13s ease-in-out infinite alternate;
}

@keyframes lwPtrTick {
  0% { transform: translateX(-50%) rotate(0deg); }
  45% { transform: translateX(-50%) rotate(-12deg); }
  100% { transform: translateX(-50%) rotate(7deg); }
}

.lw-bulb.even { animation: lwBulbA 2s ease-in-out infinite; }
.lw-bulb.odd { animation: lwBulbB 2s ease-in-out infinite; }
.lw-wheel-wrap.is-spinning .lw-bulb.even { animation: lwBulbFastA 0.16s steps(2, end) infinite; }
.lw-wheel-wrap.is-spinning .lw-bulb.odd { animation: lwBulbFastB 0.16s steps(2, end) infinite; }

@keyframes lwBulbA { 0%, 100% { opacity: 1; } 50% { opacity: 0.45; } }
@keyframes lwBulbB { 0%, 100% { opacity: 0.45; } 50% { opacity: 1; } }
@keyframes lwBulbFastA { 0%, 100% { opacity: 1; fill: #fef08a; } 50% { opacity: 0.25; fill: #0369a1; } }
@keyframes lwBulbFastB { 0%, 100% { opacity: 0.25; fill: #b45309; } 50% { opacity: 1; fill: #7dd3fc; } }

.lw-hub-btn {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 64px;
  height: 64px;
  border-radius: 50%;
  border: 3px solid #fef08a;
  background: radial-gradient(circle at 35% 28%, #38bdf8 0%, #1d4ed8 46%, #0c1f44 100%);
  box-shadow: 0 0 0 3px #b45309, 0 8px 18px rgba(0, 0, 0, 0.65), inset 0 2px 5px rgba(255, 255, 255, 0.55);
  color: #ffffff;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 9;
  padding: 0;
  transition: transform 0.14s ease, filter 0.15s ease;
}

.lw-hub-btn.is-free {
  background: radial-gradient(circle at 34% 26%, #fef9c3 0%, #f59e0b 52%, #92400e 100%);
  color: #1c1004;
  box-shadow: 0 0 0 3px #fef08a, 0 0 24px rgba(251, 191, 36, 0.72);
}

.lw-hub-btn:hover:not(:disabled) {
  transform: translate(-50%, -50%) scale(1.07);
  filter: brightness(1.08);
}

.lw-hub-btn:disabled { cursor: default; opacity: 0.85; }
.lw-hub-ico { font-size: 19px; line-height: 1; }
.lw-hub-lbl { font-size: 10px; font-weight: 900; letter-spacing: 0.08em; margin-top: 2px; }

.lw-spin-cta {
  width: 100%;
  padding: 10px 14px;
  border-radius: 15px;
  border: 1.5px solid rgba(254, 240, 138, 0.72);
  background: linear-gradient(135deg, #0284c7 0%, #2563eb 48%, #d97706 100%);
  color: #ffffff;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  cursor: pointer;
  box-shadow: 0 12px 28px rgba(37, 99, 235, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.5);
  transition: transform 0.14s ease, filter 0.15s ease, box-shadow 0.16s ease;
}

.lw-spin-cta.free {
  background: linear-gradient(135deg, #fef08a 0%, #fbbf24 44%, #f97316 100%);
  color: #1c1004;
  box-shadow: 0 12px 30px rgba(245, 158, 11, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.72);
}

.lw-spin-cta:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.06); }
.lw-spin-cta:disabled { opacity: 0.48; cursor: not-allowed; box-shadow: none; }
.lw-spin-main { font-size: 13.5px; font-weight: 900; letter-spacing: 0.02em; }
.lw-spin-sub { font-size: 10.5px; font-weight: 700; opacity: 0.9; text-align: center; }

.lw-side-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.lw-win-banner {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 10px 13px;
  border-radius: 15px;
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.28), rgba(14, 165, 233, 0.24), rgba(10, 18, 42, 0.92));
  border: 1.5px solid rgba(52, 211, 153, 0.72);
  box-shadow: 0 0 26px rgba(16, 185, 129, 0.32);
  backdrop-filter: blur(10px);
  animation: lwWinPop 0.38s cubic-bezier(0.18, 0.89, 0.32, 1.25);
}

.lw-win-banner.jackpot {
  background: linear-gradient(135deg, rgba(236, 72, 153, 0.42), rgba(251, 191, 36, 0.36), rgba(30, 16, 68, 0.95));
  border-color: #fde047;
  box-shadow: 0 0 34px rgba(236, 72, 153, 0.54);
}

@keyframes lwWinPop {
  from { opacity: 0; transform: scale(0.92) translateY(6px); }
  to { opacity: 1; transform: scale(1) translateY(0); }
}

.lw-win-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(254, 240, 138, 0.5);
  display: grid;
  place-items: center;
  font-size: 24px;
  flex-shrink: 0;
}

.lw-win-body {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.lw-win-kicker { font-size: 9.5px; font-weight: 900; letter-spacing: 0.08em; color: #fde68a; }
.lw-win-body strong { font-size: 14.5px; color: #ffffff; }
.lw-win-body small { font-size: 11.5px; font-weight: 700; color: #a7f3d0; }

.lw-jackpot-card {
  position: relative;
  overflow: hidden;
  border-radius: 17px;
  border: 1.5px solid rgba(254, 240, 138, 0.72);
  background: linear-gradient(135deg, rgba(98, 22, 118, 0.88) 0%, rgba(168, 28, 92, 0.78) 46%, rgba(28, 18, 62, 0.94) 100%);
  box-shadow:
    0 12px 30px rgba(157, 23, 77, 0.36),
    0 0 22px rgba(251, 191, 36, 0.2),
    inset 0 1px 0 rgba(254, 249, 195, 0.52);
}

.lw-jackpot-art {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(102deg, rgba(32, 12, 62, 0.92) 0%, rgba(92, 22, 108, 0.68) 50%, rgba(20, 14, 46, 0.34) 100%),
    url('/assets/events/banner_vault.jpg') right 45% / cover no-repeat;
  opacity: 0.66;
  pointer-events: none;
}

.lw-jackpot-sheen {
  position: absolute;
  inset: -40% -25%;
  pointer-events: none;
  background: linear-gradient(
    115deg,
    transparent 32%,
    rgba(254, 240, 138, 0.16) 44%,
    rgba(244, 114, 182, 0.24) 50%,
    rgba(255, 255, 255, 0.2) 54%,
    transparent 66%
  );
  animation: lwHoloSheen 5.2s ease-in-out infinite;
}

@keyframes lwHoloSheen {
  0% { transform: translateX(-65%); }
  45%, 100% { transform: translateX(75%); }
}

.lw-jackpot-inner {
  position: relative;
  z-index: 2;
  padding: 11px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.lw-jackpot-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.lw-jp-tag {
  font-size: 11.5px;
  font-weight: 900;
  letter-spacing: 0.06em;
  background: linear-gradient(90deg, #fffbeb 0%, #fde047 50%, #fbcfe8 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}

.lw-jp-rate {
  padding: 2.5px 9px;
  border-radius: 999px;
  background: linear-gradient(135deg, #fef08a 0%, #f59e0b 48%, #f472b6 100%);
  color: #2e1065;
  font-size: 9.5px;
  font-weight: 900;
  letter-spacing: 0.04em;
  box-shadow: 0 2px 10px rgba(244, 114, 182, 0.42);
  white-space: nowrap;
}

.lw-jackpot-loot {
  display: flex;
  align-items: center;
  gap: 10px;
}

.lw-jp-visual {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: radial-gradient(circle at 35% 30%, rgba(254, 240, 138, 0.24), rgba(15, 10, 38, 0.78));
  border: 1.5px solid rgba(254, 240, 138, 0.65);
  box-shadow: 0 0 14px rgba(250, 204, 21, 0.3);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.lw-jp-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lw-jp-chips span {
  padding: 3.5px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  white-space: nowrap;
  background: rgba(6, 10, 28, 0.74);
  border: 1px solid rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(4px);
}
.lw-jp-chips .jp-gem { color: #7dd3fc; border-color: rgba(56, 189, 248, 0.56); }
.lw-jp-chips .jp-gold { color: #fde047; border-color: rgba(251, 191, 36, 0.58); }
.lw-jp-chips .jp-bait { color: #fbcfe8; border-color: rgba(244, 114, 182, 0.58); }

.lw-legend-box {
  padding: 11px 13px;
  border-radius: 17px;
  background: rgba(6, 13, 34, 0.76);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 1px solid rgba(251, 191, 36, 0.26);
  box-shadow: inset 0 1px 0 rgba(254, 240, 138, 0.16);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.lw-legend-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.lw-legend-head b { font-size: 12px; color: #fef3c7; }
.lw-legend-head small { font-size: 10.5px; color: #7dd3fc; font-weight: 700; white-space: nowrap; }

.lw-legend-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.lw-legend-item {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 9px;
  border-radius: 11px;
  background: rgba(11, 20, 46, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.1);
  transition: border-color 0.2s ease, transform 0.2s ease, box-shadow 0.2s ease;
  min-width: 0;
}

.lw-legend-item.is-jp {
  border-color: rgba(244, 114, 182, 0.56);
  background: linear-gradient(135deg, rgba(219, 39, 119, 0.26), rgba(88, 28, 135, 0.36), rgba(11, 20, 46, 0.86));
}

.lw-legend-item.is-win {
  border-color: #fde047;
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.3), rgba(15, 23, 42, 0.9));
  box-shadow: 0 0 18px rgba(251, 191, 36, 0.44);
  transform: scale(1.02);
}

.lw-lg-dot {
  width: 5px;
  height: 22px;
  border-radius: 999px;
  background: var(--lw-c, #38bdf8);
  box-shadow: 0 0 8px color-mix(in srgb, var(--lw-c, #38bdf8) 55%, transparent);
  flex-shrink: 0;
}

.lw-lg-ico {
  width: 22px;
  height: 22px;
  display: grid;
  place-items: center;
  font-size: 15px;
  flex-shrink: 0;
}

.lw-lg-txt {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.lw-lg-txt b {
  font-size: 11.5px;
  line-height: 1.2;
  color: #f8fafc;
  white-space: nowrap;
}
.lw-lg-txt small {
  font-size: 10px;
  line-height: 1.2;
  color: #cbd5e1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (max-width: 720px) {
  .lw-studio { padding: 12px 10px; overflow: visible; }
  .lw-grid { grid-template-columns: 1fr; gap: 12px; }
  .lw-wheel-wrap { width: min(244px, 70vw); height: min(244px, 70vw); }
  .lw-jackpot-head,
  .lw-jackpot-loot,
  .lw-legend-head { flex-wrap: wrap; gap: 6px; }
}
@media (max-width: 440px) {
  .lw-legend-grid { grid-template-columns: 1fr; }
}
@media (max-height: 500px) {
  .lw-studio { padding: 10px; overflow: visible; }
  .lw-wheel-wrap { width: min(210px, 50dvh); height: min(210px, 50dvh); }
}
`;
