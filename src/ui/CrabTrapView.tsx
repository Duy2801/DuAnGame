import { useMemo, useState } from 'react';
import {
  CRAB_LOOT_TABLE,
  CRAB_TRAP_TIERS,
  CRAB_TRAP_TIER_BY_NUM,
} from '../game/config/enchants';
import { MAP_DISPLAY_NAME, formatEventCountdown, getTimedMapStatus, isTimedMap } from '../game/config/events';
import {
  CRAB_TRAP_DEPLOY_COST,
  deployCrabTrap,
  harvestAllCrabTraps,
  harvestCrabTrap,
  upgradeCrabTrapTier,
} from '../game/logic/life';
import type { CrabTrapSlot, FishingMapId } from '../game/types';
import { fmt } from '../game/utils';
import { pushAll } from '../services/online';
import { useGame } from '../store';
import { bus, worldInfo } from '../world/bus';
import { MAPS, isMapId, loadMap, type TownMapId } from '../world/map';
import { sfx } from '../world/sfx';
import { isWaterTile } from '../world/textures';

interface HarvestLootBanner {
  title: string;
  gold: number;
  shells: number;
  relics: number;
  items: { name: string; emoji: string; qty: number }[];
}

/** Tìm ô nước mở gần nhân vật nhất (không trùng lồng khác) để thả phao lồng cua nổi đẹp trên Phaser */
function findNearestOpenWater(
  mapId: TownMapId,
  px: number,
  py: number,
  existing: CrabTrapSlot[],
): [number, number] {
  const m = loadMap(mapId);
  const cx = Math.round(px || m.info.spawn[0]);
  const cy = Math.round(py || m.info.spawn[1]);
  const sameMapTraps = existing.filter((t) => t.mapId === mapId);

  const isFreeSpot = (x: number, y: number) => {
    if (x <= 1 || y <= 1 || x >= m.info.w - 2 || y >= m.info.h - 2) return false;
    if (!isWaterTile(m.ground[y]?.[x])) return false;
    if (m.boatSolid[y]?.[x]) return false;
    return sameMapTraps.every((t) => Math.hypot(t.x - (x + 0.5), t.y - (y + 0.5)) >= 1.6);
  };

  for (let r = 1; r <= 18; r++) {
    let best: [number, number] | null = null;
    let bestDist = Infinity;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const tx = cx + dx;
        const ty = cy + dy;
        if (!isFreeSpot(tx, ty)) continue;
        const d = Math.hypot(dx, dy);
        if (d < bestDist) {
          bestDist = d;
          best = [tx + 0.5, ty + 0.5];
        }
      }
    }
    if (best) return best;
  }

  for (const [wx, wy] of m.water) {
    if (isFreeSpot(wx, wy)) return [wx + 0.5, wy + 0.5];
  }
  return [m.info.spawn[0] + 0.5, Math.min(m.info.h - 3, m.info.spawn[1] + 3) + 0.5];
}

