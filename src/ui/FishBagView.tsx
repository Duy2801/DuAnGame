import { useEffect, useMemo, useState } from 'react';
import { getCurrentSeason, SEASONS } from '../game/config/seasons';
import { isNight } from '../game/clock';
import {
  MAP_CLIMATE_PROFILES,
  WEATHERS,
  WEATHER_ORDER,
  evaluateSpeciesWeather,
  getEffectiveWeather,
  type WeatherId,
} from '../game/config/weather';
import { ALL_FISH_SPECIES, FISHING_ZONES, ZONE_BY_ID, type FishSpeciesDef } from '../game/config/fishingZones';
import {
  EVENT_ZONE_TELEPORT,
  FISH_MUTATIONS,
  MAP_DISPLAY_NAME,
  getTimedMapStatus,
  isTimedMap,
} from '../game/config/events';
import { getSpeciesStarInfo } from '../game/config/fishingFeatures';
import { FISHING_SCENARIO_GUIDE } from '../game/config/fishingEncounters';
import { AQUARIUM_HABITATS, MAX_TANK_FISH } from '../game/config/enchants';
import { fishKg } from '../game/config/life';
import {
  addFishToMuseumTank,
  effectiveFishSellGold,
  syncFishBag,
  toggleLockFish,
} from '../game/logic/life';
import { getBagCapacity, lockValuableFish } from '../game/logic/fishingFeatures';
import { useGame } from '../store';
import { pushAll } from '../services/online';
import { FISH_RARITY_COLOR, FISH_RARITY_NAME } from '../services/fishingApi';
import type { AquariumHabitatId, CaughtFish, FishingMapId } from '../game/types';
import { FishVisual } from '../art/fishArt';
import { MUTATION_VISUAL_STYLES, MutationBadge, MutationSparkleOverlay } from '../art/fishingVisuals';
import { fmt } from '../game/utils';
import { sfx } from '../world/sfx';
import { bus, worldInfo } from '../world/bus';
import { AquariumView, MAX_AQUARIUM_FISH, readAquariumTankUuids } from './AquariumView';

type MainTab = 'bag' | 'compendium' | 'aquarium';
type BagFilter = 'all' | 'unlocked' | 'mutated' | 'crown' | 'locked';
type BagSort = 'value' | 'size' | 'newest';
type CompWorldFilter = 'all' | FishingMapId | 'seasons';
type CompSubFilter = 'all' | `z${number}` | 'spring' | 'summer' | 'autumn' | 'winter';
type CompRarityFilter = 'all' | 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
type CompCaughtFilter = 'all' | 'caught' | 'uncaught';
type CompWeatherFilter = 'all' | 'active_now' | WeatherId | 'night' | 'day';

const COMP_WEATHER_TABS: { id: CompWeatherFilter; label: string }[] = [
  { id: 'all', label: '🌤️ Mọi thời tiết' },
  { id: 'active_now', label: '✅ Đang xuất hiện' },
  { id: 'clear', label: '☀️ Quang' },
  { id: 'windy', label: '🍃 Gió Mạnh' },
  { id: 'fog', label: '🌫️ Sương Mù' },
  { id: 'rain', label: '🌧️ Mưa / Tuyết' },
  { id: 'storm', label: '⛈️ Giông Bão' },
  { id: 'night', label: '🌙 Ban Đêm' },
  { id: 'day', label: '☀️ Ban Ngày' },
];

const WORLD_FILTER_TABS: { id: CompWorldFilter; label: string; cls?: string }[] = [
  { id: 'all', label: '🌍 Tất cả' },
  { id: 'lake', label: '🏞️ Hồ Thanh Bình' },
  { id: 'coral_island', label: '🏝️ Đảo San Hô', cls: 'is-coral' },
  { id: 'lantern_town', label: '🏮 Phố Đèn Lồng', cls: 'is-lantern' },
  { id: 'aurora_fjord', label: '🌌 Vịnh Cực Quang', cls: 'is-aurora' },
  { id: 'sunset_mirage', label: '🌅 Hải Thị Hoàng Hôn', cls: 'is-sunset' },
  { id: 'starfall_abyss', label: '🌠 Vực Sao Rơi', cls: 'is-starfall' },
  { id: 'seasons', label: '🌸 4 Mùa' },
];

const COMP_RARITY_TABS: { id: CompRarityFilter; label: string }[] = [
  { id: 'all', label: 'Mọi bậc' },
  { id: 'common', label: 'Thường' },
  { id: 'rare', label: 'Hiếm' },
  { id: 'epic', label: 'Sử Thi' },
  { id: 'legendary', label: 'Huyền Thoại' },
  { id: 'mythic', label: 'Thần Thoại' },
];

function normalizeSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

const RARITY_LABELS: Record<string, string> = {
  common: 'Thường',
  uncommon: 'Khá Hiếm',
  rare: 'Hiếm',
  epic: 'Sử Thi',
  legendary: 'Huyền Thoại',
  mythic: 'Thần Thoại',
};

const SEASON_SHORT: Record<string, string> = {
  spring: '🌸 Xuân',
  summer: '☀️ Hạ',
  autumn: '🍁 Thu',
  winter: '❄️ Đông',
};

