import { useEffect, useRef, useState } from 'react';
import { formatEventCountdown } from '../game/config/events';
import { getDredgeWinchStatus, grantDredgeSalvageLoot, type DredgeSalvageLoot } from '../game/logic/fishingFeatures';
import { fmt } from '../game/utils';
import { pushAll } from '../services/online';
import { useGame } from '../store';
import { sfx } from '../world/sfx';

type DredgeDifficulty = 'relaxed' | 'standard' | 'hardcore';

interface ArcObstacle {
  ring: 0 | 1; // 0 = inner, 1 = outer
  angle: number; // radians 0..2PI
  span: number; // radians
  moving?: number; // angular velocity rad/s (active after 50%!)
}

interface SalvageOrb {
  id: number;
  ring: 0 | 1;
  angle: number;
  collected: boolean;
}

const DIFFICULTY_META: Record<
  DredgeDifficulty,
  {
    label: string;
    emoji: string;
    tag: string;
    color: string;
    speed: number;
    hoist: number;
    maxHp: number;
    desc: string;
  }
> = {
  relaxed: {
    label: 'Thư Giãn',
    emoji: '🌿',
    tag: '×0.65 Quà',
    color: '#34d399',
    speed: 1.75,
    hoist: 10.8,
    maxHp: 3,
    desc: 'Quay vừa phải, 3 tim, không đảo chiều',
  },
  standard: {
    label: 'Biển Sâu',
    emoji: '⚓',
    tag: '×1.0 Quà',
    color: '#38bdf8',
    speed: 2.65,
    hoist: 9.8,
    maxHp: 3,
    desc: '6 đá ngầm · 2 bẫy trôi động sau 50%',
  },
  hardcore: {
    label: 'Cực Hạn',
    emoji: '☠️',
    tag: '×1.65 Quà',
    color: '#f43f5e',
    speed: 3.25,
    hoist: 8.6,
    maxHp: 2,
    desc: 'Chỉ 2 tim · 3 bẫy động · ĐẢO CHIỀU 50% & tăng tốc 75%!',
  },
};

function angleDiff(a: number, b: number): number {
  const d = ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return Math.abs(d);
}

