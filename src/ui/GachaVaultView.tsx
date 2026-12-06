import { useEffect, useId, useMemo, useState } from 'react';
import { NPC_LOOKS } from '../art/avatar';
import {
  BaitVisual,
  BobberVisual,
  ReelVisual,
  RodEnchantBadge,
  RodVisual,
} from '../art/fishingVisuals';
import {
  GACHA_REPAIR_DROP_BY_TIER,
  REPAIR_ITEM_IDS,
  ROD_MATERIAL_BY_ID,
  getGachaBoxTier,
  type RepairItemId,
} from '../game/config/rodUpgrade';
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
  getVipTierWeights,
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
  BAITS,
  BAIT_BOX,
  RARITY_COLOR,
  RARITY_NAME,
  ROD_BOXES,
  RODS,
  type RodDef,
  type RodRarity,
} from '../game/config/shops';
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
import { itemCount } from '../game/logic/core';
import {
  activeTackle,
  buyBaitBoxMany,
  equipBobber,
  equipReel,
  equipRod,
  exchangeBobberWithShells,
  exchangeReelWithShells,
  exchangeRodWithShells,
  getRodEnchantLines,
  openGearBoxMany,
  type BoxResult,
} from '../game/logic/life';
import { getBobberStatus, getReelStatus, getRodStatus } from '../game/logic/rodUpgrade';
import { migratePhase4State, migrateShellRodState } from '../game/state';
import { fmt } from '../game/utils';
import {
  CHEST_SIZE,
  equip,
  loadCatalog,
  openChest,
  slotOf,
  useChest,
  useServerFishing,
} from '../services/fishingApi';
import { pushAllDebounced } from '../services/online';
import { useGame } from '../store';
import { bus } from '../world/bus';
import { sfx } from '../world/sfx';
import { AvatarView } from './AvatarView';
import { BoxOpening, PearlShellArt, rodDefOf } from './FishingShopView';

type VaultWing = 'rod' | 'reel' | 'bobber' | 'bait';
type WingMode = 'gacha' | 'exchange';
type PoolSubTab = 'items' | 'rates';
type OriginFilter = 'all' | 'owned' | 'shell' | 'gacha';
type BobberOriginFilter = OriginFilter | 'forge';
type BoxTierKey = 'wood' | 'silver' | 'gold' | 'mythic';

interface VaultRoute {
  wing: VaultWing;
  mode: WingMode;
  origin?: OriginFilter;
}

interface PendingBoxConfirm {
  kind: GearBoxKind;
  boxId: string;
  boxName: string;
  count: number;
  unitCost: number;
  isGems: boolean;
}

interface BaitPullRecord {
  nonce: number;
  boxCount: number;
  totalBaits: number;
  items: { baitId: string; qty: number }[];
}

const RARITY_DESC_ORDER: readonly RodRarity[] = ['MYTHIC', 'UR', 'SSR', 'SR', 'R', 'N'];
const RARITY_ASC_ORDER: readonly RodRarity[] = ['N', 'R', 'SR', 'SSR', 'UR', 'MYTHIC'];

const RARITY_FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'N', label: 'N' },
  { id: 'R', label: 'R' },
  { id: 'SR', label: 'SR' },
  { id: 'SSR', label: 'SSR' },
  { id: 'UR', label: 'UR' },
  { id: 'MYTHIC', label: 'MYTHIC' },
] as const;

const WING_META: Record<
  VaultWing,
  {
    id: VaultWing;
    icon: string;
    title: string;
    shortTitle: string;
    gearNoun: string;
    accent: string;
    accentSoft: string;
    onlyDropsBadge: string;
    warning: string;
    subtitle: string;
  }
> = {
  rod: {
    id: 'rod',
    icon: '🎣',
    title: 'Quầy Hộp Cần Câu',
    shortTitle: 'Hộp Cần Câu',
    gearNoun: 'Cần Câu',
    accent: '#f59e0b',
    accentSoft: '#fde68a',
    onlyDropsBadge: 'CHỈ RƠI 🎣 CẦN CÂU',
    warning: 'Hộp tại quầy này CHỈ rơi 🎣 CẦN CÂU (49 mẫu), 🐚 Sò Biển và 🧰 Vật phẩm hồi bền — KHÔNG rơi Máy Câu hay Phao Câu.',
    subtitle: '49 mẫu cần · Thuần ngẫu nhiên',
  },
  reel: {
    id: 'reel',
    icon: '⚙️',
    title: 'Quầy Hộp Máy Câu',
    shortTitle: 'Hộp Máy Câu',
    gearNoun: 'Máy Câu',
    accent: '#38bdf8',
    accentSoft: '#bae6fd',
    onlyDropsBadge: 'CHỈ RƠI ⚙️ MÁY CÂU',
    warning: 'Hộp tại quầy này CHỈ rơi ⚙️ MÁY CÂU (29 mẫu), 🐚 Sò Biển và 🧰 Vật phẩm hồi bền — KHÔNG rơi Cần hay Phao Câu.',
    subtitle: '29 mẫu máy · Thuần ngẫu nhiên',
  },
  bobber: {
    id: 'bobber',
    icon: '🎈',
    title: 'Quầy Hộp Phao Câu',
    shortTitle: 'Hộp Phao Câu',
    gearNoun: 'Phao Câu',
    accent: '#f472b6',
    accentSoft: '#fbcfe8',
    onlyDropsBadge: 'CHỈ RƠI 🎈 PHAO CÂU',
    warning: 'Hộp tại quầy này CHỈ rơi 🎈 PHAO CÂU (28 mẫu hộp quà), 🐚 Sò Biển và 🧰 Vật phẩm hồi bền — KHÔNG rơi Cần, Máy hay Phao Lò Rèn.',
    subtitle: '28 mẫu phao · Thuần ngẫu nhiên',
  },
  bait: {
    id: 'bait',
    icon: '🪱',
    title: 'Tráp Mồi Bách Bảo',
    shortTitle: 'Tráp Mồi Quà',
    gearNoun: 'Mồi Câu',
    accent: '#34d399',
    accentSoft: '#a7f3d0',
    onlyDropsBadge: 'CHỈ RƠI 🪱 10 LOẠI MỒI',
    warning: 'Tráp này CHỈ mở ra 5–11 viên 🪱 MỒI CÂU ngẫu nhiên (từ Giun Đất N tới Mồi Long Châu MYTHIC).',
    subtitle: `5–11 viên/tráp · 🪙 ${fmt(BAIT_BOX.price)} vàng`,
  },
};

const TIER_META: Record<
  BoxTierKey,
  {
    badge: string;
    shortLabel: string;
    accent: string;
    glow: string;
    cardBg: string;
  }
> = {
  wood: {
    badge: '📦 Sơ Cấp',
    shortLabel: 'Hộp Mộc',
    accent: '#d97706',
    glow: 'rgba(217, 119, 6, 0.34)',
    cardBg: 'linear-gradient(150deg, rgba(66, 36, 14, 0.72), rgba(15, 23, 42, 0.92))',
  },
  silver: {
    badge: '🥈 Tinh Chế',
    shortLabel: 'Hộp Bạc',
    accent: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.36)',
    cardBg: 'linear-gradient(150deg, rgba(14, 48, 78, 0.72), rgba(15, 23, 42, 0.92))',
  },
  gold: {
    badge: '💎 Hoàng Kim VIP',
    shortLabel: 'Hộp VIP',
    accent: '#c084fc',
    glow: 'rgba(192, 132, 252, 0.42)',
    cardBg: 'linear-gradient(150deg, rgba(62, 22, 92, 0.78), rgba(17, 24, 39, 0.94))',
  },
  mythic: {
    badge: '👑 Thần Thoại',
    shortLabel: 'Thần Thoại',
    accent: '#fb7185',
    glow: 'rgba(244, 63, 94, 0.48)',
    cardBg: 'linear-gradient(150deg, rgba(84, 16, 46, 0.84), rgba(15, 18, 42, 0.96))',
  },
};

function normalizeSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function resolveVaultRoute(raw?: string | null): VaultRoute | null {
  if (!raw) return null;
  switch (raw) {
    case 'box':
    case 'boxes':
    case 'rod_boxes':
      return { wing: 'rod', mode: 'gacha' };
    case 'reel_boxes':
      return { wing: 'reel', mode: 'gacha' };
    case 'bobber_boxes':
      return { wing: 'bobber', mode: 'gacha' };
    case 'bait_boxes':
      return { wing: 'bait', mode: 'gacha' };
    case 'rods':
    case 'all_rods':
      return { wing: 'rod', mode: 'exchange', origin: 'all' };
    case 'shell_shop':
    case 'shell_exchange':
    case 'shells':
      return { wing: 'rod', mode: 'exchange', origin: 'shell' };
    case 'reels':
    case 'tackle':
      return { wing: 'reel', mode: 'exchange', origin: 'all' };
    case 'bobbers':
      return { wing: 'bobber', mode: 'exchange', origin: 'all' };
    default:
      return null;
  }
}

function getBoxesForKind(kind: GearBoxKind): GearBoxDef[] {
  if (kind === 'reel') return REEL_BOXES;
  if (kind === 'bobber') return BOBBER_BOXES;
  return ROD_BOXES.map((b) => ({
    id: b.id,
    kind: 'rod' as const,
    name: b.name,
    emoji: b.emoji,
    price: b.price,
    gems: b.gems,
    odds: b.odds,
    desc: b.desc,
  }));
}

function getBoxRarityBounds(odds: Partial<Record<RodRarity, number>>): {
  raritiesDesc: RodRarity[];
  minRarity: RodRarity;
  maxRarity: RodRarity;
  hasMythic: boolean;
  excludedLow: RodRarity[];
} {
  const presentAsc = RARITY_ASC_ORDER.filter((r) => (odds[r] ?? 0) > 0);
  const raritiesDesc = [...presentAsc].reverse();
  const minRarity = presentAsc[0] ?? 'N';
  const maxRarity = presentAsc[presentAsc.length - 1] ?? 'MYTHIC';
  const minIdx = RARITY_ASC_ORDER.indexOf(minRarity);
  const excludedLow = RARITY_ASC_ORDER.slice(0, Math.max(0, minIdx));
  return {
    raritiesDesc,
    minRarity,
    maxRarity,
    hasMythic: (odds.MYTHIC ?? 0) > 0,
    excludedLow,
  };
}

function pickRecommendedBoxId(kind: GearBoxKind, targetRarity: RodRarity): string {
  const boxes = getBoxesForKind(kind);
  const byTier = (tier: BoxTierKey) => boxes.find((b) => getGachaBoxTier(b.id) === tier);
  if (targetRarity === 'MYTHIC' || targetRarity === 'UR') {
    return (byTier('mythic') ?? boxes[boxes.length - 1]).id;
  }
  if (targetRarity === 'SSR') {
    return (byTier('gold') ?? boxes[2] ?? boxes[0]).id;
  }
  if (targetRarity === 'SR') {
    return (byTier('silver') ?? boxes[1] ?? boxes[0]).id;
  }
  return (byTier('wood') ?? boxes[0]).id;
}

/** Rương Kho Báu SVG vẽ sắc nét phân biệt rõ cả LOẠI (Cần / Máy / Phao / Mồi) lẫn CẤP BẬC (Mộc / Bạc / VIP / Thần Thoại) */
function GachaChestArtwork({
  wing,
  tier,
  size = 112,
  animated = false,
}: {
  wing: VaultWing;
  tier: BoxTierKey | 'bait';
  size?: number;
  animated?: boolean;
}) {
  const uid = useId();

  const palette =
    tier === 'bait'
      ? {
          aura: '#34d399',
          lidTop: '#10b981',
          lidBot: '#065f46',
          bodyTop: '#047857',
          bodyBot: '#022c22',
          trimLight: '#fde68a',
          trimDark: '#b45309',
          seam: '#6ee7b7',
          gem: '#a7f3d0',
          gemCore: '#ffffff',
          spark: '#fef08a',
        }
      : tier === 'mythic'
        ? {
            aura: '#f43f5e',
            lidTop: '#be123c',
            lidBot: '#4c0519',
            bodyTop: '#3b0764',
            bodyBot: '#0f0728',
            trimLight: '#fde047',
            trimDark: '#f43f5e',
            seam: '#fb7185',
            gem: '#f472b6',
            gemCore: '#fff1f2',
            spark: '#fde047',
          }
        : tier === 'gold'
          ? {
              aura: '#c084fc',
              lidTop: '#7e22ce',
              lidBot: '#3b0764',
              bodyTop: '#581c87',
              bodyBot: '#1e1b4b',
              trimLight: '#fef08a',
              trimDark: '#d97706',
              seam: '#e9d5ff',
              gem: '#38bdf8',
              gemCore: '#ffffff',
              spark: '#fef08a',
            }
          : tier === 'silver'
            ? {
                aura: '#38bdf8',
                lidTop: '#475569',
                lidBot: '#1e293b',
                bodyTop: '#334155',
                bodyBot: '#0f172a',
                trimLight: '#e0f2fe',
                trimDark: '#0284c7',
                seam: '#7dd3fc',
                gem: '#38bdf8',
                gemCore: '#f0f9ff',
                spark: '#bae6fd',
              }
            : {
                aura: '#f59e0b',
                lidTop: '#b45309',
                lidBot: '#78350f',
                bodyTop: '#92400e',
                bodyBot: '#451a03',
                trimLight: '#fcd34d',
                trimDark: '#92400e',
                seam: '#fbbf24',
                gem: '#fbbf24',
                gemCore: '#fffbeb',
                spark: '#fde68a',
              };

  const wingColor = WING_META[wing].accent;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      fill="none"
      aria-hidden="true"
      className={`gv-chest-svg ${animated ? 'is-float' : ''}`}
    >
      <defs>
        <radialGradient id={`${uid}_aura`} cx="50%" cy="54%" r="50%">
          <stop offset="0%" stopColor={palette.aura} stopOpacity="0.62" />
          <stop offset="55%" stopColor={wingColor} stopOpacity="0.18" />
          <stop offset="100%" stopColor="#020617" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${uid}_lid`} x1="20" y1="22" x2="100" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.lidTop} />
          <stop offset="100%" stopColor={palette.lidBot} />
        </linearGradient>
        <linearGradient id={`${uid}_body`} x1="22" y1="56" x2="98" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.bodyTop} />
          <stop offset="100%" stopColor={palette.bodyBot} />
        </linearGradient>
        <linearGradient id={`${uid}_trim`} x1="20" y1="20" x2="100" y2="104" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.trimLight} />
          <stop offset="55%" stopColor={palette.trimDark} />
          <stop offset="100%" stopColor={palette.trimLight} />
        </linearGradient>
        <radialGradient id={`${uid}_gem`} cx="38%" cy="34%" r="65%">
          <stop offset="0%" stopColor={palette.gemCore} />
          <stop offset="50%" stopColor={palette.gem} />
          <stop offset="100%" stopColor={wingColor} />
        </radialGradient>
      </defs>

      {/* Halo nền */}
      <circle cx="60" cy="64" r="54" fill={`url(#${uid}_aura)`} />

      {/* Vành quỹ đạo riêng cho Rương Thần Thoại */}
      {tier === 'mythic' && (
        <ellipse
          cx="60"
          cy="64"
          rx="52"
          ry="18"
          transform="rotate(-14 60 64)"
          stroke={palette.trimLight}
          strokeOpacity="0.55"
          strokeWidth="1.8"
          strokeDasharray="6 5"
        />
      )}

      {/* Bóng đổ đáy */}
      <ellipse cx="60" cy="102" rx="38" ry="7" fill="rgba(2, 6, 23, 0.65)" />

      {/* Vương miện / chóp trang trí theo bậc */}
      {tier === 'mythic' && (
        <path
          d="M44 28L50 13L60 22L70 13L76 28Z"
          fill={`url(#${uid}_trim)`}
          stroke="#fff7ed"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}
      {tier === 'gold' && (
        <path
          d="M48 29L54 18L60 25L66 18L72 29Z"
          fill={`url(#${uid}_trim)`}
          stroke="#fef9c3"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      )}
      {tier === 'bait' && (
        <path
          d="M49 30C52 19 68 19 71 30Z"
          fill={`url(#${uid}_trim)`}
          stroke="#d1fae5"
          strokeWidth="1.1"
        />
      )}

      {/* Nắp rương cong vòm */}
      <path
        d="M22 52C22 33 34 26 60 26C86 26 98 33 98 52V58H22V52Z"
        fill={`url(#${uid}_lid)`}
        stroke={`url(#${uid}_trim)`}
        strokeWidth="3.2"
      />
      {/* Ánh sáng bóng phía trên nắp */}
      <path
        d="M32 37C41 32 79 32 88 37"
        stroke="rgba(255,255,255,0.34)"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Thân rương */}
      <rect
        x="22"
        y="58"
        width="76"
        height="40"
        rx="8"
        fill={`url(#${uid}_body)`}
        stroke={`url(#${uid}_trim)`}
        strokeWidth="3.2"
      />

      {/* Đường nẹp dọc 2 bên */}
      <rect x="33" y="28" width="7.5" height="69" rx="2.5" fill={`url(#${uid}_trim)`} opacity="0.92" />
      <rect x="79.5" y="28" width="7.5" height="69" rx="2.5" fill={`url(#${uid}_trim)`} opacity="0.92" />

      {/* Đinh tán trang trí */}
      {[36.7, 83.2].map((cx) =>
        [40, 70, 88].map((cy) => (
          <circle key={`${cx}_${cy}`} cx={cx} cy={cy} r="1.7" fill="#fffbeb" opacity="0.82" />
        )),
      )}

      {/* Khe phát sáng giữa nắp & thân */}
      <rect x="24" y="55.5" width="72" height="5" rx="2.5" fill={palette.seam} opacity="0.88" />
      <rect x="30" y="57" width="60" height="2" rx="1" fill="#ffffff" opacity="0.72" />

      {/* Huy hiệu phân loại ở tâm khóa (Cần / Máy / Phao / Mồi) */}
      <circle
        cx="60"
        cy="61"
        r="15.5"
        fill="#090f1f"
        stroke={`url(#${uid}_trim)`}
        strokeWidth="3"
      />
      <circle cx="60" cy="61" r="11.5" fill={`url(#${uid}_gem)`} opacity="0.95" />

      {wing === 'rod' && (
        /* Lưỡi câu & tia ánh sáng đại diện Hộp Cần Câu */
        <g stroke="#0f172a" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M62 52V63C62 66.5 59.5 68.5 56.5 68.5C53.8 68.5 52 66.5 52 64.2L55 61.5" />
          <circle cx="62" cy="52" r="1.8" fill="#fef08a" stroke="none" />
        </g>
      )}
      {wing === 'reel' && (
        /* Bánh răng cơ khí đại diện Hộp Máy Câu */
        <g>
          <circle cx="60" cy="61" r="5.2" fill="none" stroke="#0f172a" strokeWidth="2.6" />
          <circle cx="60" cy="61" r="2.1" fill="#0f172a" />
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <rect
              key={deg}
              x="58.7"
              y="52.4"
              width="2.6"
              height="3.2"
              rx="1"
              fill="#0f172a"
              transform={`rotate(${deg} 60 61)`}
            />
          ))}
        </g>
      )}
      {wing === 'bobber' && (
        /* Phao hai màu đặc trưng đại diện Hộp Phao Câu */
        <g>
          <line x1="60" y1="51.5" x2="60" y2="70.5" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
          <path d="M53.5 61A6.5 6.5 0 0 1 66.5 61Z" fill="#ef4444" stroke="#0f172a" strokeWidth="1.6" />
          <path d="M53.5 61A6.5 6.5 0 0 0 66.5 61Z" fill="#ffffff" stroke="#0f172a" strokeWidth="1.6" />
        </g>
      )}
      {wing === 'bait' && (
        /* Bảo châu mồi câu đại diện Tráp Mồi */
        <g>
          <path
            d="M60 52.5C64.5 57 66.5 60.5 66.5 63.5C66.5 67 63.6 69.5 60 69.5C56.4 69.5 53.5 67 53.5 63.5C53.5 60.5 55.5 57 60 52.5Z"
            fill="#065f46"
            stroke="#ecfdf5"
            strokeWidth="1.5"
          />
          <circle cx="58.2" cy="62" r="2.1" fill="#fef08a" />
        </g>
      )}

      {/* Sao lấp lánh cho hộp Bạc trở lên */}
      {tier !== 'wood' && (
        <>
          <path d="M18 32L20 26L22 32L28 34L22 36L20 42L18 36L12 34Z" fill={palette.spark} opacity="0.92" />
          <path d="M98 28L99.6 23.5L101.2 28L105.7 29.6L101.2 31.2L99.6 35.7L98 31.2L93.5 29.6Z" fill={palette.spark} opacity="0.88" />
        </>
      )}
      {(tier === 'gold' || tier === 'mythic') && (
        <path d="M103 74L104.4 70L105.8 74L109.8 75.4L105.8 76.8L104.4 80.8L103 76.8L99 75.4Z" fill={palette.gemCore} opacity="0.85" />
      )}
    </svg>
  );
}

