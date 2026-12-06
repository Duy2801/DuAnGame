import { useMemo, useState } from 'react';
import { RodVisual } from '../art/fishingVisuals';
import { EVENT_ZONE_TELEPORT } from '../game/config/events';
import {
  BOAT_UPGRADES,
  CHUM_BUCKET_CONFIG,
  CRAFTABLE_ROD_RECIPES,
  OCEAN_BOTTLES,
  OCEAN_BOTTLE_BY_ID,
  mapLabel,
  zonesOfMap,
  type BoatUpgradeKind,
  type OceanBottleDef,
} from '../game/config/fishingFeatures';
import { RARITY_COLOR, ROD_BY_ID } from '../game/config/shops';
import {
  buyChumBucket,
  claimWorldMastery,
  craftWorldRod,
  getBoatStats,
  getWorldMasteryProgress,
  startTreasureMapFromBottle,
  upgradeBoat,
} from '../game/logic/fishingFeatures';
import type { FishingMapId } from '../game/types';
import { fmt } from '../game/utils';
import { pushAll } from '../services/online';
import { useGame } from '../store';
import { bus } from '../world/bus';
import type { TownMapId } from '../world/map';
import { sfx } from '../world/sfx';

type ExploreTab = 'bottles' | 'mastery' | 'boat' | 'craft';

