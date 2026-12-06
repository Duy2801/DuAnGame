import { useMemo, useState, type CSSProperties } from 'react';
import { FishVisual } from '../art/fishArt';
import {
  EVENT_ZONE_TELEPORT,
  TIMED_MAPS_CONFIG,
  formatEventCountdown,
  getActiveLakeEvent,
  getTimedMapStatus,
  isTimedMap,
} from '../game/config/events';
import {
  LEVIATHAN_BOSSES,
  OCEAN_BOTTLE_BY_ID,
  getApexVortexStatus,
  getDailyHotFish,
} from '../game/config/fishingFeatures';
import {
  ALL_FISH_SPECIES,
  FISH_BY_ID,
  ZONE_BY_ID,
  detectFishingZone,
  zonesForMap,
  type FishingZoneDef,
} from '../game/config/fishingZones';
import { getCurrentSeason } from '../game/config/seasons';
import { isNight } from '../game/clock';
import {
  MAP_CLIMATE_PROFILES,
  evaluateSpeciesWeather,
  getEffectiveWeather,
} from '../game/config/weather';
import { ROD_BY_ID, type RodRarity } from '../game/config/shops';
import { getWorldMasteryProgress } from '../game/logic/fishingFeatures';
import {
  buyTimedMapPass,
  canClaimFreeDailyWarpPass,
  claimFreeDailyWarpPass,
} from '../game/logic/shop';
import type { TimedMapId } from '../game/types';
import { fmt } from '../game/utils';
import { syncActiveCharacterToDb } from '../services/characterApi';
import { pushAllDebounced, useOnline } from '../services/online';
import { useGame } from '../store';
import { bus, worldInfo } from '../world/bus';
import { MAPS, WAYPOINTS, isMapOpen, waypointAt, type TownMapId, type Waypoint } from '../world/map';
import { sfx } from '../world/sfx';
import { AtlasPreviewSvg } from './WorldMapAtlasSvg';

function normalizeMapId(raw: unknown): TownMapId {
  if (raw === 'coral_island') return 'coral_island';
  if (raw === 'lantern_town') return 'lantern_town';
  if (raw === 'aurora_fjord') return 'aurora_fjord';
  if (raw === 'sunset_mirage') return 'sunset_mirage';
  if (raw === 'starfall_abyss') return 'starfall_abyss';
  return 'lake';
}

function isHarborWaypoint(w: { id: string }): boolean {
  return (
    w.id === 'wp_village' ||
    w.id === 'wp_coral_harbor' ||
    w.id === 'wp_lantern_harbor' ||
    w.id === 'wp_aurora_harbor' ||
    w.id === 'wp_sunset_harbor' ||
    w.id === 'wp_starfall_harbor'
  );
}

function stripLeadingEmoji(name: string, emoji?: string): string {
  if (!emoji) return name;
  return name.startsWith(emoji) ? name.slice(emoji.length).trim() : name;
}

/** Định dạng khoảng thời gian tiếng Việt tự nhiên, gọn gàng (tránh kiểu "14:00 · 52:30" gây rối mắt) */
function formatCompactDuration(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  if (totalSec < 60) return `${totalSec}s`;
  const totalMin = Math.ceil(totalSec / 60);
  if (totalMin < 60) return `${totalMin}p`;
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  return mins > 0 ? `${hrs}g ${mins}p` : `${hrs}g`;
}

const ROD_RARITY_LEVEL: Record<RodRarity, number> = {
  N: 1,
  R: 2,
  SR: 4,
  SSR: 5,
  UR: 6,
  MYTHIC: 7,
};

function recommendedRodTierLabel(level: number): string {
  if (level >= 7) return 'MYTHIC';
  if (level >= 6) return 'UR';
  if (level >= 5) return 'SSR';
  if (level >= 3) return 'SR';
  if (level >= 2) return 'R';
  return 'N';
}

interface WorldTabMeta {
  id: TownMapId;
  cls: 'lake' | 'coral' | 'lantern' | 'aurora' | 'sunset' | 'starfall';
  icon: string;
  shortName: string;
  harborShort: string;
  rangeLabel: string;
  isTimed?: boolean;
}

const PERMANENT_WORLD_TABS: WorldTabMeta[] = [
  { id: 'lake', cls: 'lake', icon: '🏞️', shortName: 'Thanh Bình', harborShort: 'Bến Làng', rangeLabel: 'V1–V6' },
  { id: 'coral_island', cls: 'coral', icon: '🏝️', shortName: 'San Hô', harborShort: 'Bến Tiki', rangeLabel: 'V7–V10' },
  { id: 'lantern_town', cls: 'lantern', icon: '🏮', shortName: 'Hoa Đăng', harborShort: 'Bến Phố Cổ', rangeLabel: 'V11–V14' },
  { id: 'aurora_fjord', cls: 'aurora', icon: '🌌', shortName: 'Cực Quang', harborShort: 'Bến Cảng', rangeLabel: 'V15–V18' },
];

const TIMED_WORLD_TABS: WorldTabMeta[] = [
  {
    id: 'sunset_mirage',
    cls: 'sunset',
    icon: '🌅',
    shortName: 'Hoàng Hôn',
    harborShort: 'Bến Gương',
    rangeLabel: 'V19–V20',
    isTimed: true,
  },
  {
    id: 'starfall_abyss',
    cls: 'starfall',
    icon: '🌠',
    shortName: 'Sao Băng',
    harborShort: 'Đài Thiên Văn',
    rangeLabel: 'V21–V22',
    isTimed: true,
  },
];

const ALL_WORLD_TABS: WorldTabMeta[] = [...PERMANENT_WORLD_TABS, ...TIMED_WORLD_TABS];

const WORLD_TAB_BY_ID: Record<TownMapId, WorldTabMeta> = ALL_WORLD_TABS.reduce(
  (acc, t) => {
    acc[t.id] = t;
    return acc;
  },
  {} as Record<TownMapId, WorldTabMeta>,
);

/** Tên ngắn sắc nét hiển thị ngay dưới từng ghim vùng câu trên Hải Đồ */
const ZONE_MAP_SHORT_LABELS: Record<number, string> = {
  1: 'Bình Minh',
  2: 'Đầm Sen',
  3: 'Đảo Ngọc',
  4: 'Đom Đóm',
  5: 'San Hô',
  6: 'Thác Băng',
  7: 'Hải Đường',
  8: 'Tàu Hải Tặc',
  9: 'Đền Ngọc Trai',
  10: 'Núi Lửa Biển',
  11: 'Hoa Đăng',
  12: 'Rừng Trúc',
  13: 'Đảo Sen',
  14: 'Ngân Hà',
  15: 'Cảng Băng',
  16: 'Tàu Viking',
  17: 'Onsen Tuyết',
  18: 'Sông Băng',
  19: 'Biển Gương',
  20: 'Cổng Mặt Trời',
  21: 'Thiên Hà',
  22: 'Hố Pha Lê',
};

interface ShopLandmark {
  id: string;
  kind: 'fishing' | 'fishmarket' | 'gachashop' | 'enchantshop' | 'rodshop' | 'wardrobe';
  icon: string;
  shortLabel: string;
  fullName: string;
  x: number;
  y: number;
}

/** Tọa độ cửa tiệm thực tế từ `src/world/map.ts` — tập trung dọc đại lộ trung tâm dễ đi lại */
const WORLD_SHOP_LANDMARKS: Record<TownMapId, ShopLandmark[]> = {
  lake: [
    { id: 'shop_lake_enchant', kind: 'enchantshop', icon: '🔮', shortLabel: 'Phù Phép', fullName: 'Đài Phù Phép Nguyệt Minh (Đại Lộ Trăng Khuyết)', x: 15.4, y: 8.8 },
    { id: 'shop_lake_rod', kind: 'fishing', icon: '🪱', shortLabel: 'Tiệm Mồi', fullName: 'Tiệm Mồi & Hỗ Trợ Ông Năm (Đại Lộ Trăng Khuyết)', x: 20.8, y: 8.9 },
    { id: 'shop_lake_market', kind: 'fishmarket', icon: '🐟', shortLabel: 'Chợ Cá', fullName: 'Chợ Cá Cô Tư · Thu Mua Cá (Đại Lộ Trăng Khuyết)', x: 26.8, y: 8.9 },
    { id: 'shop_lake_workshop', kind: 'rodshop', icon: '⚒️', shortLabel: 'Luyện Cần', fullName: 'Xưởng Luyện Cần Thợ Rèn Tám Búa (Quảng Trường Ngư Vương)', x: 40.0, y: 8.8 },
    { id: 'shop_lake_gacha', kind: 'gachashop', icon: '🎁', shortLabel: 'Hộp Báu', fullName: 'Quầy Hộp Báu & Đổi Sò Bác Bảy (Đại Lộ Trăng Khuyết)', x: 45.2, y: 8.8 },
    { id: 'shop_lake_wardrobe', kind: 'wardrobe', icon: '👗', shortLabel: 'Cô Linh', fullName: 'Tiệm Thời Trang Cô Linh (Đại Lộ Trăng Khuyết)', x: 50.2, y: 8.9 },
  ],
  coral_island: [
    { id: 'shop_coral_rod', kind: 'fishing', icon: '🪱', shortLabel: 'Tiệm Mồi', fullName: 'Tiệm Mồi Tiki Ông Năm (Quảng Trường Sao Biển)', x: 10.5, y: 21.5 },
    { id: 'shop_coral_wardrobe', kind: 'wardrobe', icon: '👗', shortLabel: 'Cô Linh', fullName: 'Biệt Thự Thời Trang Cô Linh (Quảng Trường Sao Biển)', x: 10.5, y: 32.5 },
    { id: 'shop_coral_market', kind: 'fishmarket', icon: '🐟', shortLabel: 'Chợ Cá', fullName: 'Chợ Cá Cô Tư (Đảo Cướp Biển Bờ Bắc)', x: 34.3, y: 12.6 },
  ],
  lantern_town: [
    { id: 'shop_lantern_rod', kind: 'fishing', icon: '🪱', shortLabel: 'Tiệm Mồi', fullName: 'Tiệm Mồi Phố Hội Ông Năm (Phố Đi Bộ Nam)', x: 16.0, y: 44.2 },
    { id: 'shop_lantern_wardrobe', kind: 'wardrobe', icon: '👗', shortLabel: 'Cô Linh', fullName: 'Tiệm Lụa Cổ Trấn Cô Linh (Phố Đi Bộ Nam)', x: 31.0, y: 44.2 },
    { id: 'shop_lantern_market', kind: 'fishmarket', icon: '🐟', shortLabel: 'Chợ Cá', fullName: 'Chợ Cá Phố Cổ Cô Tư (Phố Đi Bộ Nam)', x: 41.0, y: 44.2 },
  ],
  aurora_fjord: [
    { id: 'shop_aurora_rod', kind: 'fishing', icon: '🪱', shortLabel: 'Tiệm Mồi', fullName: 'Tiệm Mồi Bắc Cực Ông Năm (Quảng Trường Hoa Tuyết)', x: 21.0, y: 45.5 },
    { id: 'shop_aurora_market', kind: 'fishmarket', icon: '🐟', shortLabel: 'Chợ Cá', fullName: 'Chợ Cá Cực Quang Cô Tư (Quảng Trường Hoa Tuyết)', x: 43.0, y: 45.2 },
    { id: 'shop_aurora_wardrobe', kind: 'wardrobe', icon: '👗', shortLabel: 'Cô Linh', fullName: 'Tiệm Thời Trang Băng Cô Linh (Quảng Trường Hoa Tuyết)', x: 50.5, y: 45.5 },
  ],
  sunset_mirage: [
    { id: 'shop_sunset_rod', kind: 'fishing', icon: '🪱', shortLabel: 'Tiệm Mồi', fullName: 'Tiệm Mồi Gương Vàng Ông Năm (Quảng Trường Mặt Trời)', x: 14.0, y: 30.3 },
    { id: 'shop_sunset_wardrobe', kind: 'wardrobe', icon: '👗', shortLabel: 'Cô Linh', fullName: 'Biệt Thự Hoàng Hôn Cô Linh (Quảng Trường Mặt Trời)', x: 16.5, y: 43.9 },
    { id: 'shop_sunset_market', kind: 'fishmarket', icon: '🐟', shortLabel: 'Chợ Cá', fullName: 'Chợ Cá Biển Gương Cô Tư (Đảo Vầng Dương)', x: 54.9, y: 22.6 },
  ],
  starfall_abyss: [
    { id: 'shop_starfall_rod', kind: 'fishing', icon: '🪱', shortLabel: 'Tiệm Mồi', fullName: 'Tiệm Mồi Sao Băng Ông Năm (Cảng Đá Mặt Trăng)', x: 24.0, y: 45.6 },
    { id: 'shop_starfall_market', kind: 'fishmarket', icon: '🐟', shortLabel: 'Chợ Cá', fullName: 'Chợ Cá Sao Băng Cô Tư (Cảng Đá Mặt Trăng)', x: 40.4, y: 45.2 },
    { id: 'shop_starfall_wardrobe', kind: 'wardrobe', icon: '👗', shortLabel: 'Cô Linh', fullName: 'Tiệm Lụa Ngân Hà Cô Linh (Cảng Đá Mặt Trăng)', x: 48.0, y: 45.6 },
  ],
};

