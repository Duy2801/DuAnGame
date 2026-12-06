import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { BobberVisual, ReelVisual, RodVisual } from '../art/fishingVisuals';
import { getActiveDailyEventBuff } from '../game/config/dailyEvents';
import {
  BASE_BOBBER_DURABILITY,
  BASE_REEL_DURABILITY,
  BASE_ROD_DURABILITY,
  BOBBER_CATCH_DURABILITY_WEAR,
  CATCH_DURABILITY_WEAR,
  GACHA_REPAIR_DROP_BY_TIER,
  LINE_SNAP_DURABILITY_WEAR,
  MAX_ROD_UPGRADE,
  REEL_CATCH_DURABILITY_WEAR,
  ROD_FAMILY_LIST,
  ROD_MATERIAL_BY_ID,
  ROD_SHOP_ITEMS,
  ROD_UPGRADE_CAP_BY_RARITY,
  calcRodMaxDurability,
  calcRodUpgradeBonuses,
  getBobberRepairQuote,
  getReelRepairQuote,
  getRodFamily,
  getRodRepairQuote,
  getRodUpgradeRecipe,
  type RepairRequirement,
  type RodMaterialDef,
  type RodMaterialId,
  type RodShopCategory,
} from '../game/config/rodUpgrade';
import { RARITY_COLOR, RARITY_NAME, ROD_BY_ID, RODS, type RodRarity } from '../game/config/shops';
import { BOBBER_BY_ID, REEL_BY_ID } from '../game/config/tackle';
import {
  buyRodMaterial,
  getBobberStatus,
  getReelStatus,
  getRodMaterialCount,
  getRodMaterialDailyLimitInfo,
  getRodStatus,
  quickBuyMissingForUpgrade,
  repairBobber,
  repairReel,
  repairRod,
  upgradeRod,
} from '../game/logic/rodUpgrade';
import { equipBobber, equipReel, equipRod } from '../game/logic/life';
import { fmt } from '../game/utils';
import { pushAllDebounced } from '../services/online';
import { useGame } from '../store';
import { sfx } from '../world/sfx';

export type RodWorkshopTab = 'upgrade' | 'tackle' | 'shop' | 'guide';

const RARITY_ORDER: Record<RodRarity, number> = {
  N: 0,
  R: 1,
  SR: 2,
  SSR: 3,
  UR: 4,
  MYTHIC: 5,
};

function persistWorkshop() {
  useGame.getState().saveNow();
  pushAllDebounced();
}

function fmtPct1(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

/** Biểu tượng SVG vẽ tay riêng cho 13 loại Nhiên Liệu, Vật Liệu & Dụng Cụ Cần Câu */
function MaterialArtSvg({ id, size = 38 }: { id: RodMaterialId; size?: number }) {
  switch (id) {
    case 'fuel_resin':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="17" y="6" width="14" height="6" rx="2" fill="#854d0e" stroke="#fef08a" strokeWidth="1.5" />
          <path
            d="M19 12h10l7 12.5A12 12 0 0 1 25.5 42h-3A12 12 0 0 1 12 24.5L19 12Z"
            fill="url(#mResinG)"
            stroke="#86efac"
            strokeWidth="1.8"
          />
          <path d="M16 26c3-2 7 2 11 0s5-1 5 2a9 9 0 0 1-9 9h-2a8 8 0 0 1-5-11Z" fill="#facc15" opacity="0.88" />
          <path d="M23 19c-2 2.5-3 5-2 7.5" stroke="#ecfdf5" strokeWidth="2" strokeLinecap="round" opacity="0.7" />
          <defs>
            <linearGradient id="mResinG" x1="14" y1="12" x2="34" y2="42" gradientUnits="userSpaceOnUse">
              <stop stopColor="#22c55e" />
              <stop offset="1" stopColor="#14532d" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'fuel_gear_oil':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="12" y="13" width="24" height="28" rx="5" fill="url(#mOilG)" stroke="#93c5fd" strokeWidth="1.8" />
          <path d="M18 13V8h12v5" stroke="#bfdbfe" strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="29" y="9" width="7" height="4" rx="1.5" fill="#60a5fa" />
          <circle cx="24" cy="27" r="6.2" fill="#0f172a" stroke="#60a5fa" strokeWidth="2" />
          <circle cx="24" cy="27" r="2.2" fill="#bae6fd" />
          <path d="M24 19v2M24 33v2M16 27h2M30 27h2" stroke="#93c5fd" strokeWidth="2" strokeLinecap="round" />
          <defs>
            <linearGradient id="mOilG" x1="12" y1="13" x2="36" y2="41" gradientUnits="userSpaceOnUse">
              <stop stopColor="#2563eb" />
              <stop offset="1" stopColor="#1e3a8a" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'fuel_abyss_oil':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path d="M24 6c6 9 13 15.5 13 23a13 13 0 1 1-26 0c0-7.5 7-14 13-23Z" fill="url(#mAbyssG)" stroke="#67e8f9" strokeWidth="1.8" />
          <path d="M17 30c2.5-2.5 5.5 2.5 8 0s5.5 1.5 6 0" stroke="#e0f2fe" strokeWidth="2" strokeLinecap="round" />
          <circle cx="20" cy="22" r="2" fill="#cffafe" opacity="0.9" />
          <circle cx="28" cy="34" r="1.6" fill="#a5f3fc" opacity="0.85" />
          <defs>
            <linearGradient id="mAbyssG" x1="14" y1="8" x2="34" y2="42" gradientUnits="userSpaceOnUse">
              <stop stopColor="#22d3ee" />
              <stop offset="0.55" stopColor="#0284c7" />
              <stop offset="1" stopColor="#0f172a" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'fuel_dragon_fire':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path
            d="M25 6c5 6 12 12 11 22a12 12 0 1 1-24 0c0-5.8 3.2-10.5 6.8-14.2-.2 3.2 1.2 4.8 2.4 5.4.6-4.5 1.8-9.2 3.8-13.2Z"
            fill="url(#mFireG)"
            stroke="#fed7aa"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M24 22c3 3 5 6.2 4.5 10a5 5 0 1 1-9.8-1.4c.5-3.4 2.5-6 5.3-8.6Z" fill="#fef08a" />
          <defs>
            <linearGradient id="mFireG" x1="16" y1="8" x2="32" y2="41" gradientUnits="userSpaceOnUse">
              <stop stopColor="#fb923c" />
              <stop offset="0.55" stopColor="#ef4444" />
              <stop offset="1" stopColor="#7c2d12" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'fuel_astral_ether':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="14" fill="url(#mAstG)" stroke="#e9d5ff" strokeWidth="1.8" />
          <ellipse cx="24" cy="24" rx="19" ry="6.5" transform="rotate(-22 24 24)" stroke="#c084fc" strokeWidth="1.8" opacity="0.9" />
          <path d="M24 14l2.1 6.2L32 22l-5.9 1.8L24 30l-2.1-6.2L16 22l5.9-1.8L24 14Z" fill="#fef9c3" />
          <defs>
            <radialGradient id="mAstG" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(20 19) rotate(45) scale(22)">
              <stop stopColor="#d8b4fe" />
              <stop offset="0.5" stopColor="#7e22ce" />
              <stop offset="1" stopColor="#1e1b4b" />
            </radialGradient>
          </defs>
        </svg>
      );
    case 'mat_wax':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path d="M24 7 38 15v18L24 41 10 33V15l14-8Z" fill="url(#mWaxG)" stroke="#fef08a" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M24 7v16m14-8-14 8-14-8" stroke="#fef9c3" strokeWidth="1.5" opacity="0.7" />
          <defs>
            <linearGradient id="mWaxG" x1="12" y1="8" x2="36" y2="40" gradientUnits="userSpaceOnUse">
              <stop stopColor="#fde047" />
              <stop offset="1" stopColor="#ca8a04" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'mat_carbon_fiber':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="9" y="9" width="30" height="30" rx="7" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.8" />
          <path d="M13 21l8-8M13 31l18-18M17 35l18-18M27 35l8-8" stroke="#38bdf8" strokeWidth="2.4" strokeLinecap="round" opacity="0.85" />
          <path d="M13 27l8 8M13 17l18 18M17 13l18 18" stroke="#94a3b8" strokeWidth="1.4" strokeLinecap="round" opacity="0.45" />
        </svg>
      );
    case 'mat_titanium_ring':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="14" stroke="url(#mRingG)" strokeWidth="6" />
          <circle cx="24" cy="24" r="14" stroke="#f3e8ff" strokeWidth="1.2" opacity="0.75" />
          <path d="M24 8v4M36 16l-3 2" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          <defs>
            <linearGradient id="mRingG" x1="10" y1="10" x2="38" y2="38" gradientUnits="userSpaceOnUse">
              <stop stopColor="#e9d5ff" />
              <stop offset="0.5" stopColor="#a855f7" />
              <stop offset="1" stopColor="#4c1d95" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'mat_dragon_scale':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path d="M24 6c11 4 15 13 13 24-2 6-7 10-13 12-6-2-11-6-13-12C9 19 13 10 24 6Z" fill="url(#mScaleG)" stroke="#fde68a" strokeWidth="1.8" />
          <path d="M24 12v25M17 18c2.2 2.5 4.8 3.8 7 4 2.2-.2 4.8-1.5 7-4M16 27c2.5 2.4 5.2 3.6 8 3.8 2.8-.2 5.5-1.4 8-3.8" stroke="#fef3c7" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
          <defs>
            <linearGradient id="mScaleG" x1="12" y1="6" x2="36" y2="42" gradientUnits="userSpaceOnUse">
              <stop stopColor="#fbbf24" />
              <stop offset="0.55" stopColor="#d97706" />
              <stop offset="1" stopColor="#7c2d12" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'mat_star_crystal':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path d="M24 5 35 19 24 43 13 19 24 5Z" fill="url(#mStarG)" stroke="#fecdd3" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M24 5v38M13 19h22" stroke="#fff1f2" strokeWidth="1.4" opacity="0.7" />
          <circle cx="35" cy="11" r="2.2" fill="#fde047" />
          <defs>
            <linearGradient id="mStarG" x1="13" y1="6" x2="35" y2="42" gradientUnits="userSpaceOnUse">
              <stop stopColor="#fda4af" />
              <stop offset="0.5" stopColor="#f43f5e" />
              <stop offset="1" stopColor="#881337" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'mat_mythic_core':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <polygon points="24,4 39,14 39,34 24,44 9,34 9,14" fill="url(#mCoreG)" stroke="#a5f3fc" strokeWidth="1.9" />
          <circle cx="24" cy="24" r="7.5" fill="#083344" stroke="#67e8f9" strokeWidth="2" />
          <circle cx="24" cy="24" r="3.4" fill="#fef08a" />
          <defs>
            <linearGradient id="mCoreG" x1="9" y1="6" x2="39" y2="42" gradientUnits="userSpaceOnUse">
              <stop stopColor="#67e8f9" />
              <stop offset="0.5" stopColor="#0ea5e9" />
              <stop offset="1" stopColor="#4c1d95" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'mat_repair_kit':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="8" y="15" width="32" height="24" rx="5" fill="url(#mKitG)" stroke="#a7f3d0" strokeWidth="1.8" />
          <path d="M18 15v-4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4" stroke="#6ee7b7" strokeWidth="2.2" />
          <path d="M24 21v12M18 27h12" stroke="#ecfdf5" strokeWidth="3.2" strokeLinecap="round" />
          <defs>
            <linearGradient id="mKitG" x1="8" y1="15" x2="40" y2="39" gradientUnits="userSpaceOnUse">
              <stop stopColor="#10b981" />
              <stop offset="1" stopColor="#065f46" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'mat_temper_oil':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="19" y="5" width="10" height="5" rx="2" fill="#92400e" stroke="#fef08a" strokeWidth="1.4" />
          <path
            d="M20 10h8v6l9 13.5A9.5 9.5 0 0 1 29.1 43H18.9A9.5 9.5 0 0 1 11 29.5L20 16v-6Z"
            fill="url(#mTempOilG)"
            stroke="#fde68a"
            strokeWidth="1.8"
          />
          <path d="M14 31c4-2.5 8 2.5 12 0s6.5-1 8 1.5A7.5 7.5 0 0 1 28 40h-8a7.5 7.5 0 0 1-6-9Z" fill="#fbbf24" opacity="0.92" />
          <circle cx="22" cy="27" r="2" fill="#fef9c3" />
          <circle cx="28" cy="34" r="1.6" fill="#fffbeb" />
          <defs>
            <linearGradient id="mTempOilG" x1="14" y1="10" x2="34" y2="43" gradientUnits="userSpaceOnUse">
              <stop stopColor="#f59e0b" />
              <stop offset="0.6" stopColor="#b45309" />
              <stop offset="1" stopColor="#451a03" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'mat_aegis_elixir':
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <polygon
            points="24,4 38,16 33,40 24,44 15,40 10,16"
            fill="url(#mAegisG)"
            stroke="#fecdd3"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <polygon points="24,11 31,19 24,35 17,19" fill="#fff1f2" opacity="0.34" />
          <path d="M24 14l2.2 5.4 5.3.7-3.9 3.6 1 5.3L24 26.4 19.4 29l1-5.3-3.9-3.6 5.3-.7L24 14Z" fill="#fef08a" />
          <defs>
            <linearGradient id="mAegisG" x1="12" y1="6" x2="36" y2="43" gradientUnits="userSpaceOnUse">
              <stop stopColor="#fb7185" />
              <stop offset="0.5" stopColor="#e11d48" />
              <stop offset="1" stopColor="#4c0519" />
            </linearGradient>
          </defs>
        </svg>
      );
    case 'mat_protect_charm':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <path
            d="M24 6 38 12v12c0 9.2-6 15.6-14 18.5C16 39.6 10 33.2 10 24V12l14-6Z"
            fill="url(#mCharmG)"
            stroke="#fef08a"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path d="M24 14l2.4 5.2 5.6.7-4.1 3.8 1 5.6L24 26.6 19.1 29.3l1-5.6-4.1-3.8 5.6-.7L24 14Z" fill="#fffbeb" />
          <defs>
            <linearGradient id="mCharmG" x1="10" y1="6" x2="38" y2="42" gradientUnits="userSpaceOnUse">
              <stop stopColor="#f59e0b" />
              <stop offset="0.55" stopColor="#b45309" />
              <stop offset="1" stopColor="#451a03" />
            </linearGradient>
          </defs>
        </svg>
      );
  }
}