export function GachaVaultView({
  initialTab,
  onClose: _onClose,
}: {
  initialTab?: string;
  onClose?: () => void;
} = {}) {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const apply = useGame((s) => s.apply);

  const initialRoute = resolveVaultRoute(initialTab);
  const [wing, setWing] = useState<VaultWing>(() => initialRoute?.wing ?? 'rod');
  const [wingMode, setWingMode] = useState<WingMode>(() => initialRoute?.mode ?? 'gacha');
  const [poolSubTab, setPoolSubTab] = useState<PoolSubTab>('items');
  const [selectedBoxByKind, setSelectedBoxByKind] = useState<Record<GearBoxKind, string>>({
    rod: 'box_silver',
    reel: 'rbox_silver',
    bobber: 'bbox_silver',
  });
  const [highlightRarity, setHighlightRarity] = useState<RodRarity | null>(null);

  const [rodOrigin, setRodOrigin] = useState<OriginFilter>(() =>
    initialRoute?.wing === 'rod' && initialRoute.origin ? initialRoute.origin : 'all',
  );
  const [reelOrigin, setReelOrigin] = useState<OriginFilter>('all');
  const [bobberOrigin, setBobberOrigin] = useState<BobberOriginFilter>('all');
  const [rarityFilter, setRarityFilter] = useState<string>('all');
  const [searchText, setSearchText] = useState<string>('');
  const [hoverReel, setHoverReel] = useState<string | null>(null);

  const [opening, setOpening] = useState<{ kind: GearBoxKind; box: string; results: BoxResult[]; nonce: number } | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingBoxConfirm | null>(null);
  const [skipGoldConfirm, setSkipGoldConfirm] = useState<boolean>(false);
  const [lastBaitPull, setLastBaitPull] = useState<BaitPullRecord | null>(null);

  const applyRoute = (raw?: string | null) => {
    const r = resolveVaultRoute(raw);
    if (!r) return;
    setWing(r.wing);
    setWingMode(r.wing === 'bait' ? 'gacha' : r.mode);
    setRarityFilter('all');
    setSearchText('');
    if (r.origin) {
      if (r.wing === 'rod') setRodOrigin(r.origin);
      else if (r.wing === 'reel') setReelOrigin(r.origin);
      else if (r.wing === 'bobber') setBobberOrigin(r.origin);
    }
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

  useEffect(() => {
    const hasRodExp = Boolean(g.itemExpiry && Object.keys(g.itemExpiry).some((k) => k.startsWith('rod_')));
    if (
      hasRodExp ||
      typeof g.shells !== 'number' ||
      !g.rodEnchantCount ||
      typeof g.enchantRelics !== 'number' ||
      typeof g.crabTrapTier !== 'number'
    ) {
      apply((st) => {
        migrateShellRodState(st);
        migratePhase4State(st);
      });
    }
  }, [
    g.itemExpiry,
    g.shells,
    g.rodEnchantCount,
    g.enchantRelics,
    g.crabTrapTier,
    apply,
  ]);

  useEffect(() => {
    if (!online) return;
    void loadCatalog();
  }, [online]);

  const ownedRods = useMemo(() => new Set(g.fishingGear.rods), [g.fishingGear.rods]);
  const ownedReels = useMemo(() => new Set(g.fishingGear.reels ?? ['reel_wood']), [g.fishingGear.reels]);
  const ownedBobbers = useMemo(
    () => new Set(g.fishingGear.bobbers ?? ['bobber_classic', 'bobber_gourd']),
    [g.fishingGear.bobbers],
  );

  const tackle = activeTackle(g);
  const shells = g.shells ?? 0;

  const rodList = useMemo(() => {
    if (!online || !cat?.rods.length) return RODS;
    const serverMap = new Map(cat.rods.map((r) => [r.id, r]));
    return RODS.map((r) => rodDefOf(r.id, serverMap.get(r.id)));
  }, [online, cat?.rods]);

  const gachaDroppableRods = useMemo(() => rodList.filter((r) => r.id !== 'rod_bamboo'), [rodList]);
  const gachaDroppableReels = useMemo(() => REELS.filter((r) => !r.starter), []);
  const gachaDroppableBobbers = useMemo(() => BOBBERS.filter((b) => !b.starter && !b.craftOnly), []);

  const ownedRodExCount = useMemo(
    () => SHELL_EXCHANGE_RODS.filter((e) => ownedRods.has(e.rodId)).length,
    [ownedRods],
  );
  const ownedReelExCount = useMemo(
    () => SHELL_EXCHANGE_REELS.filter((e) => ownedReels.has(e.id)).length,
    [ownedReels],
  );
  const ownedBobberExCount = useMemo(
    () => SHELL_EXCHANGE_BOBBERS.filter((e) => ownedBobbers.has(e.id)).length,
    [ownedBobbers],
  );

  const affordableRodEx = useMemo(
    () => SHELL_EXCHANGE_RODS.filter((e) => !ownedRods.has(e.rodId) && shells >= e.costShells).length,
    [ownedRods, shells],
  );
  const affordableReelEx = useMemo(
    () => SHELL_EXCHANGE_REELS.filter((e) => !ownedReels.has(e.id) && shells >= e.costShells).length,
    [ownedReels, shells],
  );
  const affordableBobberEx = useMemo(
    () => SHELL_EXCHANGE_BOBBERS.filter((e) => !ownedBobbers.has(e.id) && shells >= e.costShells).length,
    [ownedBobbers, shells],
  );
  const totalAffordableEx = affordableRodEx + affordableReelEx + affordableBobberEx;

  const forgeBobberCount = useMemo(() => BOBBERS.filter((b) => b.craftOnly).length, []);
  const gachaExclRodCount = useMemo(() => rodList.filter((r) => isGachaExclusiveRod(r.id)).length, [rodList]);
  const gachaExclReelCount = useMemo(() => REELS.filter((r) => isGachaExclusiveReel(r.id)).length, []);
  const gachaExclBobberCount = useMemo(() => BOBBERS.filter((b) => isGachaExclusiveBobber(b.id)).length, []);

  // Handlers
  const switchWing = (nextWing: VaultWing, nextMode?: WingMode) => {
    sfx.click();
    setWing(nextWing);
    setHighlightRarity(null);
    setRarityFilter('all');
    setSearchText('');
    if (nextWing === 'bait') {
      setWingMode('gacha');
    } else if (nextMode) {
      setWingMode(nextMode);
    }
  };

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

  const handleOpenBaitBox = (cnt: number) => {
    const pulled = apply((st) => {
      const before: Record<string, number> = {};
      for (const bt of BAITS) before[bt.id] = itemCount(st, bt.id);
      const msg = buyBaitBoxMany(st, cnt);
      const items: { baitId: string; qty: number }[] = [];
      let totalBaits = 0;
      for (const bt of BAITS) {
        const diff = itemCount(st, bt.id) - (before[bt.id] ?? 0);
        if (diff > 0) {
          items.push({ baitId: bt.id, qty: diff });
          totalBaits += diff;
        }
      }
      // Sắp xếp phẩm cao lên đầu để nổi bật
      items.sort((a, b) => {
        const ra = BAITS.find((x) => x.id === a.baitId)?.rarity ?? 'N';
        const rb = BAITS.find((x) => x.id === b.baitId)?.rarity ?? 'N';
        return RARITY_DESC_ORDER.indexOf(ra) - RARITY_DESC_ORDER.indexOf(rb);
      });
      return { msg, items, totalBaits };
    });
    if (!pulled) return;
    const hasHigh = pulled.items.some((x) => {
      const r = BAITS.find((b) => b.id === x.baitId)?.rarity;
      return r === 'MYTHIC' || r === 'UR' || r === 'SSR';
    });
    if (hasHigh) sfx.levelUp();
    else sfx.buy();
    useGame.getState().toast(pulled.msg, 'ok');
    useGame.getState().saveNow();
    pushAllDebounced(300);
    setLastBaitPull({
      nonce: Date.now(),
      boxCount: cnt,
      totalBaits: pulled.totalBaits,
      items: pulled.items,
    });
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

  const jumpToTargetBox = (kind: GearBoxKind, targetRarity?: RodRarity) => {
    sfx.click();
    setWing(kind);
    setWingMode('gacha');
    setPoolSubTab('items');
    if (targetRarity) {
      const recBoxId = pickRecommendedBoxId(kind, targetRarity);
      setSelectedBoxByKind((prev) => ({ ...prev, [kind]: recBoxId }));
      setHighlightRarity(targetRarity);
    } else {
      setHighlightRarity(null);
    }
  };

  // Filtered Exchange/Collection Lists
  const filteredRods = useMemo(() => {
    const q = normalizeSearch(searchText.trim());
    const list = rodList.filter((r) => {
      if (rodOrigin === 'owned' && !ownedRods.has(r.id)) return false;
      if (rodOrigin === 'shell' && !isShellExchangeableRod(r.id)) return false;
      if (rodOrigin === 'gacha' && !isGachaExclusiveRod(r.id)) return false;
      if (rarityFilter !== 'all' && r.rarity !== rarityFilter) return false;
      if (q) {
        const hay = normalizeSearch(`${r.name} ${r.rarity} ${RARITY_NAME[r.rarity]}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (rodOrigin === 'shell') {
      return [...list].sort((a, b) => (SHELL_EXCHANGE_BY_ID[a.id]?.costShells ?? 0) - (SHELL_EXCHANGE_BY_ID[b.id]?.costShells ?? 0));
    }
    return list;
  }, [rodList, rodOrigin, ownedRods, rarityFilter, searchText]);

  const filteredReels = useMemo(() => {
    const q = normalizeSearch(searchText.trim());
    const list = REELS.filter((r) => {
      if (reelOrigin === 'owned' && !ownedReels.has(r.id)) return false;
      if (reelOrigin === 'shell' && !isShellExchangeableReel(r.id)) return false;
      if (reelOrigin === 'gacha' && !isGachaExclusiveReel(r.id)) return false;
      if (rarityFilter !== 'all' && r.rarity !== rarityFilter) return false;
      if (q) {
        const hay = normalizeSearch(`${r.name} ${r.rarity} ${RARITY_NAME[r.rarity]}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (reelOrigin === 'shell') {
      return [...list].sort(
        (a, b) => (SHELL_EXCHANGE_REEL_BY_ID[a.id]?.costShells ?? 0) - (SHELL_EXCHANGE_REEL_BY_ID[b.id]?.costShells ?? 0),
      );
    }
    return list;
  }, [reelOrigin, ownedReels, rarityFilter, searchText]);

  const filteredBobbers = useMemo(() => {
    const q = normalizeSearch(searchText.trim());
    const list = BOBBERS.filter((b) => {
      if (bobberOrigin === 'owned' && !ownedBobbers.has(b.id)) return false;
      if (bobberOrigin === 'shell' && !isShellExchangeableBobber(b.id)) return false;
      if (bobberOrigin === 'gacha' && !isGachaExclusiveBobber(b.id)) return false;
      if (bobberOrigin === 'forge' && !b.craftOnly) return false;
      if (rarityFilter !== 'all' && b.rarity !== rarityFilter) return false;
      if (q) {
        const hay = normalizeSearch(`${b.name} ${b.rarity} ${RARITY_NAME[b.rarity]}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (bobberOrigin === 'shell') {
      return [...list].sort(
        (a, b) =>
          (SHELL_EXCHANGE_BOBBER_BY_ID[a.id]?.costShells ?? 0) - (SHELL_EXCHANGE_BOBBER_BY_ID[b.id]?.costShells ?? 0),
      );
    }
    return list;
  }, [bobberOrigin, ownedBobbers, rarityFilter, searchText]);

  const activeWingMeta = WING_META[wing];
  const activeGearKind: GearBoxKind | null = wing === 'bait' ? null : wing;

  // Data cho Gear Gacha Stage đang chọn
  const activeStageData = useMemo(() => {
    if (!activeGearKind) return null;
    const boxes = getBoxesForKind(activeGearKind);
    const selectedId = selectedBoxByKind[activeGearKind];
    const selectedBox = boxes.find((b) => b.id === selectedId) ?? boxes[1] ?? boxes[0];
    const tier = getGachaBoxTier(selectedBox.id);
    const tierMeta = TIER_META[tier];
    const cfg = getGearShellBoxConfig(selectedBox.id);
    const bounds = getBoxRarityBounds(selectedBox.odds);
    const repairCfg = GACHA_REPAIR_DROP_BY_TIER[tier];
    const repairWeightSum = repairCfg.weights.reduce((s, w) => s + w.weight, 0) || 100;

    const shellEntries = (Object.entries(cfg.shellWeights) as [string, number][]).map(
      ([k, w]) => [Number(k) as ShellDropAmount, w] as const,
    );
    const shellWeightSum = shellEntries.reduce((s, [, w]) => s + w, 0) || 100;

    const allDroppable: (RodDef | ReelDef | BobberDef)[] =
      activeGearKind === 'rod'
        ? gachaDroppableRods
        : activeGearKind === 'reel'
          ? gachaDroppableReels
          : gachaDroppableBobbers;

    const groups = bounds.raritiesDesc
      .map((rar) => {
        const items = allDroppable.filter((it) => it.rarity === rar);
        const ownedCount = items.filter((it) =>
          activeGearKind === 'rod'
            ? ownedRods.has(it.id)
            : activeGearKind === 'reel'
              ? ownedReels.has(it.id)
              : ownedBobbers.has(it.id),
        ).length;
        const itemWeights = getVipTierWeights(items.length);
        const directPermChance = cfg.permChanceByRarity[rar] ?? 0;
        return {
          rarity: rar,
          items,
          itemRates: itemWeights.map((w) => directPermChance * w),
          ownedCount,
          directPermChance,
        };
      })
      .filter((grp) => grp.items.length > 0);

    // Lấy 4 vật phẩm tiêu biểu cao cấp nhất thực sự rơi từ chính hộp đang chọn
    const featuredItems: { item: RodDef | ReelDef | BobberDef; rarity: RodRarity }[] = [];
    for (const grp of groups) {
      for (const it of grp.items) {
        featuredItems.push({ item: it, rarity: grp.rarity });
        if (featuredItems.length >= 4) break;
      }
      if (featuredItems.length >= 4) break;
    }

    const totalPoolCount = groups.reduce((s, grp) => s + grp.items.length, 0);
    const ownedPoolCount = groups.reduce((s, grp) => s + grp.ownedCount, 0);
    const directTotalChance = totalDirectGearChance(cfg);
    const shellFallbackChance = Math.max(0, 1 - directTotalChance);

    return {
      kind: activeGearKind,
      boxes,
      selectedBox,
      tier,
      tierMeta,
      cfg,
      bounds,
      repairCfg,
      repairWeightSum,
      shellEntries,
      shellWeightSum,
      groups,
      featuredItems,
      totalPoolCount,
      ownedPoolCount,
      directTotalChance,
      shellFallbackChance,
    };
  }, [
    activeGearKind,
    selectedBoxByKind,
    gachaDroppableRods,
    gachaDroppableReels,
    gachaDroppableBobbers,
    ownedRods,
    ownedReels,
    ownedBobbers,
  ]);

  const activeAffordableForWing =
    wing === 'rod' ? affordableRodEx : wing === 'reel' ? affordableReelEx : wing === 'bobber' ? affordableBobberEx : 0;

  const totalGearOwned = ownedRods.size + ownedReels.size + ownedBobbers.size;
  const totalGearCatalog = rodList.length + REELS.length + BOBBERS.length;
  const collectionPct = totalGearCatalog > 0 ? Math.round((totalGearOwned / totalGearCatalog) * 100) : 0;
  const totalRepairStones = useMemo(
    () => REPAIR_ITEM_IDS.reduce((sum, id) => sum + itemCount(g, id), 0),
    [g],
  );

  return (
    <div className="gv-root" style={{ ['--wing-c' as string]: activeWingMeta.accent }}>
      <style>{GACHA_VAULT_CSS}</style>

      {/* ==================== 1. THANH ĐẦU GỌN NHẸ (BÁC BẢY + TIẾN ĐỘ BỘ SƯU TẬP + LỐI TẮT XƯỞNG + VÍ) ==================== */}
      <header className="gv-topbar">
        <div className="gv-top-left">
          <div className="gv-npc-avatar" title="Bác Bảy Kho Báu · Chủ Quầy Hộp Báu & Đổi Sò">
            <AvatarView look={NPC_LOOKS.npc_gachamaster} head scale={1.85} animate={false} />
          </div>
          <div className="gv-brand">
            <div className="gv-brand-title">
              <strong>🎁 Quầy Hộp Báu & Đổi Sò</strong>
              <span className="gv-brand-host">Bác Bảy</span>
            </div>
            <p className={`gv-brand-sub ${totalAffordableEx > 0 ? 'is-mint' : ''}`}>
              {totalAffordableEx > 0
                ? `🐚 Đủ Sò Biển đổi ngay ${totalAffordableEx} trang bị chưa sở hữu!`
                : 'Quay thuần ngẫu nhiên · Đồ càng VIP tỉ lệ càng hiếm · Đổi Sò Biển vĩnh viễn'}
            </p>
          </div>
          <div className="gv-top-metrics" aria-label="Tiến độ sưu tập và vật tư">
            <div
              className="gv-metric-pill"
              title={`Tổng tiến độ bộ sưu tập: Cần ${ownedRods.size}/${rodList.length} · Máy ${ownedReels.size}/${REELS.length} · Phao ${ownedBobbers.size}/${BOBBERS.length}`}
            >
              <div className="gv-metric-head">
                <span>📖 Sưu Tập</span>
                <b>
                  {totalGearOwned}/{totalGearCatalog} <em>({collectionPct}%)</em>
                </b>
              </div>
              <div className="gv-metric-track">
                <i style={{ width: `${Math.min(100, collectionPct)}%` }} />
              </div>
            </div>
            <button
              type="button"
              className="gv-metric-btn"
              onClick={() => {
                sfx.open();
                bus.emit('panel', 'rodshop');
              }}
              title="Mở Xưởng Luyện Cần để sửa độ bền & cường hóa trang bị"
            >
              <span>⚒️ Xưởng Luyện Cần</span>
              <b>🧰 {fmt(totalRepairStones)} Đá Sửa Bền</b>
            </button>
          </div>
        </div>

        <div className="gv-wallet">
          <span className="gv-cur gold" title="Vàng hiện có">
            🪙 {fmt(g.gold)}
          </span>
          <span className="gv-cur gem" title="Kim cương hiện có">
            💎 {fmt(g.gems)}
          </span>
          <button
            type="button"
            className={`gv-cur shell ${totalAffordableEx > 0 ? 'ready' : ''}`}
            title="Nhấn để mở Quầy Đổi Sò của danh mục hiện tại"
            onClick={() => {
              sfx.click();
              if (wing === 'bait') {
                setWing('rod');
                setWingMode('exchange');
                setRodOrigin('shell');
              } else {
                setWingMode('exchange');
                if (wing === 'rod') setRodOrigin('shell');
                else if (wing === 'reel') setReelOrigin('shell');
                else setBobberOrigin('shell');
              }
            }}
          >
            🐚 {fmt(shells)}
            {totalAffordableEx > 0 && <em className="gv-cur-dot">{totalAffordableEx}</em>}
          </button>
          {online && (
            <button type="button" className="gv-cur chest" onClick={openChest} title="Mở rương đồ">
              🧰 {used}/{CHEST_SIZE}
            </button>
          )}
        </div>
      </header>

      {/* ==================== 2. BỐ CỤC 2 CỘT: CỘT TRÁI 4 QUẦY PHÂN LOẠI + CỘT PHẢI SÂN KHẤU QUAY ==================== */}
      <div className="gv-shell">
        {/* Cột trái: 4 Quầy Phân Loại Rõ Ràng (Quay cái gì -> Ra cái đó) */}
        <aside className="gv-rail" aria-label="Phân loại 4 quầy kho báu">
          <div className="gv-rail-label">PHÂN LOẠI QUẦY QUAY</div>

          <div className="gv-rail-list" role="tablist" aria-label="Chọn loại kho báu muốn quay">
            {(
              [
                {
                  id: 'rod' as const,
                  owned: ownedRods.size,
                  total: rodList.length,
                  affordable: affordableRodEx,
                  preview: (
                    <RodVisual rodId="rod_genesis" rarity="MYTHIC" width={40} height={22} animated={false} />
                  ),
                },
                {
                  id: 'reel' as const,
                  owned: ownedReels.size,
                  total: REELS.length,
                  affordable: affordableReelEx,
                  preview: <ReelVisual reelId="reel_galaxy" size={26} />,
                },
                {
                  id: 'bobber' as const,
                  owned: ownedBobbers.size,
                  total: BOBBERS.length,
                  affordable: affordableBobberEx,
                  preview: <BobberVisual bobberId="bobber_galaxy" size={26} animated={false} />,
                },
                {
                  id: 'bait' as const,
                  owned: null,
                  total: BAITS.length,
                  affordable: 0,
                  preview: <BaitVisual baitId="bait_abyss" size={26} />,
                },
              ] as const
            ).map((entry) => {
              const meta = WING_META[entry.id];
              const isOn = wing === entry.id;
              const collectPct =
                entry.owned !== null && entry.total > 0 ? Math.min(100, Math.round((entry.owned / entry.total) * 100)) : 0;
              return (
                <button
                  key={entry.id}
                  type="button"
                  role="tab"
                  aria-selected={isOn}
                  className={`gv-wing-btn ${isOn ? 'on' : ''}`}
                  style={{ ['--wc' as string]: meta.accent }}
                  onClick={() => switchWing(entry.id)}
                >
                  <div className="gv-wing-art">{entry.preview}</div>
                  <div className="gv-wing-copy">
                    <div className="gv-wing-row">
                      <b>
                        {meta.icon} {meta.shortTitle}
                      </b>
                      {entry.affordable > 0 && <em className="gv-wing-badge mint">🐚{entry.affordable}</em>}
                    </div>
                    <span className="gv-wing-only">{meta.onlyDropsBadge}</span>
                    {entry.owned !== null ? (
                      <div className="gv-wing-meter">
                        <div className="gv-wing-track">
                          <i style={{ width: `${collectPct}%` }} />
                        </div>
                        <small>
                          Sưu tầm {entry.owned}/{entry.total}
                        </small>
                      </div>
                    ) : (
                      <small className="gv-wing-sub">5–11 viên/tráp · 🪙 {fmt(BAIT_BOX.price)}</small>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="gv-rail-tip">
            <b>🎲 Quay thuần ngẫu nhiên</b>
            <p>
              Mỗi quầy chỉ rơi đúng <b>1 loại vật phẩm</b> theo tỉ lệ công khai — vật phẩm càng VIP tỉ lệ rơi càng thấp, không tích điểm bảo hiểm. Không trúng trang bị sẽ nhận <b>🐚 Sò Biển</b> + cơ hội rớt kèm <b>🧰 Đá Sửa Bền</b>.
            </p>
          </div>
        </aside>

        {/* Cột phải: Sân Khấu Chính Của Quầy Đang Chọn */}
        <main className="gv-stage">
          {/* Thanh tiêu đề Quầy + Chuyển đổi Quay Hộp <-> Đổi Sò & Kho (chỉ cho 3 quầy Trang Bị) */}
          <div className="gv-stage-head">
            <div className="gv-stage-title">
              <span className="gv-only-pill">{activeWingMeta.onlyDropsBadge}</span>
              <h2>
                {activeWingMeta.icon} {activeWingMeta.title}
              </h2>
            </div>

            {wing !== 'bait' ? (
              <div className="gv-mode-switch" role="tablist" aria-label="Chế độ Quầy Quay hoặc Đổi Sò">
                <button
                  type="button"
                  role="tab"
                  aria-selected={wingMode === 'gacha'}
                  className={`gv-mode-btn ${wingMode === 'gacha' ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setWingMode('gacha');
                  }}
                >
                  🎁 Quay {activeWingMeta.shortTitle}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={wingMode === 'exchange'}
                  className={`gv-mode-btn is-shell ${wingMode === 'exchange' ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setWingMode('exchange');
                  }}
                >
                  🐚 Đổi Sò & Kho {activeWingMeta.gearNoun}
                  {activeAffordableForWing > 0 && <em className="gv-mode-badge">{activeAffordableForWing}</em>}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="gv-link-btn"
                onClick={() => {
                  sfx.open();
                  bus.emit('panel', 'fishing');
                }}
              >
                🪱 Mua thẳng từng loại tại Tiệm Mồi Ông Năm →
              </button>
            )}
          </div>

          {/* ========================================================================
              A. QUẦY QUAY TRANG BỊ (CẦN / MÁY / PHAO) — CHẾ ĐỘ MỞ HỘP
             ======================================================================== */}
          {wing !== 'bait' && wingMode === 'gacha' && activeStageData && (() => {
            const {
              kind,
              boxes,
              selectedBox,
              tier,
              tierMeta,
              cfg,
              bounds,
              repairCfg,
              repairWeightSum,
              shellEntries,
              shellWeightSum,
              groups,
              featuredItems,
              totalPoolCount,
              ownedPoolCount,
              directTotalChance,
              shellFallbackChance,
            } = activeStageData;

            const isGems = Boolean(selectedBox.gems && selectedBox.gems > 0);
            const unitCost = isGems ? selectedBox.gems! : selectedBox.price;
            const curSym = isGems ? '💎' : '🪙';
            const balance = isGems ? g.gems : g.gold;
            const can1 = balance >= unitCost;
            const can10 = balance >= unitCost * 10;

            const topGroup = groups[0];
            const shellMaxEntry = shellEntries[shellEntries.length - 1];
            const shellMaxPct = shellMaxEntry ? Math.round((shellMaxEntry[1] / shellWeightSum) * 100) : 0;

            return (
              <div className="gv-gacha-flow">
                {/* 1. 4 BẬC RƯƠNG CỦA QUẦY NÀY (Mộc / Bạc / VIP / Thần Thoại) */}
                <div className="gv-tier-row" role="tablist" aria-label={`Chọn bậc ${activeWingMeta.shortTitle}`}>
                  {boxes.map((b) => {
                    const bTier = getGachaBoxTier(b.id);
                    const bMeta = TIER_META[bTier];
                    const bCfg = getGearShellBoxConfig(b.id);
                    const bBounds = getBoxRarityBounds(b.odds);
                    const bGems = Boolean(b.gems && b.gems > 0);
                    const bUnit = bGems ? b.gems! : b.price;
                    const isSelected = selectedBox.id === b.id;

                    return (
                      <button
                        key={b.id}
                        type="button"
                        role="tab"
                        aria-selected={isSelected}
                        className={`gv-tier-card ${isSelected ? 'on' : ''} tier-${bTier}`}
                        style={{ ['--tc' as string]: bMeta.accent, ['--tg' as string]: bMeta.glow }}
                        onClick={() => {
                          sfx.click();
                          setSelectedBoxByKind((prev) => ({ ...prev, [kind]: b.id }));
                          setHighlightRarity(null);
                        }}
                      >
                        <div className="gv-tier-top">
                          <span className="gv-tier-badge">{bMeta.badge}</span>
                          <span className="gv-tier-res">🎯 {formatPermRatePct(totalDirectGearChance(bCfg))}</span>
                        </div>
                        <div className="gv-tier-mid">
                          <GachaChestArtwork wing={kind} tier={bTier} size={46} />
                          <div className="gv-tier-info">
                            <b>{bMeta.shortLabel}</b>
                            <span
                              className="gv-tier-range"
                              style={{ color: bBounds.hasMythic ? RARITY_COLOR.MYTHIC : RARITY_COLOR.UR }}
                            >
                              {bBounds.minRarity} → {bBounds.maxRarity}
                            </span>
                            <em className={`gv-tier-price ${bGems ? 'gem' : 'gold'}`}>
                              {bGems ? '💎' : '🪙'} {fmt(bUnit)}
                            </em>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* 2. SÂN KHẤU HERO BANNER CỦA ĐÚNG RƯƠNG ĐANG CHỌN */}
                <section
                  className={`gv-hero tier-${tier}`}
                  style={{
                    ['--tc' as string]: tierMeta.accent,
                    ['--tg' as string]: tierMeta.glow,
                    background: `radial-gradient(circle at 20% 34%, ${tierMeta.glow}, transparent 54%), radial-gradient(circle at 86% 18%, color-mix(in srgb, ${activeWingMeta.accent} 24%, transparent), transparent 48%), ${tierMeta.cardBg}`,
                  }}
                >
                  {/* Bên trái: Rương 3D SVG + Sàn Trưng Bày Cực Phẩm Thật Rơi Trong Hộp Này */}
                  <div className="gv-hero-visual">
                    <div className="gv-hero-ribbon">
                      <span>{tierMeta.badge}</span>
                      <i>•</i>
                      <b>
                        {bounds.minRarity} → {bounds.maxRarity}
                      </b>
                      {!bounds.hasMythic && <em className="gv-no-mythic">Chưa có MYTHIC</em>}
                      {bounds.excludedLow.length > 0 && (
                        <em className="gv-floor-tag">Bỏ {bounds.excludedLow.join('/')}</em>
                      )}
                    </div>

                    <div className="gv-chest-pedestal">
                      <div className="gv-pedestal-ring" />
                      <GachaChestArtwork wing={kind} tier={tier} size={130} animated />
                    </div>

                    {/* Hiển thị đúng 4 vật phẩm cao cấp nhất thực tế có trong rương này */}
                    <div className="gv-spotlight-box">
                      <span className="gv-spotlight-k">
                        ✨ Cực phẩm đỉnh nhất có thể quay ra từ rương này ({bounds.maxRarity}):
                      </span>
                      <div className="gv-spotlight-grid">
                        {featuredItems.map(({ item, rarity }) => {
                          const owned =
                            kind === 'rod'
                              ? ownedRods.has(item.id)
                              : kind === 'reel'
                                ? ownedReels.has(item.id)
                                : ownedBobbers.has(item.id);
                          const col = RARITY_COLOR[rarity];
                          return (
                            <div
                              key={item.id}
                              className={`gv-spot-mini ${owned ? 'owned' : ''}`}
                              style={{ ['--rc' as string]: col }}
                              title={`${item.name} [${rarity}] — ${item.desc}`}
                            >
                              <div className="gv-spot-mini-top">
                                <span style={{ color: col }}>{rarity}</span>
                                {owned && <i>✓</i>}
                              </div>
                              <div className="gv-spot-mini-art">
                                {kind === 'rod' && (
                                  <RodVisual
                                    rodId={item.id}
                                    rarity={rarity}
                                    reelId={tackle.reel.id}
                                    width={76}
                                    height={34}
                                    animated={false}
                                  />
                                )}
                                {kind === 'reel' && <ReelVisual reelId={item.id} size={34} />}
                                {kind === 'bobber' && <BobberVisual bobberId={item.id} size={34} animated={false} />}
                              </div>
                              <b className="gv-spot-mini-name">
                                {item.name.replace(/^(Cần|Máy|Phao)\s+/i, '')}
                              </b>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Bên phải: Giải thích rõ 3 nhóm quà rơi + Bảng tỉ lệ thuần ngẫu nhiên + Nút Mở ×1 / ×10 */}
                  <div className="gv-hero-panel">
                    <div className="gv-hero-head">
                      <h3>{selectedBox.name}</h3>
                      <p>{selectedBox.desc}</p>
                    </div>

                    {/* 3 Nhóm Vật Phẩm Thực Tế Rơi Khi Mở Hộp Này */}
                    <div className="gv-drop-trio">
                      <div className="gv-drop-tile gear">
                        <span className="gv-dt-k">1. {activeWingMeta.icon} Trang Bị Vĩnh Viễn</span>
                        <b style={{ color: RARITY_COLOR[bounds.maxRarity] }}>
                          {totalPoolCount} mẫu ({bounds.minRarity}→{bounds.maxRarity})
                        </b>
                        <small>
                          {topGroup
                            ? `${topGroup.rarity} nổ thẳng ${formatPermRatePct(topGroup.directPermChance)}`
                            : 'Nổ Vĩnh Viễn trực tiếp'}
                        </small>
                      </div>

                      <div className="gv-drop-tile shell">
                        <span className="gv-dt-k">2. 🐚 Sò Biển Ngọc Trai</span>
                        <b>
                          ×{cfg.shellRange[0]}–{cfg.shellRange[1]} Sò / lượt
                        </b>
                        <small>
                          {shellMaxEntry ? `Chạm ×${shellMaxEntry[0]}: ${shellMaxPct}%` : 'Tích đổi Vĩnh Viễn'}
                        </small>
                      </div>

                      <div className="gv-drop-tile repair">
                        <span className="gv-dt-k">3. 🧰 Vật Phẩm Hồi Bền</span>
                        <b>{Math.round(repairCfg.chance * 100)}% rớt kèm Sò</b>
                        <small>
                          {repairCfg.weights.map((w) => ROD_MATERIAL_BY_ID[w.id]?.emoji ?? '🧰').join(' · ')} sửa đồ
                        </small>
                      </div>
                    </div>

                    {/* Bảng Tỉ Lệ Nổ Thẳng Thuần Ngẫu Nhiên (Không Khí Vận / Không Bảo Hiểm) */}
                    <div className="gv-rng-card">
                      <div className="gv-rng-head">
                        <span>🎲 Tỉ lệ rơi thuần ngẫu nhiên (không bảo hiểm)</span>
                        <em className="gv-rng-total">
                          Tổng nổ {activeWingMeta.gearNoun}: <b>{formatPermRatePct(directTotalChance)}</b>
                        </em>
                      </div>
                      <div className="gv-rng-pills">
                        {groups.map((grp) => {
                          const rCol = RARITY_COLOR[grp.rarity];
                          return (
                            <button
                              key={grp.rarity}
                              type="button"
                              className={`gv-rng-pill ${highlightRarity === grp.rarity ? 'on' : ''}`}
                              style={{ ['--rc' as string]: rCol }}
                              onClick={() => {
                                sfx.click();
                                setHighlightRarity((prev) => (prev === grp.rarity ? null : grp.rarity));
                              }}
                              title={`Tỉ lệ nổ thẳng ${activeWingMeta.gearNoun} phẩm ${grp.rarity}: ${formatPermRatePct(grp.directPermChance)} (mẫu càng VIP càng hiếm)`}
                            >
                              <span style={{ color: rCol }}>{grp.rarity}</span>
                              <b>{formatPermRatePct(grp.directPermChance)}</b>
                            </button>
                          );
                        })}
                        <span className="gv-rng-pill is-shell" title="Khi không nổ trang bị sẽ nhận 🐚 Sò Biển">
                          <span>🐚 Sò</span>
                          <b>{formatPermRatePct(shellFallbackChance)}</b>
                        </span>
                      </div>
                      <small className="gv-rng-note">
                        Phẩm &amp; mẫu càng VIP tỉ lệ rơi càng thấp — nhấn vào bậc phẩm để đánh dấu danh sách bên dưới.
                      </small>
                    </div>

                    {/* Khu vực Nút Quay ×1 / ×10 */}
                    <div className="gv-pull-dock">
                      <div className="gv-pull-btns">
                        <button
                          type="button"
                          className={`gv-pull-btn ${!can1 ? 'shortfall' : `tier-${tier}`}`}
                          disabled={!can1}
                          onClick={() => requestOpenBox(kind, selectedBox, 1)}
                        >
                          <span>Mở ×1 Hộp</span>
                          <b>
                            {can1 ? `${curSym} ${fmt(unitCost)}` : `Thiếu ${curSym} ${fmt(unitCost - balance)}`}
                          </b>
                        </button>

                        <button
                          type="button"
                          className={`gv-pull-btn multi ${!can10 ? 'shortfall' : `tier-${tier}`}`}
                          disabled={!can10}
                          onClick={() => requestOpenBox(kind, selectedBox, 10)}
                        >
                          <span>✨ Mở ×10 Hộp</span>
                          <b>
                            {can10
                              ? `${curSym} ${fmt(unitCost * 10)}`
                              : `Cần ${curSym} ${fmt(unitCost * 10)}`}
                          </b>
                        </button>
                      </div>

                      <div className="gv-pull-foot">
                        <label
                          className="gv-fast-check"
                          title="Tắt hỏi xác nhận khi mở ×1 bằng Vàng (Hộp Kim Cương và Mở ×10 luôn hỏi xác nhận để chống bấm nhầm)"
                        >
                          <input
                            type="checkbox"
                            checked={skipGoldConfirm}
                            onChange={(e) => setSkipGoldConfirm(e.target.checked)}
                          />
                          <span>⚡ Mở nhanh ×1 Vàng</span>
                        </label>
                        <span className="gv-pool-progress">
                          Đã sưu tầm trong hộp này: <b>{ownedPoolCount}/{totalPoolCount}</b>
                        </span>
                      </div>
                    </div>
                  </div>
                </section>

                {/* 3. BẢNG MINH BẠCH: TOÀN BỘ VẬT PHẨM RƠI TRONG HỘP NÀY & TỈ LỆ CHI TIẾT */}
                <section className="gv-pool-box">
                  <div className="gv-pool-head">
                    <div className="gv-pool-tabs" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={poolSubTab === 'items'}
                        className={`gv-pool-tab ${poolSubTab === 'items' ? 'on' : ''}`}
                        onClick={() => {
                          sfx.click();
                          setPoolSubTab('items');
                        }}
                      >
                        📦 Danh Sách Đồ Rơi Trong Hộp Này ({totalPoolCount} mẫu)
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={poolSubTab === 'rates'}
                        className={`gv-pool-tab ${poolSubTab === 'rates' ? 'on' : ''}`}
                        onClick={() => {
                          sfx.click();
                          setPoolSubTab('rates');
                        }}
                      >
                        📊 Tỉ Lệ Sò, Sửa Bền & Hoàn Trùng
                      </button>
                    </div>
                    <span className="gv-pool-note">
                      Đang xem: <b style={{ color: tierMeta.accent }}>{selectedBox.name}</b>
                    </span>
                  </div>

                  {poolSubTab === 'items' ? (
                    <div className="gv-pool-groups">
                      {(!bounds.hasMythic || bounds.excludedLow.length > 0 || kind === 'bobber') && (
                        <div className="gv-pool-callout">
                          {!bounds.hasMythic && (
                            <span>
                              ℹ️ <b>{selectedBox.name}</b> chỉ rơi từ <b>{bounds.minRarity} → {bounds.maxRarity}</b> (chưa mở khóa MYTHIC — chọn Hộp Bạc trở lên để săn MYTHIC).
                            </span>
                          )}
                          {bounds.excludedLow.length > 0 && (
                            <span>
                              ✨ <b>Ưu thế rương cao cấp:</b> Đã loại bỏ hoàn toàn phẩm <b>{bounds.excludedLow.join(', ')}</b> — đảm bảo rơi từ <b>{bounds.minRarity}+</b> trở lên!
                            </span>
                          )}
                          {kind === 'bobber' && (
                            <span>
                              ⚒️ Lưu ý: {forgeBobberCount} mẫu Phao chế tác độc quyền chỉ rèn tại Lò Rèn, không nằm trong hộp quà.
                            </span>
                          )}
                        </div>
                      )}

                      {groups.map((grp) => {
                        const rCol = RARITY_COLOR[grp.rarity];
                        const isHi = highlightRarity === grp.rarity;
                        return (
                          <div
                            key={grp.rarity}
                            className={`gv-rar-group ${isHi ? 'is-hi' : ''}`}
                            style={{ ['--rc' as string]: rCol }}
                          >
                            <div className="gv-rar-group-head">
                              <div className="gv-rg-left">
                                <span className="gv-rar-pill" style={{ color: rCol, borderColor: `${rCol}88` }}>
                                  <i style={{ background: rCol }} />
                                  {grp.rarity} · {RARITY_NAME[grp.rarity]}
                                </span>
                                <span className="gv-rg-owned">
                                  Đã có {grp.ownedCount}/{grp.items.length}
                                </span>
                              </div>
                              <div className="gv-rg-rates">
                                <span title="Tỉ lệ rơi thẳng trang bị Vĩnh Viễn phẩm này ở mỗi lượt mở (mẫu càng VIP trong bậc tỉ lệ càng thấp)">
                                  🎲 Nổ thẳng: <b style={{ color: rCol }}>{formatPermRatePct(grp.directPermChance)}</b>
                                </span>
                              </div>
                            </div>

                            <div className="gv-pool-grid">
                              {grp.items.map((it, itemIdx) => {
                                const itemRate = grp.itemRates[itemIdx] ?? 0;
                                const isOwned =
                                  kind === 'rod'
                                    ? ownedRods.has(it.id)
                                    : kind === 'reel'
                                      ? ownedReels.has(it.id)
                                      : ownedBobbers.has(it.id);
                                const shellCost =
                                  kind === 'rod'
                                    ? SHELL_EXCHANGE_BY_ID[it.id]?.costShells
                                    : kind === 'reel'
                                      ? SHELL_EXCHANGE_REEL_BY_ID[it.id]?.costShells
                                      : SHELL_EXCHANGE_BOBBER_BY_ID[it.id]?.costShells;

                                let keyStat = '';
                                if (kind === 'rod') {
                                  const rd = it as RodDef;
                                  keyStat = `Hiếm ×${rd.rare.toFixed(1)}`;
                                } else if (kind === 'reel') {
                                  const rl = it as ReelDef;
                                  keyStat = `Vùng +${Math.round(rl.zoneBonus * 100)}%`;
                                } else {
                                  const bb = it as BobberDef;
                                  keyStat = `Cắn +${Math.round((1 - bb.biteMult) * 100)}%`;
                                }

                                return (
                                  <div
                                    key={it.id}
                                    className={`gv-pool-item ${isOwned ? 'owned' : ''}`}
                                    style={{ ['--rc' as string]: rCol }}
                                    title={`${it.name} [${grp.rarity}] · Tỉ lệ rơi riêng: ${formatPermRatePct(itemRate)} — ${it.desc}`}
                                    onClick={() => {
                                      if (!isOwned && shellCost) {
                                        sfx.click();
                                        setWingMode('exchange');
                                        if (kind === 'rod') setRodOrigin('shell');
                                        else if (kind === 'reel') setReelOrigin('shell');
                                        else setBobberOrigin('shell');
                                        setRarityFilter(grp.rarity);
                                      }
                                    }}
                                  >
                                    <div className="gv-pi-art">
                                      {kind === 'rod' && (
                                        <RodVisual
                                          rodId={it.id}
                                          rarity={grp.rarity}
                                          reelId={tackle.reel.id}
                                          width={66}
                                          height={30}
                                          animated={false}
                                        />
                                      )}
                                      {kind === 'reel' && <ReelVisual reelId={it.id} size={32} />}
                                      {kind === 'bobber' && <BobberVisual bobberId={it.id} size={32} animated={false} />}
                                    </div>
                                    <div className="gv-pi-copy">
                                      <b>{it.name}</b>
                                      <div className="gv-pi-meta">
                                        <span>{keyStat}</span>
                                        {isOwned ? (
                                          <em className="ok">✓ Đã có</em>
                                        ) : shellCost ? (
                                          <em className="sh" title="Nhấn để sang Quầy Đổi Sò">
                                            🐚 {fmt(shellCost)}
                                          </em>
                                        ) : (
                                          <em className="ex">Độc quyền</em>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* Bảng tỉ lệ chi tiết Sò Biển + Đá Sửa Bền + Hoàn trùng */
                    <div className="gv-rates-grid">
                      <div className="gv-rate-panel">
                        <h4>🐚 Phân Bổ Sò Biển Mỗi Lượt ({selectedBox.name})</h4>
                        <p>Khi lượt quay không nổ thẳng trang bị Vĩnh Viễn, chắc chắn nhận Sò Biển (trần ×5):</p>
                        <div className="gv-bar-list">
                          {shellEntries.map(([qty, w]) => {
                            const ratePct = Math.round((w / shellWeightSum) * 100);
                            return (
                              <div key={qty} className="gv-bar-row">
                                <span className={`gv-bar-k ${qty === 5 ? 'max' : ''}`}>
                                  🐚 ×{qty} {qty === 5 ? 'MAX' : ''}
                                </span>
                                <div className="gv-bar-track">
                                  <i
                                    className={qty === 5 ? 'max' : ''}
                                    style={{ width: `${Math.max(4, ratePct)}%` }}
                                  />
                                </div>
                                <b>{ratePct}%</b>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="gv-rate-panel">
                        <h4>🧰 Vật Phẩm Hồi Độ Bền Rớt Kèm ({Math.round(repairCfg.chance * 100)}%/lượt Sò)</h4>
                        <p>Mỗi lần nhận Sò Biển có {Math.round(repairCfg.chance * 100)}% rớt thêm 1 vật phẩm sửa bền dùng tại ⚒️ Xưởng Cần:</p>
                        <div className="gv-bar-list">
                          {repairCfg.weights.map((entry) => {
                            const mat = ROD_MATERIAL_BY_ID[entry.id as RepairItemId];
                            const sharePct = Math.round((entry.weight / repairWeightSum) * 100);
                            const absPct = (repairCfg.chance * (entry.weight / repairWeightSum) * 100).toFixed(1);
                            return (
                              <div key={entry.id} className="gv-bar-row">
                                <span className="gv-bar-k" style={{ color: mat?.accent }}>
                                  {mat?.emoji} {mat?.shortName}
                                </span>
                                <div className="gv-bar-track">
                                  <i
                                    style={{
                                      width: `${Math.max(5, sharePct)}%`,
                                      background: mat?.accent ?? '#34d399',
                                    }}
                                  />
                                </div>
                                <b>{absPct}%</b>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="gv-rate-panel wide">
                        <h4>♾️ Hoàn Thưởng Khi Mở Trùng {activeWingMeta.gearNoun} Đã Sở Hữu</h4>
                        <div className="gv-dup-chips">
                          {(Object.entries(DUP_PERM_ROD_SHELLS) as [RodRarity, number][]).map(([r, v]) => (
                            <div key={r} className="gv-dup-chip" style={{ borderColor: `${RARITY_COLOR[r]}55` }}>
                              <span style={{ color: RARITY_COLOR[r] }}>{r}</span>
                              <b>+{fmt(v)} 🐚</b>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              </div>
            );
          })()}

          {/* ========================================================================
              B. QUẦY ĐỔI SÒ & KHO TRANG BỊ CỦA ĐÚNG DANH MỤC ĐANG CHỌN
             ======================================================================== */}
          {wing !== 'bait' && wingMode === 'exchange' && (() => {
            const isRod = wing === 'rod';
            const isReel = wing === 'reel';
            const isBobber = wing === 'bobber';

            const ownedTotal = isRod ? ownedRods.size : isReel ? ownedReels.size : ownedBobbers.size;
            const catalogTotal = isRod ? rodList.length : isReel ? REELS.length : BOBBERS.length;
            const exOwned = isRod ? ownedRodExCount : isReel ? ownedReelExCount : ownedBobberExCount;
            const exTotal = isRod
              ? SHELL_EXCHANGE_RODS.length
              : isReel
                ? SHELL_EXCHANGE_REELS.length
                : SHELL_EXCHANGE_BOBBERS.length;
            const exclTotal = isRod ? gachaExclRodCount : isReel ? gachaExclReelCount : gachaExclBobberCount;
            const curOrigin = isRod ? rodOrigin : isReel ? reelOrigin : bobberOrigin;
            const curFilteredCount = isRod
              ? filteredRods.length
              : isReel
                ? filteredReels.length
                : filteredBobbers.length;

            const originOpts: { id: string; label: string }[] = [
              { id: 'all', label: `Tất cả (${catalogTotal})` },
              { id: 'shell', label: `🐚 Đổi Sò (${exTotal})` },
              { id: 'gacha', label: `🎁 Độc Quyền Hộp (${exclTotal})` },
              { id: 'owned', label: `✓ Đã có (${ownedTotal})` },
              ...(isBobber ? [{ id: 'forge', label: `⚒️ Lò Rèn (${forgeBobberCount})` }] : []),
            ];

            return (
              <div className="gv-exchange-wrap">
                {/* 1 Thanh tóm tắt gọn + Bộ lọc 1 hàng tinh giản */}
                <div className="gv-ex-banner">
                  <div className="gv-ex-banner-left">
                    <PearlShellArt amount={5} size={40} />
                    <div>
                      <b>
                        Kho {activeWingMeta.gearNoun} ({ownedTotal}/{catalogTotal}) · Đổi Sò ({exOwned}/{exTotal})
                      </b>
                      <span>
                        Bạn đang có <b>🐚 {fmt(shells)} Sò Biển</b>
                        {activeAffordableForWing > 0
                          ? ` — đủ đổi ngay ${activeAffordableForWing} mẫu chưa sở hữu!`
                          : ` — mở ${activeWingMeta.shortTitle} để tích thêm Sò hoặc săn mẫu Độc Quyền.`}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="gv-ex-go-gacha"
                    onClick={() => {
                      sfx.click();
                      setWingMode('gacha');
                    }}
                  >
                    🎁 Quay {activeWingMeta.shortTitle} →
                  </button>
                </div>

                <div className="gv-filter-bar">
                  <div className="gv-filter-row">
                    <div className="gv-pills">
                      {originOpts.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          className={`gv-pill ${opt.id === 'shell' ? 'is-shell' : ''} ${curOrigin === opt.id ? 'on' : ''}`}
                          onClick={() => {
                            sfx.click();
                            if (isRod) setRodOrigin(opt.id as OriginFilter);
                            else if (isReel) setReelOrigin(opt.id as OriginFilter);
                            else setBobberOrigin(opt.id as BobberOriginFilter);
                          }}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <div className="gv-search-wrap">
                      <input
                        type="text"
                        className="gv-search-input"
                        value={searchText}
                        placeholder={`🔍 Tìm ${activeWingMeta.gearNoun.toLowerCase()}...`}
                        aria-label={`Tìm ${activeWingMeta.gearNoun}`}
                        onChange={(e) => setSearchText(e.target.value)}
                        onFocus={() => bus.emit('typing', true)}
                        onBlur={() => bus.emit('typing', false)}
                      />
                      {searchText && (
                        <button
                          type="button"
                          className="gv-search-clear"
                          onClick={() => setSearchText('')}
                          aria-label="Xóa tìm kiếm"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="gv-filter-row">
                    <div className="gv-pills">
                      {RARITY_FILTERS.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          className={`gv-pill sm ${rarityFilter === f.id ? 'on' : ''}`}
                          style={
                            f.id !== 'all' && rarityFilter !== f.id
                              ? { color: RARITY_COLOR[f.id as RodRarity] }
                              : undefined
                          }
                          onClick={() => {
                            sfx.click();
                            setRarityFilter(f.id);
                          }}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                    <span className="gv-count-chip">{curFilteredCount} mẫu</span>
                  </div>
                </div>

                {curFilteredCount === 0 ? (
                  <div className="gv-empty">Không có {activeWingMeta.gearNoun.toLowerCase()} nào khớp bộ lọc hiện tại.</div>
                ) : (
                  <div className="gv-card-grid">
                    {/* CẦN CÂU */}
                    {isRod &&
                      filteredRods.map((r) => {
                        const isOwned = ownedRods.has(r.id);
                        const isEquipped = g.fishingGear.rod === r.id;
                        const shellEntry = SHELL_EXCHANGE_BY_ID[r.id];
                        const isExclusive = isGachaExclusiveRod(r.id);
                        const canExchange = Boolean(shellEntry && shells >= shellEntry.costShells);
                        const shellShort = shellEntry ? Math.max(0, shellEntry.costShells - shells) : 0;
                        const shellPct = shellEntry ? Math.min(100, Math.round((shells / shellEntry.costShells) * 100)) : 0;
                        const rCol = RARITY_COLOR[r.rarity];
                        const rSt = getRodStatus(g, r.id);
                        const sizePct = Math.round(r.size * 100);

                        return (
                          <article
                            key={r.id}
                            className={`gv-gear-card ${isEquipped ? 'equipped' : ''} ${!isOwned ? 'locked' : ''} ${!isOwned && canExchange ? 'can-claim' : ''}`}
                            style={{ ['--rc' as string]: rCol }}
                            title={`${r.name} (${RARITY_NAME[r.rarity]})${r.desc ? ` — ${r.desc}` : ''}`}
                          >
                            <div className="gv-gc-top">
                              <span className="gv-rar-pill sm" style={{ color: rCol, borderColor: `${rCol}66` }}>
                                <i style={{ background: rCol }} />
                                {r.rarity}
                                {isOwned && rSt.plus > 0 ? ` +${rSt.plus}` : ''}
                              </span>
                              {isEquipped ? (
                                <span className="gv-gc-tag using">✓ Đang dùng</span>
                              ) : isOwned ? (
                                <span className="gv-gc-tag own">🛡️ {rSt.curDur}/{rSt.maxDur}</span>
                              ) : shellEntry ? (
                                <span className={`gv-gc-tag ${canExchange ? 'ready' : 'shell'}`}>
                                  🐚 {fmt(shellEntry.costShells)}
                                </span>
                              ) : isExclusive ? (
                                <span className="gv-gc-tag excl">🎁 Hộp Cần</span>
                              ) : null}
                            </div>

                            <div className="gv-gc-art">
                              <RodVisual
                                rodId={r.id}
                                rarity={r.rarity}
                                reelId={tackle.reel.id}
                                width={144}
                                height={64}
                                animated={isOwned || isEquipped}
                              />
                            </div>

                            <h4 className="gv-gc-name">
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

                            <div className="gv-gc-stats">
                              <div>
                                <span>Hiếm</span>
                                <b className="c-amber">{r.rare > 1 ? `×${r.rare.toFixed(1)}` : '×1.0'}</b>
                              </div>
                              <div>
                                <span>Cỡ</span>
                                <b className="c-mint">{sizePct > 0 ? `+${sizePct}%` : 'Chuẩn'}</b>
                              </div>
                              <div>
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

                            {!isOwned && shellEntry && (
                              <div className="gv-shell-bar" title={`Đã tích ${fmt(Math.min(shells, shellEntry.costShells))}/${fmt(shellEntry.costShells)} Sò (${shellPct}%)`}>
                                <i className={canExchange ? 'ready' : ''} style={{ width: `${shellPct}%` }} />
                              </div>
                            )}

                            <div className="gv-gc-foot">
                              {isEquipped ? (
                                <>
                                  <button type="button" className="gv-btn active" disabled>
                                    ✓ Đang dùng
                                  </button>
                                  <button
                                    type="button"
                                    className="gv-btn icon"
                                    title="Cải tiến hoặc sửa độ bền tại Xưởng Cần"
                                    onClick={() => {
                                      sfx.open();
                                      bus.emit('rodshop_tab', { tab: 'upgrade', rodId: r.id });
                                    }}
                                  >
                                    ⚒️
                                  </button>
                                </>
                              ) : isOwned ? (
                                <>
                                  <button type="button" className="gv-btn primary" onClick={() => pickRod(r.id)}>
                                    Trang bị
                                  </button>
                                  <button
                                    type="button"
                                    className="gv-btn icon"
                                    title="Cải tiến hoặc sửa độ bền tại Xưởng Cần"
                                    onClick={() => {
                                      sfx.open();
                                      bus.emit('rodshop_tab', { tab: 'upgrade', rodId: r.id });
                                    }}
                                  >
                                    ⚒️
                                  </button>
                                </>
                              ) : shellEntry ? (
                                canExchange ? (
                                  <button
                                    type="button"
                                    className="gv-btn shell-cta"
                                    onClick={() => handleExchangeRod(r.id)}
                                  >
                                    🐚 Đổi {fmt(shellEntry.costShells)} Sò
                                  </button>
                                ) : (
                                  <button type="button" className="gv-btn short" disabled>
                                    Thiếu 🐚 {fmt(shellShort)}
                                  </button>
                                )
                              ) : (
                                <button
                                  type="button"
                                  className="gv-btn excl"
                                  onClick={() => jumpToTargetBox('rod', r.rarity)}
                                >
                                  🎁 Quay Hộp Cần ({r.rarity})
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}

                    {/* MÁY CÂU */}
                    {isReel &&
                      filteredReels.map((r) => {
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

                        return (
                          <article
                            key={r.id}
                            className={`gv-gear-card ${isEquipped ? 'equipped' : ''} ${!isOwned ? 'locked' : ''} ${!isOwned && canExchange ? 'can-claim' : ''}`}
                            style={{ ['--rc' as string]: rCol }}
                            title={`${r.name} (${RARITY_NAME[r.rarity]})${r.desc ? ` — ${r.desc}` : ''}`}
                            onMouseEnter={() => setHoverReel(r.id)}
                            onMouseLeave={() => setHoverReel((prev) => (prev === r.id ? null : prev))}
                          >
                            <div className="gv-gc-top">
                              <span className="gv-rar-pill sm" style={{ color: rCol, borderColor: `${rCol}66` }}>
                                <i style={{ background: rCol }} />
                                {r.rarity}
                              </span>
                              {isEquipped ? (
                                <span className="gv-gc-tag using">✓ Đang dùng · 🛡️{reelSt.curDur}/{reelSt.maxDur}</span>
                              ) : isOwned ? (
                                <span className="gv-gc-tag own">🛡️ {reelSt.curDur}/{reelSt.maxDur}</span>
                              ) : shellEntry ? (
                                <span className={`gv-gc-tag ${canExchange ? 'ready' : 'shell'}`}>
                                  🐚 {fmt(shellEntry.costShells)}
                                </span>
                              ) : isExclusive ? (
                                <span className="gv-gc-tag excl">🎁 Hộp Máy</span>
                              ) : null}
                            </div>

                            <div className="gv-gc-art">
                              <ReelVisual reelId={r.id} size={68} spinning={isEquipped || hoverReel === r.id} />
                            </div>

                            <h4 className="gv-gc-name">{r.name}</h4>

                            <div className="gv-gc-stats">
                              <div>
                                <span>Vùng xanh</span>
                                <b className="c-mint">+{Math.round(r.zoneBonus * 100)}%</b>
                              </div>
                              <div>
                                <span>{slowPct > 0 ? 'Tốc kim' : 'Cắn nhanh'}</span>
                                <b className="c-sky">
                                  {slowPct > 0 ? `-${slowPct}%` : bitePct > 0 ? `+${bitePct}%` : 'Chuẩn'}
                                </b>
                              </div>
                              <div>
                                <span>{r.rareMult > 1 ? 'Cá hiếm' : 'Bền dây'}</span>
                                <b className={r.rareMult > 1 ? 'c-amber' : 'c-violet'}>
                                  {r.rareMult > 1 ? `×${r.rareMult.toFixed(2)}` : snapPct > 0 ? `+${snapPct}%` : 'Chuẩn'}
                                </b>
                              </div>
                            </div>

                            {!isOwned && shellEntry && (
                              <div className="gv-shell-bar" title={`Đã tích ${fmt(Math.min(shells, shellEntry.costShells))}/${fmt(shellEntry.costShells)} Sò (${shellPct}%)`}>
                                <i className={canExchange ? 'ready' : ''} style={{ width: `${shellPct}%` }} />
                              </div>
                            )}

                            <div className="gv-gc-foot">
                              {isEquipped ? (
                                <button type="button" className="gv-btn active" disabled>
                                  ✓ Đang dùng
                                </button>
                              ) : isOwned ? (
                                <button type="button" className="gv-btn primary" onClick={() => pickReel(r.id)}>
                                  Trang bị
                                </button>
                              ) : shellEntry ? (
                                canExchange ? (
                                  <button
                                    type="button"
                                    className="gv-btn shell-cta"
                                    onClick={() => handleExchangeReel(r.id)}
                                  >
                                    🐚 Đổi {fmt(shellEntry.costShells)} Sò
                                  </button>
                                ) : (
                                  <button type="button" className="gv-btn short" disabled>
                                    Thiếu 🐚 {fmt(shellShort)}
                                  </button>
                                )
                              ) : (
                                <button
                                  type="button"
                                  className="gv-btn excl"
                                  onClick={() => jumpToTargetBox('reel', r.rarity)}
                                >
                                  🎁 Quay Hộp Máy ({r.rarity})
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}

                    {/* PHAO CÂU */}
                    {isBobber &&
                      filteredBobbers.map((b) => {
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
                            className={`gv-gear-card ${isEquipped ? 'equipped' : ''} ${!isOwned ? 'locked' : ''} ${!isOwned && canExchange ? 'can-claim' : ''}`}
                            style={{ ['--rc' as string]: rCol }}
                            title={`${b.name} (${RARITY_NAME[b.rarity]})${b.desc ? ` — ${b.desc}` : ''}`}
                          >
                            <div className="gv-gc-top">
                              <span className="gv-rar-pill sm" style={{ color: rCol, borderColor: `${rCol}66` }}>
                                <i style={{ background: rCol }} />
                                {b.rarity}
                              </span>
                              {isEquipped ? (
                                <span className="gv-gc-tag using">✓ Đang dùng · 🛡️{bobberSt.curDur}/{bobberSt.maxDur}</span>
                              ) : isOwned ? (
                                <span className="gv-gc-tag own">🛡️ {bobberSt.curDur}/{bobberSt.maxDur}</span>
                              ) : b.craftOnly ? (
                                <span className="gv-gc-tag forge">⚒️ Lò Rèn</span>
                              ) : shellEntry ? (
                                <span className={`gv-gc-tag ${canExchange ? 'ready' : 'shell'}`}>
                                  🐚 {fmt(shellEntry.costShells)}
                                </span>
                              ) : isExclusive ? (
                                <span className="gv-gc-tag excl">🎁 Hộp Phao</span>
                              ) : null}
                            </div>

                            <div className="gv-gc-art">
                              <BobberVisual bobberId={b.id} size={64} animated />
                            </div>

                            <h4 className="gv-gc-name">{b.name}</h4>

                            <div className="gv-gc-stats">
                              <div>
                                <span>Cắn</span>
                                <b className="c-sky">{bitePct > 0 ? `+${bitePct}%` : 'Chuẩn'}</b>
                              </div>
                              <div>
                                <span>Hiếm</span>
                                <b className="c-amber">{b.rareMult > 1 ? `×${b.rareMult.toFixed(2)}` : '×1.0'}</b>
                              </div>
                              <div>
                                <span>Cỡ cá</span>
                                <b className="c-mint">{sizePct > 0 ? `+${sizePct}%` : 'Chuẩn'}</b>
                              </div>
                            </div>

                            {!isOwned && shellEntry && (
                              <div className="gv-shell-bar" title={`Đã tích ${fmt(Math.min(shells, shellEntry.costShells))}/${fmt(shellEntry.costShells)} Sò (${shellPct}%)`}>
                                <i className={canExchange ? 'ready' : ''} style={{ width: `${shellPct}%` }} />
                              </div>
                            )}

                            <div className="gv-gc-foot">
                              {isEquipped ? (
                                <button type="button" className="gv-btn active" disabled>
                                  ✓ Đang dùng
                                </button>
                              ) : isOwned ? (
                                <button type="button" className="gv-btn primary" onClick={() => pickBobber(b.id)}>
                                  Trang bị
                                </button>
                              ) : b.craftOnly ? (
                                <button
                                  type="button"
                                  className="gv-btn forge"
                                  onClick={() => {
                                    sfx.open();
                                    bus.emit('forge_tab', 'forge');
                                  }}
                                >
                                  ⚒️ Qua Lò Rèn
                                </button>
                              ) : shellEntry ? (
                                canExchange ? (
                                  <button
                                    type="button"
                                    className="gv-btn shell-cta"
                                    onClick={() => handleExchangeBobber(b.id)}
                                  >
                                    🐚 Đổi {fmt(shellEntry.costShells)} Sò
                                  </button>
                                ) : (
                                  <button type="button" className="gv-btn short" disabled>
                                    Thiếu 🐚 {fmt(shellShort)}
                                  </button>
                                )
                              ) : (
                                <button
                                  type="button"
                                  className="gv-btn excl"
                                  onClick={() => jumpToTargetBox('bobber', b.rarity)}
                                >
                                  🎁 Quay Hộp Phao ({b.rarity})
                                </button>
                              )}
                            </div>
                          </article>
                        );
                      })}
                  </div>
                )}
              </div>
            );
          })()}

          {/* ========================================================================
              C. QUẦY RIÊNG: 🪱 TRÁP MỒI BÁCH BẢO
             ======================================================================== */}
          {wing === 'bait' && (() => {
            const topBaits = [...BAITS].reverse().slice(0, 3);
            return (
              <div className="gv-gacha-flow">
                <section className="gv-hero tier-bait">
                  <div className="gv-hero-visual">
                    <div className="gv-hero-ribbon">
                      <span>🪱 TRÁP MỒI QUÀ</span>
                      <i>•</i>
                      <b>{BAIT_BOX.min}–{BAIT_BOX.max} viên / tráp</b>
                    </div>

                    <div className="gv-chest-pedestal">
                      <div className="gv-pedestal-ring" />
                      <GachaChestArtwork wing="bait" tier="bait" size={130} animated />
                    </div>

                    <div className="gv-spotlight-box">
                      <span className="gv-spotlight-k">✨ 3 Cực Phẩm Mồi Câu Săn Đón Trong Tráp:</span>
                      <div className="gv-spotlight-grid cols-3">
                        {topBaits.map((bt) => {
                          const col = RARITY_COLOR[bt.rarity];
                          const prob = BAIT_BOX.odds[bt.id] ?? 0;
                          return (
                            <div
                              key={bt.id}
                              className="gv-spot-mini"
                              style={{ ['--rc' as string]: col }}
                              title={`${bt.name} — ${bt.desc}`}
                            >
                              <div className="gv-spot-mini-top">
                                <span style={{ color: col }}>{bt.rarity}</span>
                                <small>{(prob * 100).toFixed(prob < 0.01 ? 2 : 1)}%</small>
                              </div>
                              <div className="gv-spot-mini-art">
                                <BaitVisual baitId={bt.id} size={34} />
                              </div>
                              <b className="gv-spot-mini-name">{bt.name.replace(/^Mồi\s+/i, '')}</b>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="gv-hero-panel">
                    <div className="gv-hero-head">
                      <h3>Tráp Mồi Bách Bảo ({BAIT_BOX.min}–{BAIT_BOX.max} viên ngẫu nhiên)</h3>
                      <p>
                        Chỉ mở ra đúng 10 cấp Mồi Câu — tiết kiệm vàng cho cần thủ thích thử vận may săn Mồi Kim Thiền, Huyết Tinh Hải Vương & Mồi Long Châu Thần Thoại!
                      </p>
                    </div>

                    <div className="gv-drop-trio">
                      <div className="gv-drop-tile gear">
                        <span className="gv-dt-k">1. 🪱 Số Lượng Mỗi Tráp</span>
                        <b style={{ color: '#6ee7b7' }}>
                          {BAIT_BOX.min}–{BAIT_BOX.max} viên mồi
                        </b>
                        <small>Cộng thẳng vào túi đồ</small>
                      </div>
                      <div className="gv-drop-tile shell">
                        <span className="gv-dt-k">2. 🪙 Giá Cố Định</span>
                        <b>🪙 {fmt(BAIT_BOX.price)} / tráp</b>
                        <small>Không tốn Kim Cương</small>
                      </div>
                      <div className="gv-drop-tile repair">
                        <span className="gv-dt-k">3. 🔮 Jackpot Cao Nhất</span>
                        <b>Mồi Long Châu</b>
                        <small>MYTHIC · Hiếm ×3.8</small>
                      </div>
                    </div>

                    <div className="gv-bait-actions">
                      {[1, 5, 10].map((cnt) => {
                        const cost = BAIT_BOX.price * cnt;
                        const can = g.gold >= cost;
                        return (
                          <button
                            key={cnt}
                            type="button"
                            className={`gv-pull-btn ${!can ? 'shortfall' : cnt === 10 ? 'tier-mythic' : 'tier-bait'}`}
                            disabled={!can}
                            onClick={() => handleOpenBaitBox(cnt)}
                          >
                            <span>🎁 Mở ×{cnt} Tráp</span>
                            <b>{can ? `🪙 ${fmt(cost)}` : `Thiếu 🪙 ${fmt(cost - g.gold)}`}</b>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </section>

                {/* Khay kết quả mở Tráp Mồi gần nhất */}
                {lastBaitPull && lastBaitPull.items.length > 0 && (
                  <div key={lastBaitPull.nonce} className="gv-bait-result">
                    <div className="gv-br-head">
                      <b>
                        ✨ Vừa mở ×{lastBaitPull.boxCount} Tráp Mồi — Nhận +{lastBaitPull.totalBaits} viên mồi!
                      </b>
                      <button type="button" className="gv-br-close" onClick={() => setLastBaitPull(null)}>
                        Ẩn
                      </button>
                    </div>
                    <div className="gv-br-chips">
                      {lastBaitPull.items.map(({ baitId, qty }) => {
                        const bt = BAITS.find((x) => x.id === baitId);
                        if (!bt) return null;
                        const col = RARITY_COLOR[bt.rarity];
                        return (
                          <div
                            key={baitId}
                            className="gv-br-chip"
                            style={{ borderColor: `${col}88`, background: `color-mix(in srgb, ${col} 14%, rgba(15,23,42,0.88))` }}
                          >
                            <BaitVisual baitId={bt.id} size={26} />
                            <div>
                              <b>{bt.name.replace(/^Mồi\s+/i, '')}</b>
                              <span style={{ color: col }}>
                                {bt.rarity} · +×{qty}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Bảng toàn bộ 10 loại Mồi Câu có thể mở ra */}
                <section className="gv-pool-box">
                  <div className="gv-pool-head">
                    <div className="gv-pool-tabs">
                      <span className="gv-pool-tab on">🪱 Toàn Bộ 10 Cấp Mồi Câu Trong Tráp</span>
                    </div>
                    <span className="gv-pool-note">Tỉ lệ tính cho từng viên mồi</span>
                  </div>

                  <div className="gv-bait-grid">
                    {BAITS.map((bt) => {
                      const prob = BAIT_BOX.odds[bt.id] ?? 0;
                      const pctText = (prob * 100).toFixed(prob < 0.01 ? 2 : prob < 0.1 ? 1 : 0);
                      const col = RARITY_COLOR[bt.rarity];
                      const qtyOwned = itemCount(g, bt.id) + (online ? (chestBaitQty[bt.id] ?? 0) : 0);
                      const biteBoost = Math.round((1 - bt.bite) * 100);

                      return (
                        <div
                          key={bt.id}
                          className="gv-bait-card"
                          style={{ ['--rc' as string]: col }}
                          title={`${bt.name} — ${bt.desc}`}
                        >
                          <div className="gv-bc-top">
                            <span className="gv-rar-pill sm" style={{ color: col, borderColor: `${col}66` }}>
                              <i style={{ background: col }} />
                              {bt.rarity}
                            </span>
                            <span className="gv-bc-rate" style={{ color: col }}>
                              {pctText}%
                            </span>
                          </div>

                          <div className="gv-bc-mid">
                            <BaitVisual baitId={bt.id} size={36} />
                            <div className="gv-bc-copy">
                              <b>{bt.name}</b>
                              <small>
                                Hiếm ×{bt.rare.toFixed(1)}
                                {biteBoost > 0 ? ` · Cắn +${biteBoost}%` : ''}
                              </small>
                            </div>
                          </div>

                          <div className="gv-bc-foot">
                            <div className="gv-bar-track sm">
                              <i style={{ width: `${Math.max(4, Math.min(100, prob * 260))}%`, background: col }} />
                            </div>
                            <span className="gv-bc-stock">Túi: ×{fmt(qtyOwned)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
            );
          })()}
        </main>
      </div>

      {/* ==================== 3. HỘP THOẠI XÁC NHẬN CHỐNG MUA NHẦM ==================== */}
      {pendingConfirm && (() => {
        const meta = WING_META[pendingConfirm.kind];
        const tier = getGachaBoxTier(pendingConfirm.boxId);
        const totalCost = pendingConfirm.unitCost * pendingConfirm.count;
        const curBalance = pendingConfirm.isGems ? g.gems : g.gold;
        const remain = curBalance - totalCost;
        const curSym = pendingConfirm.isGems ? '💎' : '🪙';

        return (
          <div
            className="gv-confirm-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Xác nhận mở hộp quà"
            onClick={() => setPendingConfirm(null)}
          >
            <div
              className="gv-confirm-modal"
              style={{ ['--wc' as string]: meta.accent }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="gv-confirm-head">
                <span className="gv-only-pill">{meta.onlyDropsBadge}</span>
                <h3>Xác Nhận Mở Hộp Kho Báu</h3>
              </div>

              <div className="gv-confirm-body">
                <div className="gv-confirm-art">
                  <GachaChestArtwork wing={pendingConfirm.kind} tier={tier} size={74} />
                </div>
                <div className="gv-confirm-copy">
                  <h4>{pendingConfirm.boxName}</h4>
                  <span className="gv-confirm-qty">
                    Số lượng: <b>×{pendingConfirm.count} hộp</b>
                  </span>
                  <p>{meta.warning}</p>
                </div>
              </div>

              <div className="gv-confirm-ledger">
                <div>
                  <span>Chi phí</span>
                  <b className={pendingConfirm.isGems ? 'c-sky' : 'c-amber'}>
                    {curSym} {fmt(totalCost)}
                  </b>
                </div>
                <div>
                  <span>Hiện có</span>
                  <b>
                    {curSym} {fmt(curBalance)}
                  </b>
                </div>
                <div>
                  <span>Còn lại</span>
                  <b className={remain >= 0 ? 'c-mint' : 'c-amber'}>
                    {curSym} {fmt(Math.max(0, remain))}
                  </b>
                </div>
              </div>

              <div className="gv-confirm-actions">
                <button
                  type="button"
                  className="gv-btn short"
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
                  className={`gv-pull-btn compact ${pendingConfirm.isGems ? 'tier-mythic' : 'tier-wood'}`}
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

      {/* ==================== 4. HOẠT CẢNH MỞ RƯƠNG (TÁI SỬ DỤNG 100% LOGIC & ANIMATION CHUẨN) ==================== */}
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
          onEquipRod={pickRod}
          onEquipReel={pickReel}
          onEquipBobber={pickBobber}
          onGoShellShop={() => {
            const k = opening.kind;
            setOpening(null);
            sfx.click();
            setWing(k);
            setWingMode('exchange');
            setRarityFilter('all');
            if (k === 'rod') setRodOrigin('shell');
            else if (k === 'reel') setReelOrigin('shell');
            else setBobberOrigin('shell');
          }}
          onAgain={(n) => executeOpenBox(opening.kind, opening.box, n)}
        />
      )}
    </div>
  );
}

const GACHA_VAULT_CSS = `
.gv-root {
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: 100%;
  min-width: 0;
  color: #f8fafc;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}

.gv-root * { box-sizing: border-box; }

/* 1. Compact Top Bar */
.gv-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: 15px;
  background: linear-gradient(155deg, rgba(15, 23, 42, 0.94), rgba(18, 28, 48, 0.88));
  border: 1px solid color-mix(in srgb, var(--wing-c, #f59e0b) 32%, rgba(255, 255, 255, 0.1));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 6px 18px rgba(2, 6, 23, 0.35);
}
.gv-top-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  flex: 1 1 auto;
}
.gv-npc-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: radial-gradient(circle at 35% 30%, rgba(251, 191, 36, 0.3), rgba(15, 23, 42, 0.96));
  border: 1.5px solid rgba(251, 191, 36, 0.65);
}
.gv-brand {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1 1 200px;
}
.gv-brand-title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.gv-brand-title strong {
  font-size: 13.5px;
  font-weight: 900;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gv-brand-host {
  flex-shrink: 0;
  padding: 1.5px 7px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 800;
  color: #fde68a;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.36);
}
.gv-brand-sub {
  margin: 0;
  font-size: 11px;
  font-weight: 600;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gv-brand-sub.is-gold { color: #fde047; }
.gv-brand-sub.is-mint { color: #67e8f9; }
.gv-top-metrics {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-shrink: 0;
}
.gv-metric-pill {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 142px;
  padding: 5px 10px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.gv-metric-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 10.5px;
  line-height: 1.1;
}
.gv-metric-head span {
  font-weight: 800;
  color: #94a3b8;
}
.gv-metric-head b {
  font-weight: 900;
  color: #f8fafc;
  font-variant-numeric: tabular-nums;
}
.gv-metric-head em {
  font-style: normal;
  color: #38bdf8;
  font-weight: 800;
}
.gv-metric-track {
  height: 4px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.16);
  overflow: hidden;
}
.gv-metric-track i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #38bdf8, #34d399, #fde047);
  transition: width 0.25s ease;
}
.gv-metric-btn {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 5px 10px;
  border-radius: 11px;
  cursor: pointer;
  text-align: left;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(251, 191, 36, 0.26);
  color: #f8fafc;
  transition: border-color 0.15s ease, background 0.15s ease, transform 0.12s ease;
}
.gv-metric-btn:hover {
  border-color: rgba(251, 191, 36, 0.72);
  background: rgba(251, 191, 36, 0.12);
  transform: translateY(-1px);
}
.gv-metric-btn span {
  font-size: 9.8px;
  font-weight: 800;
  color: #fcd34d;
  line-height: 1.15;
}
.gv-metric-btn b {
  font-size: 11px;
  font-weight: 800;
  color: #e2e8f0;
  line-height: 1.15;
  white-space: nowrap;
}

.gv-wallet {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  flex-shrink: 0;
}
.gv-cur {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4.5px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.14);
  color: #f8fafc;
}
.gv-cur.gold { color: #fde047; border-color: rgba(250, 204, 21, 0.4); }
.gv-cur.gem { color: #7dd3fc; border-color: rgba(56, 189, 248, 0.4); }
.gv-cur.shell {
  cursor: pointer;
  color: #e0f2fe;
  background: rgba(14, 165, 233, 0.22);
  border-color: rgba(125, 211, 252, 0.55);
  transition: transform 0.12s ease, box-shadow 0.15s ease;
}
.gv-cur.shell:hover { transform: translateY(-1px); box-shadow: 0 4px 12px rgba(56, 189, 248, 0.3); }
.gv-cur.shell.ready {
  border-color: #34d399;
  box-shadow: 0 0 12px rgba(52, 211, 153, 0.36);
}
.gv-cur-dot {
  font-style: normal;
  font-size: 10px;
  font-weight: 900;
  padding: 1px 5px;
  border-radius: 999px;
  background: #34d399;
  color: #022c22;
}
.gv-cur.chest {
  cursor: pointer;
  color: #f1f5f9;
  border-color: rgba(251, 113, 133, 0.45);
  background: rgba(244, 63, 94, 0.18);
}

/* 2. Main 2-Column Cinema Layout */
.gv-shell {
  display: grid;
  grid-template-columns: 232px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
  min-width: 0;
}

/* Left Category Rail */
.gv-rail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 16px;
  background: linear-gradient(175deg, rgba(13, 21, 38, 0.94), rgba(8, 13, 26, 0.96));
  border: 1px solid rgba(148, 163, 184, 0.18);
  position: sticky;
  top: 0;
}
.gv-rail-label {
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.11em;
  color: #94a3b8;
  padding: 2px 4px;
}
.gv-rail-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.gv-wing-btn {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 9px 10px;
  border-radius: 13px;
  text-align: left;
  cursor: pointer;
  background: rgba(15, 23, 42, 0.72);
  border: 1.5px solid rgba(148, 163, 184, 0.16);
  color: #cbd5e1;
  transition: transform 0.14s ease, border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}
.gv-wing-btn:hover:not(.on) {
  border-color: color-mix(in srgb, var(--wc) 55%, rgba(255, 255, 255, 0.2));
  background: color-mix(in srgb, var(--wc) 11%, rgba(15, 23, 42, 0.9));
  transform: translateX(2px);
}
.gv-wing-btn.on {
  background:
    radial-gradient(circle at 12% 50%, color-mix(in srgb, var(--wc) 28%, transparent), transparent 65%),
    rgba(15, 23, 42, 0.96);
  border-color: var(--wc);
  color: #ffffff;
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--wc) 38%, transparent), 0 8px 20px rgba(2, 6, 23, 0.42);
}
.gv-wing-art {
  width: 44px;
  height: 44px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  overflow: hidden;
  padding: 2px;
  background: radial-gradient(circle, color-mix(in srgb, var(--wc) 22%, rgba(2, 6, 23, 0.85)), rgba(2, 6, 23, 0.94));
  border: 1px solid color-mix(in srgb, var(--wc) 36%, rgba(255, 255, 255, 0.1));
}
.gv-wing-art svg,
.gv-spot-mini-art svg,
.gv-pi-art svg,
.gv-gc-art svg {
  max-width: 100%;
  max-height: 100%;
}
.gv-wing-copy {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1;
}
.gv-wing-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.gv-wing-row b {
  font-size: 12.5px;
  font-weight: 900;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gv-wing-badge {
  font-style: normal;
  font-size: 9.5px;
  font-weight: 900;
  padding: 1.5px 6px;
  border-radius: 999px;
  flex-shrink: 0;
}
.gv-wing-badge.gold { background: linear-gradient(135deg, #fde047, #f59e0b); color: #1c1004; }
.gv-wing-badge.mint { background: linear-gradient(135deg, #34d399, #10b981); color: #022c22; }
.gv-wing-only {
  font-size: 9.5px;
  font-weight: 800;
  color: var(--wc);
  letter-spacing: 0.02em;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gv-wing-meter {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 1px;
}
.gv-wing-track {
  height: 4px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.22);
  overflow: hidden;
}
.gv-wing-track i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--wc), #fde047);
}
.gv-wing-meter small,
.gv-wing-sub {
  font-size: 10px;
  color: #94a3b8;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.gv-rail-tip {
  margin-top: 2px;
  padding: 9px 10px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(148, 163, 184, 0.14);
  font-size: 11px;
  line-height: 1.45;
  color: #94a3b8;
}
.gv-rail-tip b {
  display: block;
  color: #e2e8f0;
  margin-bottom: 3px;
  font-size: 11.2px;
}
.gv-rail-tip p { margin: 0; }
.gv-rail-tip p b { display: inline; color: #fde68a; font-size: inherit; }

/* Right Stage */
.gv-stage {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.gv-stage-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 15px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--wing-c) 14%, rgba(15, 23, 42, 0.94)), rgba(10, 16, 30, 0.94));
  border: 1px solid color-mix(in srgb, var(--wing-c) 42%, rgba(255, 255, 255, 0.1));
}
.gv-stage-title {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
  min-width: 0;
}
.gv-only-pill {
  display: inline-flex;
  align-items: center;
  padding: 3px 9px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.05em;
  background: color-mix(in srgb, var(--wing-c, #f59e0b) 20%, rgba(2, 6, 23, 0.8));
  border: 1px solid color-mix(in srgb, var(--wing-c, #f59e0b) 75%, #fff);
  color: #fffbeb;
}
.gv-stage-title h2 {
  margin: 0;
  font-size: 16px;
  font-weight: 900;
  color: #ffffff;
}
.gv-mode-switch {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.7);
  border: 1px solid rgba(148, 163, 184, 0.22);
}
.gv-mode-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6.5px 12px;
  border-radius: 9px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.14s ease;
}
.gv-mode-btn:hover:not(.on) { color: #f8fafc; background: rgba(255, 255, 255, 0.05); }
.gv-mode-btn.on {
  background: linear-gradient(135deg, var(--wing-c), color-mix(in srgb, var(--wing-c) 68%, #fff));
  color: #090d16;
  box-shadow: 0 4px 12px color-mix(in srgb, var(--wing-c) 35%, transparent);
}
.gv-mode-btn.is-shell.on {
  background: linear-gradient(135deg, #0ea5e9, #10b981);
  color: #021a1a;
  box-shadow: 0 4px 12px rgba(16, 185, 129, 0.35);
}
.gv-mode-badge {
  font-style: normal;
  font-size: 10px;
  font-weight: 900;
  padding: 1px 6px;
  border-radius: 999px;
  background: #34d399;
  color: #022c22;
}
.gv-mode-btn.on .gv-mode-badge {
  background: rgba(2, 6, 23, 0.85);
  color: #6ee7b7;
}
.gv-link-btn {
  padding: 6.5px 12px;
  border-radius: 10px;
  border: 1px solid rgba(52, 211, 153, 0.5);
  background: rgba(16, 185, 129, 0.16);
  color: #a7f3d0;
  font-size: 11.8px;
  font-weight: 800;
  cursor: pointer;
}
.gv-link-btn:hover { background: rgba(16, 185, 129, 0.28); color: #ffffff; }

/* Tier Selector Row (4 Tiers of the active category) */
.gv-gacha-flow {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
.gv-tier-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}
.gv-tier-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px;
  border-radius: 13px;
  cursor: pointer;
  text-align: left;
  background: rgba(13, 21, 38, 0.86);
  border: 1.5px solid rgba(148, 163, 184, 0.18);
  color: #e2e8f0;
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.15s ease, background 0.15s ease;
}
.gv-tier-card:hover:not(.on) {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--tc) 62%, rgba(255, 255, 255, 0.18));
}
.gv-tier-card.on {
  border-color: var(--tc);
  background: radial-gradient(circle at 20% 20%, color-mix(in srgb, var(--tc) 26%, transparent), rgba(13, 21, 38, 0.96) 75%);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--tc) 42%, transparent), 0 8px 18px var(--tg);
}
.gv-tier-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}
.gv-tier-badge {
  font-size: 9.8px;
  font-weight: 900;
  color: var(--tc);
  white-space: nowrap;
}
.gv-tier-res {
  font-size: 9.5px;
  font-weight: 800;
  padding: 1.5px 6px;
  border-radius: 999px;
  background: rgba(250, 204, 21, 0.14);
  color: #fde68a;
  border: 1px solid rgba(250, 204, 21, 0.28);
}
.gv-tier-mid {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.gv-tier-info {
  display: flex;
  flex-direction: column;
  gap: 1px;
  min-width: 0;
}
.gv-tier-info b {
  font-size: 12.2px;
  font-weight: 900;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gv-tier-range {
  font-size: 10.2px;
  font-weight: 800;
}
.gv-tier-price {
  font-style: normal;
  font-size: 11px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}
.gv-tier-price.gold { color: #fde047; }
.gv-tier-price.gem { color: #7dd3fc; }

/* Hero Gacha Showcase Stage */
.gv-hero {
  display: grid;
  grid-template-columns: minmax(250px, 0.96fr) minmax(0, 1.15fr);
  gap: 14px;
  padding: 14px;
  border-radius: 18px;
  border: 1.5px solid color-mix(in srgb, var(--tc, #34d399) 55%, rgba(255, 255, 255, 0.14));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12), 0 14px 32px rgba(2, 6, 23, 0.5);
  position: relative;
  overflow: hidden;
}
.gv-hero.tier-bait {
  --tc: #34d399;
  --tg: rgba(52, 211, 153, 0.34);
  background:
    radial-gradient(circle at 22% 36%, rgba(52, 211, 153, 0.28), transparent 55%),
    linear-gradient(145deg, rgba(6, 52, 42, 0.84), rgba(11, 19, 34, 0.95));
}
.gv-hero-visual {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 14px;
  background: rgba(2, 6, 23, 0.45);
  border: 1px solid rgba(255, 255, 255, 0.08);
  min-width: 0;
}
.gv-hero-ribbon {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  font-weight: 800;
  color: #f8fafc;
}
.gv-hero-ribbon i { font-style: normal; opacity: 0.45; }
.gv-no-mythic {
  font-style: normal;
  font-size: 9.8px;
  padding: 1.5px 7px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.2);
  color: #cbd5e1;
  border: 1px solid rgba(148, 163, 184, 0.35);
}
.gv-floor-tag {
  font-style: normal;
  font-size: 9.8px;
  padding: 1.5px 7px;
  border-radius: 999px;
  background: rgba(52, 211, 153, 0.18);
  color: #6ee7b7;
  border: 1px solid rgba(52, 211, 153, 0.45);
}

.gv-chest-pedestal {
  position: relative;
  display: grid;
  place-items: center;
  padding: 4px 0;
}
.gv-pedestal-ring {
  position: absolute;
  width: 116px;
  height: 24px;
  bottom: 4px;
  border-radius: 50%;
  background: radial-gradient(ellipse, color-mix(in srgb, var(--tc, #f59e0b) 55%, transparent), transparent 72%);
  filter: blur(4px);
}
.gv-chest-svg { display: block; flex-shrink: 0; }
.gv-chest-svg.is-float {
  animation: gvChestFloat 3.1s ease-in-out infinite;
  filter: drop-shadow(0 12px 18px rgba(2, 6, 23, 0.6));
}
@keyframes gvChestFloat {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-6px); }
}

.gv-spotlight-box {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.gv-spotlight-k {
  font-size: 10.2px;
  font-weight: 800;
  color: #cbd5e1;
  text-align: center;
}
.gv-spotlight-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.gv-spotlight-grid.cols-3 {
  grid-template-columns: repeat(3, minmax(0, 1fr));
}
.gv-spot-mini {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  padding: 6px 6px 7px;
  border-radius: 10px;
  background: radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--rc) 20%, transparent), rgba(15, 23, 42, 0.85) 75%);
  border: 1px solid color-mix(in srgb, var(--rc) 45%, rgba(255, 255, 255, 0.1));
  min-width: 0;
  transition: transform 0.14s ease, border-color 0.14s ease;
}
.gv-spot-mini:hover {
  transform: translateY(-2px);
  border-color: var(--rc);
}
.gv-spot-mini.owned {
  border-color: rgba(52, 211, 153, 0.6);
}
.gv-spot-mini-top {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 9.2px;
  font-weight: 900;
}
.gv-spot-mini-top i {
  font-style: normal;
  color: #34d399;
  font-weight: 900;
}
.gv-spot-mini-top small {
  color: #cbd5e1;
  font-weight: 800;
}
.gv-spot-mini-art {
  height: 36px;
  display: grid;
  place-items: center;
}
.gv-spot-mini-name {
  font-size: 10.2px;
  font-weight: 800;
  color: #f8fafc;
  max-width: 100%;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Right Hero Panel */
.gv-hero-panel {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
}
.gv-hero-head h3 {
  margin: 0 0 4px;
  font-size: 18px;
  font-weight: 900;
  color: #ffffff;
  line-height: 1.2;
}
.gv-hero-head p {
  margin: 0;
  font-size: 12px;
  color: #cbd5e1;
  line-height: 1.45;
}

.gv-drop-trio {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}
.gv-drop-tile {
  display: flex;
  flex-direction: column;
  gap: 3px;
  padding: 8px 9px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(148, 163, 184, 0.18);
  min-width: 0;
}
.gv-drop-tile.gear { border-color: color-mix(in srgb, var(--wing-c) 46%, rgba(255, 255, 255, 0.1)); }
.gv-drop-tile.shell { border-color: rgba(56, 189, 248, 0.42); }
.gv-drop-tile.repair { border-color: rgba(52, 211, 153, 0.42); }
.gv-dt-k {
  font-size: 9.8px;
  font-weight: 800;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gv-drop-tile b {
  font-size: 12.2px;
  font-weight: 900;
  color: #f8fafc;
}
.gv-drop-tile small {
  font-size: 10.2px;
  color: #cbd5e1;
  line-height: 1.25;
}

/* Pure RNG Rate Breakdown Card */
.gv-rng-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 9px 11px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.58);
  border: 1px solid color-mix(in srgb, var(--wing-c) 42%, rgba(255, 255, 255, 0.12));
}
.gv-rng-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11.4px;
  font-weight: 800;
  color: #e2e8f0;
}
.gv-rng-total {
  font-style: normal;
  font-size: 10.6px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.14);
  color: #bae6fd;
}
.gv-rng-total b { color: #fde047; font-variant-numeric: tabular-nums; }
.gv-rng-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.gv-rng-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.9);
  border: 1px solid color-mix(in srgb, var(--rc, #38bdf8) 45%, rgba(148, 163, 184, 0.25));
  font-size: 10.6px;
  font-weight: 800;
  color: #f8fafc;
  cursor: pointer;
  transition: transform 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}
.gv-rng-pill:hover,
.gv-rng-pill.on {
  transform: translateY(-1px);
  border-color: var(--rc, #fde047);
  background: color-mix(in srgb, var(--rc, #38bdf8) 20%, rgba(15, 23, 42, 0.95));
}
.gv-rng-pill b { font-variant-numeric: tabular-nums; }
.gv-rng-pill.is-shell {
  cursor: default;
  border-color: rgba(56, 189, 248, 0.35);
  color: #bae6fd;
}
.gv-rng-pill.is-shell:hover { transform: none; }
.gv-rng-note {
  font-size: 10.2px;
  color: #94a3b8;
  line-height: 1.3;
}

/* Pull Buttons */
.gv-pull-dock {
  display: flex;
  flex-direction: column;
  gap: 7px;
}
.gv-pull-btns {
  display: grid;
  grid-template-columns: 1fr 1.25fr;
  gap: 8px;
}
.gv-bait-actions {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.gv-pull-btn {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 10px 12px;
  border-radius: 13px;
  border: 1.5px solid rgba(255, 255, 255, 0.22);
  cursor: pointer;
  color: #ffffff;
  transition: transform 0.13s ease, filter 0.14s ease, box-shadow 0.15s ease;
}
.gv-pull-btn.compact {
  flex-direction: row;
  padding: 9px 14px;
  font-size: 12.5px;
  font-weight: 900;
}
.gv-pull-btn span {
  font-size: 11.5px;
  font-weight: 800;
  opacity: 0.94;
}
.gv-pull-btn b {
  font-size: 13.5px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}
.gv-pull-btn:hover:not(:disabled) {
  transform: translateY(-1.5px);
  filter: brightness(1.08);
}
.gv-pull-btn.tier-wood {
  background: linear-gradient(135deg, #f59e0b, #b45309);
  border-color: #fde68a;
  color: #1c1004;
  box-shadow: 0 6px 16px rgba(245, 158, 11, 0.3);
}
.gv-pull-btn.tier-silver {
  background: linear-gradient(135deg, #38bdf8, #0284c7);
  border-color: #bae6fd;
  color: #031525;
  box-shadow: 0 6px 16px rgba(56, 189, 248, 0.32);
}
.gv-pull-btn.tier-gold {
  background: linear-gradient(135deg, #a855f7, #6d28d9);
  border-color: #e9d5ff;
  color: #ffffff;
  box-shadow: 0 6px 18px rgba(168, 85, 247, 0.38);
}
.gv-pull-btn.tier-mythic {
  background: linear-gradient(135deg, #f43f5e, #c026d3, #f59e0b);
  border-color: #fef08a;
  color: #ffffff;
  box-shadow: 0 8px 22px rgba(244, 63, 94, 0.42);
}
.gv-pull-btn.tier-bait {
  background: linear-gradient(135deg, #34d399, #059669);
  border-color: #a7f3d0;
  color: #022c22;
  box-shadow: 0 6px 16px rgba(16, 185, 129, 0.3);
}
.gv-pull-btn.shortfall {
  background: rgba(30, 41, 59, 0.72);
  border-color: rgba(148, 163, 184, 0.22);
  color: #94a3b8;
  cursor: not-allowed;
  box-shadow: none;
}

.gv-pull-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 11px;
  color: #94a3b8;
}
.gv-fast-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  font-weight: 700;
  color: #cbd5e1;
}
.gv-fast-check input { accent-color: var(--wing-c); cursor: pointer; }
.gv-pool-progress b { color: #fde68a; }

/* 3. Transparent Drop Pool & Rates Inspector */
.gv-pool-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 16px;
  background: rgba(11, 18, 33, 0.9);
  border: 1px solid rgba(148, 163, 184, 0.18);
}
.gv-pool-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.gv-pool-tabs {
  display: inline-flex;
  gap: 6px;
  flex-wrap: wrap;
}
.gv-pool-tab {
  padding: 6px 11px;
  border-radius: 10px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.72);
  color: #94a3b8;
  font-size: 11.8px;
  font-weight: 800;
  cursor: pointer;
}
.gv-pool-tab.on {
  background: color-mix(in srgb, var(--wing-c) 18%, rgba(15, 23, 42, 0.96));
  border-color: color-mix(in srgb, var(--wing-c) 70%, #fff);
  color: #ffffff;
}
.gv-pool-note {
  font-size: 11.2px;
  color: #94a3b8;
  font-weight: 700;
}
.gv-pool-callout {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 11px;
  border-radius: 11px;
  background: rgba(30, 41, 59, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.22);
  font-size: 11.4px;
  color: #cbd5e1;
  line-height: 1.4;
}
.gv-pool-callout b { color: #fef08a; }

.gv-pool-groups {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.gv-rar-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.66);
  border: 1px solid color-mix(in srgb, var(--rc) 32%, rgba(255, 255, 255, 0.08));
}
.gv-rar-group.is-hi {
  border-color: var(--rc);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--rc) 45%, transparent), 0 0 20px color-mix(in srgb, var(--rc) 24%, transparent);
}
.gv-rar-group-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.gv-rg-left {
  display: flex;
  align-items: center;
  gap: 8px;
}
.gv-rar-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2.5px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 900;
  border: 1px solid;
  background: rgba(2, 6, 23, 0.68);
}
.gv-rar-pill.sm { padding: 2px 7px; font-size: 10.2px; }
.gv-rar-pill i {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  display: inline-block;
}
.gv-rg-owned {
  font-size: 11px;
  font-weight: 700;
  color: #94a3b8;
}
.gv-rg-rates {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 11px;
  color: #cbd5e1;
}
.gv-rg-rates b { color: #f8fafc; font-variant-numeric: tabular-nums; }

.gv-pool-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
  gap: 7px;
}
.gv-pool-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(148, 163, 184, 0.16);
  min-width: 0;
  transition: border-color 0.13s ease, background 0.13s ease;
}
.gv-pool-item:hover {
  border-color: color-mix(in srgb, var(--rc) 70%, #fff);
  background: rgba(15, 23, 42, 0.92);
}
.gv-pool-item.owned {
  border-color: rgba(52, 211, 153, 0.42);
  background: rgba(6, 78, 59, 0.22);
}
.gv-pi-art {
  width: 68px;
  height: 36px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  overflow: hidden;
  background: radial-gradient(circle, color-mix(in srgb, var(--rc) 18%, transparent), rgba(15, 23, 42, 0.72) 78%);
}
.gv-pi-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
  flex: 1;
}
.gv-pi-copy b {
  font-size: 11.2px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gv-pi-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  font-size: 9.8px;
}
.gv-pi-meta span { color: #94a3b8; font-weight: 700; }
.gv-pi-meta em { font-style: normal; font-weight: 900; }
.gv-pi-meta em.ok { color: #34d399; }
.gv-pi-meta em.sh { color: #7dd3fc; cursor: pointer; text-decoration: underline; }
.gv-pi-meta em.ex { color: #fbbf24; }

/* Rates Panel */
.gv-rates-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.gv-rate-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px 12px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.gv-rate-panel.wide { grid-column: 1 / -1; }
.gv-rate-panel h4 { margin: 0; font-size: 12.8px; font-weight: 900; color: #f8fafc; }
.gv-rate-panel p { margin: 0; font-size: 11.2px; color: #94a3b8; line-height: 1.4; }
.gv-bar-list { display: flex; flex-direction: column; gap: 6px; }
.gv-bar-row {
  display: grid;
  grid-template-columns: 115px minmax(0, 1fr) 44px;
  align-items: center;
  gap: 8px;
  font-size: 11.4px;
}
.gv-bar-k { font-weight: 800; color: #e2e8f0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gv-bar-k.max { color: #fde047; }
.gv-bar-row b { text-align: right; font-variant-numeric: tabular-nums; color: #f8fafc; }
.gv-bar-track {
  height: 8px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.72);
  overflow: hidden;
}
.gv-bar-track.sm { height: 5px; flex: 1; }
.gv-bar-track i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #0ea5e9, #38bdf8);
}
.gv-bar-track i.max { background: linear-gradient(90deg, #f59e0b, #fde047); }

.gv-dup-chips {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 6px;
}
.gv-dup-chip {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  padding: 7px 6px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.6);
  border: 1px solid;
}
.gv-dup-chip span { font-size: 10.5px; font-weight: 900; }
.gv-dup-chip b { font-size: 12px; font-weight: 900; color: #e0f2fe; }

/* Bait Result Tray + 10-Bait Grid */
.gv-bait-result {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(15, 23, 42, 0.92));
  border: 1.5px solid rgba(52, 211, 153, 0.6);
}
.gv-br-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12.2px;
  color: #a7f3d0;
}
.gv-br-close {
  border: 1px solid rgba(148, 163, 184, 0.3);
  background: rgba(2, 6, 23, 0.5);
  color: #cbd5e1;
  border-radius: 8px;
  padding: 2px 8px;
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.gv-br-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}
.gv-br-chip {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 10px;
  border-radius: 10px;
  border: 1px solid;
}
.gv-br-chip > div {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
}
.gv-br-chip b { font-size: 11.2px; color: #ffffff; }
.gv-br-chip span { font-size: 10.2px; font-weight: 900; }

.gv-bait-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(196px, 1fr));
  gap: 8px;
}
.gv-bait-card {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 10px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid color-mix(in srgb, var(--rc) 34%, rgba(255, 255, 255, 0.08));
}
.gv-bc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.gv-bc-rate { font-size: 12px; font-weight: 900; font-variant-numeric: tabular-nums; }
.gv-bc-mid {
  display: flex;
  align-items: center;
  gap: 9px;
}
.gv-bc-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.gv-bc-copy b {
  font-size: 11.8px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gv-bc-copy small { font-size: 10.4px; color: #94a3b8; font-weight: 700; }
.gv-bc-foot {
  display: flex;
  align-items: center;
  gap: 8px;
}
.gv-bc-stock {
  font-size: 10.4px;
  font-weight: 800;
  color: #cbd5e1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

/* B. Exchange & Collection View */
.gv-exchange-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.gv-ex-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.16), rgba(15, 23, 42, 0.92));
  border: 1px solid rgba(56, 189, 248, 0.4);
}
.gv-ex-banner-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.gv-ex-banner-left > div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.gv-ex-banner-left b { font-size: 13px; font-weight: 900; color: #f8fafc; }
.gv-ex-banner-left span { font-size: 11.5px; color: #cbd5e1; }
.gv-ex-banner-left span b { font-size: inherit; color: #7dd3fc; }
.gv-ex-go-gacha {
  padding: 7.5px 13px;
  border-radius: 10px;
  border: 1px solid color-mix(in srgb, var(--wing-c) 75%, #fff);
  background: linear-gradient(135deg, var(--wing-c), color-mix(in srgb, var(--wing-c) 65%, #fff));
  color: #090d16;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
}
.gv-ex-go-gacha:hover { filter: brightness(1.08); }

.gv-filter-bar {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 9px 11px;
  border-radius: 13px;
  background: rgba(11, 18, 33, 0.84);
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.gv-filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.gv-pills {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.gv-pill {
  padding: 5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.78);
  color: #cbd5e1;
  font-size: 11.2px;
  font-weight: 800;
  cursor: pointer;
  transition: all 0.12s ease;
}
.gv-pill.sm { padding: 3.5px 9px; font-size: 10.6px; }
.gv-pill:hover:not(.on) { border-color: rgba(255, 255, 255, 0.35); color: #ffffff; }
.gv-pill.on {
  background: linear-gradient(135deg, #0ea5e9, #10b981);
  border-color: #6ee7b7;
  color: #021a1a;
}
.gv-pill.is-shell:not(.on) {
  border-color: rgba(56, 189, 248, 0.42);
  color: #bae6fd;
}
.gv-search-wrap {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 190px;
  flex: 0 1 220px;
}
.gv-search-input {
  width: 100%;
  padding: 5.5px 26px 5.5px 10px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(2, 6, 23, 0.72);
  color: #f8fafc;
  font-size: 11.5px;
  outline: none;
}
.gv-search-input:focus { border-color: var(--wing-c); }
.gv-search-clear {
  position: absolute;
  right: 7px;
  border: none;
  background: transparent;
  color: #94a3b8;
  cursor: pointer;
  font-size: 11px;
}
.gv-count-chip {
  font-size: 11px;
  font-weight: 800;
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.9);
  border: 1px solid rgba(56, 189, 248, 0.32);
  color: #7dd3fc;
}
.gv-empty {
  padding: 32px 16px;
  text-align: center;
  color: #94a3b8;
  font-size: 13px;
  font-weight: 700;
  border-radius: 14px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px dashed rgba(148, 163, 184, 0.24);
}

.gv-card-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 10px;
}
.gv-gear-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 14px;
  background: linear-gradient(170deg, rgba(16, 25, 44, 0.94), rgba(9, 14, 27, 0.96));
  border: 1.5px solid color-mix(in srgb, var(--rc) 32%, rgba(255, 255, 255, 0.1));
  transition: transform 0.14s ease, border-color 0.14s ease, box-shadow 0.14s ease;
}
.gv-gear-card:hover {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--rc) 75%, #fff);
  box-shadow: 0 10px 22px rgba(2, 6, 23, 0.45);
}
.gv-gear-card.equipped {
  border-color: #34d399;
  box-shadow: 0 0 0 1px rgba(52, 211, 153, 0.35), 0 8px 20px rgba(16, 185, 129, 0.22);
}
.gv-gear-card.can-claim {
  border-color: #38bdf8;
  box-shadow: 0 0 16px rgba(56, 189, 248, 0.24);
}
.gv-gc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.gv-gc-tag {
  font-size: 10px;
  font-weight: 900;
  padding: 2px 7px;
  border-radius: 999px;
  white-space: nowrap;
}
.gv-gc-tag.using { background: rgba(16, 185, 129, 0.22); color: #6ee7b7; border: 1px solid rgba(52, 211, 153, 0.55); }
.gv-gc-tag.own { background: rgba(250, 204, 21, 0.14); color: #fde68a; border: 1px solid rgba(250, 204, 21, 0.38); }
.gv-gc-tag.shell { background: rgba(14, 165, 233, 0.18); color: #bae6fd; border: 1px solid rgba(56, 189, 248, 0.42); }
.gv-gc-tag.ready { background: linear-gradient(135deg, #34d399, #0ea5e9); color: #021a1a; }
.gv-gc-tag.excl { background: rgba(244, 63, 94, 0.2); color: #fda4af; border: 1px solid rgba(251, 113, 133, 0.48); }
.gv-gc-tag.forge { background: rgba(168, 85, 247, 0.22); color: #e9d5ff; border: 1px solid rgba(192, 132, 252, 0.5); }

.gv-gc-art {
  height: 74px;
  border-radius: 11px;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--rc) 20%, transparent), rgba(2, 6, 23, 0.7) 75%);
  border: 1px solid rgba(255, 255, 255, 0.06);
}
.gv-gc-name {
  margin: 0;
  font-size: 12.6px;
  font-weight: 900;
  color: #ffffff;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.gv-gc-stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 5px;
}
.gv-gc-stats > div {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 5px 4px;
  border-radius: 8px;
  background: rgba(2, 6, 23, 0.52);
  border: 1px solid rgba(148, 163, 184, 0.12);
}
.gv-gc-stats span { font-size: 9.5px; color: #94a3b8; font-weight: 700; }
.gv-gc-stats b { font-size: 11px; font-weight: 900; font-variant-numeric: tabular-nums; }
.c-amber { color: #fbbf24; }
.c-mint { color: #34d399; }
.c-sky { color: #38bdf8; }
.c-violet { color: #c084fc; }

.gv-shell-bar {
  height: 4px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.2);
  overflow: hidden;
}
.gv-shell-bar i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: #38bdf8;
}
.gv-shell-bar i.ready { background: linear-gradient(90deg, #34d399, #fde047); }

.gv-gc-foot {
  display: flex;
  gap: 6px;
  margin-top: auto;
}
.gv-btn {
  flex: 1;
  padding: 7.5px 10px;
  border-radius: 10px;
  border: 1px solid transparent;
  font-size: 11.8px;
  font-weight: 900;
  cursor: pointer;
  transition: filter 0.12s ease, transform 0.12s ease;
}
.gv-btn:hover:not(:disabled) { filter: brightness(1.08); }
.gv-btn.primary { background: linear-gradient(135deg, #22d3ee, #0ea5e9); color: #031525; }
.gv-btn.active { background: rgba(16, 185, 129, 0.2); border-color: rgba(52, 211, 153, 0.5); color: #6ee7b7; cursor: default; }
.gv-btn.shell-cta { background: linear-gradient(135deg, #34d399, #0ea5e9); color: #021a1a; }
.gv-btn.short { background: rgba(30, 41, 59, 0.72); border-color: rgba(148, 163, 184, 0.22); color: #94a3b8; cursor: not-allowed; }
.gv-btn.excl { background: linear-gradient(135deg, rgba(190, 24, 93, 0.78), rgba(109, 40, 217, 0.82)); border-color: rgba(244, 114, 182, 0.55); color: #ffffff; }
.gv-btn.forge { background: linear-gradient(135deg, #a855f7, #6d28d9); color: #ffffff; }
.gv-btn.icon {
  flex: 0 0 auto;
  padding: 7.5px 10px;
  background: rgba(245, 158, 11, 0.2);
  border-color: rgba(251, 191, 36, 0.5);
  color: #fde68a;
}

/* 3. Anti-Misclick Confirm Dialog */
.gv-confirm-backdrop {
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(2, 6, 23, 0.78);
  backdrop-filter: blur(6px);
  display: grid;
  place-items: center;
  padding: 14px;
}
.gv-confirm-modal {
  width: min(440px, 100%);
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px;
  border-radius: 18px;
  background: linear-gradient(165deg, rgba(16, 24, 42, 0.98), rgba(8, 13, 25, 0.98));
  border: 1.5px solid color-mix(in srgb, var(--wc, #f59e0b) 65%, #fff);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
}
.gv-confirm-head { display: flex; flex-direction: column; align-items: flex-start; gap: 6px; }
.gv-confirm-head h3 { margin: 0; font-size: 16.5px; font-weight: 900; color: #ffffff; }
.gv-confirm-body { display: flex; align-items: center; gap: 12px; }
.gv-confirm-art {
  width: 82px;
  height: 82px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  flex-shrink: 0;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.gv-confirm-copy { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.gv-confirm-copy h4 { margin: 0; font-size: 14.5px; font-weight: 900; color: #ffffff; }
.gv-confirm-qty { font-size: 12px; color: #cbd5e1; }
.gv-confirm-qty b { color: #fde047; }
.gv-confirm-copy p {
  margin: 0;
  font-size: 11.4px;
  color: #fde68a;
  line-height: 1.4;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(245, 158, 11, 0.28);
}
.gv-confirm-ledger {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  padding: 9px 10px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.16);
}
.gv-confirm-ledger > div { display: flex; flex-direction: column; align-items: center; gap: 2px; }
.gv-confirm-ledger span { font-size: 10.2px; color: #94a3b8; font-weight: 700; }
.gv-confirm-ledger b { font-size: 12.8px; font-weight: 900; font-variant-numeric: tabular-nums; }
.gv-confirm-actions {
  display: grid;
  grid-template-columns: 0.85fr 1.35fr;
  gap: 8px;
}

/* 4. BoxOpening Reveal Modal Support Styles */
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
.fs-rar {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 900;
  border: 1px solid;
  background: rgba(2, 6, 23, 0.72);
}
.fs-act {
  border-radius: 10px;
  border: 1px solid transparent;
  font-size: 12px;
  font-weight: 900;
  cursor: pointer;
}
.fs-act.primary { background: linear-gradient(135deg, #22d3ee, #0ea5e9); color: #031525; }
.fs-act.active { background: rgba(16, 185, 129, 0.22); border-color: rgba(52, 211, 153, 0.5); color: #6ee7b7; cursor: default; }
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

/* Responsive */
@media (max-width: 960px) {
  .gv-shell {
    grid-template-columns: minmax(0, 1fr);
  }
  .gv-rail {
    position: static;
    padding: 8px;
  }
  .gv-rail-list {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 6px;
  }
  .gv-rail-tip { display: none; }
  .gv-wing-btn {
    padding: 7px 8px;
    gap: 7px;
  }
  .gv-wing-art { width: 34px; height: 34px; }
  .gv-hero { grid-template-columns: minmax(0, 1fr); }
  .gv-rates-grid { grid-template-columns: minmax(0, 1fr); }
}

@media (max-width: 680px) {
  .gv-top-left {
    flex-wrap: wrap;
  }
  .gv-top-metrics {
    width: 100%;
  }
  .gv-metric-pill,
  .gv-metric-btn {
    flex: 1;
    min-width: 0;
  }
  .gv-rail-list {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .gv-tier-row {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .gv-drop-trio {
    grid-template-columns: minmax(0, 1fr);
  }
  .gv-bait-actions {
    grid-template-columns: minmax(0, 1fr);
  }
  .gv-dup-chips {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .gv-spotlight-grid.cols-3 {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .gv-card-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .gv-pool-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .gv-bar-row {
    grid-template-columns: 92px minmax(0, 1fr) 40px;
  }
  .fs-gacha-modal { padding: 12px 10px; }
  .fs-gacha-shell-card.mini { width: 100%; min-width: 0; min-height: 92px; }
  .fs-gacha-shell-card.single { width: min(224px, 100%); }
}

@media (max-width: 440px) {
  .gv-card-grid { grid-template-columns: minmax(0, 1fr); }
  .gv-pull-btns { grid-template-columns: minmax(0, 1fr); }
}
`;
