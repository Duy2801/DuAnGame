import { useEffect, useId, useMemo, useState, type CSSProperties } from 'react';
import { NPC_LOOKS } from '../art/avatar';
import { ITEMS } from '../game/config/farm';
import {
  BAIT_BOX,
  BAIT_SHOP,
  BAITS,
  RARITY_COLOR,
  RARITY_NAME,
  RARITY_STARS,
  ROD_BOXES,
  RODS,
  getBiteTier,
  type RodDef,
  type RodRarity,
} from '../game/config/shops';
import {
  DUP_PERM_ROD_SHELLS,
  RESONANCE_MAX,
  SHELL_EXCHANGE_BY_ID,
  SHELL_EXCHANGE_RODS,
  formatPermRatePct,
  getRodShellBoxConfig,
  isGachaExclusiveRod,
  isShellExchangeableRod,
  type ShellDropAmount,
} from '../game/config/shellShop';
import { BOBBERS, REELS } from '../game/config/tackle';
import {
  CRAB_TRAP_TIERS,
  CRAB_TRAP_TIER_BY_NUM,
  RELIC_PRICES,
  ROD_ENCHANTS,
  ROD_ENCHANT_BY_ID,
  WEATHER_TOTEMS,
  enchantOddsMap,
} from '../game/config/enchants';
import { formatEventCountdown } from '../game/config/events';
import { CHUM_BUCKET_CONFIG } from '../game/config/fishingFeatures';
import { buyChumBucket } from '../game/logic/fishingFeatures';
import { migratePhase4State, migrateShellRodState } from '../game/state';
import { itemCount, spendGold, spendGems, addItem } from '../game/logic/core';
import {
  activateWeatherTotem,
  activeTackle,
  buyBait,
  buyBaitBox,
  buyBobber,
  buyEnchantRelic,
  buyReel,
  buyWeatherTotem,
  effectiveFishSellGold,
  enchantRod,
  equipBobber,
  equipReel,
  equipRod,
  exchangeRodWithShells,
  getActiveTotem,
  openRodBoxMany,
  sellAllUnlockedFish,
  upgradeCrabTrapTier,
  type BoxResult,
} from '../game/logic/life';
import type { RodEnchantId, WeatherTotemId } from '../game/types';
import type { DurationRoll, DurationStatus } from '../game/logic/shop';
import { fmt, pct } from '../game/utils';
import { useGame } from '../store';
import { pushAllDebounced } from '../services/online';
import { chestURL } from '../art/rodArt';
import {
  BaitVisual,
  BobberVisual,
  EnchantAltarArt,
  ReelVisual,
  RodEnchantBadge,
  RodVisual,
  WeatherTotemBadge,
} from '../art/fishingVisuals';
import { bus } from '../world/bus';
import {
  CHEST_SIZE,
  equip,
  loadCatalog,
  openChest,
  refreshChest,
  slotOf,
  useChest,
  useServerFishing,
  type BoxDefRow,
  type RodDefRow,
} from '../services/fishingApi';
import { AvatarView } from './AvatarView';
import { sfx } from '../world/sfx';

export { RARITY_NAME, RARITY_STARS };

function normalizeSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

