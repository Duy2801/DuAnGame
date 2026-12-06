import { useMemo, useState } from 'react';
import { FishVisual } from '../art/fishArt';
import { BUFF_INFO } from '../game/config/buffs';
import {
  getDailyHotFish,
  SEAFOOD_RECIPES,
  mapLabel,
} from '../game/config/fishingFeatures';
import { ZONE_BY_ID } from '../game/config/fishingZones';
import { EVENT_ZONE_TELEPORT, getGoldenTideStatus } from '../game/config/events';
import { activeBuffs } from '../game/logic/buffs';
import {
  cookSeafoodDish,
  eatSeafoodDish,
  ensureFishOrders,
  findMatchingFishForOrder,
  findMatchingFishForRecipe,
  fulfillFishOrder,
  skipFishOrder,
} from '../game/logic/fishingFeatures';
import { effectiveFishSellGold } from '../game/logic/life';
import { fmt } from '../game/utils';
import { pushAll } from '../services/online';
import { useGame } from '../store';
import { bus } from '../world/bus';
import type { TownMapId } from '../world/map';
import { sfx } from '../world/sfx';

type KitchenTab = 'kitchen' | 'orders' | 'hotmarket';

const TIER_COLORS: Record<string, string> = {
  N: '#94a3b8',
  R: '#38bdf8',
  SR: '#c084fc',
  SSR: '#facc15',
};

const fmtMinSec = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
};

