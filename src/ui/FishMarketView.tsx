import { useEffect, useMemo, useState } from 'react';
import { FishVisual } from '../art/fishArt';
import { MUTATION_VISUAL_STYLES, MutationBadge, MutationSparkleOverlay } from '../art/fishingVisuals';
import {
  FISH_MUTATIONS,
  formatEventCountdown,
  formatLongCountdown,
  getGoldenTideStatus,
} from '../game/config/events';
import { getDailyHotFish } from '../game/config/fishingFeatures';
import { SEASONS } from '../game/config/seasons';
import { getBagCapacity, lockValuableFish } from '../game/logic/fishingFeatures';
import {
  appraiseFish,
  appraiseFishCost,
  effectiveFishSellGold,
  getRodEnchantBonuses,
  sellAllUnlockedFish,
  sellFish,
  syncFishBag,
  toggleLockFish,
} from '../game/logic/life';
import type { CaughtFish, FishMutationId, TrophyMoment } from '../game/types';
import { fmt } from '../game/utils';
import {
  FISH_RARITY_COLOR,
  FISH_RARITY_NAME,
  refreshChest,
  removeFishFromChestIfPresent,
} from '../services/fishingApi';
import { pushAll } from '../services/online';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';

type MarketFilter = 'all' | 'sellable' | 'hot' | 'mutated' | 'crown' | 'locked';
type MarketSort = 'value' | 'size' | 'newest';

const RARITY_LABELS: Record<string, string> = {
  common: 'Thường',
  uncommon: 'Khá Hiếm',
  rare: 'Hiếm',
  epic: 'Sử Thi',
  legendary: 'Huyền Thoại',
  mythic: 'Thần Thoại',
};