export function RodWorkshopView({
  initialTab,
  initialRodId,
}: {
  initialTab?: RodWorkshopTab;
  initialRodId?: string;
  onClose?: () => void;
} = {}) {
  const g = useGame((s) => s.game);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);

  const [tab, setTab] = useState<RodWorkshopTab>(initialTab ?? 'upgrade');
  const [shopCat, setShopCat] = useState<'all' | RodShopCategory>('all');
  const [selectedRodId, setSelectedRodId] = useState<string>(
    () => initialRodId || g.fishingGear.rod || 'rod_bamboo',
  );
  const [useCharm, setUseCharm] = useState(false);
  const [stageFx, setStageFx] = useState<{ kind: 'ok' | 'fail' | 'repair'; seq: number } | null>(null);
  const [highlightItemId, setHighlightItemId] = useState<RodMaterialId | null>(null);

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialRodId && useGame.getState().game.fishingGear.rods.includes(initialRodId)) {
      setSelectedRodId(initialRodId);
    }
  }, [initialRodId]);

  // Danh sách cần câu đang sở hữu (sắp xếp: đang cầm đầu tiên -> phẩm cao -> bậc +N cao)
  const ownedRods = useMemo(() => {
    const uniq = Array.from(new Set(g.fishingGear.rods)).filter((id) => Boolean(ROD_BY_ID[id]));
    if (!uniq.length) uniq.push('rod_bamboo');
    return uniq.sort((a, b) => {
      if (a === g.fishingGear.rod) return -1;
      if (b === g.fishingGear.rod) return 1;
      const ra = ROD_BY_ID[a]!;
      const rb = ROD_BY_ID[b]!;
      const rDiff = (RARITY_ORDER[rb.rarity] ?? 0) - (RARITY_ORDER[ra.rarity] ?? 0);
      if (rDiff !== 0) return rDiff;
      return (g.rodUpgrades?.[b] ?? 0) - (g.rodUpgrades?.[a] ?? 0);
    });
  }, [g.fishingGear.rods, g.fishingGear.rod, g.rodUpgrades]);

  useEffect(() => {
    if (!ownedRods.includes(selectedRodId)) {
      setSelectedRodId(ownedRods[0] ?? 'rod_bamboo');
    }
  }, [ownedRods, selectedRodId]);

  const activeRodDef = ROD_BY_ID[selectedRodId] ?? ROD_BY_ID.rod_bamboo;
  const activeStatus = getRodStatus(g, activeRodDef.id);
  const recipe = useMemo(() => getRodUpgradeRecipe(activeRodDef.id, activeStatus.plus), [activeRodDef.id, activeStatus.plus]);
  const nextBonuses = useMemo(
    () => (recipe ? calcRodUpgradeBonuses(recipe.toPlus) : null),
    [recipe],
  );
  const nextMaxDur = recipe ? calcRodMaxDurability(activeRodDef.id, recipe.toPlus) : activeStatus.maxDur;
  const repairQuote = useMemo(
    () => getRodRepairQuote(activeRodDef.id, activeStatus.curDur, activeStatus.maxDur),
    [activeRodDef.id, activeStatus.curDur, activeStatus.maxDur],
  );

  const equippedStatus = getRodStatus(g, g.fishingGear.rod || 'rod_bamboo');
  const equippedReelStatus = getReelStatus(g, g.fishingGear.reel || 'reel_wood');
  const equippedBobberStatus = getBobberStatus(g, g.fishingGear.bobber || 'bobber_classic');
  const equippedTackleLow = equippedReelStatus.isLow || equippedBobberStatus.isLow;
  const equippedFuelDef = ROD_MATERIAL_BY_ID[equippedStatus.family.fuelId];
  const ownedReels = useMemo(() => {
    const raw = g.fishingGear.reels?.length ? g.fishingGear.reels : ['reel_wood'];
    const uniq = Array.from(new Set(raw.filter((id) => Boolean(REEL_BY_ID[id]))));
    return uniq.sort((a, b) => {
      if (a === g.fishingGear.reel) return -1;
      if (b === g.fishingGear.reel) return 1;
      return (RARITY_ORDER[REEL_BY_ID[b]!.rarity] ?? 0) - (RARITY_ORDER[REEL_BY_ID[a]!.rarity] ?? 0);
    });
  }, [g.fishingGear.reels, g.fishingGear.reel]);
  const ownedBobbers = useMemo(() => {
    const raw = g.fishingGear.bobbers?.length ? g.fishingGear.bobbers : ['bobber_classic'];
    const uniq = Array.from(new Set(raw.filter((id) => Boolean(BOBBER_BY_ID[id]))));
    return uniq.sort((a, b) => {
      if (a === g.fishingGear.bobber) return -1;
      if (b === g.fishingGear.bobber) return 1;
      return (RARITY_ORDER[BOBBER_BY_ID[b]!.rarity] ?? 0) - (RARITY_ORDER[BOBBER_BY_ID[a]!.rarity] ?? 0);
    });
  }, [g.fishingGear.bobbers, g.fishingGear.bobber]);
  const repairKitCount = getRodMaterialCount(g, 'mat_repair_kit');
  const temperOilCount = getRodMaterialCount(g, 'mat_temper_oil');
  const aegisElixirCount = getRodMaterialCount(g, 'mat_aegis_elixir');
  const charmCount = getRodMaterialCount(g, 'mat_protect_charm');

  const canAffordIngredients = (goldCost: number, ings: readonly RepairRequirement[]) =>
    g.gold >= goldCost && ings.every((ing) => getRodMaterialCount(g, ing.id) >= ing.qty);

  const canFullRepairRod =
    activeStatus.curDur < activeStatus.maxDur &&
    canAffordIngredients(repairQuote.fullGoldCost, repairQuote.fullIngredients);
  const canPatchRepairRod =
    activeStatus.curDur < activeStatus.maxDur &&
    canAffordIngredients(repairQuote.patchGoldCost, repairQuote.patchIngredients);

  // Kiểm tra thiếu nguyên liệu cho công thức cải tiến hiện tại
  const missingPlan = useMemo(() => {
    if (!recipe) return { count: 0, goldTotal: 0, allBuyableByGold: true };
    let count = 0;
    let goldTotal = 0;
    let allBuyableByGold = true;
    for (const ing of recipe.ingredients) {
      const have = getRodMaterialCount(g, ing.id);
      const miss = Math.max(0, ing.qty - have);
      if (miss > 0) {
        count += miss;
        const def = ROD_MATERIAL_BY_ID[ing.id];
        if (def.priceGold && def.priceGold > 0) {
          goldTotal += def.priceGold * miss;
        } else {
          allBuyableByGold = false;
        }
      }
    }
    return { count, goldTotal, allBuyableByGold };
  }, [recipe, g]);

  const effectiveCharm = Boolean(useCharm && recipe && recipe.baseSuccessPct < 100 && charmCount > 0);
  const dailyUpgradeBonus = getActiveDailyEventBuff(Date.now()).upgradeSuccessBonusPct ?? 0;
  const finalSuccessPct = recipe
    ? Math.min(100, recipe.baseSuccessPct + activeStatus.pity + (effectiveCharm ? 12 : 0) + dailyUpgradeBonus)
    : 100;
  const canUpgradeNow = Boolean(
    recipe &&
      g.gold >= recipe.goldCost &&
      missingPlan.count === 0 &&
      (!effectiveCharm || charmCount > 0),
  );

  const triggerFx = (kind: 'ok' | 'fail' | 'repair') => {
    setStageFx({ kind, seq: Date.now() });
    window.setTimeout(() => {
      setStageFx((cur) => (cur && Date.now() - cur.seq >= 850 ? null : cur));
    }, 950);
  };

  const handleUpgrade = () => {
    if (!recipe) return;
    const res = apply((st) => upgradeRod(st, activeRodDef.id, effectiveCharm));
    if (!res) return;
    if (res.succeeded) {
      sfx.levelUp();
      triggerFx('ok');
      toast(res.msg, 'ok');
    } else {
      sfx.lineSnap();
      triggerFx('fail');
      toast(res.msg, 'err');
    }
    persistWorkshop();
  };

  const handleQuickBuyMissing = () => {
    const res = apply((st) => quickBuyMissingForUpgrade(st, activeRodDef.id));
    if (!res) return;
    sfx.buy();
    toast(res.msg, 'ok');
    persistWorkshop();
  };

  const handleRepair = (mode: 'full' | 'patch') => {
    const res = apply((st) => repairRod(st, activeRodDef.id, mode));
    if (!res) return;
    sfx.coin();
    triggerFx('repair');
    toast(res.msg, 'ok');
    persistWorkshop();
  };

  const handleRepairReel = (reelId: string, mode: 'full' | 'patch') => {
    const res = apply((st) => repairReel(st, reelId, mode));
    if (!res) return;
    sfx.coin();
    toast(res.msg, 'ok');
    persistWorkshop();
  };

  const handleRepairBobber = (bobberId: string, mode: 'full' | 'patch') => {
    const res = apply((st) => repairBobber(st, bobberId, mode));
    if (!res) return;
    sfx.coin();
    toast(res.msg, 'ok');
    persistWorkshop();
  };

  const handleEquipReelItem = (reelId: string) => {
    if (g.fishingGear.reel === reelId) return;
    apply((st) => {
      equipReel(st, reelId);
    });
    sfx.click();
    toast(`⚙️ Đã lắp ${REEL_BY_ID[reelId]?.name ?? reelId}`, 'ok');
    persistWorkshop();
  };

  const handleEquipBobberItem = (bobberId: string) => {
    if (g.fishingGear.bobber === bobberId) return;
    apply((st) => {
      equipBobber(st, bobberId);
    });
    sfx.click();
    toast(`🎈 Đã lắp ${BOBBER_BY_ID[bobberId]?.name ?? bobberId}`, 'ok');
    persistWorkshop();
  };

  const handleBuyItem = (id: RodMaterialId, qty: number, currency: 'gold' | 'shells' | 'gems' = 'gold') => {
    const res = apply((st) => buyRodMaterial(st, id, qty, currency));
    if (!res) return;
    sfx.buy();
    toast(res.msg, 'ok');
    persistWorkshop();
  };

  const handleEquipSelected = () => {
    if (g.fishingGear.rod === activeRodDef.id) return;
    apply((st) => {
      equipRod(st, activeRodDef.id);
    });
    sfx.click();
    toast(`🎣 Đã trang bị ${activeRodDef.emoji} ${activeRodDef.name}`, 'ok');
    persistWorkshop();
  };

  const jumpToMaterialInShop = (id: RodMaterialId) => {
    const def = ROD_MATERIAL_BY_ID[id];
    sfx.click();
    setShopCat(def?.category ?? 'all');
    setHighlightItemId(id);
    setTab('shop');
    window.setTimeout(() => setHighlightItemId((cur) => (cur === id ? null : cur)), 2400);
  };

  const shopItems = useMemo(() => {
    if (shopCat === 'all') return ROD_SHOP_ITEMS;
    return ROD_SHOP_ITEMS.filter((it) => it.category === shopCat);
  }, [shopCat]);

  const familySamples = useMemo(() => {
    const map: Record<string, { name: string; rarity: RodRarity }[]> = {};
    for (const fam of ROD_FAMILY_LIST) {
      map[fam.id] = RODS.filter((r) => getRodFamily(r.id).id === fam.id)
        .slice(0, 6)
        .map((r) => ({ name: r.name, rarity: r.rarity }));
    }
    return map;
  }, []);

  const durTone = activeStatus.isCritical ? 'crit' : activeStatus.isLow ? 'low' : activeStatus.pct <= 55 ? 'mid' : 'ok';
  const rColor = RARITY_COLOR[activeRodDef.rarity] ?? '#94a3b8';

  return (
    <div className="rw-root">
      <style>{ROD_WORKSHOP_CSS}</style>

      {/* ==================== TOP HEADER: TABS + WALLET ==================== */}
      <header className="rw-top">
        <nav className="rw-tabs" role="tablist" aria-label="Xưởng Cải Tiến & Tiệm Vật Liệu Cần">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'upgrade'}
            className={`rw-tab ${tab === 'upgrade' ? 'on is-forge' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('upgrade');
            }}
          >
            <span>⚒️ Cải Tiến &amp; Sửa Cần</span>
            {equippedStatus.isLow && <em className="rw-tab-alert">!</em>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'tackle'}
            className={`rw-tab ${tab === 'tackle' ? 'on is-forge' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('tackle');
            }}
          >
            <span>⚙️ Sửa Máy &amp; Phao</span>
            {equippedTackleLow && <em className="rw-tab-alert">!</em>}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'shop'}
            className={`rw-tab ${tab === 'shop' ? 'on is-shop' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('shop');
            }}
          >
            <span>🏪 Tiệm Vật Liệu</span>
            <em className="rw-tab-cnt">{ROD_SHOP_ITEMS.length}</em>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={tab === 'guide'}
            className={`rw-tab ${tab === 'guide' ? 'on is-guide' : ''}`}
            onClick={() => {
              sfx.click();
              setTab('guide');
            }}
          >
            <span>📖 Sổ Tay Nhiên Liệu</span>
          </button>
        </nav>

        <div className="rw-wallet" aria-label="Tài nguyên & dụng cụ">
          <span className="rw-pill gold" title="Vàng hiện có">
            🪙 {fmt(Math.floor(g.gold))}
          </span>
          <span className="rw-pill shell" title="Vỏ Sò Biển">
            🐚 {fmt(Math.floor(g.shells ?? 0))}
          </span>
          <span className="rw-pill gem" title="Kim Cương">
            💎 {fmt(Math.floor(g.gems))}
          </span>
          <button
            type="button"
            className="rw-pill kit"
            title="🧰 Bộ Keo & Chỉ Sửa Bền (N–R) — Bấm xem tại Tiệm Vật Liệu"
            onClick={() => jumpToMaterialInShop('mat_repair_kit')}
          >
            🧰 {repairKitCount}
          </button>
          <button
            type="button"
            className="rw-pill oil"
            title="🧪 Tinh Dầu Tôi Bền Cao Cấp (SR–SSR) — Bấm xem tại Tiệm Vật Liệu"
            onClick={() => jumpToMaterialInShop('mat_temper_oil')}
          >
            🧪 {temperOilCount}
          </button>
          <button
            type="button"
            className="rw-pill elixir"
            title="💎 Huyết Tinh Phục Hồi Thần Khí (UR–MYTHIC) — Bấm xem tại Tiệm Vật Liệu"
            onClick={() => jumpToMaterialInShop('mat_aegis_elixir')}
          >
            💎 {aegisElixirCount}
          </button>
          <button
            type="button"
            className="rw-pill charm"
            title="🍀 Bùa Chúc Phúc Thợ Rèn (+12% rèn thành công) — Bấm xem tại Tiệm"
            onClick={() => jumpToMaterialInShop('mat_protect_charm')}
          >
            🍀 {charmCount}
          </button>
        </div>
      </header>

      {/* ==================== TAB 1: CẢI TIẾN & SỬA CHỮA CẦN ==================== */}
      {tab === 'upgrade' && (
        <div className="rw-forge-layout">
          {/* LEFT: DANH SÁCH CẦN ĐANG SỞ HỮU */}
          <aside className="rw-rod-rail" aria-label="Cần câu đang sở hữu">
            <div className="rw-rail-head">
              <b>🎣 Kho Cần ({ownedRods.length})</b>
              {(g.rodBrokenCount ?? 0) > 0 && (
                <span className="rw-broken-badge" title="Số cần câu từng bị gãy vỡ do cạn độ bền">
                  💔 Đã gãy: {g.rodBrokenCount}
                </span>
              )}
            </div>

            <div className="rw-rail-list">
              {ownedRods.map((rodId) => {
                const def = ROD_BY_ID[rodId]!;
                const st = getRodStatus(g, rodId);
                const rc = RARITY_COLOR[def.rarity] ?? '#94a3b8';
                const isSel = rodId === activeRodDef.id;
                const isEq = rodId === g.fishingGear.rod;
                const tone = st.isCritical ? 'crit' : st.isLow ? 'low' : st.pct <= 55 ? 'mid' : 'ok';
                return (
                  <button
                    key={rodId}
                    type="button"
                    className={`rw-rod-item ${isSel ? 'sel' : ''} ${st.isLow ? 'warn' : ''}`}
                    style={{ ['--rc' as string]: rc } as CSSProperties}
                    onClick={() => {
                      sfx.click();
                      setSelectedRodId(rodId);
                    }}
                  >
                    <div className="rw-ri-art">
                      <RodVisual rodId={def.id} rarity={def.rarity} width={58} height={26} animated={false} />
                    </div>
                    <div className="rw-ri-meta">
                      <div className="rw-ri-top">
                        <span className="rw-ri-name">{def.name}</span>
                        {st.plus > 0 && (
                          <em className="rw-plus-chip" title={`Bậc cải tiến +${st.plus} / tối đa +${st.maxPlus} (${def.rarity})`}>
                            +{st.plus}/{st.maxPlus}
                          </em>
                        )}
                      </div>
                      <div className="rw-ri-sub">
                        <span className="rw-rar-tag" style={{ color: rc }}>
                          {def.rarity}
                        </span>
                        <span style={{ color: st.family.accent }}>
                          {st.family.emoji} {st.family.shortName}
                        </span>
                        {isEq && <span className="rw-eq-tag">Đang dùng</span>}
                      </div>
                      <div className="rw-ri-dur-row">
                        <div className="rw-mini-bar">
                          <div className={`rw-mini-fill is-${tone}`} style={{ width: `${st.pct}%` }} />
                        </div>
                        <span className={`rw-mini-num is-${tone}`}>
                          {st.curDur}/{st.maxDur}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* RIGHT: BỆ CẢI TIẾN & BẢO DƯỠNG CẦN ĐANG CHỌN */}
          <section className="rw-stage-col">
            {/* HERO CARD */}
            <div
              className={`rw-hero-card ${stageFx ? `fx-${stageFx.kind}` : ''}`}
              style={
                {
                  ['--rc' as string]: rColor,
                  ['--fam' as string]: activeStatus.family.accent,
                } as CSSProperties
              }
            >
              <div className="rw-hero-head">
                <div className="rw-hero-title-wrap">
                  <span className="rw-hero-rar" style={{ color: rColor, borderColor: `${rColor}66` }}>
                    {activeRodDef.rarity} · {RARITY_NAME[activeRodDef.rarity]}
                  </span>
                  <h3 className="rw-hero-name">
                    {activeRodDef.name}
                    <span className="rw-hero-plus" title={`Giới hạn cải tiến phẩm ${activeRodDef.rarity}: tối đa +${activeStatus.maxPlus}`}>
                      +{activeStatus.plus}/{activeStatus.maxPlus}
                    </span>
                  </h3>
                  <div className="rw-hero-family">
                    <span className="rw-fam-pill" style={{ borderColor: `${activeStatus.family.accent}77`, color: activeStatus.family.accent }}>
                      {activeStatus.family.emoji} {activeStatus.family.name}
                    </span>
                    <button
                      type="button"
                      className="rw-fuel-pill"
                      onClick={() => jumpToMaterialInShop(activeStatus.family.fuelId)}
                      title="Nhấn để tới Tiệm mua loại nhiên liệu dành riêng cho dòng cần này"
                    >
                      ⛽ Nhiên liệu: <b>{ROD_MATERIAL_BY_ID[activeStatus.family.fuelId].name}</b> (có{' '}
                      {getRodMaterialCount(g, activeStatus.family.fuelId)})
                    </button>
                  </div>
                </div>

                {g.fishingGear.rod !== activeRodDef.id ? (
                  <button type="button" className="rw-equip-btn" onClick={handleEquipSelected}>
                    🎣 Trang bị cần này
                  </button>
                ) : (
                  <span className="rw-equipped-pill">✓ Đang trang bị</span>
                )}
              </div>

              <div className="rw-hero-visual">
                <RodVisual rodId={activeRodDef.id} rarity={activeRodDef.rarity} width={220} height={68} animated />
              </div>

              {/* DURABILITY GAUGE + WARNING */}
              <div className="rw-dur-box">
                <div className="rw-dur-top">
                  <span>
                    🛡️ Độ Bền Hiện Tại:{' '}
                    <b className={`is-${durTone}`}>
                      {activeStatus.curDur} / {activeStatus.maxDur} ({activeStatus.pct}%)
                    </b>
                  </span>
                  <span className="rw-dur-rule">
                    {activeRodDef.id === 'rod_bamboo'
                      ? '🎋 Cần Tre Tân Thủ: hỏng sẽ được Ông Năm cấp lại cần tre +0'
                      : '⚠️ Về 0 sẽ GÃY VỠ & MẤT VĨNH VIỄN cây cần!'}
                  </span>
                </div>
                <div className="rw-dur-track">
                  <div className={`rw-dur-fill is-${durTone}`} style={{ width: `${activeStatus.pct}%` }} />
                </div>
              </div>
            </div>

            {/* REPAIR STATION — BẮT BUỘC ĐỦ SỐ LƯỢNG VẬT PHẨM HỒI ĐỘ BỀN HIẾM */}
            <div className={`rw-card rw-repair-card ${activeStatus.isLow ? 'is-urgent' : ''}`}>
              <div className="rw-card-head">
                <h4>🔧 Trạm Sửa Chữa &amp; Hồi Độ Bền</h4>
                {activeStatus.curDur >= activeStatus.maxDur ? (
                  <span className="rw-full-badge">✨ Độ bền đã đầy 100%</span>
                ) : (
                  <span className="rw-need-badge">Đang hao -{repairQuote.missingDur} điểm</span>
                )}
              </div>

              <div className="rw-no-guarantee-note">
                Sửa chữa hồi điểm độ bền · Vật phẩm sửa nhận khi mở Hộp hoặc tại <b>Tiệm Vật Liệu</b>.
              </div>

              <div className="rw-repair-grid">
                {/* Mode 1: Đại tu 100% */}
                <div className="rw-rep-opt">
                  <div className="rw-rep-info">
                    <div className="rw-rep-icon">
                      <MaterialArtSvg id={repairQuote.primaryRepairItemId} size={34} />
                    </div>
                    <div>
                      <b>Đại Tu Đầy 100% (+{repairQuote.missingDur})</b>
                      <small>Yêu cầu đủ vật phẩm hồi độ bền bậc {activeRodDef.rarity} + nhiên liệu + công thợ:</small>
                    </div>
                  </div>
                  <div className="rw-rep-ing-row">
                    <span className={`rw-rep-chip ${g.gold >= repairQuote.fullGoldCost ? 'ok' : 'lack'}`}>
                      🪙 {fmt(repairQuote.fullGoldCost)}
                    </span>
                    {repairQuote.fullIngredients.map((ing) => {
                      const def = ROD_MATERIAL_BY_ID[ing.id];
                      const have = getRodMaterialCount(g, ing.id);
                      const ok = have >= ing.qty;
                      return (
                        <button
                          key={ing.id}
                          type="button"
                          className={`rw-rep-chip clickable ${ok ? 'ok' : 'lack'}`}
                          onClick={() => jumpToMaterialInShop(ing.id)}
                          title={`${def.name}: đang có ${have}, cần ${ing.qty} — Bấm xem tại Tiệm Vật Liệu`}
                        >
                          {def.emoji} {def.shortName} <b>{have}/{ing.qty}</b>
                        </button>
                      );
                    })}
                  </div>
                  <div className="rw-rep-acts">
                    <button
                      type="button"
                      className="rw-btn emerald"
                      disabled={!canFullRepairRod}
                      onClick={() => handleRepair('full')}
                    >
                      🔧 Đại Tu 100%
                    </button>
                  </div>
                </div>

                {/* Mode 2: Vá nhanh +35% */}
                <div className="rw-rep-opt">
                  <div className="rw-rep-info">
                    <div className="rw-rep-icon">
                      <MaterialArtSvg id={repairQuote.primaryRepairItemId} size={34} />
                    </div>
                    <div>
                      <b>Vá Nhanh Tạm Thời (+{repairQuote.patchRestoreAmount} · +35%)</b>
                      <small>Tiết kiệm vật phẩm khi khẩn cấp — vẫn bắt buộc đúng vật phẩm bậc {activeRodDef.rarity}:</small>
                    </div>
                  </div>
                  <div className="rw-rep-ing-row">
                    <span className={`rw-rep-chip ${g.gold >= repairQuote.patchGoldCost ? 'ok' : 'lack'}`}>
                      🪙 {fmt(repairQuote.patchGoldCost)}
                    </span>
                    {repairQuote.patchIngredients.map((ing) => {
                      const def = ROD_MATERIAL_BY_ID[ing.id];
                      const have = getRodMaterialCount(g, ing.id);
                      const ok = have >= ing.qty;
                      return (
                        <button
                          key={ing.id}
                          type="button"
                          className={`rw-rep-chip clickable ${ok ? 'ok' : 'lack'}`}
                          onClick={() => jumpToMaterialInShop(ing.id)}
                          title={`${def.name}: đang có ${have}, cần ${ing.qty} — Bấm xem tại Tiệm Vật Liệu`}
                        >
                          {def.emoji} {def.shortName} <b>{have}/{ing.qty}</b>
                        </button>
                      );
                    })}
                  </div>
                  <div className="rw-rep-acts">
                    <button
                      type="button"
                      className="rw-btn sky"
                      disabled={!canPatchRepairRod}
                      onClick={() => handleRepair('patch')}
                    >
                      🩹 Vá Nhanh +{repairQuote.patchRestoreAmount}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* UPGRADE ANVIL */}
            <div className="rw-card rw-anvil-card">
              <div className="rw-card-head">
                <h4>
                  🔥 Lò Cải Tiến Cần Câu{' '}
                  {recipe ? (
                    <span className="rw-step-arrow">
                      +{recipe.fromPlus} → <b>+{recipe.toPlus}</b>{' '}
                      <small style={{ opacity: 0.78 }}>(Trần {activeRodDef.rarity}: +{activeStatus.maxPlus})</small>
                    </span>
                  ) : (
                    <span className="rw-max-tag">
                      👑 GIỚI HẠN TỐI ĐA +{activeStatus.maxPlus} ({activeRodDef.rarity})
                    </span>
                  )}
                </h4>
                {recipe && (
                  <span className="rw-rate-pill">
                    Tỷ lệ thành công: <b>{finalSuccessPct}%</b>
                    {activeStatus.pity > 0 && <em> (+{activeStatus.pity}% Chúc Phúc)</em>}
                  </span>
                )}
              </div>

              {/* STAT DELTAS */}
              <div className="rw-stats-grid">
                <div className="rw-stat-box">
                  <span>🛡️ Độ Bền Max</span>
                  <b>
                    {activeStatus.maxDur}
                    {recipe && <em className="up"> → {nextMaxDur}</em>}
                  </b>
                </div>
                <div className="rw-stat-box">
                  <span>✨ Cá Hiếm</span>
                  <b>
                    +{fmtPct1((activeStatus.bonuses.rareMult - 1) * 100)}%
                    {nextBonuses && <em className="up"> → +{fmtPct1((nextBonuses.rareMult - 1) * 100)}%</em>}
                  </b>
                </div>
                <div className="rw-stat-box">
                  <span>⚡ Cắn Nhanh</span>
                  <b>
                    -{fmtPct1((1 - activeStatus.bonuses.biteMult) * 100)}%
                    {nextBonuses && <em className="up"> → -{fmtPct1((1 - nextBonuses.biteMult) * 100)}%</em>}
                  </b>
                </div>
                <div className="rw-stat-box">
                  <span>📏 Cỡ Cá</span>
                  <b>
                    +{activeStatus.bonuses.sizeBonus.toFixed(2)}
                    {nextBonuses && <em className="up"> → +{nextBonuses.sizeBonus.toFixed(2)}</em>}
                  </b>
                </div>
                <div className="rw-stat-box">
                  <span>🌟 Đột Biến</span>
                  <b>
                    +{fmtPct1(activeStatus.bonuses.mutationBonus * 100)}%
                    {nextBonuses && <em className="up"> → +{fmtPct1(nextBonuses.mutationBonus * 100)}%</em>}
                  </b>
                </div>
                <div className="rw-stat-box">
                  <span>🪢 Chống Đứt</span>
                  <b>
                    -{fmtPct1((1 - activeStatus.bonuses.snapMult) * 100)}%
                    {nextBonuses && <em className="up"> → -{fmtPct1((1 - nextBonuses.snapMult) * 100)}%</em>}
                  </b>
                </div>
              </div>

              {!recipe ? (
                <div className="rw-max-banner">
                  👑 <b>{activeRodDef.name}</b> ({activeRodDef.rarity}) đã đạt giới hạn cải tiến tối đa{' '}
                  <b>+{activeStatus.maxPlus}</b>!
                  {activeStatus.maxPlus < MAX_ROD_UPGRADE
                    ? ` Để cường hóa cao hơn (tối đa +${MAX_ROD_UPGRADE} ở phẩm Thần Thoại), hãy nâng đời sang cây cần phẩm cao hơn.`
                    : ' Toàn bộ chỉ số độ bền, tốc cắn, cá hiếm & đột biến đang ở ngưỡng cực đại của Thần Khí.'}
                </div>
              ) : (
                <>
                  {/* INGREDIENTS */}
                  <div className="rw-recipe-list">
                    {/* Gold cost tile */}
                    <div className={`rw-ing-tile ${g.gold >= recipe.goldCost ? 'ok' : 'lack'}`}>
                      <div className="rw-ing-ico gold">🪙</div>
                      <div className="rw-ing-info">
                        <b>Vàng Phí Rèn</b>
                        <span className="rw-ing-tag">Chi phí lò rèn</span>
                      </div>
                      <div className="rw-ing-qty">
                        <b>{fmt(recipe.goldCost)}</b>
                        <small>{g.gold >= recipe.goldCost ? 'Đủ vàng' : `Thiếu ${fmt(recipe.goldCost - Math.floor(g.gold))}`}</small>
                      </div>
                    </div>

                    {recipe.ingredients.map((ing) => {
                      const def = ROD_MATERIAL_BY_ID[ing.id];
                      const have = getRodMaterialCount(g, ing.id);
                      const ok = have >= ing.qty;
                      return (
                        <button
                          key={ing.id}
                          type="button"
                          className={`rw-ing-tile clickable ${ok ? 'ok' : 'lack'} ${ing.isFuel ? 'is-fuel' : ''}`}
                          onClick={() => jumpToMaterialInShop(ing.id)}
                          title="Nhấn để mở Tiệm Vật Liệu mua thêm món này"
                        >
                          <div className="rw-ing-ico">
                            <MaterialArtSvg id={ing.id} size={34} />
                          </div>
                          <div className="rw-ing-info">
                            <b>{def.name}</b>
                            <span className="rw-ing-tag" style={{ color: def.accent }}>
                              {ing.isFuel ? `⛽ Nhiên liệu ${activeStatus.family.shortName}` : `🔩 Vật liệu ${def.rarity}`}
                            </span>
                          </div>
                          <div className="rw-ing-qty">
                            <b>
                              {have} / {ing.qty}
                            </b>
                            <small>{ok ? '✓ Đủ' : '🛒 Mua thêm'}</small>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* CHARM & PITY CONTROLS */}
                  {recipe.baseSuccessPct < 100 && (
                    <div className="rw-charm-bar">
                      <label className={`rw-charm-toggle ${charmCount <= 0 ? 'empty' : ''}`}>
                        <input
                          type="checkbox"
                          checked={effectiveCharm}
                          disabled={charmCount <= 0}
                          onChange={(e) => {
                            sfx.click();
                            setUseCharm(e.target.checked);
                          }}
                        />
                        <span>
                          🍀 Dùng <b>Bùa Chúc Phúc Thợ Rèn</b> (đang có {charmCount}) — <em>chỉ tăng +12% tỷ lệ thành công (rèn trượt vẫn hao độ bền!)</em>
                        </span>
                      </label>
                      {charmCount <= 0 && (
                        <button
                          type="button"
                          className="rw-btn ghost sm"
                          onClick={() => jumpToMaterialInShop('mat_protect_charm')}
                        >
                          🛒 Xem tại Tiệm (giới hạn ngày)
                        </button>
                      )}
                    </div>
                  )}

                  {/* FORGE ACTION BAR */}
                  <div className="rw-forge-actions">
                    {missingPlan.count > 0 && missingPlan.allBuyableByGold && (
                      <button
                        type="button"
                        className="rw-btn amber-outline"
                        disabled={g.gold < missingPlan.goldTotal}
                        onClick={handleQuickBuyMissing}
                      >
                        🛒 Mua nhanh {missingPlan.count} nguyên liệu thiếu (🪙{fmt(missingPlan.goldTotal)})
                      </button>
                    )}

                    <button
                      type="button"
                      className="rw-btn forge-go"
                      disabled={!canUpgradeNow}
                      onClick={handleUpgrade}
                    >
                      🔥 CẢI TIẾN CẦN (+{recipe.fromPlus} → +{recipe.toPlus}) · {finalSuccessPct}%
                    </button>
                  </div>

                  <p className="rw-forge-foot">
                    Giới hạn: <b>N (+2)</b> · <b>R (+3)</b> · <b>SR (+4)</b> · <b>SSR (+5)</b> · <b>UR (+6)</b> · <b>MYTHIC (+8)</b> · Trượt hao <b>-15% bền</b>, cộng <b>+8% Chúc Phúc</b>.
                  </p>
                </>
              )}
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB 1B: BẢO DƯỠNG MÁY CÂU & PHAO CÂU ==================== */}
      {tab === 'tackle' && (
        <div className="rw-shop-wrap">
          <div className="rw-no-guarantee-note">
            Nguyên liệu sửa theo phẩm cấp: <b>N–R: 🧰</b> · <b>SR–SSR: 🧪</b> · <b>UR–MYTHIC: 💎</b>.
          </div>

          <div className="rw-card">
            <div className="rw-card-head">
              <h4>⚙️ Bảo Dưỡng Máy Câu ({ownedReels.length})</h4>
              {(g.reelBrokenCount ?? 0) > 0 && (
                <span className="rw-broken-badge">💔 Đã hỏng: {g.reelBrokenCount}</span>
              )}
            </div>
            <div className="rw-shop-grid">
              {ownedReels.map((reelId) => {
                const def = REEL_BY_ID[reelId]!;
                const st = getReelStatus(g, reelId);
                const quote = getReelRepairQuote(reelId, st.curDur, st.maxDur);
                const isEq = g.fishingGear.reel === reelId;
                const rc = RARITY_COLOR[def.rarity] ?? '#94a3b8';
                const tone = st.isCritical ? 'crit' : st.isLow ? 'low' : st.pct <= 55 ? 'mid' : 'ok';
                const needsRepair = quote.missingDur > 0;
                const canFull = needsRepair && canAffordIngredients(quote.fullGoldCost, quote.fullIngredients);
                const canPatch = needsRepair && canAffordIngredients(quote.patchGoldCost, quote.patchIngredients);
                return (
                  <article key={reelId} className="rw-shop-card" style={{ ['--itc' as string]: rc } as CSSProperties}>
                    <div className="rw-sc-top">
                      <ReelVisual reelId={reelId} size={42} spinning={isEq} />
                      <div className="rw-sc-meta">
                        <b>{def.name}</b>
                        <span style={{ color: rc, fontWeight: 800, fontSize: 11 }}>
                          {def.rarity} · {isEq ? '✓ Đang lắp' : 'Trong kho'}
                        </span>
                      </div>
                      {!isEq && (
                        <button type="button" className="rw-btn ghost sm" onClick={() => handleEquipReelItem(reelId)}>
                          Lắp
                        </button>
                      )}
                    </div>
                    <div className="rw-ri-dur-row" style={{ marginTop: 6 }}>
                      <div className="rw-mini-bar">
                        <div className={`rw-mini-fill is-${tone}`} style={{ width: `${st.pct}%` }} />
                      </div>
                      <span className={`rw-mini-num is-${tone}`}>
                        🛡️ {st.curDur}/{st.maxDur} ({st.pct}%)
                      </span>
                    </div>
                    {needsRepair ? (
                      <>
                        <div className="rw-rep-ing-row" style={{ marginTop: 6 }}>
                          <span className={`rw-rep-chip ${g.gold >= quote.fullGoldCost ? 'ok' : 'lack'}`}>
                            🪙{fmt(quote.fullGoldCost)}
                          </span>
                          {quote.fullIngredients.map((ing) => {
                            const mDef = ROD_MATERIAL_BY_ID[ing.id];
                            const have = getRodMaterialCount(g, ing.id);
                            return (
                              <button
                                key={ing.id}
                                type="button"
                                className={`rw-rep-chip clickable ${have >= ing.qty ? 'ok' : 'lack'}`}
                                onClick={() => jumpToMaterialInShop(ing.id)}
                                title={`Đại tu 100% cần ${mDef.name} ×${ing.qty} (có ${have})`}
                              >
                                {mDef.emoji} <b>{have}/{ing.qty}</b>
                              </button>
                            );
                          })}
                        </div>
                        <div className="rw-sc-acts" style={{ marginTop: 6 }}>
                          <button
                            type="button"
                            className="rw-btn gold sm"
                            disabled={!canFull}
                            onClick={() => handleRepairReel(reelId, 'full')}
                          >
                            🔧 Đại tu 100%
                          </button>
                          <button
                            type="button"
                            className="rw-btn emerald sm"
                            disabled={!canPatch}
                            onClick={() => handleRepairReel(reelId, 'patch')}
                            title={`Vá nhanh +${quote.patchRestoreAmount} (+35%) · Cần 🪙${fmt(quote.patchGoldCost)} + ${quote.patchIngredients.map((i) => `${ROD_MATERIAL_BY_ID[i.id].emoji}×${i.qty}`).join(' ')}`}
                          >
                            🩹 Vá +35% ({quote.patchIngredients.map((i) => `${ROD_MATERIAL_BY_ID[i.id].emoji}×${i.qty}`).join(' ')})
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="rw-sc-acts" style={{ marginTop: 8 }}>
                        <span style={{ fontSize: 11.5, color: '#6ee7b7', fontWeight: 700 }}>
                          ✨ Đạt 100% độ bền — sẵn sàng câu!
                        </span>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>

          <div className="rw-card">
            <div className="rw-card-head">
              <h4>🎈 Bảo Dưỡng Phao Câu ({ownedBobbers.length})</h4>
              {(g.bobberBrokenCount ?? 0) > 0 && (
                <span className="rw-broken-badge">💔 Đã vỡ: {g.bobberBrokenCount}</span>
              )}
            </div>
            <div className="rw-shop-grid">
              {ownedBobbers.map((bobberId) => {
                const def = BOBBER_BY_ID[bobberId]!;
                const st = getBobberStatus(g, bobberId);
                const quote = getBobberRepairQuote(bobberId, st.curDur, st.maxDur);
                const isEq = g.fishingGear.bobber === bobberId;
                const rc = RARITY_COLOR[def.rarity] ?? '#94a3b8';
                const tone = st.isCritical ? 'crit' : st.isLow ? 'low' : st.pct <= 55 ? 'mid' : 'ok';
                const needsRepair = quote.missingDur > 0;
                const canFull = needsRepair && canAffordIngredients(quote.fullGoldCost, quote.fullIngredients);
                const canPatch = needsRepair && canAffordIngredients(quote.patchGoldCost, quote.patchIngredients);
                return (
                  <article key={bobberId} className="rw-shop-card" style={{ ['--itc' as string]: rc } as CSSProperties}>
                    <div className="rw-sc-top">
                      <BobberVisual bobberId={bobberId} size={40} animated={false} />
                      <div className="rw-sc-meta">
                        <b>{def.name}</b>
                        <span style={{ color: rc, fontWeight: 800, fontSize: 11 }}>
                          {def.rarity} · {isEq ? '✓ Đang lắp' : 'Trong kho'}
                        </span>
                      </div>
                      {!isEq && (
                        <button type="button" className="rw-btn ghost sm" onClick={() => handleEquipBobberItem(bobberId)}>
                          Lắp
                        </button>
                      )}
                    </div>
                    <div className="rw-ri-dur-row" style={{ marginTop: 6 }}>
                      <div className="rw-mini-bar">
                        <div className={`rw-mini-fill is-${tone}`} style={{ width: `${st.pct}%` }} />
                      </div>
                      <span className={`rw-mini-num is-${tone}`}>
                        🛡️ {st.curDur}/{st.maxDur} ({st.pct}%)
                      </span>
                    </div>
                    {needsRepair ? (
                      <>
                        <div className="rw-rep-ing-row" style={{ marginTop: 6 }}>
                          <span className={`rw-rep-chip ${g.gold >= quote.fullGoldCost ? 'ok' : 'lack'}`}>
                            🪙{fmt(quote.fullGoldCost)}
                          </span>
                          {quote.fullIngredients.map((ing) => {
                            const mDef = ROD_MATERIAL_BY_ID[ing.id];
                            const have = getRodMaterialCount(g, ing.id);
                            return (
                              <button
                                key={ing.id}
                                type="button"
                                className={`rw-rep-chip clickable ${have >= ing.qty ? 'ok' : 'lack'}`}
                                onClick={() => jumpToMaterialInShop(ing.id)}
                                title={`Đại tu 100% cần ${mDef.name} ×${ing.qty} (có ${have})`}
                              >
                                {mDef.emoji} <b>{have}/{ing.qty}</b>
                              </button>
                            );
                          })}
                        </div>
                        <div className="rw-sc-acts" style={{ marginTop: 6 }}>
                          <button
                            type="button"
                            className="rw-btn gold sm"
                            disabled={!canFull}
                            onClick={() => handleRepairBobber(bobberId, 'full')}
                          >
                            🔧 Đại tu 100%
                          </button>
                          <button
                            type="button"
                            className="rw-btn emerald sm"
                            disabled={!canPatch}
                            onClick={() => handleRepairBobber(bobberId, 'patch')}
                            title={`Vá nhanh +${quote.patchRestoreAmount} (+35%) · Cần 🪙${fmt(quote.patchGoldCost)} + ${quote.patchIngredients.map((i) => `${ROD_MATERIAL_BY_ID[i.id].emoji}×${i.qty}`).join(' ')}`}
                          >
                            🩹 Vá +35% ({quote.patchIngredients.map((i) => `${ROD_MATERIAL_BY_ID[i.id].emoji}×${i.qty}`).join(' ')})
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="rw-sc-acts" style={{ marginTop: 8 }}>
                        <span style={{ fontSize: 11.5, color: '#6ee7b7', fontWeight: 700 }}>
                          ✨ Đạt 100% độ bền — sẵn sàng câu!
                        </span>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: TIỆM VẬT LIỆU & NHIÊN LIỆU ==================== */}
      {tab === 'shop' && (
        <div className="rw-shop-wrap">
          {/* Smart recommendation banner for equipped rod */}
          <div className="rw-rec-banner" style={{ ['--fam' as string]: equippedStatus.family.accent } as CSSProperties}>
            <div className="rw-rec-left">
              <MaterialArtSvg id={equippedStatus.family.fuelId} size={42} />
              <div>
                <span className="rw-rec-k">Gợi ý cho cây cần bạn đang cầm</span>
                <b>
                  {(ROD_BY_ID[equippedStatus.rodId] ?? ROD_BY_ID.rod_bamboo).name} ({equippedStatus.family.emoji}{' '}
                  {equippedStatus.family.name})
                </b>
                <small>
                  Nhiên liệu tương thích: <b style={{ color: equippedFuelDef.accent }}>{equippedFuelDef.name}</b> · Đang
                  có {getRodMaterialCount(g, equippedFuelDef.id)} · Độ bền cần {equippedStatus.curDur}/{equippedStatus.maxDur}
                </small>
              </div>
            </div>
            <div className="rw-rec-acts">
              {equippedFuelDef.priceGold && (
                <button
                  type="button"
                  className="rw-btn gold sm"
                  disabled={g.gold < equippedFuelDef.priceGold}
                  onClick={() => handleBuyItem(equippedFuelDef.id, 1, 'gold')}
                >
                  Mua nhanh ×1 (🪙{fmt(equippedFuelDef.priceGold)})
                </button>
              )}
              {equippedFuelDef.priceGold && (
                <button
                  type="button"
                  className="rw-btn emerald sm"
                  disabled={g.gold < equippedFuelDef.priceGold * 5}
                  onClick={() => handleBuyItem(equippedFuelDef.id, 5, 'gold')}
                >
                  ×5 (🪙{fmt(equippedFuelDef.priceGold * 5)})
                </button>
              )}
            </div>
          </div>

          {/* Filter pills */}
          <div className="rw-shop-filters" role="tablist" aria-label="Lọc danh mục cửa hàng vật liệu">
            {(
              [
                { id: 'all', label: `✨ Tất cả (${ROD_SHOP_ITEMS.length})` },
                { id: 'tool', label: '🧰 Vật Phẩm Hồi Bền & Bùa (4)' },
                { id: 'fuel', label: '⛽ Nhiên Liệu theo Cần (5)' },
                { id: 'material', label: '🔩 Vật Liệu Cải Tiến (6)' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                className={`rw-filter-btn ${shopCat === f.id ? 'on' : ''}`}
                onClick={() => {
                  sfx.click();
                  setShopCat(f.id);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Product grid */}
          <div className="rw-shop-grid">
            {shopItems.map((item: RodMaterialDef) => {
              const owned = getRodMaterialCount(g, item.id);
              const daily = getRodMaterialDailyLimitInfo(g, item.id);
              const soldOutToday = daily.limit !== null && (daily.remaining ?? 0) <= 0;
              const canBuyFive = daily.limit === null || (daily.remaining ?? 0) >= 5;
              const rc = RARITY_COLOR[item.rarity] ?? '#94a3b8';
              const isMatchEquipped = item.id === equippedStatus.family.fuelId;
              const isHi = highlightItemId === item.id;
              return (
                <article
                  key={item.id}
                  className={`rw-shop-card ${isMatchEquipped ? 'is-match' : ''} ${isHi ? 'is-hi' : ''} ${item.isRepairItem ? 'is-repair-item' : ''}`}
                  style={{ ['--ac' as string]: item.accent, ['--rc' as string]: rc } as CSSProperties}
                >
                  <div className="rw-sc-top">
                    <div className="rw-sc-art">
                      <MaterialArtSvg id={item.id} size={42} />
                    </div>
                    <div className="rw-sc-head">
                      <div className="rw-sc-badges">
                        <span className="rw-sc-rar" style={{ color: rc }}>
                          {item.rarity}
                        </span>
                        <span className="rw-sc-cat">
                          {item.isRepairItem
                            ? '🛡️ Hồi Độ Bền'
                            : item.category === 'fuel'
                              ? '⛽ Nhiên liệu'
                              : item.category === 'material'
                                ? '🔩 Vật liệu'
                                : '🍀 Bùa rèn'}
                        </span>
                        {daily.limit !== null && (
                          <span className={`rw-daily-pill ${soldOutToday ? 'empty' : ''}`} title="Hạn mức mua làm mới lúc 00:00 mỗi ngày">
                            {soldOutToday ? '🚫 Hết lượt hôm nay' : `⏳ Còn ${daily.remaining}/${daily.limit}/ngày`}
                          </span>
                        )}
                        {isMatchEquipped && <span className="rw-sc-match">✓ Hợp cần đang cầm</span>}
                      </div>
                      <h5>{item.name}</h5>
                    </div>
                    <span className="rw-sc-owned">Đang có: {fmt(owned)}</span>
                  </div>

                  <p className="rw-sc-desc">{item.desc}</p>
                  <div className="rw-sc-used">🎯 {item.usedFor}</div>
                  {item.gachaDropInfo && <div className="rw-sc-gacha">🎁 {item.gachaDropInfo}</div>}

                  <div className="rw-sc-buy-row">
                    {item.priceGold && (
                      <>
                        <button
                          type="button"
                          className="rw-btn gold sm"
                          disabled={soldOutToday || g.gold < item.priceGold}
                          onClick={() => handleBuyItem(item.id, 1, 'gold')}
                        >
                          {soldOutToday ? 'Hết lượt ngày' : `Mua ×1 · 🪙${fmt(item.priceGold)}`}
                        </button>
                        {canBuyFive && (
                          <button
                            type="button"
                            className="rw-btn ghost sm"
                            disabled={soldOutToday || g.gold < item.priceGold * 5}
                            onClick={() => handleBuyItem(item.id, 5, 'gold')}
                          >
                            ×5 · 🪙{fmt(item.priceGold * 5)}
                          </button>
                        )}
                      </>
                    )}
                    {item.priceShells && (
                      <button
                        type="button"
                        className="rw-btn shell sm"
                        disabled={soldOutToday || (g.shells ?? 0) < item.priceShells}
                        onClick={() => handleBuyItem(item.id, 1, 'shells')}
                      >
                        Đổi 🐚{item.priceShells}
                      </button>
                    )}
                    {item.priceGems && (
                      <button
                        type="button"
                        className="rw-btn gem sm"
                        disabled={soldOutToday || g.gems < item.priceGems}
                        onClick={() => handleBuyItem(item.id, 1, 'gems')}
                      >
                        Đổi 💎{item.priceGems}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: SỔ TAY NHIÊN LIỆU & ĐỘ BỀN ==================== */}
      {tab === 'guide' && (
        <div className="rw-guide-wrap">
          <div className="rw-guide-grid-2">
            {/* Base Durability & Wear */}
            <div className="rw-card">
              <div className="rw-card-head">
                <h4>🛡️ Quy Tắc Độ Bền &amp; Gãy Vỡ (Cần · Máy · Phao)</h4>
              </div>
              <div className="rw-dur-table">
                {(['N', 'R', 'SR', 'SSR', 'UR', 'MYTHIC'] as RodRarity[]).map((rar) => {
                  const cap = ROD_UPGRADE_CAP_BY_RARITY[rar];
                  const maxAtCap = Math.round(BASE_ROD_DURABILITY[rar] * (1 + cap * 0.06));
                  return (
                    <div key={rar} className="rw-dt-row">
                      <span style={{ color: RARITY_COLOR[rar], fontWeight: 800 }}>
                        {rar} · {RARITY_NAME[rar]} (Max +{cap})
                      </span>
                      <b>
                        🎣 {BASE_ROD_DURABILITY[rar]} (+{cap}: {maxAtCap}) · ⚙️ {BASE_REEL_DURABILITY[rar]} · 🎈{' '}
                        {BASE_BOBBER_DURABILITY[rar]}
                      </b>
                    </div>
                  );
                })}
              </div>
              <ul className="rw-rule-list">
                <li>
                  🎣 <b>Hao mòn Cần Câu:</b> Thường <b>-{CATCH_DURABILITY_WEAR.common}</b> · Hiếm{' '}
                  <b>-{CATCH_DURABILITY_WEAR.rare}</b> · Sử Thi <b>-{CATCH_DURABILITY_WEAR.epic}</b> · Huyền Thoại{' '}
                  <b>-{CATCH_DURABILITY_WEAR.legendary}</b> · Thần Thoại <b>-{CATCH_DURABILITY_WEAR.mythic}</b>.
                </li>
                <li>
                  ⚙️ <b>Hao mòn Máy Câu:</b> Thường <b>-{REEL_CATCH_DURABILITY_WEAR.common}</b> · Hiếm{' '}
                  <b>-{REEL_CATCH_DURABILITY_WEAR.rare}</b> · Sử Thi <b>-{REEL_CATCH_DURABILITY_WEAR.epic}</b> · Huyền Thoại{' '}
                  <b>-{REEL_CATCH_DURABILITY_WEAR.legendary}</b> · Thần Thoại <b>-{REEL_CATCH_DURABILITY_WEAR.mythic}</b>.
                </li>
                <li>
                  🎈 <b>Hao mòn Phao Câu:</b> Thường <b>-{BOBBER_CATCH_DURABILITY_WEAR.common}</b> · Hiếm{' '}
                  <b>-{BOBBER_CATCH_DURABILITY_WEAR.rare}</b> · Sử Thi <b>-{BOBBER_CATCH_DURABILITY_WEAR.epic}</b> · Huyền Thoại{' '}
                  <b>-{BOBBER_CATCH_DURABILITY_WEAR.legendary}</b> · Thần Thoại <b>-{BOBBER_CATCH_DURABILITY_WEAR.mythic}</b>.
                </li>
                <li>
                  💥 Cá giật đứt cước trong pha kéo làm hao thêm <b>-{LINE_SNAP_DURABILITY_WEAR}</b> độ bền lên cả Cần, Máy và Phao.
                </li>
                <li>
                  ⚠️ <b>Ngưỡng cảnh báo:</b> Vàng (≤ 25%) và Đỏ khẩn cấp (≤ 10% hoặc ≤ 4 điểm) sẽ báo toast ngay sau lượt
                  câu + sáng nút cam/đỏ trên HUD &amp; thanh công cụ câu cá.
                </li>
                <li>
                  💔 <b>KHÔNG có bùa chống vỡ:</b> Khi độ bền về <b>0</b>, Cần / Máy / Phao sẽ <b>vỡ nát &amp; mất vĩnh viễn</b>{' '}
                  (mất luôn bậc +N và Phù Phép). Riêng 3 món cơ bản tân thủ (Cần Tre, Guồng Gỗ, Phao Đỏ) được Ông Năm thay mới chống kẹt game.
                </li>
                <li>
                  🧰 <b>Vật phẩm hồi độ bền khan hiếm:</b> Bắt buộc gom đủ số lượng đúng bậc (<b>N–R: 🧰</b> · <b>SR–SSR: 🧪</b> ·{' '}
                  <b>UR–MYTHIC: 💎</b>) mới sửa được! Rớt kèm <b>🐚 Sò</b> khi quay Hộp Cần/Máy/Phao (Mộc{' '}
                  {Math.round(GACHA_REPAIR_DROP_BY_TIER.wood.chance * 100)}% · Bạc{' '}
                  {Math.round(GACHA_REPAIR_DROP_BY_TIER.silver.chance * 100)}% · Hoàng Kim{' '}
                  {Math.round(GACHA_REPAIR_DROP_BY_TIER.gold.chance * 100)}% · Thần Thoại{' '}
                  {Math.round(GACHA_REPAIR_DROP_BY_TIER.mythic.chance * 100)}%) hoặc mua <b>giới hạn ngày</b> tại Tiệm Vật Liệu.
                </li>
              </ul>
            </div>

            {/* Upgrade Cap & Balanced Bonuses */}
            <div className="rw-card">
              <div className="rw-card-head">
                <h4>🔥 Giới Hạn &amp; Chỉ Số Cải Tiến (Cân Bằng Theo Phẩm)</h4>
              </div>
              <ul className="rw-rule-list">
                <li>
                  🔒 <b>Trần Cấp Cải Tiến Theo Phẩm Cần:</b> <b>N (+2)</b> · <b>R (+3)</b> · <b>SR (+4)</b> ·{' '}
                  <b>SSR (+5)</b> · <b>UR (+6)</b> · <b>MYTHIC (+8)</b> — không thể cường hóa vô hạn!
                </li>
                <li>
                  🛡️ <b>Độ Bền Tối Đa:</b> +6% mỗi bậc (N +2: <b>+12%</b> · SR +4: <b>+24%</b> · MYTHIC +8: <b>+48%</b>).
                </li>
                <li>
                  ✨ <b>Cơ Hội Cá Hiếm:</b> +1.5% mỗi bậc (tối đa <b>+12%</b> ở +8 — vừa phải, giữ trọn giá trị phẩm cần).
                </li>
                <li>
                  ⚡ <b>Tốc Độ Cá Cắn:</b> Giảm 1% thời gian chờ mỗi bậc (tối đa <b>-8%</b> ở +8).
                </li>
                <li>
                  📏 <b>Kích Thước Cá:</b> +0.01 mỗi bậc (tối đa <b>+0.08</b> ở +8).
                </li>
                <li>
                  🌟 <b>Cơ Hội Cá Đột Biến:</b> +0.5% mỗi bậc (tối đa <b>+4%</b> ở +8).
                </li>
                <li>
                  🎯 <b>Vùng Kéo &amp; Chống Đứt:</b> +0.25% vùng kéo &amp; -1.5% đứt cước mỗi bậc (tối đa <b>+2%</b> vùng
                  kéo &amp; <b>-12%</b> đứt cước ở +8).
                </li>
                <li>
                  🍀 <b>Bùa Chúc Phúc &amp; Lò Rèn:</b> +1 → +2 thành công 100%. Từ +3 trở đi có thể gắn Bùa Chúc Phúc
                  (+12% tỷ lệ thành công — <b>KHÔNG chống hao độ bền</b>); mỗi lần trượt hao -15% độ bền và tích +8% Chúc Phúc.
                </li>
              </ul>
            </div>
          </div>

          {/* 5 Rod Families & Dedicated Fuels */}
          <div className="rw-card">
            <div className="rw-card-head">
              <h4>⛽ 5 Dòng Cần Câu &amp; Nhiên Liệu Chuyên Biệt</h4>
            </div>
            <div className="rw-fam-grid">
              {ROD_FAMILY_LIST.map((fam) => {
                const fuel = ROD_MATERIAL_BY_ID[fam.fuelId];
                const samples = familySamples[fam.id] ?? [];
                return (
                  <div
                    key={fam.id}
                    className="rw-fam-card"
                    style={{ ['--fam' as string]: fam.accent } as CSSProperties}
                  >
                    <div className="rw-fc-head">
                      <MaterialArtSvg id={fam.fuelId} size={36} />
                      <div>
                        <b style={{ color: fam.accent }}>
                          {fam.emoji} {fam.name}
                        </b>
                        <small>
                          Nhiên liệu: <b>{fuel.name}</b> (🪙{fmt(fuel.priceGold ?? 0)})
                        </small>
                      </div>
                    </div>
                    <p>{fam.desc}</p>
                    <div className="rw-fc-samples">
                      {samples.map((s) => (
                        <span key={s.name} style={{ borderColor: `${RARITY_COLOR[s.rarity]}55`, color: RARITY_COLOR[s.rarity] }}>
                          {s.name}
                        </span>
                      ))}
                    </div>
                    <button
                      type="button"
                      className="rw-btn ghost sm"
                      onClick={() => jumpToMaterialInShop(fam.fuelId)}
                    >
                      🛒 Mua {fuel.shortName} (đang có {getRodMaterialCount(g, fam.fuelId)})
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const ROD_WORKSHOP_CSS = `
.rw-root {
  display: flex;
  flex-direction: column;
  gap: 12px;
  color: #e2e8f0;
}

.rw-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 10px 12px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.92), rgba(20, 32, 60, 0.88));
  border: 1px solid rgba(250, 204, 21, 0.22);
}