export function FishBagView({ onClose }: { onClose?: () => void } = {}) {
  const g = useGame((s) => s.game);
  const act = useGame((s) => s.act);
  const apply = useGame((s) => s.apply);
  const nowTick = useGame((s) => s.now);

  const [mainTab, setMainTab] = useState<MainTab>('bag');
  const [bagFilter, setBagFilter] = useState<BagFilter>('all');
  const [bagSort, setBagSort] = useState<BagSort>('value');
  const [compSearch, setCompSearch] = useState('');
  const [compWorld, setCompWorld] = useState<CompWorldFilter>('all');
  const [compSub, setCompSub] = useState<CompSubFilter>('all');
  const [compRarity, setCompRarity] = useState<CompRarityFilter>('all');
  const [compCaught, setCompCaught] = useState<CompCaughtFilter>('all');
  const [compWeather, setCompWeather] = useState<CompWeatherFilter>('all');
  const [showWeatherGuide, setShowWeatherGuide] = useState(false);
  const [selectedSpecies, setSelectedSpecies] = useState<FishSpeciesDef | null>(null);
  const [aquariumRev, setAquariumRev] = useState(0);

  const curMapId: FishingMapId =
    worldInfo.map === 'coral_island' ||
    worldInfo.map === 'lantern_town' ||
    worldInfo.map === 'aurora_fjord' ||
    worldInfo.map === 'sunset_mirage' ||
    worldInfo.map === 'starfall_abyss'
      ? worldInfo.map
      : 'lake';
  const liveSeason = getCurrentSeason(nowTick);
  const curMapWeather = getEffectiveWeather(curMapId, nowTick, isNight(nowTick));

  const bagCapacity = getBagCapacity(g);

  useEffect(() => {
    act((st) => {
      syncFishBag(st);
    });
  }, [act]);

  useEffect(() => {
    return () => {
      bus.emit('typing', false);
    };
  }, []);

  const fishList: CaughtFish[] = g.fishing?.fishBag ?? [];
  const totalCount = fishList.length;
  const bestMap = g.fishing?.best ?? {};

  const tankUuidSet = useMemo(() => {
    const s = new Set(readAquariumTankUuids(g.profile?.name, fishList));
    const tanks = g.aquariumMuseum?.tanks;
    if (tanks) {
      for (const list of Object.values(tanks)) {
        for (const f of list ?? []) {
          if (f?.uuid) s.add(f.uuid);
        }
      }
    }
    return s;
  }, [g.profile?.name, g.aquariumMuseum?.tanks, fishList, aquariumRev]);

  const bagSpeciesCount = useMemo(() => {
    const map: Record<string, number> = {};
    for (const f of fishList) map[f.id] = (map[f.id] ?? 0) + 1;
    return map;
  }, [fishList]);

  const isSpeciesCaught = (id: string) => (bestMap[id] ?? 0) > 0 || (bagSpeciesCount[id] ?? 0) > 0;

  // Thống kê nhanh sức chứa & bảo vệ trong Kho Cá (việc bán & định giá cá thực hiện tại Chợ Cá Cô Tư)
  const unlockedFish = useMemo(() => fishList.filter((f) => !f.locked), [fishList]);
  const valuableUnlockedCount = useMemo(
    () =>
      fishList.filter(
        (f) => !f.locked && (f.rarity !== 'common' || Boolean(f.mutation) || f.crown === 'king' || Boolean(f.isSuperRare)),
      ).length,
    [fishList],
  );
  const allUnlockedGold = useMemo(
    () => unlockedFish.reduce((sum, f) => sum + effectiveFishSellGold(f, nowTick, g).finalGold, 0),
    [unlockedFish, nowTick, g],
  );
  const allUnlockedGems = useMemo(
    () => unlockedFish.reduce((sum, f) => sum + (f.priceGems ?? 0), 0),
    [unlockedFish],
  );
  const mutatedCount = useMemo(() => fishList.filter((f) => Boolean(f.mutation)).length, [fishList]);
  const crownCount = useMemo(() => fishList.filter((f) => Boolean(f.crown)).length, [fishList]);
  const lockedCount = useMemo(() => fishList.filter((f) => Boolean(f.locked)).length, [fishList]);

  // Lọc & sắp xếp Giỏ Cá
  const filteredBag = useMemo(() => {
    const list = fishList.filter((f) => {
      if (bagFilter === 'unlocked') return !f.locked;
      if (bagFilter === 'mutated') return Boolean(f.mutation);
      if (bagFilter === 'crown') return Boolean(f.crown);
      if (bagFilter === 'locked') return Boolean(f.locked);
      return true;
    });
    return [...list].sort((a, b) => {
      if (bagSort === 'size') {
        if (b.cm !== a.cm) return b.cm - a.cm;
        return b.caughtAt - a.caughtAt;
      }
      if (bagSort === 'newest') {
        return b.caughtAt - a.caughtAt;
      }
      const priceA = (a.priceGems ?? 0) * 1000 + effectiveFishSellGold(a, nowTick, g).finalGold;
      const priceB = (b.priceGems ?? 0) * 1000 + effectiveFishSellGold(b, nowTick, g).finalGold;
      if (priceB !== priceA) return priceB - priceA;
      return b.caughtAt - a.caughtAt;
    });
  }, [fishList, bagFilter, bagSort, nowTick, g]);

  // Thống kê & lọc Cẩm Nang toàn bộ loài cá (6 thế giới + 4 mùa)
  const discoveredCount = useMemo(
    () => ALL_FISH_SPECIES.filter((f) => (bestMap[f.id] ?? 0) > 0 || (bagSpeciesCount[f.id] ?? 0) > 0).length,
    [bestMap, bagSpeciesCount],
  );
  const rawDiscoveryPct = ALL_FISH_SPECIES.length > 0 ? (discoveredCount / ALL_FISH_SPECIES.length) * 100 : 0;
  const discoveryPctLabel =
    discoveredCount > 0 && rawDiscoveryPct < 1
      ? rawDiscoveryPct.toFixed(1)
      : String(Math.round(rawDiscoveryPct));
  const discoveryBarPct = discoveredCount > 0 ? Math.max(1, rawDiscoveryPct) : 0;

  const worldZones = useMemo(() => {
    if (compWorld === 'all' || compWorld === 'seasons') return [];
    return FISHING_ZONES.filter((z) => z.mapId === compWorld);
  }, [compWorld]);

  const filteredCompendium = useMemo(() => {
    const q = normalizeSearch(compSearch.trim());
    return ALL_FISH_SPECIES.filter((f) => {
      const caught = (bestMap[f.id] ?? 0) > 0 || (bagSpeciesCount[f.id] ?? 0) > 0;
      if (compCaught === 'caught' && !caught) return false;
      if (compCaught === 'uncaught' && caught) return false;

      if (compRarity !== 'all') {
        const effRar = f.isSuperRare ? 'mythic' : f.rarity === 'uncommon' ? 'common' : f.rarity;
        if (effRar !== compRarity) return false;
      }

      if (compWorld === 'seasons') {
        if (f.zoneId !== 0 || !f.season) return false;
        if (compSub !== 'all' && f.season !== compSub) return false;
      } else if (compWorld !== 'all') {
        const z = f.zoneId > 0 ? ZONE_BY_ID[f.zoneId] : null;
        if (!z || z.mapId !== compWorld) return false;
        if (compSub.startsWith('z') && f.zoneId !== Number(compSub.slice(1))) return false;
      }

      if (compWeather !== 'all') {
        const z = f.zoneId > 0 ? ZONE_BY_ID[f.zoneId] : null;
        const spMapId: FishingMapId = z?.mapId ?? curMapId;
        const spW = getEffectiveWeather(spMapId, nowTick, isNight(nowTick));
        const ev = evaluateSpeciesWeather(f, spW.id, spW.isNightNow);
        if (compWeather === 'active_now') {
          if (!ev.canSpawn) return false;
          if (f.season && f.season !== liveSeason.id) return false;
        } else if (compWeather === 'night') {
          if (!f.nightOnly) return false;
        } else if (compWeather === 'day') {
          if (!f.dayOnly) return false;
        } else {
          const reqs = f.requiredWeathers?.length ? f.requiredWeathers : f.rainOnly ? ['rain', 'storm'] : [];
          const prefs = f.preferredWeathers ?? [];
          if (!reqs.includes(compWeather) && !prefs.includes(compWeather)) return false;
        }
      }

      if (q) {
        const z = f.zoneId > 0 ? ZONE_BY_ID[f.zoneId] : null;
        const evHint = evaluateSpeciesWeather(f, curMapWeather.id, curMapWeather.isNightNow).hint;
        const hay = normalizeSearch(`${f.name} ${f.desc} ${z?.name ?? ''} ${f.season ? SEASON_SHORT[f.season] : ''} ${evHint}`);
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    compWorld,
    compSub,
    compRarity,
    compCaught,
    compWeather,
    compSearch,
    bestMap,
    bagSpeciesCount,
    curMapId,
    curMapWeather.id,
    curMapWeather.isNightNow,
    liveSeason.id,
    nowTick,
  ]);

  // Khóa bảo vệ cá quý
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

  const handleTeleportToSpecies = (sp: FishSpeciesDef) => {
    const z = sp.zoneId > 0 ? ZONE_BY_ID[sp.zoneId] : null;
    if (!z) {
      // Cá 4 mùa xuất hiện ở mọi vùng -> dịch chuyển ra Bờ Hồ Bình Minh
      const pt = EVENT_ZONE_TELEPORT(1);
      sfx.open();
      setSelectedSpecies(null);
      onClose?.();
      bus.emit('teleport', pt);
      return;
    }
    if (isTimedMap(z.mapId)) {
      const st = getTimedMapStatus(z.mapId, nowTick, g.mapPasses);
      if (!st.open) {
        sfx.click();
        useGame
          .getState()
          .toast(`⏳ ${MAP_DISPLAY_NAME[z.mapId]} là bản đồ khung giờ — mở Hải Đồ để xem lịch hoặc dùng Vé Mở Cổng!`, 'ok');
        setSelectedSpecies(null);
        bus.emit('panel', 'map');
        return;
      }
      sfx.open();
      setSelectedSpecies(null);
      onClose?.();
      bus.emit('teleport', EVENT_ZONE_TELEPORT(z.id));
      return;
    }
    sfx.open();
    setSelectedSpecies(null);
    onClose?.();
    bus.emit('teleport', EVENT_ZONE_TELEPORT(z.id));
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

  // Phase 4: Thả nhanh 1 con cá vào khu bể sinh thái phù hợp trong Bảo Tàng Thủy Cung
  const handleQuickAddToMuseum = (f: CaughtFish) => {
    if (tankUuidSet.has(f.uuid)) {
      sfx.click();
      setMainTab('aquarium');
      return;
    }
    const tanks = g.aquariumMuseum?.tanks ?? {};
    const matchedHab = AQUARIUM_HABITATS.find(
      (h) => f.zoneId >= h.zoneRange[0] && f.zoneId <= h.zoneRange[1],
    );
    const hasSpace = (id: AquariumHabitatId) => (tanks[id]?.length ?? 0) < MAX_TANK_FISH;
    const targetHab =
      (matchedHab && hasSpace(matchedHab.id) ? matchedHab : null) ??
      AQUARIUM_HABITATS.find((h) => hasSpace(h.id)) ??
      null;

    if (!targetHab) {
      useGame.getState().toast('🏛️ Cả 5 bể Bảo Tàng Thủy Cung đều đã đầy — mở tab Thủy Cung để sắp xếp lại nhé!', 'err');
      setMainTab('aquarium');
      return;
    }

    const res = apply((st, now) => addFishToMuseumTank(st, targetHab.id, f.uuid, now));
    if (!res) return;
    if (res.ok) {
      sfx.coin();
      useGame.getState().toast(`🏛️ Đã thả ${f.name} vào bể ${targetHab.emoji} ${targetHab.name}!`, 'ok');
      setAquariumRev((v) => v + 1);
      useGame.getState().saveNow();
      void pushAll();
    } else {
      useGame.getState().toast(res.msg, 'err');
    }
  };

  return (
    <div className="fb-root">
      <style>{FISH_BAG_CSS}</style>

      {/* ==================== CLEAN 3-TAB HEADER + SUMMARY ==================== */}
      <header className="fb-header">
        <div className="fb-tabs" role="tablist" aria-label="Kho cá, Cẩm nang và Thủy cung">
          <button
            type="button"
            role="tab"
            aria-selected={mainTab === 'bag'}
            className={`fb-tab ${mainTab === 'bag' ? 'on' : ''}`}
            onClick={() => {
              sfx.click();
              setMainTab('bag');
            }}
          >
            <span>🧺 Giỏ Cá</span>
            <em className="fb-tab-count">{totalCount}</em>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mainTab === 'compendium'}
            className={`fb-tab ${mainTab === 'compendium' ? 'on' : ''}`}
            onClick={() => {
              sfx.click();
              setMainTab('compendium');
            }}
          >
            <span>📖 Cẩm Nang {ALL_FISH_SPECIES.length} Loài</span>
            <em className="fb-tab-count">
              {discoveredCount}/{ALL_FISH_SPECIES.length}
            </em>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mainTab === 'aquarium'}
            className={`fb-tab ${mainTab === 'aquarium' ? 'on' : ''}`}
            onClick={() => {
              sfx.click();
              setMainTab('aquarium');
            }}
          >
            <span>🐠 Thủy Cung</span>
            <em className="fb-tab-count">
              {tankUuidSet.size}/{MAX_AQUARIUM_FISH}
            </em>
          </button>
        </div>

        <div className="fb-summary">
          <span className="fb-cur gold" title="Vàng hiện có">
            🪙 {fmt(g.gold)}
          </span>
          <span className="fb-cur gem" title="Kim cương hiện có">
            💎 {fmt(g.gems)}
          </span>
          <span className="fb-cur bag" title={`Sức chứa Giỏ Cá hiện tại: ${totalCount}/${bagCapacity} con (nâng cấp tại Xưởng Thuyền)`}>
            🐟 {totalCount}/{bagCapacity}
          </span>
        </div>
      </header>

      {/* ========================================================================
          TAB 1: GIỎ CÁ (LƯU TRỮ, KHÓA BẢO VỆ & THẢ THỦY CUNG — BÁN CÁ TẠI CHỢ CÁ CÔ TƯ!)
         ======================================================================== */}
      {mainTab === 'bag' && (
        <div className="fb-section">
          {/* Thanh quản lý Kho Cá sạch gọn + 1 nút duy nhất sang Chợ Cá Cô Tư */}
          <div className="fb-trade-counter">
            <div className="fb-trade-row1">
              <div className="fb-trade-metrics">
                <span className={`fb-trade-stat ${totalCount >= bagCapacity * 0.85 ? 'near-full' : ''}`}>
                  📦 Sức chứa: <b>{totalCount}/{bagCapacity}</b>
                </span>
                <span className="fb-trade-dot" aria-hidden="true">·</span>
                <span className="fb-trade-stat">
                  🔒 Đang khóa: <b>{lockedCount}</b>
                </span>
                <span className="fb-trade-dot" aria-hidden="true">·</span>
                <span className="fb-trade-stat">
                  💰 Ước tính mở khóa:{' '}
                  <b className="c-amber">🪙 {fmt(allUnlockedGold)}</b>
                  {allUnlockedGems > 0 && <b className="c-sky"> + 💎 {fmt(allUnlockedGems)}</b>}
                </span>
              </div>

              <div className="fb-trade-utils">
                <button
                  type="button"
                  className="fb-smart-btn lock"
                  disabled={valuableUnlockedCount === 0}
                  onClick={handleLockValuable}
                  title="Tự động khóa bảo vệ toàn bộ cá Hiếm+, Đột Biến & Vương Miện chưa khóa"
                >
                  🔒 Khóa cá quý{valuableUnlockedCount > 0 ? ` (${valuableUnlockedCount})` : ''}
                </button>
                <button
                  type="button"
                  className="fb-smart-btn market-jump"
                  style={{
                    background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.28), rgba(20, 184, 166, 0.3))',
                    borderColor: 'rgba(103, 232, 249, 0.6)',
                    color: '#ecfeff',
                  }}
                  onClick={() => {
                    sfx.open();
                    bus.emit('panel', 'fishmarket');
                  }}
                  title="Tới Chợ Cá Cô Tư — Cửa hàng cố định chuyên cân bán & định giá cá"
                >
                  🐟 Tới Chợ Cá Bán &amp; Định Giá →
                </button>
              </div>
            </div>
          </div>

          {/* Crisp Quick Filter Pills + Sort */}
          <div className="fb-filter-toolbar">
            <div className="fb-pills">
              {(
                [
                  { id: 'all', label: `Tất cả (${totalCount})`, cls: '' },
                  { id: 'unlocked', label: `🔓 Chưa khóa (${unlockedFish.length})`, cls: '' },
                  { id: 'mutated', label: `✨ Đột Biến (${mutatedCount})`, cls: 'is-mut' },
                  { id: 'crown', label: `👑 Vương Miện (${crownCount})`, cls: 'is-lantern' },
                  { id: 'locked', label: `🔒 Đang khóa (${lockedCount})`, cls: '' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`fb-pill ${item.cls} ${bagFilter === item.id ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setBagFilter(item.id);
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="fb-sort-pills" aria-label="Sắp xếp">
              {(
                [
                  { id: 'value', label: 'Giá trị' },
                  { id: 'size', label: 'Cỡ cá' },
                  { id: 'newest', label: 'Mới nhất' },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={`fb-sort-btn ${bagSort === s.id ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setBagSort(s.id);
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* Clean High-Contrast Fish Cards (Storage, Lock & Aquarium only) */}
          {filteredBag.length === 0 ? (
            <div className="fb-empty">
              <span className="fb-empty-icon">🐟</span>
              <b>{totalCount === 0 ? 'Giỏ cá đang trống' : 'Không có cá nào khớp bộ lọc'}</b>
              <p>
                {totalCount === 0
                  ? 'Ra bờ thả câu để sưu tầm cá vào Giỏ Cá, Cẩm Nang và Thủy Cung nhé!'
                  : 'Chọn bộ lọc khác để xem các con cá còn lại trong giỏ.'}
              </p>
            </div>
          ) : (
            <div className="fb-grid">
              {filteredBag.map((f) => {
                const seasonDef = SEASONS[f.season];
                const rarKey = f.isSuperRare ? 'mythic' : f.rarity ?? 'common';
                const rarCol = FISH_RARITY_COLOR[rarKey] ?? '#94a3b8';
                const inTank = tankUuidSet.has(f.uuid);
                const mutDef = f.mutation ? FISH_MUTATIONS[f.mutation] : undefined;
                const mutStyle = f.mutation ? MUTATION_VISUAL_STYLES[f.mutation] : undefined;
                const sellCalc = effectiveFishSellGold(f, nowTick, g);

                return (
                  <article
                    key={f.uuid}
                    className={`fb-card ${f.locked ? 'is-locked' : ''} ${f.isSuperRare ? 'is-mythic' : ''} ${mutDef ? 'is-mutated' : ''}`}
                    style={{
                      ['--rc' as string]: mutDef ? mutDef.color : rarCol,
                      ['--mg' as string]: mutDef ? mutDef.glow : rarCol,
                      borderColor: mutStyle && !f.locked ? mutStyle.border : undefined,
                    }}
                  >
                    <div className="fb-card-top">
                      <span className="fb-rar" style={{ color: rarCol, borderColor: `${rarCol}66` }}>
                        <i className="fb-rar-dot" style={{ background: rarCol }} />
                        {RARITY_LABELS[rarKey] ?? FISH_RARITY_NAME[rarKey] ?? rarKey}
                      </span>
                      <div className="fb-card-tags">
                        {f.crown === 'king' && (
                          <span className="fb-crown-tag king" title="Vương Miện Vàng — Top 8% lớn nhất loài!">
                            👑 Vàng
                          </span>
                        )}
                        {f.crown === 'mini' && (
                          <span className="fb-crown-tag mini" title="Vương Miện Tí Hon — Top 8% nhỏ nhất loài!">
                            🎀 Tí Hon
                          </span>
                        )}
                        {inTank && <span className="fb-tank-tag">🐠 Bể</span>}
                        {!f.crown && !inTank && f.locked && (
                          <span className="fb-lock-tag">🔒 Khóa</span>
                        )}
                      </div>
                    </div>

                    <div className={`fb-art ${mutDef ? 'is-mutated' : ''}`}>
                      {f.mutation && <MutationSparkleOverlay mutation={f.mutation} />}
                      <FishVisual fish={f} width={140} height={74} animated />
                      {f.mutation && (
                        <div className="fb-art-mut-badge">
                          <MutationBadge mutation={f.mutation} size="xs" showMult />
                        </div>
                      )}
                    </div>

                    <div className="fb-info" title={`${f.zoneName}${seasonDef ? ` · ${seasonDef.name}` : ''}`}>
                      <h4 className="fb-name">{f.name}</h4>
                      <div className="fb-metrics-price">
                        <span className="fb-size-inline">
                          {f.cm}cm · {f.kg}kg{f.perfectHook ? ' · ⚡' : ''}
                        </span>
                        <span className="fb-price" title="Giá tham khảo tại Chợ Cá Cô Tư">
                          {sellCalc.finalGold > 0 && (f.priceGems ?? 0) > 0 ? (
                            <span className="fb-price-gold">
                              <b className="c-amber">🪙 {fmt(sellCalc.finalGold)}</b>
                              <b className="c-sky fb-price-plus">+💎{fmt(f.priceGems!)}</b>
                            </span>
                          ) : (f.priceGems ?? 0) > 0 ? (
                            <b className="c-sky">💎 {fmt(f.priceGems!)}</b>
                          ) : (
                            <b className="c-amber">🪙 {fmt(sellCalc.finalGold)}</b>
                          )}
                        </span>
                      </div>
                    </div>

                    {/* Hành động Kho Cá gọn gàng: Khóa bảo vệ & Thả Thủy Cung (Bán cá tại Chợ Cá!) */}
                    <div className="fb-card-foot-compact">
                      <button
                        type="button"
                        className={`fb-icon-btn lock ${f.locked ? 'on' : ''}`}
                        style={{ flex: 1, width: 'auto', padding: '0 8px', gap: 4, fontSize: 11.5, fontWeight: 800 }}
                        onClick={() => handleToggleLock(f)}
                        title={f.locked ? 'Đang khóa — bấm để mở khóa' : 'Khóa bảo vệ'}
                      >
                        {f.locked ? '🔒 Đã khóa' : '🔓 Khóa'}
                      </button>
                      <button
                        type="button"
                        className={`fb-icon-btn museum ${inTank ? 'in' : ''}`}
                        style={{ flex: 1, width: 'auto', padding: '0 8px', gap: 4, fontSize: 11.5, fontWeight: 800 }}
                        onClick={() => handleQuickAddToMuseum(f)}
                        title={inTank ? 'Đang trong Thủy Cung — bấm để xem' : 'Thả vào Thủy Cung'}
                      >
                        {inTank ? '🏛️ Trong Bể' : '🏛️ Thủy Cung'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================
          TAB 2: CẨM NANG LOÀI CÁ (ĐỘNG THEO ALL_FISH_SPECIES & FISHING_ZONES)
         ======================================================================== */}
      {mainTab === 'compendium' && (
        <div className="fb-section">
          {/* Progress Header + Live Weather & Guide Toggle */}
          <div className="fb-progress-card">
            <div className="fb-progress-top">
              <h3>📖 Cẩm Nang Cá</h3>
              <div className="fb-progress-actions">
                <button
                  type="button"
                  className={`fb-wguide-btn ${showWeatherGuide ? 'on' : ''}`}
                  onClick={() => {
                    sfx.click();
                    setShowWeatherGuide((v) => !v);
                  }}
                >
                  🌦️ {showWeatherGuide ? 'Ẩn Hướng Dẫn Thời Tiết' : 'Hướng Dẫn Thời Tiết & Xuất Hiện Cá'}
                </button>
                <div className="fb-progress-num">
                  <b>
                    {discoveredCount}/{ALL_FISH_SPECIES.length} loài · {discoveryPctLabel}%
                  </b>
                </div>
              </div>
            </div>
            <div className="fb-progress-track">
              <div className="fb-progress-fill" style={{ width: `${discoveryBarPct}%` }} />
            </div>

            <div className="fb-live-weather-strip">
              <span className="fb-lw-now" style={{ color: curMapWeather.def.color }}>
                <b>
                  {curMapWeather.displayEmoji} {curMapWeather.displayName}
                </b>{' '}
                tại {MAP_DISPLAY_NAME[curMapId]} (còn {curMapWeather.remainingText})
              </span>
              <span className="fb-lw-eff">{curMapWeather.def.summary}</span>
              <span className="fb-lw-next">
                Tiếp: {curMapWeather.nextDisplayEmoji} {curMapWeather.nextDisplayName} · {liveSeason.emoji} {liveSeason.name}
              </span>
            </div>
          </div>

          {/* 🌦️ HƯỚNG DẪN CHI TIẾT THỜI TIẾT, GIÓ, NGÀY/ĐÊM & KHÍ HẬU 6 THẾ GIỚI */}
          {showWeatherGuide && (
            <section className="fb-wguide-panel" aria-label="Hướng dẫn thời tiết và xuất hiện cá">
              <div className="fb-wguide-head">
                <div>
                  <h4>🌦️ Hướng Dẫn Thời Tiết, Gió &amp; Quy Luật Xuất Hiện Cá</h4>
                  <p>
                    Mỗi bản đồ có khí hậu riêng và tự đổi thời tiết mỗi <b>4 phút</b> (kết hợp chu kỳ Ngày/Đêm 12 phút &amp; 4 Mùa 2 giờ).
                    Loài có nhãn <b>Chỉ [...]</b> chỉ xuất hiện khi đúng thời tiết/giờ; loài có nhãn <b>Ưa [...] (×2)</b> sẽ tăng gấp đôi tỉ lệ cắn khi gặp thời tiết yêu thích!
                  </p>
                </div>
              </div>

              <div className="fb-wguide-grid">
                {WEATHER_ORDER.map((wid) => {
                  const wd = WEATHERS[wid];
                  const isNow = curMapWeather.id === wid;
                  return (
                    <div
                      key={wid}
                      className={`fb-wguide-card ${isNow ? 'is-now' : ''}`}
                      style={{ ['--wc' as string]: wd.color }}
                    >
                      <div className="fb-wgc-top">
                        <b>
                          {wd.emoji} {wd.name}
                          {wd.auroraName ? ` / ${wd.auroraName}` : ''}
                        </b>
                        {isNow && <span className="fb-wgc-live">ĐANG DIỄN RA</span>}
                      </div>
                      <div className="fb-wgc-stats">
                        <span>⏱ Cắn {wd.biteMult < 1 ? `${Math.round((wd.biteMult - 1) * 100)}%` : wd.biteMult > 1 ? `+${Math.round((wd.biteMult - 1) * 100)}%` : 'Chuẩn'}</span>
                        <span>✨ Hiếm +{Math.round((wd.rareMult - 1) * 100)}%</span>
                        <span>📏 Cỡ +{Math.round(wd.sizeBonus * 100)}%</span>
                        <span>🧬 ĐB ×{wd.mutationMult}</span>
                        <span>⚡ Khó +{Math.round(wd.diffBonus * 100)}%</span>
                      </div>
                      <p className="fb-wgc-desc">{wd.guideDesc}</p>
                      <div className="fb-wgc-fish">
                        <b>Cá tiêu biểu:</b> {wd.fishHint}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="fb-wguide-extra">
                <div className="fb-wguide-box">
                  <h5>🗺️ Khí Hậu Đặc Trưng 6 Thế Giới</h5>
                  <ul>
                    {(Object.keys(MAP_CLIMATE_PROFILES) as FishingMapId[]).map((mid) => {
                      const prof = MAP_CLIMATE_PROFILES[mid];
                      const mw = getEffectiveWeather(mid, nowTick, isNight(nowTick));
                      return (
                        <li key={mid}>
                          <b>{MAP_DISPLAY_NAME[mid]}</b> ({prof.label}) — Đang:{' '}
                          <span style={{ color: mw.def.color }}>
                            {mw.displayEmoji} {mw.displayName}
                          </span>
                          . {prof.desc}
                        </li>
                      );
                    })}
                  </ul>
                </div>

                <div className="fb-wguide-box">
                  <h5>🌦️ Quy Luật Thời Tiết Ngẫu Nhiên Toàn Thế Giới</h5>
                  <ul>
                    <li>
                      <b>🔄 Chu kỳ tự động:</b> Mỗi thế giới tự động đổi thời tiết ngẫu nhiên đồng bộ mỗi 4 phút — theo dõi thanh thời tiết trên HUD hoặc Hải Đồ <b>[M]</b>.
                    </li>
                    <li>
                      <b>⛈️ Giông Bão:</b> Mở khóa đồng thời cá Bão, cá Mưa và cá Gió, đồng thời tăng mạnh tỉ lệ cá hiếm &amp; kích thước!
                    </li>
                    <li>
                      <b>🌫️ Sương Mù:</b> Cho phép nhiều loài cá <b>🌙 Ban Đêm</b> ló dạng ngay cả vào ban ngày.
                    </li>
                  </ul>
                  <p className="fb-wguide-tip">
                    💡 <b>Mẹo hay:</b> Nếu cần săn loài cá yêu cầu thời tiết riêng, hãy mở Hải Đồ <b>[M]</b> để xem thời tiết đang diễn ra và thời tiết kế tiếp ở cả 6 Thế Giới!
                  </p>
                </div>
              </div>

              <div className="fb-wguide-box">
                <h5>🎣 Quy Luật Cắn Câu &amp; 6 Tình Huống Thực Tế Khi Thả Cần</h5>
                <div className="fb-wguide-grid" style={{ marginTop: 6 }}>
                  {FISHING_SCENARIO_GUIDE.map((sc) => (
                    <div key={sc.id} className="fb-wguide-card" style={{ ['--wc' as string]: '#38bdf8' }}>
                      <div className="fb-wgc-top">
                        <b>
                          {sc.emoji} {sc.title}
                        </b>
                        <span className="fb-wgc-live">{sc.tag}</span>
                      </div>
                      <p className="fb-wgc-desc">{sc.desc}</p>
                      <div className="fb-wgc-fish">
                        <b>💡 Mẹo:</b> {sc.tip}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {/* 2-Level Compendium Filter Bar */}
          <div className="fb-comp-filters-2lvl">
            {/* Row 1: Search + 6 World Tabs + Rarity & Caught Filters */}
            <div className="fb-comp-row1">
              <div className="fb-search-box">
                <input
                  type="text"
                  className="fb-search-input"
                  value={compSearch}
                  placeholder="🔍 Tìm tên loài cá…"
                  onChange={(e) => setCompSearch(e.target.value)}
                  onFocus={() => bus.emit('typing', true)}
                  onBlur={() => bus.emit('typing', false)}
                />
                {compSearch && (
                  <button
                    type="button"
                    className="fb-search-clear"
                    onClick={() => setCompSearch('')}
                    aria-label="Xóa tìm kiếm"
                  >
                    ✕
                  </button>
                )}
              </div>

              <div className="fb-pills">
                {WORLD_FILTER_TABS.map((wt) => (
                  <button
                    key={wt.id}
                    type="button"
                    className={`fb-pill ${wt.cls ?? ''} ${compWorld === wt.id ? 'on' : ''}`}
                    onClick={() => {
                      sfx.click();
                      setCompWorld(wt.id);
                      setCompSub('all');
                    }}
                  >
                    {wt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Row 1b: Rarity + Caught status + Result count */}
            <div className="fb-comp-row-meta">
              <div className="fb-pills">
                {COMP_RARITY_TABS.map((rt) => (
                  <button
                    key={rt.id}
                    type="button"
                    className={`fb-pill sm ${compRarity === rt.id ? 'on' : ''}`}
                    style={
                      rt.id !== 'all' && compRarity !== rt.id
                        ? { color: FISH_RARITY_COLOR[rt.id] }
                        : undefined
                    }
                    onClick={() => setCompRarity(rt.id)}
                  >
                    {rt.label}
                  </button>
                ))}
              </div>

              <div className="fb-sort-pills">
                <button
                  type="button"
                  className={`fb-sort-btn ${compCaught === 'all' ? 'on' : ''}`}
                  onClick={() => setCompCaught('all')}
                >
                  Tất cả ({filteredCompendium.length})
                </button>
                <button
                  type="button"
                  className={`fb-sort-btn ${compCaught === 'caught' ? 'on' : ''}`}
                  onClick={() => setCompCaught(compCaught === 'caught' ? 'all' : 'caught')}
                >
                  ✓ Đã bắt ({discoveredCount})
                </button>
                <button
                  type="button"
                  className={`fb-sort-btn ${compCaught === 'uncaught' ? 'on' : ''}`}
                  onClick={() => setCompCaught(compCaught === 'uncaught' ? 'all' : 'uncaught')}
                >
                  Chưa bắt ({ALL_FISH_SPECIES.length - discoveredCount})
                </button>
              </div>
            </div>

            {/* Row 1c: Bộ lọc Thời Tiết & Giờ */}
            <div className="fb-comp-row2">
              <span className="fb-comp-sub-lbl">Thời tiết:</span>
              <div className="fb-pills">
                {COMP_WEATHER_TABS.map((wt) => (
                  <button
                    key={wt.id}
                    type="button"
                    className={`fb-pill sm ${compWeather === wt.id ? 'on' : ''}`}
                    onClick={() => {
                      sfx.click();
                      setCompWeather(wt.id);
                    }}
                  >
                    {wt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Row 2 (Compact): Zones of Selected World OR 4 Seasons */}
            {(compWorld === 'seasons' || worldZones.length > 0) && (
              <div className="fb-comp-row2">
                <span className="fb-comp-sub-lbl">
                  {compWorld === 'seasons' ? 'Chọn mùa:' : 'Vùng câu:'}
                </span>
                <div className="fb-pills">
                  <button
                    type="button"
                    className={`fb-pill sm ${compSub === 'all' ? 'on' : ''}`}
                    onClick={() => setCompSub('all')}
                  >
                    {compWorld === 'seasons' ? 'Tất cả 4 mùa' : 'Tất cả vùng'}
                  </button>
                  {compWorld === 'seasons'
                    ? (
                        [
                          ['spring', '🌸 Xuân'],
                          ['summer', '☀️ Hạ'],
                          ['autumn', '🍁 Thu'],
                          ['winter', '❄️ Đông'],
                        ] as const
                      ).map(([sid, slbl]) => (
                        <button
                          key={sid}
                          type="button"
                          className={`fb-pill sm ${compSub === sid ? 'on' : ''}`}
                          onClick={() => setCompSub(sid)}
                        >
                          {slbl}
                        </button>
                      ))
                    : worldZones.map((z) => {
                        const zKey: CompSubFilter = `z${z.id}`;
                        return (
                          <button
                            key={z.id}
                            type="button"
                            className={`fb-pill sm ${compSub === zKey ? 'on' : ''}`}
                            onClick={() => setCompSub(zKey)}
                            title={z.sub}
                          >
                            {z.emoji} V{z.id} · {z.name}
                          </button>
                        );
                      })}
                </div>
              </div>
            )}
          </div>

          {/* Illustrated Species Grid */}
          {filteredCompendium.length === 0 ? (
            <div className="fb-empty">
              <span className="fb-empty-icon">🔍</span>
              <b>Không tìm thấy loài cá nào khớp bộ lọc</b>
              <p>Hãy thử xóa từ khóa tìm kiếm hoặc chọn Thế Giới / Bậc Hiếm khác nhé!</p>
            </div>
          ) : (
            <div className="fb-grid">
              {filteredCompendium.map((f: FishSpeciesDef) => {
                const best = bestMap[f.id] ?? 0;
                const inBag = bagSpeciesCount[f.id] ?? 0;
                const caught = isSpeciesCaught(f.id);
                const rarKey = f.isSuperRare ? 'mythic' : f.rarity;
                const rarCol = FISH_RARITY_COLOR[rarKey] ?? '#94a3b8';
                const zoneDef = f.zoneId > 0 ? (ZONE_BY_ID[f.zoneId] ?? null) : null;
                const crowns = g.fishCrowns?.[f.id];
                const speciesCatchCount = caught
                  ? Math.max(1, g.fishCounts?.[f.id] ?? (best ? 1 : 0))
                  : (g.fishCounts?.[f.id] ?? 0);
                const starInfo = getSpeciesStarInfo(speciesCatchCount);

                return (
                  <article
                    key={f.id}
                    role="button"
                    tabIndex={0}
                    className={`fb-card fb-pedia-card is-clickable ${caught ? '' : 'uncaught'} ${f.isSuperRare && caught ? 'is-mythic' : ''} ${starInfo.stars === 3 ? 'is-mastered' : ''}`}
                    style={{ ['--rc' as string]: rarCol }}
                    onClick={() => {
                      sfx.click();
                      setSelectedSpecies(f);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        sfx.click();
                        setSelectedSpecies(f);
                      }
                    }}
                  >
                    <div className="fb-card-top">
                      <span className="fb-rar" style={{ color: rarCol, borderColor: `${rarCol}66` }}>
                        <i className="fb-rar-dot" style={{ background: rarCol }} />
                        {RARITY_LABELS[rarKey] ?? FISH_RARITY_NAME[rarKey] ?? rarKey}
                      </span>
                      <div className="fb-card-tags">
                        {crowns?.king && (
                          <span className="fb-crown-mini king" title="Đã đạt 👑 Vương Miện Vàng!">
                            👑
                          </span>
                        )}
                        {crowns?.mini && (
                          <span className="fb-crown-mini mini" title="Đã đạt 🎀 Vương Miện Tí Hon!">
                            🎀
                          </span>
                        )}
                        {caught ? (
                          <span
                            className={`fb-star-pill s-${starInfo.stars}`}
                            title={`${starInfo.label} (${starInfo.count} con) · +${Math.round(starInfo.goldBonus * 100)}% Vàng · +${Math.round(starInfo.sizeBonus * 100)}% Cỡ${starInfo.mutationBonus > 0 ? ` · +${Math.round(starInfo.mutationBonus * 100)}% Đột Biến` : ''}`}
                          >
                            <span className="fb-stars-glyph" aria-hidden="true">
                              {'★'.repeat(starInfo.stars)}
                              {'☆'.repeat(3 - starInfo.stars)}
                            </span>
                            <em>×{starInfo.count}</em>
                          </span>
                        ) : (
                          <span className="fb-caught-pill no">Chưa rõ</span>
                        )}
                      </div>
                    </div>

                    <div className={`fb-art ${caught ? '' : 'silhouette'}`}>
                      <FishVisual fish={f} width={136} height={70} animated={caught} uncaught={!caught} />
                    </div>

                    <div className="fb-info">
                      <h4 className="fb-name">{caught ? f.name : '??? · Loài chưa khám phá'}</h4>

                      <div className="fb-pedia-rows">
                        {caught ? (
                          <div className="fb-pedia-row">
                            <span>Kỷ lục</span>
                            <b className="c-amber">
                              {best > 0 ? `${best}cm` : 'Đã bắt'}
                              {inBag > 0 ? ` · ×${inBag}` : ''}
                            </b>
                          </div>
                        ) : (
                          <div className="fb-pedia-row">
                            <span>Kỷ lục</span>
                            <b className="c-muted">Chưa bắt</b>
                          </div>
                        )}
                        <div className="fb-pedia-row">
                          <span>Khu vực</span>
                          <b className="c-sky fb-trunc">
                            {zoneDef ? `${zoneDef.emoji} V${zoneDef.id}` : 'Mọi vùng'}
                            {f.season ? ` · ${SEASON_SHORT[f.season]}` : ''}
                            {f.nightOnly ? ' · 🌙' : ''}
                            {f.dayOnly ? ' · ☀️' : ''}
                            {(f.requiredWeathers?.includes('storm') || f.rainOnly) && !f.requiredWeathers?.includes('rain') && !f.requiredWeathers?.includes('windy') && !f.requiredWeathers?.includes('fog')
                              ? ' · ⛈️'
                              : f.requiredWeathers?.includes('rain') || f.rainOnly
                                ? ' · 🌧️'
                                : f.requiredWeathers?.includes('windy')
                                  ? ' · 🍃'
                                  : f.requiredWeathers?.includes('fog')
                                    ? ' · 🌫️'
                                    : f.preferredWeathers?.length
                                      ? ` · ${WEATHERS[f.preferredWeathers[0]].emoji}`
                                      : ''}
                          </b>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================
          TAB 3: THỦY CUNG TRƯNG BÀY CÁ SỐNG ĐỘNG
         ======================================================================== */}
      {mainTab === 'aquarium' && (
        <div className="fb-section">
          <div className="fb-aquarium-jump-banner">
            <b>🏛️ Bảo Tàng Thủy Cung · 5 Khu Bể</b>
            <button
              type="button"
              className="fb-aq-jump-btn"
              onClick={() => {
                sfx.open();
                bus.emit('panel', 'aquarium');
              }}
            >
              🏛️ Mở Toàn Màn Hình →
            </button>
          </div>
          <AquariumView onTankChange={() => setAquariumRev((v) => v + 1)} />
        </div>
      )}

      {/* ========================================================================
          MODAL: 📖 CHI TIẾT LOÀI CÁ (FISH SPECIMEN DETAIL DRAWER)
         ======================================================================== */}
      {selectedSpecies && (() => {
        const sp = selectedSpecies;
        const caught = isSpeciesCaught(sp.id);
        const best = bestMap[sp.id] ?? 0;
        const inBag = bagSpeciesCount[sp.id] ?? 0;
        const rarKey = sp.isSuperRare ? 'mythic' : sp.rarity;
        const rarCol = FISH_RARITY_COLOR[rarKey] ?? '#38bdf8';
        const zoneDef = sp.zoneId > 0 ? ZONE_BY_ID[sp.zoneId] : null;
        const worldName = zoneDef ? MAP_DISPLAY_NAME[zoneDef.mapId] ?? zoneDef.mapId : 'Toàn Bộ 6 Thế Giới';
        const crowns = g.fishCrowns?.[sp.id];
        const timedZone = zoneDef && isTimedMap(zoneDef.mapId);
        const timedOpen = timedZone ? getTimedMapStatus(zoneDef.mapId, nowTick, g.mapPasses).open : true;
        const speciesCatchCount = caught
          ? Math.max(1, g.fishCounts?.[sp.id] ?? (best ? 1 : 0))
          : (g.fishCounts?.[sp.id] ?? 0);
        const starInfo = getSpeciesStarInfo(speciesCatchCount);
        const nextStarInfo = starInfo.nextAt !== null ? getSpeciesStarInfo(starInfo.nextAt) : null;
        const starBarPct =
          starInfo.nextAt === null
            ? 100
            : Math.min(100, Math.round((starInfo.count / Math.max(1, starInfo.nextAt)) * 100));

        const spMapId: FishingMapId = zoneDef?.mapId ?? curMapId;
        const spLiveWeather = getEffectiveWeather(spMapId, nowTick, isNight(nowTick));
        const spWeatherEval = evaluateSpeciesWeather(sp, spLiveWeather.id, spLiveWeather.isNightNow);
        const spSeasonOk = !sp.season || sp.season === liveSeason.id;
        const spCanCatchNow = spWeatherEval.canSpawn && spSeasonOk;

        return (
          <div
            className="fb-modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Chi tiết loài cá"
            onClick={() => setSelectedSpecies(null)}
          >
            <div className="fb-specimen-modal" onClick={(e) => e.stopPropagation()}>
              <div className="fb-appraise-head">
                <h3>{caught ? `${sp.emoji} ${sp.name}` : '??? · Loài Chưa Khám Phá'}</h3>
                <button
                  type="button"
                  className="fb-modal-close"
                  onClick={() => setSelectedSpecies(null)}
                  aria-label="Đóng chi tiết loài cá"
                >
                  ✕
                </button>
              </div>

              <div
                className={`fb-specimen-stage ${caught ? '' : 'silhouette'}`}
                style={{ borderColor: `${rarCol}88` }}
              >
                <FishVisual fish={sp} width={220} height={116} animated={caught} uncaught={!caught} />
                <div className="fb-appraise-stage-badges">
                  <span className="fb-rar" style={{ color: rarCol, borderColor: `${rarCol}66` }}>
                    <i className="fb-rar-dot" style={{ background: rarCol }} />
                    {RARITY_LABELS[rarKey] ?? FISH_RARITY_NAME[rarKey] ?? rarKey}
                  </span>
                  <span className={`fb-caught-pill ${caught ? 'yes' : 'no'}`}>
                    {caught ? '✓ Đã khám phá' : 'Chưa bắt được'}
                  </span>
                  {sp.season && <span className="fb-req-pill season">{SEASON_SHORT[sp.season]}</span>}
                  {spWeatherEval.badges.map((b, idx) => (
                    <span
                      key={idx}
                      className={`fb-req-pill ${b.kind === 'night' ? 'night' : b.kind === 'req' ? 'rain' : 'weather-pref'}`}
                    >
                      {b.text}
                    </span>
                  ))}
                  {timedZone && <span className="fb-req-pill timed">⏳ Khung Giờ</span>}
                </div>
              </div>

              <div className={`fb-spec-weather-box ${spCanCatchNow ? 'ready' : 'wait'}`}>
                <div className="fb-swb-top">
                  <b>
                    {spCanCatchNow
                      ? `✅ Đang đúng điều kiện xuất hiện (${spLiveWeather.displayEmoji} ${spLiveWeather.displayName})`
                      : `⏳ Hiện tại chưa xuất hiện (${spLiveWeather.displayEmoji} ${spLiveWeather.displayName} · đổi sau ${spLiveWeather.remainingText})`}
                  </b>
                </div>
                <small>
                  🌦️ Tập tính thời tiết: {spWeatherEval.hint}
                  {sp.season ? ` · Mùa: ${SEASONS[sp.season]?.name ?? sp.season}` : ''}
                </small>
              </div>

              <p className="fb-specimen-desc">{sp.desc}</p>

              {/* ⭐ Tinh Thông Loài (Species Research Stars ★–★★★) */}
              <div className={`fb-mastery-box s-${starInfo.stars}`}>
                <div className="fb-mastery-head">
                  <div className="fb-mastery-title">
                    <span>⭐ Tinh Thông Loài</span>
                    <strong className={`fb-mastery-badge s-${starInfo.stars}`}>{starInfo.label}</strong>
                  </div>
                  <span className="fb-mastery-count">
                    {starInfo.nextAt !== null ? `${starInfo.count}/${starInfo.nextAt}` : `MAX · ${starInfo.count} con`}
                  </span>
                </div>

                <div className="fb-mastery-track" role="progressbar" aria-valuenow={starBarPct} aria-valuemin={0} aria-valuemax={100}>
                  <div className="fb-mastery-fill" style={{ width: `${starBarPct}%` }} />
                </div>

                <div className="fb-mastery-bonuses">
                  <span className={starInfo.goldBonus > 0 ? 'on' : ''}>
                    +{Math.round(starInfo.goldBonus * 100)}% Vàng
                  </span>
                  <span className="fb-mastery-sep" aria-hidden="true">·</span>
                  <span className={starInfo.sizeBonus > 0 ? 'on' : ''}>
                    +{Math.round(starInfo.sizeBonus * 100)}% Cỡ
                  </span>
                  <span className="fb-mastery-sep" aria-hidden="true">·</span>
                  <span className={starInfo.mutationBonus > 0 ? 'on mut' : ''}>
                    +{Math.round(starInfo.mutationBonus * 100)}% Đột Biến
                  </span>
                </div>

                {nextStarInfo && starInfo.nextAt !== null && (
                  <small className="fb-mastery-next">
                    Câu thêm <b>{Math.max(1, starInfo.nextAt - starInfo.count)} con</b> để đạt{' '}
                    <b>{nextStarInfo.label}</b> (+{Math.round(nextStarInfo.goldBonus * 100)}% Vàng · +
                    {Math.round(nextStarInfo.sizeBonus * 100)}% Cỡ
                    {nextStarInfo.mutationBonus > 0 ? ` · +${Math.round(nextStarInfo.mutationBonus * 100)}% Đột Biến` : ''})
                  </small>
                )}
              </div>

              <div className="fb-specimen-grid">
                <div className="fb-spec-cell">
                  <span>📍 Khu vực sinh sống</span>
                  <b>
                    {zoneDef ? `${zoneDef.emoji} V${zoneDef.id} · ${zoneDef.name}` : '🌊 Mọi vùng câu'}
                  </b>
                  <small>{worldName}</small>
                </div>
                <div className="fb-spec-cell">
                  <span>📏 Dải kích thước</span>
                  <b>
                    {sp.cm[0]} – {sp.cm[1]} cm
                  </b>
                  <small>
                    Giá gốc:{' '}
                    {sp.gemPrice ? `💎 ${fmt(sp.gemPrice)}` : `🪙 ${fmt(sp.basePrice)}`}
                  </small>
                </div>
                <div className="fb-spec-cell">
                  <span>🏅 Kỷ lục cá nhân</span>
                  <b className="c-amber">
                    {best > 0 ? `${best} cm (${fishKg(best)} kg)` : caught ? 'Đã ghi nhận' : 'Chưa câu được'}
                  </b>
                  <small>Trong giỏ hiện có: {inBag} con</small>
                </div>
                <div className="fb-spec-cell">
                  <span>👑 Bộ sưu tập Vương Miện</span>
                  <div className="fb-spec-crowns">
                    <span className={`fb-crown-status ${crowns?.king ? 'earned' : ''}`}>
                      👑 Vàng {crowns?.king ? '✓' : '—'}
                    </span>
                    <span className={`fb-crown-status ${crowns?.mini ? 'earned' : ''}`}>
                      🎀 Tí Hon {crowns?.mini ? '✓' : '—'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="fb-appraise-actions">
                <button type="button" className="fb-lock-btn" onClick={() => setSelectedSpecies(null)}>
                  Đóng
                </button>
                <button
                  type="button"
                  className="fb-teleport-btn"
                  onClick={() => handleTeleportToSpecies(sp)}
                >
                  {timedZone && !timedOpen ? '🗺️ Mở Hải Đồ (Khung Giờ)' : '🚀 Tới Vùng Câu Này'}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Thợ Định Giá Cá đã được chuyển cố định sang Chợ Cá Cô Tư (FishMarketView) */}
    </div>
  );
}

const FISH_BAG_CSS = `
.fb-root {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  color: #f8fafc;
  font-family: var(--font-ui, 'Be Vietnam Pro', system-ui, sans-serif);
}

/* Header with 2 Tabs + Currency & Fish Summary */
.fb-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.fb-tabs {
  display: flex;
  gap: 5px;
  padding: 4px;
  border-radius: 14px;
  background: rgba(2, 6, 23, 0.48);
  border: 1px solid rgba(255, 255, 255, 0.12);
  flex: 1 1 460px;
  flex-wrap: wrap;
}
.fb-tab {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 9px 14px;
  border-radius: 10px;
  border: 1px solid transparent;
  background: transparent;
  color: #94a3b8;
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.fb-tab:hover:not(.on) {
  color: #f8fafc;
  background: rgba(255, 255, 255, 0.06);
}
.fb-tab.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(255, 255, 255, 0.22);
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(14, 165, 233, 0.3);
}
.fb-tab-count {
  font-style: normal;
  font-size: 11px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.36);
  color: inherit;
}
.fb-summary {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.fb-cur {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  border-radius: 999px;
  font-size: 12.5px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.14);
}
.fb-cur.gold { color: #fde047; border-color: rgba(250, 204, 21, 0.32); }
.fb-cur.gem { color: #7dd3fc; border-color: rgba(56, 189, 248, 0.34); }
.fb-cur.bag { color: #5eead4; border-color: rgba(45, 212, 191, 0.34); }

.fb-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* Golden Tide Active Banner */
.fb-tide-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 9px 14px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.28), rgba(234, 179, 8, 0.2), rgba(217, 119, 6, 0.28));
  border: 1.5px solid rgba(254, 240, 138, 0.68);
  box-shadow: 0 4px 18px rgba(245, 158, 11, 0.22);
}
.fb-tide-left {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
  font-size: 13px;
  color: #fef9c3;
}
.fb-tide-badge {
  font-size: 10.5px;
  font-weight: 900;
  color: #1c1002;
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  padding: 2px 9px;
  border-radius: 999px;
  letter-spacing: 0.02em;
}
.fb-tide-time {
  font-size: 12px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  color: #fde047;
  background: rgba(2, 6, 23, 0.48);
  border: 1px solid rgba(250, 204, 21, 0.45);
  padding: 3px 10px;
  border-radius: 999px;
}
.fb-tide-mini {
  font-size: 10px;
  font-weight: 900;
  color: #1c1002;
  background: linear-gradient(135deg, #fef08a, #f59e0b);
  padding: 1px 6px;
  border-radius: 999px;
  margin-left: 4px;
}

/* 2-Row Clean Fish Trade Counter */
.fb-trade-counter {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 16px;
  background:
    radial-gradient(ellipse at 92% 10%, rgba(251, 191, 36, 0.14), transparent 52%),
    linear-gradient(155deg, rgba(15, 23, 42, 0.88), rgba(22, 33, 56, 0.82));
  border: 1px solid rgba(251, 191, 36, 0.28);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 8px 20px rgba(2, 6, 23, 0.28);
}
.fb-trade-row1 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
}
.fb-trade-metrics {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 13px;
  color: #cbd5e1;
  font-variant-numeric: tabular-nums;
}
.fb-trade-stat { display: inline-flex; align-items: center; gap: 5px; }
.fb-trade-stat b { color: #f8fafc; font-weight: 800; }
.fb-trade-stat.near-full b { color: #fb923c; }
.fb-trade-dot { color: rgba(148, 163, 184, 0.5); }
.fb-trade-utils {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}
.fb-shop-jump-btn {
  border-radius: 10px;
  padding: 6.5px 12px;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  border: 1px solid rgba(56, 189, 248, 0.5);
  background: rgba(14, 165, 233, 0.2);
  color: #e0f2fe;
  white-space: nowrap;
  transition: transform 0.12s ease, background 0.14s ease;
}
.fb-shop-jump-btn:hover { background: rgba(14, 165, 233, 0.34); color: #ffffff; transform: translateY(-1px); }

.fb-trade-row2 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 9px;
}
.fb-sell-tier {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 9px 10px;
  border-radius: 12px;
  border: 1px solid;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
  transition: transform 0.12s ease, filter 0.14s ease;
}
.fb-st-lbl { font-size: 12.2px; font-weight: 900; line-height: 1.2; }
.fb-st-val { font-size: 11.5px; font-weight: 800; opacity: 0.94; }
.fb-sell-tier.safe {
  background: linear-gradient(145deg, rgba(16, 185, 129, 0.24), rgba(6, 78, 59, 0.42));
  border-color: rgba(52, 211, 153, 0.56);
  color: #d1fae5;
}
.fb-sell-tier.rare {
  background: linear-gradient(145deg, rgba(14, 165, 233, 0.24), rgba(12, 74, 110, 0.42));
  border-color: rgba(56, 189, 248, 0.56);
  color: #e0f2fe;
}
.fb-sell-tier.all {
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  border-color: rgba(254, 240, 138, 0.72);
  color: #1c1002;
  box-shadow: 0 5px 16px rgba(245, 158, 11, 0.26);
}
.fb-sell-tier:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.08); }
.fb-sell-tier:disabled { opacity: 0.44; cursor: not-allowed; box-shadow: none; }

.fb-filter-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.fb-pills {
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
}
.fb-pill {
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 23, 42, 0.58);
  color: #cbd5e1;
  border-radius: 999px;
  padding: 5px 11px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.14s ease;
}
.fb-pill:hover:not(.on) {
  background: rgba(255, 255, 255, 0.1);
  color: #ffffff;
}
.fb-pill.is-coral {
  border-color: rgba(251, 146, 60, 0.34);
  background: rgba(124, 45, 18, 0.36);
  color: #fed7aa;
}
.fb-pill.is-coral:hover:not(.on) {
  background: rgba(249, 115, 22, 0.24);
  border-color: rgba(251, 146, 60, 0.6);
  color: #ffffff;
}
.fb-pill.on {
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  border-color: rgba(125, 211, 252, 0.6);
  color: #ffffff;
}
.fb-pill.is-coral.on {
  background: linear-gradient(135deg, #f97316, #ec4899);
  border-color: rgba(253, 186, 116, 0.72);
  color: #ffffff;
}
.fb-pill.is-lantern {
  border-color: rgba(250, 204, 21, 0.34);
  background: rgba(120, 53, 15, 0.38);
  color: #fef08a;
}
.fb-pill.is-lantern:hover:not(.on) {
  background: rgba(245, 158, 11, 0.28);
  border-color: rgba(250, 204, 21, 0.62);
  color: #ffffff;
}
.fb-pill.is-lantern.on {
  background: linear-gradient(135deg, #f59e0b, #e11d48);
  border-color: rgba(254, 240, 138, 0.78);
  color: #ffffff;
}
.fb-pill.is-aurora {
  border-color: rgba(52, 211, 153, 0.36);
  background: linear-gradient(135deg, rgba(6, 78, 59, 0.44), rgba(76, 29, 149, 0.42));
  color: #a7f3d0;
}
.fb-pill.is-aurora:hover:not(.on) {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.3), rgba(139, 92, 246, 0.32));
  border-color: rgba(110, 231, 183, 0.66);
  color: #ffffff;
}
.fb-pill.is-aurora.on {
  background: linear-gradient(135deg, #10b981, #06b6d4, #8b5cf6);
  border-color: rgba(167, 243, 208, 0.82);
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(16, 185, 129, 0.28), 0 0 12px rgba(139, 92, 246, 0.24);
}
.fb-pill.is-mut {
  border-color: rgba(192, 132, 252, 0.48);
  background: linear-gradient(135deg, rgba(107, 33, 168, 0.44), rgba(190, 24, 93, 0.36));
  color: #f5d0fe;
}
.fb-pill.is-mut:hover:not(.on) {
  background: linear-gradient(135deg, rgba(147, 51, 234, 0.46), rgba(236, 72, 153, 0.4));
  border-color: rgba(232, 121, 249, 0.78);
  color: #ffffff;
}
.fb-pill.is-mut.on {
  background: linear-gradient(135deg, #a855f7, #ec4899, #f59e0b);
  border-color: rgba(254, 240, 138, 0.88);
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(168, 85, 247, 0.38);
}
.fb-pill.is-sunset {
  border-color: rgba(251, 146, 60, 0.45);
  background: linear-gradient(135deg, rgba(136, 19, 55, 0.46), rgba(180, 83, 9, 0.42));
  color: #fecdd3;
}
.fb-pill.is-sunset:hover:not(.on) {
  background: linear-gradient(135deg, rgba(190, 24, 93, 0.46), rgba(234, 88, 12, 0.44));
  border-color: rgba(253, 186, 116, 0.75);
  color: #ffffff;
}
.fb-pill.is-sunset.on {
  background: linear-gradient(135deg, #e11d48, #fb923c, #facc15);
  border-color: rgba(254, 240, 138, 0.85);
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(251, 146, 60, 0.34);
}
.fb-pill.is-starfall {
  border-color: rgba(167, 139, 250, 0.45);
  background: linear-gradient(135deg, rgba(30, 27, 75, 0.62), rgba(88, 28, 135, 0.48));
  color: #ddd6fe;
}
.fb-pill.is-starfall:hover:not(.on) {
  background: linear-gradient(135deg, rgba(67, 56, 202, 0.48), rgba(14, 116, 144, 0.44));
  border-color: rgba(103, 232, 249, 0.72);
  color: #ffffff;
}
.fb-pill.is-starfall.on {
  background: linear-gradient(135deg, #4f46e5, #a855f7, #06b6d4);
  border-color: rgba(165, 243, 252, 0.86);
  color: #ffffff;
  box-shadow: 0 4px 14px rgba(168, 85, 247, 0.36);
}
.fb-sort-pills {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 3px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.44);
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.fb-sort-btn {
  border: none;
  background: transparent;
  color: #94a3b8;
  border-radius: 7px;
  padding: 4px 9px;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.14s ease;
}
.fb-sort-btn:hover:not(.on) { color: #e2e8f0; }
.fb-sort-btn.on {
  background: rgba(56, 189, 248, 0.22);
  color: #e0f2fe;
}

.fb-sell-cluster {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.fb-sell-preview {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 11px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.46);
  border: 1px solid rgba(255, 255, 255, 0.1);
  font-size: 12.5px;
  color: #cbd5e1;
  font-variant-numeric: tabular-nums;
}
.fb-sell-all-btn {
  border: 1px solid rgba(254, 240, 138, 0.55);
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  color: #1c1004;
  border-radius: 11px;
  padding: 8px 15px;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(245, 158, 11, 0.28);
  transition: transform 0.12s ease, filter 0.14s ease;
}
.fb-sell-all-btn:hover:not(:disabled) {
  filter: brightness(1.07);
  transform: translateY(-1px);
}
.fb-sell-all-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
  box-shadow: none;
}

/* Spacious Auto-Fill Grid */
.fb-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(245px, 1fr));
  gap: 14px;
}
.fb-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border-radius: 16px;
  background:
    radial-gradient(circle at 50% 22%, color-mix(in srgb, var(--rc, #38bdf8) 12%, transparent), transparent 62%),
    rgba(17, 26, 46, 0.78);
  border: 1px solid color-mix(in srgb, var(--rc, #94a3b8) 36%, rgba(255, 255, 255, 0.1));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08), 0 8px 18px rgba(2, 8, 23, 0.24);
  transition: transform 0.14s ease, border-color 0.15s ease;
}
.fb-card:hover {
  transform: translateY(-2px);
  border-color: color-mix(in srgb, var(--rc, #38bdf8) 76%, #ffffff);
}
.fb-card.is-locked {
  border-color: rgba(251, 113, 133, 0.62);
  box-shadow: 0 0 0 1px rgba(251, 113, 133, 0.22), 0 8px 18px rgba(2, 8, 23, 0.26);
}
.fb-card.is-mythic {
  border-color: rgba(251, 191, 36, 0.72);
  background:
    radial-gradient(circle at 50% 20%, rgba(251, 191, 36, 0.2), transparent 65%),
    rgba(46, 22, 68, 0.64);
}
.fb-card.is-mutated {
  background:
    radial-gradient(circle at 50% 18%, color-mix(in srgb, var(--rc, #c084fc) 26%, transparent), transparent 64%),
    radial-gradient(circle at 82% 85%, color-mix(in srgb, var(--mg, #22d3ee) 16%, transparent), transparent 52%),
    rgba(30, 24, 58, 0.68);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.16),
    0 0 18px color-mix(in srgb, var(--rc, #c084fc) 26%, transparent),
    0 8px 18px rgba(2, 8, 23, 0.32);
}
.fb-card.uncaught {
  background: rgba(15, 23, 42, 0.56);
  border-style: dashed;
  border-color: rgba(148, 163, 184, 0.24);
}

.fb-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.fb-rar {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  background: rgba(2, 6, 23, 0.52);
  border: 1px solid rgba(255, 255, 255, 0.16);
}
.fb-rar-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
}
.fb-card-tags {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.fb-tank-tag {
  font-size: 10.5px;
  font-weight: 800;
  color: #67e8f9;
  background: rgba(6, 182, 212, 0.2);
  border: 1px solid rgba(34, 211, 238, 0.5);
  padding: 2px 8px;
  border-radius: 999px;
}
.fb-lock-tag {
  font-size: 10.5px;
  font-weight: 800;
  color: #fda4af;
  background: rgba(244, 63, 94, 0.18);
  border: 1px solid rgba(251, 113, 133, 0.42);
  padding: 2px 8px;
  border-radius: 999px;
}
.fb-zone-tag {
  font-size: 10.5px;
  font-weight: 700;
  color: #fde047;
  background: rgba(251, 191, 36, 0.12);
  border: 1px solid rgba(251, 191, 36, 0.28);
  padding: 2px 8px;
  border-radius: 999px;
}

.fb-art {
  position: relative;
  overflow: hidden;
  height: 86px;
  border-radius: 13px;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 50% 55%, color-mix(in srgb, var(--rc, #38bdf8) 18%, rgba(255, 255, 255, 0.04)), rgba(2, 6, 23, 0.46));
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.fb-art.is-mutated {
  border-color: color-mix(in srgb, var(--rc, #c084fc) 45%, rgba(255, 255, 255, 0.14));
  background: radial-gradient(circle at 50% 52%, color-mix(in srgb, var(--rc, #c084fc) 26%, rgba(255, 255, 255, 0.06)), rgba(4, 8, 28, 0.58));
}
.fb-art-mut-badge {
  position: absolute;
  left: 6px;
  bottom: 5px;
  z-index: 3;
}
.fb-metric.perfect {
  color: #fef08a;
  background: rgba(245, 158, 11, 0.2);
  border-color: rgba(250, 204, 21, 0.45);
}
.fb-price-gold {
  display: inline-flex;
  align-items: center;
}
.fb-art.silhouette {
  background: radial-gradient(circle at 50% 50%, rgba(20, 184, 166, 0.12), rgba(2, 6, 23, 0.66) 75%);
}

.fb-info {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.fb-name {
  margin: 0;
  font-size: 14.5px;
  font-weight: 800;
  color: #fffbeb;
  line-height: 1.3;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.fb-metrics {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.fb-metric {
  font-size: 11.5px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  color: #e2e8f0;
  background: rgba(2, 6, 23, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.1);
  padding: 2px 8px;
  border-radius: 8px;
}
.fb-sub {
  font-size: 11.5px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Compact Price + Inline Size + Single-Row Icon Actions */
.fb-metrics-price {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.fb-size-inline {
  font-size: 12px;
  font-weight: 700;
  color: #cbd5e1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.fb-card-foot-compact {
  margin-top: auto;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  align-items: center;
  gap: 5px;
}
.fb-icon-btn {
  width: 32px;
  height: 30px;
  flex-shrink: 0;
  display: grid;
  place-items: center;
  border-radius: 9px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(15, 23, 42, 0.72);
  color: #e2e8f0;
  font-size: 13px;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, transform 0.12s ease;
}
.fb-icon-btn:hover {
  transform: translateY(-1px);
  border-color: rgba(125, 211, 252, 0.55);
  background: rgba(30, 41, 59, 0.9);
}
.fb-icon-btn.lock.on {
  background: rgba(244, 63, 94, 0.22);
  border-color: rgba(251, 113, 133, 0.6);
}
.fb-icon-btn.appraise {
  border-color: rgba(250, 204, 21, 0.35);
}
.fb-icon-btn.appraise:hover {
  border-color: rgba(250, 204, 21, 0.75);
  background: rgba(245, 158, 11, 0.18);
}
.fb-icon-btn.museum.in {
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(52, 211, 153, 0.55);
}
.fb-card-foot-compact .fb-sell-btn {
  flex: 1;
  height: 30px;
  padding: 0 10px;
  font-size: 12px;
}

/* Clean 2-Tier Card Footer: Price + Utilities / Lock + 1-Click Sell */
.fb-card-foot-clean {
  margin-top: auto;
  padding-top: 10px;
  border-top: 1px solid rgba(255, 255, 255, 0.09);
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.fb-foot-price-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.fb-util-btns {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.fb-foot-trade-row {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 7px;
}
.fb-price {
  font-size: 14.5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.fb-lock-btn {
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(15, 23, 42, 0.72);
  color: #cbd5e1;
  border-radius: 10px;
  padding: 7px 10px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.14s ease;
}
.fb-lock-btn:hover {
  border-color: rgba(251, 113, 133, 0.55);
  color: #ffffff;
}
.fb-lock-btn.on {
  background: rgba(244, 63, 94, 0.22);
  border-color: rgba(251, 113, 133, 0.6);
  color: #fecdd3;
}
.fb-sell-btn {
  border: 1px solid rgba(254, 240, 138, 0.55);
  background: linear-gradient(135deg, #fbbf24, #f59e0b);
  color: #1c1004;
  border-radius: 10px;
  padding: 7px 12px;
  font-size: 12.5px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
  transition: filter 0.14s ease, transform 0.12s ease;
}
.fb-sell-btn:hover:not(:disabled) {
  filter: brightness(1.08);
  transform: translateY(-1px);
}
.fb-sell-btn:disabled {
  opacity: 0.55;
  background: rgba(30, 41, 59, 0.65);
  border-color: rgba(255, 255, 255, 0.12);
  color: #94a3b8;
  cursor: not-allowed;
}

/* Compendium Header & Progress */
.fb-progress-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px 16px;
  border-radius: 16px;
  background:
    radial-gradient(ellipse at 12% 120%, rgba(14, 165, 233, 0.2), transparent 55%),
    rgba(30, 41, 59, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.14);
}
.fb-progress-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}
.fb-progress-top h3 {
  margin: 0;
  font-size: 16px;
  font-weight: 800;
  color: #f8fafc;
}
.fb-progress-top p {
  margin: 2px 0 0;
  font-size: 12.5px;
  color: #94a3b8;
}
.fb-progress-num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.fb-progress-num b {
  display: block;
  font-size: 17px;
  font-weight: 800;
  color: #6ee7b7;
}
.fb-progress-num span {
  font-size: 11.5px;
  color: #fde047;
  font-weight: 700;
}
.fb-progress-track {
  height: 9px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.08);
  overflow: hidden;
}
.fb-progress-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #10b981, #38bdf8, #fbbf24);
  transition: width 0.4s ease;
}

.fb-comp-filters {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.fb-caught-pill {
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
}
.fb-caught-pill.yes {
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.42);
  color: #6ee7b7;
}
.fb-caught-pill.no {
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8;
}

.fb-pedia-rows {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 7px 9px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.36);
  border: 1px solid rgba(255, 255, 255, 0.07);
}
.fb-pedia-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
}
.fb-pedia-row span {
  color: #94a3b8;
  font-weight: 600;
  flex-shrink: 0;
}
.fb-pedia-row b {
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.fb-trunc {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 150px;
}

.c-amber { color: #fde047; }
.c-mint { color: #6ee7b7; }
.c-sky { color: #7dd3fc; }
.c-muted { color: #64748b; }

.fb-empty {
  text-align: center;
  padding: 40px 18px;
  border-radius: 16px;
  background: rgba(15, 23, 42, 0.5);
  border: 1px dashed rgba(148, 163, 184, 0.26);
}
.fb-empty-icon {
  display: block;
  font-size: 38px;
  margin-bottom: 6px;
}
.fb-empty b {
  font-size: 15px;
  color: #f8fafc;
}
.fb-empty p {
  margin: 5px 0 0;
  font-size: 12.5px;
  color: #94a3b8;
}

@media (max-width: 780px) {
  .fb-trade-row2 { grid-template-columns: 1fr; }
}
@media (max-width: 540px) {
  .fb-grid { grid-template-columns: 1fr; }
}

/* ==================== PHASE 4: FISH APPRAISER & MUSEUM SHORTCUT ==================== */
.fb-card-btns {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
  justify-content: flex-end;
}
.fb-appraise-btn,
.fb-museum-btn {
  border-radius: 8px;
  padding: 4.5px 7px;
  font-size: 10.5px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  border: 1px solid;
  transition: transform 0.12s ease, filter 0.14s ease;
}
.fb-appraise-btn {
  background: rgba(126, 34, 206, 0.28);
  border-color: rgba(192, 132, 252, 0.56);
  color: #f5d0fe;
}
.fb-appraise-btn:hover { transform: translateY(-1px); filter: brightness(1.12); color: #ffffff; }
.fb-museum-btn {
  background: rgba(14, 116, 144, 0.28);
  border-color: rgba(56, 189, 248, 0.52);
  color: #bae6fd;
}
.fb-museum-btn.in {
  background: rgba(16, 185, 129, 0.24);
  border-color: rgba(52, 211, 153, 0.55);
  color: #6ee7b7;
}
.fb-museum-btn:hover { transform: translateY(-1px); filter: brightness(1.12); color: #ffffff; }

.fb-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(2, 6, 23, 0.72);
  backdrop-filter: blur(6px);
  display: grid;
  place-items: center;
  padding: max(10px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(10px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
}
.fb-appraise-modal {
  width: min(490px, calc(100vw - 20px));
  max-width: calc(100vw - 20px);
  max-height: calc(92dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  border-radius: 20px;
  padding: 16px;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(168, 85, 247, 0.22), transparent 55%),
    linear-gradient(180deg, rgba(20, 27, 52, 0.98), rgba(10, 15, 32, 0.99));
  border: 1.5px solid rgba(192, 132, 252, 0.58);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.72);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.fb-appraise-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}
.fb-appraise-kicker {
  display: block;
  font-size: 10px;
  font-weight: 900;
  letter-spacing: 0.08em;
  color: #c084fc;
}
.fb-appraise-head h3 {
  margin: 2px 0 0;
  font-size: 16px;
  font-weight: 900;
  color: #f8fafc;
}
.fb-modal-close {
  border: 1px solid rgba(255, 255, 255, 0.16);
  background: rgba(255, 255, 255, 0.06);
  color: #cbd5e1;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  cursor: pointer;
  font-weight: 900;
}
.fb-modal-close:hover { background: rgba(255, 255, 255, 0.14); color: #ffffff; }

.fb-appraise-stage {
  position: relative;
  border-radius: 15px;
  padding: 14px 12px 10px;
  border: 1.5px solid;
  background: radial-gradient(circle at 50% 45%, rgba(168, 85, 247, 0.2), rgba(2, 6, 23, 0.72) 72%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  overflow: hidden;
}
.fb-appraise-stage.is-improved {
  box-shadow: 0 0 24px rgba(250, 204, 21, 0.34);
}
.fb-appraise-stage-badges {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  flex-wrap: wrap;
  z-index: 2;
}
.fb-appraise-name {
  margin: 0 0 6px;
  text-align: center;
  font-size: 16.5px;
  font-weight: 900;
  color: #ffffff;
}
.fb-appraise-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
}
.fb-appraise-metrics > div {
  padding: 8px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.5);
  border: 1px solid rgba(255, 255, 255, 0.1);
  text-align: center;
}
.fb-appraise-metrics span { display: block; font-size: 10.5px; color: #94a3b8; font-weight: 700; }
.fb-appraise-metrics b { display: block; margin-top: 2px; font-size: 14px; font-weight: 900; font-variant-numeric: tabular-nums; }

.fb-appraise-result {
  padding: 10px 12px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(2, 6, 23, 0.55);
  display: flex;
  flex-direction: column;
  gap: 6px;
  animation: fbAppraisePop 0.38s cubic-bezier(0.22, 1.4, 0.36, 1);
}
.fb-appraise-result.good {
  border-color: rgba(253, 224, 71, 0.65);
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.16), rgba(245, 158, 11, 0.18));
}
@keyframes fbAppraisePop {
  0% { transform: scale(0.95); opacity: 0.5; }
  100% { transform: scale(1); opacity: 1; }
}
.fb-appraise-res-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: #e2e8f0;
  font-variant-numeric: tabular-nums;
}
.fb-appraise-res-row em { font-style: normal; font-weight: 900; }
.fb-appraise-res-row em.up { color: #6ee7b7; }
.fb-appraise-res-row em.down { color: #fda4af; }
.fb-appraise-mut-pop {
  text-align: center;
  font-size: 12px;
  font-weight: 900;
  color: #fef08a;
  background: linear-gradient(135deg, rgba(147, 51, 234, 0.5), rgba(236, 72, 153, 0.48));
  border: 1px solid rgba(254, 240, 138, 0.72);
  padding: 5px 10px;
  border-radius: 10px;
}
.fb-appraise-moment-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11.5px;
  color: #fde68a;
  font-weight: 800;
}
.fb-mini-link {
  border: 1px solid rgba(245, 208, 254, 0.65);
  background: linear-gradient(135deg, #6366f1, #ec4899);
  color: #ffffff;
  border-radius: 8px;
  padding: 3px 9px;
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
}
.fb-appraise-note {
  margin: 0;
  font-size: 11.5px;
  color: #cbd5e1;
  line-height: 1.42;
}
.fb-appraise-actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding-top: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
}
.fb-appraise-wallet { font-size: 12.5px; color: #cbd5e1; }
.fb-appraise-btns { display: flex; align-items: center; gap: 8px; }
.fb-appraise-go {
  border: 1px solid rgba(254, 240, 138, 0.7);
  background: linear-gradient(135deg, #9333ea, #ec4899, #f59e0b);
  color: #ffffff;
  border-radius: 11px;
  padding: 8px 15px;
  font-size: 13px;
  font-weight: 900;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(168, 85, 247, 0.36);
  transition: transform 0.12s ease, filter 0.14s ease;
}
.fb-appraise-go:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.08); }
.fb-appraise-go:disabled { opacity: 0.4; cursor: not-allowed; box-shadow: none; }

/* ==================== PHASE 5: HOT FISH + SAFE BULK SELL + 2-LEVEL COMPENDIUM + SPECIMEN MODAL ==================== */
.fb-hot-strip {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 14px;
  border-radius: 15px;
  background: linear-gradient(135deg, rgba(234, 88, 12, 0.20), rgba(185, 28, 28, 0.16), rgba(15, 23, 42, 0.72));
  border: 1px solid rgba(251, 146, 60, 0.48);
  box-shadow: 0 4px 16px rgba(234, 88, 12, 0.14);
}
.fb-hot-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.fb-hot-title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.fb-hot-title small { font-size: 11.5px; color: #fed7aa; }
.fb-hot-pill {
  font-size: 10.5px;
  font-weight: 900;
  padding: 2px 9px;
  border-radius: 999px;
  background: linear-gradient(135deg, #fb923c, #ef4444);
  color: #ffffff;
  letter-spacing: 0.02em;
}
.fb-hot-timer {
  font-size: 11.5px;
  font-weight: 800;
  color: #fde68a;
  background: rgba(2, 6, 23, 0.52);
  border: 1px solid rgba(251, 146, 60, 0.4);
  padding: 2px 9px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}
.fb-hot-list {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.fb-hot-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3.5px 9px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.12);
  font-size: 11.5px;
  color: #f8fafc;
  cursor: default;
}
.fb-hot-chip.has-fish {
  cursor: pointer;
  background: linear-gradient(135deg, rgba(249, 115, 22, 0.28), rgba(234, 179, 8, 0.22));
  border-color: rgba(253, 224, 71, 0.68);
  box-shadow: 0 0 12px rgba(251, 146, 60, 0.24);
}
.fb-hot-mult {
  font-style: normal;
  font-size: 10.5px;
  font-weight: 900;
  color: #fef08a;
  background: rgba(234, 88, 12, 0.48);
  padding: 1px 6px;
  border-radius: 999px;
}
.fb-hot-own {
  font-style: normal;
  font-size: 10px;
  font-weight: 900;
  color: #6ee7b7;
  background: rgba(16, 185, 129, 0.24);
  padding: 1px 6px;
  border-radius: 999px;
}

.fb-bulk-sell-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}
.fb-smart-btn {
  border-radius: 10px;
  padding: 6.5px 11px;
  font-size: 11.8px;
  font-weight: 800;
  cursor: pointer;
  border: 1px solid;
  white-space: nowrap;
  transition: transform 0.12s ease, filter 0.14s ease;
}
.fb-smart-btn.safe {
  background: rgba(16, 185, 129, 0.20);
  border-color: rgba(52, 211, 153, 0.52);
  color: #a7f3d0;
}
.fb-smart-btn.rare {
  background: rgba(14, 165, 233, 0.20);
  border-color: rgba(56, 189, 248, 0.52);
  color: #bae6fd;
}
.fb-smart-btn.lock {
  background: rgba(244, 63, 94, 0.18);
  border-color: rgba(251, 113, 133, 0.5);
  color: #fecdd3;
}
.fb-smart-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.14);
  color: #ffffff;
}
.fb-smart-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.fb-card.is-hot {
  box-shadow: 0 0 0 1px rgba(251, 146, 60, 0.46), 0 8px 20px rgba(234, 88, 12, 0.18);
}
.fb-hot-tag {
  font-size: 10px;
  font-weight: 900;
  color: #ffffff;
  background: linear-gradient(135deg, #f97316, #dc2626);
  border: 1px solid rgba(254, 215, 170, 0.65);
  padding: 1.5px 7px;
  border-radius: 999px;
  box-shadow: 0 0 10px rgba(249, 115, 22, 0.45);
}
.fb-crown-tag {
  font-size: 10px;
  font-weight: 900;
  padding: 1.5px 7px;
  border-radius: 999px;
  border: 1px solid;
}
.fb-crown-tag.king {
  color: #fef08a;
  background: rgba(202, 138, 4, 0.32);
  border-color: rgba(250, 204, 21, 0.68);
}
.fb-crown-tag.mini {
  color: #fbcfe8;
  background: rgba(190, 24, 93, 0.28);
  border-color: rgba(244, 114, 182, 0.62);
}
.fb-crown-mini {
  font-size: 11px;
  padding: 1px 5px;
  border-radius: 999px;
  border: 1px solid;
}
.fb-crown-mini.king {
  background: rgba(202, 138, 4, 0.28);
  border-color: rgba(250, 204, 21, 0.6);
}
.fb-crown-mini.mini {
  background: rgba(190, 24, 93, 0.24);
  border-color: rgba(244, 114, 182, 0.56);
}
.fb-metric.appraise {
  color: #e9d5ff;
  border-color: rgba(192, 132, 252, 0.32);
}
.fb-metric.appraise.maxed {
  color: #fde68a;
  border-color: rgba(250, 204, 21, 0.45);
}
.fb-price-plus {
  margin-left: 4px;
  font-size: 12.5px;
}

/* 2-Level Compendium Filters */
.fb-comp-filters-2lvl {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 15px;
  background: rgba(15, 23, 42, 0.58);
  border: 1px solid rgba(255, 255, 255, 0.11);
}
.fb-comp-row1 {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.fb-search-box {
  position: relative;
  flex: 0 1 230px;
  min-width: 170px;
}
.fb-search-input {
  width: 100%;
  padding: 6.5px 28px 6.5px 11px;
  border-radius: 999px;
  border: 1px solid rgba(125, 211, 252, 0.30);
  background: rgba(2, 6, 23, 0.62);
  color: #f8fafc;
  font-size: 12px;
  outline: none;
  transition: border-color 0.15s ease;
}
.fb-search-input::placeholder { color: #64748b; }
.fb-search-input:focus { border-color: #38bdf8; }
.fb-search-clear {
  position: absolute;
  right: 7px;
  top: 50%;
  transform: translateY(-50%);
  width: 19px;
  height: 19px;
  border-radius: 50%;
  border: none;
  background: rgba(148, 163, 184, 0.25);
  color: #e2e8f0;
  font-size: 10px;
  cursor: pointer;
  display: grid;
  place-items: center;
}
.fb-comp-row-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.fb-comp-row2 {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  padding-top: 7px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}
.fb-comp-sub-lbl {
  font-size: 11px;
  font-weight: 800;
  color: #94a3b8;
  white-space: nowrap;
}
.fb-pill.sm {
  padding: 3.5px 9px;
  font-size: 11.2px;
}
.fb-pedia-card.is-clickable {
  cursor: pointer;
}
.fb-pedia-tap-hint {
  font-size: 10.5px;
  font-weight: 700;
  color: #7dd3fc;
  opacity: 0.78;
  margin-top: 2px;
}
.fb-pedia-card:hover .fb-pedia-tap-hint { opacity: 1; color: #bae6fd; }

/* Aquarium Fullscreen Jump Banner */
.fb-aquarium-jump-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 11px 15px;
  border-radius: 15px;
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.24), rgba(16, 185, 129, 0.18), rgba(15, 23, 42, 0.8));
  border: 1px solid rgba(56, 189, 248, 0.52);
}
.fb-aq-jump-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.fb-aq-jump-copy b { font-size: 13.5px; color: #f8fafc; }
.fb-aq-jump-copy span { font-size: 11.5px; color: #bae6fd; }
.fb-aq-jump-btn {
  padding: 8px 15px;
  border-radius: 11px;
  border: 1px solid rgba(254, 240, 138, 0.65);
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 6px 18px rgba(14, 165, 233, 0.34);
  transition: transform 0.12s ease, filter 0.14s ease;
}
.fb-aq-jump-btn:hover { transform: translateY(-1px); filter: brightness(1.1); }

/* Specimen Detail Modal */
.fb-specimen-modal {
  width: min(520px, calc(100vw - 20px));
  max-width: calc(100vw - 20px);
  max-height: calc(92dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom));
  overflow-y: auto;
  overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch;
  border-radius: 20px;
  padding: 16px;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(14, 165, 233, 0.22), transparent 55%),
    linear-gradient(180deg, rgba(18, 28, 52, 0.98), rgba(9, 15, 32, 0.99));
  border: 1.5px solid rgba(56, 189, 248, 0.55);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.74);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.fb-specimen-stage {
  position: relative;
  border-radius: 15px;
  padding: 16px 12px 12px;
  border: 1.5px solid;
  background: radial-gradient(circle at 50% 45%, rgba(14, 165, 233, 0.2), rgba(2, 6, 23, 0.72) 72%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}
.fb-specimen-stage.silhouette {
  background: radial-gradient(circle at 50% 45%, rgba(20, 184, 166, 0.14), rgba(2, 6, 23, 0.82) 72%);
}
.fb-req-pill {
  font-size: 10.5px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.16);
}
.fb-req-pill.season { background: rgba(236, 72, 153, 0.22); color: #fbcfe8; border-color: rgba(244, 114, 182, 0.45); }
.fb-req-pill.night { background: rgba(99, 102, 241, 0.24); color: #c7d2fe; border-color: rgba(129, 140, 248, 0.5); }
.fb-req-pill.rain { background: rgba(14, 165, 233, 0.24); color: #bae6fd; border-color: rgba(56, 189, 248, 0.5); }
.fb-req-pill.timed { background: rgba(245, 158, 11, 0.24); color: #fde68a; border-color: rgba(251, 191, 36, 0.5); }
.fb-specimen-desc {
  margin: 0;
  font-size: 12.8px;
  line-height: 1.5;
  color: #e2e8f0;
  padding: 9px 11px;
  border-radius: 11px;
  background: rgba(2, 6, 23, 0.44);
  border: 1px solid rgba(255, 255, 255, 0.08);
}
.fb-specimen-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.fb-spec-cell {
  padding: 9px 11px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(255, 255, 255, 0.1);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.fb-spec-cell span { font-size: 10.5px; color: #94a3b8; font-weight: 700; }
.fb-spec-cell b { font-size: 12.8px; color: #f8fafc; font-weight: 800; }
.fb-spec-cell small { font-size: 10.8px; color: #94a3b8; }
.fb-spec-crowns {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 2px;
}
.fb-crown-status {
  font-size: 11px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  color: #64748b;
  border: 1px solid rgba(255, 255, 255, 0.1);
}
.fb-crown-status.earned {
  background: rgba(250, 204, 21, 0.22);
  color: #fef08a;
  border-color: rgba(250, 204, 21, 0.55);
}
.fb-teleport-btn {
  border: 1px solid rgba(165, 243, 252, 0.72);
  background: linear-gradient(135deg, #0ea5e9, #14b8a6);
  color: #ffffff;
  border-radius: 11px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 900;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(14, 165, 233, 0.34);
  transition: transform 0.12s ease, filter 0.14s ease;
}
.fb-teleport-btn:hover { transform: translateY(-1px); filter: brightness(1.09); }

/* Species Research Stars (Compendium Cards & Specimen Modal) */
.fb-card.is-mastered {
  border-color: rgba(250, 204, 21, 0.56);
  box-shadow:
    inset 0 1px 0 rgba(254, 240, 138, 0.2),
    0 0 16px rgba(250, 204, 21, 0.14),
    0 8px 18px rgba(2, 8, 23, 0.28);
}
.fb-star-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7.5px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  background: rgba(250, 204, 21, 0.14);
  border: 1px solid rgba(250, 204, 21, 0.42);
  color: #fde047;
  white-space: nowrap;
}
.fb-star-pill.s-2 {
  background: rgba(250, 204, 21, 0.2);
  border-color: rgba(253, 224, 71, 0.62);
}
.fb-star-pill.s-3 {
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.3), rgba(245, 158, 11, 0.24));
  border-color: rgba(254, 240, 138, 0.85);
  color: #fef08a;
  box-shadow: 0 0 10px rgba(250, 204, 21, 0.28);
}
.fb-stars-glyph {
  letter-spacing: 0.04em;
  color: #facc15;
  text-shadow: 0 0 8px rgba(250, 204, 21, 0.45);
}
.fb-star-pill em {
  font-style: normal;
  font-size: 9.8px;
  font-weight: 800;
  color: #fef9c3;
  opacity: 0.92;
}

.fb-mastery-box {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 10px 12px;
  border-radius: 13px;
  background:
    radial-gradient(ellipse at 12% 0%, rgba(250, 204, 21, 0.14), transparent 58%),
    rgba(12, 20, 40, 0.78);
  border: 1px solid rgba(250, 204, 21, 0.34);
}
.fb-mastery-box.s-3 {
  border-color: rgba(254, 240, 138, 0.72);
  box-shadow: 0 0 18px rgba(250, 204, 21, 0.18), inset 0 1px 0 rgba(254, 240, 138, 0.24);
}
.fb-mastery-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.fb-mastery-title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  font-weight: 800;
  color: #fef3c7;
}
.fb-mastery-badge {
  font-size: 11px;
  font-weight: 900;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.16);
  border: 1px solid rgba(148, 163, 184, 0.34);
  color: #cbd5e1;
}
.fb-mastery-badge.s-1,
.fb-mastery-badge.s-2 {
  background: rgba(250, 204, 21, 0.18);
  border-color: rgba(250, 204, 21, 0.5);
  color: #fde047;
}
.fb-mastery-badge.s-3 {
  background: linear-gradient(135deg, #facc15, #f59e0b);
  border-color: #fef08a;
  color: #1c1004;
}
.fb-mastery-count {
  font-size: 11.5px;
  font-weight: 900;
  color: #fde68a;
  font-variant-numeric: tabular-nums;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(250, 204, 21, 0.34);
}
.fb-mastery-track {
  height: 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.09);
  overflow: hidden;
}
.fb-mastery-fill {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #f59e0b, #facc15, #fef08a);
  transition: width 0.35s ease;
}
.fb-mastery-bonuses {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  font-size: 11.5px;
  font-weight: 800;
  color: #64748b;
  font-variant-numeric: tabular-nums;
}
.fb-mastery-bonuses span.on {
  color: #fde68a;
}
.fb-mastery-bonuses span.on.mut {
  color: #e879f9;
}
.fb-mastery-sep {
  color: rgba(148, 163, 184, 0.45);
}
.fb-mastery-next {
  font-size: 10.8px;
  color: #94a3b8;
  line-height: 1.38;
}
.fb-mastery-next b {
  color: #e2e8f0;
}

@media (max-width: 680px) {
  .fb-tabs {
    flex: 1 1 100%;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
  }
  .fb-tabs::-webkit-scrollbar { display: none; }
  .fb-tab { flex: 0 0 auto; min-height: 36px; }
  .fb-pills,
  .fb-sort-pills {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
    touch-action: pan-x;
    padding-bottom: 2px;
  }
  .fb-pills::-webkit-scrollbar,
  .fb-sort-pills::-webkit-scrollbar { display: none; }
  .fb-pills > *,
  .fb-sort-pills > * { flex-shrink: 0; }
  .fb-search-clear { width: 28px; height: 28px; }
  .fb-modal-close { width: 36px; height: 36px; }
  .fb-icon-btn { min-width: 36px; min-height: 34px; }
}
@media (max-width: 540px) {
  .fb-specimen-grid { grid-template-columns: 1fr; }
  .fb-appraise-metrics { grid-template-columns: 1fr; gap: 6px; }
  .fb-appraise-btns { flex-wrap: wrap; }
  .fb-appraise-btns > * { flex: 1 1 120px; min-height: 40px; }
  .fb-metrics-price { flex-wrap: wrap; gap: 4px; }
  .fb-trunc { max-width: 100%; }
}
.fb-progress-actions {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.fb-wguide-btn {
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(56, 189, 248, 0.55);
  background: rgba(14, 165, 233, 0.18);
  color: #e0f2fe;
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
  transition: transform 0.14s ease, background 0.14s ease;
}
.fb-wguide-btn:hover { background: rgba(14, 165, 233, 0.3); transform: translateY(-1px); }
.fb-wguide-btn.on { background: rgba(56, 189, 248, 0.38); border-color: #7dd3fc; color: #ffffff; }
.fb-live-weather-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 12px;
  margin-top: 8px;
  padding: 6px 10px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.62);
  border: 1px solid rgba(148, 163, 184, 0.22);
  font-size: 11.5px;
  color: #e2e8f0;
}
.fb-lw-eff { color: #cbd5e1; font-size: 11px; }
.fb-lw-next { color: #94a3b8; font-size: 11px; }
.fb-wguide-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border-radius: 14px;
  background: linear-gradient(155deg, rgba(15, 23, 42, 0.92), rgba(30, 41, 59, 0.88));
  border: 1px solid rgba(56, 189, 248, 0.38);
}
.fb-wguide-head h4 { margin: 0 0 4px; font-size: 14px; color: #f8fafc; }
.fb-wguide-head p { margin: 0; font-size: 12px; color: #cbd5e1; line-height: 1.45; }
.fb-wguide-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 8px;
}
.fb-wguide-card {
  padding: 9px 10px;
  border-radius: 11px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid color-mix(in srgb, var(--wc, #38bdf8) 40%, rgba(148, 163, 184, 0.2));
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.fb-wguide-card.is-now {
  border-color: var(--wc, #38bdf8);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--wc, #38bdf8) 45%, transparent);
}
.fb-wgc-top { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 12.5px; color: var(--wc, #f8fafc); }
.fb-wgc-live {
  font-size: 9.5px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--wc, #38bdf8) 28%, rgba(15, 23, 42, 0.8));
  color: #ffffff;
}
.fb-wgc-stats { display: flex; flex-wrap: wrap; gap: 4px; font-size: 10.5px; color: #e2e8f0; }
.fb-wgc-stats span {
  padding: 1px 6px;
  border-radius: 6px;
  background: rgba(30, 41, 59, 0.88);
  border: 1px solid rgba(148, 163, 184, 0.2);
}
.fb-wgc-desc { margin: 0; font-size: 11.2px; color: #cbd5e1; line-height: 1.4; }
.fb-wgc-fish { font-size: 11px; color: #bae6fd; line-height: 1.35; }
.fb-wguide-extra {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 10px;
}
.fb-wguide-box {
  padding: 9px 11px;
  border-radius: 11px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(148, 163, 184, 0.22);
}
.fb-wguide-box h5 { margin: 0 0 6px; font-size: 12.5px; color: #fde68a; }
.fb-wguide-box ul { margin: 0; padding-left: 16px; display: flex; flex-direction: column; gap: 4px; font-size: 11.3px; color: #cbd5e1; line-height: 1.4; }
.fb-wguide-tip { margin: 8px 0 0; font-size: 11.3px; color: #a7f3d0; line-height: 1.4; }
.fb-req-pill.weather-pref {
  background: rgba(52, 211, 153, 0.2);
  border: 1px solid rgba(52, 211, 153, 0.48);
  color: #a7f3d0;
}
.fb-spec-weather-box {
  padding: 8px 10px;
  border-radius: 10px;
  display: flex;
  flex-direction: column;
  gap: 3px;
  font-size: 11.8px;
}
.fb-spec-weather-box.ready {
  background: rgba(16, 185, 129, 0.14);
  border: 1px solid rgba(52, 211, 153, 0.45);
  color: #a7f3d0;
}
.fb-spec-weather-box.wait {
  background: rgba(245, 158, 11, 0.12);
  border: 1px solid rgba(251, 191, 36, 0.4);
  color: #fde68a;
}
.fb-spec-weather-box small { color: #e2e8f0; font-size: 11.2px; line-height: 1.4; }

@media (max-height: 500px) {
  .fb-tabs,
  .fb-pills {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .fb-tabs::-webkit-scrollbar,
  .fb-pills::-webkit-scrollbar { display: none; }
  .fb-tabs > *,
  .fb-pills > * { flex-shrink: 0; }
}
`;
