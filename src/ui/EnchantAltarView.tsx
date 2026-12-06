import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { EnchantAltarArt, RodVisual } from '../art/fishingVisuals';
import {
  ENCHANT_RARITY_RANK,
  ENCHANT_SLOTS_BY_ROD_RARITY,
  ENCHANT_STAT_BY_ID,
  ENCHANT_STAT_DEFS,
  ENCHANT_TIER_COLOR,
  ENCHANT_TIER_GLOW,
  RELIC_PRICES,
  computeEnchantLinesPower,
  evaluateEnchantLineQuality,
  formatEnchantLineValue,
  getEnchantRollCost,
  getEnchantSlotCount,
  getEnchantStatBoundsForRod,
  getHighestEnchantLineRarity,
  getRequiredUpgradePlusForLocks,
  isEnchantStatUnlockedForRod,
} from '../game/config/enchants';
import { RARITY_COLOR, ROD_BY_ID, type RodRarity } from '../game/config/shops';
import {
  buyEnchantRelic,
  confirmPendingRodEnchant,
  getRodEnchantLines,
  getRodEnchantStatus,
  rollRodEnchant,
  toggleRodEnchantLock,
} from '../game/logic/life';
import { migratePhase4State } from '../game/state';
import type { RodEnchantLine } from '../game/types';
import { fmt } from '../game/utils';
import { useGame } from '../store';
import { pushAllDebounced } from '../services/online';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';
import { NPC_LOOKS } from '../art/avatar';
import { AvatarView } from './AvatarView';

type RightTab = 'codex' | 'shop';

const VIP_TIER_LABEL: Record<RodRarity, { text: string; unlocked: boolean; accent: string }> = {
  N: { text: 'Phổ Thông · Chưa mở VIP', unlocked: false, accent: '#94a3b8' },
  R: { text: 'Phổ Thông · Chưa mở VIP', unlocked: false, accent: '#38bdf8' },
  SR: { text: 'Phổ Thông · Cần SSR+ mở VIP', unlocked: false, accent: '#a78bfa' },
  SSR: { text: '⭐ Mở 2 Chỉ Số VIP (SSR+)', unlocked: true, accent: '#f59e0b' },
  UR: { text: '👑 Mở 4 Chỉ Số VIP (UR+)', unlocked: true, accent: '#fb7185' },
  MYTHIC: { text: '🌟 Toàn Bộ 6 Chỉ Số VIP', unlocked: true, accent: '#fde047' },
};