.rw-tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.rw-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 13px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.65);
  color: #cbd5e1;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
}

.rw-tab:hover {
  border-color: rgba(250, 204, 21, 0.48);
  color: #fffbeb;
}

.rw-tab.on.is-forge {
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.28), rgba(234, 88, 12, 0.28));
  border-color: rgba(251, 191, 36, 0.72);
  color: #fef3c7;
  box-shadow: 0 4px 16px rgba(245, 158, 11, 0.2);
}

.rw-tab.on.is-shop {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.26), rgba(14, 165, 233, 0.24));
  border-color: rgba(52, 211, 153, 0.72);
  color: #ecfdf5;
}

.rw-tab.on.is-guide {
  background: linear-gradient(135deg, rgba(168, 85, 247, 0.26), rgba(59, 130, 246, 0.24));
  border-color: rgba(192, 132, 252, 0.72);
  color: #f3e8ff;
}

.rw-tab-cnt {
  font-style: normal;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.7);
  color: #fde68a;
}

.rw-tab-alert {
  font-style: normal;
  display: inline-grid;
  place-items: center;
  width: 17px;
  height: 17px;
  border-radius: 50%;
  background: #ef4444;
  color: #fff;
  font-size: 11px;
  font-weight: 900;
}

.rw-wallet {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.rw-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 800;
  border: 1px solid rgba(148, 163, 184, 0.24);
  background: rgba(15, 23, 42, 0.8);
  color: #f8fafc;
}

