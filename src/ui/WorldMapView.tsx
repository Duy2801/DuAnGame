import { useMemo, useState, type CSSProperties } from 'react';
import { FishVisual } from '../art/fishArt';
import {
  EVENT_ZONE_TELEPORT,
  TIMED_MAPS_CONFIG,
  formatEventCountdown,
  formatLongCountdown,
  getActiveLakeEvent,
  getTimedMapStatus,
  isTimedMap,
} from '../game/config/events';
import {
  ALL_FISH_SPECIES,
  FISH_BY_ID,
  ZONE_BY_ID,
  detectFishingZone,
  zonesForMap,
  type FishingZoneDef,
} from '../game/config/fishingZones';
import {
  LEVIATHAN_BOSSES,
  OCEAN_BOTTLE_BY_ID,
  getApexVortexStatus,
  getDailyHotFish,
} from '../game/config/fishingFeatures';
import { getCurrentSeason } from '../game/config/seasons';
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
  rangeLabel: string;
  isNew?: boolean;
  isTimed?: boolean;
}

const PERMANENT_WORLD_TABS: WorldTabMeta[] = [
  { id: 'lake', cls: 'lake', icon: '🏞️', shortName: 'Vịnh Thanh Bình', rangeLabel: 'V1–V6' },
  { id: 'coral_island', cls: 'coral', icon: '🏝️', shortName: 'Quần Đảo San Hô', rangeLabel: 'V7–V10' },
  { id: 'lantern_town', cls: 'lantern', icon: '🏮', shortName: 'Cổ Trấn Hoa Đăng', rangeLabel: 'V11–V14' },
  { id: 'aurora_fjord', cls: 'aurora', icon: '🌌', shortName: 'Vịnh Cực Quang', rangeLabel: 'V15–V18' },
];

const TIMED_WORLD_TABS: WorldTabMeta[] = [
  {
    id: 'sunset_mirage',
    cls: 'sunset',
    icon: '🌅',
    shortName: 'Đảo Ảo Ảnh Hoàng Hôn',
    rangeLabel: 'V19–V20',
    isNew: true,
    isTimed: true,
  },
  {
    id: 'starfall_abyss',
    cls: 'starfall',
    icon: '🌠',
    shortName: 'Đầm Tinh Vân Sao Băng',
    rangeLabel: 'V21–V22',
    isNew: true,
    isTimed: true,
  },
];

const ALL_WORLD_TABS: WorldTabMeta[] = [...PERMANENT_WORLD_TABS, ...TIMED_WORLD_TABS];