/** 🍣 Quán Sushi Ven Hồ · Đơn Hàng Dân Làng · Chợ Cá HOT (lấy cảm hứng từ Dave the Diver & Stardew Valley) */
export function KitchenOrdersView({ onClose }: { onClose?: () => void }) {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);
  const [tab, setTab] = useState<KitchenTab>('kitchen');

  const bag = g.fishing?.fishBag ?? [];
  const cookedDishes = g.cookedDishes ?? {};
  const liveBuffs = activeBuffs(g, now);
  const hotMarket = useMemo(() => getDailyHotFish(now), [Math.floor(now / 60_000)]);
  const goldenTide = getGoldenTideStatus(now);

  // Khởi tạo danh sách 4 đơn hàng hiển thị (không mutate state trong render)
  const orders = useMemo(() => {
    const cur = (g.fishOrders ?? []).filter((o) => o && o.expiresAt > now);
    if (cur.length >= 4) return cur;
    const draft = structuredClone(g);
    return ensureFishOrders(draft, now);
  }, [g.fishOrders, g.player.level, Math.floor(now / 30_000)]);

  const readyOrderCount = useMemo(
    () => orders.filter((o) => findMatchingFishForOrder(g, o).length >= o.req.count).length,
    [orders, bag],
  );

  const hotFishInBag = useMemo(
    () => bag.filter((f) => Boolean(hotMarket.byId[f.id])),
    [bag, hotMarket],
  );

  const handleCook = (recipeId: string, eatNow: boolean) => {
    const res = apply((st, t) => cookSeafoodDish(st, recipeId, eatNow, t));
    if (!res) return;
    if (res.ok) {
      sfx.cookSizzle();
      useGame.getState().saveNow();
      void pushAll();
      toast(res.msg, 'ok');
    } else {
      sfx.click();
      toast(res.msg, 'err');
    }
  };

  const handleEat = (recipeId: string) => {
    const res = apply((st, t) => eatSeafoodDish(st, recipeId, t));
    if (!res) return;
    if (res.ok) {
      sfx.levelUp();
      useGame.getState().saveNow();
      void pushAll();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  const handleFulfillOrder = (orderId: string) => {
    // Đảm bảo danh sách đơn đã được ghi vào state trước khi giao
    const res = apply((st, t) => {
      ensureFishOrders(st, t);
      const exists = st.fishOrders?.some((o) => o.id === orderId);
      const targetId = exists ? orderId : st.fishOrders?.[0]?.id ?? orderId;
      return fulfillFishOrder(st, targetId, t);
    });
    if (!res) return;
    if (res.ok) {
      sfx.treasureChest();
      useGame.getState().saveNow();
      void pushAll();
      toast(res.msg, 'ok');
    } else {
      toast(res.msg, 'err');
    }
  };

  const handleSkipOrder = (orderId: string) => {
    const res = apply((st, t) => {
      ensureFishOrders(st, t);
      return skipFishOrder(st, orderId, t);
    });
    if (res?.ok) {
      sfx.click();
      useGame.getState().saveNow();
      toast(res.msg);
    }
  };

  const goToFishMarket = () => {
    sfx.open();
    bus.emit('panel', 'fishmarket');
  };

  const warpToZone = (zoneId: number) => {
    const z = ZONE_BY_ID[zoneId];
    if (!z) return;
    const dest = EVENT_ZONE_TELEPORT(zoneId);
    sfx.open();
    onClose?.();
    bus.emit('teleport', { map: dest.map as TownMapId, x: dest.x, y: dest.y });
    toast(`🚀 Đang tới ${mapLabel(z.mapId)} để săn cá tại ${z.name}!`);
  };

  return (
    <div className="ko-wrap">
      <style>{KITCHEN_ORDERS_CSS}</style>

      {/* Top Hero Header & Live Buffs Strip */}
      <div className="ko-hero">
        <div className="ko-hero-copy">
          <div className="ko-eyebrow">QUÁN SUSHI VEN HỒ &amp; CHỢ CÁ SỐNG</div>
          <h2>🍣 Chế Biến Hải Sản · Giao Đơn Dân Làng · Săn Giá HOT</h2>
          <p>
            Biến cá trong giỏ (<b>{bag.length}</b> con) thành món ngon tăng lực câu cá, giao đơn hàng nhận <b>×2 Vàng + 🐚 Sò + 💎 KC</b>, hoặc chốt lời cá <b>🔥 HOT</b>!
          </p>
        </div>
        <div className="ko-wallet">
          <span>🪙 <b>{fmt(g.gold)}</b></span>
          <span>🐚 <b>{fmt(g.shells ?? 0)}</b></span>
          <span>💎 <b>{fmt(g.gems)}</b></span>
        </div>
      </div>

      {liveBuffs.length > 0 && (
        <div className="ko-active-buffs">
          <span className="ko-buff-label">✨ Hiệu ứng đang bật:</span>
          {liveBuffs.map(([id, b]) => {
            const info = BUFF_INFO[id];
            return (
              <span key={id} className="ko-buff-chip">
                {info.emoji} <b>{info.name}</b> {info.desc(b.value)} · ⏱ {fmtMinSec(b.until - now)}
              </span>
            );
          })}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="ko-tabs">
        <button type="button" className={tab === 'kitchen' ? 'active' : ''} onClick={() => { sfx.click(); setTab('kitchen'); }}>
          🍳 Bếp Hải Sản &amp; Sushi ({SEAFOOD_RECIPES.length})
        </button>
        <button type="button" className={tab === 'orders' ? 'active' : ''} onClick={() => { sfx.click(); setTab('orders'); }}>
          📋 Đơn Hàng Dân Làng ({orders.length})
          {readyOrderCount > 0 && <span className="ko-badge ok">{readyOrderCount} sẵn sàng</span>}
        </button>
        <button type="button" className={tab === 'hotmarket' ? 'active' : ''} onClick={() => { sfx.click(); setTab('hotmarket'); }}>
          🔥 Cá HOT Chợ Nổi (×1.45)
          {hotFishInBag.length > 0 && <span className="ko-badge hot">{hotFishInBag.length} trong giỏ</span>}
        </button>
      </div>

      {/* TAB 1: BẾP HẢI SẢN & QUÁN SUSHI */}
      {tab === 'kitchen' && (
        <div className="ko-grid">
          {SEAFOOD_RECIPES.map((rec) => {
            const matches = findMatchingFishForRecipe(g, rec.id);
            const canCook = matches.length >= rec.req.count;
            const ownedCount = cookedDishes[rec.id] ?? 0;
            const bInfo = BUFF_INFO[rec.buff.id];
            const tCol = TIER_COLORS[rec.tier] ?? '#94a3b8';

            return (
              <div key={rec.id} className={`ko-card ${canCook ? 'ready' : ''}`} style={{ borderColor: `${tCol}55` }}>
                <div className="ko-card-top">
                  <div className="ko-dish-ico" style={{ borderColor: `${tCol}88` }}>{rec.emoji}</div>
                  <div className="ko-dish-meta">
                    <div className="ko-dish-title">
                      <b>{rec.name}</b>
                      <span className="ko-tier" style={{ color: tCol, borderColor: `${tCol}66` }}>{rec.tier}</span>
                    </div>
                    <p className="ko-dish-desc">{rec.desc}</p>
                  </div>
                </div>

                <div className="ko-buff-box">
                  <span>{bInfo.emoji} <b>{bInfo.name}</b>: {bInfo.desc(rec.buff.value)}</span>
                  <span className="ko-dur">⏱ {rec.buff.min} phút</span>
                </div>

                <div className="ko-req-row">
                  <span>
                    🐟 Nguyên liệu phù hợp:{' '}
                    <b style={{ color: canCook ? '#6ee7b7' : '#fca5a5' }}>
                      {matches.length}/{rec.req.count}
                    </b>
                  </span>
                  {ownedCount > 0 && <span className="ko-pantry-chip">🎒 Đang có ×{ownedCount}</span>}
                </div>

                <div className="ko-card-actions">
                  <button
                    type="button"
                    className="ko-btn primary"
                    disabled={!canCook}
                    onClick={() => handleCook(rec.id, true)}
                    title="Chế biến bằng cá chưa khóa giá thấp nhất và ăn ngay để nhận buff!"
                  >
                    😋 Nấu &amp; Ăn Ngay
                  </button>
                  <button
                    type="button"
                    className="ko-btn secondary"
                    disabled={!canCook}
                    onClick={() => handleCook(rec.id, false)}
                    title="Nấu và cất vào hộp đồ ăn"
                  >
                    🍳 Nấu (+1)
                  </button>
                  {ownedCount > 0 && (
                    <button
                      type="button"
                      className="ko-btn eat"
                      onClick={() => handleEat(rec.id)}
                    >
                      ✨ Ăn (×{ownedCount})
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: ĐƠN HÀNG DÂN LÀNG */}
      {tab === 'orders' && (
        <div className="ko-orders-grid">
          {orders.map((ord) => {
            const matches = findMatchingFishForOrder(g, ord);
            const canDeliver = matches.length >= ord.req.count;
            const baseSum = matches.slice(0, ord.req.count).reduce((s, f) => s + (f.priceGold || 0), 0);
            const payoutGold = canDeliver ? Math.max(ord.rewardGold, Math.round(baseSum * 1.45)) : ord.rewardGold;
            const skipLeftSec = Math.max(0, Math.ceil(((g.orderSkipUntil ?? 0) - now) / 1000));

            return (
              <div key={ord.id} className={`ko-order-card ${canDeliver ? 'ready' : ''}`}>
                <div className="ko-order-head">
                  <div className="ko-npc-avatar">{ord.npcEmoji}</div>
                  <div className="ko-order-meta">
                    <span className="ko-npc-name">{ord.npcName}</span>
                    <h3>{ord.title}</h3>
                  </div>
                  <span className="ko-order-timer">⏱ {fmtMinSec(ord.expiresAt - now)}</span>
                </div>

                <p className="ko-order-desc">{ord.desc}</p>

                <div className="ko-order-progress">
                  <div className="ko-prog-label">
                    <span>🐟 Cá phù hợp (chưa khóa)</span>
                    <b style={{ color: canDeliver ? '#6ee7b7' : '#fde047' }}>
                      {Math.min(matches.length, ord.req.count)} / {ord.req.count}
                    </b>
                  </div>
                  <div className="ko-prog-bar">
                    <div
                      style={{
                        width: `${Math.min(100, Math.round((matches.length / Math.max(1, ord.req.count)) * 100))}%`,
                        background: canDeliver
                          ? 'linear-gradient(90deg, #10b981, #34d399)'
                          : 'linear-gradient(90deg, #f59e0b, #fde047)',
                      }}
                    />
                  </div>
                </div>

                <div className="ko-order-rewards">
                  <span className="rw gold">🪙 +{fmt(payoutGold)}</span>
                  <span className="rw shell">🐚 +{ord.rewardShells}</span>
                  {ord.rewardGems > 0 && <span className="rw gem">💎 +{ord.rewardGems}</span>}
                </div>

                <div className="ko-card-actions">
                  <button
                    type="button"
                    className="ko-btn primary"
                    disabled={!canDeliver}
                    onClick={() => handleFulfillOrder(ord.id)}
                  >
                    {canDeliver ? '✅ Giao Đơn Nhận Thưởng!' : '⏳ Chưa Đủ Cá Phù Hợp'}
                  </button>
                  <button
                    type="button"
                    className="ko-btn ghost"
                    disabled={skipLeftSec > 0}
                    onClick={() => handleSkipOrder(ord.id)}
                    title={skipLeftSec > 0 ? `Hồi chiêu đổi đơn còn ${skipLeftSec}s` : 'Đổi sang đơn hàng khác (hồi chiêu 90s)'}
                  >
                    {skipLeftSec > 0 ? `⏳ ${skipLeftSec}s` : '🔄 Đổi đơn'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: CÁ HOT CHỢ NỔI */}
      {tab === 'hotmarket' && (
        <div className="ko-hot-wrap">
          <div className="ko-hot-banner">
            <div>
              <b>🔥 BẢNG GIÁ CÁ HOT CHỢ NỔI</b>
              <span>
                4 loài cá đang được thương lái săn lùng giá <b>×1.28 – ×1.45</b>! Đổi danh sách sau <b>⏱ {fmtMinSec(hotMarket.msLeft)}</b>
                {goldenTide.active ? ` · 🪙 ĐANG CỘNG DỒN TRIỀU VÀNG +${goldenTide.bonusPct}%!` : ''}
              </span>
            </div>
          </div>

          <div className="ko-hot-grid">
            {hotMarket.offers.map(({ species, mult }) => {
              const zone = ZONE_BY_ID[species.zoneId];
              const owned = bag.filter((f) => f.id === species.id && !f.locked);
              return (
                <div key={species.id} className="ko-hot-card">
                  <div className="ko-hot-badge">🔥 ×{mult.toFixed(2)} GIÁ</div>
                  <div className="ko-hot-art">
                    <FishVisual fish={{ id: species.id, name: species.name, rarity: species.rarity as any }} width={112} height={64} animated={false} />
                  </div>
                  <h4>{species.emoji} {species.name}</h4>
                  <div className="ko-hot-loc">
                    {zone ? `${zone.emoji} V${zone.id} · ${zone.name} (${mapLabel(zone.mapId)})` : '🌸 Cá Theo Mùa'}
                  </div>
                  <div className="ko-hot-actions">
                    {zone && (
                      <button type="button" className="ko-btn secondary" onClick={() => warpToZone(zone.id)}>
                        🚀 Tới Vùng Săn
                      </button>
                    )}
                    {owned.length > 0 ? (
                      <button
                        type="button"
                        className="ko-btn primary"
                        onClick={goToFishMarket}
                        title={`Có ${owned.length} con trong giỏ (ước tính +${fmt(effectiveFishSellGold(owned[0], now, g).finalGold)}/con) — Tới Chợ Cá Cô Tư để bán`}
                      >
                        🐟 Chợ Cá bán (×{owned.length}) →
                      </button>
                    ) : (
                      <span className="ko-hot-empty">Chưa có trong giỏ</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

const KITCHEN_ORDERS_CSS = `
.ko-wrap {
  display: flex;
  flex-direction: column;
  gap: 14px;
  color: #e2e8f0;
}
.ko-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 14px 16px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.16), rgba(14, 165, 233, 0.12) 55%, rgba(15, 23, 42, 0.8));
  border: 1px solid rgba(250, 204, 21, 0.3);
}
.ko-eyebrow {
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.16em;
  color: #fde047;
  margin-bottom: 3px;
}
.ko-hero-copy h2 {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 900;
  color: #fffbeb;
}
.ko-hero-copy p {
  margin: 0;
  font-size: 12.5px;
  color: #cbd5e1;
}
.ko-wallet {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(2, 8, 22, 0.65);
  border: 1px solid rgba(250, 204, 21, 0.28);
  font-size: 13px;
}
.ko-active-buffs {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: 12px;
  background: rgba(16, 185, 129, 0.12);
  border: 1px solid rgba(52, 211, 153, 0.38);
  font-size: 12px;
}
.ko-buff-label {
  font-weight: 800;
  color: #6ee7b7;
}
.ko-buff-chip {
  padding: 3px 9px;
  border-radius: 99px;
  background: rgba(4, 20, 32, 0.72);
  border: 1px solid rgba(52, 211, 153, 0.45);
  color: #ecfdf5;
  font-size: 11.5px;
}
.ko-tabs {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.ko-tabs button {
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
  transition: all 0.15s ease;
}
.ko-tabs button.active {
  background: linear-gradient(135deg, rgba(250, 204, 21, 0.24), rgba(245, 158, 11, 0.16));
  border-color: rgba(250, 204, 21, 0.72);
  color: #fef9c3;
  box-shadow: 0 4px 16px rgba(250, 204, 21, 0.16);
}
.ko-badge {
  font-size: 10.5px;
  padding: 1px 7px;
  border-radius: 99px;
  font-weight: 900;
}
.ko-badge.ok {
  background: #10b981;
  color: #022c22;
}
.ko-badge.hot {
  background: #f97316;
  color: #fff7ed;
}
.ko-grid,
.ko-orders-grid,
.ko-hot-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr));
  gap: 12px;
}
.ko-card,
.ko-order-card,
.ko-hot-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 16px;
  background: linear-gradient(165deg, rgba(15, 26, 48, 0.92), rgba(7, 14, 28, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.24);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.32);
}
.ko-card.ready,
.ko-order-card.ready {
  border-color: rgba(52, 211, 153, 0.65);
  box-shadow: 0 0 18px rgba(16, 185, 129, 0.16);
}
.ko-card-top,
.ko-order-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}
.ko-dish-ico,
.ko-npc-avatar {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  font-size: 24px;
  background: rgba(2, 10, 24, 0.72);
  border: 1.5px solid rgba(250, 204, 21, 0.42);
  flex-shrink: 0;
}
.ko-dish-meta,
.ko-order-meta {
  flex: 1;
  min-width: 0;
}
.ko-dish-title {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 14px;
  color: #fffbeb;
}
.ko-tier {
  font-size: 9.5px;
  font-weight: 900;
  padding: 1px 6px;
  border-radius: 6px;
  border: 1px solid;
}
.ko-dish-desc,
.ko-order-desc {
  margin: 3px 0 0;
  font-size: 12px;
  color: #94a3b8;
  line-height: 1.45;
}
.ko-buff-box {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 10px;
  background: rgba(14, 165, 233, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.28);
  font-size: 12px;
  color: #e0f2fe;
}
.ko-dur {
  font-weight: 800;
  color: #fde047;
  white-space: nowrap;
}
.ko-req-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: #cbd5e1;
}
.ko-pantry-chip {
  font-size: 11px;
  font-weight: 800;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.2);
  border: 1px solid rgba(250, 204, 21, 0.45);
  padding: 1px 8px;
  border-radius: 99px;
}
.ko-card-actions {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
  margin-top: auto;
}
.ko-btn {
  flex: 1;
  min-width: 90px;
  padding: 8px 11px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
  border: 1px solid transparent;
  transition: transform 0.12s ease, filter 0.15s ease;
}
.ko-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.08);
}
.ko-btn:disabled {
  opacity: 0.62;
  cursor: not-allowed;
  filter: grayscale(0.25);
}
.ko-btn.primary {
  background: linear-gradient(135deg, #fbbf24, #eab308) !important;
  color: #1c1002 !important;
  text-shadow: none !important;
  border-color: #fef08a !important;
}
.ko-btn.primary:disabled {
  background: rgba(51, 65, 85, 0.82) !important;
  color: #cbd5e1 !important;
  border-color: rgba(148, 163, 184, 0.35) !important;
}
.ko-btn.secondary {
  background: rgba(14, 165, 233, 0.2);
  color: #e0f2fe;
  border-color: rgba(56, 189, 248, 0.45);
}
.ko-btn.eat {
  background: linear-gradient(135deg, #10b981, #059669);
  color: #ecfdf5;
  border-color: #6ee7b7;
}
.ko-btn.ghost {
  flex: 0 0 auto;
  background: rgba(30, 41, 59, 0.72);
  color: #cbd5e1;
  border-color: rgba(148, 163, 184, 0.3);
}
.ko-npc-name {
  font-size: 11px;
  font-weight: 800;
  color: #7dd3fc;
}
.ko-order-meta h3 {
  margin: 1px 0 0;
  font-size: 14.5px;
  font-weight: 900;
  color: #fffbeb;
}
.ko-order-timer {
  font-size: 11px;
  font-weight: 800;
  color: #fde047;
  background: rgba(0, 0, 0, 0.38);
  padding: 2px 8px;
  border-radius: 99px;
}
.ko-order-progress {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.ko-prog-label {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  color: #cbd5e1;
}
.ko-prog-bar {
  height: 7px;
  border-radius: 99px;
  background: rgba(2, 8, 22, 0.8);
  overflow: hidden;
}
.ko-prog-bar > div {
  height: 100%;
  border-radius: 99px;
  transition: width 0.25s ease;
}
.ko-order-rewards {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.ko-order-rewards .rw {
  font-size: 11.5px;
  font-weight: 900;
  padding: 3px 8px;
  border-radius: 8px;
  background: rgba(2, 10, 24, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.14);
}
.ko-order-rewards .rw.gold { color: #fde047; border-color: rgba(250, 204, 21, 0.4); }
.ko-order-rewards .rw.shell { color: #67e8f9; border-color: rgba(56, 189, 248, 0.4); }
.ko-order-rewards .rw.gem { color: #f0abfc; border-color: rgba(217, 70, 239, 0.4); }
.ko-order-rewards .rw.xp { color: #6ee7b7; border-color: rgba(52, 211, 153, 0.4); }
.ko-hot-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.ko-hot-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 15px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(234, 88, 12, 0.25), rgba(180, 83, 9, 0.18));
  border: 1px solid rgba(251, 146, 60, 0.55);
  font-size: 12.5px;
  line-height: 1.5;
}
.ko-hot-banner > div {
  display: flex;
  flex-direction: column;
  gap: 3px;
}
.ko-hot-banner b { color: #fed7aa; font-size: 13.5px; }
.ko-hot-card {
  position: relative;
  align-items: center;
  text-align: center;
}
.ko-hot-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  font-size: 10.5px;
  font-weight: 900;
  color: #fff7ed;
  background: linear-gradient(135deg, #ea580c, #dc2626);
  padding: 2px 8px;
  border-radius: 99px;
}
.ko-hot-art {
  margin-top: 8px;
}
.ko-hot-card h4 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 900;
  color: #fffbeb;
}
.ko-hot-loc {
  font-size: 11.5px;
  color: #7dd3fc;
}
.ko-hot-actions {
  display: flex;
  gap: 7px;
  width: 100%;
  margin-top: auto;
  flex-wrap: wrap;
}
.ko-hot-empty {
  flex: 1;
  font-size: 11.5px;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
}
@media (max-width: 680px) {
  .ko-hero { padding: 11px 12px; gap: 10px; }
  .ko-hero-copy h2 { font-size: 15.5px; }
  .ko-tabs {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
    padding-bottom: 2px;
  }
  .ko-tabs::-webkit-scrollbar { display: none; }
  .ko-tabs button { flex: 0 0 auto; white-space: nowrap; min-height: 38px; font-size: 12px; padding: 8px 12px; }
  .ko-order-head,
  .ko-buff-box,
  .ko-req-row { flex-wrap: wrap; gap: 6px; }
  .ko-btn { min-height: 38px; }
}
@media (max-height: 500px) {
  .ko-hero { padding: 8px 12px; }
  .ko-hero-copy p { display: none; }
  .ko-tabs { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  .ko-tabs::-webkit-scrollbar { display: none; }
  .ko-tabs button { flex: 0 0 auto; white-space: nowrap; }
}
`;