/** 🐟 Chợ Cá Cô Tư — Cửa hàng cố định duy nhất chuyên Thu Mua, Cân Bán & Định Giá Cá */
export function FishMarketView({ onClose: _onClose }: { onClose?: () => void } = {}) {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const apply = useGame((s) => s.apply);
  const nowTick = useGame((s) => s.now);

  const [filter, setFilter] = useState<MarketFilter>('sellable');
  const [sort, setSort] = useState<MarketSort>('value');
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [appraiseUuid, setAppraiseUuid] = useState<string | null>(null);
  const [appraiseReveal, setAppraiseReveal] = useState<{
    seq: number;
    prevCm: number;
    nextCm: number;
    prevPriceGold: number;
    nextPriceGold: number;
    improved: boolean;
    newSizeTier: boolean;
    newMutation?: FishMutationId;
    newMoment?: TrophyMoment;
    msg: string;
  } | null>(null);

  const goldenTide = getGoldenTideStatus(nowTick);
  const hotFish = useMemo(() => getDailyHotFish(nowTick), [nowTick]);
  const rodEnchantBonus = getRodEnchantBonuses(g);
  const bagCapacity = getBagCapacity(g);

  useEffect(() => {
    act((st) => {
      syncFishBag(st);
    });
  }, [act]);

  const fishList: CaughtFish[] = g.fishing?.fishBag ?? [];
  const totalCount = fishList.length;

  // Dọn các UUID không còn trong giỏ hoặc vừa bị khóa ra khỏi Mâm Cân
  useEffect(() => {
    const valid = new Set(fishList.filter((f) => !f.locked).map((f) => f.uuid));
    setSelectedIds((prev) => {
      const keys = Object.keys(prev);
      if (keys.length === 0) return prev;
      let changed = false;
      const next: Record<string, boolean> = {};
      for (const k of keys) {
        if (prev[k] && valid.has(k)) next[k] = true;
        else changed = true;
      }
      return changed ? next : prev;
    });
  }, [fishList]);

  const bagSpeciesCount = useMemo(() => {
    const map: Record<string, number> = {};
    for (const f of fishList) map[f.id] = (map[f.id] ?? 0) + 1;
    return map;
  }, [fishList]);

  const sellableUnlocked = useMemo(
    () => fishList.filter((f) => !f.locked && !f.isSuperRare && f.rarity !== 'mythic'),
    [fishList],
  );
  const commonSellable = useMemo(
    () =>
      fishList.filter(
        (f) => !f.locked && !f.isSuperRare && f.rarity === 'common' && !f.mutation && f.crown !== 'king',
      ),
    [fishList],
  );
  const rareDownSellable = useMemo(
    () =>
      fishList.filter(
        (f) =>
          !f.locked &&
          !f.isSuperRare &&
          (f.rarity === 'common' || f.rarity === 'rare') &&
          !f.mutation &&
          f.crown !== 'king',
      ),
    [fishList],
  );
  const riskyUnlocked = useMemo(
    () =>
      sellableUnlocked.filter(
        (f) => f.rarity === 'epic' || f.rarity === 'legendary' || Boolean(f.mutation) || f.crown === 'king',
      ),
    [sellableUnlocked],
  );
  const valuableUnlockedCount = useMemo(
    () =>
      fishList.filter(
        (f) => !f.locked && (f.rarity !== 'common' || Boolean(f.mutation) || f.crown === 'king' || Boolean(f.isSuperRare)),
      ).length,
    [fishList],
  );

  const commonGold = useMemo(
    () => commonSellable.reduce((sum, f) => sum + effectiveFishSellGold(f, nowTick, g).finalGold, 0),
    [commonSellable, nowTick, g],
  );
  const rareDownGold = useMemo(
    () => rareDownSellable.reduce((sum, f) => sum + effectiveFishSellGold(f, nowTick, g).finalGold, 0),
    [rareDownSellable, nowTick, g],
  );
  const allUnlockedGold = useMemo(
    () => sellableUnlocked.reduce((sum, f) => sum + effectiveFishSellGold(f, nowTick, g).finalGold, 0),
    [sellableUnlocked, nowTick, g],
  );
  const allUnlockedGems = useMemo(
    () => sellableUnlocked.reduce((sum, f) => sum + (f.priceGems ?? 0), 0),
    [sellableUnlocked],
  );

  const hotBagCount = useMemo(() => fishList.filter((f) => Boolean(hotFish.byId[f.id])).length, [fishList, hotFish]);
  const mutatedCount = useMemo(() => fishList.filter((f) => Boolean(f.mutation)).length, [fishList]);
  const crownCount = useMemo(() => fishList.filter((f) => Boolean(f.crown)).length, [fishList]);
  const lockedCount = useMemo(() => fishList.filter((f) => Boolean(f.locked)).length, [fishList]);

  const filteredList = useMemo(() => {
    const list = fishList.filter((f) => {
      if (filter === 'sellable') return !f.locked;
      if (filter === 'hot') return Boolean(hotFish.byId[f.id]);
      if (filter === 'mutated') return Boolean(f.mutation);
      if (filter === 'crown') return Boolean(f.crown);
      if (filter === 'locked') return Boolean(f.locked);
      return true;
    });
    return [...list].sort((a, b) => {
      if (sort === 'size') {
        if (b.cm !== a.cm) return b.cm - a.cm;
        return b.caughtAt - a.caughtAt;
      }
      if (sort === 'newest') return b.caughtAt - a.caughtAt;
      const priceA = (a.priceGems ?? 0) * 1000 + effectiveFishSellGold(a, nowTick, g).finalGold;
      const priceB = (b.priceGems ?? 0) * 1000 + effectiveFishSellGold(b, nowTick, g).finalGold;
      if (priceB !== priceA) return priceB - priceA;
      return b.caughtAt - a.caughtAt;
    });
  }, [fishList, filter, sort, hotFish, nowTick, g]);

  // Tính toán Mâm Cân (giỏ các con cá đang chọn thủ công)
  const basketFish = useMemo(
    () => fishList.filter((f) => !f.locked && Boolean(selectedIds[f.uuid])),
    [fishList, selectedIds],
  );
  const basketStats = useMemo(() => {
    let gold = 0;
    let gems = 0;
    let kg = 0;
    let hotCnt = 0;
    for (const f of basketFish) {
      gold += effectiveFishSellGold(f, nowTick, g).finalGold;
      gems += f.priceGems ?? 0;
      kg += f.kg ?? 0;
      if (hotFish.byId[f.id]) hotCnt++;
    }
    return { count: basketFish.length, gold, gems, kg: Math.round(kg * 10) / 10, hotCnt };
  }, [basketFish, nowTick, g, hotFish]);

  const toggleSelect = (f: CaughtFish) => {
    if (f.locked) {
      useGame.getState().toast(`🔒 ${f.name} đang khóa bảo vệ — bấm 🔓 nếu muốn cân bán!`);
      return;
    }
    sfx.click();
    setSelectedIds((prev) => {
      const next = { ...prev };
      if (next[f.uuid]) delete next[f.uuid];
      else next[f.uuid] = true;
      return next;
    });
  };

  const handleSelectFiltered = () => {
    const candidates = filteredList.filter((f) => !f.locked);
    if (candidates.length === 0) return;
    sfx.click();
    setSelectedIds((prev) => {
      const next = { ...prev };
      for (const f of candidates) next[f.uuid] = true;
      return next;
    });
  };

  const handleClearBasket = () => {
    if (basketStats.count === 0) return;
    sfx.click();
    setSelectedIds({});
  };

  // Chốt bán toàn bộ cá đang đặt trên Mâm Cân
  const handleSellBasket = () => {
    if (basketFish.length === 0) return;
    const riskyInBasket = basketFish.filter(
      (f) => f.isSuperRare || f.rarity === 'mythic' || f.rarity === 'legendary' || Boolean(f.mutation),
    );
    if (riskyInBasket.length > 0) {
      const ok = window.confirm(
        `⚖️ Trên Mâm Cân đang có ${riskyInBasket.length} con cá Huyền Thoại / Thần Thoại / Đột Biến!\nBạn xác nhận bán ${basketFish.length} con đã chọn lấy +🪙 ${fmt(basketStats.gold)}${basketStats.gems > 0 ? ` + 💎 ${fmt(basketStats.gems)}` : ''} chứ?`,
      );
      if (!ok) return;
    }

    const uuids = basketFish.map((f) => f.uuid);
    const fishIds = basketFish.map((f) => f.id);
    let totalSold = 0;
    let totalGold = 0;
    let totalGems = 0;

    act((st) => {
      for (const id of uuids) {
        const res = sellFish(st, id, nowTick);
        if (res.gold > 0 || res.gems > 0) {
          totalSold++;
          totalGold += res.gold;
          totalGems += res.gems;
        }
      }
      if (totalSold > 0) {
        sfx.coin();
        const rewardLabel =
          totalGold > 0 && totalGems > 0
            ? `+🪙 ${fmt(totalGold)} & +💎 ${fmt(totalGems)}`
            : totalGems > 0
              ? `+💎 ${fmt(totalGems)}`
              : `+🪙 ${fmt(totalGold)}`;
        useGame.getState().toast(`🐟 Cô Tư đã cân bán ${totalSold} con cá · Thu về ${rewardLabel}!`, 'ok');
      }
    });
    setSelectedIds({});
    useGame.getState().saveNow();
    void pushAll();
    if (fishIds.length <= 4) {
      for (const fid of fishIds) void removeFishFromChestIfPresent(fid, 1);
    } else {
      void refreshChest({ quiet: true, skipSync: true });
    }
  };

  // Bán nhanh 1 con cá
  const handleSellSingle = (f: CaughtFish) => {
    if (f.locked) return;
    const fishId = f.id;
    act((st) => {
      const res = sellFish(st, f.uuid, nowTick);
      sfx.coin();
      useGame.getState().toast(res.msg, 'ok');
    });
    setSelectedIds((prev) => {
      if (!prev[f.uuid]) return prev;
      const next = { ...prev };
      delete next[f.uuid];
      return next;
    });
    useGame.getState().saveNow();
    void pushAll();
    void removeFishFromChestIfPresent(fishId, 1);
  };

  // Bán hàng loạt theo bậc (Thường / Hiếm↓ / Tất cả chưa khóa)
  const handleSellBulkMode = (mode: 'common' | 'rare_down' | 'all') => {
    if (mode === 'all' && riskyUnlocked.length > 0) {
      const ok = window.confirm(
        `⚠️ Trong giỏ đang có ${riskyUnlocked.length} con cá Sử Thi / Huyền Thoại / Đột Biến / Vương Miện CHƯA KHÓA!\n\nBạn có chắc chắn muốn bán TẤT CẢ ${sellableUnlocked.length} con cá chưa khóa không?\n(Mẹo: Bấm "🔒 Khóa Cá Quý" trước để bảo vệ an toàn.)`,
      );
      if (!ok) return;
    }
    act((st) => {
      const res = sellAllUnlockedFish(st, true, nowTick, mode);
      sfx.coin();
      useGame.getState().toast(res.msg, 'ok');
    });
    setSelectedIds({});
    useGame.getState().saveNow();
    void pushAll();
    void refreshChest({ quiet: true, skipSync: true });
  };

  const handleLockValuable = () => {
    const res = apply((st) => lockValuableFish(st));
    if (!res) return;
    sfx.click();
    useGame.getState().toast(res.msg, res.count > 0 ? 'ok' : undefined);
    if (res.count > 0) {
      useGame.getState().saveNow();
      void pushAll();
    }
  };

  const handleToggleLock = (f: CaughtFish) => {
    act((st) => {
      const locked = toggleLockFish(st, f.uuid);
      sfx.click();
      useGame.getState().toast(locked ? `🔒 Đã khóa ${f.name}` : `🔓 Đã mở khóa ${f.name}`);
    });
    useGame.getState().saveNow();
    void pushAll();
  };

  // Định Giá Cá ngay tại Chợ Cá Cô Tư
  const appraiseTarget = useMemo(
    () => (appraiseUuid ? fishList.find((x) => x.uuid === appraiseUuid) ?? null : null),
    [appraiseUuid, fishList],
  );

  const handleOpenAppraise = (f: CaughtFish) => {
    sfx.click();
    setAppraiseUuid(f.uuid);
    setAppraiseReveal(null);
  };

  const handleRunAppraise = () => {
    if (!appraiseTarget) return;
    const res = apply((st, now) => appraiseFish(st, appraiseTarget.uuid, now));
    if (!res) return;
    if (!res.ok) {
      useGame.getState().toast(res.msg, 'err');
      return;
    }
    if (res.improved || res.newMutation) sfx.levelUp();
    else sfx.coin();
    setAppraiseReveal({
      seq: Date.now(),
      prevCm: res.prevCm ?? appraiseTarget.cm,
      nextCm: res.fish?.cm ?? appraiseTarget.cm,
      prevPriceGold: res.prevPriceGold ?? appraiseTarget.priceGold,
      nextPriceGold: res.fish?.priceGold ?? appraiseTarget.priceGold,
      improved: Boolean(res.improved),
      newSizeTier: Boolean(res.newSizeTier),
      newMutation: res.newMutation,
      newMoment: res.newMoment,
      msg: res.msg,
    });
    useGame.getState().toast(res.msg, 'ok');
    useGame.getState().saveNow();
    void pushAll();
  };

  return (
    <div className="fm-root">
      <style>{FISH_MARKET_CSS}</style>

      {/* ==================== 1. HEADER CHỢ CÁ CÔ TƯ ==================== */}
      <header className="fm-header">
        <div className="fm-brand">
          <div className="fm-avatar" aria-hidden="true">🐟</div>
          <div className="fm-brand-copy">
            <div className="fm-eyebrow">QUẦY THU MUA &amp; ĐỊNH GIÁ HẢI SẢN</div>
            <h2>Chợ Cá Cô Tư · Cân Tươi Giá Chuẩn</h2>
          </div>
        </div>

        <div className="fm-wallet">
          <span className="fm-cur gold" title="Vàng hiện có">🪙 {fmt(g.gold)}</span>
          <span className="fm-cur gem" title="Kim cương hiện có">💎 {fmt(g.gems)}</span>
          <span className={`fm-cur bag ${totalCount >= bagCapacity * 0.85 ? 'near-full' : ''}`} title="Cá đang có trong giỏ">
            🧺 {totalCount}/{bagCapacity}
          </span>
        </div>
      </header>

      {/* ==================== 2. BẢNG GIÁ LIVE: TRIỀU VÀNG + CÁ HOT ==================== */}
      <section className="fm-market-board">
        {goldenTide.active && (
          <div className="fm-tide-banner">
            <b>🪙 TRIỀU VÀNG CHỢ NỔI: +{goldenTide.bonusPct}% Vàng khi bán mọi loài cá!</b>
            <span className="fm-tide-timer">⏱ {formatEventCountdown(goldenTide.remainingMs)}</span>
          </div>
        )}

        <div className="fm-hot-bar">
          <div className="fm-hot-left">
            <span className="fm-hot-tag">🔥 CÁ HOT HÔM NAY ×1.28–1.45</span>
            <div className="fm-hot-chips">
              {hotFish.offers.map((o) => {
                const ownedCnt = bagSpeciesCount[o.species.id] ?? 0;
                return (
                  <button
                    key={o.species.id}
                    type="button"
                    className={`fm-hot-chip ${ownedCnt > 0 ? 'has-fish' : ''}`}
                    onClick={() => {
                      if (ownedCnt > 0) {
                        sfx.click();
                        setFilter('hot');
                      }
                    }}
                    title={ownedCnt > 0 ? 'Bấm để lọc Cá HOT trong giỏ' : `${o.species.name} đang thu mua giá ×${o.mult}`}
                  >
                    <span>{o.species.emoji}</span>
                    <b>{o.species.name}</b>
                    <em>×{o.mult.toFixed(2).replace(/0$/, '')}</em>
                    {ownedCnt > 0 && <i>{ownedCnt}</i>}
                  </button>
                );
              })}
            </div>
          </div>
          <span className="fm-hot-clock">⏱ Đổi sau {formatLongCountdown(hotFish.msLeft)}</span>
        </div>
      </section>

      {/* ==================== 3. BỐ CỤC 2 CỘT: GIỎ CÁ TRÁI · QUẦY CÂN PHẢI ==================== */}
      <div className="fm-split">
        {/* CỘT TRÁI: DANH SÁCH CÁ ĐỂ CHỌN CÂN HOẶC BÁN LẺ */}
        <section className="fm-catalog">
          <div className="fm-toolbar">
            <div className="fm-pills">
              {(
                [
                  { id: 'sellable', label: `🪙 Có thể bán (${totalCount - lockedCount})` },
                  { id: 'all', label: `Tất cả (${totalCount})` },
                  { id: 'hot', label: `🔥 Cá HOT (${hotBagCount})` },
                  { id: 'mutated', label: `✨ Đột Biến (${mutatedCount})` },
                  { id: 'crown', label: `👑 Vương Miện (${crownCount})` },
                  { id: 'locked', label: `🔒 Đang khóa (${lockedCount})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`fm-pill ${filter === item.id ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setFilter(item.id);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="fm-sort-row">
              <div className="fm-sorts" aria-label="Sắp xếp cá">
                {(
                  [
                    { id: 'value', label: 'Giá cao' },
                    { id: 'size', label: 'Cỡ lớn' },
                    { id: 'newest', label: 'Mới câu' },
                  ] as const
                ).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`fm-sort ${sort === s.id ? 'on' : ''}`}
                    onClick={() => {
                      sfx.click();
                      setSort(s.id);
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="fm-sel-all-btn"
                disabled={filteredList.every((f) => f.locked)}
                onClick={handleSelectFiltered}
                title="Đặt toàn bộ cá chưa khóa trong danh sách đang lọc lên Mâm Cân"
              >
                ☑ Đặt hết lên cân
              </button>
            </div>
          </div>

          {filteredList.length === 0 ? (
            <div className="fm-empty">
              <span className="fm-empty-ico">🐟</span>
              <b>{totalCount === 0 ? 'Giỏ cá của bạn đang trống' : 'Không có cá nào khớp bộ lọc này'}</b>
              <p>
                {totalCount === 0
                  ? 'Ra bờ thả câu rồi mang mẻ cá tươi về Chợ Cá Cô Tư cân bán lấy Vàng nhé!'
                  : 'Chọn thẻ lọc khác ở thanh trên để xem các con cá còn lại.'}
              </p>
            </div>
          ) : (
            <div className="fm-grid">
              {filteredList.map((f) => {
                const seasonDef = SEASONS[f.season];
                const rarKey = f.isSuperRare ? 'mythic' : f.rarity ?? 'common';
                const rarCol = FISH_RARITY_COLOR[rarKey] ?? '#94a3b8';
                const mutDef = f.mutation ? FISH_MUTATIONS[f.mutation] : undefined;
                const mutStyle = f.mutation ? MUTATION_VISUAL_STYLES[f.mutation] : undefined;
                const sellCalc = effectiveFishSellGold(f, nowTick, g);
                const hotOffer = hotFish.byId[f.id];
                const isSelected = !f.locked && Boolean(selectedIds[f.uuid]);
                const appraisedCount = f.appraisedCount ?? 0;

                return (
                  <article
                    key={f.uuid}
                    className={`fm-card ${isSelected ? 'is-selected' : ''} ${f.locked ? 'is-locked' : ''} ${hotOffer ? 'is-hot' : ''}`}
                    style={{
                      ['--rc' as string]: mutDef ? mutDef.color : rarCol,
                      borderColor: isSelected
                        ? '#34d399'
                        : mutStyle && !f.locked
                          ? mutStyle.border
                          : undefined,
                    }}
                    onClick={() => toggleSelect(f)}
                    title={f.locked ? 'Cá đang khóa — bấm 🔓 để mở khóa' : 'Bấm thẻ để đặt/gỡ khỏi Mâm Cân'}
                  >
                    <div className="fm-card-top">
                      <span className="fm-rar" style={{ color: rarCol, borderColor: `${rarCol}66` }}>
                        <i style={{ background: rarCol }} />
                        {RARITY_LABELS[rarKey] ?? FISH_RARITY_NAME[rarKey] ?? rarKey}
                      </span>

                      <div className="fm-card-badges">
                        {hotOffer && <span className="fm-b hot">🔥 ×{hotOffer.mult.toFixed(1)}</span>}
                        {f.crown === 'king' && <span className="fm-b king">👑</span>}
                        {f.crown === 'mini' && <span className="fm-b mini">🎀</span>}
                        {f.locked ? (
                          <span className="fm-b lock">🔒</span>
                        ) : (
                          <span className={`fm-check ${isSelected ? 'on' : ''}`} aria-hidden="true">
                            {isSelected ? '✓' : ''}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className={`fm-art ${mutDef ? 'is-mutated' : ''}`}>
                      {f.mutation && <MutationSparkleOverlay mutation={f.mutation} />}
                      <FishVisual fish={f} width={128} height={68} animated />
                      {f.mutation && (
                        <div className="fm-art-mut">
                          <MutationBadge mutation={f.mutation} size="xs" showMult />
                        </div>
                      )}
                    </div>

                    <div className="fm-info" title={`${f.zoneName}${seasonDef ? ` · ${seasonDef.name}` : ''}`}>
                      <h4 className="fm-name">{f.name}</h4>
                      <div className="fm-meta">
                        <span>{f.cm}cm · {f.kg}kg</span>
                        <span className="fm-price">
                          {sellCalc.finalGold > 0 && (f.priceGems ?? 0) > 0 ? (
                            <>
                              <b className="c-amber">🪙 {fmt(sellCalc.finalGold)}</b>
                              <b className="c-sky">+💎{fmt(f.priceGems!)}</b>
                            </>
                          ) : (f.priceGems ?? 0) > 0 ? (
                            <b className="c-sky">💎 {fmt(f.priceGems!)}</b>
                          ) : (
                            <>
                              <b className="c-amber">🪙 {fmt(sellCalc.finalGold)}</b>
                              {sellCalc.bonusGold > 0 && (
                                <em
                                  className="fm-bonus-pct"
                                  title={`Giá gốc ${fmt(sellCalc.baseGold)}${sellCalc.goldenTideActive ? ' + Triều Vàng' : ''}${sellCalc.hotFishMult > 1 ? ` · HOT ×${sellCalc.hotFishMult}` : ''}${rodEnchantBonus.goldBonus > 0 ? ` + ${Math.round(rodEnchantBonus.goldBonus * 100)}% Phù Phép` : ''}`}
                                >
                                  +{Math.round((sellCalc.bonusGold / Math.max(1, sellCalc.baseGold)) * 100)}%
                                </em>
                              )}
                            </>
                          )}
                        </span>
                      </div>
                    </div>

                    <div className="fm-card-foot" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={`fm-ico-btn ${f.locked ? 'locked' : ''}`}
                        onClick={() => handleToggleLock(f)}
                        title={f.locked ? 'Mở khóa cá' : 'Khóa bảo vệ cá'}
                        aria-label={f.locked ? 'Mở khóa cá' : 'Khóa cá'}
                      >
                        {f.locked ? '🔒' : '🔓'}
                      </button>
                      <button
                        type="button"
                        className="fm-ico-btn appraise"
                        onClick={() => handleOpenAppraise(f)}
                        title={`Định Giá Cá (${appraisedCount}/3 lượt)`}
                        aria-label="Định giá cá"
                      >
                        ⚖️
                      </button>
                      <button
                        type="button"
                        className="fm-sell-one"
                        disabled={f.locked}
                        onClick={() => handleSellSingle(f)}
                      >
                        {f.locked ? 'Đang khóa' : 'Bán ngay'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* CỘT PHẢI: QUẦY CÂN & CHỐT ĐƠN CÔ TƯ */}
        <aside className="fm-desk" aria-label="Quầy cân và thu mua cá">
          {/* 1. MÂM CÂN CHỌN THỦ CÔNG */}
          <div className="fm-desk-card scale">
            <div className="fm-desk-head">
              <h3>⚖️ Mâm Cân Chọn Bán</h3>
              {basketStats.count > 0 && (
                <button type="button" className="fm-clear-btn" onClick={handleClearBasket}>
                  Bỏ chọn ({basketStats.count})
                </button>
              )}
            </div>

            {basketStats.count === 0 ? (
              <p className="fm-desk-hint">
                Chọn cá để cân bán gộp hoặc dùng nút <b>Bán Nhanh</b> bên dưới.
              </p>
            ) : (
              <>
                <div className="fm-scale-metrics">
                  <div>
                    <span>Số lượng</span>
                    <b>{basketStats.count} con</b>
                  </div>
                  <div>
                    <span>Tổng cân nặng</span>
                    <b>{basketStats.kg} kg</b>
                  </div>
                </div>

                <div className="fm-scale-total">
                  <span>Tiền nhận được</span>
                  <div>
                    {basketStats.gold > 0 && <b className="c-amber">+🪙 {fmt(basketStats.gold)}</b>}
                    {basketStats.gems > 0 && <b className="c-sky">+💎 {fmt(basketStats.gems)}</b>}
                  </div>
                </div>

                <button type="button" className="fm-confirm-basket" onClick={handleSellBasket}>
                  💰 Chốt Bán {basketStats.count} Con Trên Cân
                </button>
              </>
            )}
          </div>

          {/* 2. BÁN NHANH 1 CHẠM THEO BẬC */}
          <div className="fm-desk-card bulk">
            <div className="fm-desk-head">
              <h3>⚡ Bán Nhanh Theo Bậc</h3>
              <span className="fm-desk-sub">{sellableUnlocked.length} con mở khóa</span>
            </div>

            <div className="fm-bulk-stack">
              <button
                type="button"
                className="fm-tier-btn safe"
                disabled={commonSellable.length === 0}
                onClick={() => handleSellBulkMode('common')}
                title="Bán cá Thường chưa khóa (giữ cá Đột Biến & Vương Miện)"
              >
                <div>
                  <b>🪙 Bán Cá Thường</b>
                  <small>Chừa Đột Biến &amp; Vương Miện</small>
                </div>
                <span className="fm-tier-val">
                  <b>{commonSellable.length} con</b>
                  <em>+🪙 {fmt(commonGold)}</em>
                </span>
              </button>

              <button
                type="button"
                className="fm-tier-btn rare"
                disabled={rareDownSellable.length === 0}
                onClick={() => handleSellBulkMode('rare_down')}
                title="Bán cá Thường & Hiếm chưa khóa (chừa Sử Thi+, Đột Biến & Vương Miện)"
              >
                <div>
                  <b>💰 Bán Hiếm Trở Xuống</b>
                  <small>Chừa Sử Thi+, Đột Biến &amp; V.Miện</small>
                </div>
                <span className="fm-tier-val">
                  <b>{rareDownSellable.length} con</b>
                  <em>+🪙 {fmt(rareDownGold)}</em>
                </span>
              </button>

              <button
                type="button"
                className="fm-tier-btn all"
                disabled={sellableUnlocked.length === 0}
                onClick={() => handleSellBulkMode('all')}
                title="Bán tất cả cá chưa khóa (tự giữ Thần Thoại và hỏi xác nhận nếu còn cá quý)"
              >
                <div>
                  <b>🔥 Bán Hết Chưa Khóa</b>
                  <small>Tự động giữ cá Thần Thoại</small>
                </div>
                <span className="fm-tier-val">
                  <b>{sellableUnlocked.length} con</b>
                  <em>
                    +🪙 {fmt(allUnlockedGold)}
                    {allUnlockedGems > 0 ? ` +💎${fmt(allUnlockedGems)}` : ''}
                  </em>
                </span>
              </button>
            </div>
          </div>

          {/* 3. BẢO VỆ CÁ QUÝ & LỐI VỀ KHO CÁ */}
          <div className="fm-desk-card utils">
            <button
              type="button"
              className="fm-lock-all-btn"
              disabled={valuableUnlockedCount === 0}
              onClick={handleLockValuable}
              title="Tự động khóa bảo vệ toàn bộ cá Hiếm+, Đột Biến & Vương Miện chưa khóa"
            >
              🔒 Khóa Bảo Vệ Cá Quý{valuableUnlockedCount > 0 ? ` (${valuableUnlockedCount})` : ''}
            </button>

            <button
              type="button"
              className="fm-bag-link-btn"
              onClick={() => {
                sfx.open();
                bus.emit('panel', 'fishbag');
              }}
            >
              📖 Sang Kho Cá &amp; Cẩm Nang →
            </button>
          </div>
        </aside>
      </div>

      {/* ==================== 4. MODAL ĐỊNH GIÁ CÁ (CHỈ CÓ TẠI CHỢ CÁ!) ==================== */}
      {appraiseTarget && (() => {
        const cost = appraiseFishCost(appraiseTarget);
        const rarKey = appraiseTarget.isSuperRare ? 'mythic' : appraiseTarget.rarity ?? 'common';
        const rarCol = FISH_RARITY_COLOR[rarKey] ?? '#94a3b8';
        const sellCalc = effectiveFishSellGold(appraiseTarget, nowTick, g);
        const cmDiff = appraiseReveal ? appraiseReveal.nextCm - appraiseReveal.prevCm : 0;
        const goldDiff = appraiseReveal ? appraiseReveal.nextPriceGold - appraiseReveal.prevPriceGold : 0;

        return (
          <div
            className="fm-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Định Giá Cá tại Chợ Cá Cô Tư"
            onClick={() => setAppraiseUuid(null)}
          >
            <div className="fm-appraise-modal" onClick={(e) => e.stopPropagation()}>
              <div className="fm-appraise-head">
                <h3>⚖️ Thợ Định Giá Chợ Cá</h3>
                <button
                  type="button"
                  className="fm-modal-close"
                  onClick={() => setAppraiseUuid(null)}
                  aria-label="Đóng cửa sổ Định Giá"
                >
                  ✕
                </button>
              </div>

              <div
                className={`fm-appraise-stage ${appraiseReveal?.improved ? 'is-improved' : ''}`}
                style={{ borderColor: `${rarCol}88` }}
              >
                {appraiseTarget.mutation && <MutationSparkleOverlay mutation={appraiseTarget.mutation} />}
                <FishVisual fish={appraiseTarget} width={210} height={114} animated />
                <div className="fm-appraise-badges">
                  <span className="fm-rar" style={{ color: rarCol, borderColor: `${rarCol}66` }}>
                    <i style={{ background: rarCol }} />
                    {RARITY_LABELS[rarKey] ?? rarKey}
                  </span>
                  <span className="fm-zone-tag">{appraiseTarget.tierName}</span>
                  {appraiseTarget.mutation && (
                    <MutationBadge mutation={appraiseTarget.mutation} size="sm" showMult />
                  )}
                </div>
              </div>

              <div className="fm-appraise-stats">
                <h4>{appraiseTarget.name}</h4>
                <div className="fm-appraise-metrics">
                  <div>
                    <span>Chiều dài</span>
                    <b>{appraiseTarget.cm} cm</b>
                  </div>
                  <div>
                    <span>Cân nặng</span>
                    <b>{appraiseTarget.kg} kg</b>
                  </div>
                  <div>
                    <span>Giá thu mua</span>
                    <b className="c-amber">
                      {sellCalc.finalGold > 0 && (appraiseTarget.priceGems ?? 0) > 0
                        ? `🪙 ${fmt(sellCalc.finalGold)} + 💎 ${fmt(appraiseTarget.priceGems!)}`
                        : appraiseTarget.priceGems
                          ? `💎 ${fmt(appraiseTarget.priceGems)}`
                          : `🪙 ${fmt(sellCalc.finalGold)}`}
                    </b>
                  </div>
                </div>
              </div>

              {appraiseReveal && (
                <div
                  key={appraiseReveal.seq}
                  className={`fm-appraise-result ${appraiseReveal.improved || appraiseReveal.newMutation ? 'good' : 'neutral'}`}
                >
                  <div className="fm-appraise-res-row">
                    <span>
                      📏 {appraiseReveal.prevCm}cm → <b>{appraiseReveal.nextCm}cm</b>{' '}
                      <em className={cmDiff >= 0 ? 'up' : 'down'}>
                        ({cmDiff >= 0 ? `+${cmDiff}` : cmDiff}cm)
                      </em>
                    </span>
                    <span>
                      🪙 {fmt(appraiseReveal.prevPriceGold)} → <b>{fmt(appraiseReveal.nextPriceGold)}</b>{' '}
                      <em className={goldDiff >= 0 ? 'up' : 'down'}>
                        ({goldDiff >= 0 ? `+${fmt(goldDiff)}` : fmt(goldDiff)})
                      </em>
                    </span>
                  </div>
                  {appraiseReveal.newMutation && (
                    <div className="fm-appraise-mut-pop">
                      ✨ THỨC TỈNH {FISH_MUTATIONS[appraiseReveal.newMutation].emoji}{' '}
                      {FISH_MUTATIONS[appraiseReveal.newMutation].name.toUpperCase()} (×
                      {FISH_MUTATIONS[appraiseReveal.newMutation].priceMult} GIÁ)!
                    </div>
                  )}
                </div>
              )}

              <p className="fm-appraise-note">
                Lượt <b>{appraiseTarget.appraisedCount ?? 0}/3</b> · Cỡ <b>0.75×–1.45×</b> · <b>11% thức tỉnh Đột Biến</b>
              </p>

              <div className="fm-appraise-foot">
                <span className="fm-appraise-wallet">
                  Số dư: <b className="c-amber">🪙 {fmt(g.gold)}</b>
                </span>
                <div className="fm-appraise-btns">
                  <button type="button" className="fm-btn-ghost" onClick={() => setAppraiseUuid(null)}>
                    Đóng
                  </button>
                  <button
                    type="button"
                    className="fm-btn-go"
                    disabled={g.gold < cost || (appraiseTarget.appraisedCount ?? 0) >= 3}
                    onClick={handleRunAppraise}
                  >
                    {(appraiseTarget.appraisedCount ?? 0) >= 3
                      ? '✓ Đã tối đa 3/3 lượt'
                      : `⚖️ Định Giá · 🪙 ${fmt(cost)}`}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

const FISH_MARKET_CSS = `
.fm-root {
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: #e2e8f0;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}
.fm-root *, .fm-root *::before, .fm-root *::after { box-sizing: border-box; }
.fm-root .c-amber { color: #fde047; }
.fm-root .c-sky { color: #7dd3fc; }

/* Header */
.fm-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(8, 145, 178, 0.24), rgba(15, 23, 42, 0.92) 55%, rgba(245, 158, 11, 0.16));
  border: 1px solid rgba(56, 189, 248, 0.34);
  box-shadow: 0 10px 26px rgba(2, 6, 23, 0.42);
}
.fm-brand { display: flex; align-items: center; gap: 12px; min-width: 0; }
.fm-avatar {
  width: 44px; height: 44px; border-radius: 13px;
  display: grid; place-items: center; font-size: 23px; flex-shrink: 0;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.3), rgba(20, 184, 166, 0.24));
  border: 1.5px solid rgba(103, 232, 249, 0.52);
  box-shadow: 0 4px 14px rgba(14, 165, 233, 0.24);
}
.fm-eyebrow {
  font-size: 10px; font-weight: 900; letter-spacing: 0.08em; color: #67e8f9;
}
.fm-brand-copy h2 {
  margin: 2px 0 0; font-size: 16.5px; font-weight: 900; color: #f8fafc;
}
.fm-wallet { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.fm-cur {
  padding: 5px 10px; border-radius: 10px; font-size: 12.5px; font-weight: 800;
  font-variant-numeric: tabular-nums;
  background: rgba(15, 23, 42, 0.8); border: 1px solid rgba(148, 163, 184, 0.26);
}
.fm-cur.gold { color: #fde047; border-color: rgba(250, 204, 21, 0.4); }
.fm-cur.gem { color: #7dd3fc; border-color: rgba(56, 189, 248, 0.4); }
.fm-cur.bag { color: #a7f3d0; border-color: rgba(52, 211, 153, 0.36); }
.fm-cur.bag.near-full { color: #fda4af; border-color: rgba(244, 63, 94, 0.55); }

/* Market Live Board */
.fm-market-board { display: flex; flex-direction: column; gap: 8px; }
.fm-tide-banner {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  padding: 8px 14px; border-radius: 12px;
  background: linear-gradient(90deg, rgba(245, 158, 11, 0.24), rgba(234, 88, 12, 0.16));
  border: 1px solid rgba(251, 191, 36, 0.52);
  color: #fef3c7; font-size: 12.5px;
}
.fm-tide-timer {
  padding: 2px 8px; border-radius: 999px; background: rgba(15, 23, 42, 0.65);
  font-weight: 800; font-size: 11.5px; color: #fde047;
}
.fm-hot-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap;
  padding: 8px 12px; border-radius: 13px;
  background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(251, 146, 60, 0.28);
}
.fm-hot-left { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.fm-hot-tag {
  padding: 3px 9px; border-radius: 999px; font-size: 10.5px; font-weight: 900;
  background: linear-gradient(135deg, rgba(249, 115, 22, 0.28), rgba(239, 68, 68, 0.24));
  border: 1px solid rgba(251, 146, 60, 0.5); color: #fed7aa;
}
.fm-hot-chips { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.fm-hot-chip {
  display: inline-flex; align-items: center; gap: 5px;
  padding: 4px 9px; border-radius: 999px;
  background: rgba(30, 41, 59, 0.72); border: 1px solid rgba(148, 163, 184, 0.24);
  color: #cbd5e1; font-size: 11.5px; cursor: default;
}
.fm-hot-chip.has-fish {
  cursor: pointer; border-color: rgba(251, 146, 60, 0.6);
  background: rgba(234, 88, 12, 0.22); color: #ffedd5;
}
.fm-hot-chip.has-fish:hover { filter: brightness(1.12); }
.fm-hot-chip em { font-style: normal; font-weight: 900; color: #fb923c; }
.fm-hot-chip i {
  font-style: normal; font-size: 10px; font-weight: 900;
  padding: 1px 5px; border-radius: 999px; background: #ea580c; color: #fff;
}
.fm-hot-clock { font-size: 11.5px; font-weight: 700; color: #94a3b8; }

/* 2-Column Desk Split */
.fm-split {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 316px;
  gap: 14px;
  align-items: start;
}
@media (max-width: 900px) {
  .fm-split { grid-template-columns: 1fr; }
  .fm-desk { position: static; order: -1; }
}

/* Left Catalog */
.fm-catalog { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.fm-toolbar {
  display: flex; flex-direction: column; gap: 8px;
  padding: 10px 12px; border-radius: 14px;
  background: rgba(15, 23, 42, 0.65); border: 1px solid rgba(148, 163, 184, 0.18);
}
.fm-pills { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.fm-pill {
  padding: 5px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 800;
  border: 1px solid rgba(148, 163, 184, 0.24); background: rgba(30, 41, 59, 0.66);
  color: #cbd5e1; cursor: pointer; transition: all 0.14s ease;
}
.fm-pill:hover { border-color: rgba(103, 232, 249, 0.5); color: #f8fafc; }
.fm-pill.on {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.34), rgba(20, 184, 166, 0.28));
  border-color: rgba(103, 232, 249, 0.72); color: #ecfeff;
}
.fm-sort-row {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap;
}
.fm-sorts { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; }
.fm-sort {
  padding: 4px 9px; border-radius: 8px; font-size: 11px; font-weight: 700;
  border: 1px solid rgba(148, 163, 184, 0.2); background: rgba(15, 23, 42, 0.68);
  color: #94a3b8; cursor: pointer;
}
.fm-sort.on { background: rgba(250, 204, 21, 0.18); border-color: rgba(250, 204, 21, 0.5); color: #fef08a; }
.fm-sel-all-btn {
  padding: 4px 10px; border-radius: 8px; font-size: 11.2px; font-weight: 800;
  border: 1px solid rgba(52, 211, 153, 0.45); background: rgba(16, 185, 129, 0.16);
  color: #a7f3d0; cursor: pointer;
}
.fm-sel-all-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.fm-sel-all-btn:not(:disabled):hover { background: rgba(16, 185, 129, 0.28); }

.fm-empty {
  padding: 36px 20px; border-radius: 16px; text-align: center;
  background: rgba(15, 23, 42, 0.58); border: 1px dashed rgba(148, 163, 184, 0.26);
}
.fm-empty-ico { font-size: 34px; display: block; margin-bottom: 6px; }
.fm-empty b { font-size: 14px; color: #f8fafc; }
.fm-empty p { margin: 5px 0 0; font-size: 12px; color: #94a3b8; }

.fm-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(186px, 1fr));
  gap: 9px;
}
.fm-card {
  position: relative; display: flex; flex-direction: column; gap: 6px;
  padding: 9px; border-radius: 14px; cursor: pointer;
  background: linear-gradient(180deg, rgba(15, 23, 42, 0.88), rgba(9, 15, 30, 0.94));
  border: 1.5px solid rgba(148, 163, 184, 0.22);
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}
.fm-card:hover { transform: translateY(-2px); border-color: rgba(103, 232, 249, 0.45); }
.fm-card.is-selected {
  background: linear-gradient(180deg, rgba(6, 78, 59, 0.36), rgba(9, 19, 34, 0.96));
  box-shadow: 0 0 0 1px rgba(52, 211, 153, 0.45), 0 8px 20px rgba(16, 185, 129, 0.18);
}
.fm-card.is-locked { opacity: 0.78; cursor: default; }
.fm-card-top { display: flex; align-items: center; justify-content: space-between; gap: 4px; }
.fm-rar {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 7px; border-radius: 999px; font-size: 10px; font-weight: 800;
  border: 1px solid; background: rgba(2, 6, 23, 0.55);
}
.fm-rar i { width: 6px; height: 6px; border-radius: 50%; display: inline-block; }
.fm-card-badges { display: flex; align-items: center; gap: 4px; }
.fm-b {
  font-size: 10px; font-weight: 800; padding: 1.5px 5px; border-radius: 6px;
  background: rgba(30, 41, 59, 0.8); color: #e2e8f0;
}
.fm-b.hot { background: rgba(234, 88, 12, 0.28); color: #fdba74; }
.fm-b.king { background: rgba(234, 179, 8, 0.26); color: #fde047; }
.fm-check {
  width: 18px; height: 18px; border-radius: 6px;
  border: 1.5px solid rgba(148, 163, 184, 0.5); background: rgba(15, 23, 42, 0.8);
  display: grid; place-items: center; font-size: 11px; font-weight: 900; color: #052e16;
}
.fm-check.on { background: #34d399; border-color: #6ee7b7; }
.fm-art {
  position: relative; height: 74px; border-radius: 10px;
  display: grid; place-items: center; overflow: hidden;
  background: radial-gradient(circle at 50% 50%, rgba(14, 165, 233, 0.14), rgba(2, 6, 23, 0.55));
}
.fm-art-mut { position: absolute; bottom: 3px; left: 4px; z-index: 2; }
.fm-info { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.fm-name {
  margin: 0; font-size: 12.6px; font-weight: 800; color: #f8fafc;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.fm-meta {
  display: flex; align-items: center; justify-content: space-between; gap: 4px;
  font-size: 11px; color: #94a3b8;
}
.fm-price { display: inline-flex; align-items: center; gap: 4px; font-variant-numeric: tabular-nums; }
.fm-bonus-pct {
  font-style: normal; font-size: 9.5px; font-weight: 900;
  padding: 1px 4px; border-radius: 5px; background: rgba(245, 158, 11, 0.22); color: #fde047;
}
.fm-card-foot { display: flex; align-items: center; gap: 5px; margin-top: 2px; }
.fm-ico-btn {
  width: 28px; height: 28px; border-radius: 8px; flex-shrink: 0;
  border: 1px solid rgba(148, 163, 184, 0.24); background: rgba(30, 41, 59, 0.76);
  display: grid; place-items: center; font-size: 12.5px; cursor: pointer;
}
.fm-ico-btn:hover { border-color: rgba(125, 211, 252, 0.55); background: rgba(51, 65, 85, 0.9); }
.fm-ico-btn.locked { border-color: rgba(250, 204, 21, 0.52); background: rgba(180, 83, 9, 0.28); }
.fm-sell-one {
  flex: 1; height: 28px; border-radius: 8px; border: 1px solid rgba(52, 211, 153, 0.45);
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.26), rgba(5, 150, 105, 0.34));
  color: #d1fae5; font-size: 11.5px; font-weight: 800; cursor: pointer;
}
.fm-sell-one:hover:not(:disabled) { filter: brightness(1.15); }
.fm-sell-one:disabled { opacity: 0.45; cursor: not-allowed; border-color: rgba(148, 163, 184, 0.2); background: rgba(30, 41, 59, 0.5); color: #94a3b8; }

/* Right Desk (Sticky Counter) */
.fm-desk {
  position: sticky; top: 0;
  display: flex; flex-direction: column; gap: 10px;
}
.fm-desk-card {
  padding: 13px; border-radius: 16px;
  background: linear-gradient(180deg, rgba(15, 26, 48, 0.94), rgba(8, 15, 30, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.22);
  display: flex; flex-direction: column; gap: 10px;
}
.fm-desk-card.scale { border-color: rgba(52, 211, 153, 0.42); }
.fm-desk-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.fm-desk-head h3 { margin: 0; font-size: 13.5px; font-weight: 900; color: #f8fafc; }
.fm-desk-sub { font-size: 11px; font-weight: 700; color: #94a3b8; }
.fm-clear-btn {
  padding: 3px 8px; border-radius: 8px; font-size: 10.8px; font-weight: 800;
  border: 1px solid rgba(248, 113, 113, 0.4); background: rgba(127, 29, 29, 0.26);
  color: #fecaca; cursor: pointer;
}
.fm-desk-hint { margin: 0; font-size: 12px; line-height: 1.48; color: #94a3b8; }
.fm-scale-metrics {
  display: grid; grid-template-columns: 1fr 1fr; gap: 7px;
}
.fm-scale-metrics > div {
  padding: 7px 9px; border-radius: 10px; background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.16);
  display: flex; flex-direction: column; gap: 2px;
}
.fm-scale-metrics span { font-size: 10.5px; color: #94a3b8; }
.fm-scale-metrics b { font-size: 13.5px; color: #f8fafc; font-variant-numeric: tabular-nums; }
.fm-scale-total {
  display: flex; align-items: center; justify-content: space-between; gap: 8px;
  padding: 9px 11px; border-radius: 11px;
  background: rgba(16, 185, 129, 0.14); border: 1px solid rgba(52, 211, 153, 0.36);
}
.fm-scale-total span { font-size: 11.5px; font-weight: 700; color: #a7f3d0; }
.fm-scale-total > div { display: flex; gap: 6px; font-size: 14px; font-weight: 900; }
.fm-confirm-basket {
  width: 100%; padding: 10px 12px; border-radius: 11px; border: none; cursor: pointer;
  background: linear-gradient(135deg, #10b981, #059669);
  color: #ecfdf5; font-size: 13px; font-weight: 900;
  box-shadow: 0 6px 18px rgba(16, 185, 129, 0.32);
}
.fm-confirm-basket:hover { filter: brightness(1.08); }

.fm-bulk-stack { display: flex; flex-direction: column; gap: 7px; }
.fm-tier-btn {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; text-align: left;
  padding: 9px 11px; border-radius: 11px; border: 1px solid; cursor: pointer;
  transition: transform 0.12s ease, filter 0.12s ease;
}
.fm-tier-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.fm-tier-btn:not(:disabled):hover { transform: translateY(-1px); filter: brightness(1.1); }
.fm-tier-btn > div { display: flex; flex-direction: column; gap: 1px; }
.fm-tier-btn b { font-size: 12.2px; }
.fm-tier-btn small { font-size: 10.2px; opacity: 0.78; }
.fm-tier-val { display: flex; flex-direction: column; align-items: flex-end; gap: 1px; font-variant-numeric: tabular-nums; }
.fm-tier-val b { font-size: 11px; opacity: 0.9; }
.fm-tier-val em { font-style: normal; font-size: 12px; font-weight: 900; color: #fde047; }
.fm-tier-btn.safe { background: rgba(16, 185, 129, 0.16); border-color: rgba(52, 211, 153, 0.42); color: #d1fae5; }
.fm-tier-btn.rare { background: rgba(14, 165, 233, 0.16); border-color: rgba(56, 189, 248, 0.42); color: #e0f2fe; }
.fm-tier-btn.all { background: rgba(234, 88, 12, 0.18); border-color: rgba(251, 146, 60, 0.46); color: #ffedd5; }

.fm-lock-all-btn {
  width: 100%; padding: 9px 11px; border-radius: 10px; cursor: pointer;
  border: 1px solid rgba(250, 204, 21, 0.45); background: rgba(245, 158, 11, 0.16);
  color: #fef3c7; font-size: 12px; font-weight: 800;
}
.fm-lock-all-btn:disabled { opacity: 0.42; cursor: not-allowed; }
.fm-bag-link-btn {
  width: 100%; padding: 8px 11px; border-radius: 10px; cursor: pointer;
  border: 1px solid rgba(148, 163, 184, 0.28); background: rgba(30, 41, 59, 0.64);
  color: #cbd5e1; font-size: 11.8px; font-weight: 800;
}
.fm-bag-link-btn:hover { border-color: rgba(125, 211, 252, 0.5); color: #f8fafc; }

/* Appraise Modal */
.fm-modal-backdrop {
  position: fixed; inset: 0; z-index: 80;
  background: rgba(2, 6, 23, 0.82);
  display: grid; place-items: center;
  padding:
    calc(12px + env(safe-area-inset-top))
    calc(12px + env(safe-area-inset-right))
    calc(12px + env(safe-area-inset-bottom))
    calc(12px + env(safe-area-inset-left));
}
.fm-appraise-modal {
  width: min(460px, 100%);
  max-height: calc(92dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  padding: 16px; border-radius: 18px;
  background: linear-gradient(180deg, rgba(12, 22, 44, 0.98), rgba(7, 13, 28, 0.99));
  border: 1.5px solid rgba(56, 189, 248, 0.44);
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.72);
  display: flex; flex-direction: column; gap: 12px;
}
.fm-appraise-head { display: flex; align-items: center; justify-content: space-between; }
.fm-appraise-head h3 { margin: 0; font-size: 15px; font-weight: 900; color: #fef3c7; }
.fm-modal-close {
  width: 30px; height: 30px; border-radius: 50%; border: 1px solid rgba(148, 163, 184, 0.35);
  background: rgba(15, 23, 42, 0.9); color: #e2e8f0; cursor: pointer; font-weight: 900;
}
.fm-appraise-stage {
  position: relative; padding: 14px 12px 10px; border-radius: 14px;
  border: 1.5px solid; background: radial-gradient(circle at 50% 45%, rgba(14, 165, 233, 0.16), rgba(2, 6, 23, 0.7));
  display: flex; flex-direction: column; align-items: center; gap: 8px; overflow: hidden;
}
.fm-appraise-stage.is-improved { box-shadow: 0 0 26px rgba(52, 211, 153, 0.35); }
.fm-appraise-badges { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; justify-content: center; }
.fm-zone-tag {
  padding: 2px 8px; border-radius: 999px; font-size: 10.5px; font-weight: 800;
  background: rgba(30, 41, 59, 0.8); color: #cbd5e1;
}
.fm-appraise-stats h4 { margin: 0 0 8px; text-align: center; font-size: 15px; color: #f8fafc; }
.fm-appraise-metrics { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.fm-appraise-metrics > div {
  padding: 8px; border-radius: 10px; text-align: center;
  background: rgba(15, 23, 42, 0.72); border: 1px solid rgba(148, 163, 184, 0.16);
  display: flex; flex-direction: column; gap: 2px;
}
.fm-appraise-metrics span { font-size: 10.5px; color: #94a3b8; }
.fm-appraise-metrics b { font-size: 12.8px; color: #f8fafc; }
.fm-appraise-result {
  padding: 10px 12px; border-radius: 11px; font-size: 12px;
  border: 1px solid rgba(148, 163, 184, 0.25); background: rgba(30, 41, 59, 0.6);
}
.fm-appraise-result.good { border-color: rgba(52, 211, 153, 0.55); background: rgba(6, 78, 59, 0.32); }
.fm-appraise-res-row { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.fm-appraise-res-row em { font-style: normal; font-weight: 800; }
.fm-appraise-res-row em.up { color: #34d399; }
.fm-appraise-res-row em.down { color: #f87171; }
.fm-appraise-mut-pop { margin-top: 6px; font-weight: 900; color: #fde047; text-align: center; }
.fm-appraise-note { margin: 0; font-size: 11.5px; color: #94a3b8; text-align: center; }
.fm-appraise-foot { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.fm-appraise-wallet { font-size: 12.2px; color: #cbd5e1; }
.fm-appraise-btns { display: flex; gap: 8px; }
.fm-btn-ghost {
  padding: 8px 13px; border-radius: 10px; border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(30, 41, 59, 0.72); color: #e2e8f0; font-weight: 800; cursor: pointer;
}
.fm-btn-go {
  padding: 8px 14px; border-radius: 10px; border: none;
  background: linear-gradient(135deg, #0ea5e9, #14b8a6); color: #fff; font-weight: 900; cursor: pointer;
}
.fm-btn-go:disabled { opacity: 0.45; cursor: not-allowed; }

@media (max-width: 560px) {
  .fm-header { padding: 10px 12px; gap: 8px; }
  .fm-avatar { width: 38px; height: 38px; font-size: 20px; }
  .fm-brand-copy h2 { font-size: 14.8px; }
  .fm-cur { padding: 4px 8px; font-size: 11.4px; }
  .fm-pills {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    touch-action: pan-x;
    -webkit-overflow-scrolling: touch;
    padding-bottom: 2px;
  }
  .fm-pills::-webkit-scrollbar { display: none; }
  .fm-pill { flex-shrink: 0; min-height: 34px; padding: 5px 11px; }
  .fm-sort, .fm-sel-all-btn, .fm-clear-btn { min-height: 32px; padding: 4px 10px; }
  .fm-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 7px; }
  .fm-card { padding: 7px; gap: 5px; }
  .fm-art { height: 64px; }
  .fm-ico-btn { width: 34px; height: 34px; font-size: 14px; }
  .fm-sell-one { height: 34px; font-size: 11px; }
  .fm-modal-close { width: 36px; height: 36px; }
  .fm-appraise-modal { padding: 13px; gap: 9px; }
}
@media (max-height: 500px) and (min-width: 600px) {
  .fm-split { grid-template-columns: minmax(0, 1fr) 244px; gap: 10px; }
  .fm-desk { position: sticky; top: 0; order: 0; }
  .fm-grid { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 7px; }
  .fm-appraise-modal { padding: 11px 13px; gap: 8px; }
  .fm-appraise-stage { padding: 9px 10px 7px; }
  .fm-modal-close { width: 34px; height: 34px; }
}
@media (pointer: coarse) {
  .fm-hot-chip, .fm-pill, .fm-sort, .fm-sel-all-btn { min-height: 32px; }
  .fm-ico-btn { width: 34px; height: 34px; }
  .fm-sell-one { min-height: 34px; }
  .fm-modal-close { width: 36px; height: 36px; }
}
`;
