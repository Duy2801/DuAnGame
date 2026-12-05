import { useMemo, useState } from 'react';
import { CHIBI_MODEL_BY_ID } from '../art/chibiSprites';
import { FishVisual } from '../art/fishArt';
import { BobberVisual, ReelVisual, RodVisual } from '../art/fishingVisuals';
import { heroLook } from '../art/heroLook';
import { FISH_MUTATIONS } from '../game/config/events';
import { ALL_FISH_SPECIES, FISH_BY_ID } from '../game/config/fishingZones';
import { fishKg } from '../game/config/life';
import {
  COSMETICS,
  COSMETIC_BY_ID,
  ROD_BY_ID,
  fitsGender,
  type CosmeticKind,
  type RodRarity,
} from '../game/config/shops';
import { BOBBER_BY_ID, REEL_BY_ID } from '../game/config/tackle';
import {
  PRESTIGE_TITLES,
  SUPER_FISH_TITLES,
  TIER_COLOR,
  TIER_NAME,
  TIER_ORDER,
  TITLES,
  type TitleDef,
} from '../game/config/titles';
import { getAnglerCareerRank } from '../game/logic/fishingFeatures';
import { MAX_PINNED_MOMENTS, getPinnedMoments } from '../game/logic/moments';
import { resolveProfileChibiId, xpToNext } from '../game/logic/player';
import { cosmeticBonus } from '../game/logic/shop';
import { setTitle } from '../game/logic/titles';
import { fmt } from '../game/utils';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';
import { Bar } from './common';
import { HeroDoll, type DollView } from './HeroDoll';

type TitleTab = 'all' | 'top' | 'super' | 'prestige';

const SUPER_IDS = new Set(SUPER_FISH_TITLES.map((s) => s.id));
const PRESTIGE_IDS = new Set(PRESTIGE_TITLES.map((t) => t.id));
const FULL_RARITY_ORDER: readonly RodRarity[] = ['N', 'R', 'SR', 'SSR', 'UR', 'MYTHIC'];
const ALL_COS_SLOTS: readonly CosmeticKind[] = [
  'hat',
  'top',
  'bottom',
  'shoes',
  'back',
  'face',
  'neck',
  'ear',
  'wings',
  'pet',
];

const PROFILE_DIRS: readonly { dir: DollView; label: string }[] = [
  { dir: 'down', label: 'Trước' },
  { dir: 'side', label: 'Phải' },
  { dir: 'up', label: 'Sau' },
  { dir: 'left', label: 'Trái' },
];

function isFishingTitle(t: TitleDef, ownedSet: Set<string>): boolean {
  if (ownedSet.has(t.id)) return true;
  if (t.legacy) return false;
  if (SUPER_IDS.has(t.id) || PRESTIGE_IDS.has(t.id)) return true;
  if (t.board === 'fish') return true;
  if (
    t.id.startsWith('fish_') ||
    t.id.startsWith('size_') ||
    t.id.startsWith('big_') ||
    t.id.startsWith('giant_') ||
    t.id.startsWith('ach_fish')
  ) {
    return true;
  }
  return false;
}