/** Hải Đồ 6 Thế Giới (22 Vùng Câu) · Bố cục tối giản, không trùng lặp, tương tác trực quan hai chiều */
export function WorldMapView({ onClose }: { onClose: () => void }) {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);
  const livePeers = useOnline((s) => s.peers);
  const worldPlayers = useOnline((s) => s.worldPlayers);

  const activeMap: TownMapId = normalizeMapId(worldInfo.map);
  const playerX = worldInfo.px > 0 ? worldInfo.px : MAPS[activeMap].spawn[0];
  const playerY = worldInfo.py > 0 ? worldInfo.py : MAPS[activeMap].spawn[1];
  const currentZone = detectFishingZone(activeMap, playerX, playerY);

  const [selectedMap, setSelectedMap] = useState<TownMapId>(() => activeMap);
  const [selectedZoneId, setSelectedZoneId] = useState<number>(() => currentZone.id);
  const [hoverPinId, setHoverPinId] = useState<string | null>(null);
  const [hoverZoneId, setHoverZoneId] = useState<number | null>(null);
  const [mapMode, setMapMode] = useState<'atlas' | 'radar'>('atlas');
  const [showShops, setShowShops] = useState<boolean>(true);

  const selectWorld = (targetId: TownMapId, focusZoneId?: number) => {
    sfx.click();
    setHoverPinId(null);
    setHoverZoneId(null);
    setSelectedMap(targetId);
    if (targetId !== activeMap) {
      setMapMode('atlas');
    }
    const targetZones = zonesForMap(targetId);
    if (focusZoneId && targetZones.some((z) => z.id === focusZoneId)) {
      setSelectedZoneId(focusZoneId);
    } else if (targetId === activeMap) {
      setSelectedZoneId(currentZone.id);
    } else if (targetZones[0]) {
      setSelectedZoneId(targetZones[0].id);
    }
  };

  const otherOnlineByMap = useMemo(() => {
    const counts: Record<TownMapId, number> = {
      lake: 0,
      coral_island: 0,
      lantern_town: 0,
      aurora_fjord: 0,
      sunset_mirage: 0,
      starfall_abyss: 0,
    };
    const seen = new Set<string>();
    for (const wp of worldPlayers) {
      if (!wp?.userId || seen.has(wp.userId)) continue;
      seen.add(wp.userId);
      counts[normalizeMapId(wp.map)] += 1;
    }
    for (const p of livePeers) {
      if (!p?.userId || seen.has(p.userId)) continue;
      seen.add(p.userId);
      counts[normalizeMapId(p.map)] += 1;
    }
    return counts;
  }, [worldPlayers, livePeers]);

  const mapInfo = MAPS[selectedMap];
  const tabMeta = WORLD_TAB_BY_ID[selectedMap];
  const isViewingCurrentMap = selectedMap === activeMap;

  const W = Math.max(1, isViewingCurrentMap && worldInfo.mapW > 1 ? worldInfo.mapW : mapInfo.w || 72);
  const H = Math.max(1, isViewingCurrentMap && worldInfo.mapH > 1 ? worldInfo.mapH : mapInfo.h || 52);
  const pctNum = (v: number, max: number) => Math.min(95, Math.max(5, (v / max) * 100));
  const pct = (v: number, max: number) => `${pctNum(v, max)}%`;

  const season = getCurrentSeason(now);
  const activeEvent = useMemo(() => getActiveLakeEvent(now), [now]);
  const apexVortex = useMemo(() => getApexVortexStatus(now), [now]);
  const hotFishSlot = Math.floor(now / 60_000);
  const hotFish = useMemo(() => getDailyHotFish(now), [hotFishSlot]);

  const worldMasteryAll = useMemo(
    () => getWorldMasteryProgress(g),
    [g.fishing?.best, g.worldMasteryClaimed],
  );
  const selectedMastery = useMemo(
    () => worldMasteryAll.find((m) => m.mapId === selectedMap) ?? null,
    [worldMasteryAll, selectedMap],
  );
  const totalMasteryClaimable = useMemo(
    () =>
      worldMasteryAll.reduce(
        (acc, w) => acc + w.tiers.filter((t) => t.unlocked && !t.claimed).length,
        0,
      ),
    [worldMasteryAll],
  );

  const timedStatuses = useMemo(
    () => ({
      sunset_mirage: getTimedMapStatus('sunset_mirage', now, g.mapPasses),
      starfall_abyss: getTimedMapStatus('starfall_abyss', now, g.mapPasses),
    }),
    [now, g.mapPasses],
  );
  const selectedIsTimed = isTimedMap(selectedMap);
  const selectedTimedId: TimedMapId | null = selectedIsTimed ? selectedMap : null;
  const selectedTimedStatus = selectedTimedId ? timedStatuses[selectedTimedId] : null;
  const selectedTimedCfg = selectedTimedId ? TIMED_MAPS_CONFIG[selectedTimedId] : null;
  const selectedCanEnter = !selectedTimedStatus || selectedTimedStatus.open;
  const canUseFreeDailyPass = canClaimFreeDailyWarpPass(g, now);

  const mapZones = useMemo(() => zonesForMap(selectedMap), [selectedMap]);
  const mapWaypoints = useMemo(
    () => WAYPOINTS.filter((w) => w.map === selectedMap),
    [selectedMap],
  );
  const harborWaypoint = useMemo(
    () => mapWaypoints.find((w) => isHarborWaypoint(w)) ?? mapWaypoints[0],
    [mapWaypoints],
  );
  const shopLandmarks = WORLD_SHOP_LANDMARKS[selectedMap];

  const selectedZone: FishingZoneDef = useMemo(
    () => mapZones.find((z) => z.id === selectedZoneId) ?? mapZones[0],
    [mapZones, selectedZoneId],
  );

  const worldHotOffers = useMemo(() => {
    const zIds = new Set(mapZones.map((z) => z.id));
    return hotFish.offers.filter((o) => zIds.has(o.species.zoneId));
  }, [hotFish, mapZones]);

  const activeTreasure = g.activeTreasureMap ?? null;
  const treasurePin = useMemo(() => {
    if (!activeTreasure || activeTreasure.mapId !== selectedMap) return null;
    const wp =
      mapWaypoints.find((w) => w.id === `wp_zone${activeTreasure.zoneId}`) ??
      mapWaypoints.find((w) => w.zoneId === activeTreasure.zoneId && !isHarborWaypoint(w));
    const [bx, by] = wp
      ? waypointAt(wp)
      : (() => {
          const fb = EVENT_ZONE_TELEPORT(activeTreasure.zoneId);
          return [fb.x, fb.y] as [number, number];
        })();
    const bottle = OCEAN_BOTTLE_BY_ID[activeTreasure.bottleId];
    return {
      x: Math.min(W - 5, Math.max(5, bx + 4.0)),
      y: Math.min(H - 5, Math.max(5, by - 3.6)),
      zoneId: activeTreasure.zoneId,
      zoneName: activeTreasure.zoneName,
      title: bottle?.title ?? 'Kho Báu Đại Dương',
      hint: activeTreasure.hint,
    };
  }, [activeTreasure, selectedMap, mapWaypoints, W, H]);

  const apexPin = useMemo(() => {
    if (!apexVortex.active) return null;
    if (worldInfo.apexSpot && worldInfo.apexSpot.map === selectedMap) {
      return {
        x: worldInfo.apexSpot.tx,
        y: worldInfo.apexSpot.ty,
        zoneId: worldInfo.apexSpot.zoneId,
        title: apexVortex.title,
      };
    }
    const bossWorld = LEVIATHAN_BOSSES[apexVortex.cycleKey % LEVIATHAN_BOSSES.length]?.worldId;
    if (!isViewingCurrentMap && bossWorld !== selectedMap) return null;
    const zoneWps = mapWaypoints.filter((w) => !isHarborWaypoint(w));
    if (zoneWps.length === 0) return null;
    const picked = zoneWps[apexVortex.cycleKey % zoneWps.length];
    const [bx, by] = waypointAt(picked);
    return {
      x: Math.min(W - 5, Math.max(5, bx - 4.0)),
      y: Math.min(H - 5, Math.max(5, by - 3.6)),
      zoneId: picked.zoneId,
      title: apexVortex.title,
    };
  }, [apexVortex.active, apexVortex.cycleKey, apexVortex.title, selectedMap, isViewingCurrentMap, mapWaypoints, W, H]);

  const discoveredSet = useMemo(() => {
    const set = new Set<string>(Object.keys(g.fishing?.best ?? {}));
    for (const f of g.fishing?.fishBag ?? []) set.add(f.id);
    return set;
  }, [g.fishing?.best, g.fishing?.fishBag]);

  const totalDiscovered = useMemo(
    () => ALL_FISH_SPECIES.filter((f) => discoveredSet.has(f.id)).length,
    [discoveredSet],
  );

  const worldStats = useMemo(() => {
    const out: Record<TownMapId, { zones: number; total: number; caught: number }> = {
      lake: { zones: 0, total: 0, caught: 0 },
      coral_island: { zones: 0, total: 0, caught: 0 },
      lantern_town: { zones: 0, total: 0, caught: 0 },
      aurora_fjord: { zones: 0, total: 0, caught: 0 },
      sunset_mirage: { zones: 0, total: 0, caught: 0 },
      starfall_abyss: { zones: 0, total: 0, caught: 0 },
    };
    for (const tab of ALL_WORLD_TABS) {
      const zs = zonesForMap(tab.id);
      const zIds = new Set(zs.map((z) => z.id));
      const sp = ALL_FISH_SPECIES.filter((f) => zIds.has(f.zoneId));
      const ct = sp.filter((f) => discoveredSet.has(f.id)).length;
      out[tab.id] = { zones: zs.length, total: sp.length, caught: ct };
    }
    return out;
  }, [discoveredSet]);

  const equippedRod = ROD_BY_ID[g.fishingGear?.rod ?? 'rod_bamboo'] ?? ROD_BY_ID.rod_bamboo;
  const equippedRodLevel = ROD_RARITY_LEVEL[equippedRod?.rarity ?? 'N'] ?? 1;

  const handleClaimFreePass = (targetId: TimedMapId) => {
    const res = apply((draft, t) => claimFreeDailyWarpPass(draft, targetId, t));
    if (!res) return;
    if (res.ok) {
      sfx.open();
      useGame.getState().saveNow();
      pushAllDebounced();
      void syncActiveCharacterToDb(useGame.getState().game);
    }
    toast(res.msg, res.ok ? 'ok' : 'err');
  };

  const handleBuyPass = (targetId: TimedMapId, currency: 'gold' | 'shells') => {
    const res = apply((draft, t) => buyTimedMapPass(draft, targetId, currency, t));
    if (!res) return;
    if (res.ok) {
      sfx.open();
      useGame.getState().saveNow();
      pushAllDebounced();
      void syncActiveCharacterToDb(useGame.getState().game);
    }
    toast(res.msg, res.ok ? 'ok' : 'err');
  };

  const teleportTo = (targetMap: TownMapId, x: number, y: number) => {
    if (!isMapOpen(targetMap)) return;
    if (isTimedMap(targetMap)) {
      const st = getTimedMapStatus(targetMap, Date.now(), g.mapPasses);
      if (!st.open) {
        sfx.click();
        toast(
          `🔒 ${MAPS[targetMap].name} đang đóng (mở lúc ${st.nextOpenLabel} · còn ${formatCompactDuration(st.nextOpenMs)}). Hãy dùng Vé Mở Cổng 15 phút bên phải!`,
          'err',
        );
        return;
      }
    }
    sfx.open();
    onClose();
    bus.emit('teleport', { map: targetMap, x, y });
  };

  const goWaypoint = (w: Waypoint) => {
    const [x, y] = waypointAt(w);
    teleportTo(w.map, x, y);
  };

  const goZoneById = (zoneId: number, targetMap: TownMapId = selectedMap) => {
    const wps = WAYPOINTS.filter((w) => w.map === targetMap);
    const wp =
      wps.find((w) => w.id === `wp_zone${zoneId}`) ??
      wps.find((w) => w.zoneId === zoneId && !isHarborWaypoint(w));
    if (wp) {
      goWaypoint(wp);
      return;
    }
    const fallback = EVENT_ZONE_TELEPORT(zoneId);
    teleportTo(targetMap, fallback.x, fallback.y);
  };

  const goToActiveFrenzy = () => {
    goZoneById(activeEvent.zoneId, activeEvent.mapId);
  };

  const canUseRadar = isViewingCurrentMap && Boolean(worldInfo.minimap);
  const showingRadar = canUseRadar && mapMode === 'radar';
  const currentMapPeers = useMemo(
    () => (isViewingCurrentMap ? livePeers.filter((p) => p.map === selectedMap) : []),
    [isViewingCurrentMap, livePeers, selectedMap],
  );

  // Dữ liệu Spotlight của Vùng Câu đang chọn
  const spotSpecies = useMemo(
    () => ALL_FISH_SPECIES.filter((f) => f.zoneId === selectedZone.id),
    [selectedZone.id],
  );
  const spotCaught = useMemo(
    () => spotSpecies.filter((f) => discoveredSet.has(f.id)).length,
    [spotSpecies, discoveredSet],
  );
  const spotPct = spotSpecies.length > 0 ? Math.round((spotCaught / spotSpecies.length) * 100) : 0;
  const spotMythic = FISH_BY_ID[selectedZone.superRareFishId];
  const spotMythicCaught = Boolean(spotMythic && discoveredSet.has(spotMythic.id));
  const spotIsHere = isViewingCurrentMap && currentZone.id === selectedZone.id;
  const spotIsFrenzy = activeEvent.active && activeEvent.zoneId === selectedZone.id;
  const spotHotOffers = useMemo(
    () => hotFish.offers.filter((o) => o.species.zoneId === selectedZone.id),
    [hotFish.offers, selectedZone.id],
  );
  const spotRodReady = equippedRodLevel >= selectedZone.recommendedRodLevel;
  const spotRodTier = recommendedRodTierLabel(selectedZone.recommendedRodLevel);

  const canvasTheme = `theme-${tabMeta.cls}`;

  return (
    <div className="atlas-root">
      <style>{WORLD_MAP_ATLAS_CSS}</style>

      {/* ==================== 1. THANH CHỌN 6 THẾ GIỚI (1 HÀNG DUY NHẤT) ==================== */}
      <nav className="atlas-worldbar" role="tablist" aria-label="Chọn thế giới câu cá">
        {PERMANENT_WORLD_TABS.map((tab) => {
          const st = worldStats[tab.id];
          const isSelected = selectedMap === tab.id;
          const isHere = activeMap === tab.id;
          const hasFrenzy = activeEvent.active && activeEvent.mapId === tab.id;
          const peersHere = otherOnlineByMap[tab.id];
          const pctTab = st.total > 0 ? Math.round((st.caught / st.total) * 100) : 0;

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`atlas-wtab ${tab.cls} ${isSelected ? 'on' : ''}`}
              onClick={() => selectWorld(tab.id)}
              title={`${MAPS[tab.id].name} (${tab.rangeLabel}) · ${st.caught}/${st.total} loài`}
            >
              <span className="atlas-wtab-ico" aria-hidden="true">
                {tab.icon}
              </span>
              <span className="atlas-wtab-body">
                <span className="atlas-wtab-top">
                  <b>{tab.shortName}</b>
                  {isHere && <i className="atlas-dot here" title="Bạn đang ở đây">📍</i>}
                  {hasFrenzy && <i className="atlas-dot frenzy" title={`Sốt Cá Vàng V${activeEvent.zoneId}`}>⚡</i>}
                  {peersHere > 0 && (
                    <i className="atlas-dot peer" title={`${peersHere} cần thủ đang ở đây`}>
                      🟢{peersHere}
                    </i>
                  )}
                </span>
                <span className="atlas-wtab-sub">
                  <small>{tab.rangeLabel}</small>
                  <em>🐟 {st.caught}/{st.total}</em>
                </span>
              </span>
              <span className="atlas-wtab-bar" aria-hidden="true">
                <i style={{ width: `${pctTab}%` }} />
              </span>
            </button>
          );
        })}

        <span className="atlas-worldbar-sep" aria-hidden="true" title="Thế giới mở theo khung giờ" />

        {TIMED_WORLD_TABS.map((tab) => {
          const tid = tab.id as TimedMapId;
          const st = worldStats[tab.id];
          const tStatus = timedStatuses[tid];
          const isSelected = selectedMap === tab.id;
          const isHere = activeMap === tab.id;
          const peersHere = otherOnlineByMap[tab.id];
          const pctTab = st.total > 0 ? Math.round((st.caught / st.total) * 100) : 0;

          const statusText = tStatus.naturalOpen
            ? `🟢 Mở · ${formatCompactDuration(tStatus.remainingMs)}`
            : tStatus.accessViaPass
              ? `🎟️ Vé · ${formatCompactDuration(tStatus.remainingMs)}`
              : `🔒 ${tStatus.nextOpenLabel} (${formatCompactDuration(tStatus.nextOpenMs)})`;
          const statusCls = tStatus.naturalOpen ? 'open' : tStatus.accessViaPass ? 'pass' : 'locked';

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`atlas-wtab is-timed ${tab.cls} ${isSelected ? 'on' : ''} ${tStatus.open ? 'is-open' : 'is-closed'}`}
              onClick={() => selectWorld(tab.id)}
              title={`${MAPS[tab.id].name} (${tab.rangeLabel}) · ${tStatus.scheduleText}`}
            >
              <span className="atlas-wtab-ico" aria-hidden="true">
                {tab.icon}
              </span>
              <span className="atlas-wtab-body">
                <span className="atlas-wtab-top">
                  <b>{tab.shortName}</b>
                  {isHere && <i className="atlas-dot here" title="Bạn đang ở đây">📍</i>}
                  {peersHere > 0 && (
                    <i className="atlas-dot peer" title={`${peersHere} cần thủ đang ở đây`}>
                      🟢{peersHere}
                    </i>
                  )}
                </span>
                <span className="atlas-wtab-sub">
                  <span className={`atlas-timed-chip ${statusCls}`}>{statusText}</span>
                </span>
              </span>
              <span className="atlas-wtab-bar" aria-hidden="true">
                <i style={{ width: `${pctTab}%` }} />
              </span>
            </button>
          );
        })}
      </nav>

      {/* ==================== 2. KHUNG HẢI ĐỒ TRỰC QUAN + THANH VÙNG CÂU ==================== */}
      <section className="atlas-main">
        {/* ---------- CỘT TRÁI: HẢI ĐỒ MINH HỌA FULL-BLEED + GHIM TƯƠNG TÁC ---------- */}
        <div className={`atlas-stage-card ${canvasTheme}`}>
          <header className="atlas-stage-head">
            <div className="atlas-stage-title">
              <span className="atlas-stage-ico" aria-hidden="true">{tabMeta.icon}</span>
              <h4>{mapInfo.name}</h4>
              <span
                className="atlas-season-chip"
                style={{ color: season.color }}
                title={`Mùa hiện tại: ${season.name} · Còn ${season.timeLeftStr}`}
              >
                {season.emoji} {season.name}
              </span>
              {selectedIsTimed && (
                <span className="atlas-timed-tag" title={selectedTimedStatus?.scheduleText}>
                  ⏳ Khung giờ
                </span>
              )}
            </div>

            <div className="atlas-stage-controls">
              <button
                type="button"
                className={`atlas-ctrl-pill ${showShops ? 'on' : ''}`}
                onClick={() => {
                  sfx.click();
                  setShowShops((v) => !v);
                }}
                title={showShops ? 'Ẩn vị trí cửa tiệm trên bản đồ' : 'Hiện vị trí cửa tiệm Ông Năm & Cô Linh'}
              >
                🏪 Tiệm
              </button>

              {canUseRadar && (
                <div className="atlas-mode-seg" role="group" aria-label="Chế độ hiển thị bản đồ">
                  <button
                    type="button"
                    className={mapMode === 'atlas' ? 'on' : ''}
                    onClick={() => {
                      sfx.click();
                      setMapMode('atlas');
                    }}
                    title="Hải đồ minh họa sắc nét"
                  >
                    🧭 Hải Đồ
                  </button>
                  <button
                    type="button"
                    className={mapMode === 'radar' ? 'on' : ''}
                    onClick={() => {
                      sfx.click();
                      setMapMode('radar');
                    }}
                    title="Ảnh địa hình thực tế của bản đồ hiện tại"
                  >
                    🗺️ Địa Hình
                  </button>
                </div>
              )}
            </div>
          </header>

          {/* Bản đồ 72:52 phủ kín khung — KHÔNG viền thừa, KHÔNG che mất tranh vẽ */}
          <div className={`atlas-canvas ${canvasTheme}`} style={{ aspectRatio: `${W} / ${H}` }}>
            {showingRadar ? (
              <img className="atlas-radar-img" src={worldInfo.minimap} alt={`Địa hình ${mapInfo.name}`} />
            ) : (
              <AtlasPreviewSvg mapId={selectedMap} />
            )}

            {/* Ghim cửa tiệm vật lý (Ông Năm & Cô Linh) — bấm để tới cửa tiệm trong thế giới */}
            {showShops &&
              shopLandmarks.map((shop) => {
                const sxPct = pctNum(shop.x, W);
                const syPct = pctNum(shop.y, H);
                const isHovered = hoverPinId === shop.id;
                const tipBelow = syPct < 24;
                const tipAlign = sxPct < 22 ? 'align-left' : sxPct > 78 ? 'align-right' : '';
                return (
                  <button
                    key={shop.id}
                    type="button"
                    className={`atlas-shop-pin ${shop.kind} ${isHovered ? 'hovered' : ''}`}
                    style={{ left: `${sxPct}%`, top: `${syPct}%` }}
                    onClick={() => teleportTo(selectedMap, shop.x, shop.y)}
                    onPointerEnter={() => setHoverPinId(shop.id)}
                    onPointerLeave={() => setHoverPinId((cur) => (cur === shop.id ? null : cur))}
                    onFocus={() => setHoverPinId(shop.id)}
                    onBlur={() => setHoverPinId((cur) => (cur === shop.id ? null : cur))}
                    aria-label={`Tới cửa ${shop.fullName}`}
                  >
                    <span>{shop.icon}</span>
                    {isHovered && (
                      <span className={`atlas-pin-tip ${tipBelow ? 'below' : 'above'} ${tipAlign}`} role="tooltip">
                        <b>{shop.icon} {shop.fullName}</b>
                      </span>
                    )}
                  </button>
                );
              })}

            {/* Ghim Bến Cảng & Các Vùng Câu */}
            {mapWaypoints.map((w) => {
              const [wx, wy] = waypointAt(w);
              const xPct = pctNum(wx, W);
              const yPct = pctNum(wy, H);
              const isPier = isHarborWaypoint(w);
              const zInfo = !isPier ? ZONE_BY_ID[w.zoneId] : undefined;
              const isSelectedPin = !isPier && selectedZone.id === w.zoneId;
              const isHere = isViewingCurrentMap && !isPier && w.zoneId === currentZone.id;
              const isFrenzy = !isPier && activeEvent.active && activeEvent.zoneId === w.zoneId;
              const isHovered = hoverPinId === w.id || (!isPier && hoverZoneId === w.zoneId);
              const captionAbove = yPct > 76;
              const tooltipBelow = yPct < 30;
              const tooltipAlign = xPct < 24 ? 'align-left' : xPct > 74 ? 'align-right' : '';
              const shortLabel = isPier ? tabMeta.harborShort : (ZONE_MAP_SHORT_LABELS[w.zoneId] ?? w.name);

              return (
                <button
                  type="button"
                  key={w.id}
                  className={[
                    'atlas-pin',
                    isPier ? 'is-pier' : 'is-zone',
                    isSelectedPin ? 'is-selected' : '',
                    isHere ? 'is-here' : '',
                    isFrenzy ? 'is-frenzy' : '',
                    isHovered ? 'hovered' : '',
                    !selectedCanEnter ? 'is-locked' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  style={{
                    left: pct(wx, W),
                    top: pct(wy, H),
                    ['--pin-c' as string]: zInfo?.color ?? '#38bdf8',
                  }}
                  onClick={() => {
                    if (isPier) {
                      goWaypoint(w);
                      return;
                    }
                    if (selectedZone.id === w.zoneId) {
                      goWaypoint(w);
                    } else {
                      sfx.click();
                      setSelectedZoneId(w.zoneId);
                    }
                  }}
                  onDoubleClick={() => goWaypoint(w)}
                  onPointerEnter={() => {
                    setHoverPinId(w.id);
                    if (!isPier) setHoverZoneId(w.zoneId);
                  }}
                  onPointerLeave={() => {
                    setHoverPinId((cur) => (cur === w.id ? null : cur));
                    if (!isPier) setHoverZoneId((cur) => (cur === w.zoneId ? null : cur));
                  }}
                  onFocus={() => setHoverPinId(w.id)}
                  onBlur={() => setHoverPinId((cur) => (cur === w.id ? null : cur))}
                  aria-label={isPier ? `Tới ${w.name}` : `Vùng ${w.zoneId} ${w.name}`}
                >
                  <span className={`atlas-pin-node ${!isPier && w.zoneId >= 10 ? 'two-digit' : ''}`}>
                    {isPier ? '⚓' : w.zoneId}
                  </span>
                  {!isPier && (
                    <span className={`atlas-pin-label ${captionAbove ? 'above' : 'below'} ${isSelectedPin ? 'on' : ''}`}>
                      {shortLabel}
                    </span>
                  )}
                  {isHovered && (
                    <span className={`atlas-pin-tip ${tooltipBelow ? 'below' : 'above'} ${tooltipAlign}`} role="tooltip">
                      <b>
                        {w.icon} {isPier ? w.name : `V${w.zoneId} · ${w.name}`}
                      </b>
                      {isFrenzy ? (
                        <em className="frenzy-tip">⚡ Sốt Cá ×2</em>
                      ) : !selectedCanEnter ? (
                        <em className="locked-tip">🔒 Cần Vé Mở Cổng 15p</em>
                      ) : null}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Ghim 🗺️ Bản Đồ Kho Báu */}
            {treasurePin && (() => {
              const txPct = pctNum(treasurePin.x, W);
              const tyPct = pctNum(treasurePin.y, H);
              const tipBelow = tyPct < 24;
              const tipAlign = txPct < 22 ? 'align-left' : txPct > 78 ? 'align-right' : '';
              const isHovered = hoverPinId === 'live_treasure';
              return (
                <button
                  type="button"
                  className={`atlas-live-pin treasure ${isHovered ? 'hovered' : ''}`}
                  style={{ left: `${txPct}%`, top: `${tyPct}%` }}
                  onClick={() => goZoneById(treasurePin.zoneId, selectedMap)}
                  onPointerEnter={() => setHoverPinId('live_treasure')}
                  onPointerLeave={() => setHoverPinId((cur) => (cur === 'live_treasure' ? null : cur))}
                  aria-label={`Kho báu tại Vùng ${treasurePin.zoneId}`}
                >
                  <span>🗺️</span>
                  {isHovered && (
                    <span className={`atlas-pin-tip ${tipBelow ? 'below' : 'above'} ${tipAlign}`} role="tooltip">
                      <b>🗺️ {treasurePin.title}</b>
                      <em>Vùng {treasurePin.zoneId}</em>
                    </span>
                  )}
                </button>
              );
            })()}

            {/* Ghim 🐋 Xoáy Thủy Quái Đại Dương */}
            {apexPin && (() => {
              const axPct = pctNum(apexPin.x, W);
              const ayPct = pctNum(apexPin.y, H);
              const tipBelow = ayPct < 24;
              const tipAlign = axPct < 22 ? 'align-left' : axPct > 78 ? 'align-right' : '';
              const isHovered = hoverPinId === 'live_apex';
              return (
                <button
                  type="button"
                  className={`atlas-live-pin apex ${isHovered ? 'hovered' : ''}`}
                  style={{ left: `${axPct}%`, top: `${ayPct}%` }}
                  onClick={() => goZoneById(apexPin.zoneId, selectedMap)}
                  onPointerEnter={() => setHoverPinId('live_apex')}
                  onPointerLeave={() => setHoverPinId((cur) => (cur === 'live_apex' ? null : cur))}
                  aria-label={`Xoáy Thủy Quái ${apexPin.title}`}
                >
                  <span>🐋</span>
                  {isHovered && (
                    <span className={`atlas-pin-tip ${tipBelow ? 'below' : 'above'} ${tipAlign}`} role="tooltip">
                      <b>🐋 {apexPin.title}</b>
                      <em className="apex-tip">⏱ {formatEventCountdown(apexVortex.msLeft)}</em>
                    </span>
                  )}
                </button>
              );
            })()}

            {/* Ghim người chơi trực tuyến khác trên bản đồ hiện tại */}
            {currentMapPeers.map((peer) => {
              const ptx = Math.max(2, Math.min(W - 2, peer.x / 16));
              const pty = Math.max(2, Math.min(H - 2, peer.y / 16));
              const pxPct = pctNum(ptx, W);
              const pyPct = pctNum(pty, H);
              const pid = `peer_${peer.userId}`;
              const isHovered = hoverPinId === pid;
              const tipBelow = pyPct < 24;
              const tipAlign = pxPct < 22 ? 'align-left' : pxPct > 78 ? 'align-right' : '';
              return (
                <button
                  type="button"
                  key={peer.userId}
                  className={`atlas-peer-pin ${isHovered ? 'hovered' : ''}`}
                  style={{ left: `${pxPct}%`, top: `${pyPct}%` }}
                  onClick={() => teleportTo(selectedMap, Math.round(ptx), Math.round(pty))}
                  onPointerEnter={() => setHoverPinId(pid)}
                  onPointerLeave={() => setHoverPinId((cur) => (cur === pid ? null : cur))}
                  aria-label={`Tới cạnh cần thủ ${peer.name}`}
                >
                  <span className="atlas-peer-dot" />
                  {isHovered && (
                    <span className={`atlas-pin-tip ${tipBelow ? 'below' : 'above'} ${tipAlign}`} role="tooltip">
                      <b>🟢 {peer.name}</b>
                    </span>
                  )}
                </button>
              );
            })}

            {/* Đèn tín hiệu vị trí của bạn */}
            {isViewingCurrentMap && (
              <span
                className="atlas-player-dot"
                style={{ left: pct(playerX, W), top: pct(playerY, H) }}
                title={`Vị trí của bạn · V${currentZone.id} ${currentZone.name}`}
              />
            )}
          </div>

          {/* Chú giải bản đồ + Nút Về Bến / Khởi Hành gọn gàng */}
          <footer className="atlas-stage-foot">
            <div className="atlas-legend" aria-label="Chú giải ký hiệu bản đồ">
              {isViewingCurrentMap && (
                <span><i className="leg-dot me" /> Bạn</span>
              )}
              <span>⚓ Bến</span>
              {showShops && <span>🎣👗 Cửa tiệm</span>}
              {currentMapPeers.length > 0 && (
                <span><i className="leg-dot peer" /> Bạn bè ({currentMapPeers.length})</span>
              )}
              {activeEvent.active && activeEvent.mapId === selectedMap && (
                <span className="leg-frenzy">⚡ Sốt Cá ×2</span>
              )}
              {treasurePin && <span className="leg-gold">🗺️ Kho Báu</span>}
              {apexPin && <span className="leg-apex">🐋 Thủy Quái</span>}
            </div>

            <div className="atlas-stage-cta">
              {isViewingCurrentMap ? (
                <button
                  type="button"
                  className="atlas-harbor-btn"
                  onClick={() =>
                    harborWaypoint
                      ? goWaypoint(harborWaypoint)
                      : teleportTo(selectedMap, mapInfo.spawn[0], mapInfo.spawn[1])
                  }
                >
                  ⚓ Về {tabMeta.harborShort}
                </button>
              ) : selectedCanEnter ? (
                <button
                  type="button"
                  className={`atlas-harbor-btn sail ${tabMeta.cls}`}
                  onClick={() => teleportTo(selectedMap, mapInfo.spawn[0], mapInfo.spawn[1])}
                >
                  ⛵ Tới {tabMeta.shortName}
                </button>
              ) : (
                <span className="atlas-locked-note">
                  🔒 Mở {selectedTimedStatus?.nextOpenLabel}
                </span>
              )}
            </div>
          </footer>
        </div>

        {/* ---------- CỘT PHẢI: CHI TIẾT VÙNG ĐANG CHỌN + DANH SÁCH VÙNG CÂU ---------- */}
        <aside className="atlas-inspector" aria-label="Chi tiết vùng câu và dịch chuyển nhanh">
          {/* A. Cổng Khung Giờ (chỉ hiện khi xem Hoàng Hôn / Sao Băng) */}
          {selectedTimedId && selectedTimedStatus && selectedTimedCfg && (
            <div className={`atlas-portal-card ${selectedTimedId === 'starfall_abyss' ? 'is-starfall' : 'is-sunset'}`}>
              <div className="atlas-portal-top">
                <span
                  className={`atlas-portal-state ${
                    selectedTimedStatus.naturalOpen
                      ? 'open'
                      : selectedTimedStatus.accessViaPass
                        ? 'pass'
                        : 'locked'
                  }`}
                >
                  {selectedTimedStatus.naturalOpen
                    ? `🟢 Đang mở · còn ${formatCompactDuration(selectedTimedStatus.remainingMs)}`
                    : selectedTimedStatus.accessViaPass
                      ? `🎟️ Vé 15p · còn ${formatCompactDuration(selectedTimedStatus.remainingMs)}`
                      : `🔒 Mở lúc ${selectedTimedStatus.nextOpenLabel} (còn ${formatCompactDuration(selectedTimedStatus.nextOpenMs)})`}
                </span>
                <div className="atlas-portal-buffs">
                  <span>✨×{selectedTimedCfg.rareMult}</span>
                  <span>🧬×{selectedTimedCfg.mutationMult}</span>
                  <span>🪙+{Math.round((selectedTimedCfg.goldMult - 1) * 100)}%</span>
                </div>
              </div>
              <div className="atlas-portal-sched">🕒 {selectedTimedStatus.scheduleText}</div>
              {!selectedTimedStatus.open && (
                <div className="atlas-pass-row">
                  {canUseFreeDailyPass && (
                    <button
                      type="button"
                      className="atlas-pass-btn free"
                      onClick={() => handleClaimFreePass(selectedTimedId)}
                    >
                      🎟️ Vé Free 15p
                    </button>
                  )}
                  <button
                    type="button"
                    className="atlas-pass-btn gold"
                    disabled={g.gold < selectedTimedCfg.passCost.gold}
                    onClick={() => handleBuyPass(selectedTimedId, 'gold')}
                    title={`Mở cổng 15 phút bằng ${fmt(selectedTimedCfg.passCost.gold)} Vàng`}
                  >
                    🪙 {fmt(selectedTimedCfg.passCost.gold)}
                  </button>
                  <button
                    type="button"
                    className="atlas-pass-btn shell"
                    disabled={(g.shells ?? 0) < selectedTimedCfg.passCost.shells}
                    onClick={() => handleBuyPass(selectedTimedId, 'shells')}
                    title={`Mở cổng 15 phút bằng ${fmt(selectedTimedCfg.passCost.shells)} Sò Biển`}
                  >
                    🐚 {fmt(selectedTimedCfg.passCost.shells)}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* A2. Thẻ Thời Tiết & Khí Hậu Trực Tiếp Của Thế Giới Đang Xem */}
          {(() => {
            const mapW = getEffectiveWeather(selectedMap, now, isNight(now));
            const mapClimate = MAP_CLIMATE_PROFILES[selectedMap];
            return (
              <div
                className="atlas-weather-bar"
                style={{ ['--wc' as string]: mapW.def.color } as CSSProperties}
                title={`Khí hậu ${mapClimate.label}: ${mapClimate.desc}\n• Hiện tại: ${mapW.displayName} (${mapW.def.summary})\n• Sắp tới: ${mapW.nextDisplayName}`}
              >
                <div className="atlas-weather-top">
                  <span className="atlas-weather-now">
                    <b>
                      {mapW.displayEmoji} {mapW.displayName}
                    </b>
                    <em>còn {mapW.remainingText}</em>
                  </span>
                  <span className="atlas-weather-next">
                    Tiếp: {mapW.nextDisplayEmoji} {mapW.nextDisplayName}
                  </span>
                </div>
                <div className="atlas-weather-sub">
                  <span>{mapW.def.summary}</span>
                  <em>{mapClimate.label}</em>
                </div>
              </div>
            );
          })()}

          {/* B. Banner Sốt Cá Vàng Trực Tiếp (gọn 1 dòng, không lặp lại) */}
          {activeEvent.active && (
            <div className="atlas-frenzy-bar">
              <button
                type="button"
                className="atlas-frenzy-info"
                onClick={() => selectWorld(activeEvent.mapId, activeEvent.zoneId)}
                title={`Xem vị trí Sốt Cá Vàng tại ${activeEvent.mapName}`}
              >
                <span className="atlas-frenzy-ico">⚡</span>
                <span className="atlas-frenzy-txt">
                  <b>Sốt Cá ×2 · V{activeEvent.zoneId} {activeEvent.zoneName}</b>
                  {activeEvent.mapId !== selectedMap && <small>{activeEvent.mapName}</small>}
                </span>
                <em className="atlas-frenzy-cd">{formatEventCountdown(activeEvent.remainingMs)}</em>
              </button>
              <button
                type="button"
                className="atlas-frenzy-go"
                onClick={goToActiveFrenzy}
                title={`Dịch chuyển ngay tới V${activeEvent.zoneId}`}
              >
                ⛵ Tới
              </button>
            </div>
          )}

          {/* C. Thẻ Tiêu Điểm Vùng Đang Chọn */}
          <div
            className={`atlas-spotlight ${spotIsFrenzy ? 'is-frenzy' : ''} ${spotIsHere ? 'is-here' : ''}`}
            style={{ ['--zc' as string]: selectedZone.color } as CSSProperties}
          >
            <div className="atlas-spot-head">
              <span className="atlas-spot-badge">V{selectedZone.id}</span>
              <div className="atlas-spot-title">
                <h5>
                  <span>{selectedZone.emoji}</span> {selectedZone.name}
                </h5>
                <p>{selectedZone.sub}</p>
              </div>
              <span
                className={`atlas-rod-pill ${spotRodReady ? 'ready' : 'warn'}`}
                title={`Đề xuất Cần ${spotRodTier}+ · Hiện dùng: ${equippedRod.name} [${equippedRod.rarity}]`}
              >
                {spotRodReady ? '✓' : '⚠'} Cần {spotRodTier}+
              </span>
            </div>

            <div className="atlas-spot-prog">
              <div className="atlas-spot-prog-bar">
                <div style={{ width: `${spotPct}%` }} />
              </div>
              <span>
                {spotCaught >= spotSpecies.length && spotSpecies.length > 0 ? '✨' : '🐟'} {spotCaught}/{spotSpecies.length} loài
              </span>
            </div>

            <div className="atlas-spot-cards">
              {spotMythic && (
                <div className={`atlas-boss-box ${spotMythicCaught ? 'caught' : ''}`}>
                  <div className="atlas-boss-art" aria-hidden="true">
                    <FishVisual fish={spotMythic} width={54} height={30} />
                  </div>
                  <div className="atlas-boss-info">
                    <div className="atlas-boss-meta">
                      <span>👑 Thần Ngư</span>
                      {spotMythicCaught ? (
                        <em className="done">✅ Đã câu</em>
                      ) : (
                        <em>🪙 {fmt(spotMythic.basePrice)}</em>
                      )}
                    </div>
                    <b>{stripLeadingEmoji(spotMythic.name, spotMythic.emoji)}</b>
                  </div>
                </div>
              )}

              {spotHotOffers.length > 0 && (
                <div className="atlas-spot-hot">
                  <span>🔥 HOT 2G</span>
                  {spotHotOffers.map((o) => (
                    <span key={o.species.id} className="atlas-spot-hot-pill">
                      <FishVisual fish={o.species} width={26} height={15} />
                      <b>{stripLeadingEmoji(o.species.name, o.species.emoji)}</b>
                      <em>×{o.mult.toFixed(2).replace(/\.?0+$/, '')}</em>
                    </span>
                  ))}
                </div>
              )}

              {(() => {
                const spotW = getEffectiveWeather(selectedZone.mapId, now, isNight(now));
                const specialWeatherFish = spotSpecies.filter(
                  (f) => f.nightOnly || f.dayOnly || f.rainOnly || f.requiredWeathers?.length,
                );
                if (specialWeatherFish.length === 0) return null;
                return (
                  <div className="atlas-spot-weather-fish">
                    <span>🌦️ Cá Theo Thời Tiết / Giờ:</span>
                    <div className="atlas-swf-list">
                      {specialWeatherFish.slice(0, 4).map((f) => {
                        const ev = evaluateSpeciesWeather(f, spotW.id, spotW.isNightNow);
                        const badgeText = ev.badges[0]?.text ?? '';
                        return (
                          <span
                            key={f.id}
                            className={`atlas-swf-pill ${ev.canSpawn ? 'ready' : 'wait'}`}
                            title={`${discoveredSet.has(f.id) ? f.name : 'Loài chưa khám phá'}: ${ev.hint} (${ev.canSpawn ? 'Đang xuất hiện ngay!' : 'Chưa đúng thời tiết/giờ'})`}
                          >
                            {ev.canSpawn ? '✓' : '⏳'} {discoveredSet.has(f.id) ? f.name : '???'} <em>{badgeText}</em>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}
            </div>

            <button
              type="button"
              className={`atlas-warp-cta ${!selectedCanEnter ? 'is-locked' : spotIsHere ? 'is-here' : ''}`}
              onClick={() => goZoneById(selectedZone.id, selectedMap)}
            >
              {spotIsHere
                ? `📍 Về Bến V${selectedZone.id} · ${ZONE_MAP_SHORT_LABELS[selectedZone.id] ?? selectedZone.name}`
                : !selectedCanEnter
                  ? `🔒 Mở lúc ${selectedTimedStatus?.nextOpenLabel ?? ''} · Dùng Vé ở trên`
                  : `⛵ Dịch Chuyển Tới V${selectedZone.id} · ${ZONE_MAP_SHORT_LABELS[selectedZone.id] ?? selectedZone.name}`}
            </button>
          </div>

          {/* D. Danh Sách Nhanh Tất Cả Vùng Câu Của Thế Giới Đang Xem */}
          <div className="atlas-zones-wrap">
            <div className="atlas-zones-head">
              <span>📍 {mapZones.length} Vùng Câu · {tabMeta.shortName}</span>
            </div>

            <div className="atlas-zone-grid">
              {mapZones.map((z) => {
                const sp = ALL_FISH_SPECIES.filter((f) => f.zoneId === z.id);
                const ct = sp.filter((f) => discoveredSet.has(f.id)).length;
                const isSelectedZ = selectedZone.id === z.id;
                const isHoveredZ = hoverZoneId === z.id;
                const isHere = isViewingCurrentMap && currentZone.id === z.id;
                const isFrenzy = activeEvent.active && activeEvent.zoneId === z.id;
                const hasHot = hotFish.offers.some((o) => o.species.zoneId === z.id);
                const hasTreasure = Boolean(treasurePin && treasurePin.zoneId === z.id);
                const hasApex = Boolean(apexPin && apexPin.zoneId === z.id);
                const pctZ = sp.length > 0 ? Math.round((ct / sp.length) * 100) : 0;

                return (
                  <div
                    key={z.id}
                    role="button"
                    tabIndex={0}
                    className={[
                      'atlas-zrow',
                      isSelectedZ ? 'on' : '',
                      isHoveredZ ? 'hovered' : '',
                      isFrenzy ? 'frenzy' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={{ ['--zc' as string]: z.color } as CSSProperties}
                    onClick={() => {
                      sfx.click();
                      setSelectedZoneId(z.id);
                    }}
                    onDoubleClick={() => goZoneById(z.id, selectedMap)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        sfx.click();
                        setSelectedZoneId(z.id);
                      }
                    }}
                    onPointerEnter={() => setHoverZoneId(z.id)}
                    onPointerLeave={() => setHoverZoneId((cur) => (cur === z.id ? null : cur))}
                  >
                    <span className="atlas-zrow-num">V{z.id}</span>
                    <span className="atlas-zrow-body">
                      <span className="atlas-zrow-name">
                        <em>{z.emoji}</em>
                        <b>{ZONE_MAP_SHORT_LABELS[z.id] ?? z.name}</b>
                      </span>
                      <span className="atlas-zrow-meta">
                        <small>{ct}/{sp.length}</small>
                        {isHere && <i title="Đang đứng tại đây">📍</i>}
                        {isFrenzy && <i className="m-frenzy" title="Sốt Cá Vàng ×2">⚡</i>}
                        {hasHot && <i title="Có Cá HOT 2G">🔥</i>}
                        {hasTreasure && <i title="Bản Đồ Kho Báu">🗺️</i>}
                        {hasApex && <i title="Xoáy Thủy Quái">🐋</i>}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="atlas-zrow-go"
                      onClick={(e) => {
                        e.stopPropagation();
                        goZoneById(z.id, selectedMap);
                      }}
                      title={`Dịch chuyển ngay tới V${z.id} · ${z.name}`}
                      aria-label={`Tới Vùng ${z.id} ${z.name}`}
                    >
                      →
                    </button>
                    <span className="atlas-zrow-bar" aria-hidden="true">
                      <i style={{ width: `${pctZ}%` }} />
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </aside>
      </section>

      {/* ==================== 3. THANH THÔNG THẠO & CÁ HOT 2 GIỜ (GỌN 1 HÀNG) ==================== */}
      <footer className="atlas-intel-bar" aria-label="Thông Thạo Thế Giới và Cá Hot 2 Giờ">
        {selectedMastery && (
          <div
            className="atlas-mastery-box"
            title="Hoàn thành 40% / 75% / 100% loài bản địa tại thế giới này để mở khóa nội tại & quà"
          >
            <div className="atlas-intel-head">
              <div className="atlas-intel-title">
                <span>⭐ Thông Thạo</span>
                <b>
                  {selectedMastery.pct}% ({selectedMastery.caught}/{selectedMastery.total})
                </b>
                <span
                  className="atlas-global-dex"
                  title="Tổng Bách Khoa Toàn Cầu (bao gồm 6 thế giới và cá sự kiện theo mùa)"
                >
                  📖 {totalDiscovered}/{ALL_FISH_SPECIES.length}
                </span>
              </div>
              <button
                type="button"
                className={`atlas-bottles-btn ${totalMasteryClaimable > 0 ? 'has-claim' : ''}`}
                onClick={() => {
                  sfx.open();
                  bus.emit('panel', 'bottles');
                }}
                title="Mở Chai Thư Đại Dương, Kho Báu & Nhận Quà Thông Thạo"
              >
                🍾 Chai Thư
                {totalMasteryClaimable > 0 && <em>+{totalMasteryClaimable}</em>}
              </button>
            </div>
            <div className="atlas-mastery-row">
              <div className="atlas-mastery-bar">
                <div style={{ width: `${selectedMastery.pct}%` }} />
              </div>
              <div className="atlas-mastery-tiers">
                {selectedMastery.tiers.map((tier) => (
                  <span
                    key={tier.pct}
                    className={`atlas-mtier ${tier.claimed ? 'claimed' : tier.unlocked ? 'ready' : ''}`}
                    title={`${tier.label} — ${tier.perkText}`}
                  >
                    {tier.claimed ? '✅' : tier.unlocked ? '🎁' : tier.emoji} {tier.pct}%
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        <div className="atlas-hot-box">
          <div className="atlas-intel-head">
            <div className="atlas-intel-title">
              <span>🔥 Cá Hot 2G</span>
              {worldHotOffers.length > 0 && <small className="atlas-hot-scope">tại {tabMeta.shortName}</small>}
            </div>
            <span className="atlas-hot-cd">⏱ {formatCompactDuration(hotFish.msLeft)}</span>
          </div>
          <div className="atlas-hot-chips">
            {(worldHotOffers.length > 0 ? worldHotOffers : hotFish.offers).map((offer) => {
              const zInfo = ZONE_BY_ID[offer.species.zoneId];
              const offerMapId = normalizeMapId(zInfo?.mapId);
              const isLocal = offerMapId === selectedMap;
              const multLabel = offer.mult.toFixed(2).replace(/\.?0+$/, '');
              return (
                <button
                  key={offer.species.id}
                  type="button"
                  className={`atlas-hot-chip ${isLocal ? 'is-local' : ''}`}
                  onClick={() => {
                    if (!isLocal) {
                      selectWorld(offerMapId, offer.species.zoneId);
                    } else if (offer.species.zoneId > 0) {
                      sfx.click();
                      setSelectedZoneId(offer.species.zoneId);
                    }
                  }}
                  onDoubleClick={() => {
                    if (offer.species.zoneId > 0) goZoneById(offer.species.zoneId, offerMapId);
                  }}
                  title={
                    isLocal
                      ? `${offer.species.name} (V${offer.species.zoneId}) — Bán ×${multLabel} 🪙 · Bấm chọn vùng · Đúp để tới`
                      : `${offer.species.name} (${MAPS[offerMapId]?.name ?? ''} · V${offer.species.zoneId}) — Bấm xem bản đồ`
                  }
                >
                  <FishVisual fish={offer.species} width={30} height={18} />
                  <span className="atlas-hot-copy">
                    <b>{stripLeadingEmoji(offer.species.name, offer.species.emoji)}</b>
                    <small>
                      V{offer.species.zoneId} · <em>×{multLabel} 🪙</em>
                    </small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </footer>
    </div>
  );
}

const WORLD_MAP_ATLAS_CSS = `
.atlas-root {
  display: flex;
  flex-direction: column;
  gap: 10px;
  color: #f1f5f9;
}

/* ==================== 1. SINGLE-ROW 6-WORLD SELECTOR ==================== */
.atlas-worldbar {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr)) 1px repeat(2, minmax(0, 1.12fr));
  gap: 6px;
  align-items: stretch;
  padding: 5px;
  border-radius: 15px;
  background: rgba(10, 18, 36, 0.82);
  border: 1px solid rgba(255, 255, 255, 0.12);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.atlas-worldbar-sep {
  width: 1px;
  margin: 6px 0;
  background: linear-gradient(180deg, transparent, rgba(251, 191, 36, 0.48), transparent);
}

.atlas-wtab {
  position: relative;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 6px 8px 8px;
  border-radius: 11px;
  border: 1px solid rgba(255, 255, 255, 0.06);
  background: rgba(24, 34, 54, 0.48);
  color: #cbd5e1;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  overflow: hidden;
  transition: transform 0.14s ease, border-color 0.15s ease, background 0.15s ease, box-shadow 0.15s ease;
}

.atlas-wtab:hover:not(.on) {
  background: rgba(41, 55, 82, 0.65);
  border-color: rgba(255, 255, 255, 0.18);
  color: #ffffff;
}

.atlas-wtab.lake.on {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.28), rgba(20, 184, 166, 0.22));
  border-color: rgba(56, 189, 248, 0.72);
  color: #ffffff;
  box-shadow: 0 6px 18px rgba(14, 165, 233, 0.22);
}
.atlas-wtab.coral.on {
  background: linear-gradient(135deg, rgba(249, 115, 22, 0.28), rgba(236, 72, 153, 0.22));
  border-color: rgba(251, 146, 60, 0.74);
  color: #ffffff;
  box-shadow: 0 6px 18px rgba(249, 115, 22, 0.22);
}
.atlas-wtab.lantern.on {
  background: linear-gradient(135deg, rgba(220, 38, 38, 0.28), rgba(245, 158, 11, 0.24));
  border-color: rgba(251, 191, 36, 0.76);
  color: #ffffff;
  box-shadow: 0 6px 18px rgba(245, 158, 11, 0.22);
}
.atlas-wtab.aurora.on {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.28), rgba(139, 92, 246, 0.28));
  border-color: rgba(52, 211, 153, 0.76);
  color: #ffffff;
  box-shadow: 0 6px 18px rgba(16, 185, 129, 0.22);
}
.atlas-wtab.sunset.on {
  background: linear-gradient(135deg, rgba(251, 146, 60, 0.30), rgba(244, 114, 182, 0.26));
  border-color: rgba(253, 186, 116, 0.82);
  color: #ffffff;
  box-shadow: 0 6px 18px rgba(251, 146, 60, 0.24);
}
.atlas-wtab.starfall.on {
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.34), rgba(6, 182, 212, 0.26));
  border-color: rgba(165, 243, 252, 0.80);
  color: #ffffff;
  box-shadow: 0 6px 18px rgba(99, 102, 241, 0.26);
}

.atlas-wtab-ico {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  font-size: 16px;
  background: rgba(6, 12, 26, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.12);
  flex-shrink: 0;
}

.atlas-wtab-body {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.atlas-wtab-top {
  display: flex;
  align-items: center;
  gap: 3px;
  min-width: 0;
}

.atlas-wtab-top b {
  font-size: 11.8px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.atlas-dot {
  font-style: normal;
  font-size: 9.5px;
  line-height: 1;
  flex-shrink: 0;
}
.atlas-dot.frenzy {
  color: #fde047;
  filter: drop-shadow(0 0 4px rgba(250, 204, 21, 0.7));
}
.atlas-dot.peer {
  font-size: 8.8px;
  font-weight: 800;
  color: #86efac;
  padding: 1px 4px;
  border-radius: 999px;
  background: rgba(16, 185, 129, 0.22);
}

.atlas-wtab-sub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  min-width: 0;
}
.atlas-wtab-sub small {
  font-size: 9.5px;
  color: #94a3b8;
  white-space: nowrap;
}
.atlas-wtab.on .atlas-wtab-sub small {
  color: #e2e8f0;
}
.atlas-wtab-sub em {
  font-style: normal;
  font-size: 9.6px;
  font-weight: 800;
  color: #7dd3fc;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.atlas-timed-chip {
  font-size: 9.4px;
  font-weight: 800;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}
.atlas-timed-chip.open { color: #6ee7b7; }
.atlas-timed-chip.pass { color: #fde68a; }
.atlas-timed-chip.locked { color: #cbd5e1; }

.atlas-wtab-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2.5px;
  background: rgba(2, 6, 23, 0.56);
}
.atlas-wtab-bar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, #38bdf8, #2dd4bf);
}
.atlas-wtab.coral .atlas-wtab-bar i { background: linear-gradient(90deg, #fb923c, #f472b6); }
.atlas-wtab.lantern .atlas-wtab-bar i { background: linear-gradient(90deg, #ef4444, #fbbf24); }
.atlas-wtab.aurora .atlas-wtab-bar i { background: linear-gradient(90deg, #34d399, #a78bfa); }
.atlas-wtab.sunset .atlas-wtab-bar i { background: linear-gradient(90deg, #fbbf24, #fb7185); }
.atlas-wtab.starfall .atlas-wtab-bar i { background: linear-gradient(90deg, #22d3ee, #c084fc); }

/* ==================== 2. MAIN 2-COLUMN ATLAS STAGE ==================== */
.atlas-main {
  display: grid;
  grid-template-columns: minmax(0, 568px) minmax(340px, 1fr);
  gap: 11px;
  align-items: start;
}

/* --- LEFT: ILLUSTRATED MAP FRAME --- */
.atlas-stage-card {
  display: flex;
  flex-direction: column;
  border-radius: 18px;
  background: rgba(11, 20, 38, 0.88);
  border: 1px solid rgba(125, 211, 252, 0.28);
  box-shadow: 0 14px 36px rgba(2, 6, 23, 0.45), inset 0 1px 0 rgba(255, 255, 255, 0.09);
  overflow: hidden;
}
.atlas-stage-card.theme-coral { border-color: rgba(251, 146, 60, 0.42); }
.atlas-stage-card.theme-lantern { border-color: rgba(251, 191, 36, 0.44); }
.atlas-stage-card.theme-aurora { border-color: rgba(52, 211, 153, 0.44); }
.atlas-stage-card.theme-sunset { border-color: rgba(253, 186, 116, 0.50); }
.atlas-stage-card.theme-starfall { border-color: rgba(165, 243, 252, 0.46); }

.atlas-stage-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(15, 23, 42, 0.84);
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  flex-wrap: wrap;
}

.atlas-stage-title {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  flex-wrap: wrap;
}
.atlas-stage-ico {
  font-size: 16px;
  line-height: 1;
}
.atlas-stage-title h4 {
  margin: 0;
  font-size: 14px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
}
.atlas-season-chip,
.atlas-timed-tag {
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(30, 41, 59, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.12);
  white-space: nowrap;
}
.atlas-timed-tag {
  color: #fde68a;
  border-color: rgba(251, 191, 36, 0.34);
  background: rgba(120, 53, 15, 0.32);
}

.atlas-stage-controls {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.atlas-ctrl-pill {
  padding: 4px 9px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(30, 41, 59, 0.56);
  color: #94a3b8;
  font: inherit;
  font-size: 10.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}
.atlas-ctrl-pill.on {
  background: rgba(14, 165, 233, 0.22);
  border-color: rgba(56, 189, 248, 0.56);
  color: #e0f2fe;
}
.atlas-ctrl-pill:hover {
  color: #ffffff;
  border-color: rgba(255, 255, 255, 0.34);
}

.atlas-mode-seg {
  display: inline-flex;
  padding: 2px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.12);
}
.atlas-mode-seg button {
  padding: 3px 8px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: #94a3b8;
  font: inherit;
  font-size: 10.4px;
  font-weight: 800;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}
.atlas-mode-seg button.on {
  background: linear-gradient(135deg, #0284c7, #0d9488);
  color: #ffffff;
  box-shadow: 0 2px 8px rgba(14, 165, 233, 0.35);
}

/* Full-Bleed Map Viewport */
.atlas-canvas {
  position: relative;
  width: 100%;
  background: #081224;
  overflow: hidden;
  user-select: none;
}

.atlas-canvas::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  box-shadow: inset 0 0 26px rgba(2, 6, 23, 0.36);
  z-index: 2;
}

.atlas-canvas .wmap-atlas-svg,
.atlas-canvas .atlas-radar-img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}
.atlas-canvas .atlas-radar-img {
  object-fit: fill;
  image-rendering: auto;
}

/* Physical Shop Pins (compact & tasteful) */
.atlas-shop-pin {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 7px;
  border: 1.5px solid rgba(255, 255, 255, 0.94);
  background: rgba(15, 23, 42, 0.9);
  display: grid;
  place-items: center;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  z-index: 5;
  box-shadow: 0 3px 10px rgba(2, 6, 23, 0.72), 0 0 8px rgba(255, 255, 255, 0.18);
  transition: transform 0.14s ease, box-shadow 0.14s ease;
}
.atlas-shop-pin.fishing {
  border-color: #fde047;
  background: linear-gradient(135deg, rgba(180, 83, 9, 0.92), rgba(120, 53, 15, 0.94));
}
.atlas-shop-pin.fishmarket {
  border-color: #67e8f9;
  background: linear-gradient(135deg, rgba(8, 145, 178, 0.94), rgba(14, 116, 144, 0.96));
}
.atlas-shop-pin.gachashop {
  border-color: #fcd34d;
  background: linear-gradient(135deg, rgba(147, 51, 234, 0.92), rgba(126, 34, 206, 0.96));
}
.atlas-shop-pin.enchantshop {
  border-color: #d8b4fe;
  background: linear-gradient(135deg, rgba(79, 70, 229, 0.94), rgba(67, 56, 202, 0.96));
}
.atlas-shop-pin.rodshop {
  border-color: #fdba74;
  background: linear-gradient(135deg, rgba(194, 65, 12, 0.92), rgba(154, 52, 18, 0.96));
}
.atlas-shop-pin.wardrobe {
  border-color: #f9a8d4;
  background: linear-gradient(135deg, rgba(190, 24, 93, 0.92), rgba(131, 24, 67, 0.94));
}
.atlas-shop-pin:hover,
.atlas-shop-pin.hovered {
  transform: translate(-50%, -50%) scale(1.18);
  z-index: 20;
  box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.28), 0 6px 14px rgba(0, 0, 0, 0.65);
}

/* Zone & Harbor Pins */
.atlas-pin {
  position: absolute;
  transform: translate(-50%, -50%);
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  z-index: 7;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.atlas-pin.is-selected { z-index: 12; }
.atlas-pin.hovered { z-index: 22; }

.atlas-pin-node {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 2px solid #ffffff;
  background: radial-gradient(circle at 32% 28%, color-mix(in srgb, var(--pin-c, #38bdf8) 78%, #ffffff), var(--pin-c, #0284c7));
  color: #ffffff;
  font-size: 12px;
  font-weight: 900;
  display: grid;
  place-items: center;
  text-shadow: 0 1px 2px rgba(2, 6, 23, 0.72);
  box-shadow: 0 4px 12px rgba(2, 6, 23, 0.58), 0 0 12px color-mix(in srgb, var(--pin-c, #38bdf8) 55%, transparent);
  transition: transform 0.14s ease, box-shadow 0.16s ease;
}
.atlas-pin-node.two-digit {
  font-size: 10.6px;
}

.atlas-pin.is-pier .atlas-pin-node {
  width: 26px;
  height: 26px;
  font-size: 12.5px;
  background: linear-gradient(135deg, #f59e0b, #d97706);
  border-color: #fef3c7;
  box-shadow: 0 4px 12px rgba(2, 6, 23, 0.62), 0 0 12px rgba(251, 191, 36, 0.52);
}

.atlas-pin.is-selected .atlas-pin-node {
  transform: scale(1.16);
  border-color: #fef08a;
  box-shadow:
    0 0 0 4px rgba(254, 240, 138, 0.36),
    0 0 20px rgba(250, 204, 21, 0.75),
    0 6px 14px rgba(2, 6, 23, 0.7);
}

.atlas-pin.hovered .atlas-pin-node {
  transform: scale(1.18);
}

.atlas-pin.is-here .atlas-pin-node {
  box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.5), 0 4px 14px rgba(16, 185, 129, 0.55);
}

.atlas-pin.is-frenzy .atlas-pin-node {
  border-color: #fef08a;
  animation: atlasFrenzyPulse 1.5s ease-in-out infinite;
}

.atlas-pin.is-locked .atlas-pin-node {
  filter: saturate(0.6) brightness(0.86);
}

@keyframes atlasFrenzyPulse {
  0%, 100% { box-shadow: 0 0 0 2px rgba(250, 204, 21, 0.4), 0 0 14px rgba(250, 204, 21, 0.75); }
  50% { box-shadow: 0 0 0 7px rgba(250, 204, 21, 0.14), 0 0 24px rgba(253, 224, 71, 0.95); }
}

/* Crisp Readable Zone Name Tag under/over Pin */
.atlas-pin-label {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  padding: 1.5px 6px;
  border-radius: 999px;
  background: rgba(6, 12, 26, 0.80);
  border: 1px solid rgba(255, 255, 255, 0.18);
  color: #f8fafc;
  font-size: 9.6px;
  font-weight: 800;
  line-height: 1.2;
  white-space: nowrap;
  pointer-events: none;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.55);
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}
.atlas-pin-label.below { top: calc(100% + 3px); }
.atlas-pin-label.above { bottom: calc(100% + 3px); }
.atlas-pin-label.on {
  background: rgba(180, 83, 9, 0.94);
  border-color: #fde047;
  color: #fffbeb;
}

/* Floating Hover Tooltip */
.atlas-pin-tip {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 5px 9px;
  border-radius: 9px;
  background: rgba(7, 13, 28, 0.95);
  border: 1px solid rgba(250, 204, 21, 0.45);
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.65);
  white-space: nowrap;
  pointer-events: none;
  z-index: 30;
}
.atlas-pin-tip.above { bottom: calc(100% + 10px); }
.atlas-pin-tip.below { top: calc(100% + 22px); }
.atlas-pin-tip.align-left { left: 0; transform: translateX(-10%); }
.atlas-pin-tip.align-right { left: auto; right: 0; transform: translateX(10%); }

.atlas-pin-tip b {
  font-size: 11px;
  font-weight: 800;
  color: #ffffff;
}
.atlas-pin-tip em {
  font-style: normal;
  font-size: 9.8px;
  font-weight: 700;
  color: #7dd3fc;
}
.atlas-pin-tip em.frenzy-tip { color: #fde047; }
.atlas-pin-tip em.locked-tip { color: #fda4af; }
.atlas-pin-tip em.apex-tip { color: #fda4af; }

/* Live Treasure / Apex Pins */
.atlas-live-pin {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 26px;
  height: 26px;
  padding: 0;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 13px;
  cursor: pointer;
  z-index: 10;
  transition: transform 0.14s ease;
}
.atlas-live-pin.treasure {
  background: radial-gradient(circle, #fef08a, #d97706);
  border: 2px solid #fffbeb;
  box-shadow: 0 0 14px rgba(250, 204, 21, 0.85);
}
.atlas-live-pin.apex {
  background: radial-gradient(circle, #fda4af, #e11d48);
  border: 2px solid #fff1f2;
  box-shadow: 0 0 14px rgba(244, 63, 94, 0.85);
}
.atlas-live-pin:hover,
.atlas-live-pin.hovered {
  transform: translate(-50%, -50%) scale(1.18);
  z-index: 24;
}

/* Online Peer Dot */
.atlas-peer-pin {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 22px;
  height: 22px;
  padding: 0;
  border: none;
  background: transparent;
  display: grid;
  place-items: center;
  cursor: pointer;
  z-index: 9;
}
.atlas-peer-pin.hovered { z-index: 23; }
.atlas-peer-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #34d399;
  border: 2px solid #022c22;
  box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.34), 0 0 10px rgba(16, 185, 129, 0.9);
  transition: transform 0.14s ease;
}
.atlas-peer-pin:hover .atlas-peer-dot { transform: scale(1.25); }

/* Player Live Beacon */
.atlas-player-dot {
  position: absolute;
  transform: translate(-50%, -50%);
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #38bdf8;
  border: 2.5px solid #ffffff;
  box-shadow: 0 0 0 4px rgba(56, 189, 248, 0.36), 0 0 16px rgba(56, 189, 248, 0.95);
  z-index: 15;
  pointer-events: none;
  animation: atlasPlayerPing 2s ease-in-out infinite;
}
@keyframes atlasPlayerPing {
  0%, 100% { box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.45), 0 0 14px rgba(56, 189, 248, 0.9); }
  50% { box-shadow: 0 0 0 9px rgba(56, 189, 248, 0.08), 0 0 22px rgba(56, 189, 248, 1); }
}

/* Map Footer Bar (Legend + Harbor/Sail CTA) */
.atlas-stage-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 7px 12px;
  background: rgba(15, 23, 42, 0.88);
  border-top: 1px solid rgba(255, 255, 255, 0.08);
  flex-wrap: wrap;
}

.atlas-legend {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 10.6px;
  font-weight: 700;
  color: #cbd5e1;
}
.atlas-legend span {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}
.leg-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  border: 1.5px solid #ffffff;
}
.leg-dot.me { background: #38bdf8; }
.leg-dot.peer { background: #34d399; border-color: #064e3b; }
.atlas-legend .leg-frenzy { color: #fde047; }
.atlas-legend .leg-gold { color: #fef08a; }
.atlas-legend .leg-apex { color: #fda4af; }

.atlas-harbor-btn {
  padding: 5px 12px;
  border-radius: 10px;
  border: 1px solid rgba(251, 191, 36, 0.56);
  background: linear-gradient(135deg, rgba(245, 158, 11, 0.24), rgba(217, 119, 6, 0.22));
  color: #fef08a;
  font: inherit;
  font-size: 11.2px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: transform 0.12s ease, filter 0.14s ease;
}
.atlas-harbor-btn:hover {
  filter: brightness(1.12);
  transform: translateY(-1px);
}
.atlas-harbor-btn.sail {
  background: linear-gradient(135deg, #0284c7, #0d9488);
  border-color: rgba(125, 211, 252, 0.65);
  color: #ffffff;
}
.atlas-harbor-btn.sail.coral { background: linear-gradient(135deg, #ea580c, #db2777); border-color: #fed7aa; }
.atlas-harbor-btn.sail.lantern { background: linear-gradient(135deg, #dc2626, #d97706); border-color: #fef08a; }
.atlas-harbor-btn.sail.aurora { background: linear-gradient(135deg, #059669, #7c3aed); border-color: #a7f3d0; }
.atlas-harbor-btn.sail.sunset { background: linear-gradient(135deg, #f97316, #ec4899); border-color: #fde68a; }
.atlas-harbor-btn.sail.starfall { background: linear-gradient(135deg, #4f46e5, #0891b2); border-color: #a5f3fc; }

.atlas-locked-note {
  font-size: 10.8px;
  font-weight: 800;
  color: #cbd5e1;
}

/* ==================== RIGHT COLUMN: ZONE INSPECTOR ==================== */
.atlas-inspector {
  display: flex;
  flex-direction: column;
  gap: 9px;
  min-width: 0;
}

/* A. Timed Portal Card */
.atlas-portal-card {
  padding: 9px 11px;
  border-radius: 14px;
  background: linear-gradient(135deg, rgba(67, 20, 44, 0.65), rgba(15, 23, 42, 0.85));
  border: 1px solid rgba(251, 146, 60, 0.45);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.atlas-portal-card.is-starfall {
  background: linear-gradient(135deg, rgba(30, 27, 75, 0.72), rgba(12, 18, 46, 0.88));
  border-color: rgba(129, 140, 248, 0.52);
}
.atlas-portal-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.atlas-portal-state {
  font-size: 10.6px;
  font-weight: 900;
  padding: 2px 8px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}
.atlas-portal-state.open {
  background: rgba(16, 185, 129, 0.22);
  border: 1px solid rgba(52, 211, 153, 0.6);
  color: #6ee7b7;
}
.atlas-portal-state.pass {
  background: rgba(245, 158, 11, 0.24);
  border: 1px solid rgba(251, 191, 36, 0.65);
  color: #fde68a;
}
.atlas-portal-state.locked {
  background: rgba(15, 23, 42, 0.75);
  border: 1px solid rgba(148, 163, 184, 0.42);
  color: #e2e8f0;
}
.atlas-portal-buffs {
  display: flex;
  gap: 4px;
  flex-wrap: wrap;
}
.atlas-portal-buffs span {
  font-size: 9.8px;
  font-weight: 800;
  padding: 1.5px 6px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  color: #fef3c7;
}
.atlas-portal-sched {
  font-size: 10.4px;
  color: #cbd5e1;
}
.atlas-pass-row {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.atlas-pass-btn {
  flex: 1;
  min-width: 74px;
  padding: 5px 8px;
  border-radius: 9px;
  font: inherit;
  font-size: 10.8px;
  font-weight: 800;
  cursor: pointer;
  border: 1px solid transparent;
  transition: filter 0.14s ease, transform 0.12s ease;
}
.atlas-pass-btn:hover:not(:disabled) { filter: brightness(1.1); transform: translateY(-1px); }
.atlas-pass-btn:disabled { opacity: 0.44; cursor: not-allowed; }
.atlas-pass-btn.free {
  background: linear-gradient(135deg, #10b981, #06b6d4);
  color: #022c22;
}
.atlas-pass-btn.gold {
  background: rgba(245, 158, 11, 0.24);
  border-color: rgba(251, 191, 36, 0.56);
  color: #fef08a;
}
.atlas-pass-btn.shell {
  background: rgba(56, 189, 248, 0.22);
  border-color: rgba(125, 211, 252, 0.54);
  color: #bae6fd;
}

/* B. Live Frenzy Single-Line Strip */
.atlas-frenzy-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 6px 5px 9px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.18), rgba(249, 115, 22, 0.14));
  border: 1px solid rgba(251, 191, 36, 0.5);
}
.atlas-frenzy-info {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  border: none;
  background: transparent;
  color: #fef3c7;
  text-align: left;
  cursor: pointer;
}
.atlas-frenzy-ico { font-size: 14px; flex-shrink: 0; }
.atlas-frenzy-txt {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.atlas-frenzy-txt b {
  font-size: 11px;
  font-weight: 800;
  color: #fde047;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.atlas-frenzy-txt small {
  font-size: 9.6px;
  color: #fed7aa;
}
.atlas-frenzy-cd {
  font-style: normal;
  font-size: 10.2px;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.55);
  color: #fde68a;
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
}
.atlas-frenzy-go {
  padding: 5px 10px;
  border-radius: 8px;
  border: none;
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #1c1004;
  font: inherit;
  font-size: 10.8px;
  font-weight: 900;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
}
.atlas-frenzy-go:hover { filter: brightness(1.08); }

/* C. Selected Zone Spotlight Card */
.atlas-spotlight {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px 13px;
  border-radius: 16px;
  background:
    radial-gradient(ellipse 90% 55% at 100% 0%, color-mix(in srgb, var(--zc, #38bdf8) 16%, transparent), transparent 68%),
    rgba(15, 23, 42, 0.84);
  border: 1px solid color-mix(in srgb, var(--zc, #38bdf8) 42%, rgba(255, 255, 255, 0.14));
  box-shadow: 0 10px 26px rgba(2, 6, 23, 0.36);
}
.atlas-spotlight.is-frenzy {
  border-color: rgba(251, 191, 36, 0.72);
}

.atlas-spot-head {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}
.atlas-spot-badge {
  padding: 3px 8px;
  border-radius: 8px;
  background: color-mix(in srgb, var(--zc, #38bdf8) 24%, rgba(15, 23, 42, 0.8));
  border: 1px solid color-mix(in srgb, var(--zc, #38bdf8) 65%, #ffffff);
  color: #ffffff;
  font-size: 11px;
  font-weight: 900;
  flex-shrink: 0;
}
.atlas-spot-title {
  flex: 1;
  min-width: 0;
}
.atlas-spot-title h5 {
  margin: 0;
  font-size: 14px;
  font-weight: 800;
  color: #ffffff;
  line-height: 1.2;
}
.atlas-spot-title p {
  margin: 2px 0 0;
  font-size: 10.8px;
  color: #94a3b8;
  line-height: 1.3;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.atlas-rod-pill {
  font-size: 10px;
  font-weight: 800;
  padding: 2.5px 7px;
  border-radius: 999px;
  white-space: nowrap;
  flex-shrink: 0;
}
.atlas-rod-pill.ready {
  background: rgba(16, 185, 129, 0.18);
  border: 1px solid rgba(52, 211, 153, 0.44);
  color: #6ee7b7;
}
.atlas-rod-pill.warn {
  background: rgba(245, 158, 11, 0.18);
  border: 1px solid rgba(251, 191, 36, 0.5);
  color: #fde68a;
}

.atlas-spot-prog {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 10.8px;
  font-weight: 800;
  color: #cbd5e1;
  font-variant-numeric: tabular-nums;
}
.atlas-spot-prog-bar {
  flex: 1;
  height: 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.68);
  overflow: hidden;
}
.atlas-spot-prog-bar > div {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--zc, #38bdf8), color-mix(in srgb, var(--zc, #38bdf8) 55%, #ffffff));
}

.atlas-spot-cards {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.atlas-boss-box {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 9px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.78), rgba(30, 27, 75, 0.54));
  border: 1px solid rgba(251, 191, 36, 0.26);
}
.atlas-boss-box.caught {
  border-color: rgba(52, 211, 153, 0.42);
  background: linear-gradient(135deg, rgba(6, 78, 59, 0.34), rgba(15, 23, 42, 0.72));
}
.atlas-boss-art {
  width: 60px;
  height: 36px;
  border-radius: 9px;
  background: radial-gradient(circle, color-mix(in srgb, var(--zc, #38bdf8) 28%, transparent), rgba(2, 6, 23, 0.62));
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.atlas-boss-info {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.atlas-boss-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.atlas-boss-meta span {
  font-size: 9.8px;
  font-weight: 700;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}
.atlas-boss-meta em {
  font-style: normal;
  font-size: 10.2px;
  font-weight: 800;
  color: #fde68a;
  font-variant-numeric: tabular-nums;
}
.atlas-boss-meta em.done { color: #6ee7b7; }
.atlas-boss-info b {
  font-size: 12.2px;
  font-weight: 800;
  color: #fbbf24;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.atlas-spot-hot {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  padding: 5px 8px;
  border-radius: 10px;
  background: rgba(194, 65, 12, 0.22);
  border: 1px solid rgba(251, 146, 60, 0.45);
  font-size: 10px;
  font-weight: 800;
  color: #fed7aa;
}
.atlas-spot-hot-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.58);
  color: #fffbeb;
}
.atlas-spot-hot-pill em {
  font-style: normal;
  color: #fde047;
  font-weight: 900;
}

.atlas-warp-cta {
  width: 100%;
  padding: 9px 12px;
  border-radius: 11px;
  border: 1px solid rgba(254, 240, 138, 0.55);
  background: linear-gradient(135deg, #facc15, #f59e0b);
  color: #1c1004;
  font: inherit;
  font-size: 12.2px;
  font-weight: 900;
  cursor: pointer;
  box-shadow: 0 6px 18px rgba(245, 158, 11, 0.30);
  transition: transform 0.12s ease, filter 0.14s ease;
}
.atlas-warp-cta:hover {
  filter: brightness(1.07);
  transform: translateY(-1px);
}
.atlas-warp-cta.is-here {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.24), rgba(14, 165, 233, 0.24));
  border-color: rgba(52, 211, 153, 0.56);
  color: #d1fae5;
  box-shadow: none;
}
.atlas-warp-cta.is-locked {
  background: rgba(30, 41, 59, 0.72);
  border-color: rgba(148, 163, 184, 0.36);
  color: #cbd5e1;
  box-shadow: none;
}

/* D. Compact 2-Column Zone Picker Grid */
.atlas-zones-wrap {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.atlas-zones-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 0 2px;
}
.atlas-zones-head span {
  font-size: 11.4px;
  font-weight: 800;
  color: #e2e8f0;
}
.atlas-zones-head small {
  font-size: 10px;
  color: #64748b;
}

.atlas-zone-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

.atlas-zrow {
  position: relative;
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 7px 6px 9px 8px;
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.09);
  cursor: pointer;
  min-width: 0;
  overflow: hidden;
  transition: border-color 0.14s ease, background 0.14s ease, transform 0.12s ease;
}
.atlas-zrow:hover,
.atlas-zrow.hovered {
  border-color: color-mix(in srgb, var(--zc, #38bdf8) 65%, rgba(255, 255, 255, 0.25));
  background: rgba(30, 41, 59, 0.78);
}
.atlas-zrow.on {
  background: linear-gradient(135deg, color-mix(in srgb, var(--zc, #38bdf8) 22%, rgba(15, 23, 42, 0.9)), rgba(15, 23, 42, 0.88));
  border-color: color-mix(in srgb, var(--zc, #38bdf8) 80%, #ffffff);
  box-shadow: 0 4px 14px color-mix(in srgb, var(--zc, #38bdf8) 24%, transparent);
}
.atlas-zrow.frenzy {
  border-color: rgba(251, 191, 36, 0.65);
}

.atlas-zrow-num {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: color-mix(in srgb, var(--zc, #38bdf8) 24%, rgba(2, 6, 23, 0.7));
  border: 1px solid color-mix(in srgb, var(--zc, #38bdf8) 55%, transparent);
  color: #ffffff;
  font-size: 10.2px;
  font-weight: 900;
  display: grid;
  place-items: center;
  flex-shrink: 0;
}

.atlas-zrow-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.atlas-zrow-name {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.atlas-zrow-name em {
  font-style: normal;
  font-size: 12px;
  line-height: 1;
  flex-shrink: 0;
}
.atlas-zrow-name b {
  font-size: 11.4px;
  font-weight: 800;
  color: #f8fafc;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.atlas-zrow-meta {
  display: flex;
  align-items: center;
  gap: 4px;
}
.atlas-zrow-meta small {
  font-size: 9.8px;
  font-weight: 700;
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
}
.atlas-zrow-meta i {
  font-style: normal;
  font-size: 9.5px;
  line-height: 1;
}
.atlas-zrow-meta i.m-frenzy { color: #fde047; }

.atlas-zrow-go {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  background: rgba(2, 6, 23, 0.56);
  color: #e2e8f0;
  font: inherit;
  font-size: 12px;
  font-weight: 900;
  display: grid;
  place-items: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: background 0.14s ease, color 0.14s ease, border-color 0.14s ease;
}
.atlas-zrow-go:hover {
  background: #f59e0b;
  border-color: #fef08a;
  color: #1c1004;
}

.atlas-zrow-bar {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 2.5px;
  background: rgba(2, 6, 23, 0.62);
}
.atlas-zrow-bar i {
  display: block;
  height: 100%;
  background: linear-gradient(90deg, var(--zc, #38bdf8), color-mix(in srgb, var(--zc, #38bdf8) 55%, #ffffff));
}

/* ==================== 3. SLIM BOTTOM INTEL FOOTER ==================== */
.atlas-intel-bar {
  display: grid;
  grid-template-columns: minmax(0, 0.86fr) minmax(0, 1.35fr);
  gap: 10px;
}

.atlas-mastery-box,
.atlas-hot-box {
  padding: 8px 11px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.76);
  border: 1px solid rgba(255, 255, 255, 0.10);
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.atlas-intel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.atlas-intel-title {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  font-size: 11.4px;
  font-weight: 800;
  color: #f8fafc;
}
.atlas-intel-title b {
  color: #fde68a;
  font-variant-numeric: tabular-nums;
}
.atlas-hot-scope {
  font-size: 10.2px;
  font-weight: 700;
  color: #fb923c;
}
.atlas-global-dex {
  font-size: 10.2px;
  font-weight: 700;
  padding: 1.5px 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(148, 163, 184, 0.24);
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
}

.atlas-bottles-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3.5px 9px;
  border-radius: 999px;
  border: 1px solid rgba(56, 189, 248, 0.42);
  background: rgba(14, 165, 233, 0.16);
  color: #bae6fd;
  font: inherit;
  font-size: 10.6px;
  font-weight: 800;
  cursor: pointer;
}
.atlas-bottles-btn:hover {
  background: rgba(14, 165, 233, 0.28);
  color: #ffffff;
}
.atlas-bottles-btn.has-claim {
  border-color: rgba(251, 191, 36, 0.72);
  background: rgba(245, 158, 11, 0.24);
  color: #fef08a;
}
.atlas-bottles-btn em {
  font-style: normal;
  padding: 0 5px;
  border-radius: 999px;
  background: #f59e0b;
  color: #1c1004;
  font-size: 9.6px;
  font-weight: 900;
}

.atlas-mastery-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.atlas-mastery-bar {
  flex: 1;
  height: 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.68);
  overflow: hidden;
}
.atlas-mastery-bar > div {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #38bdf8, #fbbf24);
}
.atlas-mastery-tiers {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}
.atlas-mtier {
  font-size: 9.8px;
  font-weight: 800;
  padding: 2px 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.1);
  color: #94a3b8;
}
.atlas-mtier.ready {
  background: rgba(251, 191, 36, 0.22);
  border-color: rgba(253, 224, 71, 0.6);
  color: #fef08a;
}
.atlas-mtier.claimed {
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(52, 211, 153, 0.5);
  color: #6ee7b7;
}

.atlas-hot-cd {
  font-size: 10.2px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.58);
  color: #fed7aa;
  font-variant-numeric: tabular-nums;
}

.atlas-hot-chips {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(126px, 1fr));
  gap: 6px;
}
.atlas-hot-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3.5px 7px;
  border-radius: 9px;
  background: rgba(2, 6, 23, 0.60);
  border: 1px solid rgba(251, 146, 60, 0.28);
  color: #f8fafc;
  cursor: pointer;
  text-align: left;
  min-width: 0;
  transition: border-color 0.14s ease, transform 0.12s ease;
}
.atlas-hot-chip:hover {
  border-color: rgba(253, 224, 71, 0.78);
  transform: translateY(-1px);
}
.atlas-hot-chip.is-local {
  border-color: rgba(251, 191, 36, 0.56);
  background: linear-gradient(135deg, rgba(180, 83, 9, 0.26), rgba(15, 23, 42, 0.78));
}
.atlas-hot-copy {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
  min-width: 0;
  flex: 1;
}
.atlas-hot-copy b {
  font-size: 10.3px;
  font-weight: 800;
  color: #fffbeb;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.atlas-hot-copy small {
  font-size: 9.4px;
  color: #cbd5e1;
}
.atlas-hot-copy em {
  font-style: normal;
  font-weight: 900;
  color: #fde047;
}

/* ==================== RESPONSIVE BREAKPOINTS ==================== */
@media (max-width: 1020px) {
  .atlas-worldbar {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .atlas-worldbar-sep {
    display: none;
  }
  .atlas-main {
    grid-template-columns: minmax(0, 1.15fr) minmax(290px, 1fr);
  }
}

@media (max-width: 820px) {
  .atlas-main {
    grid-template-columns: 1fr;
  }
  .atlas-intel-bar {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 540px) {
  .atlas-worldbar {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 5px;
    padding: 4px;
  }
  .atlas-wtab {
    padding: 6px 7px 7px;
    gap: 6px;
  }
  .atlas-wtab-ico {
    width: 24px;
    height: 24px;
    font-size: 14px;
  }
  .atlas-wtab-top b {
    font-size: 11px;
  }
  .atlas-stage-head {
    padding: 7px 9px;
  }
  .atlas-stage-title h4 {
    font-size: 12.8px;
  }
  .atlas-pin-node {
    width: 24px;
    height: 24px;
    font-size: 10.8px;
  }
  .atlas-pin-label {
    font-size: 8.4px;
    padding: 1px 4.5px;
  }
  .atlas-shop-pin {
    width: 20px;
    height: 20px;
    font-size: 10.5px;
  }
  .atlas-zone-grid {
    grid-template-columns: 1fr;
  }
  .atlas-mastery-row {
    flex-direction: column;
    align-items: stretch;
  }
  .atlas-mastery-tiers {
    justify-content: space-between;
  }
}

.atlas-weather-bar {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--wc, #38bdf8) 45%, rgba(255, 255, 255, 0.14));
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.85), color-mix(in srgb, var(--wc, #38bdf8) 16%, rgba(15, 23, 42, 0.9)));
}
.atlas-weather-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11.5px;
}
.atlas-weather-now {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: #f8fafc;
}
.atlas-weather-now b {
  color: var(--wc, #7dd3fc);
}
.atlas-weather-now em {
  font-style: normal;
  font-size: 10.5px;
  color: #cbd5e1;
  background: rgba(15, 23, 42, 0.6);
  padding: 1px 6px;
  border-radius: 999px;
}
.atlas-weather-next {
  font-size: 10.5px;
  color: #cbd5e1;
  white-space: nowrap;
}
.atlas-weather-sub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 10.5px;
  color: #e2e8f0;
}
.atlas-weather-sub em {
  font-style: normal;
  font-size: 9.8px;
  color: #94a3b8;
  white-space: nowrap;
}
.atlas-spot-weather-fish {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 8px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.56);
  border: 1px solid rgba(148, 163, 184, 0.22);
  font-size: 10.5px;
  color: #cbd5e1;
}
.atlas-swf-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}
.atlas-swf-pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border-radius: 999px;
  font-size: 10px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(30, 41, 59, 0.72);
  color: #e2e8f0;
}
.atlas-swf-pill.ready {
  border-color: rgba(52, 211, 153, 0.55);
  background: rgba(16, 185, 129, 0.16);
  color: #a7f3d0;
}
.atlas-swf-pill.wait {
  border-color: rgba(251, 191, 36, 0.35);
  color: #fde68a;
}
.atlas-swf-pill em {
  font-style: normal;
  opacity: 0.85;
  font-size: 9.5px;
}

@media (prefers-reduced-motion: reduce) {
  .atlas-pin.is-frenzy .atlas-pin-node,
  .atlas-player-dot {
    animation: none !important;
  }
}
`;
