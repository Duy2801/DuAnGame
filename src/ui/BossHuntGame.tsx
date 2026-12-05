import { useEffect, useRef, useState } from 'react';
import {
  BOSS_TOKEN_COST,
  LEVIATHAN_BOSSES,
  getApexVortexStatus,
  mapLabel,
  type LeviathanBossDef,
} from '../game/config/fishingFeatures';
import { formatEventCountdown } from '../game/config/events';
import {
  buyBossSummonToken,
  canEnterBossHuntFree,
  consumeBossHuntEntry,
  grantBossHuntVictory,
} from '../game/logic/fishingFeatures';
import { activeTackle } from '../game/logic/life';
import { fmt } from '../game/utils';
import { pushAll } from '../services/online';
import { useGame } from '../store';
import { sfx } from '../world/sfx';

/** 🐋 Đấu Trường Săn Thủy Quái Đại Dương (4 Boss Leviathan đa pha kiểu Fisch Megalodon/Kraken Hunt!) */
export function BossHuntGame() {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [selectedBoss, setSelectedBoss] = useState<LeviathanBossDef>(LEVIATHAN_BOSSES[0]);
  const [phase, setPhase] = useState<'lobby' | 'fight' | 'win' | 'lose'>('lobby');
  const [bossHp, setBossHp] = useState(100);
  const [playerHp, setPlayerHp] = useState(4);
  const [needle, setNeedle] = useState(0.5);
  const [zoneX, setZoneX] = useState(0.35);
  const [surge, setSurge] = useState<'normal' | 'danger' | 'stunned'>('normal');
  const [perfectCount, setPerfectCount] = useState(0);
  const [popMsg, setPopMsg] = useState<string | null>(null);
  const [victoryMsg, setVictoryMsg] = useState<string>('');

  const needleRef = useRef(0.5);
  const surgeRef = useRef<'normal' | 'danger' | 'stunned'>('normal');
  const bossHpRef = useRef(100);
  const playerHpRef = useRef(4);
  const perfectRef = useRef(0);

  const apex = getApexVortexStatus(now);
  const freeEntry = canEnterBossHuntFree(now);
  const tackle = activeTackle(g);
  const zoneW = Math.min(0.42, 0.22 + tackle.zone * 0.45);
  const baseDmg = Math.round(14 + tackle.rare * 1.4);

  const startFight = (boss: LeviathanBossDef) => {
    const entry = apply((st, t) => consumeBossHuntEntry(st, t));
    if (!entry?.ok) {
      toast(entry?.msg ?? 'Chưa đủ điều kiện vào Đấu Trường Thủy Quái!', 'err');
      return;
    }
    sfx.bigCatch();
    setSelectedBoss(boss);
    bossHpRef.current = boss.maxHp;
    playerHpRef.current = 4;
    perfectRef.current = 0;
    surgeRef.current = 'normal';
    setBossHp(boss.maxHp);
    setPlayerHp(4);
    setPerfectCount(0);
    setSurge('normal');
    setZoneX(0.2 + Math.random() * (0.6 - zoneW));
    setPopMsg(entry.msg);
    setPhase('fight');
    useGame.getState().saveNow();
  };

  const handleBuyToken = (currency: 'gold' | 'shells') => {
    const res = apply((st) => buyBossSummonToken(st, currency));
    if (res?.ok) {
      sfx.buy();
      useGame.getState().saveNow();
      void pushAll();
      toast(res.msg, 'ok');
    } else if (res) {
      toast(res.msg, 'err');
    }
  };

  useEffect(() => {
    if (phase !== 'fight') return;
    let raf = 0;
    let last = performance.now();
    let rad = 0;
    let elapsed = 0;
    const speed = 1.18 * selectedBoss.speed * Math.max(0.75, tackle.slow);

    const loop = (t: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
      last = t;
      elapsed += dt * 1000;

      const cycle = elapsed % 5600;
      const nextS: 'normal' | 'danger' | 'stunned' =
        cycle >= 2900 && cycle < 4050 ? 'danger' : cycle >= 4050 ? 'stunned' : 'normal';
      if (nextS !== surgeRef.current) {
        surgeRef.current = nextS;
        setSurge(nextS);
        if (nextS === 'danger') sfx.lineStress();
      }
      const mult = nextS === 'danger' ? 1.55 : nextS === 'stunned' ? 0.58 : 1;
      rad += dt * speed * mult * Math.PI;
      const v = (Math.sin(rad) + 1) / 2;
      needleRef.current = v;
      setNeedle(v);
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, selectedBoss, tackle.slow]);

  const strike = () => {
    if (phase !== 'fight') return;
    const v = needleRef.current;

    if (surgeRef.current === 'danger') {
      sfx.lineSnap();
      playerHpRef.current -= 1;
      setPlayerHp(playerHpRef.current);
      setPopMsg('💥 BỊ SÓNG THỦY QUÁI QUẬT NGƯỢC! (-1 Tim)');
      if (playerHpRef.current <= 0) setPhase('lose');
      return;
    }

    if (v >= zoneX && v <= zoneX + zoneW) {
      const isCenter = Math.abs(v - (zoneX + zoneW / 2)) <= zoneW * 0.25;
      const isStun = surgeRef.current === 'stunned';
      const dmg = Math.round(baseDmg * (isStun ? 1.85 : isCenter ? 1.45 : 1));
      if (isCenter || isStun) {
        perfectRef.current += 1;
        setPerfectCount(perfectRef.current);
      }
      sfx.bossHit(isCenter || isStun);
      bossHpRef.current = Math.max(0, bossHpRef.current - dmg);
      setBossHp(bossHpRef.current);
      setZoneX(0.12 + Math.random() * Math.max(0.12, 0.76 - zoneW));
      setPopMsg(isStun ? `💫 ĐÒN CHÍ MẠNG CHOÁNG! -${dmg} HP` : isCenter ? `⚡ CHUẨN TÂM! -${dmg} HP` : `🎣 KÉO TRÚNG! -${dmg} HP`);

      if (bossHpRef.current <= 0) {
        const res = apply((st, t) => grantBossHuntVictory(st, selectedBoss, perfectRef.current, t));
        if (res) {
          setVictoryMsg(res.msg);
          sfx.rarityCatch('mythic', true);
          useGame.getState().saveNow();
          void pushAll();
          toast(res.msg, 'ok');
        }
        setPhase('win');
      }
    } else {
      sfx.lineSnap();
      playerHpRef.current -= 1;
      setPlayerHp(playerHpRef.current);
      setPopMsg('💥 GIẬT TRƯỢT! Thủy quái giằng ngược (-1 Tim)');
      if (playerHpRef.current <= 0) setPhase('lose');
    }
  };

  useEffect(() => {
    if (phase !== 'fight') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        strike();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, zoneX, zoneW]);

  return (
    <div className="bh-wrap">
      <style>{BOSS_HUNT_CSS}</style>

      <div className="bh-hero">
        <div>
          <span className="bh-eyebrow">ĐẤU TRƯỜNG SĂN THỦY QUÁI · APEX LEVIATHAN</span>
          <h3>🐋 Thách Đấu 4 Thủy Quái Huyền Thoại Săn 🐉 Vảy &amp; 🌌 Cổ Vật Vũ Trụ</h3>
          <p>
            Vào chiến đấu <b>MIỄN PHÍ</b> khi Xoáy Thủy Quái mở (4 phút / mỗi 15 phút), hoặc dùng <b>🗿 Lệnh Triệu Hồi</b> bất cứ lúc nào!
          </p>
        </div>
        <div className="bh-wallet">
          <span>🐉 Vảy: <b>{g.bossScales ?? 0}</b></span>
          <span>🗿 Lệnh: <b>{g.bossTokens ?? 0}</b></span>
          <span>🏆 Thắng: <b>{g.bossHuntWins ?? 0}</b></span>
        </div>
      </div>

      <div className={`bh-status-bar ${apex.active ? 'live' : ''}`}>
        <span>
          {apex.active
            ? `🔥 ${apex.title.toUpperCase()} ĐANG MỞ — VÀO CHIẾN ĐẤU MIỄN PHÍ! (Còn ${formatEventCountdown(apex.msLeft)})`
            : `⏳ Xoáy Thủy Quái kế tiếp sau ${formatEventCountdown(apex.nextInMs)} — hoặc mua 🗿 Lệnh Triệu Hồi để khiêu chiến ngay!`}
        </span>
        {!apex.active && (
          <div className="bh-token-btns">
            <button type="button" className="bh-btn gold sm" disabled={g.gold < BOSS_TOKEN_COST.gold} onClick={() => handleBuyToken('gold')}>
              🗿 Mua Lệnh (🪙 {fmt(BOSS_TOKEN_COST.gold)})
            </button>
            <button type="button" className="bh-btn sec sm" disabled={(g.shells ?? 0) < BOSS_TOKEN_COST.shells} onClick={() => handleBuyToken('shells')}>
              🗿 Đổi (🐚 {BOSS_TOKEN_COST.shells})
            </button>
          </div>
        )}
      </div>

      {phase === 'lobby' && (
        <div className="bh-grid">
          {LEVIATHAN_BOSSES.map((b) => (
            <div key={b.id} className="bh-card" style={{ borderColor: `${b.color}66` }}>
              <div className="bh-card-top">
                <span className="bh-boss-ico" style={{ boxShadow: `0 0 18px ${b.glow}` }}>{b.emoji}</span>
                <div>
                  <small style={{ color: b.color }}>{mapLabel(b.worldId)} · {b.title}</small>
                  <h4>{b.name}</h4>
                </div>
              </div>
              <p>{b.desc}</p>
              <div className="bh-rewards">
                <span>🪙 {fmt(b.rewardGold)}</span>
                <span>🐚 {b.rewardShells}</span>
                <span>💎 {b.rewardGems}</span>
                <span>🐉 +{b.rewardScales} Vảy</span>
                <span>⚙️ +{b.rewardSalvage} Mảnh</span>
              </div>
              <button
                type="button"
                className="bh-btn gold"
                disabled={!freeEntry && (g.bossTokens ?? 0) < 1}
                onClick={() => startFight(b)}
              >
                {freeEntry ? '⚔️ Khiêu Chiến Miễn Phí!' : (g.bossTokens ?? 0) > 0 ? '🗿 Dùng 1 Lệnh Khiêu Chiến!' : '🔒 Cần Xoáy Mở / 1 Lệnh'}
              </button>
            </div>
          ))}
        </div>
      )}

      {phase === 'fight' && (
        <div className={`bh-arena surge-${surge}`} style={{ borderColor: selectedBoss.color }}>
          <div className="bh-arena-head">
            <div className="bh-boss-title">
              <span className="bh-boss-big">{selectedBoss.emoji}</span>
              <div>
                <h4>{selectedBoss.name}</h4>
                <small>
                  {surge === 'danger'
                    ? '⚠️ SÓNG THỦY QUÁI ĐỎ RỰC — ĐỪNG BẤM!'
                    : surge === 'stunned'
                      ? '💫 THỦY QUÁI CHOÁNG VÁNG — GIẬT ×1.85 SÁT THƯƠNG!'
                      : '🎯 Canh bóng vào vùng sáng để giật kéo sát thương!'}
                </small>
              </div>
            </div>
            <div className="bh-hearts">
              {'❤️'.repeat(playerHp)}{'🖤'.repeat(Math.max(0, 4 - playerHp))}
            </div>
          </div>

          <div className="bh-hp-wrap">
            <div className="bh-hp-label">
              <span>HP Thủy Quái</span>
              <b>{bossHp} / {selectedBoss.maxHp}</b>
            </div>
            <div className="bh-hp-bar">
              <div style={{ width: `${Math.round((bossHp / selectedBoss.maxHp) * 100)}%`, background: `linear-gradient(90deg, ${selectedBoss.color}, #f43f5e)` }} />
            </div>
          </div>

          <div className={`bh-track surge-${surge}`} onPointerDown={strike}>
            <div className="bh-sweet" style={{ left: `${zoneX * 100}%`, width: `${zoneW * 100}%` }} />
            <div className="bh-needle" style={{ left: `${needle * 100}%` }}>{selectedBoss.emoji}</div>
          </div>

          {popMsg && <div className="bh-pop">{popMsg}</div>}

          <div className="bh-arena-foot">
            <button type="button" className="bh-btn gold big" onPointerDown={strike}>
              ⚡ GIẬT CẦN TẤN CÔNG! [Space]
            </button>
            <button type="button" className="bh-btn sec" onClick={() => setPhase('lobby')}>
              Rút lui
            </button>
          </div>
        </div>
      )}

      {phase === 'win' && (
        <div className="bh-end win">
          <h3>🏆 CHIẾN THẮNG LẪY LỪNG!</h3>
          <p>{victoryMsg}</p>
          <span className="bh-perf">⚡ Cú đánh chí mạng: <b>{perfectCount}</b></span>
          <button type="button" className="bh-btn gold" onClick={() => setPhase('lobby')}>
            🐋 Quay Lại Đấu Trường
          </button>
        </div>
      )}

      {phase === 'lose' && (
        <div className="bh-end lose">
          <h3>💥 Dây Cước Đứt Trước Sức Mạnh Thủy Quái!</h3>
          <p>Hãy nâng Cần Câu, Phù Phép Bền Bỉ và né pha sóng đỏ rồi khiêu chiến lại nhé!</p>
          <button type="button" className="bh-btn gold" onClick={() => setPhase('lobby')}>
            🔄 Quay Lại Đấu Trường
          </button>
        </div>
      )}
    </div>
  );
}

const BOSS_HUNT_CSS = `
.bh-wrap { display: flex; flex-direction: column; gap: 13px; color: #e2e8f0; }
.bh-hero {
  display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
  padding: 13px 15px; border-radius: 15px;
  background: linear-gradient(135deg, rgba(159, 18, 57, 0.34), rgba(30, 27, 75, 0.86));
  border: 1px solid rgba(251, 113, 133, 0.45);
}
.bh-eyebrow { font-size: 10.5px; font-weight: 900; letter-spacing: 0.14em; color: #fda4af; }
.bh-hero h3 { margin: 3px 0; font-size: 17px; color: #fffbeb; }
.bh-hero p { margin: 0; font-size: 12.5px; color: #cbd5e1; }
.bh-wallet {
  display: flex; gap: 10px; flex-wrap: wrap; padding: 8px 12px; border-radius: 12px;
  background: rgba(2, 8, 22, 0.7); border: 1px solid rgba(250, 204, 21, 0.34); font-size: 12.5px;
}
.bh-status-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  padding: 10px 14px; border-radius: 12px; background: rgba(15, 23, 42, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.28); font-size: 12.5px; font-weight: 800;
}
.bh-status-bar.live {
  background: linear-gradient(135deg, rgba(159, 18, 57, 0.45), rgba(180, 83, 9, 0.38));
  border-color: rgba(250, 204, 21, 0.72); color: #fef08a;
}
.bh-token-btns { display: flex; gap: 7px; flex-wrap: wrap; }
.bh-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(265px, 100%), 1fr)); gap: 12px; }
.bh-card {
  display: flex; flex-direction: column; gap: 9px; padding: 14px; border-radius: 16px;
  background: linear-gradient(165deg, rgba(16, 24, 48, 0.94), rgba(8, 12, 26, 0.97));
  border: 1.5px solid;
}
.bh-card-top { display: flex; align-items: center; gap: 10px; }
.bh-boss-ico {
  width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center;
  font-size: 28px; background: rgba(2, 8, 22, 0.8);
}
.bh-card-top small { font-size: 11px; font-weight: 800; }
.bh-card-top h4 { margin: 2px 0 0; font-size: 15px; color: #fffbeb; }
.bh-card p { margin: 0; font-size: 12px; color: #94a3b8; line-height: 1.45; }
.bh-rewards { display: flex; gap: 6px; flex-wrap: wrap; }
.bh-rewards span {
  font-size: 11px; font-weight: 800; padding: 2px 8px; border-radius: 8px;
  background: rgba(2, 10, 24, 0.72); border: 1px solid rgba(255, 255, 255, 0.14); color: #fde68a;
}
.bh-arena {
  display: flex; flex-direction: column; gap: 13px; padding: 16px; border-radius: 18px;
  background: linear-gradient(165deg, rgba(16, 20, 42, 0.96), rgba(6, 10, 22, 0.98));
  border: 2px solid;
}
.bh-arena.surge-danger { box-shadow: 0 0 32px rgba(239, 68, 68, 0.65); }
.bh-arena.surge-stunned { box-shadow: 0 0 32px rgba(250, 204, 21, 0.55); }
.bh-arena-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
.bh-boss-title { display: flex; align-items: center; gap: 10px; }
.bh-boss-big { font-size: 36px; }
.bh-boss-title h4 { margin: 0; font-size: 17px; color: #fffbeb; }
.bh-boss-title small { font-size: 12.5px; font-weight: 800; color: #fde047; }
.bh-hearts { font-size: 18px; letter-spacing: 2px; }
.bh-hp-wrap { display: flex; flex-direction: column; gap: 4px; }
.bh-hp-label { display: flex; justify-content: space-between; font-size: 12px; color: #cbd5e1; }
.bh-hp-bar { height: 12px; border-radius: 99px; background: rgba(2, 8, 22, 0.85); overflow: hidden; }
.bh-hp-bar > div { height: 100%; border-radius: 99px; transition: width 0.2s ease; }
.bh-track {
  position: relative; height: 48px; border-radius: 14px; cursor: pointer;
  background: linear-gradient(90deg, #061830, #0c2b4d, #061830);
  border: 2px solid rgba(56, 189, 248, 0.45); overflow: hidden;
  touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
}
.bh-track.surge-danger { border-color: #ef4444; background: linear-gradient(90deg, #3b0a12, #5f111d, #3b0a12); }
.bh-track.surge-stunned { border-color: #facc15; }
.bh-sweet {
  position: absolute; top: 0; bottom: 0;
  background: rgba(52, 211, 153, 0.38); border-left: 2px solid #6ee7b7; border-right: 2px solid #6ee7b7;
}
.bh-needle {
  position: absolute; top: 50%; transform: translate(-50%, -50%);
  font-size: 26px; filter: drop-shadow(0 0 10px #fff); pointer-events: none;
}
.bh-pop {
  text-align: center; font-size: 13px; font-weight: 900; color: #fef08a;
  padding: 5px 10px; border-radius: 99px; background: rgba(2, 10, 24, 0.72);
}
.bh-arena-foot { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; }
.bh-end {
  padding: 18px; border-radius: 16px; text-align: center;
  display: flex; flex-direction: column; align-items: center; gap: 10px;
}
.bh-end.win { background: rgba(6, 78, 59, 0.35); border: 1.5px solid #34d399; }
.bh-end.lose { background: rgba(127, 29, 29, 0.35); border: 1.5px solid #f87171; }
.bh-end h3 { margin: 0; color: #fef08a; }
.bh-end p { margin: 0; font-size: 13px; color: #e2e8f0; }
.bh-perf { font-size: 12px; color: #7dd3fc; }
.bh-btn {
  padding: 9px 15px; border-radius: 11px; font-size: 12.5px; font-weight: 900;
  cursor: pointer; border: 1px solid transparent; transition: transform 0.12s ease;
}
.bh-btn:hover:not(:disabled) { transform: translateY(-1px); }
.bh-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.bh-btn.sm { padding: 6px 11px; font-size: 11.5px; }
.bh-btn.big { padding: 12px 24px; font-size: 14.5px; }
.bh-btn.gold { background: linear-gradient(135deg, #fbbf24, #eab308) !important; color: #1c1002 !important; text-shadow: none !important; border-color: #fef08a !important; }
.bh-btn.sec { background: rgba(14, 165, 233, 0.22) !important; color: #e0f2fe !important; border-color: rgba(56, 189, 248, 0.48) !important; }
.bh-btn { touch-action: manipulation; user-select: none; -webkit-user-select: none; }
@media (max-width: 600px) {
  .bh-hero { padding: 10px 12px; gap: 8px; }
  .bh-hero h3 { font-size: 15px; }
  .bh-status-bar { padding: 8px 10px; font-size: 11.8px; }
  .bh-arena { padding: 12px; gap: 10px; }
  .bh-track { height: 54px; }
  .bh-arena-foot .bh-btn.big { width: 100%; min-height: 48px; font-size: 14.5px; }
}
@media (max-height: 500px) {
  .bh-hero { padding: 7px 11px; }
  .bh-hero p { display: none; }
  .bh-status-bar { padding: 6px 10px; font-size: 11px; }
  .bh-arena { padding: 9px 11px; gap: 8px; }
  .bh-track { height: 44px; }
}
`;
