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
  type RodDef,
  type RodRarity,
} from '../game/config/shops';
import {
  DUP_PERM_ROD_SHELLS,
  SHELL_EXCHANGE_BOBBERS,
  SHELL_EXCHANGE_BOBBER_BY_ID,
  SHELL_EXCHANGE_BY_ID,
  SHELL_EXCHANGE_REELS,
  SHELL_EXCHANGE_REEL_BY_ID,
  SHELL_EXCHANGE_RODS,
  formatPermRatePct,
  getGearShellBoxConfig,
  isGachaExclusiveBobber,
  isGachaExclusiveReel,
  isGachaExclusiveRod,
  isShellExchangeableBobber,
  isShellExchangeableReel,
  isShellExchangeableRod,
  totalDirectGearChance,
  type ShellDropAmount,
} from '../game/config/shellShop';
import {
  BOBBERS,
  BOBBER_BOXES,
  REELS,
  REEL_BOXES,
  type BobberDef,
  type GearBoxDef,
  type GearBoxKind,
  type ReelDef,
} from '../game/config/tackle';
import {
  CRAB_TRAP_TIERS,
  CRAB_TRAP_TIER_BY_NUM,
} from '../game/config/enchants';
import { CHUM_BUCKET_CONFIG } from '../game/config/fishingFeatures';
import { buyChumBucket } from '../game/logic/fishingFeatures';
import { GACHA_REPAIR_DROP_BY_TIER, getGachaBoxTier } from '../game/config/rodUpgrade';
import { getBobberStatus, getReelStatus, getRodStatus } from '../game/logic/rodUpgrade';
import { migratePhase4State, migrateShellRodState } from '../game/state';
import { itemCount, spendGold, spendGems, addItem } from '../game/logic/core';
import {
  activeTackle,
  buyBait,
  buyBaitBoxMany,
  equipBobber,
  equipReel,
  equipRod,
  exchangeBobberWithShells,
  exchangeReelWithShells,
  exchangeRodWithShells,
  getRodEnchantLines,
  openGearBoxMany,
  upgradeCrabTrapTier,
  type BoxResult,
} from '../game/logic/life';
import type { DurationRoll, DurationStatus } from '../game/logic/shop';
import { fmt, pct } from '../game/utils';
import { useGame } from '../store';
import { pushAllDebounced } from '../services/online';
import { chestURL } from '../art/rodArt';
import {
  BaitVisual,
  BobberVisual,
  ReelVisual,
  RodEnchantBadge,
  RodVisual,
} from '../art/fishingVisuals';
import { EnchantAltarView } from './EnchantAltarView';
import { bus } from '../world/bus';
import {
  CHEST_SIZE,
  equip,
  loadCatalog,
  openChest,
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
    return <div className="gshop-empty">Đang tải danh sách hộp…</div>;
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
export function PearlShellArt({ amount, size = 56 }: { amount: number; size?: number }) {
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
            <StatBar label="Cá hiếm" value={(rod.rare - 1) / 3.8} />
            <StatBar label="Cá to" value={rod.size / 0.95} />
            <StatBar label="Cắn nhanh" value={(1 - rod.bite) / 0.54} />
            <StatBar label="Bền dây" value={(1 - rod.miss) / 0.75} />
          </div>
        ) : (
          <small className="rcard-hint">{RARITY_NAME[rod.rarity]} · Khai mở từ Hộp Quà</small>
        ))}
      {!small && owned && onUse && (using ? <span className="rcard-using">✔ Đang dùng</span> : <button className="btn sm" onClick={onUse}>Trang bị</button>)}
    </div>
  );
}

/** Thẻ Máy Câu kiểu thẻ bài (dùng trong hiệu ứng Mở Hộp Máy Câu) */
function ReelCard({
  reel,
  using,
  onUse,
  small,
  expText,
}: {
  reel: ReelDef;
  using?: boolean;
  onUse?: () => void;
  small?: boolean;
  expText?: string;
}) {
  const slowPct = Math.round((1 - reel.slowMult) * 100);
  const snapPct = Math.round((1 - reel.snapMult) * 100);
  return (
    <div className={`rcard r-${reel.rarity} ${using ? 'using' : ''} ${small ? 'small' : ''}`}>
      <div className="rcard-top">
        <span className="rcard-rar">{reel.rarity}</span>
        <span className="rcard-stars">{'★'.repeat(RARITY_STARS[reel.rarity] ?? 1)}</span>
      </div>
      <div className="rcard-art">
        <ReelVisual reelId={reel.id} size={small ? 54 : 76} spinning />
      </div>
      <b className="rcard-name">{reel.name}</b>
      <span className="dur-pill perm">{expText ?? '♾️ VĨNH VIỄN!'}</span>
      {!small && (
        <div className="rstats">
          <StatBar label="Vùng xanh" value={reel.zoneBonus / 0.115} />
          <StatBar label="Chậm kim" value={slowPct / 26} />
          <StatBar label="Cá hiếm" value={(reel.rareMult - 1) / 0.8} />
          <StatBar label="Bền dây" value={snapPct / 52} />
        </div>
      )}
      {!small && onUse && (using ? <span className="rcard-using">✔ Đang dùng</span> : <button className="btn sm" onClick={onUse}>Trang bị</button>)}
    </div>
  );
}

/** Thẻ Phao Câu kiểu thẻ bài (dùng trong hiệu ứng Mở Hộp Phao Câu) */
function BobberCard({
  bobber,
  using,
  onUse,
  small,
  expText,
}: {
  bobber: BobberDef;
  using?: boolean;
  onUse?: () => void;
  small?: boolean;
  expText?: string;
}) {
  const bitePct = Math.round((1 - bobber.biteMult) * 100);
  return (
    <div className={`rcard r-${bobber.rarity} ${using ? 'using' : ''} ${small ? 'small' : ''}`}>
      <div className="rcard-top">
        <span className="rcard-rar">{bobber.rarity}</span>
        <span className="rcard-stars">{'★'.repeat(RARITY_STARS[bobber.rarity] ?? 1)}</span>
      </div>
      <div className="rcard-art">
        <BobberVisual bobberId={bobber.id} size={small ? 52 : 72} animated />
      </div>
      <b className="rcard-name">{bobber.name}</b>
      <span className="dur-pill perm">{expText ?? '♾️ VĨNH VIỄN!'}</span>
      {!small && (
        <div className="rstats">
          <StatBar label="Nhạy cắn" value={bitePct / 30} />
          <StatBar label="Cá hiếm" value={(bobber.rareMult - 1) / 0.78} />
          <StatBar label="Cỡ cá" value={bobber.sizeBonus / 0.4} />
        </div>
      )}
      {!small && onUse && (using ? <span className="rcard-using">✔ Đang dùng</span> : <button className="btn sm" onClick={onUse}>Trang bị</button>)}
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

/** Các tab trang bị & hộp quà dành riêng cho Quầy Hộp Báu & Đổi Sò */
const GACHA_TABS = [
  { id: 'box', label: '🎁 Mở Hộp Quà' },
  { id: 'rods', label: '🎣 Đổi Sò · Cần' },
  { id: 'reels', label: '⚙️ Đổi Sò · Máy' },
  { id: 'bobbers', label: '🎈 Đổi Sò · Phao' },
] as const;

const TABS = [
  { id: 'bait', label: '🪱 Mồi & Hỗ Trợ' },
  { id: 'rods', label: '🎣 Cần Câu' },
  { id: 'reels', label: '⚙️ Máy Câu' },
  { id: 'bobbers', label: '🎈 Phao Câu' },
  { id: 'box', label: '🎁 Mở Hộp Quà' },
  { id: 'magic', label: '🔮 Phù Phép' },
] as const;
type Tab = (typeof TABS)[number]['id'];
export type ShopStorefront = 'bait' | 'gacha' | 'enchant';
type BaitPackMode = 1 | 5 | 10;
type OriginFilter = 'all' | 'owned' | 'shell' | 'gacha';
type BobberOriginFilter = OriginFilter | 'forge';
type BoxCategory = 'rod' | 'reel' | 'bobber' | 'bait';

const BOX_CATEGORIES: {
  id: BoxCategory;
  icon: string;
  label: string;
  shortLabel: string;
  accent: string;
  tag: string;
  warning: string;
  bannerDesc: string;
}[] = [
  {
    id: 'rod',
    icon: '🎣',
    label: 'Hộp Cần Câu',
    shortLabel: 'Hộp Cần',
    accent: '#f59e0b',
    tag: 'CHỈ RƠI 🎣 CẦN CÂU',
    warning: 'Hộp này CHỈ mở ra 🎣 CẦN CÂU (N → MYTHIC) & 🐚 Sò Biển — KHÔNG rơi Máy Câu hay Phao Câu.',
    bannerDesc: '50 mẫu Cần Câu · Quay thuần ngẫu nhiên, cần càng VIP tỉ lệ càng hiếm',
  },
  {
    id: 'reel',
    icon: '⚙️',
    label: 'Hộp Máy Câu',
    shortLabel: 'Hộp Máy',
    accent: '#38bdf8',
    tag: 'CHỈ RƠI ⚙️ MÁY CÂU',
    warning: 'Hộp này CHỈ mở ra ⚙️ MÁY CÂU (N → MYTHIC) & 🐚 Sò Biển — KHÔNG rơi Cần hay Phao Câu.',
    bannerDesc: '30 mẫu Máy Câu · Quay thuần ngẫu nhiên, máy càng VIP tỉ lệ càng hiếm',
  },
  {
    id: 'bobber',
    icon: '🎈',
    label: 'Hộp Phao Câu',
    shortLabel: 'Hộp Phao',
    accent: '#f472b6',
    tag: 'CHỈ RƠI 🎈 PHAO CÂU',
    warning: 'Hộp này CHỈ mở ra 🎈 PHAO CÂU (N → MYTHIC) & 🐚 Sò Biển — KHÔNG rơi Cần hay Máy Câu.',
    bannerDesc: '30 mẫu Phao Hộp Quà · Quay thuần ngẫu nhiên, phao càng VIP tỉ lệ càng hiếm',
  },
  {
    id: 'bait',
    icon: '🪱',
    label: 'Tráp Mồi Quà',
    shortLabel: 'Hộp Mồi',
    accent: '#34d399',
    tag: 'CHỈ RƠI 🪱 MỒI CÂU',
    warning: 'Tráp này CHỈ mở ra ngẫu nhiên 10 cấp 🪱 MỒI CÂU (từ Giun Đất tới Long Châu Thần Thoại).',
    bannerDesc: 'Mỗi tráp rơi 6–14 viên mồi ngẫu nhiên · Cơ hội nổ Mồi Long Châu MYTHIC',
  },
];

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
  boxCategory?: BoxCategory;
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
    case 'tackle':
      return { tab: 'reels', origin: 'all' };
    case 'bobbers':
      return { tab: 'bobbers', origin: 'all' };
    case 'bait':
    case 'baits':
    case 'traps':
      return { tab: 'bait' };
    case 'box':
    case 'boxes':
    case 'rod_boxes':
      return { tab: 'box', boxCategory: 'rod' };
    case 'reel_boxes':
      return { tab: 'box', boxCategory: 'reel' };
    case 'bobber_boxes':
      return { tab: 'box', boxCategory: 'bobber' };
    case 'bait_boxes':
      return { tab: 'box', boxCategory: 'bait' };
    case 'enchant':
    case 'enchants':
    case 'magic':
      return { tab: 'magic' };
    default:
      return null;
  }
}

function normalizeShopTab(raw?: string | null): Tab | null {
  return resolveShopTabRoute(raw)?.tab ?? null;
}

interface PendingBoxConfirm {
  kind: GearBoxKind;
  boxId: string;
  boxName: string;
  count: number;
  unitCost: number;
  isGems: boolean;
}