/** 🔮 Đài Phù Phép Cổ Ngữ — Nâng cấp chỉ số cần câu đa dòng, khóa dòng & chỉ số VIP theo phẩm cần */
export function EnchantAltarView({ onClose }: { initialTab?: string; onClose?: () => void } = {}) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [selectedRodId, setSelectedRodId] = useState<string>(
    () => g.pendingRodEnchant?.rodId ?? g.fishingGear.rod ?? 'rod_bamboo',
  );
  const [useCosmic, setUseCosmic] = useState<boolean>(false);
  const [rightTab, setRightTab] = useState<RightTab>('codex');
  const [rollingAnim, setRollingAnim] = useState<boolean>(false);
  const [justAppliedSeq, setJustAppliedSeq] = useState<number>(0);

  // Bảo đảm migrate trạng thái phù phép đa dòng & quy đổi vật tổ cũ cho save cũ
  useEffect(() => {
    if (!g.rodEnchantLines || !g.rodEnchantCount || typeof g.enchantRelics !== 'number' || g.activeTotem) {
      apply((st, now) => {
        migratePhase4State(st, now);
      });
    }
  }, [g.rodEnchantLines, g.rodEnchantCount, g.enchantRelics, g.activeTotem, apply]);

  // Danh sách cần đang sở hữu: cần đang cầm lên đầu, sau đó sắp xếp phẩm cao → thấp
  const ownedRods = useMemo(() => {
    const equipped = g.fishingGear.rod;
    const list = g.fishingGear.rods
      .map((id) => ROD_BY_ID[id])
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
    return list.sort((a, b) => {
      if (a.id === equipped && b.id !== equipped) return -1;
      if (b.id === equipped && a.id !== equipped) return 1;
      const rd = (ENCHANT_RARITY_RANK[b.rarity] ?? 0) - (ENCHANT_RARITY_RANK[a.rarity] ?? 0);
      if (rd !== 0) return rd;
      return b.rare - a.rare;
    });
  }, [g.fishingGear.rods, g.fishingGear.rod]);

  const selectedRod = useMemo(() => {
    return (
      ownedRods.find((r) => r.id === selectedRodId) ??
      ownedRods.find((r) => r.id === g.fishingGear.rod) ??
      ownedRods[0] ??
      ROD_BY_ID.rod_bamboo
    );
  }, [ownedRods, selectedRodId, g.fishingGear.rod]);

  // Nếu chọn cần không hỗ trợ Cổ Vật Vũ Trụ (phẩm N) thì tự chuyển về Cổ Vật Thường
  const rodStatus = getRodEnchantStatus(g, selectedRod.id);
  useEffect(() => {
    if (useCosmic && !rodStatus.canUseCosmic) {
      setUseCosmic(false);
    }
  }, [useCosmic, rodStatus.canUseCosmic]);

  const currentLines = useMemo(
    () => getRodEnchantLines(g, selectedRod.id),
    [g.rodEnchantLines, g.rodEnchants, selectedRod.id],
  );
  const pending = g.pendingRodEnchant ?? null;
  const isComparingThisRod = Boolean(pending && pending.rodId === selectedRod.id);
  const otherPendingRod = pending && pending.rodId !== selectedRod.id ? ROD_BY_ID[pending.rodId] : null;

  const lockCount = currentLines.filter((l) => l.locked).length;
  const rollCost = useMemo(
    () => getEnchantRollCost(selectedRod.rarity, lockCount, useCosmic, rodStatus.upgradePlus),
    [selectedRod.rarity, lockCount, useCosmic, rodStatus.upgradePlus],
  );

  const shells = Math.floor(Number(g.shells) || 0);
  const enchantRelics = Math.max(0, Math.floor(Number(g.enchantRelics) || 0));
  const cosmicRelics = Math.max(0, Math.floor(Number(g.cosmicRelics) || 0));
  const haveRelics = useCosmic ? cosmicRelics : enchantRelics;

  const hasEnoughRelics = haveRelics >= rollCost.relics;
  const hasEnoughGold = g.gold >= rollCost.gold;
  const hasEnoughShells = shells >= rollCost.shells;
  const hasEnoughGems = g.gems >= rollCost.gems;
  const canAffordRoll =
    !pending &&
    (!useCosmic || rollCost.canUseCosmic) &&
    rollCost.meetsUpgradeReq &&
    hasEnoughRelics &&
    hasEnoughGold &&
    hasEnoughShells &&
    hasEnoughGems;

  const highestLineRarity = getHighestEnchantLineRarity(currentLines);
  const stageColor = highestLineRarity ? ENCHANT_TIER_COLOR[highestLineRarity] : RARITY_COLOR[selectedRod.rarity];
  const currentPower = useMemo(
    () => computeEnchantLinesPower(currentLines, selectedRod.rarity),
    [currentLines, selectedRod.rarity],
  );
  const pendingPower = useMemo(
    () => (isComparingThisRod && pending ? computeEnchantLinesPower(pending.lines, selectedRod.rarity) : 0),
    [isComparingThisRod, pending, selectedRod.rarity],
  );
  const powerDelta = pendingPower - currentPower;

  const vipStats = useMemo(() => ENCHANT_STAT_DEFS.filter((s) => s.isVip), []);
  const normalStats = useMemo(() => ENCHANT_STAT_DEFS.filter((s) => !s.isVip), []);
  const vipMeta = VIP_TIER_LABEL[selectedRod.rarity];

  const handleToggleLock = (lineIndex: number) => {
    const res = apply((st) => toggleRodEnchantLock(st, selectedRod.id, lineIndex));
    if (!res) return;
    if (res.ok) {
      sfx.click();
      useGame.getState().saveNow();
      pushAllDebounced();
    } else {
      sfx.hurt();
      toast(res.msg, 'err');
    }
  };

  const handleRoll = () => {
    if (rollingAnim) return;
    if (otherPendingRod) {
      sfx.hurt();
      toast(`Hãy chọn Giữ Cũ hoặc Lấy Mới cho ${otherPendingRod.name} trước!`, 'err');
      setSelectedRodId(otherPendingRod.id);
      return;
    }
    const res = apply((st) => rollRodEnchant(st, selectedRod.id, useCosmic));
    if (!res) return;
    if (!res.ok) {
      sfx.hurt();
      toast(res.msg, 'err');
      return;
    }
    const bestRolled = res.lines ? getHighestEnchantLineRarity(res.lines) : null;
    if (bestRolled === 'SSR' || bestRolled === 'UR' || bestRolled === 'MYTHIC') {
      sfx.levelUp();
    } else {
      sfx.coin();
    }
    setRollingAnim(true);
    window.setTimeout(() => setRollingAnim(false), 520);
    if (res.appliedImmediately) {
      setJustAppliedSeq((n) => n + 1);
      toast(res.msg, 'ok');
    }
    useGame.getState().saveNow();
    pushAllDebounced();
  };

  const handleConfirmPending = (acceptNew: boolean) => {
    const res = apply((st) => confirmPendingRodEnchant(st, acceptNew));
    if (!res) return;
    if (!res.ok) {
      sfx.hurt();
      toast(res.msg, 'err');
      return;
    }
    if (acceptNew) {
      sfx.levelUp();
      setJustAppliedSeq((n) => n + 1);
      toast(res.msg, 'ok');
    } else {
      sfx.click();
      toast(res.msg);
    }
    useGame.getState().saveNow();
    pushAllDebounced();
  };

  const handleBuyRelic = (kind: 'normal' | 'cosmic', currency: 'gold' | 'shells') => {
    const res = apply((st) => buyEnchantRelic(st, kind, currency));
    if (!res) return;
    if (!res.ok) {
      sfx.hurt();
      toast(res.msg, 'err');
      return;
    }
    sfx.buy();
    toast(res.msg, 'ok');
    useGame.getState().saveNow();
    pushAllDebounced();
  };

  const openRodWorkshop = () => {
    sfx.click();
    onClose?.();
    bus.emit('rodshop_tab', { tab: 'upgrade', rodId: selectedRod.id });
  };

  const renderStatRow = (
    line: RodEnchantLine,
    idx: number,
    opts: {
      interactive: boolean;
      highlightNew?: boolean;
      compact?: boolean;
    },
  ) => {
    const def = ENCHANT_STAT_BY_ID[line.stat];
    if (!def) return null;
    const tierCol = ENCHANT_TIER_COLOR[line.rarity] ?? '#38bdf8';
    const tierGlow = ENCHANT_TIER_GLOW[line.rarity] ?? 'rgba(56,189,248,0.35)';
    const qual = evaluateEnchantLineQuality(line, selectedRod.rarity);
    const isLocked = Boolean(line.locked);
    const nextLockNum = lockCount + 1;
    const reqPlusNext = getRequiredUpgradePlusForLocks(nextLockNum);
    const lockBlockedByCap = !isLocked && lockCount >= rodStatus.maxLocks;
    const lockBlockedByPlus = !isLocked && !lockBlockedByCap && reqPlusNext > 0 && rodStatus.upgradePlus < reqPlusNext;

    return (
      <div
        key={`${line.uid}_${idx}`}
        className={`ea-line ${isLocked ? 'is-locked' : ''} ${def.isVip ? 'is-vip' : ''} ${opts.highlightNew ? 'is-new' : ''} ${opts.compact ? 'is-compact' : ''}`}
        style={{ ['--lc' as string]: tierCol, ['--lg' as string]: tierGlow } as CSSProperties}
      >
        <div className="ea-line-main">
          <div className="ea-line-top">
            <span className={`ea-tier-pill tier-${line.rarity}`}>{line.rarity}</span>
            {def.isVip && <span className="ea-vip-chip">👑 VIP</span>}
            <span className="ea-stat-emoji" aria-hidden="true">{def.emoji}</span>
            <b className="ea-stat-name">{def.name}</b>
            <strong className="ea-stat-val" style={{ color: tierCol }}>
              {formatEnchantLineValue(line)}
            </strong>
            {opts.highlightNew && !isLocked && <span className="ea-new-tag">MỚI</span>}
            {opts.compact && isLocked && <span className="ea-kept-tag">🔒 Giữ</span>}
          </div>

          {!opts.compact && (
            <div className="ea-qual-row">
              <div className="ea-qual-track" title={`Chất lượng dòng: ${qual.overallPct}% so với trần cần ${selectedRod.rarity}`}>
                <i style={{ width: `${Math.max(8, qual.overallPct)}%`, background: tierCol }} />
              </div>
              <small className="ea-qual-hint">{def.desc}</small>
            </div>
          )}
        </div>

        {opts.interactive && (
          <div className="ea-line-lock-col">
            {rodStatus.maxLocks > 0 ? (
              <button
                type="button"
                className={`ea-lock-btn ${isLocked ? 'locked' : ''} ${lockBlockedByCap || lockBlockedByPlus ? 'blocked' : ''}`}
                onClick={() => handleToggleLock(idx)}
                title={
                  isLocked
                    ? 'Bấm để mở khóa dòng này'
                    : lockBlockedByCap
                      ? `Tối đa khóa ${rodStatus.maxLocks}/${rodStatus.slotCount} dòng (phải chừa ít nhất 1 dòng mở)`
                      : lockBlockedByPlus
                        ? `Khóa dòng thứ ${nextLockNum} yêu cầu cần đạt tối thiểu +${reqPlusNext}`
                        : `Khóa dòng này khi quay chỉ số mới (tốn thêm Cổ Vật, Vàng${nextLockNum >= 1 ? ' & Sò' : ''}${nextLockNum >= 2 ? '/Kim Cương' : ''})`
                }
              >
                {isLocked ? '🔒 Đã khóa' : lockBlockedByPlus ? `🔒 Cần +${reqPlusNext}` : '🔓 Khóa'}
              </button>
            ) : (
              <span className="ea-lock-na" title="Cần phẩm N chỉ có 1 dòng nên chưa thể khóa">
                1 dòng
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="ea-root">
      <style>{EA_CSS}</style>

      {/* ==================== 1. HEADER & TÚI TÀI NGUYÊN ==================== */}
      <header className="ea-hero">
        <div className="ea-npc">
          <div className="ea-npc-pic">
            <AvatarView look={NPC_LOOKS.npc_enchanter} head scale={2.0} animate={false} />
          </div>
          <div className="ea-npc-text">
            <span className="ea-eyebrow">BỆ ĐÁ CỔ NGỮ · PHÁP SƯ NGUYỆT MINH</span>
            <h2>🔮 Đài Phù Phép Cần Câu</h2>
          </div>
        </div>

        <div className="ea-wallet">
          <span className="ea-cur gold" title="Vàng hiện có">🪙 {fmt(g.gold)}</span>
          <span className="ea-cur gem" title="Kim Cương hiện có">💎 {fmt(g.gems)}</span>
          <span className="ea-cur shell" title="Sò Biển hiện có">🐚 {fmt(shells)}</span>
          <span className={`ea-cur relic ${enchantRelics > 0 ? 'ready' : ''}`} title="Cổ Vật Phù Phép Thường">
            🔮 {enchantRelics}
          </span>
          <span className={`ea-cur cosmic ${cosmicRelics > 0 ? 'ready' : ''}`} title="Cổ Vật Vũ Trụ (SR+ & tăng tỉ lệ VIP)">
            🌌 {cosmicRelics}
          </span>
        </div>
      </header>

      {/* Cảnh báo nếu cây cần khác đang có kết quả quay chờ xác nhận */}
      {otherPendingRod && (
        <div className="ea-pending-alert">
          <span>
            ⚖️ <b>{otherPendingRod.name}</b> đang có bộ chỉ số mới chờ bạn chọn <b>Giữ Cũ</b> hoặc <b>Lấy Mới</b>!
          </span>
          <button
            type="button"
            className="ea-jump-btn"
            onClick={() => {
              sfx.click();
              setSelectedRodId(otherPendingRod.id);
            }}
          >
            Xem ngay →
          </button>
        </div>
      )}

      {/* ==================== 2. THANH CHỌN CẦN SỞ HỮU ==================== */}
      <section className="ea-rod-strip" aria-label="Chọn cần câu để phù phép">
        {ownedRods.map((r) => {
          const lines = getRodEnchantLines(g, r.id);
          const slots = getEnchantSlotCount(r.rarity);
          const bestTier = getHighestEnchantLineRarity(lines);
          const hasVip = lines.some((l) => ENCHANT_STAT_BY_ID[l.stat]?.isVip);
          const active = selectedRod.id === r.id;
          const isEquipped = g.fishingGear.rod === r.id;
          const isPendingThis = pending?.rodId === r.id;
          const plus = Math.max(0, Math.floor(Number(g.rodUpgrades?.[r.id]) || 0));
          const rc = RARITY_COLOR[r.rarity];

          return (
            <button
              key={r.id}
              type="button"
              className={`ea-rod-chip ${active ? 'active' : ''} ${isPendingThis ? 'has-pending' : ''}`}
              style={{ ['--rc' as string]: rc } as CSSProperties}
              onClick={() => {
                sfx.click();
                setSelectedRodId(r.id);
              }}
            >
              <div className="ea-rod-chip-top">
                <span className="ea-rod-rar" style={{ color: rc }}>{r.rarity}</span>
                <span className="ea-rod-slots">{lines.length}/{slots} dòng</span>
                {isEquipped && <span className="ea-eq-dot" title="Đang trang bị">●</span>}
              </div>
              <b className="ea-rod-chip-name">
                {r.name}
                {plus > 0 && <em>+{plus}</em>}
              </b>
              <div className="ea-rod-chip-sub">
                {isPendingThis ? (
                  <span className="ea-chip-pend">⚖️ Chờ chọn</span>
                ) : lines.length > 0 ? (
                  <span style={{ color: bestTier ? ENCHANT_TIER_COLOR[bestTier] : '#cbd5e1' }}>
                    {hasVip ? '👑 Có VIP' : `✨ Tối đa ${bestTier}`}
                  </span>
                ) : (
                  <span className="ea-chip-empty">Chưa khắc</span>
                )}
              </div>
            </button>
          );
        })}
      </section>

      {/* ==================== 3. KHÔNG GIAN CHÍNH (TRÁI: BÀN PHÙ PHÉP · PHẢI: BẢNG CHỈ SỐ & SHOP) ==================== */}
      <div className="ea-grid">
        {/* ---------- CỘT TRÁI: BÀN PHÙ PHÉP & SO SÁNH CHỈ SỐ ---------- */}
        <section className="ea-stage-panel">
          {/* Showcase cây cần đang chọn */}
          <div
            className={`ea-showcase ${rollingAnim ? 'is-rolling' : ''}`}
            style={{
              ['--sc' as string]: stageColor,
              ['--rc' as string]: RARITY_COLOR[selectedRod.rarity],
            } as CSSProperties}
          >
            <EnchantAltarArt
              color={stageColor}
              secondary={useCosmic ? '#e879f9' : '#38bdf8'}
              size={220}
              spinning={rollingAnim}
            />
            <div className="ea-showcase-art">
              <RodVisual
                rodId={selectedRod.id}
                rarity={selectedRod.rarity}
                width={196}
                height={76}
                animated
                reelId={g.fishingGear.reel}
              />
            </div>
            <div className="ea-showcase-meta">
              <div className="ea-rod-title-row">
                <h3>{selectedRod.name}</h3>
                {rodStatus.upgradePlus > 0 && <span className="ea-plus-pill">+{rodStatus.upgradePlus}</span>}
                <span
                  className="ea-rar-badge"
                  style={{
                    color: RARITY_COLOR[selectedRod.rarity],
                    borderColor: `${RARITY_COLOR[selectedRod.rarity]}88`,
                  }}
                >
                  {selectedRod.rarity}
                </span>
              </div>
              <div className="ea-cap-chips">
                <span className="ea-cap-chip">✨ {rodStatus.slotCount} dòng chỉ số</span>
                <span className="ea-cap-chip">
                  Trần: <b style={{ color: ENCHANT_TIER_COLOR[rodStatus.maxEnchantRarity] }}>{rodStatus.maxEnchantRarity}</b>
                </span>
                <span
                  className={`ea-cap-chip ${vipMeta.unlocked ? 'vip-on' : ''}`}
                  style={{ borderColor: `${vipMeta.accent}66`, color: vipMeta.accent }}
                >
                  {vipMeta.text}
                </span>
                {rodStatus.used > 0 && <span className="ea-cap-chip muted">Đã khắc {rodStatus.used} lần</span>}
              </div>
            </div>
          </div>

          {/* KHU VỰC SO SÁNH CŨ VS MỚI HOẶC HIỂN THỊ DÒNG HIỆN TẠI */}
          {isComparingThisRod && pending ? (
            <div className="ea-compare-box">
              <div className="ea-compare-head">
                <div className="ea-compare-title">
                  <b>⚖️ So Sánh Chỉ Số Cũ &amp; Chỉ Số Mới</b>
                  <small>Chọn giữ lại bộ chỉ số cũ hoặc thay thế bằng bộ chỉ số vừa quay</small>
                </div>
                <span className={`ea-delta-pill ${powerDelta > 0 ? 'up' : powerDelta < 0 ? 'down' : 'same'}`}>
                  {powerDelta > 0 ? `▲ +${powerDelta} lực` : powerDelta < 0 ? `▼ ${powerDelta} lực` : '= Ngang lực'}
                </span>
              </div>

              <div className="ea-compare-cols">
                <div className="ea-compare-col old">
                  <div className="ea-col-head">
                    <span>Chỉ Số Cũ</span>
                    <b>⚡ {currentPower}đ</b>
                  </div>
                  <div className="ea-line-list">
                    {currentLines.map((l, idx) =>
                      renderStatRow(l, idx, { interactive: false, compact: true }),
                    )}
                  </div>
                </div>

                <div className="ea-compare-col new">
                  <div className="ea-col-head">
                    <span>✨ Chỉ Số Mới ({pending.cosmic ? '🌌 Vũ Trụ' : '🔮 Thường'})</span>
                    <b>⚡ {pendingPower}đ</b>
                  </div>
                  <div className="ea-line-list">
                    {pending.lines.map((l, idx) =>
                      renderStatRow(l, idx, { interactive: false, highlightNew: !l.locked, compact: true }),
                    )}
                  </div>
                </div>
              </div>

              <div className="ea-compare-actions">
                <button
                  type="button"
                  className="ea-keep-old-btn"
                  onClick={() => handleConfirmPending(false)}
                >
                  🛡️ Giữ Chỉ Số Cũ
                </button>
                <button
                  type="button"
                  className="ea-take-new-btn"
                  onClick={() => handleConfirmPending(true)}
                >
                  ✨ Nhận Chỉ Số Mới
                </button>
              </div>
            </div>
          ) : (
            <div className={`ea-lines-box ${justAppliedSeq > 0 ? 'just-applied' : ''}`} key={`lines_${selectedRod.id}_${justAppliedSeq}`}>
              <div className="ea-lines-head">
                <div className="ea-lines-head-left">
                  <b>📜 Chỉ Số Đang Khắc ({currentLines.length}/{rodStatus.slotCount})</b>
                  {currentLines.length > 0 && <span className="ea-power-pill">⚡ {currentPower}đ</span>}
                </div>
                {rodStatus.maxLocks > 0 && currentLines.length > 0 && (
                  <span className={`ea-lock-counter ${lockCount > 0 ? 'on' : ''}`}>
                    🔒 Khóa {lockCount}/{rodStatus.maxLocks}
                  </span>
                )}
              </div>

              {currentLines.length === 0 ? (
                <div className="ea-empty-slots">
                  {Array.from({ length: rodStatus.slotCount }).map((_, i) => (
                    <div key={i} className="ea-empty-slot">
                      <span>Dòng {i + 1}</span>
                      <small>Trống — bấm Khắc Chỉ Số để mở ngẫu nhiên</small>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="ea-line-list">
                  {currentLines.map((l, idx) => renderStatRow(l, idx, { interactive: true }))}
                  {currentLines.length < rodStatus.slotCount && (
                    <div className="ea-extra-slots-note">
                      ✨ Quay đổi chỉ số mới sẽ tự mở đủ toàn bộ <b>{rodStatus.slotCount}/{rodStatus.slotCount} dòng</b> của cần {selectedRod.rarity}!
                    </div>
                  )}
                </div>
              )}

              {rodStatus.maxLocks > 0 && currentLines.length > 0 && (
                <div className="ea-lock-rule-bar">
                  <span>
                    🔒 Khóa dòng giúp giữ nguyên chỉ số ngon khi quay mới (tốn thêm Cổ Vật, Vàng{rodStatus.maxLocks >= 1 ? ', Sò' : ''}{rodStatus.maxLocks >= 2 ? ' & Kim Cương' : ''}).
                    {rodStatus.maxLocks >= 3 && ' Khóa 3 dòng cần +2'}
                    {rodStatus.maxLocks >= 4 && ' · Khóa 4 dòng cần +4.'}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* THANH CHỌN CỔ VẬT & NÚT PHÙ PHÉP */}
          <div className="ea-controls">
            <div className="ea-mode-switch" role="radiogroup" aria-label="Chọn loại Cổ Vật phù phép">
              <button
                type="button"
                className={`ea-mode-btn ${!useCosmic ? 'on' : ''}`}
                onClick={() => {
                  sfx.click();
                  setUseCosmic(false);
                }}
              >
                <span className="ea-mode-title">🔮 Cổ Vật Thường</span>
                <small>Có {enchantRelics} · N → {rodStatus.maxEnchantRarity}</small>
              </button>
              <button
                type="button"
                className={`ea-mode-btn cosmic ${useCosmic ? 'on' : ''}`}
                disabled={!rodStatus.canUseCosmic}
                onClick={() => {
                  sfx.click();
                  setUseCosmic(true);
                }}
                title={
                  rodStatus.canUseCosmic
                    ? 'Đảm bảo mọi dòng quay mới từ SR trở lên và tăng mạnh tỉ lệ dòng VIP!'
                    : 'Cần phẩm N không hỗ trợ Cổ Vật Vũ Trụ — hãy chọn cần R+ trở lên!'
                }
              >
                <span className="ea-mode-title">🌌 Cổ Vật Vũ Trụ</span>
                <small>
                  {rodStatus.canUseCosmic ? `Có ${cosmicRelics} · SR+ & tăng VIP` : 'Yêu cầu cần R+'}
                </small>
              </button>
            </div>

            <div className="ea-cost-strip">
              <span className="ea-cost-label">Chi phí{lockCount > 0 ? ` (khóa ${lockCount})` : ''}:</span>
              <span className={`ea-cost-pill ${hasEnoughRelics ? '' : 'short'}`}>
                {useCosmic ? '🌌' : '🔮'} ×{rollCost.relics}
              </span>
              <span className={`ea-cost-pill ${hasEnoughGold ? '' : 'short'}`}>
                🪙 {fmt(rollCost.gold)}
              </span>
              {rollCost.shells > 0 && (
                <span className={`ea-cost-pill lock-fee ${hasEnoughShells ? '' : 'short'}`}>
                  🐚 ×{fmt(rollCost.shells)}
                </span>
              )}
              {rollCost.gems > 0 && (
                <span className={`ea-cost-pill lock-fee ${hasEnoughGems ? '' : 'short'}`}>
                  💎 ×{fmt(rollCost.gems)}
                </span>
              )}
              {!rollCost.meetsUpgradeReq && (
                <button type="button" className="ea-cost-req-btn" onClick={openRodWorkshop}>
                  ⚒️ Cần +{rollCost.requiredUpgradePlus} (hiện +{rodStatus.upgradePlus}) → Nâng cấp
                </button>
              )}
            </div>

            <button
              type="button"
              className={`ea-roll-cta ${useCosmic ? 'cosmic' : ''} ${!canAffordRoll ? 'disabled' : ''}`}
              disabled={!canAffordRoll || rollingAnim}
              onClick={handleRoll}
            >
              {isComparingThisRod
                ? '⚖️ Hãy chọn Giữ Cũ hoặc Lấy Mới ở trên'
                : currentLines.length === 0
                  ? `✨ Khắc ${rodStatus.slotCount} Dòng Chỉ Số (${useCosmic ? '🌌 Vũ Trụ' : '🔮 Thường'})`
                  : `🎲 Đổi Chỉ Số Mới${lockCount > 0 ? ` · 🔒 Giữ ${lockCount} dòng` : ''}`}
            </button>
          </div>
        </section>

        {/* ---------- CỘT PHẢI: BẢNG CHỈ SỐ VIP & PHỔ THÔNG / ĐỔI CỔ VẬT ---------- */}
        <aside className="ea-side-panel">
          <div className="ea-side-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={rightTab === 'codex'}
              className={`ea-side-tab ${rightTab === 'codex' ? 'on' : ''}`}
              onClick={() => {
                sfx.click();
                setRightTab('codex');
              }}
            >
              📜 Chỉ Số &amp; VIP
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={rightTab === 'shop'}
              className={`ea-side-tab ${rightTab === 'shop' ? 'on' : ''}`}
              onClick={() => {
                sfx.click();
                setRightTab('shop');
              }}
            >
              🔮 Đổi Cổ Vật
            </button>
          </div>

          {rightTab === 'codex' ? (
            <div className="ea-codex-scroll">
              {/* Tóm tắt số dòng theo phẩm cần */}
              <div className="ea-slots-summary">
                {(Object.keys(ENCHANT_SLOTS_BY_ROD_RARITY) as RodRarity[]).map((rar) => (
                  <div
                    key={rar}
                    className={`ea-slot-tier ${selectedRod.rarity === rar ? 'cur' : ''}`}
                    style={{ ['--rc' as string]: RARITY_COLOR[rar] } as CSSProperties}
                  >
                    <b style={{ color: RARITY_COLOR[rar] }}>{rar}</b>
                    <span>{ENCHANT_SLOTS_BY_ROD_RARITY[rar]} dòng</span>
                  </div>
                ))}
              </div>

              {/* Nhóm 1: 6 Chỉ Số VIP Độc Quyền */}
              <div className="ea-codex-group">
                <div className="ea-codex-group-head vip">
                  <b>👑 6 Chỉ Số VIP Độc Quyền</b>
                  <small>Chỉ cần bậc SSR / UR / MYTHIC mới có thể quay ra</small>
                </div>
                <div className="ea-codex-list">
                  {vipStats.map((st) => {
                    const unlocked = isEnchantStatUnlockedForRod(st.id, selectedRod.rarity);
                    const bounds = getEnchantStatBoundsForRod(st.id, selectedRod.rarity);
                    const hasOnRod = currentLines.some((l) => l.stat === st.id);
                    return (
                      <div
                        key={st.id}
                        className={`ea-codex-row vip ${unlocked ? 'unlocked' : 'locked'} ${hasOnRod ? 'active-stat' : ''}`}
                        style={{ ['--sc' as string]: st.color } as CSSProperties}
                      >
                        <div className="ea-codex-row-top">
                          <span className="ea-codex-ico">{st.emoji}</span>
                          <b className="ea-codex-name">{st.name}</b>
                          {unlocked ? (
                            <span className="ea-codex-range" style={{ color: st.color }}>
                              {st.sign}{bounds.min}–{bounds.max}{st.unit}
                            </span>
                          ) : (
                            <span className="ea-codex-lock-badge">🔒 Cần {st.minRodRarity}+</span>
                          )}
                        </div>
                        <div className="ea-codex-row-bot">
                          <span className={`ea-vip-req-pill ${unlocked ? 'ok' : ''}`}>
                            {st.vipBadge}
                          </span>
                          {hasOnRod && <span className="ea-has-pill">✓ Đang có</span>}
                          <small>{st.desc.replace(/^Chỉ số VIP[^:]*:\s*/i, '')}</small>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Nhóm 2: 8 Chỉ Số Phổ Thông */}
              <div className="ea-codex-group">
                <div className="ea-codex-group-head">
                  <b>✦ 8 Chỉ Số Phổ Thông</b>
                  <small>Biên độ giá trị cho Cần {selectedRod.rarity}</small>
                </div>
                <div className="ea-codex-list">
                  {normalStats.map((st) => {
                    const unlocked = isEnchantStatUnlockedForRod(st.id, selectedRod.rarity);
                    const bounds = getEnchantStatBoundsForRod(st.id, selectedRod.rarity);
                    const hasOnRod = currentLines.some((l) => l.stat === st.id);
                    return (
                      <div
                        key={st.id}
                        className={`ea-codex-row ${unlocked ? 'unlocked' : 'locked'} ${hasOnRod ? 'active-stat' : ''}`}
                        style={{ ['--sc' as string]: st.color } as CSSProperties}
                      >
                        <div className="ea-codex-row-top">
                          <span className="ea-codex-ico">{st.emoji}</span>
                          <b className="ea-codex-name">{st.name}</b>
                          {hasOnRod && <span className="ea-has-pill">✓ Có</span>}
                          {unlocked ? (
                            <span className="ea-codex-range" style={{ color: st.color }}>
                              {st.sign}{bounds.min}–{bounds.max}{st.unit}
                            </span>
                          ) : (
                            <span className="ea-codex-lock-badge">🔒 Cần {st.minRodRarity}+</span>
                          )}
                        </div>
                        <small className="ea-codex-desc">{st.desc}</small>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="ea-shop-wrap">
              <div className="ea-relic-card">
                <div className="ea-relic-head">
                  <span className="ea-relic-icon">🔮</span>
                  <div>
                    <b>{RELIC_PRICES.normal.name}</b>
                    <small>Đang có: {enchantRelics} · Quay chỉ số ngẫu nhiên N → trần phẩm cần</small>
                  </div>
                </div>
                <div className="ea-relic-btns">
                  <button
                    type="button"
                    className="ea-buy-btn gold"
                    disabled={g.gold < RELIC_PRICES.normal.gold}
                    onClick={() => handleBuyRelic('normal', 'gold')}
                  >
                    🪙 {fmt(RELIC_PRICES.normal.gold)}
                  </button>
                  <button
                    type="button"
                    className="ea-buy-btn shell"
                    disabled={shells < RELIC_PRICES.normal.shells}
                    onClick={() => handleBuyRelic('normal', 'shells')}
                  >
                    🐚 {fmt(RELIC_PRICES.normal.shells)}
                  </button>
                </div>
              </div>

              <div className="ea-relic-card cosmic">
                <div className="ea-relic-head">
                  <span className="ea-relic-icon">🌌</span>
                  <div>
                    <b>{RELIC_PRICES.cosmic.name}</b>
                    <small>Đang có: {cosmicRelics} · Đảm bảo mọi dòng mới từ SR+ &amp; tăng mạnh tỉ lệ VIP</small>
                  </div>
                </div>
                <div className="ea-relic-btns">
                  <button
                    type="button"
                    className="ea-buy-btn gold"
                    disabled={g.gold < RELIC_PRICES.cosmic.gold}
                    onClick={() => handleBuyRelic('cosmic', 'gold')}
                  >
                    🪙 {fmt(RELIC_PRICES.cosmic.gold)}
                  </button>
                  <button
                    type="button"
                    className="ea-buy-btn shell"
                    disabled={shells < RELIC_PRICES.cosmic.shells}
                    onClick={() => handleBuyRelic('cosmic', 'shells')}
                  >
                    🐚 {fmt(RELIC_PRICES.cosmic.shells)}
                  </button>
                </div>
              </div>

              <div className="ea-shop-tip">
                <b>💡 Mẹo tích trữ Cổ Vật</b>
                <ul>
                  <li>Câu cá Sử Thi, Huyền Thoại hoặc tại Điểm Sủi Bọt có tỉ lệ rơi trực tiếp 🔮 Cổ Vật.</li>
                  <li>Thu hoạch 🦀 Lồng Bắt Cua, tham gia 🐉 Săn Thủy Quái và 🎉 Sự Kiện Ngày để nhận thêm 🔮 &amp; 🌌.</li>
                  <li>Nâng cấp cần tại ⚒️ Xưởng Luyện Cần lên <b>+2 / +4</b> để mở khóa tối đa 3–4 dòng cùng lúc!</li>
                </ul>
                <button type="button" className="ea-workshop-link" onClick={openRodWorkshop}>
                  ⚒️ Mở Xưởng Cải Tiến Cần →
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

const EA_CSS = `
.ea-root {
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: #f1f5f9;
  font-family: inherit;
}

/* Header */
.ea-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(30, 27, 75, 0.92), rgba(15, 23, 42, 0.94));
  border: 1px solid rgba(167, 139, 250, 0.34);
  box-shadow: 0 10px 26px rgba(2, 6, 23, 0.45);
}
.ea-npc {
  display: flex;
  align-items: center;
  gap: 12px;
}
.ea-npc-pic {
  width: 46px;
  height: 46px;
  border-radius: 50%;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at 50% 45%, rgba(192, 132, 252, 0.36), rgba(15, 23, 42, 0.95));
  border: 1.5px solid rgba(192, 132, 252, 0.65);
  flex-shrink: 0;
}
.ea-eyebrow {
  display: block;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.08em;
  color: #c4b5fd;
}
.ea-npc-text h2 {
  margin: 2px 0 0;
  font-size: 18px;
  font-weight: 900;
  color: #ffffff;
}
.ea-wallet {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.ea-cur {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.25);
}
.ea-cur.gold { color: #fde047; border-color: rgba(250, 204, 21, 0.4); }
.ea-cur.gem { color: #67e8f9; border-color: rgba(34, 211, 238, 0.4); }
.ea-cur.shell { color: #f9a8d4; border-color: rgba(244, 114, 182, 0.4); }
.ea-cur.relic { color: #d8b4fe; border-color: rgba(192, 132, 252, 0.45); }
.ea-cur.relic.ready { background: rgba(126, 34, 206, 0.32); box-shadow: 0 0 10px rgba(192, 132, 252, 0.28); }
.ea-cur.cosmic { color: #f0abfc; border-color: rgba(232, 121, 249, 0.45); }
.ea-cur.cosmic.ready { background: rgba(162, 28, 175, 0.32); box-shadow: 0 0 10px rgba(232, 121, 249, 0.3); }

/* Pending alert */
.ea-pending-alert {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 14px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.22), rgba(120, 53, 15, 0.28));
  border: 1px solid rgba(251, 191, 36, 0.6);
  font-size: 12.5px;
  color: #fef3c7;
}
.ea-jump-btn {
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid rgba(253, 224, 71, 0.7);
  background: rgba(245, 158, 11, 0.35);
  color: #fffbeb;
  font-weight: 800;
  font-size: 12px;
  cursor: pointer;
}

/* Rod selector strip */
.ea-rod-strip {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding: 2px 2px 6px;
  scrollbar-width: thin;
  scrollbar-color: rgba(167, 139, 250, 0.4) transparent;
}
.ea-rod-chip {
  flex: 0 0 auto;
  min-width: 148px;
  max-width: 190px;
  text-align: left;
  padding: 8px 11px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.78);
  border: 1.5px solid rgba(148, 163, 184, 0.22);
  color: #e2e8f0;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease, background 0.14s ease;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ea-rod-chip:hover {
  transform: translateY(-1px);
  border-color: var(--rc, #a78bfa);
}
.ea-rod-chip.active {
  border-color: var(--rc, #a78bfa);
  background: linear-gradient(145deg, rgba(30, 41, 59, 0.96), rgba(15, 23, 42, 0.96));
  box-shadow: 0 0 0 1px var(--rc, #a78bfa), 0 6px 18px rgba(0, 0, 0, 0.42);
}
.ea-rod-chip.has-pending {
  border-color: #fbbf24;
  box-shadow: 0 0 12px rgba(251, 191, 36, 0.35);
}
.ea-rod-chip-top {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  font-weight: 900;
}
.ea-rod-slots {
  margin-left: auto;
  color: #cbd5e1;
  background: rgba(51, 65, 85, 0.7);
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10px;
}
.ea-eq-dot { color: #34d399; font-size: 10px; }
.ea-rod-chip-name {
  font-size: 12.5px;
  font-weight: 800;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ea-rod-chip-name em {
  font-style: normal;
  color: #fde047;
  margin-left: 4px;
  font-size: 11px;
}
.ea-rod-chip-sub { font-size: 10.5px; font-weight: 700; }
.ea-chip-pend { color: #fde047; }
.ea-chip-empty { color: #64748b; }

/* Main 2-column grid */
.ea-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.45fr) minmax(300px, 1fr);
  gap: 14px;
  align-items: start;
}

/* Left stage panel */
.ea-stage-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.9), rgba(10, 15, 30, 0.94));
  border: 1px solid rgba(148, 163, 184, 0.22);
}

/* Showcase */
.ea-showcase {
  position: relative;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 14px 16px;
  border-radius: 14px;
  overflow: hidden;
  background: radial-gradient(circle at 22% 50%, rgba(139, 92, 246, 0.2), rgba(15, 23, 42, 0.88) 70%);
  border: 1px solid color-mix(in srgb, var(--sc, #a78bfa) 50%, transparent);
}
.ea-showcase.is-rolling {
  box-shadow: 0 0 24px color-mix(in srgb, var(--sc, #a78bfa) 55%, transparent);
}
.ea-showcase-art {
  position: relative;
  z-index: 2;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 204px;
  height: 82px;
}
.ea-showcase-meta {
  position: relative;
  z-index: 2;
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ea-rod-title-row {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.ea-rod-title-row h3 {
  margin: 0;
  font-size: 17px;
  font-weight: 900;
  color: #ffffff;
}
.ea-plus-pill {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(250, 204, 21, 0.2);
  border: 1px solid rgba(250, 204, 21, 0.55);
  color: #fde047;
  font-size: 11px;
  font-weight: 900;
}
.ea-rar-badge {
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid;
  background: rgba(15, 23, 42, 0.8);
  font-size: 11px;
  font-weight: 900;
}
.ea-cap-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ea-cap-chip {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  color: #e2e8f0;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.25);
}
.ea-cap-chip.vip-on {
  background: rgba(120, 53, 15, 0.28);
}
.ea-cap-chip.muted {
  color: #94a3b8;
}

/* Stat lines container */
.ea-lines-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.ea-lines-box.just-applied {
  animation: eaGlowPulse 0.65s ease;
}
@keyframes eaGlowPulse {
  0% { box-shadow: 0 0 0 0 rgba(192, 132, 252, 0.7); }
  50% { box-shadow: 0 0 22px 2px rgba(253, 224, 71, 0.45); }
  100% { box-shadow: none; }
}
.ea-lines-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 13px;
}
.ea-lines-head-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ea-power-pill {
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(56, 189, 248, 0.4);
  color: #7dd3fc;
  font-size: 11px;
  font-weight: 900;
}
.ea-lock-counter {
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  color: #94a3b8;
  background: rgba(30, 41, 59, 0.8);
  border: 1px solid rgba(148, 163, 184, 0.25);
}
.ea-lock-counter.on {
  color: #fde047;
  background: rgba(161, 98, 7, 0.3);
  border-color: rgba(250, 204, 21, 0.55);
}

.ea-empty-slots {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ea-empty-slot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px dashed rgba(148, 163, 184, 0.32);
  background: rgba(15, 23, 42, 0.42);
  font-size: 12px;
  color: #94a3b8;
}
.ea-empty-slot span { font-weight: 800; color: #cbd5e1; }

.ea-line-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.ea-line {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 11px;
  border-radius: 11px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--lc, #38bdf8) 12%, rgba(15, 23, 42, 0.92)), rgba(15, 23, 42, 0.92));
  border: 1px solid color-mix(in srgb, var(--lc, #38bdf8) 38%, transparent);
  transition: border-color 0.14s ease, box-shadow 0.14s ease;
}
.ea-line.is-vip {
  border-color: color-mix(in srgb, var(--lc, #fde047) 65%, transparent);
  box-shadow: inset 0 0 14px color-mix(in srgb, var(--lc, #fde047) 14%, transparent);
}
.ea-line.is-locked {
  border-color: rgba(250, 204, 21, 0.78);
  background: linear-gradient(135deg, rgba(161, 98, 7, 0.24), rgba(15, 23, 42, 0.92));
}
.ea-line.is-new {
  box-shadow: 0 0 12px color-mix(in srgb, var(--lc, #34d399) 35%, transparent);
}
.ea-line.is-compact {
  padding: 7px 9px;
}
.ea-line-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.ea-line-top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.ea-tier-pill {
  padding: 1px 6px;
  border-radius: 6px;
  font-size: 10px;
  font-weight: 900;
  background: color-mix(in srgb, var(--lc, #94a3b8) 22%, rgba(15, 23, 42, 0.9));
  color: var(--lc, #cbd5e1);
  border: 1px solid color-mix(in srgb, var(--lc, #94a3b8) 55%, transparent);
}
.ea-tier-pill.tier-MYTHIC {
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  color: #1c1002;
  border-color: #fef08a;
}
.ea-vip-chip {
  padding: 1px 6px;
  border-radius: 6px;
  font-size: 9.5px;
  font-weight: 900;
  color: #fef08a;
  background: linear-gradient(135deg, rgba(180, 83, 9, 0.55), rgba(147, 51, 234, 0.55));
  border: 1px solid rgba(253, 224, 71, 0.6);
}
.ea-stat-emoji { font-size: 14px; }
.ea-stat-name {
  font-size: 12.5px;
  font-weight: 800;
  color: #f8fafc;
}
.ea-stat-val {
  margin-left: auto;
  font-size: 14px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}
.ea-new-tag {
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 9.5px;
  font-weight: 900;
  background: rgba(16, 185, 129, 0.25);
  border: 1px solid rgba(52, 211, 153, 0.6);
  color: #6ee7b7;
}
.ea-kept-tag {
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 9.5px;
  font-weight: 800;
  background: rgba(250, 204, 21, 0.2);
  color: #fde047;
}

.ea-qual-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ea-qual-track {
  width: 66px;
  height: 5px;
  border-radius: 999px;
  background: rgba(51, 65, 85, 0.8);
  overflow: hidden;
  flex-shrink: 0;
}
.ea-qual-track i {
  display: block;
  height: 100%;
  border-radius: 999px;
}
.ea-qual-hint {
  font-size: 11px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ea-line-lock-col { flex-shrink: 0; }
.ea-lock-btn {
  padding: 5px 10px;
  border-radius: 9px;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(30, 41, 59, 0.85);
  color: #cbd5e1;
  transition: all 0.14s ease;
  white-space: nowrap;
}
.ea-lock-btn:hover {
  border-color: rgba(250, 204, 21, 0.65);
  color: #fef08a;
}
.ea-lock-btn.locked {
  background: linear-gradient(135deg, rgba(202, 138, 4, 0.45), rgba(161, 98, 7, 0.55));
  border-color: rgba(253, 224, 71, 0.82);
  color: #fef9c3;
}
.ea-lock-btn.blocked {
  opacity: 0.62;
}
.ea-lock-na {
  font-size: 10.5px;
  color: #64748b;
  font-weight: 700;
}

.ea-extra-slots-note {
  padding: 7px 10px;
  border-radius: 9px;
  background: rgba(56, 189, 248, 0.12);
  border: 1px dashed rgba(56, 189, 248, 0.45);
  font-size: 11.5px;
  color: #bae6fd;
}
.ea-lock-rule-bar {
  padding: 7px 10px;
  border-radius: 9px;
  background: rgba(30, 41, 59, 0.55);
  font-size: 11px;
  color: #94a3b8;
  line-height: 1.4;
}

/* Comparison Box */
.ea-compare-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 14px;
  background: linear-gradient(160deg, rgba(30, 27, 75, 0.72), rgba(15, 23, 42, 0.92));
  border: 1.5px solid rgba(250, 204, 21, 0.58);
  box-shadow: 0 0 24px rgba(139, 92, 246, 0.24);
}
.ea-compare-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.ea-compare-title {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ea-compare-title b { font-size: 14px; color: #fef08a; }
.ea-compare-title small { font-size: 11.5px; color: #cbd5e1; }
.ea-delta-pill {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 900;
}
.ea-delta-pill.up { background: rgba(16, 185, 129, 0.22); color: #6ee7b7; border: 1px solid rgba(52, 211, 153, 0.55); }
.ea-delta-pill.down { background: rgba(244, 63, 94, 0.2); color: #fda4af; border: 1px solid rgba(251, 113, 133, 0.5); }
.ea-delta-pill.same { background: rgba(148, 163, 184, 0.2); color: #cbd5e1; border: 1px solid rgba(148, 163, 184, 0.4); }

.ea-compare-cols {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.ea-compare-col {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px;
  border-radius: 11px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.2);
}
.ea-compare-col.new {
  border-color: rgba(52, 211, 153, 0.55);
  background: linear-gradient(180deg, rgba(6, 78, 59, 0.22), rgba(15, 23, 42, 0.8));
}
.ea-col-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 800;
  color: #cbd5e1;
  padding-bottom: 4px;
  border-bottom: 1px solid rgba(148, 163, 184, 0.16);
}
.ea-compare-col.new .ea-col-head { color: #6ee7b7; }

.ea-compare-actions {
  display: grid;
  grid-template-columns: 1fr 1.25fr;
  gap: 10px;
}
.ea-keep-old-btn,
.ea-take-new-btn {
  padding: 11px 14px;
  border-radius: 12px;
  font-size: 13.5px;
  font-weight: 900;
  cursor: pointer;
  transition: transform 0.12s ease, filter 0.12s ease;
}
.ea-keep-old-btn {
  background: rgba(30, 41, 59, 0.92);
  border: 1.5px solid rgba(148, 163, 184, 0.45);
  color: #e2e8f0;
}
.ea-take-new-btn {
  background: linear-gradient(135deg, #10b981, #059669);
  border: 1.5px solid rgba(110, 231, 183, 0.85);
  color: #ffffff;
  box-shadow: 0 6px 18px rgba(16, 185, 129, 0.35);
}
.ea-keep-old-btn:hover,
.ea-take-new-btn:hover { transform: translateY(-1px); filter: brightness(1.08); }

/* Controls */
.ea-controls {
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.ea-mode-switch {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.ea-mode-btn {
  display: flex;
  flex-direction: column;
  gap: 2px;
  text-align: left;
  padding: 9px 12px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.8);
  border: 1.5px solid rgba(148, 163, 184, 0.25);
  color: #cbd5e1;
  cursor: pointer;
  transition: all 0.14s ease;
}
.ea-mode-btn.on {
  border-color: #a78bfa;
  background: linear-gradient(135deg, rgba(109, 40, 217, 0.32), rgba(15, 23, 42, 0.92));
  color: #ffffff;
  box-shadow: 0 0 14px rgba(139, 92, 246, 0.28);
}
.ea-mode-btn.cosmic.on {
  border-color: #e879f9;
  background: linear-gradient(135deg, rgba(162, 28, 175, 0.36), rgba(30, 27, 75, 0.92));
  box-shadow: 0 0 14px rgba(232, 121, 249, 0.32);
}
.ea-mode-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.ea-mode-title { font-size: 13px; font-weight: 900; }
.ea-mode-btn small { font-size: 11px; color: #94a3b8; }
.ea-mode-btn.on small { color: #e9d5ff; }

.ea-cost-strip {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.ea-cost-label {
  font-size: 11.5px;
  font-weight: 800;
  color: #94a3b8;
  margin-right: 2px;
}
.ea-cost-pill {
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  background: rgba(30, 41, 59, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.28);
  color: #f8fafc;
}
.ea-cost-pill.lock-fee {
  border-color: rgba(250, 204, 21, 0.45);
  color: #fde047;
}
.ea-cost-pill.short {
  border-color: rgba(244, 63, 94, 0.65);
  background: rgba(136, 19, 55, 0.35);
  color: #fda4af;
}
.ea-cost-req-btn {
  margin-left: auto;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 800;
  border: 1px solid rgba(251, 146, 60, 0.65);
  background: rgba(154, 52, 18, 0.4);
  color: #fed7aa;
  cursor: pointer;
}

.ea-roll-cta {
  width: 100%;
  padding: 12px 16px;
  border-radius: 13px;
  font-size: 14.5px;
  font-weight: 900;
  cursor: pointer;
  border: 1.5px solid rgba(192, 132, 252, 0.82);
  background: linear-gradient(135deg, #7c3aed, #2563eb);
  color: #ffffff;
  box-shadow: 0 8px 20px rgba(124, 58, 237, 0.36);
  transition: transform 0.12s ease, filter 0.12s ease;
}
.ea-roll-cta.cosmic {
  border-color: rgba(240, 171, 252, 0.9);
  background: linear-gradient(135deg, #a21caf, #7c3aed, #db2777);
  box-shadow: 0 8px 22px rgba(192, 38, 211, 0.42);
}
.ea-roll-cta:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.08);
}
.ea-roll-cta:disabled,
.ea-roll-cta.disabled {
  opacity: 0.48;
  cursor: not-allowed;
  box-shadow: none;
}

/* Right side panel */
.ea-side-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.9), rgba(10, 15, 30, 0.94));
  border: 1px solid rgba(148, 163, 184, 0.22);
}
.ea-side-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  padding: 4px;
  border-radius: 11px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.ea-side-tab {
  padding: 8px 10px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #94a3b8;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.14s ease;
}
.ea-side-tab.on {
  background: linear-gradient(135deg, rgba(124, 58, 237, 0.45), rgba(37, 99, 235, 0.4));
  color: #ffffff;
  box-shadow: inset 0 0 0 1px rgba(192, 132, 252, 0.5);
}

.ea-codex-scroll {
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: 540px;
  overflow-y: auto;
  padding-right: 4px;
  scrollbar-width: thin;
  scrollbar-color: rgba(148, 163, 184, 0.35) transparent;
}
.ea-slots-summary {
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 4px;
}
.ea-slot-tier {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 5px 3px;
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.18);
  font-size: 10px;
}
.ea-slot-tier.cur {
  border-color: var(--rc, #fde047);
  background: color-mix(in srgb, var(--rc, #fde047) 16%, rgba(15, 23, 42, 0.92));
}
.ea-slot-tier b { font-size: 10.5px; }
.ea-slot-tier span { color: #cbd5e1; font-weight: 700; }

.ea-codex-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ea-codex-group-head {
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 2px 4px;
}
.ea-codex-group-head b { font-size: 12.5px; color: #e2e8f0; }
.ea-codex-group-head.vip b { color: #fde047; }
.ea-codex-group-head small { font-size: 10.5px; color: #94a3b8; }

.ea-codex-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ea-codex-row {
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.74);
  border: 1px solid rgba(148, 163, 184, 0.18);
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ea-codex-row.vip.unlocked {
  border-color: color-mix(in srgb, var(--sc, #fde047) 48%, transparent);
  background: linear-gradient(135deg, color-mix(in srgb, var(--sc, #fde047) 11%, rgba(15, 23, 42, 0.9)), rgba(15, 23, 42, 0.9));
}
.ea-codex-row.active-stat {
  border-color: rgba(52, 211, 153, 0.65);
}
.ea-codex-row.locked {
  opacity: 0.56;
}
.ea-codex-row-top {
  display: flex;
  align-items: center;
  gap: 6px;
}
.ea-codex-ico { font-size: 13px; }
.ea-codex-name { font-size: 12px; font-weight: 800; color: #f8fafc; }
.ea-codex-range {
  margin-left: auto;
  font-size: 11.5px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}
.ea-codex-lock-badge {
  margin-left: auto;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 800;
  background: rgba(51, 65, 85, 0.85);
  color: #cbd5e1;
}
.ea-codex-row-bot {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.ea-codex-row-bot small,
.ea-codex-desc {
  font-size: 10.5px;
  color: #94a3b8;
  line-height: 1.35;
}
.ea-vip-req-pill {
  padding: 1px 6px;
  border-radius: 6px;
  font-size: 9.5px;
  font-weight: 900;
  background: rgba(51, 65, 85, 0.8);
  color: #cbd5e1;
}
.ea-vip-req-pill.ok {
  background: rgba(202, 138, 4, 0.28);
  color: #fde047;
  border: 1px solid rgba(250, 204, 21, 0.45);
}
.ea-has-pill {
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 9.5px;
  font-weight: 900;
  background: rgba(16, 185, 129, 0.22);
  color: #6ee7b7;
}

/* Relic Shop */
.ea-shop-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ea-relic-card {
  padding: 12px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid rgba(167, 139, 250, 0.38);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ea-relic-card.cosmic {
  border-color: rgba(232, 121, 249, 0.5);
  background: linear-gradient(145deg, rgba(88, 28, 135, 0.24), rgba(15, 23, 42, 0.9));
}
.ea-relic-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.ea-relic-icon {
  font-size: 26px;
  width: 42px;
  height: 42px;
  border-radius: 11px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(30, 41, 59, 0.85);
  flex-shrink: 0;
}
.ea-relic-head b { display: block; font-size: 13.5px; color: #ffffff; }
.ea-relic-head small { display: block; font-size: 11px; color: #cbd5e1; margin-top: 2px; line-height: 1.35; }
.ea-relic-btns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.ea-buy-btn {
  padding: 8px 10px;
  border-radius: 10px;
  font-size: 12.5px;
  font-weight: 900;
  cursor: pointer;
  border: 1px solid;
  transition: transform 0.12s ease, filter 0.12s ease;
}
.ea-buy-btn.gold {
  background: rgba(161, 98, 7, 0.32);
  border-color: rgba(250, 204, 21, 0.6);
  color: #fef08a;
}
.ea-buy-btn.shell {
  background: rgba(157, 23, 77, 0.32);
  border-color: rgba(244, 114, 182, 0.6);
  color: #fbcfe8;
}
.ea-buy-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.08); }
.ea-buy-btn:disabled { opacity: 0.42; cursor: not-allowed; }

.ea-shop-tip {
  padding: 11px 12px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.18);
  font-size: 11.5px;
  color: #cbd5e1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ea-shop-tip b { color: #fde047; font-size: 12px; }
.ea-shop-tip ul { margin: 0; padding-left: 16px; display: flex; flex-direction: column; gap: 4px; line-height: 1.4; }
.ea-workshop-link {
  margin-top: 4px;
  padding: 8px 10px;
  border-radius: 10px;
  border: 1px solid rgba(56, 189, 248, 0.5);
  background: rgba(2, 132, 199, 0.24);
  color: #bae6fd;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}
.ea-workshop-link:hover { filter: brightness(1.1); }

@media (max-width: 860px) {
  .ea-grid { grid-template-columns: 1fr; }
  .ea-compare-cols { grid-template-columns: 1fr; }
  .ea-showcase { flex-direction: column; text-align: center; }
  .ea-rod-title-row, .ea-cap-chips { justify-content: center; }
}
`;