/** 🍾 Chai Thư Đại Dương · Kho Báu Bí Ẩn · Thông Thạo 6 Thế Giới · Xưởng Đóng Thuyền (Webfishing / Dredge / Fisch) */
export function BottlesMasteryView({ onClose }: { onClose?: () => void }) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);
  const [tab, setTab] = useState<ExploreTab>('bottles');
  const [readingBottle, setReadingBottle] = useState<OceanBottleDef | null>(null);

  const discoveredSet = useMemo(() => new Set(g.discoveredBottles ?? []), [g.discoveredBottles]);
  const claimedTreasureSet = useMemo(() => new Set(g.claimedTreasureBottles ?? []), [g.claimedTreasureBottles]);
  const masteryList = useMemo(() => getWorldMasteryProgress(g), [g.fishing?.best, g.worldMasteryClaimed]);
  const claimableMastery = useMemo(
    () => masteryList.reduce((sum, w) => sum + w.tiers.filter((t) => t.unlocked && !t.claimed).length, 0),
    [masteryList],
  );
  const boatStats = getBoatStats(g);
  const activeMap = g.activeTreasureMap ?? null;
  const chumCount = Math.floor(Number(g.chumBuckets) || 0);

  const handleWarpToMap = (mapId: FishingMapId, label?: string, zoneId?: number) => {
    const zId = zoneId ?? zonesOfMap(mapId)[0]?.id ?? 1;
    const dest = EVENT_ZONE_TELEPORT(zId);
    sfx.open();
    onClose?.();
    bus.emit('teleport', { map: dest.map as TownMapId, x: dest.x, y: dest.y });
    toast(`🧭 Đang di chuyển tới ${label ?? mapLabel(mapId)}!`);
  };

  const handlePinTreasure = (bottleId: string) => {
    const res = apply((st, t) => startTreasureMapFromBottle(st, bottleId, t));
    if (res?.ok) {
      sfx.bottlePop();
      useGame.getState().saveNow();
      toast(res.msg, 'ok');
    } else if (res) {
      toast(res.msg, 'err');
    }
  };

  const handleClaimMastery = (mapId: FishingMapId, pctTier: 40 | 75 | 100) => {
    const res = apply((st) => claimWorldMastery(st, mapId, pctTier));
    if (res?.ok) {
      sfx.treasureChest();
      useGame.getState().saveNow();
      void pushAll();
      toast(res.msg, 'ok');
    } else if (res) {
      toast(res.msg, 'err');
    }
  };

  const handleUpgradeBoat = (kind: BoatUpgradeKind, currency: 'gold' | 'shells') => {
    const res = apply((st) => upgradeBoat(st, kind, currency));
    if (res?.ok) {
      sfx.levelUp();
      useGame.getState().saveNow();
      void pushAll();
      toast(res.msg, 'ok');
    } else if (res) {
      toast(res.msg, 'err');
    }
  };

  const handleBuyChum = (currency: 'gold' | 'shells') => {
    const res = apply((st) => buyChumBucket(st, currency));
    if (res?.ok) {
      sfx.buy();
      useGame.getState().saveNow();
      void pushAll();
      toast(res.msg, 'ok');
    } else if (res) {
      toast(res.msg, 'err');
    }
  };

  const handleCraftRod = (rodId: string) => {
    const res = apply((st) => craftWorldRod(st, rodId));
    if (res?.ok) {
      sfx.levelUp();
      useGame.getState().saveNow();
      void pushAll();
      toast(res.msg, 'ok');
    } else if (res) {
      toast(res.msg, 'err');
    }
  };

  const ownedCraftedCount = CRAFTABLE_ROD_RECIPES.filter((r) => g.fishingGear.rods.includes(r.rodId)).length;

  return (
    <div className="bm-wrap">
      <style>{BOTTLES_MASTERY_CSS}</style>

      {/* Hero Header */}
      <div className="bm-hero">
        <div className="bm-hero-copy">
          <div className="bm-eyebrow">THÁM HIỂM ĐẠI DƯƠNG · LÒ RÈN CỔ ĐẠI &amp; XƯỞNG ĐÓNG THUYỀN</div>
          <h2>🍾 Chai Thư · ⭐ Thông Thạo · 🚤 Xưởng Thuyền · ⚒️ Lò Rèn Cần</h2>
          <p>
            Vớt <b>18 Chai Thư</b>, trục vớt <b>⚙️ Mảnh Tàu Đắm</b>, chinh phục <b>🐋 Thủy Quái</b> lấy <b>🐉 Vảy</b> và rèn <b>6 Cần Cổ Đại Vĩnh Viễn</b>!
          </p>
        </div>
        <div className="bm-hero-right">
          <div className="bm-wallet">
            <span>🪙 <b>{fmt(g.gold)}</b></span>
            <span>🐚 <b>{fmt(g.shells ?? 0)}</b></span>
            <span>⚙️ <b>{fmt(g.salvageParts ?? 0)}</b></span>
            <span>🐉 <b>{fmt(g.bossScales ?? 0)}</b></span>
            <span>🔮 <b>{fmt(g.enchantRelics ?? 0)}</b></span>
          </div>
          <div className="bm-quick-launches">
            <button
              type="button"
              className="bm-btn secondary sm"
              onClick={() => {
                sfx.open();
                bus.emit('panel', 'dredge');
              }}
              title="Chơi minigame Trục Vớt Tàu Đắm kiếm ⚙️ Mảnh Trục Vớt, 🐚 Sò & 🍾 Chai Thư!"
            >
              ⚓ Trục Vớt Tàu Đắm
            </button>
            <button
              type="button"
              className="bm-btn primary sm"
              onClick={() => {
                sfx.open();
                bus.emit('panel', 'bosshunt');
              }}
              title="Thách đấu 4 Thủy Quái Đại Dương kiếm 🐉 Vảy Thủy Quái & 🌌 Cổ Vật Vũ Trụ!"
            >
              🐋 Săn Thủy Quái
            </button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="bm-tabs">
        <button type="button" className={tab === 'bottles' ? 'active' : ''} onClick={() => { sfx.click(); setTab('bottles'); }}>
          🍾 Chai Thư &amp; Kho Báu ({discoveredSet.size}/{OCEAN_BOTTLES.length})
          {activeMap && <span className="bm-badge gold">Đang săn V{activeMap.zoneId}</span>}
        </button>
        <button type="button" className={tab === 'mastery' ? 'active' : ''} onClick={() => { sfx.click(); setTab('mastery'); }}>
          ⭐ Thông Thạo 6 Thế Giới
          {claimableMastery > 0 && <span className="bm-badge ok">{claimableMastery} quà</span>}
        </button>
        <button type="button" className={tab === 'boat' ? 'active' : ''} onClick={() => { sfx.click(); setTab('boat'); }}>
          🚤 Xưởng Thuyền &amp; Xô Thính ({chumCount}🫧)
        </button>
        <button type="button" className={tab === 'craft' ? 'active' : ''} onClick={() => { sfx.click(); setTab('craft'); }}>
          ⚒️ Lò Rèn Cần Cổ Đại ({ownedCraftedCount}/{CRAFTABLE_ROD_RECIPES.length})
        </button>
      </div>

      {/* TAB 1: CHAI THƯ & BẢN ĐỒ KHO BÁU */}
      {tab === 'bottles' && (
        <div className="bm-section">
          {activeMap ? (
            <div className="bm-treasure-active">
              <div className="bm-tr-left">
                <span className="bm-tr-tag">🗺️ BẢN ĐỒ KHO BÁU ĐANG THEO DẤU</span>
                <h3>{OCEAN_BOTTLE_BY_ID[activeMap.bottleId]?.title ?? 'Kho Báu Đại Dương'}</h3>
                <p>{activeMap.hint}</p>
                <div className="bm-tr-loc">
                  📍 Mục tiêu: <b>V{activeMap.zoneId} · {activeMap.zoneName}</b> ({mapLabel(activeMap.mapId)}) — Câu thành công 1 con cá tại đây để mở khóa Rương Cổ Vật!
                </div>
              </div>
              <button
                type="button"
                className="bm-btn primary"
                onClick={() => handleWarpToMap(activeMap.mapId, `${activeMap.zoneName} (${mapLabel(activeMap.mapId)})`, activeMap.zoneId)}
              >
                🧭 Tới Vùng Kho Báu
              </button>
            </div>
          ) : (
            <div className="bm-treasure-empty">
              <span>🍾 Hãy câu cá, mở Rương Kéo Cá hoặc lái thuyền kéo lưới để vớt Chai Thư — mỗi Chai Thư chứa 1 Kho Báu duy nhất, bấm vào Chai chưa giải mã bên dưới để theo dấu!</span>
            </div>
          )}

          <div className="bm-bottles-grid">
            {OCEAN_BOTTLES.map((b) => {
              const found = discoveredSet.has(b.id);
              const isPinned = activeMap?.bottleId === b.id;
              const isSolved = claimedTreasureSet.has(b.id);
              return (
                <button
                  key={b.id}
                  type="button"
                  className={`bm-bottle-card ${found ? 'found' : 'locked'} ${isPinned ? 'pinned' : ''}`}
                  onClick={() => {
                    if (!found) {
                      toast(`🍾 Chưa vớt được Chai Thư này — hãy câu cá tại ${mapLabel(b.mapId)} hoặc đi thuyền vớt lưới!`);
                      return;
                    }
                    sfx.bottlePop();
                    setReadingBottle(b);
                  }}
                >
                  <div className="bm-btl-top">
                    <span className="bm-btl-ico">{found ? b.authorEmoji : '🍾'}</span>
                    <span className="bm-btl-world">{mapLabel(b.mapId)} · V{b.zoneId}</span>
                  </div>
                  <b>{found ? b.title : 'Chai Thư Bí Ẩn Chưa Khám Phá'}</b>
                  <span className="bm-btl-author">{found ? `Từ: ${b.author}` : 'Thả câu & lái thuyền vớt lưới'}</span>
                  {isPinned && <span className="bm-btl-pin">🗺️ Đang theo dấu</span>}
                  {!isPinned && isSolved && <span className="bm-btl-pin">✅ Đã giải mã</span>}
                </button>
              );
            })}
          </div>

          {readingBottle && (
            <div className="bm-letter-modal" onClick={() => setReadingBottle(null)}>
              <div className="bm-letter-sheet" onClick={(e) => e.stopPropagation()}>
                <div className="bm-letter-head">
                  <span className="bm-letter-avatar">{readingBottle.authorEmoji}</span>
                  <div>
                    <small>{mapLabel(readingBottle.mapId)} · Vùng {readingBottle.zoneId}</small>
                    <h3>{readingBottle.title}</h3>
                    <span>Ký tên: {readingBottle.author}</span>
                  </div>
                  <button type="button" className="bm-close" onClick={() => setReadingBottle(null)}>✕</button>
                </div>
                <blockquote className="bm-letter-body">“{readingBottle.letter}”</blockquote>
                <div className="bm-letter-hint">
                  <b>🗺️ Gợi ý Kho Báu (1 lần duy nhất):</b> {readingBottle.treasureHint}
                  <div className="bm-letter-rewards">
                    Phần thưởng khi giải mã:{' '}
                    <b>🪙 {fmt(Math.max(250, Math.round(readingBottle.rewardGold * 0.4)))}</b> ·{' '}
                    <b>🐚 {Math.max(1, Math.round(readingBottle.rewardShells * 0.4))}</b> ·{' '}
                    <b>💎 {Math.max(2, Math.round(readingBottle.rewardGems * 0.35))}</b>
                    {readingBottle.zoneId >= 10 && (
                      <>
                        {' '}· <b>35% 🔮 Cổ Vật</b>
                      </>
                    )}
                  </div>
                </div>
                <div className="bm-letter-actions">
                  {claimedTreasureSet.has(readingBottle.id) ? (
                    <button type="button" className="bm-btn secondary" disabled>
                      ✅ Kho Báu Chai Thư Này Đã Giải Mã
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="bm-btn primary"
                      onClick={() => {
                        handlePinTreasure(readingBottle.id);
                        setReadingBottle(null);
                      }}
                    >
                      🗺️ Ghim Tọa Độ Săn Kho Báu Này
                    </button>
                  )}
                  <button
                    type="button"
                    className="bm-btn secondary"
                    onClick={() => handleWarpToMap(readingBottle.mapId, `${mapLabel(readingBottle.mapId)} · V${readingBottle.zoneId}`, readingBottle.zoneId)}
                  >
                    🚀 Dịch Chuyển Tới {mapLabel(readingBottle.mapId)}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: THÔNG THẠO 6 THẾ GIỚI */}
      {tab === 'mastery' && (
        <div className="bm-mastery-grid">
          {masteryList.map((w) => (
            <div key={w.mapId} className="bm-mastery-card">
              <div className="bm-ms-head">
                <div>
                  <h3>{w.mapName}</h3>
                  <span className="bm-ms-sub">
                    Đã khám phá <b>{w.caught}/{w.total}</b> loài ({w.pct}%)
                  </span>
                </div>
                <button type="button" className="bm-btn mini" onClick={() => handleWarpToMap(w.mapId, w.mapName)}>
                  🚀 Tới Câu
                </button>
              </div>

              <div className="bm-ms-bar">
                <div style={{ width: `${w.pct}%` }} />
              </div>

              <div className="bm-ms-perks">
                {w.activeRareBonus > 0 ? (
                  <span>
                    ✨ Nội tại đang bật: <b>+{Math.round(w.activeRareBonus * 100)}% Hiếm</b>
                    {w.activeMutationBonus > 0 ? ` · +${Math.round(w.activeMutationBonus * 100)}% Đột Biến` : ''}
                    {w.activeGoldBonus > 0 ? ` · +${Math.round(w.activeGoldBonus * 100)}% Vàng` : ''}
                  </span>
                ) : (
                  <span style={{ color: '#94a3b8' }}>Đạt 40% loài để mở khóa nội tại Thông Thạo vĩnh viễn!</span>
                )}
              </div>

              <div className="bm-ms-tiers">
                {w.tiers.map((t) => (
                  <div key={t.pct} className={`bm-tier-row ${t.unlocked ? 'unlocked' : ''} ${t.claimed ? 'claimed' : ''}`}>
                    <div className="bm-tier-info">
                      <b>{t.emoji} {t.pct}% · {t.perkText}</b>
                      <span>🪙{fmt(t.rewardGold)} · 🐚{t.rewardShells} · 💎{t.rewardGems} · 🔮{t.rewardRelics}</span>
                    </div>
                    {t.claimed ? (
                      <span className="bm-claimed">✔ Đã nhận</span>
                    ) : t.unlocked ? (
                      <button
                        type="button"
                        className="bm-btn primary sm"
                        onClick={() => handleClaimMastery(w.mapId, t.pct)}
                      >
                        🎁 Nhận Quà
                      </button>
                    ) : (
                      <span className="bm-locked-pct">{w.pct}/{t.pct}%</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: XƯỞNG ĐÓNG THUYỀN & XÔ THÍNH DỤ CÁ */}
      {tab === 'boat' && (
        <div className="bm-section">
          {/* Chum Bucket Card */}
          <div className="bm-chum-card">
            <div className="bm-chum-info">
              <div className="bm-chum-ico">{CHUM_BUCKET_CONFIG.emoji}</div>
              <div>
                <h3>{CHUM_BUCKET_CONFIG.name} <span className="bm-chum-qty">Đang có: ×{chumCount}</span></h3>
                <p>{CHUM_BUCKET_CONFIG.desc}</p>
              </div>
            </div>
            <div className="bm-chum-btns">
              <button
                type="button"
                className="bm-btn primary"
                disabled={g.gold < CHUM_BUCKET_CONFIG.costGold}
                onClick={() => handleBuyChum('gold')}
              >
                🪙 Mua ({fmt(CHUM_BUCKET_CONFIG.costGold)})
              </button>
              <button
                type="button"
                className="bm-btn secondary"
                disabled={(g.shells ?? 0) < CHUM_BUCKET_CONFIG.costShells}
                onClick={() => handleBuyChum('shells')}
              >
                🐚 Đổi ({CHUM_BUCKET_CONFIG.costShells} Sò)
              </button>
            </div>
          </div>

          {/* Boat Upgrades Grid */}
          <div className="bm-boat-grid">
            {BOAT_UPGRADES.map((up) => {
              const lv = boatStats.up[up.id];
              const isMax = lv >= up.maxLevel;
              const nextSpec = !isMax ? up.levels[lv] : null;
              const curSpec = lv > 0 ? up.levels[lv - 1] : null;

              return (
                <div key={up.id} className={`bm-boat-card ${isMax ? 'maxed' : ''}`}>
                  <div className="bm-boat-head">
                    <span className="bm-boat-ico">{up.emoji}</span>
                    <div>
                      <h3>{up.name}</h3>
                      <span className="bm-boat-lv">
                        Bậc {lv}/{up.maxLevel} {curSpec ? `· ${curSpec.effectText}` : '· Mặc định'}
                      </span>
                    </div>
                  </div>
                  <p className="bm-boat-desc">{up.desc}</p>

                  <div className="bm-boat-dots">
                    {[1, 2, 3].map((step) => (
                      <span key={step} className={lv >= step ? 'on' : ''}>
                        Bậc {step}
                      </span>
                    ))}
                  </div>

                  {nextSpec ? (
                    <div className="bm-boat-next">
                      <div className="bm-next-label">
                        ⬆️ Tiếp theo: <b>{nextSpec.label}</b> — <span style={{ color: '#6ee7b7' }}>{nextSpec.effectText}</span>
                      </div>
                      <div className="bm-boat-btns">
                        <button
                          type="button"
                          className="bm-btn primary"
                          disabled={g.gold < nextSpec.costGold}
                          onClick={() => handleUpgradeBoat(up.id, 'gold')}
                        >
                          🪙 Nâng ({fmt(nextSpec.costGold)})
                        </button>
                        <button
                          type="button"
                          className="bm-btn secondary"
                          disabled={(g.shells ?? 0) < nextSpec.costShells}
                          onClick={() => handleUpgradeBoat(up.id, 'shells')}
                        >
                          🐚 Nâng ({nextSpec.costShells} Sò)
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bm-max-tag">👑 ĐÃ ĐẠT CẤP TỐI ĐA!</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: LÒ RÈN 6 CẦN CÂU CỔ ĐẠI VĨNH VIỄN */}
      {tab === 'craft' && (
        <div className="bm-section">
          <div className="bm-craft-banner">
            <div>
              <b>⚒️ LÒ RÈN CỔ ĐẠI — CHẾ TẠO TRỰC TIẾP 6 TUYỆT PHẨM CẦN CÂU VĨNH VIỄN</b>
              <p>
                Thu thập <b>⚙️ Mảnh Trục Vớt</b> từ <b>⚓ Trục Vớt Tàu Đắm</b> / <b>🕸️ Lưới Kéo Thuyền</b> và <b>🐉 Vảy Thủy Quái</b> từ <b>🐋 Đấu Trường Thủy Quái</b> để đúc cần SR → UR → MYTHIC!
              </p>
            </div>
            <div className="bm-quick-launches">
              <button type="button" className="bm-btn secondary sm" onClick={() => { sfx.open(); bus.emit('panel', 'dredge'); }}>
                ⚓ Đi Trục Vớt (+⚙️)
              </button>
              <button type="button" className="bm-btn primary sm" onClick={() => { sfx.open(); bus.emit('panel', 'bosshunt'); }}>
                🐋 Săn Thủy Quái (+🐉)
              </button>
            </div>
          </div>

          <div className="bm-craft-grid">
            {CRAFTABLE_ROD_RECIPES.map((rec) => {
              const rod = ROD_BY_ID[rec.rodId];
              if (!rod) return null;
              const owned = g.fishingGear.rods.includes(rec.rodId);
              const mastery = masteryList.find((m) => m.mapId === rec.worldId);
              const curPct = mastery?.pct ?? 0;
              const okMastery = curPct >= rec.minMasteryPct;
              const okSalvage = (g.salvageParts ?? 0) >= rec.costSalvage;
              const okShells = (g.shells ?? 0) >= rec.costShells;
              const okRelics = (g.enchantRelics ?? 0) >= rec.costRelics;
              const okCosmic = !rec.costCosmicRelics || (g.cosmicRelics ?? 0) >= rec.costCosmicRelics;
              const okScales = !rec.costBossScales || (g.bossScales ?? 0) >= rec.costBossScales;
              const okGold = g.gold >= rec.costGold;
              const canCraft = !owned && okMastery && okSalvage && okShells && okRelics && okCosmic && okScales && okGold;
              const rarColor = RARITY_COLOR[rod.rarity] ?? '#38bdf8';

              return (
                <div
                  key={rec.rodId}
                  className={`bm-craft-card ${owned ? 'owned' : ''} ${canCraft ? 'ready' : ''}`}
                  style={{ borderColor: owned ? 'rgba(52, 211, 153, 0.55)' : `${rarColor}66` }}
                >
                  <div className="bm-craft-top">
                    <div className="bm-craft-visual" style={{ borderColor: `${rarColor}55` }}>
                      <RodVisual rodId={rod.id} rarity={rod.rarity} width={104} height={44} animated={false} />
                    </div>
                    <div className="bm-craft-title">
                      <div className="bm-craft-title-row">
                        <b>{rod.emoji} {rod.name}</b>
                        <span className="bm-craft-rar" style={{ color: rarColor, borderColor: `${rarColor}77` }}>
                          {rod.rarity}
                        </span>
                      </div>
                      <span className="bm-craft-stats">
                        Hiếm ×{rod.rare} · Cỡ +{Math.round(rod.size * 100)}% · Vùng +{Math.round(rod.zone * 100)}%
                      </span>
                    </div>
                  </div>

                  <p className="bm-craft-lore">{rec.lore}</p>

                  <div className="bm-craft-reqs">
                    <span className={okMastery ? 'ok' : 'no'}>
                      ⭐ {mapLabel(rec.worldId)}: {curPct}/{rec.minMasteryPct}%
                    </span>
                    <span className={okSalvage ? 'ok' : 'no'}>
                      ⚙️ Mảnh: {g.salvageParts ?? 0}/{rec.costSalvage}
                    </span>
                    <span className={okShells ? 'ok' : 'no'}>
                      🐚 Sò: {g.shells ?? 0}/{rec.costShells}
                    </span>
                    <span className={okRelics ? 'ok' : 'no'}>
                      🔮 Cổ vật: {g.enchantRelics ?? 0}/{rec.costRelics}
                    </span>
                    {rec.costBossScales ? (
                      <span className={okScales ? 'ok' : 'no'}>
                        🐉 Vảy: {g.bossScales ?? 0}/{rec.costBossScales}
                      </span>
                    ) : null}
                    {rec.costCosmicRelics ? (
                      <span className={okCosmic ? 'ok' : 'no'}>
                        🌌 Vũ trụ: {g.cosmicRelics ?? 0}/{rec.costCosmicRelics}
                      </span>
                    ) : null}
                    <span className={okGold ? 'ok' : 'no'}>
                      🪙 Vàng: {fmt(rec.costGold)}
                    </span>
                  </div>

                  {owned ? (
                    <div className="bm-max-tag">♾️ ĐÃ SỞ HỮU VĨNH VIỄN</div>
                  ) : (
                    <button
                      type="button"
                      className="bm-btn primary"
                      disabled={!canCraft}
                      onClick={() => handleCraftRod(rec.rodId)}
                    >
                      {canCraft ? `⚒️ Rèn Vĩnh Viễn ${rod.name}` : '🔒 Chưa Đủ Nguyên Liệu / Thông Thạo'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const BOTTLES_MASTERY_CSS = `
.bm-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
  color: #e2e8f0;
}
.bm-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.18), rgba(168, 85, 247, 0.14) 55%, rgba(15, 23, 42, 0.85));
  border: 1px solid rgba(56, 189, 248, 0.35);
}
.bm-eyebrow {
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.16em;
  color: #7dd3fc;
  margin-bottom: 3px;
}
.bm-hero-copy h2 {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 900;
  color: #fffbeb;
}
.bm-hero-copy p {
  margin: 0;
  font-size: 12.5px;
  color: #cbd5e1;
}
.bm-wallet {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(2, 8, 22, 0.65);
  border: 1px solid rgba(250, 204, 21, 0.28);
  font-size: 13px;
}
.bm-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.bm-tabs button {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 15px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.25);
  background: rgba(15, 23, 42, 0.72);
  color: #cbd5e1;
  font-weight: 800;
  font-size: 13px;
  cursor: pointer;
}
.bm-tabs button.active {
  background: linear-gradient(135deg, rgba(56, 189, 248, 0.24), rgba(250, 204, 21, 0.16));
  border-color: rgba(250, 204, 21, 0.72);
  color: #fef9c3;
}
.bm-badge {
  font-size: 10.5px;
  padding: 1px 7px;
  border-radius: 99px;
  font-weight: 900;
}
.bm-badge.gold { background: #facc15; color: #1c1002; }
.bm-badge.ok { background: #10b981; color: #022c22; }
.bm-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.bm-treasure-active {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(180, 83, 9, 0.32), rgba(113, 63, 18, 0.4));
  border: 1.5px solid rgba(250, 204, 21, 0.72);
}
.bm-tr-tag {
  font-size: 10.5px;
  font-weight: 900;
  color: #fde047;
  letter-spacing: 0.08em;
}
.bm-tr-left h3 {
  margin: 3px 0;
  font-size: 15.5px;
  color: #fffbeb;
}
.bm-tr-left p {
  margin: 0 0 4px;
  font-size: 12.5px;
  color: #fef3c7;
}
.bm-tr-loc {
  font-size: 12px;
  color: #7dd3fc;
}
.bm-treasure-empty {
  padding: 11px 14px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px dashed rgba(125, 211, 252, 0.35);
  font-size: 12.5px;
  color: #bae6fd;
}
.bm-bottles-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(210px, 100%), 1fr));
  gap: 10px;
}
.bm-bottle-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-align: left;
  gap: 5px;
  padding: 12px;
  border-radius: 14px;
  background: linear-gradient(160deg, rgba(15, 28, 52, 0.92), rgba(8, 15, 30, 0.96));
  border: 1px solid rgba(56, 189, 248, 0.32);
  color: #f8fafc;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.16s ease;
}
.bm-bottle-card:hover {
  transform: translateY(-2px);
  border-color: rgba(250, 204, 21, 0.7);
}
.bm-bottle-card.locked {
  opacity: 0.56;
  border-style: dashed;
}
.bm-bottle-card.pinned {
  border-color: #facc15;
  box-shadow: 0 0 16px rgba(250, 204, 21, 0.28);
}
.bm-btl-top {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 11px;
  color: #7dd3fc;
}
.bm-btl-ico { font-size: 20px; }
.bm-bottle-card b { font-size: 13px; color: #fffbeb; }
.bm-btl-author { font-size: 11px; color: #94a3b8; }
.bm-btl-pin {
  font-size: 10px;
  font-weight: 900;
  color: #1c1002;
  background: #fde047;
  padding: 1px 7px;
  border-radius: 99px;
}
.bm-letter-modal {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(2, 6, 18, 0.78);
  backdrop-filter: blur(8px);
  display: grid;
  place-items: center;
  padding: 16px;
}
.bm-letter-sheet {
  width: min(560px, 95vw);
  max-height: calc(100dvh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  overflow-y: auto;
  touch-action: pan-y;
  -webkit-overflow-scrolling: touch;
  overscroll-behavior: contain;
  padding: 20px;
  border-radius: 20px;
  background: linear-gradient(170deg, rgba(22, 34, 58, 0.98), rgba(10, 17, 34, 0.99));
  border: 1.5px solid rgba(250, 204, 21, 0.55);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.75);
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.bm-letter-head {
  display: flex;
  align-items: center;
  gap: 12px;
}
.bm-letter-avatar {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  font-size: 28px;
  background: rgba(250, 204, 21, 0.14);
  border: 1px solid rgba(250, 204, 21, 0.45);
}
.bm-letter-head small { color: #7dd3fc; font-weight: 800; font-size: 11px; }
.bm-letter-head h3 { margin: 2px 0; font-size: 17px; color: #fef9c3; }
.bm-letter-head span { font-size: 12px; color: #94a3b8; }
.bm-close {
  margin-left: auto;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid rgba(250, 204, 21, 0.4);
  background: rgba(15, 23, 42, 0.8);
  color: #fef3c7;
  cursor: pointer;
}
.bm-letter-body {
  margin: 0;
  padding: 14px 16px;
  border-radius: 14px;
  background: rgba(254, 249, 195, 0.06);
  border-left: 3px solid #facc15;
  font-size: 14px;
  line-height: 1.6;
  color: #fef9c3;
  font-style: italic;
}
.bm-letter-hint {
  padding: 11px 13px;
  border-radius: 12px;
  background: rgba(14, 165, 233, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.35);
  font-size: 12.5px;
  color: #e0f2fe;
}
.bm-letter-rewards {
  margin-top: 6px;
  font-size: 12px;
  color: #fde68a;
}
.bm-letter-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.bm-mastery-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
  gap: 12px;
}
.bm-mastery-card,
.bm-boat-card,
.bm-chum-card {
  padding: 14px;
  border-radius: 16px;
  background: linear-gradient(165deg, rgba(15, 26, 48, 0.92), rgba(7, 14, 28, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.24);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.bm-ms-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
}
.bm-ms-head h3 { margin: 0; font-size: 15px; color: #fffbeb; }
.bm-ms-sub { font-size: 12px; color: #7dd3fc; }
.bm-ms-bar {
  height: 8px;
  border-radius: 99px;
  background: rgba(2, 8, 22, 0.85);
  overflow: hidden;
}
.bm-ms-bar > div {
  height: 100%;
  border-radius: 99px;
  background: linear-gradient(90deg, #38bdf8, #34d399, #facc15);
}
.bm-ms-perks {
  font-size: 11.5px;
  color: #6ee7b7;
}
.bm-ms-tiers {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.bm-tier-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 11px;
  background: rgba(2, 10, 24, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.bm-tier-row.unlocked {
  border-color: rgba(250, 204, 21, 0.55);
  background: rgba(250, 204, 21, 0.08);
}
.bm-tier-row.claimed {
  border-color: rgba(52, 211, 153, 0.4);
  opacity: 0.85;
}
.bm-tier-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  font-size: 11.5px;
}
.bm-tier-info b { color: #fef9c3; font-size: 12px; }
.bm-tier-info span { color: #cbd5e1; }
.bm-claimed { font-size: 11px; font-weight: 900; color: #6ee7b7; white-space: nowrap; }
.bm-locked-pct { font-size: 11px; font-weight: 800; color: #64748b; white-space: nowrap; }
.bm-chum-card {
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  border-color: rgba(52, 211, 153, 0.5);
  background: linear-gradient(135deg, rgba(6, 78, 59, 0.32), rgba(15, 23, 42, 0.92));
}
.bm-chum-info {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1 1 220px;
  min-width: 0;
}
.bm-chum-ico,
.bm-boat-ico {
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  font-size: 26px;
  background: rgba(2, 10, 24, 0.72);
  border: 1px solid rgba(52, 211, 153, 0.45);
  flex-shrink: 0;
}
.bm-chum-info h3 { margin: 0 0 3px; font-size: 15px; color: #ecfdf5; }
.bm-chum-info p { margin: 0; font-size: 12px; color: #cbd5e1; }
.bm-chum-qty {
  font-size: 11.5px;
  color: #fde047;
  background: rgba(0, 0, 0, 0.45);
  padding: 2px 8px;
  border-radius: 99px;
  margin-left: 6px;
}
.bm-chum-btns,
.bm-boat-btns {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.bm-boat-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr));
  gap: 12px;
}
.bm-boat-card.maxed {
  border-color: rgba(250, 204, 21, 0.6);
}
.bm-boat-head {
  display: flex;
  align-items: center;
  gap: 10px;
}
.bm-boat-head h3 { margin: 0; font-size: 15px; color: #fffbeb; }
.bm-boat-lv { font-size: 12px; font-weight: 800; color: #6ee7b7; }
.bm-boat-desc { margin: 0; font-size: 12px; color: #94a3b8; line-height: 1.45; }
.bm-boat-dots {
  display: flex;
  gap: 6px;
}
.bm-boat-dots span {
  flex: 1;
  text-align: center;
  padding: 4px;
  border-radius: 8px;
  font-size: 11px;
  font-weight: 900;
  background: rgba(2, 10, 24, 0.75);
  border: 1px solid rgba(148, 163, 184, 0.2);
  color: #64748b;
}
.bm-boat-dots span.on {
  background: rgba(16, 185, 129, 0.22);
  border-color: #34d399;
  color: #a7f3d0;
}
.bm-boat-next {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: auto;
}
.bm-next-label {
  font-size: 12px;
  color: #e2e8f0;
}
.bm-max-tag {
  margin-top: auto;
  text-align: center;
  padding: 8px;
  border-radius: 10px;
  background: rgba(250, 204, 21, 0.14);
  border: 1px solid rgba(250, 204, 21, 0.45);
  color: #fde047;
  font-weight: 900;
  font-size: 12px;
}
.bm-btn {
  padding: 8px 13px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
  border: 1px solid transparent;
  transition: transform 0.12s ease, filter 0.15s ease;
}
.bm-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.08); }
.bm-btn:disabled { opacity: 0.58; cursor: not-allowed; }
.bm-btn.primary {
  background: linear-gradient(135deg, #fbbf24, #eab308) !important;
  color: #1c1002 !important;
  text-shadow: none !important;
  border-color: #fef08a !important;
}
.bm-btn.secondary { background: rgba(14, 165, 233, 0.24) !important; color: #e0f2fe !important; border-color: rgba(56, 189, 248, 0.52) !important; }
.bm-btn.mini { padding: 5px 10px; font-size: 11px; background: rgba(14, 165, 233, 0.22); color: #e0f2fe; border-color: rgba(56, 189, 248, 0.45); }
.bm-btn.sm { padding: 5px 10px; font-size: 11px; white-space: nowrap; }
.bm-hero-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
}
.bm-quick-launches {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
}
.bm-craft-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 14px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.16), rgba(139, 92, 246, 0.14));
  border: 1px solid rgba(250, 204, 21, 0.36);
}
.bm-craft-banner b { font-size: 13px; color: #fef08a; }
.bm-craft-banner p { margin: 4px 0 0; font-size: 12px; color: #cbd5e1; }
.bm-craft-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr));
  gap: 12px;
}
.bm-craft-card {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 13px;
  border-radius: 15px;
  background: rgba(8, 15, 32, 0.86);
  border: 1px solid rgba(148, 163, 184, 0.28);
}
.bm-craft-card.ready {
  box-shadow: 0 0 22px rgba(250, 204, 21, 0.22);
}
.bm-craft-card.owned {
  background: linear-gradient(160deg, rgba(6, 40, 32, 0.72), rgba(8, 15, 32, 0.86));
}
.bm-craft-top {
  display: flex;
  align-items: center;
  gap: 10px;
}
.bm-craft-visual {
  padding: 5px 8px;
  border-radius: 11px;
  background: rgba(2, 8, 22, 0.82);
  border: 1px solid rgba(148, 163, 184, 0.25);
  flex-shrink: 0;
}
.bm-craft-title {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.bm-craft-title-row {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.bm-craft-title-row b { font-size: 13.5px; color: #fffbeb; }
.bm-craft-rar {
  font-size: 10px;
  font-weight: 900;
  padding: 1px 6px;
  border-radius: 99px;
  border: 1px solid;
  background: rgba(2, 6, 20, 0.7);
}
.bm-craft-stats { font-size: 11.5px; font-weight: 700; color: #7dd3fc; }
.bm-craft-lore { margin: 0; font-size: 12px; color: #94a3b8; line-height: 1.4; }
.bm-craft-reqs {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.bm-craft-reqs span {
  font-size: 11px;
  font-weight: 800;
  padding: 3px 7px;
  border-radius: 7px;
  border: 1px solid;
}
.bm-craft-reqs span.ok {
  color: #a7f3d0;
  background: rgba(16, 185, 129, 0.16);
  border-color: rgba(52, 211, 153, 0.42);
}
.bm-craft-reqs span.no {
  color: #fecaca;
  background: rgba(239, 68, 68, 0.14);
  border-color: rgba(248, 113, 113, 0.35);
}
@media (max-width: 680px) {
  .bm-hero { padding: 11px 12px; gap: 10px; }
  .bm-hero-copy h2 { font-size: 15.5px; }
  .bm-hero-right { align-items: flex-start; width: 100%; }
  .bm-tabs {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
    padding-bottom: 2px;
  }
  .bm-tabs::-webkit-scrollbar { display: none; }
  .bm-tabs button { flex: 0 0 auto; white-space: nowrap; min-height: 38px; font-size: 12px; padding: 8px 12px; }
  .bm-tier-row,
  .bm-craft-top,
  .bm-letter-head { flex-wrap: wrap; }
  .bm-letter-sheet { padding: 14px; border-radius: 16px; }
  .bm-close { width: 36px; height: 36px; }
  .bm-btn { min-height: 38px; }
}
@media (max-height: 500px) {
  .bm-hero { padding: 8px 12px; }
  .bm-hero-copy p { display: none; }
  .bm-tabs { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  .bm-tabs::-webkit-scrollbar { display: none; }
  .bm-tabs button { flex: 0 0 auto; white-space: nowrap; }
}
`;
