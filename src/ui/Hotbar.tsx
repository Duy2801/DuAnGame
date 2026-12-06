import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { BaitVisual, BobberVisual, ReelVisual, RodVisual } from '../art/fishingVisuals';
import { rodIconURL, weaponIconURL } from '../art/rodArt';
import {
  ENCHANT_STAT_BY_ID,
  ENCHANT_TIER_COLOR,
  ENCHANT_TIER_GLOW,
  ROD_ENCHANT_BY_ID,
  getHighestEnchantLineRarity,
  summarizeRodEnchantLines,
} from '../game/config/enchants';
import { EQUIP_BY_ID } from '../game/config/equipment';
import { ITEMS } from '../game/config/farm';
import {
  BAITS,
  BAIT_BY_ID,
  RARITY_COLOR,
  RARITY_NAME,
  ROD_BY_ID,
  getBiteTier,
  getRareTier,
  getSizeTier,
  type RodRarity,
} from '../game/config/shops';
import { BOBBER_BY_ID, REEL_BY_ID } from '../game/config/tackle';
import { itemCount } from '../game/logic/core';
import { kindOf } from '../game/logic/hotbar';
import { consumeChumBucket } from '../game/logic/fishingFeatures';
import { equipBobber, equipReel, equipRod, getRodEnchantLines } from '../game/logic/life';
import { getBobberStatus, getReelStatus, getRodStatus } from '../game/logic/rodUpgrade';
import { useChest, useServerFishing } from '../services/fishingApi';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';
import { useEmoteWheel } from './EmoteWheel';

export const itemIcon = (id: string) => (kindOf(id) === 'rod' ? rodIconURL(id) : weaponIconURL(id));
export const itemName = (id: string) => {
  const k = kindOf(id);
  return (k === 'rod' ? ROD_BY_ID[id]?.name : k === 'use' ? ITEMS[id]?.name : EQUIP_BY_ID[id]?.name) ?? id;
};
export const itemColor = (id: string) => {
  const k = kindOf(id);
  const wRar = EQUIP_BY_ID[id]?.rarity;
  return k === 'rod'
    ? RARITY_COLOR[ROD_BY_ID[id]?.rarity ?? 'N']
    : k === 'use'
      ? '#9dffa8'
      : wRar
        ? RARITY_COLOR[wRar]
        : '#e8e8f0';
};

/** Giữ tương thích với các màn hình cũ */
export function SlotIcon({ id }: { id: string }) {
  if (kindOf(id) === 'use') return <span className="hb-emoji">{ITEMS[id]?.emoji}</span>;
  return <img src={itemIcon(id)} alt="" draggable={false} />;
}

export function SlotFace({ id, index }: { id: string | null; index: number }) {
  const inv = useGame((s) => s.game.inventory);
  const rodEnchants = useGame((s) => s.game.rodEnchants);
  const k = kindOf(id);
  const n = k === 'use' && id ? inv[id] ?? 0 : 0;
  const encId = k === 'rod' && id ? rodEnchants?.[id] : undefined;
  const enc = encId ? ROD_ENCHANT_BY_ID[encId] : null;
  return (
    <>
      <span className="hb-key">{(index + 1) % 10}</span>
      {enc && (
        <span
          className="hb-enchant-badge"
          style={{ ['--enc-c' as string]: enc.color, ['--enc-g' as string]: enc.glow } as CSSProperties}
          title={`Phù phép ${enc.name} [${enc.rarity}]: ${enc.summary}`}
        >
          {enc.emoji}
        </span>
      )}
      {id && (
        <>
          <SlotIcon id={id} />
          {(k === 'rod' || k === 'weapon') && <i className="hb-rar" style={{ background: itemColor(id) }} />}
          {k === 'use' && <b className={`hb-count ${n ? '' : 'zero'}`}>{n}</b>}
        </>
      )}
    </>
  );
}

/** Rút gọn tên dụng cụ cho gọn gàng trên thanh dock đáy màn hình */
function compactLabel(full: string, stripPrefix: RegExp, maxChars = 13): string {
  const cleaned = full.replace(stripPrefix, '').trim() || full;
  if (cleaned.length <= maxChars) return cleaned;
  const words = cleaned.split(/\s+/);
  let out = '';
  for (const w of words) {
    const next = out ? `${out} ${w}` : w;
    if (next.length > maxChars) break;
    out = next;
  }
  return out || `${cleaned.slice(0, maxChars - 1)}…`;
}

interface OwnedBaitEntry {
  id: string;
  name: string;
  rarity: RodRarity;
  qty: number;
  rare: number;
  bite: number;
  size: number;
  target: string;
}