export function CrabTrapView({ onClose }: { onClose?: () => void }) {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [lastLoot, setLastLoot] = useState<HarvestLootBanner | null>(null);

  const tierNum = Math.min(3, Math.max(1, g.crabTrapTier ?? 1));
  const tierDef = CRAB_TRAP_TIER_BY_NUM[tierNum] ?? CRAB_TRAP_TIERS[0];
  const nextTierDef = tierNum < 3 ? CRAB_TRAP_TIER_BY_NUM[tierNum + 1] ?? null : null;
  const deployCost = CRAB_TRAP_DEPLOY_COST[tierNum] ?? 150;

  const traps: CrabTrapSlot[] = g.crabTraps ?? [];
  const readyCount = useMemo(() => traps.filter((t) => now >= t.readyAt).length, [traps, now]);
  const emptyCount = Math.max(0, tierDef.maxSlots - traps.length);
  const canUpgrade = nextTierDef ? g.gold >= nextTierDef.upgradeGold : false;
  const upgradeShortfall = nextTierDef ? Math.max(0, nextTierDef.upgradeGold - g.gold) : 0;

  const activeMap: TownMapId = isMapId(worldInfo.map) ? worldInfo.map : 'lake';
  const activeMapName = MAP_DISPLAY_NAME[activeMap as FishingMapId] ?? 'Vịnh Thanh Bình';

  const slots = useMemo(() => {
    const arr: (CrabTrapSlot | null)[] = [];
    for (let i = 0; i < tierDef.maxSlots; i++) {
      arr.push(traps[i] ?? null);
    }
    return arr;
  }, [traps, tierDef.maxSlots]);

  const eligibleLoot = useMemo(
    () => CRAB_LOOT_TABLE.filter((l) => !l.minTier || tierNum >= l.minTier),
    [tierNum],
  );

  const handleDeploy = () => {
    const [wx, wy] = findNearestOpenWater(activeMap, worldInfo.px, worldInfo.py, traps);
    const res = apply((draft, t) => deployCrabTrap(draft, activeMap as FishingMapId, wx, wy, t));
    if (!res) return;
    if (res.ok) {
      sfx.nibbleBloop();
      pushAll().catch(() => {});
    }
    toast(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleDeployAll = () => {
    if (emptyCount <= 0) return;
    const res = apply((draft, t) => {
      let deployed = 0;
      let lastErr = '';
      for (let i = 0; i < emptyCount; i++) {
        const curTraps = draft.crabTraps ?? [];
        const [wx, wy] = findNearestOpenWater(activeMap, worldInfo.px, worldInfo.py, curTraps);
        const r = deployCrabTrap(draft, activeMap as FishingMapId, wx, wy, t);
        if (r.ok) deployed++;
        else {
          lastErr = r.msg;
          break;
        }
      }
      return {
        ok: deployed > 0,
        msg:
          deployed > 0
            ? `🌊 Đã thả nhanh ${deployed} lồng cua tại ${activeMapName} (${Math.round(tierDef.durationMs / 60_000)} phút)!`
            : lastErr || 'Không còn ô lồng trống để thả!',
      };
    });
    if (!res) return;
    if (res.ok) {
      sfx.nibbleBloop();
      pushAll().catch(() => {});
    }
    toast(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleGoToTrapMap = (targetMapId: FishingMapId) => {
    if (isTimedMap(targetMapId)) {
      const st = getTimedMapStatus(targetMapId, now, g.mapPasses);
      if (!st.open) {
        sfx.click();
        toast(
          `🔒 ${MAP_DISPLAY_NAME[targetMapId]} đang đóng khung giờ — mở Hải Đồ để xem lịch hoặc dùng Vé Mở Cổng!`,
          'err',
        );
        bus.emit('panel', 'map');
        return;
      }
    }
    const targetMap: TownMapId = isMapId(targetMapId) ? targetMapId : 'lake';
    const [sx, sy] = MAPS[targetMap]?.spawn ?? [35, 11];
    sfx.open();
    onClose?.();
    bus.emit('teleport', { map: targetMap, x: sx, y: sy });
  };

  const handleHarvestOne = (trapId: string) => {
    const res = apply((draft, t) => harvestCrabTrap(draft, trapId, t));
    if (!res) return;
    if (res.ok) {
      sfx.open();
      setLastLoot({
        title: '🦀 Thu Hoạch Lồng Thành Công!',
        gold: res.gold,
        shells: res.shells,
        relics: res.relics,
        items: res.items,
      });
      pushAll().catch(() => {});
    }
    toast(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleHarvestAll = () => {
    const res = apply((draft, t) => harvestAllCrabTraps(draft, t));
    if (!res) return;
    if (res.ok) {
      sfx.open();
      setLastLoot({
        title: `✨ Thu Hoạch ${res.harvestedCount} Lồng Cua!`,
        gold: res.gold,
        shells: res.shells,
        relics: res.relics,
        items: res.items,
      });
      pushAll().catch(() => {});
    }
    toast(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleUpgrade = () => {
    const res = apply((draft) => upgradeCrabTrapTier(draft));
    if (!res) return;
    if (res.ok) {
      sfx.open();
      pushAll().catch(() => {});
    }
    toast(res.msg, res.ok ? 'ok' : 'err');
  };

  return (
    <div className="ct-root">
      <style>{CRAB_TRAP_CSS}</style>

      {/* ---------------- 1. COMPACT HEADER: TIER + ACTIONS ---------------- */}
      <header className="ct-header" style={{ ['--ct-accent' as string]: tierDef.accent } as React.CSSProperties}>
        <div className="ct-tier-info" title={tierDef.desc}>
          <div className="ct-tier-ico">{tierDef.emoji}</div>
          <div className="ct-tier-copy">
            <div className="ct-tier-top">
              <b>{tierDef.name}</b>
              <span className="ct-tier-pill">Cấp {tierDef.tier}/3</span>
              <span className="ct-slot-pill">
                {traps.length}/{tierDef.maxSlots}
              </span>
            </div>
            <div className="ct-tier-chips">
              <span>⏱ {Math.round(tierDef.durationMs / 60_000)}p</span>
              <span>🪙 {fmt(deployCost)}/lồng</span>
              <span>🐚 ×{tierDef.shellMult}</span>
              <span>🔮 {Math.round(tierDef.relicChance * 100)}%</span>
            </div>
          </div>
        </div>

        <div className="ct-header-actions">
          {emptyCount > 0 && (
            <button
              type="button"
              className="btn sm ct-deploy-all ready"
              onClick={handleDeployAll}
              title={`Thả nhanh ${emptyCount} lồng trống quanh mặt nước ${activeMapName} (tốn 🪙${fmt(deployCost * emptyCount)} mồi lồng)`}
            >
              🌊 Thả tất cả ({emptyCount} · 🪙{fmt(deployCost * emptyCount)})
            </button>
          )}

          {readyCount > 0 && (
            <button
              type="button"
              className="btn sm ct-harvest-all ready"
              onClick={handleHarvestAll}
            >
              ✨ Thu tất cả ({readyCount})
            </button>
          )}

          {nextTierDef ? (
            <button
              type="button"
              className={`btn sm ct-upgrade-btn ${!canUpgrade ? 'is-short' : ''}`}
              disabled={!canUpgrade}
              onClick={handleUpgrade}
              title={
                canUpgrade
                  ? `Nâng lên ${nextTierDef.name}: ${nextTierDef.maxSlots} ô · ${Math.round(nextTierDef.durationMs / 60_000)}p`
                  : `Thiếu 🪙 ${fmt(upgradeShortfall)} Vàng để nâng lên ${nextTierDef.name}`
              }
            >
              ⬆️ Cấp {nextTierDef.tier} · 🪙 {fmt(nextTierDef.upgradeGold)}
            </button>
          ) : (
            <span className="ct-max-badge">👑 Max</span>
          )}
        </div>
      </header>

      {/* ---------------- 2. LOOT SUMMARY BANNER (SAU KHI THU HOẠCH) ---------------- */}
      {lastLoot && (
        <section className="ct-loot-banner">
          <div className="ct-loot-head">
            <b>{lastLoot.title}</b>
            <div className="ct-loot-totals">
              {lastLoot.gold > 0 && <span>+🪙 {fmt(lastLoot.gold)}</span>}
              {lastLoot.shells > 0 && <span>+🐚 {lastLoot.shells}</span>}
              {lastLoot.relics > 0 && <span className="relic">+🔮 {lastLoot.relics}</span>}
            </div>
          </div>
          <div className="ct-loot-items">
            {lastLoot.items.map((it, idx) => (
              <span key={`${it.name}_${idx}`} className="ct-loot-chip">
                {it.emoji} {it.name} {it.qty > 1 ? `×${it.qty}` : ''}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* ---------------- 3. GRID Ô LỒNG BẮT CUA (2 / 3 / 4 Ô) ---------------- */}
      <section className="ct-slots-grid">
        {slots.map((trap, idx) => {
          if (!trap) {
            return (
              <article key={`empty_${idx}`} className="ct-slot-card empty">
                <div className="ct-slot-head">
                  <span className="ct-slot-num">Ô #{idx + 1}</span>
                  <span className="ct-state-badge empty">Trống</span>
                </div>
                <div className="ct-empty-body">
                  <span className="ct-buoy-ico" aria-hidden="true">
                    🛟
                  </span>
                  <b>📍 {activeMapName}</b>
                </div>
                <button type="button" className="btn sm gold block ct-deploy-btn" onClick={handleDeploy}>
                  🌊 Thả lồng (🪙{fmt(deployCost)})
                </button>
              </article>
            );
          }

          const totalMs = Math.max(1, trap.readyAt - trap.deployedAt);
          const remainingMs = Math.max(0, trap.readyAt - now);
          const ready = remainingMs <= 0;
          const pct = ready ? 100 : Math.min(99, Math.max(2, Math.round(((totalMs - remainingMs) / totalMs) * 100)));
          const tTier = CRAB_TRAP_TIER_BY_NUM[trap.tier] ?? tierDef;
          const mapLabel = MAP_DISPLAY_NAME[trap.mapId] ?? trap.mapId;
          const isOtherWorld = trap.mapId !== activeMap;

          return (
            <article
              key={trap.id}
              className={`ct-slot-card ${ready ? 'ready' : 'active'}`}
              title={`${mapLabel} (${Math.round(trap.x)}, ${Math.round(trap.y)}) · ${tTier.name}`}
            >
              <div className="ct-slot-head">
                <span className="ct-slot-num">
                  {tTier.emoji} Ô #{idx + 1}
                </span>
                <span className={`ct-state-badge ${ready ? 'ready' : 'active'}`}>
                  {ready ? '✨ Chín' : `⏳ ${formatEventCountdown(remainingMs)}`}
                </span>
              </div>

              <div className="ct-trap-meta">
                <div className="ct-trap-meta-row">
                  <div className="ct-trap-meta-copy">
                    <b>📍 {mapLabel}</b>
                  </div>
                  {isOtherWorld && (
                    <button
                      type="button"
                      className="ct-goto-map-btn"
                      onClick={() => handleGoToTrapMap(trap.mapId)}
                      title={`Tới ${mapLabel}`}
                    >
                      🚀 Tới
                    </button>
                  )}
                </div>
              </div>

              <div className="ct-prog-wrap">
                <div className="ct-prog-bar">
                  <div style={{ width: `${pct}%` }} />
                </div>
                <span>{pct}%</span>
              </div>

              {ready && (
                <button
                  type="button"
                  className="btn sm block ct-harvest-btn"
                  onClick={() => handleHarvestOne(trap.id)}
                >
                  🦀 Thu hoạch
                </button>
              )}
            </article>
          );
        })}
      </section>

      {/* ---------------- 4. COMPACT DROP ICON STRIP ---------------- */}
      <section
        className="ct-codex"
        title={`Mỗi lần thu hoạch nhận ${tierNum >= 3 ? '3' : '2'} phần thưởng ngẫu nhiên`}
      >
        <div className="ct-codex-chips">
          <span className="ct-codex-lbl">🎁</span>
          {eligibleLoot.map((l) => (
            <span
              key={l.id}
              className={`ct-codex-chip kind-${l.kind}`}
              title={`${l.name}${l.gold ? ` · ~🪙 ${fmt(l.gold)}` : ''}`}
            >
              {l.emoji} {l.name}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}

const CRAB_TRAP_CSS = `
.ct-root {
  display: flex;
  flex-direction: column;
  gap: 11px;
  color: #f8fafc;
}
.ct-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 16px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--ct-accent, #38bdf8) 18%, rgba(15, 23, 42, 0.88)), rgba(15, 23, 42, 0.84));
  border: 1px solid color-mix(in srgb, var(--ct-accent, #38bdf8) 46%, rgba(255, 255, 255, 0.14));
  flex-wrap: wrap;
}
.ct-tier-info {
  display: flex;
  align-items: center;
  gap: 11px;
  flex: 1;
  min-width: 260px;
}
.ct-tier-ico {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  font-size: 26px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.16);
  flex-shrink: 0;
}
.ct-tier-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.ct-tier-top {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.ct-tier-top b { font-size: 14.5px; color: #ffffff; }
.ct-tier-pill,
.ct-slot-pill {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
}
.ct-tier-pill {
  background: rgba(56, 189, 248, 0.20);
  border: 1px solid rgba(125, 211, 252, 0.45);
  color: #bae6fd;
}
.ct-slot-pill {
  background: rgba(16, 185, 129, 0.20);
  border: 1px solid rgba(52, 211, 153, 0.45);
  color: #6ee7b7;
}
.ct-tier-copy p {
  margin: 0;
  font-size: 11.2px;
  color: #cbd5e1;
}
.ct-tier-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ct-tier-chips span {
  font-size: 10.2px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.46);
  border: 1px solid rgba(255, 255, 255, 0.10);
  color: #fef3c7;
}
.ct-header-actions {
  display: flex;
  flex-direction: row;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}
.ct-deploy-all.ready {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border: 1px solid rgba(165, 243, 252, 0.72);
  color: #ffffff;
  font-weight: 900;
  box-shadow: 0 6px 16px rgba(14, 165, 233, 0.34);
}
.ct-harvest-all.ready {
  background: linear-gradient(135deg, #fbbf24, #f97316);
  border: 1px solid #fef08a;
  color: #1c1004;
  font-weight: 900;
  box-shadow: 0 6px 18px rgba(249, 115, 22, 0.36);
}
.ct-upgrade-wrap {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ct-upgrade-btn {
  background: linear-gradient(135deg, rgba(139, 92, 246, 0.34), rgba(14, 165, 233, 0.34));
  border: 1px solid rgba(196, 181, 253, 0.56);
  color: #f8fafc;
  font-weight: 800;
  font-size: 11.5px;
}
.ct-upgrade-btn:disabled,
.ct-upgrade-btn.is-short {
  opacity: 0.52;
  cursor: not-allowed;
  background: rgba(30, 41, 59, 0.72);
  border-color: rgba(248, 113, 113, 0.42);
  color: #cbd5e1;
}
.ct-upgrade-short {
  font-size: 10.2px;
  font-weight: 800;
  color: #fca5a5;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.ct-trap-meta-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.ct-trap-meta-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.ct-goto-map-btn {
  flex-shrink: 0;
  padding: 5px 10px;
  border-radius: 9px;
  border: 1px solid rgba(125, 211, 252, 0.58);
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.32), rgba(99, 102, 241, 0.32));
  color: #e0f2fe;
  font-size: 10.8px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.12s ease, filter 0.14s ease;
}
.ct-goto-map-btn:hover {
  transform: translateY(-1px);
  filter: brightness(1.15);
  color: #ffffff;
}
.ct-max-badge {
  text-align: center;
  padding: 5px 10px;
  border-radius: 10px;
  background: rgba(251, 191, 36, 0.18);
  border: 1px solid rgba(251, 191, 36, 0.48);
  color: #fde68a;
  font-size: 11px;
  font-weight: 900;
}

.ct-loot-banner {
  padding: 9px 12px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.22), rgba(251, 191, 36, 0.16));
  border: 1px solid rgba(52, 211, 153, 0.52);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.ct-loot-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.ct-loot-head b { font-size: 12.5px; color: #6ee7b7; }
.ct-loot-totals {
  display: flex;
  gap: 8px;
  font-size: 11.5px;
  font-weight: 900;
  color: #fef08a;
}
.ct-loot-totals .relic { color: #e879f9; }
.ct-loot-items {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ct-loot-chip {
  font-size: 10.8px;
  font-weight: 800;
  padding: 2.5px 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #f8fafc;
}

.ct-slots-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.ct-slot-card {
  padding: 12px;
  border-radius: 15px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  flex-direction: column;
  gap: 9px;
}
.ct-slot-card.empty {
  border-style: dashed;
  border-color: rgba(56, 189, 248, 0.34);
  background: rgba(15, 23, 42, 0.50);
}
.ct-slot-card.ready {
  border-color: rgba(251, 191, 36, 0.78);
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.16), rgba(15, 23, 42, 0.80));
  box-shadow: 0 0 20px rgba(245, 158, 11, 0.22);
}
.ct-slot-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.ct-slot-num { font-size: 11.5px; font-weight: 800; color: #e2e8f0; }
.ct-state-badge {
  font-size: 10px;
  font-weight: 900;
  padding: 2px 8px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}
.ct-state-badge.empty {
  background: rgba(148, 163, 184, 0.18);
  color: #cbd5e1;
}
.ct-state-badge.active {
  background: rgba(56, 189, 248, 0.20);
  border: 1px solid rgba(125, 211, 252, 0.45);
  color: #bae6fd;
}
.ct-state-badge.ready {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #1c1004;
}
.ct-empty-body {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 3px;
  padding: 6px 4px;
}
.ct-buoy-ico { font-size: 26px; }
.ct-empty-body b { font-size: 12.2px; color: #f8fafc; }
.ct-empty-body small { font-size: 10.5px; color: #94a3b8; }
.ct-trap-meta {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ct-trap-meta b { font-size: 13px; color: #ffffff; }
.ct-trap-meta small { font-size: 10.5px; color: #94a3b8; }
.ct-prog-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}
.ct-prog-bar {
  flex: 1;
  height: 8px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.65);
  overflow: hidden;
}
.ct-prog-bar > div {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #06b6d4, #34d399);
  transition: width 0.35s ease;
}
.ct-slot-card.ready .ct-prog-bar > div {
  background: linear-gradient(90deg, #fbbf24, #f97316);
}
.ct-prog-wrap span {
  font-size: 10.5px;
  font-weight: 800;
  color: #cbd5e1;
  font-variant-numeric: tabular-nums;
}
.ct-harvest-btn {
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  border: 1px solid #fef08a;
  color: #1c1004;
  font-weight: 900;
}
.ct-waiting-note {
  font-size: 10.4px;
  color: #94a3b8;
  line-height: 1.35;
}

.ct-codex {
  padding: 8px 10px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.09);
}
.ct-codex-lbl {
  font-size: 13px;
  align-self: center;
}
.ct-codex-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
}
.ct-codex-chip {
  font-size: 10.5px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(30, 41, 59, 0.66);
  border: 1px solid rgba(255, 255, 255, 0.10);
  color: #e2e8f0;
}
.ct-codex-chip.kind-relic {
  border-color: rgba(232, 121, 249, 0.56);
  color: #f0abfc;
}
.ct-codex-chip.kind-shells {
  border-color: rgba(56, 189, 248, 0.52);
  color: #bae6fd;
}

@media (max-width: 720px) {
  .ct-slots-grid { grid-template-columns: 1fr; }
  .ct-tier-info { min-width: 0; }
  .ct-goto-map-btn { min-height: 34px; padding: 6px 12px; }
}
@media (max-height: 500px) and (min-width: 600px) {
  .ct-slots-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
}
`;