.rw-pill.gold { border-color: rgba(250, 204, 21, 0.42); color: #fde68a; }
.rw-pill.shell { border-color: rgba(244, 114, 182, 0.42); color: #fbcfe8; }
.rw-pill.gem { border-color: rgba(56, 189, 248, 0.42); color: #bae6fd; }
.rw-pill.kit,
.rw-pill.charm {
  cursor: pointer;
  border-color: rgba(52, 211, 153, 0.4);
  color: #a7f3d0;
}
.rw-pill.charm { border-color: rgba(251, 191, 36, 0.45); color: #fde68a; }

/* ---- FORGE 2-COLUMN LAYOUT ---- */
.rw-forge-layout {
  display: grid;
  grid-template-columns: 280px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}

.rw-rod-rail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: 16px;
  background: rgba(10, 17, 34, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.18);
  max-height: 620px;
}

.rw-rail-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 13px;
  color: #f8fafc;
  padding: 2px 4px;
}

.rw-broken-badge {
  font-size: 11px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(239, 68, 68, 0.16);
  border: 1px solid rgba(248, 113, 113, 0.4);
  color: #fca5a5;
}

.rw-rail-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
  padding-right: 2px;
}

.rw-rod-item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  text-align: left;
  padding: 8px 9px;
  border-radius: 12px;
  border: 1px solid rgba(148, 163, 184, 0.16);
  background: rgba(15, 23, 42, 0.72);
  color: #e2e8f0;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, transform 0.12s ease;
}

