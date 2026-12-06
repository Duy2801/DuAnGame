import { useEffect, useRef, useState } from 'react';
import {
  formatLongCountdown,
  getActiveLakeEvent,
  getTimedMapStatus,
  isTimedMap,
  type EventMapId,
} from '../game/config/events';
import { FISHING_ZONES, ZONE_BY_ID, detectFishingZone, type FishingZoneDef } from '../game/config/fishingZones';
import { useOnline } from '../services/online';
import { useGame } from '../store';
import { bus, worldInfo } from '../world/bus';
import { loadMap, waypointAt, type MapData, type TownMapId, type Waypoint } from '../world/map';
import { sfx } from '../world/sfx';
import { TILE, isWaterTile } from '../world/textures';

const CANVAS_W = 164;
const CANVAS_H = 112;
const FRAME_INTERVAL_MS = 80; // ~12.5 fps

const mapDataCache = new Map<TownMapId, MapData>();
const fallbackCanvasCache = new Map<TownMapId, HTMLCanvasElement>();

function getCachedMap(mapId: TownMapId): MapData {
  let cached = mapDataCache.get(mapId);
  if (!cached) {
    cached = loadMap(mapId);
    mapDataCache.set(mapId, cached);
  }
  return cached;
}

/** Dựng ảnh địa hình dự phòng từ lưới ground thực tế của từng bản đồ (khớp 1:1 với 4 bố cục địa hình riêng biệt) */
function getFallbackTerrainCanvas(mapId: TownMapId, mapData: MapData): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = fallbackCanvasCache.get(mapId);
  if (cached) return cached;

  const { w, h } = mapData.info;
  const cv = document.createElement('canvas');
  cv.width = w * 2;
  cv.height = h * 2;
  const c = cv.getContext('2d');
  if (!c) return null;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const t = mapData.ground[y]?.[x] ?? TILE.GRASS;
      let col = '#4fa85c';
      if (isWaterTile(t)) {
        if (mapId === 'coral_island') {
          col =
            t === TILE.WATER_DEEP
              ? '#1e3a8a'
              : t === TILE.WATER_MIST
                ? '#6d28d9'
                : t === TILE.WATER_LOTUS
                  ? '#0d9488'
                  : '#06b6d4';
        } else if (mapId === 'lantern_town') {
          col =
            t === TILE.WATER_DEEP
              ? '#1e1b4b'
              : t === TILE.WATER_MIST
                ? '#312e81'
                : t === TILE.WATER_LOTUS
                  ? '#047857'
                  : '#0e7490';
        } else if (mapId === 'aurora_fjord') {
          col =
            t === TILE.WATER_DEEP
              ? '#18184a'
              : t === TILE.WATER_MIST
                ? '#3b2c7c'
                : t === TILE.WATER_CORAL
                  ? '#0d9488'
                  : '#164e63';
        } else if (mapId === 'sunset_mirage') {
          col =
            t === TILE.WATER_LOTUS
              ? '#fcd38d'
              : t === TILE.WATER_MIST
                ? '#6b5490'
                : t === TILE.WATER_DEEP
                  ? '#9d628c'
                  : '#e58b88';
        } else if (mapId === 'starfall_abyss') {
          col =
            t === TILE.WATER_GLACIER
              ? '#1e4b7a'
              : t === TILE.WATER_MIST
                ? '#221b5c'
                : '#0c0d2c';
        } else {
          col =
            t === TILE.WATER_DEEP
              ? '#1d4ed8'
              : t === TILE.WATER_MIST
                ? '#4c5199'
                : t === TILE.WATER_LOTUS
                  ? '#0f766e'
                  : t === TILE.WATER_GLACIER
                    ? '#38bdf8'
                    : '#0891b2';
        }
      } else if (t === TILE.DOCK || t === TILE.DOCK_EDGE) {
        col =
          mapId === 'lantern_town'
            ? '#b91c1c'
            : mapId === 'aurora_fjord'
              ? '#92674a'
              : mapId === 'sunset_mirage'
                ? '#f4ca92'
                : mapId === 'starfall_abyss'
                  ? '#4f5d99'
                  : '#d99b52';
      } else if (t === TILE.PLAZA || t === TILE.PATH) {
        col =
          mapId === 'aurora_fjord'
            ? '#cbd5e1'
            : mapId === 'sunset_mirage'
              ? '#fdebd4'
              : mapId === 'starfall_abyss'
                ? '#8b97cf'
                : '#e6cfa3';
      } else if (t === TILE.STONE || t === TILE.STONE2) {
        col =
          mapId === 'starfall_abyss'
            ? '#2d3260'
            : mapId === 'coral_island' && y >= 36
              ? '#4b3f59'
              : '#94a3b8';
      } else if (t === TILE.SNOW || t === TILE.SNOW2) {
        col = '#e2f1fc';
      } else if (t === TILE.ICE || t === TILE.ICE2) {
        col = mapId === 'starfall_abyss' ? '#67e8f9' : '#93c5fd';
      } else if (t === TILE.SAND || t === TILE.SAND2) {
        col = mapId === 'sunset_mirage' ? '#f7d6b4' : '#f4d99b';
      } else if (t === TILE.ROCK) {
        col =
          mapId === 'starfall_abyss'
            ? '#20244a'
            : mapId === 'coral_island'
              ? '#3b2f4a'
              : '#64748b';
      } else if (t === TILE.SWAMP || t === TILE.SWAMP2) {
        col = '#5b7285';
      } else if (t === TILE.MOSS) {
        col = '#3f9660';
      } else if (t === TILE.PETALS) {
        col = '#f9a8d4';
      }
      c.fillStyle = col;
      c.fillRect(x * 2, y * 2, 2, 2);
    }
  }

  for (const s of mapData.structures) {
    c.fillStyle = '#fbbf24';
    c.fillRect(s.tx * 2, s.ty * 2, Math.max(3, s.tw * 2), Math.max(3, s.th * 2));
  }
  if (mapData.ferry) {
    c.fillStyle = '#22d3ee';
    c.beginPath();
    c.arc(mapData.ferry.x * 2, mapData.ferry.y * 2, 2.2, 0, Math.PI * 2);
    c.fill();
  }

  fallbackCanvasCache.set(mapId, cv);
  return cv;
}