/** Hải Đồ 6 Thế Giới (22 Vùng Câu) · 4 Thế Giới Vĩnh Viễn (V1–V18) & 2 Thế Giới Khung Giờ (V19–V22) */
export function WorldMapView({ onClose }: { onClose: () => void }) {
  const g = useGame((s) => s.game);
  const now = useGame((s) => s.now);
  const apply = useGame((s) => s.apply);
  const toast = useGame((s) => s.toast);
  const livePeers = useOnline((s) => s.peers);
  const worldPlayers = useOnline((s) => s.worldPlayers);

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

  const activeMap: TownMapId = normalizeMapId(worldInfo.map);
  const [selectedMap, setSelectedMap] = useState<TownMapId>(() => activeMap);
  const [hoverPinId, setHoverPinId] = useState<string | null>(null);

  const mapInfo = MAPS[selectedMap];
  const isViewingCurrentMap = selectedMap === activeMap;

  const W = Math.max(1, isViewingCurrentMap && worldInfo.mapW > 1 ? worldInfo.mapW : mapInfo.w || 72);
  const H = Math.max(1, isViewingCurrentMap && worldInfo.mapH > 1 ? worldInfo.mapH : mapInfo.h || 52);
  const pctNum = (v: number, max: number) => Math.min(96, Math.max(4, (v / max) * 100));
  const pct = (v: number, max: number) => `${pctNum(v, max)}%`;

  const playerX = worldInfo.px > 0 ? worldInfo.px : MAPS[activeMap].spawn[0];
  const playerY = worldInfo.py > 0 ? worldInfo.py : MAPS[activeMap].spawn[1];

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

  const currentZone = detectFishingZone(activeMap, playerX, playerY);

  const mapZones = useMemo(() => zonesForMap(selectedMap), [selectedMap]);

  // Ghim dịch chuyển của bản đồ đang chọn từ WAYPOINTS
  const mapWaypoints = useMemo(
    () => WAYPOINTS.filter((w) => w.map === selectedMap),
    [selectedMap],
  );

  const harborWaypoint = useMemo(
    () => mapWaypoints.find((w) => isHarborWaypoint(w)) ?? mapWaypoints[0],
    [mapWaypoints],
  );

  // Cá HOT 2 Giờ của thế giới đang xem (ưu tiên hiển thị trước)
  const worldHotOffers = useMemo(() => {
    const zIds = new Set(mapZones.map((z) => z.id));
    return hotFish.offers.filter((o) => zIds.has(o.species.zoneId));
  }, [hotFish, mapZones]);

  // Ghim 🗺️ Bản Đồ Kho Báu đang theo dấu nếu trùng thế giới đang chọn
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
      x: Math.min(W - 4, Math.max(4, bx + 3.2)),
      y: Math.min(H - 4, Math.max(4, by - 3.0)),
      zoneId: activeTreasure.zoneId,
      zoneName: activeTreasure.zoneName,
      title: bottle?.title ?? 'Kho Báu Đại Dương',
      hint: activeTreasure.hint,
    };
  }, [activeTreasure, selectedMap, mapWaypoints, W, H]);

  // Ghim 🐋 Xoáy Thủy Quái Đại Dương đang hoạt động trên thế giới đang xem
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
      x: Math.min(W - 4, Math.max(4, bx - 3.2)),
      y: Math.min(H - 4, Math.max(4, by - 3.0)),
      zoneId: picked.zoneId,
      title: apexVortex.title,
    };
  }, [apexVortex.active, apexVortex.cycleKey, apexVortex.title, selectedMap, isViewingCurrentMap, mapWaypoints, W, H]);

  // Tập loài cá đã từng câu được (từ sổ kỷ lục + kho cá hiện có)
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

  const mapSpecies = useMemo(() => {
    const zoneIds = new Set(mapZones.map((z) => z.id));
    return ALL_FISH_SPECIES.filter((f) => zoneIds.has(f.zoneId));
  }, [mapZones]);

  const mapDiscovered = useMemo(
    () => mapSpecies.filter((f) => discoveredSet.has(f.id)).length,
    [mapSpecies, discoveredSet],
  );
  const mapProgressPct = mapSpecies.length > 0 ? Math.round((mapDiscovered / mapSpecies.length) * 100) : 0;

  // Đánh giá cấp cần câu hiện tại so với recommendedRodLevel từng vùng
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
          `🔒 ${MAPS[targetMap].name} đang đóng (mở lúc ${st.nextOpenLabel} · còn ${formatLongCountdown(st.nextOpenMs)}). Hãy dùng Vé Mở Cổng 15 phút ngay bên trái!`,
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

  const goZone = (z: FishingZoneDef) => {
    goZoneById(z.id, selectedMap);
  };

  const goToActiveFrenzy = () => {
    const targetMap = activeEvent.mapId;
    const wps = WAYPOINTS.filter((w) => w.map === targetMap);
    const wp =
      wps.find((w) => w.id === `wp_zone${activeEvent.zoneId}`) ??
      wps.find((w) => w.zoneId === activeEvent.zoneId && !isHarborWaypoint(w));
    if (wp) {
      goWaypoint(wp);
      return;
    }
    const fallback = EVENT_ZONE_TELEPORT(activeEvent.zoneId);
    teleportTo(targetMap, fallback.x, fallback.y);
  };

  const lakeZoneCount = worldStats.lake.zones;
  const coralZoneCount = worldStats.coral_island.zones;
  const lanternZoneCount = worldStats.lantern_town.zones;
  const auroraZoneCount = worldStats.aurora_fjord.zones;
  const sunsetZoneCount = worldStats.sunset_mirage.zones;
  const starfallZoneCount = worldStats.starfall_abyss.zones;
  const mapHasFrenzy = activeEvent.active && activeEvent.mapId === selectedMap;
  const showLiveMinimap = isViewingCurrentMap && Boolean(worldInfo.minimap);

  const infoCardTheme =
    selectedMap === 'coral_island'
      ? 'is-coral'
      : selectedMap === 'lantern_town'
        ? 'is-lantern'
        : selectedMap === 'aurora_fjord'
          ? 'is-aurora'
          : selectedMap === 'sunset_mirage'
            ? 'is-sunset'
            : selectedMap === 'starfall_abyss'
              ? 'is-starfall'
              : '';
  const tagPillTheme =
    selectedMap === 'coral_island'
      ? 'coral'
      : selectedMap === 'lantern_town'
        ? 'lantern'
        : selectedMap === 'aurora_fjord'
          ? 'aurora'
          : selectedMap === 'sunset_mirage'
            ? 'sunset'
            : selectedMap === 'starfall_abyss'
              ? 'starfall'
              : '';
  const canvasTheme =
    selectedMap === 'coral_island'
      ? 'theme-coral'
      : selectedMap === 'lantern_town'
        ? 'theme-lantern'
        : selectedMap === 'aurora_fjord'
          ? 'theme-aurora'
          : selectedMap === 'sunset_mirage'
            ? 'theme-sunset'
            : selectedMap === 'starfall_abyss'
              ? 'theme-starfall'
              : 'theme-lake';
  const harborButtonLabel =
    selectedMap === 'starfall_abyss'
      ? '⚓ Bến Đài Thiên Văn'
      : selectedMap === 'sunset_mirage'
        ? '⚓ Bến Gương Vàng'
        : selectedMap === 'aurora_fjord'
          ? '⚓ Bến Cực Quang'
          : selectedMap === 'lantern_town'
            ? '⚓ Bến Hoa Đăng'
            : selectedMap === 'coral_island'
              ? '⚓ Bến San Hô'
              : '⚓ Bến Làng Thanh Bình';

  return (
    <div className="wmap">
      <style>{WORLD_MAP_ATLAS_CSS}</style>

      {/* ---------------- 0A. THANH 4 THẾ GIỚI VĨNH VIỄN (V1–V18) ---------------- */}
      <nav className="wmap-switcher" role="tablist" aria-label="Chọn thế giới câu cá thường trực">
        {PERMANENT_WORLD_TABS.map((tab) => {
          const st = worldStats[tab.id];
          const isSelected = selectedMap === tab.id;
          const isActiveWorld = activeMap === tab.id;
          const hasFrenzyHere = activeEvent.active && activeEvent.mapId === tab.id;
          const pctTab = st.total > 0 ? Math.round((st.caught / st.total) * 100) : 0;

          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              className={`wmap-dest-btn ${tab.cls} ${isSelected ? 'on' : ''}`}
              onClick={() => {
                sfx.click();
                setHoverPinId(null);
                setSelectedMap(tab.id);
              }}
              title={`${tab.shortName} (${tab.rangeLabel}) · ${st.caught}/${st.total} loài`}
            >
              <span className="wmap-dest-ico" aria-hidden="true">
                {tab.icon}
              </span>
              <div className="wmap-dest-copy">
                <div className="wmap-dest-head">
                  <b>{tab.shortName}</b>
                  {isActiveWorld && <span className="wmap-dest-pill here" title="Đang ở thế giới này">📍</span>}
                  {otherOnlineByMap[tab.id] > 0 && (
                    <span
                      className="wmap-dest-pill peer-online"
                      title={`${otherOnlineByMap[tab.id]} cần thủ khác đang câu tại đây`}
                    >
                      🟢 {otherOnlineByMap[tab.id]}
                    </span>
                  )}
                  {hasFrenzyHere && (
                    <span className="wmap-dest-pill frenzy">⚡ V{activeEvent.zoneId}</span>
                  )}
                </div>
                <div className="wmap-dest-subrow">
                  <small>{tab.rangeLabel}</small>
                  <span className="wmap-dest-dex">
                    🐟 {st.caught}/{st.total}
                  </span>
                </div>
                <span className="wmap-dest-prog" aria-hidden="true">
                  <i style={{ width: `${pctTab}%` }} />
                </span>
              </div>
            </button>
          );
        })}
      </nav>

      {/* ---------------- 0B. HÀNG THẾ GIỚI KHUNG GIỜ ĐẶC BIỆT (V19–V22) ---------------- */}
      <div className="wmap-timed-bar" role="tablist" aria-label="Thế Giới Khung Giờ Đặc Biệt">
        <div className="wmap-timed-label" title="Mở theo lịch hoặc dùng Vé Mở Cổng 15 phút">
          <span>⏳ Khung Giờ</span>
        </div>
        <div className="wmap-timed-row">
          {TIMED_WORLD_TABS.map((tab) => {
            const tid = tab.id as TimedMapId;
            const st = worldStats[tab.id];
            const tStatus = timedStatuses[tid];
            const cfg = TIMED_MAPS_CONFIG[tid];
            const isSelected = selectedMap === tab.id;
            const isActiveWorld = activeMap === tab.id;
            const pctTab = st.total > 0 ? Math.round((st.caught / st.total) * 100) : 0;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`wmap-timed-btn ${tab.cls} ${isSelected ? 'on' : ''} ${tStatus.open ? 'is-open' : 'is-closed'}`}
                onClick={() => {
                  sfx.click();
                  setHoverPinId(null);
                  setSelectedMap(tab.id);
                }}
                title={`${cfg.name} (${tab.rangeLabel}) · ${tStatus.scheduleText}`}
              >
                <span className="wmap-dest-ico timed-ico" aria-hidden="true">
                  {tab.icon}
                </span>
                <div className="wmap-dest-copy">
                  <div className="wmap-dest-head">
                    <b>{tab.shortName}</b>
                    <span className="wmap-timed-range">{tab.rangeLabel}</span>
                    {isActiveWorld && <span className="wmap-dest-pill here" title="Đang ở thế giới này">📍</span>}
                    {otherOnlineByMap[tab.id] > 0 && (
                      <span
                        className="wmap-dest-pill peer-online"
                        title={`${otherOnlineByMap[tab.id]} cần thủ khác đang câu tại đây`}
                      >
                        🟢 {otherOnlineByMap[tab.id]}
                      </span>
                    )}
                  </div>
                  <div className="wmap-timed-status-row">
                    {tStatus.naturalOpen ? (
                      <span className="wmap-time-pill open">
                        🟢 MỞ · {formatLongCountdown(tStatus.remainingMs)}
                      </span>
                    ) : tStatus.accessViaPass ? (
                      <span className="wmap-time-pill pass">
                        🎟️ VÉ · {formatLongCountdown(tStatus.remainingMs)}
                      </span>
                    ) : (
                      <span className="wmap-time-pill locked">
                        🔒 {tStatus.nextOpenLabel} · {formatLongCountdown(tStatus.nextOpenMs)}
                      </span>
                    )}
                    <span className="wmap-dest-dex">
                      🐟 {st.caught}/{st.total}
                    </span>
                  </div>
                  <span className="wmap-dest-prog" aria-hidden="true">
                    <i style={{ width: `${pctTab}%` }} />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ---------------- 1. TỔNG QUAN & BẢN ĐỒ TRỰC TIẾP / HẢI ĐỒ ---------------- */}
      <section className="wmap-hero">
        <div className={`wmap-info-card ${infoCardTheme}`}>
          <div className="wmap-badge-row">
            <span className={`wmap-tag-pill ${tagPillTheme}`}>
              {selectedMap === 'sunset_mirage'
                ? `🌅 V19–V20 (${sunsetZoneCount} vùng)`
                : selectedMap === 'starfall_abyss'
                  ? `🌠 V21–V22 (${starfallZoneCount} vùng)`
                  : selectedMap === 'coral_island'
                    ? `🏝️ V7–V10 (${coralZoneCount} vùng)`
                    : selectedMap === 'lantern_town'
                      ? `🏮 V11–V14 (${lanternZoneCount} vùng)`
                      : selectedMap === 'aurora_fjord'
                        ? `🌌 V15–V18 (${auroraZoneCount} vùng)`
                        : `🌊 V1–V6 (${lakeZoneCount} vùng)`}
            </span>
            <span
              className="wmap-season-pill"
              style={{ color: season.color }}
              title={`Mùa hiện tại: ${season.name} · Còn ${season.timeLeftStr}`}
            >
              {season.emoji} {season.name}
            </span>
          </div>

          <h4
            className="wmap-title"
            title={selectedTimedCfg ? selectedTimedCfg.eventDesc : mapInfo.sub}
          >
            {mapInfo.name}
          </h4>

          {isViewingCurrentMap && (
            <p className="wmap-sub">
              📍{' '}
              <b style={{ color: currentZone.color }}>
                {currentZone.emoji} V{currentZone.id} · {currentZone.name}
              </b>
            </p>
          )}

          {/* Thẻ Trạng Thái & Vé Mở Cổng cho 2 Thế Giới Khung Giờ */}
          {selectedTimedId && selectedTimedStatus && selectedTimedCfg && (
            <div
              className={`wmap-portal-box ${selectedTimedStatus.open ? 'open' : 'closed'} ${selectedMap === 'starfall_abyss' ? 'is-starfall' : 'is-sunset'}`}
              title={`${selectedTimedCfg.eventTitle} — ${selectedTimedCfg.eventDesc}`}
            >
              <div className="wmap-portal-head">
                <span className={`wmap-portal-badge ${selectedTimedStatus.naturalOpen ? 'open' : selectedTimedStatus.accessViaPass ? 'pass' : 'locked'}`}>
                  {selectedTimedStatus.naturalOpen
                    ? `🟢 MỞ · ${formatLongCountdown(selectedTimedStatus.remainingMs)}`
                    : selectedTimedStatus.accessViaPass
                      ? `🎟️ VÉ · ${formatLongCountdown(selectedTimedStatus.remainingMs)}`
                      : `🔒 ${selectedTimedStatus.nextOpenLabel} · ${formatLongCountdown(selectedTimedStatus.nextOpenMs)}`}
                </span>
              </div>
              <div className="wmap-portal-sched">
                🕒 <b>{selectedTimedStatus.scheduleText}</b>
              </div>
              <div className="wmap-portal-buffs">
                <span>✨ ×{selectedTimedCfg.rareMult} Hiếm</span>
                <span>🧬 ×{selectedTimedCfg.mutationMult} ĐB</span>
                <span>🪙 +{Math.round((selectedTimedCfg.goldMult - 1) * 100)}%</span>
              </div>

              {!selectedTimedStatus.open && (
                <div className="wmap-pass-actions">
                  {canUseFreeDailyPass && (
                    <button
                      type="button"
                      className="btn sm block wmap-pass-btn free"
                      onClick={() => handleClaimFreePass(selectedTimedId)}
                    >
                      🎟️ Vé Miễn Phí (15p)
                    </button>
                  )}
                  <div className="wmap-pass-buy-row">
                    <button
                      type="button"
                      className="btn sm wmap-pass-btn gold"
                      disabled={g.gold < selectedTimedCfg.passCost.gold}
                      onClick={() => handleBuyPass(selectedTimedId, 'gold')}
                      title={
                        g.gold >= selectedTimedCfg.passCost.gold
                          ? `Mở cổng 15 phút bằng ${fmt(selectedTimedCfg.passCost.gold)} Vàng`
                          : `Thiếu Vàng (cần 🪙 ${fmt(selectedTimedCfg.passCost.gold)})`
                      }
                    >
                      🎟️ 15p · 🪙 {fmt(selectedTimedCfg.passCost.gold)}
                    </button>
                    <button
                      type="button"
                      className="btn sm wmap-pass-btn shell"
                      disabled={(g.shells ?? 0) < selectedTimedCfg.passCost.shells}
                      onClick={() => handleBuyPass(selectedTimedId, 'shells')}
                      title={
                        (g.shells ?? 0) >= selectedTimedCfg.passCost.shells
                          ? `Mở cổng 15 phút bằng ${fmt(selectedTimedCfg.passCost.shells)} Sò Biển`
                          : `Thiếu Sò Biển (cần 🐚 ${fmt(selectedTimedCfg.passCost.shells)})`
                      }
                    >
                      🎟️ 15p · 🐚 {fmt(selectedTimedCfg.passCost.shells)}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {mapHasFrenzy ? (
            <button
              type="button"
              className="wmap-frenzy-note is-clickable"
              onClick={goToActiveFrenzy}
              title={`Tới Vùng ${activeEvent.zoneId} · ${activeEvent.zoneName}`}
            >
              <div className="wmap-frenzy-top">
                <span>⚡ Sốt Cá Vàng</span>
                <em className="wmap-frenzy-cd">{formatEventCountdown(activeEvent.remainingMs)}</em>
              </div>
              <b>
                V{activeEvent.zoneId} · {activeEvent.zoneName} →
              </b>
            </button>
          ) : activeEvent.active ? (
            <div className="wmap-frenzy-note is-remote">
              <div className="wmap-frenzy-top">
                <span>⚡ Sốt Cá · {activeEvent.mapName}</span>
                <em className="wmap-frenzy-cd">{formatEventCountdown(activeEvent.remainingMs)}</em>
              </div>
              <b>
                V{activeEvent.zoneId} · {activeEvent.zoneName}
              </b>
              <div className="wmap-frenzy-actions">
                <button
                  type="button"
                  className="wmap-frenzy-mini-btn ghost"
                  onClick={() => {
                    sfx.click();
                    setHoverPinId(null);
                    setSelectedMap(activeEvent.mapId);
                  }}
                >
                  🗺️ Xem
                </button>
                <button
                  type="button"
                  className="wmap-frenzy-mini-btn go"
                  onClick={goToActiveFrenzy}
                >
                  ⛵ Tới V{activeEvent.zoneId}
                </button>
              </div>
            </div>
          ) : null}

          <div className="wmap-metrics">
            <div className="wmap-metric">
              <b>
                {mapDiscovered}/{mapSpecies.length}
              </b>
              <small>Tại đây ({mapProgressPct}%)</small>
            </div>
            <div className="wmap-metric">
              <b>
                {totalDiscovered}/{ALL_FISH_SPECIES.length}
              </b>
              <small>Tổng 6 thế giới</small>
            </div>
          </div>

          <div className="wmap-rod-hint" title={`Cần đang trang bị: ${equippedRod.name} [${equippedRod.rarity}]`}>
            <span>🎣</span>
            <b>
              {equippedRod.emoji} {equippedRod.name}
            </b>
            <em className={`wmap-rarity-tag r-${equippedRod.rarity.toLowerCase()}`}>{equippedRod.rarity}</em>
          </div>

          {isViewingCurrentMap ? (
            <button
              type="button"
              className="btn gold block wmap-pier-btn"
              onClick={() =>
                harborWaypoint
                  ? goWaypoint(harborWaypoint)
                  : teleportTo(selectedMap, mapInfo.spawn[0], mapInfo.spawn[1])
              }
            >
              {harborButtonLabel}
            </button>
          ) : !selectedCanEnter && selectedTimedId ? (
            <button
              type="button"
              className="btn block wmap-sail-btn locked-sail"
              disabled={!canUseFreeDailyPass && g.gold < (selectedTimedCfg?.passCost.gold ?? 800)}
              onClick={() =>
                canUseFreeDailyPass
                  ? handleClaimFreePass(selectedTimedId)
                  : handleBuyPass(selectedTimedId, 'gold')
              }
            >
              {canUseFreeDailyPass
                ? '🎟️ Dùng Vé Free (15p)'
                : g.gold >= (selectedTimedCfg?.passCost.gold ?? 800)
                  ? `🔓 Mở 15p · 🪙 ${fmt(selectedTimedCfg?.passCost.gold ?? 800)}`
                  : `🔒 Cần 🪙 ${fmt(selectedTimedCfg?.passCost.gold ?? 800)}`}
            </button>
          ) : (
            <button
              type="button"
              className={`btn block wmap-sail-btn ${
                selectedMap === 'lantern_town'
                  ? 'lantern-sail'
                  : selectedMap === 'aurora_fjord'
                    ? 'aurora-sail'
                    : selectedMap === 'sunset_mirage'
                      ? 'sunset-sail'
                      : selectedMap === 'starfall_abyss'
                        ? 'starfall-sail'
                        : ''
              }`}
              onClick={() => teleportTo(selectedMap, mapInfo.spawn[0], mapInfo.spawn[1])}
            >
              {selectedMap === 'sunset_mirage'
                ? '🌅 Vào Ngay'
                : selectedMap === 'starfall_abyss'
                  ? '🌠 Vào Ngay'
                  : '⛵ Khởi Hành'}
            </button>
          )}
        </div>

        <div className="wmap-stage">
          <div className={`wmap-canvas ${canvasTheme}`} style={{ aspectRatio: `${W} / ${H}` }}>
            {showLiveMinimap ? (
              <img src={worldInfo.minimap} alt={`Bản đồ ${mapInfo.name}`} />
            ) : (
              <AtlasPreviewSvg mapId={selectedMap} />
            )}

            <span className={`wmap-mode-badge ${showLiveMinimap ? 'live' : selectedTimedStatus && !selectedTimedStatus.open ? 'locked' : 'atlas'}`}>
              {showLiveMinimap
                ? '📡 Trực Tiếp'
                : selectedTimedStatus && !selectedTimedStatus.open
                  ? `🔒 Mở ${selectedTimedStatus.nextOpenLabel}`
                  : '🧭 Hải Đồ'}
            </span>

            {/* Các ghim dịch chuyển của bản đồ đang chọn */}
            {mapWaypoints.map((w) => {
              const [wx, wy] = waypointAt(w);
              const xPct = pctNum(wx, W);
              const yPct = pctNum(wy, H);
              const isPier = isHarborWaypoint(w);
              const isHere = isViewingCurrentMap && !isPier && w.zoneId === currentZone.id;
              const isFrenzy = !isPier && activeEvent.active && activeEvent.zoneId === w.zoneId;
              const isHovered = hoverPinId === w.id;
              const tooltipBelow = yPct < 32;
              const tooltipAlign = xPct < 24 ? 'align-left' : xPct > 74 ? 'align-right' : '';
              const mapPinClass =
                !isPier && selectedMap === 'coral_island'
                  ? 'coral-pin'
                  : !isPier && selectedMap === 'lantern_town'
                    ? 'lantern-pin'
                    : !isPier && selectedMap === 'aurora_fjord'
                      ? 'aurora-pin'
                      : !isPier && selectedMap === 'sunset_mirage'
                        ? 'sunset-pin'
                        : !isPier && selectedMap === 'starfall_abyss'
                          ? 'starfall-pin'
                          : '';
              return (
                <button
                  type="button"
                  key={w.id}
                  className={`wmap-pin ${isPier ? 'pier' : ''} ${isHere ? 'here' : ''} ${isFrenzy ? 'frenzy' : ''} ${isHovered ? 'hovered' : ''} ${mapPinClass} ${!selectedCanEnter ? 'is-locked-pin' : ''}`}
                  style={{ left: pct(wx, W), top: pct(wy, H) }}
                  onClick={() => goWaypoint(w)}
                  onPointerEnter={() => setHoverPinId(w.id)}
                  onPointerLeave={() => setHoverPinId((cur) => (cur === w.id ? null : cur))}
                  onFocus={() => setHoverPinId(w.id)}
                  onBlur={() => setHoverPinId((cur) => (cur === w.id ? null : cur))}
                  title={`${w.name} — ${w.sub}`}
                  aria-label={`Dịch chuyển tới ${w.name}`}
                >
                  <span className={`wmap-pin-num ${!isPier && w.zoneId >= 10 ? 'two-digit' : ''}`}>
                    {isPier ? '⚓' : w.zoneId}
                  </span>
                  {isHovered && (
                    <span className={`wmap-pin-tip ${tooltipBelow ? 'below' : 'above'} ${tooltipAlign}`} role="tooltip">
                      <b>
                        {w.icon} {isPier ? w.name : `V${w.zoneId} · ${w.name}`}
                      </b>
                      {isFrenzy && <em>⚡ Sốt Cá ×2</em>}
                      {!selectedCanEnter && <em className="locked-tip">🔒 Cần Vé 15p</em>}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Ghim 🗺️ Bản Đồ Kho Báu đang theo dấu trên bản đồ đang xem */}
            {treasurePin && (() => {
              const txPct = pctNum(treasurePin.x, W);
              const tyPct = pctNum(treasurePin.y, H);
              const tipBelow = tyPct < 24;
              const tipAlign = txPct < 22 ? 'align-left' : txPct > 78 ? 'align-right' : '';
              const isHovered = hoverPinId === 'live_treasure';
              return (
                <button
                  type="button"
                  className={`wmap-pin wmap-live-pin treasure-pin ${isHovered ? 'hovered' : ''}`}
                  style={{ left: `${txPct}%`, top: `${tyPct}%` }}
                  onClick={() => goZoneById(treasurePin.zoneId, selectedMap)}
                  onPointerEnter={() => setHoverPinId('live_treasure')}
                  onPointerLeave={() => setHoverPinId((cur) => (cur === 'live_treasure' ? null : cur))}
                  onFocus={() => setHoverPinId('live_treasure')}
                  onBlur={() => setHoverPinId((cur) => (cur === 'live_treasure' ? null : cur))}
                  title={`🗺️ Kho Báu: ${treasurePin.title} (V${treasurePin.zoneId}) — ${treasurePin.hint}`}
                  aria-label={`Kho báu tại Vùng ${treasurePin.zoneId}: ${treasurePin.title}`}
                >
                  <span className="wmap-pin-num">🗺️</span>
                  {isHovered && (
                    <span className={`wmap-pin-tip ${tipBelow ? 'below' : 'above'} ${tipAlign}`} role="tooltip">
                      <b>🗺️ {treasurePin.title}</b>
                      <em>V{treasurePin.zoneId}</em>
                    </span>
                  )}
                </button>
              );
            })()}

            {/* Ghim 🐋 Xoáy Thủy Quái Đại Dương đang mở trên bản đồ đang xem */}
            {apexPin && (() => {
              const axPct = pctNum(apexPin.x, W);
              const ayPct = pctNum(apexPin.y, H);
              const tipBelow = ayPct < 24;
              const tipAlign = axPct < 22 ? 'align-left' : axPct > 78 ? 'align-right' : '';
              const isHovered = hoverPinId === 'live_apex';
              return (
                <button
                  type="button"
                  className={`wmap-pin wmap-live-pin apex-pin ${isHovered ? 'hovered' : ''}`}
                  style={{ left: `${axPct}%`, top: `${ayPct}%` }}
                  onClick={() => goZoneById(apexPin.zoneId, selectedMap)}
                  onPointerEnter={() => setHoverPinId('live_apex')}
                  onPointerLeave={() => setHoverPinId((cur) => (cur === 'live_apex' ? null : cur))}
                  onFocus={() => setHoverPinId('live_apex')}
                  onBlur={() => setHoverPinId((cur) => (cur === 'live_apex' ? null : cur))}
                  title={`🐋 ${apexPin.title} (V${apexPin.zoneId}) · Còn ${formatEventCountdown(apexVortex.msLeft)}`}
                  aria-label={`Xoáy Thủy Quái ${apexPin.title} tại Vùng ${apexPin.zoneId}`}
                >
                  <span className="wmap-pin-num">🐋</span>
                  {isHovered && (
                    <span className={`wmap-pin-tip ${tipBelow ? 'below' : 'above'} ${tipAlign}`} role="tooltip">
                      <b>🐋 {apexPin.title}</b>
                      <em className="apex-tip">⏱ {formatEventCountdown(apexVortex.msLeft)}</em>
                    </span>
                  )}
                </button>
              );
            })()}

            {/* Ghim vị trí người chơi trực tuyến khác trên bản đồ hiện tại (bấm để tới cạnh!) */}
            {isViewingCurrentMap &&
              livePeers
                .filter((p) => p.map === selectedMap)
                .map((peer) => {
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
                      className={`wmap-peer-pin ${isHovered ? 'hovered' : ''}`}
                      style={{ left: `${pxPct}%`, top: `${pyPct}%` }}
                      onClick={() => teleportTo(selectedMap, Math.round(ptx), Math.round(pty))}
                      onPointerEnter={() => setHoverPinId(pid)}
                      onPointerLeave={() => setHoverPinId((cur) => (cur === pid ? null : cur))}
                      onFocus={() => setHoverPinId(pid)}
                      onBlur={() => setHoverPinId((cur) => (cur === pid ? null : cur))}
                      title={`🟢 ${peer.name} (Lv.${peer.level}) — Bấm để tới cạnh!`}
                      aria-label={`Tới cạnh cần thủ ${peer.name}`}
                    >
                      <span className="wmap-peer-dot" />
                      {isHovered && (
                        <span className={`wmap-pin-tip ${tipBelow ? 'below' : 'above'} ${tipAlign}`} role="tooltip">
                          <b>🟢 {peer.name}</b>
                          <em>Lv.{peer.level} · Bấm để tới cạnh</em>
                        </span>
                      )}
                    </button>
                  );
                })}

            {/* Đèn tín hiệu vị trí người chơi (chỉ hiện trên bản đồ người chơi đang đứng) */}
            {isViewingCurrentMap && (
              <span
                className="wmap-player"
                style={{ left: pct(playerX, W), top: pct(playerY, H) }}
                title="Vị trí của bạn"
              />
            )}
          </div>
        </div>
      </section>

      {/* ---------------- 1B. THÔNG THẠO THẾ GIỚI & CÁ HOT 2 GIỜ ---------------- */}
      <section className="wmap-world-intel" aria-label="Thông Thạo Thế Giới và Cá Hot 2 Giờ">
        {selectedMastery && (
          <div
            className="wmap-mastery-strip"
            title="Đạt mốc 40% / 75% / 100% loài cá tại thế giới này để mở khóa nội tại & quà lớn"
          >
            <div className="wmap-intel-head">
              <div className="wmap-intel-title">
                <span>⭐ Thông Thạo</span>
                <b>
                  {selectedMastery.pct}% ({selectedMastery.caught}/{selectedMastery.total})
                </b>
              </div>
              <button
                type="button"
                className={`wmap-bottles-btn ${totalMasteryClaimable > 0 ? 'has-claim' : ''}`}
                onClick={() => {
                  sfx.open();
                  bus.emit('panel', 'bottles');
                }}
                title="Chai Thư Đại Dương, Kho Báu & Quà Thông Thạo 6 Thế Giới"
              >
                🍾 Chai Thư
                {totalMasteryClaimable > 0 && <em>+{totalMasteryClaimable}</em>}
              </button>
            </div>
            <div className="wmap-mastery-bar-wrap">
              <div className="wmap-mastery-bar">
                <div style={{ width: `${selectedMastery.pct}%` }} />
              </div>
              <div className="wmap-mastery-tiers">
                {selectedMastery.tiers.map((tier) => (
                  <span
                    key={tier.pct}
                    className={`wmap-m-tier ${tier.claimed ? 'claimed' : tier.unlocked ? 'ready' : ''}`}
                    title={`${tier.label} — ${tier.perkText}`}
                  >
                    {tier.claimed ? '✅' : tier.unlocked ? '🎁' : tier.emoji} {tier.pct}%
                  </span>
                ))}
              </div>
            </div>
            {selectedMastery.activeRareBonus > 0 && (
              <small className="wmap-mastery-perk">
                ✨ +{Math.round(selectedMastery.activeRareBonus * 100)}% Hiếm
                {selectedMastery.activeMutationBonus > 0
                  ? ` · +${Math.round(selectedMastery.activeMutationBonus * 100)}% ĐB`
                  : ''}
                {selectedMastery.activeGoldBonus > 0
                  ? ` · +${Math.round(selectedMastery.activeGoldBonus * 100)}% 🪙`
                  : ''}
              </small>
            )}
          </div>
        )}

        <div className="wmap-hot-strip">
          <div className="wmap-intel-head">
            <div className="wmap-intel-title">
              <span>🔥 Cá Hot 2G</span>
            </div>
            <span className="wmap-hot-timer">⏱ {formatLongCountdown(hotFish.msLeft)}</span>
          </div>
          <div className="wmap-hot-chips">
            {(worldHotOffers.length > 0 ? worldHotOffers : hotFish.offers).map((offer) => {
              const zInfo = ZONE_BY_ID[offer.species.zoneId];
              const offerMapId = normalizeMapId(zInfo?.mapId);
              const isLocal = offerMapId === selectedMap;
              const multLabel = offer.mult.toFixed(2).replace(/\.?0+$/, '');
              return (
                <button
                  key={offer.species.id}
                  type="button"
                  className={`wmap-hot-chip ${isLocal ? 'is-local' : ''}`}
                  onClick={() => {
                    sfx.click();
                    if (!isLocal) {
                      setHoverPinId(null);
                      setSelectedMap(offerMapId);
                    } else if (offer.species.zoneId > 0) {
                      goZoneById(offer.species.zoneId, selectedMap);
                    }
                  }}
                  title={
                    isLocal
                      ? `${offer.species.name} (V${offer.species.zoneId}) — Bán ×${multLabel} 🪙 · Bấm để tới ngay`
                      : `${offer.species.name} (${MAPS[offerMapId]?.name ?? ''} · V${offer.species.zoneId}) — Bấm xem bản đồ`
                  }
                >
                  <span className="wmap-hot-art" aria-hidden="true">
                    <FishVisual fish={offer.species} width={34} height={20} />
                  </span>
                  <span className="wmap-hot-copy">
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
      </section>

      {/* ---------------- 2. LƯỚI CÁC VÙNG CÂU CỦA BẢN ĐỒ ĐANG CHỌN ---------------- */}
      <section className="wmap-zones-section">
        <div className="wmap-section-head">
          <h4>
            {selectedMap === 'sunset_mirage'
              ? `🌅 ${mapZones.length} Vùng · ${mapInfo.name}`
              : selectedMap === 'starfall_abyss'
                ? `🌠 ${mapZones.length} Vùng · ${mapInfo.name}`
                : selectedMap === 'aurora_fjord'
                  ? `🌌 ${mapZones.length} Vùng · ${mapInfo.name}`
                  : selectedMap === 'lantern_town'
                    ? `🏮 ${mapZones.length} Vùng · ${mapInfo.name}`
                    : selectedMap === 'coral_island'
                      ? `🏝️ ${mapZones.length} Vùng · ${mapInfo.name}`
                      : `🎣 ${mapZones.length} Vùng · ${mapInfo.name}`}
          </h4>
        </div>

        <div className={`wmap-grid ${mapZones.length <= 4 ? 'cols-2' : ''}`}>
          {mapZones.map((z) => {
            const species = ALL_FISH_SPECIES.filter((f) => f.zoneId === z.id);
            const caught = species.filter((f) => discoveredSet.has(f.id)).length;
            const mythic = FISH_BY_ID[z.superRareFishId];
            const mythicCaught = Boolean(mythic && discoveredSet.has(mythic.id));
            const isHere = isViewingCurrentMap && currentZone.id === z.id;
            const isFrenzy = activeEvent.active && activeEvent.zoneId === z.id;
            const isTreasureZone = Boolean(treasurePin && treasurePin.zoneId === z.id);
            const isApexZone = Boolean(apexPin && apexPin.zoneId === z.id);
            const zoneHotOffers = hotFish.offers.filter((o) => o.species.zoneId === z.id);
            const ratio = species.length > 0 ? (caught / species.length) * 100 : 0;
            const isComplete = species.length > 0 && caught >= species.length;
            const rodReady = equippedRodLevel >= z.recommendedRodLevel;
            const rodTier = recommendedRodTierLabel(z.recommendedRodLevel);

            return (
              <article
                key={z.id}
                className={`wmap-zone-card ${isHere ? 'here' : ''} ${isFrenzy ? 'frenzy' : ''} ${isComplete ? 'complete' : ''}`}
                style={{ ['--zc' as string]: z.color } as CSSProperties}
                title={`${z.sub} — ${z.desc}`}
              >
                <div className="wmap-zone-top">
                  <span className="wmap-zone-num">V{z.id}</span>
                  <span
                    className={`wmap-rod-badge ${rodReady ? 'ready' : 'challenge'}`}
                    title={`Đề xuất Cần Lv.${z.recommendedRodLevel} (${rodTier}+)`}
                  >
                    Lv.{z.recommendedRodLevel}
                  </span>
                  {isHere && <span className="wmap-here-pill" title="Bạn đang ở vùng này">📍</span>}
                  {isFrenzy && <span className="wmap-frenzy-pill">⚡ ×2</span>}
                  {isTreasureZone && <span className="wmap-treasure-pill">🗺️</span>}
                  {isApexZone && <span className="wmap-apex-pill">🐋</span>}
                  <span className={`wmap-species-pill ${isComplete ? 'done' : ''}`}>
                    {isComplete ? '✨' : '🐟'} {caught}/{species.length}
                  </span>
                </div>

                <div className="wmap-zone-head">
                  <span className="wmap-zone-emoji">{z.emoji}</span>
                  <div className="wmap-zone-titles">
                    <b>{z.name}</b>
                  </div>
                </div>

                {zoneHotOffers.length > 0 && (
                  <div className="wmap-zone-hot-strip" title="Cá HOT Chợ Nổi 2 giờ — bán nhận thưởng vàng nhân hệ số!">
                    <span className="wmap-zhot-badge">🔥 HOT</span>
                    <div className="wmap-zhot-list">
                      {zoneHotOffers.map((o) => (
                        <span key={o.species.id} className="wmap-zhot-item">
                          <FishVisual fish={o.species} width={28} height={17} />
                          <b>{stripLeadingEmoji(o.species.name, o.species.emoji)}</b>
                          <em>×{o.mult.toFixed(2).replace(/\.?0+$/, '')}</em>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="wmap-zone-progress">
                  <div className="wmap-zone-bar">
                    <div style={{ width: `${ratio}%` }} />
                  </div>
                </div>

                {mythic && (
                  <div className={`wmap-boss-teaser ${mythicCaught ? 'caught' : ''}`}>
                    <div className="wmap-boss-art" aria-hidden="true">
                      <FishVisual fish={mythic} width={50} height={30} />
                    </div>
                    <div className="wmap-boss-copy">
                      <div className="wmap-boss-row">
                        <span>👑</span>
                        {mythicCaught ? (
                          <em className="wmap-boss-state done">✅</em>
                        ) : (
                          <em className="wmap-boss-state">🪙 {fmt(mythic.basePrice)}</em>
                        )}
                      </div>
                      <b>{stripLeadingEmoji(mythic.name, mythic.emoji)}</b>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className={`btn sm block wmap-go-btn ${isHere ? 'ghost' : !selectedCanEnter ? 'ghost' : 'gold'}`}
                  onClick={() => goZone(z)}
                >
                  {isHere
                    ? '📍 Về bến vùng'
                    : !selectedCanEnter
                      ? `🔒 Mở ${selectedTimedStatus?.nextOpenLabel ?? ''}`
                      : 'Tới ngay'}
                </button>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

/** Hải đồ minh họa SVG 1:1 khớp chính xác hệ tọa độ 72×52 (`viewBox 720×520`) cho cả 6 thế giới */
function AtlasPreviewSvg({ mapId }: { mapId: TownMapId }) {
  // =========================================================================
  // 5. ĐẢO ẢO ẢNH HOÀNG HÔN (`sunset_mirage` — Đôi Đảo Cồn Cát Vàng Hồng)
  // Pins: ⚓(180,360) · V19(350,380) · V20(520,185)
  // =========================================================================
  if (mapId === 'sunset_mirage') {
    return (
      <svg
        className="wmap-atlas-svg"
        viewBox="0 0 720 520"
        preserveAspectRatio="xMidYMid meet"
        aria-label="Hải đồ Đảo Ảo Ảnh Hoàng Hôn"
      >
        <defs>
          <linearGradient id="sunsetOceanBg" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#4c3e75" />
            <stop offset="26%" stopColor="#9c5e8a" />
            <stop offset="50%" stopColor="#df818b" />
            <stop offset="74%" stopColor="#f5aa82" />
            <stop offset="100%" stopColor="#fdd296" />
          </linearGradient>
          <radialGradient id="sunsetDiscGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255, 254, 232, 0.92)" />
            <stop offset="32%" stopColor="rgba(254, 218, 138, 0.56)" />
            <stop offset="68%" stopColor="rgba(251, 146, 118, 0.22)" />
            <stop offset="100%" stopColor="rgba(251, 146, 118, 0)" />
          </radialGradient>
          <linearGradient id="sunsetPillarGrad" x1="65%" y1="0%" x2="35%" y2="100%">
            <stop offset="0%" stopColor="rgba(255, 250, 218, 0.50)" />
            <stop offset="48%" stopColor="rgba(254, 215, 150, 0.34)" />
            <stop offset="100%" stopColor="rgba(251, 146, 130, 0)" />
          </linearGradient>
          <linearGradient id="roseSandGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ebb99f" />
            <stop offset="55%" stopColor="#f8dcc0" />
            <stop offset="100%" stopColor="#fff0d8" />
          </linearGradient>
          <radialGradient id="sunGateMosaicGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255, 244, 184, 0.85)" />
            <stop offset="55%" stopColor="rgba(251, 182, 122, 0.42)" />
            <stop offset="100%" stopColor="rgba(244, 114, 182, 0)" />
          </radialGradient>
        </defs>

        {/* Studio Ghibli Sunset Mirror Ocean */}
        <rect width="720" height="520" fill="url(#sunsetOceanBg)" />

        {/* Subtle Rose-Gold Chart Grid */}
        <g stroke="rgba(255, 245, 224, 0.10)" strokeWidth="1" strokeDasharray="4 8">
          <line x1="180" y1="0" x2="180" y2="520" />
          <line x1="360" y1="0" x2="360" y2="520" />
          <line x1="540" y1="0" x2="540" y2="520" />
          <line x1="0" y1="130" x2="720" y2="130" />
          <line x1="0" y1="260" x2="720" y2="260" />
          <line x1="0" y1="390" x2="720" y2="390" />
        </g>

        {/* Giant Reflected Sunset Disc & Diagonal Shimmering Sun Pillar */}
        <circle cx="486" cy="70" r="158" fill="url(#sunsetDiscGlow)" />
        <circle cx="484" cy="64" r="36" fill="rgba(255, 252, 232, 0.78)" />
        <polygon points="424,0 554,0 388,520 220,520" fill="url(#sunsetPillarGrad)" />

        {/* Mirrored Pastel Clouds on Mirror Water */}
        <g opacity="0.34">
          <ellipse cx="182" cy="118" rx="64" ry="20" fill="#ffe6cf" />
          <ellipse cx="222" cy="112" rx="46" ry="15" fill="#fff5e6" />
          <ellipse cx="326" cy="92" rx="52" ry="17" fill="#ffe4cc" />
          <ellipse cx="566" cy="336" rx="70" ry="22" fill="#ffd9c4" />
          <ellipse cx="470" cy="442" rx="58" ry="18" fill="#f7c0c4" />
        </g>

        {/* Glowing Submerged Golden Sandbars */}
        <g fill="rgba(254, 224, 162, 0.30)">
          <ellipse cx="170" cy="130" rx="50" ry="22" transform="rotate(-12 170 130)" />
          <ellipse cx="290" cy="130" rx="42" ry="18" transform="rotate(10 290 130)" />
          <ellipse cx="570" cy="360" rx="58" ry="25" transform="rotate(-18 570 360)" />
          <ellipse cx="470" cy="450" rx="46" ry="19" transform="rotate(8 470 450)" />
        </g>

        {/* Horizontal Golden Shimmer Bars across Sun Pillar */}
        <g fill="rgba(255, 250, 224, 0.52)">
          <rect x="442" y="106" width="54" height="3" rx="1.5" />
          <rect x="412" y="148" width="66" height="3" rx="1.5" />
          <rect x="378" y="196" width="58" height="3" rx="1.5" />
          <rect x="330" y="298" width="70" height="3" rx="1.5" />
          <rect x="294" y="346" width="56" height="3" rx="1.5" />
          <rect x="274" y="458" width="62" height="3" rx="1.5" />
        </g>

        {/* V20 Submerged Concentric Sun Gate Mosaics at (520, 138) */}
        <circle cx="520" cy="138" r="64" fill="url(#sunGateMosaicGlow)" />
        <ellipse cx="520" cy="138" rx="46" ry="32" fill="none" stroke="rgba(255, 244, 198, 0.65)" strokeWidth="2.2" strokeDasharray="6 5" />
        <ellipse cx="520" cy="138" rx="28" ry="20" fill="none" stroke="rgba(253, 224, 71, 0.78)" strokeWidth="2" />

        {/* === WEST HARBOR CRESCENT ISLAND: BẾN GƯƠNG VÀNG (x: 50..255, y: 240..465) === */}
        <path
          d="M 110 244 Q 178 232 212 284 Q 248 318 232 350 Q 258 386 242 436 Q 214 470 144 462 Q 76 452 56 394 Q 44 336 68 286 Q 82 254 110 244 Z"
          fill="rgba(255, 245, 230, 0.42)"
          transform="translate(0 2) scale(1.035)"
          style={{ transformOrigin: '150px 355px' }}
        />
        <path
          d="M 110 244 Q 178 232 212 284 Q 248 318 232 350 Q 258 386 242 436 Q 214 470 144 462 Q 76 452 56 394 Q 44 336 68 286 Q 82 254 110 244 Z"
          fill="url(#roseSandGrad)"
          stroke="#c87b64"
          strokeWidth="2.2"
        />
        {/* Solar Compass Plaza under ⚓ (180, 360) */}
        <circle cx="180" cy="356" r="30" fill="#fff4e2" stroke="#f59e0b" strokeWidth="2" />
        <circle cx="180" cy="356" r="19" fill="rgba(251, 146, 60, 0.28)" stroke="#fb7185" strokeWidth="1.4" />
        {/* North Ferry Pier (170..200, 240..290) */}
        <rect x="170" y="242" width="32" height="50" rx="4" fill="#f0c48e" stroke="#8a4b38" strokeWidth="1.5" />
        {/* Harbor Buildings (Bến Gương Vàng) */}
        <rect x="112" y="268" width="38" height="30" rx="5" fill="#d97706" stroke="#fef3c7" strokeWidth="1.3" />
        <rect x="82" y="366" width="38" height="28" rx="5" fill="#f472b6" stroke="#fff1f2" strokeWidth="1.3" />
        <rect x="142" y="404" width="38" height="30" rx="5" fill="#fb923c" stroke="#fef3c7" strokeWidth="1.3" />
        <circle cx="220" cy="420" r="13" fill="#e11d48" stroke="#fde68a" strokeWidth="1.4" />

        {/* === V19: MIRROR LAGOON SANDBAR & T-PIER (Pin 19 at 350, 380) === */}
        <rect x="224" y="370" width="122" height="24" rx="4" fill="#f2c68c" stroke="#8a4b38" strokeWidth="1.5" />
        <ellipse cx="355" cy="380" rx="42" ry="30" fill="url(#roseSandGrad)" stroke="#c87b64" strokeWidth="2" />
        <rect x="382" y="370" width="42" height="24" rx="4" fill="#f2c68c" stroke="#8a4b38" strokeWidth="1.5" />
        <rect x="342" y="392" width="30" height="40" rx="4" fill="#f2c68c" stroke="#8a4b38" strokeWidth="1.5" />

        {/* === SWEEPING DIAGONAL MIRROR BOARDWALK & REFLECTION PLATFORM (360, 260) === */}
        <path
          d="M 236 330 L 360 260 L 474 210"
          fill="none"
          stroke="#8a4b38"
          strokeWidth="25"
          strokeLinecap="round"
        />
        <path
          d="M 236 330 L 360 260 L 474 210"
          fill="none"
          stroke="#f6ce98"
          strokeWidth="20"
          strokeLinecap="round"
        />
        <rect x="330" y="240" width="62" height="44" rx="8" fill="#f9d8a6" stroke="#8a4b38" strokeWidth="1.8" />
        <circle cx="361" cy="262" r="10" fill="rgba(254, 240, 138, 0.55)" />

        {/* === V20: EAST/NORTH SUN GATE ATOLL — ĐẢO VẦNG DƯƠNG (Pin 20 at 520, 185) === */}
        <path
          d="M 442 214 Q 466 180 518 184 Q 560 184 568 152 Q 570 116 552 96 Q 594 82 628 112 Q 660 150 648 202 Q 626 244 564 252 Q 486 258 442 214 Z"
          fill="url(#roseSandGrad)"
          stroke="#c87b64"
          strokeWidth="2.2"
        />
        {/* V20 Ceremonial Pier (500..540, 160..210) & West Spur */}
        <rect x="500" y="160" width="42" height="50" rx="5" fill="#f2c68c" stroke="#8a4b38" strokeWidth="1.5" />
        <rect x="450" y="162" width="24" height="38" rx="4" fill="#f2c68c" stroke="#8a4b38" strokeWidth="1.4" />
        {/* Half-Submerged Sun Gate Torii Arch at (520, 130) */}
        <g transform="translate(520 130)">
          <rect x="-18" y="-12" width="6" height="24" rx="2" fill="#fff0d8" stroke="#9a3412" strokeWidth="1.3" />
          <rect x="12" y="-12" width="6" height="24" rx="2" fill="#fff0d8" stroke="#9a3412" strokeWidth="1.3" />
          <path d="M -26 -14 Q 0 -7 26 -14 L 23 -7 Q 0 -1 -23 -7 Z" fill="#f59e0b" stroke="#7c2d12" strokeWidth="1.3" />
          <circle cx="0" cy="-16" r="7.5" fill="#fef08a" stroke="#f59e0b" strokeWidth="1.5" />
        </g>
        {/* Pagoda Shrine on East Wing (600, 160) */}
        <circle cx="600" cy="162" r="15" fill="#dc2626" stroke="#fde68a" strokeWidth="1.6" />
        <circle cx="600" cy="162" r="6" fill="#fef08a" />

        {/* Warm Floating Lantern Dots */}
        <g fill="#fef08a" opacity="0.92">
          <circle cx="290" cy="330" r="3" />
          <circle cx="320" cy="310" r="2.8" />
          <circle cx="410" cy="280" r="3" />
          <circle cx="380" cy="200" r="2.8" />
          <circle cx="460" cy="120" r="3" />
          <circle cx="566" cy="130" r="2.8" />
        </g>

        {/* Solar Compass Rose (SE Corner) */}
        <g transform="translate(658 464)" opacity="0.88">
          <circle r="24" fill="rgba(45, 22, 46, 0.68)" stroke="rgba(253, 186, 116, 0.68)" strokeWidth="1.5" />
          <polygon points="0,-18 4.5,-3.5 0,-7 -4.5,-3.5" fill="#fde047" />
          <polygon points="0,18 4.5,3.5 0,7 -4.5,3.5" fill="#fda4af" opacity="0.82" />
          <polygon points="18,0 3.5,4.5 7,0 3.5,-4.5" fill="#fda4af" opacity="0.82" />
          <polygon points="-18,0 -3.5,4.5 -7,0 -3.5,-4.5" fill="#fda4af" opacity="0.82" />
          <circle r="2.6" fill="#ffffff" />
        </g>
      </svg>
    );
  }

  // =========================================================================
  // 6. ĐẦM TINH VÂN SAO BĂNG (`starfall_abyss` — Quần Đảo Thiên Thạch Pha Lê)
  // Pins: ⚓(360,400) · V21(360,270) · V22(360,125)
  // =========================================================================
  if (mapId === 'starfall_abyss') {
    const stars: [number, number, number, string][] = [
      [82, 54, 2.3, '#ffffff'],
      [152, 86, 1.9, '#67e8f9'],
      [212, 44, 2.2, '#f0abfc'],
      [506, 46, 2.1, '#a5f3fc'],
      [576, 84, 2.4, '#f0abfc'],
      [646, 62, 1.9, '#ffffff'],
      [96, 168, 2.0, '#c4b5fd'],
      [626, 162, 2.1, '#67e8f9'],
      [74, 344, 2.2, '#f0abfc'],
      [154, 412, 1.8, '#a5f3fc'],
      [584, 418, 2.0, '#c4b5fd'],
      [656, 348, 2.2, '#67e8f9'],
      [252, 336, 1.8, '#fef08a'],
      [472, 332, 1.9, '#67e8f9'],
    ];

    return (
      <svg
        className="wmap-atlas-svg"
        viewBox="0 0 720 520"
        preserveAspectRatio="xMidYMid meet"
        aria-label="Hải đồ Đầm Tinh Vân Sao Băng"
      >
        <defs>
          <linearGradient id="starfallBg" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#06071d" />
            <stop offset="32%" stopColor="#12113a" />
            <stop offset="66%" stopColor="#1a1a52" />
            <stop offset="100%" stopColor="#0c0f30" />
          </linearGradient>
          <linearGradient id="nebulaDiagCyan" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(34, 211, 238, 0)" />
            <stop offset="30%" stopColor="rgba(34, 211, 238, 0.30)" />
            <stop offset="60%" stopColor="rgba(45, 212, 191, 0.28)" />
            <stop offset="100%" stopColor="rgba(56, 189, 248, 0)" />
          </linearGradient>
          <linearGradient id="nebulaDiagMagenta" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="rgba(192, 132, 252, 0)" />
            <stop offset="36%" stopColor="rgba(217, 70, 239, 0.28)" />
            <stop offset="70%" stopColor="rgba(139, 92, 246, 0.26)" />
            <stop offset="100%" stopColor="rgba(168, 85, 247, 0)" />
          </linearGradient>
          <radialGradient id="craterVortexGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#030212" />
            <stop offset="26%" stopColor="rgba(91, 33, 182, 0.78)" />
            <stop offset="56%" stopColor="rgba(34, 211, 238, 0.44)" />
            <stop offset="80%" stopColor="rgba(232, 121, 249, 0.24)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
          </radialGradient>
          <linearGradient id="obsidianIslandGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#353b70" />
            <stop offset="55%" stopColor="#232752" />
            <stop offset="100%" stopColor="#181b3c" />
          </linearGradient>
        </defs>

        {/* Deep Cosmic Lagoon */}
        <rect width="720" height="520" fill="url(#starfallBg)" />

        {/* Subtle Star-Chart Grid */}
        <g stroke="rgba(165, 243, 252, 0.08)" strokeWidth="1" strokeDasharray="4 8">
          <line x1="180" y1="0" x2="180" y2="520" />
          <line x1="360" y1="0" x2="360" y2="520" />
          <line x1="540" y1="0" x2="540" y2="520" />
          <line x1="0" y1="130" x2="720" y2="130" />
          <line x1="0" y1="260" x2="720" y2="260" />
          <line x1="0" y1="390" x2="720" y2="390" />
        </g>

        {/* Sweeping Reflected Nebula Clouds */}
        <path d="M 0 470 Q 190 360 360 270 Q 530 180 720 40 L 720 120 Q 540 250 360 330 Q 190 420 0 520 Z" fill="url(#nebulaDiagCyan)" />
        <path d="M 0 58 Q 200 164 360 264 Q 530 344 720 432 L 720 498 Q 520 402 360 318 Q 190 228 0 132 Z" fill="url(#nebulaDiagMagenta)" />

        {/* Faint Constellation Lines */}
        <g stroke="rgba(165, 243, 252, 0.24)" strokeWidth="1.1" strokeDasharray="3 5" fill="none">
          <polyline points="82,54 152,86 212,44" />
          <polyline points="506,46 576,84 646,62" />
          <polyline points="74,344 154,412" />
          <polyline points="584,418 656,348" />
        </g>

        {/* Shooting Star Streaks */}
        <g strokeLinecap="round">
          <line x1="128" y1="128" x2="188" y2="152" stroke="#67e8f9" strokeWidth="1.8" opacity="0.72" />
          <circle cx="188" cy="152" r="2.6" fill="#ffffff" />
          <line x1="598" y1="114" x2="538" y2="146" stroke="#f0abfc" strokeWidth="1.8" opacity="0.72" />
          <circle cx="538" cy="146" r="2.6" fill="#ffffff" />
        </g>

        {/* Twinkling Reflected Stars */}
        {stars.map(([sx, sy, r, col], idx) => (
          <circle key={idx} cx={sx} cy={sy} r={r} fill={col} opacity="0.88" />
        ))}

        {/* === V22: DRAMATIC NORTH STARFALL METEORITE CRATER AT (360, 82) === */}
        <ellipse cx="360" cy="82" rx="140" ry="76" fill="url(#craterVortexGlow)" />
        <ellipse cx="360" cy="82" rx="108" ry="56" fill="none" stroke="rgba(167, 139, 250, 0.45)" strokeWidth="1.6" strokeDasharray="8 7" />
        <ellipse cx="360" cy="82" rx="76" ry="40" fill="none" stroke="rgba(34, 211, 238, 0.72)" strokeWidth="2.4" />
        <ellipse cx="360" cy="82" rx="46" ry="24" fill="none" stroke="rgba(232, 121, 249, 0.80)" strokeWidth="2" />
        {/* Central Astral Spire inside Crater (360, 70) */}
        <polygon points="360,52 368,72 360,82 352,72" fill="#67e8f9" stroke="#ffffff" strokeWidth="1.2" />

        {/* === LUMINOUS STARLIGHT BRIDGES (Cross Layout: S-N & W-E) === */}
        <rect x="340" y="310" width="40" height="62" rx="4" fill="#4f5c96" stroke="#67e8f9" strokeWidth="1.6" />
        <rect x="340" y="150" width="40" height="80" rx="4" fill="#4f5c96" stroke="#67e8f9" strokeWidth="1.6" />
        <rect x="190" y="250" width="102" height="24" rx="4" fill="#4f5c96" stroke="#a5f3fc" strokeWidth="1.5" />
        <rect x="428" y="250" width="102" height="24" rx="4" fill="#4f5c96" stroke="#a5f3fc" strokeWidth="1.5" />

        {/* === V22: CURVED OBSIDIAN CRATER RIM & CRATER PIER (Pin 22 at 360, 125) === */}
        <path
          d="M 238 136 Q 294 176 360 176 Q 426 176 482 136 Q 464 118 440 124 Q 406 146 360 146 Q 314 146 280 124 Q 256 118 238 136 Z"
          fill="url(#obsidianIslandGrad)"
          stroke="#67e8f9"
          strokeWidth="2.1"
        />
        <rect x="340" y="110" width="40" height="50" rx="5" fill="#5765a6" stroke="#a5f3fc" strokeWidth="1.6" />
        {/* Twin Rim Astral Spires at (260, 130) & (460, 130) */}
        <polygon points="260,115 266,133 260,140 254,133" fill="#c084fc" stroke="#e0f2fe" strokeWidth="1.1" />
        <polygon points="460,115 466,133 460,140 454,133" fill="#67e8f9" stroke="#e0f2fe" strokeWidth="1.1" />

        {/* === V21: CENTRAL CIRCULAR GALAXY ISLAND (Pin 21 at 360, 270) === */}
        <ellipse cx="360" cy="270" rx="94" ry="59" fill="none" stroke="rgba(103, 232, 249, 0.34)" strokeWidth="1.5" strokeDasharray="6 6" />
        <ellipse cx="360" cy="270" rx="74" ry="47" fill="url(#obsidianIslandGrad)" stroke="#67e8f9" strokeWidth="2.2" />
        <ellipse cx="360" cy="270" rx="44" ry="28" fill="rgba(139, 151, 207, 0.34)" stroke="#e879f9" strokeWidth="1.6" />

        {/* West Fallen Star Islet (145, 255) & North Fishing Spur */}
        <rect x="130" y="200" width="32" height="32" rx="4" fill="#4f5c96" stroke="#67e8f9" strokeWidth="1.4" />
        <ellipse cx="145" cy="255" rx="54" ry="38" fill="url(#obsidianIslandGrad)" stroke="#c084fc" strokeWidth="2" />
        <polygon points="122,238 128,254 122,262 116,254" fill="#67e8f9" stroke="#ffffff" strokeWidth="1" />

        {/* East Fallen Star Islet (575, 255) & North Fishing Spur */}
        <rect x="560" y="200" width="32" height="32" rx="4" fill="#4f5c96" stroke="#67e8f9" strokeWidth="1.4" />
        <ellipse cx="575" cy="255" rx="54" ry="38" fill="url(#obsidianIslandGrad)" stroke="#67e8f9" strokeWidth="2" />
        <circle cx="598" cy="250" r="13" fill="#a855f7" stroke="#f0abfc" strokeWidth="1.5" />

        {/* === SOUTH OBSERVATORY HARBOR ISLAND — BẾN ĐÀI THIÊN VĂN (Pin ⚓ at 360, 400) === */}
        <rect x="450" y="352" width="32" height="32" rx="4" fill="#4f5c96" stroke="#67e8f9" strokeWidth="1.4" />
        <ellipse cx="360" cy="426" rx="170" ry="58" fill="url(#obsidianIslandGrad)" stroke="#818cf8" strokeWidth="2.4" />
        {/* Moonstone Astrolabe Medallion at (360, 405) */}
        <circle cx="360" cy="405" r="32" fill="#2e3468" stroke="#a5f3fc" strokeWidth="2" />
        <circle cx="360" cy="405" r="20" fill="rgba(103, 232, 249, 0.22)" stroke="#e879f9" strokeWidth="1.4" />
        {/* Observatory Structures */}
        <rect x="262" y="416" width="38" height="30" rx="5" fill="#0891b2" stroke="#a5f3fc" strokeWidth="1.3" />
        <rect x="342" y="440" width="38" height="28" rx="5" fill="#7c3aed" stroke="#e9d5ff" strokeWidth="1.3" />
        <rect x="422" y="416" width="38" height="30" rx="5" fill="#4f46e5" stroke="#c7d2fe" strokeWidth="1.3" />

        {/* Astral Compass Rose (SE Corner) */}
        <g transform="translate(658 464)" opacity="0.9">
          <circle r="24" fill="rgba(12, 14, 46, 0.78)" stroke="rgba(103, 232, 249, 0.68)" strokeWidth="1.5" />
          <polygon points="0,-18 4.5,-3.5 0,-7 -4.5,-3.5" fill="#67e8f9" />
          <polygon points="0,18 4.5,3.5 0,7 -4.5,3.5" fill="#e879f9" opacity="0.86" />
          <polygon points="18,0 3.5,4.5 7,0 3.5,-4.5" fill="#c4b5fd" opacity="0.82" />
          <polygon points="-18,0 -3.5,4.5 -7,0 -3.5,-4.5" fill="#c4b5fd" opacity="0.82" />
          <circle r="2.6" fill="#ffffff" />
        </g>
      </svg>
    );
  }

  // =========================================================================
  // 4. VỊNH CỰC QUANG BẮC CỰC (`aurora_fjord` — Hẻm Vịnh Chữ V · Làng Cảng Nam)
  // Pins: ⚓(360,410) · V15(360,335) · V16(170,250) · V17(525,250) · V18(360,120)
  // =========================================================================
  if (mapId === 'aurora_fjord') {
    const frostStars: [number, number, number, string][] = [
      [130, 38, 2.2, '#e0f2fe'],
      [212, 46, 1.9, '#a7f3d0'],
      [310, 26, 2.3, '#ddd6fe'],
      [428, 30, 2.1, '#a7f3d0'],
      [518, 42, 2.4, '#67e8f9'],
      [554, 128, 1.9, '#c4b5fd'],
      [286, 194, 2.0, '#67e8f9'],
      [432, 186, 2.1, '#a7f3d0'],
      [356, 232, 2.2, '#c4b5fd'],
      [304, 294, 1.8, '#e0f2fe'],
      [414, 292, 1.9, '#a7f3d0'],
      [134, 168, 1.8, '#67e8f9'],
      [574, 164, 1.8, '#a7f3d0'],
      [212, 336, 1.9, '#c4b5fd'],
      [496, 344, 1.8, '#67e8f9'],
    ];

    return (
      <svg
        className="wmap-atlas-svg"
        viewBox="0 0 720 520"
        preserveAspectRatio="xMidYMid meet"
        aria-label="Hải đồ Vịnh Cực Quang Bắc Cực"
      >
        <defs>
          <linearGradient id="auroraFjordBg" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#050d28" />
            <stop offset="32%" stopColor="#081f42" />
            <stop offset="68%" stopColor="#0a3154" />
            <stop offset="100%" stopColor="#08243e" />
          </linearGradient>
          <linearGradient id="auroraRibbonPrimary" x1="0%" y1="0%" x2="100%" y2="18%">
            <stop offset="0%" stopColor="rgba(16, 185, 129, 0)" />
            <stop offset="20%" stopColor="rgba(52, 211, 153, 0.56)" />
            <stop offset="50%" stopColor="rgba(34, 211, 238, 0.54)" />
            <stop offset="80%" stopColor="rgba(168, 85, 247, 0.52)" />
            <stop offset="100%" stopColor="rgba(139, 92, 246, 0)" />
          </linearGradient>
          <linearGradient id="auroraRibbonSecondary" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(139, 92, 246, 0)" />
            <stop offset="26%" stopColor="rgba(167, 139, 250, 0.34)" />
            <stop offset="56%" stopColor="rgba(45, 212, 191, 0.40)" />
            <stop offset="84%" stopColor="rgba(52, 211, 153, 0.30)" />
            <stop offset="100%" stopColor="rgba(16, 185, 129, 0)" />
          </linearGradient>
          <radialGradient id="auroraAbyssNorthGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(167, 139, 250, 0.58)" />
            <stop offset="44%" stopColor="rgba(52, 211, 153, 0.34)" />
            <stop offset="76%" stopColor="rgba(30, 27, 75, 0.52)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
          </radialGradient>
          <radialGradient id="vikingCoveGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(56, 189, 248, 0.46)" />
            <stop offset="62%" stopColor="rgba(99, 102, 241, 0.18)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
          </radialGradient>
          <radialGradient id="onsenSteamGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(45, 212, 191, 0.68)" />
            <stop offset="54%" stopColor="rgba(251, 146, 60, 0.24)" />
            <stop offset="100%" stopColor="rgba(14, 116, 144, 0)" />
          </radialGradient>
          <linearGradient id="snowWallGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f1f5f9" />
            <stop offset="52%" stopColor="#dbeafe" />
            <stop offset="100%" stopColor="#93c5fd" />
          </linearGradient>
          <linearGradient id="glacierArchGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e0f2fe" />
            <stop offset="50%" stopColor="#7dd3fc" />
            <stop offset="100%" stopColor="#a78bfa" />
          </linearGradient>
          <linearGradient id="onsenPoolGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#5eead4" />
            <stop offset="55%" stopColor="#14b8a6" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <linearGradient id="crystalSpireGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#a7f3d0" />
            <stop offset="52%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#a855f7" />
          </linearGradient>
        </defs>

        {/* Deep V-Fjord Glacial Ocean */}
        <rect width="720" height="520" fill="url(#auroraFjordBg)" />

        {/* Subtle Polar Chart Grid */}
        <g stroke="rgba(167, 243, 208, 0.08)" strokeWidth="1" strokeDasharray="4 8">
          <line x1="180" y1="0" x2="180" y2="520" />
          <line x1="360" y1="0" x2="360" y2="520" />
          <line x1="540" y1="0" x2="540" y2="520" />
          <line x1="0" y1="130" x2="720" y2="130" />
          <line x1="0" y1="260" x2="720" y2="260" />
          <line x1="0" y1="390" x2="720" y2="390" />
        </g>

        {/* Sweeping Northern Lights Aurora Ribbons across Fjord Water & Arctic North */}
        <path
          d="M 48 42 Q 190 8 345 48 Q 500 84 654 22 L 668 62 Q 506 122 340 84 Q 186 48 48 84 Z"
          fill="url(#auroraRibbonPrimary)"
          opacity="0.72"
        />
        <path
          d="M 88 208 Q 225 162 365 204 Q 496 244 630 182 L 630 214 Q 494 274 360 232 Q 224 194 88 238 Z"
          fill="url(#auroraRibbonSecondary)"
          opacity="0.54"
        />

        {/* Zone 18 Far-North Crystalline Nebula Abyss Halo (cx=360, cy=155) */}
        <ellipse cx="360" cy="155" rx="146" ry="82" fill="url(#auroraAbyssNorthGlow)" />
        <ellipse
          cx="360"
          cy="162"
          rx="74"
          ry="34"
          fill="rgba(139, 92, 246, 0.24)"
          stroke="rgba(110, 231, 183, 0.56)"
          strokeWidth="1.8"
          strokeDasharray="6 6"
        />
        <ellipse
          cx="360"
          cy="164"
          rx="36"
          ry="17"
          fill="rgba(56, 189, 248, 0.28)"
          stroke="rgba(196, 181, 253, 0.68)"
          strokeWidth="1.3"
        />

        {/* Zone 16 Mid-West Viking Longship Cove Halo (cx=205, cy=250) */}
        <ellipse cx="205" cy="250" rx="108" ry="74" fill="url(#vikingCoveGlow)" />

        {/* Zone 17 Mid-East Steaming Geothermal Onsen Lagoon Halo (cx=530, cy=250) */}
        <ellipse cx="530" cy="250" rx="110" ry="86" fill="url(#onsenSteamGlow)" />
        <ellipse
          cx="530"
          cy="250"
          rx="74"
          ry="64"
          fill="url(#onsenPoolGrad)"
          opacity="0.46"
        />

        {/* West & East V-Fjord Snow Mountain Walls + South Harbor Amphitheater Valley */}
        <path
          d="M 0 18 L 76 18 Q 86 112 96 205 Q 112 292 132 360 Q 246 376 360 375 Q 474 376 588 360 Q 608 292 624 205 Q 634 112 644 18 L 720 18 L 720 520 L 0 520 Z"
          fill="rgba(125, 211, 252, 0.22)"
        />
        <path
          d="M 0 24 L 68 24 Q 82 118 92 208 Q 108 296 128 368 Q 242 384 360 382 Q 478 384 592 368 Q 612 296 628 208 Q 638 118 652 24 L 720 24 L 720 520 L 0 520 Z"
          fill="url(#snowWallGrad)"
          stroke="rgba(224, 242, 254, 0.86)"
          strokeWidth="2.4"
        />
        {/* Outer Alpine Slate Cliff Edges along West, East & South */}
        <path d="M 0 24 L 36 24 L 46 385 L 72 520 L 0 520 Z" fill="#475569" opacity="0.42" />
        <path d="M 720 24 L 684 24 L 674 385 L 648 520 L 720 520 Z" fill="#475569" opacity="0.42" />

        {/* Snow Paths running up West & East Fjord Ridges */}
        <g fill="none" stroke="rgba(248, 250, 252, 0.72)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round">
          <path d="M 100 395 L 92 250 L 75 110" />
          <path d="M 620 395 L 628 250" />
          <path d="M 100 395 L 360 398 L 620 395" />
        </g>

        {/* --- V18: NW ICE BRIDGE + FAR-NORTH CRESCENT ETERNAL GLACIER ARCH (x:240..480, y:60..140) --- */}
        <rect x="80" y="102" width="172" height="16" rx="4" fill="#94a3b8" stroke="#e0f2fe" strokeWidth="1.5" />
        <ellipse cx="165" cy="110" rx="22" ry="15" fill="#dbeafe" stroke="#bae6fd" strokeWidth="1.5" />
        {/* Crescent Glacier Arch opening South over the Abyss */}
        <path
          d="M 244 108 Q 254 62 360 58 Q 466 62 476 108 Q 478 134 446 138 Q 418 138 408 118 Q 360 106 312 118 Q 302 138 274 138 Q 242 134 244 108 Z"
          fill="url(#glacierArchGrad)"
          stroke="#f0f9ff"
          strokeWidth="2.2"
        />
        {/* South-Facing Abyss Pier right under Pin 18 (360, 120) */}
        <rect x="342" y="100" width="36" height="42" rx="4" fill="#64748b" stroke="#e0f2fe" strokeWidth="1.6" />
        <rect x="350" y="52" width="20" height="16" rx="3" fill="#64748b" stroke="#bae6fd" strokeWidth="1.2" />
        {/* Crystalline Glacier Spires along North Arch */}
        <g stroke="#f0f9ff" strokeWidth="1.1">
          <polygon points="274,104 284,74 294,104" fill="url(#crystalSpireGrad)" />
          <polygon points="316,92 325,68 334,92" fill="#67e8f9" />
          <polygon points="386,92 395,68 404,92" fill="#a7f3d0" />
          <polygon points="426,104 436,74 446,104" fill="url(#crystalSpireGrad)" />
          <circle cx="415" cy="102" r="5" fill="#fb923c" />
        </g>

        {/* --- V16: MID-WEST VIKING OUTCROP (cx=160, cy=250) + FROZEN VIKING LONGSHIP (240, 240) --- */}
        <rect x="92" y="242" width="60" height="16" rx="3" fill="#785338" stroke="#e0f2fe" strokeWidth="1.4" />
        <ellipse
          cx="160"
          cy="250"
          rx="36"
          ry="32"
          fill="url(#snowWallGrad)"
          stroke="#e0f2fe"
          strokeWidth="2"
        />
        {/* Observation Pier extending East directly under Pin 16 (170, 250) */}
        <rect x="160" y="242" width="42" height="16" rx="3" fill="#92674a" stroke="#fde68a" strokeWidth="1.4" />
        {/* Frozen Viking Dragon-Prow Longship at (240, 240) */}
        <g transform="translate(240 242) rotate(-10)">
          <ellipse cx="0" cy="4" rx="34" ry="15" fill="rgba(186, 230, 253, 0.22)" />
          <path d="M -26 2 Q 0 14 26 2 L 21 -5 Q 0 4 -21 -5 Z" fill="#92400e" stroke="#fde68a" strokeWidth="1.4" />
          <path d="M -24 0 Q -30 -12 -22 -16" fill="none" stroke="#fbbf24" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="0" y1="2" x2="0" y2="-18" stroke="#fef3c7" strokeWidth="1.6" />
          <path d="M 0 -17 Q 13 -12 10 -2 Q 4 -4 0 -3 Z" fill="#ef4444" stroke="#f8fafc" strokeWidth="1" />
          <circle cx="-10" cy="3" r="2.4" fill="#fde047" />
          <circle cx="0" cy="5" r="2.4" fill="#38bdf8" />
          <circle cx="10" cy="3" r="2.4" fill="#fde047" />
        </g>

        {/* --- V17: MID-EAST STEAMING SNOW ONSEN ISLAND (cx=532, cy=250) + EAST STONE ARCH BRIDGE --- */}
        {/* East Stone Arch Bridge connecting East Cliff (630) to Onsen Island (570) */}
        <rect x="570" y="240" width="62" height="20" rx="4" fill="#94a3b8" stroke="#f1f5f9" strokeWidth="1.6" />
        <ellipse
          cx="532"
          cy="250"
          rx="52"
          ry="46"
          fill="url(#snowWallGrad)"
          stroke="rgba(167, 243, 208, 0.88)"
          strokeWidth="2.2"
        />
        <ellipse cx="536" cy="250" rx="34" ry="26" fill="#cbd5e1" stroke="#5eead4" strokeWidth="1.5" />
        {/* West Fishing Pier jutting into Geothermal Lagoon (460..500, 240..260) */}
        <rect x="460" y="242" width="42" height="16" rx="3" fill="#92674a" stroke="#a7f3d0" strokeWidth="1.4" />
        {/* Onsen Pavilion at (550, 240) + Steam Wisps + Winter Sakura */}
        <g>
          <polygon points="534,244 552,226 570,244" fill="#9a3412" stroke="#fde68a" strokeWidth="1.3" />
          <rect x="540" y="243" width="24" height="12" rx="2" fill="#7c2d12" />
          <rect x="547" y="246" width="10" height="6" rx="1.5" fill="#fde047" />
          <circle cx="514" cy="222" r="7" fill="#f9a8d4" opacity="0.88" />
          <circle cx="564" cy="278" r="7" fill="#f9a8d4" opacity="0.88" />
        </g>
        <g fill="none" stroke="rgba(224, 255, 252, 0.8)" strokeWidth="1.8" strokeLinecap="round">
          <path d="M 498 228 Q 492 216 500 206" />
          <path d="M 548 218 Q 554 206 546 196" />
          <path d="M 518 286 Q 512 274 520 264" />
        </g>

        {/* --- SOUTH HARBOR VILLAGE (⚓ 360,410) & V15 NORTH-FACING ICE PIERS (360,335) --- */}
        {/* Snowflake Compass Plaza at (360, 405) */}
        <ellipse cx="360" cy="406" rx="58" ry="26" fill="#e2e8f0" stroke="#7dd3fc" strokeWidth="2" />
        <circle cx="360" cy="406" r="16" fill="rgba(56, 189, 248, 0.24)" stroke="#38bdf8" strokeWidth="1.2" />
        {/* Grand Central Ice Pier pointing NORTH right under Pin 15 (360, 335) */}
        <rect x="342" y="324" width="36" height="58" rx="4" fill="#785338" stroke="#e0f2fe" strokeWidth="1.6" />
        <rect x="312" y="320" width="96" height="22" rx="4" fill="#92674a" stroke="#bae6fd" strokeWidth="1.6" />
        {/* Twin West & East Ice Piers (x:240..260 & 460..480, y:340..380) */}
        <rect x="242" y="340" width="20" height="40" rx="3" fill="#785338" stroke="#bae6fd" strokeWidth="1.3" />
        <rect x="458" y="340" width="20" height="40" rx="3" fill="#785338" stroke="#bae6fd" strokeWidth="1.3" />

        {/* 4 Cozy Nordic Timber Lodges along South Harbor Street (y: 415..455) */}
        <g>
          <polygon points="248,434 270,412 292,434" fill="#7c2d12" stroke="#f8fafc" strokeWidth="1.4" />
          <rect x="254" y="432" width="32" height="18" rx="2.5" fill="#9a3412" />
          <rect x="264" y="437" width="12" height="8" rx="1.5" fill="#fde047" />

          <polygon points="340,440 360,422 380,440" fill="#0f766e" stroke="#a7f3d0" strokeWidth="1.4" />
          <rect x="345" y="438" width="30" height="16" rx="2.5" fill="#115e59" />
          <rect x="355" y="442" width="10" height="7" rx="1.5" fill="#5eead4" />

          <polygon points="428,434 450,412 472,434" fill="#4338ca" stroke="#e0e7ff" strokeWidth="1.4" />
          <rect x="434" y="432" width="32" height="18" rx="2.5" fill="#3730a3" />
          <rect x="444" y="437" width="12" height="8" rx="1.5" fill="#7dd3fc" />
        </g>

        {/* Snow-Laden Nordic Pine Silhouettes along West, East & South Ridges */}
        <g fill="#0f766e" stroke="#e0f2fe" strokeWidth="1">
          <polygon points="28,118 38,94 48,118" />
          <polygon points="36,210 46,184 56,210" />
          <polygon points="46,320 56,294 66,320" />
          <polygon points="62,436 74,408 86,436" />
          <polygon points="672,118 682,94 692,118" />
          <polygon points="664,210 674,184 684,210" />
          <polygon points="654,320 664,294 674,320" />
          <polygon points="632,436 644,408 656,436" />
          <polygon points="168,494 178,470 188,494" />
          <polygon points="528,494 538,470 548,494" />
        </g>

        {/* Dotted Luminous Aurora Sailing Routes connecting V15 ↔ V16 ↔ V17 ↔ V18 */}
        <g fill="none" stroke="rgba(110, 231, 183, 0.62)" strokeWidth="2.2" strokeDasharray="7 7" strokeLinecap="round">
          <path d="M 360 335 Q 275 304 205 256" />
          <path d="M 360 335 Q 445 304 495 256" />
          <path d="M 205 245 Q 272 186 355 135" />
          <path d="M 495 245 Q 442 182 368 135" />
          <path d="M 476 112 Q 558 122 574 205" opacity="0.45" />
        </g>

        {/* Arctic Starlight & Luminous Aurora Sparkles */}
        {frostStars.map(([sx, sy, r, col], idx) => (
          <g key={idx}>
            <circle cx={sx} cy={sy} r={r * 2.3} fill={col} opacity="0.22" />
            <circle cx={sx} cy={sy} r={r} fill={col} opacity="0.92" />
          </g>
        ))}

        {/* Frosted Crystal Compass Rose (NE Open Arctic Strait — clear of all pins) */}
        <g transform="translate(596 62)" opacity="0.88">
          <circle r="24" fill="rgba(4, 13, 33, 0.72)" stroke="rgba(110, 231, 183, 0.66)" strokeWidth="1.5" />
          <polygon points="0,-18 4.5,-3.5 0,-7 -4.5,-3.5" fill="#34d399" />
          <polygon points="0,18 4.5,3.5 0,7 -4.5,3.5" fill="#a78bfa" opacity="0.85" />
          <polygon points="18,0 3.5,4.5 7,0 3.5,-4.5" fill="#67e8f9" opacity="0.8" />
          <polygon points="-18,0 -3.5,4.5 -7,0 -3.5,-4.5" fill="#67e8f9" opacity="0.8" />
          <circle r="2.6" fill="#ffffff" />
        </g>
      </svg>
    );
  }

  // =========================================================================
  // 3. CỔ TRẤN HOA ĐĂNG VEN SÔNG (`lantern_town` — Sông Chữ S · Phố Cổ Bờ Nam)
  // Pins: ⚓(240,390) · V11(260,330) · V12(140,140) · V13(360,250) · V14(560,260)
  // =========================================================================
  if (mapId === 'lantern_town') {
    const driftingLanterns: [number, number, number, string][] = [
      [84, 272, 4.0, '#fef08a'],
      [126, 250, 3.8, '#fbbf24'],
      [158, 292, 4.2, '#fde047'],
      [240, 290, 4.4, '#fb923c'],
      [284, 282, 3.8, '#fef08a'],
      [162, 114, 3.6, '#6ee7b7'],
      [218, 126, 3.8, '#fbbf24'],
      [268, 168, 4.0, '#fde047'],
      [322, 192, 4.2, '#fb7185'],
      [364, 184, 4.6, '#fef08a'],
      [412, 194, 4.0, '#fbbf24'],
      [458, 244, 4.2, '#fb923c'],
      [458, 304, 3.8, '#fde047'],
      [554, 192, 4.6, '#fef08a'],
      [598, 212, 4.8, '#fbbf24'],
      [636, 186, 4.2, '#fb923c'],
      [652, 244, 5.0, '#fde047'],
      [626, 296, 4.4, '#fb7185'],
      [576, 324, 4.0, '#fef08a'],
      [666, 282, 4.2, '#fbbf24'],
    ];

    return (
      <svg
        className="wmap-atlas-svg"
        viewBox="0 0 720 520"
        preserveAspectRatio="xMidYMid meet"
        aria-label="Hải đồ Cổ Trấn Hoa Đăng Ven Sông"
      >
        <defs>
          <linearGradient id="lanternRiverBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#08333a" />
            <stop offset="40%" stopColor="#0d5259" />
            <stop offset="72%" stopColor="#123154" />
            <stop offset="100%" stopColor="#16143b" />
          </linearGradient>
          <radialGradient id="southTownGlow" cx="38%" cy="80%" r="48%">
            <stop offset="0%" stopColor="rgba(251, 191, 36, 0.46)" />
            <stop offset="52%" stopColor="rgba(234, 88, 12, 0.18)" />
            <stop offset="100%" stopColor="rgba(251, 191, 36, 0)" />
          </radialGradient>
          <radialGradient id="bambooMistGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(52, 211, 153, 0.50)" />
            <stop offset="62%" stopColor="rgba(16, 185, 129, 0.20)" />
            <stop offset="100%" stopColor="rgba(16, 185, 129, 0)" />
          </radialGradient>
          <radialGradient id="lotusCenterGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(244, 63, 94, 0.42)" />
            <stop offset="55%" stopColor="rgba(251, 191, 36, 0.22)" />
            <stop offset="100%" stopColor="rgba(220, 38, 38, 0)" />
          </radialGradient>
          <radialGradient id="eastGalaxyGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(129, 140, 248, 0.46)" />
            <stop offset="50%" stopColor="rgba(251, 191, 36, 0.24)" />
            <stop offset="82%" stopColor="rgba(30, 27, 75, 0.48)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
          </radialGradient>
          <linearGradient id="oldTownPromenade" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#d97706" />
            <stop offset="42%" stopColor="#fbbf24" />
            <stop offset="76%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#3f6212" />
          </linearGradient>
          <linearGradient id="bambooHillsGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#065f46" />
          </linearGradient>
          <linearGradient id="northPagodaBankGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f59e0b" />
            <stop offset="55%" stopColor="#b45309" />
            <stop offset="100%" stopColor="#7c2d12" />
          </linearGradient>
        </defs>

        {/* Twilight-Jade S-River Base */}
        <rect width="720" height="520" fill="url(#lanternRiverBg)" />
        <rect width="720" height="520" fill="url(#southTownGlow)" />

        {/* Subtle Ancient River Chart Grid */}
        <g stroke="rgba(254, 240, 138, 0.08)" strokeWidth="1" strokeDasharray="4 8">
          <line x1="180" y1="0" x2="180" y2="520" />
          <line x1="360" y1="0" x2="360" y2="520" />
          <line x1="540" y1="0" x2="540" y2="520" />
          <line x1="0" y1="130" x2="720" y2="130" />
          <line x1="0" y1="260" x2="720" y2="260" />
          <line x1="0" y1="390" x2="720" y2="390" />
        </g>

        {/* Flowing S-River Canal Current Ribbon */}
        <g fill="none" stroke="rgba(94, 234, 212, 0.16)" strokeLinecap="round">
          <path d="M 16 270 Q 170 232 325 202 Q 465 184 565 248 Q 645 292 708 256" strokeWidth="26" />
          <path d="M 28 310 Q 192 292 360 318 Q 505 338 688 308" strokeWidth="16" />
        </g>

        {/* Zone Halos aligned 1:1 with V12 (NW), V13 (Center), V14 (East) */}
        <ellipse cx="164" cy="134" rx="124" ry="86" fill="url(#bambooMistGlow)" />
        <ellipse cx="360" cy="245" rx="106" ry="82" fill="url(#lotusCenterGlow)" />
        <ellipse cx="604" cy="260" rx="124" ry="118" fill="url(#eastGalaxyGlow)" />
        {/* Moonlit Crescent Reflection in Eastern Galaxy Bay (V14) */}
        <circle cx="642" cy="242" r="24" fill="rgba(199, 210, 254, 0.22)" />
        <path d="M 650 226 A 16 16 0 1 0 650 258 A 12 12 0 1 1 650 226 Z" fill="rgba(224, 231, 255, 0.68)" />

        {/* --- V12: NW C-SHAPED MISTY BAMBOO HILLS (x:50..230, y:50..192) cradling Jade Cove --- */}
        <path
          d="M 54 96 Q 62 48 145 48 Q 226 50 228 84 Q 214 96 142 94 Q 112 96 112 138 Q 114 162 146 162 Q 216 160 226 176 Q 220 198 140 196 Q 58 192 52 146 Z"
          fill="url(#bambooHillsGrad)"
          stroke="rgba(167, 243, 208, 0.72)"
          strokeWidth="2.2"
        />
        {/* Bamboo Pier projecting into Jade Cove right under Pin 12 (140, 140) */}
        <rect x="110" y="130" width="44" height="20" rx="3.5" fill="#92400e" stroke="#a7f3d0" strokeWidth="1.4" />
        {/* Emerald Bamboo Grove Stalks */}
        <g stroke="#a7f3d0" strokeWidth="2" strokeLinecap="round" opacity="0.88">
          <line x1="74" y1="96" x2="71" y2="68" />
          <line x1="84" y1="92" x2="83" y2="64" />
          <line x1="94" y1="98" x2="96" y2="70" />
          <line x1="72" y1="154" x2="69" y2="128" />
          <line x1="82" y1="158" x2="82" y2="132" />
          <line x1="150" y1="78" x2="152" y2="56" />
          <line x1="192" y1="78" x2="196" y2="58" />
        </g>

        {/* --- NORTH BANK VERMILION PAGODA SANCTUARY (x:300..560, y:50..160) --- */}
        <path
          d="M 304 114 Q 318 56 430 52 Q 542 56 558 114 Q 552 154 504 158 Q 430 162 356 158 Q 308 154 304 114 Z"
          fill="url(#northPagodaBankGrad)"
          stroke="rgba(254, 240, 138, 0.76)"
          strokeWidth="2.2"
        />
        <ellipse cx="420" cy="120" rx="42" ry="22" fill="rgba(254, 243, 199, 0.34)" />
        {/* Tiered Vermilion Pagoda Shrine (Cổ Tự Chùa Son) at (420, 102) */}
        <polygon points="420,76 446,96 394,96" fill="#ef4444" stroke="#fef08a" strokeWidth="1.3" />
        <polygon points="420,88 454,110 386,110" fill="#dc2626" stroke="#fde68a" strokeWidth="1.3" />
        <circle cx="420" cy="73" r="3.2" fill="#fef08a" />
        {/* Cherry blossom accents on North Bank */}
        <circle cx="338" cy="86" r="10" fill="#f472b6" opacity="0.82" />
        <circle cx="502" cy="86" r="10" fill="#f472b6" opacity="0.82" />

        {/* --- TWO ICONIC VERMILION WOODEN BRIDGES SPANNING THE S-RIVER --- */}
        {/* West Vermilion Bridge (x:190..210, y:180..360) */}
        <rect x="190" y="180" width="22" height="180" rx="4" fill="#b91c1c" stroke="#fde68a" strokeWidth="1.8" />
        <line x1="201" y1="184" x2="201" y2="356" stroke="rgba(254, 240, 138, 0.45)" strokeWidth="2" strokeDasharray="6 6" />
        {/* East Vermilion Bridge (x:500..520, y:150..360) */}
        <rect x="500" y="150" width="22" height="212" rx="4" fill="#b91c1c" stroke="#fde68a" strokeWidth="1.8" />
        <line x1="511" y1="154" x2="511" y2="358" stroke="rgba(254, 240, 138, 0.45)" strokeWidth="2" strokeDasharray="6 6" />

        {/* --- V14: GRAND EASTERN GALAXY LANTERN PIER (x:520..592, y:242..280) under Pin 14 (560, 260) --- */}
        <rect x="520" y="250" width="72" height="20" rx="4" fill="#b91c1c" stroke="#fef08a" strokeWidth="1.6" />
        <rect x="548" y="240" width="44" height="40" rx="5" fill="#991b1b" stroke="#fde68a" strokeWidth="1.6" />

        {/* --- V13: CENTER RIVER LOTUS ISLAND (cx=360, cy=250) + SOUTH BRIDGE CONNECTOR --- */}
        <rect x="350" y="280" width="20" height="72" rx="3" fill="#b91c1c" stroke="#fde68a" strokeWidth="1.5" />
        <rect x="310" y="242" width="102" height="18" rx="3" fill="#991b1b" stroke="#fde68a" strokeWidth="1.3" />
        <ellipse
          cx="360"
          cy="250"
          rx="44"
          ry="34"
          fill="#059669"
          stroke="#fde68a"
          strokeWidth="2.2"
        />
        <ellipse cx="360" cy="254" rx="28" ry="20" fill="#fde68a" opacity="0.72" />
        {/* Tea Pavilion on North Side of Lotus Island (360, 232) */}
        <polygon points="360,218 378,232 342,232" fill="#dc2626" stroke="#fef08a" strokeWidth="1.2" />
        <circle cx="332" cy="234" r="7" fill="#f472b6" opacity="0.86" />
        <circle cx="388" cy="234" r="7" fill="#f472b6" opacity="0.86" />
        {/* Pink Lotus Pads floating around Lotus Island */}
        <g fill="#f472b6" opacity="0.82">
          <circle cx="308" cy="226" r="4" />
          <circle cx="336" cy="204" r="3.8" />
          <circle cx="386" cy="204" r="3.8" />
          <circle cx="416" cy="228" r="4" />
          <circle cx="326" cy="286" r="3.6" />
          <circle cx="396" cy="286" r="3.6" />
        </g>

        {/* --- SOUTH BANK OLD TOWN NIGHT MARKET (x:50..640, y:344..476) + SE WILLOW PENINSULA --- */}
        <path
          d="M 52 384 Q 58 354 140 350 Q 250 340 360 342 Q 468 346 520 354 Q 558 386 638 394 Q 644 442 606 466 Q 542 478 492 468 Q 360 480 220 478 Q 92 474 58 438 Z"
          fill="rgba(251, 191, 36, 0.16)"
        />
        <path
          d="M 58 388 Q 66 358 144 354 Q 254 344 360 346 Q 466 350 518 358 Q 556 392 632 398 Q 636 440 600 460 Q 540 472 490 462 Q 360 474 220 472 Q 98 468 64 434 Z"
          fill="url(#oldTownPromenade)"
          stroke="rgba(254, 243, 199, 0.84)"
          strokeWidth="2.4"
        />
        {/* Lotus Lantern Plaza right under Pin ⚓ (240, 390) */}
        <ellipse cx="240" cy="390" rx="46" ry="26" fill="#fef3c7" stroke="#f59e0b" strokeWidth="2" />
        {/* South Bank Lantern Pier extending NORTH right under Pin 11 (260, 330) */}
        <rect x="240" y="314" width="42" height="40" rx="4" fill="#991b1b" stroke="#fef08a" strokeWidth="1.6" />
        <rect x="228" y="310" width="66" height="22" rx="4" fill="#b91c1c" stroke="#fef08a" strokeWidth="1.5" />
        {/* West Tea Dock (110..140, 330..350) */}
        <rect x="110" y="330" width="32" height="22" rx="3" fill="#92400e" stroke="#fde68a" strokeWidth="1.3" />

        {/* Hoi An Terracotta Heritage Shophouses along South Old Town (y: 404..438) */}
        <g fill="#7c2d12" stroke="#fde68a" strokeWidth="1.3">
          <rect x="130" y="404" width="40" height="28" rx="4" />
          <rect x="188" y="414" width="22" height="18" rx="3" fill="#92400e" />
          <rect x="280" y="404" width="40" height="28" rx="4" />
        </g>
        {/* Warm Lantern Glow Windows on Old Town Shops */}
        <g fill="#fef08a">
          <rect x="142" y="416" width="16" height="8" rx="2" />
          <rect x="292" y="416" width="16" height="8" rx="2" />
        </g>
        {/* SE Moonlit Willow Peninsula Accent (585, 425) */}
        <ellipse cx="585" cy="425" rx="30" ry="20" fill="rgba(99, 102, 241, 0.45)" stroke="#a5b4fc" strokeWidth="1.5" />
        <circle cx="585" cy="425" r="5" fill="#fde047" />
        {/* Cherry Blossoms behind South Old Town */}
        <g fill="#f472b6" opacity="0.78">
          <circle cx="155" cy="462" r="9" />
          <circle cx="258" cy="464" r="9" />
          <circle cx="385" cy="456" r="10" />
          <circle cx="476" cy="448" r="9" />
        </g>

        {/* Dotted Golden Lantern Boat Routes along the S-River */}
        <g fill="none" stroke="rgba(254, 240, 138, 0.56)" strokeWidth="2.2" strokeDasharray="7 7" strokeLinecap="round">
          <path d="M 260 326 Q 170 250 144 150" />
          <path d="M 150 145 Q 258 178 355 245" />
          <path d="M 366 245 Q 456 206 555 258" />
          <path d="M 265 328 Q 410 326 555 264" />
        </g>

        {/* Drifting Golden Lantern Dots (Hoa Đăng) */}
        {driftingLanterns.map(([lx, ly, r, col], idx) => (
          <g key={idx}>
            <circle cx={lx} cy={ly} r={r * 2.4} fill={col} opacity="0.22" />
            <circle cx={lx} cy={ly} r={r} fill={col} opacity="0.92" />
            <circle cx={lx} cy={ly} r={r * 0.42} fill="#ffffff" opacity="0.95" />
          </g>
        ))}

        {/* Antique Gold Compass Rose (NE Open Bay — clear of all land & pins) */}
        <g transform="translate(656 64)" opacity="0.86">
          <circle r="24" fill="rgba(15, 23, 42, 0.64)" stroke="rgba(253, 224, 71, 0.62)" strokeWidth="1.5" />
          <polygon points="0,-18 4.5,-3.5 0,-7 -4.5,-3.5" fill="#fde047" />
          <polygon points="0,18 4.5,3.5 0,7 -4.5,3.5" fill="#fca5a5" opacity="0.78" />
          <polygon points="18,0 3.5,4.5 7,0 3.5,-4.5" fill="#fde68a" opacity="0.74" />
          <polygon points="-18,0 -3.5,4.5 -7,0 -3.5,-4.5" fill="#fde68a" opacity="0.74" />
          <circle r="2.6" fill="#ffffff" />
        </g>
      </svg>
    );
  }

  // =========================================================================
  // 2. QUẦN ĐẢO SAN HÔ HOÀNG HÔN (`coral_island` — Bán Đảo Tiki Tây · Vòng San Hô)
  // Pins: ⚓(130,250) · V7(230,250) · V8(350,165) · V9(565,250) · V10(390,410)
  // =========================================================================
  if (mapId === 'coral_island') {
    return (
      <svg
        className="wmap-atlas-svg"
        viewBox="0 0 720 520"
        preserveAspectRatio="xMidYMid meet"
        aria-label="Hải đồ Quần Đảo San Hô Hoàng Hôn"
      >
        <defs>
          <linearGradient id="coralOceanBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0891b2" />
            <stop offset="38%" stopColor="#0e7490" />
            <stop offset="72%" stopColor="#0c4a6e" />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
          <radialGradient id="sunsetWestGlow" cx="14%" cy="48%" r="54%">
            <stop offset="0%" stopColor="rgba(251, 146, 60, 0.50)" />
            <stop offset="48%" stopColor="rgba(244, 114, 182, 0.18)" />
            <stop offset="100%" stopColor="rgba(251, 146, 60, 0)" />
          </radialGradient>
          <radialGradient id="pirateBayGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(16, 185, 129, 0.44)" />
            <stop offset="62%" stopColor="rgba(20, 184, 166, 0.20)" />
            <stop offset="100%" stopColor="rgba(14, 116, 144, 0)" />
          </radialGradient>
          <radialGradient id="pearlShrineGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(232, 121, 249, 0.46)" />
            <stop offset="52%" stopColor="rgba(34, 211, 238, 0.26)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
          </radialGradient>
          <radialGradient id="volcanoCalderaGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(251, 113, 133, 0.56)" />
            <stop offset="46%" stopColor="rgba(249, 115, 22, 0.34)" />
            <stop offset="78%" stopColor="rgba(30, 58, 138, 0.54)" />
            <stop offset="100%" stopColor="rgba(15, 23, 42, 0)" />
          </radialGradient>
          <linearGradient id="sandGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#fef3c7" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
          <linearGradient id="palmLandGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
          <linearGradient id="obsidianGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#64748b" />
            <stop offset="48%" stopColor="#3b2f4a" />
            <stop offset="100%" stopColor="#1e1b2e" />
          </linearGradient>
        </defs>

        {/* Tropical Caribbean-Sunset Ocean Base */}
        <rect width="720" height="520" fill="url(#coralOceanBg)" />
        <rect width="720" height="520" fill="url(#sunsetWestGlow)" />

        {/* Subtle Nautical Latitude/Longitude Grid */}
        <g stroke="rgba(186, 230, 253, 0.1)" strokeWidth="1" strokeDasharray="4 8">
          <line x1="180" y1="0" x2="180" y2="520" />
          <line x1="360" y1="0" x2="360" y2="520" />
          <line x1="540" y1="0" x2="540" y2="520" />
          <line x1="0" y1="130" x2="720" y2="130" />
          <line x1="0" y1="260" x2="720" y2="260" />
          <line x1="0" y1="390" x2="720" y2="390" />
        </g>

        {/* 4 Biome Water Halos */}
        {/* V7 Shallow Turquoise Lagoon Center-West */}
        <ellipse cx="265" cy="250" rx="156" ry="118" fill="rgba(45, 212, 191, 0.28)" />
        {/* V8 North Pirate Island Emerald Bay */}
        <ellipse cx="365" cy="138" rx="145" ry="86" fill="url(#pirateBayGlow)" />
        {/* V9 Far-East Pearl Temple Bioluminescent Lagoon */}
        <ellipse cx="585" cy="250" rx="126" ry="112" fill="url(#pearlShrineGlow)" />
        {/* V10 South Volcanic Hydrothermal Caldera (cx=390, cy=370) */}
        <ellipse cx="390" cy="390" rx="158" ry="100" fill="url(#volcanoCalderaGlow)" />
        <ellipse
          cx="390"
          cy="366"
          rx="62"
          ry="30"
          fill="rgba(251, 113, 133, 0.24)"
          stroke="rgba(251, 146, 60, 0.56)"
          strokeWidth="1.8"
          strokeDasharray="6 5"
        />
        <circle cx="390" cy="364" r="16" fill="rgba(249, 115, 22, 0.48)" />

        {/* --- CONNECTING TIMBER BRIDGES & MID-LAGOON CAUSEWAY --- */}
        {/* NW Curved Bridge: West Peninsula (140,145) -> Hibiscus Islet (205,130) -> Pirate Island (285,120) */}
        <path d="M 140 144 L 205 130 L 285 120" fill="none" stroke="#b45309" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M 140 144 L 205 130 L 285 120" fill="none" stroke="#fde68a" strokeWidth="1.5" strokeDasharray="5 5" opacity="0.7" />
        <ellipse cx="205" cy="130" rx="26" ry="20" fill="url(#sandGrad)" stroke="#fef9c3" strokeWidth="1.6" />
        <ellipse cx="205" cy="130" rx="15" ry="11" fill="url(#palmLandGrad)" />

        {/* SW Diagonal Bridge: West Peninsula (140,356) -> Basalt Islet (215,385) -> Obsidian Ring (285,405) */}
        <path d="M 142 358 L 215 385 L 285 405" fill="none" stroke="#b45309" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="215" cy="385" rx="26" ry="20" fill="#475569" stroke="#cbd5e1" strokeWidth="1.6" />

        {/* Central Lagoon Stilt Causeway: West Peninsula (150,250) -> V7 (230,250) -> Sandbar (395,250) -> Pearl Island (530,250) */}
        <rect x="150" y="241" width="380" height="18" rx="4" fill="#b45309" stroke="#fde68a" strokeWidth="1.6" />
        {/* V7 Diamond Tiki Fishing Platform right under Pin 7 (230, 250) */}
        <rect x="210" y="220" width="42" height="60" rx="8" fill="#d97706" stroke="#fef08a" strokeWidth="1.8" />
        {/* Mid-Lagoon Coral Sandbar Oasis (395, 250) */}
        <ellipse cx="395" cy="250" rx="36" ry="26" fill="url(#sandGrad)" stroke="#fef9c3" strokeWidth="1.8" />
        <ellipse cx="395" cy="250" rx="22" ry="14" fill="url(#palmLandGrad)" />

        {/* --- WEST TIKI HARBOR PENINSULA (x:40..162, y:140..362 — ⚓ 130,250) --- */}
        <path
          d="M 62 146 Q 112 132 152 152 Q 172 204 166 250 Q 172 298 152 348 Q 112 370 62 354 Q 36 308 38 250 Q 36 194 62 146 Z"
          fill="url(#sandGrad)"
          stroke="rgba(254, 249, 195, 0.84)"
          strokeWidth="2.4"
        />
        <path
          d="M 64 166 Q 94 156 108 184 Q 112 250 108 316 Q 94 344 64 334 Q 48 294 50 250 Q 48 206 64 166 Z"
          fill="url(#palmLandGrad)"
        />
        {/* Starfish Plaza right under Pin ⚓ (130, 250) */}
        <ellipse cx="128" cy="250" rx="26" ry="38" fill="#fef3c7" stroke="#f59e0b" strokeWidth="1.8" />
        {/* 4 Tiki & Resort Village Buildings lined along West Promenade */}
        <g stroke="#fef3c7" strokeWidth="1.2">
          <rect x="64" y="176" width="34" height="28" rx="5" fill="#9a3412" />
          <rect x="80" y="218" width="18" height="16" rx="3" fill="#b45309" />
          <rect x="64" y="248" width="34" height="24" rx="5" fill="#7e22ce" />
          <rect x="64" y="294" width="34" height="28" rx="5" fill="#0f766e" />
        </g>

        {/* --- V8: NORTH PIRATE ISLAND (x:270..450, y:80..172) & SUNKEN SHIPWRECK (412,152) --- */}
        <path
          d="M 274 126 Q 282 80 358 78 Q 436 82 448 116 Q 444 134 416 132 Q 394 132 384 154 Q 358 172 316 164 Q 272 156 274 126 Z"
          fill="url(#sandGrad)"
          stroke="#fef9c3"
          strokeWidth="2.2"
        />
        <ellipse cx="342" cy="118" rx="52" ry="26" fill="url(#palmLandGrad)" />
        {/* South Fishing Pier right under Pin 8 (350, 165) */}
        <rect x="330" y="150" width="40" height="32" rx="4" fill="#b45309" stroke="#fde68a" strokeWidth="1.6" />
        {/* Sunken Pirate Shipwreck in SE Emerald Cove at (412, 152) */}
        <g transform="translate(412 152) rotate(18)">
          <path d="M -22 4 Q 0 14 22 4 L 18 -6 Q 0 2 -18 -6 Z" fill="#78350f" stroke="#fde68a" strokeWidth="1.3" />
          <line x1="-3" y1="2" x2="-3" y2="-16" stroke="#fef3c7" strokeWidth="1.6" />
          <path d="M -3 -15 L 12 -10 L -3 -4 Z" fill="#1e293b" stroke="#f8fafc" strokeWidth="0.9" />
          <circle cx="14" cy="4" r="3" fill="#fbbf24" />
        </g>

        {/* --- V9: FAR EAST PEARL TEMPLE ISLAND (x:520..650, y:170..330 — Pin 9 at 565,250) --- */}
        <path
          d="M 530 212 Q 560 166 612 174 Q 656 196 650 250 Q 656 304 612 326 Q 560 334 530 288 Q 514 250 530 212 Z"
          fill="url(#sandGrad)"
          stroke="rgba(245, 208, 254, 0.85)"
          strokeWidth="2.2"
        />
        <ellipse cx="592" cy="250" rx="42" ry="52" fill="url(#palmLandGrad)" opacity="0.86" />
        <ellipse cx="592" cy="250" rx="34" ry="32" fill="#f5d0fe" opacity="0.65" stroke="#e879f9" strokeWidth="1.6" />
        {/* North & South Pearl Island Piers */}
        <rect x="560" y="160" width="22" height="22" rx="3" fill="#b45309" stroke="#f5d0fe" strokeWidth="1.3" />
        <rect x="560" y="318" width="22" height="22" rx="3" fill="#b45309" stroke="#f5d0fe" strokeWidth="1.3" />
        {/* Luminous Pearl Temple Shrine Dome at (600, 250) */}
        <circle cx="600" cy="250" r="16" fill="#a855f7" stroke="#fef08a" strokeWidth="1.6" />
        <circle cx="600" cy="248" r="8" fill="#f0f9ff" />

        {/* --- V10: SOUTH CRESCENT OBSIDIAN VOLCANO RING (x:270..510, y:380..465 — Pin 10 at 390,410) --- */}
        <path
          d="M 274 410 Q 288 380 318 390 Q 338 400 344 414 Q 390 426 436 414 Q 442 400 464 390 Q 496 382 510 412 Q 504 456 446 466 Q 390 472 334 466 Q 278 456 274 410 Z"
          fill="url(#obsidianGrad)"
          stroke="rgba(251, 146, 60, 0.72)"
          strokeWidth="2.2"
        />
        {/* Glowing Magma Cracks inside Obsidian Rim */}
        <g fill="none" stroke="#fb7185" strokeWidth="1.8" strokeLinecap="round" opacity="0.8">
          <path d="M 304 428 Q 328 442 356 444" />
          <path d="M 426 444 Q 456 440 482 424" />
        </g>
        {/* North-Pointing Volcanic Fishing Pier directly under Pin 10 (390, 410) */}
        <rect x="374" y="382" width="32" height="42" rx="4" fill="#92400e" stroke="#fb923c" strokeWidth="1.6" />
        <rect x="366" y="378" width="48" height="16" rx="4" fill="#b45309" stroke="#fde68a" strokeWidth="1.4" />
        <circle cx="445" cy="432" r="5" fill="#fb923c" />

        {/* Colorful Underwater Coral Clusters */}
        <g opacity="0.72">
          <circle cx="192" cy="212" r="8" fill="#fb7185" />
          <circle cx="272" cy="286" r="9" fill="#fbbf24" />
          <circle cx="316" cy="216" r="7" fill="#34d399" />
          <circle cx="496" cy="204" r="8" fill="#e879f9" />
          <circle cx="492" cy="292" r="9" fill="#22d3ee" />
          <circle cx="348" cy="356" r="7" fill="#fb7185" />
          <circle cx="432" cy="358" r="7" fill="#fb923c" />
        </g>

        {/* Dotted Golden Sailing Routes connecting V7, V8, V9, V10 */}
        <g fill="none" stroke="rgba(254, 240, 138, 0.56)" strokeWidth="2.2" strokeDasharray="7 7" strokeLinecap="round">
          <path d="M 232 238 Q 278 190 344 168" />
          <path d="M 360 168 Q 478 176 558 242" />
          <path d="M 558 260 Q 512 356 402 406" />
          <path d="M 232 262 Q 288 352 380 406" />
        </g>

        {/* Tropical Ocean Wave Sparkles */}
        <g fill="none" stroke="rgba(224, 242, 254, 0.36)" strokeWidth="1.8" strokeLinecap="round">
          <path d="M 68 82 Q 86 74 104 82 Q 122 90 140 82" />
          <path d="M 548 84 Q 566 76 584 84 Q 602 92 620 84" />
          <path d="M 588 438 Q 606 430 624 438 Q 642 446 660 438" />
        </g>

        {/* Nautical Compass Rose (SW Open Ocean — clear of all islands & pins) */}
        <g transform="translate(66 456)" opacity="0.84">
          <circle r="24" fill="rgba(15, 23, 42, 0.58)" stroke="rgba(253, 224, 71, 0.56)" strokeWidth="1.5" />
          <polygon points="0,-18 4.5,-3.5 0,-7 -4.5,-3.5" fill="#fde047" />
          <polygon points="0,18 4.5,3.5 0,7 -4.5,3.5" fill="#bae6fd" opacity="0.72" />
          <polygon points="18,0 3.5,4.5 7,0 3.5,-4.5" fill="#bae6fd" opacity="0.72" />
          <polygon points="-18,0 -3.5,4.5 -7,0 -3.5,-4.5" fill="#bae6fd" opacity="0.72" />
          <circle r="2.6" fill="#ffffff" />
        </g>
      </svg>
    );
  }

  // =========================================================================
  // 1. VỊNH THANH BÌNH (`lake` — Quần Đảo Ven Hồ · 6 Vùng V1–V6)
  // Pins: ⚓(350,102) · V1(350,190) · V2(135,208) · V3(350,298)
  //       V4(145,370) · V5(545,385) · V6(605,170)
  // =========================================================================
  return (
    <svg
      className="wmap-atlas-svg"
      viewBox="0 0 720 520"
      preserveAspectRatio="xMidYMid meet"
      aria-label="Hải đồ Vịnh Thanh Bình"
    >
      <defs>
        <linearGradient id="lakeLandBg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#166534" />
          <stop offset="50%" stopColor="#15803d" />
          <stop offset="100%" stopColor="#0f2f24" />
        </linearGradient>
        <linearGradient id="lakeWaterGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="46%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#1d4ed8" />
        </linearGradient>
        <radialGradient id="lakeLighthouseCone" cx="100%" cy="50%" r="100%">
          <stop offset="0%" stopColor="rgba(254, 240, 138, 0.52)" />
          <stop offset="100%" stopColor="rgba(254, 240, 138, 0)" />
        </radialGradient>
      </defs>

      {/* Lush Highland Perimeter */}
      <rect width="720" height="520" fill="url(#lakeLandBg)" />
      {/* Glacier NE Corner (V6) */}
      <path d="M 498 0 L 720 0 L 720 262 Q 618 250 568 188 Q 508 118 498 0 Z" fill="#e0f2fe" opacity="0.82" />
      {/* Golden Coral Sand SE Corner (V5) */}
      <path d="M 465 266 L 720 258 L 720 520 L 452 520 Q 472 390 465 266 Z" fill="#f59e0b" opacity="0.52" />
      {/* Twilight Mist Swamp SW Corner (V4) */}
      <path d="M 0 315 Q 192 310 236 376 L 246 520 L 0 520 Z" fill="#581c87" opacity="0.56" />

      {/* Organic Crescent Lake Basin */}
      <path
        d="M 72 146 Q 210 128 352 120 Q 496 130 582 96 Q 644 106 642 254 Q 596 332 622 426 Q 486 458 352 446 Q 212 456 82 434 Q 58 318 72 146 Z"
        fill="url(#lakeWaterGrad)"
        stroke="rgba(186, 230, 253, 0.62)"
        strokeWidth="3"
      />

      {/* 6 Distinct Water Biome Washes */}
      <ellipse cx="140" cy="212" rx="78" ry="56" fill="rgba(16, 185, 129, 0.34)" />
      <ellipse cx="350" cy="318" rx="108" ry="74" fill="rgba(30, 58, 138, 0.36)" />
      <ellipse cx="146" cy="380" rx="84" ry="58" fill="rgba(168, 85, 247, 0.36)" />
      <ellipse cx="542" cy="378" rx="82" ry="58" fill="rgba(20, 184, 166, 0.42)" />
      <ellipse cx="596" cy="158" rx="68" ry="62" fill="rgba(186, 230, 253, 0.42)" />

      {/* --- VILLAGE CRESCENT PLAZA & 4 STUDIO COTTAGES (⚓ 350,102) --- */}
      <path d="M 214 92 Q 350 72 486 94 Q 474 118 350 112 Q 226 118 214 92 Z" fill="#fde68a" opacity="0.92" />
      <circle cx="350" cy="98" r="14" fill="rgba(56, 189, 248, 0.35)" stroke="#d97706" strokeWidth="1.4" />
      <g stroke="#fef3c7" strokeWidth="1.2">
        <rect x="232" y="58" width="36" height="24" rx="4" fill="#b45309" />
        <rect x="340" y="56" width="20" height="18" rx="3" fill="#d97706" />
        <rect x="422" y="58" width="36" height="24" rx="4" fill="#be185d" />
      </g>

      {/* --- V1: CENTRAL T-PIER & TWIN VILLAGE PIERS (Pin 1 at 350, 190) --- */}
      <rect x="218" y="120" width="22" height="42" rx="3" fill="#b45309" stroke="#fde68a" strokeWidth="1.2" />
      <rect x="460" y="120" width="22" height="42" rx="3" fill="#b45309" stroke="#fde68a" strokeWidth="1.2" />
      <rect x="334" y="112" width="32" height="78" rx="4" fill="#b45309" stroke="#fef08a" strokeWidth="1.6" />
      <rect x="294" y="178" width="112" height="22" rx="4" fill="#d97706" stroke="#fef08a" strokeWidth="1.6" />

      {/* --- V2: LOTUS TEA ISLAND + WEST STONE ARCH BRIDGE (Pin 2 at 135, 208) --- */}
      <rect x="42" y="200" width="62" height="20" rx="4" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="1.5" />
      <ellipse cx="130" cy="215" rx="38" ry="30" fill="#10b981" stroke="#fbcfe8" strokeWidth="2" />
      <rect x="150" y="200" width="36" height="20" rx="3" fill="#b45309" stroke="#fde68a" strokeWidth="1.3" />
      <polygon points="130,220 144,234 116,234" fill="#ec4899" stroke="#fef08a" strokeWidth="1.2" />
      <g fill="#f472b6" opacity="0.85">
        <circle cx="102" cy="172" r="4" />
        <circle cx="168" cy="176" r="4" />
        <circle cx="192" cy="242" r="4.2" />
        <circle cx="108" cy="264" r="4" />
      </g>

      {/* --- V3: CENTRAL JADE ISLAND + SOUTH STONE ARCH BRIDGE (Pin 3 at 350, 298) --- */}
      <rect x="340" y="372" width="20" height="72" rx="4" fill="#cbd5e1" stroke="#f8fafc" strokeWidth="1.5" />
      <rect x="336" y="246" width="28" height="42" rx="3" fill="#b45309" stroke="#fde68a" strokeWidth="1.4" />
      <rect x="322" y="240" width="56" height="16" rx="3" fill="#d97706" stroke="#fef08a" strokeWidth="1.4" />
      <rect x="406" y="310" width="26" height="20" rx="3" fill="#b45309" stroke="#fde68a" strokeWidth="1.3" />
      <ellipse cx="350" cy="324" rx="60" ry="44" fill="#10b981" stroke="#a7f3d0" strokeWidth="2.4" />
      <ellipse cx="350" cy="324" rx="26" ry="18" fill="#fde68a" opacity="0.72" />
      <circle cx="350" cy="322" r="5" fill="#f97316" />
      <circle cx="306" cy="304" r="9" fill="#f472b6" opacity="0.86" />
      <circle cx="394" cy="304" r="9" fill="#f472b6" opacity="0.86" />

      {/* --- V4: SW FIREFLIES MIST BOARDWALK (Pin 4 at 145, 370) --- */}
      <path
        d="M 54 386 L 110 386 L 128 370 L 172 368"
        fill="none"
        stroke="#92400e"
        strokeWidth="16"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g fill="#fde047" opacity="0.9">
        <circle cx="102" cy="356" r="2.6" />
        <circle cx="164" cy="346" r="3" />
        <circle cx="144" cy="404" r="2.6" />
        <circle cx="188" cy="392" r="2.2" />
      </g>

      {/* --- V5: SE CORAL PIER & LIGHTHOUSE ON SAND CAPE (Pin 5 at 545, 385) --- */}
      <rect x="522" y="372" width="72" height="24" rx="4" fill="#d97706" stroke="#fef08a" strokeWidth="1.5" />
      {/* Coral Reef Dots */}
      <g opacity="0.78">
        <circle cx="496" cy="336" r="6" fill="#fb7185" />
        <circle cx="510" cy="410" r="6" fill="#fbbf24" />
        <circle cx="560" cy="348" r="5.5" fill="#2dd4bf" />
      </g>
      {/* Lighthouse at (625, 350) + Beacon Light */}
      <polygon points="622,334 548,308 548,360" fill="url(#lakeLighthouseCone)" opacity="0.65" />
      <rect x="617" y="330" width="14" height="28" rx="3" fill="#f8fafc" stroke="#ef4444" strokeWidth="1.6" />
      <circle cx="624" cy="328" r="5" fill="#fde047" />

      {/* --- V6: NE ICE WATERFALL (610, 90) & GLACIER PIER (Pin 6 at 605, 170) --- */}
      <rect x="580" y="152" width="72" height="26" rx="4" fill="#92674a" stroke="#e0f2fe" strokeWidth="1.5" />
      <rect x="584" y="48" width="52" height="44" rx="6" fill="#64748b" stroke="#e0f2fe" strokeWidth="1.4" />
      <path d="M 598 60 L 622 60 L 626 100 L 594 100 Z" fill="#7dd3fc" opacity="0.9" />
      <ellipse cx="610" cy="102" rx="22" ry="9" fill="#e0f2fe" opacity="0.86" />
      <polygon points="560,82 568,62 576,82" fill="#38bdf8" stroke="#f0f9ff" strokeWidth="1" />
      <polygon points="640,114 648,94 656,114" fill="#67e8f9" stroke="#f0f9ff" strokeWidth="1" />

      {/* Dotted Boat Lanes connecting V1–V6 */}
      <g fill="none" stroke="rgba(224, 242, 254, 0.52)" strokeWidth="2.2" strokeDasharray="6 6" strokeLinecap="round">
        <path d="M 350 190 Q 245 198 140 208" />
        <path d="M 350 190 L 350 294" />
        <path d="M 350 300 Q 242 340 150 370" />
        <path d="M 350 300 Q 452 346 542 384" />
        <path d="M 350 190 Q 480 175 602 170" />
      </g>

      {/* Compass Rose (SE Corner — clear of all pins) */}
      <g transform="translate(658 464)" opacity="0.84">
        <circle r="24" fill="rgba(15, 23, 42, 0.62)" stroke="rgba(125, 211, 252, 0.56)" strokeWidth="1.5" />
        <polygon points="0,-18 4.5,-3.5 0,-7 -4.5,-3.5" fill="#fde047" />
        <polygon points="0,18 4.5,3.5 0,7 -4.5,3.5" fill="#bae6fd" opacity="0.74" />
        <polygon points="18,0 3.5,4.5 7,0 3.5,-4.5" fill="#bae6fd" opacity="0.74" />
        <polygon points="-18,0 -3.5,4.5 -7,0 -3.5,-4.5" fill="#bae6fd" opacity="0.74" />
        <circle r="2.6" fill="#ffffff" />
      </g>
    </svg>
  );
}

const WORLD_MAP_ATLAS_CSS = `
.wmap-switcher {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  padding: 6px;
  border-radius: 18px;
  background: rgba(15, 23, 42, 0.68);
  border: 1px solid rgba(255, 255, 255, 0.14);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
}

.wmap-dest-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 9px;
  border-radius: 14px;
  border: 1px solid transparent;
  background: rgba(30, 41, 59, 0.36);
  color: #cbd5e1;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  transition: transform 0.14s ease, border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease;
}

.wmap-dest-btn:hover:not(.on) {
  background: rgba(51, 65, 85, 0.52);
  border-color: rgba(255, 255, 255, 0.16);
  color: #ffffff;
}

.wmap-dest-btn.lake.on {
  background: linear-gradient(135deg, rgba(14, 165, 233, 0.28), rgba(20, 184, 166, 0.24));
  border-color: rgba(56, 189, 248, 0.62);
  color: #ffffff;
  box-shadow: 0 10px 26px rgba(14, 165, 233, 0.22), inset 0 1px 0 rgba(255, 255, 255, 0.22);
}

.wmap-dest-btn.coral.on {
  background: linear-gradient(135deg, rgba(249, 115, 22, 0.28), rgba(236, 72, 153, 0.22), rgba(20, 184, 166, 0.22));
  border-color: rgba(251, 146, 60, 0.68);
  color: #ffffff;
  box-shadow: 0 10px 26px rgba(249, 115, 22, 0.22), inset 0 1px 0 rgba(254, 215, 170, 0.28);
}

.wmap-dest-btn.lantern.on {
  background: linear-gradient(135deg, rgba(220, 38, 38, 0.28), rgba(245, 158, 11, 0.26), rgba(13, 148, 136, 0.24));
  border-color: rgba(251, 191, 36, 0.72);
  color: #ffffff;
  box-shadow: 0 10px 26px rgba(245, 158, 11, 0.24), inset 0 1px 0 rgba(254, 240, 138, 0.32);
}

.wmap-dest-btn.aurora.on {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.28), rgba(6, 182, 212, 0.24), rgba(139, 92, 246, 0.3));
  border-color: rgba(52, 211, 153, 0.72);
  color: #ffffff;
  box-shadow: 0 10px 26px rgba(16, 185, 129, 0.24), 0 0 18px rgba(139, 92, 246, 0.2), inset 0 1px 0 rgba(167, 243, 208, 0.34);
}

.wmap-dest-ico {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  font-size: 19px;
  background: rgba(15, 23, 42, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.14);
  flex-shrink: 0;
}

.wmap-dest-copy {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.wmap-dest-head {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-wrap: wrap;
}

.wmap-dest-head b {
  font-size: 12.2px;
  font-weight: 800;
  color: #f8fafc;
  line-height: 1.2;
}

.wmap-dest-subrow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  min-width: 0;
}

.wmap-dest-copy small {
  font-size: 10px;
  color: #94a3b8;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.wmap-dest-btn.on .wmap-dest-copy small {
  color: #e2e8f0;
}

.wmap-dest-dex {
  font-size: 9.8px;
  font-weight: 800;
  color: #7dd3fc;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}

.wmap-dest-prog {
  display: block;
  width: 100%;
  height: 3px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.54);
  overflow: hidden;
}

.wmap-dest-prog i {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #38bdf8, #2dd4bf);
}
.wmap-dest-btn.coral .wmap-dest-prog i { background: linear-gradient(90deg, #fb923c, #f472b6); }
.wmap-dest-btn.lantern .wmap-dest-prog i { background: linear-gradient(90deg, #ef4444, #fbbf24); }
.wmap-dest-btn.aurora .wmap-dest-prog i { background: linear-gradient(90deg, #34d399, #22d3ee, #a78bfa); }

/* --- ⏳ HÀNG THẾ GIỚI KHUNG GIỜ ĐẶC BIỆT (V19–V22) --- */
.wmap-timed-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 8px;
  padding: 7px 9px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(46, 18, 42, 0.72), rgba(15, 23, 52, 0.78));
  border: 1px solid rgba(251, 191, 36, 0.28);
  box-shadow: 0 8px 24px rgba(2, 6, 23, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.10);
}
.wmap-timed-label {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex-shrink: 0;
  padding-right: 8px;
  border-right: 1px solid rgba(255, 255, 255, 0.12);
}
.wmap-timed-label span {
  font-size: 11px;
  font-weight: 900;
  color: #fde68a;
  white-space: nowrap;
}
.wmap-timed-label small {
  font-size: 9.5px;
  color: #cbd5e1;
  white-space: nowrap;
}
.wmap-timed-row {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.wmap-timed-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border-radius: 13px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  background: rgba(15, 23, 42, 0.56);
  color: #cbd5e1;
  text-align: left;
  cursor: pointer;
  min-width: 0;
  transition: transform 0.14s ease, border-color 0.16s ease, background 0.16s ease, box-shadow 0.16s ease;
}
.wmap-timed-btn:hover:not(.on) {
  border-color: rgba(255, 255, 255, 0.24);
  background: rgba(30, 41, 59, 0.66);
  color: #ffffff;
}
.wmap-timed-btn.sunset.on {
  background: linear-gradient(135deg, rgba(251, 146, 60, 0.30), rgba(244, 114, 182, 0.26), rgba(168, 85, 247, 0.22));
  border-color: rgba(253, 186, 116, 0.78);
  color: #ffffff;
  box-shadow: 0 8px 24px rgba(249, 115, 22, 0.26), inset 0 1px 0 rgba(254, 243, 199, 0.34);
}
.wmap-timed-btn.starfall.on {
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.34), rgba(168, 85, 247, 0.28), rgba(6, 182, 212, 0.26));
  border-color: rgba(165, 243, 252, 0.78);
  color: #ffffff;
  box-shadow: 0 8px 24px rgba(99, 102, 241, 0.30), inset 0 1px 0 rgba(207, 250, 254, 0.34);
}
.wmap-timed-btn.sunset .wmap-dest-prog i { background: linear-gradient(90deg, #fbbf24, #fb7185, #c084fc); }
.wmap-timed-btn.starfall .wmap-dest-prog i { background: linear-gradient(90deg, #22d3ee, #818cf8, #e879f9); }
.wmap-timed-range {
  font-size: 9.5px;
  font-weight: 800;
  padding: 1px 5.5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.10);
  color: #e2e8f0;
}
.wmap-timed-status-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
}
.wmap-time-pill {
  font-size: 9.6px;
  font-weight: 800;
  padding: 1.5px 6px;
  border-radius: 999px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-variant-numeric: tabular-nums;
}
.wmap-time-pill.open {
  background: rgba(16, 185, 129, 0.22);
  border: 1px solid rgba(52, 211, 153, 0.56);
  color: #6ee7b7;
}
.wmap-time-pill.pass {
  background: rgba(245, 158, 11, 0.24);
  border: 1px solid rgba(251, 191, 36, 0.62);
  color: #fde68a;
}
.wmap-time-pill.locked {
  background: rgba(15, 23, 42, 0.68);
  border: 1px solid rgba(148, 163, 184, 0.34);
  color: #cbd5e1;
}

.wmap-dest-pill {
  font-size: 9px;
  font-weight: 800;
  padding: 1.5px 5.5px;
  border-radius: 999px;
  line-height: 1.25;
}

.wmap-dest-pill.here {
  background: rgba(16, 185, 129, 0.22);
  border: 1px solid rgba(52, 211, 153, 0.52);
  color: #6ee7b7;
}

.wmap-dest-pill.new {
  background: linear-gradient(135deg, #34d399, #22d3ee, #a78bfa);
  color: #041524;
  box-shadow: 0 0 14px rgba(52, 211, 153, 0.58), 0 0 10px rgba(167, 139, 250, 0.44);
  animation: wmapNewGlow 1.9s ease-in-out infinite;
}

.wmap-dest-pill.frenzy {
  background: rgba(251, 191, 36, 0.22);
  border: 1px solid rgba(251, 191, 36, 0.58);
  color: #fde68a;
}

@keyframes wmapNewGlow {
  0%, 100% { filter: brightness(1); transform: scale(1); }
  50% { filter: brightness(1.14); transform: scale(1.05); }
}

.wmap-info-card.is-coral {
  background:
    radial-gradient(ellipse at 90% 0%, rgba(251, 146, 60, 0.16), transparent 58%),
    var(--glass-card, rgba(30, 41, 59, 0.56));
  border-color: rgba(251, 146, 60, 0.34);
}

.wmap-info-card.is-lantern {
  background:
    radial-gradient(ellipse at 90% 0%, rgba(245, 158, 11, 0.18), transparent 56%),
    radial-gradient(ellipse at 10% 100%, rgba(220, 38, 38, 0.14), transparent 56%),
    var(--glass-card, rgba(30, 41, 59, 0.58));
  border-color: rgba(251, 191, 36, 0.42);
}

.wmap-info-card.is-aurora {
  background:
    radial-gradient(ellipse at 88% 0%, rgba(52, 211, 153, 0.2), transparent 56%),
    radial-gradient(ellipse at 12% 100%, rgba(139, 92, 246, 0.18), transparent 56%),
    var(--glass-card, rgba(15, 23, 42, 0.66));
  border-color: rgba(52, 211, 153, 0.44);
}
.wmap-info-card.is-sunset {
  background:
    radial-gradient(ellipse at 90% 0%, rgba(251, 191, 36, 0.22), transparent 56%),
    radial-gradient(ellipse at 10% 100%, rgba(244, 114, 182, 0.20), transparent 58%),
    var(--glass-card, rgba(34, 16, 36, 0.70));
  border-color: rgba(251, 146, 60, 0.52);
}
.wmap-info-card.is-starfall {
  background:
    radial-gradient(ellipse at 90% 0%, rgba(34, 211, 238, 0.22), transparent 56%),
    radial-gradient(ellipse at 10% 100%, rgba(192, 132, 252, 0.22), transparent 58%),
    var(--glass-card, rgba(10, 12, 40, 0.76));
  border-color: rgba(129, 140, 248, 0.56);
}

.wmap-tag-pill.coral {
  background: rgba(249, 115, 22, 0.18);
  border-color: rgba(251, 146, 60, 0.45);
  color: #fed7aa;
}

.wmap-tag-pill.lantern {
  background: linear-gradient(135deg, rgba(220, 38, 38, 0.24), rgba(245, 158, 11, 0.22));
  border-color: rgba(251, 191, 36, 0.52);
  color: #fef08a;
}

.wmap-tag-pill.aurora {
  background: linear-gradient(135deg, rgba(16, 185, 129, 0.24), rgba(139, 92, 246, 0.26));
  border-color: rgba(52, 211, 153, 0.54);
  color: #a7f3d0;
}
.wmap-tag-pill.sunset {
  background: linear-gradient(135deg, rgba(249, 115, 22, 0.26), rgba(236, 72, 153, 0.24));
  border-color: rgba(253, 186, 116, 0.62);
  color: #fef08a;
}
.wmap-tag-pill.starfall {
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.30), rgba(34, 211, 238, 0.24));
  border-color: rgba(165, 243, 252, 0.58);
  color: #c7d2fe;
}

.wmap-portal-box {
  padding: 9px 10px;
  border-radius: 13px;
  background: rgba(15, 23, 42, 0.62);
  border: 1px solid rgba(255, 255, 255, 0.14);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.wmap-portal-box.is-sunset {
  border-color: rgba(251, 146, 60, 0.44);
  background: linear-gradient(135deg, rgba(67, 20, 44, 0.52), rgba(15, 23, 42, 0.68));
}
.wmap-portal-box.is-starfall {
  border-color: rgba(129, 140, 248, 0.48);
  background: linear-gradient(135deg, rgba(30, 27, 75, 0.62), rgba(12, 18, 46, 0.72));
}
.wmap-portal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
}
.wmap-portal-head em {
  font-style: normal;
  font-size: 10.5px;
  font-weight: 800;
  color: #fef08a;
}
.wmap-portal-badge {
  font-size: 10px;
  font-weight: 900;
  padding: 2px 7px;
  border-radius: 999px;
  font-variant-numeric: tabular-nums;
}
.wmap-portal-badge.open {
  background: rgba(16, 185, 129, 0.24);
  border: 1px solid rgba(52, 211, 153, 0.62);
  color: #6ee7b7;
}
.wmap-portal-badge.pass {
  background: rgba(245, 158, 11, 0.24);
  border: 1px solid rgba(251, 191, 36, 0.65);
  color: #fde68a;
}
.wmap-portal-badge.locked {
  background: rgba(15, 23, 42, 0.76);
  border: 1px solid rgba(148, 163, 184, 0.42);
  color: #e2e8f0;
}
.wmap-portal-sched {
  font-size: 10.5px;
  color: #cbd5e1;
  line-height: 1.35;
}
.wmap-portal-sched b {
  color: #f8fafc;
}
.wmap-portal-buffs {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.wmap-portal-buffs span {
  font-size: 9.8px;
  font-weight: 800;
  padding: 2px 6.5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.12);
  color: #fef3c7;
}
.wmap-pass-actions {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 2px;
}
.wmap-pass-buy-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}
.wmap-pass-btn {
  font-weight: 800;
  font-size: 11px;
  border-radius: 10px;
}
.wmap-pass-btn.free {
  background: linear-gradient(135deg, #10b981, #06b6d4);
  border: 1px solid rgba(167, 243, 208, 0.72);
  color: #022c22;
}
.wmap-pass-btn.gold {
  background: rgba(245, 158, 11, 0.22);
  border: 1px solid rgba(251, 191, 36, 0.56);
  color: #fef08a;
}
.wmap-pass-btn.shell {
  background: rgba(56, 189, 248, 0.20);
  border: 1px solid rgba(125, 211, 252, 0.54);
  color: #bae6fd;
}
.wmap-pass-btn:disabled,
.wmap-sail-btn:disabled {
  opacity: 0.46;
  cursor: not-allowed;
  filter: grayscale(0.25);
  box-shadow: none;
  transform: none;
}

.wmap-frenzy-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
}
.wmap-frenzy-mini-btn {
  flex: 1;
  border-radius: 8px;
  padding: 4.5px 8px;
  font: inherit;
  font-size: 10.5px;
  font-weight: 800;
  cursor: pointer;
  border: 1px solid transparent;
  transition: filter 0.14s ease, transform 0.12s ease;
}
.wmap-frenzy-mini-btn.ghost {
  background: rgba(15, 23, 42, 0.72);
  border-color: rgba(251, 191, 36, 0.42);
  color: #fde68a;
}
.wmap-frenzy-mini-btn.go {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #1c1004;
}
.wmap-frenzy-mini-btn:hover {
  filter: brightness(1.08);
  transform: translateY(-1px);
}

.wmap-frenzy-note {
  width: 100%;
  text-align: left;
  padding: 8px 10px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.18), rgba(249, 115, 22, 0.14));
  border: 1px solid rgba(251, 191, 36, 0.48);
  font-size: 11px;
  color: #fef3c7;
  display: flex;
  flex-direction: column;
  gap: 3px;
  cursor: pointer;
  transition: transform 0.14s ease, border-color 0.15s ease, background 0.15s ease;
}

.wmap-frenzy-note.is-remote {
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.66), rgba(251, 191, 36, 0.14));
  border-color: rgba(251, 191, 36, 0.36);
}

.wmap-frenzy-note:hover {
  transform: translateY(-1px);
  border-color: rgba(253, 224, 71, 0.8);
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.26), rgba(249, 115, 22, 0.2));
}

.wmap-frenzy-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.wmap-frenzy-cd {
  font-style: normal;
  font-size: 10px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.48);
  color: #fde68a;
  font-variant-numeric: tabular-nums;
}

.wmap-frenzy-note b {
  color: #fde047;
  font-size: 11.8px;
}

.wmap-rod-hint {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 9px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.56);
  border: 1px solid rgba(255, 255, 255, 0.08);
  font-size: 10.8px;
  color: #94a3b8;
  min-width: 0;
}

.wmap-rod-hint b {
  color: #f1f5f9;
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  flex: 1;
}

.wmap-rarity-tag {
  font-style: normal;
  font-size: 9px;
  font-weight: 900;
  padding: 1.5px 5.5px;
  border-radius: 6px;
  flex-shrink: 0;
  background: rgba(148, 163, 184, 0.2);
  color: #e2e8f0;
}
.wmap-rarity-tag.r-r { background: rgba(59, 130, 246, 0.25); color: #93c5fd; }
.wmap-rarity-tag.r-sr { background: rgba(168, 85, 247, 0.28); color: #d8b4fe; }
.wmap-rarity-tag.r-ssr { background: rgba(245, 158, 11, 0.28); color: #fde68a; }
.wmap-rarity-tag.r-ur { background: rgba(239, 68, 68, 0.28); color: #fca5a5; }
.wmap-rarity-tag.r-mythic { background: linear-gradient(135deg, #ec4899, #8b5cf6); color: #ffffff; }

.wmap-sail-btn {
  margin-top: 2px;
  padding: 10px 14px;
  border-radius: 13px;
  border: 1px solid rgba(254, 240, 138, 0.62);
  background: linear-gradient(135deg, #fbbf24 0%, #f97316 55%, #ec4899 100%);
  color: #ffffff;
  font-weight: 900;
  font-size: 13.5px;
  text-shadow: 0 1px 2px rgba(2, 6, 23, 0.45);
  box-shadow: 0 10px 26px rgba(249, 115, 22, 0.38), inset 0 1px 0 rgba(255, 255, 255, 0.42);
  transition: transform 0.14s ease, filter 0.15s ease, box-shadow 0.16s ease;
}

.wmap-sail-btn:hover {
  transform: translateY(-1px);
  filter: brightness(1.07);
  box-shadow: 0 14px 30px rgba(249, 115, 22, 0.48);
}

.wmap-sail-btn.lantern-sail {
  border-color: rgba(254, 240, 138, 0.72);
  background: linear-gradient(135deg, #dc2626 0%, #f59e0b 55%, #fbbf24 100%);
  box-shadow: 0 10px 26px rgba(220, 38, 38, 0.36), inset 0 1px 0 rgba(254, 249, 195, 0.48);
}

.wmap-sail-btn.lantern-sail:hover {
  box-shadow: 0 14px 30px rgba(245, 158, 11, 0.48);
}

.wmap-sail-btn.aurora-sail {
  border-color: rgba(167, 243, 208, 0.74);
  background: linear-gradient(135deg, #10b981 0%, #06b6d4 48%, #8b5cf6 100%);
  box-shadow: 0 10px 26px rgba(16, 185, 129, 0.34), 0 0 22px rgba(139, 92, 246, 0.28), inset 0 1px 0 rgba(209, 250, 229, 0.48);
}

.wmap-sail-btn.aurora-sail:hover {
  box-shadow: 0 14px 32px rgba(16, 185, 129, 0.44), 0 0 26px rgba(139, 92, 246, 0.36);
}
.wmap-sail-btn.sunset-sail {
  border-color: rgba(254, 240, 138, 0.78);
  background: linear-gradient(135deg, #f59e0b 0%, #fb7185 52%, #a855f7 100%);
  box-shadow: 0 10px 26px rgba(244, 114, 182, 0.38), inset 0 1px 0 rgba(255, 250, 220, 0.48);
}
.wmap-sail-btn.starfall-sail {
  border-color: rgba(165, 243, 252, 0.78);
  background: linear-gradient(135deg, #06b6d4 0%, #6366f1 50%, #c026d3 100%);
  box-shadow: 0 10px 26px rgba(99, 102, 241, 0.42), inset 0 1px 0 rgba(207, 250, 254, 0.48);
}
.wmap-sail-btn.locked-sail {
  border-color: rgba(167, 243, 208, 0.58);
  background: linear-gradient(135deg, #0f766e 0%, #0284c7 100%);
  box-shadow: 0 8px 22px rgba(14, 116, 144, 0.32);
}

.wmap-mode-badge.locked {
  background: rgba(15, 23, 42, 0.84);
  border: 1px solid rgba(251, 191, 36, 0.56);
  color: #fde68a;
}

.wmap-pin.sunset-pin {
  background: linear-gradient(135deg, #f59e0b, #fb7185);
  border-color: #fef3c7;
  box-shadow: 0 4px 12px rgba(2, 8, 23, 0.52), 0 0 16px rgba(251, 146, 60, 0.72);
}
.wmap-pin.starfall-pin {
  background: linear-gradient(135deg, #06b6d4, #6366f1, #d946ef);
  border-color: #cffafe;
  box-shadow: 0 4px 12px rgba(2, 8, 23, 0.58), 0 0 16px rgba(34, 211, 238, 0.68), 0 0 12px rgba(217, 70, 239, 0.48);
}
.wmap-pin.is-locked-pin {
  opacity: 0.84;
}
.wmap-pin-tip em.locked-tip {
  background: rgba(248, 113, 113, 0.25);
  color: #fecaca;
}
.wmap-timed-zone-pill {
  font-size: 9.8px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(168, 85, 247, 0.22);
  border: 1px solid rgba(192, 132, 252, 0.52);
  color: #e9d5ff;
}

.wmap-atlas-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
}

.wmap-mode-badge {
  position: absolute;
  top: 10px;
  left: 10px;
  z-index: 5;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 800;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  pointer-events: none;
}

.wmap-mode-badge.live {
  background: rgba(15, 23, 42, 0.74);
  border: 1px solid rgba(56, 189, 248, 0.48);
  color: #bae6fd;
}

.wmap-mode-badge.atlas {
  background: rgba(15, 23, 42, 0.78);
  border: 1px solid rgba(251, 191, 36, 0.52);
  color: #fde68a;
}

.wmap-pin.coral-pin {
  background: linear-gradient(135deg, #f97316, #ec4899);
  box-shadow: 0 4px 12px rgba(2, 8, 23, 0.48), 0 0 14px rgba(249, 115, 22, 0.62);
}

.wmap-pin.lantern-pin {
  background: linear-gradient(135deg, #dc2626, #f59e0b);
  border-color: #fef08a;
  box-shadow: 0 4px 12px rgba(2, 8, 23, 0.52), 0 0 16px rgba(245, 158, 11, 0.68);
}

.wmap-pin.aurora-pin {
  background: linear-gradient(135deg, #10b981, #06b6d4, #8b5cf6);
  border-color: #a7f3d0;
  box-shadow: 0 4px 12px rgba(2, 8, 23, 0.56), 0 0 16px rgba(52, 211, 153, 0.65), 0 0 10px rgba(139, 92, 246, 0.45);
}

.wmap-pin-num.two-digit {
  font-size: 11px;
  letter-spacing: -0.04em;
}

.wmap-pin.frenzy {
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #1c1004;
  border-color: #fef9c3;
  box-shadow: 0 0 0 5px rgba(251, 191, 36, 0.42), 0 0 18px rgba(245, 158, 11, 0.88);
  animation: wmapPinPulse 1.7s ease-in-out infinite;
}

@keyframes wmapPinPulse {
  0%, 100% { box-shadow: 0 0 0 4px rgba(251, 191, 36, 0.42), 0 0 16px rgba(245, 158, 11, 0.85); }
  50% { box-shadow: 0 0 0 8px rgba(251, 191, 36, 0.16), 0 0 24px rgba(253, 224, 71, 0.96); }
}

.wmap-pin.hovered {
  z-index: 12;
}

.wmap-pin-tip {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  width: max-content;
  max-width: min(228px, 68vw);
  white-space: normal;
  text-align: left;
  line-height: 1.25;
  padding: 5px 9px;
  border-radius: 10px;
  background: rgba(8, 15, 34, 0.94);
  border: 1px solid rgba(125, 211, 252, 0.48);
  box-shadow: 0 10px 26px rgba(2, 6, 23, 0.72);
  color: #f8fafc;
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 5px;
  pointer-events: none;
  z-index: 20;
}
.wmap-pin-tip.above {
  bottom: calc(100% + 8px);
}
.wmap-pin-tip.below {
  top: calc(100% + 8px);
}
.wmap-pin-tip.align-left {
  left: -4px;
  transform: none;
}
.wmap-pin-tip.align-right {
  left: auto;
  right: -4px;
  transform: none;
}
.wmap-pin-tip em {
  font-style: normal;
  font-size: 9.5px;
  font-weight: 900;
  padding: 1px 5.5px;
  border-radius: 999px;
  background: linear-gradient(135deg, #fde047, #f59e0b);
  color: #1c1004;
}
.wmap-pin-tip em.apex-tip {
  background: linear-gradient(135deg, #fb7185, #f59e0b);
  color: #fffbeb;
}

/* Live Overlay Pins: 🗺️ Kho Báu & 🐋 Xoáy Thủy Quái */
.wmap-live-pin {
  width: 26px;
  height: 26px;
  z-index: 8;
  font-size: 13px;
}
.wmap-live-pin.treasure-pin {
  background: linear-gradient(135deg, #fde047, #d97706);
  border: 2px dashed #fef9c3;
  box-shadow: 0 0 0 4px rgba(250, 204, 21, 0.34), 0 0 16px rgba(245, 158, 11, 0.85);
  animation: wmapTreasurePulse 1.8s ease-in-out infinite;
}
.wmap-live-pin.apex-pin {
  background: linear-gradient(135deg, #e11d48, #f59e0b);
  border: 2px solid #fef08a;
  box-shadow: 0 0 0 5px rgba(244, 63, 94, 0.42), 0 0 20px rgba(251, 191, 36, 0.85);
  animation: wmapApexPulse 1.35s ease-in-out infinite;
}
@keyframes wmapTreasurePulse {
  0%, 100% { box-shadow: 0 0 0 3px rgba(250, 204, 21, 0.36), 0 0 14px rgba(245, 158, 11, 0.78); }
  50% { box-shadow: 0 0 0 7px rgba(250, 204, 21, 0.14), 0 0 22px rgba(253, 224, 71, 0.96); }
}
@keyframes wmapApexPulse {
  0%, 100% { box-shadow: 0 0 0 4px rgba(244, 63, 94, 0.48), 0 0 18px rgba(251, 191, 36, 0.82); }
  50% { box-shadow: 0 0 0 9px rgba(244, 63, 94, 0.18), 0 0 28px rgba(244, 63, 94, 0.98); }
}

/* World Intel Strips: ⭐ Thông Thạo Thế Giới & 🔥 Cá Hot 2 Giờ */
.wmap-world-intel {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 10px;
}
.wmap-mastery-strip,
.wmap-hot-strip {
  padding: 10px 12px;
  border-radius: 15px;
  background: linear-gradient(155deg, rgba(14, 23, 44, 0.86), rgba(8, 13, 28, 0.92));
  border: 1px solid rgba(251, 191, 36, 0.24);
  box-shadow: 0 8px 22px rgba(2, 6, 23, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}
.wmap-hot-strip {
  border-color: rgba(251, 146, 60, 0.32);
  background:
    radial-gradient(ellipse at 92% 0%, rgba(249, 115, 22, 0.15), transparent 55%),
    linear-gradient(155deg, rgba(18, 22, 42, 0.88), rgba(10, 13, 28, 0.94));
}
.wmap-intel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.wmap-intel-title {
  display: flex;
  align-items: baseline;
  gap: 6px;
  flex-wrap: wrap;
  min-width: 0;
}
.wmap-intel-title span {
  font-size: 12px;
  font-weight: 900;
  color: #fef3c7;
}
.wmap-intel-title b {
  font-size: 11.5px;
  font-weight: 900;
  color: #fde047;
  font-variant-numeric: tabular-nums;
}
.wmap-hot-sub {
  font-size: 10.2px;
  color: #fdba74;
  font-weight: 700;
}
.wmap-hot-timer {
  font-size: 10.2px;
  font-weight: 900;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(251, 146, 60, 0.44);
  color: #fed7aa;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.wmap-bottles-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  border-radius: 999px;
  background: rgba(56, 189, 248, 0.16);
  border: 1px solid rgba(125, 211, 252, 0.44);
  color: #e0f2fe;
  font: inherit;
  font-size: 10.5px;
  font-weight: 800;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.14s ease, transform 0.12s ease;
}
.wmap-bottles-btn:hover {
  background: rgba(56, 189, 248, 0.28);
  transform: translateY(-1px);
}
.wmap-bottles-btn.has-claim {
  background: linear-gradient(135deg, rgba(251, 191, 36, 0.28), rgba(245, 158, 11, 0.24));
  border-color: rgba(253, 224, 71, 0.76);
  color: #fef08a;
}
.wmap-bottles-btn em {
  font-style: normal;
  padding: 0 5px;
  border-radius: 999px;
  background: #f59e0b;
  color: #1c1004;
  font-size: 9.5px;
  font-weight: 900;
}
.wmap-mastery-bar-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
}
.wmap-mastery-bar {
  flex: 1;
  height: 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.1);
  overflow: hidden;
}
.wmap-mastery-bar > div {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, #38bdf8, #34d399, #fbbf24);
  transition: width 0.3s ease;
}
.wmap-mastery-tiers {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.wmap-m-tier {
  font-size: 9.5px;
  font-weight: 800;
  padding: 1.5px 6px;
  border-radius: 999px;
  background: rgba(15, 23, 42, 0.75);
  border: 1px solid rgba(148, 163, 184, 0.28);
  color: #94a3b8;
  font-variant-numeric: tabular-nums;
}
.wmap-m-tier.ready {
  background: rgba(251, 191, 36, 0.24);
  border-color: rgba(253, 224, 71, 0.72);
  color: #fef08a;
}
.wmap-m-tier.claimed {
  background: rgba(16, 185, 129, 0.2);
  border-color: rgba(52, 211, 153, 0.5);
  color: #6ee7b7;
}
.wmap-mastery-perk {
  font-size: 10.4px;
  color: #cbd5e1;
  line-height: 1.3;
}

.wmap-hot-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.wmap-hot-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  border-radius: 10px;
  background: rgba(2, 6, 23, 0.58);
  border: 1px solid rgba(251, 146, 60, 0.28);
  color: #f8fafc;
  cursor: pointer;
  text-align: left;
  transition: border-color 0.14s ease, transform 0.12s ease, background 0.14s ease;
}
.wmap-hot-chip:hover {
  border-color: rgba(253, 224, 71, 0.76);
  background: rgba(30, 27, 46, 0.84);
  transform: translateY(-1px);
}
.wmap-hot-chip.is-local {
  border-color: rgba(251, 191, 36, 0.56);
  background: linear-gradient(135deg, rgba(180, 83, 9, 0.26), rgba(15, 23, 42, 0.76));
}
.wmap-hot-art {
  display: grid;
  place-items: center;
  flex-shrink: 0;
}
.wmap-hot-copy {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}
.wmap-hot-copy b {
  font-size: 10.6px;
  font-weight: 800;
  color: #fffbeb;
}
.wmap-hot-copy small {
  font-size: 9.5px;
  color: #cbd5e1;
}
.wmap-hot-copy em {
  font-style: normal;
  font-weight: 900;
  color: #fde047;
}

/* Zone Card inline Hot Fish + Treasure / Apex Badges */
.wmap-treasure-pill {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(250, 204, 21, 0.22);
  border: 1px solid rgba(253, 224, 71, 0.62);
  color: #fef08a;
}
.wmap-apex-pill {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(244, 63, 94, 0.24);
  border: 1px solid rgba(251, 113, 133, 0.68);
  color: #fecdd3;
}
.wmap-zone-hot-strip {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 6px 8px;
  border-radius: 10px;
  background: linear-gradient(135deg, rgba(194, 65, 12, 0.24), rgba(15, 23, 42, 0.68));
  border: 1px solid rgba(251, 146, 60, 0.48);
}
.wmap-zhot-badge {
  font-size: 9.8px;
  font-weight: 900;
  color: #fed7aa;
  letter-spacing: 0.02em;
}
.wmap-zhot-list {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}
.wmap-zhot-item {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(2, 6, 23, 0.62);
  border: 1px solid rgba(251, 191, 36, 0.36);
  font-size: 10.2px;
  color: #f8fafc;
}
.wmap-zhot-item b {
  font-weight: 800;
  color: #fffbeb;
}
.wmap-zhot-item em {
  font-style: normal;
  font-weight: 900;
  color: #fde047;
}

.wmap-zone-card.frenzy {
  border-color: rgba(251, 191, 36, 0.66);
  box-shadow: 0 0 0 1px rgba(251, 191, 36, 0.28), 0 10px 26px rgba(245, 158, 11, 0.18);
}

.wmap-zone-card.complete {
  border-color: rgba(52, 211, 153, 0.5);
}

.wmap-rod-badge {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-variant-numeric: tabular-nums;
}
.wmap-rod-badge.ready {
  background: rgba(16, 185, 129, 0.16);
  border-color: rgba(52, 211, 153, 0.38);
  color: #6ee7b7;
}
.wmap-rod-badge.challenge {
  background: rgba(245, 158, 11, 0.16);
  border-color: rgba(251, 191, 36, 0.42);
  color: #fde68a;
}

.wmap-frenzy-pill {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(251, 191, 36, 0.2);
  border: 1px solid rgba(251, 191, 36, 0.55);
  color: #fde68a;
}

.wmap-species-pill.done {
  color: #6ee7b7;
}

.wmap-zone-bar > div {
  background: linear-gradient(90deg, var(--zc, #38bdf8), color-mix(in srgb, var(--zc, #38bdf8) 55%, #ffffff));
}

.wmap-boss-teaser {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.68), rgba(30, 27, 75, 0.44));
  border: 1px solid rgba(251, 191, 36, 0.22);
}

.wmap-boss-teaser.caught {
  border-color: rgba(52, 211, 153, 0.36);
  background: linear-gradient(135deg, rgba(6, 78, 59, 0.32), rgba(15, 23, 42, 0.62));
}

.wmap-boss-art {
  width: 56px;
  height: 34px;
  border-radius: 8px;
  background: radial-gradient(circle at 50% 50%, color-mix(in srgb, var(--zc, #38bdf8) 28%, transparent), rgba(2, 6, 23, 0.54));
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: grid;
  place-items: center;
  flex-shrink: 0;
  overflow: hidden;
}

.wmap-boss-copy {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.wmap-boss-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.wmap-boss-row span {
  font-size: 9.8px;
  font-weight: 700;
  color: #94a3b8;
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.wmap-boss-state {
  font-style: normal;
  font-size: 9.8px;
  font-weight: 800;
  color: #fde68a;
  font-variant-numeric: tabular-nums;
}

.wmap-boss-state.done {
  color: #6ee7b7;
}

.wmap-boss-copy b {
  font-size: 11.6px;
  font-weight: 800;
  color: #fbbf24;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.wmap-grid.cols-2 {
  grid-template-columns: repeat(2, minmax(0, 1fr));
}

@media (max-width: 960px) {
  .wmap-switcher {
    grid-template-columns: repeat(2, 1fr);
  }
  .wmap-world-intel {
    grid-template-columns: 1fr;
  }
  .wmap-timed-bar {
    flex-direction: column;
    align-items: stretch;
  }
  .wmap-timed-label {
    flex-direction: row;
    justify-content: space-between;
    border-right: none;
    border-bottom: 1px solid rgba(255, 255, 255, 0.10);
    padding-right: 0;
    padding-bottom: 5px;
  }
}

@media (max-width: 720px) {
  .wmap-timed-row,
  .wmap-grid.cols-2 {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 520px) {
  .wmap-switcher {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
    padding: 5px;
  }
  .wmap-dest-btn {
    padding: 7px 8px;
    gap: 7px;
    min-height: 48px;
    border-radius: 12px;
  }
  .wmap-dest-ico {
    width: 28px;
    height: 28px;
    font-size: 15px;
    border-radius: 8px;
  }
  .wmap-dest-head {
    gap: 3px;
  }
  .wmap-dest-head b {
    font-size: 11px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .wmap-dest-pill {
    font-size: 8px;
    padding: 1px 4.5px;
  }
  .wmap-dest-copy small,
  .wmap-dest-dex {
    font-size: 9px;
  }
  .wmap-timed-bar {
    padding: 6px;
    gap: 6px;
  }
  .wmap-timed-btn {
    padding: 7px 8px;
    gap: 7px;
    min-height: 48px;
  }
  .wmap-time-pill {
    font-size: 8.8px;
    padding: 1.5px 5px;
  }
  .wmap-pin {
    width: 30px;
    height: 30px;
    font-size: 11.5px;
  }
  .wmap-live-pin {
    width: 28px;
    height: 28px;
    font-size: 13px;
  }
  .wmap-peer-pin {
    width: 30px;
    height: 30px;
  }
  .wmap-info-card {
    padding: 11px 12px;
  }
  .wmap-zone-card {
    padding: 10px 11px;
  }
  .wmap-frenzy-mini-btn,
  .wmap-bottles-btn,
  .wmap-hot-chip {
    min-height: 32px;
    padding: 5px 9px;
  }
  .wmap-pin-tip {
    max-width: 170px;
    font-size: 10px;
    padding: 4px 7px;
  }
  .wmap-mode-badge {
    font-size: 9.2px;
    padding: 3px 8px;
  }
  .wmap-mastery-bar-wrap {
    flex-direction: column;
    align-items: stretch;
    gap: 5px;
  }
  .wmap-mastery-tiers {
    justify-content: space-between;
  }
  .wmap-pass-buy-row {
    gap: 5px;
  }
  .wmap-pass-btn {
    font-size: 10.2px;
    padding: 7px 6px;
    min-height: 36px;
  }
}
@media (max-height: 500px) {
  .wmap-canvas {
    max-height: min(240px, 58dvh);
    width: auto;
    max-width: 100%;
    margin: 0 auto;
  }
}

.wmap-dest-pill.peer-online {
  background: rgba(16, 185, 129, 0.24);
  border: 1px solid rgba(52, 211, 153, 0.65);
  color: #a7f3d0;
}

.wmap-peer-pin {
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
  z-index: 6;
}
.wmap-peer-pin.hovered {
  z-index: 16;
}
.wmap-peer-dot {
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #34d399;
  border: 2px solid #022c22;
  box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.32), 0 0 12px rgba(16, 185, 129, 0.9);
  transition: transform 0.14s ease;
}
.wmap-peer-pin:hover .wmap-peer-dot {
  transform: scale(1.25);
}
@media (max-width: 520px), (pointer: coarse) {
  .wmap-peer-pin {
    width: 32px;
    height: 32px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .wmap-dest-pill.new,
  .wmap-pin.frenzy,
  .wmap-live-pin.treasure-pin,
  .wmap-live-pin.apex-pin {
    animation: none !important;
  }
}
`;
