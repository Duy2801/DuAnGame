import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { RodVisual } from '../art/fishingVisuals';
import {
  BOSS_TOKEN_COST,
  LEVIATHAN_BOSSES,
  getApexVortexStatus,
  mapLabel,
  type LeviathanBossDef,
} from '../game/config/fishingFeatures';
import { formatEventCountdown } from '../game/config/events';
import {
  getBossLootTableForBossId,
  getBossTotalRodDropPct,
  type BossBonusDropEntry,
} from '../game/config/phase7Events';
import { COSMETIC_BY_ID, RARITY_COLOR, ROD_BY_ID } from '../game/config/shops';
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

const MAX_PLAYER_HP = 3;

function getArenaBossPhase(hp: number, maxHp: number): {
  stage: 1 | 2 | 3;
  label: string;
  color: string;
  speedMult: number;
  zoneScale: number;
  hint: string;
} {
  const pct = maxHp > 0 ? (hp / maxHp) * 100 : 100;
  if (pct <= 25) {
    return {
      stage: 3,
      label: '💀 PHA III · TUYỆT MỆNH',
      color: '#f43f5e',
      speedMult: 1.32,
      zoneScale: 0.8,
      hint: 'Vùng xanh tự dịch chuyển — Chớp pha Choáng hoặc Phá Giáp ×2.25!',
    };
  }
  if (pct <= 55) {
    return {
      stage: 2,
      label: '🔥 PHA II · CUỒNG NỘ',
      color: '#f97316',
      speedMult: 1.18,
      zoneScale: 0.88,
      hint: 'Thủy quái tăng tốc & thu hẹp vùng xanh — Chuẩn Tâm +25% sát thương!',
    };
  }
  return {
    stage: 1,
    label: '⚡ PHA I · THỨC TỈNH',
    color: '#38bdf8',
    speedMult: 1.0,
    zoneScale: 1.0,
    hint: 'Tích đủ 3 đòn Chuẩn Tâm để tung Đòn Phá Giáp ×2.25!',
  };
}