export function ServerBoxGrid({
  kind,
  busy,
  onOpen,
}: {
  kind: 'rod' | 'kite';
  busy?: boolean;
  onOpen: (boxId: string, count: number) => void;
}) {
  const g = useGame((s) => s.game);
  const [boxes, setBoxes] = useState<BoxDefRow[]>([]);

  useEffect(() => {
    let unmounted = false;
    loadCatalog().then((c) => {
      if (!unmounted && c?.boxes) {
        setBoxes(c.boxes.filter((b: BoxDefRow) => b.kind === kind));
      }
    });
    return () => {
      unmounted = true;
    };
  }, [kind]);

  if (!boxes.length) {
    return <div className="gshop-empty">Đang tải danh sách hộp từ máy chủ...</div>;
  }

  return (
    <div className="chest-grid gshop-boxes">
      {boxes.map((b: BoxDefRow) => {
        const unit = b.price_gems ?? b.price_gold ?? 0;
        const cur = b.price_gems ? '💎' : '🪙';
        const money = b.price_gems ? g.gems : g.gold;
        return (
          <div key={b.id} className="chest-card cbox t2">
            {b.price_gems && <span className="vip-tag">VIP</span>}
            <div className="chest-glow" />
            <span className="cbox-art">{b.emoji}</span>
            <b>{b.name}</b>
            <OddsBar odds={b.odds} />
            <div className="odds-legend">
              {(Object.entries(b.odds) as [RodRarity, number][]).map(([r, p]) => (
                <span key={r} style={{ color: RARITY_COLOR[r] }}>
                  {r} {pct(p ?? 0)}
                </span>
              ))}
            </div>
            <div className="chest-btns">
              {[1, 10].map((n) => (
                <button
                  key={n}
                  className={`btn sm ${b.price_gems ? 'purple' : 'gold'}`}
                  disabled={busy || money < unit * n}
                  onClick={() => onOpen(b.id, n)}
                >
                  <span>{n === 1 ? 'Mở ×1' : 'Mở ×10'}</span>
                  <b>
                    {cur}
                    {fmt(unit * n)}
                  </b>
                </button>
              ))}
            </div>
            {money < unit && (
              <small className="chest-short">
                Còn thiếu {cur}
                {fmt(unit - money)}
              </small>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Cần câu theo id: ưu tiên thông số local (hình vẽ, chỉ số), thiếu thì dựng từ rod_defs của server */
export function rodDefOf(id: string, row?: RodDefRow): RodDef {
  const l = ROD_BY_ID_LOCAL[id];
  if (l) return row ? { ...l, name: row.name, emoji: row.emoji, rarity: row.rarity } : l;
  return {
    id,
    name: row?.name ?? id,
    emoji: row?.emoji ?? '🎣',
    rarity: row?.rarity ?? 'N',
    zone: row?.zone ?? 0,
    rare: 1,
    size: row?.size ?? 0,
    slow: row?.slow ?? 1,
    bite: row?.bite ?? 1,
    miss: row?.miss ?? 1,
    desc: row?.descr ?? '',
  };
}
const ROD_BY_ID_LOCAL: Record<string, RodDef> = Object.fromEntries(RODS.map((r) => [r.id, r]));

export const boxPrice = (b: BoxDefRow) =>
  b.price_gems ? { unit: b.price_gems, cur: '💎', gems: true } : { unit: b.price_gold ?? 0, cur: '🪙', gems: false };

const RANK = (r: RodRarity) => RARITY_STARS[r] ?? 1;

function StatBar({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div className="rstat">
      <span>{label}</span>
      <i>
        <b
          style={{
            width: `${Math.max(6, Math.min(1, value) * 100)}%`,
            ...(color ? { background: color } : {}),
          }}
        />
      </i>
    </div>
  );
}

/** Biểu tượng Sò Biển Ngọc Trai phát sáng cho thẻ Gacha & Đổi Sò */
function PearlShellArt({ amount, size = 56 }: { amount: number; size?: number }) {
  const isMax = amount >= 5;
  const uid = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" className={isMax ? 'fs-shell-svg max' : 'fs-shell-svg'}>
      <defs>
        <radialGradient id={`${uid}_glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={isMax ? '#fde047' : '#67e8f9'} stopOpacity="0.85" />
          <stop offset="65%" stopColor={isMax ? '#f59e0b' : '#38bdf8'} stopOpacity="0.22" />
          <stop offset="100%" stopColor="#0f172a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}_shell`} x1="12" y1="10" x2="52" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={isMax ? '#fef3c7' : '#f0f9ff'} />
          <stop offset="48%" stopColor={isMax ? '#fbbf24' : '#7dd3fc'} />
          <stop offset="100%" stopColor={isMax ? '#b45309' : '#0284c7'} />
        </linearGradient>
        <radialGradient id={`${uid}_pearl`} cx="38%" cy="34%" r="60%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor={isMax ? '#fef08a' : '#e0f2fe'} />
          <stop offset="100%" stopColor={isMax ? '#f59e0b' : '#67e8f9'} />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="30" fill={`url(#${uid}_glow)`} />
      <path
        d="M10 38C10 21 20 12 32 12C44 12 54 21 54 38C54 45 46 51 32 51C18 51 10 45 10 38Z"
        fill={`url(#${uid}_shell)`}
        stroke={isMax ? '#fef08a' : '#bae6fd'}
        strokeWidth="2"
      />
      <path d="M32 13V49M22 16L26 48M42 16L38 48M14 25L20 46M50 25L44 46" stroke="rgba(15,23,42,0.28)" strokeWidth="1.4" strokeLinecap="round" />
      <ellipse cx="32" cy="40" rx="16" ry="7.5" fill="rgba(15, 23, 42, 0.45)" />
      <circle cx="32" cy="37" r="8.5" fill={`url(#${uid}_pearl)`} stroke="rgba(255,255,255,0.85)" strokeWidth="1.2" />
      <circle cx="29" cy="34" r="2.2" fill="#ffffff" opacity="0.95" />
      {isMax && (
        <>
          <path d="M12 14L14 10L16 14L20 16L16 18L14 22L12 18L8 16Z" fill="#fef08a" />
          <path d="M50 11L51.5 8L53 11L56 12.5L53 14L51.5 17L50 14L47 12.5Z" fill="#fde047" />
        </>
      )}
    </svg>
  );
}

/** Thẻ cần câu kiểu thẻ bài (dùng trong hiệu ứng Mở Hộp) */
export function RodCard({
  rod,
  owned,
  using,
  onUse,
  small,
  duration,
  expText,
  isPerm,
  reelId,
}: {
  rod: RodDef;
  owned: boolean;
  using?: boolean;
  onUse?: () => void;
  small?: boolean;
  duration?: DurationRoll;
  status?: DurationStatus;
  expText?: string;
  isPerm?: boolean;
  reelId?: string;
}) {
  const showPerm = duration === 'perm' || isPerm || owned;
  return (
    <div className={`rcard r-${rod.rarity} ${owned ? '' : 'locked'} ${using ? 'using' : ''} ${small ? 'small' : ''}`}>
      <div className="rcard-top">
        <span className="rcard-rar">{rod.rarity}</span>
        <span className="rcard-stars">{'★'.repeat(RARITY_STARS[rod.rarity] ?? 1)}</span>
      </div>
      <div className="rcard-art" style={{ filter: owned ? 'none' : 'brightness(0.18) contrast(1.4)' }}>
        <RodVisual rodId={rod.id} rarity={rod.rarity} reelId={reelId} width={small ? 96 : 140} height={small ? 54 : 76} animated={owned} />
      </div>
      <b className="rcard-name">{owned ? rod.name : '???'}</b>
      {showPerm && <span className="dur-pill perm">{expText ?? '♾️ VĨNH VIỄN!'}</span>}
      {!small &&
        (owned ? (
          <div className="rstats">
            <StatBar label="Cá hiếm" value={(rod.rare - 1) / 14} />
            <StatBar label="Cá to" value={rod.size / 2.6} />
            <StatBar label="Cắn nhanh" value={(1 - rod.bite) / 0.9} />
            <StatBar label="Bền dây" value={(1 - rod.miss) / 0.98} />
          </div>
        ) : (
          <small className="rcard-hint">{RARITY_NAME[rod.rarity]} · Khai mở từ Hộp Quà</small>
        ))}
      {!small && owned && onUse && (using ? <span className="rcard-using">✔ Đang dùng</span> : <button className="btn sm" onClick={onUse}>Trang bị</button>)}
    </div>
  );
}

export function OddsBar({ odds }: { odds: Partial<Record<RodRarity, number>> }) {
  return (
    <div className="chest-rarity-row">
      {(Object.keys(odds) as RodRarity[]).map((r) => (
        <span key={r} className="rarity-badge-pill" style={{ color: RARITY_COLOR[r], borderColor: RARITY_COLOR[r] }}>
          {r}
        </span>
      ))}
    </div>
  );
}

/** 5 danh mục tinh gọn, trực quan cho Tiệm Câu Cá Ông Năm */
const TABS = [
  { id: 'bait', label: '🪱 Mồi & Vật Phẩm' },
  { id: 'rods', label: '🎣 Cần Câu & Đổi Sò' },
  { id: 'tackle', label: '⚙️ Máy & Phao' },
  { id: 'box', label: '🎁 Hộp Quà Cần' },
  { id: 'magic', label: '🔮 Phù Phép & Vật Tổ' },
] as const;
type Tab = (typeof TABS)[number]['id'];
type OriginFilter = 'all' | 'owned' | 'shell' | 'gacha';
type TackleSub = 'reels' | 'bobbers';
type MagicSub = 'enchant' | 'totems';

const RARITY_FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'N', label: 'N' },
  { id: 'R', label: 'R' },
  { id: 'SR', label: 'SR' },
  { id: 'SSR', label: 'SSR' },
  { id: 'UR', label: 'UR' },
  { id: 'MYTHIC', label: 'MYTHIC' },
] as const;

interface ShopTabRoute {
  tab: Tab;
  origin?: OriginFilter;
  tackleSub?: TackleSub;
  magicSub?: MagicSub;
}

function resolveShopTabRoute(raw?: string | null): ShopTabRoute | null {
  if (!raw) return null;
  switch (raw) {
    case 'all_rods':
    case 'rods':
      return { tab: 'rods', origin: 'all' };
    case 'shell_shop':
    case 'shell_exchange':
    case 'shells':
      return { tab: 'rods', origin: 'shell' };
    case 'reels':
      return { tab: 'tackle', tackleSub: 'reels' };
    case 'bobbers':
      return { tab: 'tackle', tackleSub: 'bobbers' };
    case 'tackle':
      return { tab: 'tackle' };
    case 'bait':
    case 'baits':
    case 'traps':
      return { tab: 'bait' };
    case 'box':
    case 'boxes':
      return { tab: 'box' };
    case 'enchant':
    case 'enchants':
    case 'magic':
      return { tab: 'magic', magicSub: 'enchant' };
    case 'totems':
    case 'totem':
    case 'boat':
      return { tab: 'magic', magicSub: 'totems' };
    default:
      return null;
  }
}

function normalizeShopTab(raw?: string | null): Tab | null {
  return resolveShopTabRoute(raw)?.tab ?? null;
}

export function FishingShop({
  initialTab,
  onClose: _onClose,
}: {
  initialTab?: string;
  onClose?: () => void;
} = {}) {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const apply = useGame((s) => s.apply);
  const nowTick = useGame((s) => s.now);

  const initialRoute = resolveShopTabRoute(initialTab);
  const [tab, setTab] = useState<Tab>(() => normalizeShopTab(initialTab) ?? 'bait');
  const [originFilter, setOriginFilter] = useState<OriginFilter>(() => initialRoute?.origin ?? 'all');
  const [tackleSub, setTackleSub] = useState<TackleSub>(() => initialRoute?.tackleSub ?? 'reels');
  const [magicSub, setMagicSub] = useState<MagicSub>(() => initialRoute?.magicSub ?? 'enchant');

  const applyRoute = (raw?: string | null) => {
    const route = resolveShopTabRoute(raw);
    if (!route) return;
    setTab(route.tab);
    if (route.origin) setOriginFilter(route.origin);
    if (route.tackleSub) setTackleSub(route.tackleSub);
    if (route.magicSub) setMagicSub(route.magicSub);
  };

  useEffect(() => {
    applyRoute(initialTab);
  }, [initialTab]);

  useEffect(() => {
    return bus.on('shop_tab', (nextTab) => {
      applyRoute(nextTab);
    });
  }, []);

  useEffect(() => () => bus.emit('typing', false), []);

  const [opening, setOpening] = useState<{ box: string; results: BoxResult[]; nonce: number } | null>(null);
  const [rodFilter, setRodFilter] = useState<string>('all');
  const [rodSearch, setRodSearch] = useState<string>('');
  const [baitFilter, setBaitFilter] = useState<string>('all');
  const [baitSearch, setBaitSearch] = useState<string>('');
  const [expandedOdds, setExpandedOdds] = useState<Record<string, boolean>>({});
  const [hoverReel, setHoverReel] = useState<string | null>(null);

  // Bệ Đá Phù Phép
  const [enchantRodId, setEnchantRodId] = useState<string>(g.fishingGear.rod || 'rod_bamboo');
  const [enchantFlash, setEnchantFlash] = useState<{ seq: number; id: RodEnchantId } | null>(null);
  const [enchantSpinning, setEnchantSpinning] = useState(false);
  const [codexCosmicOdds, setCodexCosmicOdds] = useState(false);

  const online = useServerFishing();
  const cat = useChest((s) => s.catalog);
  const chestSlots = useChest((s) => s.slots);
  const used = chestSlots.length;
  const chestBaitQty = useMemo(() => {
    const map: Record<string, number> = {};
    for (const s of chestSlots) {
      if (s.kind === 'stack' && s.qty > 0 && (s.item_id.startsWith('bait_') || BAITS.some((b) => b.id === s.item_id))) {
        map[s.item_id] = (map[s.item_id] ?? 0) + s.qty;
      }
    }
    return map;
  }, [chestSlots]);

  const ownedRods = useMemo(() => new Set(g.fishingGear.rods), [g.fishingGear.rods]);
  const ownedReels = useMemo(() => new Set(g.fishingGear.reels ?? ['reel_wood']), [g.fishingGear.reels]);
  const ownedBobbers = useMemo(
    () => new Set(g.fishingGear.bobbers ?? ['bobber_classic', 'bobber_gourd']),
    [g.fishingGear.bobbers],
  );
  const tackle = activeTackle(g);
  const shells = g.shells ?? 0;
  const enchantRelics = g.enchantRelics ?? 0;
  const cosmicRelics = g.cosmicRelics ?? 0;
  const activeTotem = getActiveTotem(g, nowTick);
  const crabTrapTierNum = Math.min(3, Math.max(1, g.crabTrapTier ?? 1));
  const crabTrapDef = CRAB_TRAP_TIER_BY_NUM[crabTrapTierNum] ?? CRAB_TRAP_TIERS[0];
  const nextCrabTrapDef = CRAB_TRAP_TIER_BY_NUM[crabTrapTierNum + 1] ?? null;
  const activeCrabTraps = g.crabTraps ?? [];
  const readyCrabTraps = activeCrabTraps.filter((t) => nowTick >= t.readyAt).length;
  const chumBuckets = g.chumBuckets ?? 0;
  const resonance = Math.min(RESONANCE_MAX, Math.max(0, g.rodBoxResonance ?? 0));
  const resonanceReady = resonance >= RESONANCE_MAX;

  // Thống kê nhanh Giỏ Cá ngay tại Header Tiệm Ông Năm để bán cá 1 chạm
  const fishBag = g.fishing?.fishBag ?? [];
  const quickSellInfo = useMemo(() => {
    let commonCount = 0;
    let commonGold = 0;
    let rareDownCount = 0;
    let rareDownGold = 0;
    let unlockedCount = 0;
    let unlockedGold = 0;

    for (const f of fishBag) {
      if (f.locked || f.isSuperRare || f.rarity === 'mythic') continue;
      const gold = effectiveFishSellGold(f, nowTick, g).finalGold;
      unlockedCount++;
      unlockedGold += gold;
      const isSpecial = Boolean(f.mutation) || f.crown === 'king';
      if (!isSpecial && f.rarity === 'common') {
        commonCount++;
        commonGold += gold;
      }
      if (!isSpecial && (f.rarity === 'common' || f.rarity === 'rare')) {
        rareDownCount++;
        rareDownGold += gold;
      }
    }

    if (commonCount > 0) {
      return { mode: 'common' as const, count: commonCount, gold: commonGold };
    }
    if (rareDownCount > 0) {
      return { mode: 'rare_down' as const, count: rareDownCount, gold: rareDownGold };
    }
    if (unlockedCount > 0) {
      return { mode: 'open_bag' as const, count: unlockedCount, gold: unlockedGold };
    }
    return { mode: 'empty' as const, count: 0, gold: 0 };
  }, [fishBag, nowTick, g]);

  const handleQuickSellHeader = () => {
    if (quickSellInfo.mode === 'common' || quickSellInfo.mode === 'rare_down') {
      const sellMode = quickSellInfo.mode;
      act((st) => {
        const res = sellAllUnlockedFish(st, true, nowTick, sellMode);
        sfx.coin();
        useGame.getState().toast(res.msg, 'ok');
      });
      useGame.getState().saveNow();
      pushAllDebounced(300);
      void refreshChest({ quiet: true, skipSync: true });
      return;
    }
    sfx.open();
    bus.emit('panel', 'fishbag');
  };

  const rodList = useMemo(() => {
    if (!online || !cat?.rods.length) return RODS;
    const serverMap = new Map(cat.rods.map((r) => [r.id, r]));
    return RODS.map((r) => rodDefOf(r.id, serverMap.get(r.id)));
  }, [online, cat?.rods]);

  const ownedRodList = useMemo(() => rodList.filter((r) => ownedRods.has(r.id)), [rodList, ownedRods]);
  const selectedEnchantRod = useMemo(
    () =>
      ownedRodList.find((r) => r.id === enchantRodId) ??
      ownedRodList.find((r) => r.id === g.fishingGear.rod) ??
      ownedRodList[0] ??
      RODS[0],
    [ownedRodList, enchantRodId, g.fishingGear.rod],
  );
  const selectedRodEnchantId = g.rodEnchants?.[selectedEnchantRod.id];
  const selectedRodEnchantDef = selectedRodEnchantId ? ROD_ENCHANT_BY_ID[selectedRodEnchantId] : null;
  const codexOdds = useMemo(() => enchantOddsMap(codexCosmicOdds), [codexCosmicOdds]);

  useEffect(() => {
    const hasRodExp = Boolean(g.itemExpiry && Object.keys(g.itemExpiry).some((k) => k.startsWith('rod_')));
    if (
      hasRodExp ||
      typeof g.shells !== 'number' ||
      typeof g.rodBoxResonance !== 'number' ||
      typeof g.enchantRelics !== 'number' ||
      typeof g.crabTrapTier !== 'number'
    ) {
      apply((st) => {
        migrateShellRodState(st);
        migratePhase4State(st);
      });
    }
  }, [g.itemExpiry, g.shells, g.rodBoxResonance, g.enchantRelics, g.crabTrapTier, apply]);

  useEffect(() => {
    if (!online) return;
    void loadCatalog();
  }, [online]);

  const open = (boxId: string, n: number) => {
    const results = apply((st) => openRodBoxMany(st, boxId, n));
    if (!results) return;
    pushAllDebounced(300);
    setOpening({ box: boxId, results, nonce: Date.now() });
  };

  const pickRod = (id: string) => {
    sfx.click();
    act((st) => equipRod(st, id));
    pushAllDebounced();
    if (online && id !== 'rod_bamboo') {
      const s = slotOf(id, 'rod');
      if (s) void equip(s.slot, { quiet: true });
    }
    useGame.getState().toast(`🎣 Đã trang bị ${rodDefOf(id).name}!`, 'ok');
  };

  const handleExchangeRod = (rodId: string) => {
    const ok = act((st) => exchangeRodWithShells(st, rodId));
    if (ok) {
      sfx.levelUp();
      pushAllDebounced(300);
    }
  };

  const handleReelAction = (reelId: string, isOwned: boolean) => {
    act((st) => {
      const msg = isOwned ? equipReel(st, reelId) : buyReel(st, reelId);
      if (isOwned) sfx.click();
      else sfx.buy();
      useGame.getState().toast(msg, 'ok');
    });
    pushAllDebounced();
  };

  const handleBobberAction = (bobberId: string, isOwned: boolean) => {
    act((st) => {
      const msg = isOwned ? equipBobber(st, bobberId) : buyBobber(st, bobberId);
      if (isOwned) sfx.click();
      else sfx.buy();
      useGame.getState().toast(msg, 'ok');
    });
    pushAllDebounced();
  };

  const handleBuyBaitBulk = (b: (typeof BAIT_SHOP)[0], packs = 5) => {
    act((st) => {
      const discountMult = packs === 10 ? 8.8 : 4.75;
      const totalQty = b.qty * packs;
      if (b.gems) {
        const costGems = Math.max(1, Math.round(b.gems * (packs === 10 ? 9 : 4.8)));
        if (st.gems < costGems) return useGame.getState().toast(`Không đủ ${costGems} kim cương!`, 'err');
        spendGems(st, costGems);
      } else {
        const costGold = Math.round(b.price * discountMult);
        if (st.gold < costGold) return useGame.getState().toast(`Không đủ ${fmt(costGold)} vàng!`, 'err');
        spendGold(st, costGold);
      }
      addItem(st, b.id, totalQty);
      sfx.buy();
      useGame.getState().toast(`Đã mua sỉ +${totalQty} ${ITEMS[b.id]?.name ?? b.name}!`, 'ok');
    });
    useGame.getState().saveNow();
    pushAllDebounced();
  };

  const handleBuyRelic = (kind: 'normal' | 'cosmic', currency: 'gold' | 'shells') => {
    const res = apply((st) => buyEnchantRelic(st, kind, currency));
    if (!res) return;
    if (res.ok) {
      sfx.buy();
      useGame.getState().toast(res.msg, 'ok');
      useGame.getState().saveNow();
      pushAllDebounced();
    } else {
      useGame.getState().toast(res.msg, 'err');
    }
  };

  const handleEnchantRod = (useCosmic: boolean) => {
    if (enchantSpinning) return;
    const targetId = selectedEnchantRod.id;
    const res = apply((st) => enchantRod(st, targetId, useCosmic));
    if (!res) return;
    if (!res.ok) {
      useGame.getState().toast(res.msg, 'err');
      return;
    }
    setEnchantSpinning(true);
    window.setTimeout(() => setEnchantSpinning(false), 520);
    if (res.enchantId) {
      const def = ROD_ENCHANT_BY_ID[res.enchantId];
      setEnchantFlash({ seq: Date.now(), id: res.enchantId });
      if (def && (def.rarity === 'SSR' || def.rarity === 'UR' || def.rarity === 'MYTHIC')) {
        sfx.levelUp();
      } else {
        sfx.coin();
      }
    }
    useGame.getState().toast(res.msg, 'ok');
    useGame.getState().saveNow();
    pushAllDebounced();
  };

  const handleBuyTotem = (totemId: WeatherTotemId, currency: 'gold' | 'shells') => {
    const res = apply((st) => buyWeatherTotem(st, totemId, currency));
    if (!res) return;
    if (res.ok) {
      sfx.buy();
      useGame.getState().toast(res.msg, 'ok');
      useGame.getState().saveNow();
      pushAllDebounced();
    } else {
      useGame.getState().toast(res.msg, 'err');
    }
  };

  const handleActivateTotem = (totemId: WeatherTotemId) => {
    const res = apply((st, now) => activateWeatherTotem(st, totemId, now));
    if (!res) return;
    if (res.ok) {
      sfx.levelUp();
      useGame.getState().toast(res.msg, 'ok');
      useGame.getState().saveNow();
      pushAllDebounced();
    } else {
      useGame.getState().toast(res.msg, 'err');
    }
  };

  const handleUpgradeCrabTrap = () => {
    const res = apply((st) => upgradeCrabTrapTier(st));
    if (!res) return;
    if (res.ok) {
      sfx.levelUp();
      useGame.getState().toast(res.msg, 'ok');
      useGame.getState().saveNow();
      pushAllDebounced();
    } else {
      useGame.getState().toast(res.msg, 'err');
    }
  };

  const handleBuyChum = (currency: 'gold' | 'shells') => {
    const res = apply((st) => buyChumBucket(st, currency));
    if (!res) return;
    if (res.ok) {
      sfx.buy();
      useGame.getState().toast(res.msg, 'ok');
      useGame.getState().saveNow();
      pushAllDebounced();
    } else {
      useGame.getState().toast(res.msg, 'err');
    }
  };

  const filteredBaits = useMemo(() => {
    const q = normalizeSearch(baitSearch.trim());
    return BAIT_SHOP.filter((b) => {
      const def = BAITS.find((x) => x.id === b.id) ?? BAITS[0];
      const rar = def.rarity ?? 'N';
      if (baitFilter !== 'all' && rar !== baitFilter) return false;
      if (q) {
        const hay = normalizeSearch(`${b.name} ${def.target} ${RARITY_NAME[rar]} ${rar}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [baitFilter, baitSearch]);

  const filteredRods = useMemo(() => {
    const q = normalizeSearch(rodSearch.trim());
    const list = rodList.filter((r) => {
      if (originFilter === 'owned' && !ownedRods.has(r.id)) return false;
      if (originFilter === 'shell' && !isShellExchangeableRod(r.id)) return false;
      if (originFilter === 'gacha' && !isGachaExclusiveRod(r.id)) return false;
      if (rodFilter !== 'all' && r.rarity !== rodFilter) return false;
      if (q) {
        const hay = normalizeSearch(`${r.name} ${r.rarity} ${RARITY_NAME[r.rarity]}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (originFilter === 'shell') {
      return [...list].sort((a, b) => {
        const ca = SHELL_EXCHANGE_BY_ID[a.id]?.costShells ?? 0;
        const cb = SHELL_EXCHANGE_BY_ID[b.id]?.costShells ?? 0;
        return ca - cb;
      });
    }
    return list;
  }, [rodList, originFilter, ownedRods, rodFilter, rodSearch]);

  const ownedExchangeCount = useMemo(
    () => SHELL_EXCHANGE_RODS.filter((e) => ownedRods.has(e.rodId)).length,
    [ownedRods],
  );

  const affordableExchangeCount = useMemo(
    () => SHELL_EXCHANGE_RODS.filter((e) => !ownedRods.has(e.rodId) && shells >= e.costShells).length,
    [ownedRods, shells],
  );

  const switchTab = (next: Tab) => {
    sfx.click();
    setTab(next);
  };

  const toggleBoxOdds = (boxId: string) => {
    sfx.click();
    setExpandedOdds((prev) => ({ ...prev, [boxId]: !prev[boxId] }));
  };

  return (
    <div className="fs-root">
      <style>{FISHING_SHOP_CSS}</style>

      {/* ==================== 1. CLEAN COMPACT STOREFRONT HEADER ==================== */}
      <header className="fs-header">
        <div className="fs-brand">
          <div className="fs-avatar">
            <AvatarView look={NPC_LOOKS.npc_fisher} head scale={2.0} animate={false} />
          </div>
          <div className="fs-heading">
            <h2>Tiệm Câu Cá Ông Năm</h2>
            <div className="fs-wallet">
              <span className="fs-cur gold" title="Vàng hiện có">
                🪙 {fmt(g.gold)}
              </span>
              <span className="fs-cur gem" title="Kim cương hiện có">
                💎 {fmt(g.gems)}
              </span>
              <button
                type="button"
                className={`fs-cur shell ${affordableExchangeCount > 0 ? 'ready' : ''}`}
                onClick={() => {
                  sfx.click();
                  setTab('rods');
                  setOriginFilter('shell');
                  setRodFilter('all');
                }}
                title="Sò Biển hiện có — bấm để lọc 16 Cần Đổi Sò"
              >
                🐚 {fmt(shells)}
              </button>
              <button
                type="button"
                className={`fs-cur relic ${enchantRelics + cosmicRelics > 0 ? 'ready' : ''}`}
                onClick={() => {
                  sfx.click();
                  setTab('magic');
                  setMagicSub('enchant');
                }}
                title={`Cổ Vật Phù Phép: ${enchantRelics} · Vũ Trụ: ${cosmicRelics}`}
              >
                🔮 {enchantRelics}
                {cosmicRelics > 0 ? ` · 🌌${cosmicRelics}` : ''}
              </button>
              {online && (
                <button
                  type="button"
                  className="fs-chest-pill"
                  onClick={openChest}
                  title="Mở rương máy chủ"
                >
                  🧰 {used}/{CHEST_SIZE}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Instant Quick-Sell Fish Counter right in Header */}
        <div className="fs-quick-trade">
          {quickSellInfo.mode !== 'empty' && (
            <button
              type="button"
              className={`fs-qsell-btn ${quickSellInfo.mode === 'open_bag' ? 'review' : ''}`}
              onClick={handleQuickSellHeader}
              title={
                quickSellInfo.mode === 'common'
                  ? `Bán nhanh ${quickSellInfo.count} cá Thường chưa khóa (an toàn, chừa cá quý & đột biến)`
                  : quickSellInfo.mode === 'rare_down'
                  ? `Bán nhanh ${quickSellInfo.count} cá Hiếm trở xuống chưa khóa (chừa Sử Thi+, đột biến & vương miện)`
                  : 'Chỉ còn cá quý chưa khóa — mở Kho Cá để xem trước khi bán'
              }
            >
              {quickSellInfo.mode === 'common'
                ? `💰 Bán nhanh cá thường (+🪙 ${fmt(quickSellInfo.gold)})`
                : quickSellInfo.mode === 'rare_down'
                ? `💰 Bán nhanh cá hiếm↓ (+🪙 ${fmt(quickSellInfo.gold)})`
                : `💰 Xem bán cá quý (+🪙 ${fmt(quickSellInfo.gold)})`}
            </button>
          )}
          <button
            type="button"
            className="fs-bag-jump-btn"
            onClick={() => {
              sfx.open();
              bus.emit('panel', 'fishbag');
            }}
            title="Mở Kho Cá & Quầy Thu Mua Cá"
          >
            🐟 Kho Cá{fishBag.length > 0 ? ` (${fishBag.length})` : ''}
          </button>
        </div>
      </header>

      {/* ==================== 2. SLIM 3-SLOT EQUIPPED LOADOUT BAR ==================== */}
      <section className="fs-loadout" aria-label="Bộ đồ câu đang trang bị">
        <button
          type="button"
          className={`fs-slot ${tab === 'rods' ? 'active' : ''}`}
          style={{ ['--rc' as string]: RARITY_COLOR[tackle.rod.rarity] }}
          onClick={() => switchTab('rods')}
        >
          <div className="fs-slot-art">
            <RodVisual rodId={tackle.rod.id} rarity={tackle.rod.rarity} reelId={tackle.reel.id} width={54} height={28} />
          </div>
          <div className="fs-slot-info">
            <span className="fs-slot-k">Cần</span>
            <b className="fs-slot-name">
              {tackle.rod.name}
              {tackle.enchant && <RodEnchantBadge enchantId={tackle.enchant.id} size="xs" style={{ marginLeft: 5 }} />}
            </b>
          </div>
        </button>

        <button
          type="button"
          className={`fs-slot ${tab === 'tackle' && tackleSub === 'reels' ? 'active' : ''}`}
          style={{ ['--rc' as string]: RARITY_COLOR[tackle.reel.rarity] }}
          onClick={() => {
            sfx.click();
            setTab('tackle');
            setTackleSub('reels');
          }}
        >
          <div className="fs-slot-art sm">
            <ReelVisual reelId={tackle.reel.id} size={28} />
          </div>
          <div className="fs-slot-info">
            <span className="fs-slot-k">Máy</span>
            <b className="fs-slot-name">{tackle.reel.name}</b>
          </div>
        </button>

        <button
          type="button"
          className={`fs-slot ${tab === 'tackle' && tackleSub === 'bobbers' ? 'active' : ''}`}
          style={{ ['--rc' as string]: RARITY_COLOR[tackle.bobber.rarity] }}
          onClick={() => {
            sfx.click();
            setTab('tackle');
            setTackleSub('bobbers');
          }}
        >
          <div className="fs-slot-art sm">
            <BobberVisual bobberId={tackle.bobber.id} size={28} />
          </div>
          <div className="fs-slot-info">
            <span className="fs-slot-k">Phao</span>
            <b className="fs-slot-name">{tackle.bobber.name}</b>
          </div>
        </button>
      </section>

      {/* ==================== 3. 5 CLEAR CATEGORY TABS ==================== */}
      <nav className="fs-tabs" role="tablist" aria-label="Danh mục tiệm câu cá">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`fs-tab ${tab === t.id ? 'on' : ''}`}
            onClick={() => switchTab(t.id)}
          >
            <span>{t.label}</span>
            {t.id === 'rods' && affordableExchangeCount > 0 && (
              <em className="fs-tab-badge mint">🐚{affordableExchangeCount}</em>
            )}
            {t.id === 'box' && resonanceReady && <em className="fs-tab-badge gold">🌟100%</em>}
            {t.id === 'magic' && activeTotem ? (
              <em className="fs-tab-badge sky">ON</em>
            ) : t.id === 'magic' && enchantRelics + cosmicRelics > 0 ? (
              <em className="fs-tab-badge violet">{enchantRelics + cosmicRelics}</em>
            ) : null}
          </button>
        ))}
      </nav>

      {/* ==================== 4. TAB CONTENT ==================== */}
      <div className="fs-body">
        {/* ---------- TAB 1: 🪱 MỒI & VẬT PHẨM ---------- */}
        {tab === 'bait' && (
          <div className="fs-section">
            <div className="fs-toolbar">
              <div className="fs-pills">
                {RARITY_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`fs-pill ${baitFilter === f.id ? 'on' : ''}`}
                    style={
                      f.id !== 'all' && baitFilter !== f.id
                        ? { color: RARITY_COLOR[f.id as RodRarity] }
                        : undefined
                    }
                    onClick={() => {
                      sfx.click();
                      setBaitFilter(f.id);
                    }}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="fs-search-wrap">
                <input
                  type="text"
                  className="fs-search-input"
                  value={baitSearch}
                  placeholder="🔍 Tìm loại mồi..."
                  aria-label="Tìm loại mồi"
                  onChange={(e) => setBaitSearch(e.target.value)}
                  onFocus={() => bus.emit('typing', true)}
                  onBlur={() => bus.emit('typing', false)}
                />
                {baitSearch && (
                  <button
                    type="button"
                    className="fs-search-clear"
                    onClick={() => setBaitSearch('')}
                    aria-label="Xóa tìm kiếm"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {filteredBaits.length === 0 ? (
              <div className="fs-empty">Không tìm thấy loại mồi nào khớp bộ lọc.</div>
            ) : (
              <div className="fs-grid">
                {filteredBaits.map((b) => {
                  const count = itemCount(g, b.id) + (chestBaitQty[b.id] ?? 0);
                  const def = BAITS.find((x) => x.id === b.id) ?? BAITS[0];
                  const rar = def.rarity ?? 'N';
                  const rCol = RARITY_COLOR[rar];
                  const cost50Gold = Math.round(b.price * 4.75);
                  const cost100Gold = Math.round(b.price * 8.8);
                  const cost50Gems = b.gems ? Math.max(1, Math.round(b.gems * 4.8)) : 0;
                  const cost100Gems = b.gems ? Math.max(1, Math.round(b.gems * 9)) : 0;
                  const canBuy10 = b.gems ? g.gems >= b.gems : g.gold >= b.price;
                  const canBuy50 = b.gems ? g.gems >= cost50Gems : g.gold >= cost50Gold;
                  const canBuy100 = b.gems ? g.gems >= cost100Gems : g.gold >= cost100Gold;
                  const short10 = b.gems ? Math.max(0, b.gems - g.gems) : Math.max(0, b.price - g.gold);

                  const sizePct = Math.round(def.size * 100);
                  const bitePct = Math.round((1 - def.bite) * 100);

                  return (
                    <article
                      key={b.id}
                      className="fs-card"
                      style={{ ['--rc' as string]: rCol }}
                      title={`${b.name} (${RARITY_NAME[rar]}) — ${def.target}${def.desc ? ` · ${def.desc}` : ''}`}
                    >
                      <div className="fs-card-top">
                        <span className="fs-rar" style={{ color: rCol, borderColor: `${rCol}66` }} title={RARITY_NAME[rar]}>
                          <i className="fs-rar-dot" style={{ background: rCol }} />
                          {rar}
                        </span>
                        <span className={`fs-status ${count > 0 ? 'owned' : 'unowned'}`}>
                          ×{fmt(count)}
                        </span>
                      </div>

                      <div className="fs-art">
                        <BaitVisual baitId={b.id} size={54} />
                      </div>

                      <h4 className="fs-name">{b.name}</h4>

                      <div className="fs-stat-pills cols-2">
                        <div className="fs-stat-pill">
                          <span>Hiếm</span>
                          <b className="c-amber">×{def.rare}</b>
                        </div>
                        {sizePct > 0 ? (
                          <div className="fs-stat-pill">
                            <span>Cỡ</span>
                            <b className="c-mint">+{sizePct}%</b>
                          </div>
                        ) : (
                          <div className="fs-stat-pill">
                            <span>Cắn</span>
                            <b className="c-sky">{bitePct > 0 ? `+${bitePct}%` : 'Chuẩn'}</b>
                          </div>
                        )}
                      </div>

                      <div className="fs-card-foot fs-bait-actions">
                        <button
                          type="button"
                          className={`fs-act ${!canBuy10 ? 'shortfall' : b.gems ? 'gem' : 'gold'}`}
                          disabled={!canBuy10}
                          title={
                            canBuy10
                              ? `Mua ${b.qty} viên ${b.name}`
                              : `Giá ${b.gems ? `${b.gems} 💎` : `${fmt(b.price)} 🪙`} — còn thiếu ${b.gems ? `${short10} 💎` : `${fmt(short10)} 🪙`}`
                          }
                          onClick={() => {
                            act((st) => {
                              buyBait(st, b.id);
                              sfx.buy();
                              useGame.getState().toast(`Đã mua +${b.qty} ${b.name}!`, 'ok');
                            });
                            useGame.getState().saveNow();
                            pushAllDebounced();
                          }}
                        >
                          {canBuy10
                            ? `Mua ×${b.qty} · ${b.gems ? `💎 ${b.gems}` : `🪙 ${fmt(b.price)}`}`
                            : `Thiếu ${b.gems ? `💎 ${fmt(short10)}` : `🪙 ${fmt(short10)}`}`}
                        </button>

                        <div className="fs-bulk-row">
                          <button
                            type="button"
                            className="fs-bulk-btn"
                            disabled={!canBuy50}
                            onClick={() => handleBuyBaitBulk(b, 5)}
                            title="Mua sỉ 50 viên giảm 5%"
                          >
                            <span>×50 (-5%)</span>
                            <b>{b.gems ? `💎${cost50Gems}` : `🪙${fmt(cost50Gold)}`}</b>
                          </button>
                          <button
                            type="button"
                            className="fs-bulk-btn"
                            disabled={!canBuy100}
                            onClick={() => handleBuyBaitBulk(b, 10)}
                            title="Mua thùng 100 viên giảm 12%"
                          >
                            <span>×100 (-12%)</span>
                            <b>{b.gems ? `💎${cost100Gems}` : `🪙${fmt(cost100Gold)}`}</b>
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Secondary Section: Xô Thính + Tráp Mồi Bách Bảo */}
            <div className="fs-sub-divider">
              <span>✨ Vật Phẩm Hỗ Trợ &amp; Lồng Bắt Cua</span>
            </div>

            <div className="fs-supply-grid">
              {/* 🫧 Xô Thính Dụ Cá */}
              <article className="fs-supply-card chum" title={CHUM_BUCKET_CONFIG.desc}>
                <div className="fs-supply-head">
                  <span className="fs-supply-ico">{CHUM_BUCKET_CONFIG.emoji}</span>
                  <div className="fs-supply-copy">
                    <div className="fs-supply-title-row">
                      <h4>{CHUM_BUCKET_CONFIG.name}</h4>
                      <span className={`fs-status ${chumBuckets > 0 ? 'owned' : 'unowned'}`}>
                        ×{chumBuckets}
                      </span>
                    </div>
                    <p>⏱ {Math.round(CHUM_BUCKET_CONFIG.durationMs / 60_000)}p · +40% Hiếm · Cắn nhanh</p>
                  </div>
                </div>
                <div className="fs-supply-actions">
                  <button
                    type="button"
                    className={`fs-act ${g.gold >= CHUM_BUCKET_CONFIG.costGold ? 'gold' : 'shortfall'}`}
                    disabled={g.gold < CHUM_BUCKET_CONFIG.costGold}
                    onClick={() => handleBuyChum('gold')}
                  >
                    {g.gold >= CHUM_BUCKET_CONFIG.costGold
                      ? `Mua · 🪙 ${fmt(CHUM_BUCKET_CONFIG.costGold)}`
                      : `Thiếu 🪙 ${fmt(CHUM_BUCKET_CONFIG.costGold - g.gold)}`}
                  </button>
                  <button
                    type="button"
                    className={`fs-act ${shells >= CHUM_BUCKET_CONFIG.costShells ? 'shell-cta' : 'shortfall'}`}
                    disabled={shells < CHUM_BUCKET_CONFIG.costShells}
                    onClick={() => handleBuyChum('shells')}
                  >
                    {shells >= CHUM_BUCKET_CONFIG.costShells
                      ? `Đổi · 🐚 ${CHUM_BUCKET_CONFIG.costShells}`
                      : `Thiếu 🐚 ${CHUM_BUCKET_CONFIG.costShells - shells}`}
                  </button>
                </div>
              </article>

              {/* 🎁 Tráp Mồi Bách Bảo */}
              <article className="fs-supply-card box" title="Ngẫu nhiên đủ 10 cấp mồi, cơ hội nhận Mồi Kim Thiền & Long Châu Thần Thoại.">
                <div className="fs-supply-head">
                  <span className="fs-supply-ico">🎁</span>
                  <div className="fs-supply-copy">
                    <div className="fs-supply-title-row">
                      <h4>Tráp Mồi Bách Bảo</h4>
                      <span className="fs-status perm">
                        {BAIT_BOX.min}–{BAIT_BOX.max} viên
                      </span>
                    </div>
                    <p>Ngẫu nhiên 10 cấp mồi · Cơ hội Long Châu</p>
                  </div>
                </div>
                <div className="fs-supply-actions">
                  <button
                    type="button"
                    className={`fs-act ${g.gold >= BAIT_BOX.price ? 'gold' : 'shortfall'}`}
                    disabled={g.gold < BAIT_BOX.price}
                    onClick={() => {
                      act((st) => {
                        const msg = buyBaitBox(st);
                        sfx.buy();
                        useGame.getState().toast(msg, 'ok');
                      });
                      useGame.getState().saveNow();
                      pushAllDebounced();
                    }}
                  >
                    {g.gold >= BAIT_BOX.price
                      ? `🎁 Mở Tráp · 🪙 ${fmt(BAIT_BOX.price)}`
                      : `Thiếu 🪙 ${fmt(BAIT_BOX.price - g.gold)}`}
                  </button>
                </div>
              </article>
            </div>

            {/* 🦀 Nâng Cấp Lồng Cua + Liên kết Xưởng */}
            <div className="fs-trap-card">
              <div className="fs-trap-head">
                <div className="fs-trap-title">
                  <span className="fs-trap-ico">{crabTrapDef.emoji}</span>
                  <div>
                    <h3>{crabTrapDef.name} <small style={{ opacity: 0.7, fontWeight: 700 }}>Cấp {crabTrapDef.tier}/3</small></h3>
                  </div>
                </div>
                <div className="fs-trap-quick-links">
                  <button
                    type="button"
                    className="fs-workshop-link-btn trap"
                    onClick={() => {
                      sfx.open();
                      bus.emit('panel', 'traps');
                    }}
                  >
                    🦀 Quản Lý Lồng ({activeCrabTraps.length}/{crabTrapDef.maxSlots}
                    {readyCrabTraps > 0 ? ` · ✨${readyCrabTraps}` : ''})
                  </button>
                  <button
                    type="button"
                    className="fs-workshop-link-btn boat"
                    onClick={() => {
                      sfx.open();
                      bus.emit('panel', 'bottles');
                    }}
                  >
                    🚤 Xưởng Thuyền
                  </button>
                </div>
              </div>

              <div className="fs-trap-tiers">
                {CRAB_TRAP_TIERS.map((tier) => {
                  const unlocked = crabTrapTierNum >= tier.tier;
                  const isCurrent = crabTrapTierNum === tier.tier;
                  return (
                    <div
                      key={tier.id}
                      className={`fs-trap-tier ${isCurrent ? 'current' : unlocked ? 'done' : ''}`}
                      style={{ borderColor: isCurrent ? tier.accent : undefined }}
                    >
                      <div className="fs-trap-tier-top">
                        <b>
                          {tier.emoji} Cấp {tier.tier} · {tier.name}
                        </b>
                        {isCurrent ? (
                          <span className="fs-status using">Đang dùng</span>
                        ) : unlocked ? (
                          <span className="fs-status owned">✓ Đã mở</span>
                        ) : (
                          <span className="fs-status unowned">🪙 {fmt(tier.upgradeGold)}</span>
                        )}
                      </div>
                      <div className="fs-trap-tier-meta">
                        <span>{tier.maxSlots} lồng</span>
                        <span>· {Math.round(tier.durationMs / 60_000)}p/lượt</span>
                        <span>· 🐚×{tier.shellMult}</span>
                        <span>· 🔮{Math.round(tier.relicChance * 100)}%</span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="fs-trap-foot">
                {nextCrabTrapDef ? (
                  <button
                    type="button"
                    className={`fs-act ${g.gold >= nextCrabTrapDef.upgradeGold ? 'gold' : 'shortfall'}`}
                    style={{ maxWidth: 340 }}
                    disabled={g.gold < nextCrabTrapDef.upgradeGold}
                    onClick={handleUpgradeCrabTrap}
                  >
                    {g.gold >= nextCrabTrapDef.upgradeGold
                      ? `⬆️ Nâng Cấp ${nextCrabTrapDef.name} · 🪙 ${fmt(nextCrabTrapDef.upgradeGold)}`
                      : `Thiếu 🪙 ${fmt(nextCrabTrapDef.upgradeGold - g.gold)} để lên Cấp ${nextCrabTrapDef.tier}`}
                  </button>
                ) : (
                  <span className="fs-trap-max">💎 Cấp tối đa · 4 lồng · 5 phút</span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ---------- TAB 2: 🎣 CẦN CÂU & ĐỔI SÒ (UNIFIED CATALOG) ---------- */}
        {tab === 'rods' && (
          <div className="fs-section">
            {/* Slim Shell Helper Banner when filtering 🐚 Đổi Sò */}
            {originFilter === 'shell' && (
              <div className="fs-shell-slim">
                <div className="fs-shell-slim-left">
                  <PearlShellArt amount={5} size={34} />
                  <div className="fs-shell-slim-copy">
                    <b>
                      🐚 {fmt(shells)} Sò · {ownedExchangeCount}/{SHELL_EXCHANGE_RODS.length} mẫu · 🌟 {resonance}/{RESONANCE_MAX}
                    </b>
                  </div>
                </div>
                <button type="button" className="fs-act gold fs-banner-btn" onClick={() => switchTab('box')}>
                  🎁 Mở Hộp
                </button>
              </div>
            )}

            {/* Clean 2-Line Filter Bar: Source Pills + Search / Rarity Pills */}
            <div className="fs-toolbar-stack">
              <div className="fs-toolbar-row">
                <div className="fs-pills">
                  {(
                    [
                      { id: 'all', label: `Tất cả (${rodList.length})` },
                      { id: 'owned', label: `✓ Đang sở hữu (${ownedRods.size})` },
                      { id: 'shell', label: `🐚 Đổi Sò (${SHELL_EXCHANGE_RODS.length})` },
                      { id: 'gacha', label: '🎁 Độc Quyền Hộp' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`fs-pill ${opt.id === 'shell' ? 'is-shell' : ''} ${originFilter === opt.id ? 'on' : ''}`}
                      onClick={() => {
                        sfx.click();
                        setOriginFilter(opt.id);
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="fs-search-wrap">
                  <input
                    type="text"
                    className="fs-search-input"
                    value={rodSearch}
                    placeholder="🔍 Tìm tên cần câu..."
                    aria-label="Tìm tên cần câu"
                    onChange={(e) => setRodSearch(e.target.value)}
                    onFocus={() => bus.emit('typing', true)}
                    onBlur={() => bus.emit('typing', false)}
                  />
                  {rodSearch && (
                    <button
                      type="button"
                      className="fs-search-clear"
                      onClick={() => setRodSearch('')}
                      aria-label="Xóa tìm kiếm"
                    >
                      ✕
                    </button>
                  )}
                </div>
              </div>

              <div className="fs-toolbar-row">
                <div className="fs-pills">
                  {RARITY_FILTERS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className={`fs-pill sm ${rodFilter === f.id ? 'on' : ''}`}
                      style={
                        f.id !== 'all' && rodFilter !== f.id
                          ? { color: RARITY_COLOR[f.id as RodRarity] }
                          : undefined
                      }
                      onClick={() => {
                        sfx.click();
                        setRodFilter(f.id);
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="fs-count-pill">{filteredRods.length} mẫu cần</span>
              </div>
            </div>

            {filteredRods.length === 0 ? (
              <div className="fs-empty">Không có cây cần nào khớp bộ lọc hiện tại.</div>
            ) : (
              <div className="fs-grid">
                {filteredRods.map((r) => {
                  const isEquipped = g.fishingGear.rod === r.id;
                  const isOwned = ownedRods.has(r.id);
                  const shellEntry = SHELL_EXCHANGE_BY_ID[r.id];
                  const isExclusive = isGachaExclusiveRod(r.id);
                  const canExchange = Boolean(shellEntry && shells >= shellEntry.costShells);
                  const shellShort = shellEntry ? Math.max(0, shellEntry.costShells - shells) : 0;
                  const shellPct = shellEntry ? Math.min(100, Math.round((shells / shellEntry.costShells) * 100)) : 0;
                  const rCol = RARITY_COLOR[r.rarity];

                  const sizePct = Math.round(r.size * 100);
                  const rareTxt = Number.isInteger(r.rare) ? `×${r.rare}` : `×${r.rare.toFixed(1)}`;

                  return (
                    <article
                      key={r.id}
                      className={`fs-card ${isEquipped ? 'equipped' : ''} ${!isOwned ? 'locked' : ''} ${!isOwned && canExchange ? 'can-claim' : ''}`}
                      style={{ ['--rc' as string]: rCol }}
                      title={`${r.name} (${RARITY_NAME[r.rarity]})${r.desc ? ` — ${r.desc}` : ''}`}
                    >
                      <div className="fs-card-top">
                        <span className="fs-rar" style={{ color: rCol, borderColor: `${rCol}66` }} title={RARITY_NAME[r.rarity]}>
                          <i className="fs-rar-dot" style={{ background: rCol }} />
                          {r.rarity}
                        </span>
                        {isEquipped ? (
                          <span className="fs-status using">✓ Đang dùng</span>
                        ) : isOwned ? (
                          <span className="fs-status perm">♾️ Sở hữu</span>
                        ) : shellEntry ? (
                          <span className={`fs-status ${canExchange ? 'shell-ready' : 'shell-tag'}`}>
                            🐚 {fmt(shellEntry.costShells)}
                          </span>
                        ) : isExclusive ? (
                          <span className="fs-status excl-tag">🎁 Hộp</span>
                        ) : null}
                      </div>

                      <div className="fs-art">
                        <RodVisual
                          rodId={r.id}
                          rarity={r.rarity}
                          reelId={tackle.reel.id}
                          width={150}
                          height={70}
                          animated={isOwned || isEquipped}
                        />
                      </div>

                      <h4 className="fs-name" title={r.desc || r.name}>
                        {r.name}
                        {g.rodEnchants?.[r.id] && (
                          <RodEnchantBadge enchantId={g.rodEnchants[r.id]} size="xs" style={{ marginLeft: 5 }} />
                        )}
                      </h4>

                      {/* 3 Concise Numeric Stat Tags: Hiếm · Cỡ · Cắn */}
                      <div className="fs-stat-pills">
                        <div className="fs-stat-pill">
                          <span>Hiếm</span>
                          <b className="c-amber">{rareTxt}</b>
                        </div>
                        <div className="fs-stat-pill">
                          <span>Cỡ</span>
                          <b className="c-mint">{sizePct > 0 ? `+${sizePct}%` : 'Chuẩn'}</b>
                        </div>
                        <div className="fs-stat-pill">
                          <span>Cắn</span>
                          <b className="c-sky">{getBiteTier(r.bite)}</b>
                        </div>
                      </div>

                      {/* Thin shell progress indicator only in Đổi Sò filter for unowned rods */}
                      {originFilter === 'shell' && !isOwned && shellEntry && (
                        <div className="fs-shell-bar-thin" title={`Đã tích ${fmt(Math.min(shells, shellEntry.costShells))}/${fmt(shellEntry.costShells)} Sò (${shellPct}%)`}>
                          <i className={canExchange ? 'ready' : ''} style={{ width: `${shellPct}%` }} />
                        </div>
                      )}

                      <div className="fs-card-foot">
                        {isEquipped ? (
                          <button type="button" className="fs-act active" disabled>
                            ✓ Đang dùng
                          </button>
                        ) : isOwned ? (
                          <button type="button" className="fs-act primary" onClick={() => pickRod(r.id)}>
                            Trang bị
                          </button>
                        ) : shellEntry ? (
                          canExchange ? (
                            <button
                              type="button"
                              className="fs-act shell-cta"
                              onClick={() => handleExchangeRod(r.id)}
                            >
                              🐚 Đổi {fmt(shellEntry.costShells)} Sò
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="fs-act shortfall"
                              disabled
                              title={`Cần ${fmt(shellEntry.costShells)} Sò Biển — mở Hộp Quà Cần để tích thêm`}
                            >
                              Thiếu 🐚 {fmt(shellShort)}
                            </button>
                          )
                        ) : (
                          <button type="button" className="fs-act excl-btn" onClick={() => switchTab('box')}>
                            🎁 Mở Hộp
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ---------- TAB 3: ⚙️ MÁY & PHAO (UNIFIED SUB-TOGGLE) ---------- */}
        {tab === 'tackle' && (
          <div className="fs-section">
            <div className="fs-toolbar">
              <div className="fs-sub-switch" role="tablist" aria-label="Chọn Máy Câu hoặc Phao Câu">
                <button
                  type="button"
                  role="tab"
                  aria-selected={tackleSub === 'reels'}
                  className={`fs-sub-btn ${tackleSub === 'reels' ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setTackleSub('reels');
                  }}
                >
                  ⚙️ Máy Câu <em>{ownedReels.size}/{REELS.length}</em>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tackleSub === 'bobbers'}
                  className={`fs-sub-btn ${tackleSub === 'bobbers' ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setTackleSub('bobbers');
                  }}
                >
                  🎈 Phao Câu <em>{ownedBobbers.size}/{BOBBERS.length}</em>
                </button>
              </div>
            </div>

            {tackleSub === 'reels' ? (
              <div className="fs-grid">
                {REELS.map((r) => {
                  const isOwned = ownedReels.has(r.id);
                  const isEquipped = tackle.reel.id === r.id;
                  const costGems = r.priceGems ?? 0;
                  const costGold = r.priceGold ?? 0;
                  const canAfford = costGems > 0 ? g.gems >= costGems : g.gold >= costGold;
                  const shortAmt = costGems > 0 ? Math.max(0, costGems - g.gems) : Math.max(0, costGold - g.gold);
                  const slowPct = Math.round((1 - r.slowMult) * 100);
                  const bitePct = Math.round((1 - r.biteMult) * 100);
                  const snapPct = Math.round((1 - r.snapMult) * 100);
                  const rCol = RARITY_COLOR[r.rarity];

                  const statPills: { label: string; value: string; cls: string }[] = [
                    { label: 'Vùng xanh', value: `+${Math.round(r.zoneBonus * 100)}%`, cls: 'c-mint' },
                    slowPct > 0
                      ? { label: 'Tốc kim', value: `-${slowPct}%`, cls: 'c-sky' }
                      : { label: 'Cắn nhanh', value: bitePct > 0 ? `+${bitePct}%` : 'Chuẩn', cls: 'c-sky' },
                    r.rareMult > 1
                      ? { label: 'Cá hiếm', value: `×${r.rareMult.toFixed(2)}`, cls: 'c-amber' }
                      : { label: 'Bền dây', value: snapPct > 0 ? `+${snapPct}%` : 'Chuẩn', cls: 'c-violet' },
                  ];

                  return (
                    <article
                      key={r.id}
                      className={`fs-card ${isEquipped ? 'equipped' : ''}`}
                      style={{ ['--rc' as string]: rCol }}
                      title={`${r.name} (${RARITY_NAME[r.rarity]})${r.desc ? ` — ${r.desc}` : ''}`}
                      onMouseEnter={() => setHoverReel(r.id)}
                      onMouseLeave={() => setHoverReel((prev) => (prev === r.id ? null : prev))}
                    >
                      <div className="fs-card-top">
                        <span className="fs-rar" style={{ color: rCol, borderColor: `${rCol}66` }} title={RARITY_NAME[r.rarity]}>
                          <i className="fs-rar-dot" style={{ background: rCol }} />
                          {r.rarity}
                        </span>
                        {isEquipped ? (
                          <span className="fs-status using">✓ Đang dùng</span>
                        ) : isOwned ? (
                          <span className="fs-status owned">✓ Sở hữu</span>
                        ) : null}
                      </div>

                      <div className="fs-art">
                        <ReelVisual reelId={r.id} size={74} spinning={isEquipped || hoverReel === r.id} />
                      </div>

                      <h4 className="fs-name">{r.name}</h4>

                      <div className="fs-stat-pills">
                        {statPills.map((s) => (
                          <div key={s.label} className="fs-stat-pill">
                            <span>{s.label}</span>
                            <b className={s.cls}>{s.value}</b>
                          </div>
                        ))}
                      </div>

                      <div className="fs-card-foot">
                        {isEquipped ? (
                          <button type="button" className="fs-act active" disabled>
                            ✓ Đang dùng
                          </button>
                        ) : isOwned ? (
                          <button type="button" className="fs-act primary" onClick={() => handleReelAction(r.id, true)}>
                            Trang bị
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={`fs-act ${!canAfford ? 'shortfall' : costGems > 0 ? 'gem' : 'gold'}`}
                            disabled={!canAfford}
                            title={
                              canAfford
                                ? `Mua ${r.name}`
                                : `Giá ${costGems > 0 ? `💎 ${fmt(costGems)}` : `🪙 ${fmt(costGold)}`}`
                            }
                            onClick={() => handleReelAction(r.id, false)}
                          >
                            {!canAfford
                              ? costGems > 0
                                ? `Thiếu 💎 ${fmt(shortAmt)}`
                                : `Thiếu 🪙 ${fmt(shortAmt)}`
                              : costGems > 0
                              ? `Mua · 💎 ${fmt(costGems)}`
                              : costGold > 0
                              ? `Mua · 🪙 ${fmt(costGold)}`
                              : 'Nhận miễn phí'}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="fs-grid">
                {BOBBERS.map((b) => {
                  const isOwned = ownedBobbers.has(b.id);
                  const isEquipped = tackle.bobber.id === b.id;
                  const costGems = b.priceGems ?? 0;
                  const costGold = b.priceGold ?? 0;
                  const canAfford = costGems > 0 ? g.gems >= costGems : g.gold >= costGold;
                  const shortAmt = costGems > 0 ? Math.max(0, costGems - g.gems) : Math.max(0, costGold - g.gold);
                  const bitePct = Math.round((1 - b.biteMult) * 100);
                  const sizePct = Math.round(b.sizeBonus * 100);
                  const rCol = RARITY_COLOR[b.rarity];

                  return (
                    <article
                      key={b.id}
                      className={`fs-card ${isEquipped ? 'equipped' : ''}`}
                      style={{ ['--rc' as string]: rCol }}
                      title={`${b.name} (${RARITY_NAME[b.rarity]})${b.desc ? ` — ${b.desc}` : ''}`}
                    >
                      <div className="fs-card-top">
                        <span className="fs-rar" style={{ color: rCol, borderColor: `${rCol}66` }} title={RARITY_NAME[b.rarity]}>
                          <i className="fs-rar-dot" style={{ background: rCol }} />
                          {b.rarity}
                        </span>
                        {isEquipped ? (
                          <span className="fs-status using">✓ Đang dùng</span>
                        ) : isOwned ? (
                          <span className="fs-status owned">✓ Sở hữu</span>
                        ) : null}
                      </div>

                      <div className="fs-art">
                        <BobberVisual bobberId={b.id} size={68} animated />
                      </div>

                      <h4 className="fs-name">{b.name}</h4>

                      <div className="fs-stat-pills">
                        <div className="fs-stat-pill">
                          <span>Cắn</span>
                          <b className="c-sky">{bitePct > 0 ? `+${bitePct}%` : 'Chuẩn'}</b>
                        </div>
                        <div className="fs-stat-pill">
                          <span>Hiếm</span>
                          <b className="c-amber">{b.rareMult > 1 ? `×${b.rareMult.toFixed(2)}` : '×1.0'}</b>
                        </div>
                        <div className="fs-stat-pill">
                          <span>Cỡ cá</span>
                          <b className="c-mint">{sizePct > 0 ? `+${sizePct}%` : 'Chuẩn'}</b>
                        </div>
                      </div>

                      <div className="fs-card-foot">
                        {isEquipped ? (
                          <button type="button" className="fs-act active" disabled>
                            ✓ Đang dùng
                          </button>
                        ) : isOwned ? (
                          <button type="button" className="fs-act primary" onClick={() => handleBobberAction(b.id, true)}>
                            Trang bị
                          </button>
                        ) : (
                          <button
                            type="button"
                            className={`fs-act ${!canAfford ? 'shortfall' : costGems > 0 ? 'gem' : 'gold'}`}
                            disabled={!canAfford}
                            title={
                              canAfford
                                ? `Mua ${b.name}`
                                : `Giá ${costGems > 0 ? `💎 ${fmt(costGems)}` : `🪙 ${fmt(costGold)}`}`
                            }
                            onClick={() => handleBobberAction(b.id, false)}
                          >
                            {!canAfford
                              ? costGems > 0
                                ? `Thiếu 💎 ${fmt(shortAmt)}`
                                : `Thiếu 🪙 ${fmt(shortAmt)}`
                              : costGems > 0
                              ? `Mua · 💎 ${fmt(costGems)}`
                              : costGold > 0
                              ? `Mua · 🪙 ${fmt(costGold)}`
                              : 'Nhận miễn phí'}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ---------- TAB 4: 🎁 HỘP QUÀ CẦN ---------- */}
        {tab === 'box' && (
          <div className="fs-section">
            {/* Clean Compact Resonance Bar (0/100) */}
            <div
              className={`fs-resonance-card ${resonanceReady ? 'ready' : ''}`}
              title="Đầy 100 Khí Vận chắc chắn nổ Cần Vĩnh Viễn! Mỗi hộp rơi 🐚 ×1–×5 Sò Biển (Gỗ +1 · Bạc +2 · Hoàng Kim +6 · Thần Thoại +14)."
            >
              <div className="fs-res-top">
                <div className="fs-res-title">
                  <span className="fs-res-icon">🌟</span>
                  <b>
                    Khí Vận Thần Ngư{' '}
                    <span className="fs-res-num">
                      {resonance}/{RESONANCE_MAX}
                    </span>
                  </b>
                </div>
                <button
                  type="button"
                  className="fs-res-shell-btn"
                  onClick={() => {
                    sfx.click();
                    setTab('rods');
                    setOriginFilter('shell');
                    setRodFilter('all');
                  }}
                >
                  <span>🐚 {fmt(shells)} Sò</span>
                  <small>Đổi Cần →</small>
                </button>
              </div>

              <div className="fs-res-bar-wrap" role="progressbar" aria-valuenow={resonance} aria-valuemin={0} aria-valuemax={RESONANCE_MAX}>
                <div className="fs-res-bar-fill" style={{ width: `${Math.min(100, (resonance / RESONANCE_MAX) * 100)}%` }} />
                <span className="fs-res-bar-label">
                  {resonanceReady
                    ? '✨ ĐẦY 100% — NỔ CẦN VĨNH VIỄN!'
                    : `Còn ${RESONANCE_MAX - resonance} Khí Vận`}
                </span>
              </div>
            </div>

            {/* Spacious 2x2 Gacha Box Showcase */}
            <div className="fs-box-showcase">
              {ROD_BOXES.map((b) => {
                const cfg = getRodShellBoxConfig(b.id);
                const unit = b.gems ?? b.price;
                const have = b.gems ? g.gems : g.gold;
                const cur = b.gems ? '💎' : '🪙';
                const isMythicBox = b.id === 'box_mythic';
                const showOdds = Boolean(expandedOdds[b.id]);
                const shellEntries = (Object.entries(cfg.shellWeights) as [string, number][]).map(
                  ([k, w]) => [Number(k) as ShellDropAmount, w] as const,
                );
                const totalWeight = shellEntries.reduce((s, [, w]) => s + w, 0) || 100;
                const can1 = have >= unit;
                const can10 = have >= unit * 10;

                return (
                  <article
                    key={b.id}
                    className={`fs-card fs-box-card ${b.gems ? 'vip' : ''} ${isMythicBox ? 'mythic-box' : ''}`}
                    style={{
                      ['--rc' as string]: isMythicBox ? '#f43f5e' : b.gems ? '#a855f7' : b.id === 'box_silver' ? '#38bdf8' : '#f59e0b',
                    }}
                  >
                    <div className="fs-card-top">
                      <span
                        className="fs-rar"
                        style={{
                          color: isMythicBox ? '#fb7185' : b.gems ? '#c084fc' : b.id === 'box_silver' ? '#7dd3fc' : '#fbbf24',
                          borderColor: isMythicBox ? '#fb718566' : b.gems ? '#c084fc66' : b.id === 'box_silver' ? '#7dd3fc66' : '#fbbf2466',
                        }}
                      >
                        {isMythicBox ? '👑 Tối Thượng' : b.gems ? '💎 Hộp VIP' : b.id === 'box_silver' ? '🥈 Hộp Bạc' : '📦 Hộp Sơ Cấp'}
                      </span>
                      <div className="fs-box-badges">
                        <span className="fs-shell-range-pill">🐚 ×{cfg.shellRange[0]}–{cfg.shellRange[1]}</span>
                        <span className="fs-res-gain-pill">+{cfg.resonanceGain} 🌟</span>
                      </div>
                    </div>

                    <div className="fs-box-mid">
                      <div className="fs-art fs-box-art">
                        <img src={chestURL(b.id)} alt={b.name} className="fs-chest-img" />
                      </div>
                      <div className="fs-box-copy">
                        <h4 className="fs-name">{b.name}</h4>
                        <OddsBar odds={b.odds} />
                        <button
                          type="button"
                          className={`fs-odds-toggle ${showOdds ? 'open' : ''}`}
                          onClick={() => toggleBoxOdds(b.id)}
                        >
                          <span>📊 Tỉ lệ chi tiết</span>
                          <i>{showOdds ? '▲' : '▼'}</i>
                        </button>
                      </div>
                    </div>

                    {showOdds && (
                      <div className="fs-odds-drawer">
                        <div className="fs-odds-group">
                          <span className="fs-odds-k">🐚 Sò Biển mỗi lượt (Max ×5):</span>
                          <div className="fs-odds-pills">
                            {shellEntries.map(([qty, w]) => (
                              <span key={qty} className={`fs-odds-chip ${qty === 5 ? 'max' : ''}`}>
                                🐚×{qty} <b>{Math.round((w / totalWeight) * 100)}%</b>
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="fs-odds-group">
                          <span className="fs-odds-k">♾️ Tỉ lệ nổ Cần Vĩnh Viễn trực tiếp:</span>
                          <div className="fs-odds-pills">
                            {(Object.entries(cfg.permChanceByRarity) as [RodRarity, number][]).map(([rar, prob]) => (
                              <span
                                key={rar}
                                className="fs-odds-chip perm"
                                style={{ color: RARITY_COLOR[rar], borderColor: `${RARITY_COLOR[rar]}55` }}
                              >
                                {rar} <b>{formatPermRatePct(prob)}</b>
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="fs-odds-group">
                          <span className="fs-odds-k">🌟 Phẩm khi Bùng Nổ Khí Vận (100/100):</span>
                          <div className="fs-odds-pills">
                            {(Object.entries(b.odds) as [RodRarity, number][]).map(([rar, prob]) => (
                              <span key={rar} className="fs-odds-chip" style={{ color: RARITY_COLOR[rar] }}>
                                {rar} <b>{pct(prob ?? 0)}</b>
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    )}

                    <div className="fs-card-foot">
                      <div className="fs-box-btn-row">
                        <button
                          type="button"
                          className={`fs-act ${!can1 ? 'shortfall' : isMythicBox ? 'mythic' : b.gems ? 'gem' : 'gold'}`}
                          disabled={!can1}
                          title={`Mở 1 hộp (${cur} ${fmt(unit)})`}
                          onClick={() => open(b.id, 1)}
                        >
                          {can1 ? `Mở ×1 · ${cur} ${fmt(unit)}` : `Thiếu ${cur} ${fmt(unit - have)}`}
                        </button>
                        <button
                          type="button"
                          className={`fs-act ${!can10 ? 'shortfall' : isMythicBox ? 'mythic' : b.gems ? 'gem' : 'gold'}`}
                          disabled={!can10}
                          title={`Mở 10 hộp (${cur} ${fmt(unit * 10)})`}
                          onClick={() => open(b.id, 10)}
                        >
                          {can10 ? `Mở ×10 · ${cur} ${fmt(unit * 10)}` : `×10 · ${cur} ${fmt(unit * 10)}`}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="fs-dup-strip">
              <span>♾️ Trùng Cần Vĩnh Viễn hoàn thưởng Sò:</span>
              <div className="fs-dup-list">
                {(Object.entries(DUP_PERM_ROD_SHELLS) as [RodRarity, number][]).map(([r, v]) => (
                  <span key={r} style={{ color: RARITY_COLOR[r] }}>
                    {r} +{fmt(v)}🐚
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ---------- TAB 5: 🔮 PHÙ PHÉP & VẬT TỔ (UNIFIED SUB-TOGGLE) ---------- */}
        {tab === 'magic' && (
          <div className="fs-section">
            <div className="fs-toolbar">
              <div className="fs-sub-switch" role="tablist" aria-label="Chọn Phù Phép hoặc Vật Tổ">
                <button
                  type="button"
                  role="tab"
                  aria-selected={magicSub === 'enchant'}
                  className={`fs-sub-btn ${magicSub === 'enchant' ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setMagicSub('enchant');
                  }}
                >
                  🔮 Bệ Phù Phép <em>🔮{enchantRelics}{cosmicRelics > 0 ? ` · 🌌${cosmicRelics}` : ''}</em>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={magicSub === 'totems'}
                  className={`fs-sub-btn ${magicSub === 'totems' ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setMagicSub('totems');
                  }}
                >
                  🗿 Vật Tổ Thời Tiết {activeTotem && <em className="live">ON</em>}
                </button>
              </div>
            </div>

            {magicSub === 'enchant' ? (
              <div className="fs-altar-grid">
                <div className="fs-altar-panel">
                  <div className="fs-altar-head">
                    <h3>🔮 Bệ Phù Phép</h3>
                    <div className="fs-relic-pills">
                      <span className="fs-relic-pill normal" title="Cổ Vật Phù Phép thường (R → MYTHIC)">
                        🔮 {enchantRelics}
                      </span>
                      <span className="fs-relic-pill cosmic" title="Cổ Vật Vũ Trụ (đảm bảo SR+)">
                        🌌 {cosmicRelics}
                      </span>
                    </div>
                  </div>

                  <div className="fs-rod-picker" aria-label="Chọn cần câu để phù phép">
                    {ownedRodList.map((r) => {
                      const encId = g.rodEnchants?.[r.id];
                      const encDef = encId ? ROD_ENCHANT_BY_ID[encId] : null;
                      const active = selectedEnchantRod.id === r.id;
                      return (
                        <button
                          key={r.id}
                          type="button"
                          className={`fs-rod-pick-chip ${active ? 'on' : ''}`}
                          style={{ borderColor: active ? RARITY_COLOR[r.rarity] : undefined }}
                          onClick={() => {
                            sfx.click();
                            setEnchantRodId(r.id);
                          }}
                        >
                          <span>{r.emoji}</span>
                          <span className="fs-rod-pick-name">{r.name}</span>
                          {g.fishingGear.rod === r.id && <em className="fs-rod-pick-eq">Đang cầm</em>}
                          {encDef && (
                            <span className="fs-rod-pick-enc" style={{ color: encDef.color }}>
                              {encDef.emoji}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div
                    className={`fs-altar-stage ${enchantSpinning ? 'is-rolling' : ''}`}
                    style={{
                      borderColor: selectedRodEnchantDef
                        ? `${selectedRodEnchantDef.color}88`
                        : `${RARITY_COLOR[selectedEnchantRod.rarity]}55`,
                    }}
                  >
                    <EnchantAltarArt
                      color={selectedRodEnchantDef?.color ?? RARITY_COLOR[selectedEnchantRod.rarity]}
                      secondary={selectedRodEnchantDef ? '#38bdf8' : '#c084fc'}
                      size={220}
                      spinning={enchantSpinning}
                    />
                    <div className="fs-altar-rod-wrap">
                      <RodVisual
                        rodId={selectedEnchantRod.id}
                        rarity={selectedEnchantRod.rarity}
                        reelId={tackle.reel.id}
                        width={176}
                        height={90}
                        animated
                      />
                    </div>
                    <div className="fs-altar-rod-label">
                      <b>{selectedEnchantRod.name}</b>
                      <span style={{ color: RARITY_COLOR[selectedEnchantRod.rarity] }}>
                        {selectedEnchantRod.rarity}
                      </span>
                    </div>
                  </div>

                  <div
                    key={enchantFlash?.seq ?? 'steady'}
                    className={`fs-altar-current ${enchantFlash && enchantFlash.id === selectedRodEnchantId ? 'just-rolled' : ''}`}
                    title={selectedRodEnchantDef?.desc || 'Dùng Cổ Vật Phù Phép để khắc nội tại cho cây cần này'}
                    style={
                      selectedRodEnchantDef
                        ? {
                            borderColor: `${selectedRodEnchantDef.color}88`,
                            background: `radial-gradient(circle at 12% 50%, ${selectedRodEnchantDef.color}24, rgba(15, 23, 42, 0.78) 68%)`,
                          }
                        : undefined
                    }
                  >
                    {selectedRodEnchantDef ? (
                      <>
                        <div className="fs-altar-cur-top">
                          <RodEnchantBadge enchantId={selectedRodEnchantDef.id} size="md" showRarity />
                          {enchantFlash && enchantFlash.id === selectedRodEnchantId && (
                            <span className="fs-altar-new-tag">✨ MỚI!</span>
                          )}
                        </div>
                        <b className="fs-altar-cur-sum" style={{ color: selectedRodEnchantDef.color }}>
                          {selectedRodEnchantDef.summary}
                        </b>
                      </>
                    ) : (
                      <div className="fs-altar-empty">
                        <b>Chưa phù phép</b>
                        <p>Dùng 🔮 hoặc 🌌 để khắc 1 nội tại ngẫu nhiên</p>
                      </div>
                    )}
                  </div>

                  <div className="fs-altar-ctas">
                    <button
                      type="button"
                      className="fs-altar-btn normal"
                      disabled={enchantSpinning || enchantRelics < 1}
                      onClick={() => handleEnchantRod(false)}
                    >
                      <span>✨ Phù Phép Cần</span>
                      <small>{enchantRelics > 0 ? `Dùng 1 🔮 (có ${enchantRelics})` : 'Cần 1 🔮 Cổ Vật'}</small>
                    </button>
                    <button
                      type="button"
                      className="fs-altar-btn cosmic"
                      disabled={enchantSpinning || cosmicRelics < 1}
                      onClick={() => handleEnchantRod(true)}
                    >
                      <span>🌌 Phù Phép Vũ Trụ (SR+)</span>
                      <small>{cosmicRelics > 0 ? `Dùng 1 🌌 (có ${cosmicRelics})` : 'Cần 1 🌌 Vũ Trụ'}</small>
                    </button>
                  </div>

                  <div className="fs-relic-shop">
                    <div className="fs-relic-buy-row">
                      <div className="fs-relic-buy-info">
                        <b>🔮 {RELIC_PRICES.normal.name}</b>
                        <span>R → MYTHIC</span>
                      </div>
                      <div className="fs-relic-buy-btns">
                        <button
                          type="button"
                          className={`fs-mini-buy ${g.gold >= RELIC_PRICES.normal.gold ? 'gold' : 'shortfall'}`}
                          disabled={g.gold < RELIC_PRICES.normal.gold}
                          onClick={() => handleBuyRelic('normal', 'gold')}
                        >
                          {g.gold >= RELIC_PRICES.normal.gold
                            ? `🪙 ${fmt(RELIC_PRICES.normal.gold)}`
                            : `Thiếu 🪙 ${fmt(RELIC_PRICES.normal.gold - g.gold)}`}
                        </button>
                        <button
                          type="button"
                          className={`fs-mini-buy ${shells >= RELIC_PRICES.normal.shells ? 'shell' : 'shortfall'}`}
                          disabled={shells < RELIC_PRICES.normal.shells}
                          onClick={() => handleBuyRelic('normal', 'shells')}
                        >
                          {shells >= RELIC_PRICES.normal.shells
                            ? `🐚 ${RELIC_PRICES.normal.shells}`
                            : `Thiếu 🐚 ${RELIC_PRICES.normal.shells - shells}`}
                        </button>
                      </div>
                    </div>

                    <div className="fs-relic-buy-row">
                      <div className="fs-relic-buy-info">
                        <b>🌌 {RELIC_PRICES.cosmic.name}</b>
                        <span>Đảm bảo SR+</span>
                      </div>
                      <div className="fs-relic-buy-btns">
                        <button
                          type="button"
                          className={`fs-mini-buy ${g.gold >= RELIC_PRICES.cosmic.gold ? 'gold' : 'shortfall'}`}
                          disabled={g.gold < RELIC_PRICES.cosmic.gold}
                          onClick={() => handleBuyRelic('cosmic', 'gold')}
                        >
                          {g.gold >= RELIC_PRICES.cosmic.gold
                            ? `🪙 ${fmt(RELIC_PRICES.cosmic.gold)}`
                            : `Thiếu 🪙 ${fmt(RELIC_PRICES.cosmic.gold - g.gold)}`}
                        </button>
                        <button
                          type="button"
                          className={`fs-mini-buy ${shells >= RELIC_PRICES.cosmic.shells ? 'shell' : 'shortfall'}`}
                          disabled={shells < RELIC_PRICES.cosmic.shells}
                          onClick={() => handleBuyRelic('cosmic', 'shells')}
                        >
                          {shells >= RELIC_PRICES.cosmic.shells
                            ? `🐚 ${RELIC_PRICES.cosmic.shells}`
                            : `Thiếu 🐚 ${RELIC_PRICES.cosmic.shells - shells}`}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Sổ Tay 10 Dòng Phù Phép */}
                <div className="fs-codex-panel">
                  <div className="fs-codex-head">
                    <h4>📜 10 Dòng Phù Phép</h4>
                    <div className="fs-codex-toggle">
                      <button
                        type="button"
                        className={`fs-pill sm ${!codexCosmicOdds ? 'on' : ''}`}
                        onClick={() => setCodexCosmicOdds(false)}
                      >
                        🔮 Thường
                      </button>
                      <button
                        type="button"
                        className={`fs-pill sm ${codexCosmicOdds ? 'on' : ''}`}
                        onClick={() => setCodexCosmicOdds(true)}
                      >
                        🌌 Vũ Trụ
                      </button>
                    </div>
                  </div>

                  <div className="fs-codex-list">
                    {ROD_ENCHANTS.map((enc) => {
                      const rate = codexOdds[enc.id] ?? 0;
                      const isActive = selectedRodEnchantId === enc.id;
                      return (
                        <div
                          key={enc.id}
                          className={`fs-codex-row ${isActive ? 'active' : ''} ${rate === 0 ? 'dim' : ''}`}
                          style={{ borderColor: isActive ? enc.color : undefined }}
                          title={enc.desc}
                        >
                          <div className="fs-codex-left">
                            <span className="fs-codex-emoji">{enc.emoji}</span>
                            <div className="fs-codex-copy">
                              <div className="fs-codex-title">
                                <b style={{ color: enc.color }}>{enc.name}</b>
                                <span
                                  className="fs-codex-rar"
                                  style={{ color: RARITY_COLOR[enc.rarity], borderColor: `${RARITY_COLOR[enc.rarity]}66` }}
                                >
                                  {enc.rarity}
                                </span>
                                {isActive && <span className="fs-codex-owned">✓ Đang có</span>}
                              </div>
                              <span className="fs-codex-sum">{enc.summary}</span>
                            </div>
                          </div>
                          <span className="fs-codex-rate">{rate > 0 ? `${rate}%` : '—'}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {activeTotem && (
                  <div
                    className="fs-active-totem-bar"
                    style={{
                      borderColor: `${activeTotem.color}99`,
                      background: `linear-gradient(135deg, ${activeTotem.color}28, rgba(15, 23, 42, 0.82))`,
                    }}
                  >
                    <div className="fs-active-totem-left">
                      <WeatherTotemBadge totemId={activeTotem.id} remainingMs={activeTotem.remainingMs} />
                      <span>{activeTotem.summary}</span>
                    </div>
                  </div>
                )}

                <div className="fs-totem-grid">
                  {WEATHER_TOTEMS.map((t) => {
                    const owned = g.totems?.[t.id] ?? 0;
                    const isRunning = activeTotem?.id === t.id;
                    const canGold = g.gold >= t.priceGold;
                    const canShell = shells >= t.priceShells;
                    return (
                      <article
                        key={t.id}
                        className={`fs-totem-card ${isRunning ? 'is-running' : ''}`}
                        style={{ ['--tc' as string]: t.color }}
                        title={t.desc}
                      >
                        <div className="fs-totem-top">
                          <div className="fs-totem-icon" style={{ boxShadow: `0 0 18px ${t.glow}` }}>
                            {t.emoji}
                          </div>
                          <div className="fs-totem-title-col">
                            <div className="fs-totem-name-row">
                              <h4>{t.name}</h4>
                              {isRunning ? (
                                <span className="fs-totem-live">
                                  🟢 {formatEventCountdown(activeTotem.remainingMs)}
                                </span>
                              ) : (
                                <span className={`fs-status ${owned > 0 ? 'owned' : 'unowned'}`}>
                                  ×{owned}
                                </span>
                              )}
                            </div>
                            <b className="fs-totem-sum" style={{ color: t.color }}>
                              {t.summary}
                            </b>
                          </div>
                        </div>

                        <div className="fs-totem-actions">
                          <button
                            type="button"
                            className={`fs-mini-buy ${canGold ? 'gold' : 'shortfall'}`}
                            disabled={!canGold}
                            onClick={() => handleBuyTotem(t.id, 'gold')}
                          >
                            {canGold ? `🪙 ${fmt(t.priceGold)}` : `Thiếu 🪙 ${fmt(t.priceGold - g.gold)}`}
                          </button>
                          <button
                            type="button"
                            className={`fs-mini-buy ${canShell ? 'shell' : 'shortfall'}`}
                            disabled={!canShell}
                            onClick={() => handleBuyTotem(t.id, 'shells')}
                          >
                            {canShell ? `🐚 ${t.priceShells}` : `Thiếu 🐚 ${t.priceShells - shells}`}
                          </button>
                          <button
                            type="button"
                            className="fs-totem-use-btn"
                            disabled={owned < 1}
                            onClick={() => handleActivateTotem(t.id)}
                          >
                            ⚡ Kích Hoạt (10p)
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        )}
      </div>

      {/* ==================== HOẠT CẢNH MỞ HỘP SÒ BIỂN & CẦN VĨNH VIỄN ==================== */}
      {opening && (
        <BoxOpening
          key={opening.nonce}
          box={opening.box}
          results={opening.results}
          reelId={tackle.reel.id}
          equippedRodId={g.fishingGear.rod}
          currentShells={shells}
          currentResonance={resonance}
          gold={g.gold}
          gems={g.gems}
          onClose={() => setOpening(null)}
          onEquipRod={(rodId) => {
            pickRod(rodId);
          }}
          onGoShellShop={() => {
            setOpening(null);
            sfx.click();
            setTab('rods');
            setOriginFilter('shell');
            setRodFilter('all');
          }}
          onAgain={(n) => open(opening.box, n)}
        />
      )}
    </div>
  );
}

type Stage = 'shake' | 'burst' | 'reveal';

function BoxOpening({
  box,
  results,
  reelId,
  equippedRodId,
  currentShells,
  currentResonance,
  gold,
  gems,
  onClose,
  onEquipRod,
  onGoShellShop,
  onAgain,
}: {
  box: string;
  results: BoxResult[];
  reelId?: string;
  equippedRodId: string;
  currentShells: number;
  currentResonance: number;
  gold: number;
  gems: number;
  onClose: () => void;
  onEquipRod: (rodId: string) => void;
  onGoShellShop: () => void;
  onAgain: (n: number) => void;
}) {
  const [stage, setStage] = useState<Stage>('shake');

  const boxDef = useMemo(() => ROD_BOXES.find((b) => b.id === box), [box]);
  const unit = boxDef ? boxDef.gems ?? boxDef.price : 0;
  const cur = boxDef?.gems ? '💎' : '🪙';
  const haveMoney = boxDef?.gems ? gems : gold;

  const permDrops = useMemo(
    () => results.filter((r): r is BoxResult & { rod: RodDef } => r.kind === 'rod' && Boolean(r.rod)),
    [results],
  );
  const totalShells = useMemo(() => results.reduce((s, r) => s + (r.shells ?? 0), 0), [results]);
  const hasMaxShell = useMemo(() => results.some((r) => r.kind === 'shells' && r.shells >= 5), [results]);
  const anyFromResonance = useMemo(() => permDrops.some((r) => r.fromResonance), [permDrops]);

  const bestPerm = useMemo(() => {
    if (!permDrops.length) return null;
    return permDrops.reduce((a, b) => (RANK(b.rod.rarity) > RANK(a.rod.rarity) ? b : a));
  }, [permDrops]);

  const auraColor = bestPerm
    ? RARITY_COLOR[bestPerm.rod.rarity]
    : hasMaxShell
    ? '#fbbf24'
    : '#38bdf8';

  const epic = Boolean(bestPerm) || hasMaxShell;

  useEffect(() => {
    const t1 = window.setTimeout(() => {
      setStage('burst');
      sfx.slam();
    }, 1050);
    const t2 = window.setTimeout(() => {
      setStage('reveal');
      if (bestPerm) sfx.levelUp();
      else sfx.coin();
    }, 1500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [bestPerm]);

  const skip = () => stage !== 'reveal' && setStage('reveal');
  const style = { '--rc': auraColor } as CSSProperties;

  return (
    <div className={`gacha ${stage} ${epic ? 'epic' : ''} ${bestPerm ? 'perm-hit' : ''}`} style={style} onClick={skip}>
      <div className="gacha-rays" />
      {stage !== 'reveal' && (
        <div className="gacha-chest">
          <div className="gacha-aura" />
          <img src={chestURL(box, stage === 'burst')} alt="" />
          {stage === 'shake' && <p>Chạm để mở nhanh</p>}
        </div>
      )}
      {stage === 'burst' && <div className="gacha-flash" />}
      {stage === 'reveal' && (
        <div className="gacha-result fs-gacha-modal" onClick={(e) => e.stopPropagation()}>
          {bestPerm ? (
            <div className="gacha-banner fs-perm-banner">
              {anyFromResonance
                ? '🌟 BÙNG NỔ KHÍ VẬN · ♾️ CẦN VĨNH VIỄN! 🌟'
                : `✨ ♾️ NỔ CẦN VĨNH VIỄN ${bestPerm.rod.rarity}! ✨`}
            </div>
          ) : hasMaxShell ? (
            <div className="gacha-banner fs-shell-max-banner">✨ 🐚 SÒ BIỂN ×5 MAX! ✨</div>
          ) : null}

          <div className="fs-gacha-summary">
            <span className="fs-gsum-pill shell">
              Tổng nhận: <b>+🐚 {fmt(totalShells)} Sò</b>
            </span>
            {permDrops.length > 0 && (
              <span className="fs-gsum-pill perm">
                ♾️ <b>{permDrops.length} Cần Vĩnh Viễn!</b>
              </span>
            )}
            <span className="fs-gsum-pill res">
              🌟 Khí Vận: <b>{currentResonance}/{RESONANCE_MAX}</b>
            </span>
            <span className="fs-gsum-pill bank">
              Kho Sò: <b>🐚 {fmt(currentShells)}</b>
            </span>
          </div>

          {results.length > 1 && bestPerm && (
            <div className="fs-perm-spotlight" style={{ ['--rc' as string]: RARITY_COLOR[bestPerm.rod.rarity] }}>
              <div className="fs-spot-art">
                <RodVisual
                  rodId={bestPerm.rod.id}
                  rarity={bestPerm.rod.rarity}
                  reelId={reelId}
                  width={176}
                  height={86}
                  animated
                />
              </div>
              <div className="fs-spot-info">
                <div className="fs-spot-badges">
                  <span className="dur-pill perm">♾️ CẦN VĨNH VIỄN!</span>
                  {bestPerm.fromResonance && <span className="fs-spot-res-tag">🌟 Bùng Nổ Khí Vận</span>}
                  <span className="fs-rar" style={{ color: RARITY_COLOR[bestPerm.rod.rarity], borderColor: RARITY_COLOR[bestPerm.rod.rarity] }}>
                    {bestPerm.rod.rarity} · {RARITY_NAME[bestPerm.rod.rarity]}
                  </span>
                </div>
                <h4>{bestPerm.rod.name}</h4>
                <p>
                  {bestPerm.dup
                    ? `Đã sở hữu Vĩnh Viễn — hoàn thưởng +🐚 ${fmt(bestPerm.shells)} Sò Biển!`
                    : bestPerm.rod.desc}
                </p>
                {!bestPerm.dup && (
                  <button
                    type="button"
                    className={`fs-act ${equippedRodId === bestPerm.rod.id ? 'active' : 'primary'} fs-spot-btn`}
                    disabled={equippedRodId === bestPerm.rod.id}
                    onClick={() => onEquipRod(bestPerm.rod.id)}
                  >
                    {equippedRodId === bestPerm.rod.id ? '✓ Đang dùng' : '🎣 Trang bị ngay'}
                  </button>
                )}
              </div>
            </div>
          )}

          {results.length === 1 ? (
            <div className="gacha-single">
              {results[0].kind === 'rod' && results[0].rod ? (
                <>
                  <div className="flip-in">
                    <RodCard
                      rod={results[0].rod}
                      owned
                      using={equippedRodId === results[0].rod.id}
                      reelId={reelId}
                      isPerm
                      expText={results[0].fromResonance ? '🌟 ♾️ BÙNG NỔ VĨNH VIỄN!' : '♾️ VĨNH VIỄN!'}
                      onUse={!results[0].dup ? () => onEquipRod(results[0].rod!.id) : undefined}
                    />
                  </div>
                  <p className={results[0].dup ? 'muted' : 'next'}>
                    {results[0].dup
                      ? `Đã sở hữu Vĩnh Viễn — hoàn thưởng +🐚 ${fmt(results[0].shells)} Sò Biển!`
                      : `✨ ♾️ Cần Vĩnh Viễn! ${results[0].rod.desc}`}
                  </p>
                </>
              ) : (
                <>
                  <div className="flip-in">
                    <div className={`fs-gacha-shell-card single ${results[0].shells >= 5 ? 'is-max' : ''}`}>
                      <div className="fs-gsc-top">
                        <span className="fs-gsc-tag">🐚 SÒ BIỂN</span>
                        {results[0].shells >= 5 && <span className="fs-gsc-max">✨ ×5 MAX!</span>}
                      </div>
                      <PearlShellArt amount={results[0].shells} size={86} />
                      <b className="fs-gsc-qty">+{results[0].shells} Sò</b>
                      <small className="fs-gsc-sub">
                        {results[0].shells >= 5
                          ? 'Cực phẩm Sò Ngọc Trai — chạm trần ×5!'
                          : 'Tích lũy đổi 16 mẫu Cần Vĩnh Viễn tuyển chọn'}
                      </small>
                    </div>
                  </div>
                  <p className="next">
                    Đã cộng +🐚 {results[0].shells} Sò Biển · 🌟 Khí Vận {currentResonance}/{RESONANCE_MAX}
                  </p>
                </>
              )}
            </div>
          ) : (
            <div className="gacha-grid fs-gacha-grid-10">
              {results.map((r, i) => (
                <div key={i} className="flip-in" style={{ animationDelay: `${i * 75}ms` }}>
                  {r.kind === 'rod' && r.rod ? (
                    <>
                      <RodCard
                        rod={r.rod}
                        owned
                        small
                        reelId={reelId}
                        isPerm
                        expText="♾️ VĨNH VIỄN!"
                      />
                      <small className={r.dup ? 'muted' : 'next'}>
                        {r.dup ? `Trùng +🐚${fmt(r.shells)}` : r.fromResonance ? '🌟 Khí Vận!' : '♾️ MỚI!'}
                      </small>
                    </>
                  ) : (
                    <>
                      <div className={`fs-gacha-shell-card mini ${r.shells >= 5 ? 'is-max' : ''}`}>
                        {r.shells >= 5 && <span className="fs-gsc-max-mini">×5 MAX!</span>}
                        <PearlShellArt amount={r.shells} size={46} />
                        <b className="fs-gsc-qty-mini">🐚 ×{r.shells}</b>
                      </div>
                      <small className={r.shells >= 5 ? 'fs-max-label' : 'fs-shell-label'}>
                        {r.shells >= 5 ? '✨ Tối đa ×5!' : `+${r.shells} Sò`}
                      </small>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="dialog-actions center fs-gacha-actions">
            <button
              type="button"
              className="btn gold"
              disabled={haveMoney < unit}
              onClick={() => onAgain(1)}
            >
              Mở tiếp ×1 ({fmt(unit)} {cur})
            </button>
            <button
              type="button"
              className="btn gold"
              disabled={haveMoney < unit * 10}
              onClick={() => onAgain(10)}
            >
              Mở ×10 ({fmt(unit * 10)} {cur})
            </button>
            <button type="button" className="btn purple" onClick={onGoShellShop}>
              🐚 Đổi Sò ({fmt(currentShells)})
            </button>
            <button type="button" className="btn ghost" onClick={onClose}>
              Xong
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

const FISHING_SHOP_CSS = `
.fs-root {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  color: #f8fafc;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}

/* 1. Compact Storefront Header with Quick-Sell Bar */
.fs-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 16px;
  background: linear-gradient(155deg, rgba(15, 23, 42, 0.92), rgba(20, 32, 54, 0.86));
  border: 1px solid rgba(251, 191, 36, 0.25);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 8px 20px rgba(2, 6, 23, 0.3);
}
.fs-brand {
  display: flex;
  align-items: center;
  gap: 11px;
  min-width: 0;
}
.fs-avatar {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: radial-gradient(circle at 35% 30%, rgba(56, 189, 248, 0.28), rgba(15, 23, 42, 0.95));
  border: 1.5px solid rgba(251, 191, 36, 0.55);
}
.fs-heading {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.fs-heading h2 {
  margin: 0;
  font-size: 15.5px;
  font-weight: 800;
  color: #fffbeb;
  line-height: 1.2;
}
.fs-wallet {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.fs-cur {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3.5px 9px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  background: rgba(2, 6, 23, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.14);
}
.fs-cur.gold { color: #fde047; border-color: rgba(250, 204, 21, 0.36); }
.fs-cur.gem { color: #7dd3fc; border-color: rgba(56, 189, 248, 0.36); }
.fs-cur.shell {
  cursor: pointer;
  color: #e0f2fe;
  background: rgba(14, 165, 233, 0.22);
  border-color: rgba(125, 211, 252, 0.5);
  transition: transform 0.12s ease, filter 0.14s ease;
}
.fs-cur.shell:hover, .fs-cur.relic:hover { transform: translateY(-1px); filter: brightness(1.12); }
.fs-cur.shell.ready {
  border-color: rgba(253, 224, 71, 0.8);
  box-shadow: 0 0 12px rgba(251, 191, 36, 0.3);
}
.fs-cur.relic {
  cursor: pointer;
  color: #e9d5ff;
  border-color: rgba(192, 132, 252, 0.44);
  background: rgba(88, 28, 135, 0.48);
  transition: transform 0.12s ease, filter 0.14s ease;
}
.fs-cur.relic.ready { border-color: rgba(216, 180, 254, 0.78); }
.fs-chest-pill {
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.06);
  color: #cbd5e1;
  border-radius: 999px;
  padding: 3.5px 9px;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}
.fs-chest-pill:hover { background: rgba(56, 189, 248, 0.18); color: #ffffff; }

.fs-quick-trade {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.fs-qsell-btn {
  border: 1px solid rgba(110, 231, 183, 0.65);
  background: linear-gradient(135deg, #10b981, #eab308);
  color: #052e16;
  border-radius: 999px;
  padding: 6.5px 13px;
  font-size: 12.2px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 4px 14px rgba(16, 185, 129, 0.28);
  transition: transform 0.12s ease, filter 0.14s ease;
}
.fs-qsell-btn.review {
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  border-color: rgba(254, 240, 138, 0.7);
  color: #1c1002;
}
.fs-qsell-btn:hover { transform: translateY(-1px); filter: brightness(1.07); }
.fs-bag-jump-btn {
  border: 1px solid rgba(56, 189, 248, 0.46);
  background: rgba(14, 165, 233, 0.18);
  color: #e0f2fe;
  border-radius: 999px;
  padding: 6.5px 12px;
  font-size: 12.2px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.14s ease, transform 0.12s ease;
}
.fs-bag-jump-btn:hover {
  background: rgba(14, 165, 233, 0.32);
  color: #ffffff;
  transform: translateY(-1px);
}

/* 2. Ultra-Slim 3-Slot Equipped Loadout Strip */
.fs-loadout {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.fs-slot {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 12px;
  text-align: left;
  background: rgba(15, 23, 42, 0.62);
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 36%, rgba(255, 255, 255, 0.1));
  color: #f8fafc;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease;
}
.fs-slot:hover {
  background: rgba(30, 41, 59, 0.76);
  border-color: color-mix(in srgb, var(--rc, #38bdf8) 72%, #ffffff);
}
.fs-slot.active {
  background: linear-gradient(145deg, rgba(14, 165, 233, 0.16), rgba(15, 23, 42, 0.82));
  border-color: rgba(56, 189, 248, 0.7);
}
.fs-slot-art {
  width: 56px;
  height: 30px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  border-radius: 8px;
  background: rgba(2, 6, 23, 0.48);
}
.fs-slot-art.sm {
  width: 34px;
}
.fs-slot-info {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
}
.fs-slot-k {
  font-size: 10px;
  font-weight: 800;
  text-transform: uppercase;
  color: #7dd3fc;
  flex-shrink: 0;
}
.fs-slot-name {
  font-size: 12.5px;
  font-weight: 800;
  color: #fffbeb;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 3. 5 Clear Segmented Category Tabs */
.fs-tabs {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 5px;
  padding: 4px;
  border-radius: 14px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.fs-tab {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 9px 10px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.fs-tab:hover:not(.on) {
  color: #f8fafc;
  background: rgba(255, 255, 255, 0.06);
}
.fs-tab.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(255, 255, 255, 0.24);
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(14, 165, 233, 0.28);
}
.fs-tab-badge {
  font-style: normal;
  font-size: 10px;
  font-weight: 900;
  padding: 1px 6px;
  border-radius: 999px;
}
.fs-tab-badge.gold { background: #fde047; color: #1c1004; }
.fs-tab-badge.mint { background: #34d399; color: #052e16; }
.fs-tab-badge.violet { background: linear-gradient(135deg, #a855f7, #ec4899); color: #ffffff; }
.fs-tab-badge.sky { background: linear-gradient(135deg, #06b6d4, #38bdf8); color: #082f49; }

/* 4. Toolbars, Sub-Toggles & Search */
.fs-body { min-width: 0; width: 100%; }
.fs-section { display: flex; flex-direction: column; gap: 13px; }
.fs-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 12px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.fs-toolbar-stack {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.fs-toolbar-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.fs-pills { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.fs-pill {
  border: 1px solid rgba(255, 255, 255, 0.13);
  background: rgba(30, 41, 59, 0.58);
  color: #cbd5e1;
  border-radius: 999px;
  padding: 5.5px 12px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.14s ease;
}
.fs-pill.sm { padding: 4px 10px; font-size: 11.5px; }
.fs-pill:hover:not(.on) { background: rgba(255, 255, 255, 0.1); color: #ffffff; }
.fs-pill.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(125, 211, 252, 0.68);
  color: #ffffff;
}
.fs-pill.is-shell.on {
  background: linear-gradient(135deg, #0284c7, #6366f1);
  border-color: rgba(165, 243, 252, 0.72);
}

.fs-sub-switch {
  display: inline-flex;
  gap: 4px;
  padding: 3px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.fs-sub-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  border-radius: 8px;
  padding: 6.5px 14px;
  font-size: 12.8px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.14s ease;
}
.fs-sub-btn em {
  font-style: normal;
  font-size: 10.5px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.1);
  color: inherit;
}
.fs-sub-btn em.live { background: #34d399; color: #052e16; }
.fs-sub-btn:hover:not(.on) { color: #f8fafc; background: rgba(255, 255, 255, 0.06); }
.fs-sub-btn.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(255, 255, 255, 0.22);
  color: #ffffff;
}

.fs-search-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
}
.fs-search-input {
  width: 195px;
  padding: 6px 26px 6px 11px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(2, 6, 23, 0.65);
  color: #f8fafc;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  outline: none;
  transition: border-color 0.15s ease;
}
.fs-search-input::placeholder { color: #64748b; }
.fs-search-input:focus { border-color: #38bdf8; }
.fs-search-clear {
  position: absolute;
  right: 7px;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  border: none;
  background: rgba(148, 163, 184, 0.28);
  color: #f8fafc;
  font-size: 9px;
  cursor: pointer;
  display: grid;
  place-items: center;
}

.fs-sub-note { font-size: 12.2px; color: #94a3b8; }
.fs-count-pill {
  font-size: 11.8px;
  font-weight: 800;
  color: #5eead4;
  background: rgba(20, 184, 166, 0.15);
  border: 1px solid rgba(45, 212, 191, 0.34);
  padding: 3.5px 10px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}

/* 5. Spacious High-Contrast Product Grid & Cards */
.fs-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(235px, 1fr));
  gap: 14px;
}
.fs-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 16px;
  background:
    radial-gradient(circle at 50% 18%, color-mix(in srgb, var(--rc, #38bdf8) 12%, transparent), transparent 60%),
    rgba(17, 26, 46, 0.78);
  border: 1px solid color-mix(in srgb, var(--rc, #94a3b8) 34%, rgba(255, 255, 255, 0.1));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 8px 20px rgba(2, 8, 23, 0.26);
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}
.fs-card:hover {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--rc, #38bdf8) 72%, #ffffff);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), 0 12px 26px rgba(2, 8, 23, 0.35);
}
.fs-card.equipped {
  border-color: rgba(45, 212, 191, 0.75);
  background:
    radial-gradient(circle at 50% 18%, rgba(20, 184, 166, 0.18), transparent 62%),
    rgba(13, 35, 45, 0.84);
}
.fs-card.locked {
  background:
    radial-gradient(circle at 50% 18%, color-mix(in srgb, var(--rc, #38bdf8) 8%, transparent), transparent 58%),
    rgba(13, 20, 38, 0.72);
}
.fs-card.can-claim {
  border-color: rgba(52, 211, 153, 0.65);
  box-shadow: 0 0 0 1px rgba(52, 211, 153, 0.25), 0 10px 24px rgba(16, 185, 129, 0.16);
}
.fs-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.fs-rar {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2.5px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.14);
  white-space: nowrap;
}
.fs-rar-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
.fs-status {
  font-size: 10.5px;
  font-weight: 800;
  padding: 2.5px 8px;
  border-radius: 999px;
  white-space: nowrap;
}
.fs-status.using { background: rgba(16, 185, 129, 0.22); border: 1px solid rgba(52, 211, 153, 0.5); color: #6ee7b7; }
.fs-status.owned { background: rgba(14, 165, 233, 0.18); border: 1px solid rgba(56, 189, 248, 0.4); color: #bae6fd; }
.fs-status.perm { background: rgba(251, 191, 36, 0.18); border: 1px solid rgba(251, 191, 36, 0.5); color: #fde047; }
.fs-status.shell-tag { background: rgba(56, 189, 248, 0.16); border: 1px solid rgba(125, 211, 252, 0.46); color: #e0f2fe; }
.fs-status.shell-ready { background: rgba(16, 185, 129, 0.24); border: 1px solid rgba(52, 211, 153, 0.6); color: #6ee7b7; }
.fs-status.excl-tag { background: rgba(244, 63, 94, 0.18); border: 1px solid rgba(251, 113, 133, 0.48); color: #fda4af; }
.fs-status.unowned { background: rgba(255, 255, 255, 0.06); border: 1px solid rgba(255, 255, 255, 0.12); color: #94a3b8; }

.fs-art {
  height: 86px;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 50% 55%, color-mix(in srgb, var(--rc, #38bdf8) 16%, rgba(255, 255, 255, 0.03)), rgba(2, 6, 23, 0.5));
  border: 1px solid rgba(255, 255, 255, 0.07);
}
.fs-name {
  margin: 0;
  font-size: 14.5px;
  font-weight: 800;
  color: #fffbeb;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fs-bait-desc {
  margin: 0;
  font-size: 12px;
  color: #cbd5e1;
  line-height: 1.38;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 2.7em;
}

/* 3 Concise Pill Stats */
.fs-stat-pills {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
}
.fs-stat-pills.cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.fs-stat-pill {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 6px 4px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.46);
  border: 1px solid rgba(255, 255, 255, 0.08);
  text-align: center;
}
.fs-stat-pill span {
  font-size: 10px;
  font-weight: 700;
  color: #94a3b8;
  line-height: 1;
}
.fs-stat-pill b {
  font-size: 11.8px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 100%;
}
.c-amber { color: #fde047; }
.c-mint { color: #6ee7b7; }
.c-sky { color: #7dd3fc; }
.c-violet { color: #d8b4fe; }

.fs-shell-bar-thin {
  height: 5px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.72);
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.fs-shell-bar-thin i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #0ea5e9, #38bdf8);
}
.fs-shell-bar-thin i.ready { background: linear-gradient(90deg, #10b981, #fbbf24); }

/* Action Buttons — Unmistakable CTAs & Bright Readable Shortfall */
.fs-card-foot {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.fs-act {
  width: 100%;
  border: 1px solid transparent;
  border-radius: 11px;
  padding: 9.5px 12px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
  transition: transform 0.12s ease, filter 0.14s ease, background 0.14s ease;
}
.fs-act:hover:not(:disabled) { filter: brightness(1.08); transform: translateY(-1px); }
.fs-act:disabled { cursor: not-allowed; }
.fs-act.primary {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
  border-color: rgba(255, 255, 255, 0.24);
}
.fs-act.active {
  background: rgba(16, 185, 129, 0.18);
  border-color: rgba(52, 211, 153, 0.5);
  color: #6ee7b7;
  cursor: default;
}
.fs-act.gold {
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  border-color: rgba(254, 240, 138, 0.58);
  color: #1c1002;
  font-weight: 900;
}
.fs-act.gem {
  background: linear-gradient(135deg, #8b5cf6, #6366f1);
  border-color: rgba(216, 180, 254, 0.45);
  color: #ffffff;
}
.fs-act.mythic {
  background: linear-gradient(135deg, #ec4899, #8b5cf6, #f59e0b);
  border-color: rgba(253, 224, 71, 0.55);
  color: #ffffff;
}
.fs-act.shell-cta {
  background: linear-gradient(135deg, #0284c7, #14b8a6);
  border-color: rgba(165, 243, 252, 0.62);
  color: #ffffff;
}
.fs-act.excl-btn {
  background: linear-gradient(135deg, rgba(190, 24, 93, 0.42), rgba(88, 28, 135, 0.48));
  border-color: rgba(251, 113, 133, 0.52);
  color: #ffe4e6;
}
.fs-act.shortfall {
  opacity: 0.78;
  background: rgba(127, 29, 29, 0.28);
  border-color: rgba(251, 113, 133, 0.42);
  color: #fecdd3;
}

/* Bait Bulk Row */
.fs-bulk-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.fs-bulk-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(15, 23, 42, 0.72);
  color: #e2e8f0;
  border-radius: 9px;
  padding: 5.5px 6px;
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease;
}
.fs-bulk-btn span { font-size: 10px; color: #94a3b8; }
.fs-bulk-btn b { font-size: 11.5px; color: #fde68a; font-weight: 800; }
.fs-bulk-btn:hover:not(:disabled) {
  background: rgba(251, 191, 36, 0.16);
  border-color: rgba(251, 191, 36, 0.5);
}
.fs-bulk-btn:disabled { opacity: 0.6; cursor: not-allowed; }
.fs-bulk-btn:disabled b { color: #cbd5e1; }

/* Secondary Supplies (Chum Bucket & Bait Box) */
.fs-sub-divider {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
  font-size: 12px;
  font-weight: 800;
  color: #94a3b8;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}
.fs-sub-divider::after {
  content: '';
  flex: 1;
  height: 1px;
  background: rgba(255, 255, 255, 0.1);
}
.fs-supply-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.fs-supply-card {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 14px;
  border-radius: 16px;
  background: rgba(17, 26, 46, 0.78);
  border: 1px solid rgba(251, 191, 36, 0.34);
}
.fs-supply-card.box {
  border-color: rgba(168, 85, 247, 0.38);
  background: linear-gradient(145deg, rgba(24, 30, 56, 0.84), rgba(46, 20, 74, 0.42));
}
.fs-supply-head {
  display: flex;
  align-items: flex-start;
  gap: 11px;
}
.fs-supply-ico {
  width: 46px;
  height: 46px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  font-size: 24px;
  background: rgba(2, 6, 23, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.12);
  flex-shrink: 0;
}
.fs-supply-copy { flex: 1; min-width: 0; }
.fs-supply-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.fs-supply-title-row h4 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 800;
  color: #fffbeb;
}
.fs-supply-copy p {
  margin: 4px 0 0;
  font-size: 12px;
  color: #cbd5e1;
  line-height: 1.4;
}
.fs-supply-actions {
  margin-top: auto;
  display: flex;
  gap: 8px;
}

/* Slim Shell Helper Banner */
.fs-shell-slim {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.2), rgba(245, 158, 11, 0.14), rgba(15, 23, 42, 0.84));
  border: 1px solid rgba(125, 211, 252, 0.42);
}
.fs-shell-slim-left { display: flex; align-items: center; gap: 10px; flex: 1; min-width: 220px; }
.fs-shell-slim-copy { display: flex; flex-direction: column; gap: 2px; }
.fs-shell-slim-copy b { font-size: 13.5px; color: #fffbeb; }
.fs-shell-slim-copy span { font-size: 11.8px; color: #bae6fd; }
.fs-banner-btn { width: auto; padding: 8px 16px; flex-shrink: 0; }

/* Resonance & Gacha Boxes */
.fs-resonance-card {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 13px 15px;
  border-radius: 16px;
  background: linear-gradient(145deg, rgba(30, 34, 58, 0.86), rgba(15, 23, 42, 0.9));
  border: 1px solid rgba(251, 191, 36, 0.4);
}
.fs-resonance-card.ready {
  border-color: #fde047;
  box-shadow: 0 0 22px rgba(251, 191, 36, 0.32);
}
.fs-res-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.fs-res-title { display: flex; align-items: center; gap: 10px; flex: 1; min-width: 220px; }
.fs-res-icon { font-size: 24px; line-height: 1; }
.fs-res-title b {
  font-size: 14.5px;
  color: #fef08a;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.fs-res-num {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  background: rgba(251, 191, 36, 0.2);
  border: 1px solid rgba(251, 191, 36, 0.5);
  color: #fde047;
}
.fs-res-title p { margin: 2px 0 0; font-size: 12px; color: #cbd5e1; }
.fs-res-shell-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding: 6px 12px;
  border-radius: 12px;
  cursor: pointer;
  background: rgba(14, 165, 233, 0.22);
  border: 1px solid rgba(125, 211, 252, 0.48);
  color: #f8fafc;
}
.fs-res-shell-btn:hover { filter: brightness(1.12); }
.fs-res-shell-btn span { font-size: 13px; font-weight: 900; color: #e0f2fe; }
.fs-res-shell-btn small { font-size: 10.5px; font-weight: 700; color: #fde68a; }
.fs-res-bar-wrap {
  position: relative;
  height: 22px;
  border-radius: 999px;
  overflow: hidden;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(251, 191, 36, 0.36);
}
.fs-res-bar-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #f59e0b, #fbbf24, #fde047, #38bdf8);
  transition: width 0.35s ease;
}
.fs-res-bar-label {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 11px;
  font-weight: 800;
  color: #ffffff;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.85);
  padding: 0 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.fs-box-showcase {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.fs-box-card.mythic-box {
  background:
    radial-gradient(circle at 25% 20%, rgba(244, 63, 94, 0.18), transparent 55%),
    rgba(22, 16, 40, 0.85);
}
.fs-box-badges { display: flex; align-items: center; gap: 5px; }
.fs-shell-range-pill {
  font-size: 10.5px;
  font-weight: 900;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(14, 165, 233, 0.2);
  border: 1px solid rgba(125, 211, 252, 0.48);
  color: #e0f2fe;
}
.fs-res-gain-pill {
  font-size: 10.5px;
  font-weight: 900;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.18);
  border: 1px solid rgba(251, 191, 36, 0.44);
  color: #fde047;
}
.fs-box-mid { display: flex; align-items: center; gap: 13px; }
.fs-box-art { width: 92px; height: 92px; flex-shrink: 0; }
.fs-chest-img {
  width: 74px;
  height: 74px;
  object-fit: contain;
  image-rendering: pixelated;
  filter: drop-shadow(0 8px 14px rgba(2, 8, 23, 0.55));
}
.fs-box-copy {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.fs-odds-toggle {
  width: fit-content;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #cbd5e1;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.fs-odds-toggle:hover, .fs-odds-toggle.open {
  background: rgba(56, 189, 248, 0.16);
  border-color: rgba(125, 211, 252, 0.42);
  color: #ffffff;
}
.fs-odds-toggle i { font-style: normal; font-size: 9px; }
.fs-odds-drawer {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.09);
}
.fs-odds-group { display: flex; flex-direction: column; gap: 4px; }
.fs-odds-k { font-size: 10.5px; font-weight: 700; color: #94a3b8; }
.fs-odds-pills { display: flex; flex-wrap: wrap; gap: 5px; }
.fs-odds-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  border-radius: 7px;
  font-size: 11px;
  background: rgba(30, 41, 59, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #e2e8f0;
  font-variant-numeric: tabular-nums;
}
.fs-odds-chip.max {
  background: rgba(251, 191, 36, 0.16);
  border-color: rgba(251, 191, 36, 0.5);
  color: #fde047;
}
.fs-box-btn-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.fs-dup-strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 9px 14px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.62);
  border: 1px solid rgba(125, 211, 252, 0.22);
  font-size: 12px;
  color: #94a3b8;
}
.fs-dup-list { display: flex; gap: 10px; flex-wrap: wrap; font-weight: 800; font-variant-numeric: tabular-nums; }

/* Enchant Altar & Weather Totems */
.fs-altar-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.95fr);
  gap: 14px;
  align-items: start;
}
.fs-altar-panel,
.fs-codex-panel {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 14px;
  border-radius: 16px;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(168, 85, 247, 0.14), transparent 58%),
    rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(192, 132, 252, 0.28);
}
.fs-altar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.fs-altar-kicker {
  display: block;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #c084fc;
}
.fs-altar-head h3 { margin: 2px 0 0; font-size: 15.5px; font-weight: 900; color: #fffbeb; }
.fs-relic-pills { display: flex; align-items: center; gap: 6px; }
.fs-relic-pill {
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}
.fs-relic-pill.normal { color: #f5d0fe; background: rgba(126, 34, 206, 0.36); border: 1px solid rgba(192, 132, 252, 0.55); }
.fs-relic-pill.cosmic { color: #bae6fd; background: rgba(30, 58, 138, 0.45); border: 1px solid rgba(56, 189, 248, 0.55); }
.fs-rod-picker {
  display: flex;
  gap: 6px;
  overflow-x: auto;
  padding-bottom: 4px;
  scrollbar-width: thin;
}
.fs-rod-pick-chip {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(2, 6, 23, 0.54);
  color: #cbd5e1;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}
.fs-rod-pick-chip:hover { color: #ffffff; background: rgba(255, 255, 255, 0.08); }
.fs-rod-pick-chip.on { background: rgba(126, 34, 206, 0.28); color: #ffffff; }
.fs-rod-pick-name { max-width: 124px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fs-rod-pick-eq {
  font-style: normal;
  font-size: 9.5px;
  font-weight: 800;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.2);
  padding: 1px 5px;
  border-radius: 999px;
}
.fs-altar-stage {
  position: relative;
  min-height: 122px;
  border-radius: 14px;
  border: 1.5px solid rgba(192, 132, 252, 0.42);
  background: radial-gradient(circle at 50% 50%, rgba(88, 28, 135, 0.32), rgba(2, 6, 23, 0.78) 76%);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 10px;
  overflow: hidden;
}
.fs-altar-stage.is-rolling { box-shadow: 0 0 28px rgba(192, 132, 252, 0.7); }
.fs-altar-rod-wrap { position: relative; z-index: 2; transition: transform 0.24s ease; }
.fs-altar-stage.is-rolling .fs-altar-rod-wrap { transform: scale(1.07); }
.fs-altar-rod-label {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 900;
  color: #fffbeb;
  background: rgba(2, 6, 23, 0.68);
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
}
.fs-altar-current {
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(2, 6, 23, 0.52);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.fs-altar-current.just-rolled { animation: fsEnchantPop 0.48s cubic-bezier(0.22, 1.4, 0.36, 1); }
@keyframes fsEnchantPop {
  0% { transform: scale(0.95); filter: brightness(1.35); }
  100% { transform: scale(1); filter: brightness(1); }
}
.fs-altar-cur-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.fs-altar-new-tag {
  font-size: 10px;
  font-weight: 900;
  color: #1c1002;
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  padding: 2px 8px;
  border-radius: 999px;
}
.fs-altar-cur-sum { font-size: 13px; font-weight: 900; }
.fs-altar-cur-desc { margin: 0; font-size: 11.5px; color: #cbd5e1; line-height: 1.4; }
.fs-altar-empty b { font-size: 13px; color: #e2e8f0; }
.fs-altar-empty p { margin: 3px 0 0; font-size: 11.5px; color: #94a3b8; line-height: 1.4; }
.fs-altar-ctas { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.fs-altar-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 9px 10px;
  border-radius: 12px;
  border: 1.5px solid;
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 900;
  cursor: pointer;
}
.fs-altar-btn small { font-size: 10.5px; font-weight: 700; opacity: 0.92; }
.fs-altar-btn.normal { background: linear-gradient(135deg, #7c3aed, #c026d3); border-color: rgba(245, 208, 254, 0.7); }
.fs-altar-btn.cosmic { background: linear-gradient(135deg, #2563eb, #7c3aed, #06b6d4); border-color: rgba(165, 243, 252, 0.74); }
.fs-altar-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.09); }
.fs-altar-btn:disabled { opacity: 0.62; cursor: not-allowed; }
.fs-relic-shop {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}
.fs-relic-buy-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 8px 10px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.09);
}
.fs-relic-buy-info { display: flex; flex-direction: column; gap: 1px; }
.fs-relic-buy-info b { font-size: 12.2px; color: #fffbeb; }
.fs-relic-buy-info span { font-size: 10.8px; color: #94a3b8; }
.fs-relic-buy-btns { display: flex; gap: 6px; flex-wrap: wrap; }
.fs-mini-buy {
  border-radius: 9px;
  padding: 5.5px 10px;
  font-size: 11.5px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  border: 1px solid;
  font-variant-numeric: tabular-nums;
}
.fs-mini-buy.gold {
  background: linear-gradient(135deg, #fbbf24, #d97706);
  border-color: rgba(254, 240, 138, 0.65);
  color: #1c1002;
  font-weight: 900;
}
.fs-mini-buy.shell {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(165, 243, 252, 0.65);
  color: #ffffff;
}
.fs-mini-buy.shortfall {
  opacity: 0.78;
  background: rgba(127, 29, 29, 0.28);
  border-color: rgba(251, 113, 133, 0.42);
  color: #fecdd3;
  cursor: not-allowed;
}
.fs-mini-buy:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.08); }

.fs-codex-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.fs-codex-head h4 { margin: 0; font-size: 14px; font-weight: 900; color: #fffbeb; }
.fs-codex-head span { font-size: 11px; color: #94a3b8; }
.fs-codex-toggle { display: flex; gap: 4px; }
.fs-codex-list {
  display: flex;
  flex-direction: column;
  gap: 5px;
  max-height: 410px;
  overflow-y: auto;
  padding-right: 3px;
}
.fs-codex-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.fs-codex-row.active { background: rgba(126, 34, 206, 0.24); }
.fs-codex-row.dim { opacity: 0.46; }
.fs-codex-left { display: flex; align-items: center; gap: 8px; min-width: 0; }
.fs-codex-emoji { font-size: 18px; flex-shrink: 0; }
.fs-codex-copy { min-width: 0; }
.fs-codex-title { display: flex; align-items: center; gap: 5px; flex-wrap: wrap; font-size: 12px; }
.fs-codex-rar {
  font-size: 9.5px;
  font-weight: 900;
  padding: 0.5px 5px;
  border-radius: 999px;
  border: 1px solid;
  background: rgba(2, 6, 23, 0.55);
}
.fs-codex-owned {
  font-size: 9.5px;
  font-weight: 900;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.2);
  padding: 0.5px 6px;
  border-radius: 999px;
}
.fs-codex-sum { display: block; font-size: 11px; color: #cbd5e1; margin-top: 1px; }
.fs-codex-rate { font-size: 11.5px; font-weight: 900; color: #fde047; font-variant-numeric: tabular-nums; flex-shrink: 0; }

/* Weather Totems */
.fs-active-totem-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 14px;
  border-radius: 14px;
  border: 1.5px solid;
}
.fs-active-totem-left { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; font-size: 12.5px; font-weight: 800; color: #f8fafc; }
.fs-active-totem-note { font-size: 11.5px; font-weight: 800; color: #fde047; }
.fs-totem-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
.fs-totem-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 16px;
  background:
    radial-gradient(circle at 12% 18%, color-mix(in srgb, var(--tc, #38bdf8) 16%, transparent), transparent 60%),
    rgba(17, 26, 46, 0.78);
  border: 1px solid color-mix(in srgb, var(--tc, #38bdf8) 40%, rgba(255, 255, 255, 0.12));
}
.fs-totem-card.is-running {
  border-color: var(--tc, #38bdf8);
  box-shadow: 0 0 18px color-mix(in srgb, var(--tc, #38bdf8) 32%, transparent);
}
.fs-totem-top { display: flex; align-items: center; gap: 10px; }
.fs-totem-icon {
  width: 46px;
  height: 46px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  font-size: 24px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.14);
  flex-shrink: 0;
}
.fs-totem-title-col { flex: 1; min-width: 0; }
.fs-totem-name-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.fs-totem-name-row h4 { margin: 0; font-size: 14.5px; font-weight: 800; color: #fffbeb; }
.fs-totem-live {
  font-size: 10.5px;
  font-weight: 900;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.22);
  border: 1px solid rgba(52, 211, 153, 0.55);
  padding: 2px 7px;
  border-radius: 999px;
}
.fs-totem-sum { display: block; font-size: 12px; margin-top: 2px; }
.fs-totem-desc { margin: 0; font-size: 11.8px; color: #cbd5e1; line-height: 1.4; }
.fs-totem-actions {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding-top: 9px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}
.fs-totem-use-btn {
  margin-left: auto;
  border-radius: 9px;
  padding: 6px 12px;
  font-size: 11.8px;
  font-weight: 900;
  cursor: pointer;
  border: 1px solid rgba(245, 208, 254, 0.65);
  background: linear-gradient(135deg, #6366f1, #ec4899);
  color: #ffffff;
}
.fs-totem-use-btn:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.08); }
.fs-totem-use-btn:disabled { opacity: 0.55; cursor: not-allowed; }

/* Crab Trap Upgrade Section inside Bait & Supplies */
.fs-trap-card {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 14px 16px;
  border-radius: 16px;
  background:
    radial-gradient(ellipse at 0% 50%, rgba(14, 165, 233, 0.14), transparent 55%),
    rgba(17, 26, 46, 0.78);
  border: 1px solid rgba(56, 189, 248, 0.34);
}
.fs-trap-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.fs-trap-title { display: flex; align-items: center; gap: 11px; }
.fs-trap-ico {
  width: 46px;
  height: 46px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  font-size: 24px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(56, 189, 248, 0.4);
  flex-shrink: 0;
}
.fs-trap-title h3 { margin: 2px 0 0; font-size: 15px; font-weight: 800; color: #fffbeb; }
.fs-trap-quick-links { display: flex; gap: 7px; flex-wrap: wrap; }
.fs-workshop-link-btn {
  padding: 7px 12px;
  border-radius: 10px;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  border: 1px solid;
  transition: transform 0.12s ease, filter 0.14s ease;
}
.fs-workshop-link-btn.trap {
  background: rgba(14, 165, 233, 0.22);
  border-color: rgba(56, 189, 248, 0.52);
  color: #e0f2fe;
}
.fs-workshop-link-btn.boat {
  background: rgba(139, 92, 246, 0.24);
  border-color: rgba(250, 204, 21, 0.48);
  color: #fef3c7;
}
.fs-workshop-link-btn:hover { transform: translateY(-1px); filter: brightness(1.12); color: #ffffff; }
.fs-trap-tiers { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
.fs-trap-tier {
  padding: 9px 10px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.fs-trap-tier.current { background: rgba(14, 165, 233, 0.16); }
.fs-trap-tier.done { opacity: 0.78; }
.fs-trap-tier-top { display: flex; align-items: center; justify-content: space-between; gap: 5px; font-size: 11.5px; color: #f8fafc; }
.fs-trap-tier-meta { display: flex; gap: 5px; flex-wrap: wrap; font-size: 10.8px; color: #94a3b8; font-weight: 700; }
.fs-trap-foot { display: flex; align-items: center; justify-content: flex-end; }
.fs-trap-max { font-size: 12px; font-weight: 800; color: #c4b5fd; }

.fs-empty {
  text-align: center;
  padding: 36px 16px;
  border-radius: 16px;
  background: rgba(15, 23, 42, 0.54);
  border: 1px dashed rgba(148, 163, 184, 0.28);
  color: #94a3b8;
  font-size: 13px;
}

/* Gacha Reveal Modal */
.fs-gacha-modal { max-width: 720px; width: 100%; max-height: 92vh; overflow-y: auto; }
.fs-perm-banner { color: #fef08a; text-align: center; font-size: clamp(19px, 4vw, 30px); }
.fs-shell-max-banner { color: #fde047; text-align: center; font-size: clamp(18px, 3.6vw, 26px); }
.fs-gacha-summary { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 8px; }
.fs-gsum-pill {
  padding: 5px 12px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 700;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #e2e8f0;
}
.fs-gsum-pill.shell { border-color: rgba(125, 211, 252, 0.6); color: #e0f2fe; }
.fs-gsum-pill.shell b { color: #7dd3fc; }
.fs-gsum-pill.perm { background: linear-gradient(135deg, rgba(251, 191, 36, 0.25), rgba(236, 72, 153, 0.25)); border-color: rgba(253, 224, 71, 0.7); color: #fef08a; }
.fs-gsum-pill.res { border-color: rgba(251, 191, 36, 0.45); color: #fde68a; }
.fs-gsum-pill.bank { color: #cbd5e1; }
.fs-perm-spotlight {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  padding: 14px 16px;
  border-radius: 18px;
  background:
    radial-gradient(circle at 20% 50%, color-mix(in srgb, var(--rc, #fbbf24) 32%, transparent), transparent 60%),
    linear-gradient(135deg, rgba(28, 19, 10, 0.94), rgba(15, 23, 42, 0.94));
  border: 2px solid color-mix(in srgb, var(--rc, #fbbf24) 80%, #fef08a);
  box-shadow: 0 0 28px color-mix(in srgb, var(--rc, #fbbf24) 40%, transparent);
}
.fs-spot-art {
  width: 186px;
  height: 98px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: rgba(2, 6, 23, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.fs-spot-info { flex: 1; min-width: 210px; display: flex; flex-direction: column; gap: 5px; text-align: left; }
.fs-spot-badges { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.fs-spot-res-tag { font-size: 10.5px; font-weight: 900; padding: 2px 8px; border-radius: 999px; background: rgba(251, 191, 36, 0.22); border: 1px solid #fde047; color: #fef08a; }
.fs-spot-info h4 { margin: 0; font-size: 17px; font-weight: 900; color: #ffffff; }
.fs-spot-info p { margin: 0; font-size: 12px; color: #cbd5e1; line-height: 1.4; }
.fs-spot-btn { width: auto; align-self: flex-start; padding: 7px 14px; margin-top: 2px; }
.fs-gacha-shell-card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border-radius: 16px;
  color: #f8fafc;
  background: radial-gradient(circle at 50% 35%, rgba(56, 189, 248, 0.28), transparent 65%), linear-gradient(170deg, #16263f, #090f1d 85%);
  border: 2px solid rgba(125, 211, 252, 0.65);
  box-shadow: 0 8px 20px rgba(2, 6, 23, 0.55);
}
.fs-gacha-shell-card.is-max {
  background: radial-gradient(circle at 50% 35%, rgba(251, 191, 36, 0.42), transparent 65%), linear-gradient(170deg, #422808, #140d04 85%);
  border-color: #fde047;
  box-shadow: 0 0 22px rgba(251, 191, 36, 0.55);
}
.fs-gacha-shell-card.single { width: 224px; padding: 14px 14px 16px; gap: 8px; text-align: center; }
.fs-gsc-top { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.fs-gsc-tag { font-size: 10.5px; font-weight: 900; color: #7dd3fc; }
.fs-gsc-max { font-size: 10.5px; font-weight: 900; padding: 2px 7px; border-radius: 999px; background: #fde047; color: #1c1004; }
.fs-gsc-qty { font-size: 26px; font-weight: 900; color: #ffffff; }
.fs-gsc-sub { font-size: 11px; color: #cbd5e1; line-height: 1.35; }
.fs-gacha-shell-card.mini { width: 102px; min-height: 104px; padding: 8px 6px; gap: 4px; }
.fs-gsc-max-mini {
  position: absolute;
  top: -8px;
  right: -4px;
  font-size: 9px;
  font-weight: 900;
  padding: 2px 6px;
  border-radius: 999px;
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #1c1004;
}
.fs-gsc-qty-mini { font-size: 14px; font-weight: 900; color: #f8fafc; }
.fs-max-label { color: #fde047 !important; }
.fs-shell-label { color: #bae6fd !important; }
.fs-gacha-grid-10 { max-width: 100%; justify-content: center; }
.fs-gacha-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; }
.fs-shell-svg.max { filter: drop-shadow(0 0 10px rgba(253, 224, 71, 0.7)); }

/* Responsive Overrides */
@media (max-width: 900px) {
  .fs-tabs {
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
  }
  .fs-tabs::-webkit-scrollbar { display: none; }
  .fs-tab { flex: 0 0 auto; white-space: nowrap; min-height: 36px; }
  .fs-supply-grid { grid-template-columns: 1fr; }
  .fs-box-showcase { grid-template-columns: 1fr; }
  .fs-altar-grid { grid-template-columns: 1fr; }
  .fs-totem-grid { grid-template-columns: 1fr; }
  .fs-trap-tiers { grid-template-columns: 1fr; }
}
@media (max-width: 700px) {
  .fs-loadout { grid-template-columns: 1fr; }
  .fs-box-btn-row { grid-template-columns: 1fr; }
  .fs-altar-ctas { grid-template-columns: 1fr; }
  .fs-search-wrap { width: 100%; display: flex; }
  .fs-search-input { width: 100%; font-size: 16px; min-height: 38px; }
  .fs-search-clear { width: 28px; height: 28px; }
  .fs-qsell-btn { white-space: normal; text-align: center; line-height: 1.25; }
  .fs-sub-switch { display: flex; flex-wrap: wrap; max-width: 100%; }
  .fs-supply-actions,
  .fs-box-head,
  .fs-totem-actions { flex-wrap: wrap; }
  .fs-totem-use-btn { margin-left: 0; }
  .fs-shell-slim-left,
  .fs-res-title { min-width: 0; }
  .fs-codex-list { max-height: 280px; touch-action: pan-y; overscroll-behavior: contain; }
}
@media (max-width: 520px) {
  .fs-box-mid { flex-direction: column; align-items: stretch; }
  .fs-gacha-modal { padding: 12px 10px; max-height: 92dvh; }
  .fs-gacha-shell-card.mini { width: 100%; min-width: 0; min-height: 92px; }
  .fs-gacha-shell-card.single { width: min(224px, 100%); }
  .fs-spot-art { width: min(168px, 100%); }
  .fs-spot-info { min-width: 0; }
}
@media (max-height: 500px) {
  .fs-hero { padding: 10px 12px; }
  .fs-codex-list { max-height: 200px; }
  .fs-gacha-modal { max-height: calc(100dvh - 14px); padding: 10px 12px; }
}
`;