function resolveActiveMap(): TownMapId {
  if (worldInfo.map === 'coral_island') return 'coral_island';
  if (worldInfo.map === 'lantern_town') return 'lantern_town';
  if (worldInfo.map === 'aurora_fjord') return 'aurora_fjord';
  if (worldInfo.map === 'sunset_mirage') return 'sunset_mirage';
  if (worldInfo.map === 'starfall_abyss') return 'starfall_abyss';
  return 'lake';
}

function isHarborWp(w: Waypoint): boolean {
  return (
    w.id === 'wp_village' ||
    w.id === 'wp_coral_harbor' ||
    w.id === 'wp_lantern_harbor' ||
    w.id === 'wp_aurora_harbor' ||
    w.id === 'wp_sunset_harbor' ||
    w.id === 'wp_starfall_harbor'
  );
}

function fallbackMapTitle(mapId: TownMapId): string {
  if (mapId === 'coral_island') return 'Quần Đảo San Hô';
  if (mapId === 'lantern_town') return 'Cổ Trấn Hoa Đăng';
  if (mapId === 'aurora_fjord') return 'Vịnh Cực Quang Bắc Cực';
  if (mapId === 'sunset_mirage') return 'Đảo Ảo Ảnh Hoàng Hôn';
  if (mapId === 'starfall_abyss') return 'Đầm Tinh Vân Sao Băng';
  return 'Vịnh Thanh Bình';
}

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

interface FrenzyBadgeState {
  zoneId: number;
  mapId: EventMapId;
  mapName: string;
  onCurrentMap: boolean;
}