/** 🐋 Đấu Trường Săn Thủy Quái Đại Dương — 3 Pha Cuồng Nộ + Đòn Phá Giáp + Giao Diện Cyber-Abyss */
export function BossHuntGame() {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [selectedBoss, setSelectedBoss] = useState<LeviathanBossDef>(LEVIATHAN_BOSSES[0]);
  const [phase, setPhase] = useState<'lobby' | 'fight' | 'win' | 'lose'>('lobby');
  const [bossHp, setBossHp] = useState(LEVIATHAN_BOSSES[0].maxHp);
  const [playerHp, setPlayerHp] = useState(MAX_PLAYER_HP);
  const [needle, setNeedle] = useState(0.5);
  const [zoneX, setZoneX] = useState(0.35);
  const [surge, setSurge] = useState<'normal' | 'warning' | 'danger' | 'stunned'>('normal');
  const [perfectCount, setPerfectCount] = useState(0);
  const [armorBreakCharge, setArmorBreakCharge] = useState(0);
  const [hitShake, setHitShake] = useState(0);
  const [popMsg, setPopMsg] = useState<string | null>(null);
  const [victoryMsg, setVictoryMsg] = useState<string>('');
  const [victoryDrops, setVictoryDrops] = useState<BossBonusDropEntry[]>([]);

  const needleRef = useRef(0.5);
  const surgeRef = useRef<'normal' | 'warning' | 'danger' | 'stunned'>('normal');
  const bossHpRef = useRef(LEVIATHAN_BOSSES[0].maxHp);
  const playerHpRef = useRef(MAX_PLAYER_HP);
  const perfectRef = useRef(0);
  const armorChargeRef = useRef(0);
  const zoneXRef = useRef(0.35);
  const lastActionElapsedRef = useRef(0);

  const apex = getApexVortexStatus(now);
  const freeEntry = canEnterBossHuntFree(now, g);
  const tackle = activeTackle(g);
  const bossStage = getArenaBossPhase(bossHp, selectedBoss.maxHp);
  const baseZoneW = Math.min(0.24, 0.145 + tackle.zone * 0.28);
  const zoneW = Math.max(0.085, Number((baseZoneW * bossStage.zoneScale).toFixed(3)));
  const baseDmg = Math.round(14 + Math.min(18, tackle.rare * 1.4));

  const startFight = (boss: LeviathanBossDef) => {
    const entry = apply((st, t) => consumeBossHuntEntry(st, t));
    if (!entry?.ok) {
      toast(entry?.msg ?? 'Chưa đủ điều kiện vào Đấu Trường Thủy Quái!', 'err');
      return;
    }
    sfx.bigCatch();
    setSelectedBoss(boss);
    bossHpRef.current = boss.maxHp;
    playerHpRef.current = MAX_PLAYER_HP;
    perfectRef.current = 0;
    armorChargeRef.current = 0;
    surgeRef.current = 'normal';
    lastActionElapsedRef.current = 0;
    setBossHp(boss.maxHp);
    setPlayerHp(MAX_PLAYER_HP);
    setPerfectCount(0);
    setArmorBreakCharge(0);
    setSurge('normal');
    const initZx = 0.2 + Math.random() * Math.max(0.12, 0.6 - baseZoneW);
    zoneXRef.current = initZx;
    setZoneX(initZx);
    setPopMsg(entry.msg);
    setVictoryDrops([]);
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
    let lastDriftAt = 0;
    let idleMs = 0;
    const baseSpeed = 1.32 * selectedBoss.speed * Math.max(0.72, tackle.slow);

    const loop = (t: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000));
      last = t;
      elapsed += dt * 1000;

      const curStage = getArenaBossPhase(bossHpRef.current, selectedBoss.maxHp);
      const cycleLen = curStage.stage === 3 ? 4400 : curStage.stage === 2 ? 4850 : 5300;
      const warnStart = curStage.stage === 3 ? 1500 : curStage.stage === 2 ? 1800 : 2100;
      const dangerStart = warnStart + 550; // 0.55s báo hiệu vàng trước khi bùng sóng đỏ!
      const stunStart = curStage.stage === 3 ? 3350 : curStage.stage === 2 ? 3600 : 3850;
      const cycle = elapsed % cycleLen;
      const nextS: 'normal' | 'warning' | 'danger' | 'stunned' =
        cycle >= dangerStart && cycle < stunStart
          ? 'danger'
          : cycle >= warnStart && cycle < dangerStart
            ? 'warning'
            : cycle >= stunStart
              ? 'stunned'
              : 'normal';
      if (nextS !== surgeRef.current) {
        surgeRef.current = nextS;
        setSurge(nextS);
        if (nextS === 'danger') sfx.lineStress();
      }

      // Chống câu giờ chờ pha Choáng: nếu không đánh trong 5.0s lúc Boss mở giáp, Boss quất đuôi!
      if (lastActionElapsedRef.current > 0) {
        idleMs = 0;
        lastActionElapsedRef.current = 0;
      } else if (nextS !== 'danger') {
        idleMs += dt * 1000;
        if (idleMs >= 5200) {
          idleMs = 0;
          sfx.lineSnap();
          playerHpRef.current = Math.max(0, playerHpRef.current - 1);
          setPlayerHp(playerHpRef.current);
          setHitShake((n) => n + 1);
          setPopMsg('🌊 THỦY QUÁI QUẤT ĐUÔI VÌ BẠN CHẦN CHỪ! (-1 Tim)');
          if (playerHpRef.current <= 0) {
            setPhase('lose');
            return;
          }
        }
      }

      // Pha II dịch chuyển nhẹ mỗi 2.2s, Pha III dịch chuyển nhanh mỗi 1.15s!
      const driftEvery = curStage.stage === 3 ? 1150 : curStage.stage === 2 ? 2200 : 0;
      if (driftEvery > 0 && elapsed - lastDriftAt > driftEvery) {
        lastDriftAt = elapsed;
        const curW = Math.max(0.085, baseZoneW * curStage.zoneScale);
        const nextZx = 0.08 + Math.random() * Math.max(0.1, 0.84 - curW);
        zoneXRef.current = nextZx;
        setZoneX(nextZx);
      }

      const mult =
        (nextS === 'danger' ? 1.66 : nextS === 'warning' ? 1.2 : nextS === 'stunned' ? 0.58 : 1) * curStage.speedMult;
      rad += dt * baseSpeed * mult * Math.PI;
      const v = (Math.sin(rad) + 1) / 2;
      needleRef.current = v;
      setNeedle(v);
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, selectedBoss, tackle.slow, baseZoneW]);

  const strike = () => {
    if (phase !== 'fight') return;
    lastActionElapsedRef.current = 1;
    const v = needleRef.current;
    const curStage = getArenaBossPhase(bossHpRef.current, selectedBoss.maxHp);
    const curW = Math.max(0.085, baseZoneW * curStage.zoneScale);
    const curZx = zoneXRef.current;

    if (surgeRef.current === 'danger') {
      sfx.lineSnap();
      playerHpRef.current -= 1;
      armorChargeRef.current = 0;
      setArmorBreakCharge(0);
      setPlayerHp(playerHpRef.current);
      setHitShake((n) => n + 1);
      setPopMsg('💥 BỊ SÓNG THỦY QUÁI QUẬT NGƯỢC! (-1 Tim · Mất tích Phá Giáp)');
      if (playerHpRef.current <= 0) setPhase('lose');
      return;
    }

    if (v >= curZx && v <= curZx + curW) {
      const isCenter = Math.abs(v - (curZx + curW / 2)) <= curW * 0.24;
      const isStun = surgeRef.current === 'stunned';
      const isArmorBreak = armorChargeRef.current >= 3;

      let dmgMult = 1;
      if (isArmorBreak) dmgMult = 2.25;
      else if (isStun) dmgMult = curStage.stage === 3 ? 2.1 : 1.85;
      else if (isCenter) dmgMult = curStage.stage >= 2 ? 1.55 : 1.4;

      const dmg = Math.round(baseDmg * dmgMult);

      if (isArmorBreak) {
        armorChargeRef.current = 0;
        setArmorBreakCharge(0);
        perfectRef.current += 1;
        setPerfectCount(perfectRef.current);
      } else if (isCenter || isStun) {
        perfectRef.current += 1;
        setPerfectCount(perfectRef.current);
        armorChargeRef.current = Math.min(3, armorChargeRef.current + 1);
        setArmorBreakCharge(armorChargeRef.current);
      }

      sfx.bossHit(isArmorBreak || isCenter || isStun);
      bossHpRef.current = Math.max(0, bossHpRef.current - dmg);
      setBossHp(bossHpRef.current);
      setHitShake((n) => n + 1);

      const nextZx = 0.1 + Math.random() * Math.max(0.1, 0.8 - curW);
      zoneXRef.current = nextZx;
      setZoneX(nextZx);

      setPopMsg(
        isArmorBreak
          ? `☄️ PHÁ GIÁP TUYỆT KỸ ×2.25! -${dmg} HP`
          : isStun
            ? `💫 CHÍ MẠNG CHOÁNG! -${dmg} HP`
            : isCenter
              ? `⚡ CHUẨN TÂM! -${dmg} HP${armorChargeRef.current >= 3 ? ' · SẴN PHÁ GIÁP!' : ''}`
              : `🎣 KÉO TRÚNG! -${dmg} HP`,
      );

      if (bossHpRef.current <= 0) {
        const res = apply((st, t) => grantBossHuntVictory(st, selectedBoss, perfectRef.current, t));
        if (res) {
          setVictoryMsg(res.msg);
          setVictoryDrops(res.bonusDrops ?? []);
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
      armorChargeRef.current = 0;
      setArmorBreakCharge(0);
      setPlayerHp(playerHpRef.current);
      setHitShake((n) => n + 1);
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
  }, [phase, selectedBoss, baseZoneW]);

  const hpPct = Math.max(0, Math.round((bossHp / Math.max(1, selectedBoss.maxHp)) * 100));

  return (
    <div className="bh-wrap">
      <style>{BOSS_HUNT_CSS}</style>

      {/* HERO BANNER */}
      <div className="bh-hero">
        <div className="bh-hero-copy">
          <div className="bh-eyebrow-row">
            <span className="bh-eyebrow">ĐẤU TRƯỜNG THỦY QUÁI</span>
            <span className="bh-diff-pill">☠️ 3 PHA CUỒNG NỘ</span>
          </div>
          <h3>🐋 Đấu Trường Săn 4 Thủy Quái Huyền Thoại</h3>
          <p>
            Vào miễn phí khi <b>Xoáy Thủy Quái</b> mở (4p / 15p) hoặc dùng <b>🗿 Lệnh</b>. Hạ Boss nhận ngay tỉ lệ rơi <b>Cần Hiếm Vĩnh Viễn [SR–MYTHIC]</b>, nguyên liệu rèn &amp; trang bị độc quyền!
          </p>
        </div>
        <div className="bh-wallet">
          <div className="bh-wchip">
            <span>🐉 Vảy</span>
            <b>{g.bossScales ?? 0}</b>
          </div>
          <div className="bh-wchip">
            <span>🗿 Lệnh</span>
            <b>{g.bossTokens ?? 0}</b>
          </div>
          <div className="bh-wchip">
            <span>🏆 Hạ gục</span>
            <b>{g.bossHuntWins ?? 0}</b>
          </div>
        </div>
      </div>

      {/* LIVE STATUS STRIP */}
      <div className={`bh-status-bar ${freeEntry ? 'live' : ''}`}>
        <div className="bh-status-txt">
          <span className={`bh-led ${freeEntry ? 'on' : ''}`} />
          <span>
            {freeEntry
              ? `${apex.title.toUpperCase()} ĐANG MỞ — 1 LƯỢT THẮNG MIỄN PHÍ! (${formatEventCountdown(apex.msLeft)})`
              : apex.active
                ? `Đã hạ 1 Boss miễn phí trong Xoáy này (${formatEventCountdown(apex.msLeft)}) · Dùng 🗿 Lệnh để tái đấu!`
                : `Xoáy Thủy Quái kế tiếp sau ${formatEventCountdown(apex.nextInMs)} · Hoặc dùng 🗿 Lệnh`}
          </span>
        </div>
        {!freeEntry && (
          <div className="bh-token-btns">
            <button type="button" className="bh-btn gold sm" disabled={g.gold < BOSS_TOKEN_COST.gold} onClick={() => handleBuyToken('gold')}>
              🗿 Mua ({fmt(BOSS_TOKEN_COST.gold)} Vàng)
            </button>
            <button type="button" className="bh-btn sec sm" disabled={(g.shells ?? 0) < BOSS_TOKEN_COST.shells} onClick={() => handleBuyToken('shells')}>
              🗿 Đổi (🐚 {BOSS_TOKEN_COST.shells})
            </button>
          </div>
        )}
      </div>

      {phase === 'lobby' && (
        <div className="bh-grid">
          {LEVIATHAN_BOSSES.map((b, idx) => {
            const loot = getBossLootTableForBossId(b.id);
            const totalRodPct = getBossTotalRodDropPct(loot);
            const topTier = loot.rodDrops[loot.rodDrops.length - 1];
            const topRod = topTier ? ROD_BY_ID[topTier.rodIds[0]] : null;
            const topCos = loot.cosmeticIds[0] ? COSMETIC_BY_ID[loot.cosmeticIds[0]] : null;
            return (
              <div key={b.id} className="bh-card" style={{ '--bc': b.color, '--bglow': b.glow } as CSSProperties}>
                <div className="bh-card-beam" />
                <div className="bh-card-top">
                  <div className="bh-boss-ico">
                    <span>{b.emoji}</span>
                  </div>
                  <div className="bh-card-head">
                    <div className="bh-card-meta">
                      <span className="bh-tier-tag">BẬC {idx + 1}</span>
                      <small>{mapLabel(b.worldId)}</small>
                    </div>
                    <h4>{b.name}</h4>
                  </div>
                </div>

                <div className="bh-stat-pills">
                  <span>❤️ {b.maxHp} HP</span>
                  <span>⚡ Tốc ×{b.speed.toFixed(2)}</span>
                </div>

                <p className="bh-card-desc">{b.desc}</p>

                <div className="bh-rewards">
                  <span>🪙 {fmt(b.rewardGold)}</span>
                  <span>💎 {b.rewardGems}</span>
                  <span>🐉 +{b.rewardScales}</span>
                  <span>⚙️ +{b.rewardSalvage}</span>
                  <span>🐚 {b.rewardShells}</span>
                </div>

                {/* Khung kho báu Cần Hiếm & Vật Phẩm Quý rơi từ Boss */}
                <div className="bh-loot-box">
                  <div className="bh-loot-head">
                    <span>✨ Rơi Cần Hiếm &amp; Vật Phẩm</span>
                    <b>{totalRodPct}% Cần (SR–{topTier?.rarity ?? 'UR'})</b>
                  </div>
                  {topRod && (
                    <div className="bh-loot-rod">
                      <RodVisual rodId={topRod.id} rarity={topRod.rarity} width={58} height={20} animated={false} />
                      <span className="bh-lr-rar" style={{ color: RARITY_COLOR[topRod.rarity] }}>[{topRod.rarity}]</span>
                      <b>{topRod.name.replace(/^Cần\s+/i, '')}</b>
                    </div>
                  )}
                  <div className="bh-loot-chips">
                    {loot.rareItems.slice(0, 2).map((it) => (
                      <span key={it.id}>{it.emoji} {it.label}</span>
                    ))}
                    {topCos && (
                      <span className="is-cos">{topCos.emoji} {topCos.name}</span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  className="bh-btn gold full"
                  disabled={!freeEntry && (g.bossTokens ?? 0) < 1}
                  onClick={() => startFight(b)}
                >
                  {freeEntry ? '⚔️ Khiêu Chiến Miễn Phí' : (g.bossTokens ?? 0) > 0 ? '🗿 Dùng 1 Lệnh Khiêu Chiến' : '🔒 Cần Xoáy / 1 Lệnh'}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {phase === 'fight' && (
        <div
          key={`arena-${hitShake > 0 ? 'live' : 'init'}`}
          className={`bh-arena surge-${surge} stage-${bossStage.stage}`}
          style={{ '--bc': selectedBoss.color, '--sc': bossStage.color } as CSSProperties}
        >
          <div className="bh-arena-top">
            <div className="bh-boss-title">
              <span className={`bh-boss-big ${hitShake > 0 ? 'shake' : ''}`}>{selectedBoss.emoji}</span>
              <div>
                <div className="bh-stage-row">
                  <h4>{selectedBoss.name}</h4>
                  <span className="bh-stage-pill" style={{ borderColor: bossStage.color, color: bossStage.color }}>
                    {bossStage.label}
                  </span>
                </div>
                <small className={`bh-alert-txt is-${surge}`}>
                  {surge === 'danger'
                    ? '⚠️ SÓNG THỦY QUÁI ĐỎ RỰC — DỪNG TAY NGAY!'
                    : surge === 'warning'
                      ? '🟡 THỦY QUÁI SẮP BÙNG SÓNG ĐỎ — CHUẨN BỊ DỪNG TAY!'
                      : surge === 'stunned'
                        ? `💫 THỦY QUÁI CHOÁNG — GIẬT ×${bossStage.stage === 3 ? '2.1' : '1.85'} SÁT THƯƠNG!`
                        : bossStage.hint}
                </small>
              </div>
            </div>

            <div className="bh-vitals">
              <div className="bh-hearts" title="Độ bền dây cước">
                {'❤️'.repeat(playerHp)}{'🖤'.repeat(Math.max(0, MAX_PLAYER_HP - playerHp))}
              </div>
              <div className={`bh-armor-gauge ${armorBreakCharge >= 3 ? 'ready' : ''}`}>
                <span>{armorBreakCharge >= 3 ? '☄️ PHÁ GIÁP SẴN!' : '⚡ Tích Phá Giáp'}</span>
                <div className="bh-pips">
                  {[0, 1, 2].map((i) => (
                    <i key={i} className={armorBreakCharge > i ? 'lit' : ''} />
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="bh-hp-wrap">
            <div className="bh-hp-label">
              <span>Sinh lực Thủy Quái</span>
              <b>{bossHp} / {selectedBoss.maxHp} ({hpPct}%)</b>
            </div>
            <div className="bh-hp-bar">
              <div className="bh-hp-fill" style={{ width: `${hpPct}%` }} />
              <span className="bh-hp-mark" style={{ left: '55%' }} title="Pha II Cuồng Nộ" />
              <span className="bh-hp-mark" style={{ left: '25%' }} title="Pha III Tuyệt Mệnh" />
            </div>
          </div>

          <div className={`bh-track surge-${surge} ${armorBreakCharge >= 3 ? 'is-break' : ''}`} onPointerDown={strike}>
            <div className="bh-sweet" style={{ left: `${zoneX * 100}%`, width: `${zoneW * 100}%` }}>
              <div className="bh-sweet-core" />
            </div>
            <div className="bh-needle" style={{ left: `${needle * 100}%` }}>
              <span>{selectedBoss.emoji}</span>
            </div>
          </div>

          {popMsg && <div className="bh-pop">{popMsg}</div>}

          <div className="bh-arena-foot">
            <button
              type="button"
              className={`bh-btn big ${surge === 'danger' ? 'danger' : surge === 'warning' ? 'warn' : armorBreakCharge >= 3 ? 'break' : 'gold'}`}
              onPointerDown={strike}
            >
              {surge === 'danger'
                ? '🛑 ĐỪNG BẤM! ĐANG QUẪY ĐỎ'
                : surge === 'warning'
                  ? '🟡 SẮP QUẪY ĐỎ — CẨN THẬN!'
                  : armorBreakCharge >= 3
                    ? '☄️ KÍCH HOẠT PHÁ GIÁP ×2.25! [Space]'
                    : '⚡ GIẬT CẦN TẤN CÔNG! [Space]'}
            </button>
            <button type="button" className="bh-btn sec" onClick={() => setPhase('lobby')}>
              Rút lui
            </button>
          </div>
        </div>
      )}

      {phase === 'win' && (
        <div className="bh-end win">
          <span className="bh-end-ico">🏆</span>
          <h3>CHIẾN THẮNG HỦY DIỆT!</h3>
          <p>{victoryMsg}</p>
          <span className="bh-perf">⚡ Cú đánh chí mạng: <b>{perfectCount}</b> (+{Math.min(25, perfectCount * 4)}% May Mắn Rơi Đồ)</span>
          {victoryDrops.length > 0 && (
            <div className="bh-drop-showcase">
              <div className="bh-ds-title">🌟 KHO BÁU HIẾM RƠI TỪ THỦY QUÁI</div>
              <div className="bh-ds-list">
                {victoryDrops.map((d, i) => {
                  const rc = RARITY_COLOR[d.rarity] ?? '#38bdf8';
                  return (
                    <div
                      key={`${d.id}-${i}`}
                      className={`bh-ds-item ${d.kind === 'rod' ? 'is-rod' : ''}`}
                      style={{ '--rc': rc } as CSSProperties}
                    >
                      {d.kind === 'rod' ? (
                        <RodVisual rodId={d.id} rarity={d.rarity} width={72} height={26} animated />
                      ) : (
                        <span className="bh-ds-ico">{d.emoji}</span>
                      )}
                      <div className="bh-ds-copy">
                        <span style={{ color: rc }}>[{d.rarity}]</span>
                        <b>{d.kind === 'rod' || d.kind === 'cosmetic' ? d.name : `×${d.qty} ${d.name}`}</b>
                        {(d.kind === 'rod' || d.kind === 'cosmetic') && (
                          <small>{d.isNew ? '✨ Đã mở khóa vĩnh viễn!' : d.convertedText}</small>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <button type="button" className="bh-btn gold" onClick={() => setPhase('lobby')}>
            🐋 Quay Lại Đấu Trường
          </button>
        </div>
      )}

      {phase === 'lose' && (
        <div className="bh-end lose">
          <span className="bh-end-ico">💥</span>
          <h3>Dây Cước Đứt Trước Sức Mạnh Thủy Quái!</h3>
          <p>Canh chuẩn tâm tích 3 nấc Phá Giáp và tuyệt đối dừng tay khi thanh chuyển đỏ nhé!</p>
          <button type="button" className="bh-btn gold" onClick={() => setPhase('lobby')}>
            🔄 Khiêu Chiến Lại
          </button>
        </div>
      )}
    </div>
  );
}

const BOSS_HUNT_CSS = `
.bh-wrap { display: flex; flex-direction: column; gap: 12px; color: #e2e8f0; }
.bh-hero {
  position: relative; overflow: hidden;
  display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap;
  padding: 18px 20px; border-radius: 18px;
  background:
    linear-gradient(108deg, rgba(16, 7, 30, 0.92) 0%, rgba(16, 7, 30, 0.68) 54%, rgba(6, 11, 26, 0.84) 100%),
    url('./assets/events/banner_sea_boss.jpg') center/cover no-repeat;
  border: 1px solid rgba(251, 113, 133, 0.5);
  box-shadow: 0 16px 36px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.14);
}
.bh-hero::after {
  content: '';
  position: absolute; inset: 0; pointer-events: none;
  background: radial-gradient(circle at 86% 24%, rgba(244, 63, 94, 0.24), transparent 52%);
}
.bh-hero-copy, .bh-wallet { position: relative; z-index: 2; }
.bh-eyebrow-row { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.bh-eyebrow { font-size: 10px; font-weight: 900; letter-spacing: 0.14em; color: #fda4af; text-shadow: 0 1px 8px rgba(0,0,0,0.7); }
.bh-diff-pill {
  font-size: 9.5px; font-weight: 900; padding: 2px 8px; border-radius: 99px;
  background: rgba(244, 63, 94, 0.28); border: 1px solid rgba(251, 113, 133, 0.6); color: #fecdd3;
  backdrop-filter: blur(6px);
}
.bh-hero h3 { margin: 4px 0 3px; font-size: 17.5px; color: #fffbeb; font-weight: 900; text-shadow: 0 2px 12px rgba(0,0,0,0.72); }
.bh-hero p { margin: 0; font-size: 12px; color: #e2e8f0; line-height: 1.45; max-width: 580px; text-shadow: 0 1px 6px rgba(0,0,0,0.65); }
.bh-wallet { display: flex; gap: 7px; flex-wrap: wrap; }
.bh-wchip {
  display: flex; flex-direction: column; align-items: center; min-width: 66px;
  padding: 7px 11px; border-radius: 12px;
  background: rgba(4, 10, 24, 0.66); border: 1px solid rgba(250, 204, 21, 0.36);
  backdrop-filter: blur(8px);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}
.bh-wchip span { font-size: 10px; color: #cbd5e1; font-weight: 700; }
.bh-wchip b { font-size: 14px; color: #fef08a; font-variant-numeric: tabular-nums; }

.bh-status-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  padding: 10px 14px; border-radius: 12px; background: rgba(9, 16, 34, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.25); font-size: 12px; font-weight: 800;
}
.bh-status-bar.live {
  background: linear-gradient(135deg, rgba(159, 18, 57, 0.42), rgba(180, 83, 9, 0.36));
  border-color: rgba(250, 204, 21, 0.72); color: #fef08a;
  box-shadow: 0 0 22px rgba(244, 63, 94, 0.2);
}
.bh-status-txt { display: flex; align-items: center; gap: 8px; min-width: 0; }
.bh-led { width: 8px; height: 8px; border-radius: 50%; background: #64748b; flex-shrink: 0; }
.bh-led.on { background: #4ade80; box-shadow: 0 0 10px #4ade80; animation: bhPulse 1.1s infinite alternate; }
@keyframes bhPulse { from { opacity: 0.65; transform: scale(0.9); } to { opacity: 1; transform: scale(1.2); } }
.bh-token-btns { display: flex; gap: 6px; flex-wrap: wrap; }

.bh-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 11px; }
.bh-card {
  position: relative; overflow: hidden;
  display: flex; flex-direction: column; gap: 8px; padding: 14px; border-radius: 17px;
  background: radial-gradient(circle at 92% 0%, color-mix(in srgb, var(--bc) 24%, transparent), transparent 58%),
              linear-gradient(165deg, rgba(13, 21, 42, 0.94), rgba(6, 10, 22, 0.98));
  border: 1px solid color-mix(in srgb, var(--bc) 48%, rgba(255, 255, 255, 0.1));
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.44);
  transition: transform 0.2s cubic-bezier(.22,1,.36,1), border-color 0.2s ease, box-shadow 0.2s ease;
}
.bh-card::after {
  content: '';
  position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(115deg, transparent 36%, rgba(255, 255, 255, 0.08) 50%, transparent 64%);
  transform: translateX(-135%);
  transition: transform 0.65s ease;
}
.bh-card:hover {
  transform: translateY(-3px);
  border-color: var(--bc);
  box-shadow: 0 18px 34px rgba(0, 0, 0, 0.55), 0 0 24px var(--bglow);
}
.bh-card:hover::after { transform: translateX(135%); }
.bh-card-beam {
  position: absolute; top: 0; left: 0; right: 0; height: 2.5px;
  background: linear-gradient(90deg, transparent, var(--bc), transparent);
}
.bh-card-top { display: flex; align-items: center; gap: 10px; min-width: 0; }
.bh-boss-ico {
  width: 48px; height: 48px; border-radius: 14px; display: grid; place-items: center; flex-shrink: 0;
  font-size: 27px; background: radial-gradient(circle at 35% 30%, color-mix(in srgb, var(--bc) 30%, rgba(2, 8, 22, 0.9)), rgba(2, 8, 22, 0.92));
  border: 1px solid color-mix(in srgb, var(--bc) 62%, transparent);
  box-shadow: 0 0 20px var(--bglow);
  transition: transform 0.22s ease;
}
.bh-card:hover .bh-boss-ico { transform: scale(1.08) rotate(-3deg); }
.bh-card-head { min-width: 0; flex: 1; }
.bh-card-meta { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.bh-tier-tag {
  font-size: 9px; font-weight: 900; padding: 1px 6px; border-radius: 99px;
  background: color-mix(in srgb, var(--bc) 22%, rgba(2, 8, 22, 0.8)); color: var(--bc);
  border: 1px solid color-mix(in srgb, var(--bc) 50%, transparent);
}
.bh-card-meta small { font-size: 10.5px; font-weight: 800; color: #94a3b8; }
.bh-card-head h4 { margin: 2px 0 0; font-size: 14.5px; color: #fffbeb; font-weight: 900; line-height: 1.22; }
.bh-stat-pills { display: flex; gap: 6px; flex-wrap: wrap; }
.bh-stat-pills span {
  font-size: 10.5px; font-weight: 800; padding: 2px 7px; border-radius: 7px;
  background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(148, 163, 184, 0.22); color: #cbd5e1;
}
.bh-card-desc { margin: 0; font-size: 11.5px; color: #94a3b8; line-height: 1.4; }
.bh-rewards { display: flex; gap: 5px; flex-wrap: wrap; margin-top: auto; }
.bh-rewards span {
  font-size: 10.5px; font-weight: 800; padding: 2px 7px; border-radius: 7px;
  background: rgba(2, 10, 24, 0.78); border: 1px solid rgba(250, 204, 21, 0.22); color: #fde68a;
}

.bh-loot-box {
  display: flex; flex-direction: column; gap: 5px; padding: 8px 9px; border-radius: 11px;
  background: rgba(3, 9, 24, 0.78);
  border: 1px solid color-mix(in srgb, var(--bc) 36%, rgba(250, 204, 21, 0.22));
}
.bh-loot-head {
  display: flex; align-items: center; justify-content: space-between; gap: 6px; flex-wrap: wrap;
  font-size: 10px; font-weight: 900; color: #cbd5e1;
}
.bh-loot-head b { color: #fef08a; }
.bh-loot-rod {
  display: flex; align-items: center; gap: 6px; padding: 4px 6px; border-radius: 8px;
  background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(250, 204, 21, 0.2);
  font-size: 10.8px; color: #f8fafc; min-width: 0;
}
.bh-lr-rar { font-size: 9.5px; font-weight: 900; flex-shrink: 0; }
.bh-loot-rod b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bh-loot-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.bh-loot-chips span {
  font-size: 9.8px; font-weight: 800; padding: 1.5px 6px; border-radius: 6px;
  background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(148, 163, 184, 0.24); color: #bae6fd;
}
.bh-loot-chips span.is-cos {
  background: rgba(168, 85, 247, 0.18); border-color: rgba(192, 132, 252, 0.45); color: #e9d5ff;
}

.bh-drop-showcase {
  width: 100%; max-width: 520px; display: flex; flex-direction: column; gap: 8px;
  padding: 11px 12px; border-radius: 14px;
  background: rgba(2, 8, 22, 0.82); border: 1.5px solid rgba(250, 204, 21, 0.55);
}
.bh-ds-title { font-size: 11px; font-weight: 900; color: #fef08a; letter-spacing: 0.06em; }
.bh-ds-list { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.bh-ds-item {
  display: flex; align-items: center; gap: 8px; padding: 7px 10px; border-radius: 11px;
  background: rgba(12, 20, 42, 0.92);
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 55%, transparent);
  text-align: left;
}
.bh-ds-item.is-rod {
  background: linear-gradient(135deg, color-mix(in srgb, var(--rc, #fbbf24) 24%, rgba(12, 20, 42, 0.95)), rgba(5, 10, 24, 0.98));
  box-shadow: 0 0 18px color-mix(in srgb, var(--rc, #fbbf24) 36%, transparent);
}
.bh-ds-ico { font-size: 20px; }
.bh-ds-copy { display: flex; flex-direction: column; gap: 1px; }
.bh-ds-copy > span { font-size: 9px; font-weight: 900; }
.bh-ds-copy > b { font-size: 12px; color: #fff; }
.bh-ds-copy > small { font-size: 10px; color: #fde68a; font-weight: 700; }

.bh-arena {
  display: flex; flex-direction: column; gap: 13px; padding: 16px; border-radius: 18px;
  background: radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--sc) 22%, transparent), transparent 62%),
              linear-gradient(165deg, rgba(14, 20, 42, 0.97), rgba(5, 9, 20, 0.99));
  border: 1.5px solid color-mix(in srgb, var(--sc) 68%, transparent);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.55);
}
.bh-arena.surge-warning { border-color: #f59e0b; box-shadow: 0 0 28px rgba(245, 158, 11, 0.48); }
.bh-arena.surge-danger { border-color: #ef4444; box-shadow: 0 0 36px rgba(239, 68, 68, 0.6); }
.bh-arena.surge-stunned { border-color: #facc15; box-shadow: 0 0 36px rgba(250, 204, 21, 0.5); }
.bh-arena-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; flex-wrap: wrap; }
.bh-boss-title { display: flex; align-items: center; gap: 11px; min-width: 0; flex: 1; }
.bh-boss-big { font-size: 38px; line-height: 1; filter: drop-shadow(0 0 14px var(--bc)); }
.bh-stage-row { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.bh-boss-title h4 { margin: 0; font-size: 16.5px; color: #fffbeb; font-weight: 900; }
.bh-stage-pill {
  font-size: 9.5px; font-weight: 900; padding: 2px 8px; border-radius: 99px;
  background: rgba(2, 6, 23, 0.78); border: 1px solid;
}
.bh-alert-txt { display: block; margin-top: 3px; font-size: 12px; font-weight: 800; color: #bae6fd; }
.bh-alert-txt.is-warning { color: #fde68a; }
.bh-alert-txt.is-danger { color: #fca5a5; }
.bh-alert-txt.is-stunned { color: #fde047; }
.bh-vitals { display: flex; flex-direction: column; align-items: flex-end; gap: 5px; }
.bh-hearts { font-size: 18px; letter-spacing: 2px; }
.bh-armor-gauge {
  display: flex; align-items: center; gap: 6px; padding: 3px 9px; border-radius: 99px;
  background: rgba(2, 8, 22, 0.78); border: 1px solid rgba(56, 189, 248, 0.35);
  font-size: 10px; font-weight: 900; color: #7dd3fc;
}
.bh-armor-gauge.ready {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.3), rgba(236, 72, 153, 0.3));
  border-color: #fde047; color: #fef08a; box-shadow: 0 0 16px rgba(250, 204, 21, 0.45);
}
.bh-pips { display: flex; gap: 3px; }
.bh-pips i {
  width: 10px; height: 6px; border-radius: 3px; background: rgba(148, 163, 184, 0.25); display: block;
}
.bh-pips i.lit { background: linear-gradient(90deg, #38bdf8, #fde047); box-shadow: 0 0 6px #fde047; }

.bh-hp-wrap { display: flex; flex-direction: column; gap: 4px; }
.bh-hp-label { display: flex; justify-content: space-between; font-size: 11.5px; color: #cbd5e1; font-weight: 800; }
.bh-hp-bar {
  position: relative; height: 14px; border-radius: 99px;
  background: rgba(2, 8, 22, 0.9); border: 1px solid rgba(255, 255, 255, 0.14); overflow: hidden;
}
.bh-hp-fill {
  height: 100%; border-radius: 99px; transition: width 0.2s ease;
  background: linear-gradient(90deg, var(--bc), #f43f5e, #fbbf24);
  box-shadow: 0 0 14px color-mix(in srgb, var(--bc) 65%, transparent);
}
.bh-hp-mark {
  position: absolute; top: 0; bottom: 0; width: 2px; background: rgba(255, 255, 255, 0.55); pointer-events: none;
}

.bh-track {
  position: relative; height: 54px; border-radius: 14px; cursor: pointer;
  background: linear-gradient(90deg, #041022, #0b2442, #041022);
  border: 2px solid rgba(56, 189, 248, 0.5); overflow: hidden;
  touch-action: none; user-select: none; -webkit-user-select: none;
}
.bh-track.is-break { border-color: #fde047; box-shadow: 0 0 20px rgba(250, 204, 21, 0.35) inset; }
.bh-track.surge-warning { border-color: #f59e0b; background: linear-gradient(90deg, #2d1b06, #4b2d0a, #2d1b06); }
.bh-track.surge-danger { border-color: #ef4444; background: linear-gradient(90deg, #3b0812, #691020, #3b0812); }
.bh-track.surge-stunned { border-color: #facc15; background: linear-gradient(90deg, #1f1705, #422c06, #1f1705); }
.bh-sweet {
  position: absolute; top: 0; bottom: 0; display: grid; place-items: center;
  background: rgba(52, 211, 153, 0.34); border-left: 2px solid #6ee7b7; border-right: 2px solid #6ee7b7;
  transition: left 0.18s ease-out, width 0.2s ease;
}
.bh-sweet-core {
  width: 28%; height: 100%; background: rgba(250, 204, 21, 0.42);
  border-left: 1px dashed rgba(254, 240, 138, 0.8); border-right: 1px dashed rgba(254, 240, 138, 0.8);
}
.bh-needle {
  position: absolute; top: 50%; transform: translate(-50%, -50%);
  font-size: 28px; filter: drop-shadow(0 0 12px #ffffff); pointer-events: none;
}
.bh-pop {
  text-align: center; font-size: 12.5px; font-weight: 900; color: #fef08a;
  padding: 6px 12px; border-radius: 99px; background: rgba(2, 10, 24, 0.82);
  border: 1px solid rgba(250, 204, 21, 0.32);
}
.bh-arena-foot { display: flex; gap: 9px; justify-content: center; flex-wrap: wrap; }
.bh-end {
  padding: 22px 18px; border-radius: 18px; text-align: center;
  display: flex; flex-direction: column; align-items: center; gap: 9px;
}
.bh-end-ico { font-size: 38px; }
.bh-end.win { background: radial-gradient(circle at 50% 0%, rgba(16, 185, 129, 0.35), rgba(6, 20, 28, 0.95)); border: 1.5px solid #34d399; }
.bh-end.lose { background: radial-gradient(circle at 50% 0%, rgba(244, 63, 94, 0.3), rgba(20, 8, 16, 0.95)); border: 1.5px solid #f87171; }
.bh-end h3 { margin: 0; color: #fef08a; font-size: 18px; }
.bh-end p { margin: 0; font-size: 12.5px; color: #e2e8f0; max-width: 460px; }
.bh-perf { font-size: 12px; color: #7dd3fc; font-weight: 800; }

.bh-btn {
  padding: 9px 15px; border-radius: 11px; font-size: 12.5px; font-weight: 900;
  cursor: pointer; border: 1px solid transparent; transition: transform 0.12s ease, filter 0.14s ease;
  touch-action: manipulation; user-select: none; -webkit-user-select: none;
}
.bh-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.06); }
.bh-btn:disabled { opacity: 0.65; cursor: not-allowed; }
.bh-btn.gold:disabled {
  background: rgba(15, 23, 42, 0.88) !important;
  color: #94a3b8 !important;
  border-color: rgba(148, 163, 184, 0.28) !important;
  opacity: 1;
}
.bh-btn.sm { padding: 6px 10px; font-size: 11px; }
.bh-btn.full { width: 100%; }
.bh-btn.big { padding: 13px 22px; font-size: 14px; flex: 1 1 240px; }
.bh-btn.gold { background: linear-gradient(135deg, #fde047, #f59e0b) !important; color: #1c1002 !important; border-color: #fef08a !important; }
.bh-btn.break { background: linear-gradient(135deg, #f43f5e, #f59e0b, #fde047) !important; color: #1c1002 !important; border-color: #fef9c3 !important; box-shadow: 0 0 22px rgba(251, 191, 36, 0.65); }
.bh-btn.warn { background: linear-gradient(135deg, #f59e0b, #ea580c) !important; color: #1c1002 !important; border-color: #fde68a !important; }
.bh-btn.danger { background: rgba(127, 29, 29, 0.85) !important; color: #fecaca !important; border-color: #ef4444 !important; }
.bh-btn.sec { background: rgba(14, 165, 233, 0.2) !important; color: #e0f2fe !important; border-color: rgba(56, 189, 248, 0.45) !important; }

@media (max-width: 600px) {
  .bh-hero { padding: 11px 12px; gap: 9px; }
  .bh-hero h3 { font-size: 14.5px; }
  .bh-hero p { font-size: 11.2px; }
  .bh-wallet { width: 100%; display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .bh-wchip { min-width: 0; padding: 5px 6px; }
  .bh-status-bar { padding: 8px 10px; font-size: 11px; }
  .bh-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .bh-card { padding: 10px; gap: 6px; border-radius: 13px; }
  .bh-boss-ico { width: 36px; height: 36px; font-size: 20px; border-radius: 10px; }
  .bh-card-head h4 { font-size: 12.5px; }
  .bh-card-desc { display: none; }
  .bh-rewards span { font-size: 9.8px; padding: 1.5px 5px; }
  .bh-loot-box { padding: 6px 7px; gap: 4px; }
  .bh-loot-head { font-size: 9.2px; }
  .bh-loot-rod { display: none; }
  .bh-loot-chips span { font-size: 9px; padding: 1.5px 5px; }
  .bh-btn { padding: 8px 10px; font-size: 11px; }
  .bh-arena { padding: 11px; gap: 9px; }
  .bh-vitals { flex-direction: row; width: 100%; justify-content: space-between; align-items: center; }
  .bh-track { height: 56px; }
  .bh-arena-foot .bh-btn.big { width: 100%; min-height: 48px; }
}
`;