/** ⚙️ Minigame Trục Vớt Tàu Đắm kiểu Dredge 2.0 — 3 Cấp Độ Thử Thách + Bẫy Di Động + Đảo Chiều Vực Thẳm */
export function DredgeSalvageGame({ compact = false }: { compact?: boolean }) {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [state, setState] = useState<'idle' | 'playing' | 'win' | 'fail'>('idle');
  const [difficulty, setDifficulty] = useState<DredgeDifficulty>('standard');
  const [ring, setRing] = useState<0 | 1>(1);
  const [cursorAngle, setCursorAngle] = useState(0);
  const [progress, setProgress] = useState(0);
  const [hp, setHp] = useState(3);
  const [orbsCollected, setOrbsCollected] = useState(0);
  const [reversed, setReversed] = useState(false);
  const [hitFlash, setHitFlash] = useState<'none' | 'orb' | 'hit' | 'flip'>('none');
  const [loot, setLoot] = useState<DredgeSalvageLoot | null>(null);
  const [obstacles, setObstacles] = useState<ArcObstacle[]>([]);
  const [orbs, setOrbs] = useState<SalvageOrb[]>([]);

  const ringRef = useRef<0 | 1>(1);
  const angleRef = useRef(0);
  const progressRef = useRef(0);
  const hpRef = useRef(3);
  const orbsCountRef = useRef(0);
  const hitCdRef = useRef(0);
  const reversedRef = useRef(false);
  const obstaclesRef = useRef<ArcObstacle[]>([]);
  const orbsRef = useRef<SalvageOrb[]>([]);

  const winch = getDredgeWinchStatus(g, now);

  const buildRound = (mode: DredgeDifficulty) => {
    // Xoay nhẹ góc ngẫu nhiên an toàn (tránh spawn đè lên vị trí 0 của vòng ngoài) để mỗi lượt là 1 thử thách mới!
    const jitter = (Math.random() - 0.5) * 0.45;
    const norm = (a: number) => ((a + jitter) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const obs: ArcObstacle[] =
      mode === 'relaxed'
        ? [
            { ring: 1, angle: norm(1.05), span: 0.42 },
            { ring: 0, angle: norm(2.25), span: 0.44 },
            { ring: 1, angle: norm(3.55), span: 0.42 },
            { ring: 0, angle: norm(4.95), span: 0.42 },
            { ring: 1, angle: norm(5.65), span: 0.36 },
          ]
        : mode === 'standard'
          ? [
              { ring: 1, angle: norm(0.95), span: 0.45 },
              { ring: 0, angle: norm(2.0), span: 0.48, moving: -0.45 },
              { ring: 1, angle: norm(3.1), span: 0.46, moving: 0.55 },
              { ring: 0, angle: norm(4.15), span: 0.46 },
              { ring: 1, angle: norm(5.05), span: 0.44 },
              { ring: 0, angle: norm(5.78), span: 0.38 },
            ]
          : [
              { ring: 1, angle: norm(0.88), span: 0.47 },
              { ring: 0, angle: norm(1.75), span: 0.48, moving: -0.72 },
              { ring: 1, angle: norm(2.65), span: 0.48 },
              { ring: 0, angle: norm(3.55), span: 0.48, moving: 0.65 },
              { ring: 1, angle: norm(4.45), span: 0.46, moving: 0.78 },
              { ring: 0, angle: norm(5.25), span: 0.44 },
              { ring: 1, angle: norm(5.75), span: 0.38 },
            ];

    const orbList: SalvageOrb[] = [
      { id: 1, ring: 0, angle: norm(0.95), collected: false },
      { id: 2, ring: 1, angle: norm(2.0), collected: false },
      { id: 3, ring: 0, angle: norm(3.1), collected: false },
      { id: 4, ring: 1, angle: norm(4.2), collected: false },
      { id: 5, ring: 0, angle: norm(5.15), collected: false },
      { id: 6, ring: 1, angle: norm(0.32), collected: false },
    ];
    obstaclesRef.current = obs;
    orbsRef.current = orbList;
    setObstacles(obs);
    setOrbs(orbList);
  };

  const startDredge = () => {
    const curWinch = getDredgeWinchStatus(useGame.getState().game, Date.now());
    if (curWinch.charges <= 0) {
      toast(`⏳ Tời trục vớt đang nạp lại pin — chờ ${formatEventCountdown(curWinch.nextChargeMs)}!`, 'err');
      return;
    }
    sfx.open();
    const maxHp = DIFFICULTY_META[difficulty].maxHp;
    buildRound(difficulty);
    ringRef.current = 1;
    angleRef.current = 0;
    progressRef.current = 0;
    hpRef.current = maxHp;
    orbsCountRef.current = 0;
    hitCdRef.current = 0;
    reversedRef.current = false;
    setRing(1);
    setCursorAngle(0);
    setProgress(0);
    setHp(maxHp);
    setOrbsCollected(0);
    setReversed(false);
    setLoot(null);
    setHitFlash('none');
    setState('playing');
  };

  const swapRing = () => {
    if (state !== 'playing') return;
    const next: 0 | 1 = ringRef.current === 1 ? 0 : 1;
    ringRef.current = next;
    setRing(next);
    sfx.click();
  };

  useEffect(() => {
    if (state !== 'playing') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        swapRing();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state]);

  useEffect(() => {
    if (state !== 'playing') return;
    let raf = 0;
    let last = performance.now();
    const cfg = DIFFICULTY_META[difficulty];

    const tick = (t: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
      last = t;

      // Chế độ Cực Hạn đảo chiều quay bất ngờ tại mốc 50%!
      if (difficulty === 'hardcore' && !reversedRef.current && progressRef.current >= 50) {
        reversedRef.current = true;
        setReversed(true);
        sfx.lineStress();
        setHitFlash('flip');
        window.setTimeout(() => setHitFlash('none'), 450);
      }

      const dir = reversedRef.current ? -1 : 1;
      const speedRamp =
        difficulty === 'hardcore' && progressRef.current >= 75
          ? 1.24
          : progressRef.current >= 50 && difficulty !== 'relaxed'
            ? 1.15
            : 1;
      angleRef.current = (angleRef.current + dt * cfg.speed * speedRamp * dir + Math.PI * 2) % (Math.PI * 2);
      setCursorAngle(angleRef.current);

      // Di chuyển chướng ngại vật động sau mốc 50%
      if (progressRef.current >= 50 && difficulty !== 'relaxed') {
        let moved = false;
        for (const ob of obstaclesRef.current) {
          if (ob.moving) {
            ob.angle = (ob.angle + dt * ob.moving + Math.PI * 2) % (Math.PI * 2);
            moved = true;
          }
        }
        if (moved) setObstacles([...obstaclesRef.current]);
      }

      progressRef.current = Math.min(100, progressRef.current + dt * cfg.hoist);

      let changedOrbs = false;
      for (const orb of orbsRef.current) {
        if (!orb.collected && orb.ring === ringRef.current && angleDiff(angleRef.current, orb.angle) < 0.24) {
          orb.collected = true;
          changedOrbs = true;
          orbsCountRef.current += 1;
          setOrbsCollected(orbsCountRef.current);
          progressRef.current = Math.min(100, progressRef.current + 5.5);
          sfx.dredgeOrb(orbsCountRef.current);
          setHitFlash('orb');
          window.setTimeout(() => setHitFlash('none'), 220);
        }
      }
      if (changedOrbs) setOrbs([...orbsRef.current]);

      if (t > hitCdRef.current) {
        for (const ob of obstaclesRef.current) {
          if (ob.ring === ringRef.current && angleDiff(angleRef.current, ob.angle) < ob.span * 0.5) {
            hitCdRef.current = t + 700;
            hpRef.current = Math.max(0, hpRef.current - 1);
            setHp(hpRef.current);
            sfx.lineSnap();
            setHitFlash('hit');
            window.setTimeout(() => setHitFlash('none'), 320);
            if (hpRef.current <= 0) {
              setState('fail');
              return;
            }
            break;
          }
        }
      }

      setProgress(progressRef.current);

      if (progressRef.current >= 100) {
        const perfect = hpRef.current === cfg.maxHp && orbsCountRef.current >= 4;
        const res = apply((st, now) => grantDredgeSalvageLoot(st, orbsCountRef.current, perfect, 1, now, difficulty));
        if (res) {
          setLoot(res);
          sfx.treasureChest();
          useGame.getState().saveNow();
          void pushAll();
          toast(res.msg, 'ok');
        }
        setState('win');
        return;
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state, difficulty]);

  const polar = (r: number, a: number) => ({
    x: 130 + Math.cos(a) * r,
    y: 130 + Math.sin(a) * r,
  });

  const arcPath = (r: number, centerA: number, span: number) => {
    const startA = centerA - span / 2;
    const endA = centerA + span / 2;
    const p1 = polar(r, startA);
    const p2 = polar(r, endA);
    return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A ${r} ${r} 0 0 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  };

  const curR = ring === 1 ? 94 : 60;
  const cursorPos = polar(curR, cursorAngle);
  const modeCfg = DIFFICULTY_META[difficulty];

  return (
    <div className={`drg-wrap ${compact ? 'is-compact' : ''}`}>
      <style>{DREDGE_CSS}</style>

      <div className="drg-header">
        <div>
          <span className="drg-eyebrow">TRỤC VỚT ĐẠI DƯƠNG · 3 CẤP ĐỘ</span>
          <h3>⚓ Xoay Tời Trục Vớt Tàu Đắm Cổ Đại</h3>
          <p>
            Nhấn <b>[Space]</b> hoặc chạm vòng tròn để <b>nhảy Vòng Trong ↔ Vòng Ngoài</b> né đá ngầm đỏ &amp; gom ngọc vàng! Chọn <b>☠️ Cực Hạn</b> để nhân <b>×1.65 Quà</b> (chỉ trừ pin tời khi vớt thành công).
          </p>
        </div>
        <div className="drg-stats-pill">
          <div className="drg-sp-item">
            <span>⚡ Pin Tời</span>
            <b style={{ color: winch.charges > 0 ? '#67e8f9' : '#fca5a5' }}>
              {winch.charges}/{winch.maxCharges}
              {winch.nextChargeMs > 0 ? ` (${formatEventCountdown(winch.nextChargeMs)})` : ''}
            </b>
          </div>
          <div className="drg-sp-item"><span>⚙️ Mảnh</span><b>{fmt(g.salvageParts ?? 0)}</b></div>
          <div className="drg-sp-item"><span>🏆 Vớt</span><b>{g.dredgeWins ?? 0}</b></div>
        </div>
      </div>

      {/* 3 CẤP ĐỘ THỬ THÁCH */}
      <div className="drg-diff-row">
        {(['relaxed', 'standard', 'hardcore'] as DredgeDifficulty[]).map((m) => {
          const d = DIFFICULTY_META[m];
          const active = difficulty === m;
          return (
            <button
              key={m}
              type="button"
              disabled={state === 'playing'}
              className={`drg-diff-btn ${active ? 'active' : ''}`}
              style={{ borderColor: active ? d.color : undefined }}
              onClick={() => {
                sfx.click();
                setDifficulty(m);
              }}
            >
              <div className="drg-diff-top">
                <span>{d.emoji} {d.label}</span>
                <em style={{ color: d.color }}>{d.tag}</em>
              </div>
              <small>{d.desc}</small>
            </button>
          );
        })}
      </div>

      <div className="drg-stage-row">
        <div
          className={`drg-ring-box flash-${hitFlash}`}
          onPointerDown={() => (state === 'playing' ? swapRing() : undefined)}
          role="button"
          tabIndex={0}
        >
          <svg viewBox="0 0 260 260" className="drg-svg">
            <defs>
              <radialGradient id="drgBg" cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="#0b223d" />
                <stop offset="100%" stopColor="#030a18" />
              </radialGradient>
            </defs>
            <circle cx="130" cy="130" r="120" fill="url(#drgBg)" stroke="rgba(56, 189, 248, 0.34)" strokeWidth="2" />
            <line x1="130" y1="12" x2="130" y2="248" stroke="rgba(56, 189, 248, 0.1)" strokeWidth="1" />
            <line x1="12" y1="130" x2="248" y2="130" stroke="rgba(56, 189, 248, 0.1)" strokeWidth="1" />
            <circle cx="130" cy="130" r="94" fill="none" stroke="rgba(125, 211, 252, 0.32)" strokeWidth="14" />
            <circle cx="130" cy="130" r="60" fill="none" stroke="rgba(52, 211, 153, 0.28)" strokeWidth="14" />

            {obstacles.map((ob, idx) => (
              <path
                key={idx}
                d={arcPath(ob.ring === 1 ? 94 : 60, ob.angle, ob.span)}
                fill="none"
                stroke={ob.moving ? '#f97316' : '#ef4444'}
                strokeWidth="12"
                strokeLinecap="round"
                opacity="0.95"
              />
            ))}

            {orbs.map((orb) => {
              if (orb.collected) return null;
              const p = polar(orb.ring === 1 ? 94 : 60, orb.angle);
              return (
                <g key={orb.id}>
                  <circle cx={p.x} cy={p.y} r="7.5" fill="#fde047" stroke="#fef9c3" strokeWidth="2" />
                  <circle cx={p.x} cy={p.y} r="11.5" fill="none" stroke="rgba(250, 204, 21, 0.45)" strokeWidth="1.5" />
                </g>
              );
            })}

            {state === 'playing' && (
              <g>
                <line x1="130" y1="130" x2={cursorPos.x} y2={cursorPos.y} stroke={reversed ? '#fb7185' : 'rgba(103, 232, 249, 0.7)'} strokeWidth="2.2" strokeDasharray="4 3" />
                <circle cx={cursorPos.x} cy={cursorPos.y} r="9.5" fill={reversed ? '#f43f5e' : '#38bdf8'} stroke="#ffffff" strokeWidth="2.5" />
              </g>
            )}

            <circle cx="130" cy="130" r="34" fill="#071225" stroke={reversed ? '#f43f5e' : modeCfg.color} strokeWidth="2.4" />
            <text x="130" y="126" textAnchor="middle" fill="#fef08a" fontSize="16" fontWeight="900">
              {Math.round(progress)}%
            </text>
            <text x="130" y="143" textAnchor="middle" fill={reversed ? '#fda4af' : '#7dd3fc'} fontSize="8.5" fontWeight="800">
              {state === 'playing' ? (reversed ? '↺ ĐẢO CHIỀU!' : ring === 1 ? 'VÒNG NGOÀI' : 'VÒNG TRONG') : modeCfg.label.toUpperCase()}
            </text>
          </svg>
        </div>

        <div className="drg-side">
          <div className="drg-hud-grid">
            <div className="drg-kpi">
              <span>❤️ Độ bền tời</span>
              <b>{'🩵'.repeat(Math.min(hp, modeCfg.maxHp))}{'🖤'.repeat(Math.max(0, modeCfg.maxHp - hp))}</b>
            </div>
            <div className="drg-kpi">
              <span>✨ Ngọc trục vớt</span>
              <b style={{ color: '#fde047' }}>{orbsCollected} / 6</b>
            </div>
          </div>

          {reversed && state === 'playing' && (
            <div className="drg-alert-flip">⚠️ XOÁY VỰC THẲM — TRỤC TỜI ĐÃ ĐẢO CHIỀU QUAY!</div>
          )}

          {state === 'idle' && (
            <button type="button" className="drg-btn primary" disabled={winch.charges <= 0} onClick={startDredge}>
              {winch.charges > 0
                ? `${modeCfg.emoji} Thả Tời (${modeCfg.label} · ${modeCfg.tag})`
                : `⏳ Đang nạp pin tời (${formatEventCountdown(winch.nextChargeMs)})`}
            </button>
          )}

          {state === 'playing' && (
            <button type="button" className="drg-btn swap" onPointerDown={swapRing}>
              🔄 NHẢY VÒNG ({ring === 1 ? '→ Vòng Trong' : '→ Vòng Ngoài'}) [Space]
            </button>
          )}

          {state === 'win' && loot && (
            <div className="drg-result win">
              <b>🎉 TRỤC VỚT THÀNH CÔNG!</b>
              <p>{loot.msg}</p>
              <button type="button" className="drg-btn primary" disabled={winch.charges <= 0} onClick={startDredge}>
                {winch.charges > 0
                  ? `⚓ Trục Vớt Lượt Tiếp (${winch.charges}/${winch.maxCharges} ⚡)`
                  : `⏳ Đang nạp pin tời (${formatEventCountdown(winch.nextChargeMs)})`}
              </button>
            </div>
          )}

          {state === 'fail' && (
            <div className="drg-result fail">
              <b>💥 Dây tời vướng đá ngầm tàu đắm!</b>
              <p>Chú ý mảnh màu cam sẽ trôi động sau 50% (và chế độ Cực Hạn sẽ đảo chiều quay)!</p>
              <button type="button" className="drg-btn primary" onClick={startDredge}>
                🔄 Thử Trục Vớt Lại
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const DREDGE_CSS = `
.drg-wrap { display: flex; flex-direction: column; gap: 12px; color: #e2e8f0; }
.drg-header {
  position: relative; overflow: hidden;
  display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  padding: 17px 19px; border-radius: 18px;
  background:
    linear-gradient(108deg, rgba(5, 16, 36, 0.92) 0%, rgba(5, 18, 40, 0.66) 56%, rgba(4, 12, 26, 0.86) 100%),
    url('./assets/events/banner_quests.jpg') center/cover no-repeat;
  border: 1px solid rgba(56, 189, 248, 0.48);
  box-shadow: 0 14px 32px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.12);
}
.drg-header > * { position: relative; z-index: 2; }
.drg-eyebrow { font-size: 10px; font-weight: 900; letter-spacing: 0.14em; color: #67e8f9; text-shadow: 0 1px 8px rgba(0,0,0,0.7); }
.drg-header h3 { margin: 3px 0; font-size: 17px; color: #fffbeb; font-weight: 900; text-shadow: 0 2px 10px rgba(0,0,0,0.72); }
.drg-header p { margin: 0; font-size: 12px; color: #e2e8f0; max-width: 580px; line-height: 1.45; text-shadow: 0 1px 6px rgba(0,0,0,0.65); }
.drg-stats-pill { display: flex; gap: 7px; }
.drg-sp-item {
  display: flex; flex-direction: column; align-items: center; min-width: 60px;
  padding: 6px 10px; border-radius: 12px;
  background: rgba(2, 10, 26, 0.66); border: 1px solid rgba(250, 204, 21, 0.36);
  backdrop-filter: blur(8px);
}
.drg-sp-item span { font-size: 10px; color: #cbd5e1; font-weight: 700; }
.drg-sp-item b { font-size: 13.5px; color: #fef08a; font-variant-numeric: tabular-nums; }

.drg-diff-row { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.drg-diff-btn {
  text-align: left; padding: 9px 11px; border-radius: 12px; cursor: pointer;
  background: rgba(8, 16, 34, 0.88); border: 1.5px solid rgba(148, 163, 184, 0.22);
  color: #cbd5e1; display: flex; flex-direction: column; gap: 3px;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease;
}
.drg-diff-btn:hover:not(:disabled) { transform: translateY(-1px); background: rgba(14, 26, 52, 0.94); }
.drg-diff-btn.active { background: rgba(15, 29, 58, 0.96); box-shadow: 0 0 16px rgba(56, 189, 248, 0.2); }
.drg-diff-btn:disabled { opacity: 0.6; cursor: not-allowed; }
.drg-diff-top { display: flex; align-items: center; justify-content: space-between; gap: 4px; font-size: 12px; font-weight: 900; color: #fff; }
.drg-diff-top em { font-style: normal; font-size: 10.5px; font-weight: 900; }
.drg-diff-btn small { font-size: 10.5px; color: #94a3b8; line-height: 1.25; }

.drg-stage-row { display: grid; grid-template-columns: 266px minmax(0, 1fr); gap: 16px; align-items: center; }
.drg-ring-box {
  width: 260px; height: 260px; border-radius: 50%; cursor: pointer;
  user-select: none; -webkit-user-select: none; touch-action: manipulation;
  transition: transform 0.12s ease, box-shadow 0.15s ease;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55), 0 0 24px rgba(14, 165, 233, 0.18);
}
.drg-ring-box.flash-orb { box-shadow: 0 0 30px rgba(250, 204, 21, 0.78); }
.drg-ring-box.flash-hit { box-shadow: 0 0 32px rgba(239, 68, 68, 0.9); transform: scale(0.97); }
.drg-ring-box.flash-flip { box-shadow: 0 0 36px rgba(244, 63, 94, 0.92); transform: scale(1.03); }
.drg-svg { width: 100%; height: 100%; display: block; }
.drg-side { display: flex; flex-direction: column; gap: 11px; width: 100%; }
.drg-hud-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 9px; }
.drg-kpi {
  padding: 10px 12px; border-radius: 12px; background: rgba(9, 18, 36, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.22); display: flex; flex-direction: column; gap: 3px;
  font-size: 11.5px; color: #94a3b8;
}
.drg-kpi b { font-size: 15px; color: #f8fafc; }
.drg-alert-flip {
  padding: 7px 11px; border-radius: 10px; font-size: 11.5px; font-weight: 900; text-align: center;
  background: rgba(225, 29, 72, 0.22); border: 1px solid rgba(251, 113, 133, 0.7); color: #fecdd3;
}
.drg-btn {
  padding: 12px 18px; border-radius: 12px; font-size: 13.5px; font-weight: 900;
  cursor: pointer; border: 1.5px solid transparent; transition: transform 0.12s ease, filter 0.15s ease;
  touch-action: manipulation; user-select: none; -webkit-user-select: none;
}
.drg-btn:hover { transform: translateY(-1px); filter: brightness(1.06); }
.drg-btn.primary { background: linear-gradient(135deg, #fde047, #f59e0b) !important; color: #1c1002 !important; border-color: #fef08a !important; }
.drg-btn.swap {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6) !important; color: #ffffff !important;
  border-color: #7dd3fc !important; box-shadow: 0 0 22px rgba(14, 165, 233, 0.45);
}
.drg-result { padding: 12px 14px; border-radius: 14px; display: flex; flex-direction: column; gap: 8px; }
.drg-result.win { background: rgba(6, 78, 59, 0.36); border: 1px solid rgba(52, 211, 153, 0.65); }
.drg-result.fail { background: rgba(127, 29, 29, 0.36); border: 1px solid rgba(248, 113, 113, 0.62); }
.drg-result b { font-size: 13.5px; color: #fef08a; }
.drg-result p { margin: 0; font-size: 12px; color: #e2e8f0; }

@media (max-width: 720px) {
  .drg-header { padding: 11px 12px; gap: 8px; }
  .drg-header h3 { font-size: 14.5px; }
  .drg-header p { font-size: 11px; }
  .drg-stats-pill { width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .drg-sp-item { min-width: 0; padding: 5px 6px; }
  .drg-diff-row { gap: 6px; }
  .drg-diff-btn { padding: 7px 8px; }
  .drg-diff-top { flex-direction: column; align-items: flex-start; gap: 2px; font-size: 11px; }
  .drg-diff-btn small { display: none; }
  .drg-stage-row { grid-template-columns: 1fr; justify-items: center; gap: 11px; }
  .drg-ring-box { width: min(218px, 64vw); height: min(218px, 64vw); }
  .drg-btn { min-height: 46px; width: 100%; font-size: 13px; }
}
`;