export function FishingShop({
  initialTab,
  storefront = 'bait',
  onClose: _onClose,
}: {
  initialTab?: string;
  storefront?: ShopStorefront;
  onClose?: () => void;
} = {}) {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const apply = useGame((s) => s.apply);
  const nowTick = useGame((s) => s.now);

  const defaultTabForStorefront = (sf: ShopStorefront): Tab =>
    sf === 'gacha' ? 'box' : sf === 'enchant' ? 'magic' : 'bait';

  const clampTabForStorefront = (candidate: Tab | null | undefined, sf: ShopStorefront): Tab => {
    if (sf === 'bait') return 'bait';
    if (sf === 'enchant') return 'magic';
    if (candidate === 'box' || candidate === 'rods' || candidate === 'reels' || candidate === 'bobbers') {
      return candidate;
    }
    return 'box';
  };

  const initialRoute = resolveShopTabRoute(initialTab);
  const [tab, setTab] = useState<Tab>(() => clampTabForStorefront(normalizeShopTab(initialTab) ?? defaultTabForStorefront(storefront), storefront));
  const [baitPack, setBaitPack] = useState<BaitPackMode>(1);
  const [originFilter, setOriginFilter] = useState<OriginFilter>(() => initialRoute?.origin ?? 'all');
  const [reelOrigin, setReelOrigin] = useState<OriginFilter>('all');
  const [bobberOrigin, setBobberOrigin] = useState<BobberOriginFilter>('all');
  const [boxCategory, setBoxCategory] = useState<BoxCategory>(() => initialRoute?.boxCategory ?? 'rod');

  const applyRoute = (raw?: string | null) => {
    const route = resolveShopTabRoute(raw);
    if (!route) return;
    setTab(clampTabForStorefront(route.tab, storefront));
    if (route.origin) {
      if (route.tab === 'reels') setReelOrigin(route.origin);
      else if (route.tab === 'bobbers') setBobberOrigin(route.origin);
      else setOriginFilter(route.origin);
    }
    if (route.boxCategory) setBoxCategory(route.boxCategory);
  };

  useEffect(() => {
    setTab((cur) => clampTabForStorefront(normalizeShopTab(initialTab) ?? cur, storefront));
    applyRoute(initialTab);
  }, [initialTab, storefront]);

  useEffect(() => {
    return bus.on('shop_tab', (nextTab) => {
      applyRoute(nextTab);
    });
  }, []);

  useEffect(() => () => bus.emit('typing', false), []);

  const [opening, setOpening] = useState<{ kind: GearBoxKind; box: string; results: BoxResult[]; nonce: number } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingBoxConfirm | null>(null);
  const [skipGoldConfirm, setSkipGoldConfirm] = useState<boolean>(false);
  const [rodFilter, setRodFilter] = useState<string>('all');
  const [rodSearch, setRodSearch] = useState<string>('');
  const [reelFilter, setReelFilter] = useState<string>('all');
  const [reelSearch, setReelSearch] = useState<string>('');
  const [bobberFilter, setBobberFilter] = useState<string>('all');
  const [bobberSearch, setBobberSearch] = useState<string>('');
  const [baitFilter, setBaitFilter] = useState<string>('all');
  const [baitSearch, setBaitSearch] = useState<string>('');
  const [expandedOdds, setExpandedOdds] = useState<Record<string, boolean>>({});
  const [hoverReel, setHoverReel] = useState<string | null>(null);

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
  const crabTrapTierNum = Math.min(3, Math.max(1, g.crabTrapTier ?? 1));
  const crabTrapDef = CRAB_TRAP_TIER_BY_NUM[crabTrapTierNum] ?? CRAB_TRAP_TIERS[0];
  const nextCrabTrapDef = CRAB_TRAP_TIER_BY_NUM[crabTrapTierNum + 1] ?? null;
  const activeCrabTraps = g.crabTraps ?? [];
  const readyCrabTraps = activeCrabTraps.filter((t) => nowTick >= t.readyAt).length;
  const chumBuckets = g.chumBuckets ?? 0;

  const rodList = useMemo(() => {
    if (!online || !cat?.rods.length) return RODS;
    const serverMap = new Map(cat.rods.map((r) => [r.id, r]));
    return RODS.map((r) => rodDefOf(r.id, serverMap.get(r.id)));
  }, [online, cat?.rods]);

  useEffect(() => {
    const hasRodExp = Boolean(g.itemExpiry && Object.keys(g.itemExpiry).some((k) => k.startsWith('rod_')));
    if (
      hasRodExp ||
      typeof g.shells !== 'number' ||
      !g.rodEnchantLines ||
      typeof g.enchantRelics !== 'number' ||
      typeof g.crabTrapTier !== 'number'
    ) {
      apply((st) => {
        migrateShellRodState(st);
        migratePhase4State(st);
      });
    }
  }, [g.itemExpiry, g.shells, g.rodEnchantLines, g.enchantRelics, g.crabTrapTier, apply]);

  useEffect(() => {
    if (!online) return;
    void loadCatalog();
  }, [online]);

  const executeOpenBox = (kind: GearBoxKind, boxId: string, n: number) => {
    const results = apply((st) => openGearBoxMany(st, kind, boxId, n));
    if (!results) return;
    useGame.getState().saveNow();
    pushAllDebounced(300);
    setOpening({ kind, box: boxId, results, nonce: Date.now() });
  };

  const requestOpenBox = (kind: GearBoxKind, boxDef: Pick<GearBoxDef, 'id' | 'name' | 'price' | 'gems'>, n: number) => {
    const isGems = Boolean(boxDef.gems && boxDef.gems > 0);
    const unitCost = isGems ? boxDef.gems! : boxDef.price;
    // Luôn xác nhận với hộp Kim Cương hoặc mở ×10; hộp vàng ×1 cũng xác nhận trừ khi người chơi bật mở nhanh
    if (!isGems && n === 1 && skipGoldConfirm) {
      executeOpenBox(kind, boxDef.id, n);
      return;
    }
    sfx.click();
    setPendingConfirm({
      kind,
      boxId: boxDef.id,
      boxName: boxDef.name,
      count: n,
      unitCost,
      isGems,
    });
  };

  const jumpToBox = (catId: BoxCategory) => {
    sfx.click();
    setBoxCategory(catId);
    setTab('box');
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

  const pickReel = (reelId: string) => {
    act((st) => {
      const msg = equipReel(st, reelId);
      sfx.click();
      useGame.getState().toast(msg, 'ok');
    });
    pushAllDebounced();
  };

  const pickBobber = (bobberId: string) => {
    act((st) => {
      const msg = equipBobber(st, bobberId);
      sfx.click();
      useGame.getState().toast(msg, 'ok');
    });
    pushAllDebounced();
  };

  const handleExchangeRod = (rodId: string) => {
    const ok = act((st) => exchangeRodWithShells(st, rodId));
    if (ok) {
      sfx.levelUp();
      useGame.getState().saveNow();
      pushAllDebounced(300);
    }
  };

  const handleExchangeReel = (reelId: string) => {
    const ok = act((st) => exchangeReelWithShells(st, reelId));
    if (ok) {
      sfx.levelUp();
      useGame.getState().saveNow();
      pushAllDebounced(300);
    }
  };

  const handleExchangeBobber = (bobberId: string) => {
    const ok = act((st) => exchangeBobberWithShells(st, bobberId));
    if (ok) {
      sfx.levelUp();
      useGame.getState().saveNow();
      pushAllDebounced(300);
    }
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

  const filteredReels = useMemo(() => {
    const q = normalizeSearch(reelSearch.trim());
    const list = REELS.filter((r) => {
      if (reelOrigin === 'owned' && !ownedReels.has(r.id)) return false;
      if (reelOrigin === 'shell' && !isShellExchangeableReel(r.id)) return false;
      if (reelOrigin === 'gacha' && !isGachaExclusiveReel(r.id)) return false;
      if (reelFilter !== 'all' && r.rarity !== reelFilter) return false;
      if (q) {
        const hay = normalizeSearch(`${r.name} ${r.rarity} ${RARITY_NAME[r.rarity]}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (reelOrigin === 'shell') {
      return [...list].sort((a, b) => {
        const ca = SHELL_EXCHANGE_REEL_BY_ID[a.id]?.costShells ?? 0;
        const cb = SHELL_EXCHANGE_REEL_BY_ID[b.id]?.costShells ?? 0;
        return ca - cb;
      });
    }
    return list;
  }, [reelOrigin, ownedReels, reelFilter, reelSearch]);

  const filteredBobbers = useMemo(() => {
    const q = normalizeSearch(bobberSearch.trim());
    const list = BOBBERS.filter((b) => {
      if (bobberOrigin === 'owned' && !ownedBobbers.has(b.id)) return false;
      if (bobberOrigin === 'shell' && !isShellExchangeableBobber(b.id)) return false;
      if (bobberOrigin === 'gacha' && !isGachaExclusiveBobber(b.id)) return false;
      if (bobberOrigin === 'forge' && !b.craftOnly) return false;
      if (bobberFilter !== 'all' && b.rarity !== bobberFilter) return false;
      if (q) {
        const hay = normalizeSearch(`${b.name} ${b.rarity} ${RARITY_NAME[b.rarity]}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (bobberOrigin === 'shell') {
      return [...list].sort((a, b) => {
        const ca = SHELL_EXCHANGE_BOBBER_BY_ID[a.id]?.costShells ?? 0;
        const cb = SHELL_EXCHANGE_BOBBER_BY_ID[b.id]?.costShells ?? 0;
        return ca - cb;
      });
    }
    return list;
  }, [bobberOrigin, ownedBobbers, bobberFilter, bobberSearch]);

  const ownedExchangeCount = useMemo(
    () => SHELL_EXCHANGE_RODS.filter((e) => ownedRods.has(e.rodId)).length,
    [ownedRods],
  );
  const ownedReelExchangeCount = useMemo(
    () => SHELL_EXCHANGE_REELS.filter((e) => ownedReels.has(e.id)).length,
    [ownedReels],
  );
  const ownedBobberExchangeCount = useMemo(
    () => SHELL_EXCHANGE_BOBBERS.filter((e) => ownedBobbers.has(e.id)).length,
    [ownedBobbers],
  );

  const affordableExchangeCount = useMemo(
    () => SHELL_EXCHANGE_RODS.filter((e) => !ownedRods.has(e.rodId) && shells >= e.costShells).length,
    [ownedRods, shells],
  );
  const affordableReelExchangeCount = useMemo(
    () => SHELL_EXCHANGE_REELS.filter((e) => !ownedReels.has(e.id) && shells >= e.costShells).length,
    [ownedReels, shells],
  );
  const affordableBobberExchangeCount = useMemo(
    () => SHELL_EXCHANGE_BOBBERS.filter((e) => !ownedBobbers.has(e.id) && shells >= e.costShells).length,
    [ownedBobbers, shells],
  );
  const forgeBobberCount = useMemo(() => BOBBERS.filter((b) => b.craftOnly).length, []);
  const gachaExclusiveReelCount = useMemo(() => REELS.filter((r) => isGachaExclusiveReel(r.id)).length, []);
  const gachaExclusiveBobberCount = useMemo(() => BOBBERS.filter((b) => isGachaExclusiveBobber(b.id)).length, []);

  const mythicRods = useMemo(() => rodList.filter((r) => r.rarity === 'MYTHIC'), [rodList]);
  const mythicReels = useMemo(() => REELS.filter((r) => r.rarity === 'MYTHIC'), []);
  const mythicGachaBobbers = useMemo(() => BOBBERS.filter((b) => b.rarity === 'MYTHIC' && !b.craftOnly), []);

  const switchTab = (next: Tab) => {
    sfx.click();
    setTab(next);
  };

  const toggleBoxOdds = (boxId: string) => {
    sfx.click();
    setExpandedOdds((prev) => ({ ...prev, [boxId]: !prev[boxId] }));
  };

  return (
    <div className={`fs-root is-sf-${storefront}`}>
      <style>{FISHING_SHOP_CSS}</style>

      {/* ==================== 1. HEADER CHUYÊN BIỆT THEO TỪNG CỬA HÀNG ==================== */}
      <header className={`fs-header sf-${storefront}`}>
        <div className="fs-brand">
          <div className="fs-avatar">
            <AvatarView
              look={
                storefront === 'bait'
                  ? NPC_LOOKS.npc_fisher
                  : storefront === 'gacha'
                    ? NPC_LOOKS.npc_gachamaster
                    : NPC_LOOKS.npc_enchanter
              }
              head
              scale={2.0}
              animate={false}
            />
          </div>
          <div className="fs-heading">
            <span className="fs-sf-eyebrow">
              {storefront === 'bait'
                ? 'TIỆM VẬT PHẨM TIÊU HAO HẰNG NGÀY'
                : storefront === 'gacha'
                  ? 'SẢNH RƯƠNG KHO BÁU & QUẦY ĐỔI SÒ BIỂN · BÁC BẢY'
                  : 'BỆ ĐÁ CỔ NGỮ · PHÁP SƯ NGUYỆT MINH'}
            </span>
            <h2>
              {storefront === 'bait'
                ? 'Tiệm Mồi & Hỗ Trợ Ông Năm'
                : storefront === 'gacha'
                  ? 'Quầy Hộp Báu & Đổi Sò Bác Bảy'
                  : 'Đài Phù Phép Cần Câu'}
            </h2>
          </div>
        </div>

        <div className="fs-wallet">
          <span className="fs-cur gold" title="Vàng hiện có">
            🪙 {fmt(g.gold)}
          </span>
          <span className="fs-cur gem" title="Kim cương hiện có">
            💎 {fmt(g.gems)}
          </span>
          {(storefront === 'gacha' || storefront === 'bait') && (
            <span className={`fs-cur shell ${storefront === 'gacha' && affordableExchangeCount > 0 ? 'ready' : ''}`} title="Sò Biển hiện có">
              🐚 {fmt(shells)}
            </span>
          )}
          {storefront === 'gacha' && online && (
            <button
              type="button"
              className="fs-chest-pill"
              onClick={openChest}
              title="Mở rương đồ"
            >
              🧰 {used}/{CHEST_SIZE}
            </button>
          )}
        </div>
      </header>

      {/* ==================== 2. LOADOUT & TAB CHỈ HIỆN ĐÚNG Ở QUẦY HỘP BÁU & ĐỔI SÒ ==================== */}
      {storefront === 'gacha' && (
        <>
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
                <span className="fs-slot-k">
                  Cần
                  {tackle.upgradePlus > 0 ? ` +${tackle.upgradePlus}` : ''} · 🛡️ {tackle.durability.curDur}/
                  {tackle.durability.maxDur}
                </span>
                <b className="fs-slot-name">
                  {tackle.rod.name}
                  {(tackle.enchantLines.length > 0 || tackle.enchant) && (
                    <RodEnchantBadge
                      lines={tackle.enchantLines}
                      enchantId={tackle.enchant?.id}
                      size="xs"
                      style={{ marginLeft: 5 }}
                    />
                  )}
                </b>
              </div>
            </button>

            <button
              type="button"
              className={`fs-slot ${tab === 'reels' ? 'active' : ''}`}
              style={{ ['--rc' as string]: RARITY_COLOR[tackle.reel.rarity] }}
              onClick={() => switchTab('reels')}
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
              className={`fs-slot ${tab === 'bobbers' ? 'active' : ''}`}
              style={{ ['--rc' as string]: RARITY_COLOR[tackle.bobber.rarity] }}
              onClick={() => switchTab('bobbers')}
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

          <nav className="fs-tabs is-gacha-4" role="tablist" aria-label="Danh mục Quầy Hộp Báu và Đổi Sò">
            {GACHA_TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                className={`fs-tab ${t.id === 'box' ? 'is-box-tab' : ''} ${tab === t.id ? 'on' : ''}`}
                onClick={() => switchTab(t.id)}
              >
                <span>{t.label}</span>
                {t.id === 'rods' && affordableExchangeCount > 0 && (
                  <em className="fs-tab-badge mint">🐚{affordableExchangeCount}</em>
                )}
                {t.id === 'reels' && affordableReelExchangeCount > 0 && (
                  <em className="fs-tab-badge mint">🐚{affordableReelExchangeCount}</em>
                )}
                {t.id === 'bobbers' && affordableBobberExchangeCount > 0 && (
                  <em className="fs-tab-badge mint">🐚{affordableBobberExchangeCount}</em>
                )}
              </button>
            ))}
          </nav>
        </>
      )}

      {/* ==================== 3. NỘI DUNG TỪNG CỬA HÀNG ==================== */}
      <div className="fs-body">
        {/* ---------- TIỆM MỒI & HỖ TRỢ ÔNG NĂM (BỐ CỤC KỆ HÀNG NGANG + CHỌN GÓI MUA CHUNG) ---------- */}
        {storefront === 'bait' && tab === 'bait' && (
          <div className="fs-section">
            {/* Bộ chọn Gói Mua Chung (Pack Selector) — Cách mua riêng biệt của Tiệm Mồi! */}
            <div className="fs-bait-pack-bar">
              <div className="fs-pack-copy">
                <b>📦 Chọn Quy Cách Mua Mồi</b>
                <small>Chọn mua lẻ hoặc mua thùng sỉ tiết kiệm tới 12% cho cả kệ hàng bên dưới</small>
              </div>
              <div className="fs-pack-seg" role="radiogroup" aria-label="Chọn quy cách gói mồi">
                {(
                  [
                    { mult: 1 as const, label: '📦 Gói ×10', sub: 'Giá chuẩn' },
                    { mult: 5 as const, label: '🧺 Sỉ ×50', sub: 'Giảm 5%' },
                    { mult: 10 as const, label: '🪵 Thùng ×100', sub: 'Giảm 12%' },
                  ] as const
                ).map((pk) => (
                  <button
                    key={pk.mult}
                    type="button"
                    role="radio"
                    aria-checked={baitPack === pk.mult}
                    className={`fs-pack-btn ${baitPack === pk.mult ? 'on' : ''}`}
                    onClick={() => {
                      sfx.click();
                      setBaitPack(pk.mult);
                    }}
                  >
                    <b>{pk.label}</b>
                    <span>{pk.sub}</span>
                  </button>
                ))}
              </div>
            </div>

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
              <div className="fs-bait-shelf">
                {filteredBaits.map((b) => {
                  const count = itemCount(g, b.id) + (chestBaitQty[b.id] ?? 0);
                  const def = BAITS.find((x) => x.id === b.id) ?? BAITS[0];
                  const rar = def.rarity ?? 'N';
                  const rCol = RARITY_COLOR[rar];
                  const qtyTotal = b.qty * baitPack;
                  const unitCostGold =
                    baitPack === 10
                      ? Math.round(b.price * 8.8)
                      : baitPack === 5
                        ? Math.round(b.price * 4.75)
                        : b.price;
                  const unitCostGems = b.gems
                    ? baitPack === 10
                      ? Math.max(1, Math.round(b.gems * 9))
                      : baitPack === 5
                        ? Math.max(1, Math.round(b.gems * 4.8))
                        : b.gems
                    : 0;
                  const canBuy = b.gems ? g.gems >= unitCostGems : g.gold >= unitCostGold;
                  const shortfall = b.gems
                    ? Math.max(0, unitCostGems - g.gems)
                    : Math.max(0, unitCostGold - g.gold);

                  const sizePct = Math.round(def.size * 100);
                  const bitePct = Math.round((1 - def.bite) * 100);

                  return (
                    <article
                      key={b.id}
                      className="fs-shelf-row"
                      style={{ ['--rc' as string]: rCol }}
                    >
                      <div className="fs-shelf-art">
                        <BaitVisual baitId={b.id} size={44} />
                      </div>

                      <div className="fs-shelf-main">
                        <div className="fs-shelf-title">
                          <span className="fs-rar" style={{ color: rCol, borderColor: `${rCol}66` }}>
                            <i className="fs-rar-dot" style={{ background: rCol }} />
                            {rar}
                          </span>
                          <h4>{b.name}</h4>
                          <span className={`fs-status ${count > 0 ? 'owned' : 'unowned'}`}>
                            Đang có ×{fmt(count)}
                          </span>
                        </div>
                        <p className="fs-shelf-desc">{def.target}{def.desc ? ` · ${def.desc}` : ''}</p>
                        <div className="fs-shelf-tags">
                          <span className="c-amber">✨ Hiếm ×{def.rare}</span>
                          {sizePct > 0 && <span className="c-mint">📏 Cỡ +{sizePct}%</span>}
                          {bitePct > 0 && <span className="c-sky">⚡ Cắn +{bitePct}%</span>}
                        </div>
                      </div>

                      <div className="fs-shelf-buy">
                        <button
                          type="button"
                          className={`fs-shelf-cta ${!canBuy ? 'shortfall' : b.gems ? 'gem' : 'gold'}`}
                          disabled={!canBuy}
                          onClick={() => {
                            if (baitPack === 1) {
                              act((st) => {
                                buyBait(st, b.id);
                                sfx.buy();
                                useGame.getState().toast(`Đã mua +${b.qty} ${b.name}!`, 'ok');
                              });
                              useGame.getState().saveNow();
                              pushAllDebounced();
                            } else {
                              handleBuyBaitBulk(b, baitPack);
                            }
                          }}
                        >
                          <b>
                            {canBuy
                              ? `Mua ×${qtyTotal}`
                              : `Thiếu ${b.gems ? `💎 ${fmt(shortfall)}` : `🪙 ${fmt(shortfall)}`}`}
                          </b>
                          <span>
                            {b.gems ? `💎 ${fmt(unitCostGems)}` : `🪙 ${fmt(unitCostGold)}`}
                            {baitPack === 5 ? ' · -5%' : baitPack === 10 ? ' · -12%' : ''}
                          </span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {/* Secondary Section: Xô Thính & Lồng Bắt Cua */}
            <div className="fs-sub-divider">
              <span>🫧 Xô Thính Dụ Cá &amp; 🦀 Nâng Cấp Lồng Cua</span>
            </div>

            <div className="fs-supply-grid is-single">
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
                    <p>⏱ {Math.round(CHUM_BUCKET_CONFIG.durationMs / 60_000)}p · +22% Hiếm · -18% Chờ cắn · Rải tạo Điểm Sủi Bọt ngay trước mặt</p>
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

        {/* ---------- TAB 2: 🎣 CẦN CÂU (MỤC RIÊNG — CHỈ MỞ HỘP / ĐỔI SÒ, KHÔNG BÁN THẲNG!) ---------- */}
        {tab === 'rods' && (
          <div className="fs-section">
            <div className="fs-shell-slim" style={{ borderColor: 'rgba(245, 158, 11, 0.45)' }}>
              <div className="fs-shell-slim-left">
                {originFilter === 'shell' ? (
                  <PearlShellArt amount={5} size={34} />
                ) : (
                  <span style={{ fontSize: 28, lineHeight: 1 }} aria-hidden="true">🎣</span>
                )}
                <div className="fs-shell-slim-copy">
                  <b>
                    Bộ Sưu Tập Cần Câu ({ownedRods.size}/{rodList.length})
                  </b>
                  <span>
                    Mở 🎁 Hộp Cần Câu hoặc tích 🐚 Sò ({fmt(shells)}) đổi {SHELL_EXCHANGE_RODS.length} mẫu tuyển chọn ({ownedExchangeCount}/{SHELL_EXCHANGE_RODS.length}).
                  </span>
                </div>
              </div>
              <button type="button" className="fs-act gold fs-banner-btn" onClick={() => jumpToBox('rod')}>
                🎣 Mở Hộp Cần Câu →
              </button>
            </div>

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
                  const rSt = getRodStatus(g, r.id);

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
                          {isOwned && rSt.plus > 0 ? ` +${rSt.plus}` : ''}
                        </span>
                        {isEquipped ? (
                          <span className="fs-status using">✓ Đang dùng</span>
                        ) : isOwned ? (
                          <span className="fs-status perm">
                            🛡️ {rSt.curDur}/{rSt.maxDur}
                          </span>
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
                        {(getRodEnchantLines(g, r.id).length > 0 || g.rodEnchants?.[r.id]) && (
                          <RodEnchantBadge
                            lines={getRodEnchantLines(g, r.id)}
                            enchantId={g.rodEnchants?.[r.id]}
                            size="xs"
                            style={{ marginLeft: 5 }}
                          />
                        )}
                      </h4>

                      {/* 3 Concise Numeric Stat Tags: Hiếm · Cỡ · Độ Bền */}
                      <div className="fs-stat-pills">
                        <div className="fs-stat-pill">
                          <span>Hiếm</span>
                          <b className="c-amber">{rareTxt}</b>
                        </div>
                        <div className="fs-stat-pill">
                          <span>Cỡ</span>
                          <b className="c-mint">{sizePct > 0 ? `+${sizePct}%` : 'Chuẩn'}</b>
                        </div>
                        <div className="fs-stat-pill" title={`${rSt.family.emoji} ${rSt.family.name} · Độ bền ${isOwned ? `${rSt.curDur}/${rSt.maxDur}` : rSt.maxDur}`}>
                          <span>{rSt.family.emoji} Bền</span>
                          <b
                            className="c-sky"
                            style={
                              isOwned && rSt.isLow
                                ? { color: rSt.isCritical ? '#f87171' : '#fb923c' }
                                : undefined
                            }
                          >
                            {isOwned ? `${rSt.curDur}/${rSt.maxDur}` : rSt.maxDur}
                          </b>
                        </div>
                      </div>

                      {/* Thin shell progress indicator only in Đổi Sò filter for unowned rods */}
                      {originFilter === 'shell' && !isOwned && shellEntry && (
                        <div className="fs-shell-bar-thin" title={`Đã tích ${fmt(Math.min(shells, shellEntry.costShells))}/${fmt(shellEntry.costShells)} Sò (${shellPct}%)`}>
                          <i className={canExchange ? 'ready' : ''} style={{ width: `${shellPct}%` }} />
                        </div>
                      )}

                      <div className="fs-card-foot" style={isOwned ? { display: 'flex', gap: 6 } : undefined}>
                        {isEquipped ? (
                          <>
                            <button type="button" className="fs-act active" style={{ flex: 1 }} disabled>
                              ✓ Đang dùng
                            </button>
                            <button
                              type="button"
                              className="fs-act primary"
                              style={{ flex: '0 0 auto', padding: '0 10px' }}
                              onClick={() => {
                                sfx.open();
                                bus.emit('rodshop_tab', { tab: 'upgrade', rodId: r.id });
                              }}
                              title="Cải tiến (+1→+10) hoặc sửa độ bền cây cần này"
                            >
                              ⚒️
                            </button>
                          </>
                        ) : isOwned ? (
                          <>
                            <button type="button" className="fs-act primary" style={{ flex: 1 }} onClick={() => pickRod(r.id)}>
                              Trang bị
                            </button>
                            <button
                              type="button"
                              className="fs-act"
                              style={{
                                flex: '0 0 auto',
                                padding: '0 10px',
                                background: 'rgba(245, 158, 11, 0.2)',
                                borderColor: 'rgba(251, 191, 36, 0.5)',
                                color: '#fde68a',
                              }}
                              onClick={() => {
                                sfx.open();
                                bus.emit('rodshop_tab', { tab: 'upgrade', rodId: r.id });
                              }}
                              title="Cải tiến (+1→+10) hoặc sửa độ bền cây cần này"
                            >
                              ⚒️
                            </button>
                          </>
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
                          <button type="button" className="fs-act excl-btn" onClick={() => jumpToBox('rod')}>
                            🎁 Mở Hộp Cần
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

        {/* ---------- TAB 3: ⚙️ MÁY CÂU (MỤC RIÊNG — CHỈ MỞ HỘP / ĐỔI SÒ, KHÔNG BÁN THẲNG!) ---------- */}
        {tab === 'reels' && (
          <div className="fs-section">
            <div className="fs-shell-slim" style={{ borderColor: 'rgba(56, 189, 248, 0.45)' }}>
              <div className="fs-shell-slim-left">
                <span style={{ fontSize: 28, lineHeight: 1 }} aria-hidden="true">⚙️</span>
                <div className="fs-shell-slim-copy">
                  <b>
                    Bộ Sưu Tập Máy Câu ({ownedReels.size}/{REELS.length})
                  </b>
                  <span>
                    Mở 🎁 Hộp Máy Câu hoặc tích 🐚 Sò đổi {SHELL_EXCHANGE_REELS.length} mẫu tuyển chọn ({ownedReelExchangeCount}/{SHELL_EXCHANGE_REELS.length}).
                  </span>
                </div>
              </div>
              <button type="button" className="fs-act primary fs-banner-btn" onClick={() => jumpToBox('reel')}>
                ⚙️ Mở Hộp Máy Câu →
              </button>
            </div>

            <div className="fs-toolbar-stack">
              <div className="fs-toolbar-row">
                <div className="fs-pills">
                  {(
                    [
                      { id: 'all', label: `Tất cả (${REELS.length})` },
                      { id: 'owned', label: `✓ Đang sở hữu (${ownedReels.size})` },
                      { id: 'shell', label: `🐚 Đổi Sò (${SHELL_EXCHANGE_REELS.length})` },
                      { id: 'gacha', label: `🎁 Độc Quyền Hộp (${gachaExclusiveReelCount})` },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`fs-pill ${opt.id === 'shell' ? 'is-shell' : ''} ${reelOrigin === opt.id ? 'on' : ''}`}
                      onClick={() => {
                        sfx.click();
                        setReelOrigin(opt.id);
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
                    value={reelSearch}
                    placeholder="🔍 Tìm tên máy câu..."
                    aria-label="Tìm tên máy câu"
                    onChange={(e) => setReelSearch(e.target.value)}
                    onFocus={() => bus.emit('typing', true)}
                    onBlur={() => bus.emit('typing', false)}
                  />
                  {reelSearch && (
                    <button
                      type="button"
                      className="fs-search-clear"
                      onClick={() => setReelSearch('')}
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
                      className={`fs-pill sm ${reelFilter === f.id ? 'on' : ''}`}
                      style={
                        f.id !== 'all' && reelFilter !== f.id
                          ? { color: RARITY_COLOR[f.id as RodRarity] }
                          : undefined
                      }
                      onClick={() => {
                        sfx.click();
                        setReelFilter(f.id);
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="fs-count-pill">{filteredReels.length} mẫu máy</span>
              </div>
            </div>

            {filteredReels.length === 0 ? (
              <div className="fs-empty">Không có máy câu nào khớp bộ lọc hiện tại.</div>
            ) : (
              <div className="fs-grid">
                {filteredReels.map((r) => {
                  const isOwned = ownedReels.has(r.id);
                  const isEquipped = tackle.reel.id === r.id;
                  const shellEntry = SHELL_EXCHANGE_REEL_BY_ID[r.id];
                  const isExclusive = isGachaExclusiveReel(r.id);
                  const canExchange = Boolean(shellEntry && shells >= shellEntry.costShells);
                  const shellShort = shellEntry ? Math.max(0, shellEntry.costShells - shells) : 0;
                  const shellPct = shellEntry ? Math.min(100, Math.round((shells / shellEntry.costShells) * 100)) : 0;
                  const slowPct = Math.round((1 - r.slowMult) * 100);
                  const bitePct = Math.round((1 - r.biteMult) * 100);
                  const snapPct = Math.round((1 - r.snapMult) * 100);
                  const rCol = RARITY_COLOR[r.rarity];
                  const reelSt = getReelStatus(g, r.id);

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
                      className={`fs-card ${isEquipped ? 'equipped' : ''} ${!isOwned ? 'locked' : ''} ${!isOwned && canExchange ? 'can-claim' : ''}`}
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
                          <span className="fs-status using">✓ Đang dùng · 🛡️ {reelSt.curDur}/{reelSt.maxDur}</span>
                        ) : isOwned ? (
                          <span className="fs-status perm">🛡️ {reelSt.curDur}/{reelSt.maxDur}</span>
                        ) : shellEntry ? (
                          <span className={`fs-status ${canExchange ? 'shell-ready' : 'shell-tag'}`}>
                            🐚 {fmt(shellEntry.costShells)}
                          </span>
                        ) : isExclusive ? (
                          <span className="fs-status excl-tag">🎁 Hộp Máy</span>
                        ) : null}
                      </div>

                      <div className="fs-art">
                        <ReelVisual reelId={r.id} size={74} spinning={isEquipped || hoverReel === r.id} />
                      </div>

                      <h4 className="fs-name" title={r.desc || r.name}>{r.name}</h4>

                      <div className="fs-stat-pills">
                        {statPills.map((s) => (
                          <div key={s.label} className="fs-stat-pill">
                            <span>{s.label}</span>
                            <b className={s.cls}>{s.value}</b>
                          </div>
                        ))}
                      </div>

                      {reelOrigin === 'shell' && !isOwned && shellEntry && (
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
                          <button type="button" className="fs-act primary" onClick={() => pickReel(r.id)}>
                            Trang bị
                          </button>
                        ) : shellEntry ? (
                          canExchange ? (
                            <button
                              type="button"
                              className="fs-act shell-cta"
                              onClick={() => handleExchangeReel(r.id)}
                            >
                              🐚 Đổi {fmt(shellEntry.costShells)} Sò
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="fs-act shortfall"
                              disabled
                              title={`Cần ${fmt(shellEntry.costShells)} Sò Biển — mở Hộp Máy Câu để tích thêm`}
                            >
                              Thiếu 🐚 {fmt(shellShort)}
                            </button>
                          )
                        ) : (
                          <button type="button" className="fs-act excl-btn" onClick={() => jumpToBox('reel')}>
                            🎁 Mở Hộp Máy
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

        {/* ---------- TAB 4: 🎈 PHAO CÂU (MỤC RIÊNG — CHỈ MỞ HỘP / ĐỔI SÒ / LÒ RÈN, KHÔNG BÁN THẲNG!) ---------- */}
        {tab === 'bobbers' && (
          <div className="fs-section">
            <div className="fs-shell-slim" style={{ borderColor: 'rgba(244, 114, 182, 0.45)' }}>
              <div className="fs-shell-slim-left">
                <span style={{ fontSize: 28, lineHeight: 1 }} aria-hidden="true">🎈</span>
                <div className="fs-shell-slim-copy">
                  <b>
                    Bộ Sưu Tập Phao Câu ({ownedBobbers.size}/{BOBBERS.length})
                  </b>
                  <span>
                    Mở 🎁 Hộp Phao Câu, đổi 🐚 Sò ({ownedBobberExchangeCount}/{SHELL_EXCHANGE_BOBBERS.length}) hoặc chế tác tại ⚒️ Lò Rèn.
                  </span>
                </div>
              </div>
              <button type="button" className="fs-act mythic fs-banner-btn" onClick={() => jumpToBox('bobber')}>
                🎈 Mở Hộp Phao Câu →
              </button>
            </div>

            <div className="fs-toolbar-stack">
              <div className="fs-toolbar-row">
                <div className="fs-pills">
                  {(
                    [
                      { id: 'all', label: `Tất cả (${BOBBERS.length})` },
                      { id: 'owned', label: `✓ Đang sở hữu (${ownedBobbers.size})` },
                      { id: 'shell', label: `🐚 Đổi Sò (${SHELL_EXCHANGE_BOBBERS.length})` },
                      { id: 'gacha', label: `🎁 Độc Quyền Hộp (${gachaExclusiveBobberCount})` },
                      { id: 'forge', label: `⚒️ Lò Rèn (${forgeBobberCount})` },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`fs-pill ${opt.id === 'shell' ? 'is-shell' : ''} ${bobberOrigin === opt.id ? 'on' : ''}`}
                      onClick={() => {
                        sfx.click();
                        setBobberOrigin(opt.id);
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
                    value={bobberSearch}
                    placeholder="🔍 Tìm tên phao câu..."
                    aria-label="Tìm tên phao câu"
                    onChange={(e) => setBobberSearch(e.target.value)}
                    onFocus={() => bus.emit('typing', true)}
                    onBlur={() => bus.emit('typing', false)}
                  />
                  {bobberSearch && (
                    <button
                      type="button"
                      className="fs-search-clear"
                      onClick={() => setBobberSearch('')}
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
                      className={`fs-pill sm ${bobberFilter === f.id ? 'on' : ''}`}
                      style={
                        f.id !== 'all' && bobberFilter !== f.id
                          ? { color: RARITY_COLOR[f.id as RodRarity] }
                          : undefined
                      }
                      onClick={() => {
                        sfx.click();
                        setBobberFilter(f.id);
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <span className="fs-count-pill">{filteredBobbers.length} mẫu phao</span>
              </div>
            </div>

            {filteredBobbers.length === 0 ? (
              <div className="fs-empty">Không có mẫu phao nào khớp bộ lọc hiện tại.</div>
            ) : (
              <div className="fs-grid">
                {filteredBobbers.map((b) => {
                  const isOwned = ownedBobbers.has(b.id);
                  const isEquipped = tackle.bobber.id === b.id;
                  const shellEntry = SHELL_EXCHANGE_BOBBER_BY_ID[b.id];
                  const isExclusive = isGachaExclusiveBobber(b.id);
                  const canExchange = Boolean(shellEntry && shells >= shellEntry.costShells);
                  const shellShort = shellEntry ? Math.max(0, shellEntry.costShells - shells) : 0;
                  const shellPct = shellEntry ? Math.min(100, Math.round((shells / shellEntry.costShells) * 100)) : 0;
                  const bitePct = Math.round((1 - b.biteMult) * 100);
                  const sizePct = Math.round(b.sizeBonus * 100);
                  const rCol = RARITY_COLOR[b.rarity];
                  const bobberSt = getBobberStatus(g, b.id);

                  return (
                    <article
                      key={b.id}
                      className={`fs-card ${isEquipped ? 'equipped' : ''} ${!isOwned ? 'locked' : ''} ${!isOwned && canExchange ? 'can-claim' : ''}`}
                      style={{ ['--rc' as string]: rCol }}
                      title={`${b.name} (${RARITY_NAME[b.rarity]})${b.desc ? ` — ${b.desc}` : ''}`}
                    >
                      <div className="fs-card-top">
                        <span className="fs-rar" style={{ color: rCol, borderColor: `${rCol}66` }} title={RARITY_NAME[b.rarity]}>
                          <i className="fs-rar-dot" style={{ background: rCol }} />
                          {b.rarity}
                        </span>
                        {isEquipped ? (
                          <span className="fs-status using">✓ Đang dùng · 🛡️ {bobberSt.curDur}/{bobberSt.maxDur}</span>
                        ) : isOwned ? (
                          <span className="fs-status perm">🛡️ {bobberSt.curDur}/{bobberSt.maxDur}</span>
                        ) : b.craftOnly ? (
                          <span className="fs-status forge-tag">⚒️ Lò Rèn</span>
                        ) : shellEntry ? (
                          <span className={`fs-status ${canExchange ? 'shell-ready' : 'shell-tag'}`}>
                            🐚 {fmt(shellEntry.costShells)}
                          </span>
                        ) : isExclusive ? (
                          <span className="fs-status excl-tag">🎁 Hộp Phao</span>
                        ) : null}
                      </div>

                      <div className="fs-art">
                        <BobberVisual bobberId={b.id} size={68} animated />
                      </div>

                      <h4 className="fs-name" title={b.desc || b.name}>{b.name}</h4>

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

                      {bobberOrigin === 'shell' && !isOwned && shellEntry && (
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
                          <button type="button" className="fs-act primary" onClick={() => pickBobber(b.id)}>
                            Trang bị
                          </button>
                        ) : b.craftOnly ? (
                          <button
                            type="button"
                            className="fs-act gem"
                            onClick={() => {
                              sfx.open();
                              bus.emit('forge_tab', 'forge');
                            }}
                          >
                            ⚒️ Qua Lò Rèn Huyền Thoại
                          </button>
                        ) : shellEntry ? (
                          canExchange ? (
                            <button
                              type="button"
                              className="fs-act shell-cta"
                              onClick={() => handleExchangeBobber(b.id)}
                            >
                              🐚 Đổi {fmt(shellEntry.costShells)} Sò
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="fs-act shortfall"
                              disabled
                              title={`Cần ${fmt(shellEntry.costShells)} Sò Biển — mở Hộp Phao Câu để tích thêm`}
                            >
                              Thiếu 🐚 {fmt(shellShort)}
                            </button>
                          )
                        ) : (
                          <button type="button" className="fs-act excl-btn" onClick={() => jumpToBox('bobber')}>
                            🎁 Mở Hộp Phao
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

        {/* ---------- TAB 5: 🎁 MỞ HỘP QUÀ (MỤC RIÊNG CHIA 4 KHU RÕ RÀNG CHỐNG MUA NHẦM!) ---------- */}
        {tab === 'box' && (() => {
          const activeCat = BOX_CATEGORIES.find((c) => c.id === boxCategory) ?? BOX_CATEGORIES[0];
          const isGearBox = boxCategory !== 'bait';
          const activeBoxes: GearBoxDef[] =
            boxCategory === 'reel'
              ? REEL_BOXES
              : boxCategory === 'bobber'
              ? BOBBER_BOXES
              : ROD_BOXES.map((b) => ({
                  id: b.id,
                  kind: 'rod' as const,
                  name: b.name,
                  emoji: b.emoji,
                  price: b.price,
                  gems: b.gems,
                  odds: b.odds,
                  desc: b.desc,
                }));
          const gearNoun =
            boxCategory === 'reel' ? 'Máy Câu' : boxCategory === 'bobber' ? 'Phao Câu' : 'Cần Câu';

          return (
            <div className="fs-section">
              {/* 4 Khu Hộp Quà Tách Biệt Theo Từng Loại Trang Bị */}
              <div className="fs-box-cat-bar" role="tablist" aria-label="Chọn khu hộp quà theo từng loại trang bị">
                {BOX_CATEGORIES.map((c) => {
                  const isOn = boxCategory === c.id;
                  const subText =
                    c.id === 'rod'
                      ? `${ownedRods.size}/${rodList.length} mẫu`
                      : c.id === 'reel'
                      ? `${ownedReels.size}/${REELS.length} mẫu`
                      : c.id === 'bobber'
                      ? `${ownedBobbers.size}/${BOBBERS.length} mẫu`
                      : `🪙${fmt(BAIT_BOX.price)}/tráp`;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      role="tab"
                      aria-selected={isOn}
                      className={`fs-box-cat-btn ${isOn ? 'on' : ''}`}
                      style={{ ['--cat-c' as string]: c.accent }}
                      onClick={() => {
                        sfx.click();
                        setBoxCategory(c.id);
                      }}
                    >
                      <span className="fs-box-cat-ico">{c.icon}</span>
                      <div className="fs-box-cat-txt">
                        <b>{c.label}</b>
                        <small>{subText}</small>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Biển Nhận Diện Khu Hộp Đang Chọn + Chống Mua Nhầm */}
              <div className="fs-box-zone-banner" style={{ ['--cat-c' as string]: activeCat.accent }}>
                <div className="fs-box-zone-top">
                  <div className="fs-box-zone-head">
                    <span className="fs-box-zone-pill">{activeCat.tag}</span>
                    <h3>{activeCat.icon} Khu {activeCat.label}</h3>
                    <p>{activeCat.warning}</p>
                  </div>
                  {isGearBox && (
                    <label className="fs-fast-toggle" title="Tắt hỏi xác nhận khi mở 1 hộp bằng Vàng (Hộp Kim Cương và Mở ×10 luôn hỏi xác nhận để chống bấm nhầm)">
                      <input
                        type="checkbox"
                        checked={skipGoldConfirm}
                        onChange={(e) => setSkipGoldConfirm(e.target.checked)}
                      />
                      <span>⚡ Mở nhanh ×1 Vàng</span>
                    </label>
                  )}
                </div>

                {/* Dải xem trước Tuyệt Phẩm MYTHIC trong đúng khu hộp này */}
                {isGearBox && (
                  <div className="fs-mythic-preview-strip">
                    <span className="fs-mp-label">👑 Tuyệt Phẩm MYTHIC Độc Quyền Trong Khu Này:</span>
                    <div className="fs-mp-items">
                      {boxCategory === 'rod' &&
                        mythicRods.map((r) => (
                          <span key={r.id} className={`fs-mp-chip ${ownedRods.has(r.id) ? 'owned' : ''}`} title={r.name}>
                            <RodVisual rodId={r.id} rarity="MYTHIC" width={36} height={18} animated={false} />
                            <b>{r.name.replace(/^Cần\s+/i, '')}</b>
                            {ownedRods.has(r.id) && <i>✓</i>}
                          </span>
                        ))}
                      {boxCategory === 'reel' &&
                        mythicReels.map((r) => (
                          <span key={r.id} className={`fs-mp-chip ${ownedReels.has(r.id) ? 'owned' : ''}`} title={r.name}>
                            <ReelVisual reelId={r.id} size={22} />
                            <b>{r.name.replace(/^Máy\s+/i, '')}</b>
                            {ownedReels.has(r.id) && <i>✓</i>}
                          </span>
                        ))}
                      {boxCategory === 'bobber' &&
                        mythicGachaBobbers.map((b) => (
                          <span key={b.id} className={`fs-mp-chip ${ownedBobbers.has(b.id) ? 'owned' : ''}`} title={b.name}>
                            <BobberVisual bobberId={b.id} size={22} animated={false} />
                            <b>{b.name.replace(/^Phao\s+/i, '')}</b>
                            {ownedBobbers.has(b.id) && <i>✓</i>}
                          </span>
                        ))}
                    </div>
                  </div>
                )}
              </div>

              {isGearBox ? (
                <>
                  {/* 4 Hộp Quà Của Khu Đang Chọn (2x2) */}
                  <div className="fs-box-showcase">
                    {activeBoxes.map((b) => {
                      const cfg = getGearShellBoxConfig(b.id);
                      const unit = b.gems ?? b.price;
                      const have = b.gems ? g.gems : g.gold;
                      const cur = b.gems ? '💎' : '🪙';
                      const isMythicBox = b.id.endsWith('_mythic');
                      const isSilverBox = b.id.endsWith('_silver');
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
                            ['--rc' as string]: isMythicBox ? '#f43f5e' : b.gems ? '#a855f7' : isSilverBox ? '#38bdf8' : activeCat.accent,
                          }}
                        >
                          <div className="fs-card-top">
                            <span
                              className="fs-rar"
                              style={{
                                color: isMythicBox ? '#fb7185' : b.gems ? '#c084fc' : isSilverBox ? '#7dd3fc' : '#fbbf24',
                                borderColor: isMythicBox ? '#fb718566' : b.gems ? '#c084fc66' : isSilverBox ? '#7dd3fc66' : '#fbbf2466',
                              }}
                            >
                              {isMythicBox ? '👑 Tối Thượng' : b.gems ? '💎 Hộp VIP' : isSilverBox ? '🥈 Hộp Bạc' : '📦 Hộp Sơ Cấp'}
                            </span>
                            <div className="fs-box-badges">
                              <span className="fs-box-kind-tag" style={{ borderColor: `${activeCat.accent}66`, color: activeCat.accent }}>
                                {activeCat.icon} {gearNoun}
                              </span>
                              <span className="fs-shell-range-pill">🐚 ×{cfg.shellRange[0]}–{cfg.shellRange[1]}</span>
                              <span
                                className="fs-shell-range-pill"
                                title="Cơ hội rớt kèm Vật phẩm hồi độ bền hiếm (🧰 Keo Sửa / 🧪 Tinh Dầu / 💎 Huyết Tinh) cùng 🐚 Sò Biển!"
                              >
                                🧰 {Math.round(GACHA_REPAIR_DROP_BY_TIER[getGachaBoxTier(b.id)].chance * 100)}%
                              </span>
                              <span className="fs-res-gain-pill">🎯 {formatPermRatePct(totalDirectGearChance(cfg))}</span>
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
                                <span className="fs-odds-k">🎲 Tỉ lệ nổ {gearNoun} Vĩnh Viễn thuần ngẫu nhiên:</span>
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
                            </div>
                          )}

                          <div className="fs-card-foot">
                            <div className="fs-box-btn-row">
                              <button
                                type="button"
                                className={`fs-act ${!can1 ? 'shortfall' : isMythicBox ? 'mythic' : b.gems ? 'gem' : 'gold'}`}
                                disabled={!can1}
                                title={`Mở 1 ${b.name} (${cur} ${fmt(unit)})`}
                                onClick={() => requestOpenBox(b.kind, b, 1)}
                              >
                                {can1 ? `Mở ×1 · ${cur} ${fmt(unit)}` : `Thiếu ${cur} ${fmt(unit - have)}`}
                              </button>
                              <button
                                type="button"
                                className={`fs-act ${!can10 ? 'shortfall' : isMythicBox ? 'mythic' : b.gems ? 'gem' : 'gold'}`}
                                disabled={!can10}
                                title={`Mở 10 ${b.name} (${cur} ${fmt(unit * 10)})`}
                                onClick={() => requestOpenBox(b.kind, b, 10)}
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
                    <span>♾️ Trùng {gearNoun} Vĩnh Viễn hoàn thưởng Sò:</span>
                    <div className="fs-dup-list">
                      {(Object.entries(DUP_PERM_ROD_SHELLS) as [RodRarity, number][]).map(([r, v]) => (
                        <span key={r} style={{ color: RARITY_COLOR[r] }}>
                          {r} +{fmt(v)}🐚
                        </span>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                /* Khu Riêng: 🪱 TRÁP MỒI BÁCH BẢO */
                <div className="fs-bait-box-panel">
                  <div className="fs-bait-box-top">
                    <div className="fs-bait-box-art">🎁</div>
                    <div className="fs-bait-box-info">
                      <h4>Tráp Mồi Bách Bảo ({BAIT_BOX.min}–{BAIT_BOX.max} viên / tráp)</h4>
                      <p>Mở ngẫu nhiên đủ 10 cấp mồi câu — cơ hội trúng Mồi Kim Thiền, Huyết Tinh Hải Vương và Mồi Long Châu Thần Thoại!</p>
                    </div>
                  </div>

                  <div className="fs-bait-odds-grid">
                    {BAITS.map((bt) => {
                      const prob = BAIT_BOX.odds[bt.id] ?? 0;
                      const col = RARITY_COLOR[bt.rarity];
                      return (
                        <div key={bt.id} className="fs-bait-odd-item" style={{ borderColor: `${col}44` }}>
                          <BaitVisual baitId={bt.id} size={28} />
                          <div className="fs-bait-odd-copy">
                            <b>{bt.name}</b>
                            <span style={{ color: col }}>
                              {bt.rarity} · {(prob * 100).toFixed(prob < 0.01 ? 1 : 0)}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="fs-bait-box-actions">
                    {[1, 5, 10].map((cnt) => {
                      const totalCost = BAIT_BOX.price * cnt;
                      const canAfford = g.gold >= totalCost;
                      return (
                        <button
                          key={cnt}
                          type="button"
                          className={`fs-act ${canAfford ? (cnt === 10 ? 'mythic' : 'gold') : 'shortfall'}`}
                          disabled={!canAfford}
                          onClick={() => {
                            act((st) => {
                              const msg = buyBaitBoxMany(st, cnt);
                              sfx.buy();
                              useGame.getState().toast(msg, 'ok');
                            });
                            useGame.getState().saveNow();
                            pushAllDebounced();
                          }}
                        >
                          {canAfford
                            ? `🎁 Mở ×${cnt} Tráp · 🪙 ${fmt(totalCost)}`
                            : `×${cnt} · Thiếu 🪙 ${fmt(totalCost - g.gold)}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}

        {/* ---------- TAB 5: 🔮 PHÙ PHÉP & VẬT TỔ (UNIFIED SUB-TOGGLE) ---------- */}
        {tab === 'magic' && <EnchantAltarView initialTab={initialTab} onClose={_onClose} />}
      </div>

      {/* ==================== HỘP THOẠI XÁC NHẬN CHỐNG MUA NHẦM HỘP QUÀ ==================== */}
      {pendingConfirm && (() => {
        const catInfo = BOX_CATEGORIES.find((c) => c.id === pendingConfirm.kind) ?? BOX_CATEGORIES[0];
        const totalCost = pendingConfirm.unitCost * pendingConfirm.count;
        const curBalance = pendingConfirm.isGems ? g.gems : g.gold;
        const remain = curBalance - totalCost;
        const curSym = pendingConfirm.isGems ? '💎' : '🪙';
        return (
          <div
            className="fs-confirm-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận mở hộp quà"
            onClick={() => setPendingConfirm(null)}
          >
            <div
              className="fs-confirm-modal"
              style={{ ['--cat-c' as string]: catInfo.accent }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="fs-confirm-head">
                <span className="fs-box-zone-pill">{catInfo.tag}</span>
                <h3>Xác Nhận Mở Hộp Quà</h3>
              </div>

              <div className="fs-confirm-body">
                <div className="fs-confirm-chest">
                  <img src={chestURL(pendingConfirm.boxId)} alt={pendingConfirm.boxName} />
                </div>
                <div className="fs-confirm-copy">
                  <h4>{pendingConfirm.boxName}</h4>
                  <span className="fs-confirm-qty">Số lượng: <b>×{pendingConfirm.count} hộp</b></span>
                  <p className="fs-confirm-warn">{catInfo.warning}</p>
                </div>
              </div>

              <div className="fs-confirm-ledger">
                <div>
                  <span>Chi phí</span>
                  <b className={pendingConfirm.isGems ? 'c-sky' : 'c-amber'}>
                    {curSym} {fmt(totalCost)}
                  </b>
                </div>
                <div>
                  <span>Hiện có</span>
                  <b>{curSym} {fmt(curBalance)}</b>
                </div>
                <div>
                  <span>Còn lại sau mở</span>
                  <b className={remain >= 0 ? 'c-mint' : 'c-amber'}>
                    {curSym} {fmt(Math.max(0, remain))}
                  </b>
                </div>
              </div>

              <div className="fs-confirm-actions">
                <button
                  type="button"
                  className="fs-act shortfall"
                  style={{ opacity: 1, cursor: 'pointer' }}
                  onClick={() => {
                    sfx.click();
                    setPendingConfirm(null);
                  }}
                >
                  Hủy bỏ
                </button>
                <button
                  type="button"
                  className={`fs-act ${pendingConfirm.isGems ? 'mythic' : 'gold'}`}
                  disabled={remain < 0}
                  onClick={() => {
                    const p = pendingConfirm;
                    setPendingConfirm(null);
                    executeOpenBox(p.kind, p.boxId, p.count);
                  }}
                >
                  ✓ Xác nhận mở ×{pendingConfirm.count}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ==================== HOẠT CẢNH MỞ HỘP SÒ BIỂN & TRANG BỊ VĨNH VIỄN ==================== */}
      {opening && (
        <BoxOpening
          key={opening.nonce}
          kind={opening.kind}
          box={opening.box}
          results={opening.results}
          reelId={tackle.reel.id}
          equippedRodId={g.fishingGear.rod}
          equippedReelId={tackle.reel.id}
          equippedBobberId={tackle.bobber.id}
          currentShells={shells}
          gold={g.gold}
          gems={g.gems}
          onClose={() => setOpening(null)}
          onEquipRod={(rodId) => {
            pickRod(rodId);
          }}
          onEquipReel={(id) => {
            pickReel(id);
          }}
          onEquipBobber={(id) => {
            pickBobber(id);
          }}
          onGoShellShop={() => {
            const k = opening.kind;
            setOpening(null);
            sfx.click();
            if (k === 'reel') {
              setTab('reels');
              setReelOrigin('shell');
              setReelFilter('all');
            } else if (k === 'bobber') {
              setTab('bobbers');
              setBobberOrigin('shell');
              setBobberFilter('all');
            } else {
              setTab('rods');
              setOriginFilter('shell');
              setRodFilter('all');
            }
          }}
          onAgain={(n) => executeOpenBox(opening.kind, opening.box, n)}
        />
      )}
    </div>
  );
}

export function BaitSupplyShop({ initialTab, onClose }: { initialTab?: string; onClose?: () => void } = {}) {
  return <FishingShop storefront="bait" initialTab={initialTab} onClose={onClose} />;
}

export function GachaShellShop({ initialTab, onClose }: { initialTab?: string; onClose?: () => void } = {}) {
  return <FishingShop storefront="gacha" initialTab={initialTab ?? 'box'} onClose={onClose} />;
}

export function EnchantAltarShop({ initialTab, onClose }: { initialTab?: string; onClose?: () => void } = {}) {
  return <EnchantAltarView initialTab={initialTab} onClose={onClose} />;
}

type Stage = 'shake' | 'burst' | 'reveal';

function getPermResultMeta(r: BoxResult): {
  kind: GearBoxKind;
  id: string;
  name: string;
  rarity: RodRarity;
  desc: string;
} | null {
  if (r.kind === 'rod' && r.rod) {
    return { kind: 'rod', id: r.rod.id, name: r.rod.name, rarity: r.rod.rarity, desc: r.rod.desc };
  }
  if (r.kind === 'reel' && r.reel) {
    return { kind: 'reel', id: r.reel.id, name: r.reel.name, rarity: r.reel.rarity, desc: r.reel.desc };
  }
  if (r.kind === 'bobber' && r.bobber) {
    return { kind: 'bobber', id: r.bobber.id, name: r.bobber.name, rarity: r.bobber.rarity, desc: r.bobber.desc };
  }
  return null;
}

export function BoxOpening({
  kind,
  box,
  results,
  reelId,
  equippedRodId,
  equippedReelId,
  equippedBobberId,
  currentShells,
  gold,
  gems,
  onClose,
  onEquipRod,
  onEquipReel,
  onEquipBobber,
  onGoShellShop,
  onAgain,
}: {
  kind: GearBoxKind;
  box: string;
  results: BoxResult[];
  reelId?: string;
  equippedRodId: string;
  equippedReelId: string;
  equippedBobberId: string;
  currentShells: number;
  gold: number;
  gems: number;
  onClose: () => void;
  onEquipRod: (rodId: string) => void;
  onEquipReel: (reelId: string) => void;
  onEquipBobber: (bobberId: string) => void;
  onGoShellShop: () => void;
  onAgain: (n: number) => void;
}) {
  const [stage, setStage] = useState<Stage>('shake');

  const boxDef = useMemo(() => {
    if (kind === 'reel') return REEL_BOXES.find((b) => b.id === box);
    if (kind === 'bobber') return BOBBER_BOXES.find((b) => b.id === box);
    return ROD_BOXES.find((b) => b.id === box);
  }, [kind, box]);

  const noun = kind === 'reel' ? 'MÁY CÂU' : kind === 'bobber' ? 'PHAO CÂU' : 'CẦN';
  const nounTitle = kind === 'reel' ? 'Máy Câu' : kind === 'bobber' ? 'Phao Câu' : 'Cần';
  const gearIcon = kind === 'reel' ? '⚙️' : kind === 'bobber' ? '🎈' : '🎣';

  const unit = boxDef ? boxDef.gems ?? boxDef.price : 0;
  const cur = boxDef?.gems ? '💎' : '🪙';
  const haveMoney = boxDef?.gems ? gems : gold;

  const permDrops = useMemo(
    () => results.filter((r) => Boolean(getPermResultMeta(r))),
    [results],
  );
  const totalShells = useMemo(() => results.reduce((s, r) => s + (r.shells ?? 0), 0), [results]);
  const repairDropSummary = useMemo(() => {
    const map = new Map<string, { emoji: string; shortName: string; name: string; qty: number }>();
    for (const r of results) {
      if (!r.repairDrop) continue;
      const cur = map.get(r.repairDrop.id);
      if (cur) cur.qty += r.repairDrop.qty;
      else map.set(r.repairDrop.id, { ...r.repairDrop });
    }
    return Array.from(map.values());
  }, [results]);
  const hasMaxShell = useMemo(() => results.some((r) => r.kind === 'shells' && r.shells >= 5), [results]);

  const bestPerm = useMemo(() => {
    if (!permDrops.length) return null;
    return permDrops.reduce((a, b) => {
      const ma = getPermResultMeta(a)!;
      const mb = getPermResultMeta(b)!;
      return RANK(mb.rarity) > RANK(ma.rarity) ? b : a;
    });
  }, [permDrops]);

  const bestMeta = bestPerm ? getPermResultMeta(bestPerm) : null;

  const auraColor = bestMeta
    ? RARITY_COLOR[bestMeta.rarity]
    : hasMaxShell
    ? '#fbbf24'
    : '#38bdf8';

  const epic = Boolean(bestPerm) || hasMaxShell;

  const isEquippedMeta = (m: { kind: GearBoxKind; id: string }) => {
    if (m.kind === 'reel') return equippedReelId === m.id;
    if (m.kind === 'bobber') return equippedBobberId === m.id;
    return equippedRodId === m.id;
  };

  const equipMeta = (m: { kind: GearBoxKind; id: string }) => {
    if (m.kind === 'reel') onEquipReel(m.id);
    else if (m.kind === 'bobber') onEquipBobber(m.id);
    else onEquipRod(m.id);
  };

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
          {bestPerm && bestMeta ? (
            <div className="gacha-banner fs-perm-banner">
              {`✨ ♾️ NỔ ${noun} VĨNH VIỄN ${bestMeta.rarity}! ✨`}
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
                ♾️ <b>{permDrops.length} {nounTitle} Vĩnh Viễn!</b>
              </span>
            )}
            {repairDropSummary.map((rd) => (
              <span
                key={rd.shortName}
                className="fs-gsum-pill perm"
                title={`Rớt kèm cùng 🐚 Sò: ${rd.name} ×${rd.qty} — dùng để sửa độ bền tại ⚒️ Xưởng Cần!`}
              >
                {rd.emoji} <b>+{rd.qty} {rd.shortName}</b>
              </span>
            ))}
            <span className="fs-gsum-pill bank">
              Kho Sò: <b>🐚 {fmt(currentShells)}</b>
            </span>
          </div>

          {results.length > 1 && bestPerm && bestMeta && (
            <div className="fs-perm-spotlight" style={{ ['--rc' as string]: RARITY_COLOR[bestMeta.rarity] }}>
              <div className="fs-spot-art">
                {bestPerm.kind === 'rod' && bestPerm.rod && (
                  <RodVisual
                    rodId={bestPerm.rod.id}
                    rarity={bestPerm.rod.rarity}
                    reelId={reelId}
                    width={176}
                    height={86}
                    animated
                  />
                )}
                {bestPerm.kind === 'reel' && bestPerm.reel && (
                  <ReelVisual reelId={bestPerm.reel.id} size={86} spinning />
                )}
                {bestPerm.kind === 'bobber' && bestPerm.bobber && (
                  <BobberVisual bobberId={bestPerm.bobber.id} size={82} animated />
                )}
              </div>
              <div className="fs-spot-info">
                <div className="fs-spot-badges">
                  <span className="dur-pill perm">♾️ {noun} VĨNH VIỄN!</span>
                  <span className="fs-rar" style={{ color: RARITY_COLOR[bestMeta.rarity], borderColor: RARITY_COLOR[bestMeta.rarity] }}>
                    {bestMeta.rarity} · {RARITY_NAME[bestMeta.rarity]}
                  </span>
                </div>
                <h4>{bestMeta.name}</h4>
                <p>
                  {bestPerm.dup
                    ? `Đã sở hữu Vĩnh Viễn — hoàn thưởng +🐚 ${fmt(bestPerm.shells)} Sò Biển!`
                    : bestMeta.desc}
                </p>
                {!bestPerm.dup && (
                  <button
                    type="button"
                    className={`fs-act ${isEquippedMeta(bestMeta) ? 'active' : 'primary'} fs-spot-btn`}
                    disabled={isEquippedMeta(bestMeta)}
                    onClick={() => equipMeta(bestMeta)}
                  >
                    {isEquippedMeta(bestMeta) ? '✓ Đang dùng' : `${gearIcon} Trang bị ngay`}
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
                      expText="♾️ VĨNH VIỄN!"
                      onUse={!results[0].dup ? () => onEquipRod(results[0].rod!.id) : undefined}
                    />
                  </div>
                  <p className={results[0].dup ? 'muted' : 'next'}>
                    {results[0].dup
                      ? `Đã sở hữu Vĩnh Viễn — hoàn thưởng +🐚 ${fmt(results[0].shells)} Sò Biển!`
                      : `✨ ♾️ Cần Vĩnh Viễn! ${results[0].rod.desc}`}
                  </p>
                </>
              ) : results[0].kind === 'reel' && results[0].reel ? (
                <>
                  <div className="flip-in">
                    <ReelCard
                      reel={results[0].reel}
                      using={equippedReelId === results[0].reel.id}
                      expText="♾️ VĨNH VIỄN!"
                      onUse={!results[0].dup ? () => onEquipReel(results[0].reel!.id) : undefined}
                    />
                  </div>
                  <p className={results[0].dup ? 'muted' : 'next'}>
                    {results[0].dup
                      ? `Đã sở hữu Vĩnh Viễn — hoàn thưởng +🐚 ${fmt(results[0].shells)} Sò Biển!`
                      : `✨ ♾️ Máy Câu Vĩnh Viễn! ${results[0].reel.desc}`}
                  </p>
                </>
              ) : results[0].kind === 'bobber' && results[0].bobber ? (
                <>
                  <div className="flip-in">
                    <BobberCard
                      bobber={results[0].bobber}
                      using={equippedBobberId === results[0].bobber.id}
                      expText="♾️ VĨNH VIỄN!"
                      onUse={!results[0].dup ? () => onEquipBobber(results[0].bobber!.id) : undefined}
                    />
                  </div>
                  <p className={results[0].dup ? 'muted' : 'next'}>
                    {results[0].dup
                      ? `Đã sở hữu Vĩnh Viễn — hoàn thưởng +🐚 ${fmt(results[0].shells)} Sò Biển!`
                      : `✨ ♾️ Phao Câu Vĩnh Viễn! ${results[0].bobber.desc}`}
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
                      {results[0].repairDrop && (
                        <span
                          className="fs-gsc-max"
                          style={{ marginTop: 4 }}
                          title={`Vật phẩm hồi độ bền hiếm: ${results[0].repairDrop.name}`}
                        >
                          🎁 Kèm {results[0].repairDrop.emoji} ×{results[0].repairDrop.qty} {results[0].repairDrop.shortName}!
                        </span>
                      )}
                      <small className="fs-gsc-sub">
                        {results[0].shells >= 5
                          ? 'Cực phẩm Sò Ngọc Trai — chạm trần ×5!'
                          : `Tích lũy đổi ${nounTitle} Vĩnh Viễn tuyển chọn`}
                      </small>
                    </div>
                  </div>
                  <p className="next">
                    Đã cộng +🐚 {results[0].shells} Sò Biển
                    {results[0].repairDrop
                      ? ` · 🎁 Rớt kèm ${results[0].repairDrop.emoji} ${results[0].repairDrop.name} ×${results[0].repairDrop.qty}!`
                      : ''}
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
                        {r.dup ? `Trùng +🐚${fmt(r.shells)}` : '♾️ MỚI!'}
                      </small>
                    </>
                  ) : r.kind === 'reel' && r.reel ? (
                    <>
                      <ReelCard reel={r.reel} small expText="♾️ VĨNH VIỄN!" />
                      <small className={r.dup ? 'muted' : 'next'}>
                        {r.dup ? `Trùng +🐚${fmt(r.shells)}` : '♾️ MỚI!'}
                      </small>
                    </>
                  ) : r.kind === 'bobber' && r.bobber ? (
                    <>
                      <BobberCard bobber={r.bobber} small expText="♾️ VĨNH VIỄN!" />
                      <small className={r.dup ? 'muted' : 'next'}>
                        {r.dup ? `Trùng +🐚${fmt(r.shells)}` : '♾️ MỚI!'}
                      </small>
                    </>
                  ) : (
                    <>
                      <div className={`fs-gacha-shell-card mini ${r.shells >= 5 ? 'is-max' : ''}`}>
                        {r.shells >= 5 && <span className="fs-gsc-max-mini">×5 MAX!</span>}
                        <PearlShellArt amount={r.shells} size={46} />
                        <b className="fs-gsc-qty-mini">🐚 ×{r.shells}</b>
                      </div>
                      <small className={r.repairDrop || r.shells >= 5 ? 'fs-max-label' : 'fs-shell-label'}>
                        {r.repairDrop
                          ? `+${r.shells} Sò · ${r.repairDrop.emoji}×${r.repairDrop.qty}`
                          : r.shells >= 5
                            ? '✨ Tối đa ×5!'
                            : `+${r.shells} Sò`}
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
              🐚 Đổi {nounTitle} ({fmt(currentShells)})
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

/* 3. 6 Clear Separated Category Tabs */
.fs-tabs {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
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
  gap: 5px;
  padding: 9px 8px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.fs-tab.is-box-tab:not(.on) {
  color: #fde68a;
  background: rgba(245, 158, 11, 0.08);
  border-color: rgba(251, 191, 36, 0.24);
}
.fs-tab.is-box-tab.on {
  background: linear-gradient(135deg, #f59e0b, #ec4899);
  border-color: rgba(254, 240, 138, 0.55);
  box-shadow: 0 4px 16px rgba(245, 158, 11, 0.35);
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
.fs-status.forge-tag { background: rgba(245, 158, 11, 0.2); border: 1px solid rgba(251, 191, 36, 0.54); color: #fde68a; }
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
.fs-rod-pick-cap {
  font-size: 9.5px;
  font-weight: 800;
  color: #cbd5e1;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.28);
  padding: 1px 5px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}
.fs-rod-pick-cap.locked {
  color: #fde68a;
  background: rgba(180, 83, 9, 0.32);
  border-color: rgba(251, 191, 36, 0.5);
}
.fs-altar-limit-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 7px 11px;
  border-radius: 10px;
  font-size: 11.5px;
  color: #cbd5e1;
  background: rgba(15, 23, 42, 0.62);
  border: 1px solid rgba(192, 132, 252, 0.3);
}
.fs-altar-limit-bar.is-locked {
  color: #fef3c7;
  background: rgba(120, 53, 15, 0.34);
  border-color: rgba(251, 191, 36, 0.52);
}
.fs-altar-tier-cap { font-size: 11px; color: #94a3b8; }
.fs-altar-locked-banner {
  padding: 10px 12px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(120, 53, 15, 0.42), rgba(30, 41, 59, 0.8));
  border: 1.5px solid rgba(251, 191, 36, 0.55);
  color: #fef3c7;
  font-size: 12px;
}
.fs-altar-locked-banner b { display: block; font-size: 12.5px; color: #fde68a; }
.fs-altar-locked-banner p { margin: 4px 0 0; font-size: 11px; color: #e2e8f0; line-height: 1.45; }
.fs-codex-lock {
  font-size: 10px;
  font-weight: 800;
  color: #fbbf24;
  background: rgba(120, 53, 15, 0.34);
  border: 1px solid rgba(251, 191, 36, 0.42);
  padding: 2px 6px;
  border-radius: 999px;
  white-space: nowrap;
}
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
.fs-gacha-modal {
  max-width: min(720px, calc(100vw - 20px));
  width: 100%;
  max-height: calc(92dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
}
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

/* Dedicated 4-Category Box Hub + Anti-Misclick UI */
.fs-box-cat-bar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.fs-box-cat-btn {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px 12px;
  border-radius: 14px;
  text-align: left;
  cursor: pointer;
  background: rgba(15, 23, 42, 0.72);
  border: 1.5px solid color-mix(in srgb, var(--cat-c, #38bdf8) 28%, rgba(255, 255, 255, 0.1));
  color: #cbd5e1;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease, box-shadow 0.14s ease;
}
.fs-box-cat-btn:hover:not(.on) {
  transform: translateY(-1px);
  color: #ffffff;
  border-color: color-mix(in srgb, var(--cat-c, #38bdf8) 65%, #ffffff);
  background: rgba(30, 41, 59, 0.85);
}
.fs-box-cat-btn.on {
  color: #ffffff;
  border-color: var(--cat-c, #38bdf8);
  background:
    radial-gradient(circle at 18% 50%, color-mix(in srgb, var(--cat-c, #38bdf8) 28%, transparent), transparent 68%),
    rgba(15, 23, 42, 0.92);
  box-shadow: 0 0 18px color-mix(in srgb, var(--cat-c, #38bdf8) 32%, transparent);
}
.fs-box-cat-ico {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-size: 19px;
  flex-shrink: 0;
  background: color-mix(in srgb, var(--cat-c, #38bdf8) 18%, rgba(2, 6, 23, 0.72));
  border: 1px solid color-mix(in srgb, var(--cat-c, #38bdf8) 45%, transparent);
}
.fs-box-cat-txt {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}
.fs-box-cat-txt b {
  font-size: 12.8px;
  font-weight: 900;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fs-box-cat-txt small {
  font-size: 10.5px;
  font-weight: 700;
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
}
.fs-box-cat-btn.on .fs-box-cat-txt small { color: #e2e8f0; }

.fs-box-zone-banner {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 15px;
  border-radius: 16px;
  background:
    radial-gradient(circle at 8% 20%, color-mix(in srgb, var(--cat-c, #38bdf8) 22%, transparent), transparent 58%),
    rgba(15, 23, 42, 0.84);
  border: 1.5px solid color-mix(in srgb, var(--cat-c, #38bdf8) 58%, rgba(255, 255, 255, 0.14));
}
.fs-box-zone-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.fs-box-zone-head { display: flex; flex-direction: column; gap: 4px; flex: 1; min-width: 240px; }
.fs-box-zone-pill {
  display: inline-flex;
  align-items: center;
  width: fit-content;
  padding: 2.5px 10px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 900;
  letter-spacing: 0.04em;
  background: color-mix(in srgb, var(--cat-c, #38bdf8) 22%, rgba(2, 6, 23, 0.72));
  border: 1px solid var(--cat-c, #38bdf8);
  color: #ffffff;
}
.fs-box-zone-head h3 { margin: 2px 0 0; font-size: 15.5px; font-weight: 900; color: #fffbeb; }
.fs-box-zone-head p { margin: 0; font-size: 12px; color: #e2e8f0; line-height: 1.4; }
.fs-fast-toggle {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #cbd5e1;
  font-size: 11.2px;
  font-weight: 700;
  cursor: pointer;
  user-select: none;
  flex-shrink: 0;
}
.fs-fast-toggle input { accent-color: #fbbf24; cursor: pointer; }
.fs-mythic-preview-strip {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}
.fs-mp-label {
  font-size: 10.8px;
  font-weight: 800;
  color: #fda4af;
  letter-spacing: 0.02em;
}
.fs-mp-items {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.fs-mp-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px 3px 5px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.66);
  border: 1px solid rgba(255, 0, 127, 0.42);
  color: #fce7f3;
  font-size: 11px;
  font-weight: 700;
}
.fs-mp-chip.owned {
  border-color: rgba(52, 211, 153, 0.65);
  color: #a7f3d0;
}
.fs-mp-chip i {
  font-style: normal;
  font-weight: 900;
  color: #34d399;
}
.fs-box-kind-tag {
  font-size: 10px;
  font-weight: 900;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid;
  white-space: nowrap;
}

/* Bait Mystery Box Dedicated Panel */
.fs-bait-box-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 16px;
  border-radius: 18px;
  background:
    radial-gradient(circle at 12% 15%, rgba(52, 211, 153, 0.16), transparent 55%),
    rgba(17, 26, 46, 0.84);
  border: 1.5px solid rgba(52, 211, 153, 0.42);
}
.fs-bait-box-top { display: flex; align-items: center; gap: 14px; }
.fs-bait-box-art {
  width: 60px;
  height: 60px;
  border-radius: 16px;
  display: grid;
  place-items: center;
  font-size: 32px;
  flex-shrink: 0;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(52, 211, 153, 0.45);
}
.fs-bait-box-info h4 { margin: 0; font-size: 16px; font-weight: 900; color: #fffbeb; }
.fs-bait-box-info p { margin: 4px 0 0; font-size: 12.2px; color: #cbd5e1; line-height: 1.45; }
.fs-bait-odds-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(195px, 1fr));
  gap: 8px;
}
.fs-bait-odd-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid;
}
.fs-bait-odd-copy { display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.fs-bait-odd-copy b {
  font-size: 11.5px;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fs-bait-odd-copy span { font-size: 10.5px; font-weight: 800; }
.fs-bait-box-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

/* Anti-Misclick Box Confirm Modal */
.fs-confirm-backdrop {
  position: fixed;
  inset: 0;
  z-index: 95;
  background: rgba(2, 6, 23, 0.78);
  backdrop-filter: blur(5px);
  display: grid;
  place-items: center;
  padding: 16px;
}
.fs-confirm-modal {
  width: min(440px, 100%);
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
  border-radius: 20px;
  background:
    radial-gradient(circle at 50% 0%, color-mix(in srgb, var(--cat-c, #38bdf8) 24%, transparent), transparent 62%),
    linear-gradient(175deg, #111c33, #070d1c 88%);
  border: 2px solid color-mix(in srgb, var(--cat-c, #38bdf8) 72%, rgba(255, 255, 255, 0.25));
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.72);
}
.fs-confirm-head { display: flex; flex-direction: column; gap: 6px; }
.fs-confirm-head h3 { margin: 0; font-size: 17px; font-weight: 900; color: #fffbeb; }
.fs-confirm-body { display: flex; align-items: center; gap: 14px; }
.fs-confirm-chest {
  width: 78px;
  height: 78px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid color-mix(in srgb, var(--cat-c, #38bdf8) 45%, rgba(255, 255, 255, 0.12));
}
.fs-confirm-chest img { width: 60px; height: 60px; image-rendering: pixelated; object-fit: contain; }
.fs-confirm-copy { display: flex; flex-direction: column; gap: 4px; min-width: 0; flex: 1; }
.fs-confirm-copy h4 { margin: 0; font-size: 15px; font-weight: 900; color: #ffffff; }
.fs-confirm-qty { font-size: 12.2px; color: #cbd5e1; }
.fs-confirm-qty b { color: #fde047; }
.fs-confirm-warn {
  margin: 2px 0 0;
  font-size: 11.5px;
  color: #fde68a;
  line-height: 1.4;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(245, 158, 11, 0.14);
  border: 1px solid rgba(251, 191, 36, 0.35);
}
.fs-confirm-ledger {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding: 10px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.fs-confirm-ledger > div {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  text-align: center;
}
.fs-confirm-ledger span { font-size: 10.5px; color: #94a3b8; font-weight: 700; }
.fs-confirm-ledger b { font-size: 13px; font-weight: 900; font-variant-numeric: tabular-nums; color: #f8fafc; }
.fs-confirm-actions {
  display: grid;
  grid-template-columns: 0.85fr 1.35fr;
  gap: 10px;
}

/* Responsive Overrides */
@media (max-width: 960px) {
  .fs-tabs {
    display: flex;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
  }
  .fs-tabs::-webkit-scrollbar { display: none; }
  .fs-tab { flex: 0 0 auto; white-space: nowrap; min-height: 36px; }
  .fs-box-cat-bar { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .fs-supply-grid { grid-template-columns: 1fr; }
  .fs-box-showcase { grid-template-columns: 1fr; }
  .fs-altar-grid { grid-template-columns: 1fr; }
  .fs-totem-grid { grid-template-columns: 1fr; }
  .fs-trap-tiers { grid-template-columns: 1fr; }
  .fs-bait-box-actions { grid-template-columns: 1fr; }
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
  .fs-gacha-modal { padding: 12px 10px; max-height: calc(92dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom)); }
  .fs-gacha-shell-card.mini { width: 100%; min-width: 0; min-height: 92px; }
  .fs-gacha-shell-card.single { width: min(224px, 100%); }
  .fs-spot-art { width: min(168px, 100%); }
  .fs-spot-info { min-width: 0; }
}
@media (max-height: 500px) {
  .fs-hero { padding: 10px 12px; }
  .fs-codex-list { max-height: 200px; }
  .fs-gacha-modal { max-height: calc(92dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom)); padding: 10px 12px; }
}

/* ==================== SPECIALIZED STOREFRONT THEMES & BAIT SHELF ==================== */
.fs-header.sf-bait {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.18), rgba(15, 23, 42, 0.92) 55%, rgba(245, 158, 11, 0.14));
  border-color: rgba(52, 211, 153, 0.36);
}
.fs-header.sf-gacha {
  background: linear-gradient(135deg, rgba(147, 51, 234, 0.24), rgba(15, 23, 42, 0.92) 52%, rgba(250, 204, 21, 0.2));
  border-color: rgba(250, 204, 21, 0.42);
}
.fs-header.sf-enchant {
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.26), rgba(15, 23, 42, 0.94) 55%, rgba(56, 189, 248, 0.18));
  border-color: rgba(168, 85, 247, 0.45);
}
.fs-sf-emblem {
  width: 44px; height: 44px; border-radius: 13px; flex-shrink: 0;
  display: grid; place-items: center; font-size: 22px;
  border: 1.5px solid rgba(250, 204, 21, 0.48);
  background: linear-gradient(135deg, rgba(168, 85, 247, 0.34), rgba(245, 158, 11, 0.22));
  box-shadow: 0 4px 14px rgba(147, 51, 234, 0.28);
}
.fs-sf-emblem.sf-enchant {
  border-color: rgba(192, 132, 252, 0.56);
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.38), rgba(56, 189, 248, 0.24));
  box-shadow: 0 4px 16px rgba(99, 102, 241, 0.34);
}
.fs-sf-eyebrow {
  display: block; font-size: 9.8px; font-weight: 900; letter-spacing: 0.08em;
  color: #93c5fd; margin-bottom: 1px;
}
.fs-header.sf-bait .fs-sf-eyebrow { color: #6ee7b7; }
.fs-header.sf-gacha .fs-sf-eyebrow { color: #fde047; }
.fs-header.sf-enchant .fs-sf-eyebrow { color: #d8b4fe; }
.fs-tabs.is-gacha-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }

/* Bait Shop — Pack Selector & Horizontal Supply Shelf */
.fs-bait-pack-bar {
  display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap;
  padding: 11px 14px; border-radius: 14px;
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.14), rgba(15, 23, 42, 0.85));
  border: 1px solid rgba(52, 211, 153, 0.32);
}
.fs-pack-copy { display: flex; flex-direction: column; gap: 2px; }
.fs-pack-copy b { font-size: 13.2px; font-weight: 900; color: #ecfdf5; }
.fs-pack-copy small { font-size: 11.2px; color: #94a3b8; }
.fs-pack-seg { display: flex; gap: 7px; flex-wrap: wrap; }
.fs-pack-btn {
  display: flex; flex-direction: column; align-items: center; gap: 1px;
  padding: 7px 14px; border-radius: 11px; cursor: pointer;
  border: 1.5px solid rgba(148, 163, 184, 0.26); background: rgba(15, 23, 42, 0.78);
  color: #cbd5e1; transition: all 0.14s ease;
}
.fs-pack-btn b { font-size: 12px; font-weight: 900; }
.fs-pack-btn span { font-size: 10px; opacity: 0.78; }
.fs-pack-btn:hover { border-color: rgba(52, 211, 153, 0.55); color: #f8fafc; }
.fs-pack-btn.on {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.3), rgba(20, 184, 166, 0.24));
  border-color: #34d399; color: #ecfdf5;
  box-shadow: 0 4px 14px rgba(16, 185, 129, 0.24);
}
.fs-bait-shelf {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
}
@media (max-width: 820px) {
  .fs-bait-shelf { grid-template-columns: 1fr; }
}
.fs-shelf-row {
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr) auto;
  align-items: center;
  gap: 11px;
  padding: 10px 12px;
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(15, 25, 46, 0.88), rgba(9, 15, 30, 0.94));
  border: 1px solid rgba(148, 163, 184, 0.22);
  border-left: 3px solid var(--rc, #38bdf8);
  transition: transform 0.13s ease, border-color 0.13s ease;
}
.fs-shelf-row:hover { transform: translateY(-1px); border-color: rgba(125, 211, 252, 0.42); }
.fs-shelf-art {
  width: 58px; height: 58px; border-radius: 12px;
  display: grid; place-items: center;
  background: radial-gradient(circle at 50% 45%, rgba(56, 189, 248, 0.14), rgba(2, 6, 23, 0.58));
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.fs-shelf-main { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.fs-shelf-title { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.fs-shelf-title h4 { margin: 0; font-size: 13px; font-weight: 900; color: #f8fafc; }
.fs-shelf-desc {
  margin: 0; font-size: 11px; color: #94a3b8;
  white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
}
.fs-shelf-tags { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; font-size: 11px; font-weight: 800; }
.fs-shelf-buy { flex-shrink: 0; }
.fs-shelf-cta {
  min-width: 118px; padding: 8px 12px; border-radius: 11px; border: 1px solid;
  display: flex; flex-direction: column; align-items: center; gap: 1px;
  cursor: pointer; font-variant-numeric: tabular-nums; transition: filter 0.13s ease;
}
.fs-shelf-cta b { font-size: 12px; font-weight: 900; }
.fs-shelf-cta span { font-size: 10.8px; font-weight: 800; opacity: 0.92; }
.fs-shelf-cta.gold {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.28), rgba(217, 119, 6, 0.34));
  border-color: rgba(251, 191, 36, 0.58); color: #fef3c7;
}
.fs-shelf-cta.gem {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.28), rgba(37, 99, 235, 0.34));
  border-color: rgba(56, 189, 248, 0.58); color: #e0f2fe;
}
.fs-shelf-cta.shortfall {
  background: rgba(30, 41, 59, 0.6); border-color: rgba(148, 163, 184, 0.24);
  color: #94a3b8; cursor: not-allowed;
}
.fs-shelf-cta:not(:disabled):hover { filter: brightness(1.12); }
.fs-supply-grid.is-single { grid-template-columns: 1fr; }
`;