.rw-rod-item:hover {
  border-color: color-mix(in srgb, var(--rc) 60%, transparent);
  background: rgba(22, 34, 62, 0.86);
}

.rw-rod-item.sel {
  border-color: var(--rc);
  background: linear-gradient(135deg, color-mix(in srgb, var(--rc) 20%, rgba(15, 23, 42, 0.94)), rgba(15, 23, 42, 0.92));
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--rc) 45%, transparent) inset;
}

.rw-rod-item.warn:not(.sel) {
  border-color: rgba(248, 113, 113, 0.48);
}

.rw-ri-art {
  flex-shrink: 0;
  display: grid;
  place-items: center;
  width: 60px;
  height: 36px;
  border-radius: 9px;
  background: rgba(2, 6, 23, 0.65);
  border: 1px solid color-mix(in srgb, var(--rc) 32%, transparent);
}

.rw-ri-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.rw-ri-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
}

.rw-ri-name {
  font-size: 12.5px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rw-plus-chip {
  flex-shrink: 0;
  font-style: normal;
  font-size: 10.5px;
  font-weight: 900;
  padding: 1px 5px;
  border-radius: 6px;
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #fffbeb;
}

.rw-ri-sub {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  font-weight: 700;
  flex-wrap: wrap;
}

.rw-rar-tag { font-weight: 900; }

.rw-eq-tag {
  padding: 0 5px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.22);
  color: #6ee7b7;
  font-size: 9.5px;
}

