import { useEffect, useRef, useState } from 'react';
import { grantDredgeSalvageLoot, type DredgeSalvageLoot } from '../game/logic/fishingFeatures';
import { fmt } from '../game/utils';
import { pushAll } from '../services/online';
import { useGame } from '../store';
import { sfx } from '../world/sfx';

interface ArcObstacle {
  ring: 0 | 1; // 0 = inner, 1 = outer
  angle: number; // radians 0..2PI
  span: number; // radians
}

interface SalvageOrb {
  id: number;
  ring: 0 | 1;
  angle: number;
  collected: boolean;
}

const MAX_HP = 3;

function angleDiff(a: number, b: number): number {
  let d = ((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return Math.abs(d);
}

/** ⚙️ Minigame Trục Vớt Tàu Đắm kiểu Dredge — 2 vòng đồng tâm xoay tời né chướng ngại & gom mảnh trục vớt! */
export function DredgeSalvageGame({ compact = false }: { compact?: boolean }) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [state, setState] = useState<'idle' | 'playing' | 'win' | 'fail'>('idle');
  const [relaxedMode, setRelaxedMode] = useState(false);
  const [ring, setRing] = useState<0 | 1>(1);
  const [cursorAngle, setCursorAngle] = useState(0);
  const [progress, setProgress] = useState(0);
  const [hp, setHp] = useState(MAX_HP);
  const [orbsCollected, setOrbsCollected] = useState(0);
  const [hitFlash, setHitFlash] = useState<'none' | 'orb' | 'hit'>('none');
  const [loot, setLoot] = useState<DredgeSalvageLoot | null>(null);
  const [obstacles, setObstacles] = useState<ArcObstacle[]>([]);
  const [orbs, setOrbs] = useState<SalvageOrb[]>([]);

  const ringRef = useRef<0 | 1>(1);
  const angleRef = useRef(0);
  const progressRef = useRef(0);
  const hpRef = useRef(MAX_HP);
  const orbsCountRef = useRef(0);
  const hitCdRef = useRef(0);
  const obstaclesRef = useRef<ArcObstacle[]>([]);
  const orbsRef = useRef<SalvageOrb[]>([]);

  const buildRound = () => {
    const obs: ArcObstacle[] = [
      { ring: 1, angle: 1.05, span: 0.42 },
      { ring: 0, angle: 2.25, span: 0.45 },
      { ring: 1, angle: 3.55, span: 0.44 },
      { ring: 0, angle: 4.95, span: 0.44 },
      { ring: 1, angle: 5.75, span: 0.36 },
    ];
    const orbList: SalvageOrb[] = [
      { id: 1, ring: 0, angle: 1.05, collected: false },
      { id: 2, ring: 1, angle: 2.25, collected: false },
      { id: 3, ring: 0, angle: 3.55, collected: false },
      { id: 4, ring: 1, angle: 4.95, collected: false },
      { id: 5, ring: 0, angle: 5.75, collected: false },
      { id: 6, ring: 1, angle: 0.35, collected: false },
    ];
    obstaclesRef.current = obs;
    orbsRef.current = orbList;
    setObstacles(obs);
    setOrbs(orbList);
  };

  const startDredge = () => {
    sfx.open();
    buildRound();
    ringRef.current = 1;
    angleRef.current = 0;
    progressRef.current = 0;
    hpRef.current = MAX_HP;
    orbsCountRef.current = 0;
    hitCdRef.current = 0;
    setRing(1);
    setCursorAngle(0);
    setProgress(0);
    setHp(MAX_HP);
    setOrbsCollected(0);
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

  // Phím Space / Enter để nhảy giữa 2 vòng đồng tâm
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

  // Vòng lặp 60fps xoay trục tời trục vớt
  useEffect(() => {
    if (state !== 'playing') return;
    let raf = 0;
    let last = performance.now();
    const angularSpeed = relaxedMode ? 1.38 : 2.12; // rad/s
    const hoistRate = relaxedMode ? 10.5 : 13.5; // % per second

    const tick = (t: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
      last = t;

      angleRef.current = (angleRef.current + dt * angularSpeed) % (Math.PI * 2);
      setCursorAngle(angleRef.current);

      progressRef.current = Math.min(100, progressRef.current + dt * hoistRate);

      // Kiểm tra gom mảnh trục vớt vàng trên vòng hiện tại
      let changedOrbs = false;
      for (const orb of orbsRef.current) {
        if (!orb.collected && orb.ring === ringRef.current && angleDiff(angleRef.current, orb.angle) < 0.24) {
          orb.collected = true;
          changedOrbs = true;
          orbsCountRef.current += 1;
          setOrbsCollected(orbsCountRef.current);
          progressRef.current = Math.min(100, progressRef.current + 6.5);
          sfx.dredgeOrb(orbsCountRef.current);
          setHitFlash('orb');
          window.setTimeout(() => setHitFlash('none'), 220);
        }
      }
      if (changedOrbs) setOrbs([...orbsRef.current]);

      // Kiểm tra va chạm mảng rỉ sét / đá ngầm trên vòng hiện tại
      if (t > hitCdRef.current) {
        for (const ob of obstaclesRef.current) {
          if (ob.ring === ringRef.current && angleDiff(angleRef.current, ob.angle) < ob.span * 0.5) {
            hitCdRef.current = t + 750;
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
        const perfect = hpRef.current === MAX_HP && orbsCountRef.current >= 4;
        const res = apply((st, now) => grantDredgeSalvageLoot(st, orbsCountRef.current, perfect, 1, now));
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
  }, [state, relaxedMode]);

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

  return (
    <div className={`drg-wrap ${compact ? 'is-compact' : ''}`}>
      <style>{DREDGE_CSS}</style>

      <div className="drg-header">
        <div>
          <span className="drg-eyebrow">TRỤC VỚT TÀU ĐẮM · KIỂU DREDGE</span>
          <h3>⚓ Xoay Tời Đồng Tâm Thu Thập Mảnh Cổ Đại</h3>
          <p>
            Nhấn <b>[Space]</b> hoặc chạm vòng tròn để <b>nhảy qua lại giữa Vòng Trong &amp; Vòng Ngoài</b> — né mảnh vỡ đỏ và gom ngọc vàng để nhận <b>⚙️ Mảnh Trục Vớt</b> rèn 6 Cần Câu Cổ Đại!
          </p>
        </div>
        <div className="drg-stats-pill">
          <span>⚙️ Mảnh: <b>{fmt(g.salvageParts ?? 0)}</b></span>
          <span>🐚 Sò: <b>{fmt(g.shells ?? 0)}</b></span>
          <span>🏆 Đã vớt: <b>{g.dredgeWins ?? 0}</b></span>
        </div>
      </div>

      <div className="drg-stage-row">
        <div
          className={`drg-ring-box flash-${hitFlash}`}
          onPointerDown={() => (state === 'playing' ? swapRing() : undefined)}
          role="button"
          tabIndex={0}
        >
          <svg viewBox="0 0 260 260" className="drg-svg">
            {/* Nền radar biển sâu */}
            <circle cx="130" cy="130" r="118" fill="rgba(4, 15, 32, 0.9)" stroke="rgba(56, 189, 248, 0.25)" strokeWidth="2" />
            <circle cx="130" cy="130" r="94" fill="none" stroke="rgba(125, 211, 252, 0.34)" strokeWidth="14" />
            <circle cx="130" cy="130" r="60" fill="none" stroke="rgba(52, 211, 153, 0.3)" strokeWidth="14" />

            {/* Mảnh vỡ đá ngầm màu đỏ cần né */}
            {obstacles.map((ob, idx) => (
              <path
                key={idx}
                d={arcPath(ob.ring === 1 ? 94 : 60, ob.angle, ob.span)}
                fill="none"
                stroke="#ef4444"
                strokeWidth="12"
                strokeLinecap="round"
                opacity="0.92"
              />
            ))}

            {/* Ngọc trục vớt vàng cần gom */}
            {orbs.map((orb) => {
              if (orb.collected) return null;
              const p = polar(orb.ring === 1 ? 94 : 60, orb.angle);
              return (
                <g key={orb.id}>
                  <circle cx={p.x} cy={p.y} r="7.5" fill="#fde047" stroke="#fef9c3" strokeWidth="2" />
                  <circle cx={p.x} cy={p.y} r="11" fill="none" stroke="rgba(250, 204, 21, 0.45)" strokeWidth="1.5" />
                </g>
              );
            })}

            {/* Con trỏ tời của người chơi */}
            {state === 'playing' && (
              <g>
                <line x1="130" y1="130" x2={cursorPos.x} y2={cursorPos.y} stroke="rgba(103, 232, 249, 0.55)" strokeWidth="2" strokeDasharray="3 3" />
                <circle cx={cursorPos.x} cy={cursorPos.y} r="9" fill="#38bdf8" stroke="#ffffff" strokeWidth="2.5" />
              </g>
            )}

            {/* Trục giữa hiện % tiến độ kéo */}
            <circle cx="130" cy="130" r="32" fill="#091529" stroke="#facc15" strokeWidth="2.2" />
            <text x="130" y="126" textAnchor="middle" fill="#fef08a" fontSize="15" fontWeight="900">
              {Math.round(progress)}%
            </text>
            <text x="130" y="142" textAnchor="middle" fill="#7dd3fc" fontSize="8.5" fontWeight="700">
              {state === 'playing' ? (ring === 1 ? 'VÒNG NGOÀI' : 'VÒNG TRONG') : 'SẴN SÀNG'}
            </text>
          </svg>
        </div>

        <div className="drg-side">
          <div className="drg-hud-grid">
            <div className="drg-kpi">
              <span>❤️ Độ bền tời</span>
              <b>{'🩵'.repeat(hp)}{'🖤'.repeat(Math.max(0, MAX_HP - hp))}</b>
            </div>
            <div className="drg-kpi">
              <span>✨ Ngọc trục vớt</span>
              <b style={{ color: '#fde047' }}>{orbsCollected} / 6</b>
            </div>
          </div>

          <label className="drg-relax-toggle">
            <input
              type="checkbox"
              checked={relaxedMode}
              disabled={state === 'playing'}
              onChange={(e) => setRelaxedMode(e.target.checked)}
            />
            <span>🌿 Chế Độ Thư Giãn (Tốc độ quay êm dịu kiểu Dredge)</span>
          </label>

          {state === 'idle' && (
            <button type="button" className="drg-btn primary" onClick={startDredge}>
              ⚓ Thả Tời Trục Vớt Tàu Đắm Ngay!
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
              <button type="button" className="drg-btn primary" onClick={startDredge}>
                ⚓ Trục Vớt Lượt Tiếp Theo
              </button>
            </div>
          )}

          {state === 'fail' && (
            <div className="drg-result fail">
              <b>💥 Dây tời vướng mảnh vỡ tàu đắm!</b>
              <p>Bật Chế Độ Thư Giãn nếu muốn quay chậm dễ né hơn nhé.</p>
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
.drg-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
  color: #e2e8f0;
}
.drg-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 13px 15px;
  border-radius: 15px;
  background: linear-gradient(135deg, rgba(14, 116, 144, 0.25), rgba(15, 23, 42, 0.9));
  border: 1px solid rgba(56, 189, 248, 0.36);
}
.drg-eyebrow {
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.14em;
  color: #67e8f9;
}
.drg-header h3 {
  margin: 3px 0;
  font-size: 17px;
  color: #fffbeb;
}
.drg-header p {
  margin: 0;
  font-size: 12.5px;
  color: #cbd5e1;
  max-width: 620px;
}
.drg-stats-pill {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(2, 8, 22, 0.68);
  border: 1px solid rgba(250, 204, 21, 0.32);
  font-size: 12.5px;
}
.drg-stage-row {
  display: grid;
  grid-template-columns: 270px minmax(0, 1fr);
  gap: 18px;
  align-items: center;
}
.drg-ring-box {
  width: 260px;
  height: 260px;
  border-radius: 50%;
  cursor: pointer;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  touch-action: manipulation;
  transition: transform 0.12s ease, box-shadow 0.15s ease;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
}
.drg-ring-box.flash-orb {
  box-shadow: 0 0 28px rgba(250, 204, 21, 0.72);
}
.drg-ring-box.flash-hit {
  box-shadow: 0 0 32px rgba(239, 68, 68, 0.88);
  transform: scale(0.97);
}
.drg-svg {
  width: 100%;
  height: 100%;
  display: block;
}
.drg-side {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
}
.drg-hud-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.drg-kpi {
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(10, 20, 38, 0.84);
  border: 1px solid rgba(148, 163, 184, 0.24);
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  color: #94a3b8;
}
.drg-kpi b {
  font-size: 15px;
  color: #f8fafc;
}
.drg-relax-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: #a7f3d0;
  cursor: pointer;
}
.drg-btn {
  padding: 12px 18px;
  border-radius: 12px;
  font-size: 14px;
  font-weight: 900;
  cursor: pointer;
  border: 1.5px solid transparent;
  transition: transform 0.12s ease, filter 0.15s ease;
}
.drg-btn:hover { transform: translateY(-1px); filter: brightness(1.06); }
.drg-btn.primary {
  background: linear-gradient(135deg, #fbbf24, #eab308) !important;
  color: #1c1002 !important;
  text-shadow: none !important;
  border-color: #fef08a !important;
}
.drg-btn.swap {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6) !important;
  color: #ffffff !important;
  border-color: #7dd3fc !important;
  box-shadow: 0 0 22px rgba(14, 165, 233, 0.45);
  touch-action: manipulation;
  user-select: none;
  -webkit-user-select: none;
}
.drg-result {
  padding: 12px 14px;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.drg-result.win {
  background: rgba(6, 78, 59, 0.35);
  border: 1px solid rgba(52, 211, 153, 0.65);
}
.drg-result.fail {
  background: rgba(127, 29, 29, 0.35);
  border: 1px solid rgba(248, 113, 113, 0.6);
}
.drg-result b { font-size: 14px; color: #fef08a; }
.drg-result p { margin: 0; font-size: 12.5px; color: #e2e8f0; }
@media (max-width: 720px) {
  .drg-stage-row {
    grid-template-columns: 1fr;
    justify-items: center;
    gap: 12px;
  }
  .drg-ring-box {
    width: min(226px, 66vw);
    height: min(226px, 66vw);
  }
  .drg-btn {
    min-height: 46px;
    width: 100%;
  }
}
@media (max-height: 500px) {
  .drg-header { padding: 8px 11px; }
  .drg-header p { display: none; }
  .drg-stage-row {
    grid-template-columns: 184px minmax(0, 1fr);
    gap: 12px;
    align-items: center;
  }
  .drg-ring-box {
    width: 176px;
    height: 176px;
  }
  .drg-side { gap: 7px; }
  .drg-kpi { padding: 7px 9px; }
  .drg-btn { padding: 9px 14px; min-height: 40px; }
}
`;