export function MinimapWidget() {
  const mapPasses = useGame((s) => s.game.mapPasses);
  const storeNow = useGame((s) => s.now);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgSrcRef = useRef<string>('');
  const staleSrcRef = useRef<string>('');
  const imgRef = useRef<HTMLImageElement | null>(null);
  const lastMapRef = useRef<TownMapId>(resolveActiveMap());
  const lastZoneIdRef = useRef<number>(-1);
  const lastFrenzyKeyRef = useRef<string>('');

  const [activeMap, setActiveMap] = useState<TownMapId>(() => resolveActiveMap());
  const [mapTitle, setMapTitle] = useState<string>(() => {
    const m = resolveActiveMap();
    return getCachedMap(m).info.name || fallbackMapTitle(m);
  });
  const [zone, setZone] = useState<FishingZoneDef>(() => {
    const m = resolveActiveMap();
    const mapData = getCachedMap(m);
    return detectFishingZone(m, worldInfo.px || mapData.info.spawn[0], worldInfo.py || mapData.info.spawn[1]);
  });
  const [frenzy, setFrenzy] = useState<FrenzyBadgeState | null>(() => {
    const ev = getActiveLakeEvent(Date.now());
    const m = resolveActiveMap();
    return ev.active
      ? { zoneId: ev.zoneId, mapId: ev.mapId, mapName: ev.mapName, onCurrentMap: ev.mapId === m }
      : null;
  });

  useEffect(() => {
    const canvasEl = canvasRef.current;
    if (!canvasEl) return;

    const dpr = Math.min(2.5, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    const backingW = Math.round(CANVAS_W * dpr);
    const backingH = Math.round(CANVAS_H * dpr);
    if (canvasEl.width !== backingW) canvasEl.width = backingW;
    if (canvasEl.height !== backingH) canvasEl.height = backingH;

    const ctx = canvasEl.getContext('2d');
    if (!ctx) return;

    let alive = true;
    let rafId = 0;
    let lastDraw = 0;

    const render = (ts: number) => {
      const nowMs = Date.now();
      const tSec = ts / 1000;

      const curMap = resolveActiveMap();
      const mapData = getCachedMap(curMap);
      const zoneWaypoints: Waypoint[] = mapData.waypoints.filter((w) => !isHarborWp(w));
      const harborWp = mapData.waypoints.find(isHarborWp) ?? null;

      if (curMap !== lastMapRef.current) {
        lastMapRef.current = curMap;
        // Guard against briefly drawing the previous world's snapshot before Phaser regenerates worldInfo.minimap
        if (typeof worldInfo.minimap === 'string' && worldInfo.minimap === imgSrcRef.current) {
          staleSrcRef.current = imgSrcRef.current;
        }
        setActiveMap(curMap);
        setMapTitle(mapData.info.name || fallbackMapTitle(curMap));
      }

      // Load or refresh minimap image from worldInfo.minimap (data URL string or HTMLCanvasElement)
      const rawMap: unknown = worldInfo.minimap;
      let drawableMap: CanvasImageSource | null = null;
      if (typeof rawMap === 'string' && rawMap.length > 0 && rawMap !== staleSrcRef.current) {
        if (rawMap !== imgSrcRef.current) {
          staleSrcRef.current = '';
          imgSrcRef.current = rawMap;
          const img = new Image();
          img.src = rawMap;
          imgRef.current = img;
        }
        const img = imgRef.current;
        if (img && img.complete && img.naturalWidth > 0) {
          drawableMap = img;
        }
      } else if (rawMap instanceof HTMLCanvasElement && rawMap.width > 0 && rawMap.height > 0) {
        drawableMap = rawMap;
      }

      const mapW = Math.max(1, worldInfo.mapW > 1 ? worldInfo.mapW : mapData.info.w || 72);
      const mapH = Math.max(1, worldInfo.mapH > 1 ? worldInfo.mapH : mapData.info.h || 52);
      const pxTile = worldInfo.px || mapData.info.spawn[0];
      const pyTile = worldInfo.py || mapData.info.spawn[1];

      const detected = detectFishingZone(curMap, pxTile, pyTile);
      if (detected.id !== lastZoneIdRef.current) {
        lastZoneIdRef.current = detected.id;
        setZone(detected);
      }

      const activeEv = getActiveLakeEvent(nowMs);
      const frenzyOnHere = activeEv.active && activeEv.mapId === curMap;
      const frenzyKey = activeEv.active ? `${activeEv.zoneId}:${activeEv.mapId}:${curMap}` : 'none';
      if (frenzyKey !== lastFrenzyKeyRef.current) {
        lastFrenzyKeyRef.current = frenzyKey;
        setFrenzy(
          activeEv.active
            ? {
                zoneId: activeEv.zoneId,
                mapId: activeEv.mapId,
                mapName: activeEv.mapName,
                onCurrentMap: frenzyOnHere,
              }
            : null,
        );
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

      // Rounded clip
      drawRoundedRectPath(ctx, 0, 0, CANVAS_W, CANVAS_H, 10);
      ctx.clip();

      // 1. Base live minimap or exact tile-grid geography fallback while rasterizing
      if (drawableMap) {
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(drawableMap, 0, 0, CANVAS_W, CANVAS_H);
      } else {
        const fallbackCv = getFallbackTerrainCanvas(curMap, mapData);
        if (fallbackCv) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(fallbackCv, 0, 0, CANVAS_W, CANVAS_H);
        } else {
          const bgGrad = ctx.createLinearGradient(0, 0, CANVAS_W, CANVAS_H);
          if (curMap === 'coral_island') {
            bgGrad.addColorStop(0, '#0e7490');
            bgGrad.addColorStop(0.55, '#0c4a6e');
            bgGrad.addColorStop(1, '#1e1b4b');
          } else if (curMap === 'lantern_town') {
            bgGrad.addColorStop(0, '#0b3b3c');
            bgGrad.addColorStop(0.55, '#0d4a4e');
            bgGrad.addColorStop(1, '#171a3a');
          } else if (curMap === 'aurora_fjord') {
            bgGrad.addColorStop(0, '#040f24');
            bgGrad.addColorStop(0.52, '#09233e');
            bgGrad.addColorStop(1, '#18103c');
          } else if (curMap === 'sunset_mirage') {
            bgGrad.addColorStop(0, '#5a3d72');
            bgGrad.addColorStop(0.52, '#d87a86');
            bgGrad.addColorStop(1, '#f8be82');
          } else if (curMap === 'starfall_abyss') {
            bgGrad.addColorStop(0, '#06071d');
            bgGrad.addColorStop(0.52, '#18164b');
            bgGrad.addColorStop(1, '#0c1b44');
          } else {
            bgGrad.addColorStop(0, '#0c3b5e');
            bgGrad.addColorStop(0.55, '#0a2944');
            bgGrad.addColorStop(1, '#081b2e');
          }
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        }

        const sonarR = ((tSec * 28) % 52) + 8;
        ctx.beginPath();
        ctx.arc(CANVAS_W / 2, CANVAS_H / 2, sonarR, 0, Math.PI * 2);
        ctx.strokeStyle =
          curMap === 'lantern_town'
            ? `rgba(251, 191, 36, ${Math.max(0, 0.42 - sonarR / 130)})`
            : curMap === 'aurora_fjord'
              ? `rgba(52, 211, 153, ${Math.max(0, 0.44 - sonarR / 130)})`
              : curMap === 'sunset_mirage'
                ? `rgba(253, 186, 116, ${Math.max(0, 0.48 - sonarR / 130)})`
                : curMap === 'starfall_abyss'
                  ? `rgba(192, 132, 252, ${Math.max(0, 0.48 - sonarR / 130)})`
                  : `rgba(56, 189, 248, ${Math.max(0, 0.40 - sonarR / 130)})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }

      // Soft inner contrast vignette so icons stay crisp on bright snow/sand biomes
      const vig = ctx.createRadialGradient(
        CANVAS_W * 0.5,
        CANVAS_H * 0.5,
        CANVAS_H * 0.35,
        CANVAS_W * 0.5,
        CANVAS_H * 0.5,
        CANVAS_W * 0.72,
      );
      vig.addColorStop(0, 'rgba(2, 6, 23, 0)');
      vig.addColorStop(1, 'rgba(2, 6, 23, 0.34)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      const toX = (tx: number) => clamp((tx / mapW) * CANVAS_W, 6, CANVAS_W - 6);
      const toY = (ty: number) => clamp((ty / mapH) * CANVAS_H, 6, CANVAS_H - 6);

      // 2. Golden pulsing radar rings ONLY when active Frenzy is on the current map
      if (frenzyOnHere) {
        const frenzyWp = zoneWaypoints.find((w) => w.zoneId === activeEv.zoneId);
        const fz = ZONE_BY_ID[activeEv.zoneId] ?? FISHING_ZONES[0];
        const [fWx, fWy] = frenzyWp ? waypointAt(frenzyWp) : [(fz.bounds.x0 + fz.bounds.x1) / 2, (fz.bounds.y0 + fz.bounds.y1) / 2];
        const fx = toX(fWx);
        const fy = toY(fWy);

        const aura = ctx.createRadialGradient(fx, fy, 2, fx, fy, 22);
        aura.addColorStop(0, 'rgba(251, 191, 36, 0.50)');
        aura.addColorStop(0.55, 'rgba(245, 158, 11, 0.18)');
        aura.addColorStop(1, 'rgba(245, 158, 11, 0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(fx, fy, 22, 0, Math.PI * 2);
        ctx.fill();

        for (let k = 0; k < 2; k++) {
          const p = (tSec * 0.78 + k * 0.5) % 1;
          const rad = 6.5 + p * 16.5;
          const alpha = (1 - p) * 0.9;
          ctx.beginPath();
          ctx.arc(fx, fy, rad, 0, Math.PI * 2);
          ctx.strokeStyle = k === 0 ? `rgba(253, 224, 71, ${alpha})` : `rgba(251, 191, 36, ${alpha * 0.85})`;
          ctx.lineWidth = 1.6 - p * 0.7;
          ctx.stroke();
        }
      }

      const gState = useGame.getState().game;

      // 2B. Live Water Hotspots (worldInfo.hotspots): shore spots (cyan/gold) & deep boat rare-fish pools (gold/violet)
      const hotspots = worldInfo.hotspots ?? [];
      for (let i = 0; i < hotspots.length; i++) {
        const hs = hotspots[i];
        const hx = toX(hs.tx);
        const hy = toY(hs.ty);
        const hp = (tSec * (hs.deep ? 0.85 : 0.92) + i * 0.27) % 1;
        const hRad = (hs.deep ? 3.2 : 2.4) + hp * (hs.deep ? 7.6 : 6.2);

        const glowR = hs.deep ? 7.6 : 6.2;
        const hGlow = ctx.createRadialGradient(hx, hy, 0.5, hx, hy, glowR);
        if (hs.deep) {
          hGlow.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
          hGlow.addColorStop(0.55, 'rgba(192, 132, 252, 0.38)');
          hGlow.addColorStop(1, 'rgba(192, 132, 252, 0)');
        } else {
          hGlow.addColorStop(0, 'rgba(253, 224, 71, 0.58)');
          hGlow.addColorStop(0.55, 'rgba(34, 211, 238, 0.26)');
          hGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
        }
        ctx.fillStyle = hGlow;
        ctx.beginPath();
        ctx.arc(hx, hy, glowR, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(hx, hy, hRad, 0, Math.PI * 2);
        ctx.strokeStyle = hs.deep
          ? `rgba(232, 121, 249, ${(1 - hp) * 0.92})`
          : i % 2 === 0
            ? `rgba(34, 211, 238, ${(1 - hp) * 0.85})`
            : `rgba(253, 224, 71, ${(1 - hp) * 0.85})`;
        ctx.lineWidth = hs.deep ? 1.35 : 1.1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(hx, hy, hs.deep ? 2.3 : 1.85, 0, Math.PI * 2);
        ctx.fillStyle = hs.deep ? '#fde047' : '#fef08a';
        ctx.fill();
        ctx.lineWidth = 0.85;
        ctx.strokeStyle = hs.deep ? 'rgba(88, 28, 135, 0.95)' : 'rgba(8, 51, 68, 0.9)';
        ctx.stroke();
      }

      // 2C. Crab Trap Buoys on current map (lime while trapping, brighter pulsing gold when ready!)
      const traps = gState.crabTraps ?? [];
      for (let i = 0; i < traps.length; i++) {
        const trap = traps[i];
        if (trap.mapId !== curMap) continue;
        const isTile = trap.x <= mapW + 2 && trap.y <= mapH + 2;
        const ttx = isTile ? trap.x : trap.x / 16;
        const tty = isTile ? trap.y : trap.y / 16;
        const bx = toX(ttx);
        const by = toY(tty);
        const isReady = nowMs >= trap.readyAt;

        if (isReady) {
          const bp = (tSec * 1.25 + i * 0.31) % 1;
          ctx.beginPath();
          ctx.arc(bx, by, 2.8 + bp * 5.2, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - bp) * 0.92})`;
          ctx.lineWidth = 1.25;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = '#fde047';
          ctx.fill();
          ctx.lineWidth = 1;
          ctx.strokeStyle = '#14532d';
          ctx.stroke();
        } else {
          const pulse = 0.55 + 0.45 * Math.sin(tSec * 3.2 + i);
          ctx.beginPath();
          ctx.arc(bx, by, 3.6, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(74, 222, 128, ${0.24 * pulse})`;
          ctx.fill();

          ctx.beginPath();
          ctx.arc(bx, by, 2.05, 0, Math.PI * 2);
          ctx.fillStyle = '#4ade80';
          ctx.fill();
          ctx.lineWidth = 0.85;
          ctx.strokeStyle = 'rgba(2, 6, 23, 0.88)';
          ctx.stroke();
        }
      }

      // 2D. Apex Leviathan Vortex (worldInfo.apexSpot): pulsing crimson-gold double radar rings
      const apexSpot = worldInfo.apexSpot;
      if (apexSpot && apexSpot.map === curMap) {
        const ax = toX(apexSpot.tx);
        const ay = toY(apexSpot.ty);

        const apexAura = ctx.createRadialGradient(ax, ay, 1.5, ax, ay, 17);
        apexAura.addColorStop(0, 'rgba(244, 63, 94, 0.62)');
        apexAura.addColorStop(0.55, 'rgba(251, 191, 36, 0.24)');
        apexAura.addColorStop(1, 'rgba(244, 63, 94, 0)');
        ctx.fillStyle = apexAura;
        ctx.beginPath();
        ctx.arc(ax, ay, 17, 0, Math.PI * 2);
        ctx.fill();

        for (let k = 0; k < 2; k++) {
          const ap = (tSec * 0.95 + k * 0.5) % 1;
          const aRad = 4.2 + ap * 12.8;
          const alpha = (1 - ap) * 0.94;
          ctx.beginPath();
          ctx.arc(ax, ay, aRad, 0, Math.PI * 2);
          ctx.strokeStyle =
            k === 0
              ? `rgba(251, 113, 133, ${alpha})`
              : `rgba(253, 224, 71, ${alpha * 0.9})`;
          ctx.lineWidth = 1.65 - ap * 0.65;
          ctx.stroke();
        }

        ctx.save();
        ctx.translate(ax, ay);
        ctx.rotate(tSec * 2.2);
        ctx.setLineDash([2.4, 2.2]);
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.15;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        ctx.beginPath();
        ctx.arc(ax, ay, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = '#f43f5e';
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = '#fef08a';
        ctx.stroke();
      }

      // 3. Harbor ⚓ badge marker
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (harborWp) {
        const [hx, hy] = waypointAt(harborWp);
        const vx = toX(hx);
        const vy = toY(hy);
        ctx.beginPath();
        ctx.arc(vx, vy, 5.2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.96)';
        ctx.fill();
        ctx.lineWidth = 1.1;
        ctx.strokeStyle = 'rgba(28, 16, 4, 0.9)';
        ctx.stroke();

        ctx.font = '800 7.2px "Segoe UI Symbol", "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = '#1c1004';
        ctx.fillText('⚓', vx, vy + 0.5);
      }

      // 4. Crisp numbered zone dots
      for (const wp of zoneWaypoints) {
        const [wtx, wty] = waypointAt(wp);
        const zx = toX(wtx);
        const zy = toY(wty);
        const isFrenzy = frenzyOnHere && activeEv.zoneId === wp.zoneId;
        const isCurrent = detected.id === wp.zoneId;
        const zColor = ZONE_BY_ID[wp.zoneId]?.color ?? '#38bdf8';
        const r = isFrenzy ? 6.0 : isCurrent ? 5.6 : wp.zoneId >= 10 ? 5.4 : 4.8;

        ctx.beginPath();
        ctx.arc(zx, zy, r, 0, Math.PI * 2);
        ctx.fillStyle = isFrenzy
          ? 'rgba(251, 191, 36, 0.96)'
          : isCurrent
            ? curMap === 'coral_island'
              ? 'rgba(249, 115, 22, 0.94)'
              : curMap === 'lantern_town'
                ? 'rgba(220, 38, 38, 0.94)'
                : curMap === 'aurora_fjord'
                  ? 'rgba(16, 185, 129, 0.95)'
                  : curMap === 'sunset_mirage'
                    ? 'rgba(244, 114, 182, 0.96)'
                    : curMap === 'starfall_abyss'
                      ? 'rgba(129, 140, 248, 0.96)'
                      : 'rgba(14, 165, 233, 0.94)'
            : 'rgba(15, 23, 42, 0.84)';
        ctx.fill();
        ctx.lineWidth = isFrenzy ? 1.4 : 1.1;
        ctx.strokeStyle = isFrenzy
          ? '#fef9c3'
          : isCurrent
            ? curMap === 'aurora_fjord'
              ? '#a7f3d0'
              : curMap === 'starfall_abyss'
                ? '#a5f3fc'
                : '#fef3c7'
            : zColor;
        ctx.stroke();

        ctx.font = wp.zoneId >= 10
          ? '800 6.4px "Be Vietnam Pro", system-ui, sans-serif'
          : '800 7.4px "Be Vietnam Pro", system-ui, sans-serif';
        ctx.fillStyle = isFrenzy ? '#1c1004' : '#f8fafc';
        ctx.fillText(String(wp.zoneId), zx, zy + 0.4);
      }

      // 4B. Active Treasure Map Marker (golden dashed ring + X crosshair near target zone)
      const treasure = gState.activeTreasureMap;
      if (treasure && treasure.mapId === curMap) {
        const twp = zoneWaypoints.find((w) => w.zoneId === treasure.zoneId);
        const tz = ZONE_BY_ID[treasure.zoneId] ?? FISHING_ZONES[0];
        const [rawTx, rawTy] = twp
          ? waypointAt(twp)
          : [(tz.bounds.x0 + tz.bounds.x1) / 2, (tz.bounds.y0 + tz.bounds.y1) / 2];
        const tx = clamp(toX(rawTx) + (twp ? 5.5 : 0), 8, CANVAS_W - 8);
        const ty = clamp(toY(rawTy) - (twp ? 5.5 : 0), 8, CANVAS_H - 8);
        const pulseR = 5.6 + Math.sin(tSec * 3.4) * 1.1;

        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([2.5, 2]);
        ctx.arc(tx, ty, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.35;
        ctx.stroke();
        ctx.setLineDash([]);

        const arm = 2.9;
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(tx - arm, ty - arm);
        ctx.lineTo(tx + arm, ty + arm);
        ctx.moveTo(tx + arm, ty - arm);
        ctx.lineTo(tx - arm, ty + arm);
        ctx.stroke();

        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.45;
        ctx.beginPath();
        ctx.moveTo(tx - arm, ty - arm);
        ctx.lineTo(tx + arm, ty + arm);
        ctx.moveTo(tx + arm, ty - arm);
        ctx.lineTo(tx - arm, ty + arm);
        ctx.stroke();
        ctx.restore();
      }

      // 4C. Live Online Peers on current map (emerald glowing dots so players spot friends immediately!)
      const livePeers = useOnline.getState().peers;
      for (let i = 0; i < livePeers.length; i++) {
        const pr = livePeers[i];
        if (!pr || pr.map !== curMap) continue;
        const prx = clamp((pr.x / 16 / mapW) * CANVAS_W, 5, CANVAS_W - 5);
        const pry = clamp((pr.y / 16 / mapH) * CANVAS_H, 5, CANVAS_H - 5);
        const peerWave = (tSec * 0.95 + i * 0.37) % 1;
        ctx.beginPath();
        ctx.arc(prx, pry, 3.2 + peerWave * 5.8, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(52, 211, 153, ${(1 - peerWave) * 0.72})`;
        ctx.lineWidth = 1.05;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(prx, pry, 3.3, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(prx, pry, 2.35, 0, Math.PI * 2);
        ctx.fillStyle = pr.fishing ? '#fbbf24' : '#34d399';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(prx, pry, 1.05, 0, Math.PI * 2);
        ctx.fillStyle = '#ecfdf5';
        ctx.fill();
      }

      // 4D. Live Shortest-Path (A*) Route Preview on Minimap
      const px = clamp((pxTile / mapW) * CANVAS_W, 5, CANVAS_W - 5);
      const py = clamp((pyTile / mapH) * CANVAS_H, 5, CANVAS_H - 5);

      const walkRoute = worldInfo.walkPath;
      if (walkRoute && walkRoute.length > 0) {
        const destPt = walkRoute[walkRoute.length - 1];
        const dxEnd = clamp((destPt.x / mapW) * CANVAS_W, 5, CANVAS_W - 5);
        const dyEnd = clamp((destPt.y / mapH) * CANVAS_H, 5, CANVAS_H - 5);

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        ctx.beginPath();
        ctx.moveTo(px, py);
        for (let i = 0; i < walkRoute.length; i++) {
          ctx.lineTo(
            clamp((walkRoute[i].x / mapW) * CANVAS_W, 5, CANVAS_W - 5),
            clamp((walkRoute[i].y / mapH) * CANVAS_H, 5, CANVAS_H - 5),
          );
        }
        ctx.strokeStyle = 'rgba(2, 6, 23, 0.72)';
        ctx.lineWidth = 2.8;
        ctx.stroke();

        ctx.setLineDash([3.4, 2.4]);
        ctx.lineDashOffset = -tSec * 14;
        ctx.strokeStyle = worldInfo.walkPathExact === false ? '#fde047' : '#67e8f9';
        ctx.lineWidth = 1.45;
        ctx.stroke();
        ctx.setLineDash([]);

        // Pulsing destination pin on minimap
        const dWave = (tSec * 1.4) % 1;
        ctx.beginPath();
        ctx.arc(dxEnd, dyEnd, 2.5 + dWave * 5.2, 0, Math.PI * 2);
        ctx.strokeStyle =
          worldInfo.walkPathExact === false
            ? `rgba(253, 224, 71, ${(1 - dWave) * 0.9})`
            : `rgba(103, 232, 249, ${(1 - dWave) * 0.9})`;
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(dxEnd, dyEnd, 2.9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(dxEnd, dyEnd, 1.9, 0, Math.PI * 2);
        ctx.fillStyle = '#fef08a';
        ctx.fill();
        ctx.restore();
      }

      // 5. Live glowing Player Dot + cyan radar pulse

      const pWave = (tSec * 1.1) % 1;
      const pWaveR = 4.2 + pWave * 10.5;
      ctx.beginPath();
      ctx.arc(px, py, pWaveR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - pWave) * 0.88})`;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const pGlow = ctx.createRadialGradient(px, py, 1, px, py, 9.5);
      pGlow.addColorStop(0, 'rgba(125, 211, 252, 0.85)');
      pGlow.addColorStop(0.5, 'rgba(56, 189, 248, 0.34)');
      pGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = pGlow;
      ctx.beginPath();
      ctx.arc(px, py, 9.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, 4.4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, 3.3, 0, Math.PI * 2);
      ctx.fillStyle = '#38bdf8';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, 1.85, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      // Subtle warm honey-gold hairline border around the clipped map viewport
      drawRoundedRectPath(ctx, 0.5, 0.5, CANVAS_W - 1, CANVAS_H - 1, 9.5);
      ctx.strokeStyle = 'rgba(212, 166, 100, 0.46)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    };

    const tick = (ts: number) => {
      if (!alive) return;
      if (!document.hidden && ts - lastDraw >= FRAME_INTERVAL_MS) {
        lastDraw = ts;
        render(ts);
      }
      rafId = requestAnimationFrame(tick);
    };

    render(performance.now());
    rafId = requestAnimationFrame(tick);
    return () => {
      alive = false;
      cancelAnimationFrame(rafId);
    };
  }, []);

  const openFullMap = () => {
    sfx.open();
    bus.emit('panel', 'map');
  };

  const handleMinimapRightClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const mapData = getCachedMap(resolveActiveMap());
    const mapW = Math.max(1, worldInfo.mapW > 1 ? worldInfo.mapW : mapData.info.w || 72);
    const mapH = Math.max(1, worldInfo.mapH > 1 ? worldInfo.mapH : mapData.info.h || 52);
    const nx = clamp((e.clientX - rect.left) / rect.width, 0, 1);
    const ny = clamp((e.clientY - rect.top) / rect.height, 0, 1);
    const tx = clamp(Math.floor(nx * mapW), 1, mapW - 2);
    const ty = clamp(Math.floor(ny * mapH), 1, mapH - 2);
    bus.emit('walk_to', { tx, ty, sprint: e.shiftKey });
  };

  const timedStatus = isTimedMap(activeMap) ? getTimedMapStatus(activeMap, storeNow, mapPasses) : null;
  const timedUrgent = Boolean(timedStatus && timedStatus.open && timedStatus.remainingMs > 0 && timedStatus.remainingMs < 60_000);

  return (
    <>
      <style>{MINIMAP_CSS}</style>
      <button
        type="button"
        className={`mm-card ${frenzy?.onCurrentMap ? 'has-frenzy' : ''} ${
          activeMap === 'coral_island'
            ? 'is-coral'
            : activeMap === 'lantern_town'
              ? 'is-lantern'
              : activeMap === 'aurora_fjord'
                ? 'is-aurora'
                : activeMap === 'sunset_mirage'
                  ? 'is-sunset'
                  : activeMap === 'starfall_abyss'
                    ? 'is-starfall'
                    : ''
        }`}
        onClick={openFullMap}
        title={`${mapTitle} · Hải Đồ (M)`}
        aria-label={`Hải đồ ${mapTitle}: Vùng ${zone.id} ${zone.name}`}
      >
        <div className="mm-stage">
          <canvas ref={canvasRef} className="mm-canvas" onContextMenu={handleMinimapRightClick} />
          {timedStatus && timedStatus.open && (
            <div className="mm-top-bar is-timed-only">
              <span
                className={`mm-timed-tag ${timedUrgent ? 'urgent' : ''} ${timedStatus.accessViaPass ? 'pass' : ''}`}
                title={
                  timedStatus.accessViaPass
                    ? `Vé Mở Cổng · Còn ${formatLongCountdown(timedStatus.remainingMs)}`
                    : `Khung giờ mở · Còn ${formatLongCountdown(timedStatus.remainingMs)}`
                }
              >
                {timedStatus.accessViaPass ? '🎟️' : '⏳'} {formatLongCountdown(timedStatus.remainingMs)}
              </span>
            </div>
          )}
        </div>

        <div className="mm-footer">
          <span className="mm-zone-info">
            <i className="mm-zone-dot" style={{ background: zone.color }} />
            <span className="mm-zone-name">
              V{zone.id} · {zone.name}
            </span>
          </span>
          <kbd className="mm-key">M</kbd>
        </div>
      </button>
    </>
  );
}

const MINIMAP_CSS = `
.mm-card {
  pointer-events: auto;
  width: 176px;
  padding: 5px 4.5px 5.5px;
  border-radius: 14px;
  background: rgba(255, 250, 239, 0.94);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1.5px solid #d4a664;
  box-shadow:
    0 6px 18px rgba(42, 26, 12, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.88);
  display: flex;
  flex-direction: column;
  gap: 4.5px;
  cursor: pointer;
  text-align: left;
  color: #3a2415;
  transition: transform 0.16s ease, border-color 0.18s ease, box-shadow 0.18s ease, background 0.18s ease;
  box-sizing: border-box;
}
.mm-card.is-lantern,
.mm-card.is-aurora,
.mm-card.is-sunset,
.mm-card.is-starfall {
  box-shadow:
    0 6px 20px rgba(15, 10, 28, 0.34),
    0 0 14px rgba(245, 194, 107, 0.24),
    inset 0 1px 0 rgba(255, 255, 255, 0.92);
}
.mm-card.has-frenzy {
  border-color: #d98a2b;
  box-shadow:
    0 6px 18px rgba(42, 26, 12, 0.24),
    0 0 14px rgba(245, 158, 11, 0.32),
    inset 0 1px 0 rgba(255, 255, 255, 0.92);
}
.mm-card:hover {
  transform: translateY(-1px);
  background: rgba(255, 253, 246, 0.98);
  border-color: #c28735;
  box-shadow:
    0 9px 22px rgba(42, 26, 12, 0.28),
    0 0 0 2px rgba(212, 166, 100, 0.22),
    inset 0 1px 0 rgba(255, 255, 255, 0.95);
}
.mm-card:active {
  transform: translateY(0);
}

.mm-stage {
  position: relative;
  width: 100%;
  height: 112px;
  border-radius: 10px;
  overflow: hidden;
  background: #0d2a42;
  box-shadow:
    0 0 0 1px rgba(154, 104, 44, 0.38),
    0 1px 0 rgba(255, 255, 255, 0.80);
  box-sizing: border-box;
}
.mm-canvas {
  display: block;
  width: 100%;
  height: 100%;
  border-radius: 10px;
}

.mm-top-bar {
  position: absolute;
  top: 4px;
  left: 4px;
  right: 4px;
  display: flex;
  align-items: flex-start;
  justify-content: flex-end;
  pointer-events: none;
  z-index: 2;
}
.mm-timed-tag {
  padding: 1.5px 6px;
  border-radius: 999px;
  background: rgba(34, 21, 10, 0.88);
  border: 1px solid rgba(244, 198, 110, 0.78);
  color: #fef3c7;
  font-size: 8.8px;
  font-weight: 900;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
  white-space: nowrap;
  box-shadow: 0 2px 8px rgba(15, 10, 5, 0.48);
}
.mm-timed-tag.pass {
  border-color: #fbbf24;
  color: #fde68a;
}
.mm-timed-tag.urgent {
  background: linear-gradient(135deg, #f59e0b, #dc2626);
  border-color: #fef08a;
  color: #ffffff;
  animation: mmTimedPulse 1.1s ease-in-out infinite;
}
@keyframes mmTimedPulse {
  0%, 100% { transform: scale(1); filter: brightness(1); }
  50% { transform: scale(1.06); filter: brightness(1.12); }
}

.mm-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
  padding: 0 3.5px;
  min-width: 0;
}
.mm-zone-info {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  flex: 1;
}
.mm-zone-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 0 1.25px rgba(58, 36, 21, 0.24);
}
.mm-zone-name {
  font-size: 10.6px;
  font-weight: 800;
  color: #3a2415;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  letter-spacing: -0.01em;
}
.mm-key {
  flex-shrink: 0;
  padding: 1px 5px;
  border-radius: 5px;
  background: #f2e2c2;
  border: 1px solid #d9b273;
  color: #7a4c18;
  font-family: var(--font-ui, system-ui, sans-serif);
  font-size: 9px;
  font-weight: 800;
  line-height: 1.3;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65);
  transition: background 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.mm-card:hover .mm-key {
  background: #e9d1a0;
  border-color: #c28735;
  color: #54310c;
}

@media (max-width: 640px) {
  .mm-card {
    width: 100%;
    padding: 4px 3.5px 4.5px;
    border-radius: 12px;
    gap: 3px;
  }
  .mm-stage {
    height: 76px;
    border-radius: 8px;
  }
  .mm-canvas {
    border-radius: 7px;
    object-fit: cover;
    object-position: center;
  }
  .mm-top-bar {
    top: 3px;
    left: 3px;
    right: 3px;
  }
  .mm-timed-tag {
    font-size: 7.8px;
    padding: 1px 4.5px;
  }
  .mm-zone-name {
    font-size: 9.2px;
  }
  .mm-key {
    display: none;
  }
}
@media (max-height: 500px) {
  .mm-card {
    width: 100%;
    padding: 3px 3px 3.5px;
    border-radius: 10px;
    gap: 2.5px;
  }
  .mm-stage {
    height: 58px;
    border-radius: 7px;
  }
  .mm-canvas {
    border-radius: 6px;
    object-fit: cover;
    object-position: center;
  }
  .mm-zone-name {
    font-size: 8.8px;
  }
  .mm-key {
    display: none;
  }
}
`;