.rw-ri-dur-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.rw-mini-bar {
  flex: 1;
  height: 5px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.9);
  overflow: hidden;
}

.rw-mini-fill {
  height: 100%;
  border-radius: inherit;
  transition: width 0.25s ease;
}

.rw-mini-fill.is-ok, .rw-dur-fill.is-ok { background: linear-gradient(90deg, #10b981, #34d399); }
.rw-mini-fill.is-mid, .rw-dur-fill.is-mid { background: linear-gradient(90deg, #f59e0b, #fbbf24); }
.rw-mini-fill.is-low, .rw-dur-fill.is-low { background: linear-gradient(90deg, #f97316, #fb923c); }
.rw-mini-fill.is-crit, .rw-dur-fill.is-crit { background: linear-gradient(90deg, #dc2626, #f87171); }

.rw-mini-num { font-size: 10px; font-weight: 800; color: #94a3b8; }
.rw-mini-num.is-low, .rw-dur-top b.is-low { color: #fb923c; }
.rw-mini-num.is-crit, .rw-dur-top b.is-crit { color: #f87171; }
.rw-dur-top b.is-ok { color: #34d399; }
.rw-dur-top b.is-mid { color: #fbbf24; }

/* ---- STAGE COLUMN ---- */
.rw-stage-col {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.rw-hero-card {
  position: relative;
  padding: 14px 16px;
  border-radius: 18px;
  background:
    radial-gradient(ellipse 65% 55% at 50% 42%, color-mix(in srgb, var(--rc) 20%, transparent), transparent 72%),
    linear-gradient(155deg, rgba(15, 23, 42, 0.96), rgba(9, 14, 30, 0.98));
  border: 1px solid color-mix(in srgb, var(--rc) 46%, rgba(148, 163, 184, 0.22));
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.42);
  overflow: hidden;
  transition: box-shadow 0.25s ease, border-color 0.25s ease;
}

.rw-hero-card.fx-ok {
  border-color: #fde047;
  box-shadow: 0 0 34px rgba(250, 204, 21, 0.52);
}
.rw-hero-card.fx-fail {
  border-color: #f87171;
  box-shadow: 0 0 28px rgba(239, 68, 68, 0.45);
}
.rw-hero-card.fx-repair {
  border-color: #34d399;
  box-shadow: 0 0 28px rgba(16, 185, 129, 0.45);
}

.rw-hero-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}

.rw-hero-title-wrap {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.rw-hero-rar {
  align-self: flex-start;
  font-size: 11px;
  font-weight: 900;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid;
  background: rgba(2, 6, 23, 0.65);
}

.rw-hero-name {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  color: #ffffff;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.rw-hero-plus {
  font-size: 14px;
  padding: 2px 9px;
  border-radius: 9px;
  background: linear-gradient(135deg, #f59e0b, #ea580c);
  color: #fffbeb;
  box-shadow: 0 3px 12px rgba(245, 158, 11, 0.45);
}

.rw-hero-family {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.rw-fam-pill {
  font-size: 11.5px;
  font-weight: 800;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid;
  background: rgba(15, 23, 42, 0.78);
}

.rw-fuel-pill {
  font-size: 11.5px;
  font-weight: 700;
  padding: 3px 10px;
  border-radius: 999px;
  border: 1px solid rgba(250, 204, 21, 0.3);
  background: rgba(30, 41, 59, 0.78);
  color: #e2e8f0;
  cursor: pointer;
}

.rw-fuel-pill:hover {
  border-color: rgba(250, 204, 21, 0.7);
  color: #fef9c3;
}

.rw-equip-btn {
  padding: 7px 13px;
  border-radius: 11px;
  border: 1px solid rgba(56, 189, 248, 0.55);
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.28), rgba(37, 99, 235, 0.28));
  color: #e0f2fe;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.rw-equipped-pill {
  padding: 5px 11px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.45);
  color: #6ee7b7;
  font-size: 11.5px;
  font-weight: 800;
}

.rw-hero-visual {
  display: grid;
  place-items: center;
  padding: 12px 0 10px;
}

.rw-dur-box {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.rw-dur-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12.5px;
}

.rw-dur-rule {
  font-size: 11px;
  color: #fca5a5;
  font-weight: 700;
}

.rw-dur-track {
  height: 9px;
  border-radius: 999px;
  background: rgba(30, 41, 59, 0.92);
  overflow: hidden;
}

.rw-dur-fill {
  height: 100%;
  border-radius: inherit;
  transition: width 0.3s ease;
}

/* ---- GENERIC CARDS ---- */
.rw-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 13px 15px;
  border-radius: 16px;
  background: rgba(12, 20, 38, 0.92);
  border: 1px solid rgba(148, 163, 184, 0.2);
}

.rw-repair-card.is-urgent {
  border-color: rgba(248, 113, 113, 0.68);
  box-shadow: 0 0 22px rgba(239, 68, 68, 0.2);
}

.rw-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.rw-card-head h4 {
  margin: 0;
  font-size: 14.5px;
  font-weight: 900;
  color: #f8fafc;
}

.rw-full-badge {
  font-size: 11.5px;
  font-weight: 800;
  color: #6ee7b7;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.16);
}

.rw-need-badge {
  font-size: 11.5px;
  font-weight: 800;
  color: #fde68a;
  padding: 2px 9px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.18);
}

.rw-repair-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.rw-rep-opt {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 9px;
  padding: 10px 11px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.18);
}

.rw-rep-info {
  display: flex;
  align-items: flex-start;
  gap: 9px;
}

.rw-rep-icon {
  flex-shrink: 0;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.68);
  display: grid;
  place-items: center;
}

.rw-rep-info b {
  display: block;
  font-size: 13px;
  color: #f8fafc;
}

.rw-rep-info small {
  display: block;
  margin-top: 2px;
  font-size: 11.5px;
  line-height: 1.35;
  color: #94a3b8;
}

.rw-rep-acts {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 6px;
  flex-wrap: wrap;
}

/* ---- ANVIL STATS & INGREDIENTS ---- */
.rw-step-arrow {
  margin-left: 6px;
  font-size: 12.5px;
  color: #fde68a;
}

.rw-max-tag {
  margin-left: 6px;
  font-size: 12px;
  color: #fde047;
}

.rw-rate-pill {
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.16);
  border: 1px solid rgba(251, 191, 36, 0.42);
  color: #fef3c7;
}

.rw-rate-pill em {
  font-style: normal;
  color: #4ade80;
  font-weight: 800;
}

.rw-stats-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 7px;
}

.rw-stat-box {
  padding: 8px 10px;
  border-radius: 11px;
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(148, 163, 184, 0.16);
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rw-stat-box span {
  font-size: 11px;
  color: #94a3b8;
  font-weight: 700;
}

.rw-stat-box b {
  font-size: 13px;
  color: #f8fafc;
}

.rw-stat-box em.up {
  font-style: normal;
  color: #4ade80;
}

.rw-recipe-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 8px;
}

.rw-ing-tile {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 9px 10px;
  border-radius: 12px;
  text-align: left;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.8);
  color: #e2e8f0;
}

.rw-ing-tile.clickable {
  cursor: pointer;
  transition: border-color 0.14s ease, transform 0.12s ease;
}

.rw-ing-tile.clickable:hover {
  transform: translateY(-1px);
  border-color: rgba(250, 204, 21, 0.55);
}

.rw-ing-tile.ok { border-color: rgba(52, 211, 153, 0.38); }
.rw-ing-tile.lack { border-color: rgba(248, 113, 113, 0.55); background: rgba(69, 10, 10, 0.24); }
.rw-ing-tile.is-fuel { box-shadow: inset 0 0 0 1px rgba(250, 204, 21, 0.18); }

.rw-ing-ico {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.72);
  display: grid;
  place-items: center;
}

.rw-ing-ico.gold { font-size: 20px; }

.rw-ing-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rw-ing-info b {
  font-size: 12.5px;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rw-ing-tag {
  font-size: 10.5px;
  font-weight: 700;
  color: #94a3b8;
}

.rw-ing-qty {
  text-align: right;
  flex-shrink: 0;
}

.rw-ing-qty b {
  display: block;
  font-size: 13px;
  color: #f8fafc;
}

.rw-ing-tile.ok .rw-ing-qty small { color: #6ee7b7; }
.rw-ing-tile.lack .rw-ing-qty small { color: #fca5a5; }

.rw-charm-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  padding: 9px 11px;
  border-radius: 12px;
  background: rgba(251, 191, 36, 0.08);
  border: 1px solid rgba(251, 191, 36, 0.28);
}

.rw-charm-toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: #fef3c7;
  cursor: pointer;
}

.rw-charm-toggle.empty {
  opacity: 0.72;
  cursor: not-allowed;
}

.rw-charm-toggle em {
  font-style: normal;
  color: #fde68a;
}

.rw-forge-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}

.rw-forge-foot {
  margin: 0;
  font-size: 11.5px;
  color: #94a3b8;
  line-height: 1.4;
}

.rw-max-banner {
  padding: 12px 14px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(250, 204, 21, 0.16), rgba(245, 158, 11, 0.1));
  border: 1px solid rgba(250, 204, 21, 0.45);
  color: #fef9c3;
  font-size: 13px;
  line-height: 1.45;
}

/* ---- BUTTONS ---- */
.rw-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 8px 13px;
  border-radius: 11px;
  border: 1px solid transparent;
  font-size: 12.5px;
  font-weight: 800;
  cursor: pointer;
  transition: transform 0.12s ease, filter 0.14s ease, opacity 0.14s ease;
}

.rw-btn.sm { padding: 6px 10px; font-size: 11.5px; border-radius: 9px; }
.rw-btn:hover:not(:disabled) { filter: brightness(1.09); transform: translateY(-1px); }
.rw-btn:active:not(:disabled) { transform: scale(0.98); }
.rw-btn:disabled { opacity: 0.42; cursor: not-allowed; }

.rw-btn.gold { background: linear-gradient(135deg, #f59e0b, #d97706); color: #fffbeb; border-color: rgba(254, 240, 138, 0.42); }
.rw-btn.emerald { background: linear-gradient(135deg, #10b981, #059669); color: #ecfdf5; border-color: rgba(167, 243, 208, 0.4); }
.rw-btn.sky { background: linear-gradient(135deg, #0ea5e9, #0284c7); color: #f0f9ff; border-color: rgba(186, 230, 253, 0.4); }
.rw-btn.shell { background: linear-gradient(135deg, #ec4899, #be185d); color: #fdf2f8; }
.rw-btn.gem { background: linear-gradient(135deg, #6366f1, #4338ca); color: #eef2ff; }
.rw-btn.ghost { background: rgba(30, 41, 59, 0.85); color: #e2e8f0; border-color: rgba(148, 163, 184, 0.34); }
.rw-btn.amber-outline { background: rgba(245, 158, 11, 0.14); color: #fde68a; border-color: rgba(251, 191, 36, 0.55); }
.rw-btn.forge-go {
  padding: 10px 18px;
  font-size: 13.5px;
  background: linear-gradient(135deg, #f97316, #ea580c 55%, #dc2626);
  color: #fffbeb;
  border-color: rgba(254, 215, 170, 0.65);
  box-shadow: 0 6px 22px rgba(234, 88, 12, 0.38);
}

/* ---- TAB 2: MATERIAL SHOP ---- */
.rw-shop-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.rw-rec-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 14px;
  border-radius: 15px;
  background: linear-gradient(135deg, color-mix(in srgb, var(--fam) 16%, rgba(15, 23, 42, 0.94)), rgba(15, 23, 42, 0.94));
  border: 1px solid color-mix(in srgb, var(--fam) 52%, transparent);
}

.rw-rec-left {
  display: flex;
  align-items: center;
  gap: 11px;
}

.rw-rec-k {
  display: block;
  font-size: 10.5px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #94a3b8;
  font-weight: 800;
}

.rw-rec-left b { display: block; font-size: 13.5px; color: #f8fafc; }
.rw-rec-left small { display: block; font-size: 11.5px; color: #cbd5e1; }
.rw-rec-acts { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }

.rw-shop-filters {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.rw-filter-btn {
  padding: 7px 12px;
  border-radius: 999px;
  border: 1px solid rgba(148, 163, 184, 0.22);
  background: rgba(15, 23, 42, 0.72);
  color: #cbd5e1;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
}

.rw-filter-btn.on {
  background: rgba(16, 185, 129, 0.22);
  border-color: rgba(52, 211, 153, 0.72);
  color: #ecfdf5;
}

.rw-shop-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
  gap: 10px;
}

.rw-shop-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-radius: 15px;
  background: linear-gradient(160deg, rgba(15, 23, 42, 0.94), rgba(9, 15, 30, 0.96));
  border: 1px solid color-mix(in srgb, var(--ac) 28%, rgba(148, 163, 184, 0.18));
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.rw-shop-card.is-match {
  border-color: color-mix(in srgb, var(--ac) 65%, transparent);
}

.rw-shop-card.is-hi {
  border-color: #fde047;
  box-shadow: 0 0 24px rgba(250, 204, 21, 0.38);
}

.rw-sc-top {
  display: flex;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 10px;
}

.rw-sc-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.rw-sc-acts {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.rw-sc-art {
  flex-shrink: 0;
  width: 50px;
  height: 50px;
  border-radius: 13px;
  background: radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--ac) 24%, rgba(2, 6, 23, 0.9)), rgba(2, 6, 23, 0.92));
  border: 1px solid color-mix(in srgb, var(--ac) 42%, transparent);
  display: grid;
  place-items: center;
}

.rw-sc-head {
  flex: 1;
  min-width: 0;
}

.rw-sc-head h5 {
  margin: 3px 0 0;
  font-size: 14px;
  font-weight: 900;
  color: #f8fafc;
}

.rw-sc-badges {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  font-size: 10.5px;
  font-weight: 800;
}

.rw-sc-rar { font-weight: 900; }
.rw-sc-cat { color: #94a3b8; }
.rw-sc-match {
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.22);
  color: #6ee7b7;
}

.rw-sc-owned {
  flex-shrink: 0;
  font-size: 11px;
  font-weight: 800;
  padding: 3px 8px;
  border-radius: 999px;
  background: rgba(30, 41, 59, 0.9);
  color: #cbd5e1;
}

.rw-sc-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.4;
  color: #cbd5e1;
}

.rw-sc-used {
  font-size: 11.5px;
  line-height: 1.38;
  color: #fde68a;
  padding: 6px 8px;
  border-radius: 9px;
  background: rgba(2, 6, 23, 0.55);
  border: 1px solid rgba(250, 204, 21, 0.16);
}

.rw-sc-buy-row {
  margin-top: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

/* ---- TAB 3: GUIDE ---- */
.rw-guide-wrap {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.rw-guide-grid-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.rw-dur-table {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.rw-dt-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  padding: 6px 10px;
  border-radius: 9px;
  background: rgba(15, 23, 42, 0.74);
  font-size: 12px;
}

.rw-rule-list {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 12.5px;
  line-height: 1.45;
  color: #cbd5e1;
}

.rw-fam-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 10px;
}

.rw-fam-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 11px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.82);
  border: 1px solid color-mix(in srgb, var(--fam) 38%, rgba(148, 163, 184, 0.18));
}

.rw-fc-head {
  display: flex;
  align-items: center;
  gap: 9px;
}

.rw-fc-head b { display: block; font-size: 13px; }
.rw-fc-head small { display: block; font-size: 11.5px; color: #cbd5e1; }
.rw-fam-card p { margin: 0; font-size: 11.5px; line-height: 1.4; color: #94a3b8; }

.rw-fc-samples {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.rw-fc-samples span {
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 7px;
  border: 1px solid;
  background: rgba(2, 6, 23, 0.58);
}

/* ---- HARDCORE REPAIR ITEMS & DAILY LIMIT BADGES ---- */
.rw-pill.oil {
  background: rgba(245, 158, 11, 0.16);
  border-color: rgba(251, 191, 36, 0.48);
  color: #fde68a;
  cursor: pointer;
}
.rw-pill.elixir {
  background: rgba(244, 63, 94, 0.18);
  border-color: rgba(251, 113, 133, 0.52);
  color: #fecdd3;
  cursor: pointer;
}
.rw-no-guarantee-note {
  padding: 8px 11px;
  border-radius: 11px;
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(251, 191, 36, 0.36);
  color: #fde68a;
  font-size: 11.4px;
  line-height: 1.45;
}
.rw-rep-ing-row {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.rw-rep-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 8px;
  border-radius: 8px;
  font: inherit;
  font-size: 11px;
  font-weight: 700;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(2, 6, 23, 0.56);
  color: #e2e8f0;
  font-variant-numeric: tabular-nums;
}
.rw-rep-chip.ok {
  border-color: rgba(52, 211, 153, 0.46);
  background: rgba(16, 185, 129, 0.16);
  color: #a7f3d0;
}
.rw-rep-chip.lack {
  border-color: rgba(248, 113, 113, 0.52);
  background: rgba(239, 68, 68, 0.16);
  color: #fecaca;
}
.rw-rep-chip.clickable {
  cursor: pointer;
  transition: transform 0.12s ease, filter 0.12s ease;
}
.rw-rep-chip.clickable:hover {
  transform: translateY(-1px);
  filter: brightness(1.12);
}
.rw-daily-pill {
  font-size: 10px;
  font-weight: 800;
  padding: 1.5px 7px;
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.18);
  border: 1px solid rgba(251, 191, 36, 0.48);
  color: #fde68a;
  font-variant-numeric: tabular-nums;
}
.rw-daily-pill.empty {
  background: rgba(239, 68, 68, 0.22);
  border-color: rgba(248, 113, 113, 0.58);
  color: #fecaca;
}
.rw-sc-gacha {
  font-size: 11px;
  font-weight: 700;
  color: #7dd3fc;
  background: rgba(14, 165, 233, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.28);
  border-radius: 9px;
  padding: 5px 8px;
  line-height: 1.35;
}
.rw-shop-card.is-repair-item {
  border-color: color-mix(in srgb, var(--ac, #34d399) 46%, rgba(255, 255, 255, 0.16));
}

/* ---- MOBILE RESPONSIVE ---- */
@media (max-width: 860px) {
  .rw-forge-layout {
    grid-template-columns: 1fr;
  }
  .rw-rod-rail {
    max-height: none;
  }
  .rw-rail-list {
    flex-direction: row;
    overflow-x: auto;
    overflow-y: hidden;
    padding-bottom: 4px;
  }
  .rw-rod-item {
    flex: 0 0 218px;
  }
  .rw-repair-grid,
  .rw-guide-grid-2 {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 560px) {
  .rw-top {
    padding: 8px;
    gap: 7px;
  }
  .rw-tabs,
  .rw-wallet {
    width: 100%;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    touch-action: pan-x;
    -webkit-overflow-scrolling: touch;
    padding-bottom: 2px;
  }
  .rw-tabs::-webkit-scrollbar,
  .rw-wallet::-webkit-scrollbar {
    display: none;
  }
  .rw-tab {
    flex-shrink: 0;
    padding: 7px 10px;
    min-height: 36px;
    font-size: 12px;
  }
  .rw-pill {
    flex-shrink: 0;
    min-height: 30px;
    font-size: 11.2px;
  }
  .rw-stats-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .rw-shop-grid {
    grid-template-columns: 1fr;
  }
  .rw-forge-actions {
    flex-direction: column;
    align-items: stretch;
  }
  .rw-hero-name {
    font-size: 17px;
  }
  .rw-btn.sm,
  .rw-filter-btn,
  .rw-rep-chip.clickable {
    min-height: 34px;
  }
}

@media (max-height: 500px) and (min-width: 600px) {
  .rw-forge-layout {
    grid-template-columns: 204px minmax(0, 1fr);
    gap: 10px;
  }
  .rw-rod-rail {
    max-height: calc(100dvh - 110px);
    padding: 8px;
  }
  .rw-rail-list {
    flex-direction: column;
    overflow-y: auto;
    overflow-x: hidden;
    padding-bottom: 0;
  }
  .rw-rod-item {
    flex: 0 0 auto;
  }
  .rw-top {
    padding: 7px 10px;
    gap: 6px;
  }
}
`;