/** Thanh Dụng Cụ Cần Thủ Tinh Gọn — Cần · Máy · Phao · Mồi (+ Thính nếu có) + Biểu Cảm (T) */
export function Hotbar() {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const online = useServerFishing();
  const chestSlots = useChest((s) => s.slots);
  const emoteOpen = useEmoteWheel((s) => s.open);

  const rods = g.fishingGear.rods;
  const activeRodId = g.fishingGear.rod || 'rod_bamboo';
  const rodDrawn = Boolean(g.fishingGear?.rodDrawn);
  const reelId = g.fishingGear.reel ?? 'reel_wood';
  const bobberId = g.fishingGear.bobber ?? 'bobber_classic';

  const [popover, setPopover] = useState<'rod' | 'reel' | 'bobber' | 'bait' | null>(null);
  const [tip, setTip] = useState<{ name: string; color: string; sub?: string; nonce: number } | null>(null);
  const tipTimer = useRef<number>();
  const wrapRef = useRef<HTMLDivElement>(null);

  const ownedRods = useMemo(() => {
    const unique = [...new Set(rods.filter((id) => Boolean(ROD_BY_ID[id])))];
    if (!unique.length) unique.push('rod_bamboo');
    if (activeRodId && ROD_BY_ID[activeRodId] && !unique.includes(activeRodId)) {
      unique.unshift(activeRodId);
    }
    return unique;
  }, [rods, activeRodId]);

  const ownedReels = useMemo(() => {
    const raw = g.fishingGear.reels ?? ['reel_wood'];
    const unique = [...new Set(raw.filter((id) => Boolean(REEL_BY_ID[id])))];
    if (!unique.length) unique.push('reel_wood');
    if (reelId && REEL_BY_ID[reelId] && !unique.includes(reelId)) {
      unique.unshift(reelId);
    }
    return unique;
  }, [g.fishingGear.reels, reelId]);

  const ownedBobbers = useMemo(() => {
    const raw = g.fishingGear.bobbers ?? ['bobber_classic', 'bobber_gourd'];
    const unique = [...new Set(raw.filter((id) => Boolean(BOBBER_BY_ID[id])))];
    if (!unique.length) unique.push('bobber_classic');
    if (bobberId && BOBBER_BY_ID[bobberId] && !unique.includes(bobberId)) {
      unique.unshift(bobberId);
    }
    return unique;
  }, [g.fishingGear.bobbers, bobberId]);

  const ownedBaits = useMemo<OwnedBaitEntry[]>(() => {
    if (online) {
      const list: OwnedBaitEntry[] = [];
      for (const s of chestSlots) {
        if (s.kind !== 'stack' || s.qty <= 0) continue;
        const b = BAIT_BY_ID[s.item_id];
        if (!b) continue;
        list.push({
          id: b.id,
          name: b.name,
          rarity: b.rarity,
          qty: s.qty,
          rare: b.rare,
          bite: b.bite,
          size: b.size,
          target: b.target,
        });
      }
      if (list.length > 0) return list;
    }
    return BAITS.filter((b) => itemCount(g, b.id) > 0).map((b) => ({
      id: b.id,
      name: b.name,
      rarity: b.rarity,
      qty: itemCount(g, b.id),
      rare: b.rare,
      bite: b.bite,
      size: b.size,
      target: b.target,
    }));
  }, [online, chestSlots, g.inventory]);

  const totalBaitQty = useMemo(() => ownedBaits.reduce((sum, b) => sum + b.qty, 0), [ownedBaits]);

  const selectedBait = useMemo(() => {
    if (!ownedBaits.length) return null;
    if (g.selectedBaitId) {
      const found = ownedBaits.find((b) => b.id === g.selectedBaitId);
      if (found) return found;
    }
    return ownedBaits[0];
  }, [ownedBaits, g.selectedBaitId]);
  const selectedBaitQty = selectedBait?.qty ?? 0;

  const curRod = ROD_BY_ID[activeRodId] ?? ROD_BY_ID.rod_bamboo;
  const activeEnchantLines = getRodEnchantLines(g, curRod.id);
  const activeTopTier = getHighestEnchantLineRarity(activeEnchantLines);
  const activeHasVip = activeEnchantLines.some((l) => ENCHANT_STAT_BY_ID[l.stat]?.isVip);
  const activeEnchantId = g.rodEnchants?.[curRod.id];
  const activeEnchant = activeEnchantId ? ROD_ENCHANT_BY_ID[activeEnchantId] : null;
  const activeEncMeta =
    activeEnchantLines.length > 0 && activeTopTier
      ? {
          color: ENCHANT_TIER_COLOR[activeTopTier],
          glow: ENCHANT_TIER_GLOW[activeTopTier],
          emoji: activeHasVip ? '👑' : '🔮',
          label: `${activeEnchantLines.length} dòng [${activeTopTier}]`,
          summary: summarizeRodEnchantLines(activeEnchantLines),
        }
      : activeEnchant
        ? {
            color: activeEnchant.color,
            glow: activeEnchant.glow,
            emoji: activeEnchant.emoji,
            label: `${activeEnchant.name} [${activeEnchant.rarity}]`,
            summary: activeEnchant.summary,
          }
        : null;
  const reel = REEL_BY_ID[reelId] ?? REEL_BY_ID.reel_wood;
  const bobber = BOBBER_BY_ID[bobberId] ?? BOBBER_BY_ID.bobber_classic;

  const showTip = (name: string, color: string, sub?: string) => {
    setTip({ name, color, sub, nonce: Date.now() });
    clearTimeout(tipTimer.current);
    tipTimer.current = window.setTimeout(() => setTip(null), 1700);
  };

  const hintVisitShop = (what: string) => {
    setPopover(null);
    sfx.click();
    useGame.getState().toast(`Đã hết ${what} — ghé Tiệm Mồi Ông Năm để mua thêm!`);
  };

  const stowRod = () => {
    apply((state) => {
      state.fishingGear.rodDrawn = false;
    });
    sfx.click();
    showTip('✋ Tay không', '#cbd5e1', 'Đã cất cần câu');
    setPopover(null);
  };

  const selectRodById = (id: string, toggleOffIfHeld = false) => {
    const def = ROD_BY_ID[id];
    if (!def) return;
    if (toggleOffIfHeld && rodDrawn && curRod.id === id) {
      stowRod();
      return;
    }
    apply((state) => {
      equipRod(state, id);
      state.fishingGear.rodDrawn = true;
    });
    sfx.open();
    const encLines = getRodEnchantLines(useGame.getState().game, id);
    const encSummary = encLines.length > 0 ? summarizeRodEnchantLines(encLines) : '';
    const sub = encSummary
      ? `Đang cầm · [${def.rarity}] · 🔮 ${encLines.length} dòng`
      : `Đang cầm trên tay · [${def.rarity} · ${RARITY_NAME[def.rarity]}]`;
    showTip(`🎣 ${def.name}`, RARITY_COLOR[def.rarity], sub);
    setPopover(null);
  };

  const selectReelById = (id: string) => {
    const def = REEL_BY_ID[id];
    if (!def) return;
    apply((state) => equipReel(state, id));
    sfx.open();
    const slowPct = Math.round((1 - def.slowMult) * 100);
    showTip(
      def.name,
      RARITY_COLOR[def.rarity],
      `[${def.rarity}] · Hiếm ×${def.rareMult.toFixed(2)}${slowPct > 0 ? ` · -${slowPct}% tốc kim` : ''}`,
    );
    setPopover(null);
  };

  const selectBobberById = (id: string) => {
    const def = BOBBER_BY_ID[id];
    if (!def) return;
    apply((state) => equipBobber(state, id));
    sfx.open();
    const bitePct = Math.round((1 - def.biteMult) * 100);
    showTip(
      def.name,
      RARITY_COLOR[def.rarity],
      `[${def.rarity}] · Hiếm ×${def.rareMult.toFixed(2)}${bitePct > 0 ? ` · +${bitePct}% nhạy cắn` : ''}`,
    );
    setPopover(null);
  };

  const selectBaitById = (b: OwnedBaitEntry) => {
    apply((st) => {
      st.selectedBaitId = b.id;
    });
    sfx.click();
    showTip(b.name, RARITY_COLOR[b.rarity], `×${b.qty} · Hiếm ${getRareTier(b.rare)}`);
    setPopover(null);
  };

  // Phím 1–6 rút/đổi nhanh cần câu (bấm lại số đang cầm = cất cần), phím X rút/cất nhanh cần câu!
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && popover) {
        setPopover(null);
        return;
      }
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (document.querySelector('.panel-backdrop, .backdrop, .dialog-backdrop, .fish-hud')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyX') {
        e.preventDefault();
        if (rodDrawn) stowRod();
        else selectRodById(curRod.id, false);
        return;
      }
      const m = /^Digit([1-6])$/.exec(e.code);
      if (!m) return;
      const idx = Number(m[1]) - 1;
      const id = ownedRods[idx];
      if (!id) return;
      selectRodById(id, true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ownedRods, popover, rodDrawn, curRod.id]);

  // Tự đóng popover khi click ra ngoài hoặc mở cửa sổ khác
  useEffect(() => {
    if (!popover) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setPopover(null);
      }
    };
    const offPanel = bus.on('panel', () => setPopover(null));
    const offFish = bus.on('fishing', () => setPopover(null));
    window.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      offPanel();
      offFish();
    };
  }, [popover]);

  const activeRodIdx = Math.max(0, ownedRods.indexOf(curRod.id));
  const curRodSt = getRodStatus(g, curRod.id);
  const curReelSt = getReelStatus(g, reel.id);
  const curBobberSt = getBobberStatus(g, bobber.id);
  const anyGearLow = curRodSt.isLow || curReelSt.isLow || curBobberSt.isLow;
  const rodRarColor = RARITY_COLOR[curRod.rarity];
  const reelRarColor = RARITY_COLOR[reel.rarity];
  const bobberRarColor = RARITY_COLOR[bobber.rarity];

  return (
    <div className="hotbar-wrap" ref={wrapRef}>
      <style>{DOCK_CSS}</style>

      {/* Cảnh báo cam (≤25%) / đỏ khẩn cấp (≤10% hoặc ≤4) trên thanh công cụ — bấm mở thẳng tab sửa */}
      {anyGearLow && !popover && (
        <div className="dock-dur-alerts" role="status" aria-label="Cảnh báo độ bền trang bị câu">
          {curRodSt.isLow && (
            <button
              type="button"
              className={`dock-dur-alert ${curRodSt.isCritical ? 'crit' : 'low'}`}
              onClick={() => {
                sfx.open();
                bus.emit('rodshop_tab', { tab: 'upgrade', rodId: curRod.id });
              }}
              title={`Độ bền ${curRod.name}: ${curRodSt.curDur}/${curRodSt.maxDur} — bấm để sửa`}
            >
              {curRodSt.isCritical ? '🚨' : '⚠️'} Cần {curRodSt.curDur}/{curRodSt.maxDur}
            </button>
          )}
          {curReelSt.isLow && (
            <button
              type="button"
              className={`dock-dur-alert ${curReelSt.isCritical ? 'crit' : 'low'}`}
              onClick={() => {
                sfx.open();
                bus.emit('rodshop_tab', { tab: 'tackle' });
              }}
              title={`Độ bền ${reel.name}: ${curReelSt.curDur}/${curReelSt.maxDur} — bấm để sửa`}
            >
              {curReelSt.isCritical ? '🚨' : '⚠️'} Máy {curReelSt.curDur}/{curReelSt.maxDur}
            </button>
          )}
          {curBobberSt.isLow && (
            <button
              type="button"
              className={`dock-dur-alert ${curBobberSt.isCritical ? 'crit' : 'low'}`}
              onClick={() => {
                sfx.open();
                bus.emit('rodshop_tab', { tab: 'tackle' });
              }}
              title={`Độ bền ${bobber.name}: ${curBobberSt.curDur}/${curBobberSt.maxDur} — bấm để sửa`}
            >
              {curBobberSt.isCritical ? '🚨' : '⚠️'} Phao {curBobberSt.curDur}/{curBobberSt.maxDur}
            </button>
          )}
        </div>
      )}

      {/* Thông báo gọn khi vừa đổi cần hoặc chọn mồi */}
      {tip && (
        <div className="hb-name" key={tip.nonce}>
          <span style={{ color: tip.color }}>{tip.name}</span>
          {tip.sub && <small className="hb-sub">{tip.sub}</small>}
        </div>
      )}

      {/* Popover đổi nhanh Cần Câu / Tay Không */}
      {popover === 'rod' && (
        <div className="dock-popover" role="dialog" aria-label="Chọn cần câu cầm tay hoặc cất cần">
          <div className="dock-pop-head">
            <b>🎣 Chọn Cần Cầm Tay ({ownedRods.length})</b>
            <small>[1–6] cầm · [X] cất cần</small>
          </div>
          <div className="dock-pop-list">
            <button
              type="button"
              className={`dock-pop-item dock-pop-handsfree ${!rodDrawn ? 'sel' : ''}`}
              onClick={stowRod}
              title="Cất cần câu để nhân vật đi dạo tay không gọn nhẹ (Phím [X])"
            >
              <div className="dock-pop-art bait">
                <span style={{ fontSize: 20 }} aria-hidden="true">✋</span>
              </div>
              <div className="dock-pop-info">
                <span className="dock-pop-title">
                  <kbd className="dock-pop-kbd">X</kbd>
                  <b>Tay Không (Cất Cần Câu)</b>
                </span>
                <small>Đi dạo, mua sắm &amp; chụp ảnh thoải mái không vác cần</small>
              </div>
              {!rodDrawn && <span className="dock-pop-check">✓</span>}
            </button>
            {ownedRods.map((id, idx) => {
              const def = ROD_BY_ID[id];
              if (!def) return null;
              const isHeld = rodDrawn && def.id === curRod.id;
              const col = RARITY_COLOR[def.rarity];
              const encLines = getRodEnchantLines(g, def.id);
              const encTopTier = getHighestEnchantLineRarity(encLines);
              const encHasVip = encLines.some((l) => ENCHANT_STAT_BY_ID[l.stat]?.isVip);
              const encColor = encTopTier ? ENCHANT_TIER_COLOR[encTopTier] : undefined;
              const encGlow = encTopTier ? ENCHANT_TIER_GLOW[encTopTier] : undefined;
              const rSt = getRodStatus(g, def.id);
              return (
                <button
                  type="button"
                  key={def.id}
                  className={`dock-pop-item ${isHeld ? 'sel' : ''}`}
                  style={{ ['--item-rar' as string]: encColor ?? col } as CSSProperties}
                  onClick={() => selectRodById(def.id, true)}
                  title={
                    (isHeld
                      ? `${def.name}${rSt.plus > 0 ? ` (+${rSt.plus})` : ''} · 🛡️ ${rSt.curDur}/${rSt.maxDur} — Đang cầm trên tay`
                      : `${def.name} [${def.rarity}]${rSt.plus > 0 ? ` (+${rSt.plus})` : ''} · 🛡️ ${rSt.curDur}/${rSt.maxDur}`) +
                    (encLines.length > 0 ? `\n🔮 ${summarizeRodEnchantLines(encLines)}` : '')
                  }
                >
                  <div className="dock-pop-art">
                    <RodVisual rodId={def.id} rarity={def.rarity} width={52} height={28} animated={isHeld} reelId={reelId} />
                  </div>
                  <div className="dock-pop-info">
                    <span className="dock-pop-title">
                      {idx < 6 && <kbd className="dock-pop-kbd">{idx + 1}</kbd>}
                      <b>{def.name}</b>
                      {rSt.plus > 0 && <span className="dock-pop-plus">+{rSt.plus}</span>}
                      {encLines.length > 0 && encColor && encGlow && (
                        <span
                          className="dock-pop-enchant-pill"
                          style={{ ['--enc-c' as string]: encColor, ['--enc-g' as string]: encGlow } as CSSProperties}
                        >
                          {encHasVip ? '👑' : '🔮'} {encLines.length} dòng
                        </span>
                      )}
                    </span>
                    <small>
                      <em style={{ color: col }}>{def.rarity}</em> ·{' '}
                      <em style={{ color: rSt.isCritical ? '#dc2626' : rSt.isLow ? '#d97706' : '#0f766e' }}>
                        🛡️ {rSt.curDur}/{rSt.maxDur}
                      </em>{' '}
                      · {rSt.family.emoji} {rSt.family.shortName}
                      {isHeld ? ' · ✋' : ''}
                    </small>
                  </div>
                  {isHeld && <span className="dock-pop-check">✓</span>}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className="dock-pop-workshop-btn"
            onClick={() => {
              sfx.open();
              setPopover(null);
              bus.emit('rodshop_tab', { tab: 'upgrade', rodId: curRod.id });
            }}
          >
            ⚒️ Xưởng Cải Tiến · Sửa Độ Bền &amp; Tiệm Vật Liệu Cần →
          </button>
        </div>
      )}

      {/* Popover đổi nhanh Máy Câu */}
      {popover === 'reel' && (
        <div className="dock-popover" role="dialog" aria-label="Đổi nhanh máy câu">
          <div className="dock-pop-head">
            <b>⚙️ Chọn Máy Câu ({ownedReels.length})</b>
            <small>Ổn định kéo cá &amp; tốc độ kim</small>
          </div>
          <div className="dock-pop-list">
            {ownedReels.map((id) => {
              const def = REEL_BY_ID[id];
              if (!def) return null;
              const isSel = def.id === reel.id;
              const col = RARITY_COLOR[def.rarity];
              const slowPct = Math.round((1 - def.slowMult) * 100);
              const zonePct = Math.round(def.zoneBonus * 100);
              return (
                <button
                  type="button"
                  key={def.id}
                  className={`dock-pop-item ${isSel ? 'sel' : ''}`}
                  style={{ ['--item-rar' as string]: col } as CSSProperties}
                  onClick={() => selectReelById(def.id)}
                  title={`${def.name} [${def.rarity}] — ${def.desc}`}
                >
                  <div className="dock-pop-art bait">
                    <ReelVisual reelId={def.id} size={30} />
                  </div>
                  <div className="dock-pop-info">
                    <span className="dock-pop-title">
                      <b>{def.name}</b>
                    </span>
                    <small>
                      <em style={{ color: col }}>{def.rarity}</em> · Hiếm ×{def.rareMult.toFixed(2)}
                      {zonePct > 0 ? ` · +${zonePct}% vùng xanh` : ''}
                      {slowPct > 0 ? ` · -${slowPct}% tốc kim` : ''}
                    </small>
                  </div>
                  {isSel && <span className="dock-pop-check">✓</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Popover đổi nhanh Phao Câu */}
      {popover === 'bobber' && (
        <div className="dock-popover" role="dialog" aria-label="Đổi nhanh phao câu">
          <div className="dock-pop-head">
            <b>🎈 Chọn Phao Câu ({ownedBobbers.length})</b>
            <small>Độ nhạy cắn &amp; cỡ cá</small>
          </div>
          <div className="dock-pop-list">
            {ownedBobbers.map((id) => {
              const def = BOBBER_BY_ID[id];
              if (!def) return null;
              const isSel = def.id === bobber.id;
              const col = RARITY_COLOR[def.rarity];
              const bitePct = Math.round((1 - def.biteMult) * 100);
              const sizePct = Math.round(def.sizeBonus * 100);
              return (
                <button
                  type="button"
                  key={def.id}
                  className={`dock-pop-item ${isSel ? 'sel' : ''}`}
                  style={{ ['--item-rar' as string]: col } as CSSProperties}
                  onClick={() => selectBobberById(def.id)}
                  title={`${def.name} [${def.rarity}] — ${def.desc}`}
                >
                  <div className="dock-pop-art bait">
                    <BobberVisual bobberId={def.id} size={28} animated={isSel} />
                  </div>
                  <div className="dock-pop-info">
                    <span className="dock-pop-title">
                      <b>{def.name}</b>
                    </span>
                    <small>
                      <em style={{ color: col }}>{def.rarity}</em> · Hiếm ×{def.rareMult.toFixed(2)}
                      {bitePct > 0 ? ` · +${bitePct}% nhạy` : ''}
                      {sizePct > 0 ? ` · +${sizePct}% cỡ` : ''}
                    </small>
                  </div>
                  {isSel && <span className="dock-pop-check">✓</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Popover chọn Mồi Câu đang có */}
      {popover === 'bait' && (
        <div className="dock-popover" role="dialog" aria-label="Chọn mồi câu sẵn có">
          <div className="dock-pop-head">
            <b>🪱 Chọn Mồi Câu ({ownedBaits.length} loại · {totalBaitQty} viên)</b>
            <small>Tự động gắn khi thả câu</small>
          </div>
          <div className="dock-pop-list">
            {ownedBaits.map((b) => {
              const col = RARITY_COLOR[b.rarity];
              const isSel = selectedBait?.id === b.id;
              return (
                <button
                  type="button"
                  key={b.id}
                  className={`dock-pop-item ${isSel ? 'sel' : ''}`}
                  style={{ ['--item-rar' as string]: col } as CSSProperties}
                  onClick={() => selectBaitById(b)}
                >
                  <div className="dock-pop-art bait">
                    <BaitVisual baitId={b.id} size={30} />
                  </div>
                  <div className="dock-pop-info">
                    <span className="dock-pop-title">
                      <b>{b.name}</b>
                    </span>
                    <small>
                      <em style={{ color: col }}>{b.rarity}</em> · Hiếm ×{b.rare} · Cắn: {getBiteTier(b.bite)} · Cỡ: {getSizeTier(b.size)}
                    </small>
                  </div>
                  <span className="dock-pop-qty">×{b.qty}</span>
                  {isSel && <span className="dock-pop-check">✓</span>}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ---- Thanh Dụng Cụ Hợp Lý (Không ô trống '+', Không nút lặp) ---- */}
      <div className="angler-dock" role="region" aria-label="Thanh dụng cụ và thao tác nhanh">
        {/* 1. Ô Cần Câu [1] — Mặc định tay không, bấm để chọn cầm cần hoặc cất cần [X] */}
        <button
          type="button"
          className={`dock-slot dock-rod-slot ${popover === 'rod' ? 'open' : ''} ${rodDrawn ? 'is-drawn' : 'is-stowed'} ${rodDrawn && activeEncMeta ? 'has-enchant' : ''}`}
          style={
            {
              ['--slot-rar' as string]: rodDrawn ? rodRarColor : '#64748b',
              ...(rodDrawn && activeEncMeta
                ? { ['--enc-c' as string]: activeEncMeta.color, ['--enc-g' as string]: activeEncMeta.glow }
                : {}),
            } as CSSProperties
          }
          onClick={() => {
            sfx.open();
            setPopover((p) => (p === 'rod' ? null : 'rod'));
          }}
          title={
            (rodDrawn
              ? `Đang cầm: ${curRod.name} [${curRod.rarity}]${curRodSt.plus > 0 ? ` (+${curRodSt.plus})` : ''} · 🛡️ Độ bền ${curRodSt.curDur}/${curRodSt.maxDur} — Đổi cần hoặc cất [X]`
              : `Đang tay không (${curRod.name} · 🛡️ ${curRodSt.curDur}/${curRodSt.maxDur}) — Rút cần [1–6] / [X]`) +
            (activeEncMeta
              ? `\n🔮 Phù phép ${activeEncMeta.label}: ${activeEncMeta.summary}`
              : '')
          }
        >
          {rodDrawn && activeEncMeta && (
            <span
              className="dock-enchant-badge"
              style={
                {
                  ['--enc-c' as string]: activeEncMeta.color,
                  ['--enc-g' as string]: activeEncMeta.glow,
                } as CSSProperties
              }
              aria-label={`Phù phép ${activeEncMeta.label}`}
            >
              {activeEncMeta.emoji}
            </span>
          )}
          <span className={`dock-key ${rodDrawn && activeEncMeta ? 'shifted' : ''}`}>
            {rodDrawn ? (activeRodIdx < 6 ? activeRodIdx + 1 : 1) : 'X'}
          </span>
          <span className="dock-multi-tag">
            {curRodSt.plus > 0 ? `+${curRodSt.plus}` : rodDrawn ? `${ownedRods.length}▾` : '✋▾'}
          </span>
          <div className="dock-art rod">
            <RodVisual
              rodId={curRod.id}
              rarity={curRod.rarity}
              width={52}
              height={28}
              animated={false}
              reelId={reelId}
            />
          </div>
          <span className="dock-lbl">
            <i
              className="dock-rar-dot"
              style={{
                background: curRodSt.isCritical ? '#ef4444' : rodDrawn ? rodRarColor : '#64748b',
                boxShadow: rodDrawn ? `0 0 6px ${curRodSt.isCritical ? '#ef4444' : rodRarColor}` : 'none',
              }}
            />
            {rodDrawn ? compactLabel(curRod.name, /^Cần\s+/i, 12) : 'Tay không'}
          </span>
          <span className={`dock-dur-bar ${curRodSt.isCritical ? 'crit' : curRodSt.isLow ? 'low' : ''}`}>
            <i style={{ width: `${Math.max(4, curRodSt.pct)}%` }} />
          </span>
        </button>

        {/* 2. Ô Máy Câu */}
        <button
          type="button"
          className={`dock-slot ${popover === 'reel' ? 'open' : ''}`}
          style={{ ['--slot-rar' as string]: reelRarColor } as CSSProperties}
          onClick={() => {
            sfx.open();
            setPopover((p) => (p === 'reel' ? null : 'reel'));
          }}
          title={
            ownedReels.length > 1
              ? `Máy câu: ${reel.name} [${reel.rarity}] — Bấm để đổi nhanh (${ownedReels.length} máy) hoặc mở Tiệm`
              : `Máy câu: ${reel.name} [${reel.rarity}] — Bấm xem chỉ số & nâng cấp tại Tiệm Câu`
          }
        >
          {ownedReels.length > 1 && <span className="dock-multi-tag">{ownedReels.length}▾</span>}
          <div className="dock-art">
            <ReelVisual reelId={reel.id} size={26} />
          </div>
          <span className="dock-lbl">
            <i className="dock-rar-dot" style={{ background: curReelSt.isCritical ? '#ef4444' : reelRarColor, boxShadow: `0 0 6px ${curReelSt.isCritical ? '#ef4444' : reelRarColor}` }} />
            {compactLabel(reel.name, /^(Máy|Guồng|Lẫy)\s+/i, 10)}
          </span>
          <span className={`dock-dur-bar ${curReelSt.isCritical ? 'crit' : curReelSt.isLow ? 'low' : ''}`}>
            <i style={{ width: `${Math.max(4, curReelSt.pct)}%` }} />
          </span>
        </button>

        {/* 3. Ô Phao Câu */}
        <button
          type="button"
          className={`dock-slot ${popover === 'bobber' ? 'open' : ''}`}
          style={{ ['--slot-rar' as string]: bobberRarColor } as CSSProperties}
          onClick={() => {
            sfx.open();
            setPopover((p) => (p === 'bobber' ? null : 'bobber'));
          }}
          title={
            ownedBobbers.length > 1
              ? `Phao câu: ${bobber.name} [${bobber.rarity}] · 🛡️ ${curBobberSt.curDur}/${curBobberSt.maxDur} — Bấm để đổi nhanh (${ownedBobbers.length} phao)`
              : `Phao câu: ${bobber.name} [${bobber.rarity}] · 🛡️ ${curBobberSt.curDur}/${curBobberSt.maxDur} — Bấm xem chỉ số`
          }
        >
          {ownedBobbers.length > 1 && <span className="dock-multi-tag">{ownedBobbers.length}▾</span>}
          <div className="dock-art">
            <BobberVisual bobberId={bobber.id} size={25} animated />
          </div>
          <span className="dock-lbl">
            <i className="dock-rar-dot" style={{ background: curBobberSt.isCritical ? '#ef4444' : bobberRarColor, boxShadow: `0 0 6px ${curBobberSt.isCritical ? '#ef4444' : bobberRarColor}` }} />
            {compactLabel(bobber.name, /^Phao\s+/i, 10)}
          </span>
          <span className={`dock-dur-bar ${curBobberSt.isCritical ? 'crit' : curBobberSt.isLow ? 'low' : ''}`}>
            <i style={{ width: `${Math.max(4, curBobberSt.pct)}%` }} />
          </span>
        </button>

        {/* 4. Ô Mồi Câu Đang Chọn */}
        <button
          type="button"
          className={`dock-slot dock-bait-slot ${popover === 'bait' ? 'open' : ''} ${selectedBaitQty === 0 ? 'depleted' : ''}`}
          style={
            selectedBait
              ? ({ ['--slot-rar' as string]: RARITY_COLOR[selectedBait.rarity] } as CSSProperties)
              : undefined
          }
          onClick={() => {
            if (ownedBaits.length > 0) {
              sfx.open();
              setPopover((p) => (p === 'bait' ? null : 'bait'));
            } else {
              hintVisitShop('mồi câu');
            }
          }}
          title={
            selectedBait
              ? `Đang chọn: ${selectedBait.name} ×${selectedBait.qty}${ownedBaits.length > 1 ? ` (+${ownedBaits.length - 1} loại · tổng ${totalBaitQty} viên)` : ''} — Bấm để đổi mồi`
              : 'Đã hết mồi — Hãy ghé Tiệm Câu Ông Năm trên bản đồ để mua thêm'
          }
        >
          <span className={`dock-qty-pill ${selectedBaitQty === 0 ? 'zero' : ''}`}>
            {selectedBaitQty > 0 ? `×${selectedBaitQty}` : 'Hết'}
          </span>
          <div className="dock-art">
            {selectedBait ? (
              <BaitVisual baitId={selectedBait.id} size={26} />
            ) : (
              <span className="dock-ico muted" aria-hidden="true">🪱</span>
            )}
          </div>
          <span className="dock-lbl">
            {selectedBait ? compactLabel(selectedBait.name, /^Mồi\s+/i, 10) : 'Mua Mồi'}
          </span>
        </button>

        {/* 5. Ô Rải Thính Dụ Cá 1-Chạm (chỉ hiện khi sở hữu Xô Thính) */}
        {(g.chumBuckets ?? 0) > 0 && (
          <button
            type="button"
            className="dock-slot dock-quick-slot is-chum"
            onClick={() => {
              setPopover(null);
              const res = useGame.getState().apply((st) => consumeChumBucket(st));
              if (res?.ok) {
                sfx.waterPlop();
                bus.emit('chum_deploy', undefined);
                useGame.getState().saveNow();
                useGame.getState().toast(res.msg, 'ok');
              }
            }}
            title={`Rải Xô Thính tạo Điểm Sủi Bọt Cá Hiếm (+40% hiếm · 3p) — Còn ×${g.chumBuckets}`}
          >
            <span className="dock-qty-pill">×{g.chumBuckets}</span>
            <div className="dock-art">
              <span className="dock-ico" aria-hidden="true">🫧</span>
            </div>
            <span className="dock-lbl">Rải Thính</span>
          </button>
        )}

        <span className="dock-sep" aria-hidden="true" />

        {/* 6. Nút tròn Biểu cảm & Lửa Trại [T] */}
        <button
          type="button"
          data-emote-toggle="true"
          className={`dock-emote-btn ${emoteOpen ? 'on' : ''}`}
          onClick={() => {
            setPopover(null);
            sfx.click();
            useEmoteWheel.getState().toggle();
          }}
          title="Biểu cảm, Lửa Trại & Đàn Kalimba (T)"
          aria-label="Biểu cảm"
          aria-expanded={emoteOpen}
        >
          <span aria-hidden="true">😄</span>
        </button>
      </div>
    </div>
  );
}

const DOCK_CSS = `
.hotbar-wrap {
  position: absolute;
  left: 50%;
  bottom: calc(14px + env(safe-area-inset-bottom));
  transform: translateX(-50%);
  z-index: 26;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
  max-width: calc(100vw - 16px);
}

.angler-dock {
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 5px 7px;
  border-radius: 17px;
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.95) 0%, rgba(248, 239, 220, 0.93) 100%);
  border: 1.5px solid #d4a664;
  box-shadow:
    0 8px 24px rgba(42, 26, 12, 0.24),
    inset 0 1px 0 rgba(255, 255, 255, 0.88);
}

.dock-slot {
  position: relative;
  min-width: 62px;
  max-width: 82px;
  height: 49px;
  padding: 3px 6px 3px;
  border-radius: 12px;
  border: 1px solid #dfc699;
  background: #f4ead5;
  color: #4a2e1b;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  transition: transform 0.15s ease, border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease;
  box-sizing: border-box;
}

.dock-slot:hover {
  transform: translateY(-2px);
  border-color: #d49a45;
  background: #fffaf0;
  box-shadow: 0 5px 14px rgba(42, 26, 12, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

.dock-slot.open {
  border-color: #d98a2b;
  background: linear-gradient(180deg, #fffdf6 0%, #fae9cb 100%);
  box-shadow: 0 0 0 2px rgba(217, 138, 43, 0.28), 0 6px 16px rgba(180, 114, 24, 0.20);
}

.dock-rod-slot {
  min-width: 88px;
  max-width: 104px;
  border-color: #d9b578;
  background: linear-gradient(180deg, #faf1de 0%, #f1e3c4 100%);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72);
}

.dock-rod-slot.is-stowed .dock-art.rod {
  opacity: 0.48;
  filter: grayscale(0.45);
}
.dock-rod-slot.is-stowed {
  border-style: dashed;
  border-color: #c8ab7c;
  background: #efe4cc;
}
.dock-rod-slot.is-drawn {
  border-color: #d98a2b;
  background: linear-gradient(180deg, #fffdf7 0%, #faebd0 100%);
  box-shadow:
    0 0 0 2px rgba(217, 138, 43, 0.24),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

.dock-bait-slot.depleted {
  opacity: 0.75;
}

.dock-quick-slot {
  min-width: 60px;
  background: #f4ead5;
}
.dock-quick-slot.is-chum {
  border-color: #58b4a6;
  background: linear-gradient(180deg, #eefaf7 0%, #d8f3ec 100%);
}

.dock-emote-btn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 1.5px solid #d9b273;
  background: #f4ead5;
  color: #4a2e1b;
  font-size: 18px;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.75);
  transition: transform 0.14s ease, background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
}
.dock-emote-btn:hover {
  transform: translateY(-2px);
  background: #fff9ec;
  border-color: #d98a2b;
  box-shadow: 0 5px 14px rgba(180, 118, 30, 0.22);
}
.dock-emote-btn.on {
  background: linear-gradient(180deg, #f8d47b 0%, #de9733 100%);
  border-color: #b8731a;
  box-shadow: 0 0 0 2px rgba(217, 138, 43, 0.28);
}

.dock-art {
  height: 28px;
  display: grid;
  place-items: center;
  pointer-events: none;
}
.dock-art.rod {
  transform: translateY(1px);
}
.dock-ico {
  font-size: 19px;
  line-height: 1;
}
.dock-ico.muted {
  opacity: 0.55;
  filter: grayscale(0.4);
}

.dock-lbl {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3.5px;
  font-size: 9.8px;
  font-weight: 800;
  color: #4a2e1b;
  line-height: 1.24;
  padding-bottom: 1px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dock-rar-dot {
  width: 5.5px;
  height: 5.5px;
  border-radius: 50%;
  flex-shrink: 0;
  border: 0.5px solid rgba(58, 36, 21, 0.25);
}

.dock-key {
  position: absolute;
  top: 3px;
  left: 4px;
  font-size: 8.5px;
  font-weight: 800;
  color: #7a4c18;
  background: #efe0bf;
  border: 1px solid #d9b273;
  border-radius: 4px;
  padding: 0.5px 3.5px;
  line-height: 1.2;
  pointer-events: none;
}
.dock-dur-bar {
  position: absolute;
  left: 6px;
  right: 6px;
  bottom: 2px;
  height: 3px;
  border-radius: 99px;
  background: rgba(74, 46, 27, 0.22);
  overflow: hidden;
}
.dock-dur-bar i {
  display: block;
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #10b981, #14b8a6);
}
.dock-dur-bar.low i { background: linear-gradient(90deg, #f59e0b, #fb923c); }
.dock-dur-bar.crit i { background: linear-gradient(90deg, #ef4444, #f43f5e); }
.dock-pop-plus {
  font-size: 9.5px;
  font-weight: 900;
  color: #3a1f02;
  background: linear-gradient(135deg, #fde047, #f59e0b);
  padding: 0.5px 5px;
  border-radius: 999px;
}
.dock-pop-workshop-btn {
  width: 100%;
  margin-top: 6px;
  padding: 7px 10px;
  border-radius: 10px;
  border: 1.5px solid #d98a2b;
  background: linear-gradient(135deg, #fff5dc, #fde6b4);
  color: #6b3609;
  font: inherit;
  font-size: 11px;
  font-weight: 900;
  cursor: pointer;
  transition: transform 0.14s ease, filter 0.14s ease;
}
.dock-pop-workshop-btn:hover { transform: translateY(-1px); filter: brightness(1.03); }
.dock-rod-slot.is-drawn .dock-key {
  color: #5b3107;
  background: #fae4b2;
  border-color: #d99b3c;
}

.dock-multi-tag {
  position: absolute;
  top: 3px;
  right: 4px;
  font-size: 8.2px;
  font-weight: 800;
  color: #7a4c18;
  background: rgba(217, 138, 43, 0.16);
  border: 1px solid rgba(217, 138, 43, 0.36);
  border-radius: 999px;
  padding: 0.5px 4px;
  line-height: 1.2;
  pointer-events: none;
}

.dock-qty-pill {
  position: absolute;
  top: -5px;
  right: -5px;
  min-width: 22px;
  height: 17px;
  padding: 0 5px;
  border-radius: 999px;
  background: linear-gradient(135deg, #169a74, #0d7a64);
  color: #ffffff;
  font-size: 9.5px;
  font-weight: 800;
  display: grid;
  place-items: center;
  border: 1.5px solid #fffaf0;
  box-shadow: 0 2px 7px rgba(13, 122, 100, 0.36);
  font-variant-numeric: tabular-nums;
  pointer-events: none;
}
.dock-qty-pill.zero {
  background: #b9a68a;
  color: #fffaf0;
  box-shadow: none;
}

.dock-sep {
  width: 1px;
  height: 28px;
  margin: 0 2px;
  background: #dfc699;
  flex-shrink: 0;
}

/* ---- Warm-Ivory Floating Quick Rod & Bait Picker Popover ---- */
.dock-popover {
  pointer-events: auto;
  width: min(334px, calc(100vw - 24px));
  max-height: calc(100dvh - 110px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 10px;
  border-radius: 16px;
  background: linear-gradient(180deg, rgba(255, 252, 244, 0.98) 0%, rgba(248, 240, 222, 0.96) 100%);
  border: 1.5px solid #d4a664;
  box-shadow:
    0 18px 44px rgba(42, 26, 12, 0.28),
    inset 0 1px 0 rgba(255, 255, 255, 0.92);
  display: flex;
  flex-direction: column;
  gap: 8px;
  animation: dockPopIn 0.16s ease-out;
}
@keyframes dockPopIn {
  from { opacity: 0; transform: translateY(8px) scale(0.97); }
  to { opacity: 1; transform: translateY(0) scale(1); }
}

.dock-pop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 3px 6px;
  border-bottom: 1px solid #e4cfa7;
}
.dock-pop-head b {
  font-size: 12.5px;
  font-weight: 800;
  color: #3a2415;
}
.dock-pop-head small {
  font-size: 10.5px;
  color: #7c5c3e;
  font-weight: 700;
}

.dock-pop-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-height: 224px;
  overflow-y: auto;
  padding-right: 2px;
}

.dock-pop-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 6px 9px;
  border-radius: 11px;
  border: 1px solid #e4cfa7;
  background: #f6eddb;
  color: #3a2415;
  text-align: left;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, transform 0.12s ease;
}
.dock-pop-item:hover {
  background: #fffdf7;
  border-color: #d49a45;
  transform: translateX(2px);
}
.dock-pop-item.sel {
  background: linear-gradient(135deg, #fffaf0 0%, #fae9c8 100%);
  border-color: #d98a2b;
  box-shadow: 0 2px 8px rgba(180, 118, 30, 0.16);
}

.dock-pop-art {
  width: 52px;
  height: 30px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.dock-pop-art.bait {
  width: 34px;
}

.dock-pop-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.dock-pop-title {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.dock-pop-title b {
  font-size: 12px;
  font-weight: 800;
  color: #3a2415;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dock-pop-kbd {
  flex-shrink: 0;
  padding: 0.5px 4.5px;
  border-radius: 4px;
  background: #f2e2c2;
  border: 1px solid #d9b273;
  color: #7a4c18;
  font-size: 9.5px;
  font-weight: 800;
}
.dock-pop-info small {
  font-size: 10.5px;
  color: #7c5c3e;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dock-pop-info em {
  font-style: normal;
  font-weight: 800;
}

.dock-pop-check {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: linear-gradient(135deg, #169a74, #0d7a64);
  color: #ffffff;
  font-size: 11px;
  font-weight: 900;
  display: grid;
  place-items: center;
}
.dock-pop-qty {
  flex-shrink: 0;
  padding: 2px 7px;
  border-radius: 999px;
  background: #e5f5f0;
  border: 1px solid #8fd1bf;
  color: #0f6351;
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.dock-pop-foot-btn {
  width: 100%;
  padding: 7px 10px;
  border-radius: 10px;
  border: 1px solid #d9b273;
  background: #f2e2c2;
  color: #6b3f0e;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}
.dock-pop-foot-btn:hover {
  background: #fae7bd;
  border-color: #d49a45;
  color: #3a2007;
}
.dock-pop-handsfree {
  border-bottom: 1px dashed #d8be8f;
  margin-bottom: 3px;
}

@media (max-width: 640px) {
  .hotbar-wrap {
    bottom: calc(8px + env(safe-area-inset-bottom));
    max-width: calc(100vw - 12px - env(safe-area-inset-left) - env(safe-area-inset-right));
    gap: 6px;
  }
  .angler-dock {
    gap: 3px;
    padding: 4px 5px;
    border-radius: 14px;
    max-width: 100%;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }
  .angler-dock::-webkit-scrollbar {
    display: none;
  }
  .dock-slot {
    min-width: 48px;
    max-width: 62px;
    height: 44px;
    padding: 2.5px 4px;
    border-radius: 10px;
    flex-shrink: 0;
  }
  .dock-rod-slot {
    min-width: 62px;
    max-width: 74px;
  }
  .dock-quick-slot {
    min-width: 46px;
  }
  .dock-emote-btn {
    width: 34px;
    height: 34px;
    font-size: 16px;
  }
  .dock-lbl {
    font-size: 8.6px;
  }
  .dock-key,
  .dock-pop-kbd {
    display: none;
  }
  .dock-popover {
    width: min(334px, calc(100vw - 16px));
    padding: 8px;
    max-height: calc(100dvh - 130px);
  }
  .dock-pop-list {
    max-height: min(210px, calc(100dvh - 230px));
    -webkit-overflow-scrolling: touch;
    overscroll-behavior: contain;
  }
  .dock-pop-item {
    min-height: 44px;
  }
  .dock-dur-alerts {
    align-self: flex-start;
    justify-content: flex-start;
    max-width: calc(100vw - 96px - env(safe-area-inset-left) - env(safe-area-inset-right));
    gap: 4px;
  }
  .dock-dur-alert {
    font-size: 10px;
    padding: 3px 8px;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
.dock-pop-foot-hint {
  width: 100%;
  padding: 6px 8px;
  border-radius: 9px;
  background: rgba(15, 23, 42, 0.55);
  border: 1px dashed rgba(148, 163, 184, 0.28);
  color: #cbd5e1;
  font-size: 10.8px;
  font-weight: 700;
  text-align: center;
}
.dock-dur-alerts {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  pointer-events: auto;
}
.dock-dur-alert {
  border-radius: 999px;
  padding: 4px 11px;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  transition: transform 0.14s ease, filter 0.14s ease;
}
.dock-dur-alert.low {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.94), rgba(217, 119, 6, 0.96));
  border: 1.5px solid #fef08a;
  color: #1c1004;
  box-shadow: 0 6px 16px rgba(217, 119, 6, 0.45);
}
.dock-dur-alert.crit {
  background: linear-gradient(135deg, rgba(239, 68, 68, 0.96), rgba(185, 28, 28, 0.98));
  border: 1.5px solid #fecdd3;
  color: #ffffff;
  box-shadow: 0 6px 20px rgba(220, 38, 38, 0.62);
  animation: dockCritPulse 1.2s ease-in-out infinite;
}
.dock-dur-alert:hover {
  transform: translateY(-1px);
  filter: brightness(1.08);
}
@keyframes dockCritPulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.6), 0 6px 18px rgba(220, 38, 38, 0.55); }
  50% { box-shadow: 0 0 0 6px rgba(239, 68, 68, 0), 0 6px 24px rgba(239, 68, 68, 0.85); }
}
@media (max-width: 375px) {
  .dock-slot {
    min-width: 44px;
    max-width: 56px;
  }
  .dock-rod-slot {
    min-width: 56px;
    max-width: 68px;
  }
}
@media (max-height: 500px) {
  .hotbar-wrap {
    bottom: calc(8px + env(safe-area-inset-bottom));
    max-width: calc(100vw - 236px - env(safe-area-inset-left) - env(safe-area-inset-right));
    gap: 5px;
  }
  .angler-dock {
    padding: 3.5px 5px;
    gap: 3px;
    border-radius: 13px;
    max-width: 100%;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .angler-dock::-webkit-scrollbar { display: none; }
  .dock-slot {
    min-width: 48px;
    max-width: 62px;
    height: 44px;
    padding: 2px 4px 3px;
    gap: 1px;
    flex-shrink: 0;
  }
  .dock-art {
    height: 22px;
  }
  .dock-ico {
    font-size: 16px;
  }
  .dock-lbl {
    font-size: 8.8px;
    line-height: 1.26;
  }
  .dock-rod-slot {
    min-width: 62px;
    max-width: 72px;
  }
  .dock-emote-btn {
    width: 32px;
    height: 32px;
    font-size: 15px;
  }
  .dock-key { display: none; }
  .dock-popover {
    width: min(330px, calc(100vw - 24px));
    max-height: calc(100dvh - 76px);
    padding: 8px;
    gap: 6px;
  }
  .dock-pop-list {
    max-height: min(160px, calc(100dvh - 175px));
  }
}
`;