export function CharacterView() {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const [filterTab, setFilterTab] = useState<TitleTab>('all');
  const [stageDir, setStageDir] = useState<DollView>('down');

  const p = g.player;
  const xpNeed = Math.max(1, xpToNext(p.level));
  const ownedSet = useMemo(() => new Set(g.titles.owned), [g.titles.owned]);
  const cosBonus = useMemo(() => cosmeticBonus(g), [g]);

  const permanentChibiId = resolveProfileChibiId(g.profile);
  const charModel = CHIBI_MODEL_BY_ID[permanentChibiId];
  const currentLook = useMemo(() => heroLook(g), [g]);

  const stageRarityAura = useMemo<string | null>(() => {
    let bestRank = -1;
    let best: RodRarity | null = null;
    for (const slot of ALL_COS_SLOTS) {
      const id = g.cosmetics[slot];
      const def = id ? COSMETIC_BY_ID[id] : null;
      if (!def) continue;
      const rk = FULL_RARITY_ORDER.indexOf(def.rarity);
      if (rk > bestRank) {
        bestRank = rk;
        best = def.rarity;
      }
    }
    return best && bestRank >= 2 ? best : null;
  }, [g.cosmetics]);

  const availableTitles = useMemo(
    () => TITLES.filter((t) => isFishingTitle(t, ownedSet)),
    [ownedSet],
  );
  const activeTitle = availableTitles.find((t) => t.id === g.titles.active);

  const filteredTitles = useMemo(
    () =>
      availableTitles.filter((t) => {
        if (filterTab === 'top') return t.board === 'fish' || t.id.startsWith('rank_');
        if (filterTab === 'super') return SUPER_IDS.has(t.id);
        if (filterTab === 'prestige') return PRESTIGE_IDS.has(t.id) || (!t.board && !SUPER_IDS.has(t.id));
        return true;
      }),
    [availableTitles, filterTab],
  );

  const sortedTitles = useMemo(
    () =>
      [...filteredTitles].sort((a, b) => {
        const aAct = g.titles.active === a.id ? 1 : 0;
        const bAct = g.titles.active === b.id ? 1 : 0;
        if (aAct !== bAct) return bAct - aAct;
        const aOwn = ownedSet.has(a.id) ? 1 : 0;
        const bOwn = ownedSet.has(b.id) ? 1 : 0;
        if (aOwn !== bOwn) return bOwn - aOwn;
        return TIER_ORDER.indexOf(b.tier) - TIER_ORDER.indexOf(a.tier);
      }),
    [filteredTitles, g.titles.active, ownedSet],
  );

  const discoveredSpecies = Object.keys(g.fishing.best).length;
  const totalSpecies = Math.max(1, ALL_FISH_SPECIES.length);
  const atlasPct = Math.round((discoveredSpecies / totalSpecies) * 100);
  const biggest = g.fishing.biggest;
  const biggestDef = biggest ? FISH_BY_ID[biggest.id] : undefined;
  const biggestKg = biggest ? fishKg(biggest.cm) : 0;
  const bestCombo = Math.max(g.fishingCombo?.best ?? 0, g.fishingCombo?.streak ?? 0);

  const activeRodId = g.fishingGear.rod || 'rod_bamboo';
  const activeReelId = g.fishingGear.reel || 'reel_wood';
  const activeBobberId = g.fishingGear.bobber || 'bobber_classic';
  const activeRod = ROD_BY_ID[activeRodId];
  const activeReel = REEL_BY_ID[activeReelId];
  const activeBobber = BOBBER_BY_ID[activeBobberId];

  const compatibleCos = useMemo(
    () => COSMETICS.filter((c) => fitsGender(c.id, g.profile.gender)),
    [g.profile.gender],
  );
  const ownedCosSet = useMemo(() => new Set(g.cosmetics.owned), [g.cosmetics.owned]);
  const ownedCosCount = compatibleCos.filter((c) => ownedCosSet.has(c.id)).length;

  const pinnedMoments = useMemo(() => getPinnedMoments(g), [g]);
  const totalMoments = g.memories?.length ?? 0;
  const career = useMemo(() => getAnglerCareerRank(g), [g]);
  // Top 6 chiến lợi phẩm hoành tráng nhất để treo lên Tường Chiến Tích gỗ gụ!
  const trophyWallFish = useMemo(() => {
    const rarScore: Record<string, number> = { common: 1, rare: 2, epic: 3, legendary: 5, mythic: 8 };
    const bag = [...(g.fishing?.fishBag ?? [])];
    return bag
      .sort((a, b) => {
        const sa = (rarScore[a.rarity] ?? 1) * 100 + (a.mutation ? 220 : 0) + (a.crown === 'king' ? 160 : 0) + a.cm;
        const sb = (rarScore[b.rarity] ?? 1) * 100 + (b.mutation ? 220 : 0) + (b.crown === 'king' ? 160 : 0) + b.cm;
        return sb - sa;
      })
      .slice(0, 6);
  }, [g.fishing?.fishBag]);

  return (
    <div className="cp-layout">
      <style>{CHAR_PROFILE_CSS}</style>

      {/* ==================== LEFT COLUMN: LOCKED PAPER-DOLL & IDENTITY ==================== */}
      <aside className="cp-left-card">
        <div className="cp-stage-wrap">
          <HeroDoll
            look={currentLook}
            chibiId={permanentChibiId}
            held={activeRodId}
            wings={g.cosmetics.wings}
            pet={g.cosmetics.pet}
            scale={4.1}
            dir={stageDir}
            onDirChange={setStageDir}
            rarityAura={stageRarityAura}
            showControls={false}
          />
        </div>

        <div className="cp-dir-strip" role="group" aria-label="Xoay hướng nhân vật">
          {PROFILE_DIRS.map(({ dir, label }) => (
            <button
              key={dir}
              type="button"
              className={stageDir === dir ? 'on' : ''}
              onClick={() => {
                sfx.click();
                setStageDir(dir);
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="cp-id-block">
          <div className="cp-name-row">
            <h2>{g.profile.name || 'Cần Thủ Thanh Bình'}</h2>
            <span className="cp-lv-badge">Lv.{p.level}</span>
          </div>

          {charModel && (
            <span className="cp-identity-pill" title="Nhân vật cố định gắn với tài khoản">
              🔒 {charModel.name}
            </span>
          )}

          <div className="cp-title-ribbon">
            {activeTitle ? (
              <span
                className="cp-active-title"
                style={{
                  color: TIER_COLOR[activeTitle.tier],
                  borderColor: TIER_COLOR[activeTitle.tier],
                }}
              >
                {activeTitle.tier === 'mythic' ? `👑 ${activeTitle.name} 👑` : `« ${activeTitle.name} »`}
              </span>
            ) : (
              <span className="cp-no-title">🏷️ Chưa gắn danh hiệu</span>
            )}
          </div>
        </div>

        <div className="cp-xp-block">
          <div className="cp-xp-head">
            <span>Kinh nghiệm</span>
            <b>
              {fmt(p.xp)} / {fmt(xpNeed)} XP
            </b>
          </div>
          <Bar value={Math.min(1, p.xp / xpNeed)} tone="blue" />
        </div>

        <div className="cp-wallet-strip">
          <span className="cp-w gold" title="Vàng">
            🪙 {fmt(g.gold)}
          </span>
          <span className="cp-w gem" title="Kim cương">
            💎 {fmt(g.gems)}
          </span>
          <span className="cp-w shell" title="Sò biển">
            🐚 {fmt(g.shells ?? 0)}
          </span>
        </div>
      </aside>

      {/* ==================== RIGHT COLUMN: ESSENTIAL FISHING PROFILE ONLY ==================== */}
      <section className="cp-right-col">
        {/* 1. 4 Clean Fishing KPI Cards (One big tabular number + 2-word label) */}
        <div className="cp-kpi-grid">
          <div className="cp-kpi">
            <span className="cp-kpi-ico">🐟</span>
            <b className="cp-num">{fmt(g.stats.fish)}</b>
            <small>Cá đã câu</small>
          </div>
          <div className="cp-kpi">
            <span className="cp-kpi-ico">📖</span>
            <b className="cp-num">
              {discoveredSpecies}/{ALL_FISH_SPECIES.length}
            </b>
            <small>Bách khoa · {atlasPct}%</small>
          </div>
          <div className="cp-kpi">
            <span className="cp-kpi-ico">📏</span>
            <b className="cp-num">{biggest ? `${biggest.cm}cm` : '—'}</b>
            <small>{biggest ? `${biggestKg}kg · ${biggestDef?.name ?? 'Kỷ lục'}` : 'Kỷ lục lớn nhất'}</small>
          </div>
          <div className="cp-kpi hot">
            <span className="cp-kpi-ico">🔥</span>
            <b className="cp-num">×{bestCombo}</b>
            <small>Chuỗi cao nhất</small>
          </div>
        </div>

        {/* 1b. 🎖️ HẠNG NGHIỆP NGƯ THỦ */}
        <div
          className="cp-subcard cp-career-card"
          style={{ borderColor: `${career.current.color}66` }}
          title={`${career.current.name} (Bậc ${career.current.tier}/8) — ${career.current.desc}`}
        >
          <div className="cp-sub-head">
            <h4>
              {career.current.emoji}{' '}
              <span style={{ color: career.current.color }}>{career.current.name}</span>{' '}
              <em className="cp-title-cnt">Bậc {career.current.tier}/8</em>
            </h4>
            <span className="cp-career-score">⭐ {fmt(career.score)}</span>
          </div>
          <div className="cp-career-bar-row">
            <Bar value={career.progressPct / 100} tone="gold" />
            <small>
              {career.next
                ? `Còn ${fmt(Math.max(0, career.next.minScore - career.score))} → ${career.next.emoji} ${career.next.name}`
                : '👑 Đã đạt đỉnh cao'}
            </small>
          </div>
          <div className="cp-career-perks">
            <span title="May mắn cá hiếm">🍀 <b>+{Math.round(career.current.luckBonus * 100)}%</b></span>
            <span title="Thưởng Vàng bán cá">🪙 <b>+{Math.round(career.current.goldBonus * 100)}%</b></span>
            <span title="Số Vương Miện Vàng">👑 <b>{career.crownsTotal}</b></span>
            <span title="Chai Thư đã nhặt">🍾 <b>{(g.discoveredBottles ?? []).length}/18</b></span>
            <span title="Bản Đồ Kho Báu đã tìm">🗺️ <b>{g.treasureMapsFound ?? 0}</b></span>
          </div>
        </div>

        {/* 1c. 🖼️ TƯỜNG CHIẾN TÍCH */}
        <div className="cp-subcard cp-trophy-wall">
          <div className="cp-sub-head">
            <h4>🖼️ Tường Chiến Tích ({trophyWallFish.length}/6)</h4>
            <button
              type="button"
              className="cp-link-btn"
              onClick={() => {
                sfx.open();
                bus.emit('panel', 'fishbag');
              }}
            >
              Kho Cá →
            </button>
          </div>
          {trophyWallFish.length === 0 ? (
            <div className="cp-wall-empty">🎣 Chưa có chiến lợi phẩm — ra hồ câu ngay!</div>
          ) : (
            <div className="cp-wall-grid">
              {trophyWallFish.map((f) => {
                const mut = f.mutation ? FISH_MUTATIONS[f.mutation] : null;
                return (
                  <div key={f.uuid} className="cp-plaque" title={`${f.name} · ${f.cm}cm · ${f.kg}kg · ${f.zoneName}`}>
                    <div className="cp-plaque-art">
                      <FishVisual fish={f} width={76} height={44} />
                      {f.crown === 'king' && <span className="cp-plaque-crown" title="Vương Miện Vàng (Top 8% lớn nhất)">👑</span>}
                      {mut && <span className="cp-plaque-mut" style={{ background: mut.color }}>{mut.emoji}</span>}
                    </div>
                    <b className="cp-plaque-name">{f.name}</b>
                    <small className="cp-plaque-meta">
                      {f.cm}cm · {f.kg}kg
                    </small>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 2. Current Fishing Loadout + Active Fashion Buffs */}
        <div className="cp-gear-row">
          <div className="cp-subcard">
            <div className="cp-sub-head">
              <h4>🎣 Đồ Câu</h4>
              <button
                type="button"
                className="cp-link-btn"
                onClick={() => {
                  sfx.open();
                  bus.emit('panel', 'fishing');
                }}
              >
                Tiệm →
              </button>
            </div>
            <div className="cp-loadout-items">
              <div className="cp-gear-item" title={activeRod?.name ?? 'Cần câu'}>
                <RodVisual rodId={activeRodId} width={44} height={30} />
                <span>{activeRod?.name ?? 'Cần Tre'}</span>
              </div>
              <div className="cp-gear-item" title={activeReel?.name ?? 'Máy câu'}>
                <ReelVisual reelId={activeReelId} size={30} />
                <span>{activeReel?.name ?? 'Guồng Gỗ'}</span>
              </div>
              <div className="cp-gear-item" title={activeBobber?.name ?? 'Phao câu'}>
                <BobberVisual bobberId={activeBobberId} size={28} />
                <span>{activeBobber?.name ?? 'Phao Tròn'}</span>
              </div>
            </div>
          </div>

          <div className="cp-subcard">
            <div className="cp-sub-head">
              <h4>👗 Thời Trang</h4>
              <button
                type="button"
                className="cp-link-btn gold"
                onClick={() => {
                  sfx.open();
                  bus.emit('panel', 'wardrobe');
                }}
              >
                Tủ đồ →
              </button>
            </div>
            <div className="cp-buff-chips">
              <span className="cp-buff-chip" title="Tốc độ di chuyển">👟 +{Math.round(cosBonus.speed * 100)}%</span>
              <span className="cp-buff-chip gold" title="Thưởng Vàng">🪙 +{Math.round(cosBonus.gold * 1000) / 10}%</span>
              <span className="cp-buff-chip cyan" title="Thưởng XP">✨ +{Math.round(cosBonus.xp * 100)}%</span>
              <span className="cp-buff-chip muted" title="Trang phục sở hữu">
                👗 {ownedCosCount}/{compatibleCos.length}
              </span>
            </div>
          </div>
        </div>

        {/* 3. 🏆 Pinned Trophy Moments */}
        <div className="cp-subcard">
          <div className="cp-sub-head">
            <h4>🏆 Khoảnh Khắc ({pinnedMoments.length}/{MAX_PINNED_MOMENTS})</h4>
            <button
              type="button"
              className="cp-link-btn gold"
              onClick={() => {
                sfx.open();
                bus.emit('panel', 'moments');
              }}
            >
              Album ({totalMoments}) →
            </button>
          </div>
          <div className="cp-pinned-grid">
            {[0, 1, 2].map((slotIdx) => {
              const m = pinnedMoments[slotIdx];
              if (!m) {
                return (
                  <button
                    key={slotIdx}
                    type="button"
                    className="cp-pin-slot empty"
                    onClick={() => {
                      sfx.open();
                      bus.emit('panel', 'moments');
                    }}
                  >
                    <span>📸</span>
                    <small>Ghim từ Album</small>
                  </button>
                );
              }
              const fishDef = m.fishId ? FISH_BY_ID[m.fishId] : null;
              const mut = m.mutation ? FISH_MUTATIONS[m.mutation] : null;
              return (
                <button
                  key={m.id}
                  type="button"
                  className="cp-pin-slot filled"
                  style={mut ? { ['--pin-c' as string]: mut.color } : undefined}
                  onClick={() => {
                    sfx.open();
                    bus.emit('panel', 'moments');
                  }}
                  title={`${m.title} — Bấm để xem trong Phòng Lưu Niệm`}
                >
                  <div className="cp-pin-art">
                    {fishDef ? (
                      <FishVisual fish={fishDef} width={64} height={38} />
                    ) : (
                      <span className="cp-pin-emoji">{m.fishEmoji || '🏆'}</span>
                    )}
                    {mut && (
                      <i className="cp-pin-mut" style={{ background: mut.color }}>
                        {mut.emoji}
                      </i>
                    )}
                  </div>
                  <b className="cp-pin-title">{m.title}</b>
                  <small className="cp-pin-sub">
                    {m.cm ? `${m.cm.toFixed(1)}cm · ` : ''}
                    {m.zoneName}
                  </small>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4. Compact Quick Title Selector */}
        <div className="cp-subcard cp-titles-card">
          <div className="cp-sub-head">
            <h4>
              🏷️ Danh Hiệu{' '}
              <em className="cp-title-cnt">
                {availableTitles.filter((t) => ownedSet.has(t.id)).length}/{availableTitles.length}
              </em>
            </h4>
            <div className="cp-title-tools">
              {(
                [
                  ['all', 'Tất cả'],
                  ['top', '👑 Top'],
                  ['super', '🐲 Thần Ngư'],
                  ['prestige', '✨ Đặc biệt'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`cp-tf-btn ${filterTab === id ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setFilterTab(id);
                  }}
                >
                  {label}
                </button>
              ))}
              {g.titles.active && (
                <button
                  type="button"
                  className="cp-tf-btn clear"
                  onClick={() => {
                    sfx.click();
                    act((state) => setTitle(state, null));
                  }}
                >
                  ✕ Tháo
                </button>
              )}
            </div>
          </div>

          <div className="cp-title-grid">
            {sortedTitles.map((t) => {
              const has = ownedSet.has(t.id);
              const isActive = g.titles.active === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`cp-title-chip ${has ? 'unlocked' : 'locked'} ${isActive ? 'on' : ''}`}
                  style={{ ['--tc' as string]: TIER_COLOR[t.tier] }}
                  title={`${t.name} (${TIER_NAME[t.tier]}) — ${t.desc}`}
                  onClick={() => {
                    if (!has) {
                      useGame.getState().toast(`🔒 ${t.name}: ${t.desc}`);
                      return;
                    }
                    sfx.click();
                    act((state) => setTitle(state, isActive ? null : t.id));
                  }}
                >
                  <div className="cp-title-top">
                    <span className="cp-title-name">
                      {has ? (t.tier === 'mythic' ? `👑 ${t.name}` : `« ${t.name} »`) : `🔒 ${t.name}`}
                    </span>
                    {isActive && <span className="cp-on-badge">✓</span>}
                  </div>
                  <span className="cp-title-meta">
                    {TIER_NAME[t.tier]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}

const CHAR_PROFILE_CSS = `
.cp-career-card {
  background: linear-gradient(150deg, rgba(24, 34, 62, 0.92), rgba(10, 17, 34, 0.96)) !important;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.cp-career-score {
  font-size: 11.5px;
  font-weight: 900;
  color: #fde047;
}
.cp-career-desc {
  margin: 0;
  font-size: 12px;
  color: #cbd5e1;
}
.cp-career-bar-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cp-career-bar-row small {
  font-size: 11px;
  color: #94a3b8;
}
.cp-career-perks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.cp-career-perks span {
  font-size: 11px;
  color: #e2e8f0;
  background: rgba(2, 10, 24, 0.62);
  border: 1px solid rgba(148, 163, 184, 0.22);
  padding: 2px 8px;
  border-radius: 99px;
}
.cp-trophy-wall {
  background: linear-gradient(165deg, rgba(58, 33, 18, 0.42), rgba(20, 14, 18, 0.92)) !important;
  border-color: rgba(217, 119, 6, 0.45) !important;
}
.cp-wall-empty {
  font-size: 12px;
  color: #cbd5e1;
  padding: 10px;
  text-align: center;
  border-radius: 10px;
  border: 1px dashed rgba(250, 204, 21, 0.3);
}
.cp-wall-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 8px;
}
.cp-plaque {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 3px;
  padding: 8px 8px 9px;
  border-radius: 12px;
  background: linear-gradient(180deg, rgba(69, 39, 20, 0.72), rgba(36, 19, 10, 0.92));
  border: 1.5px solid rgba(245, 158, 11, 0.48);
  box-shadow: inset 0 1px 0 rgba(254, 240, 138, 0.28), 0 6px 14px rgba(0, 0, 0, 0.4);
}
.cp-plaque-art {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 46px;
}
.cp-plaque-crown {
  position: absolute;
  top: -4px;
  left: -6px;
  font-size: 13px;
  filter: drop-shadow(0 0 6px rgba(250, 204, 21, 0.9));
}
.cp-plaque-mut {
  position: absolute;
  top: -3px;
  right: -6px;
  font-size: 10px;
  padding: 1px 4px;
  border-radius: 99px;
  color: #020617;
}
.cp-plaque-name {
  font-size: 11.5px;
  color: #fef3c7;
  line-height: 1.25;
}
.cp-plaque-meta {
  font-size: 10px;
  color: #fcd34d;
  opacity: 0.85;
}

.cp-layout {
  display: grid;
  grid-template-columns: 288px minmax(0, 1fr);
  gap: 14px;
  color: #f8fafc;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}
.cp-num { font-variant-numeric: tabular-nums; }

/* ---- Left Locked Paper-Doll Identity Column ---- */
.cp-left-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 14px 13px;
  border-radius: 18px;
  background:
    radial-gradient(ellipse at 50% 18%, rgba(56, 189, 248, 0.18), transparent 62%),
    linear-gradient(175deg, rgba(15, 23, 42, 0.86) 0%, rgba(7, 14, 28, 0.96) 100%);
  border: 1px solid rgba(251, 191, 36, 0.34);
  box-shadow: inset 0 1px 0 rgba(254, 240, 138, 0.16), 0 12px 32px rgba(2, 6, 23, 0.42);
}
.cp-stage-wrap {
  width: 100%;
  min-height: 214px;
  border-radius: 15px;
  padding: 12px 6px 8px;
  background: radial-gradient(circle at 50% 62%, rgba(56, 189, 248, 0.24), rgba(5, 12, 24, 0.88));
  border: 1px solid rgba(125, 211, 252, 0.24);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  overflow: hidden;
  box-sizing: border-box;
}
.cp-dir-strip {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 3px;
  padding: 3px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.cp-dir-strip button {
  border: none;
  border-radius: 7px;
  padding: 4.5px 2px;
  background: transparent;
  color: #94a3b8;
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.cp-dir-strip button.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
}
.cp-id-block {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  text-align: center;
}
.cp-name-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  flex-wrap: wrap;
}
.cp-name-row h2 {
  margin: 0;
  font-size: 18px;
  font-weight: 900;
  color: #fef3c7;
}
.cp-lv-badge {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #3a2003;
  font-size: 11px;
  font-weight: 900;
  padding: 2px 8px;
  border-radius: 999px;
}
.cp-identity-pill {
  font-size: 11px;
  font-weight: 800;
  color: #bae6fd;
  background: rgba(14, 165, 233, 0.15);
  border: 1px solid rgba(56, 189, 248, 0.36);
  padding: 3px 10px;
  border-radius: 999px;
}
.cp-title-ribbon { min-height: 22px; display: flex; align-items: center; }
.cp-active-title {
  font-size: 11.5px;
  font-weight: 800;
  padding: 2.5px 9px;
  border-radius: 8px;
  background: rgba(2, 6, 23, 0.56);
  border: 1.5px solid currentColor;
}
.cp-no-title { font-size: 11px; color: #64748b; font-style: italic; }

.cp-xp-block {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cp-xp-head {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  font-weight: 700;
  color: #94a3b8;
}
.cp-xp-head b { color: #fef08a; font-variant-numeric: tabular-nums; }

.cp-wallet-strip {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
  padding-top: 4px;
}
.cp-w {
  text-align: center;
  padding: 5px 4px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.12);
  font-size: 11.2px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-w.gold { color: #fde047; border-color: rgba(250, 204, 21, 0.3); }
.cp-w.gem { color: #7dd3fc; border-color: rgba(56, 189, 248, 0.3); }
.cp-w.shell { color: #f9a8d4; border-color: rgba(244, 114, 182, 0.32); }

/* ---- Right Essential Info Column ---- */
.cp-right-col {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}

.cp-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.cp-kpi {
  padding: 10px 8px;
  border-radius: 14px;
  background: linear-gradient(170deg, rgba(30, 41, 59, 0.62), rgba(15, 23, 42, 0.84));
  border: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 2px;
}
.cp-kpi.hot {
  border-color: rgba(251, 146, 60, 0.38);
  background: linear-gradient(170deg, rgba(249, 115, 22, 0.14), rgba(15, 23, 42, 0.86));
}
.cp-kpi-ico { font-size: 17px; line-height: 1; }
.cp-kpi b { font-size: 17px; font-weight: 900; color: #ffffff; line-height: 1.2; }
.cp-kpi small {
  font-size: 10.2px;
  font-weight: 700;
  color: #94a3b8;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cp-gear-row {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  gap: 10px;
}
.cp-subcard {
  padding: 11px 12px;
  border-radius: 15px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.cp-sub-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.cp-sub-head h4 {
  margin: 0;
  font-size: 13px;
  font-weight: 800;
  color: #fef3c7;
}
.cp-title-cnt {
  font-style: normal;
  font-size: 11px;
  color: #6ee7b7;
  margin-left: 4px;
}
.cp-link-btn {
  border: 1px solid rgba(56, 189, 248, 0.4);
  background: rgba(14, 165, 233, 0.14);
  color: #bae6fd;
  border-radius: 999px;
  padding: 3.5px 10px;
  font: inherit;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.14s ease, color 0.14s ease;
}
.cp-link-btn:hover { background: rgba(14, 165, 233, 0.28); color: #ffffff; }
.cp-link-btn.gold {
  border-color: rgba(251, 191, 36, 0.45);
  background: rgba(245, 158, 11, 0.16);
  color: #fef08a;
}
.cp-link-btn.gold:hover { background: rgba(245, 158, 11, 0.3); color: #ffffff; }

.cp-loadout-items {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.cp-gear-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 7px 5px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.08);
  text-align: center;
}
.cp-gear-item span {
  font-size: 10.2px;
  font-weight: 700;
  color: #e2e8f0;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cp-buff-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-content: center;
  flex: 1;
}
.cp-buff-chip {
  font-size: 11px;
  font-weight: 800;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(20, 184, 166, 0.16);
  border: 1px solid rgba(45, 212, 191, 0.36);
  color: #5eead4;
}
.cp-buff-chip.gold {
  background: rgba(250, 204, 21, 0.14);
  border-color: rgba(250, 204, 21, 0.34);
  color: #fde047;
}
.cp-buff-chip.cyan {
  background: rgba(56, 189, 248, 0.14);
  border-color: rgba(56, 189, 248, 0.34);
  color: #7dd3fc;
}
.cp-buff-chip.muted {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.14);
  color: #cbd5e1;
}

/* 3 Pinned Moments Slots */
.cp-pinned-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.cp-pin-slot {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 8px;
  border-radius: 12px;
  min-height: 88px;
  font: inherit;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.15s ease;
  text-align: center;
}
.cp-pin-slot.empty {
  background: rgba(2, 6, 23, 0.4);
  border: 1px dashed rgba(148, 163, 184, 0.32);
  color: #94a3b8;
}
.cp-pin-slot.empty span { font-size: 20px; opacity: 0.7; }
.cp-pin-slot.empty small { font-size: 10.5px; font-weight: 700; }
.cp-pin-slot.empty:hover { border-color: #fbbf24; color: #fef3c7; }
.cp-pin-slot.filled {
  background: linear-gradient(155deg, rgba(30, 41, 59, 0.78), rgba(15, 23, 42, 0.92));
  border: 1.5px solid color-mix(in srgb, var(--pin-c, #fbbf24) 55%, rgba(255, 255, 255, 0.18));
  color: #f8fafc;
}
.cp-pin-slot.filled:hover { transform: translateY(-2px); border-color: var(--pin-c, #fde047); }
.cp-pin-art {
  position: relative;
  display: grid;
  place-items: center;
  min-height: 38px;
}
.cp-pin-emoji { font-size: 26px; line-height: 1; }
.cp-pin-mut {
  position: absolute;
  top: -3px;
  right: -8px;
  font-style: normal;
  font-size: 10px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: #0f172a;
}
.cp-pin-title {
  font-size: 11.2px;
  font-weight: 800;
  color: #fef3c7;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-pin-sub {
  font-size: 9.8px;
  color: #94a3b8;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Compact Quick Title Selector */
.cp-title-tools {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.cp-tf-btn {
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(2, 6, 23, 0.5);
  color: #cbd5e1;
  border-radius: 999px;
  padding: 3px 9px;
  font: inherit;
  font-size: 10.8px;
  font-weight: 700;
  cursor: pointer;
}
.cp-tf-btn.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: transparent;
  color: #ffffff;
}
.cp-tf-btn.clear {
  border-color: rgba(251, 113, 133, 0.4);
  color: #fda4af;
}
.cp-title-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
  gap: 6px;
  max-height: 162px;
  overflow-y: auto;
  padding-right: 3px;
}
.cp-title-chip {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 2px;
  text-align: left;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.12);
  border-radius: 10px;
  padding: 6px 8px;
  color: #f1f5f9;
  font: inherit;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease;
}
.cp-title-chip:hover { background: rgba(255, 255, 255, 0.09); }
.cp-title-chip.locked { opacity: 0.45; }
.cp-title-chip.on {
  border-color: #34d399;
  background: rgba(16, 185, 129, 0.16);
}
.cp-title-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.cp-title-name {
  font-size: 11.5px;
  font-weight: 800;
  color: var(--tc, #fff);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cp-on-badge {
  font-size: 9px;
  font-weight: 900;
  background: #22c55e;
  color: #052e16;
  padding: 1px 5px;
  border-radius: 999px;
}
.cp-title-meta {
  font-size: 9.8px;
  color: #94a3b8;
  width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (max-width: 860px) {
  .cp-layout { grid-template-columns: 1fr; }
  .cp-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cp-gear-row { grid-template-columns: 1fr; }
  .cp-title-grid {
    max-height: 240px;
    touch-action: pan-y;
    overscroll-behavior: contain;
  }
}
@media (max-width: 540px) {
  .cp-pinned-grid { grid-template-columns: 1fr; }
  .cp-loadout-items { grid-template-columns: 1fr; gap: 6px; }
  .cp-wallet-strip { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .cp-wall-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
  .cp-title-grid { grid-template-columns: 1fr; }
  .cp-stage-wrap { min-height: 184px; }
  .cp-dir-strip button { min-height: 34px; padding: 6px 4px; }
  .cp-tf-btn,
  .cp-link-btn { min-height: 32px; padding: 5px 10px; }
}
@media (max-height: 500px) {
  .cp-layout { grid-template-columns: 230px minmax(0, 1fr); gap: 10px; }
  .cp-stage-wrap { min-height: 164px; }
}
`;
