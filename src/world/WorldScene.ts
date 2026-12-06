import Phaser from 'phaser';
import { FEET_Y, FRAME_W, ORIGIN_Y, SKIN_TONES, lookOf, type AvatarLook, type HairStyle } from '../art/avatar';
import {
  CHIBI_RIG_META,
  SHEET_FRAME_H,
  SHEET_FRAME_NAMES,
  SHEET_FRAME_W,
  bakeChibiPhaserSheet,
  bakePlayerSpritesheet,
  paperDollSignature,
  sheetFrameRect,
} from '../art/chibiRig';
import {
  ALL_CHIBI_IDS,
  PLAYABLE_CHIBI_IDS,
  chibiBackSpriteUrl,
  chibiBaseSpriteUrl,
  chibiSpriteUrl,
  getChibiBaseImage,
  isPlayableChibiId,
  resolveChibiId,
  type PlayableChibiId,
} from '../art/chibiSprites';
import { heroLook } from '../art/heroLook';
import { BASE_DOLL_ANCHORS } from '../art/paperDoll';
import { ROD_STYLE } from '../art/rodArt';
import { darkness, gameHour, isNight } from '../game/clock';
import { getEffectiveWeather, type WeatherId } from '../game/config/weather';
import {
  EVENT_ZONE_TELEPORT,
  MAP_DISPLAY_NAME,
  formatLongCountdown,
  getActiveLakeEvent,
  getTimedMapStatus,
  isTimedMap,
} from '../game/config/events';
import { getActiveSeaBossSchedule, getDriftingSalvageWave } from '../game/config/phase7Events';
import { CUSTOM_BOAT_BY_ID } from '../game/config/phase8Features';
import { ZONE_BY_ID, detectFishingZone } from '../game/config/fishingZones';
import { getCurrentSeason } from '../game/config/seasons';
import { BOBBER_BY_ID, REEL_BY_ID } from '../game/config/tackle';
import { TITLE_BY_ID, TITLE_STYLES, getTitleStyle, type TitleStyleId } from '../game/config/titles';
import { getActiveMicroEvent, getApexVortexStatus } from '../game/config/fishingFeatures';
import { heldItem } from '../game/logic/hotbar';
import { collectBoatTrawlScoop, getBoatStats } from '../game/logic/fishingFeatures';
import { harvestCrabTrap } from '../game/logic/life';
import { collectDriftingSalvage, getActiveGoldenSpotBuff } from '../game/logic/phase7Events';
import { getActivePetFishingBonuses, getEquippedBoat } from '../game/logic/phase8Features';
import { playerStats, resolveProfileChibiId } from '../game/logic/player';
import { npcQuestState } from '../game/logic/story';
import { hashStr } from '../game/utils';
import type { CrabTrapSlot, CustomBoatId, GameState, RoomBlessingKind } from '../game/types';
import {
  broadcastCampfire,
  broadcastChumHotspot,
  broadcastEmote,
  broadcastPlayerState,
  buildOnlinePlayerBroadcast,
  getActiveUser,
  joinMapRoom,
  leaveMapRoom,
  leaveWorldLobby,
  updateWorldLobbyPresence,
  useOnline,
  type OnlinePlayerAppearance,
  type OnlinePlayerBroadcast,
  type RemoteFishingState,
} from '../services/online';
import { useGame } from '../store';
import { bus, controls, worldInfo, type FishFxEvent, type PanelId, type PhotoModeEvent } from './bus';
import { FolkActor, StoryNpcActor, buildMapFolk } from './folk';
import { isMapId, loadMap, type MapData, type TownMapId } from './map';
import {
  BOAT_HULL_PAD_X,
  BOAT_HULL_PAD_Y,
  BOAT_NAV_PAD_X,
  BOAT_NAV_PAD_Y,
  LAND_NAV_PAD_X,
  LAND_NAV_PAD_Y,
  SpatialObstacleIndex,
  buildFineNavGrid,
  collectMapBoatObstacles,
  collectMapLandObstacles,
  createBoatClearChecker,
  createBoatSegmentChecker,
  createLandClearChecker,
  createLandSegmentChecker,
  findShortestPath,
  hasThickLineOfSight,
  type ObstacleRect,
  type PathfindGrid,
  type Point2D,
} from './pathfinding';
import { sfx } from './sfx';
import {
  T,
  TILE,
  createAnims,
  generateTextures,
  isWaterTile,
  renderHero,
  waterBaseTile,
} from './textures';
import {
  BOAT_BACK_TEXTURE_KEYS,
  BOAT_FRONT_TEXTURE_KEYS,
  BOAT_OAR_TEXTURE_KEYS,
  BOAT_TEXTURE_KEYS,
  PHASE8_FX_KEYS,
} from './boatFxTextures';
import { renderOrganicTerrainCanvas } from './worldTerrain';

const RARITY_HEX: Record<string, number> = {
  common: 0xe2e8f0,
  uncommon: 0x4ade80,
  rare: 0x38bdf8,
  epic: 0xc084fc,
  legendary: 0xfacc15,
  mythic: 0xff2e93,
};

const CHUNK = 16 * T;
type Dir = 'down' | 'up' | 'left' | 'right';
type ChibiAnimSuffix = 'idle' | 'walk' | 'walk_side' | 'reel' | 'idle_up' | 'walk_up' | 'boat' | 'boat_up';
type Body = Phaser.Types.Physics.Arcade.SpriteWithDynamicBody;

/** Bộ đếm khóa texture động (tránh đụng độ & dọn dẹp sạch GPU/Canvas qua mọi lần chuyển bản đồ) */
let dynamicDollSheetSeq = 0;
const trackedDynamicDollTextures = new Set<string>();
const trackedDynamicDollAnims = new Set<string>();

/** Ghi nhớ các nút Rương Chìm / Chai Thư đã nhặt trong đợt hiện tại (tránh nhặt trùng khi chuyển bản đồ) */
let lastTrackedSalvageWaveId = '';
const collectedSalvageKeys = new Set<string>();

interface DriftingSalvageNode {
  key: string;
  slotIdx: number;
  kind: 'chest' | 'bottle';
  x: number;
  y: number;
  tx: number;
  ty: number;
  zoneId: number;
  phase: number;
  sprite: Phaser.GameObjects.Image;
  ripple: Phaser.GameObjects.Image;
  halo: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
}

interface DynamicDollSheetHandle {
  texKey: string;
  animPrefix: string;
  animKeys: string[];
  sig: string;
}

interface RemotePlayerActor {
  userId: string;
  name: string;
  chibiId: PlayableChibiId;
  dollSig: string;
  texKey: string;
  animPrefix: string;
  animKeys: string[];
  hasDynamicSheet: boolean;
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  nameTag: Phaser.GameObjects.Text;
  titleTag: Phaser.GameObjects.Text;
  titleId: string | null;
  tagMythic: boolean;
  tagStyle: TitleStyleId | null;
  wingsImg: Phaser.GameObjects.Image;
  heldImg: Phaser.GameObjects.Image;
  pet: Phaser.GameObjects.Sprite;
  petShadow: Phaser.GameObjects.Image;
  petHalo: Phaser.GameObjects.Image;
  petEvoLv: number;
  lastPetSparkAt: number;
  wingsId: string | null;
  petId: string | null;
  rodId: string;
  inBoat: boolean;
  boatId: CustomBoatId;
  boatSprite?: Phaser.GameObjects.Image;
  boatFrontSprite?: Phaser.GameObjects.Image;
  boatOarSprite?: Phaser.GameObjects.Image;
  boatShadow?: Phaser.GameObjects.Image;
  boatRowPhase: number;
  partyId: string | null;
  fishing: RemoteFishingState | null;
  fishLine: Phaser.GameObjects.Graphics;
  bobber: Phaser.GameObjects.Image;
  bobberRipple: Phaser.GameObjects.Image;
  bobberTexId: string;
  lastSplashAt: number;
  lastWakeAt: number;
  targetX: number;
  targetY: number;
  facing: Dir;
  moving: boolean;
  lastAppearance: OnlinePlayerAppearance;
  peerData: OnlinePlayerBroadcast;
  emoteBubble?: Phaser.GameObjects.Text;
  emoteAt: number;
}

interface PlayerCampfire {
  ownerId: string;
  ownerName?: string;
  x: number;
  y: number;
  expiresAt: number;
  sprite: Phaser.GameObjects.Sprite;
  particles: Phaser.GameObjects.Particles.ParticleEmitter;
  ringGfx: Phaser.GameObjects.Graphics;
  label: Phaser.GameObjects.Text;
  /** true nếu lửa trại vừa nhóm đè sát chân người chơi — tạm hoãn collider tới khi nhân vật bước ra */
  colliderDeferred?: boolean;
}

interface CrabBuoyActor {
  id: string;
  x: number;
  y: number;
  readyAt: number;
  ready: boolean;
  sprite: Phaser.GameObjects.Image;
  ripple: Phaser.GameObjects.Image;
  badge: Phaser.GameObjects.Text;
  phase: number;
}

const DIR_VEC: Record<Dir, [number, number]> = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] };
const PLAYER_SPEED = 92;
const TEXT_FONT = 'system-ui, "Segoe UI", sans-serif';

/** 28 asset 2D vẽ tay chất lượng studio cho Vịnh Thanh Bình, Quần Đảo San Hô Hoàng Hôn, Cổ Trấn Hoa Đăng & Vịnh Cực Quang Bắc Cực */
const WORLD_PNG_ASSETS: Record<string, string> = {
  w_fishshop: './assets/world/b_fishshop.png',
  w_stylist: './assets/world/b_stylist.png',
  w_teahouse: './assets/world/b_teahouse.png',
  w_lighthouse: './assets/world/b_lighthouse.png',
  w_sakura: './assets/world/tree_sakura.png',
  w_oak: './assets/world/tree_oak.png',
  w_pine: './assets/world/tree_pine.png',
  w_boat: './assets/world/boat_wooden.png',
  w_lantern: './assets/world/prop_lantern.png',
  w_board: './assets/world/prop_board.png',
  w_lotus: './assets/world/prop_lotus.png',
  // 6 asset 2D nhiệt đới studio cho Quần Đảo San Hô Hoàng Hôn & Vịnh San Hô
  w_tikishop: './assets/world/b_tikishop.png',
  w_pearlshrine: './assets/world/b_pearlshrine.png',
  w_shipwreck: './assets/world/prop_shipwreck.png',
  w_palm: './assets/world/tree_palm.png',
  w_resort_villa: './assets/world/b_resort_villa.png',
  w_tiki_totem: './assets/world/prop_tiki_totem.png',
  // 6 asset 2D Hội An studio cho Cổ Trấn Hoa Đăng Ven Sông ('lantern_town')
  w_lantern_shop: './assets/world/b_lantern_shop.png',
  w_silk_boutique: './assets/world/b_silk_boutique.png',
  w_pagoda_shrine: './assets/world/b_pagoda_shrine.png',
  w_bamboo: './assets/world/tree_bamboo.png',
  w_silk_lantern: './assets/world/prop_silk_lantern.png',
  w_river_lantern: './assets/world/prop_river_lantern.png',
  // 5 asset 2D Bắc Cực studio cho Vịnh Cực Quang Bắc Cực ('aurora_fjord')
  w_aurora_lodge: './assets/world/b_aurora_lodge.png',
  w_ice_boutique: './assets/world/b_ice_boutique.png',
  w_onsen_pavilion: './assets/world/b_onsen_pavilion.png',
  w_viking_ship: './assets/world/prop_viking_ship.png',
  w_aurora_lantern: './assets/world/prop_aurora_lantern.png',
};

interface ShoreFoamEdge {
  x: number;
  y: number;
  side: 'N' | 'S' | 'W' | 'E';
  phase: number;
  tint: number;
  isDock: boolean;
}

interface CloudShadow {
  img: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  baseAlpha: number;
}

interface AmbientCritter {
  kind: 'butterfly' | 'dragonfly' | 'firefly' | 'aurora_wisp' | 'snow_sparkle';
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
  accent: number;
  phase: number;
  radius: number;
  hoverUntil: number;
  targetX: number;
  targetY: number;
}

type FishPhase = 'windup' | 'whip' | 'wait' | 'reel' | 'catch';

interface Interactable {
  x: number;
  y: number;
  r: number;
  label: () => string | null;
  run: () => void;
}

interface ManifestTex {
  key: string;
  file: string;
  frames?: Record<string, [number, number, number, number]>;
  grid?: { w: number; h: number; names: string[] };
}

interface WaterTileEntry {
  x: number;
  y: number;
  base: number;
}

interface FishShadow {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  angle: number;
  speed: number;
  size: number;
  zoneId: number;
  phase: number;
  state: 'cruise' | 'curious' | 'hooked' | 'flee' | 'hidden';
  targetX: number;
  targetY: number;
  pauseUntil: number;
  respawnAt: number;
  /** Bậc bóng cá (Sight-Casting): bóng lớn / lấp lánh vàng / tím thần thoại! */
  tier?: 'normal' | 'large' | 'rare' | 'mythic';
}

interface WaterHotspot {
  id: number;
  tx: number;
  ty: number;
  x: number;
  y: number;
  zoneId: number;
  /** 'shore' = gần bờ, 'deep' = vùng nước cá hiếm ngoài khơi cho thuyền (+38% hiếm), 'chum' = xô thính */
  kind?: 'shore' | 'deep' | 'chum';
  phase: number;
  born: number;
  expiresAt: number;
  lastBubbleAt: number;
  lastJumpAt: number;
}

interface ShootingStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  dur: number;
  len: number;
  color: number;
  reflectWater: boolean;
}

interface ActiveFishGear {
  rodGfx: Phaser.GameObjects.Graphics;
  lineGfx: Phaser.GameObjects.Graphics;
  bobber: Phaser.GameObjects.Image;
  bobberGlow: Phaser.GameObjects.Image | null;
  ripple: Phaser.GameObjects.Image;
  dir: [number, number];
  baseTarget: { x: number; y: number };
  landed: boolean;
  phase: FishPhase;
  phaseStart: number;
  phaseElapsed: number;
  phaseDur: number;
  castPower: number;
  flightStart: { x: number; y: number };
  trailStep: number;
  windupTimer: Phaser.Time.TimerEvent | null;
  flightTween: Phaser.Tweens.Tween | null;
  lastFightSplash: number;
  tension: number;
  targetTension: number;
  progress: number;
  biteActive: boolean;
  reelAngle: number;
  lastReelSfx: number;
  lastStressSfx: number;
  hookedShadow: FishShadow | null;
}

const game = () => useGame.getState().game;

const hexToInt = (hex: string | undefined, fallback = 0xffffff): number => {
  if (!hex) return fallback;
  const n = parseInt(hex.replace('#', ''), 16);
  return Number.isFinite(n) ? n : fallback;
};

const lerpColor = (a: number, b: number, t: number): number => {
  const k = Math.max(0, Math.min(1, t));
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  return (Math.round(ar + (br - ar) * k) << 16) | (Math.round(ag + (bg - ag) * k) << 8) | Math.round(ab + (bb - ab) * k);
};

export class WorldScene extends Phaser.Scene {
  player!: Body;
  playerShadow!: Phaser.GameObjects.Image;
  collideMap?: Phaser.Tilemaps.Tilemap;
  collideLayer!: Phaser.Tilemaps.TilemapLayer;
  playerCollider!: Phaser.Physics.Arcade.Collider;
  private propColliders: Phaser.Physics.Arcade.StaticGroup | null = null;
  private playerPropCollider: Phaser.Physics.Arcade.Collider | null = null;
  private landObstacleRects: ObstacleRect[] = [];
  private landObstacleIndex: SpatialObstacleIndex | null = null;
  private boatObstacleRects: ObstacleRect[] = [];
  private boatObstacleIndex: SpatialObstacleIndex | null = null;
  private boatHullClearFn: ((px: number, py: number) => boolean) | null = null;
  private boardedMooredIndex = -1;
  private mooredBoatVisuals: { img: Phaser.GameObjects.Image; sh: Phaser.GameObjects.Image }[] = [];

  inBoat = false;
  boatSprite: Phaser.GameObjects.Image | null = null;
  private boatFrontSprite: Phaser.GameObjects.Image | null = null;
  private boatOarSprite: Phaser.GameObjects.Image | null = null;
  private boatShadow: Phaser.GameObjects.Image | null = null;
  private boatRowPhase = 0;
  private readonly BOAT_DISPLAY_W = 56;
  private readonly BOAT_ORIGIN_Y = 0.72;
  private readonly BOAT_HERO_ORIGIN_Y = 0.76;
  private readonly BOAT_HERO_SCALE_MULT = 0.94;

  private currentMapId: TownMapId = 'lake';
  private pendingSpawn: [number, number] | null = null;
  private switchingMap = false;
  private switchedMap = false;

  private m!: MapData;
  private solid: boolean[][] = [];
  private boatSolid: boolean[][] = [];
  private waterTiles: WaterTileEntry[] = [];
  private waterSet = new Set<number>();

  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private facing: Dir = 'down';
  private moveDir: Dir = 'down';
  private curVx = 0;
  private curVy = 0;
  private moveTiltAngle = 0;
  private camLookX = 0;
  private camLookY = 0;
  private lastDirTap: { dir: Dir | null; at: number } = { dir: null, at: 0 };
  private doubleTapSprinting = false;
  private idleSinceMs = 0;
  private lastSpeedStreakAt = 0;
  private boatFlipX = false;
  private heroChibiId: PlayableChibiId = 'm_angler';
  private heroDollTexKey = '';
  private heroDollAnimPrefix = '';
  private heroDollAnims: string[] = [];
  private heroDollSig = '';
  private lastRodId = '';
  private lastDressFxAt = 0;
  private pendingDressSparkle = false;
  private sceneAlive = false;
  private remotePlayers = new Map<string, RemotePlayerActor>();
  private readonly CHIBI_SCALE = 0.146 * (192 / SHEET_FRAME_W);
  private readonly STATIC_CHIBI_SCALE = 0.073;
  private readonly MAX_REMOTE_DYNAMIC_SHEETS = 10;
  private lookKey = '';
  private paused = false;
  private stats = playerStats(game());

  // Tìm đường ngắn nhất (A* 8 hướng + làm mượt LOS) khi click/chạm, click tương tác & nhấn giữ kéo lái mượt mà
  private walkTarget: Point2D | null = null;
  private walkPath: Point2D[] = [];
  private walkPathIdx = 0;
  private walkGoalRaw: Point2D | null = null;
  private walkReachedExact = true;
  private walkPathSprint = false;
  private walkRepathCount = 0;
  private pendingInteract: Interactable | null = null;
  private pendingInteractDist = 26;
  private pendingFaceTarget: Point2D | null = null;
  private lastClickWalkAt = 0;
  private lastClickWalkPos: Point2D = { x: 0, y: 0 };
  private lastHoldPathAt = 0;
  private landNavGrid: PathfindGrid | null = null;
  private boatNavGrid: PathfindGrid | null = null;
  private pointerHeld = false;
  private walkPointerId: number | null = null;
  private holdPointer: Phaser.Input.Pointer | null = null;
  private pointerDownAt = 0;
  private pointerDownScreen = { x: 0, y: 0 };
  private pointerDragged = false;
  private walkBlockedMs = 0;
  private walkLastPos = { x: 0, y: 0 };
  private walkMarkerGfx!: Phaser.GameObjects.Graphics;
  private walkMarkerRings: { x: number; y: number; born: number; color?: number }[] = [];
  private lastHoldRingAt = 0;

  private interactables: Interactable[] = [];
  private ferryIt: Interactable | null = null;
  private target: Interactable | null = null;
  private promptLabel: string | null = null;
  private areaKey = '';
  private timers = { save: 0, sync: 0, env: 0, ripple: 0 };
  private unsubs: (() => void)[] = [];

  private npcMarkers: { id: string; marker: Phaser.GameObjects.Text }[] = [];
  private storyNpcs: StoryNpcActor[] = [];
  private folks: FolkActor[] = [];
  private nightWindows: Phaser.GameObjects.Rectangle[] = [];
  private lampLights: { x: number; y: number; color: number }[] = [];
  private lampGroundSpots: { x: number; y: number; color: number; reflectX: number; reflectY: number }[] = [];
  private cottageLights: [number, number][] = [];
  private glows: { x: number; y: number; color: number; radius?: number }[] = [];
  private campfires: [number, number][] = [];
  private lighthouseDome = { x: 0, y: 0 };
  private hasLighthouse = false;
  private coralResortPoints: [number, number][] = [];
  private pearlShrinePoints: [number, number][] = [];
  private lanternTownPoints: [number, number][] = [];
  private lanternPagodaPoints: [number, number][] = [];
  private auroraOnsenPoints: [number, number][] = [];
  private volcanicVents: [number, number][] = [];
  private abyssPools: [number, number][] = [];
  private sunGatePoints: [number, number][] = [];
  private starfallCraterPoints: [number, number][] = [];
  private waystoneBadges: { x: number; y: number; text: Phaser.GameObjects.Text }[] = [];
  private ferryBadge: { x: number; y: number; text: Phaser.GameObjects.Text } | null = null;
  private activeNpcBubble: Phaser.GameObjects.Text | null = null;
  private nextNpcBubbleAllowedAt = 0;
  private greetedBubbles = new WeakSet<Phaser.GameObjects.Text>();
  private frenzyZoneId = -1;
  private frenzyWaterSpots: [number, number][] = [];
  private frenzyZoneCenter = { x: -9999, y: -9999 };
  private frenzyBadge: Phaser.GameObjects.Text | null = null;
  private timedWarned60s = false;
  private timedExpiredPending = false;
  private lastTimedCheckAt = 0;

  // Điểm Sủi Bọt Cá Hiếm ven bờ & Vùng Cá Hiếm Ngoài Khơi dành cho thuyền (live Water Hotspots)
  private hotspotGfx!: Phaser.GameObjects.Graphics;
  private hotspotCandidates: { tx: number; ty: number; x: number; y: number; zoneId: number }[] = [];
  private deepHotspotCandidates: { tx: number; ty: number; x: number; y: number; zoneId: number }[] = [];
  private hotspots: WaterHotspot[] = [];
  private hotspotSeq = 0;
  private activeCastHotspotId: number | null = null;
  private shootingStars: ShootingStar[] = [];
  private nextShootingStarAt = 0;

  // Quản lý chunk cảnh vật mượt mà
  private chunks = new Map<string, Phaser.GameObjects.GameObject[]>();
  private shownChunks = new Set<string>();

  // Mặt nước động, bọt mép bờ, vệt bọt chữ V sau đuôi thuyền, bóng cá bơi, bóng mây, sinh vật bay & khí quyển
  private waterFxGfx!: Phaser.GameObjects.Graphics;
  private worldPoolFxGfx!: Phaser.GameObjects.Graphics;
  private shoreFoamGfx!: Phaser.GameObjects.Graphics;
  private shoreFoamEdges: ShoreFoamEdge[] = [];
  private boatWakeGfx!: Phaser.GameObjects.Graphics;
  private boatWakes: { x: number; y: number; angle: number; born: number }[] = [];
  private lastWakeFoamAt = 0;
  private fishShadowGfx!: Phaser.GameObjects.Graphics;
  private fishShadows: FishShadow[] = [];
  private cloudShadows: CloudShadow[] = [];
  private ambientCrittersGfx!: Phaser.GameObjects.Graphics;
  private ambientCritters: AmbientCritter[] = [];
  private lighthouseBeamGfx!: Phaser.GameObjects.Graphics;
  private auroraCurtainGfx!: Phaser.GameObjects.Graphics;
  private nightRect!: Phaser.GameObjects.Rectangle;
  private tintRect!: Phaser.GameObjects.Rectangle;
  private lightPool: Phaser.GameObjects.Image[] = [];
  private groundLightPool: Phaser.GameObjects.Image[] = [];
  private nightNow = false;
  private rainNow = false;
  private weatherNow: WeatherId = 'clear';
  private lastAnnouncedWeatherKey = '';
  private nextStormFlashAt = 0;
  private rain!: Phaser.GameObjects.Particles.ParticleEmitter;
  private weatherWindFx: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private weatherFogRect: Phaser.GameObjects.Rectangle | null = null;
  private stormFlashRect: Phaser.GameObjects.Rectangle | null = null;
  private fireflies!: Phaser.GameObjects.Particles.ParticleEmitter;
  private zonePetals!: Phaser.GameObjects.Particles.ParticleEmitter;
  private zoneSnow!: Phaser.GameObjects.Particles.ParticleEmitter;
  private coralSparkles: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private coralHibiscus: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private coralEmbers: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private shrineFireflies: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private lanternSparks: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private lanternPetals: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private bambooLeaves: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private bambooMist: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private lanternBayMotes: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private pagodaFireflies: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private auroraSnow: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private auroraBlizzard: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private auroraSparkles: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private auroraRibbons: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private onsenAuroraMotes: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  private sunsetPetals: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private sunsetSparkles: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private starfallMotes: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private starfallWisps: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private seasonFx: Record<'petal' | 'sparkle' | 'leaf' | 'snow', Phaser.GameObjects.Particles.ParticleEmitter> = {} as never;

  // Phase 4: Biểu cảm/Chat nổi, Lửa Trại tự nhóm, Phao Lồng Cua, Lưới Kéo Thuyền, Chế Độ Chụp Ảnh Live
  private heroEmoteBubble: Phaser.GameObjects.Text | null = null;
  private lastRealtimeBroadcastAt = 0;
  private lastBroadcastPos = { x: 0, y: 0, dir: 'down' as Dir };
  private playerCampfires: PlayerCampfire[] = [];
  private crabBuoys = new Map<string, CrabBuoyActor>();
  private lastTrawlAt = 0;
  private photoModeActive = false;
  private photoModeZoom = 1.0;
  private photoModePose = 'idle';
  private photoModeHideUi = false;
  private savedPrePhotoZoom: number | null = null;

  // Phase 7: Vòng Xoáy & Bóng Thủy Quái, Rương/Chai Thư Trôi Dạt, Điểm Câu Hoàng Kim & Dịch Chuyển Sự Kiện 1 Chạm
  private pendingEventTeleport: { zoneId?: number; label?: string } | null = null;
  private phase7Gfx!: Phaser.GameObjects.Graphics;
  private seaBossCycleId = '';
  private seaBossSpot: { x: number; y: number; tx: number; ty: number; zoneId: number } | null = null;
  private seaBossSilhouette: Phaser.GameObjects.Image | null = null;
  private seaBossBadge: Phaser.GameObjects.Text | null = null;
  private seaBossHpGfx: Phaser.GameObjects.Graphics | null = null;
  private seaBossLastHpKey = '';
  private salvageWaveId = '';
  private driftingSalvageNodes: DriftingSalvageNode[] = [];
  private goldenSpotZoneId = -1;
  private goldenSpotPos: { x: number; y: number; tx: number; ty: number; zoneId: number } | null = null;
  private goldenSpotBadge: Phaser.GameObjects.Text | null = null;

  // Thời trang, thú cưng, cần câu trên tay & danh hiệu
  private wingsImg!: Phaser.GameObjects.Image;
  private pet!: Phaser.GameObjects.Sprite;
  private petShadow!: Phaser.GameObjects.Image;
  private petHalo!: Phaser.GameObjects.Image;
  private localPetEvoLv = 0;
  private lastLocalPetSparkAt = 0;
  private currentBoatId: CustomBoatId = 'boat_bamboo';
  private lastWakeSparkAt = 0;
  private blessingTimers: Phaser.Time.TimerEvent[] = [];
  private cosKey = '';
  private heldImg!: Phaser.GameObjects.Image;
  private handGrip!: Phaser.GameObjects.Graphics;
  private nameTag!: Phaser.GameObjects.Text;
  private titleTag!: Phaser.GameObjects.Text;
  private tagMythic = false;
  private tagStyle: TitleStyleId | null = null;
  private tagHueAt = 0;
  private tagKey = '';

  // Hệ thống câu cá 5 pha sống động & camera toàn cảnh có zoom cuộn chuột
  private fishZone = false;
  private castTarget: { x: number; y: number; dx: number; dy: number } | null = null;
  private castIt: Interactable = { x: -999, y: -999, r: 16, label: () => null, run: () => {} };
  private fishGear: ActiveFishGear | null = null;
  private baseZoom = 2.44;
  private userZoomMult = 1;
  private readonly MIN_ZOOM = 1.75;
  private readonly MAX_ZOOM = 3.15;
  private lastBoatWake = 0;
  private lastStepDust = 0;
  private celebrateUntil = 0;
  private celebrateStart = 0;
  private fishJumpTimer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super('world');
  }

  init(data?: { map?: TownMapId; spawn?: [number, number]; eventZoneId?: number; eventLabel?: string }) {
    const gNow = game();
    const savedMap = gNow.player.map;
    let targetMap: TownMapId = data?.map ?? (isMapId(savedMap) ? savedMap : 'lake');
    // An toàn khi tải lại trang: nếu bản đồ khung giờ đã khép cổng & hết vé thì tự động về bến Vịnh Thanh Bình
    if (isTimedMap(targetMap)) {
      const st = getTimedMapStatus(targetMap, Date.now(), gNow.mapPasses);
      if (!st.open) {
        targetMap = 'lake';
        this.pendingSpawn = null;
      } else {
        this.pendingSpawn = data?.spawn ?? null;
      }
    } else {
      this.pendingSpawn = data?.spawn ?? null;
    }
    this.currentMapId = targetMap;
    this.switchedMap = Boolean(data?.map);
    this.switchingMap = false;
    this.pendingEventTeleport =
      data?.eventZoneId !== undefined || data?.eventLabel
        ? { zoneId: data?.eventZoneId, label: data?.eventLabel }
        : null;

    // Đặt lại sạch toàn bộ tham chiếu cũ khi khởi động lại Scene sang bản đồ mới
    this.inBoat = false;
    this.boatSprite = null;
    this.boatFrontSprite = null;
    this.boatOarSprite = null;
    this.boatShadow = null;
    this.boatRowPhase = 0;
    this.solid = [];
    this.boatSolid = [];
    this.waterTiles = [];
    this.waterSet.clear();
    this.facing = 'down';
    this.moveDir = 'down';
    this.curVx = 0;
    this.curVy = 0;
    this.moveTiltAngle = 0;
    this.camLookX = 0;
    this.camLookY = 0;
    this.lastDirTap = { dir: null, at: 0 };
    this.doubleTapSprinting = false;
    this.idleSinceMs = 0;
    this.lastSpeedStreakAt = 0;
    this.boatFlipX = false;
    this.heroDollTexKey = '';
    this.heroDollAnimPrefix = '';
    this.heroDollAnims = [];
    this.heroDollSig = '';
    this.lastRodId = '';
    this.lastDressFxAt = 0;
    this.pendingDressSparkle = false;
    this.sceneAlive = false;
    this.remotePlayers.clear();
    this.lookKey = '';
    this.cosKey = '';
    this.tagKey = '';
    this.paused = false;
    this.walkTarget = null;
    this.walkPath = [];
    this.walkPathIdx = 0;
    this.walkGoalRaw = null;
    this.walkReachedExact = true;
    this.walkPathSprint = false;
    this.walkRepathCount = 0;
    this.pendingInteract = null;
    this.pendingInteractDist = 26;
    this.pendingFaceTarget = null;
    this.lastClickWalkAt = 0;
    this.lastClickWalkPos = { x: 0, y: 0 };
    this.lastHoldPathAt = 0;
    this.landNavGrid = null;
    this.boatNavGrid = null;
    this.propColliders = null;
    this.playerPropCollider = null;
    this.landObstacleRects = [];
    this.landObstacleIndex = null;
    this.boatObstacleRects = [];
    this.boatObstacleIndex = null;
    this.boatHullClearFn = null;
    this.boardedMooredIndex = -1;
    this.mooredBoatVisuals = [];
    worldInfo.walkPath = undefined;
    worldInfo.walkPathExact = true;
    this.pointerHeld = false;
    this.walkPointerId = null;
    this.holdPointer = null;
    this.pointerDownAt = 0;
    this.pointerDownScreen = { x: 0, y: 0 };
    this.pointerDragged = false;
    this.walkBlockedMs = 0;
    this.walkLastPos = { x: 0, y: 0 };
    this.walkMarkerRings = [];
    this.lastHoldRingAt = 0;
    this.interactables = [];
    this.ferryIt = null;
    this.target = null;
    this.promptLabel = null;
    this.areaKey = '';
    this.timers = { save: 0, sync: 0, env: 0, ripple: 0 };
    this.unsubs = [];
    this.npcMarkers = [];
    this.storyNpcs = [];
    this.folks = [];
    this.nightWindows = [];
    this.lampLights = [];
    this.lampGroundSpots = [];
    this.cottageLights = [];
    this.glows = [];
    this.campfires = [];
    this.lighthouseDome = { x: 0, y: 0 };
    this.hasLighthouse = false;
    this.coralResortPoints = [];
    this.pearlShrinePoints = [];
    this.lanternTownPoints = [];
    this.lanternPagodaPoints = [];
    this.auroraOnsenPoints = [];
    this.volcanicVents = [];
    this.abyssPools = [];
    this.sunGatePoints = [];
    this.starfallCraterPoints = [];
    this.waystoneBadges = [];
    this.ferryBadge = null;
    this.activeNpcBubble = null;
    this.nextNpcBubbleAllowedAt = 0;
    this.greetedBubbles = new WeakSet();
    this.frenzyZoneId = -1;
    this.frenzyWaterSpots = [];
    this.frenzyZoneCenter = { x: -9999, y: -9999 };
    this.frenzyBadge = null;
    this.timedWarned60s = false;
    this.timedExpiredPending = false;
    this.lastTimedCheckAt = 0;
    this.hotspotCandidates = [];
    this.deepHotspotCandidates = [];
    this.hotspots = [];
    this.activeCastHotspotId = null;
    this.shootingStars = [];
    this.nextShootingStarAt = 0;
    this.heroEmoteBubble = null;
    this.lastRealtimeBroadcastAt = 0;
    this.lastBroadcastPos = { x: 0, y: 0, dir: 'down' };
    this.playerCampfires = [];
    this.crabBuoys.clear();
    this.lastTrawlAt = 0;
    this.photoModeActive = false;
    this.photoModeZoom = 1.0;
    this.photoModePose = 'idle';
    this.photoModeHideUi = false;
    this.savedPrePhotoZoom = null;
    this.seaBossCycleId = '';
    this.seaBossSpot = null;
    this.seaBossSilhouette = null;
    this.seaBossBadge = null;
    this.seaBossHpGfx = null;
    this.seaBossLastHpKey = '';
    this.salvageWaveId = '';
    this.driftingSalvageNodes = [];
    this.goldenSpotZoneId = -1;
    this.goldenSpotPos = null;
    this.goldenSpotBadge = null;
    this.localPetEvoLv = 0;
    this.lastLocalPetSparkAt = 0;
    this.currentBoatId = getEquippedBoat(gNow).id;
    this.lastWakeSparkAt = 0;
    this.blessingTimers = [];
    worldInfo.hotspot = false;
    worldInfo.deepHotspot = false;
    worldInfo.nearCampfire = false;
    worldInfo.onBoat = false;
    worldInfo.nearbyPeers = 0;
    worldInfo.hotspots = [];
    worldInfo.apexSpot = null;
    worldInfo.activeSeaBossSpot = null;
    worldInfo.driftingSalvageCount = 0;
    this.chunks.clear();
    this.shownChunks.clear();
    this.shoreFoamEdges = [];
    this.boatWakes = [];
    this.lastWakeFoamAt = 0;
    this.fishShadows = [];
    this.cloudShadows = [];
    this.ambientCritters = [];
    this.lightPool = [];
    this.groundLightPool = [];
    this.coralSparkles = null;
    this.coralHibiscus = null;
    this.coralEmbers = null;
    this.shrineFireflies = [];
    this.lanternSparks = null;
    this.lanternPetals = null;
    this.bambooLeaves = null;
    this.bambooMist = null;
    this.lanternBayMotes = null;
    this.pagodaFireflies = [];
    this.auroraSnow = null;
    this.auroraBlizzard = null;
    this.auroraSparkles = null;
    this.auroraRibbons = null;
    this.onsenAuroraMotes = [];
    this.sunsetPetals = null;
    this.sunsetSparkles = null;
    this.starfallMotes = null;
    this.starfallWisps = null;
    this.weatherWindFx = null;
    this.weatherFogRect = null;
    this.stormFlashRect = null;
    this.lastAnnouncedWeatherKey = '';
    this.nextStormFlashAt = 0;
    this.seasonFx = {} as never;
    this.nightNow = false;
    this.rainNow = false;
    this.fishZone = false;
    this.castTarget = null;
    this.fishGear = null;
    this.lastBoatWake = 0;
    this.lastStepDust = 0;
    this.celebrateUntil = 0;
    this.celebrateStart = 0;
    this.fishJumpTimer = null;
  }

  preload() {
    for (const id of ALL_CHIBI_IDS) {
      const key = `chibi_${id}`;
      if (!this.textures.exists(key)) this.load.image(key, chibiSpriteUrl(id));
      const backUrl = chibiBackSpriteUrl(id);
      const backKey = `chibi_${id}_back`;
      if (backUrl && !this.textures.exists(backKey)) this.load.image(backKey, backUrl);
    }
    // Tải trước toàn bộ 12 mannequin nền gốc `base_<id>.png` cho hệ thống Hybrid Studio Paper-Doll
    for (const id of PLAYABLE_CHIBI_IDS) {
      const baseUrl = chibiBaseSpriteUrl(id);
      const baseKey = `chibi_base_${id}`;
      if (baseUrl && !this.textures.exists(baseKey)) this.load.image(baseKey, baseUrl);
    }
    for (const [key, url] of Object.entries(WORLD_PNG_ASSETS)) {
      if (!this.textures.exists(key)) this.load.image(key, url);
    }
    if (!this.cache.json.exists('asset-manifest')) {
      this.load.json('asset-manifest', 'assets/manifest.json');
      this.load.once('filecomplete-json-asset-manifest', (_k: string, _t: string, data: { textures?: ManifestTex[] }) => {
        for (const t of data?.textures ?? []) {
          if (!this.textures.exists(t.key)) this.load.image(t.key, `assets/${t.file}`);
        }
      });
    }
  }

  /** Tạo bóng tiếp xúc elip siêu mềm & bóng mây xanh ngọc lững lờ dùng chung toàn thế giới */
  private buildSoftWorldTextures() {
    if (!this.textures.exists('soft_shadow')) {
      const tex = this.textures.createCanvas('soft_shadow', 128, 64)!;
      const ctx = tex.getContext();
      const grad = ctx.createRadialGradient(64, 32, 6, 64, 32, 60);
      grad.addColorStop(0, 'rgba(9, 22, 38, 0.42)');
      grad.addColorStop(0.55, 'rgba(9, 22, 38, 0.22)');
      grad.addColorStop(0.85, 'rgba(9, 22, 38, 0.06)');
      grad.addColorStop(1, 'rgba(9, 22, 38, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(64, 32, 60, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
      tex.refresh();
    }

    if (!this.textures.exists('cloud_shadow')) {
      const tex = this.textures.createCanvas('cloud_shadow', 256, 144)!;
      const ctx = tex.getContext();
      const lobes: [number, number, number, number][] = [
        [128, 76, 98, 48],
        [86, 68, 68, 42],
        [168, 68, 70, 40],
        [124, 54, 62, 38],
      ];
      for (const [cx, cy, rx, ry] of lobes) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        const grad = ctx.createRadialGradient(0, 0, rx * 0.12, 0, 0, rx);
        grad.addColorStop(0, 'rgba(4, 36, 52, 0.72)');
        grad.addColorStop(0.55, 'rgba(4, 36, 52, 0.34)');
        grad.addColorStop(1, 'rgba(4, 36, 52, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
      tex.refresh();
    }
  }

  /** Đăng ký đủ 7 hoạt ảnh 4 hướng (gồm `walk` mặt trước, `walk_side` ngang & `idle_up`/`walk_up` sau lưng) cho spritesheet Chibi */
  private registerChibiSheetAnims(sheetKey: string, animPrefix: string, trackDynamic = false): string[] {
    if (!this.textures.exists(sheetKey)) return [];
    const sheetTex = this.textures.get(sheetKey);
    const created: string[] = [];
    const reg = (suffix: string, frames: readonly string[], frameRate: number, repeat = -1) => {
      const animKey = `${animPrefix}_${suffix}`;
      if (this.anims.exists(animKey)) {
        created.push(animKey);
        return;
      }
      if (!frames.every((f) => sheetTex.has(f))) return;
      this.anims.create({
        key: animKey,
        frames: frames.map((frame) => ({ key: sheetKey, frame })),
        frameRate,
        repeat,
      });
      created.push(animKey);
      if (trackDynamic) trackedDynamicDollAnims.add(animKey);
    };

    reg('idle', ['idle_0', 'idle_1'], 2.4, -1);
    reg('walk', ['walk_0', 'walk_1', 'walk_2', 'walk_3', 'walk_4', 'walk_5'], 9, -1);
    reg('walk_side', ['walk_side_0', 'walk_side_1', 'walk_side_2', 'walk_side_3', 'walk_side_4', 'walk_side_5'], 9, -1);
    reg('reel', ['reel_0', 'reel_1'], 7, -1);
    reg('cast', ['cast_back', 'cast_fwd'], 5, 0);
    reg('idle_up', ['idle_up_0', 'idle_up_1'], 2.4, -1);
    reg('walk_up', ['walk_up_0', 'walk_up_1', 'walk_up_2', 'walk_up_3', 'walk_up_4', 'walk_up_5'], 9, -1);
    reg('boat', ['boat_0', 'boat_1'], 2.2, -1);
    reg('boat_up', ['boat_up_0', 'boat_up_1'], 2.2, -1);
    return created;
  }

  /** Giải phóng sạch texture WebGL + canvas nguồn + animation động của Paper-Doll cũ (chống rò rỉ bộ nhớ GPU/RAM) */
  private disposeDynamicSheet(texKey: string, animKeys: readonly string[]) {
    for (const animKey of animKeys) {
      trackedDynamicDollAnims.delete(animKey);
      if (this.anims.exists(animKey)) {
        this.anims.remove(animKey);
      }
    }
    if (texKey) {
      trackedDynamicDollTextures.delete(texKey);
      if (this.textures.exists(texKey)) {
        const tex = this.textures.get(texKey);
        const src = tex.getSourceImage() as HTMLCanvasElement | undefined;
        this.textures.remove(texKey);
        if (src && typeof src.width === 'number' && typeof src.height === 'number' && 'getContext' in src) {
          src.width = 0;
          src.height = 0;
        }
      }
    }
  }

  /** Quét dọn các Paper-Doll texture/animation động còn sót lại từ phiên Scene trước (ví dụ sau khi đổi bản đồ) */
  private cleanupOrphanDynamicSheets() {
    for (const animKey of Array.from(trackedDynamicDollAnims)) {
      if (this.anims.exists(animKey)) this.anims.remove(animKey);
      trackedDynamicDollAnims.delete(animKey);
    }
    for (const texKey of Array.from(trackedDynamicDollTextures)) {
      if (this.textures.exists(texKey)) {
        const tex = this.textures.get(texKey);
        const src = tex.getSourceImage() as HTMLCanvasElement | undefined;
        this.textures.remove(texKey);
        if (src && typeof src.width === 'number' && typeof src.height === 'number' && 'getContext' in src) {
          src.width = 0;
          src.height = 0;
        }
      }
      trackedDynamicDollTextures.delete(texKey);
    }
  }

  /** Lấy ảnh nền gốc `base_<chibiId>.png` ưu tiên từ Phaser preload, tự động tải dự phòng nếu chưa sẵn sàng */
  private getPlayableBaseImage(chibiId: PlayableChibiId, onReady?: () => void): HTMLImageElement | null {
    const texKey = `chibi_base_${chibiId}`;
    if (this.textures.exists(texKey)) {
      const src = this.textures.get(texKey).getSourceImage() as HTMLImageElement | null;
      if (src && src.naturalWidth > 0) return src;
    }
    return getChibiBaseImage(chibiId, onReady);
  }

  /** Nướng spritesheet Paper-Doll động 26 khung (trước, ngang walk_side & sau lưng thật mặc đủ lớp trang phục) */
  private createDynamicPaperDollSheet(
    tag: 'hero' | 'remote',
    chibiId: PlayableChibiId,
    look: AvatarLook,
    onBaseReady?: () => void,
  ): DynamicDollSheetHandle | null {
    const baseImg = this.getPlayableBaseImage(chibiId, onBaseReady);
    if (!baseImg || !baseImg.naturalWidth) return null;
    const sig = paperDollSignature(chibiId, look);
    const cv = bakePlayerSpritesheet(baseImg, chibiId, look);
    const seq = ++dynamicDollSheetSeq;
    const texKey = `chibi_sheet_${tag}_${seq}`;
    const animPrefix = `chibi_anim_${tag}_${seq}`;
    const tex = this.textures.addCanvas(texKey, cv);
    if (!tex) {
      cv.width = 0;
      cv.height = 0;
      return null;
    }
    trackedDynamicDollTextures.add(texKey);
    SHEET_FRAME_NAMES.forEach((name, i) => {
      const r = sheetFrameRect(i);
      tex.add(name, 0, r.x, r.y, r.w, r.h);
    });
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    tex.refresh();
    const animKeys = this.registerChibiSheetAnims(texKey, animPrefix, true);
    return { texKey, animPrefix, animKeys, sig };
  }

  /** Nướng spritesheet 26 khung 4 hướng dạng lưới 2D (576×600px — giảm 71% VRAM & an toàn GPU <1024px) cho NPC & dân làng */
  private buildChibiSheets() {
    for (const id of ALL_CHIBI_IDS) {
      const rawKey = `chibi_${id}`;
      const backKey = `chibi_${id}_back`;
      const sheetKey = `chibi_sheet_${id}`;
      if (!this.textures.exists(rawKey)) continue;
      if (!this.textures.exists(sheetKey)) {
        const img = this.textures.get(rawKey).getSourceImage() as HTMLImageElement;
        if (!img || !img.naturalWidth) continue;
        const backRaw = this.textures.exists(backKey)
          ? (this.textures.get(backKey).getSourceImage() as HTMLImageElement)
          : null;
        const backImg = backRaw && backRaw.naturalWidth ? backRaw : null;
        const cv = bakeChibiPhaserSheet(img, id, backImg);
        const tex = this.textures.addCanvas(sheetKey, cv);
        if (tex) {
          SHEET_FRAME_NAMES.forEach((name, i) => {
            const r = sheetFrameRect(i);
            tex.add(name, 0, r.x, r.y, r.w, r.h);
          });
          tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
          tex.refresh();
        }
      }

      if (!this.textures.exists(sheetKey)) continue;
      this.registerChibiSheetAnims(sheetKey, `chibi_anim_${id}`, false);
    }
  }

  private scaleToWidth(img: Phaser.GameObjects.Image, targetW: number) {
    const w = img.width || 1;
    return img.setScale(targetW / w);
  }

  private scaleToHeight(img: Phaser.GameObjects.Image, targetH: number) {
    const h = img.height || 1;
    return img.setScale(targetH / h);
  }

  private addContactShadow(x: number, y: number, w: number, h: number, depth: number, alpha = 0.78, chunked = false) {
    const sh = this.add.image(x, y, 'soft_shadow').setDisplaySize(w, h).setAlpha(alpha).setDepth(depth);
    if (chunked) this.addToChunk(sh);
    return sh;
  }

  private addWindSway(img: Phaser.GameObjects.Image, amp = 1.4, minDur = 2300, maxDur = 3600) {
    const dur = minDur + Math.random() * (maxDur - minDur);
    img.setAngle(-amp);
    this.tweens.add({
      targets: img,
      angle: { from: -amp, to: amp },
      duration: dur,
      delay: Math.floor(Math.random() * dur),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private applyManifest() {
    const data = this.cache.json.get('asset-manifest') as { textures?: ManifestTex[] } | undefined;
    for (const t of data?.textures ?? []) {
      if (!this.textures.exists(t.key)) continue;
      const tex = this.textures.get(t.key);
      for (const [name, [x, y, w, h]] of Object.entries(t.frames ?? {})) tex.add(name, 0, x, y, w, h);
      if (t.grid) {
        const src = tex.getSourceImage() as HTMLImageElement;
        const cols = Math.max(1, Math.floor(src.width / t.grid.w));
        t.grid.names.forEach((name, i) =>
          tex.add(name, 0, (i % cols) * t.grid!.w, Math.floor(i / cols) * t.grid!.h, t.grid!.w, t.grid!.h),
        );
      }
    }
  }

  create() {
    this.sceneAlive = true;
    this.applyManifest();
    for (const id of ALL_CHIBI_IDS) {
      const key = `chibi_${id}`;
      if (this.textures.exists(key)) {
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
      }
      const backKey = `chibi_${id}_back`;
      if (this.textures.exists(backKey)) {
        this.textures.get(backKey).setFilter(Phaser.Textures.FilterMode.LINEAR);
      }
    }
    for (const id of PLAYABLE_CHIBI_IDS) {
      const baseKey = `chibi_base_${id}`;
      if (this.textures.exists(baseKey)) {
        this.textures.get(baseKey).setFilter(Phaser.Textures.FilterMode.LINEAR);
      }
    }
    for (const key of Object.keys(WORLD_PNG_ASSETS)) {
      if (this.textures.exists(key)) {
        this.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
      }
    }
    this.cleanupOrphanDynamicSheets();
    this.buildSoftWorldTextures();
    this.buildChibiSheets();
    generateTextures(this, heroLook(game()));
    createAnims(this);

    const w = (this.m = loadMap(this.currentMapId));
    const { w: MAP_W, h: MAP_H } = w.info;
    worldInfo.map = w.info.id;
    this.solid = w.solid;
    this.boatSolid = w.boatSolid;
    this.waterTiles = [];
    this.waterSet.clear();
    for (const [x, y] of w.water) {
      this.waterSet.add(y * MAP_W + x);
      this.waterTiles.push({ x, y, base: waterBaseTile(w.ground[y][x]) });
    }
    this.rebuildNavGrids();

    // Khởi tạo ánh sáng & danh sách điểm phát sáng theo bảng màu từng thế giới + dò mặt nước 4 hướng để phản chiếu đèn!
    const mapIdNow = this.currentMapId;
    const isCoralMap = mapIdNow === 'coral_island';
    const isLanternMap = mapIdNow === 'lantern_town';
    const isAuroraMap = mapIdNow === 'aurora_fjord';
    const isSunsetMap = mapIdNow === 'sunset_mirage';
    const isStarfallMap = mapIdNow === 'starfall_abyss';
    const auroraLampCols = [0x38bdf8, 0x34d399, 0xa78bfa];
    const starfallLampCols = [0x38bdf8, 0xa78bfa, 0xf472b6];
    const sunsetLampCols = [0xfdba74, 0xfb7185, 0xfde047];
    const lampColorFor = (idx: number): number =>
      isStarfallMap
        ? starfallLampCols[idx % starfallLampCols.length]
        : isSunsetMap
          ? sunsetLampCols[idx % sunsetLampCols.length]
          : isAuroraMap
            ? auroraLampCols[idx % auroraLampCols.length]
            : isLanternMap
              ? idx % 2 === 0
                ? 0xfbbf24
                : 0xfb923c
              : isCoralMap
                ? idx % 2 === 0
                  ? 0xfdba74
                  : 0x2dd4bf
                : 0xffc766;
    const lampCenterOffX = isCoralMap || isLanternMap || isAuroraMap || isSunsetMap || isStarfallMap ? 8 : 5.5;
    const lampBulbOffY = isLanternMap || isAuroraMap || isSunsetMap || isStarfallMap ? -12 : -6;
    this.lampLights = w.lamps.map(([x, y], idx) => ({
      x: x * T + lampCenterOffX,
      y: y * T + lampBulbOffY,
      color: lampColorFor(idx),
    }));
    this.lampGroundSpots = [];
    w.lamps.forEach(([x, y], idx) => {
      this.pushLampGroundSpot(x * T + 8, y * T + 14, lampColorFor(idx));
    });
    this.cottageLights = [];
    this.glows = [...w.glows];

    // 1. Nền địa hình vẽ tay hữu cơ liền mạch (zero canvas cũ trước khi xóa texture để giải phóng ngay VRAM/RAM!)
    if (this.textures.exists('organic_terrain')) {
      const oldSrc = this.textures.get('organic_terrain')?.getSourceImage() as HTMLCanvasElement | undefined;
      this.textures.remove('organic_terrain');
      if (oldSrc && typeof (oldSrc as HTMLCanvasElement).getContext === 'function') {
        oldSrc.width = 0;
        oldSrc.height = 0;
      }
    }
    const terrainCanvas = renderOrganicTerrainCanvas(w);
    const terrainTex = this.textures.addCanvas('organic_terrain', terrainCanvas);
    terrainTex?.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.add
      .image(0, 0, 'organic_terrain')
      .setOrigin(0, 0)
      .setDisplaySize(MAP_W * T, MAP_H * T)
      .setDepth(-1000);

    // 2. Tilemap va chạm vật lý 16×16 (ẩn hoàn toàn, chỉ dùng cho Arcade Physics)
    this.collideMap?.destroy();
    const cmap = this.make.tilemap({ data: w.solid.map((r) => r.map((s) => (s ? 0 : -1))), tileWidth: T, tileHeight: T });
    this.collideMap = cmap;
    this.collideLayer = cmap.createLayer(0, cmap.addTilesetImage('solid_tile', 'solid_tile', T, T, 0, 0)!, 0, 0)!.setVisible(false);
    this.collideLayer.setCollision(0);
    this.physics.world.setBounds(0, 0, MAP_W * T, MAP_H * T);

    // 3. Thu thập mép bờ & cọc cầu gỗ cho hiệu ứng gợn bọt sóng động (không đè hình chữ nhật tĩnh lên nền vẽ tay)
    this.collectShoreFoamEdges();

    // 4. Lớp ánh nắng lấp lánh, bọt sóng vỗ bờ, hiệu ứng hồ đặc biệt (núi lửa/vực băng/cổng mặt trời/hố sao băng/frenzy), Điểm Sủi Bọt Cá Hiếm, bóng cá bơi, vệt bọt chữ V & vòng tròn click-to-walk
    this.shoreFoamGfx = this.add.graphics().setDepth(-820);
    this.waterFxGfx = this.add.graphics().setDepth(-700).setBlendMode(Phaser.BlendModes.ADD);
    this.worldPoolFxGfx = this.add.graphics().setDepth(-650).setBlendMode(Phaser.BlendModes.ADD);
    this.fishShadowGfx = this.add.graphics().setDepth(-640);
    this.hotspotGfx = this.add.graphics().setDepth(-628);
    this.phase7Gfx = this.add.graphics().setDepth(-624);
    this.boatWakeGfx = this.add.graphics().setDepth(-610);
    this.walkMarkerGfx = this.add.graphics().setDepth(-480);
    this.createFishShadows();
    this.initWaterHotspots();
    this.syncPhase7WorldEntities(Date.now());

    // 5. Dựng ngoại cảnh studio 2D, cây đung đưa theo gió, hải đăng, cầu đá, Thác Băng & cảnh quan nhiệt đới
    this.hasLighthouse = w.hasLighthouse !== false && w.props.some((p) => p.tex === 'lighthouse');
    this.lighthouseDome =
      this.hasLighthouse && w.lighthouse
        ? { x: w.lighthouse.x * T, y: (w.lighthouse.y - 3.6) * T }
        : { x: -9999, y: -9999 };
    for (const p of w.props) {
      if (p.tex === 'campfire_spot') {
        const s = this.add.sprite(p.x, p.y, 'campfire', '0').setOrigin(0.5, 1).setDepth(p.y).play('campfire_move');
        this.addToChunk(s);
        this.campfires.push([p.x, p.y - 6]);
        // Tia lửa ấm bay nhẹ lên từ lửa trại
        this.add
          .particles(p.x, p.y - 7, 'ember', {
            x: { min: -4, max: 4 },
            y: { min: -2, max: 1 },
            speedY: { min: -16, max: -7 },
            speedX: { min: -4, max: 4 },
            scale: { start: 0.42, end: 0 },
            alpha: { start: 0.85, end: 0 },
            tint: [0xfde047, 0xfb923c, 0xf97316],
            blendMode: 'ADD',
            lifespan: 1350,
            frequency: 260,
          })
          .setDepth(p.y + 4);
        continue;
      }
      if (p.tex === 'bridge_stone_v' || p.tex === 'bridge_stone_h') {
        const br = this.add.image(p.x, p.y, p.tex).setOrigin(0.5, 1).setDepth(-500);
        if (isAuroraMap) br.setTint(0xe8f3fc);
        this.addToChunk(br);
        continue;
      }
      if (p.tex === 'coral_reef') {
        const reef = this.add.image(p.x, p.y, p.tex).setOrigin(0.5, 0.85).setAlpha(0.84).setDepth(-660);
        this.addToChunk(reef);
        continue;
      }
      if (p.tex === 'lotus' && this.textures.exists('w_lotus')) {
        const baseY = p.y - 4;
        const lotus = this.scaleToWidth(this.add.image(p.x, baseY, 'w_lotus'), 28).setOrigin(0.5, 0.65).setDepth(-620);
        this.addToChunk(lotus);
        const dur = 1800 + Math.random() * 1100;
        this.tweens.add({
          targets: lotus,
          y: { from: baseY, to: baseY + 1.25 },
          angle: { from: -1.8, to: 1.8 },
          duration: dur,
          delay: Math.floor(Math.random() * dur),
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        continue;
      }
      if (p.tex === 'lilypad' || p.tex === 'lotus') {
        const pad = this.add.image(p.x, p.y, p.tex).setOrigin(0.5, 0.85).setDepth(-620);
        this.addToChunk(pad);
        const dur = 2000 + Math.random() * 1000;
        this.tweens.add({
          targets: pad,
          y: { from: p.y, to: p.y + 1.0 },
          angle: { from: -1.2, to: 1.2 },
          duration: dur,
          delay: Math.floor(Math.random() * dur),
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        continue;
      }
      if ((p.tex === 'pavilion' || p.tex === 'teahouse') && this.textures.exists('w_teahouse')) {
        this.addContactShadow(p.x, p.y + 1, 74, 22, -540, 0.78, true);
        const tea = this.scaleToWidth(this.add.image(p.x, p.y, 'w_teahouse'), 78).setOrigin(0.5, 0.9).setDepth(p.y);
        this.addToChunk(tea);
        const teaWarm = this.add
          .image(p.x, p.y - 22, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(isLanternMap ? 0xfbbf24 : 0xfde68a)
          .setDisplaySize(isLanternMap ? 68 : 48, isLanternMap ? 40 : 30)
          .setAlpha(isLanternMap ? 0.22 : 0.14)
          .setDepth(p.y + 0.4);
        this.addToChunk(teaWarm);
        this.tweens.add({
          targets: teaWarm,
          alpha: { from: isLanternMap ? 0.16 : 0.1, to: isLanternMap ? 0.3 : 0.2 },
          duration: 2200,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.cottageLights.push([p.x, p.y - 12]);
        if (isLanternMap) {
          this.glows.push({ x: p.x, y: p.y - 22, color: 0xfb923c, radius: 52 });
          this.lanternPagodaPoints.push([p.x, p.y - 16]);
          this.lanternTownPoints.push([p.x, p.y - 16]);
        }
        continue;
      }
      if (p.tex === 'lighthouse' && this.textures.exists('w_lighthouse')) {
        this.addContactShadow(p.x, p.y + 2, 50, 16, -540, 0.82, true);
        const lh = this.scaleToHeight(this.add.image(p.x, p.y, 'w_lighthouse'), 102).setOrigin(0.5, 0.94).setDepth(p.y);
        this.addToChunk(lh);
        this.lighthouseDome = { x: p.x, y: p.y - 68 };
        continue;
      }
      if (p.tex === 'palm' && this.textures.exists('w_palm')) {
        this.addContactShadow(p.x, p.y + 1, 44, 14, -540, 0.64, true);
        const palm = this.scaleToWidth(this.add.image(p.x, p.y, 'w_palm'), 54).setOrigin(0.5, 0.93).setDepth(p.y);
        this.addToChunk(palm);
        this.addWindSway(palm, 1.85, 2200, 3400);
        continue;
      }
      if (p.tex === 'tiki_totem' && this.textures.exists('w_tiki_totem')) {
        this.addContactShadow(p.x, p.y + 1, 22, 8, -540, 0.66, true);
        const totem = this.scaleToHeight(this.add.image(p.x, p.y, 'w_tiki_totem'), 40).setOrigin(0.5, 0.94).setDepth(p.y);
        this.addToChunk(totem);
        const tGlow = this.add
          .image(p.x, p.y - 22, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0x2dd4bf)
          .setDisplaySize(34, 34)
          .setAlpha(0.24)
          .setDepth(p.y + 0.5);
        this.addToChunk(tGlow);
        this.tweens.add({
          targets: tGlow,
          alpha: { from: 0.16, to: 0.34 },
          scaleX: { from: tGlow.scaleX * 0.94, to: tGlow.scaleX * 1.08 },
          scaleY: { from: tGlow.scaleY * 0.94, to: tGlow.scaleY * 1.08 },
          duration: 1900 + Math.random() * 600,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.glows.push({ x: p.x, y: p.y - 22, color: 0x2dd4bf, radius: 34 });
        continue;
      }
      if (p.tex === 'pearl_shrine' && this.textures.exists('w_pearlshrine')) {
        this.addContactShadow(p.x, p.y + 1.5, 74, 22, -540, 0.68, true);
        const pearlHalo = this.add
          .image(p.x, p.y - 1, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xa5f3fc)
          .setDisplaySize(90, 36)
          .setAlpha(0.3)
          .setDepth(-535);
        this.addToChunk(pearlHalo);
        const shrine = this.scaleToWidth(this.add.image(p.x, p.y, 'w_pearlshrine'), 76).setOrigin(0.5, 0.9).setDepth(p.y);
        this.addToChunk(shrine);
        const shrineBaseScaleY = shrine.scaleY;
        this.tweens.add({
          targets: shrine,
          scaleY: { from: shrineBaseScaleY, to: shrineBaseScaleY * 1.015 },
          alpha: { from: 0.96, to: 1 },
          duration: 2400,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: pearlHalo,
          alpha: { from: 0.2, to: 0.42 },
          scaleX: { from: pearlHalo.scaleX * 0.94, to: pearlHalo.scaleX * 1.08 },
          scaleY: { from: pearlHalo.scaleY * 0.94, to: pearlHalo.scaleY * 1.08 },
          duration: 2200,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.glows.push({ x: p.x, y: p.y - 28, color: 0x67e8f9, radius: 58 });
        this.glows.push({ x: p.x, y: p.y - 18, color: 0xd8b4fe, radius: 42 });
        this.pearlShrinePoints.push([p.x, p.y - 18]);
        continue;
      }
      if (p.tex === 'shipwreck' && this.textures.exists('w_shipwreck')) {
        const sh = this.addContactShadow(p.x, p.y + 5, 92, 28, p.y - 4, 0.5, true);
        const ship = this.scaleToWidth(this.add.image(p.x, p.y, 'w_shipwreck'), 98).setOrigin(0.5, 0.78).setDepth(p.y);
        const wreckGlow = this.add
          .image(p.x + 8, p.y - 16, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0x34d399)
          .setDisplaySize(64, 42)
          .setAlpha(0.24)
          .setDepth(p.y + 0.5);
        this.addToChunk(ship);
        this.addToChunk(wreckGlow);
        const dur = 2800 + Math.random() * 800;
        const delay = Math.floor(Math.random() * dur);
        this.tweens.add({
          targets: ship,
          y: { from: p.y, to: p.y + 1.35 },
          angle: { from: -0.85, to: 0.85 },
          duration: dur,
          delay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: sh,
          y: { from: p.y + 5, to: p.y + 5.8 },
          scaleX: { from: sh.scaleX * 0.97, to: sh.scaleX * 1.03 },
          duration: dur,
          delay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: wreckGlow,
          alpha: { from: 0.14, to: 0.34 },
          duration: dur,
          delay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        // Ánh sáng kho báu lấp lánh huyền bí quanh Xác Tàu Hải Tặc Cổ
        this.add
          .particles(p.x, p.y - 14, 'spark', {
            x: { min: -30, max: 30 },
            y: { min: -16, max: 14 },
            speedY: { min: -10, max: -3 },
            speedX: { min: -4, max: 4 },
            scale: { start: 0.44, end: 0 },
            alpha: { start: 0.8, end: 0 },
            tint: [0x34d399, 0xfde047, 0x5eead4],
            blendMode: 'ADD',
            lifespan: 1900,
            frequency: 340,
          })
          .setDepth(p.y + 8);
        continue;
      }
      if (p.tex === 'sakura' && this.textures.exists('w_sakura')) {
        this.addContactShadow(p.x, p.y + 0.5, 50, 16, -540, 0.68, true);
        const tr = this.scaleToWidth(this.add.image(p.x, p.y, 'w_sakura'), 58).setOrigin(0.5, 0.92).setDepth(p.y);
        this.addToChunk(tr);
        this.addWindSway(tr, 1.4, 2300, 3500);
        continue;
      }
      if (p.tex === 'tree' && this.textures.exists('w_oak')) {
        this.addContactShadow(p.x, p.y + 0.5, 48, 15, -540, 0.68, true);
        const tr = this.scaleToWidth(this.add.image(p.x, p.y, 'w_oak'), 56).setOrigin(0.5, 0.92).setDepth(p.y);
        this.addToChunk(tr);
        this.addWindSway(tr, 1.25, 2500, 3800);
        continue;
      }
      if ((p.tex === 'pine' || p.tex === 'snow_pine') && this.textures.exists('w_pine')) {
        this.addContactShadow(p.x, p.y + 0.5, 40, 13, -540, 0.66, true);
        const tr = this.scaleToWidth(this.add.image(p.x, p.y, 'w_pine'), 48)
          .setOrigin(0.5, 0.92)
          .setDepth(p.y);
        if (p.tex === 'snow_pine') tr.setTint(0xdff4ff);
        this.addToChunk(tr);
        this.addWindSway(tr, 1.1, 2600, 3900);
        continue;
      }
      if (p.tex === 'pagoda_shrine' && this.textures.exists('w_pagoda_shrine')) {
        this.addContactShadow(p.x, p.y + 1.5, 84, 24, -540, 0.78, true);
        const pagodaHalo = this.add
          .image(p.x, p.y - 1, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xf59e0b)
          .setDisplaySize(104, 42)
          .setAlpha(0.26)
          .setDepth(-535);
        this.addToChunk(pagodaHalo);
        const pagoda = this.scaleToWidth(this.add.image(p.x, p.y, 'w_pagoda_shrine'), 86)
          .setOrigin(0.5, 0.9)
          .setDepth(p.y);
        this.addToChunk(pagoda);
        const pagodaWarm = this.add
          .image(p.x, p.y - 26, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfb923c)
          .setDisplaySize(72, 46)
          .setAlpha(0.2)
          .setDepth(p.y + 0.4);
        this.addToChunk(pagodaWarm);
        const haloBaseSx = pagodaHalo.scaleX;
        const haloBaseSy = pagodaHalo.scaleY;
        this.tweens.add({
          targets: pagodaHalo,
          alpha: { from: 0.18, to: 0.34 },
          scaleX: { from: haloBaseSx * 0.95, to: haloBaseSx * 1.07 },
          scaleY: { from: haloBaseSy * 0.95, to: haloBaseSy * 1.07 },
          duration: 2400,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: pagodaWarm,
          alpha: { from: 0.14, to: 0.28 },
          duration: 2100,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.cottageLights.push([p.x, p.y - 14]);
        this.glows.push({ x: p.x, y: p.y - 30, color: 0xf97316, radius: 62 });
        this.glows.push({ x: p.x, y: p.y - 18, color: 0xfde047, radius: 46 });
        this.lanternPagodaPoints.push([p.x, p.y - 18]);
        this.lanternTownPoints.push([p.x, p.y - 18]);
        continue;
      }
      if (p.tex === 'bamboo' && this.textures.exists('w_bamboo')) {
        this.addContactShadow(p.x, p.y + 1, 42, 13, -540, 0.64, true);
        const bamboo = this.scaleToWidth(this.add.image(p.x, p.y, 'w_bamboo'), 52).setOrigin(0.5, 0.93).setDepth(p.y);
        this.addToChunk(bamboo);
        this.addWindSway(bamboo, 1.95, 2100, 3300);
        continue;
      }
      if (p.tex === 'silk_lantern' && this.textures.exists('w_silk_lantern')) {
        this.addContactShadow(p.x, p.y + 1, 20, 7, -540, 0.62, true);
        const sl = this.scaleToHeight(this.add.image(p.x, p.y, 'w_silk_lantern'), 44)
          .setOrigin(0.5, 0.94)
          .setDepth(p.y);
        this.addToChunk(sl);
        const slHalo = this.add
          .image(p.x, p.y - 28, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfb7185)
          .setDisplaySize(40, 40)
          .setAlpha(0.24)
          .setDepth(p.y + 0.45);
        const slCore = this.add
          .image(p.x, p.y - 28, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfde047)
          .setDisplaySize(24, 24)
          .setAlpha(0.26)
          .setDepth(p.y + 0.5);
        this.addToChunk(slHalo);
        this.addToChunk(slCore);
        const slHaloSx = slHalo.scaleX;
        const slHaloSy = slHalo.scaleY;
        const slDur = 1900 + Math.random() * 650;
        const slDelay = Math.floor(Math.random() * slDur);
        this.tweens.add({
          targets: slHalo,
          alpha: { from: 0.16, to: 0.34 },
          scaleX: { from: slHaloSx * 0.94, to: slHaloSx * 1.09 },
          scaleY: { from: slHaloSy * 0.94, to: slHaloSy * 1.09 },
          duration: slDur,
          delay: slDelay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: slCore,
          alpha: { from: 0.18, to: 0.36 },
          duration: slDur,
          delay: slDelay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.glows.push({ x: p.x, y: p.y - 28, color: 0xfb923c, radius: 42 });
        this.glows.push({ x: p.x, y: p.y - 26, color: 0xfde047, radius: 26 });
        if (this.lampGroundSpots.every((sp) => Math.hypot(sp.x - p.x, sp.y - p.y) > 12)) {
          this.pushLampGroundSpot(p.x, p.y, 0xfbbf24);
        }
        continue;
      }
      if (p.tex === 'river_lantern' && this.textures.exists('w_river_lantern')) {
        const baseY = p.y - 4;
        const reflY = baseY + 5.5;
        const refl = this.add
          .ellipse(p.x, reflY, 26, 9, 0xfbbf24, 0.34)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(-617);
        const reflCore = this.add
          .image(p.x, reflY - 1, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xf59e0b)
          .setDisplaySize(34, 18)
          .setAlpha(0.28)
          .setDepth(-616);
        const rl = this.scaleToWidth(this.add.image(p.x, baseY, 'w_river_lantern'), 28)
          .setOrigin(0.5, 0.65)
          .setDepth(-615);
        this.addToChunk(refl);
        this.addToChunk(reflCore);
        this.addToChunk(rl);
        const dur = 2000 + Math.random() * 1100;
        const delay = Math.floor(Math.random() * dur);
        this.tweens.add({
          targets: rl,
          y: { from: baseY, to: baseY + 1.4 },
          angle: { from: -2.2, to: 2.2 },
          duration: dur,
          delay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: refl,
          y: { from: reflY, to: reflY + 1.0 },
          scaleX: { from: 0.92, to: 1.12 },
          alpha: { from: 0.24, to: 0.44 },
          duration: dur,
          delay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        const coreSx = reflCore.scaleX;
        const coreSy = reflCore.scaleY;
        this.tweens.add({
          targets: reflCore,
          y: { from: reflY - 1, to: reflY },
          scaleX: { from: coreSx * 0.94, to: coreSx * 1.1 },
          scaleY: { from: coreSy * 0.94, to: coreSy * 1.08 },
          alpha: { from: 0.2, to: 0.38 },
          duration: dur,
          delay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.glows.push({ x: p.x, y: baseY - 2, color: 0xfb923c, radius: 34 });
        continue;
      }
      if (p.tex === 'onsen_pavilion' && this.textures.exists('w_onsen_pavilion')) {
        this.addContactShadow(p.x, p.y + 1.5, 84, 24, -540, 0.78, true);
        const onsenPoolHalo = this.add
          .image(p.x, p.y - 2, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0x2dd4bf)
          .setDisplaySize(102, 42)
          .setAlpha(0.28)
          .setDepth(-535);
        this.addToChunk(onsenPoolHalo);
        const onsen = this.scaleToWidth(this.add.image(p.x, p.y, 'w_onsen_pavilion'), 86)
          .setOrigin(0.5, 0.9)
          .setDepth(p.y);
        this.addToChunk(onsen);
        const onsenWarm = this.add
          .image(p.x, p.y - 26, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfbbf24)
          .setDisplaySize(72, 44)
          .setAlpha(0.2)
          .setDepth(p.y + 0.4);
        this.addToChunk(onsenWarm);
        const onsenSx = onsenPoolHalo.scaleX;
        const onsenSy = onsenPoolHalo.scaleY;
        this.tweens.add({
          targets: onsenPoolHalo,
          alpha: { from: 0.2, to: 0.38 },
          scaleX: { from: onsenSx * 0.94, to: onsenSx * 1.08 },
          scaleY: { from: onsenSy * 0.94, to: onsenSy * 1.08 },
          duration: 2450,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: onsenWarm,
          alpha: { from: 0.14, to: 0.28 },
          duration: 2150,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        // Làn hơi nước trắng mờ ấm áp bốc nhẹ lên từ hồ suối nóng Onsen
        this.add
          .particles(p.x, p.y - 12, 'puff', {
            x: { min: -24, max: 24 },
            y: { min: -5, max: 5 },
            speedY: { min: -16, max: -7 },
            speedX: { min: -5, max: 5 },
            scale: { start: 0.42, end: 1.45 },
            alpha: { start: 0.34, end: 0 },
            tint: [0xffffff, 0xe0f2fe, 0xccfbf1],
            lifespan: 2100,
            frequency: 155,
          })
          .setDepth(p.y + 10);
        this.cottageLights.push([p.x, p.y - 14]);
        this.glows.push({ x: p.x, y: p.y - 16, color: 0x2dd4bf, radius: 58 });
        this.glows.push({ x: p.x, y: p.y - 28, color: 0xfbbf24, radius: 46 });
        this.auroraOnsenPoints.push([p.x, p.y - 18]);
        continue;
      }
      if (p.tex === 'viking_ship' && this.textures.exists('w_viking_ship')) {
        const sh = this.addContactShadow(p.x, p.y + 5, 96, 28, p.y - 4, 0.52, true);
        const ship = this.scaleToWidth(this.add.image(p.x, p.y, 'w_viking_ship'), 100)
          .setOrigin(0.5, 0.78)
          .setDepth(p.y);
        const bowX = p.x - 30;
        const bowY = p.y - 24;
        const bowGlow = this.add
          .image(bowX, bowY, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0x38bdf8)
          .setDisplaySize(54, 42)
          .setAlpha(0.28)
          .setDepth(p.y + 0.5);
        this.addToChunk(ship);
        this.addToChunk(bowGlow);
        const dur = 2900 + Math.random() * 800;
        const delay = Math.floor(Math.random() * dur);
        this.tweens.add({
          targets: ship,
          y: { from: p.y, to: p.y + 1.35 },
          angle: { from: -0.85, to: 0.85 },
          duration: dur,
          delay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: sh,
          y: { from: p.y + 5, to: p.y + 5.8 },
          scaleX: { from: sh.scaleX * 0.97, to: sh.scaleX * 1.03 },
          duration: dur,
          delay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        const bowSx = bowGlow.scaleX;
        const bowSy = bowGlow.scaleY;
        this.tweens.add({
          targets: bowGlow,
          y: { from: bowY, to: bowY + 1.35 },
          alpha: { from: 0.18, to: 0.42 },
          scaleX: { from: bowSx * 0.92, to: bowSx * 1.1 },
          scaleY: { from: bowSy * 0.92, to: bowSy * 1.1 },
          duration: dur,
          delay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.glows.push({ x: bowX, y: bowY, color: 0x38bdf8, radius: 52 });
        this.glows.push({ x: p.x + 8, y: p.y - 18, color: 0x34d399, radius: 42 });
        // Làn sương băng lạnh nhẹ trôi quanh Chiến Thuyền Viking đóng băng
        this.add
          .particles(p.x, p.y - 12, 'puff', {
            x: { min: -34, max: 34 },
            y: { min: -10, max: 12 },
            speedY: { min: -7, max: -2 },
            speedX: { min: -6, max: 6 },
            scale: { start: 0.45, end: 1.35 },
            alpha: { start: 0.22, end: 0 },
            tint: [0xe0f2fe, 0xbae6fd, 0xa7f3d0],
            lifespan: 2400,
            frequency: 260,
          })
          .setDepth(p.y + 8);
        continue;
      }
      if (p.tex === 'aurora_lantern' && this.textures.exists('w_aurora_lantern')) {
        this.addContactShadow(p.x, p.y + 1, 20, 7, -540, 0.62, true);
        const snowPool = this.add
          .image(p.x, p.y, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0x38bdf8)
          .setDisplaySize(38, 18)
          .setAlpha(0.18)
          .setDepth(-535);
        const al = this.scaleToHeight(this.add.image(p.x, p.y, 'w_aurora_lantern'), 44)
          .setOrigin(0.5, 0.94)
          .setDepth(p.y);
        const alHalo = this.add
          .image(p.x, p.y - 28, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xa78bfa)
          .setDisplaySize(42, 42)
          .setAlpha(0.26)
          .setDepth(p.y + 0.45);
        const alCore = this.add
          .image(p.x, p.y - 28, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0x38bdf8)
          .setDisplaySize(26, 26)
          .setAlpha(0.3)
          .setDepth(p.y + 0.5);
        this.addToChunk(snowPool);
        this.addToChunk(al);
        this.addToChunk(alHalo);
        this.addToChunk(alCore);
        const alHaloSx = alHalo.scaleX;
        const alHaloSy = alHalo.scaleY;
        const alDur = 2000 + Math.random() * 650;
        const alDelay = Math.floor(Math.random() * alDur);
        this.tweens.add({
          targets: alHalo,
          alpha: { from: 0.16, to: 0.36 },
          scaleX: { from: alHaloSx * 0.94, to: alHaloSx * 1.1 },
          scaleY: { from: alHaloSy * 0.94, to: alHaloSy * 1.1 },
          duration: alDur,
          delay: alDelay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: alCore,
          alpha: { from: 0.2, to: 0.4 },
          duration: alDur,
          delay: alDelay,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.glows.push({ x: p.x, y: p.y - 28, color: 0x38bdf8, radius: 44 });
        this.glows.push({ x: p.x, y: p.y - 26, color: 0xa78bfa, radius: 32 });
        continue;
      }
      if (p.tex === 'lamp' && this.textures.exists('w_lantern')) {
        this.addContactShadow(p.x, p.y + 1, 18, 6, -540, 0.58, true);
        const lp = this.scaleToWidth(this.add.image(p.x, p.y, 'w_lantern'), 18).setOrigin(0.5, 0.94).setDepth(p.y);
        this.addToChunk(lp);
        continue;
      }
      if (p.tex === 'willow') {
        this.addContactShadow(p.x, p.y + 1, 36, 11, -540, 0.62, true);
        const wl = this.add.image(p.x, p.y, 'willow').setOrigin(0.5, 0.94).setDepth(p.y);
        this.addToChunk(wl);
        this.addWindSway(wl, 1.35, 2500, 3800);
        continue;
      }
      if (p.tex === 'reeds') {
        const rd = this.add.image(p.x, p.y, 'reeds').setOrigin(0.5, 0.94).setDepth(p.y);
        this.addToChunk(rd);
        this.addWindSway(rd, 2.0, 1900, 3000);
        continue;
      }
      if (p.tex === 'sun_gate_arch') {
        const arch = this.add.image(p.x, p.y, 'sun_gate_arch').setOrigin(0.5, 0.92).setDepth(p.y);
        const halo = this.add
          .image(p.x, p.y - 24, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfdba74)
          .setDisplaySize(96, 74)
          .setAlpha(0.32)
          .setDepth(p.y + 0.5);
        this.addToChunk(arch);
        this.addToChunk(halo);
        this.sunGatePoints.push([p.x, p.y - 4]);
        this.tweens.add({
          targets: halo,
          alpha: { from: 0.22, to: 0.48 },
          scaleX: { from: halo.scaleX * 0.92, to: halo.scaleX * 1.12 },
          scaleY: { from: halo.scaleY * 0.92, to: halo.scaleY * 1.12 },
          duration: 2400,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        continue;
      }
      if (p.tex === 'sunset_crystal' || p.tex === 'star_crystal') {
        const isStar = p.tex === 'star_crystal';
        this.addContactShadow(p.x, p.y + 1, 16, 5, -540, 0.48, true);
        const cr = this.add.image(p.x, p.y, p.tex).setOrigin(0.5, 1).setDepth(p.y);
        const crGlow = this.add
          .image(p.x, p.y - 12, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(isStar ? 0x22d3ee : 0xfb923c)
          .setDisplaySize(28, 28)
          .setAlpha(0.24)
          .setDepth(p.y + 0.35);
        this.addToChunk(cr);
        this.addToChunk(crGlow);
        this.tweens.add({
          targets: crGlow,
          alpha: { from: 0.14, to: 0.34 },
          duration: 1950 + Math.random() * 550,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        continue;
      }
      if (p.tex === 'astral_spire') {
        this.addContactShadow(p.x, p.y + 2, 26, 9, -540, 0.52, true);
        const sp = this.add.image(p.x, p.y, 'astral_spire').setOrigin(0.5, 0.94).setDepth(p.y);
        const spGlow = this.add
          .image(p.x, p.y - 26, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xa78bfa)
          .setDisplaySize(64, 64)
          .setAlpha(0.28)
          .setDepth(p.y + 0.45);
        this.addToChunk(sp);
        this.addToChunk(spGlow);
        this.tweens.add({
          targets: spGlow,
          alpha: { from: 0.18, to: 0.42 },
          scaleX: { from: spGlow.scaleX * 0.92, to: spGlow.scaleX * 1.12 },
          scaleY: { from: spGlow.scaleY * 0.92, to: spGlow.scaleY * 1.12 },
          duration: 2150 + Math.random() * 500,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        continue;
      }
      if (p.tex === 'ice_crystal') {
        this.addContactShadow(p.x, p.y + 1, 16, 5, -540, 0.46, true);
        const ic = this.add.image(p.x, p.y, 'ice_crystal').setOrigin(0.5, 1).setDepth(p.y);
        const icGlow = this.add
          .image(p.x, p.y - 12, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(isAuroraMap ? 0x67e8f9 : 0xbae6fd)
          .setDisplaySize(24, 24)
          .setAlpha(0.18)
          .setDepth(p.y + 0.3);
        this.addToChunk(ic);
        this.addToChunk(icGlow);
        this.tweens.add({
          targets: icGlow,
          alpha: { from: 0.1, to: 0.28 },
          duration: 2100 + Math.random() * 600,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        continue;
      }
      if (p.tex === 'wisp_lantern' || p.tex === 'shrine_lantern' || p.tex === 'glow_shroom') {
        const img = this.add.image(p.x, p.y, p.tex).setOrigin(0.5, 1).setDepth(p.y);
        const gCol = p.tex === 'shrine_lantern' ? 0xfde047 : p.tex === 'wisp_lantern' ? 0x7dd3fc : 0x5eead4;
        const gOffY = p.tex === 'glow_shroom' ? 6 : 20;
        const gSz = p.tex === 'glow_shroom' ? 20 : 28;
        const halo = this.add
          .image(p.x, p.y - gOffY, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(gCol)
          .setDisplaySize(gSz, gSz)
          .setAlpha(0.2)
          .setDepth(p.y + 0.35);
        this.addToChunk(img);
        this.addToChunk(halo);
        this.tweens.add({
          targets: halo,
          alpha: { from: 0.12, to: 0.28 },
          duration: 2000 + Math.random() * 600,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        continue;
      }
      this.addToChunk(this.add.image(p.x, p.y, p.tex).setOrigin(0.5, 1).setDepth(p.y));
    }

    // Thác Băng Cực Phong động + sương bọt chân thác (chỉ khi bản đồ có Thác Băng)
    if (w.hasWaterfall !== false && w.waterfall && w.waterfall.x > 0 && w.waterfall.y > 0) {
      const wfX = w.waterfall.x * T;
      const wfY = w.waterfall.y * T;
      this.add.sprite(wfX, wfY, 'waterfall', '0').setOrigin(0.5, 1).setDepth(wfY - 12).play('waterfall_move');
      this.add
        .particles(wfX, wfY - 4, 'puff', {
          x: { min: -16, max: 16 },
          y: { min: -4, max: 4 },
          speedY: { min: -16, max: -5 },
          speedX: { min: -10, max: 10 },
          scale: { start: 0.45, end: 1.5 },
          alpha: { start: 0.55, end: 0 },
          tint: 0xe0f2fe,
          lifespan: 1400,
          frequency: 95,
        })
        .setDepth(wfY + 12);
    }

    this.buildMinimap(terrainCanvas);
    this.createStructures();
    this.createNpcs();
    this.createLakeLife();
    this.createWaypoints();
    this.createFerryDock();
    this.createFishingSpot();
    this.createPlayer();
    this.createCosmetics();
    this.createAtmosphere();
    this.createWorldLandmarksFx();
    this.createCloudShadows();
    this.createAmbientCritters();

    // 6. Điều khiển bàn phím, chạy nhanh Cozy Sprint (giữ Shift hoặc bấm đúp hướng!), phím tắt nhanh & Click/Giữ chuột di chuyển
    const kb = this.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SHIFT,SPACE,E,ENTER,V') as Record<string, Phaser.Input.Keyboard.Key>;
    const on = (keys: string[], fn: () => void) => keys.forEach((k) => kb.on(`keydown-${k}`, fn));
    const bindDoubleTap = (keys: string[], dir: Dir) => {
      for (const kName of keys) {
        kb.on(`keydown-${kName}`, (ev: KeyboardEvent) => {
          if (ev?.repeat || this.paused || this.fishGear || this.inBoat) return;
          const now = this.time.now;
          if (this.lastDirTap.dir === dir && now - this.lastDirTap.at <= 280) {
            this.doubleTapSprinting = true;
          }
          this.lastDirTap = { dir, at: now };
        });
      }
    };
    bindDoubleTap(['W', 'UP'], 'up');
    bindDoubleTap(['S', 'DOWN'], 'down');
    bindDoubleTap(['A', 'LEFT'], 'left');
    bindDoubleTap(['D', 'RIGHT'], 'right');
    on(['E'], () => {
      if (this.paused || this.photoModeActive) return;
      controls.interact = true;
    });
    on(['SPACE'], () => {
      if (this.paused || this.fishGear || this.photoModeActive) return;
      if (this.target) this.target.run();
      else if (this.castTarget) this.startCast();
    });
    on(['V'], () => {
      if (this.paused || this.fishGear || this.photoModeActive) return;
      this.toggleBoatQuick();
    });

    const openPanel = (id: PanelId) => () => {
      if (this.paused || this.photoModeActive) return;
      sfx.open();
      bus.emit('panel', id);
    };
    on(['F'], () => {
      if (this.paused || this.photoModeActive || this.fishGear) return;
      const nearSalvage = this.findNearestDriftingSalvage(this.player.x, this.footY(), 3.8 * T);
      if (nearSalvage) {
        this.collectDriftingSalvageNode(nearSalvage);
      }
    });
    on(['B'], openPanel('fishbag'));
    on(['M'], openPanel('map'));
    on(['R'], () => {
      if (this.paused || this.fishGear || this.photoModeActive) return;
      sfx.open();
      bus.emit('panel', 'fishrank');
    });
    on(['N'], openPanel('quests'));
    on(['G'], openPanel('giftcode'));

    // 7. Camera toàn màn hình tỷ lệ vàng + cuộn chuột thu phóng mượt (1.75× – 3.15×) + Click-to-walk
    const cam = this.cameras.main;
    cam.setBounds(0, 0, MAP_W * T, MAP_H * T);
    cam.startFollow(this.player, true, 0.14, 0.14);
    this.applyZoom();
    this.scale.on('resize', this.applyZoom, this);
    this.input.on('wheel', this.onWheelZoom, this);
    this.input.on('pointerdown', this.onWorldPointerDown, this);
    this.input.on('pointermove', this.onWorldPointerMove, this);
    this.input.on('pointerup', this.onWorldPointerUp, this);
    this.input.on('pointerupoutside', this.onWorldPointerUp, this);
    this.input.on('gameout', this.onWorldPointerUp, this);
    const fadeRgb: [number, number, number] = isStarfallMap
      ? [10, 8, 30]
      : isSunsetMap
        ? [36, 14, 20]
        : isAuroraMap
          ? [4, 14, 34]
          : isLanternMap
            ? [22, 12, 16]
            : isCoralMap
              ? [6, 26, 36]
              : [4, 18, 32];
    cam.fadeIn(260, fadeRgb[0], fadeRgb[1], fadeRgb[2]);
    // Khoảng lặng êm ái đầu tiên khi vừa đặt chân vào bản đồ trước khi NPC gần đó trò chuyện
    this.nextNpcBubbleAllowedAt = this.time.now + Phaser.Math.Between(5500, 9000);
    if (this.switchedMap) {
      this.switchedMap = false;
      sfx.levelUp();
    }
    if (this.pendingEventTeleport) {
      const pendingEv = this.pendingEventTeleport;
      this.pendingEventTeleport = null;
      let aimTx = Math.floor(this.player.x / T);
      let aimTy = Math.floor(this.player.y / T);
      if (typeof pendingEv.zoneId === 'number') {
        if (this.seaBossSpot && this.seaBossSpot.zoneId === pendingEv.zoneId) {
          aimTx = this.seaBossSpot.tx;
          aimTy = this.seaBossSpot.ty;
        } else if (this.goldenSpotPos && this.goldenSpotPos.zoneId === pendingEv.zoneId) {
          aimTx = this.goldenSpotPos.tx;
          aimTy = this.goldenSpotPos.ty;
        }
      }
      const safe = this.findSafeEventShoreTile(aimTx, aimTy, pendingEv.zoneId);
      const px = safe.tx * T + 8;
      const py = safe.ty * T + 8;
      this.player.setPosition(px, py).setVelocity(0, 0);
      this.facing = safe.waterDir;
      this.moveDir = safe.waterDir;
      if (this.isChibiPlayer()) {
        this.player.setFlipX(safe.waterDir === 'left');
        this.playHeroChibiAnim(safe.waterDir === 'up' ? 'idle_up' : 'idle');
      }
      this.pet.setPosition(px - 10, py + 4);
      cam.centerOn(px, py);
      this.playLandingRingFx(px, py);
      const destLabel = pendingEv.label ? pendingEv.label : 'bờ sự kiện';
      useGame.getState().toast(`🚀 Đã tới ${destLabel} · Nhấn [E] câu ngay!`);
    }

    // 8. Cầu nối sự kiện với React UI
    this.unsubs.push(
      bus.on('pause', (p) => {
        this.paused = p;
        if (p) {
          this.clearWalkTarget();
          this.curVx = 0;
          this.curVy = 0;
          this.physics.pause();
          if (!this.fishGear) this.player.anims.pause();
        } else {
          this.physics.resume();
          this.player.anims.resume();
          controls.attack = controls.interact = controls.eat = false;
          controls.skill = null;
          if (this.pendingDressSparkle) {
            this.pendingDressSparkle = false;
            this.time.delayedCall(60, () => {
              if (this.sceneAlive && !this.paused) this.playDressUpFx();
            });
          }
        }
      }),
      useGame.subscribe((s, prev) => {
        if (!this.sceneAlive || !this.player?.active) return;
        if (
          s.game.cosmetics !== prev.game.cosmetics ||
          s.game.profile !== prev.game.profile ||
          s.game.fishingGear !== prev.game.fishingGear ||
          s.game.titles !== prev.game.titles ||
          s.game.hotbar !== prev.game.hotbar ||
          s.game.crabTraps !== prev.game.crabTraps ||
          s.game.seaBoss !== prev.game.seaBoss ||
          s.game.goldenSpotBuff !== prev.game.goldenSpotBuff ||
          s.game.boats !== prev.game.boats ||
          s.game.petLevels !== prev.game.petLevels
        ) {
          this.syncWorld();
        }
      }),
      useOnline.subscribe((s, prev) => {
        if (!this.sceneAlive) return;
        if (s.peers !== prev.peers || s.party !== prev.party) {
          try {
            this.syncRemotePlayers(s.peers);
            if (s.party !== prev.party) {
              this.pushRealtimeStateNow(true, true);
            }
          } catch (e) {
            if (import.meta.env.DEV) console.warn('[WorldScene] Lỗi đồng bộ người chơi trực tuyến:', e);
          }
        }
      }),
      bus.on('emote', ({ emoji, text, skipBroadcast }) => {
        if (!this.sceneAlive || !this.player?.active) return;
        this.showHeroEmote(emoji, text);
        if (!skipBroadcast) broadcastEmote(emoji, text);
      }),
      bus.on('social_fx', ({ targetUserId, kind }) => {
        if (!this.sceneAlive) return;
        this.playSocialFxOnPlayer(targetUserId, kind);
      }),
      bus.on('remote_campfire', ({ userId, name, x, y, expiresAt }) => {
        if (!this.sceneAlive) return;
        this.spawnCampfireActor(x, y, expiresAt, userId, name);
      }),
      bus.on('remote_chum', ({ name, tx, ty, zoneId, expiresAt }) => {
        if (!this.sceneAlive) return;
        this.spawnRemoteChumHotspot(tx, ty, zoneId, expiresAt, name);
      }),
      bus.on('remote_kalimba', ({ userId, x, y, label, color, freq }) => {
        if (!this.sceneAlive || !this.player?.active) return;
        const actor = this.remotePlayers.get(userId);
        const rx = actor?.sprite?.active ? actor.sprite.x : x;
        const ry = actor?.sprite?.active ? actor.sprite.y : y;
        const nx = rx + Phaser.Math.Between(-10, 10);
        const ny = ry - 28;
        const noteTxt = this.add
          .text(nx, ny, `♪ ${label}`, {
            fontFamily: 'Be Vietnam Pro, system-ui, sans-serif',
            fontSize: '9.5px',
            fontStyle: 'bold',
            color: color || '#fde047',
            stroke: '#040914',
            strokeThickness: 2.5,
            resolution: 4,
          })
          .setOrigin(0.5)
          .setDepth(ry + 85);
        this.tweens.add({
          targets: noteTxt,
          x: nx + Phaser.Math.Between(-10, 10),
          y: ny - 22,
          alpha: 0,
          duration: 1100,
          ease: 'Cubic.easeOut',
          onComplete: () => noteTxt.destroy(),
        });
        const dist = Math.hypot(this.player.x - rx, this.player.y - ry);
        if (dist < 18 * T) {
          const vol = Phaser.Math.Clamp(1 - dist / (18 * T), 0.14, 0.72);
          sfx.playKalimbaNote(freq, vol);
        }
      }),
      bus.on('remote_catch_pop', ({ userId, emoji, rarity }) => {
        if (!this.sceneAlive) return;
        const actor = this.remotePlayers.get(userId);
        if (!actor?.sprite?.active) return;
        const sx = actor.sprite.x;
        const sy = actor.sprite.y - 34;
        const col = rarity === 'mythic' ? 0xe879f9 : rarity === 'legendary' ? 0xfacc15 : 0x38bdf8;
        this.sparkles(sx, sy, 10, col);
        const pop = this.add
          .text(sx, sy, `✨ ${emoji || '🐟'}!`, {
            fontFamily: TEXT_FONT,
            fontSize: '10px',
            fontStyle: 'bold',
            color: '#fef08a',
            stroke: '#071726',
            strokeThickness: 2.5,
            resolution: 4,
          })
          .setOrigin(0.5)
          .setScale(0.35)
          .setDepth(99820);
        this.tweens.add({
          targets: pop,
          y: sy - 22,
          scale: 1.15,
          alpha: { from: 1, to: 0 },
          duration: 1550,
          ease: 'Cubic.easeOut',
          onComplete: () => pop.destroy(),
        });
      }),
      bus.on('boat_toggle', () => {
        if (!this.sceneAlive || this.paused || this.fishGear || this.photoModeActive) return;
        this.toggleBoatQuick();
      }),
      bus.on('campfire_deploy', () => {
        if (!this.sceneAlive || this.paused || this.fishGear || this.photoModeActive) return;
        this.deployPlayerCampfire();
      }),
      bus.on('chum_deploy', () => {
        if (!this.sceneAlive || !this.player?.active) return;
        this.deployChumHotspot();
      }),
      bus.on('kalimba_note', ({ label, color }) => {
        if (!this.sceneAlive || !this.player?.active) return;
        const nx = this.player.x + Phaser.Math.Between(-10, 10);
        const ny = this.player.y - 26;
        const noteTxt = this.add
          .text(nx, ny, `♪ ${label}`, {
            fontFamily: 'Be Vietnam Pro, system-ui, sans-serif',
            fontSize: '10px',
            fontStyle: 'bold',
            color: color || '#fde047',
            stroke: '#040914',
            strokeThickness: 3,
          })
          .setOrigin(0.5)
          .setDepth(this.player.y + 80);
        this.tweens.add({
          targets: noteTxt,
          x: nx + Phaser.Math.Between(-12, 12),
          y: ny - 24,
          alpha: 0,
          duration: 1150,
          ease: 'Cubic.easeOut',
          onComplete: () => noteTxt.destroy(),
        });
        this.sparkles(nx, ny + 4, 2, Phaser.Display.Color.HexStringToColor(color || '#fde047').color);
      }),
      bus.on('photomode', (ev) => {
        if (!this.sceneAlive || !this.player?.active) return;
        this.applyPhotoMode(ev);
      }),
      bus.on('photomode_snap', ({ callback }) => {
        if (!this.sceneAlive) return;
        this.capturePhotoSnapshot(callback);
      }),
      bus.on('fishfx', (fx) => this.onFishFx(fx)),
      bus.on('typing', (t) => {
        kb.enabled = !t;
        if (t) kb.disableGlobalCapture();
        else kb.enableGlobalCapture();
        kb.resetKeys();
      }),
      bus.on('teleport', ({ map, x, y }) => {
        if (this.switchingMap) return;
        if (map && map !== this.currentMapId) {
          // Kiểm tra cổng khung giờ / Vé Vào Cổng 15p cho `sunset_mirage` & `starfall_abyss`
          if (isTimedMap(map)) {
            const st = getTimedMapStatus(map, Date.now(), game().mapPasses);
            if (!st.open) {
              sfx.click();
              useGame
                .getState()
                .toast(
                  `🔒 ${MAP_DISPLAY_NAME[map]} hiện đang đóng · Mở lại sau ${formatLongCountdown(st.nextOpenMs)} (hoặc nhận Vé Vào Cổng 15p miễn phí mỗi ngày!)`,
                  'err',
                );
              bus.emit('panel', 'events');
              return;
            }
          }
          this.switchingMap = true;
          if (this.fishGear) this.cleanupFishGear();
          if (this.inBoat) this.forceLeaveBoatSilent();
          this.clearWalkTarget();
          this.curVx = 0;
          this.curVy = 0;
          this.player.setVelocity(0, 0);
          bus.emit('prompt', null);
          bus.emit('fishzone', false);
          sfx.waterPlop();
          this.cameras.main.fadeOut(200, 4, 18, 32);
          this.cameras.main.once('camerafadeoutcomplete', () => {
            this.scene.restart({ map, spawn: [x, y] });
          });
          return;
        }
        if (this.fishGear) this.cleanupFishGear();
        if (this.inBoat) this.forceLeaveBoatSilent();
        this.clearWalkTarget();
        this.curVx = 0;
        this.curVy = 0;
        this.camLookX = 0;
        this.camLookY = 0;
        this.doubleTapSprinting = false;
        this.moveDir = 'down';
        this.facing = 'down';
        let px = x * T;
        let py = y * T;
        let autoBoardBoat = false;
        const ttx = Math.floor(px / T);
        const tty = Math.floor(py / T);
        if (this.isWater(ttx, tty) || this.solid[tty]?.[ttx]) {
          // Tìm ô đất/cầu gỗ an toàn gần nhất trong bán kính 3 ô; nếu bạn bè đang chèo thuyền giữa hồ thì tự lên thuyền tới cạnh!
          let foundLand: [number, number] | null = null;
          outerTp: for (let r = 1; r <= 3; r++) {
            for (let dy = -r; dy <= r; dy++) {
              for (let dx = -r; dx <= r; dx++) {
                if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
                const nx = ttx + dx;
                const ny = tty + dy;
                if (nx < 1 || ny < 1 || nx >= this.m.info.w - 1 || ny >= this.m.info.h - 1) continue;
                if (!this.isWater(nx, ny) && !this.solid[ny]?.[nx]) {
                  foundLand = [nx, ny];
                  break outerTp;
                }
              }
            }
          }
          if (foundLand) {
            px = foundLand[0] * T + 8;
            py = foundLand[1] * T + 8;
          } else if (this.isWater(ttx, tty)) {
            autoBoardBoat = true;
          } else {
            px = this.m.info.spawn[0] * T;
            py = this.m.info.spawn[1] * T;
          }
        } else if (this.remotePlayers.size > 0) {
          // Nếu dịch chuyển đúng vào ô có bạn bè đang đứng, nhích gọn sang 1 ô kề bên để 2 nhân vật đứng cạnh nhau rõ đẹp!
          const overlapsPeer = Array.from(this.remotePlayers.values()).some(
            (actor) => actor.sprite?.active && Math.hypot(actor.sprite.x - px, actor.sprite.y - py) < 16,
          );
          if (overlapsPeer) {
            const offsets: [number, number][] = [
              [-1, 0],
              [1, 0],
              [0, 1],
              [0, -1],
              [-1, 1],
              [1, 1],
            ];
            for (const [dx, dy] of offsets) {
              const nx = ttx + dx;
              const ny = tty + dy;
              if (nx < 1 || ny < 1 || nx >= this.m.info.w - 1 || ny >= this.m.info.h - 1) continue;
              if (!this.isWater(nx, ny) && !this.solid[ny]?.[nx]) {
                px = nx * T + 8;
                py = ny * T + 8;
                break;
              }
            }
          }
        }
        this.puffs(this.player.x, this.player.y, 7);
        this.player.setPosition(px, py).setVelocity(0, 0);
        if (autoBoardBoat) {
          this.boardBoat(px, py);
        }
        this.cameras.main.setFollowOffset(0, 0);
        this.cameras.main.centerOn(px, py);
        this.cameras.main.flash(260, 170, 235, 255);
        this.pet.setPosition(px - 10, py + 4);
        this.updateChunks(true);
        this.sparkles(px, py - 6);
        sfx.levelUp();
        this.pushRealtimeStateNow(true, true);
      }),
      bus.on('world_event_teleport', (payload) => {
        if (!this.sceneAlive) return;
        this.handleWorldEventTeleport(payload);
      }),
      bus.on('walk_to', ({ tx, ty, sprint }) => {
        if (!this.sceneAlive || this.paused || this.fishGear || this.photoModeActive || this.switchingMap) return;
        this.navigateToWorldPoint(tx * T + T * 0.5, ty * T + T * 0.5, {
          spawnRing: true,
          sprint: Boolean(sprint),
        });
        sfx.click();
      }),
      bus.on('room_blessing_fx', (payload) => {
        if (!this.sceneAlive) return;
        this.playRoomBlessingFx(payload.kind, payload.hostName, payload.mapId);
      }),
      bus.on('remote_boss_hit', (payload) => {
        if (!this.sceneAlive) return;
        this.playRemoteBossHitFx(payload.bossId, payload.fromName, payload.damage, payload.bossHp, payload.bossMaxHp);
      }),
    );

    const cleanup = () => {
      this.sceneAlive = false;
      this.events.off('shutdown', cleanup);
      this.events.off('destroy', cleanup);
      this.unsubs.forEach((u) => u());
      this.unsubs = [];
      this.scale.off('resize', this.applyZoom, this);
      this.input.off('wheel', this.onWheelZoom, this);
      this.input.off('pointerdown', this.onWorldPointerDown, this);
      this.input.off('pointermove', this.onWorldPointerMove, this);
      this.input.off('pointerup', this.onWorldPointerUp, this);
      this.input.off('pointerupoutside', this.onWorldPointerUp, this);
      this.input.off('gameout', this.onWorldPointerUp, this);
      this.fishJumpTimer?.remove(false);
      this.fishJumpTimer = null;
      this.clearAllRemotePlayers();
      this.clearAllPlayerCampfires();
      this.clearAllCrabBuoys();
      this.clearPhase7WorldEntities();
      for (const tm of this.blessingTimers) tm.remove(false);
      this.blessingTimers = [];
      if (this.heroEmoteBubble) {
        this.heroEmoteBubble.destroy();
        this.heroEmoteBubble = null;
      }
      if (this.activeNpcBubble) {
        this.tweens.killTweensOf(this.activeNpcBubble);
        if (this.activeNpcBubble.active) this.activeNpcBubble.destroy();
        this.activeNpcBubble = null;
      }
      this.ferryBadge = null;
      if (!this.switchingMap) {
        leaveMapRoom();
        leaveWorldLobby();
      }
      worldInfo.nearCampfire = false;
      worldInfo.onBoat = false;
      worldInfo.nearbyPeers = 0;
      worldInfo.activeSeaBossSpot = null;
      worldInfo.driftingSalvageCount = 0;
      if (this.player?.active) {
        this.player.anims?.stop();
        this.player.setVisible(false);
      }
      if (this.heroDollTexKey) {
        this.disposeDynamicSheet(this.heroDollTexKey, this.heroDollAnims);
        this.heroDollTexKey = '';
        this.heroDollAnimPrefix = '';
        this.heroDollAnims = [];
        this.heroDollSig = '';
      }
      this.destroyPropColliders();
      this.landObstacleRects = [];
      this.landObstacleIndex = null;
      this.boatObstacleRects = [];
      this.boatObstacleIndex = null;
      this.boatHullClearFn = null;
      this.boardedMooredIndex = -1;
      this.mooredBoatVisuals = [];
      this.collideMap?.destroy();
      this.collideMap = undefined;
      if (this.textures.exists('organic_terrain')) {
        const oldTerrain = this.textures.get('organic_terrain')?.getSourceImage() as HTMLCanvasElement | undefined;
        this.textures.remove('organic_terrain');
        if (oldTerrain && typeof (oldTerrain as HTMLCanvasElement).getContext === 'function') {
          oldTerrain.width = 0;
          oldTerrain.height = 0;
        }
      }
    };
    this.events.once('shutdown', cleanup);
    this.events.once('destroy', cleanup);

    bus.emit('prompt', null);
    bus.emit('fishzone', false);
    this.syncWorld();
    this.updateZone();
    this.updateChunks(true);
    joinMapRoom(this.currentMapId);
    const initialPeers = useOnline.getState().peers;
    if (initialPeers.length > 0) this.syncRemotePlayers(initialPeers);
    if (import.meta.env.DEV) (window as unknown as { __world: WorldScene }).__world = this;
  }

  /** Lưu điểm ánh sáng dưới chân cột đèn & tự động dò mặt nước 4 hướng (N/S/E/W) để phản chiếu chuẩn mọi địa hình */
  private pushLampGroundSpot(gx: number, gy: number, color: number) {
    const tx = Math.floor(gx / T);
    const ty = Math.floor(gy / T);
    let reflectX = -9999;
    let reflectY = -9999;
    outer: for (let dist = 1; dist <= 2; dist++) {
      for (const [dx, dy] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ] as const) {
        if (this.isWater(tx + dx * dist, ty + dy * dist)) {
          reflectX = gx + dx * (dist * 14 + 4);
          reflectY = gy + dy * (dist * 14 + (dy > 0 ? 6 : 4));
          break outer;
        }
      }
    }
    this.lampGroundSpots.push({ x: gx, y: gy, color, reflectX, reflectY });
  }

  // ---------------- Thu thập mép bờ & cọc cầu gỗ cho hiệu ứng bọt sóng vỗ bờ động

  private collectShoreFoamEdges() {
    const { w: MAP_W, h: MAP_H } = this.m.info;
    const ground = this.m.ground;
    const mapId = this.m.info.id;
    this.shoreFoamEdges = [];

    const shoreRimColor = (baseTile: number, tx: number, ty: number): number => {
      if (mapId === 'coral_island') {
        if (ty >= 33 && tx >= 20 && tx <= 58) return 0xfda4af;
        if (baseTile === TILE.WATER_MIST || (tx >= 47 && ty >= 14 && ty <= 36)) return 0xe9d5ff;
        if (baseTile === TILE.WATER_LOTUS) return 0x99f6e4;
        return 0xccfbf1;
      }
      if (mapId === 'lantern_town') {
        if (baseTile === TILE.WATER_LOTUS) return 0xa7f3d0;
        if (tx >= 50) return 0xc7d2fe;
        return 0xfef08a;
      }
      if (mapId === 'aurora_fjord') {
        if (baseTile === TILE.WATER_CORAL) return 0x99f6e4;
        if (ty <= 18) return 0xa7f3d0;
        return 0xe0f7ff;
      }
      if (mapId === 'sunset_mirage') {
        if (tx >= 36 && ty <= 26) return 0xfef08a;
        return 0xfed7aa;
      }
      if (mapId === 'starfall_abyss') {
        if (ty <= 19) return 0xf0abfc;
        return 0x67e8f9;
      }
      if (baseTile === TILE.WATER_GLACIER) return 0xe0f7ff;
      if (baseTile === TILE.WATER_CORAL) return 0xfff7db;
      if (baseTile === TILE.WATER_LOTUS) return 0xbefae0;
      if (baseTile === TILE.WATER_MIST) return 0xd8c8ff;
      if (baseTile === TILE.WATER_DEEP) return 0xbae6fd;
      return 0xe0f4ff;
    };

    const isDockTile = (t: number) => t === TILE.DOCK || t === TILE.DOCK_EDGE;

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const cur = ground[y][x];
        if (!isWaterTile(cur)) continue;
        const px = x * T;
        const py = y * T;
        const rim = shoreRimColor(waterBaseTile(cur), x, y);

        const northT = y > 0 ? ground[y - 1][x] : cur;
        const southT = y < MAP_H - 1 ? ground[y + 1][x] : cur;
        const westT = x > 0 ? ground[y][x - 1] : cur;
        const eastT = x < MAP_W - 1 ? ground[y][x + 1] : cur;

        if (y > 0 && !isWaterTile(northT)) {
          this.shoreFoamEdges.push({ x: px, y: py, side: 'N', phase: x * 0.65 + y * 0.3, tint: rim, isDock: isDockTile(northT) });
        }
        if (y < MAP_H - 1 && !isWaterTile(southT)) {
          this.shoreFoamEdges.push({ x: px, y: py, side: 'S', phase: x * 0.7 + y * 0.4, tint: rim, isDock: isDockTile(southT) });
        }
        if (x > 0 && !isWaterTile(westT)) {
          this.shoreFoamEdges.push({ x: px, y: py, side: 'W', phase: y * 0.7 + x * 0.35, tint: rim, isDock: isDockTile(westT) });
        }
        if (x < MAP_W - 1 && !isWaterTile(eastT)) {
          this.shoreFoamEdges.push({ x: px, y: py, side: 'E', phase: y * 0.65 + x * 0.45, tint: rim, isDock: isDockTile(eastT) });
        }
      }
    }
  }

  // ---------------- Bóng cá sống động bơi dưới mặt nước khắp 6 vùng

  private createFishShadows() {
    this.fishShadows = [];
    const strictZonePools: Map<number, [number, number][]> = new Map();
    const openZonePools: Map<number, [number, number][]> = new Map();
    for (const wt of this.waterTiles) {
      if (this.boatSolid[wt.y]?.[wt.x]) continue;
      const zid = detectFishingZone(this.m.info.id, wt.x, wt.y).id;
      let openList = openZonePools.get(zid);
      if (!openList) openZonePools.set(zid, (openList = []));
      openList.push([wt.x, wt.y]);
      // ưu tiên ô nước mở cách bờ ít nhất 1 ô; dự phòng theo openZonePools cho các kênh sông hẹp (Zones 11–14)
      if (
        !this.isWater(wt.x - 1, wt.y) ||
        !this.isWater(wt.x + 1, wt.y) ||
        !this.isWater(wt.x, wt.y - 1) ||
        !this.isWater(wt.x, wt.y + 1)
      ) {
        continue;
      }
      let list = strictZonePools.get(zid);
      if (!list) strictZonePools.set(zid, (list = []));
      list.push([wt.x, wt.y]);
    }

    const isFourZoneMap = this.m.info.id !== 'lake';
    for (const [zid, openCells] of openZonePools.entries()) {
      const strictCells = strictZonePools.get(zid);
      const cells = strictCells && strictCells.length > 0 ? strictCells : openCells;
      if (cells.length === 0) continue;
      const count = isFourZoneMap ? 6 : 4;
      for (let i = 0; i < count; i++) {
        const [tx, ty] = cells[Math.floor(Math.random() * cells.length)];
        const x = tx * T + 8;
        const y = ty * T + 8;
        const isBig = i === count - 1 && (zid >= 3 || Math.random() < 0.4);
        const rTier = Math.random();
        const tier: 'normal' | 'large' | 'rare' | 'mythic' =
          rTier < 0.05 ? 'mythic' : rTier < 0.22 ? 'rare' : isBig ? 'large' : 'normal';
        this.fishShadows.push({
          x,
          y,
          homeX: x,
          homeY: y,
          angle: Math.random() * Math.PI * 2,
          speed: isBig || tier === 'mythic' ? 12.5 : 16 + Math.random() * 8,
          size:
            tier === 'mythic'
              ? 1.55 + Math.random() * 0.25
              : isBig || tier === 'rare'
                ? 1.28 + Math.random() * 0.3
                : 0.72 + Math.random() * 0.42,
          zoneId: zid,
          phase: Math.random() * 100,
          state: 'cruise',
          targetX: x,
          targetY: y,
          pauseUntil: 0,
          respawnAt: 0,
          tier,
        });
      }
    }
  }

  private updateFishShadows(time: number, delta: number) {
    const gfx = this.fishShadowGfx;
    gfx.clear();
    const wv = this.cameras.main.worldView;
    const dt = Math.min(0.05, delta / 1000);
    const gear = this.fishGear;
    const bobX = gear?.landed ? gear.bobber.x : -9999;
    const bobY = gear?.landed ? gear.bobber.y : -9999;

    for (const f of this.fishShadows) {
      if (f.state === 'hidden') {
        if (time > f.respawnAt) {
          f.x = f.homeX + (Math.random() - 0.5) * 48;
          f.y = f.homeY + (Math.random() - 0.5) * 48;
          if (!this.isOpenBoatWater(Math.floor(f.x / T), Math.floor(f.y / T))) {
            f.x = f.homeX;
            f.y = f.homeY;
          }
          f.state = 'cruise';
        }
        continue;
      }

      if (f.state === 'hooked' && gear) {
        // Cá đang cắn câu & giãy giụa quanh phao!
        const thrash = Math.sin(time * 0.022 + f.phase) * (4 + gear.tension * 8);
        const perpX = -gear.dir[1];
        const perpY = gear.dir[0];
        const tx = gear.bobber.x + perpX * thrash;
        const ty = gear.bobber.y + perpY * thrash;
        f.angle = Math.atan2(ty - f.y, tx - f.x);
        f.x += (tx - f.x) * Math.min(1, dt * 10);
        f.y += (ty - f.y) * Math.min(1, dt * 10);
      } else if (f.state === 'flee') {
        const nx = f.x + Math.cos(f.angle) * f.speed * 3.1 * dt;
        const ny = f.y + Math.sin(f.angle) * f.speed * 3.1 * dt;
        if (this.isOpenBoatWater(Math.floor(nx / T), Math.floor(ny / T))) {
          f.x = nx;
          f.y = ny;
        }
        if (time > f.pauseUntil) f.state = 'cruise';
      } else {
        // Kiểm tra xem phao có rơi gần để cá tò mò bơi lại không
        const dBob = gear?.landed ? Math.hypot(bobX - f.x, bobY - f.y) : 9999;
        if (dBob < 95 && gear && !gear.biteActive) {
          f.state = 'curious';
          const orbitAng = time * 0.0012 + f.phase;
          f.targetX = bobX + Math.cos(orbitAng) * 10;
          f.targetY = bobY + Math.sin(orbitAng) * 7;
        } else if (f.state === 'curious') {
          f.state = 'cruise';
        }

        if (f.state === 'curious') {
          const dx = f.targetX - f.x;
          const dy = f.targetY - f.y;
          const d = Math.hypot(dx, dy) || 1;
          const wantA = Math.atan2(dy, dx);
          f.angle = Phaser.Math.Angle.RotateTo(f.angle, wantA, dt * 3.2);
          const sp = d > 14 ? f.speed * 1.15 : f.speed * 0.45;
          const nx = f.x + Math.cos(f.angle) * sp * dt;
          const ny = f.y + Math.sin(f.angle) * sp * dt;
          if (this.isOpenBoatWater(Math.floor(nx / T), Math.floor(ny / T))) {
            f.x = nx;
            f.y = ny;
          }
        } else {
          // Tuần tra tự nhiên trong vùng nước của mình
          const dx = f.targetX - f.x;
          const dy = f.targetY - f.y;
          const d = Math.hypot(dx, dy);
          if (d < 8 || time > f.pauseUntil) {
            f.pauseUntil = time + 2800 + Math.random() * 3800;
            for (let k = 0; k < 6; k++) {
              const a = Math.random() * Math.PI * 2;
              const r = 24 + Math.random() * 58;
              const cx = f.homeX + Math.cos(a) * r;
              const cy = f.homeY + Math.sin(a) * r;
              if (this.isOpenBoatWater(Math.floor(cx / T), Math.floor(cy / T))) {
                f.targetX = cx;
                f.targetY = cy;
                break;
              }
            }
          }
          const wantA = Math.atan2(f.targetY - f.y, f.targetX - f.x);
          f.angle = Phaser.Math.Angle.RotateTo(f.angle, wantA, dt * 2.1);
          const nx = f.x + Math.cos(f.angle) * f.speed * dt;
          const ny = f.y + Math.sin(f.angle) * f.speed * dt;
          if (this.isOpenBoatWater(Math.floor(nx / T), Math.floor(ny / T))) {
            f.x = nx;
            f.y = ny;
          } else {
            f.angle += Math.PI * 0.7;
            f.pauseUntil = 0;
          }
        }
      }

      // Chỉ vẽ bóng cá nằm trong tầm nhìn camera
      if (f.x < wv.x - 24 || f.x > wv.right + 24 || f.y < wv.y - 24 || f.y > wv.bottom + 24) continue;

      const s = f.size;
      const cos = Math.cos(f.angle);
      const sin = Math.sin(f.angle);
      const wagSpeed = f.state === 'hooked' ? 0.028 : f.state === 'flee' ? 0.02 : 0.008;
      const wag = Math.sin(time * wagSpeed + f.phase) * 2.2 * s;
      const isArcticZone = f.zoneId >= 15 && f.zoneId <= 18;
      const bodyCol =
        (f.zoneId === 4 || f.zoneId === 10 || f.zoneId === 14 || isArcticZone) && this.nightNow
          ? isArcticZone
            ? 0x0b2a3c
            : 0x1a1c4a
          : 0x071a2b;
      const alpha = f.state === 'hooked' ? 0.52 : this.nightNow ? 0.28 : 0.34;

      // Thân cá thuôn hình giọt nước
      gfx.fillStyle(bodyCol, alpha);
      const headX = f.x + cos * 4.5 * s;
      const headY = f.y + sin * 4.5 * s;
      const midX = f.x + cos * 0.8 * s;
      const midY = f.y + sin * 0.8 * s;
      const tailBaseX = f.x - cos * 4.2 * s;
      const tailBaseY = f.y - sin * 4.2 * s;
      const tailTipX = f.x - cos * 7.8 * s - sin * wag;
      const tailTipY = f.y - sin * 7.8 * s + cos * wag;

      gfx.fillCircle(headX, headY, 2.2 * s);
      gfx.fillCircle(midX, midY, 2.5 * s);
      gfx.fillCircle(tailBaseX, tailBaseY, 1.4 * s);
      // Vây đuôi mềm uốn lượn
      gfx.fillTriangle(
        tailBaseX,
        tailBaseY,
        tailTipX - sin * 2.3 * s,
        tailTipY + cos * 2.3 * s,
        tailTipX + sin * 2.3 * s,
        tailTipY - cos * 2.3 * s,
      );
      // Ánh sáng dạ quang theo sinh thái ban đêm & hào quang vàng/tím cho Bóng Cá Hiếm (Sight-Casting!)
      const isFrenzyFish = this.frenzyZoneId > 0 && f.zoneId === this.frenzyZoneId;
      if (f.tier === 'mythic') {
        const mPulse = 0.65 + 0.35 * Math.sin(time * 0.009 + f.phase);
        gfx.fillStyle(0xc084fc, 0.34 * mPulse);
        gfx.fillCircle(midX, midY, 3.3 * s);
        gfx.fillStyle(0xfef08a, 0.48 * mPulse);
        gfx.fillCircle(midX, midY, 1.5 * s);
      } else if (f.tier === 'rare' || isFrenzyFish) {
        const fPulse = 0.65 + 0.35 * Math.sin(time * 0.008 + f.phase);
        gfx.fillStyle(0xfde047, 0.28 * fPulse);
        gfx.fillCircle(midX, midY, 2.7 * s);
        gfx.fillStyle(0xfef9c3, 0.42 * fPulse);
        gfx.fillCircle(midX, midY, 1.35 * s);
      } else if ((f.zoneId === 4 || f.zoneId === 6 || f.zoneId >= 9) && this.nightNow) {
        if (isArcticZone) {
          const auroraPulse = 0.72 + 0.28 * Math.sin(time * 0.005 + f.phase);
          const outerCol = f.zoneId === 15 || f.zoneId === 17 ? 0x34d399 : 0x38bdf8;
          const coreCol = f.zoneId === 18 ? 0xa78bfa : f.zoneId === 16 ? 0x34d399 : 0x67e8f9;
          gfx.fillStyle(outerCol, 0.22 * auroraPulse);
          gfx.fillCircle(midX, midY, 2.4 * s);
          gfx.fillStyle(coreCol, 0.36 * auroraPulse);
          gfx.fillCircle(midX, midY, 1.3 * s);
        } else {
          const glowCol =
            f.zoneId === 9
              ? 0xe879f9
              : f.zoneId === 10
                ? 0xfb7185
                : f.zoneId === 11 || f.zoneId === 13
                  ? 0xfbbf24
                  : f.zoneId === 14
                    ? 0x93c5fd
                    : f.zoneId === 4 || f.zoneId === 12
                      ? 0x5eead4
                      : 0x7dd3fc;
          gfx.fillStyle(glowCol, 0.26);
          gfx.fillCircle(midX, midY, 1.65 * s);
        }
      }
    }
  }

  // ---------------- Lớp bọt sóng vỗ bờ, dải caustics ngọc bích & phản chiếu đèn ven hồ

  private updateWaterCaustics(time: number) {
    const wv = this.cameras.main.worldView;
    const tSec = time * 0.001;

    // 1. Bọt sóng trắng vỗ bờ & quanh cầu gỗ nhịp nhàng theo hơi thở mặt hồ
    const fg = this.shoreFoamGfx;
    fg.clear();
    const foamVisA = this.nightNow ? 0.22 : 0.44;
    for (const e of this.shoreFoamEdges) {
      if (e.x + T < wv.x - 12 || e.x > wv.right + 12 || e.y + T < wv.y - 12 || e.y > wv.bottom + 12) continue;
      const wave = 0.5 + 0.5 * Math.sin(tSec * 2.15 + e.phase);
      const lap = wave * 2.2;
      const a = foamVisA * (0.42 + wave * 0.58);
      const thick = 1.15 + wave * 0.85;
      fg.fillStyle(0xffffff, a * 0.72);
      if (e.side === 'N') {
        const yOff = e.isDock ? 5.2 + lap : 2.2 + lap;
        fg.fillEllipse(e.x + T * 0.5, e.y + yOff, T * (0.78 + wave * 0.18), thick);
      } else if (e.side === 'S') {
        fg.fillEllipse(e.x + T * 0.5, e.y + T - 2.0 - lap * 0.8, T * (0.78 + wave * 0.18), thick);
      } else if (e.side === 'W') {
        fg.fillEllipse(e.x + 2.0 + lap * 0.8, e.y + T * 0.5, thick, T * (0.76 + wave * 0.16));
      } else {
        fg.fillEllipse(e.x + T - 2.0 - lap * 0.8, e.y + T * 0.5, thick, T * (0.76 + wave * 0.16));
      }
      // Viền sáng turquoise mảnh thứ hai trễ pha tạo cảm giác sóng tràn + gợn nước quanh cọc cầu gỗ
      const wave2 = 0.5 + 0.5 * Math.sin(tSec * 2.15 + e.phase - 1.1);
      fg.fillStyle(e.tint, a * 0.45 * wave2);
      if (e.side === 'N') {
        fg.fillEllipse(e.x + T * 0.5, e.y + (e.isDock ? 7.6 : 4.6) + wave2 * 2.0, T * 0.62, 0.9);
        if (e.isDock) {
          const ringR = 2.4 + wave * 2.8;
          fg.lineStyle(0.75, 0xe0faff, a * (0.65 - wave * 0.35));
          fg.strokeEllipse(e.x + 3.4, e.y + 5.2, ringR * 2.2, ringR * 0.72);
          fg.strokeEllipse(e.x + T - 3.4, e.y + 5.2, ringR * 2.2, ringR * 0.72);
        }
      } else if (e.side === 'S') {
        fg.fillEllipse(e.x + T * 0.5, e.y + T - 4.2 - wave2 * 1.8, T * 0.62, 0.9);
      }
    }

    // 2. Dải ánh sáng caustics xanh ngọc/trắng uốn lượn + tia nắng lấp lánh trên mặt nước
    const gfx = this.waterFxGfx;
    gfx.clear();
    const x0 = Math.max(0, Math.floor(wv.x / T) - 1);
    const x1 = Math.min(this.m.info.w - 1, Math.ceil(wv.right / T) + 1);
    const y0 = Math.max(0, Math.floor(wv.y / T) - 1);
    const y1 = Math.min(this.m.info.h - 1, Math.ceil(wv.bottom / T) + 1);

    const h = gameHour(Date.now());
    const sunset = h >= 16.5 && h <= 19.2;
    const dawn = h >= 5 && h <= 7.2;
    const mapId = this.m.info.id;
    const isCoral = mapId === 'coral_island';
    const isLanternTown = mapId === 'lantern_town';
    const isAurora = mapId === 'aurora_fjord';
    const isSunsetMirage = mapId === 'sunset_mirage';
    const isStarfallAbyss = mapId === 'starfall_abyss';
    const glintCol = isStarfallAbyss
      ? 0xe0f2fe
      : isSunsetMirage
        ? 0xfef08a
        : isAurora
          ? this.nightNow
            ? 0x67e8f9
            : 0xe0faff
          : isLanternTown
            ? this.nightNow
              ? 0xfde68a
              : 0xfef08a
            : isCoral
              ? this.nightNow
                ? 0xa5f3fc
                : sunset || dawn
                  ? 0xfdba74
                  : 0xfef9c3
              : this.nightNow
                ? 0xc7d2fe
                : sunset || dawn
                  ? 0xfde68a
                  : 0xe0faff;
    const ribbonCol = isStarfallAbyss
      ? 0xc084fc
      : isSunsetMirage
        ? 0xfdba74
        : isAurora
          ? this.nightNow
            ? 0x34d399
            : 0x38bdf8
          : isLanternTown
            ? this.nightNow
              ? 0xfbbf24
              : 0x6ee7b7
            : isCoral
              ? this.nightNow
                ? 0xc084fc
                : sunset || dawn
                  ? 0xfb923c
                  : 0x22d3ee
              : this.nightNow
                ? 0x93c5fd
                : sunset || dawn
                  ? 0xfcd34d
                  : 0x67e8f9;
    const baseAlpha = isStarfallAbyss
      ? 0.14
      : isSunsetMirage
        ? 0.18
        : this.nightNow
          ? isAurora || isLanternTown
            ? 0.12
            : 0.08
          : this.rainNow
            ? 0.06
            : 0.16;

    // Dải lụa ánh sáng caustics lướt êm ngang mặt hồ (cứ mỗi 2 hàng ô nước)
    for (let ty = y0; ty <= y1; ty += 2) {
      let runStart = -1;
      for (let tx = x0; tx <= x1 + 1; tx++) {
        const open = tx <= x1 && this.isWater(tx, ty);
        if (open && runStart < 0) runStart = tx;
        if ((!open || tx === x1 + 1) && runStart >= 0) {
          const runEnd = tx - 1;
          if (runEnd - runStart >= 2) {
            const bandPhase = ty * 0.9 + runStart * 0.35;
            const driftX = Math.sin(tSec * 0.65 + bandPhase) * 9;
            const pulse = 0.5 + 0.5 * Math.sin(tSec * 1.25 + bandPhase);
            const sx = runStart * T + 8;
            const ex = runEnd * T + 8;
            const baseY = ty * T + 8 + Math.cos(tSec * 0.8 + ty) * 2.2;
            const segStep = 28;
            gfx.lineStyle(2.1, ribbonCol, baseAlpha * (0.45 + pulse * 0.55));
            for (let rx = sx + ((ty * 17) % 24); rx < ex - 18; rx += segStep * 2.1) {
              const p0x = rx + driftX * 0.45;
              const p1x = Math.min(ex - 4, p0x + 22);
              const midX = (p0x + p1x) * 0.5;
              const amp = Math.sin(tSec * 1.6 + rx * 0.04 + ty) * 1.9;
              gfx.beginPath();
              gfx.moveTo(p0x, baseY + amp);
              gfx.lineTo(midX, baseY - amp * 0.7);
              gfx.lineTo(p1x, baseY + amp * 0.5);
              gfx.strokePath();
            }
          }
          runStart = -1;
        }
      }
    }

    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        if (!this.isWater(tx, ty)) continue;
        const hash = (tx * 37 + ty * 91) % 19;
        // Dải sóng ánh nắng nhẹ trên mặt hồ
        if (hash < 6) {
          const drift = Math.sin(tSec * 1.15 + tx * 0.7 + ty * 0.5) * 3.8;
          const pulse = 0.5 + 0.5 * Math.sin(tSec * 1.8 + hash * 1.3);
          const wx = tx * T + 8 + drift;
          const wy = ty * T + 7 + Math.cos(tSec * 0.9 + tx * 0.4) * 1.8;
          gfx.fillStyle(glintCol, baseAlpha * 0.92 * pulse);
          gfx.fillEllipse(wx, wy, 8.2 + pulse * 3.8, 1.8);
        }
        // Tia nắng lấp lánh nhỏ
        if (hash === 1 || hash === 11) {
          const tw = Math.sin(tSec * 2.7 + tx * 2.1 + ty * 1.7);
          if (tw > 0.65) {
            const a = (tw - 0.65) * (this.nightNow ? 0.5 : 1.25);
            const sx = tx * T + 4 + ((tx * 13) % 9);
            const sy = ty * T + 4 + ((ty * 11) % 8);
            gfx.fillStyle(0xffffff, a * 0.48);
            gfx.fillRect(sx - 1.6, sy, 3.2, 0.75);
            gfx.fillRect(sx, sy - 1.6, 0.75, 3.2);
          }
        }
      }
    }

    // Phản chiếu ánh đèn ven bờ lên mặt nước gần đó theo đúng hướng bờ (Bắc/Nam/Đông/Tây) & đúng sắc đèn của từng thế giới!
    if (this.nightNow || sunset || isLanternTown || isAurora || isSunsetMirage || isStarfallAbyss) {
      const refAlpha = isStarfallAbyss
        ? 0.22
        : isSunsetMirage
          ? 0.16
          : this.nightNow
            ? isAurora
              ? 0.2
              : 0.16
            : sunset || isLanternTown
              ? 0.11
              : 0.065;
      for (const spot of this.lampGroundSpots) {
        if (spot.reflectX < -1000) continue;
        if (
          spot.reflectX < wv.x - 40 ||
          spot.reflectX > wv.right + 40 ||
          spot.reflectY < wv.y - 40 ||
          spot.reflectY > wv.bottom + 40
        ) {
          continue;
        }
        const shim = Math.sin(tSec * 3.1 + spot.x * 0.2) * 1.8;
        gfx.fillStyle(spot.color, refAlpha);
        gfx.fillEllipse(spot.reflectX + shim, spot.reflectY, 11.5, 3.2);
        gfx.fillEllipse(spot.reflectX - shim * 0.7, spot.reflectY + 5.5, 7.2, 2.2);
      }
    }
  }

  // ---------------- Quản lý chunk cảnh vật

  private addToChunk(o: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | Phaser.GameObjects.Ellipse) {
    const key = `${Math.floor(o.x / CHUNK)},${Math.floor(o.y / CHUNK)}`;
    let list = this.chunks.get(key);
    if (!list) this.chunks.set(key, (list = []));
    list.push(o);
    o.setVisible(false);
  }

  private updateChunks(force = false) {
    const wv = this.cameras.main.worldView;
    const x0 = Math.floor((wv.x - CHUNK) / CHUNK);
    const x1 = Math.floor((wv.right + CHUNK) / CHUNK);
    const y0 = Math.floor((wv.y - CHUNK) / CHUNK);
    const y1 = Math.floor((wv.bottom + CHUNK) / CHUNK);
    const want = new Set<string>();
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) want.add(`${cx},${cy}`);
    for (const key of this.shownChunks) {
      if (want.has(key) && !force) continue;
      this.chunks.get(key)?.forEach((o) => (o as Phaser.GameObjects.Image).setVisible(false));
      this.shownChunks.delete(key);
    }
    for (const key of want) {
      if (this.shownChunks.has(key)) continue;
      this.chunks.get(key)?.forEach((o) => (o as Phaser.GameObjects.Image).setVisible(true));
      this.shownChunks.add(key);
    }
  }

  // ---------------- Bản đồ thu nhỏ HD vẽ trực tiếp từ địa hình hữu cơ 2× HD

  private buildMinimap(terrainCanvas: HTMLCanvasElement) {
    const { w: MAP_W, h: MAP_H } = this.m.info;
    const S = 6;
    const cv = document.createElement('canvas');
    cv.width = MAP_W * S;
    cv.height = MAP_H * S;
    const c = cv.getContext('2d')!;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = 'high';

    // 1. Nền địa hình hữu cơ mượt mà (không còn ô vuông pixel!)
    c.drawImage(terrainCanvas, 0, 0, cv.width, cv.height);

    // 2. Công trình Làng Câu Cá
    for (const s of this.m.structures) {
      const sx = s.tx * S;
      const sy = s.ty * S;
      const sw = s.tw * S;
      const sh = s.th * S;
      c.fillStyle = 'rgba(15, 23, 42, 0.34)';
      c.fillRect(sx + 1, sy + sh - 1, sw, 2.5);
      c.fillStyle =
        s.tex === 'b_aurora' || s.tex === 'b_aurora_lodge'
          ? '#0f766e'
          : s.tex === 'b_ice' || s.tex === 'b_ice_boutique'
            ? '#6366f1'
            : s.tex === 'b_onsen_pavilion' || s.tex === 'onsen_pavilion'
              ? '#0284c7'
              : s.tex === 'b_lantern' || s.tex === 'b_lantern_shop'
                ? '#d97706'
                : s.tex === 'b_silk' || s.tex === 'b_silk_boutique'
                  ? '#e11d48'
                  : s.tex === 'b_pagoda_shrine' || s.tex === 'pagoda_shrine'
                    ? '#dc2626'
                    : s.tex === 'b_tiki' || s.tex === 'b_tikishop'
                      ? '#f97316'
                      : s.tex === 'b_resort' || s.tex === 'b_resort_villa'
                        ? '#14b8a6'
                        : s.tex === 'b_pearlshrine' || s.tex === 'pearl_shrine'
                          ? '#38bdf8'
                          : s.id === 'fishshop'
                            ? '#0284c7'
                            : s.id === 'wardrobe'
                              ? '#ec4899'
                              : s.id === 'fishmarket'
                                ? '#ea580c'
                                : '#d97706';
      c.fillRect(sx, sy, sw, sh);
      c.fillStyle =
        s.tex === 'b_aurora' || s.tex === 'b_aurora_lodge'
          ? '#fde68a'
          : s.tex === 'b_ice' || s.tex === 'b_ice_boutique'
            ? '#e0f2fe'
            : s.tex === 'b_onsen_pavilion' || s.tex === 'onsen_pavilion'
              ? '#99f6e4'
              : s.tex === 'b_lantern' || s.tex === 'b_lantern_shop'
                ? '#fde68a'
                : s.tex === 'b_silk' || s.tex === 'b_silk_boutique'
                  ? '#fecdd3'
                  : s.tex === 'b_pagoda_shrine' || s.tex === 'pagoda_shrine'
                    ? '#facc15'
                    : s.tex === 'b_tiki' || s.tex === 'b_tikishop'
                      ? '#fde047'
                      : s.tex === 'b_resort' || s.tex === 'b_resort_villa'
                        ? '#fef9c3'
                        : s.tex === 'b_pearlshrine' || s.tex === 'pearl_shrine'
                          ? '#e0f2fe'
                          : '#fef3c7';
      c.fillRect(sx + 2, sy + 2, Math.max(2, sw - 4), Math.max(2, Math.floor(sh * 0.42)));
    }

    // 3. Ngoại cảnh (ĐÃ SỬA: chia pixel p.x, p.y cho T trước khi nhân S!)
    for (const p of this.m.props) {
      const tx = p.x / T;
      const ty = (p.y - 8) / T;
      const px = tx * S;
      const py = ty * S;
      const tex = p.tex;

      if (tex === 'bridge_stone_v') {
        const bx = Math.floor(p.x / T);
        const by = Math.floor((p.y - 16) / T);
        c.fillStyle = '#64748b';
        c.fillRect((bx - 1) * S, (by - 5) * S, 3 * S, 6 * S);
        c.fillStyle = '#e2e8f0';
        c.fillRect((bx - 1) * S + 1, (by - 5) * S, 3 * S - 2, 6 * S);
      } else if (tex === 'bridge_stone_h') {
        const bx = Math.floor(p.x / T);
        const by = Math.floor((p.y - 16) / T);
        c.fillStyle = '#64748b';
        c.fillRect((bx - 3) * S, (by - 2) * S, 7 * S, 3 * S);
        c.fillStyle = '#e2e8f0';
        c.fillRect((bx - 3) * S, (by - 2) * S + 1, 7 * S, 3 * S - 2);
      } else if (tex === 'tree' || tex === 'pine') {
        c.fillStyle = tex === 'tree' ? '#1f6f32' : '#14532d';
        c.beginPath();
        c.arc(px, py, S * 0.85, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'sakura') {
        c.fillStyle = '#f472b6';
        c.beginPath();
        c.arc(px, py, S * 0.9, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'willow') {
        c.fillStyle = '#2dd4bf';
        c.beginPath();
        c.arc(px, py, S * 0.9, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'palm') {
        c.fillStyle = '#16a34a';
        c.beginPath();
        c.arc(px, py, S * 0.88, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'sun_gate_arch') {
        c.fillStyle = '#fbbf24';
        c.beginPath();
        c.arc(px, py, S * 1.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#fef08a';
        c.lineWidth = 1.6;
        c.stroke();
      } else if (tex === 'astral_spire') {
        c.fillStyle = '#a78bfa';
        c.beginPath();
        c.arc(px, py, S * 1.15, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#67e8f9';
        c.lineWidth = 1.4;
        c.stroke();
      } else if (tex === 'sunset_crystal' || tex === 'star_crystal') {
        c.fillStyle = tex === 'star_crystal' ? '#22d3ee' : '#fb923c';
        c.beginPath();
        c.arc(px, py, S * 0.65, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#4ade80';
        c.beginPath();
        c.arc(px - 1, py - 1, S * 0.36, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'tiki_totem') {
        c.fillStyle = '#b45309';
        c.beginPath();
        c.arc(px, py, S * 0.65, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#2dd4bf';
        c.beginPath();
        c.arc(px, py, S * 0.32, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'pearl_shrine') {
        c.fillStyle = 'rgba(103, 232, 249, 0.55)';
        c.beginPath();
        c.arc(px, py, S * 1.45, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#e879f9';
        c.beginPath();
        c.arc(px, py, S * 0.85, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(px - 1, py - 1, S * 0.38, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'shipwreck') {
        c.fillStyle = 'rgba(56, 189, 248, 0.45)';
        c.beginPath();
        c.ellipse(px, py, S * 1.65, S * 1.05, -0.22, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#78350f';
        c.beginPath();
        c.ellipse(px, py, S * 1.25, S * 0.68, -0.22, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#d97706';
        c.beginPath();
        c.ellipse(px, py - 0.5, S * 0.72, S * 0.32, -0.22, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'snow_pine') {
        c.fillStyle = '#0f766e';
        c.beginPath();
        c.arc(px, py, S * 0.85, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#f8fafc';
        c.beginPath();
        c.arc(px, py - 1, S * 0.45, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'lotus') {
        c.fillStyle = '#ec4899';
        c.beginPath();
        c.arc(px, py, S * 0.48, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'lilypad') {
        c.fillStyle = '#10b981';
        c.beginPath();
        c.arc(px, py, S * 0.45, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'coral_reef') {
        c.fillStyle = '#fb7185';
        c.beginPath();
        c.arc(px, py, S * 0.55, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'pavilion') {
        c.fillStyle = '#b91c1c';
        c.fillRect(px - S * 1.1, py - S * 1.1, S * 2.2, S * 2.2);
        c.fillStyle = '#facc15';
        c.fillRect(px - S * 0.4, py - S * 0.4, S * 0.8, S * 0.8);
      } else if (tex === 'lighthouse') {
        c.fillStyle = '#ef4444';
        c.beginPath();
        c.arc(px, py, S * 1.1, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#fef08a';
        c.beginPath();
        c.arc(px, py, S * 0.55, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'pagoda_shrine') {
        c.fillStyle = 'rgba(251, 191, 36, 0.45)';
        c.beginPath();
        c.arc(px, py, S * 1.45, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#dc2626';
        c.fillRect(px - S * 1.1, py - S * 1.1, S * 2.2, S * 2.2);
        c.fillStyle = '#facc15';
        c.fillRect(px - S * 0.45, py - S * 0.45, S * 0.9, S * 0.9);
      } else if (tex === 'bamboo') {
        c.fillStyle = '#059669';
        c.beginPath();
        c.arc(px, py, S * 0.82, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#34d399';
        c.beginPath();
        c.arc(px - 0.8, py - 0.8, S * 0.34, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'silk_lantern') {
        c.fillStyle = 'rgba(251, 191, 36, 0.42)';
        c.beginPath();
        c.arc(px, py, S * 0.82, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#fbbf24';
        c.beginPath();
        c.arc(px, py, S * 0.48, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'river_lantern') {
        c.fillStyle = 'rgba(251, 146, 60, 0.42)';
        c.beginPath();
        c.arc(px, py, S * 0.78, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#fb923c';
        c.beginPath();
        c.arc(px, py, S * 0.44, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'onsen_pavilion') {
        c.fillStyle = 'rgba(45, 212, 191, 0.48)';
        c.beginPath();
        c.arc(px, py, S * 1.5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#b45309';
        c.fillRect(px - S * 1.1, py - S * 1.1, S * 2.2, S * 2.2);
        c.fillStyle = '#5eead4';
        c.beginPath();
        c.arc(px, py, S * 0.62, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.arc(px - 0.8, py - 0.8, S * 0.25, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'viking_ship') {
        c.fillStyle = 'rgba(56, 189, 248, 0.45)';
        c.beginPath();
        c.ellipse(px, py, S * 1.75, S * 1.05, -0.18, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#7c2d12';
        c.beginPath();
        c.ellipse(px, py, S * 1.32, S * 0.68, -0.18, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#38bdf8';
        c.beginPath();
        c.ellipse(px - 1, py - 0.5, S * 0.68, S * 0.3, -0.18, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'aurora_lantern') {
        c.fillStyle = 'rgba(56, 189, 248, 0.45)';
        c.beginPath();
        c.arc(px, py, S * 0.88, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#a78bfa';
        c.beginPath();
        c.arc(px, py, S * 0.5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#e0f2fe';
        c.beginPath();
        c.arc(px, py, S * 0.24, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'ice_crystal') {
        c.fillStyle = '#bae6fd';
        c.beginPath();
        c.arc(px, py, S * 0.55, 0, Math.PI * 2);
        c.fill();
      } else if (tex === 'campfire_spot') {
        c.fillStyle = 'rgba(251, 146, 60, 0.55)';
        c.beginPath();
        c.arc(px, py, S * 0.75, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#fef08a';
        c.beginPath();
        c.arc(px, py, S * 0.34, 0, Math.PI * 2);
        c.fill();
      }
    }

    // 4. Đánh dấu Thác Băng Cực Phong trên bản đồ (chỉ khi bản đồ có Thác Băng)
    if (this.m.hasWaterfall !== false && this.m.waterfall && this.m.waterfall.x > 0 && this.m.waterfall.y > 0) {
      const wfx = this.m.waterfall.x * S;
      const wfy = (this.m.waterfall.y - 2) * S;
      c.fillStyle = '#e0f2fe';
      c.fillRect(wfx - S * 1.5, wfy - S * 1.5, S * 3, S * 3);
    }

    // 5. Đánh dấu Bến Phà nối hai quần đảo (nếu có)
    if (this.m.ferry) {
      const fx = this.m.ferry.x * S;
      const fy = this.m.ferry.y * S;
      c.fillStyle = '#06b6d4';
      c.beginPath();
      c.arc(fx, fy, S * 1.05, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fef08a';
      c.beginPath();
      c.arc(fx, fy, S * 0.48, 0, Math.PI * 2);
      c.fill();
    }

    worldInfo.minimap = cv.toDataURL();
    worldInfo.mapW = MAP_W;
    worldInfo.mapH = MAP_H;
    worldInfo.map = this.m.info.id;
  }

  // ---------------- Dựng công trình, NPC, đời sống mặt hồ, đá dịch chuyển

  private createStructures() {
    for (const s of this.m.structures) {
      const cx = (s.tx + s.tw / 2) * T;
      const by = (s.ty + s.th) * T;
      let usedStudioCottage = false;

      if ((s.tex === 'b_aurora' || s.tex === 'b_aurora_lodge') && this.textures.exists('w_aurora_lodge')) {
        this.addContactShadow(cx, by + 2, 88, 24, -540, 0.8);
        this.scaleToWidth(this.add.image(cx, by, 'w_aurora_lodge'), 86).setOrigin(0.5, 0.9).setDepth(by);
        const winGlow = this.add
          .image(cx, by - 19, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfbbf24)
          .setDisplaySize(74, 42)
          .setAlpha(0.2)
          .setDepth(by + 0.4);
        const chimneyGlow = this.add
          .image(cx + 16, by - 46, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfb923c)
          .setDisplaySize(34, 30)
          .setAlpha(0.18)
          .setDepth(by + 0.45);
        this.tweens.add({
          targets: winGlow,
          alpha: { from: 0.15, to: 0.28 },
          duration: 2150,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: chimneyGlow,
          alpha: { from: 0.12, to: 0.25 },
          duration: 1850,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.cottageLights.push([cx, by - 14]);
        this.glows.push({ x: cx, y: by - 20, color: 0xf59e0b, radius: 48 });
        this.glows.push({ x: cx + 16, y: by - 44, color: 0xfb923c, radius: 32 });
        usedStudioCottage = true;
      } else if ((s.tex === 'b_ice' || s.tex === 'b_ice_boutique') && this.textures.exists('w_ice_boutique')) {
        this.addContactShadow(cx, by + 2, 88, 24, -540, 0.8);
        this.scaleToWidth(this.add.image(cx, by, 'w_ice_boutique'), 86).setOrigin(0.5, 0.9).setDepth(by);
        const auroraGlow = this.add
          .image(cx, by - 24, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xa78bfa)
          .setDisplaySize(78, 48)
          .setAlpha(0.2)
          .setDepth(by + 0.4);
        const showcaseGlow = this.add
          .image(cx, by - 14, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfde68a)
          .setDisplaySize(54, 30)
          .setAlpha(0.2)
          .setDepth(by + 0.45);
        this.tweens.add({
          targets: auroraGlow,
          alpha: { from: 0.14, to: 0.3 },
          duration: 2350,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: showcaseGlow,
          alpha: { from: 0.14, to: 0.27 },
          duration: 1950,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.cottageLights.push([cx, by - 14]);
        this.glows.push({ x: cx, y: by - 24, color: 0xa78bfa, radius: 48 });
        this.glows.push({ x: cx, y: by - 16, color: 0xfde68a, radius: 36 });
        usedStudioCottage = true;
      } else if ((s.tex === 'b_onsen_pavilion' || s.tex === 'onsen_pavilion') && this.textures.exists('w_onsen_pavilion')) {
        this.addContactShadow(cx, by + 2, 86, 24, -540, 0.78);
        const onsenPoolHalo = this.add
          .image(cx, by - 2, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0x2dd4bf)
          .setDisplaySize(102, 42)
          .setAlpha(0.28)
          .setDepth(-535);
        this.scaleToWidth(this.add.image(cx, by, 'w_onsen_pavilion'), 86).setOrigin(0.5, 0.9).setDepth(by);
        const onsenWarm = this.add
          .image(cx, by - 26, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfbbf24)
          .setDisplaySize(72, 44)
          .setAlpha(0.2)
          .setDepth(by + 0.4);
        this.tweens.add({
          targets: onsenPoolHalo,
          alpha: { from: 0.2, to: 0.38 },
          scaleX: { from: onsenPoolHalo.scaleX * 0.94, to: onsenPoolHalo.scaleX * 1.08 },
          scaleY: { from: onsenPoolHalo.scaleY * 0.94, to: onsenPoolHalo.scaleY * 1.08 },
          duration: 2450,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: onsenWarm,
          alpha: { from: 0.14, to: 0.28 },
          duration: 2150,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.add
          .particles(cx, by - 12, 'puff', {
            x: { min: -24, max: 24 },
            y: { min: -5, max: 5 },
            speedY: { min: -16, max: -7 },
            speedX: { min: -5, max: 5 },
            scale: { start: 0.42, end: 1.45 },
            alpha: { start: 0.34, end: 0 },
            tint: [0xffffff, 0xe0f2fe, 0xccfbf1],
            lifespan: 2100,
            frequency: 155,
          })
          .setDepth(by + 10);
        this.cottageLights.push([cx, by - 14]);
        this.glows.push({ x: cx, y: by - 16, color: 0x2dd4bf, radius: 58 });
        this.glows.push({ x: cx, y: by - 28, color: 0xfbbf24, radius: 46 });
        this.auroraOnsenPoints.push([cx, by - 18]);
        usedStudioCottage = true;
      } else if ((s.tex === 'b_lantern' || s.tex === 'b_lantern_shop') && this.textures.exists('w_lantern_shop')) {
        this.addContactShadow(cx, by + 2, 88, 24, -540, 0.8);
        this.scaleToWidth(this.add.image(cx, by, 'w_lantern_shop'), 86).setOrigin(0.5, 0.9).setDepth(by);
        const shopGlow = this.add
          .image(cx, by - 20, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfbbf24)
          .setDisplaySize(76, 46)
          .setAlpha(0.18)
          .setDepth(by + 0.4);
        this.tweens.add({
          targets: shopGlow,
          alpha: { from: 0.14, to: 0.25 },
          duration: 2100,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.cottageLights.push([cx, by - 14]);
        this.glows.push({ x: cx, y: by - 22, color: 0xf59e0b, radius: 48 });
        this.glows.push({ x: cx - 18, y: by - 18, color: 0xfbbf24, radius: 30 });
        this.glows.push({ x: cx + 18, y: by - 18, color: 0xfb923c, radius: 30 });
        this.lanternTownPoints.push([cx, by - 16]);
        usedStudioCottage = true;
      } else if ((s.tex === 'b_silk' || s.tex === 'b_silk_boutique') && this.textures.exists('w_silk_boutique')) {
        this.addContactShadow(cx, by + 2, 88, 24, -540, 0.8);
        this.scaleToWidth(this.add.image(cx, by, 'w_silk_boutique'), 86).setOrigin(0.5, 0.9).setDepth(by);
        const silkGlow = this.add
          .image(cx, by - 20, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfda4af)
          .setDisplaySize(76, 46)
          .setAlpha(0.18)
          .setDepth(by + 0.4);
        this.tweens.add({
          targets: silkGlow,
          alpha: { from: 0.14, to: 0.25 },
          duration: 2300,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.cottageLights.push([cx, by - 14]);
        this.glows.push({ x: cx, y: by - 22, color: 0xfb7185, radius: 46 });
        this.glows.push({ x: cx, y: by - 16, color: 0xfde68a, radius: 36 });
        this.lanternTownPoints.push([cx, by - 16]);
        usedStudioCottage = true;
      } else if ((s.tex === 'b_pagoda_shrine' || s.tex === 'pagoda_shrine') && this.textures.exists('w_pagoda_shrine')) {
        this.addContactShadow(cx, by + 2, 86, 24, -540, 0.78);
        const pagodaHalo = this.add
          .image(cx, by - 1, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xf59e0b)
          .setDisplaySize(108, 44)
          .setAlpha(0.28)
          .setDepth(-535);
        this.scaleToWidth(this.add.image(cx, by, 'w_pagoda_shrine'), 86).setOrigin(0.5, 0.9).setDepth(by);
        const pagodaWarm = this.add
          .image(cx, by - 26, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfb923c)
          .setDisplaySize(76, 48)
          .setAlpha(0.22)
          .setDepth(by + 0.4);
        this.tweens.add({
          targets: pagodaHalo,
          alpha: { from: 0.18, to: 0.36 },
          scaleX: { from: pagodaHalo.scaleX * 0.95, to: pagodaHalo.scaleX * 1.07 },
          scaleY: { from: pagodaHalo.scaleY * 0.95, to: pagodaHalo.scaleY * 1.07 },
          duration: 2400,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: pagodaWarm,
          alpha: { from: 0.14, to: 0.28 },
          duration: 2100,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.cottageLights.push([cx, by - 14]);
        this.glows.push({ x: cx, y: by - 30, color: 0xf97316, radius: 62 });
        this.glows.push({ x: cx, y: by - 18, color: 0xfde047, radius: 46 });
        this.lanternPagodaPoints.push([cx, by - 18]);
        this.lanternTownPoints.push([cx, by - 18]);
        usedStudioCottage = true;
      } else if ((s.tex === 'b_tiki' || s.tex === 'b_tikishop') && this.textures.exists('w_tikishop')) {
        this.addContactShadow(cx, by + 2, 86, 24, -540, 0.8);
        this.scaleToWidth(this.add.image(cx, by, 'w_tikishop'), 84).setOrigin(0.5, 0.9).setDepth(by);
        const tikiWarm = this.add
          .image(cx, by - 18, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfdba74)
          .setDisplaySize(68, 40)
          .setAlpha(0.16)
          .setDepth(by + 0.4);
        this.tweens.add({
          targets: tikiWarm,
          alpha: { from: 0.11, to: 0.22 },
          duration: 2150,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.cottageLights.push([cx, by - 14]);
        this.glows.push({ x: cx, y: by - 22, color: 0xffb347, radius: 44 });
        this.coralResortPoints.push([cx, by - 16]);
        usedStudioCottage = true;
      } else if ((s.tex === 'b_resort' || s.tex === 'b_resort_villa') && this.textures.exists('w_resort_villa')) {
        this.addContactShadow(cx, by + 2, 86, 24, -540, 0.8);
        this.scaleToWidth(this.add.image(cx, by, 'w_resort_villa'), 84).setOrigin(0.5, 0.9).setDepth(by);
        const villaWarm = this.add
          .image(cx, by - 18, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfef08a)
          .setDisplaySize(68, 40)
          .setAlpha(0.16)
          .setDepth(by + 0.4);
        this.tweens.add({
          targets: villaWarm,
          alpha: { from: 0.11, to: 0.22 },
          duration: 2300,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.cottageLights.push([cx, by - 14]);
        this.glows.push({ x: cx, y: by - 20, color: 0xffd166, radius: 44 });
        this.coralResortPoints.push([cx, by - 16]);
        usedStudioCottage = true;
      } else if ((s.tex === 'b_pearlshrine' || s.tex === 'pearl_shrine') && this.textures.exists('w_pearlshrine')) {
        this.addContactShadow(cx, by + 2, 74, 22, -540, 0.7);
        const pearlHalo = this.add
          .image(cx, by - 1, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xa5f3fc)
          .setDisplaySize(90, 36)
          .setAlpha(0.28)
          .setDepth(-535);
        const shrine = this.scaleToWidth(this.add.image(cx, by, 'w_pearlshrine'), 76).setOrigin(0.5, 0.9).setDepth(by);
        const baseSy = shrine.scaleY;
        this.tweens.add({
          targets: shrine,
          scaleY: { from: baseSy, to: baseSy * 1.015 },
          alpha: { from: 0.96, to: 1 },
          duration: 2400,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.tweens.add({
          targets: pearlHalo,
          alpha: { from: 0.18, to: 0.38 },
          scaleX: { from: pearlHalo.scaleX * 0.94, to: pearlHalo.scaleX * 1.08 },
          scaleY: { from: pearlHalo.scaleY * 0.94, to: pearlHalo.scaleY * 1.08 },
          duration: 2200,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.glows.push({ x: cx, y: by - 28, color: 0x67e8f9, radius: 58 });
        this.glows.push({ x: cx, y: by - 18, color: 0xd8b4fe, radius: 42 });
        this.pearlShrinePoints.push([cx, by - 18]);
        usedStudioCottage = true;
      } else if ((s.id === 'fishshop' || s.tex === 'b_fish' || s.tex === 'b_fishshop') && this.textures.exists('w_fishshop')) {
        this.addContactShadow(cx, by + 2, 84, 24, -540, 0.8);
        this.scaleToWidth(this.add.image(cx, by, 'w_fishshop'), 84).setOrigin(0.5, 0.9).setDepth(by);
        const fishWarm = this.add
          .image(cx, by - 18, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfde68a)
          .setDisplaySize(64, 36)
          .setAlpha(0.14)
          .setDepth(by + 0.4);
        this.tweens.add({
          targets: fishWarm,
          alpha: { from: 0.09, to: 0.19 },
          duration: 2300,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.cottageLights.push([cx, by - 14]);
        this.glows.push({ x: cx, y: by - 18, color: 0xfde68a, radius: 40 });
        usedStudioCottage = true;
      } else if ((s.id === 'wardrobe' || s.tex === 'b_fashion' || s.tex === 'b_stylist') && this.textures.exists('w_stylist')) {
        this.addContactShadow(cx, by + 2, 84, 24, -540, 0.8);
        this.scaleToWidth(this.add.image(cx, by, 'w_stylist'), 84).setOrigin(0.5, 0.9).setDepth(by);
        const styWarm = this.add
          .image(cx, by - 18, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(0xfbcfe8)
          .setDisplaySize(64, 36)
          .setAlpha(0.14)
          .setDepth(by + 0.4);
        this.tweens.add({
          targets: styWarm,
          alpha: { from: 0.09, to: 0.19 },
          duration: 2450,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.cottageLights.push([cx, by - 14]);
        this.glows.push({ x: cx, y: by - 18, color: 0xf9a8d4, radius: 40 });
        usedStudioCottage = true;
      } else if ((s.tex === 'b_board' || s.tex === 'b_quest') && this.textures.exists('w_board')) {
        this.addContactShadow(cx, by + 1, 38, 12, -540, 0.68);
        this.scaleToWidth(this.add.image(cx, by, 'w_board'), 42).setOrigin(0.5, 0.94).setDepth(by);
        usedStudioCottage = true;
      } else if (s.tex === 'b_market' || s.tex === 'b_gacha' || s.tex === 'b_enchant' || s.tex === 'b_workshop') {
        const targetW = s.tex === 'b_workshop' ? 70 : s.tex === 'b_market' ? 68 : 66;
        this.addContactShadow(cx, by + 2, targetW * 1.06, 18, -540, 0.75);
        this.scaleToWidth(this.add.image(cx, by, s.tex), targetW).setOrigin(0.5, 0.94).setDepth(by);
        const glowTint =
          s.tex === 'b_enchant'
            ? 0xc084fc
            : s.tex === 'b_gacha'
              ? 0xfde047
              : s.tex === 'b_workshop'
                ? 0xfb923c
                : 0x67e8f9;
        const shopGlow = this.add
          .image(cx, by - 18, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(glowTint)
          .setDisplaySize(54, 32)
          .setAlpha(s.tex === 'b_enchant' ? 0.22 : 0.14)
          .setDepth(by + 0.4);
        this.tweens.add({
          targets: shopGlow,
          alpha: { from: s.tex === 'b_enchant' ? 0.15 : 0.09, to: s.tex === 'b_enchant' ? 0.28 : 0.19 },
          duration: 2100 + Math.round(cx % 500),
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.cottageLights.push([cx, by - 14]);
        this.glows.push({ x: cx, y: by - 18, color: glowTint, radius: 38 });
        usedStudioCottage = true;
      } else {
        this.addContactShadow(cx, by + 1, s.tw * T * 1.05, 16, -540, 0.7);
        this.add.image(cx, by, s.tex).setOrigin(0.5, 1).setDepth(by);
      }

      if (s.windows && !usedStudioCottage) {
        for (const win of s.windows) {
          const r = this.add
            .rectangle(win.x * T, win.y * T, win.w * T, win.h * T, 0xfef08a, 0)
            .setOrigin(0, 0)
            .setDepth(90002);
          this.nightWindows.push(r);
        }
      }
      // Biển tên siêu gọn phía trên cửa hàng để người chơi nhìn 1 giây biết ngay từng tiệm bán gì
      const SHOP_SIGN_LABEL: Partial<Record<string, { text: string; color: string }>> = {
        fishmarket: { text: '🐟 Chợ Cá', color: '#67e8f9' },
        fishing: { text: '🪱 Tiệm Mồi', color: '#fde68a' },
        gachashop: { text: '🎁 Hộp Báu & Sò', color: '#fcd34d' },
        enchantshop: { text: '🔮 Phù Phép', color: '#d8b4fe' },
        wardrobe: { text: '👗 Thời Trang', color: '#fbcfe8' },
        rodshop: { text: '⚒️ Luyện Cần', color: '#fdba74' },
        quests: { text: '📜 Nhiệm Vụ', color: '#93c5fd' },
        fishrank: { text: '🏆 Vinh Danh', color: '#fde047' },
      };
      const signMeta = SHOP_SIGN_LABEL[s.panel];
      if (signMeta) {
        const extraLift = s.tex === 'b_fish' || s.tex === 'b_fashion' ? 14 : 4;
        const signY = by - (s.th * T + extraLift);
        this.add
          .text(cx, signY, signMeta.text, {
            fontFamily: 'system-ui, "Segoe UI", sans-serif',
            fontSize: '4.4px',
            fontStyle: 'bold',
            color: signMeta.color,
            backgroundColor: '#071728d6',
            padding: { x: 3.2, y: 1.4 },
            resolution: 4,
          })
          .setOrigin(0.5, 1)
          .setDepth(by + 2);
      }
      this.interactables.push({
        x: s.door[0] * T,
        y: s.door[1] * T,
        r: 20,
        label: () => s.label,
        run: () => {
          sfx.open();
          bus.emit('panel', s.panel);
        },
      });
    }

    // Biển chỉ dẫn từng vùng
    for (const sg of this.m.signs) {
      const gx = sg.x * T;
      const gy = sg.y * T;
      this.addContactShadow(gx, gy + 1, 14, 5, -540, 0.55);
      this.add.image(gx, gy, 'signpost').setOrigin(0.5, 1).setDepth(gy);
      this.interactables.push({
        x: gx,
        y: gy,
        r: 18,
        label: () => '🪧 Đọc biển chỉ dẫn',
        run: () => {
          sfx.click();
          useGame.getState().toast(sg.text);
        },
      });
    }
  }

  private createWaypoints() {
    // Đã gỡ bỏ hoàn toàn các Tháp / Đá Dịch Chuyển trên bản đồ theo yêu cầu (bản đồ [M] vẫn hoạt động bình thường).
  }

  private createNpcs() {
    for (const n of this.m.npcs) {
      const actor = new StoryNpcActor(this, n.id, n.x, n.y, n.talk);
      actor.nameLabel.setScale(0.92).setAlpha(0);
      this.storyNpcs.push(actor);
      this.npcMarkers.push({ id: n.id, marker: actor.marker });
      this.interactables.push(actor.it);
    }
    this.folks = buildMapFolk(this, this.m);
    for (const f of this.folks) {
      f.nameTag.setScale(0.9).setAlpha(0);
      const origRun = f.it.run;
      this.interactables.push({
        get x() {
          return f.it.x;
        },
        get y() {
          return f.it.y;
        },
        r: f.it.r,
        label: f.it.label,
        run: () => {
          origRun();
          if (f.bubble?.active) {
            this.greetedBubbles.add(f.bubble);
          }
        },
      });
    }
  }

  private createFerryDock() {
    const ferry = this.m.ferry;
    if (!ferry) return;
    const fx = ferry.x * T;
    const fy = ferry.y * T;
    const mapId = this.currentMapId;
    const theme =
      mapId === 'starfall_abyss'
        ? { ring: 0xa78bfa, halo: 0x38bdf8, roof: 0x312e81, buoy: 0x38bdf8, bg: '#130d2ee0', text: '#e0e7ff', tag: '⛵ Phà → Vịnh Thanh Bình' }
        : mapId === 'sunset_mirage'
          ? { ring: 0xfdba74, halo: 0xfb7185, roof: 0x9a3412, buoy: 0xf59e0b, bg: '#30141ce0', text: '#fef3c7', tag: '⛵ Phà → Vịnh Thanh Bình' }
          : mapId === 'aurora_fjord'
            ? { ring: 0x34d399, halo: 0x38bdf8, roof: 0x0f766e, buoy: 0x34d399, bg: '#051c30e0', text: '#a7f3d0', tag: '⛵ Phà → Vịnh Thanh Bình' }
            : mapId === 'lantern_town'
              ? { ring: 0xfbbf24, halo: 0xfb923c, roof: 0x991b1b, buoy: 0xf59e0b, bg: '#261212e0', text: '#fef08a', tag: '⛵ Phà → Vịnh Thanh Bình' }
              : mapId === 'coral_island'
                ? { ring: 0x2dd4bf, halo: 0xfb923c, roof: 0x0f766e, buoy: 0x14b8a6, bg: '#072434e0', text: '#ccfbf1', tag: '⛵ Phà → Vịnh Thanh Bình' }
                : { ring: 0x67e8f9, halo: 0x38bdf8, roof: 0x0e7490, buoy: 0x06b6d4, bg: '#062036d9', text: '#e0faff', tag: '⛵ Phà → Đảo San Hô' };

    // Vòng sóng ngọc bích lan tỏa êm dưới chân phao bến phà
    const ring = this.add.image(fx, fy + 3, 'ripple').setTint(theme.ring).setScale(0.45).setAlpha(0.62).setDepth(fy - 6);
    this.tweens.add({
      targets: ring,
      scale: { from: 0.45, to: 1.55 },
      alpha: { from: 0.62, to: 0 },
      duration: 1800,
      repeat: -1,
      ease: 'Sine.easeOut',
    });

    // Quầng sáng dẫn đường theo sắc màu từng thế giới cho Bến Phà
    const halo = this.add
      .image(fx, fy - 4, 'light')
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(theme.halo)
      .setScale(0.58)
      .setAlpha(0.3)
      .setDepth(fy - 5);
    this.tweens.add({
      targets: halo,
      alpha: { from: 0.2, to: 0.44 },
      scale: { from: 0.52, to: 0.68 },
      duration: 1550,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.addContactShadow(fx, fy + 2, 22, 8, fy - 4, 0.56);

    // Phao / cột đèn bến phà nổi nhẹ nhấp nhô mượt mà
    const marker = this.add.container(fx, fy).setDepth(fy + 2);
    const gfx = this.add.graphics();
    // Cọc gỗ bến phà
    gfx.fillStyle(0x5c3922, 1);
    gfx.fillRoundedRect(-2.6, -15, 5.2, 16, 1.6);
    gfx.fillStyle(0x9a5b32, 1);
    gfx.fillRoundedRect(-1.8, -14.2, 3.6, 14.4, 1.2);
    // Phao cứu sinh sọc màu chủ đề
    gfx.lineStyle(2.1, theme.buoy, 1);
    gfx.strokeEllipse(0, -3.5, 11, 5.2);
    gfx.lineStyle(1.4, 0xfef08a, 0.95);
    gfx.strokeEllipse(0, -3.5, 9, 4.2);
    // Đèn hải trình trên đỉnh cọc
    gfx.fillStyle(theme.roof, 1);
    gfx.fillTriangle(-4.8, -15, 4.8, -15, 0, -19.5);
    gfx.fillStyle(0xfde047, 0.96);
    gfx.fillCircle(0, -13.6, 2.2);
    gfx.fillStyle(0xffffff, 0.9);
    gfx.fillCircle(-0.5, -14.1, 0.8);
    marker.add(gfx);

    const badge = this.add
      .text(0, -22, theme.tag, {
        fontFamily: TEXT_FONT,
        fontSize: '4.4px',
        fontStyle: 'bold',
        color: theme.text,
        backgroundColor: theme.bg,
        padding: { x: 3.2, y: 1.4 },
        resolution: 4,
      })
      .setOrigin(0.5, 1)
      .setAlpha(0);
    marker.add(badge);
    this.ferryBadge = { x: fx, y: fy, text: badge };

    this.tweens.add({
      targets: marker,
      y: { from: fy, to: fy - 2.4 },
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.glows.push({ x: fx, y: fy - 12, color: theme.halo, radius: 42 });

    this.ferryIt = {
      x: fx,
      y: fy,
      r: 34,
      label: () => (this.fishGear || this.switchingMap ? null : ferry.label),
      run: () => {
        if (this.switchingMap) return;
        bus.emit('teleport', {
          map: ferry.toMap,
          x: ferry.toSpawn[0],
          y: ferry.toSpawn[1],
        });
      },
    };
    this.interactables.push(this.ferryIt);
  }

  private createFishingSpot() {
    this.castIt = {
      x: -999,
      y: -999,
      r: 16,
      label: () => {
        if (!this.castTarget || this.fishGear) return null;
        if (
          this.ferryIt &&
          !this.inBoat &&
          Math.hypot(this.ferryIt.x - this.player.x, this.ferryIt.y - this.footY()) < this.ferryIt.r
        ) {
          return null;
        }
        const nearHotspot = this.findHotspotNearCast(this.castTarget);
        if (nearHotspot) {
          if (nearHotspot.kind === 'deep') {
            return '✨🐟 Quăng vào Vùng Cá Hiếm Ngoài Khơi (+38%)!';
          }
          return this.inBoat && this.findAdjacentLandTile()
            ? '✨ Quăng vào Điểm Cá Hiếm! · [V] Lên bờ'
            : '✨ Quăng vào Điểm Sủi Bọt Cá Hiếm!';
        }
        if (this.inBoat && this.findAdjacentLandTile()) {
          return '🎣 Quăng cần câu · [V] Lên bờ';
        }
        return '🎣 Quăng cần câu';
      },
      run: () => this.startCast(),
    };
    this.interactables.push(this.castIt);
  }

  private createLakeLife() {
    const life = this.m.lakeLife;
    const hasStudioBoat = this.textures.exists('w_boat');
    this.mooredBoatVisuals = [];
    for (const b of life.moored) {
      const bx = b.x * T;
      const by = b.y * T;
      const sh = this.addContactShadow(bx, by + 3, hasStudioBoat ? 40 : 26, hasStudioBoat ? 12 : 8, by - 2, 0.44);
      const img = hasStudioBoat
        ? this.scaleToWidth(this.add.image(bx, by, 'w_boat'), 40).setOrigin(0.5, 0.72).setDepth(by).setFlipX(!!b.flip)
        : this.add.image(bx, by, 'boat_moored').setOrigin(0.5, 0.8).setDepth(by).setFlipX(!!b.flip);
      this.mooredBoatVisuals.push({ img, sh });
      const dur = 1650 + Math.random() * 650;
      const delay = Math.floor(Math.random() * dur);
      this.tweens.add({
        targets: img,
        y: { from: by, to: by + 1.4 },
        angle: { from: -2.2, to: 2.2 },
        duration: dur,
        delay,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: sh,
        y: { from: by + 3, to: by + 3.9 },
        scaleX: { from: sh.scaleX * 0.96, to: sh.scaleX * 1.04 },
        duration: dur,
        delay,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.interactables.push({
        x: bx,
        y: by,
        r: 36,
        label: () => {
          if (this.inBoat || this.fishGear) return null;
          const eq = getEquippedBoat(game());
          return `${eq.emoji} Hạ thủy ${eq.shortName} [V]`;
        },
        run: () => this.boardBoat(bx, by),
      });
    }

    for (const r of life.routes) {
      const pts = r.pts.map(([x, y]) => new Phaser.Math.Vector2(x * T, y * T));
      if (r.loop) pts.push(pts[0].clone());
      const curve = new Phaser.Curves.Spline(pts);
      const gap = 0.015;
      const sprites = Array.from({ length: 1 + (r.n ?? 0) }, (_, i) =>
        this.add.image(0, 0, i && r.trail ? r.trail : r.tex).setOrigin(0.5, 0.85),
      );
      let prev = 0;
      let dir = 1;
      let lastRouteRipple = 0;
      const isBoatRoute = r.tex !== 'duck';
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: r.ms,
        repeat: -1,
        yoyo: !r.loop,
        onUpdate: (tw) => {
          const v = tw.getValue() ?? 0;
          if (v !== prev) dir = v > prev ? 1 : -1;
          prev = v;
          const now = this.time.now;
          const wv = this.cameras.main.worldView;
          sprites.forEach((s, i) => {
            let t = v - dir * i * gap;
            t = r.loop ? ((t % 1) + 1) % 1 : Math.max(0, Math.min(1, t));
            const p = curve.getPoint(t);
            const q = curve.getPoint(r.loop ? (t + 0.002) % 1 : Math.min(1, t + 0.002));
            const bob = Math.sin(now / 380 + i * 1.3) * 0.9;
            s.setPosition(p.x, p.y + bob).setDepth(p.y);
            if (Math.abs(q.x - p.x) > 0.01) s.setFlipX((q.x - p.x) * dir < 0);
            if (
              i === 0 &&
              isBoatRoute &&
              !this.paused &&
              now > lastRouteRipple + 920 &&
              p.x > wv.x - 24 &&
              p.x < wv.right + 24 &&
              p.y > wv.y - 24 &&
              p.y < wv.bottom + 24
            ) {
              lastRouteRipple = now;
              const rpCol =
                this.currentMapId === 'starfall_abyss'
                  ? 0xa78bfa
                  : this.currentMapId === 'sunset_mirage'
                    ? 0xfdba74
                    : this.currentMapId === 'aurora_fjord'
                      ? 0x34d399
                      : this.currentMapId === 'lantern_town'
                        ? 0xfde68a
                        : 0x67e8f9;
              const rp = this.add.image(p.x, p.y + 2, 'ripple').setTint(rpCol).setScale(0.38).setAlpha(0.36).setDepth(p.y - 4);
              this.tweens.add({ targets: rp, scale: 1.35, alpha: 0, duration: 760, onComplete: () => rp.destroy() });
            }
          });
        },
      });
    }

    // Cá nhảy lấp lánh tung tăng ngẫu nhiên mỗi 3–6 giây trên mặt hồ rộng
    this.scheduleNextFishJump();
  }

  private scheduleNextFishJump() {
    this.fishJumpTimer = this.time.delayedCall(Phaser.Math.Between(1600, 3400), () => {
      this.fishJump();
      this.scheduleNextFishJump();
    });
  }

  private pickAmbientJumpFish(
    mapId: TownMapId,
    zoneId: number,
    isFrenzy: boolean,
  ): { tex: string; dropTint: number; rippleTint: number; glowTint?: number; giantChance: number } {
    if (isFrenzy) {
      return { tex: 'jumpfish_koi', dropTint: 0xfde047, rippleTint: 0xfef08a, glowTint: 0xfde047, giantChance: 0.75 };
    }
    if (mapId === 'starfall_abyss') {
      const tex = Math.random() < 0.72 ? 'jumpfish_starfall' : 'jumpfish_frost';
      return { tex, dropTint: 0xc4b5fd, rippleTint: 0x67e8f9, glowTint: 0xa855f7, giantChance: 0.2 };
    }
    if (mapId === 'sunset_mirage') {
      const tex = Math.random() < 0.7 ? 'jumpfish_sunset' : 'jumpfish_marlin';
      return { tex, dropTint: 0xfdba74, rippleTint: 0xfef08a, glowTint: 0xfb923c, giantChance: 0.18 };
    }
    if (mapId === 'aurora_fjord') {
      const tex = Math.random() < 0.75 ? 'jumpfish_frost' : 'jumpfish_marlin';
      return { tex, dropTint: 0x6ee7b7, rippleTint: 0x67e8f9, glowTint: 0x34d399, giantChance: 0.18 };
    }
    if (mapId === 'lantern_town') {
      const tex = Math.random() < 0.65 ? 'jumpfish_koi' : 'jumpfish_carp';
      return { tex, dropTint: 0xfde047, rippleTint: 0xfcd34d, glowTint: 0xfbbf24, giantChance: 0.16 };
    }
    if (mapId === 'coral_island') {
      if (zoneId === 10) {
        return { tex: 'jumpfish_lava', dropTint: 0xfb923c, rippleTint: 0xfda4af, glowTint: 0xf97316, giantChance: 0.22 };
      }
      const tex = Math.random() < 0.45 ? 'jumpfish_marlin' : 'jumpfish_reef';
      return { tex, dropTint: 0xa5f3fc, rippleTint: 0x5eead4, giantChance: 0.16 };
    }
    // Map #1: lake (Vịnh Thanh Bình) — đổi loài theo từng vịnh sinh thái
    if (zoneId === 6) {
      return { tex: 'jumpfish_frost', dropTint: 0xbae6fd, rippleTint: 0x67e8f9, glowTint: 0x7dd3fc, giantChance: 0.15 };
    }
    if (zoneId === 5) {
      return { tex: 'jumpfish_reef', dropTint: 0xa5f3fc, rippleTint: 0x5eead4, giantChance: 0.14 };
    }
    if (zoneId === 4) {
      return { tex: 'jumpfish_starfall', dropTint: 0x99f6e4, rippleTint: 0x5eead4, glowTint: 0x5eead4, giantChance: 0.15 };
    }
    const tex = zoneId === 2 || Math.random() < 0.45 ? 'jumpfish_koi' : zoneId === 3 && Math.random() < 0.35 ? 'jumpfish_marlin' : 'jumpfish_carp';
    return { tex, dropTint: 0xe0f7ff, rippleTint: 0x7dd3fc, giantChance: 0.14 };
  }

  private spawnSingleFishBreach(
    x: number,
    y: number,
    dir: number,
    spec: { tex: string; dropTint: number; rippleTint: number; glowTint?: number },
    isGiant: boolean,
  ) {
    const texKey = this.textures.exists(spec.tex) ? spec.tex : 'jumpfish';
    const span = (isGiant ? 36 : 26) + Math.random() * 14;
    const arcH = (isGiant ? 31 : 22) + Math.random() * 10;
    const airMs = (isGiant ? 920 : 760) + Math.random() * 160;
    const baseScale = texKey === 'jumpfish' ? (isGiant ? 1.5 : 1.15) : isGiant ? 1.24 : 0.92;

    // Pha 1: Gợn sóng báo hiệu + bóng tối cá trồi từ đáy nước trước khi phóng lên!
    const preRing = this.add
      .image(x, y + 2, 'ripple')
      .setTint(spec.rippleTint)
      .setDepth(y - 2)
      .setAlpha(0.55)
      .setScale(0.22);
    this.tweens.add({
      targets: preRing,
      scale: isGiant ? 1.25 : 0.95,
      alpha: 0,
      duration: 340,
      onComplete: () => preRing.destroy(),
    });

    const shadow = this.add
      .ellipse(x, y + 3, isGiant ? 16 : 11, isGiant ? 5 : 3.5, 0x062030, 0.38)
      .setDepth(y - 1);

    this.time.delayedCall(210, () => {
      if (!this.scene?.isActive()) {
        shadow.destroy();
        return;
      }

      // Pha 2: Bọt nước & tia nước tung tóe khi cá phóng vọt khỏi mặt nước!
      this.splash(x, y + 1, isGiant ? 7 : 5);
      this.spawnArcWaterDroplets(x, y, dir, isGiant ? 6 : 4, spec.dropTint);
      for (let r = 0; r < 2; r++) {
        const rp = this.add
          .image(x, y + 2, 'ripple')
          .setTint(r === 0 ? spec.rippleTint : 0xffffff)
          .setDepth(y - 1)
          .setAlpha(0)
          .setScale(0.28);
        this.tweens.add({
          targets: rp,
          alpha: { from: 0.85 - r * 0.22, to: 0 },
          scale: (isGiant ? 1.85 : 1.4) + r * 0.48,
          duration: 760 + r * 200,
          delay: r * 110,
          onComplete: () => rp.destroy(),
        });
      }

      // Pha 3: Đường bay parabol thực tế, đầu cá xoay theo đúng vector vận tốc + đuôi quẫy sống động
      const f = this.add
        .image(x, y, texKey)
        .setDepth(y + 16)
        .setScale(baseScale)
        .setFlipY(dir < 0);
      const aura =
        isGiant || spec.glowTint
          ? this.add
              .image(x, y, 'light')
              .setBlendMode(Phaser.BlendModes.ADD)
              .setTint(spec.glowTint ?? 0xfde047)
              .setDisplaySize(isGiant ? 34 : 22, isGiant ? 22 : 16)
              .setAlpha(isGiant ? 0.42 : 0.22)
              .setDepth(y + 15)
          : null;

      let step = 0;
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: airMs,
        ease: 'Linear',
        onUpdate: (tw) => {
          const k = tw.getValue() ?? 0;
          const fx = x + span * dir * k;
          const h = Math.sin(k * Math.PI);
          const fy = y - h * arcH;
          // Vector vận tốc tiếp tuyến thực tế của quỹ đạo parabol
          const vx = span * dir;
          const vy = -Math.cos(k * Math.PI) * Math.PI * arcH;
          const angleDeg = Phaser.Math.RadToDeg(Math.atan2(vy, vx));
          const wiggle = 1 + Math.sin(k * Math.PI * 5) * 0.06;

          f.setPosition(fx, fy)
            .setAngle(angleDeg)
            .setScale(baseScale * wiggle, baseScale * (2 - wiggle))
            .setAlpha(k < 0.08 ? k / 0.08 : k > 0.92 ? (1 - k) / 0.08 : 1);

          // Bóng cá lướt song song trên mặt nước tạo chiều sâu 3D thật mắt
          const shScale = Math.max(0.45, 1 - h * 0.48);
          shadow.setPosition(fx, y + 3).setScale(shScale).setAlpha(0.38 * shScale);

          if (aura) {
            aura.setPosition(fx, fy).setAlpha((isGiant ? 0.44 : 0.24) * h);
          }

          // Giọt nước lấp lánh văng ra từ đuôi cá giữa không trung
          if (++step % 4 === 0 && k > 0.1 && k < 0.88) {
            const dr = this.add
              .image(fx - dir * 3, fy + 2, 'spark')
              .setTint(isGiant ? 0xfde047 : spec.dropTint)
              .setScale(isGiant ? 0.46 : 0.34)
              .setAlpha(0.82)
              .setDepth(y + 14);
            this.tweens.add({
              targets: dr,
              x: dr.x - dir * (3 + Math.random() * 4),
              y: dr.y + 8 + Math.random() * 6,
              alpha: 0,
              scale: 0.06,
              duration: 320,
              ease: 'Quad.easeIn',
              onComplete: () => dr.destroy(),
            });
          }
        },
        onComplete: () => {
          f.destroy();
          aura?.destroy();
          shadow.destroy();
          // Pha 4: Lao xuống mặt nước bắn cột bọt & sóng đồng tâm lớn!
          const landX = x + span * dir;
          this.splash(landX, y + 1, isGiant ? 9 : 6);
          this.spawnArcWaterDroplets(landX, y, -dir, isGiant ? 7 : 4, spec.dropTint);
          for (let r = 0; r < 2; r++) {
            const rp = this.add
              .image(landX, y + 2, 'ripple')
              .setTint(r === 0 ? 0xffffff : spec.rippleTint)
              .setDepth(y - 1)
              .setAlpha(0)
              .setScale(0.32);
            this.tweens.add({
              targets: rp,
              alpha: { from: 0.88 - r * 0.24, to: 0 },
              scale: (isGiant ? 2.1 : 1.55) + r * 0.55,
              duration: 840 + r * 220,
              delay: r * 120,
              onComplete: () => rp.destroy(),
            });
          }
        },
      });
    });
  }

  private spawnArcWaterDroplets(x: number, y: number, dir: number, count: number, tint: number) {
    for (let i = 0; i < count; i++) {
      const spX = (Math.random() - 0.5) * 20 + dir * (4 + Math.random() * 8);
      const peakY = 8 + Math.random() * 12;
      const dot = this.add
        .circle(x, y, 1.05 + Math.random() * 0.85, i % 2 === 0 ? 0xffffff : tint, 0.9)
        .setDepth(y + 15);
      const dur = 340 + Math.random() * 180;
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: dur,
        onUpdate: (tw) => {
          const k = tw.getValue() ?? 0;
          dot.setPosition(x + spX * k, y - Math.sin(k * Math.PI) * peakY + k * 2).setAlpha(1 - k);
        },
        onComplete: () => dot.destroy(),
      });
    }
  }

  private fishJump() {
    if (this.paused) return;
    const v = this.cameras.main.worldView;
    for (let i = 0; i < 28; i++) {
      const tx = Math.floor((v.x + Math.random() * v.width) / T);
      const ty = Math.floor((v.y + Math.random() * v.height) / T);
      if (!this.isOpenBoatWater(tx, ty) || !this.isWater(tx + 1, ty) || !this.isWater(tx - 1, ty) || !this.isWater(tx, ty + 1)) {
        continue;
      }
      const x = tx * T + 8;
      const y = ty * T + 10;
      const jumpZone = detectFishingZone(this.m.info.id, tx, ty).id;
      const isFrenzyJump = this.frenzyZoneId > 0 && jumpZone === this.frenzyZoneId;
      const spec = this.pickAmbientJumpFish(this.m.info.id, jumpZone, isFrenzyJump);
      const dir = Math.random() < 0.5 ? -1 : 1;
      const isGiant = Math.random() < spec.giantChance;
      const schoolCount = !isGiant && Math.random() < 0.24 ? Phaser.Math.Between(2, 3) : 1;

      for (let s = 0; s < schoolCount; s++) {
        const ox = s * (8 + Math.random() * 8) * (Math.random() < 0.5 ? -1 : 1);
        const oy = s * (4 + Math.random() * 6) * (Math.random() < 0.5 ? -1 : 1);
        if (s === 0) {
          this.spawnSingleFishBreach(x, y, dir, spec, isGiant);
        } else {
          this.time.delayedCall(s * Phaser.Math.Between(180, 260), () => {
            if (!this.paused && this.scene?.isActive()) {
              const stx = Math.floor((x + ox) / T);
              const sty = Math.floor((y + oy) / T);
              if (this.isOpenBoatWater(stx, sty)) {
                this.spawnSingleFishBreach(x + ox, y + oy, dir, spec, false);
              }
            }
          });
        }
      }
      return;
    }
  }

  // ---------------- Nhân vật, Thời trang Paper-Doll, Thú cưng, Cần câu & Người chơi Online

  private isChibiPlayer(): boolean {
    const key = this.player?.texture?.key;
    if (!key) return false;
    return (this.heroDollTexKey !== '' && key === this.heroDollTexKey) || key.startsWith('chibi_');
  }

  private isChibiSheetPlayer(): boolean {
    const key = this.player?.texture?.key;
    if (!key) return false;
    return (this.heroDollTexKey !== '' && key === this.heroDollTexKey) || key.startsWith('chibi_sheet_');
  }

  private resolveLocalChibiId(look: AvatarLook, g: GameState): PlayableChibiId {
    const resolved = resolveChibiId(look);
    return isPlayableChibiId(resolved) ? resolved : resolveProfileChibiId(g.profile);
  }

  private getEquippedRodId(g: GameState): string {
    const slotId = heldItem(g);
    return slotId && slotId.startsWith('rod_') ? slotId : g.fishingGear.rod || 'rod_bamboo';
  }

  private walkAnimForDir(dir: Dir): ChibiAnimSuffix {
    if (dir === 'up') return 'walk_up';
    if (dir === 'down') return 'walk';
    return 'walk_side';
  }

  private extractAnimSuffix(animKey: string): ChibiAnimSuffix | null {
    if (!animKey) return null;
    if (animKey.endsWith('_walk_side')) return 'walk_side';
    if (animKey.endsWith('_walk_up')) return 'walk_up';
    if (animKey.endsWith('_idle_up')) return 'idle_up';
    if (animKey.endsWith('_boat_up')) return 'boat_up';
    if (animKey.endsWith('_boat')) return 'boat';
    if (animKey.endsWith('_walk')) return 'walk';
    if (animKey.endsWith('_idle')) return 'idle';
    if (animKey.endsWith('_reel')) return 'reel';
    return null;
  }

  private playHeroChibiAnim(suffix: ChibiAnimSuffix) {
    if (!this.isChibiSheetPlayer()) return;
    const prefix =
      this.heroDollAnimPrefix && this.player.texture.key === this.heroDollTexKey
        ? this.heroDollAnimPrefix
        : `chibi_anim_${this.heroChibiId}`;
    const key = `${prefix}_${suffix}`;
    if (this.anims.exists(key)) {
      this.player.anims.play(key, true);
      return;
    }
    if (suffix === 'boat' || suffix === 'boat_up') {
      const fallback = `${prefix}_${suffix === 'boat_up' ? 'idle_up' : 'idle'}`;
      if (this.anims.exists(fallback)) this.player.anims.play(fallback, true);
      return;
    }
    if (suffix === 'walk_side' || suffix === 'walk_up' || suffix === 'idle_up') {
      const fallback = `${prefix}_${suffix === 'idle_up' ? 'idle' : 'walk'}`;
      if (this.anims.exists(fallback)) this.player.anims.play(fallback, true);
    }
  }

  private setHeroChibiFrame(frame: 'cast_back' | 'cast_fwd' | 'idle_0') {
    if (!this.isChibiSheetPlayer()) return;
    this.player.anims.stop();
    if (this.player.texture.has(frame)) {
      this.player.setFrame(frame);
    }
  }

  private getHeroHandSkin(): number {
    const skinHex =
      BASE_DOLL_ANCHORS[this.heroChibiId]?.skin ?? CHIBI_RIG_META[this.heroChibiId]?.handSkin;
    return hexToInt(skinHex, 0xffe4cf);
  }

  /** Tọa độ bàn tay cầm cán cần câu hiệu chuẩn chính xác theo từng mannequin `base_<chibiId>.png` */
  private getHeroHandPos(up: boolean, left: boolean): { x: number; y: number } {
    const p = this.player;
    const a = BASE_DOLL_ANCHORS[this.heroChibiId];
    const oy = this.inBoat ? this.BOAT_HERO_ORIGIN_Y : 0.945;
    const sc = this.inBoat ? this.CHIBI_SCALE * this.BOAT_HERO_SCALE_MULT : this.CHIBI_SCALE;
    const drawW = SHEET_FRAME_W * 0.86;
    const drawH = drawW * (480 / 384);
    const groundY = SHEET_FRAME_H * 0.945;
    const handXRatio = a?.handX ?? 0.7;
    const handYRatio = a?.handY ?? 0.665;
    const dxPx = (handXRatio - 0.5) * drawW * sc + 1.1;
    const handFrameY = groundY - drawH * (0.955 - handYRatio);
    const dyPx = (handFrameY - SHEET_FRAME_H * oy) * sc;
    return {
      x: p.x + (up ? dxPx * 0.72 : left ? -dxPx : dxPx),
      y: p.y + dyPx,
    };
  }

  private footY(): number {
    return this.isChibiPlayer() ? this.player.y - 2 : this.player.y + 6;
  }

  /** Tâm hộp va chạm thực tế dùng đồng bộ cho A* 8px, bám điểm nút & vẽ vệt dẫn đường */
  private navCenter(): Point2D {
    if (this.inBoat) {
      return { x: this.player.x, y: this.footY() };
    }
    const body = this.player?.body;
    if (body) {
      return { x: body.center.x, y: body.center.y };
    }
    return { x: this.player.x, y: this.footY() };
  }

  private applyChibiHitbox(originY = 0.945) {
    if (this.isChibiSheetPlayer()) {
      const bw = Math.round(62 * (SHEET_FRAME_W / 192));
      const bh = Math.round(38 * (SHEET_FRAME_H / 240));
      this.player.body.setSize(bw, bh).setOffset((SHEET_FRAME_W - bw) / 2, Math.round(SHEET_FRAME_H * originY) - bh);
    } else {
      this.player.body.setSize(112, 68).setOffset((384 - 112) / 2, Math.round(480 * originY) - 68);
    }
  }

  /** Hiệu ứng thay đồ lấp lánh nhẹ nhàng quanh nhân vật (không chớp trắng gắt, không trùng lặp khi mua nhiều món) */
  private playDressUpFx() {
    if (!this.sceneAlive || !this.player?.active) return;
    const now = this.time.now;
    if (now - this.lastDressFxAt < 180) return;
    this.lastDressFxAt = now;

    const p = this.player;
    const baseY = p.y - (this.inBoat ? 12 : 15);
    this.sparkles(p.x, baseY, 7, 0xfef08a);
    this.sparkles(p.x, baseY + 2, 4, 0x7dd3fc);

    if (this.textures.exists('light')) {
      const halo = this.add
        .image(p.x, baseY, 'light')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xfff4c2)
        .setScale(0.36)
        .setAlpha(0.54)
        .setDepth(p.depth + 0.6);
      this.tweens.add({
        targets: halo,
        scale: 0.96,
        alpha: 0,
        duration: 380,
        ease: 'Cubic.easeOut',
        onUpdate: () => {
          if (halo.active && this.player?.active) {
            halo.setPosition(this.player.x, this.player.y - (this.inBoat ? 12 : 15));
          }
        },
        onComplete: () => halo.destroy(),
      });
    }

    if (this.textures.exists('ripple')) {
      const ring = this.add
        .image(p.x, p.y - 2, 'ripple')
        .setTint(0xfde68a)
        .setScale(0.35)
        .setAlpha(0.62)
        .setDepth(p.depth + 0.25);
      this.tweens.add({
        targets: ring,
        scale: 1.35,
        alpha: 0,
        duration: 360,
        ease: 'Quad.easeOut',
        onUpdate: () => {
          if (ring.active && this.player?.active) {
            ring.setPosition(this.player.x, this.player.y - 2);
          }
        },
        onComplete: () => ring.destroy(),
      });
    }
  }

  private triggerDressUpFeedback() {
    if (!this.sceneAlive || !this.player?.active) return;
    if (this.paused) {
      this.pendingDressSparkle = true;
    }
    this.playDressUpFx();
  }

  /**
   * Nướng & hoán đổi nóng spritesheet Paper-Doll cho người chơi chính:
   * - Luôn giữ nguyên vĩnh viễn `chibiId` gốc và vẽ trọn bộ trang phục đang mặc ở cả 4 hướng (gồm góc lưng thật!)
   * - Hoán đổi nguyên tử (tạo texture mới -> chuyển sprite -> hủy texture & animation cũ) nên 0 khung trống, 0 rò rỉ GPU/Canvas!
   */
  private rebuildHeroPaperDollSheet(chibiId: PlayableChibiId, look: AvatarLook, withFx: boolean): boolean {
    if (!this.sceneAlive || !this.player?.active) return false;
    const nextSig = paperDollSignature(chibiId, look);
    if (
      this.heroDollTexKey &&
      this.heroDollSig === nextSig &&
      this.textures.exists(this.heroDollTexKey) &&
      this.player.texture.key === this.heroDollTexKey
    ) {
      return true;
    }

    const handle = this.createDynamicPaperDollSheet('hero', chibiId, look, () => {
      if (this.sceneAlive) this.syncWorld();
    });
    if (!handle) {
      // Ảnh `base_<chibiId>.png` đang tải: giữ nguyên texture hiện tại (không để trống khung hình!)
      this.heroChibiId = chibiId;
      return false;
    }

    const prevTexKey = this.heroDollTexKey;
    const prevAnimKeys = this.heroDollAnims;
    const curAnimKey = this.player.anims?.currentAnim?.key ?? '';
    const curSuffix = this.extractAnimSuffix(curAnimKey);
    const curFrameName = this.player.frame?.name;
    const newTex = this.textures.get(handle.texKey);
    const safeFrame =
      curFrameName && newTex?.has(curFrameName)
        ? curFrameName
        : this.moveDir === 'up'
          ? 'idle_up_0'
          : 'idle_0';
    const wasPaused = Boolean(this.player.anims?.isPaused);
    const prevTimeScale = this.player.anims?.timeScale ?? 1;
    const prevFlipX = this.player.flipX;
    const oy = this.inBoat ? this.BOAT_HERO_ORIGIN_Y : 0.945;
    const baseSc = this.inBoat ? this.CHIBI_SCALE * this.BOAT_HERO_SCALE_MULT : this.CHIBI_SCALE;

    this.heroChibiId = chibiId;
    this.heroDollTexKey = handle.texKey;
    this.heroDollAnimPrefix = handle.animPrefix;
    this.heroDollAnims = handle.animKeys;
    this.heroDollSig = handle.sig;

    this.player.anims.stop();
    this.player.setTexture(handle.texKey, safeFrame);
    this.player.setOrigin(0.5, oy).setScale(baseSc);
    this.player.setFlipX(this.moveDir === 'up' && !this.fishGear ? false : prevFlipX);
    this.applyChibiHitbox(oy);

    if (this.fishGear && (this.fishGear.phase === 'windup' || this.fishGear.phase === 'whip')) {
      this.setHeroChibiFrame(this.fishGear.phase === 'windup' ? 'cast_back' : 'cast_fwd');
    } else {
      const targetSuffix: ChibiAnimSuffix =
        this.fishGear?.phase === 'reel'
          ? 'reel'
          : curSuffix ?? (this.moveDir === 'up' ? 'idle_up' : 'idle');
      this.playHeroChibiAnim(targetSuffix);
      this.player.anims.timeScale = prevTimeScale;
      if (wasPaused || (this.paused && !this.fishGear)) {
        this.player.anims.pause();
      }
    }

    // Hủy sạch texture & animation cũ NGAY SAU KHI sprite đã chuyển sang texture mới
    if (prevTexKey && prevTexKey !== handle.texKey) {
      this.disposeDynamicSheet(prevTexKey, prevAnimKeys);
    }

    if (withFx) {
      this.triggerDressUpFeedback();
    }
    return true;
  }

  private createPlayer() {
    const g = game();
    const saved = g.player;
    const spawnTile = this.pendingSpawn ?? this.m.info.spawn;
    let x = spawnTile[0] * T;
    let y = spawnTile[1] * T;
    const look = heroLook(g);
    this.heroChibiId = this.resolveLocalChibiId(look, g);
    this.lookKey = JSON.stringify(look);
    this.lastRodId = this.getEquippedRodId(g);

    const paperDoll = this.createDynamicPaperDollSheet('hero', this.heroChibiId, look, () => {
      if (this.sceneAlive) this.syncWorld();
    });
    const fallbackSheetKey = `chibi_sheet_${this.heroChibiId}`;
    const staticKey = `chibi_${this.heroChibiId}`;
    const hasPaperDoll = Boolean(paperDoll);
    const hasFallbackSheet = this.textures.exists(fallbackSheetKey);
    const hasStatic = this.textures.exists(staticKey);
    const isChibi = hasPaperDoll || hasFallbackSheet || hasStatic;
    if (this.pendingSpawn) {
      if (this.isSolidAt(x, isChibi ? y - 2 : y + 6)) {
        x = this.m.info.spawn[0] * T;
        y = this.m.info.spawn[1] * T;
      }
      this.pendingSpawn = null;
      useGame.getState().setPlayer({ map: this.currentMapId, x: Math.round(x), y: Math.round(y) });
    } else {
      const inside = saved.x > T && saved.y > T && saved.x < (this.m.info.w - 1) * T && saved.y < (this.m.info.h - 1) * T;
      if (saved.map === this.currentMapId && inside && !this.isSolidAt(saved.x, isChibi ? saved.y - 2 : saved.y + 6)) {
        x = saved.x;
        y = saved.y;
      } else {
        useGame.getState().setPlayer({ map: this.currentMapId, x: Math.round(x), y: Math.round(y) });
      }
    }
    if (paperDoll) {
      this.heroDollTexKey = paperDoll.texKey;
      this.heroDollAnimPrefix = paperDoll.animPrefix;
      this.heroDollAnims = paperDoll.animKeys;
      this.heroDollSig = paperDoll.sig;
      this.player = this.physics.add
        .sprite(x, y, paperDoll.texKey, 'idle_0')
        .setOrigin(0.5, 0.945)
        .setScale(this.CHIBI_SCALE) as Body;
      this.applyChibiHitbox(0.945);
      this.playHeroChibiAnim('idle');
    } else if (hasFallbackSheet) {
      this.player = this.physics.add
        .sprite(x, y, fallbackSheetKey, 'idle_0')
        .setOrigin(0.5, 0.945)
        .setScale(this.CHIBI_SCALE) as Body;
      this.applyChibiHitbox(0.945);
      this.playHeroChibiAnim('idle');
    } else if (hasStatic) {
      this.player = this.physics.add
        .sprite(x, y, staticKey)
        .setOrigin(0.5, 0.945)
        .setScale(this.STATIC_CHIBI_SCALE) as Body;
      this.applyChibiHitbox(0.945);
    } else {
      this.player = this.physics.add.sprite(x, y, 'hero', 'down_0').setOrigin(0.5, ORIGIN_Y) as Body;
      this.player.body.setSize(10, 6).setOffset((FRAME_W - 10) / 2, FEET_Y - 6);
    }
    this.player.setCollideWorldBounds(true);
    this.playerCollider = this.physics.add.collider(this.player, this.collideLayer);
    this.bindPlayerPropCollider();
    this.playerShadow =
      isChibi && this.textures.exists('soft_shadow')
        ? this.add.image(this.player.x, this.player.y + 1, 'soft_shadow').setDisplaySize(24.5, 8).setAlpha(0.76)
        : this.add
            .image(this.player.x, isChibi ? this.player.y + 1 : this.player.y + 7, 'shadow')
            .setScale(isChibi ? 1.22 : 1);
    worldInfo.px = this.player.x / T;
    worldInfo.py = this.player.y / T;
  }

  private createCosmetics() {
    this.heldImg = this.add.image(0, 0, 'rodtex_rod_bamboo').setOrigin(0.15, 0.85).setVisible(false);
    this.handGrip = this.add.graphics().setVisible(false);
    const tag = (color: string, size: string, alpha: number) =>
      this.add
        .text(0, 0, '', { fontFamily: TEXT_FONT, fontSize: size, fontStyle: 'bold', color, stroke: '#071726', strokeThickness: 1.5, resolution: 4 })
        .setOrigin(0.5, 1)
        .setAlpha(alpha)
        .setDepth(99500);
    this.nameTag = tag('#ffffff', '4.4px', 0.88);
    this.titleTag = tag('#ffd23a', '4.1px', 0.84);
    this.wingsImg = this.add.image(0, 0, 'wings_angel').setVisible(false);
    this.pet = this.add.sprite(this.player.x - 12, this.player.y + 4, 'pet_cat', '0').setVisible(false);
    this.petShadow = this.add.image(0, 0, 'shadow').setScale(0.7).setVisible(false);
    const haloTex = this.textures.exists(PHASE8_FX_KEYS.petHalo5) ? PHASE8_FX_KEYS.petHalo5 : 'light';
    this.petHalo = this.add
      .image(this.player.x - 12, this.player.y + 8, haloTex)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setVisible(false);
  }

  private syncWorld() {
    if (!this.sceneAlive || !this.player?.active) return;
    const g = game();
    this.stats = playerStats(g);
    for (const n of this.npcMarkers) {
      const st = npcQuestState(g, n.id);
      n.marker.setVisible(st === 'offer' || st === 'done').setText(st === 'done' ? '❓' : '❗');
    }
    const prevLookKey = this.lookKey;
    const prevTagKey = this.tagKey;
    const prevCosKey = this.cosKey;
    const prevRodId = this.lastRodId;
    const prevBoatId = this.currentBoatId;

    this.syncCosmetics();
    this.syncTags();
    this.syncCrabBuoys();

    const equippedBoat = getEquippedBoat(g);
    if (equippedBoat.id !== this.currentBoatId) {
      this.currentBoatId = equippedBoat.id;
      if (this.inBoat) this.refreshLocalBoatSprite(true);
    }

    const rodId = this.getEquippedRodId(g);
    if (this.lastRodId && rodId !== this.lastRodId) {
      this.lastRodId = rodId;
      this.triggerDressUpFeedback();
    } else if (!this.lastRodId) {
      this.lastRodId = rodId;
    }

    const look = heroLook(g);
    const lk = JSON.stringify(look);
    if (lk !== this.lookKey) {
      this.lookKey = lk;
      if (this.player.texture.key === 'hero') {
        renderHero(this, look);
      }
    }

    const nextId = this.resolveLocalChibiId(look, g);
    const nextSig = paperDollSignature(nextId, look);
    const needsDollRebuild =
      nextSig !== this.heroDollSig ||
      !this.heroDollTexKey ||
      !this.textures.exists(this.heroDollTexKey) ||
      this.player.texture.key !== this.heroDollTexKey;
    if (needsDollRebuild) {
      const hadPrevDoll = this.heroDollSig !== '';
      this.rebuildHeroPaperDollSheet(nextId, look, hadPrevDoll);
    }

    // Nếu ngoại hình / cần câu / danh hiệu / cánh-pet / thuyền vừa thay đổi, đồng bộ ngay cho người chơi khác trong phòng
    if (
      prevLookKey !== '' &&
      (this.lookKey !== prevLookKey ||
        this.tagKey !== prevTagKey ||
        this.cosKey !== prevCosKey ||
        this.lastRodId !== prevRodId ||
        this.currentBoatId !== prevBoatId)
    ) {
      this.pushRealtimeStateNow(true, true);
    }
  }

  private computeTitleTagTint(styleId: TitleStyleId | null, time: number): number {
    if (!styleId || styleId === 'prism_mutation') {
      const hue = ((time / 2400) % 1 + 1) % 1;
      return (Phaser.Display.Color.HSVToRGB(hue, 0.55, 1) as Phaser.Types.Display.ColorObject).color;
    }
    const st = TITLE_STYLES[styleId];
    const c1 = Phaser.Display.Color.HexStringToColor(st.textColor);
    const c2 = Phaser.Display.Color.HexStringToColor(st.accent);
    const step = Math.round((Math.sin(time / 540) * 0.5 + 0.5) * 100);
    const mix = Phaser.Display.Color.Interpolate.ColorWithColor(c1, c2, 100, step);
    return Phaser.Display.Color.GetColor(mix.r, mix.g, mix.b);
  }

  private syncTags() {
    const g = game();
    const t = g.titles.active ? TITLE_BY_ID[g.titles.active] : null;
    const key = `${g.profile.name}|${t?.id}`;
    if (key === this.tagKey) return;
    this.tagKey = key;
    this.nameTag.setText(g.profile.name);
    if (!t) {
      this.tagMythic = false;
      this.tagStyle = null;
      this.titleTag.setText('').clearTint();
      return;
    }
    const st = getTitleStyle(t);
    this.tagStyle = st.id;
    this.tagMythic = Boolean(st.animatedTint);
    const blur = t.tier === 'mythic' ? 5 : t.tier === 'legend' ? 4 : 2;
    this.titleTag
      .setText(`${st.prefix}${t.name}${st.suffix}`)
      .setColor(this.tagMythic ? '#ffffff' : st.textColor)
      .setStroke(st.worldStroke, 1.8)
      .setShadow(0, 0, st.worldShadow, blur, false, true);
    if (!this.tagMythic) this.titleTag.clearTint();
  }

  private syncCosmetics() {
    const g = game();
    const c = g.cosmetics;
    const petBonus = getActivePetFishingBonuses(g);
    const evoLv = petBonus.evoLv;
    const key = `${c.wings ?? ''}|${c.pet ?? ''}|${evoLv}`;
    if (key === this.cosKey) return;
    const hadPrevCos = this.cosKey !== '';
    this.cosKey = key;
    const hasWings = !!c.wings && this.textures.exists(c.wings);
    this.wingsImg.setVisible(hasWings);
    if (hasWings && c.wings) this.wingsImg.setTexture(c.wings);
    const hasPet = !!c.pet && this.textures.exists(c.pet);
    this.pet.setVisible(hasPet);
    this.petShadow.setVisible(hasPet);
    this.localPetEvoLv = hasPet ? evoLv : 0;
    if (hasPet && c.pet) {
      const animKey = `${c.pet}_move`;
      if (this.anims.exists(animKey)) this.pet.play(animKey);
      else this.pet.setTexture(c.pet, '0');
    }
    if (this.petHalo) {
      if (hasPet && this.localPetEvoLv >= 10) {
        const k10 = this.textures.exists(PHASE8_FX_KEYS.petHalo10) ? PHASE8_FX_KEYS.petHalo10 : 'light';
        this.petHalo.setTexture(k10).setScale(0.76).setAlpha(0.88).setVisible(true);
      } else if (hasPet && this.localPetEvoLv >= 5) {
        const k5 = this.textures.exists(PHASE8_FX_KEYS.petHalo5) ? PHASE8_FX_KEYS.petHalo5 : 'light';
        this.petHalo.setTexture(k5).setScale(0.68).setAlpha(0.78).setVisible(true);
      } else {
        this.petHalo.setVisible(false);
      }
    }
    if (hadPrevCos) {
      this.triggerDressUpFeedback();
    }
  }

  private updateCosmetics(time: number, delta: number) {
    const p = this.player;
    const d = p.depth;
    const isChibi = this.isChibiPlayer();
    if (this.wingsImg.visible) {
      const boatBob = this.inBoat ? Math.sin(time / 230) * 1.25 : 0;
      const boatOffY = this.inBoat ? 4.2 + boatBob : 0;
      const facingBack = this.facing === 'up' || this.moveDir === 'up';
      this.wingsImg
        .setPosition(p.x, isChibi ? p.y - 13.5 + boatOffY : p.y - 4)
        .setDepth(facingBack ? d + 0.5 : d - 0.5)
        .setScale(0.78 + 0.18 * Math.abs(Math.sin(time / 110)), 0.95)
        .setAlpha(p.alpha);
    }
    if (this.pet.visible) {
      const [fx, fy] = DIR_VEC[this.facing];
      const tx = p.x - fx * 14 - (fy !== 0 ? 10 : 0);
      const ty = (isChibi ? p.y - 2 : p.y + 4) - fy * 10;
      const k = Math.min(1, delta * 0.006);
      const dx = tx - this.pet.x;
      if (Math.abs(dx) > 30 * T) this.pet.setPosition(tx, ty);
      this.pet.x += dx * k;
      this.pet.y += (ty - this.pet.y) * k;
      if (Math.abs(dx) > 1) this.pet.setFlipX(dx < 0);
      this.pet.setDepth(this.pet.y + 6);
      this.petShadow.setPosition(this.pet.x, this.pet.y + 6).setDepth(this.pet.y + 5);
      if (this.petHalo?.visible) {
        const isMythicHalo = this.localPetEvoLv >= 10;
        const pulse = 1 + Math.sin(time * (isMythicHalo ? 0.0055 : 0.0038)) * 0.07;
        const baseSc = isMythicHalo ? 0.76 : 0.68;
        this.petHalo
          .setPosition(this.pet.x, this.pet.y + 4)
          .setDepth(this.pet.y + 5.3)
          .setScale(baseSc * pulse, baseSc * 0.62 * pulse);
        this.petHalo.rotation += delta * (isMythicHalo ? 0.0018 : 0.0011);
        if (isMythicHalo && !this.paused && time > this.lastLocalPetSparkAt + 420) {
          this.lastLocalPetSparkAt = time;
          const spTex = this.textures.exists(PHASE8_FX_KEYS.wakeSpark) ? PHASE8_FX_KEYS.wakeSpark : 'spark';
          const sp = this.add
            .image(this.pet.x + Phaser.Math.Between(-5, 5), this.pet.y + Phaser.Math.Between(-2, 4), spTex)
            .setBlendMode(Phaser.BlendModes.ADD)
            .setTint(Math.random() < 0.5 ? 0xfde047 : 0xc084fc)
            .setScale(0.42)
            .setAlpha(0.9)
            .setDepth(this.pet.y + 7);
          this.tweens.add({
            targets: sp,
            y: sp.y - 9,
            scale: 0.08,
            alpha: 0,
            duration: 540,
            ease: 'Sine.easeOut',
            onComplete: () => sp.destroy(),
          });
        }
      }
    } else if (this.petHalo?.visible) {
      this.petHalo.setVisible(false);
    }
  }

  // ---------------- Đồng bộ & dựng người chơi trực tuyến (Online / Remote Presence Paper-Doll)

  private lookFromOnlineAppearance(app?: Partial<OnlinePlayerAppearance> | null): AvatarLook {
    const cos = app?.cosmetics;
    return lookOf({
      chibiId: app?.chibiId,
      gender: app?.gender === 'f' ? 'f' : 'm',
      skin: app?.skin ?? 1,
      hair: app?.hair ?? 0,
      hairStyle: (app?.hairStyle || 'short') as HairStyle,
      eyes: app?.eyes ?? 0,
      eyeStyle: app?.eyeStyle || 'sparkle',
      cloth: app?.cloth ?? 0,
      armor: null,
      cosmetics: {
        hat: cos?.hat ?? null,
        top: cos?.top ?? null,
        bottom: cos?.bottom ?? null,
        shoes: cos?.shoes ?? null,
        neck: cos?.neck ?? null,
        ear: cos?.ear ?? null,
        face: cos?.face ?? null,
        back: cos?.back ?? null,
        wings: cos?.wings ?? null,
        pet: cos?.pet ?? null,
      },
    });
  }

  private playRemoteAnim(actor: RemotePlayerActor, suffix: ChibiAnimSuffix) {
    const key = `${actor.animPrefix}_${suffix}`;
    if (this.anims.exists(key)) {
      actor.sprite.anims.play(key, true);
      return;
    }
    if (suffix === 'boat' || suffix === 'boat_up') {
      const fallback = `${actor.animPrefix}_${suffix === 'boat_up' ? 'idle_up' : 'idle'}`;
      if (this.anims.exists(fallback)) actor.sprite.anims.play(fallback, true);
      return;
    }
    if (suffix === 'walk_side' || suffix === 'walk_up' || suffix === 'idle_up') {
      const fallback = `${actor.animPrefix}_${suffix === 'idle_up' ? 'idle' : 'walk'}`;
      if (this.anims.exists(fallback)) actor.sprite.anims.play(fallback, true);
    }
  }

  private rebuildRemotePaperDoll(actor: RemotePlayerActor, chibiId: PlayableChibiId, look: AvatarLook) {
    if (!this.sceneAlive || !actor.sprite.active) return;
    const sig = paperDollSignature(chibiId, look);
    if (actor.hasDynamicSheet && actor.dollSig === sig && this.textures.exists(actor.texKey)) return;

    const handle = this.createDynamicPaperDollSheet('remote', chibiId, look, () => {
      if (!this.sceneAlive) return;
      const live = this.remotePlayers.get(actor.userId);
      if (live) {
        this.rebuildRemotePaperDoll(live, live.chibiId, this.lookFromOnlineAppearance(live.lastAppearance));
      }
    });
    if (!handle) return;

    const prevTex = actor.hasDynamicSheet ? actor.texKey : '';
    const prevAnims = actor.hasDynamicSheet ? actor.animKeys : [];
    const safeFrame = actor.facing === 'up' ? 'idle_up_0' : 'idle_0';

    actor.chibiId = chibiId;
    actor.dollSig = handle.sig;
    actor.texKey = handle.texKey;
    actor.animPrefix = handle.animPrefix;
    actor.animKeys = handle.animKeys;
    actor.hasDynamicSheet = true;

    actor.sprite.anims.stop();
    actor.sprite
      .setTexture(handle.texKey, safeFrame)
      .setOrigin(0.5, actor.inBoat ? this.BOAT_HERO_ORIGIN_Y : 0.945)
      .setScale(actor.inBoat ? this.CHIBI_SCALE * this.BOAT_HERO_SCALE_MULT : this.CHIBI_SCALE);
    this.playRemoteAnim(
      actor,
      actor.inBoat
        ? actor.facing === 'up'
          ? 'boat_up'
          : 'boat'
        : actor.moving
          ? this.walkAnimForDir(actor.facing)
          : actor.facing === 'up'
            ? 'idle_up'
            : 'idle',
    );

    if (prevTex && prevTex !== handle.texKey) {
      this.disposeDynamicSheet(prevTex, prevAnims);
    }
  }

  private destroyRemotePlayer(actor: RemotePlayerActor) {
    actor.sprite.anims?.stop();
    actor.sprite.destroy();
    actor.shadow.destroy();
    actor.nameTag.destroy();
    actor.titleTag.destroy();
    actor.wingsImg.destroy();
    actor.heldImg.destroy();
    actor.pet.destroy();
    actor.petShadow.destroy();
    actor.petHalo.destroy();
    actor.boatSprite?.destroy();
    actor.boatFrontSprite?.destroy();
    actor.boatOarSprite?.destroy();
    actor.boatShadow?.destroy();
    this.tweens.killTweensOf([actor.bobber, actor.bobberRipple]);
    actor.fishLine.destroy();
    actor.bobber.destroy();
    actor.bobberRipple.destroy();
    actor.emoteBubble?.destroy();
    if (actor.hasDynamicSheet && actor.texKey) {
      this.disposeDynamicSheet(actor.texKey, actor.animKeys);
    }
  }

  private clearAllRemotePlayers() {
    for (const actor of this.remotePlayers.values()) {
      this.destroyRemotePlayer(actor);
    }
    this.remotePlayers.clear();
    worldInfo.nearbyPeers = 0;
  }

  private applyRemoteTitleTag(actor: RemotePlayerActor, titleId: string | null) {
    if (titleId === actor.titleId) return;
    actor.titleId = titleId;
    const t = titleId ? TITLE_BY_ID[titleId] : null;
    if (!t) {
      actor.tagMythic = false;
      actor.tagStyle = null;
      actor.titleTag.setText('').clearTint();
      return;
    }
    const st = getTitleStyle(t);
    actor.tagStyle = st.id;
    actor.tagMythic = Boolean(st.animatedTint);
    const blur = t.tier === 'mythic' ? 5 : t.tier === 'legend' ? 4 : 2;
    actor.titleTag
      .setText(`${st.prefix}${t.name}${st.suffix}`)
      .setColor(actor.tagMythic ? '#ffffff' : st.textColor)
      .setStroke(st.worldStroke, 1.8)
      .setShadow(0, 0, st.worldShadow, blur, false, true);
    if (!actor.tagMythic) actor.titleTag.clearTint();
  }

  private resolveBoatLayerKeys(boatId: CustomBoatId): { backKey: string; frontKey: string | null; oarKey: string | null } {
    const backKey = BOAT_BACK_TEXTURE_KEYS[boatId];
    const frontKey = BOAT_FRONT_TEXTURE_KEYS[boatId];
    const oarKey = BOAT_OAR_TEXTURE_KEYS[boatId];
    if (backKey && frontKey && this.textures.exists(backKey) && this.textures.exists(frontKey)) {
      return {
        backKey,
        frontKey,
        oarKey: oarKey && this.textures.exists(oarKey) ? oarKey : null,
      };
    }
    const customKey = BOAT_TEXTURE_KEYS[boatId];
    if (customKey && this.textures.exists(customKey)) return { backKey: customKey, frontKey: null, oarKey: null };
    if (this.textures.exists('w_boat')) return { backKey: 'w_boat', frontKey: null, oarKey: null };
    return { backKey: 'boat_player', frontKey: null, oarKey: null };
  }

  /** Đồng bộ 2 lớp thuyền Back + Front + mái chèo động + bóng nước theo 1 trục xoay/nhún duy nhất */
  private syncBoatAssembly(
    x: number,
    y: number,
    baseDepth: number,
    flipX: boolean,
    bob: number,
    rock: number,
    rowPhase: number,
    isMoving: boolean,
    isChibi: boolean,
    backSprite?: Phaser.GameObjects.Image | null,
    frontSprite?: Phaser.GameObjects.Image | null,
    oarSprite?: Phaser.GameObjects.Image | null,
    shadowSprite?: Phaser.GameObjects.Image | null,
  ) {
    const boatY = y + (isChibi ? 1.5 : 4) + bob;
    backSprite?.setPosition(x, boatY).setFlipX(flipX).setAngle(rock).setDepth(baseDepth - 1);
    frontSprite?.setPosition(x, boatY).setFlipX(flipX).setAngle(rock).setDepth(baseDepth + 0.22);
    shadowSprite?.setPosition(x, y + (isChibi ? 5.2 : 6.5) + bob * 0.5).setDepth(baseDepth - 2);

    if (oarSprite) {
      const localX = flipX ? 5.6 : -5.6;
      const localY = -1.3;
      const rad = (rock * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const stroke = isMoving ? Math.sin(rowPhase) : 0;
      const liftY = isMoving ? Math.cos(rowPhase) * 1.1 : 0;
      const oarX = x + localX * cos - localY * sin;
      const oarY = boatY + localX * sin + localY * cos + liftY;
      const baseAngle = isMoving ? 15 + stroke * 23 : 11;
      const finalAngle = (flipX ? -baseAngle : baseAngle) + rock;
      oarSprite
        .setOrigin(flipX ? 0.28 : 0.72, 0.5)
        .setFlipX(flipX)
        .setPosition(oarX, oarY)
        .setAngle(finalAngle)
        .setDepth(baseDepth + 0.28);
    }
  }

  private refreshLocalBoatSprite(withFx = false) {
    if (!this.inBoat || !this.player?.active) return;
    const equippedBoat = getEquippedBoat(game());
    this.currentBoatId = equippedBoat.id;
    const { backKey, frontKey, oarKey } = this.resolveBoatLayerKeys(equippedBoat.id);
    const isRichBoat = backKey !== 'boat_player';
    const x = this.player.x;
    const y = this.player.y;
    const isChibi = this.isChibiPlayer();
    const prevFlip = this.boatSprite?.flipX ?? this.boatFlipX;

    this.boatSprite?.destroy();
    this.boatFrontSprite?.destroy();
    this.boatOarSprite?.destroy();
    this.boatShadow?.destroy();
    this.boatFrontSprite = null;
    this.boatOarSprite = null;

    this.boatShadow = this.addContactShadow(
      x,
      y + 5.2,
      isRichBoat ? 52 : 28,
      isRichBoat ? 13 : 8,
      this.player.depth - 2,
      0.42,
    );

    if (isRichBoat) {
      const backBoat = this.scaleToWidth(this.add.image(x, y + 1.5, backKey), this.BOAT_DISPLAY_W)
        .setOrigin(0.5, this.BOAT_ORIGIN_Y)
        .setFlipX(prevFlip)
        .setDepth(this.player.depth - 1);
      const targetScale = backBoat.scaleX;
      this.boatSprite = backBoat;

      const popTargets: Phaser.GameObjects.Image[] = [backBoat];
      if (frontKey) {
        const frontBoat = this.scaleToWidth(this.add.image(x, y + 1.5, frontKey), this.BOAT_DISPLAY_W)
          .setOrigin(0.5, this.BOAT_ORIGIN_Y)
          .setFlipX(prevFlip)
          .setDepth(this.player.depth + 0.22);
        this.boatFrontSprite = frontBoat;
        popTargets.push(frontBoat);
      }

      if (oarKey) {
        const oar = this.scaleToWidth(this.add.image(x, y, oarKey), 24)
          .setOrigin(prevFlip ? 0.28 : 0.72, 0.5)
          .setFlipX(prevFlip)
          .setDepth(this.player.depth + 0.28);
        this.boatOarSprite = oar;
      }

      this.tweens.add({
        targets: popTargets,
        scaleX: { from: targetScale * 0.86, to: targetScale },
        scaleY: { from: targetScale * 0.86, to: targetScale },
        duration: 240,
        ease: 'Back.easeOut',
      });
    } else {
      this.boatSprite = this.add
        .image(x, y + (isChibi ? 0 : 4), 'boat_player')
        .setFlipX(prevFlip)
        .setDepth(this.player.depth - 1)
        .setOrigin(0.5, 0.6);
      this.tweens.add({
        targets: this.boatSprite,
        scaleX: { from: 0.85, to: 1 },
        scaleY: { from: 0.85, to: 1 },
        duration: 240,
        ease: 'Back.easeOut',
      });
    }

    this.syncBoatAssembly(
      x,
      y,
      this.player.depth,
      prevFlip,
      0,
      0,
      this.boatRowPhase,
      false,
      isChibi,
      this.boatSprite,
      this.boatFrontSprite,
      this.boatOarSprite,
      this.boatShadow,
    );

    if (withFx) {
      const col = hexToInt(equippedBoat.wakeColor, 0x38bdf8);
      this.waterBurstRings(x, y + 4, 2);
      this.sparkles(x, y - 6, 10, col);
      this.floatText(x, y - 34, `${equippedBoat.emoji} ${equippedBoat.shortName}!`, equippedBoat.wakeColor, 8.5);
      sfx.levelUp();
    }
  }

  private applyRemoteBoatVisual(actor: RemotePlayerActor, inBoat: boolean, boatId: CustomBoatId = 'boat_bamboo') {
    const safeBoatId: CustomBoatId = CUSTOM_BOAT_BY_ID[boatId] ? boatId : 'boat_bamboo';
    if (inBoat === actor.inBoat && (!inBoat || safeBoatId === actor.boatId)) return;
    actor.inBoat = inBoat;
    actor.boatId = safeBoatId;
    if (inBoat) {
      actor.shadow.setVisible(false);
      const useSheetScale = actor.hasDynamicSheet || actor.texKey.startsWith('chibi_sheet_');
      actor.sprite
        .setOrigin(0.5, this.BOAT_HERO_ORIGIN_Y)
        .setScale(useSheetScale ? this.CHIBI_SCALE * this.BOAT_HERO_SCALE_MULT : this.STATIC_CHIBI_SCALE * this.BOAT_HERO_SCALE_MULT);
      const { backKey, frontKey, oarKey } = this.resolveBoatLayerKeys(safeBoatId);
      const isRichBoat = backKey !== 'boat_player';
      actor.boatShadow?.destroy();
      actor.boatSprite?.destroy();
      actor.boatFrontSprite?.destroy();
      actor.boatOarSprite?.destroy();
      actor.boatFrontSprite = undefined;
      actor.boatOarSprite = undefined;
      actor.boatShadow = this.addContactShadow(
        actor.sprite.x,
        actor.sprite.y + 5.2,
        isRichBoat ? 52 : 28,
        isRichBoat ? 13 : 8,
        actor.sprite.depth - 2,
        0.42,
      );
      if (isRichBoat) {
        actor.boatSprite = this.scaleToWidth(this.add.image(actor.sprite.x, actor.sprite.y + 1.5, backKey), this.BOAT_DISPLAY_W)
          .setOrigin(0.5, this.BOAT_ORIGIN_Y)
          .setDepth(actor.sprite.depth - 1);
        if (frontKey) {
          actor.boatFrontSprite = this.scaleToWidth(this.add.image(actor.sprite.x, actor.sprite.y + 1.5, frontKey), this.BOAT_DISPLAY_W)
            .setOrigin(0.5, this.BOAT_ORIGIN_Y)
            .setDepth(actor.sprite.depth + 0.22);
        }
        if (oarKey) {
          actor.boatOarSprite = this.scaleToWidth(this.add.image(actor.sprite.x, actor.sprite.y, oarKey), 24)
            .setOrigin(0.72, 0.5)
            .setDepth(actor.sprite.depth + 0.28);
        }
      } else {
        actor.boatSprite = this.add
          .image(actor.sprite.x, actor.sprite.y, 'boat_player')
          .setOrigin(0.5, 0.6)
          .setDepth(actor.sprite.depth - 1);
      }
    } else {
      actor.boatSprite?.destroy();
      actor.boatSprite = undefined;
      actor.boatFrontSprite?.destroy();
      actor.boatFrontSprite = undefined;
      actor.boatOarSprite?.destroy();
      actor.boatOarSprite = undefined;
      actor.boatShadow?.destroy();
      actor.boatShadow = undefined;
      actor.shadow.setVisible(true);
      const useSheetScale = actor.hasDynamicSheet || actor.texKey.startsWith('chibi_sheet_');
      actor.sprite.setOrigin(0.5, 0.945).setAngle(0).setScale(useSheetScale ? this.CHIBI_SCALE : this.STATIC_CHIBI_SCALE);
    }
  }

  private buildCurrentRemoteFishingState(): RemoteFishingState | null {
    const fg = this.fishGear;
    if (!fg) return null;
    const phase: RemoteFishingState['phase'] =
      fg.phase === 'windup' || fg.phase === 'whip' ? 'cast' : fg.phase;
    return {
      phase,
      bx: Math.round(fg.bobber.x),
      by: Math.round(fg.bobber.y),
      bobberId: game().fishingGear?.bobber ?? 'bobber_classic',
      tension: Math.round(fg.tension * 100) / 100,
    };
  }

  private pushRealtimeStateNow(force = false, trackPresence = false) {
    if (!this.sceneAlive || !this.player?.active) return;
    const gNow = game();
    if (!gNow.profile.created) return;
    const fishing = this.buildCurrentRemoteFishingState();
    this.lastRealtimeBroadcastAt = this.time.now;
    this.lastBroadcastPos = { x: this.player.x, y: this.player.y, dir: this.facing };
    broadcastPlayerState(
      {
        ...buildOnlinePlayerBroadcast(gNow, this.facing, { inBoat: this.inBoat, fishing }),
        map: this.currentMapId,
        x: Math.round(this.player.x),
        y: Math.round(this.player.y),
      },
      { force, trackPresence },
    );
    if (trackPresence) {
      updateWorldLobbyPresence(this.currentMapId, { inBoat: this.inBoat, isFishing: Boolean(fishing) }, true);
    }
  }

  private playSocialFxOnPlayer(targetUserId: string, kind: 'wave' | 'heart' | 'cheer') {
    const myUid = getActiveUser()?.id ?? 'local';
    const isMe = targetUserId === myUid || targetUserId === 'local';
    const targetSprite = isMe ? this.player : this.remotePlayers.get(targetUserId)?.sprite;
    if (!targetSprite?.active) return;

    const sx = targetSprite.x;
    const sy = targetSprite.y - 26;
    const icons = kind === 'heart' ? ['❤️', '💖', '✨'] : kind === 'cheer' ? ['🎉', '⭐', '👏'] : ['👋', '✨', '😊'];
    const tint = kind === 'heart' ? 0xfb7185 : kind === 'cheer' ? 0xfacc15 : 0x38bdf8;
    this.sparkles(sx, sy, 8, tint);
    sfx.open();

    icons.forEach((ico, idx) => {
      const ox = (idx - 1) * 9 + Phaser.Math.Between(-3, 3);
      const t = this.add
        .text(sx + ox, sy - idx * 3, ico, { fontSize: idx === 0 ? '11px' : '9px', resolution: 4 })
        .setOrigin(0.5)
        .setScale(0.3)
        .setDepth(99840);
      this.tweens.add({
        targets: t,
        y: sy - 24 - idx * 5,
        x: sx + ox * 1.45,
        scale: 1.05,
        alpha: { from: 1, to: 0 },
        delay: idx * 90,
        duration: 1150,
        ease: 'Cubic.easeOut',
        onComplete: () => t.destroy(),
      });
    });
  }

  /**
   * Đồng bộ danh sách người chơi trực tuyến trên cùng bản đồ (mỗi người mang đúng `chibiId` cố định + trọn bộ trang phục Paper-Doll + danh hiệu + thuyền + câu cá).
   * Tự động nướng nóng khi trang phục đổi và hủy sạch texture GPU khi người chơi rời phòng.
   */
  public syncRemotePlayers(peers: readonly OnlinePlayerBroadcast[]) {
    if (!this.sceneAlive) return;
    const seen = new Set<string>();
    for (const peer of peers) {
      if (!peer || !peer.userId || peer.map !== this.currentMapId) continue;
      seen.add(peer.userId);
      const app = peer.appearance;
      const chibiId: PlayableChibiId = isPlayableChibiId(app?.chibiId) ? app.chibiId : 'm_angler';
      const look = this.lookFromOnlineAppearance({ ...app, chibiId });
      const dir: Dir =
        peer.dir === 'up' || peer.dir === 'down' || peer.dir === 'left' || peer.dir === 'right'
          ? peer.dir
          : 'down';

      let actor = this.remotePlayers.get(peer.userId);
      if (!actor) {
        let dynCount = 0;
        for (const existing of this.remotePlayers.values()) {
          if (existing.hasDynamicSheet) dynCount++;
        }
        const allowDynamic = dynCount < this.MAX_REMOTE_DYNAMIC_SHEETS;
        const handle = allowDynamic
          ? this.createDynamicPaperDollSheet('remote', chibiId, look, () => {
              if (!this.sceneAlive) return;
              const live = this.remotePlayers.get(peer.userId);
              if (live) {
                this.rebuildRemotePaperDoll(live, live.chibiId, this.lookFromOnlineAppearance(live.lastAppearance));
              }
            })
          : null;
        const fallbackKey = this.textures.exists(`chibi_sheet_${chibiId}`)
          ? `chibi_sheet_${chibiId}`
          : this.textures.exists(`chibi_${chibiId}`)
            ? `chibi_${chibiId}`
            : 'hero';
        const useTex = handle ? handle.texKey : fallbackKey;
        const isSheet = Boolean(handle) || fallbackKey.startsWith('chibi_sheet_');
        const sprite = this.add
          .sprite(peer.x, peer.y, useTex, isSheet ? (dir === 'up' ? 'idle_up_0' : 'idle_0') : undefined)
          .setOrigin(0.5, 0.945)
          .setScale(isSheet ? this.CHIBI_SCALE : this.STATIC_CHIBI_SCALE)
          .setDepth(peer.y);
        const shadow = this.textures.exists('soft_shadow')
          ? this.add.image(peer.x, peer.y + 1, 'soft_shadow').setDisplaySize(23.5, 7.6).setAlpha(0.72).setDepth(peer.y - 1)
          : this.add.image(peer.x, peer.y + 1, 'shadow').setScale(1.18).setDepth(peer.y - 1);
        const displayName = peer.name || 'Cần Thủ';
        const nameTag = this.add
          .text(peer.x, peer.y - 36, displayName, {
            fontFamily: TEXT_FONT,
            fontSize: '4.6px',
            fontStyle: 'bold',
            color: '#a5f3fc',
            stroke: '#071726',
            strokeThickness: 1.5,
            resolution: 4,
          })
          .setOrigin(0.5, 1)
          .setDepth(99510);
        const titleTag = this.add
          .text(peer.x, peer.y - 43, '', {
            fontFamily: TEXT_FONT,
            fontSize: '4.0px',
            fontStyle: 'bold',
            color: '#ffd23a',
            stroke: '#071726',
            strokeThickness: 1.5,
            resolution: 4,
          })
          .setOrigin(0.5, 1)
          .setAlpha(0.88)
          .setDepth(99511);
        const wingsImg = this.add.image(peer.x, peer.y - 13.5, 'wings_angel').setVisible(false);
        const heldImg = this.add.image(peer.x, peer.y - 9, 'rodtex_rod_bamboo').setOrigin(0.15, 0.85).setScale(0.84).setVisible(false);
        const pet = this.add.sprite(peer.x - 12, peer.y + 4, 'pet_cat', '0').setVisible(false);
        const petShadow = this.add.image(peer.x - 12, peer.y + 10, 'shadow').setScale(0.7).setVisible(false);
        const petHaloTex = this.textures.exists(PHASE8_FX_KEYS.petHalo5) ? PHASE8_FX_KEYS.petHalo5 : 'light';
        const petHalo = this.add
          .image(peer.x - 12, peer.y + 8, petHaloTex)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setVisible(false);
        const fishLine = this.add.graphics().setDepth(98940);
        const bobber = this.add.image(peer.x, peer.y, 'bobber').setScale(0.82).setDepth(98942).setVisible(false);
        const bobberRipple = this.add.image(peer.x, peer.y, 'ripple').setAlpha(0.75).setDepth(peer.y - 2).setVisible(false);
        this.tweens.add({
          targets: bobberRipple,
          scale: { from: 0.45, to: 1.45 },
          alpha: { from: 0.78, to: 0 },
          duration: 1350,
          repeat: -1,
        });

        actor = {
          userId: peer.userId,
          name: displayName,
          chibiId,
          dollSig: handle ? handle.sig : '',
          texKey: useTex,
          animPrefix: handle ? handle.animPrefix : `chibi_anim_${chibiId}`,
          animKeys: handle ? handle.animKeys : [],
          hasDynamicSheet: Boolean(handle),
          sprite,
          shadow,
          nameTag,
          titleTag,
          titleId: null,
          tagMythic: false,
          tagStyle: null,
          wingsImg,
          heldImg,
          pet,
          petShadow,
          petHalo,
          petEvoLv: 0,
          lastPetSparkAt: 0,
          wingsId: null,
          petId: null,
          rodId: '',
          inBoat: false,
          boatId: 'boat_bamboo',
          boatRowPhase: 0,
          partyId: null,
          fishing: null,
          fishLine,
          bobber,
          bobberRipple,
          bobberTexId: 'bobber',
          lastSplashAt: 0,
          lastWakeAt: 0,
          targetX: peer.x,
          targetY: peer.y,
          facing: dir,
          moving: false,
          lastAppearance: { ...app, chibiId },
          peerData: peer,
          emoteAt: 0,
        };
        this.remotePlayers.set(peer.userId, actor);
        if (isSheet) this.playRemoteAnim(actor, dir === 'up' ? 'idle_up' : 'idle');
        if (this.photoModeHideUi) {
          actor.nameTag.setVisible(false);
          actor.titleTag.setVisible(false);
        }
        // Hiệu ứng xuất hiện nhẹ nhàng khi gặp người chơi mới
        this.sparkles(peer.x, peer.y - 14, 5, 0x7dd3fc);
      } else {
        actor.name = peer.name || 'Cần Thủ';
        actor.targetX = peer.x;
        actor.targetY = peer.y;
        actor.facing = dir;
        actor.lastAppearance = { ...app, chibiId };
        actor.peerData = peer;
        const sig = paperDollSignature(chibiId, look);
        if (actor.hasDynamicSheet && (sig !== actor.dollSig || chibiId !== actor.chibiId)) {
          this.rebuildRemotePaperDoll(actor, chibiId, look);
        }
      }

      // Đồng bộ danh hiệu, tổ đội (`🤝`), thuyền custom & trạng thái câu cá trực tiếp (chỉ redraw khi thực sự đổi!)
      const myParty = useOnline.getState().party;
      const peerPartyId = peer.partyId ?? null;
      const isTeammate = Boolean(
        myParty &&
          ((peerPartyId && peerPartyId === myParty.id) || myParty.members.some((m) => m.userId === peer.userId)),
      );
      actor.partyId = peerPartyId;
      const formattedName = isTeammate ? `🤝 ${actor.name}` : actor.name;
      if (actor.nameTag.text !== formattedName) {
        actor.nameTag.setText(formattedName);
      }
      const wantNameCol = isTeammate ? '#fde68a' : '#a5f3fc';
      if (actor.nameTag.style.color !== wantNameCol) {
        actor.nameTag.setColor(wantNameCol);
      }

      this.applyRemoteTitleTag(actor, peer.titleId ?? null);
      this.applyRemoteBoatVisual(actor, Boolean(peer.inBoat), (peer.boatId as CustomBoatId | undefined) ?? 'boat_bamboo');
      actor.fishing = peer.fishing ?? null;
      if (actor.fishing) {
        const wantTex =
          actor.fishing.bobberId && this.textures.exists(`bobber_${actor.fishing.bobberId}`)
            ? `bobber_${actor.fishing.bobberId}`
            : 'bobber';
        if (wantTex !== actor.bobberTexId && this.textures.exists(wantTex)) {
          actor.bobberTexId = wantTex;
          actor.bobber.setTexture(wantTex);
        }
      }

      // Đồng bộ cánh, thú cưng & cần câu của người chơi trực tuyến (guard optional chaining an toàn)
      const nextWings = app?.cosmetics?.wings ?? null;
      if (nextWings !== actor.wingsId) {
        actor.wingsId = nextWings;
        const ok = Boolean(nextWings && this.textures.exists(nextWings));
        actor.wingsImg.setVisible(ok);
        if (ok && nextWings) actor.wingsImg.setTexture(nextWings);
      }
      const nextPet = app?.cosmetics?.pet ?? null;
      const nextPetEvoLv = peer.petEvoLv ?? 0;
      if (nextPet !== actor.petId || nextPetEvoLv !== actor.petEvoLv) {
        actor.petId = nextPet;
        actor.petEvoLv = nextPetEvoLv;
        const ok = Boolean(nextPet && this.textures.exists(nextPet));
        actor.pet.setVisible(ok);
        actor.petShadow.setVisible(ok);
        if (ok && nextPet) {
          const animKey = `${nextPet}_move`;
          if (this.anims.exists(animKey)) actor.pet.play(animKey);
          else actor.pet.setTexture(nextPet, '0');
        }
        if (ok && nextPetEvoLv >= 10) {
          const k10 = this.textures.exists(PHASE8_FX_KEYS.petHalo10) ? PHASE8_FX_KEYS.petHalo10 : 'light';
          actor.petHalo.setTexture(k10).setScale(0.76).setAlpha(0.86).setVisible(true);
        } else if (ok && nextPetEvoLv >= 5) {
          const k5 = this.textures.exists(PHASE8_FX_KEYS.petHalo5) ? PHASE8_FX_KEYS.petHalo5 : 'light';
          actor.petHalo.setTexture(k5).setScale(0.68).setAlpha(0.76).setVisible(true);
        } else {
          actor.petHalo.setVisible(false);
        }
      }
      const nextRod = app.rodId || (actor.fishing ? 'rod_bamboo' : '');
      if (nextRod !== actor.rodId) {
        actor.rodId = nextRod;
        if (!nextRod) {
          actor.heldImg.setVisible(false);
        } else {
          const rodTex = this.textures.exists(`rodtex_${nextRod}`) ? `rodtex_${nextRod}` : 'rodtex_rod_bamboo';
          actor.heldImg.setTexture(rodTex).setVisible(this.textures.exists(rodTex));
        }
      }
      // Biểu cảm / bong bóng chat nhanh từ người chơi khác trong phòng Realtime
      if (
        peer.emoteAt &&
        peer.emoteAt !== actor.emoteAt &&
        Date.now() - peer.emoteAt < 6000 &&
        (peer.activeEmote || peer.chatText)
      ) {
        actor.emoteAt = peer.emoteAt;
        actor.emoteBubble?.destroy();
        actor.emoteBubble = this.spawnFloatingEmoteBubble(
          actor.sprite.x,
          actor.sprite.y - 50,
          peer.activeEmote ?? '💬',
          peer.chatText ?? undefined,
          () => {
            if (actor && actor.emoteBubble) actor.emoteBubble = undefined;
          },
        );
      }
    }

    for (const [uid, actor] of this.remotePlayers) {
      if (!seen.has(uid)) {
        this.destroyRemotePlayer(actor);
        this.remotePlayers.delete(uid);
      }
    }
  }

  private updateRemotePlayers(time: number, delta: number) {
    if (this.remotePlayers.size === 0) {
      worldInfo.nearbyPeers = 0;
      return;
    }
    const k = Math.min(1, delta * 0.014);
    const px = this.player?.x ?? 0;
    const py = this.player?.y ?? 0;
    let nearbyCount = 0;

    for (const actor of this.remotePlayers.values()) {
      const s = actor.sprite;
      const dx = actor.targetX - s.x;
      const dy = actor.targetY - s.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 96) {
        s.setPosition(actor.targetX, actor.targetY);
        actor.moving = false;
      } else if (dist > 0.7) {
        s.x += dx * k;
        s.y += dy * k;
        actor.moving = true;
        if (dy < -0.5 && Math.abs(dy) >= Math.abs(dx) * 0.72) actor.facing = 'up';
        else if (dy > 0.5 && Math.abs(dy) >= Math.abs(dx) * 0.72) actor.facing = 'down';
        else if (dx < -0.5) actor.facing = 'left';
        else if (dx > 0.5) actor.facing = 'right';
      } else {
        actor.moving = false;
      }

      if (Math.hypot(s.x - px, s.y - py) <= 8 * T) {
        nearbyCount++;
      }

      const up = actor.facing === 'up';
      if (up || actor.facing === 'down') s.setFlipX(false);
      else if (actor.facing === 'left') s.setFlipX(true);
      else if (actor.facing === 'right') s.setFlipX(false);

      const isReeling = actor.fishing?.phase === 'reel';
      const animSuffix: ChibiAnimSuffix = isReeling
        ? 'reel'
        : actor.inBoat
          ? up
            ? 'boat_up'
            : 'boat'
          : actor.moving
            ? this.walkAnimForDir(actor.facing)
            : up
              ? 'idle_up'
              : 'idle';
      this.playRemoteAnim(actor, animSuffix);

      const boatBob = actor.inBoat ? Math.sin(time / 230 + actor.userId.length) * 1.2 : 0;
      const boatRock = actor.inBoat ? Math.sin(time / 340 + actor.userId.length) * 1.65 : 0;
      s.setDepth(s.y);
      if (actor.inBoat && actor.boatSprite && actor.boatShadow) {
        const boatFlip = actor.facing === 'left' ? true : actor.facing === 'right' ? false : actor.boatSprite.flipX;
        if (actor.moving) actor.boatRowPhase += (delta / 1000) * 6.5;
        s.setOrigin(0.5, this.BOAT_HERO_ORIGIN_Y - boatBob / 33).setAngle(boatRock * 0.85);
        this.syncBoatAssembly(
          s.x,
          s.y,
          s.depth,
          boatFlip,
          boatBob,
          boatRock,
          actor.boatRowPhase,
          actor.moving,
          true,
          actor.boatSprite,
          actor.boatFrontSprite,
          actor.boatOarSprite,
          actor.boatShadow,
        );
        if (actor.moving && time - actor.lastWakeAt > 170) {
          actor.lastWakeAt = time;
          const peerBoat = CUSTOM_BOAT_BY_ID[actor.boatId] ?? CUSTOM_BOAT_BY_ID.boat_bamboo;
          const wakeCol = hexToInt(peerBoat.wakeColor, 0xbae6fd);
          const wake = this.add.image(s.x, s.y + 6, 'ripple').setTint(wakeCol).setAlpha(0.55).setScale(0.35).setDepth(s.depth - 3);
          this.tweens.add({
            targets: wake,
            scale: 1.25,
            alpha: 0,
            duration: 580,
            onComplete: () => wake.destroy(),
          });
          if (actor.boatId !== 'boat_bamboo') {
            const spTex = this.textures.exists(PHASE8_FX_KEYS.wakeSpark) ? PHASE8_FX_KEYS.wakeSpark : 'spark';
            const sp = this.add
              .image(s.x + Phaser.Math.Between(-5, 5), s.y + 4, spTex)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setTint(wakeCol)
              .setScale(actor.boatId === 'boat_phoenix' || actor.boatId === 'boat_aurora' ? 0.58 : 0.44)
              .setAlpha(0.85)
              .setDepth(s.depth - 2.5);
            this.tweens.add({ targets: sp, y: sp.y - 5, scale: 0.08, alpha: 0, duration: 480, onComplete: () => sp.destroy() });
          }
        }
      } else {
        actor.shadow.setPosition(s.x, s.y + 1).setDepth(s.y - 1);
      }

      const headY = (actor.inBoat ? s.y - 30.5 : s.y - 36) + boatBob;
      actor.nameTag.setPosition(s.x, headY);
      actor.titleTag.setPosition(s.x, headY - 7);
      if (actor.tagMythic && actor.titleTag.visible) {
        // Dùng GPU setTint theo đúng bảng màu từng trường phái (0 lần vẽ lại Canvas2D & 0 upload texture!)
        actor.titleTag.setTint(this.computeTitleTagTint(actor.tagStyle, time));
      }
      if (actor.emoteBubble?.active) {
        actor.emoteBubble.setPosition(s.x, headY - (actor.titleId ? 15 : 10));
      }

      if (actor.wingsImg.visible) {
        actor.wingsImg
          .setPosition(s.x, s.y - 13.5 + boatBob + (actor.inBoat ? 4.2 : 0))
          .setDepth(up ? s.depth + 0.5 : s.depth - 0.5)
          .setScale(0.78 + 0.18 * Math.abs(Math.sin(time / 110)), 0.95);
      }

      let rodTipX = s.x + (!up && s.flipX ? -18 : 18);
      let rodTipY = s.y - (actor.inBoat ? 18 : 23) + boatBob;
      if (actor.heldImg.visible) {
        const left = !up && s.flipX;
        const bobY = actor.moving ? Math.sin(time / 85) * 0.7 : Math.sin(time / 420) * 0.28;
        const a = BASE_DOLL_ANCHORS[actor.chibiId];
        const sc = actor.inBoat ? this.CHIBI_SCALE * this.BOAT_HERO_SCALE_MULT : this.CHIBI_SCALE;
        const oy = actor.inBoat ? this.BOAT_HERO_ORIGIN_Y : 0.945;
        const drawW = SHEET_FRAME_W * 0.86;
        const drawH = drawW * (480 / 384);
        const groundY = SHEET_FRAME_H * 0.945;
        const handFrameY = groundY - drawH * (0.955 - (a?.handY ?? 0.665));
        const dxPx = ((a?.handX ?? 0.7) - 0.5) * drawW * sc + 1.1;
        const dyPx = (handFrameY - SHEET_FRAME_H * oy) * sc;
        const tug = isReeling ? Math.sin(time / 70) * 0.24 : 0;
        const hx = s.x + (up ? dxPx * 0.72 : left ? -dxPx : dxPx);
        const hy = s.y + dyPx + (actor.inBoat ? boatBob : bobY);
        const rot =
          (actor.inBoat ? (up ? -0.22 : left ? -0.14 : 0.14) : up ? -0.18 : left ? -0.06 : 0.06) +
          (actor.fishing ? (left ? -0.12 - tug : 0.12 + tug) : 0);
        actor.heldImg
          .setOrigin(left ? 0.85 : 0.15, 0.85)
          .setFlipX(left)
          .setScale(actor.inBoat ? 0.78 : 0.84)
          .setPosition(hx, hy)
          .setRotation(rot)
          .setDepth(up ? s.depth - 0.5 : s.depth + 0.45);
        rodTipX = hx + (left ? -13 : 13);
        rodTipY = hy - 13 + (isReeling ? Math.sin(time / 70) * 2.5 : 0);
      }

      // Vẽ dây câu + phao nổi + sóng nước trực tiếp khi người chơi khác đang câu cá!
      const rf = actor.fishing;
      actor.fishLine.clear();
      if (rf && rf.phase !== 'catch') {
        const bobOsc = isReeling ? Math.sin(time / 55) * 2.2 : Math.sin(time / 340) * 1.1;
        const bx = rf.bx + (isReeling ? Math.cos(time / 65) * 1.6 : 0);
        const by = rf.by + bobOsc;
        actor.bobber.setVisible(true).setPosition(bx, by).setDepth(by + 3);
        actor.bobberRipple.setVisible(true).setPosition(bx, rf.by + 3).setDepth(rf.by - 1);

        const tension = rf.tension ?? (isReeling ? 0.65 : 0.08);
        const lineCol = tension > 0.72 ? 0xf87171 : tension > 0.38 ? 0xfde047 : 0xe0f2fe;
        const sag = Math.max(2, (1 - tension) * 10);
        const midX = (rodTipX + bx) * 0.5;
        const midY = (rodTipY + by) * 0.5 + sag;
        actor.fishLine.lineStyle(0.95, lineCol, 0.86);
        actor.fishLine.beginPath();
        actor.fishLine.moveTo(rodTipX, rodTipY);
        const steps = 8;
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const inv = 1 - t;
          const lx = inv * inv * rodTipX + 2 * inv * t * midX + t * t * bx;
          const ly = inv * inv * rodTipY + 2 * inv * t * midY + t * t * by;
          actor.fishLine.lineTo(lx, ly);
        }
        actor.fishLine.strokePath();

        if (isReeling && time - actor.lastSplashAt > 360) {
          actor.lastSplashAt = time;
          this.splash(bx, by, 3);
        }
      } else {
        actor.bobber.setVisible(false);
        actor.bobberRipple.setVisible(false);
      }

      if (actor.pet.visible) {
        const [fx, fy] = DIR_VEC[actor.facing];
        const tx = s.x - fx * 14 - (fy !== 0 ? 10 : 0);
        const ty = s.y - 2 - fy * 10;
        const pk = Math.min(1, delta * 0.006);
        const pdx = tx - actor.pet.x;
        if (Math.abs(pdx) > 30 * T) actor.pet.setPosition(tx, ty);
        actor.pet.x += pdx * pk;
        actor.pet.y += (ty - actor.pet.y) * pk;
        if (Math.abs(pdx) > 1) actor.pet.setFlipX(pdx < 0);
        actor.pet.setDepth(actor.pet.y + 6);
        actor.petShadow.setPosition(actor.pet.x, actor.pet.y + 6).setDepth(actor.pet.y + 5);
        if (actor.petHalo.visible) {
          const isMythicHalo = actor.petEvoLv >= 10;
          const pulse = 1 + Math.sin(time * (isMythicHalo ? 0.0055 : 0.0038)) * 0.07;
          const baseSc = isMythicHalo ? 0.76 : 0.68;
          actor.petHalo
            .setPosition(actor.pet.x, actor.pet.y + 4)
            .setDepth(actor.pet.y + 5.3)
            .setScale(baseSc * pulse, baseSc * 0.62 * pulse);
          actor.petHalo.rotation += delta * (isMythicHalo ? 0.0018 : 0.0011);
          if (isMythicHalo && time > actor.lastPetSparkAt + 520) {
            actor.lastPetSparkAt = time;
            const spTex = this.textures.exists(PHASE8_FX_KEYS.wakeSpark) ? PHASE8_FX_KEYS.wakeSpark : 'spark';
            const sp = this.add
              .image(actor.pet.x + Phaser.Math.Between(-4, 4), actor.pet.y + 1, spTex)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setTint(0xfde047)
              .setScale(0.38)
              .setAlpha(0.82)
              .setDepth(actor.pet.y + 7);
            this.tweens.add({ targets: sp, y: sp.y - 8, scale: 0.08, alpha: 0, duration: 500, onComplete: () => sp.destroy() });
          }
        }
      } else if (actor.petHalo.visible) {
        actor.petHalo.setVisible(false);
      }
    }

    worldInfo.nearbyPeers = nearbyCount;
  }

  // ---------------- Phase 4: Biểu cảm/Chat nổi, Lửa Trại, Phao Lồng Cua, Radar Thuyền & Chế Độ Chụp Ảnh Live

  private spawnFloatingEmoteBubble(
    x: number,
    y: number,
    emoji: string,
    text?: string,
    onDone?: () => void,
  ): Phaser.GameObjects.Text {
    const cleanText = text?.trim() ? `${emoji} ${text.trim()}` : emoji;
    const isEmojiOnly = !text?.trim();
    const b = this.add
      .text(x, y, cleanText, {
        fontFamily: TEXT_FONT,
        fontSize: isEmojiOnly ? '9px' : '4.8px',
        fontStyle: 'bold',
        color: '#fef9c3',
        backgroundColor: '#071a2ce6',
        padding: isEmojiOnly ? { x: 4, y: 2 } : { x: 4.5, y: 2.2 },
        wordWrap: { width: 96, useAdvancedWrap: true },
        align: 'center',
        resolution: 4,
      })
      .setOrigin(0.5, 1)
      .setScale(0.25)
      .setDepth(99750);

    this.tweens.add({
      targets: b,
      scale: 1,
      duration: 220,
      ease: 'Back.easeOut',
    });
    this.tweens.add({
      targets: b,
      alpha: { from: 0.98, to: 0 },
      delay: 3150,
      duration: 650,
      ease: 'Sine.easeIn',
      onComplete: () => {
        b.destroy();
        onDone?.();
      },
    });
    return b;
  }

  private showHeroEmote(emoji: string, text?: string) {
    if (!this.sceneAlive || !this.player?.active) return;
    if (this.heroEmoteBubble) {
      this.tweens.killTweensOf(this.heroEmoteBubble);
      this.heroEmoteBubble.destroy();
      this.heroEmoteBubble = null;
    }
    const baseY = this.isChibiPlayer() ? this.player.y - 49 : this.player.y - 30;
    const bubble = this.spawnFloatingEmoteBubble(this.player.x, baseY, emoji, text, () => {
      if (this.heroEmoteBubble === bubble) this.heroEmoteBubble = null;
    });
    this.heroEmoteBubble = bubble;
    this.sparkles(this.player.x, this.player.y - 26, 4, 0xfef08a);
    sfx.open();
  }

  /** Nhóm Lửa Trại ấm cúng ngay cạnh người chơi (+10% hiếm · cắn nhanh trong 3 phút) */
  private deployPlayerCampfire() {
    if (this.inBoat) {
      useGame.getState().toast('🔥 Hãy lên bờ hoặc cầu gỗ để nhóm Lửa Trại ấm cúng nhé!', 'err');
      return;
    }
    const fx = Math.floor(this.player.x / T);
    const fy = Math.floor(this.footY() / T);
    const [dx, dy] = DIR_VEC[this.facing];
    const candidates: [number, number][] = [
      [fx + dx, fy + dy],
      [fx + 1, fy],
      [fx - 1, fy],
      [fx, fy + 1],
      [fx, fy - 1],
      [fx, fy],
    ];
    let spot: [number, number] | null = null;
    for (const [tx, ty] of candidates) {
      if (tx < 1 || ty < 1 || tx >= this.m.info.w - 1 || ty >= this.m.info.h - 1) continue;
      if (
        !this.isWater(tx, ty) &&
        !this.solid[ty]?.[tx] &&
        !this.landObstacleIndex?.intersects(tx * T + 1, ty * T + 1, tx * T + 15, ty * T + 15)
      ) {
        spot = [tx * T + 8, ty * T + 11];
        break;
      }
    }
    if (!spot) {
      useGame.getState().toast('🔥 Không tìm thấy khoảng đất trống gần đây để nhóm Lửa Trại!', 'err');
      return;
    }

    // Thay thế Lửa Trại tự nhóm cũ của bản thân (giữ nguyên lửa trại của bạn bè xung quanh!)
    const [cx, cy] = spot;
    const expiresAt = Date.now() + 180_000;
    this.spawnCampfireActor(cx, cy, expiresAt, 'local');
    broadcastCampfire(cx, cy, expiresAt);
    sfx.levelUp();
    useGame.getState().toast('🔥 Đã nhóm Lửa Trại ấm cúng! (+10% hiếm · cắn nhanh trong 3 phút cho cả nhóm!)');
  }

  private spawnCampfireActor(cx: number, cy: number, expiresAt: number, ownerId: string, ownerName?: string) {
    // Mỗi người chơi tối đa 1 lửa trại đang cháy trên bản đồ
    for (let i = this.playerCampfires.length - 1; i >= 0; i--) {
      const old = this.playerCampfires[i];
      if (old.ownerId === ownerId) {
        old.sprite.destroy();
        old.particles.destroy();
        old.ringGfx.destroy();
        old.label.destroy();
        this.playerCampfires.splice(i, 1);
      }
    }

    const sprite = this.add.sprite(cx, cy, 'campfire', '0').setOrigin(0.5, 1).setDepth(cy).play('campfire_move');
    const particles = this.add
      .particles(cx, cy - 7, 'ember', {
        x: { min: -5, max: 5 },
        y: { min: -2, max: 1 },
        speedY: { min: -18, max: -8 },
        speedX: { min: -4, max: 4 },
        scale: { start: 0.45, end: 0 },
        alpha: { start: 0.9, end: 0 },
        tint: [0xfde047, 0xfb923c, 0xf97316],
        blendMode: 'ADD',
        lifespan: 1400,
        frequency: 220,
      })
      .setDepth(cy + 4);
    const ringGfx = this.add.graphics().setDepth(-515).setBlendMode(Phaser.BlendModes.ADD);
    const labelText = ownerId === 'local' || !ownerName ? '🔥 +10% Hiếm' : `🔥 ${ownerName} · +10%`;
    const label = this.add
      .text(cx, cy - 19, labelText, {
        fontFamily: TEXT_FONT,
        fontSize: '4.0px',
        fontStyle: 'bold',
        color: '#fef08a',
        backgroundColor: '#29150ad4',
        padding: { x: 2.5, y: 1 },
        resolution: 4,
      })
      .setOrigin(0.5, 1)
      .setAlpha(0)
      .setDepth(99100);
    if (this.photoModeHideUi) label.setVisible(false);

    this.playerCampfires.push({
      ownerId,
      ownerName,
      x: cx,
      y: cy - 6,
      expiresAt,
      sprite,
      particles,
      ringGfx,
      label,
    });
    this.sparkles(cx, cy - 8, 8, 0xfdba74);
    if (this.sceneAlive && this.m) {
      this.rebuildLandNavAndColliders(true);
    }
  }

  private clearAllPlayerCampfires() {
    const hadAny = this.playerCampfires.length > 0;
    for (const cf of this.playerCampfires) {
      cf.sprite.destroy();
      cf.particles.destroy();
      cf.ringGfx.destroy();
      cf.label.destroy();
    }
    this.playerCampfires = [];
    if (hadAny && this.sceneAlive && this.m) {
      this.rebuildLandNavAndColliders(false);
    }
  }

  private updateCampfires(time: number) {
    const nowMs = Date.now();
    const tSec = time * 0.001;
    const radius = 3.8 * T;
    let warmed = false;
    let bestUntil = 0;
    let obstaclesChanged = false;
    const px = this.player.x;
    const py = this.footY();

    for (const [cx, cy] of this.campfires) {
      if (Math.hypot(cx - px, cy - py) <= radius) {
        warmed = true;
        break;
      }
    }

    for (let i = this.playerCampfires.length - 1; i >= 0; i--) {
      const cf = this.playerCampfires[i];
      if (nowMs >= cf.expiresAt) {
        this.puffs(cf.x, cf.y, 4);
        cf.sprite.destroy();
        cf.particles.destroy();
        cf.ringGfx.destroy();
        cf.label.destroy();
        this.playerCampfires.splice(i, 1);
        obstaclesChanged = true;
        continue;
      }
      if (cf.colliderDeferred && !this.inBoat && this.player?.body) {
        const b = this.player.body;
        const stillInside = b.right + 1.5 > cf.x - 7 && b.left - 1.5 < cf.x + 7 && b.bottom + 1.5 > cf.y - 5 && b.top - 1.5 < cf.y + 5;
        if (!stillInside) {
          cf.colliderDeferred = false;
          obstaclesChanged = true;
        }
      }
      const near = Math.hypot(cf.x - px, cf.y - py) <= radius;
      if (near) {
        warmed = true;
        bestUntil = Math.max(bestUntil, cf.expiresAt);
      } else if (cf.ownerId === 'local') {
        bestUntil = Math.max(bestUntil, cf.expiresAt);
      }
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 2.6 + i);
      cf.ringGfx.clear();
      cf.ringGfx.fillStyle(0xfb923c, 0.065 + pulse * 0.035);
      cf.ringGfx.fillEllipse(cf.x, cf.y + 4, radius * 1.9, radius * 1.15);
      cf.ringGfx.lineStyle(1.1, 0xfde047, 0.24 + pulse * 0.16);
      cf.ringGfx.strokeEllipse(cf.x, cf.y + 4, radius * 1.9, radius * 1.15);
    }
    if (obstaclesChanged && this.sceneAlive && this.m) {
      this.rebuildLandNavAndColliders(false);
    }
    worldInfo.nearCampfire = warmed;
    worldInfo.campfireUntil = bestUntil > nowMs ? bestUntil : undefined;
  }

  /** Rải Xô Thính Dụ Cá tạo ngay 1 Điểm Sủi Bọt Cá Hiếm ngay trước mặt nước (3 phút)! */
  private deployChumHotspot() {
    const t = this.castTarget;
    const fx = Math.floor(this.player.x / T);
    const fy = Math.floor(this.footY() / T);
    let tx = t ? Math.floor(t.x / T) : fx;
    let ty = t ? Math.floor(t.y / T) : fy;
    if (!this.isWater(tx, ty)) {
      const [dx, dy] = DIR_VEC[this.facing];
      for (let d = 1; d <= 3; d++) {
        if (this.isWater(fx + dx * d, fy + dy * d)) {
          tx = fx + dx * d;
          ty = fy + dy * d;
          break;
        }
      }
    }
    if (!this.isWater(tx, ty)) return;
    const hx = tx * T + 8;
    const hy = ty * T + 8;
    const now = this.time.now;
    const zid = detectFishingZone(this.m.info.id, tx, ty).id;
    const id = ++this.hotspotSeq;
    this.hotspots.push({
      id,
      tx,
      ty,
      x: hx,
      y: hy,
      zoneId: zid,
      kind: 'chum',
      phase: 0,
      born: now,
      expiresAt: now + 180_000,
      lastBubbleAt: now,
      lastJumpAt: now + 1600,
    });
    this.activeCastHotspotId = id;
    worldInfo.hotspot = true;
    this.syncHotspotsToWorldInfo();
    this.waterBurstRings(hx, hy, 4);
    this.sparkles(hx, hy - 4, 14, 0x34d399);
    this.floatText(hx, hy - 14, '🫧 THÍNH THƠM DỤ CÁ! (3p)', '#6ee7b7', 8.5);
    broadcastChumHotspot(tx, ty, zid, Date.now() + 180_000);
  }

  private spawnRemoteChumHotspot(tx: number, ty: number, zoneId: number, expiresAtMs: number, ownerName: string) {
    if (!this.isWater(tx, ty)) return;
    const remain = Math.max(10_000, Math.min(180_000, expiresAtMs - Date.now()));
    const hx = tx * T + 8;
    const hy = ty * T + 8;
    const now = this.time.now;
    this.hotspots.push({
      id: ++this.hotspotSeq,
      tx,
      ty,
      x: hx,
      y: hy,
      zoneId,
      kind: 'chum',
      phase: 0,
      born: now,
      expiresAt: now + remain,
      lastBubbleAt: now,
      lastJumpAt: now + 1600,
    });
    this.syncHotspotsToWorldInfo();
    this.waterBurstRings(hx, hy, 3);
    this.sparkles(hx, hy - 4, 10, 0x34d399);
    this.floatText(hx, hy - 14, `🫧 Thính của ${ownerName}!`, '#6ee7b7', 7.5);
  }

  /** Quy đổi tọa độ lồng cua về ô mặt nước thoáng gần nhất (tránh nổi phao trên cầu gỗ/đất liền) */
  private resolveTrapWaterPos(trap: CrabTrapSlot, usedTiles: Set<string>): [number, number] {
    const { w: MAP_W, h: MAP_H } = this.m.info;
    const isTileCoords = trap.x <= MAP_W + 2 && trap.y <= MAP_H + 2;
    const rawTx = Math.round(isTileCoords ? trap.x : trap.x / T);
    const rawTy = Math.round(isTileCoords ? trap.y : trap.y / T);
    const cx = Phaser.Math.Clamp(rawTx, 2, MAP_W - 3);
    const cy = Phaser.Math.Clamp(rawTy, 2, MAP_H - 3);

    for (let r = 0; r <= 7; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (r > 0 && Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const tx = cx + dx;
          const ty = cy + dy;
          if (tx < 2 || ty < 2 || tx >= MAP_W - 2 || ty >= MAP_H - 2) continue;
          const key = `${tx},${ty}`;
          if (usedTiles.has(key)) continue;
          if (this.isOpenBoatWater(tx, ty)) {
            usedTiles.add(key);
            return [tx * T + 8, ty * T + 8];
          }
        }
      }
    }
    return [cx * T + 8, cy * T + 8];
  }

  private harvestCrabBuoyById(trapId: string) {
    const buoy = this.crabBuoys.get(trapId);
    const res = useGame.getState().apply((draft, now) => harvestCrabTrap(draft, trapId, now));
    if (!res) return;
    if (!res.ok) {
      useGame.getState().toast(res.msg, 'err');
      return;
    }
    useGame.getState().saveNow();
    if (buoy) {
      this.waterBurstRings(buoy.x, buoy.y, 2);
      this.sparkles(buoy.x, buoy.y - 6, 10, 0xfde047);
      const rewardLine = `🦀 +${res.gold}🪙${res.shells > 0 ? ` +${res.shells}🐚` : ''}${res.relics > 0 ? ` +${res.relics}🔮` : ''}`;
      this.floatText(buoy.x, buoy.y - 16, rewardLine, '#fde047', 8.5);
    }
    sfx.levelUp();
    useGame.getState().toast(res.msg);
    this.syncCrabBuoys();
  }

  private syncCrabBuoys() {
    if (!this.sceneAlive) return;
    const traps = (game().crabTraps ?? []).filter((t) => t.mapId === this.currentMapId);
    const seen = new Set<string>();
    const usedTiles = new Set<string>();
    for (const actor of this.crabBuoys.values()) {
      usedTiles.add(`${Math.floor(actor.x / T)},${Math.floor(actor.y / T)}`);
    }

    const nowMs = Date.now();
    for (const trap of traps) {
      seen.add(trap.id);
      const ready = nowMs >= trap.readyAt;
      let actor = this.crabBuoys.get(trap.id);
      if (!actor) {
        const [bx, by] = this.resolveTrapWaterPos(trap, usedTiles);
        const tex = ready && this.textures.exists('crab_buoy_ready') ? 'crab_buoy_ready' : 'crab_buoy';
        const ripple = this.add.image(bx, by + 3, 'ripple').setTint(ready ? 0xfde047 : 0x67e8f9).setScale(0.42).setAlpha(0.55).setDepth(by - 4);
        const sprite = this.add
          .image(bx, by, this.textures.exists(tex) ? tex : 'bobber')
          .setOrigin(0.5, 0.78)
          .setDepth(by)
          .setInteractive({ useHandCursor: true });
        const badge = this.add
          .text(bx, by - 14, '🦀 ✨', {
            fontFamily: TEXT_FONT,
            fontSize: '5.5px',
            fontStyle: 'bold',
            color: '#fef08a',
            stroke: '#1a1208',
            strokeThickness: 1.6,
            resolution: 4,
          })
          .setOrigin(0.5, 1)
          .setDepth(99050)
          .setVisible(ready);

        sprite.on('pointerdown', (_ptr: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
          ev.stopPropagation();
          if (this.paused || this.fishGear || this.photoModeActive) return;
          const live = this.crabBuoys.get(trap.id);
          if (!live) return;
          if (Date.now() >= live.readyAt) {
            this.harvestCrabBuoyById(trap.id);
          } else {
            const leftSec = Math.max(1, Math.ceil((live.readyAt - Date.now()) / 1000));
            const mm = String(Math.floor(leftSec / 60)).padStart(2, '0');
            const ss = String(leftSec % 60).padStart(2, '0');
            this.floatText(live.x, live.y - 14, `🦀 Còn ${mm}:${ss}`, '#bae6fd', 7.5);
          }
        });

        actor = {
          id: trap.id,
          x: bx,
          y: by,
          readyAt: trap.readyAt,
          ready,
          sprite,
          ripple,
          badge,
          phase: Math.random() * Math.PI * 2,
        };
        this.crabBuoys.set(trap.id, actor);
      } else {
        actor.readyAt = trap.readyAt;
      }
    }

    for (const [id, actor] of this.crabBuoys) {
      if (!seen.has(id)) {
        actor.sprite.destroy();
        actor.ripple.destroy();
        actor.badge.destroy();
        this.crabBuoys.delete(id);
      }
    }
  }

  private updateCrabBuoys(time: number) {
    if (this.crabBuoys.size === 0) return;
    const nowMs = Date.now();
    const tSec = time * 0.001;
    for (const actor of this.crabBuoys.values()) {
      const isReady = nowMs >= actor.readyAt;
      if (isReady !== actor.ready) {
        actor.ready = isReady;
        const nextTex = isReady ? 'crab_buoy_ready' : 'crab_buoy';
        if (this.textures.exists(nextTex)) actor.sprite.setTexture(nextTex);
        actor.ripple.setTint(isReady ? 0xfde047 : 0x67e8f9);
        actor.badge.setVisible(isReady && !this.photoModeHideUi);
      }
      const bob = Math.sin(tSec * 2.8 + actor.phase) * 1.4;
      const sway = Math.sin(tSec * 1.9 + actor.phase) * 4.5;
      actor.sprite.setPosition(actor.x, actor.y + bob).setAngle(sway);
      const ripK = (tSec * 0.65 + actor.phase) % 1;
      actor.ripple.setScale(0.32 + ripK * 0.85).setAlpha((1 - ripK) * (isReady ? 0.72 : 0.45));
      if (actor.badge.visible) {
        actor.badge.setPosition(actor.x, actor.y - 14 + Math.sin(tSec * 4.2 + actor.phase) * 2);
      }
    }
  }

  private clearAllCrabBuoys() {
    for (const actor of this.crabBuoys.values()) {
      actor.sprite.destroy();
      actor.ripple.destroy();
      actor.badge.destroy();
    }
    this.crabBuoys.clear();
  }

  /** Điều khiển Chế Độ Chụp Ảnh Tự Do trực tiếp trong Phaser (zoom mượt, pose nhân vật, ẩn nhãn tên) */
  private setWorldNameplatesVisible(visible: boolean) {
    this.nameTag?.setVisible(visible);
    this.titleTag?.setVisible(visible);
    for (const a of this.storyNpcs) {
      a.nameLabel?.setVisible(visible);
      if (!visible) a.marker?.setVisible(false);
    }
    for (const f of this.folks) {
      f.nameTag?.setVisible(visible);
    }
    for (const r of this.remotePlayers.values()) {
      r.nameTag?.setVisible(visible);
      r.titleTag?.setVisible(visible);
    }
    for (const cf of this.playerCampfires) {
      cf.label?.setVisible(visible);
    }
    for (const b of this.crabBuoys.values()) {
      b.badge?.setVisible(visible && b.ready);
    }
    for (const wb of this.waystoneBadges) {
      wb.text?.setVisible(visible);
    }
    if (this.ferryBadge) {
      this.ferryBadge.text.setVisible(visible);
    }
    if (this.frenzyBadge) {
      this.frenzyBadge.setVisible(visible && this.frenzyZoneId > 0);
    }
    if (this.seaBossBadge) {
      this.seaBossBadge.setVisible(visible);
    }
    if (this.seaBossHpGfx) {
      this.seaBossHpGfx.setVisible(visible);
    }
    if (this.goldenSpotBadge) {
      this.goldenSpotBadge.setVisible(visible && this.goldenSpotPos !== null);
    }
    for (const node of this.driftingSalvageNodes) {
      node.label.setVisible(visible);
    }
    if (!visible && this.activeNpcBubble) {
      this.tweens.killTweensOf(this.activeNpcBubble);
      if (this.activeNpcBubble.active) this.activeNpcBubble.destroy();
      this.activeNpcBubble = null;
    }
    if (visible) this.syncWorld();
  }

  private applyPhotoMode(ev: PhotoModeEvent) {
    const cam = this.cameras.main;
    if (ev.active) {
      if (!this.photoModeActive) {
        this.savedPrePhotoZoom = this.baseZoom;
        this.clearWalkTarget();
        this.curVx = 0;
        this.curVy = 0;
        this.doubleTapSprinting = false;
        this.player.setVelocity(0, 0);
      }
      this.photoModeActive = true;
      if (typeof ev.zoom === 'number' && Number.isFinite(ev.zoom)) {
        this.photoModeZoom = Phaser.Math.Clamp(ev.zoom, 0.85, 2.2);
      }
      if (typeof ev.pose === 'string') {
        this.photoModePose = ev.pose;
      }
      if (typeof ev.hideUi === 'boolean') {
        this.photoModeHideUi = ev.hideUi;
      }
      this.setWorldNameplatesVisible(!this.photoModeHideUi);
      const targetZoom = Phaser.Math.Clamp(this.baseZoom * this.photoModeZoom, this.MIN_ZOOM, this.MAX_ZOOM * 1.45);
      this.tweens.killTweensOf(cam);
      this.tweens.add({ targets: cam, zoom: targetZoom, duration: 220, ease: 'Sine.easeOut' });
      cam.setFollowOffset(0, -4);
      this.updatePhotoModePose(this.time.now);
    } else {
      this.photoModeActive = false;
      this.photoModeHideUi = false;
      this.photoModePose = 'idle';
      this.photoModeZoom = 1.0;
      this.setWorldNameplatesVisible(true);
      if (this.isChibiSheetPlayer()) {
        this.player.anims.timeScale = 1;
        this.player
          .setAngle(0)
          .setScale(this.inBoat ? this.CHIBI_SCALE * this.BOAT_HERO_SCALE_MULT : this.CHIBI_SCALE)
          .setOrigin(0.5, this.inBoat ? this.BOAT_HERO_ORIGIN_Y : 0.945);
        this.playHeroChibiAnim(
          this.inBoat
            ? this.moveDir === 'up'
              ? 'boat_up'
              : 'boat'
            : this.moveDir === 'up'
              ? 'idle_up'
              : 'idle',
        );
      }
      const restoreZoom = this.savedPrePhotoZoom ?? this.baseZoom;
      this.savedPrePhotoZoom = null;
      this.tweens.killTweensOf(cam);
      cam.setFollowOffset(0, 0);
      this.tweens.add({ targets: cam, zoom: restoreZoom, duration: 240, ease: 'Sine.easeOut' });
    }
  }

  private updatePhotoModePose(time: number) {
    if (!this.photoModeActive || !this.isChibiSheetPlayer()) return;
    const p = this.player;
    const bob = this.inBoat ? Math.sin(time / 230) * 1.2 : 0;
    const rock = this.inBoat ? Math.sin(time / 340) * 1.65 : 0;
    const baseSc = this.inBoat ? this.CHIBI_SCALE * this.BOAT_HERO_SCALE_MULT : this.CHIBI_SCALE;
    const baseOy = this.inBoat ? this.BOAT_HERO_ORIGIN_Y - bob / 33 : 0.945;
    if (this.photoModePose === 'cast') {
      this.setHeroChibiFrame('cast_fwd');
      p.setScale(baseSc).setAngle((p.flipX ? -3.5 : 3.5) + rock * 0.7).setOrigin(0.5, baseOy);
    } else if (this.photoModePose === 'catch') {
      this.playHeroChibiAnim(this.inBoat ? 'boat' : 'idle');
      p.anims.timeScale = 1;
      const hop = Math.abs(Math.sin(time * 0.009)) * (this.inBoat ? 0.04 : 0.065);
      p.setScale(baseSc).setAngle(Math.sin(time * 0.012) * 3.5 + rock * 0.7).setOrigin(0.5, baseOy + hop);
    } else if (this.photoModePose === 'sprint' && !this.inBoat) {
      this.playHeroChibiAnim(this.walkAnimForDir(this.moveDir));
      p.anims.timeScale = 1.28;
      const sideLean = this.moveDir === 'up' || this.moveDir === 'down' ? 0 : p.flipX ? -2.2 : 2.2;
      p.setScale(baseSc).setAngle(sideLean).setOrigin(0.5, baseOy);
    } else {
      this.playHeroChibiAnim(
        this.inBoat
          ? this.moveDir === 'up'
            ? 'boat_up'
            : 'boat'
          : this.moveDir === 'up'
            ? 'idle_up'
            : 'idle',
      );
      p.anims.timeScale = 1;
      p.setScale(baseSc).setAngle(rock * 0.85).setOrigin(0.5, baseOy);
    }
    if (this.inBoat && this.boatSprite) {
      this.syncBoatAssembly(
        p.x,
        p.y,
        p.depth,
        this.boatFlipX,
        bob,
        rock,
        this.boatRowPhase,
        false,
        true,
        this.boatSprite,
        this.boatFrontSprite,
        this.boatOarSprite,
        this.boatShadow,
      );
    }
  }

  /** Chụp khung hình WebGL/Canvas thật trực tiếp từ Phaser renderer cho PhotoModeOverlay */
  private capturePhotoSnapshot(callback: (dataUrl: string) => void) {
    try {
      this.game.renderer.snapshot(
        (img) => {
          try {
            if (img instanceof HTMLImageElement) {
              if (img.src && img.src.startsWith('data:image/')) {
                callback(img.src);
                return;
              }
              if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                const cv = document.createElement('canvas');
                cv.width = img.naturalWidth;
                cv.height = img.naturalHeight;
                const ctx = cv.getContext('2d');
                ctx?.drawImage(img, 0, 0);
                callback(cv.toDataURL('image/png'));
                return;
              }
            }
            callback(this.game.canvas?.toDataURL('image/png') ?? '');
          } catch {
            callback('');
          }
        },
        'image/png',
        0.92,
      );
    } catch {
      try {
        callback(this.game.canvas?.toDataURL('image/png') ?? '');
      } catch {
        callback('');
      }
    }
  }

  /** Chỉ cầm cần câu lên tay khi người chơi chọn rút cần (`rodDrawn = true`); mặc định đi dạo tay không tự nhiên! */
  private updateHeld(time: number) {
    const p = this.player;
    const img = this.heldImg;
    const g = game();
    if (this.fishGear || !g.fishingGear?.rodDrawn) {
      img.setVisible(false);
      this.handGrip.setVisible(false);
      return;
    }
    const rodId = this.getEquippedRodId(g);
    const tex = this.textures.exists(`rodtex_${rodId}`) ? `rodtex_${rodId}` : 'rodtex_rod_bamboo';
    if (img.texture.key !== tex) img.setTexture(tex);

    const isMoving = Math.abs(p.body.velocity.x) > 5 || Math.abs(p.body.velocity.y) > 5;
    const bobY = isMoving ? Math.sin(time / 85) * 0.8 : Math.sin(time / 420) * 0.3;
    const bobRot = isMoving ? Math.sin(time / 85) * 0.06 : Math.sin(time / 420) * 0.025;

    if (this.isChibiPlayer()) {
      const up = this.facing === 'up' || this.moveDir === 'up';
      const left = !up && p.flipX;
      const hand = this.getHeroHandPos(up, left);
      const boatBob = this.inBoat ? Math.sin(time / 230) * 1.2 : 0;
      const boatRockRad = this.inBoat ? (Math.sin(time / 340) * 1.65 * Math.PI) / 180 : 0;
      const hx = hand.x;
      const hy = hand.y + (this.inBoat ? boatBob : bobY * 0.65);
      const originX = left ? 0.85 : 0.15;
      const baseRot = this.inBoat
        ? up
          ? -0.22 + boatRockRad
          : left
            ? -0.14 + boatRockRad
            : 0.14 + boatRockRad
        : up
          ? -0.18 + bobRot * 0.5
          : left
            ? -0.06 - bobRot
            : 0.06 + bobRot;
      const depth = up ? p.depth - 0.5 : p.depth + 0.45;
      img
        .setVisible(true)
        .setOrigin(originX, 0.85)
        .setFlipX(left)
        .setScale(this.inBoat ? 0.78 : 0.86)
        .setPosition(hx, hy)
        .setRotation(baseRot)
        .setDepth(depth)
        .setAlpha(p.alpha);
      // Bàn tay Chibi nhỏ nắm gọn cán cần để tuyệt đối không có khoảng hở (giấu sau lưng khi quay lên)
      if (up) {
        this.handGrip.setVisible(false);
      } else {
        const skinCol = this.getHeroHandSkin();
        this.handGrip
          .clear()
          .setVisible(true)
          .setDepth(depth + 0.12)
          .fillStyle(skinCol, p.alpha)
          .fillCircle(hx, hy, 1.5)
          .lineStyle(0.55, 0x4a2b20, p.alpha * 0.85)
          .strokeCircle(hx, hy, 1.5);
      }
      return;
    }

    let hx = p.x;
    let hy = p.y - 2 + bobY;
    let flipX = false;
    let originX = 0.15;
    let rot = -0.22 + bobRot;
    let depth = p.depth + 0.3;

    if (this.facing === 'left') {
      hx = p.x - 3.6;
      flipX = true;
      originX = 0.85;
      rot = 0.32 + bobRot;
    } else if (this.facing === 'right') {
      hx = p.x + 3.6;
      flipX = false;
      originX = 0.15;
      rot = -0.32 - bobRot;
    } else if (this.facing === 'down') {
      hx = p.x + 5.4;
      rot = -0.24 + bobRot;
    } else {
      hx = p.x + 5.2;
      hy = p.y - 3 + bobY;
      rot = -0.28 + bobRot;
      depth = p.depth - 0.3;
    }

    img
      .setVisible(true)
      .setOrigin(originX, 0.85)
      .setFlipX(flipX)
      .setScale(0.84)
      .setPosition(hx, hy)
      .setRotation(rot)
      .setDepth(depth)
      .setAlpha(p.alpha);

    if (this.facing === 'up') {
      this.handGrip.setVisible(false);
    } else {
      const skinIdx = g.profile?.skin ?? 1;
      const skinColor = hexToInt(SKIN_TONES[skinIdx], 0xd49b6a);
      this.handGrip
        .clear()
        .setVisible(true)
        .setDepth(depth + 0.1)
        .fillStyle(skinColor, p.alpha)
        .fillRoundedRect(hx - 1.5, hy - 1, 3, 2.5, 0.8);
    }
  }

  // ---------------- Hệ thống thuyền câu cá (cố định mọi lỗi cản vật & lên bờ ngay cả khi cầm cần!)

  private isWater(tx: number, ty: number) {
    return this.waterSet.has(ty * this.m.info.w + tx);
  }

  private isOpenBoatWater(tx: number, ty: number) {
    return this.isWater(tx, ty) && !this.boatSolid[ty]?.[tx];
  }

  private findAdjacentLandTile(): [number, number] | null {
    const curTx = Math.floor(this.player.x / T);
    const curTy = Math.floor(this.footY() / T);
    const [fx, fy] = DIR_VEC[this.facing];
    // Ưu tiên hướng nhân vật đang nhìn trước, quét rộng tới bán kính 2 ô để lên bờ/cầu gỗ mượt mà
    const dirs: [number, number][] = [
      [fx, fy],
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
      [1, -1],
      [-1, -1],
      [1, 1],
      [-1, 1],
      [fx * 2, fy * 2],
      [0, -2],
      [0, 2],
      [-2, 0],
      [2, 0],
    ];
    for (const [dx, dy] of dirs) {
      const nx = curTx + dx;
      const ny = curTy + dy;
      if (nx < 1 || ny < 1 || nx >= this.m.info.w - 1 || ny >= this.m.info.h - 1) continue;
      if (!this.isWater(nx, ny) && !this.isSolidAt(nx * T + 8, ny * T + 8)) return [nx, ny];
    }
    return null;
  }

  /** Tìm ô mặt nước mở gần nhất quanh nhân vật để hạ thủy thuyền từ BẤT KỲ mép nước / cầu gỗ nào */
  private findNearestOpenWaterTile(maxRadius = 3): [number, number] | null {
    const curTx = Math.floor(this.player.x / T);
    const curTy = Math.floor(this.footY() / T);
    const [fx, fy] = DIR_VEC[this.facing];
    let best: [number, number] | null = null;
    let bestScore = Infinity;
    for (let dy = -maxRadius; dy <= maxRadius; dy++) {
      for (let dx = -maxRadius; dx <= maxRadius; dx++) {
        if (dx === 0 && dy === 0) continue;
        const d = Math.hypot(dx, dy);
        if (d > maxRadius + 0.35) continue;
        const nx = curTx + dx;
        const ny = curTy + dy;
        if (!this.isOpenBoatWater(nx, ny)) continue;
        if (this.boatObstacleIndex?.containsPoint(nx * T + 8, ny * T + 8)) continue;
        const score = d - (dx * fx + dy * fy) * 0.45;
        if (score < bestScore) {
          bestScore = score;
          best = [nx, ny];
        }
      }
    }
    return best;
  }

  private toggleBoatQuick() {
    if (this.inBoat) {
      const land = this.findAdjacentLandTile();
      if (land) {
        this.disembarkBoat(land[0] * T + 8, land[1] * T + 8);
      } else {
        useGame.getState().toast('⚓ Hãy chèo thuyền áp sát bờ hoặc cầu gỗ rồi bấm [V] để lên bờ!', 'err');
      }
      return;
    }
    if (this.fishGear) {
      useGame.getState().toast('🎣 Hãy thu cần câu xong rồi hạ thủy thuyền nhé!', 'err');
      return;
    }
    // 1. Ưu tiên thuyền neo gần nhất trong bán kính 52px
    for (const b of this.m.lakeLife.moored) {
      const bx = b.x * T;
      const by = b.y * T;
      if (Math.hypot(this.player.x - bx, this.player.y - by) < 52) {
        this.boardBoat(bx, by);
        return;
      }
    }
    // 2. Hạ thủy trực tiếp chiếc thuyền đang trang bị ngay tại bất kỳ mép nước / cầu gỗ nào!
    const waterTile = this.findNearestOpenWaterTile(3);
    if (waterTile) {
      this.boardBoat(waterTile[0] * T + 8, waterTile[1] * T + 8);
      return;
    }
    useGame
      .getState()
      .toast('⛵ Hãy đi lại sát mép nước hoặc cầu gỗ rồi bấm [V] (hoặc nút ⛵ Hạ Thủy) để chạy thuyền!', 'err');
  }

  private forceLeaveBoatSilent() {
    this.inBoat = false;
    worldInfo.onBoat = false;
    if (this.playerCollider) this.playerCollider.active = true;
    if (this.playerPropCollider) this.playerPropCollider.active = true;
    if (this.boardedMooredIndex >= 0) {
      const vis = this.mooredBoatVisuals[this.boardedMooredIndex];
      if (vis) {
        if (vis.img?.active) vis.img.setVisible(true);
        if (vis.sh?.active) vis.sh.setVisible(true);
      }
      this.boardedMooredIndex = -1;
      if (this.sceneAlive && this.m) {
        this.rebuildBoatNavAndObstacles();
      }
    }
    this.playerShadow.setVisible(true);
    if (this.isChibiPlayer()) {
      const baseSc = this.isChibiSheetPlayer() ? this.CHIBI_SCALE : this.STATIC_CHIBI_SCALE;
      this.player.setOrigin(0.5, 0.945).setScale(baseSc).setAngle(0);
      this.applyChibiHitbox(0.945);
    }
    this.boatSprite?.destroy();
    this.boatSprite = null;
    this.boatFrontSprite?.destroy();
    this.boatFrontSprite = null;
    this.boatOarSprite?.destroy();
    this.boatOarSprite = null;
    this.boatShadow?.destroy();
    this.boatShadow = null;
    this.boatRowPhase = 0;
  }

  boardBoat(x: number, y: number) {
    if (this.inBoat) return;
    this.inBoat = true;
    worldInfo.onBoat = true;
    worldInfo.canBoardBoat = false;
    this.clearWalkTarget();
    this.curVx = 0;
    this.curVy = 0;
    this.boatRowPhase = 0;
    const isChibi = this.isChibiPlayer();
    const equippedBoat = getEquippedBoat(game());
    this.currentBoatId = equippedBoat.id;
    if (this.playerCollider) this.playerCollider.active = false;
    if (this.playerPropCollider) this.playerPropCollider.active = false;

    // Loại trừ đúng chiếc thuyền neo người chơi vừa leo lên khỏi vật cản mặt nước & ẩn bản sao tĩnh khi đang lái
    let matchedIdx = -1;
    let bestD = 36;
    const moored = this.m?.lakeLife?.moored ?? [];
    for (let i = 0; i < moored.length; i++) {
      const d = Math.hypot(moored[i].x * T - x, moored[i].y * T - y);
      if (d < bestD) {
        bestD = d;
        matchedIdx = i;
      }
    }
    this.boardedMooredIndex = matchedIdx;
    if (matchedIdx >= 0) {
      const vis = this.mooredBoatVisuals[matchedIdx];
      if (vis) {
        if (vis.img?.active) vis.img.setVisible(false);
        if (vis.sh?.active) vis.sh.setVisible(false);
      }
    }
    if (this.m) {
      this.rebuildBoatNavAndObstacles();
    }

    this.player.setPosition(x, y).setVelocity(0, 0);
    this.boatFlipX = this.player.flipX;
    if (isChibi) {
      const baseSc = this.isChibiSheetPlayer() ? this.CHIBI_SCALE : this.STATIC_CHIBI_SCALE;
      this.player.setOrigin(0.5, this.BOAT_HERO_ORIGIN_Y).setScale(baseSc * this.BOAT_HERO_SCALE_MULT).setAngle(0);
      this.playHeroChibiAnim(this.moveDir === 'up' ? 'boat_up' : 'boat');
    }
    this.playerShadow.setVisible(false);
    this.refreshLocalBoatSprite(false);
    sfx.waterPlop();
    this.splash(x, y + 6, 8);
    this.floatText(x, y - (isChibi ? 39 : 22), `${equippedBoat.emoji} ${equippedBoat.shortName}!`, equippedBoat.wakeColor, 10);
    const boatStats = getBoatStats(game());
    const totalBoatRarePct = Math.round((equippedBoat.deepRareBonus + boatStats.boatRareUpgradeBonus) * 100);
    useGame.getState().toast(
      `⛵ ${equippedBoat.name} (+${totalBoatRarePct}% Cá Hiếm) · Chèo tới các vùng nước lấp lánh ngoài khơi để săn đàn cá hiếm (+38%)!`,
    );
    this.pushRealtimeStateNow(true, true);
  }

  disembarkBoat(targetX: number, targetY: number) {
    if (!this.inBoat) return;
    const isChibi = this.isChibiPlayer();
    this.clearWalkTarget();
    this.curVx = 0;
    this.curVy = 0;
    this.forceLeaveBoatSilent();
    this.player.setPosition(targetX, targetY).setVelocity(0, 0);
    sfx.click();
    this.puffs(targetX, targetY + 4, 4);
    this.floatText(targetX, targetY - (isChibi ? 39 : 20), '⚓ Đã lên bờ!', '#fef08a', 10);
    this.pushRealtimeStateNow(true, true);
  }

  // ---------------- Câu cá thực tế: quét mặt nước + CẦN CONG BEZIER + MÁY QUAY + DÂY CĂNG + PHAO HD

  private scanWater() {
    const p = this.player;
    const fyPx = this.footY();
    const fx = Math.floor(p.x / T);
    const fy = Math.floor(fyPx / T);
    const [vx, vy] = DIR_VEC[this.facing];

    if (this.inBoat) {
      worldInfo.canBoardBoat = false;
      let targetTx = fx + vx * 3;
      let targetTy = fy + vy * 3;
      for (let dist = 3; dist >= 1; dist--) {
        if (this.isWater(fx + vx * dist, fy + vy * dist)) {
          targetTx = fx + vx * dist;
          targetTy = fy + vy * dist;
          break;
        }
      }
      if (!this.isWater(targetTx, targetTy)) {
        targetTx = fx;
        targetTy = fy;
      }
      this.castTarget = { x: targetTx * T + 8, y: targetTy * T + 8, dx: vx, dy: vy };
      this.castIt.x = p.x;
      this.castIt.y = fyPx;
      if (!this.fishZone) {
        this.fishZone = true;
        bus.emit('fishzone', true);
      }
      return;
    }

    let near = false;
    let bestD = Infinity;
    let bestTx = 0;
    let bestTy = 0;
    let found = false;
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        if (!this.isWater(fx + dx, fy + dy)) continue;
        near = true;
        const d = Math.hypot(dx, dy);
        if (d > 2.1) continue;
        const score = d - (dx * vx + dy * vy) * 0.65;
        if (!found || score < bestD) {
          found = true;
          bestD = score;
          bestTx = fx + dx;
          bestTy = fy + dy;
        }
      }
    }
    if (near !== this.fishZone) {
      this.fishZone = near;
      bus.emit('fishzone', near);
    }
    worldInfo.canBoardBoat = Boolean(near && !this.fishGear && this.findNearestOpenWaterTile(3) !== null);
    if (!found) {
      this.castTarget = null;
      this.castIt.x = this.castIt.y = -999;
      return;
    }

    const dirx = bestTx - fx;
    const diry = bestTy - fy;
    const l = Math.hypot(dirx, diry) || 1;
    let tx = bestTx;
    let ty = bestTy;
    for (let k = 1; k <= 3; k++) {
      const nx = Math.round(bestTx + (dirx / l) * k);
      const ny = Math.round(bestTy + (diry / l) * k);
      if (this.isWater(nx, ny)) {
        tx = nx;
        ty = ny;
      } else {
        break;
      }
    }
    this.castTarget = { x: tx * T + 8, y: ty * T + 8, dx: dirx / l, dy: diry / l };
    this.castIt.x = p.x;
    this.castIt.y = fyPx;
  }

  // ---------------- Điểm Cá Hiếm Ven Bờ & Vùng Nước Cá Hiếm Ngoài Khơi (Live Water Hotspots)

  private initWaterHotspots() {
    this.hotspotCandidates = [];
    this.deepHotspotCandidates = [];
    this.hotspots = [];
    const { w: MAP_W, h: MAP_H } = this.m.info;

    // Quét đồng thời 2 loại điểm cá hiếm:
    // 1) Ven bờ (1.1 – 3.6 ô từ bờ/cầu gỗ) — câu trực tiếp từ bờ được
    // 2) Vùng nước sâu ngoài khơi (> 3.8 ô từ bờ) — hiện rõ đàn cá hiếm lấp lánh trên mặt nước để dùng thuyền ra câu!
    for (let ty = 2; ty < MAP_H - 2; ty++) {
      for (let tx = 2; tx < MAP_W - 2; tx++) {
        if (!this.isOpenBoatWater(tx, ty)) continue;
        if (!this.isWater(tx - 1, ty) && !this.isWater(tx + 1, ty)) continue;
        if (!this.isWater(tx, ty - 1) && !this.isWater(tx, ty + 1)) continue;

        let nearShoreDist = Infinity;
        for (let dy = -4; dy <= 4; dy++) {
          for (let dx = -4; dx <= 4; dx++) {
            const d = Math.hypot(dx, dy);
            if (d < 1.1 || d > 4.2) continue;
            const lx = tx + dx;
            const ly = ty + dy;
            if (lx < 1 || ly < 1 || lx >= MAP_W - 1 || ly >= MAP_H - 1) continue;
            if (!this.isWater(lx, ly) && !this.solid[ly]?.[lx]) {
              if (d < nearShoreDist) nearShoreDist = d;
            }
          }
        }
        const z = detectFishingZone(this.m.info.id, tx, ty).id;
        if (nearShoreDist >= 1.1 && nearShoreDist <= 3.6) {
          this.hotspotCandidates.push({ tx, ty, x: tx * T + 8, y: ty * T + 8, zoneId: z });
        } else if (
          nearShoreDist > 3.8 &&
          this.isOpenBoatWater(tx - 1, ty) &&
          this.isOpenBoatWater(tx + 1, ty) &&
          this.isOpenBoatWater(tx, ty - 1) &&
          this.isOpenBoatWater(tx, ty + 1)
        ) {
          this.deepHotspotCandidates.push({ tx, ty, x: tx * T + 8, y: ty * T + 8, zoneId: z });
        }
      }
    }

    const now = this.time.now;
    for (let i = 0; i < 3; i++) {
      this.spawnSingleHotspot(now, -9999, -9999, 'shore');
    }
    const deepDesired = Math.min(4, Math.max(0, Math.floor(this.deepHotspotCandidates.length / 8)));
    for (let i = 0; i < Math.max(deepDesired, this.deepHotspotCandidates.length > 0 ? 3 : 0); i++) {
      this.spawnSingleHotspot(now, -9999, -9999, 'deep');
    }
  }

  private spawnSingleHotspot(
    now: number,
    avoidX = -9999,
    avoidY = -9999,
    kind: 'shore' | 'deep' = 'shore',
  ) {
    const pool = kind === 'deep' && this.deepHotspotCandidates.length > 0
      ? this.deepHotspotCandidates
      : this.hotspotCandidates;
    if (pool.length === 0) return;
    const minSep = kind === 'deep' ? 11 * T : 9 * T;
    // Ưu tiên trải đều nhiều vùng câu khác nhau trên bản đồ
    const usedZones = new Set(this.hotspots.filter((h) => (h.kind ?? 'shore') === kind).map((h) => h.zoneId));
    let best: { tx: number; ty: number; x: number; y: number; zoneId: number } | null = null;

    for (let attempt = 0; attempt < 56; attempt++) {
      const c = pool[Math.floor(Math.random() * pool.length)];
      if (Math.hypot(c.x - avoidX, c.y - avoidY) < minSep) continue;
      if (this.hotspots.some((h) => Math.hypot(h.x - c.x, h.y - c.y) < minSep)) continue;
      if (!usedZones.has(c.zoneId) || attempt >= 24) {
        best = c;
        break;
      }
    }
    if (!best) {
      best = pool[Math.floor(Math.random() * pool.length)];
    }
    this.hotspots.push({
      id: ++this.hotspotSeq,
      tx: best.tx,
      ty: best.ty,
      x: best.x,
      y: best.y,
      zoneId: best.zoneId,
      kind,
      phase: Math.random() * Math.PI * 2,
      born: now,
      expiresAt: now + Phaser.Math.Between(kind === 'deep' ? 95_000 : 75_000, kind === 'deep' ? 145_000 : 115_000),
      lastBubbleAt: now + Phaser.Math.Between(0, 600),
      lastJumpAt: now + Phaser.Math.Between(1800, 4600),
    });
    this.syncHotspotsToWorldInfo();
  }

  private syncHotspotsToWorldInfo() {
    worldInfo.hotspots = this.hotspots.map((h) => ({
      tx: h.tx,
      ty: h.ty,
      zoneId: h.zoneId,
      deep: h.kind === 'deep',
    }));
  }

  private findHotspotNearCast(t: { x: number; y: number; dx: number; dy: number } | null): WaterHotspot | null {
    if (!t || this.hotspots.length === 0) return null;
    // Kiểm tra điểm rơi cơ bản, điểm rơi sâu +1..2 ô theo hướng quăng cần, và vị trí thuyền nếu đang ngồi trên vùng cá hiếm!
    const probes: [number, number][] = [
      [t.x, t.y],
      [t.x + t.dx * T, t.y + t.dy * T],
      [t.x + t.dx * 1.8 * T, t.y + t.dy * 1.8 * T],
    ];
    if (this.inBoat && this.player) {
      probes.push([this.player.x, this.player.y]);
    }
    let best: WaterHotspot | null = null;
    let bestD = Infinity;
    for (const h of this.hotspots) {
      const limit = h.kind === 'deep' ? 3.1 * T : 2.4 * T;
      for (const [px, py] of probes) {
        const d = Math.hypot(h.x - px, h.y - py);
        if (d <= limit && d < bestD) {
          bestD = d;
          best = h;
        }
      }
    }
    return best;
  }

  private consumeHotspot(id: number) {
    const idx = this.hotspots.findIndex((h) => h.id === id);
    if (idx < 0) return;
    const old = this.hotspots[idx];
    const kind: 'shore' | 'deep' = old.kind === 'deep' ? 'deep' : 'shore';
    this.hotspots.splice(idx, 1);
    if (old.kind !== 'chum') {
      this.spawnSingleHotspot(this.time.now, old.x, old.y, kind);
    } else {
      this.syncHotspotsToWorldInfo();
    }
  }

  private updateHotspots(time: number) {
    const gfx = this.hotspotGfx;
    gfx.clear();
    if (this.hotspots.length === 0) return;

    const wv = this.cameras.main.worldView;
    const tSec = time * 0.001;
    const nowWall = Date.now();

    // 🐋 XOÁY THỦY QUÁI ĐẠI DƯƠNG (15 phút/lần, 4 phút sôi động — tạo vòng xoáy đỏ-vàng rực rỡ!)
    const apexSt = getApexVortexStatus(nowWall);
    if (apexSt.active && this.hotspotCandidates.length > 0) {
      const vc = this.hotspotCandidates[apexSt.cycleKey % this.hotspotCandidates.length];
      if (
        vc &&
        (!worldInfo.apexSpot ||
          worldInfo.apexSpot.map !== this.currentMapId ||
          worldInfo.apexSpot.tx !== vc.tx ||
          worldInfo.apexSpot.ty !== vc.ty)
      ) {
        worldInfo.apexSpot = { map: this.currentMapId, tx: vc.tx, ty: vc.ty, zoneId: vc.zoneId };
      }
      if (vc && vc.x >= wv.x - 56 && vc.x <= wv.right + 56 && vc.y >= wv.y - 56 && vc.y <= wv.bottom + 56) {
        const vp1 = (tSec * 1.15) % 1;
        const vp2 = (vp1 + 0.5) % 1;
        gfx.fillStyle(0xf43f5e, 0.16 + 0.08 * Math.sin(tSec * 5));
        gfx.fillEllipse(vc.x, vc.y, 26, 15);
        gfx.lineStyle(2.2, 0xf43f5e, (1 - vp1) * 0.9);
        gfx.strokeEllipse(vc.x, vc.y, 12 + vp1 * 32, 7 + vp1 * 18);
        gfx.lineStyle(1.6, 0xfde047, (1 - vp2) * 0.92);
        gfx.strokeEllipse(vc.x, vc.y, 10 + vp2 * 28, 6 + vp2 * 16);
        if (Math.random() < 0.08) {
          this.sparkles(vc.x + Phaser.Math.Between(-8, 8), vc.y + Phaser.Math.Between(-4, 4), 1, Math.random() < 0.5 ? 0xf43f5e : 0xfde047);
        }
      }
    } else if (worldInfo.apexSpot !== null) {
      worldInfo.apexSpot = null;
    }

    // ☄️ HIỆU ỨNG TIỂU SỰ KIỆN THIÊN NHIÊN ĐỘNG (Mưa Sao Băng / Thủy Triều Cầu Vồng / Làn Gió Thanh Bình)
    const micro = getActiveMicroEvent(nowWall);
    if (micro.active && Math.random() < 0.055) {
      const fx = Phaser.Math.Between(Math.floor(wv.x + 12), Math.floor(wv.right - 12));
      const fy = Phaser.Math.Between(Math.floor(wv.y + 8), Math.floor(wv.bottom - 18));
      if (micro.event.id === 'meteor_shower') {
        const st = this.add.image(fx, fy, 'spark').setTint(Math.random() < 0.5 ? 0xe879f9 : 0xfef08a).setScale(0.7).setAlpha(0.95).setDepth(99600);
        this.tweens.add({ targets: st, x: fx + 34, y: fy + 26, alpha: 0, scale: 0.12, duration: 520, onComplete: () => st.destroy() });
      } else if (micro.event.id === 'rainbow_tide') {
        const rbCols = [0x38bdf8, 0x34d399, 0xfde047, 0xf472b6, 0xc084fc];
        const rp = this.add.image(fx, fy, 'ripple').setTint(rbCols[Math.floor(Math.random() * rbCols.length)]).setScale(0.35).setAlpha(0.55).setDepth(fy - 2);
        this.tweens.add({ targets: rp, scale: 1.5, alpha: 0, duration: 920, onComplete: () => rp.destroy() });
      } else if (micro.event.id === 'calm_breeze') {
        const lf = this.add.image(fx, fy, 'spark').setTint(0x6ee7b7).setScale(0.45).setAlpha(0.8).setDepth(99500);
        this.tweens.add({ targets: lf, x: fx + 22, y: fy - 12, alpha: 0, duration: 1100, onComplete: () => lf.destroy() });
      }
    }

    for (let i = this.hotspots.length - 1; i >= 0; i--) {
      const h = this.hotspots[i];
      const isDeep = h.kind === 'deep';
      // Tự xoay vòng địa điểm sau 75–145s (không bao giờ biến mất khi người chơi đang câu trúng!)
      if (time > h.expiresAt && this.activeCastHotspotId !== h.id) {
        this.hotspots.splice(i, 1);
        if (h.kind !== 'chum') {
          this.spawnSingleHotspot(time, h.x, h.y, isDeep ? 'deep' : 'shore');
        } else {
          this.syncHotspotsToWorldInfo();
        }
        continue;
      }

      if (h.x < wv.x - 56 || h.x > wv.right + 56 || h.y < wv.y - 56 || h.y > wv.bottom + 56) continue;

      const p1 = (tSec * (isDeep ? 0.68 : 0.78) + h.phase) % 1;
      const p2 = (p1 + 0.5) % 1;
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 3.6 + h.phase);

      if (isDeep) {
        // ✨🐟 VÙNG NƯỚC CÁ HIẾM NGOÀI KHƠI (dành cho thuyền ra câu — rộng, rực rỡ + đàn cá bơi lượn rõ rệt!)
        gfx.fillStyle(0xc084fc, 0.14 + pulse * 0.08);
        gfx.fillEllipse(h.x, h.y, 34 + pulse * 6, 18 + pulse * 3);
        gfx.fillStyle(0xfde047, 0.2 + pulse * 0.12);
        gfx.fillEllipse(h.x, h.y, 22 + pulse * 4, 11.5 + pulse * 2);

        // 2 vòng sóng hào quang vàng kim + tím tinh vân tỏa rộng trên mặt nước sâu
        const rx1 = 10 + p1 * 24;
        const ry1 = rx1 * 0.52;
        gfx.lineStyle(2.4 * (1 - p1 * 0.35), 0xfef08a, (1 - p1) * 0.92);
        gfx.strokeEllipse(h.x, h.y, rx1 * 2, ry1 * 2);

        const rx2 = 8 + p2 * 22;
        const ry2 = rx2 * 0.52;
        gfx.lineStyle(1.9 * (1 - p2 * 0.35), 0xc084fc, (1 - p2) * 0.88);
        gfx.strokeEllipse(h.x, h.y, rx2 * 2, ry2 * 2);

        // 3 bóng cá hiếm ánh vàng/ngọc bơi lượn thành đàn tròn ngay trong vùng nước!
        for (let f = 0; f < 3; f++) {
          const ang = tSec * 1.55 + h.phase + f * ((Math.PI * 2) / 3);
          const orbitRx = 9.5 + (f % 2) * 2.5;
          const orbitRy = orbitRx * 0.52;
          const fx = h.x + Math.cos(ang) * orbitRx;
          const fy = h.y + Math.sin(ang) * orbitRy;
          const txDir = -Math.sin(ang);
          const tyDir = Math.cos(ang) * 0.52;
          const fishCol = f === 0 ? 0xfde047 : f === 1 ? 0x67e8f9 : 0xf472b6;
          gfx.fillStyle(fishCol, 0.86);
          gfx.fillEllipse(fx, fy, 4.6, 2.3);
          gfx.fillStyle(0xffffff, 0.72);
          gfx.fillCircle(fx - txDir * 2.4, fy - tyDir * 2.4, 1.0);
        }

        // Ngôi sao 4 cánh lớn báo hiệu vùng cá hiếm ngoài khơi
        const starY = h.y - 6.5 - pulse * 2.8;
        gfx.fillStyle(0xffffff, 0.94);
        gfx.fillRect(h.x - 3.6, starY - 0.6, 7.2, 1.2);
        gfx.fillRect(h.x - 0.6, starY - 3.6, 1.2, 7.2);
        gfx.fillStyle(0xfde047, 1);
        gfx.fillCircle(h.x, starY, 1.5);
      } else {
        // Lõi nước sáng lấp lánh dưới vòng sủi bọt ven bờ
        gfx.fillStyle(0xfef08a, 0.16 + pulse * 0.1);
        gfx.fillEllipse(h.x, h.y, 18 + pulse * 4, 9.5 + pulse * 2);

        // Vòng sóng 1: viền trắng sắc nét bên ngoài + lõi vàng hoàng kim
        const rx1 = 6 + p1 * 18;
        const ry1 = rx1 * 0.52;
        gfx.lineStyle(2.1 * (1 - p1 * 0.35), 0xffffff, (1 - p1) * 0.76);
        gfx.strokeEllipse(h.x, h.y, rx1 * 2, ry1 * 2);
        gfx.lineStyle(1.25 * (1 - p1 * 0.35), 0xfde047, (1 - p1) * 0.92);
        gfx.strokeEllipse(h.x, h.y, rx1 * 2, ry1 * 2);

        // Vòng sóng 2 lệch pha: viền trắng mảnh + lõi ngọc lam rực rỡ
        const rx2 = 5 + p2 * 16;
        const ry2 = rx2 * 0.52;
        gfx.lineStyle(1.65 * (1 - p2 * 0.35), 0xffffff, (1 - p2) * 0.58);
        gfx.strokeEllipse(h.x, h.y, rx2 * 2, ry2 * 2);
        gfx.lineStyle(1.0 * (1 - p2 * 0.35), 0x38bdf8, (1 - p2) * 0.85);
        gfx.strokeEllipse(h.x, h.y, rx2 * 2, ry2 * 2);

        // Ngôi sao nhỏ xoay nhẹ báo hiệu điểm cá hiếm
        const starY = h.y - 4.5 - pulse * 2.2;
        gfx.fillStyle(0xffffff, 0.85);
        gfx.fillRect(h.x - 2.6, starY - 0.5, 5.2, 1.0);
        gfx.fillRect(h.x - 0.5, starY - 2.6, 1.0, 5.2);
        gfx.fillStyle(0xfde047, 0.95);
        gfx.fillCircle(h.x, starY, 1.15);
      }

      // Hạt bọt khí & tinh tú nổi lên đều đặn trong vùng camera
      if (!this.paused && time > h.lastBubbleAt + (isDeep ? 520 : 680)) {
        h.lastBubbleAt = time + Phaser.Math.Between(-80, 140);
        const bx = h.x + Phaser.Math.Between(isDeep ? -11 : -7, isDeep ? 11 : 7);
        const by = h.y + Phaser.Math.Between(isDeep ? -5 : -3, isDeep ? 5 : 3);
        const isStar = Math.random() < (isDeep ? 0.65 : 0.45) && this.textures.exists('star_mote');
        const pt = this.add
          .image(bx, by, isStar ? 'star_mote' : 'bubble')
          .setTint(isStar ? (isDeep ? (Math.random() < 0.55 ? 0xfde047 : 0xe879f9) : Math.random() < 0.55 ? 0xfef08a : 0x67e8f9) : 0xe0faff)
          .setScale(isStar ? (isDeep ? 0.45 : 0.38) : 0.34)
          .setAlpha(0.9)
          .setDepth(-626);
        if (isStar) pt.setBlendMode(Phaser.BlendModes.ADD);
        this.tweens.add({
          targets: pt,
          y: by - Phaser.Math.Between(8, isDeep ? 16 : 13),
          scale: isStar ? 0.08 : 0.62,
          alpha: 0,
          duration: 760,
          ease: 'Sine.easeOut',
          onComplete: () => pt.destroy(),
        });
      }

      // Thỉnh thoảng một bóng cá vàng bật nhảy vui mắt (vùng ngoài khơi cá nhảy thường xuyên & rực rỡ hơn!)
      if (!this.paused && time > h.lastJumpAt) {
        h.lastJumpAt = time + Phaser.Math.Between(isDeep ? 2600 : 4200, isDeep ? 5000 : 7400);
        const jf = this.add
          .image(h.x + (isDeep ? Phaser.Math.Between(-6, 6) : 0), h.y + 1, 'jumpfish')
          .setTint(isDeep ? (Math.random() < 0.5 ? 0xfde047 : 0xf472b6) : 0xfef08a)
          .setScale(isDeep ? 0.82 : 0.68)
          .setAlpha(0.95)
          .setDepth(h.y + 1);
        const dir = Math.random() < 0.5 ? 1 : -1;
        jf.setFlipX(dir < 0);
        this.tweens.addCounter({
          from: 0,
          to: 1,
          duration: 540,
          onUpdate: (tw) => {
            const k = tw.getValue() ?? 0;
            jf.setPosition(h.x + dir * k * (isDeep ? 11 : 9), h.y + 1 - Math.sin(k * Math.PI) * (isDeep ? 14 : 11)).setAngle(dir * (k * 100 - 50));
          },
          onComplete: () => jf.destroy(),
        });
      }
    }
  }

  // ---------------- Phase 7: Vòng Xoáy & Bóng Thủy Quái, Rương/Chai Thư Trôi Dạt, Điểm Câu Hoàng Kim & Dịch Chuyển 1 Chạm

  private pickWaterSpotForZone(
    zoneId: number,
    seedStr: string,
    preferNearTeleport = true,
  ): { x: number; y: number; tx: number; ty: number; zoneId: number } | null {
    const tp = EVENT_ZONE_TELEPORT(zoneId);
    const tpX = tp.x * T + 8;
    const tpY = tp.y * T + 8;
    const zoneCands = this.hotspotCandidates.filter((c) => c.zoneId === zoneId);
    if (zoneCands.length > 0) {
      if (preferNearTeleport) {
        const sorted = [...zoneCands].sort(
          (a, b) => Math.hypot(a.x - tpX, a.y - tpY) - Math.hypot(b.x - tpX, b.y - tpY),
        );
        const pickIdx = hashStr(seedStr) % Math.min(3, sorted.length);
        return sorted[pickIdx];
      }
      return zoneCands[hashStr(seedStr) % zoneCands.length];
    }

    // Dự phòng: quét trực tiếp các ô nước mở thuộc đúng vùng `zoneId` gần bờ dịch chuyển nhất
    let best: { x: number; y: number; tx: number; ty: number; zoneId: number } | null = null;
    let bestDist = Infinity;
    for (let i = 0; i < this.waterTiles.length; i += 2) {
      const wt = this.waterTiles[i];
      if (!this.isOpenBoatWater(wt.x, wt.y)) continue;
      if (detectFishingZone(this.m.info.id, wt.x, wt.y).id !== zoneId) continue;
      const wx = wt.x * T + 8;
      const wy = wt.y * T + 8;
      const d = Math.hypot(wx - tpX, wy - tpY);
      if (d < bestDist) {
        bestDist = d;
        best = { x: wx, y: wy, tx: wt.x, ty: wt.y, zoneId };
      }
    }
    return best;
  }

  private clearSeaBossVisuals() {
    this.seaBossSilhouette?.destroy();
    this.seaBossSilhouette = null;
    this.seaBossBadge?.destroy();
    this.seaBossBadge = null;
    this.seaBossHpGfx?.destroy();
    this.seaBossHpGfx = null;
    this.seaBossCycleId = '';
    this.seaBossSpot = null;
    this.seaBossLastHpKey = '';
  }

  private clearDriftingSalvageVisuals() {
    for (const node of this.driftingSalvageNodes) {
      node.sprite.destroy();
      node.ripple.destroy();
      node.halo.destroy();
      node.label.destroy();
    }
    this.driftingSalvageNodes = [];
    worldInfo.driftingSalvageCount = 0;
  }

  private clearGoldenSpotVisuals() {
    this.goldenSpotBadge?.destroy();
    this.goldenSpotBadge = null;
    this.goldenSpotZoneId = -1;
    this.goldenSpotPos = null;
  }

  private clearPhase7WorldEntities() {
    this.clearSeaBossVisuals();
    this.clearDriftingSalvageVisuals();
    this.clearGoldenSpotVisuals();
    this.salvageWaveId = '';
  }

  private syncPhase7WorldEntities(nowWall: number) {
    // 1. Đồng bộ Vòng Xoáy & Bóng Thủy Quái Đại Dương xoay vòng mỗi 15 phút
    const sched = getActiveSeaBossSchedule(nowWall);
    if (sched.mapId === this.currentMapId) {
      if (this.seaBossCycleId !== sched.cycleId || !this.seaBossSpot) {
        this.clearSeaBossVisuals();
        this.seaBossCycleId = sched.cycleId;
        const spot = this.pickWaterSpotForZone(sched.zoneId, sched.cycleId, true);
        if (spot) {
          this.seaBossSpot = spot;
          const bossColInt = hexToInt(sched.boss.color, 0x38bdf8);
          this.seaBossSilhouette = this.add
            .image(spot.x, spot.y, this.textures.exists('sea_boss_shadow') ? 'sea_boss_shadow' : 'jumpfish')
            .setOrigin(0.5)
            .setTint(bossColInt)
            .setScale(0.95)
            .setAlpha(0.82)
            .setDepth(-623);
          this.seaBossBadge = this.add
            .text(spot.x, spot.y - 22, `${sched.boss.emoji} ${sched.boss.name}`, {
              fontFamily: TEXT_FONT,
              fontSize: '4.4px',
              fontStyle: 'bold',
              color: '#f8fafc',
              backgroundColor: '#071426dc',
              stroke: '#040914',
              strokeThickness: 1.4,
              padding: { x: 3.4, y: 1.4 },
              resolution: 4,
            })
            .setOrigin(0.5, 1)
            .setAlpha(0)
            .setDepth(98880)
            .setVisible(!this.photoModeHideUi);
          this.seaBossHpGfx = this.add.graphics().setDepth(98881).setVisible(!this.photoModeHideUi);
          worldInfo.activeSeaBossSpot = {
            map: this.currentMapId,
            zoneId: sched.zoneId,
            tx: spot.tx,
            ty: spot.ty,
            bossId: sched.boss.id,
            emoji: sched.boss.emoji,
            name: sched.boss.name,
            color: sched.boss.color,
          };
        } else {
          worldInfo.activeSeaBossSpot = null;
        }
      }
    } else if (this.seaBossCycleId !== '' || this.seaBossSpot || worldInfo.activeSeaBossSpot !== null) {
      this.clearSeaBossVisuals();
      worldInfo.activeSeaBossSpot = null;
    }

    // 2. Đồng bộ đợt Rương Chìm & Chai Thư Trôi Dạt (2–4 điểm sáng sát bờ/cầu gỗ mỗi 5 phút)
    const wave = getDriftingSalvageWave(nowWall);
    if (wave.waveId !== lastTrackedSalvageWaveId) {
      collectedSalvageKeys.clear();
      lastTrackedSalvageWaveId = wave.waveId;
    }
    if (this.salvageWaveId !== wave.waveId) {
      this.clearDriftingSalvageVisuals();
      this.salvageWaveId = wave.waveId;
      const desired = Math.max(2, Math.min(4, wave.countPerMap));

      // Ưu tiên chọn các ô mặt nước ngay sát bờ/cầu gỗ (cách đất <= 2 ô) để dễ lại gần bấm [E]/[F] hoặc quăng cần trúng!
      const nearShorePool = this.hotspotCandidates.filter((c) => {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const lx = c.tx + dx;
            const ly = c.ty + dy;
            if (lx < 1 || ly < 1 || lx >= this.m.info.w - 1 || ly >= this.m.info.h - 1) continue;
            if (!this.isWater(lx, ly) && !this.solid[ly]?.[lx]) return true;
          }
        }
        return false;
      });
      const pool = nearShorePool.length >= desired ? nearShorePool : this.hotspotCandidates;

      const chosen: { tx: number; ty: number; x: number; y: number; zoneId: number }[] = [];
      if (pool.length > 0) {
        const baseHash = hashStr(`${wave.waveId}:${this.currentMapId}`);
        const step = Math.max(1, Math.floor(pool.length / Math.max(1, desired * 3)));
        for (let attempt = 0; attempt < pool.length && chosen.length < desired; attempt++) {
          const idx = (baseHash + attempt * step + (attempt * 7)) % pool.length;
          const c = pool[idx];
          if (this.seaBossSpot && Math.hypot(c.x - this.seaBossSpot.x, c.y - this.seaBossSpot.y) < 4.5 * T) continue;
          if (chosen.some((p) => Math.hypot(p.x - c.x, p.y - c.y) < 8 * T)) continue;
          chosen.push(c);
        }
      }

      for (let slotIdx = 0; slotIdx < chosen.length; slotIdx++) {
        const c = chosen[slotIdx];
        const key = `${wave.waveId}:${this.currentMapId}:${slotIdx}`;
        if (collectedSalvageKeys.has(key) || (game().claimedSalvageKeys ?? []).includes(key)) continue;

        const kind: 'chest' | 'bottle' = slotIdx % 2 === 0 ? 'chest' : 'bottle';
        const isChest = kind === 'chest';
        const texKey = isChest
          ? this.textures.exists('salvage_chest')
            ? 'salvage_chest'
            : 'sunken_chest'
          : this.textures.exists('salvage_bottle')
            ? 'salvage_bottle'
            : 'bobber';

        const halo = this.add
          .image(c.x, c.y - 1, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(isChest ? 0xfbbf24 : 0x2dd4bf)
          .setDisplaySize(26, 18)
          .setAlpha(0.32)
          .setDepth(c.y - 5);
        const ripple = this.add
          .image(c.x, c.y + 3, 'ripple')
          .setTint(isChest ? 0xfde047 : 0x67e8f9)
          .setScale(0.4)
          .setAlpha(0.55)
          .setDepth(c.y - 4);
        const sprite = this.add
          .image(c.x, c.y, texKey)
          .setOrigin(0.5, 0.72)
          .setScale(0.92)
          .setDepth(c.y)
          .setInteractive({ useHandCursor: true });
        const label = this.add
          .text(c.x, c.y - 14, isChest ? '📦 Nhặt Rương' : '🍾 Nhặt Chai Thư', {
            fontFamily: TEXT_FONT,
            fontSize: '4.1px',
            fontStyle: 'bold',
            color: isChest ? '#fef08a' : '#a5f3fc',
            backgroundColor: '#071728d6',
            padding: { x: 2.8, y: 1.1 },
            resolution: 4,
          })
          .setOrigin(0.5, 1)
          .setAlpha(0)
          .setDepth(99045)
          .setVisible(!this.photoModeHideUi);

        const node: DriftingSalvageNode = {
          key,
          slotIdx,
          kind,
          x: c.x,
          y: c.y,
          tx: c.tx,
          ty: c.ty,
          zoneId: c.zoneId,
          phase: slotIdx * 1.65 + (hashStr(key) % 100) * 0.06,
          sprite,
          ripple,
          halo,
          label,
        };

        sprite.on('pointerdown', (_ptr: Phaser.Input.Pointer, _lx: number, _ly: number, ev: Phaser.Types.Input.EventData) => {
          ev.stopPropagation();
          if (this.paused || this.fishGear || this.photoModeActive) return;
          const dist = Math.hypot(this.player.x - node.x, this.footY() - node.y);
          if (dist <= 4.8 * T) {
            this.collectDriftingSalvageNode(node);
          } else {
            const safe = this.findSafeEventShoreTile(node.tx, node.ty, node.zoneId);
            const targetX = this.inBoat ? node.x : safe.tx * T + 8;
            const targetY = this.inBoat ? node.y : safe.ty * T + 8;
            this.navigateToWorldPoint(targetX, targetY, {
              spawnRing: true,
              pendingInteract: {
                x: node.x,
                y: node.y,
                r: 4.8 * T,
                label: () => '📦 Nhặt kho báu trôi dạt',
                run: () => {
                  if (this.driftingSalvageNodes.includes(node)) {
                    this.collectDriftingSalvageNode(node);
                  }
                },
              },
              interactDist: 4.4 * T,
              faceTarget: { x: node.x, y: node.y },
            });
            this.walkMarkerRings.push({ x: node.x, y: node.y, born: this.time.now, color: 0xfacc15 });
          }
        });

        this.driftingSalvageNodes.push(node);
      }
      worldInfo.driftingSalvageCount = this.driftingSalvageNodes.length;
    }

    // 3. Đồng bộ hào quang Điểm Câu Hoàng Kim (3 phút) nếu người chơi vừa mở Bản Đồ Kho Báu
    const golden = getActiveGoldenSpotBuff(game(), this.currentMapId, undefined, nowWall);
    if (golden) {
      if (this.goldenSpotZoneId !== golden.zoneId || !this.goldenSpotPos) {
        this.clearGoldenSpotVisuals();
        this.goldenSpotZoneId = golden.zoneId;
        const spot = this.pickWaterSpotForZone(golden.zoneId, `golden_${golden.zoneId}_${golden.until}`, true);
        if (spot) {
          this.goldenSpotPos = spot;
          this.goldenSpotBadge = this.add
            .text(spot.x, spot.y - 20, '✨ Điểm Hoàng Kim', {
              fontFamily: TEXT_FONT,
              fontSize: '4.3px',
              fontStyle: 'bold',
              color: '#fef08a',
              backgroundColor: '#3b2104dc',
              stroke: '#1c0f03',
              strokeThickness: 1.4,
              padding: { x: 3.2, y: 1.3 },
              resolution: 4,
            })
            .setOrigin(0.5, 1)
            .setAlpha(0)
            .setDepth(98870)
            .setVisible(!this.photoModeHideUi);
        }
      }
    } else if (this.goldenSpotPos !== null || this.goldenSpotZoneId !== -1) {
      this.clearGoldenSpotVisuals();
    }
  }

  private findNearestDriftingSalvage(x: number, y: number, maxDist: number): DriftingSalvageNode | null {
    let best: DriftingSalvageNode | null = null;
    let bd = maxDist;
    for (const node of this.driftingSalvageNodes) {
      const d = Math.hypot(node.x - x, node.y - y);
      if (d <= bd) {
        bd = d;
        best = node;
      }
    }
    return best;
  }

  private collectDriftingSalvageNode(node: DriftingSalvageNode) {
    if (collectedSalvageKeys.has(node.key) || (game().claimedSalvageKeys ?? []).includes(node.key)) return;
    collectedSalvageKeys.add(node.key);
    const idx = this.driftingSalvageNodes.indexOf(node);
    if (idx >= 0) this.driftingSalvageNodes.splice(idx, 1);
    node.sprite.destroy();
    node.ripple.destroy();
    node.halo.destroy();
    node.label.destroy();
    worldInfo.driftingSalvageCount = this.driftingSalvageNodes.length;

    const res = useGame.getState().apply((draft, now) => collectDriftingSalvage(draft, node.kind, this.currentMapId, now, node.key));
    if (!res) return;
    useGame.getState().saveNow();

    if (res.gold === 0 && res.tokens === 0 && res.salvageParts === 0) {
      useGame.getState().toast(res.msg);
      return;
    }

    const isChest = node.kind === 'chest';
    this.waterBurstRings(node.x, node.y, 3);
    this.sparkles(node.x, node.y - 6, 12, isChest ? 0xfde047 : 0x2dd4bf);
    if (res.goldenSpotUnlocked) {
      this.sparkles(node.x, node.y - 10, 14, 0xfef08a);
      this.syncPhase7WorldEntities(Date.now());
    }
    const shortPop = `+${res.gold}🪙 +${res.tokens}🎫${res.goldenSpotUnlocked ? ' · ✨ Điểm Vàng!' : ''}`;
    this.floatText(node.x, node.y - 16, shortPop, isChest ? '#fde047' : '#67e8f9', 8.5);
    if (isChest) sfx.treasureChest();
    else sfx.bottlePop();
    useGame.getState().toast(res.msg);
  }

  private updatePhase7WorldEvents(time: number) {
    const nowWall = Date.now();
    this.syncPhase7WorldEntities(nowWall);

    const gfx = this.phase7Gfx;
    if (!gfx) return;
    gfx.clear();

    const wv = this.cameras.main.worldView;
    const tSec = time * 0.001;
    const px = this.player.x;
    const py = this.player.y;

    // 1. Vẽ Vòng Xoáy Năng Lượng Nhiều Lớp + Bóng Thủy Quái nhấp nhô + Thanh HP gọn
    if (this.seaBossSpot) {
      const sched = getActiveSeaBossSchedule(nowWall);
      const bx = this.seaBossSpot.x;
      const by = this.seaBossSpot.y;
      const gNow = game();
      const sb = gNow.seaBoss && gNow.seaBoss.cycleId === sched.cycleId ? gNow.seaBoss : null;
      const hp = sb ? sb.hp : sched.boss.maxHp;
      const maxHp = sb ? sb.maxHp : sched.boss.maxHp;
      const defeated = Boolean(sb?.defeated || hp <= 0);
      const hpRatio = maxHp > 0 ? Phaser.Math.Clamp(hp / maxHp, 0, 1) : 0;
      const colInt = hexToInt(sched.boss.color, 0x38bdf8);
      const accInt = hexToInt(sched.boss.accent, 0x0284c7);

      if (bx >= wv.x - 80 && bx <= wv.right + 80 && by >= wv.y - 80 && by <= wv.bottom + 80) {
        const pulse = 0.5 + 0.5 * Math.sin(tSec * 3.1);
        const r1 = (tSec * 0.72) % 1;
        const r2 = (r1 + 0.5) % 1;
        const intensity = defeated ? 0.36 : 1;

        // Lõi xoáy sâu & hào quang màu Thủy Quái
        gfx.fillStyle(accInt, (0.18 + pulse * 0.09) * intensity);
        gfx.fillEllipse(bx, by, 44 + pulse * 6, 24 + pulse * 3);
        gfx.fillStyle(colInt, (0.14 + pulse * 0.08) * intensity);
        gfx.fillEllipse(bx, by, 28 + pulse * 4, 15 + pulse * 2);

        // 2 vòng xoáy đồng tâm nở rộng
        gfx.lineStyle(2.1 * (1 - r1 * 0.35), colInt, (1 - r1) * 0.88 * intensity);
        gfx.strokeEllipse(bx, by, 14 + r1 * 44, 8 + r1 * 24);
        gfx.lineStyle(1.4 * (1 - r2 * 0.35), 0xffffff, (1 - r2) * 0.74 * intensity);
        gfx.strokeEllipse(bx, by, 12 + r2 * 38, 6.5 + r2 * 21);

        // 3 dải tia năng lượng xoáy tròn quanh bóng Thủy Quái
        for (let k = 0; k < 3; k++) {
          const a = tSec * 2.1 + (k * Math.PI * 2) / 3;
          const x1 = bx + Math.cos(a) * 18;
          const y1 = by + Math.sin(a) * 9.5;
          const x2 = bx + Math.cos(a + 0.55) * 13;
          const y2 = by + Math.sin(a + 0.55) * 7;
          gfx.lineStyle(1.6, k === 0 ? 0xfef08a : colInt, 0.72 * intensity);
          gfx.beginPath();
          gfx.moveTo(x1, y1);
          gfx.lineTo(x2, y2);
          gfx.strokePath();
        }

        if (!defeated && !this.paused && Math.random() < 0.09) {
          this.sparkles(
            bx + Phaser.Math.Between(-14, 14),
            by + Phaser.Math.Between(-6, 6),
            1,
            Math.random() < 0.35 ? 0xfef08a : colInt,
          );
        }
      }

      if (this.seaBossSilhouette?.active) {
        const bob = Math.sin(tSec * 2.4) * 2.0;
        const sway = Math.sin(tSec * 1.5) * 4.5;
        const sc = (defeated ? 0.78 : 0.94) + Math.sin(tSec * 2.2) * 0.04;
        this.seaBossSilhouette
          .setPosition(bx, by + bob)
          .setAngle(sway)
          .setScale(sc)
          .setAlpha(defeated ? 0.34 : 0.82);
      }

      const distP = Math.hypot(bx - px, by - py);
      const targetA = !this.photoModeHideUi && distP < 224 ? Phaser.Math.Clamp((224 - distP) / 48, 0, 0.95) : 0;
      if (this.seaBossBadge?.active) {
        const hpKey = `${sched.boss.id}|${hp}|${maxHp}|${defeated ? 1 : 0}`;
        if (hpKey !== this.seaBossLastHpKey) {
          this.seaBossLastHpKey = hpKey;
          const label = defeated
            ? `${sched.boss.emoji} ${sched.boss.name} · 🏆 Đã Hạ`
            : `${sched.boss.emoji} ${sched.boss.name} · ${hp}/${maxHp}`;
          this.seaBossBadge.setText(label);
        }
        const curA = this.seaBossBadge.alpha;
        const nextA = Math.abs(targetA - curA) > 0.01 ? curA + (targetA - curA) * 0.16 : targetA;
        const badgeY = by - 22 + Math.sin(tSec * 2.6) * 1.5;
        this.seaBossBadge.setPosition(bx, badgeY).setAlpha(nextA);

        if (this.seaBossHpGfx) {
          this.seaBossHpGfx.clear();
          if (nextA > 0.05 && !this.photoModeHideUi) {
            const barW = 48;
            const barH = 3.2;
            const barX = bx - barW / 2;
            const barY = badgeY + 1.5;
            this.seaBossHpGfx.fillStyle(0x040914, 0.82 * nextA);
            this.seaBossHpGfx.fillRoundedRect(barX - 0.8, barY - 0.8, barW + 1.6, barH + 1.6, 1.4);
            this.seaBossHpGfx.fillStyle(0x1e293b, 0.85 * nextA);
            this.seaBossHpGfx.fillRoundedRect(barX, barY, barW, barH, 1.0);
            const fillW = Math.max(defeated ? 0 : 2, barW * hpRatio);
            if (fillW > 0) {
              this.seaBossHpGfx.fillStyle(hpRatio > 0.35 ? colInt : 0xf43f5e, 0.95 * nextA);
              this.seaBossHpGfx.fillRoundedRect(barX, barY, fillW, barH, 1.0);
            }
          }
        }
      }
    }

    // 2. Hoạt ảnh Rương Chìm & Chai Thư Trôi Dạt (nhấp nhô + gợn sóng + nhãn gần bờ)
    for (const node of this.driftingSalvageNodes) {
      const bob = Math.sin(tSec * 2.7 + node.phase) * 1.6;
      const tilt = Math.sin(tSec * 1.8 + node.phase) * 5.2;
      node.sprite.setPosition(node.x, node.y + bob).setAngle(tilt);
      const ripK = (tSec * 0.62 + node.phase) % 1;
      node.ripple.setScale(0.32 + ripK * 0.95).setAlpha((1 - ripK) * 0.68);
      node.halo.setPosition(node.x, node.y - 1 + bob * 0.5).setAlpha(0.24 + 0.14 * Math.sin(tSec * 3.5 + node.phase));

      const distP = Math.hypot(node.x - px, node.y - py);
      const targetA = !this.photoModeHideUi && distP < 76 ? Phaser.Math.Clamp((76 - distP) / 24, 0, 0.94) : 0;
      const curA = node.label.alpha;
      const nextA = Math.abs(targetA - curA) > 0.01 ? curA + (targetA - curA) * 0.18 : targetA;
      node.label.setPosition(node.x, node.y - 14 + bob * 0.8).setAlpha(nextA);

      if (
        !this.paused &&
        node.x >= wv.x - 24 &&
        node.x <= wv.right + 24 &&
        node.y >= wv.y - 24 &&
        node.y <= wv.bottom + 24 &&
        Math.random() < 0.025
      ) {
        this.sparkles(node.x + Phaser.Math.Between(-5, 5), node.y - 4, 1, node.kind === 'chest' ? 0xfef08a : 0x67e8f9);
      }
    }

    // 3. Vẽ hào quang Điểm Câu Hoàng Kim (3 phút khi mở Bản Đồ Kho Báu)
    if (this.goldenSpotPos) {
      const golden = getActiveGoldenSpotBuff(game(), this.currentMapId, undefined, nowWall);
      if (golden) {
        const gx = this.goldenSpotPos.x;
        const gy = this.goldenSpotPos.y;
        if (gx >= wv.x - 64 && gx <= wv.right + 64 && gy >= wv.y - 64 && gy <= wv.bottom + 64) {
          const pulse = 0.5 + 0.5 * Math.sin(tSec * 3.8);
          const g1 = (tSec * 0.85) % 1;
          const g2 = (g1 + 0.5) % 1;
          gfx.fillStyle(0xfbbf24, 0.18 + pulse * 0.1);
          gfx.fillEllipse(gx, gy, 32 + pulse * 6, 17 + pulse * 3);
          gfx.fillStyle(0xfef9c3, 0.16 + pulse * 0.08);
          gfx.fillEllipse(gx, gy, 18 + pulse * 3, 10 + pulse * 2);
          gfx.lineStyle(2.0 * (1 - g1 * 0.3), 0xfde047, (1 - g1) * 0.92);
          gfx.strokeEllipse(gx, gy, 10 + g1 * 34, 5.5 + g1 * 18);
          gfx.lineStyle(1.3 * (1 - g2 * 0.3), 0xffffff, (1 - g2) * 0.8);
          gfx.strokeEllipse(gx, gy, 8 + g2 * 28, 4.5 + g2 * 15);
          if (!this.paused && Math.random() < 0.1) {
            this.sparkles(gx + Phaser.Math.Between(-10, 10), gy + Phaser.Math.Between(-4, 4), 1, 0xfde047);
          }
        }
        if (this.goldenSpotBadge?.active) {
          const leftSec = Math.max(0, Math.ceil((golden.until - nowWall) / 1000));
          const mm = String(Math.floor(leftSec / 60)).padStart(2, '0');
          const ss = String(leftSec % 60).padStart(2, '0');
          const distP = Math.hypot(gx - px, gy - py);
          const targetA = !this.photoModeHideUi && distP < 136 ? Phaser.Math.Clamp((136 - distP) / 36, 0, 0.94) : 0;
          const curA = this.goldenSpotBadge.alpha;
          const nextA = Math.abs(targetA - curA) > 0.01 ? curA + (targetA - curA) * 0.16 : targetA;
          this.goldenSpotBadge
            .setText(`✨ Hoàng Kim · ${mm}:${ss}`)
            .setPosition(gx, gy - 19 + Math.sin(tSec * 3.0) * 1.4)
            .setAlpha(nextA);
        }
      }
    }
  }

  /** Tìm ô bờ đất / cầu gỗ đi bộ an toàn gần nhất sát mặt nước (tuyệt đối không rơi xuống nước hay kẹt tường!) */
  private findSafeEventShoreTile(
    rawTx: number,
    rawTy: number,
    zoneId?: number,
  ): { tx: number; ty: number; waterDir: Dir } {
    const { w: MAP_W, h: MAP_H } = this.m.info;
    const cx = Phaser.Math.Clamp(Math.round(rawTx), 2, MAP_W - 3);
    const cy = Phaser.Math.Clamp(Math.round(rawTy), 2, MAP_H - 3);

    const isWalkable = (tx: number, ty: number) =>
      tx >= 2 && ty >= 2 && tx < MAP_W - 2 && ty < MAP_H - 2 && !this.isWater(tx, ty) && !this.solid[ty]?.[tx];

    const findWaterDir = (tx: number, ty: number): { dir: Dir; exactZone: boolean } | null => {
      const checks: [number, number, Dir][] = [
        [0, 1, 'down'],
        [0, -1, 'up'],
        [-1, 0, 'left'],
        [1, 0, 'right'],
      ];
      let anyDir: Dir | null = null;
      for (let dist = 1; dist <= 2; dist++) {
        for (const [dx, dy, dir] of checks) {
          const wx = tx + dx * dist;
          const wy = ty + dy * dist;
          if (!this.isWater(wx, wy)) continue;
          if (!anyDir) anyDir = dir;
          if (zoneId === undefined || detectFishingZone(this.m.info.id, wx, wy).id === zoneId) {
            return { dir, exactZone: true };
          }
        }
      }
      return anyDir ? { dir: anyDir, exactZone: false } : null;
    };

    if (isWalkable(cx, cy)) {
      const wd = findWaterDir(cx, cy);
      if (wd) return { tx: cx, ty: cy, waterDir: wd.dir };
    }

    let bestShoreTx = -1;
    let bestShoreTy = -1;
    let bestShoreDir: Dir = 'down';
    let bestShoreScore = Infinity;
    let fallbackTx = -1;
    let fallbackTy = -1;
    let fallbackDist = Infinity;

    for (let r = 1; r <= 12; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const nx = cx + dx;
          const ny = cy + dy;
          if (!isWalkable(nx, ny)) continue;
          const d = Math.hypot(dx, dy);
          if (d < fallbackDist) {
            fallbackDist = d;
            fallbackTx = nx;
            fallbackTy = ny;
          }
          const wd = findWaterDir(nx, ny);
          if (wd) {
            const tile = this.m.ground[ny]?.[nx];
            const dockBonus = tile === TILE.DOCK || tile === TILE.DOCK_EDGE ? -0.9 : 0;
            const zoneBonus = wd.exactZone ? -2.5 : 0;
            const score = d + dockBonus + zoneBonus;
            if (score < bestShoreScore) {
              bestShoreScore = score;
              bestShoreTx = nx;
              bestShoreTy = ny;
              bestShoreDir = wd.dir;
            }
          }
        }
      }
      if (bestShoreTx >= 0 && r >= 4) break;
    }

    if (bestShoreTx >= 0) return { tx: bestShoreTx, ty: bestShoreTy, waterDir: bestShoreDir };
    if (fallbackTx >= 0) return { tx: fallbackTx, ty: fallbackTy, waterDir: 'down' };
    return { tx: Math.round(this.m.info.spawn[0]), ty: Math.round(this.m.info.spawn[1]), waterDir: 'down' };
  }

  private playLandingRingFx(x: number, y: number) {
    this.waterBurstRings(x, y + 2, 3);
    this.sparkles(x, y - 6, 12, 0xfde047);
    this.sparkles(x, y - 4, 8, 0x67e8f9);
    this.cameras.main.flash(240, 185, 240, 255);
  }

  private handleWorldEventTeleport(payload: {
    map: TownMapId;
    zoneId?: number;
    x?: number;
    y?: number;
    label?: string;
  }) {
    if (this.switchingMap) return;
    const zoneTp = typeof payload.zoneId === 'number' ? EVENT_ZONE_TELEPORT(payload.zoneId) : null;
    const targetMap: TownMapId = isMapId(payload.map) ? payload.map : zoneTp ? zoneTp.map : this.currentMapId;

    let rawTx = typeof payload.x === 'number' ? payload.x : zoneTp ? zoneTp.x : this.m.info.spawn[0];
    let rawTy = typeof payload.y === 'number' ? payload.y : zoneTp ? zoneTp.y : this.m.info.spawn[1];

    // Nếu dịch chuyển sang bản đồ khác → kiểm tra cổng khung giờ và chuyển Scene êm ái
    if (targetMap !== this.currentMapId) {
      if (isTimedMap(targetMap)) {
        const st = getTimedMapStatus(targetMap, Date.now(), game().mapPasses);
        if (!st.open) {
          sfx.click();
          useGame
            .getState()
            .toast(
              `🔒 ${MAP_DISPLAY_NAME[targetMap]} hiện đang đóng · Mở lại sau ${formatLongCountdown(st.nextOpenMs)} (hoặc dùng Vé 15p trong Sự Kiện!)`,
              'err',
            );
          bus.emit('events_tab', 'salvage');
          return;
        }
      }
      if (typeof payload.x !== 'number' && !zoneTp) {
        const destSpawn = loadMap(targetMap).info.spawn;
        rawTx = destSpawn[0];
        rawTy = destSpawn[1];
      }
      this.switchingMap = true;
      if (this.fishGear) this.cleanupFishGear();
      if (this.inBoat) this.forceLeaveBoatSilent();
      this.clearWalkTarget();
      this.curVx = 0;
      this.curVy = 0;
      this.player.setVelocity(0, 0);
      bus.emit('prompt', null);
      bus.emit('fishzone', false);
      sfx.waterPlop();
      this.cameras.main.fadeOut(200, 4, 18, 32);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.restart({
          map: targetMap,
          spawn: [rawTx, rawTy],
          eventZoneId: payload.zoneId,
          eventLabel: payload.label,
        });
      });
      return;
    }

    // Cùng bản đồ: nếu có xoáy Thủy Quái hoặc Điểm Vàng đúng vùng này → hạ cánh ngay sát bờ của xoáy đó!
    if (typeof payload.x !== 'number' && typeof payload.zoneId === 'number') {
      if (this.seaBossSpot && this.seaBossSpot.zoneId === payload.zoneId) {
        rawTx = this.seaBossSpot.tx;
        rawTy = this.seaBossSpot.ty;
      } else if (this.goldenSpotPos && this.goldenSpotPos.zoneId === payload.zoneId) {
        rawTx = this.goldenSpotPos.tx;
        rawTy = this.goldenSpotPos.ty;
      }
    }

    if (this.fishGear) this.cleanupFishGear();
    if (this.inBoat) this.forceLeaveBoatSilent();
    this.clearWalkTarget();
    this.curVx = 0;
    this.curVy = 0;
    this.camLookX = 0;
    this.camLookY = 0;
    this.doubleTapSprinting = false;

    const safe = this.findSafeEventShoreTile(rawTx, rawTy, payload.zoneId);
    const px = safe.tx * T + 8;
    const py = safe.ty * T + 8;

    this.facing = safe.waterDir;
    this.moveDir = safe.waterDir;
    this.puffs(this.player.x, this.player.y, 7);
    this.player.setPosition(px, py).setVelocity(0, 0);
    if (this.isChibiPlayer()) {
      this.player.setFlipX(safe.waterDir === 'left');
      this.playHeroChibiAnim(safe.waterDir === 'up' ? 'idle_up' : 'idle');
    }
    this.cameras.main.setFollowOffset(0, 0);
    this.cameras.main.centerOn(px, py);
    this.pet.setPosition(px - 10, py + 4);
    this.updateChunks(true);
    this.playLandingRingFx(px, py);
    sfx.levelUp();
    const destLabel = payload.label ? payload.label : 'bờ sự kiện';
    useGame.getState().toast(`🚀 Đã tới ${destLabel} · Nhấn [E] câu ngay!`);
    this.pushRealtimeStateNow(true, true);
  }

  // ---------------- Phase 8: Lễ Hội Pháo Hoa / Đèn Trời / Tiệc Thính Phòng & Sóng Xung Kích Đồng Đội Đánh Boss

  private playRoomBlessingFx(kind: RoomBlessingKind, hostName: string, mapId?: TownMapId) {
    if (!this.sceneAlive) return;
    const cleanHost = hostName?.trim() || 'Cần Thủ';
    const bannerText =
      kind === 'fireworks'
        ? `🎆 ${cleanHost} khai tiệc Pháo Hoa! (+16% Hiếm · +14% Vàng)`
        : kind === 'sky_lantern'
          ? `🏮 ${cleanHost} thả Đèn Trời Ước Nguyện! (+20% Đột Biến · +12% XP)`
          : `🍤 ${cleanHost} mở Tiệc Thính Hoàng Kim! (-15% Chờ Cắn · +16% Vàng)`;

    useGame.getState().toast(bannerText);
    if (mapId && mapId !== this.currentMapId) return;

    const addTimer = (delay: number, fn: () => void) => {
      const tm = this.time.delayedCall(delay, () => {
        const idx = this.blessingTimers.indexOf(tm);
        if (idx >= 0) this.blessingTimers.splice(idx, 1);
        if (this.sceneAlive) fn();
      });
      this.blessingTimers.push(tm);
    };

    if (kind === 'fireworks') {
      const palettes = [
        [0xfde047, 0xf472b6, 0xffffff],
        [0x38bdf8, 0xa855f7, 0xe0f2fe],
        [0x34d399, 0xfef08a, 0x67e8f9],
        [0xfb923c, 0xf43f5e, 0xfef9c3],
      ];
      const starTex = this.textures.exists(PHASE8_FX_KEYS.fireworkStar) ? PHASE8_FX_KEYS.fireworkStar : 'spark';
      const bursts = 12;
      for (let b = 0; b < bursts; b++) {
        addTimer(b * 640 + Phaser.Math.Between(0, 140), () => {
          const wv = this.cameras.main.worldView;
          const bx = wv.x + wv.width * Phaser.Math.FloatBetween(0.16, 0.84);
          const by = wv.y + wv.height * Phaser.Math.FloatBetween(0.14, 0.56);
          const pal = palettes[b % palettes.length];
          const primary = pal[0];

          if (b === 0 || b === 4 || b === 8) sfx.levelUp();
          else if (b % 2 === 1) sfx.click();
          if (b === 0 || b === 6) this.cameras.main.flash(140, 255, 240, 200);

          // Vòng sáng bùng nổ tại tâm pháo hoa
          if (this.textures.exists('light')) {
            const flash = this.add
              .image(bx, by, 'light')
              .setBlendMode(Phaser.BlendModes.ADD)
              .setTint(primary)
              .setScale(0.35)
              .setAlpha(0.85)
              .setDepth(99920);
            this.tweens.add({ targets: flash, scale: 1.65, alpha: 0, duration: 480, ease: 'Quad.easeOut', onComplete: () => flash.destroy() });
          }
          if (this.textures.exists('ripple')) {
            const ring = this.add
              .image(bx, by, 'ripple')
              .setBlendMode(Phaser.BlendModes.ADD)
              .setTint(pal[1])
              .setScale(0.28)
              .setAlpha(0.82)
              .setDepth(99918);
            this.tweens.add({ targets: ring, scale: 2.35, alpha: 0, duration: 640, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
          }

          // 16 tia sao pháo hoa bung tròn đa sắc
          const count = 16;
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + Phaser.Math.FloatBetween(-0.14, 0.14);
            const dist = Phaser.Math.FloatBetween(24, 52);
            const col = pal[i % pal.length];
            const sp = this.add
              .image(bx, by, starTex)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setTint(col)
              .setScale(Phaser.Math.FloatBetween(0.55, 0.92))
              .setAlpha(0.98)
              .setDepth(99925);
            this.tweens.add({
              targets: sp,
              x: bx + Math.cos(a) * dist,
              y: by + Math.sin(a) * dist + Phaser.Math.FloatBetween(6, 15),
              angle: Phaser.Math.Between(-180, 180),
              scale: 0.1,
              alpha: 0,
              duration: Phaser.Math.Between(740, 1120),
              ease: 'Cubic.easeOut',
              onComplete: () => sp.destroy(),
            });
          }
        });
      }
      return;
    }

    if (kind === 'sky_lantern') {
      sfx.levelUp();
      const lanternTex = this.textures.exists(PHASE8_FX_KEYS.skyLantern) ? PHASE8_FX_KEYS.skyLantern : 'light';
      const total = 22;
      for (let i = 0; i < total; i++) {
        addTimer(i * 210 + Phaser.Math.Between(0, 160), () => {
          const wv = this.cameras.main.worldView;
          const startX = wv.x + wv.width * Phaser.Math.FloatBetween(0.06, 0.94);
          const startY = wv.bottom + Phaser.Math.FloatBetween(4, 24);
          const driftX = Phaser.Math.FloatBetween(-26, 26);
          const riseH = wv.height + Phaser.Math.FloatBetween(42, 78);
          const dur = Phaser.Math.Between(5600, 8200);
          const sc = Phaser.Math.FloatBetween(0.68, 1.05);

          const lantern = this.add
            .image(startX, startY, lanternTex)
            .setScale(sc)
            .setAlpha(0)
            .setDepth(99910);
          const halo = this.textures.exists('light')
            ? this.add
                .image(startX, startY, 'light')
                .setBlendMode(Phaser.BlendModes.ADD)
                .setTint(0xfbbf24)
                .setScale(sc * 0.65)
                .setAlpha(0)
                .setDepth(99909)
            : null;
          const swayPhase = Math.random() * Math.PI * 2;
          this.tweens.addCounter({
            from: 0,
            to: 1,
            duration: dur,
            ease: 'Sine.easeInOut',
            onUpdate: (tw) => {
              const k = tw.getValue() ?? 0;
              const cx = startX + driftX * k + Math.sin(k * Math.PI * 3 + swayPhase) * 9;
              const cy = startY - riseH * k;
              const a = k < 0.14 ? k / 0.14 : k > 0.8 ? (1 - k) / 0.2 : 1;
              if (lantern.active) lantern.setPosition(cx, cy).setAlpha(a * 0.96).setAngle(Math.sin(k * Math.PI * 3 + swayPhase) * 5);
              if (halo?.active) halo.setPosition(cx, cy).setAlpha(a * 0.42);
            },
            onComplete: () => {
              lantern.destroy();
              halo?.destroy();
            },
          });
        });
      }
      return;
    }

    // golden_feast: Mưa tia vàng lấp lánh trên mặt nước + mở ngay 2 Điểm Sủi Bọt Cá Vàng tạm thời!
    sfx.levelUp();
    this.cameras.main.flash(180, 254, 240, 138);
    const now = this.time.now;
    for (let h = 0; h < 2; h++) {
      this.spawnSingleHotspot(now, this.player.x + h * 48, this.player.y);
      const newest = this.hotspots[this.hotspots.length - 1];
      if (newest) {
        this.waterBurstRings(newest.x, newest.y, 3);
        this.sparkles(newest.x, newest.y - 4, 12, 0xfde047);
      }
    }
    this.syncHotspotsToWorldInfo();

    const spTex = this.textures.exists(PHASE8_FX_KEYS.wakeSpark) ? PHASE8_FX_KEYS.wakeSpark : 'spark';
    for (let i = 0; i < 28; i++) {
      addTimer(i * 140 + Phaser.Math.Between(0, 90), () => {
        const wv = this.cameras.main.worldView;
        const rx = wv.x + wv.width * Phaser.Math.FloatBetween(0.08, 0.92);
        const ry = wv.y + wv.height * Phaser.Math.FloatBetween(0.05, 0.35);
        const fallDist = Phaser.Math.FloatBetween(54, 115);
        const drop = this.add
          .image(rx, ry, spTex)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(i % 2 === 0 ? 0xfde047 : 0xfb923c)
          .setScale(Phaser.Math.FloatBetween(0.55, 0.9))
          .setAlpha(0.95)
          .setDepth(99915);
        this.tweens.add({
          targets: drop,
          x: rx + Phaser.Math.FloatBetween(-12, 12),
          y: ry + fallDist,
          scale: 0.14,
          alpha: 0,
          duration: Phaser.Math.Between(900, 1350),
          ease: 'Quad.easeIn',
          onComplete: () => {
            if (this.sceneAlive && this.isWater(Math.floor(drop.x / T), Math.floor(drop.y / T))) {
              const rp = this.add.image(drop.x, drop.y, 'ripple').setTint(0xfde047).setScale(0.28).setAlpha(0.58).setDepth(drop.y - 3);
              this.tweens.add({ targets: rp, scale: 1.15, alpha: 0, duration: 520, onComplete: () => rp.destroy() });
            }
            drop.destroy();
          },
        });
      });
    }
  }

  private playRemoteBossHitFx(bossId: string, fromName: string, damage: number, bossHp: number, bossMaxHp: number) {
    if (!this.sceneAlive || !this.seaBossSpot) return;
    if (worldInfo.activeSeaBossSpot?.bossId !== bossId) return;

    const bx = this.seaBossSpot.x;
    const by = this.seaBossSpot.y;
    const bossCol = hexToInt(worldInfo.activeSeaBossSpot.color, 0x38bdf8);

    // Sóng xung kích + tia sáng đồng đội đánh Thủy Quái ngay trên mặt nước!
    this.waterBurstRings(bx, by, 3);
    this.sparkles(bx, by - 4, 10, bossCol);
    if (this.textures.exists('ripple')) {
      const shock = this.add
        .image(bx, by, 'ripple')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(0xfde047)
        .setScale(0.45)
        .setAlpha(0.92)
        .setDepth(by + 12);
      this.tweens.add({ targets: shock, scale: 2.2, alpha: 0, duration: 560, ease: 'Cubic.easeOut', onComplete: () => shock.destroy() });
    }
    this.floatText(bx, by - 26, `⚔️ ${fromName} -${Math.max(1, Math.round(damage))}!`, '#fde047', 8.5);

    // Làm mới ngay nhãn & thanh HP nổi trên mặt nước
    this.seaBossLastHpKey = '';
    if (this.seaBossBadge?.active) {
      const defeated = bossHp <= 0;
      const emoji = worldInfo.activeSeaBossSpot.emoji;
      const name = worldInfo.activeSeaBossSpot.name;
      this.seaBossBadge.setText(defeated ? `${emoji} ${name} · 🏆 Đã Hạ` : `${emoji} ${name} · ${bossHp}/${bossMaxHp}`);
    }
  }

  private startCast() {
    const t = this.castTarget;
    if (!t || this.fishGear) return;
    this.clearWalkTarget();
    this.curVx = 0;
    this.curVy = 0;
    this.doubleTapSprinting = false;
    const p = this.player;
    this.facing = Math.abs(t.dx) > Math.abs(t.dy) ? (t.dx < 0 ? 'left' : 'right') : t.dy < 0 ? 'up' : 'down';
    this.moveDir = this.facing;
    if (this.isChibiPlayer()) {
      if (this.facing === 'up') p.setFlipX(false);
      else if (Math.abs(t.dx) > 0.15) p.setFlipX(t.dx < 0);
      else p.setFlipX(this.facing === 'left');
    } else {
      p.anims.stop();
      p.setFlipX(this.facing === 'left').setFrame(`${this.animDir()}_0`);
    }

    const hitHotspot = this.findHotspotNearCast(t);
    const nowWall = Date.now();
    // Kiểm tra có quăng trúng 🐋 Xoáy Thủy Quái Đại Dương đang mở không!
    const apexNow = getApexVortexStatus(nowWall);
    const apexSpot = apexNow.active && this.hotspotCandidates.length > 0
      ? this.hotspotCandidates[apexNow.cycleKey % this.hotspotCandidates.length]
      : null;
    const hitApex = Boolean(apexSpot && Math.hypot(apexSpot.x - t.x, apexSpot.y - t.y) <= 3.6 * T);

    // Phase 7: Quăng trúng Rương Chìm / Chai Thư Trôi Dạt → thu hoạch ngay + kích hoạt salvageBoost!
    const hitSalvage = this.findNearestDriftingSalvage(t.x, t.y, 2.8 * T);
    let salvageBoost = false;
    if (hitSalvage) {
      salvageBoost = true;
      this.collectDriftingSalvageNode(hitSalvage);
    }

    const tx = Math.floor((hitApex && apexSpot ? apexSpot.x : hitHotspot ? hitHotspot.x : t.x) / T);
    const ty = Math.floor((hitApex && apexSpot ? apexSpot.y : hitHotspot ? hitHotspot.y : t.y) / T);
    const zoneDef = detectFishingZone(this.m.info.id, tx, ty);

    // Phase 7: Quăng gần vòng xoáy Thủy Quái hoặc trong đúng vùng có Thủy Quái đang mở → gắn seaBossId + hotspot!
    const seaBossSched = getActiveSeaBossSchedule(nowWall);
    const nearSeaBossVortex = Boolean(
      seaBossSched.mapId === this.currentMapId &&
        this.seaBossSpot &&
        Math.hypot(this.seaBossSpot.x - t.x, this.seaBossSpot.y - t.y) <= 4.8 * T,
    );
    const inSeaBossZone = seaBossSched.mapId === this.currentMapId && zoneDef.id === seaBossSched.zoneId;
    const seaBossId = nearSeaBossVortex || inSeaBossZone ? seaBossSched.boss.id : undefined;

    // Phase 7: Kiểm tra Điểm Câu Hoàng Kim đang bật trên bản đồ này
    const goldenBuff = getActiveGoldenSpotBuff(game(), this.currentMapId, undefined, nowWall);
    const hitGoldenSpot = Boolean(
      goldenBuff &&
        (zoneDef.id === goldenBuff.zoneId ||
          (this.goldenSpotPos && Math.hypot(this.goldenSpotPos.x - t.x, this.goldenSpotPos.y - t.y) <= 4.2 * T)),
    );
    if (hitGoldenSpot) salvageBoost = true;

    const isDeepHotspot = Boolean(hitHotspot && hitHotspot.kind === 'deep');
    const isHotspot = Boolean(hitHotspot || hitApex || seaBossId || hitGoldenSpot);
    this.activeCastHotspotId = hitHotspot?.id ?? null;
    worldInfo.hotspot = isHotspot;
    worldInfo.deepHotspot = isDeepHotspot;
    if (seaBossId && this.seaBossSpot && nearSeaBossVortex) {
      const bCol = hexToInt(seaBossSched.boss.color, 0x38bdf8);
      this.waterBurstRings(this.seaBossSpot.x, this.seaBossSpot.y, 4);
      this.sparkles(this.seaBossSpot.x, this.seaBossSpot.y - 4, 14, bCol);
      this.floatText(this.seaBossSpot.x, this.seaBossSpot.y - 16, `${seaBossSched.boss.emoji} ĐẤU THỦY QUÁI!`, seaBossSched.boss.color, 9);
      sfx.bigCatch();
    } else if (hitApex && apexSpot) {
      this.waterBurstRings(apexSpot.x, apexSpot.y, 4);
      this.sparkles(apexSpot.x, apexSpot.y - 4, 14, 0xf43f5e);
      this.floatText(apexSpot.x, apexSpot.y - 14, '🐋 XOÁY THỦY QUÁI!', '#fda4af', 9);
      sfx.bigCatch();
      useGame.getState().toast(`🐋 Trúng ${apexNow.title}! Tăng cực mạnh tỉ lệ Cá Hiếm & Thần Thoại!`);
    } else if (hitGoldenSpot && this.goldenSpotPos) {
      this.waterBurstRings(this.goldenSpotPos.x, this.goldenSpotPos.y, 3);
      this.sparkles(this.goldenSpotPos.x, this.goldenSpotPos.y - 4, 12, 0xfde047);
      this.floatText(this.goldenSpotPos.x, this.goldenSpotPos.y - 14, '✨ ĐIỂM HOÀNG KIM!', '#fde047', 8.5);
      sfx.levelUp();
    } else if (hitHotspot && isDeepHotspot) {
      this.waterBurstRings(hitHotspot.x, hitHotspot.y, 4);
      this.sparkles(hitHotspot.x, hitHotspot.y - 4, 14, 0xfde047);
      this.sparkles(hitHotspot.x, hitHotspot.y - 6, 8, 0xe879f9);
      this.floatText(hitHotspot.x, hitHotspot.y - 14, '✨🐟 VÙNG CÁ HIẾM (+38%)!', '#fde047', 8.5);
      sfx.bigCatch();
      useGame.getState().toast('✨🐟 Trúng Vùng Cá Hiếm Ngoài Khơi! (+38% cá hiếm · +12% cỡ cá · cắn cực nhanh!)');
    } else if (hitHotspot) {
      this.waterBurstRings(hitHotspot.x, hitHotspot.y, 3);
      this.sparkles(hitHotspot.x, hitHotspot.y - 4, 9, 0xfef08a);
      this.floatText(hitHotspot.x, hitHotspot.y - 12, '✨ ĐIỂM CÁ HIẾM!', '#fde047', 8);
      sfx.levelUp();
      useGame.getState().toast('✨ Trúng Điểm Sủi Bọt Cá Hiếm! (+22% hiếm & đột biến)');
    }

    // Sight-Casting: phát hiện Bóng Cá Lớn / Lấp Lánh Vàng / Tím Thần Thoại quanh vị trí quăng cần!
    const nearShadow = this.closestFishShadow(hitHotspot ? hitHotspot.x : t.x, hitHotspot ? hitHotspot.y : t.y, 3.2 * T);
    const shadowTier: 'normal' | 'large' | 'rare' | 'mythic' = hitApex ? 'mythic' : (nearShadow?.tier ?? 'normal');
    worldInfo.shadowTier = shadowTier;
    if (shadowTier === 'mythic' || shadowTier === 'rare') {
      const sx = nearShadow ? nearShadow.x : t.x;
      const sy = nearShadow ? nearShadow.y : t.y;
      this.sparkles(sx, sy, 8, shadowTier === 'mythic' ? 0xc084fc : 0xfde047);
      this.floatText(
        sx,
        sy - 10,
        shadowTier === 'mythic' ? '👁️ BÓNG THẦN THOẠI!' : '👁️ BÓNG CÁ LẤP LÁNH!',
        shadowTier === 'mythic' ? '#e879f9' : '#fde047',
        7.5,
      );
    }
    const hasLakehouse = Boolean(game().houses?.includes('lakehouse')) && this.m.info.id === 'lake';
    bus.emit('fishing', {
      privatePond: hasLakehouse,
      night: this.nightNow,
      rain: this.rainNow,
      zoneId: zoneDef.id,
      hotspot: isHotspot,
      deepHotspot: isDeepHotspot || undefined,
      shadowTier,
      seaBossId,
      salvageBoost: salvageBoost || undefined,
      onBoat: this.inBoat || undefined,
    });
  }

  /** Quăng cần 5 pha sống động: Lấy đà (cast_back 0.22s) → Quật vút & phao bay parabol (cast_fwd 0.35s) → Chờ → Giật cá (reel) → Ăn mừng! */
  doCastBobber(power = 0.7) {
    const t = this.castTarget;
    if (!t) return;
    const p = this.player;
    if (this.fishGear) this.cleanupFishGear();

    const extraTiles = power >= 0.72 ? 2 : 1;
    let landX = t.x;
    let landY = t.y;
    for (let k = 1; k <= extraTiles; k++) {
      const nx = Math.floor((t.x + t.dx * k * T) / T);
      const ny = Math.floor((t.y + t.dy * k * T) / T);
      if (this.isWater(nx, ny)) {
        landX = nx * T + 8;
        landY = ny * T + 8;
      } else {
        break;
      }
    }
    // Nếu vừa quăng trúng Điểm Sủi Bọt Cá Hiếm → dẫn phao đáp ngay tâm vòng sóng lấp lánh!
    if (this.activeCastHotspotId !== null) {
      const hs = this.hotspots.find((h) => h.id === this.activeCastHotspotId);
      if (hs && Math.hypot(hs.x - landX, hs.y - landY) <= 3.2 * T) {
        landX = hs.x;
        landY = hs.y;
      }
    }

    const bobberId = game().fishingGear.bobber ?? 'bobber_classic';
    const bobDef = BOBBER_BY_ID[bobberId];
    const bobTex = this.textures.exists(`bobber_${bobberId}`) ? `bobber_${bobberId}` : 'bobber';

    const rodGfx = this.add.graphics().setDepth(p.depth + 2);
    const lineGfx = this.add.graphics().setDepth(98998);
    const bobber = this.add.image(p.x, p.y - 14, bobTex).setScale(0.95).setDepth(99000);
    const bobberGlow = bobDef?.glow
      ? this.add
          .image(landX, landY, 'light')
          .setBlendMode(Phaser.BlendModes.ADD)
          .setTint(hexToInt(bobDef.glow, 0xfde047))
          .setScale(0.45)
          .setAlpha(0)
          .setDepth(98997)
      : null;
    const ripple = this.add.image(landX, landY + 3, 'ripple').setAlpha(0).setDepth(landY - 2);

    const now = this.time.now;
    const gear: ActiveFishGear = {
      rodGfx,
      lineGfx,
      bobber,
      bobberGlow,
      ripple,
      dir: [t.dx, t.dy],
      baseTarget: { x: landX, y: landY },
      landed: false,
      phase: 'windup',
      phaseStart: now,
      phaseElapsed: 0,
      phaseDur: 220,
      castPower: power,
      flightStart: { x: p.x, y: p.y - 16 },
      trailStep: 0,
      windupTimer: null,
      flightTween: null,
      lastFightSplash: 0,
      tension: 0.04,
      targetTension: 0,
      progress: 0,
      biteActive: false,
      reelAngle: 0,
      lastReelSfx: 0,
      lastStressSfx: 0,
      hookedShadow: null,
    };
    this.fishGear = gear;

    // Luôn mở hoạt ảnh nhân vật trong suốt quá trình câu (kể cả khi FishingGame đang bật pause vật lý)
    p.anims.resume();
    this.setHeroChibiFrame('cast_back');
    const windTip = this.computeBezierRod(now).tip;
    bobber.setPosition(windTip.x, windTip.y + 6);

    // Camera phóng mượt nhẹ khi câu cá (tối đa 2.75×) để vừa nhìn rõ nhân vật vừa theo dõi phao & bóng cá!
    this.camLookX = 0;
    this.camLookY = 0;
    const cam = this.cameras.main;
    this.tweens.killTweensOf(cam);
    const fishZoom = Math.max(this.computeMinMapZoom(), Math.min(this.baseZoom * 1.12, 2.75));
    this.tweens.add({ targets: cam, zoom: fishZoom, duration: 480, ease: 'Sine.easeOut' });
    const offX = Phaser.Math.Clamp((p.x - landX) * 0.22, -32, 32);
    const offY = Phaser.Math.Clamp((p.y - landY) * 0.28 - 22, -52, -12);
    cam.setFollowOffset(offX, offY);
    this.pushRealtimeStateNow(true, true);
  }

  private cleanupFishGear() {
    const g = this.fishGear;
    if (!g) return;
    g.windupTimer?.remove(false);
    g.windupTimer = null;
    g.flightTween?.stop();
    g.flightTween = null;
    if (g.hookedShadow) {
      g.hookedShadow.state = 'cruise';
      g.hookedShadow = null;
    }
    this.tweens.killTweensOf([g.bobber, g.ripple]);
    g.rodGfx.destroy();
    g.lineGfx.destroy();
    g.bobber.destroy();
    g.bobberGlow?.destroy();
    g.ripple.destroy();
    this.fishGear = null;
    this.activeCastHotspotId = null;
    worldInfo.hotspot = false;
    worldInfo.deepHotspot = false;
    this.player.anims.timeScale = 1;
    if (this.isChibiSheetPlayer()) {
      this.player.setAngle(0);
      if (this.moveDir === 'up') this.player.setFlipX(false);
      this.playHeroChibiAnim(this.moveDir === 'up' ? 'idle_up' : 'idle');
    }

    const cam = this.cameras.main;
    this.tweens.killTweensOf(cam);
    this.camLookX = 0;
    this.camLookY = 0;
    cam.setFollowOffset(0, 0);
    this.tweens.add({ targets: cam, zoom: this.baseZoom, duration: 380, ease: 'Sine.easeOut' });
    this.pushRealtimeStateNow(true, true);

    // Nếu bản đồ khung giờ đã hết hạn giữa lúc đang câu, giờ mới nhẹ nhàng đưa cần thủ về Vịnh Thanh Bình!
    if (this.timedExpiredPending && !this.switchingMap && isTimedMap(this.currentMapId)) {
      this.timedExpiredPending = false;
      this.ferryOutOfExpiredTimedMap();
    }
  }

  /** Tính hình học cần câu cong parabol Bezier thực — gắn TRỰC TIẾP vào khớp bàn tay Chibi (0 khoảng hở!) */
  private computeBezierRod(time: number) {
    const p = this.player;
    const g = this.fishGear;
    const [dx, dy] = g?.dir ?? DIR_VEC[this.facing];
    const tension = g?.tension ?? 0;

    // Khớp bàn tay cầm cán cần hiệu chuẩn theo từng mannequin `base_<chibiId>.png` (0 khoảng hở!)
    const isChibi = this.isChibiPlayer();
    const verticalCast = Math.abs(dy) >= Math.abs(dx);
    const sideSign = p.flipX ? -1 : 1;
    const upWait = g?.phase === 'wait' && this.facing === 'up';
    const chibiHand = isChibi ? this.getHeroHandPos(upWait, !upWait && p.flipX) : null;
    const hx = chibiHand ? chibiHand.x : p.x + dx * 4.2 + (verticalCast ? 4.5 : 0);
    const hy = chibiHand ? chibiHand.y : p.y - 1.5;

    const rodLen = 28;
    const phase = g?.phase ?? 'wait';

    // Pha 1: Wind-up — kéo cần mượt ra phía sau vai lấy đà!
    if (phase === 'windup' && g) {
      const k = Phaser.Math.Clamp(g.phaseElapsed / Math.max(1, g.phaseDur), 0, 1);
      const ease = Math.sin(k * Math.PI * 0.5);
      const fwdX = verticalCast ? sideSign * 16 : dx * rodLen * 0.84;
      const fwdY = verticalCast ? dy * 4 - 16 : dy * rodLen * 0.35 - 17;
      const backX = -sideSign * 17;
      const backY = -21;
      const tipX = hx + fwdX + (backX - fwdX) * ease;
      const tipY = hy + fwdY + (backY - fwdY) * ease;
      const ctrlX = hx + (tipX - hx) * 0.52 + sideSign * 3 * ease;
      const ctrlY = hy + (tipY - hy) * 0.56 - 4.5;
      return {
        handle: { x: hx, y: hy },
        ctrl: { x: ctrlX, y: ctrlY },
        tip: { x: tipX, y: tipY },
      };
    }

    // Pha 2: Whip Cast — quật mạnh cần từ sau vai về phía trước kèm độ đàn hồi ngọn cần!
    if (phase === 'whip' && g) {
      const elapsed = g.phaseElapsed;
      const whipK = Phaser.Math.Clamp(elapsed / 160, 0, 1);
      const ease = 1 - Math.pow(1 - whipK, 3);
      const backX = -sideSign * 17;
      const backY = -21;
      const fwdX = verticalCast ? sideSign * 19 : dx * rodLen * 0.92;
      const fwdY = verticalCast ? dy * 7 - 11 : dy * rodLen * 0.42 - 12;
      const spring = whipK >= 1 ? Math.sin((elapsed - 160) * 0.045) * Math.exp(-(elapsed - 160) * 0.01) * 4.5 : 0;
      const tipX = hx + backX + (fwdX - backX) * ease;
      const tipY = hy + backY + (fwdY - backY) * ease + spring;
      const ctrlX = hx + (tipX - hx) * 0.58;
      const ctrlY = hy + (tipY - hy) * 0.62 - 6.5 * Math.sin(whipK * Math.PI) - 2.5;
      return {
        handle: { x: hx, y: hy },
        ctrl: { x: ctrlX, y: ctrlY },
        tip: { x: tipX, y: tipY },
      };
    }

    // Pha 5: Catch Victory — giơ cao cần ăn mừng!
    if (phase === 'catch') {
      const cheer = Math.sin(time * 0.02) * 2.2;
      const tipX = hx + sideSign * 14 + cheer * 0.5;
      const tipY = hy - 26 + cheer * 0.3;
      const ctrlX = hx + sideSign * 8;
      const ctrlY = hy - 14;
      return {
        handle: { x: hx, y: hy },
        ctrl: { x: ctrlX, y: ctrlY },
        tip: { x: tipX, y: tipY },
      };
    }

    // Pha 3 & 4: Chờ & Giật cá — ngọn cần uốn cong parabol kịch tính theo lực kéo + nhịp cá vùng vẫy!
    const restTipX = hx + (verticalCast ? (isChibi ? sideSign * 17 : 17) : dx * rodLen * 0.85);
    const restTipY = hy + (verticalCast ? dy * 5 - 16 : dy * rodLen * 0.38 - 17);

    const bobX = g ? g.bobber.x : restTipX;
    const bobY = g ? g.bobber.y : restTipY + 14;
    const toBobX = bobX - restTipX;
    const toBobY = bobY - restTipY;
    const toBobLen = Math.hypot(toBobX, toBobY) || 1;
    const tugPulse = g?.biteActive ? Math.sin(time * 0.024) * (1.5 + tension * 3.8) : 0;
    const bend = tension * 16.5 + 1.4 + Math.max(0, tugPulse);
    const wobble =
      g?.biteActive || tension > 0.18
        ? Math.sin(time * 0.048) * (1.4 + tension * 3.1) + Math.cos(time * 0.021) * tension * 1.4
        : Math.sin(time * 0.0036) * 0.45;

    const tipX = restTipX + (toBobX / toBobLen) * bend + (-dy) * wobble * 0.55;
    const tipY = restTipY + (toBobY / toBobLen) * bend * 0.88 + Math.abs(wobble) * 0.45;

    const ctrlX = hx + (restTipX - hx) * 0.62 + (tipX - restTipX) * 0.24;
    const ctrlY = hy + (restTipY - hy) * 0.68 - 4.8 + tension * 2.8;

    return {
      handle: { x: hx, y: hy },
      ctrl: { x: ctrlX, y: ctrlY },
      tip: { x: tipX, y: tipY },
    };
  }

  private evalQuad(p0: { x: number; y: number }, p1: { x: number; y: number }, p2: { x: number; y: number }, t: number) {
    const mt = 1 - t;
    return {
      x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
      y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
    };
  }

  private updateFishing(time: number, delta: number) {
    const g = this.fishGear;
    if (!g) return;
    const clampedDelta = Math.min(50, Math.max(0, delta));
    const dt = clampedDelta / 1000;
    g.phaseElapsed += clampedDelta;

    // Chuyển pha quăng cần 100% đồng bộ theo từng khung hình (chạy mượt kể cả khi FishingGame đang bật pause!)
    if (g.phase === 'windup' && g.phaseElapsed >= g.phaseDur) {
      g.phase = 'whip';
      g.phaseStart = time;
      g.phaseElapsed = 0;
      g.phaseDur = 360;
      this.setHeroChibiFrame('cast_fwd');
      const whipTip = this.computeBezierRod(time).tip;
      g.flightStart = { x: whipTip.x, y: whipTip.y };
      g.trailStep = 0;
      const swoosh = this.add.image(whipTip.x, whipTip.y, 'spark').setTint(0xe0f7ff).setScale(0.95).setAlpha(0.85).setDepth(99002);
      this.tweens.add({ targets: swoosh, scale: 0.15, alpha: 0, duration: 220, onComplete: () => swoosh.destroy() });
    } else if (g.phase === 'whip') {
      const k = Phaser.Math.Clamp(g.phaseElapsed / Math.max(1, g.phaseDur), 0, 1);
      const ease = Math.sin(k * Math.PI * 0.5);
      const bx = g.flightStart.x + (g.baseTarget.x - g.flightStart.x) * ease;
      const by = g.flightStart.y + (g.baseTarget.y - g.flightStart.y) * ease - Math.sin(k * Math.PI) * (28 + g.castPower * 8);
      g.bobber.setPosition(bx, by).setAngle((1 - k) * 42);
      if (++g.trailStep % 3 === 0 && k > 0.08 && k < 0.94) {
        const drop = this.add
          .image(bx, by, g.trailStep % 6 === 0 ? 'spark' : 'puff')
          .setTint(0xe0faff)
          .setScale(g.trailStep % 6 === 0 ? 0.38 : 0.24)
          .setAlpha(0.75)
          .setDepth(98999);
        this.tweens.add({ targets: drop, y: drop.y + 4, alpha: 0, scale: 0.06, duration: 240, onComplete: () => drop.destroy() });
      }
      if (k >= 1) {
        g.landed = true;
        g.phase = 'wait';
        g.phaseStart = time;
        g.phaseElapsed = 0;
        if (this.facing === 'up') this.player.setFlipX(false);
        this.playHeroChibiAnim(this.facing === 'up' ? 'idle_up' : 'idle');
        g.bobber.setPosition(g.baseTarget.x, g.baseTarget.y).setAngle(0);
        this.splash(g.baseTarget.x, g.baseTarget.y, 10);
        this.waterBurstRings(g.baseTarget.x, g.baseTarget.y, 3);
        g.ripple.setAlpha(0.88).setPosition(g.baseTarget.x, g.baseTarget.y + 3);
        this.tweens.add({ targets: g.ripple, scale: { from: 0.45, to: 1.65 }, alpha: { from: 0.88, to: 0 }, duration: 1350, repeat: -1 });
        this.tweens.add({ targets: g.bobber, y: { from: g.baseTarget.y, to: g.baseTarget.y + 1.6 }, duration: 920, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    }

    // Cập nhật tư thế & hoạt ảnh Chibi ngay trong updateFishing (để luôn nghiêng/kéo/ăn mừng mượt dù scene đang paused!)
    this.updateHeroFishingPose(time, g);

    // Làm mượt sức căng & vòng quay máy câu
    g.tension += (g.targetTension - g.tension) * Math.min(1, dt * 11);
    if (!g.biteActive && g.targetTension > 0.01) {
      g.targetTension = Math.max(0, g.targetTension - dt * 0.9);
    }
    const spinRate = g.biteActive ? 6 + g.tension * 18 : g.tension * 10;
    g.reelAngle += dt * spinRate;

    // Âm thanh lẫy quay & dây căng chân thật khi giằng co
    if (g.biteActive && g.tension > 0.2 && time > g.lastReelSfx + Math.max(75, 220 - g.tension * 130)) {
      g.lastReelSfx = time;
      sfx.reelClick(g.tension);
    }
    if (g.tension > 0.78 && time > g.lastStressSfx + 320) {
      g.lastStressSfx = time;
      sfx.lineStress();
    }

    const state = game();
    const rodStyle = ROD_STYLE[state.fishingGear.rod] ?? ROD_STYLE.rod_bamboo;
    const reelDef = REEL_BY_ID[state.fishingGear.reel ?? 'reel_wood'] ?? REEL_BY_ID.reel_wood;

    const { handle, ctrl, tip } = this.computeBezierRod(time);
    const rg = g.rodGfx;
    rg.clear();
    rg.setDepth(this.player.depth + (g.dir[1] < -0.5 ? -0.4 : 2.2));

    const pts: { x: number; y: number }[] = [];
    const SEGS = 14;
    for (let i = 0; i <= SEGS; i++) pts.push(this.evalQuad(handle, ctrl, tip, i / SEGS));

    // 1. Viền tối bên ngoài thân cần tạo độ nổi khối sắc nét
    for (let i = 0; i < SEGS; i++) {
      const w = 3.2 - (i / SEGS) * 1.8;
      rg.lineStyle(w + 1.2, 0x1a120a, 0.85);
      rg.beginPath();
      rg.moveTo(pts[i].x, pts[i].y);
      rg.lineTo(pts[i + 1].x, pts[i + 1].y);
      rg.strokePath();
    }

    // 2. Cán cầm & thân cần chuyển sắc theo ROD_STYLE
    const handleCol = hexToInt(rodStyle.handle, 0x8a5a2e);
    const accentCol = hexToInt(rodStyle.handleAccent ?? rodStyle.shaft[0], 0xe8c088);
    const shaftA = hexToInt(rodStyle.shaft[0], 0x9ac850);
    const shaftB = hexToInt(rodStyle.shaft[1], 0x76a830);
    const guideCol = hexToInt(rodStyle.guide, 0xf8fafc);

    for (let i = 0; i < SEGS; i++) {
      const t = i / SEGS;
      const w = 2.8 - t * 1.65;
      const col = i < 3 ? (i === 2 ? accentCol : handleCol) : i % 2 === 0 ? shaftA : shaftB;
      rg.lineStyle(w, col, 1);
      rg.beginPath();
      rg.moveTo(pts[i].x, pts[i].y);
      rg.lineTo(pts[i + 1].x, pts[i + 1].y);
      rg.strokePath();
    }

    // 3. Khoen dẫn cước dọc thân cần
    for (const idx of [6, 10, 13]) {
      rg.fillStyle(guideCol, 0.95);
      rg.fillCircle(pts[idx].x, pts[idx].y + 1.1, 0.85);
    }

    // 4. Máy câu spinning quay sống động gắn gần chuôi cần (màu khớp REEL_BY_ID!)
    const reelPt = pts[3];
    const rx = reelPt.x + (g.dir[0] >= 0 ? 1.5 : -1.5);
    const ry = reelPt.y + 2.4;
    if (reelDef.glowColor) {
      rg.fillStyle(hexToInt(reelDef.glowColor), 0.25 + Math.sin(time * 0.008) * 0.1);
      rg.fillCircle(rx, ry, 4.6);
    }
    rg.fillStyle(hexToInt(reelDef.bodyColor, 0x8b5a2b), 1);
    rg.fillCircle(rx, ry, 2.5);
    rg.lineStyle(0.7, 0x1a120a, 0.9);
    rg.strokeCircle(rx, ry, 2.5);
    rg.fillStyle(hexToInt(reelDef.spoolColor, 0xd4a373), 1);
    rg.fillCircle(rx, ry, 1.35);
    // Tay quay máy câu xoay thật theo reelAngle
    const cx = rx + Math.cos(g.reelAngle) * 2.8;
    const cy = ry + Math.sin(g.reelAngle) * 2.8;
    rg.lineStyle(0.95, hexToInt(reelDef.crankColor, 0xf8fafc), 1);
    rg.beginPath();
    rg.moveTo(rx, ry);
    rg.lineTo(cx, cy);
    rg.strokePath();
    rg.fillStyle(hexToInt(reelDef.accentColor, 0xffffff), 1);
    rg.fillCircle(cx, cy, 0.85);

    // 5. Ngọc / huy hiệu đầu cần phát sáng (nếu cần hiếm có tipColor)
    if (rodStyle.tipColor || rodStyle.tip) {
      const tc = hexToInt(rodStyle.tipColor ?? rodStyle.shaft[0], 0xfef08a);
      rg.fillStyle(tc, 0.95);
      rg.fillCircle(tip.x, tip.y, 1.7);
      rg.fillStyle(0xffffff, 0.9);
      rg.fillCircle(tip.x - 0.3, tip.y - 0.3, 0.65);
    }

    // 5b. Bàn tay Chibi ôm khít chuôi cần ngay tại khớp tay (0 khoảng hở; giấu sau lưng khi quay lên)
    if (this.isChibiPlayer() && !(g.phase === 'wait' && this.facing === 'up')) {
      const skinCol = this.getHeroHandSkin();
      rg.fillStyle(skinCol, 1);
      rg.fillCircle(handle.x, handle.y, 1.55);
      rg.lineStyle(0.6, 0x4a2b20, 0.9);
      rg.strokeCircle(handle.x, handle.y, 1.55);
    }

    // Trong Pha 1 (wind-up), phao đung đưa ngay dưới ngọn cần đang kéo lấy đà
    const b = g.bobber;
    if (g.phase === 'windup') {
      b.setPosition(tip.x + Math.sin(time * 0.015) * 1.4, tip.y + 6.5).setAngle(Math.sin(time * 0.015) * 14);
    }

    // Trong Pha 4 (reel), tạo bọt sóng & tia nước bắn tung tóe liên tục quanh phao theo sức giằng co!
    if (g.phase === 'reel' && g.landed && b.visible && time > g.lastFightSplash + Math.max(190, 480 - g.tension * 260)) {
      g.lastFightSplash = time;
      this.waterBurstRings(b.x, b.y, 1);
      this.splash(b.x, b.y, g.tension > 0.6 ? 4 : 2);
    }

    // 6. Dây câu động: võng mềm khi chờ → kéo thẳng, rung bần bật & đổi màu theo tension!
    const lg = g.lineGfx;
    lg.clear().setDepth(98998);

    if (g.phase === 'catch') {
      if (g.bobberGlow) g.bobberGlow.setAlpha(0);
      return;
    }

    let lineColor = 0xf8fafc;
    if (g.tension > 0.35 && g.tension <= 0.65) {
      lineColor = lerpColor(0xf8fafc, 0xfde047, (g.tension - 0.35) / 0.3);
    } else if (g.tension > 0.65 && g.tension <= 0.85) {
      lineColor = lerpColor(0xfde047, 0xfb923c, (g.tension - 0.65) / 0.2);
    } else if (g.tension > 0.85) {
      lineColor = lerpColor(0xfb923c, 0xef4444, (g.tension - 0.85) / 0.15);
    }

    const lineWidth = 0.65 + g.tension * 0.58;
    const sag = g.landed ? Math.max(0.35, (1 - g.tension * 0.92) * (6.2 + Math.sin(time / 320) * 1.3)) : 1.4;
    const vibAmp = g.tension > 0.45 ? (g.tension - 0.45) * 4.2 : 0;
    const ex = b.x;
    const ey = b.y - 4.5;
    const ldx = ex - tip.x;
    const ldy = ey - tip.y;
    const llen = Math.hypot(ldx, ldy) || 1;
    const nx = -ldy / llen;
    const ny = ldx / llen;

    lg.lineStyle(lineWidth, lineColor, 0.94);
    lg.beginPath();
    lg.moveTo(tip.x, tip.y);
    for (let i = 1; i <= 10; i++) {
      const k = i / 10;
      const vib = vibAmp > 0 ? Math.sin(time * 0.12 + k * Math.PI * 5) * vibAmp * Math.sin(k * Math.PI) : 0;
      lg.lineTo(tip.x + ldx * k + nx * vib, tip.y + ldy * k + Math.sin(k * Math.PI) * sag + ny * vib);
    }
    lg.strokePath();

    // Quầng sáng phao ban đêm (cho Phao Hoa Sen, Đèn Lồng, Pha Lê, Long Châu, Ngân Hà...)
    if (g.bobberGlow) {
      const nightBoost = this.nightNow ? 0.62 : 0.22;
      const pulse = 0.88 + 0.14 * Math.sin(time * 0.006);
      g.bobberGlow.setPosition(b.x, b.y).setAlpha(b.visible ? nightBoost * pulse : 0);
    }
    if (g.landed && b.visible) {
      g.ripple.setPosition(b.x, b.y + 3);
    }
  }

  private onFishFx(fx: FishFxEvent) {
    if (fx.type === 'cast') {
      this.doCastBobber(fx.power ?? 0.72);
      return;
    }
    if (fx.type === 'end') {
      this.cleanupFishGear();
      return;
    }
    const g = this.fishGear;
    if (!g) return;
    const b = g.bobber;
    const p = this.player;

    if (fx.type === 'nibble') {
      sfx.nibbleBloop();
      g.targetTension = Math.max(g.targetTension, 0.22);
      this.tweens.add({ targets: b, angle: { from: -16, to: 16 }, duration: 75, yoyo: true, repeat: 1, onComplete: () => b.setAngle(0) });
      this.waterBurstRings(b.x, b.y, 1);
      // Bóng cá gần nhất lao nhẹ tới rỉa phao
      const nearFish = this.closestFishShadow(b.x, b.y, 110);
      if (nearFish) {
        nearFish.x += (b.x - nearFish.x) * 0.55;
        nearFish.y += (b.y - nearFish.y) * 0.55;
      }
      return;
    }

    if (fx.type === 'bite') {
      g.windupTimer?.remove(false);
      g.windupTimer = null;
      g.flightTween?.stop();
      g.flightTween = null;
      if (!g.landed) {
        g.landed = true;
        b.setPosition(g.baseTarget.x, g.baseTarget.y).setAngle(0);
      }
      g.phase = 'reel';
      g.phaseStart = this.time.now;
      g.biteActive = true;
      g.targetTension = 0.56;
      this.playHeroChibiAnim('reel');
      this.tweens.killTweensOf(b);
      b.setY(b.y + 3.5);
      this.splash(b.x, b.y, 10);
      this.waterBurstRings(b.x, b.y, 3);
      this.floatText(b.x, b.y - 14, '❗', '#fde047', 13);
      this.tweens.add({ targets: b, x: b.x + 2.4, duration: 55, yoyo: true, repeat: -1 });
      this.cameras.main.shake(110, 0.0022);
      const hooked = this.closestFishShadow(b.x, b.y, 130);
      if (hooked) {
        hooked.state = 'hooked';
        g.hookedShadow = hooked;
      }
      this.pushRealtimeStateNow(true, false);
      return;
    }

    if (fx.type === 'tension') {
      g.biteActive = true;
      if (g.phase !== 'reel') {
        g.phase = 'reel';
        this.playHeroChibiAnim('reel');
      }
      if (typeof fx.tension === 'number') g.targetTension = Phaser.Math.Clamp(fx.tension, 0, 1);
      if (typeof fx.progress === 'number') {
        g.progress = Phaser.Math.Clamp(fx.progress, 0, 1);
        const pullK = g.progress * 0.52;
        const nx = g.baseTarget.x + (p.x - g.baseTarget.x) * pullK;
        const ny = g.baseTarget.y + (this.footY() - g.baseTarget.y) * pullK;
        if (this.isWater(Math.floor(nx / T), Math.floor(ny / T))) {
          b.x += (nx - b.x) * 0.25;
          b.y += (ny - b.y) * 0.25;
        }
        if (g.tension > 0.45 && Math.random() < 0.28) this.splash(b.x, b.y, 2);
      }
      return;
    }

    if (fx.type === 'hit') {
      g.biteActive = true;
      if (g.phase !== 'reel') {
        g.phase = 'reel';
        this.playHeroChibiAnim('reel');
      }
      g.targetTension = Math.min(1, Math.max(g.targetTension + 0.22, 0.68));
      this.splash(b.x, b.y, 5);
      this.waterBurstRings(b.x, b.y, 2);
      const nx = b.x + (p.x - b.x) * 0.16;
      const ny = b.y + (this.footY() - b.y) * 0.16;
      if (this.isWater(Math.floor(nx / T), Math.floor(ny / T))) {
        this.tweens.add({ targets: b, x: nx, y: ny, duration: 180 });
      }
      return;
    }

    if (fx.type === 'catch') {
      g.windupTimer?.remove(false);
      g.windupTimer = null;
      g.flightTween?.stop();
      g.flightTween = null;
      this.tweens.killTweensOf(b);
      if (!g.landed) {
        g.landed = true;
        b.setPosition(g.baseTarget.x, g.baseTarget.y);
      }
      g.phase = 'catch';
      g.phaseStart = this.time.now;
      g.biteActive = false;
      g.targetTension = 0.08;
      this.playHeroChibiAnim('idle');
      // Pha 5 — Nhân vật bật nhảy ăn mừng đầy phấn khích!
      this.celebrateStart = this.time.now;
      this.celebrateUntil = this.time.now + 960;
      if (this.activeCastHotspotId !== null) {
        this.consumeHotspot(this.activeCastHotspotId);
        this.activeCastHotspotId = null;
      }

      if (g.hookedShadow) {
        g.hookedShadow.state = 'hidden';
        g.hookedShadow.respawnAt = this.time.now + 4000;
        g.hookedShadow = null;
      }

      const rar = fx.rarity ?? 'common';
      const isSpecial = rar === 'epic' || rar === 'legendary' || rar === 'mythic';

      const haloCol = RARITY_HEX[rar] ?? 0xfde047;
      const sx = b.x;
      const sy = b.y;
      const halo = this.add
        .image(sx, sy, 'light')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(haloCol)
        .setScale(isSpecial ? 0.95 : 0.62)
        .setDepth(100000);
      const gleamFish = this.add
        .image(sx, sy, 'jumpfish')
        .setTint(isSpecial ? haloCol : 0xe0f7ff)
        .setScale(isSpecial ? 1.25 : 1.0)
        .setAlpha(0.75)
        .setDepth(100000);
      const fish = this.add
        .text(sx, sy, fx.emoji ?? '🐟', { fontSize: isSpecial ? '15px' : '12px', resolution: 4 })
        .setOrigin(0.5)
        .setDepth(100001);

      this.splash(sx, sy, isSpecial ? 15 : 10);
      this.waterBurstRings(sx, sy, 3);
      const catchY = this.isChibiPlayer() ? p.y - 25 : p.y - 12;
      const sparkY = this.isChibiPlayer() ? p.y - 21 : p.y - 10;
      let arcStep = 0;
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 700,
        ease: 'Sine.easeInOut',
        onUpdate: (tw) => {
          const k = tw.getValue() ?? 0;
          const fxX = sx + (p.x - sx) * k;
          const fxY = sy + (catchY - sy) * k - Math.sin(k * Math.PI) * 34;
          fish.setPosition(fxX, fxY).setAngle(k * 360);
          gleamFish.setPosition(fxX, fxY).setAngle(k * 360).setAlpha(0.75 * (1 - k * 0.4));
          halo.setPosition(fxX, fxY).setAlpha(1 - k * 0.3);
          if (++arcStep % 3 === 0) {
            const tr = this.add
              .image(fxX, fxY, 'spark')
              .setTint(arcStep % 6 === 0 ? 0xfde047 : 0xa5f3fc)
              .setScale(0.45)
              .setAlpha(0.9)
              .setDepth(99999);
            this.tweens.add({ targets: tr, y: tr.y + 6, alpha: 0, scale: 0.1, duration: 320, onComplete: () => tr.destroy() });
          }
        },
        onComplete: () => {
          // Mưa sao vàng lấp lánh + Khoe Cá Phấn Khích trên đầu nhân vật (Webfishing-style Show-Off!)
          this.sparkles(p.x, sparkY, isSpecial ? 16 : 9, 0xfde047);
          if (isSpecial) this.sparkles(p.x, sparkY - 4, 10, haloCol);
          fish.setAngle(0).setScale(isSpecial ? 1.25 : 1.05);
          this.tweens.add({
            targets: [fish, gleamFish, halo],
            y: fish.y - (isSpecial ? 10 : 7),
            duration: isSpecial ? 1550 : 750,
            ease: 'Sine.easeOut',
            onComplete: () => {
              this.tweens.add({
                targets: [fish, gleamFish, halo],
                y: fish.y - 8,
                alpha: 0,
                duration: 420,
                onComplete: () => {
                  fish.destroy();
                  gleamFish.destroy();
                  halo.destroy();
                },
              });
            },
          });
        },
      });
      b.setVisible(false);
      return;
    }

    if (fx.type === 'lose') {
      this.tweens.killTweensOf(b);
      if (this.facing === 'up') p.setFlipX(false);
      this.playHeroChibiAnim(this.facing === 'up' ? 'idle_up' : 'idle');
      if (g.hookedShadow) {
        g.hookedShadow.state = 'flee';
        g.hookedShadow.angle = Math.atan2(g.hookedShadow.y - p.y, g.hookedShadow.x - p.x);
        g.hookedShadow.pauseUntil = this.time.now + 1800;
        g.hookedShadow = null;
      }
      this.splash(b.x, b.y, 6);
      // Thu dây & phao NGAY LẬP TỨC khi cá sổng để không bao giờ còn phao nổi trôi trên mặt hồ!
      this.cleanupFishGear();
    }
  }

  private closestFishShadow(x: number, y: number, maxD: number): FishShadow | null {
    let best: FishShadow | null = null;
    let bd = maxD;
    for (const f of this.fishShadows) {
      if (f.state === 'hidden' || f.state === 'flee') continue;
      const d = Math.hypot(f.x - x, f.y - y);
      if (d < bd) {
        bd = d;
        best = f;
      }
    }
    return best;
  }

  // ---------------- Hiệu ứng hạt nước, bọt, sao lấp lánh

  private waterBurstRings(x: number, y: number, count: number) {
    for (let i = 0; i < count; i++) {
      const rp = this.add
        .image(x, y + 2, 'ripple')
        .setTint(i % 2 === 0 ? 0xffffff : 0x67e8f9)
        .setDepth(y - 1)
        .setScale(0.32)
        .setAlpha(0.92);
      this.tweens.add({
        targets: rp,
        scale: 1.55 + i * 0.48,
        alpha: 0,
        duration: 640 + i * 160,
        delay: i * 105,
        onComplete: () => rp.destroy(),
      });
    }
  }

  /** Bụi bước chân & tia lấp lánh thích ứng theo từng chất liệu đất và thế giới (cát, băng, gỗ cầu, hoàng hôn, tinh vân) */
  private emitFootstepDust(x: number, y: number, vx: number, sprinting = false) {
    const tx = Math.floor(x / T);
    const ty = Math.floor(y / T);
    const tile = this.m.ground[ty]?.[tx] ?? TILE.GRASS;
    const mapId = this.currentMapId;
    let tint = 0xf1f5f9;
    let accentGlint = 0;

    if (mapId === 'sunset_mirage') {
      tint = tile === TILE.DOCK || tile === TILE.DOCK_EDGE ? 0xfed7aa : 0xfecdd3;
      accentGlint = 0xfef08a;
    } else if (mapId === 'starfall_abyss') {
      tint = 0xc4b5fd;
      accentGlint = 0x67e8f9;
    } else if (mapId === 'aurora_fjord' || tile === TILE.SNOW || tile === TILE.SNOW2 || tile === TILE.ICE || tile === TILE.ICE2) {
      tint = 0xe0f2fe;
      accentGlint = 0xffffff;
    } else if (tile === TILE.SAND || tile === TILE.SAND2) {
      tint = 0xfef3c7;
    } else if (tile === TILE.PATH || tile === TILE.PLAZA) {
      tint = 0xfef9c3;
    } else if (tile === TILE.DOCK || tile === TILE.DOCK_EDGE) {
      tint = 0xfde68a;
    } else if (tile === TILE.GRASS || tile === TILE.GRASS2) {
      tint = 0xdcfce7;
    }

    const dirBack = vx < -4 ? 1 : vx > 4 ? -1 : Math.random() < 0.5 ? -1 : 1;
    const count = sprinting ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const puff = this.add
        .image(x + Phaser.Math.Between(-2, 2), y + Phaser.Math.Between(-1, 1), 'puff')
        .setTint(tint)
        .setScale((sprinting ? 0.28 : 0.24) + i * 0.07)
        .setAlpha(sprinting ? 0.56 : 0.44)
        .setDepth(y - 0.5);
      this.tweens.add({
        targets: puff,
        x: puff.x + dirBack * ((sprinting ? 5.2 : 3.5) + i * 2.4),
        y: puff.y - ((sprinting ? 3.5 : 2.6) + i * 1.5),
        scale: (sprinting ? 0.62 : 0.5) + i * 0.14,
        alpha: 0,
        duration: 300 + i * 65,
        ease: 'Quad.easeOut',
        onComplete: () => puff.destroy(),
      });
    }

    // Lấp lánh đặc trưng địa hình băng / hoàng hôn / tinh vân sao băng
    if (accentGlint && (sprinting || Math.random() < 0.65)) {
      const texKey = this.textures.exists('star_mote') ? 'star_mote' : 'spark';
      const gl = this.add
        .image(x + Phaser.Math.Between(-3, 3), y - 1, texKey)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(accentGlint)
        .setScale(sprinting ? 0.42 : 0.3)
        .setAlpha(0.85)
        .setDepth(y + 0.5);
      this.tweens.add({
        targets: gl,
        x: gl.x + dirBack * 4,
        y: gl.y - Phaser.Math.Between(5, 10),
        scale: 0.05,
        alpha: 0,
        duration: 420,
        ease: 'Cubic.easeOut',
        onComplete: () => gl.destroy(),
      });
    }

    // Gợn nước nhẹ khi chạy nhanh trên ván cầu gỗ ẩm
    if (sprinting && (tile === TILE.DOCK || tile === TILE.DOCK_EDGE)) {
      const rp = this.add.image(x, y + 1, 'ripple').setTint(0xe0faff).setScale(0.22).setAlpha(0.32).setDepth(y - 0.6);
      this.tweens.add({ targets: rp, scale: 0.72, alpha: 0, duration: 360, onComplete: () => rp.destroy() });
    }

    // Vệt gió nhẹ dưới gót chân khi Cozy Sprint (Shift / bấm đúp)
    if (sprinting && this.textures.exists('speed_streak') && this.time.now > this.lastSpeedStreakAt + 135) {
      this.lastSpeedStreakAt = this.time.now;
      const streak = this.add
        .image(x + dirBack * 4, y - 3, 'speed_streak')
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(accentGlint || 0xe0f7ff)
        .setScale(0.75, 0.7)
        .setAlpha(0.62)
        .setDepth(y - 0.3);
      this.tweens.add({
        targets: streak,
        x: streak.x + dirBack * 12,
        scaleX: 0.2,
        alpha: 0,
        duration: 240,
        ease: 'Quad.easeOut',
        onComplete: () => streak.destroy(),
      });
    }
  }

  private splash(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const d = this.add.image(x, y, 'puff').setTint(0xd8f3ff).setScale(0.45).setDepth(99001);
      this.tweens.add({
        targets: d,
        x: x + Phaser.Math.Between(-11, 11),
        y: y - Phaser.Math.Between(5, 16),
        alpha: 0,
        scale: 0.15,
        duration: 440,
        ease: 'Quad.easeOut',
        onComplete: () => d.destroy(),
      });
    }
  }

  floatText(x: number, y: number, text: string, color: string, size = 8) {
    const t = this.add
      .text(x, y, text, { fontFamily: TEXT_FONT, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#1a1208', strokeThickness: 2, resolution: 4 })
      .setOrigin(0.5)
      .setDepth(100001);
    this.tweens.add({ targets: t, y: y - 16, alpha: { from: 1, to: 0 }, duration: 960, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
  }

  puffs(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const p = this.add.image(x, y, 'puff').setDepth(y + 20).setAlpha(0.75);
      this.tweens.add({
        targets: p,
        x: x + Phaser.Math.Between(-12, 12),
        y: y + Phaser.Math.Between(-12, 4),
        alpha: 0,
        scale: { from: 0.55, to: 1.35 },
        duration: Phaser.Math.Between(300, 520),
        onComplete: () => p.destroy(),
      });
    }
  }

  private sparkles(x: number, y: number, count = 6, tint = 0xfef08a) {
    for (let i = 0; i < count; i++) {
      const s = this.add
        .image(x + Phaser.Math.Between(-12, 12), y + Phaser.Math.Between(-10, 8), 'spark')
        .setTint(tint)
        .setDepth(100000);
      this.tweens.add({ targets: s, y: s.y - 12, alpha: 0, angle: 90, duration: 640, delay: i * 50, onComplete: () => s.destroy() });
    }
  }

  // ---------------- Khí quyển 4 mùa, Hoàng hôn vàng, Đêm trăng, Hải Đăng & Đom Đóm

  private createAtmosphere() {
    this.tintRect = this.add.rectangle(0, 0, 64, 64, 0xff8a3d, 0).setOrigin(0, 0).setDepth(89998).setVisible(false);
    this.nightRect = this.add.rectangle(0, 0, 64, 64, 0x0c1638, 0).setOrigin(0, 0).setDepth(90000).setVisible(false);
    this.auroraCurtainGfx = this.add.graphics().setDepth(90002).setBlendMode(Phaser.BlendModes.ADD);
    this.lighthouseBeamGfx = this.add.graphics().setDepth(90003).setBlendMode(Phaser.BlendModes.ADD);

    this.rain = this.add
      .particles(0, 0, 'rain', {
        x: { min: -60, max: 1180 },
        y: { min: -40, max: 0 },
        speedY: { min: 240, max: 300 },
        speedX: { min: -55, max: -38 },
        lifespan: 1850,
        quantity: 4,
        frequency: 24,
        emitting: false,
      })
      .setDepth(95000);

    this.fireflies = this.add
      .particles(0, 0, 'firefly', {
        x: { min: -360, max: 360 },
        y: { min: -230, max: 230 },
        speed: { min: 3, max: 10 },
        lifespan: 3400,
        alpha: { start: 0.95, end: 0 },
        scale: { start: 0.7, end: 1.2 },
        frequency: 130,
        blendMode: 'ADD',
        emitting: false,
      })
      .setDepth(95001);

    // Cánh anh đào rơi nhẹ đặc trưng quanh Vùng 2 (Đầm Sen Cổ Thụ)
    this.zonePetals = this.add
      .particles(0, 0, 'petal', {
        x: { min: -340, max: 340 },
        y: { min: -220, max: -40 },
        speedY: { min: 11, max: 22 },
        speedX: { min: 6, max: 18 },
        rotate: { min: 0, max: 360 },
        scale: { min: 0.45, max: 0.8 },
        lifespan: 7200,
        alpha: { start: 0.78, end: 0.12 },
        frequency: 200,
        emitting: false,
      })
      .setDepth(95002);

    // Tuyết nhẹ rơi quanh Vùng 6 (Thác Băng Cực Phong — chỉ hoạt động trên bản đồ 'lake')
    this.zoneSnow = this.add
      .particles(0, 0, 'snowflake', {
        x: { min: -340, max: 340 },
        y: { min: -220, max: -40 },
        speedY: { min: 14, max: 28 },
        speedX: { min: -10, max: 6 },
        scale: { min: 0.22, max: 0.48 },
        lifespan: 6400,
        alpha: { start: 0.58, end: 0.08 },
        frequency: 145,
        emitting: false,
      })
      .setDepth(95002);

    // Khí quyển nhiệt đới đặc trưng của Quần Đảo San Hô Hoàng Hôn ('coral_island'):
    // Nắng biển lấp lánh vàng ấm, cánh hoa dâm bụt quanh Resort & đom đóm ngọc-tím quanh Đền Ngọc Trai!
    if (this.currentMapId === 'coral_island') {
      this.coralSparkles = this.add
        .particles(0, 0, 'spark', {
          x: { min: -340, max: 340 },
          y: { min: -210, max: 210 },
          speedY: { min: -8, max: 4 },
          speedX: { min: -6, max: 8 },
          scale: { start: 0.46, end: 0 },
          alpha: { start: 0.72, end: 0 },
          tint: [0xfde047, 0xfef08a, 0xfdba74],
          blendMode: 'ADD',
          lifespan: 1700,
          frequency: 115,
          emitting: false,
        })
        .setDepth(95002);

      this.coralHibiscus = this.add
        .particles(0, 0, 'petal', {
          x: { min: -240, max: 240 },
          y: { min: -190, max: 30 },
          speedY: { min: 9, max: 20 },
          speedX: { min: 10, max: 24 },
          rotate: { min: 0, max: 360 },
          scale: { min: 0.46, max: 0.84 },
          alpha: { start: 0.84, end: 0.14 },
          tint: [0xfb7185, 0xf43f5e, 0xfb923c, 0xfbbf24],
          lifespan: 6800,
          frequency: 210,
          emitting: false,
        })
        .setDepth(95002);

      // Tàn lửa dung nham bay nhẹ trong khí quyển Vùng 10 (Hố Sâu Núi Lửa Biển)
      this.coralEmbers = this.add
        .particles(0, 0, 'ember', {
          x: { min: -300, max: 300 },
          y: { min: -160, max: 200 },
          speedY: { min: -22, max: -8 },
          speedX: { min: -10, max: 12 },
          scale: { start: 0.52, end: 0 },
          alpha: { start: 0.85, end: 0 },
          tint: [0xfb7185, 0xf97316, 0xfde047],
          blendMode: 'ADD',
          lifespan: 2600,
          frequency: 140,
          emitting: false,
        })
        .setDepth(95002);

      this.shrineFireflies = this.pearlShrinePoints.map(([sx, sy]) =>
        this.add
          .particles(sx, sy, 'firefly', {
            x: { min: -105, max: 105 },
            y: { min: -85, max: 65 },
            speed: { min: 4, max: 12 },
            lifespan: 3600,
            alpha: { start: 0.95, end: 0 },
            scale: { start: 0.65, end: 1.25 },
            tint: [0x2dd4bf, 0x67e8f9, 0xc084fc, 0xe879f9],
            frequency: 140,
            blendMode: 'ADD',
            emitting: true,
          })
          .setDepth(95001),
      );
    }

    // Khí quyển lễ hội hoa đăng đặc trưng của Cổ Trấn Hoa Đăng Ven Sông ('lantern_town'):
    // Tia sáng hoa đăng & đom đóm vàng hổ phách bay dọc kênh sông + cánh hoa giấy/anh đào hồng quanh Phố Cổ, Đảo Hoa Sen & Cổ Tự!
    if ((this.m.info.id as string) === 'lantern_town') {
      this.lanternSparks = this.add
        .particles(0, 0, 'firefly', {
          x: { min: -360, max: 360 },
          y: { min: -220, max: 220 },
          speedX: { min: -10, max: 14 },
          speedY: { min: -16, max: -4 },
          lifespan: 4200,
          alpha: { start: 0.92, end: 0 },
          scale: { start: 0.58, end: 1.15 },
          tint: [0xfef08a, 0xfbbf24, 0xfb923c, 0xfde047],
          frequency: 105,
          blendMode: 'ADD',
          emitting: false,
        })
        .setDepth(95001);

      this.lanternPetals = this.add
        .particles(0, 0, 'petal', {
          x: { min: -260, max: 260 },
          y: { min: -195, max: 35 },
          speedY: { min: 9, max: 19 },
          speedX: { min: 8, max: 20 },
          rotate: { min: 0, max: 360 },
          scale: { min: 0.44, max: 0.8 },
          alpha: { start: 0.82, end: 0.14 },
          tint: [0xf472b6, 0xf9a8d4, 0xfb7185, 0xfda4af, 0xe879f9],
          lifespan: 7000,
          frequency: 195,
          emitting: false,
        })
        .setDepth(95002);

      // Lá trúc xanh & sương bảng lảng đặc trưng Vùng 12 (Rừng Trúc Sương Mù)
      this.bambooLeaves = this.add
        .particles(0, 0, 'bamboo_leaf', {
          x: { min: -280, max: 280 },
          y: { min: -190, max: 20 },
          speedY: { min: 10, max: 20 },
          speedX: { min: 10, max: 24 },
          rotate: { min: -40, max: 160 },
          scale: { min: 0.55, max: 0.95 },
          alpha: { start: 0.82, end: 0.12 },
          tint: [0x34d399, 0x6ee7b7, 0xa7f3d0],
          lifespan: 6600,
          frequency: 210,
          emitting: false,
        })
        .setDepth(95002);

      this.bambooMist = this.add
        .particles(0, 0, 'puff', {
          x: { min: -280, max: 280 },
          y: { min: -140, max: 160 },
          speedY: { min: -5, max: 2 },
          speedX: { min: 4, max: 12 },
          scale: { start: 1.0, end: 2.5 },
          alpha: { start: 0.16, end: 0 },
          tint: [0xd1fae5, 0xecfdf5, 0xa7f3d0],
          lifespan: 4200,
          frequency: 340,
          emitting: false,
        })
        .setDepth(94990);

      // Hạt ánh trăng & tia đèn hoa đăng trôi trên Vùng 14 (Sông Ngân Hà Hoa Đăng)
      this.lanternBayMotes = this.add
        .particles(0, 0, 'spark', {
          x: { min: -300, max: 300 },
          y: { min: -180, max: 180 },
          speedY: { min: -11, max: -3 },
          speedX: { min: -5, max: 8 },
          scale: { start: 0.48, end: 0 },
          alpha: { start: 0.85, end: 0 },
          tint: [0xfde047, 0xfbbf24, 0xc7d2fe, 0xffffff],
          blendMode: 'ADD',
          lifespan: 2400,
          frequency: 130,
          emitting: false,
        })
        .setDepth(95002);

      this.pagodaFireflies = this.lanternPagodaPoints.map(([sx, sy]) =>
        this.add
          .particles(sx, sy, 'firefly', {
            x: { min: -115, max: 115 },
            y: { min: -90, max: 70 },
            speed: { min: 4, max: 12 },
            lifespan: 3800,
            alpha: { start: 0.95, end: 0 },
            scale: { start: 0.62, end: 1.2 },
            tint: [0xfde047, 0xfbbf24, 0xfb923c, 0xfef08a],
            frequency: 135,
            blendMode: 'ADD',
            emitting: true,
          })
          .setDepth(95001),
      );
    }

    // Khí quyển Bắc Cực kỳ ảo của Vịnh Cực Quang Bắc Cực ('aurora_fjord'):
    // Bông tuyết trắng rơi mềm khắp vịnh băng + hạt ánh sáng Cực Quang xanh ngọc lục bảo, lam băng & tím oải hương lơ lửng trên mặt nước!
    if ((this.m.info.id as string) === 'aurora_fjord') {
      this.auroraSnow = this.add
        .particles(0, 0, 'snowflake', {
          x: { min: -440, max: 440 },
          y: { min: -260, max: -20 },
          speedY: { min: 14, max: 28 },
          speedX: { min: -14, max: 8 },
          rotate: { min: 0, max: 360 },
          scale: { min: 0.24, max: 0.54 },
          alpha: { start: 0.72, end: 0.08 },
          tint: [0xffffff, 0xe0f2fe, 0xf0f9ff],
          lifespan: 6800,
          frequency: 95,
          emitting: false,
        })
        .setDepth(95002);

      // Mưa tuyết dày Bắc Cực thay thế hoàn toàn mưa nước khi thời tiết đổi bão trên aurora_fjord
      this.auroraBlizzard = this.add
        .particles(0, 0, 'snowflake', {
          x: { min: -460, max: 460 },
          y: { min: -260, max: -20 },
          speedY: { min: 36, max: 64 },
          speedX: { min: -38, max: -16 },
          scale: { min: 0.28, max: 0.62 },
          alpha: { start: 0.82, end: 0.1 },
          tint: [0xffffff, 0xe0f2fe, 0xbae6fd],
          lifespan: 4400,
          quantity: 2,
          frequency: 55,
          emitting: false,
        })
        .setDepth(95002);

      this.auroraSparkles = this.add
        .particles(0, 0, 'firefly', {
          x: { min: -380, max: 380 },
          y: { min: -230, max: 230 },
          speedX: { min: -8, max: 12 },
          speedY: { min: -14, max: -3 },
          scale: { start: 0.65, end: 1.35 },
          alpha: { start: 0.9, end: 0 },
          tint: [0x34d399, 0x38bdf8, 0xa78bfa],
          blendMode: 'ADD',
          lifespan: 4600,
          frequency: 95,
          emitting: false,
        })
        .setDepth(95001);

      this.auroraRibbons = this.add
        .particles(0, 0, 'spark', {
          x: { min: -360, max: 360 },
          y: { min: -210, max: 210 },
          speedX: { min: -6, max: 10 },
          speedY: { min: -10, max: 4 },
          scale: { start: 0.52, end: 0 },
          alpha: { start: 0.78, end: 0 },
          tint: [0x34d399, 0x38bdf8, 0xa78bfa],
          blendMode: 'ADD',
          lifespan: 2400,
          frequency: 125,
          emitting: false,
        })
        .setDepth(95002);

      this.onsenAuroraMotes = this.auroraOnsenPoints.map(([sx, sy]) =>
        this.add
          .particles(sx, sy, 'firefly', {
            x: { min: -105, max: 105 },
            y: { min: -85, max: 65 },
            speed: { min: 4, max: 11 },
            lifespan: 3800,
            alpha: { start: 0.92, end: 0 },
            scale: { start: 0.6, end: 1.2 },
            tint: [0x34d399, 0x38bdf8, 0xa78bfa, 0xfde68a],
            frequency: 145,
            blendMode: 'ADD',
            emitting: true,
          })
          .setDepth(95001),
      );
    }

    // Khí quyển hoàng hôn ảo ảnh đặc trưng của Đảo Ảo Ảnh Hoàng Hôn ('sunset_mirage'):
    if ((this.m.info.id as string) === 'sunset_mirage') {
      this.sunsetPetals = this.add
        .particles(0, 0, 'petal', {
          x: { min: -340, max: 340 },
          y: { min: -220, max: -150 },
          speedY: { min: 10, max: 22 },
          speedX: { min: 8, max: 20 },
          scale: { min: 0.42, max: 0.78 },
          alpha: { start: 0.84, end: 0.1 },
          tint: [0xfda4af, 0xfdba74, 0xfef08a, 0xfbcfe8],
          rotate: { min: 0, max: 360 },
          lifespan: 8200,
          frequency: 150,
          emitting: false,
        })
        .setDepth(95003);

      const moteTex = this.textures.exists('star_mote') ? 'star_mote' : 'spark';
      this.sunsetSparkles = this.add
        .particles(0, 0, moteTex, {
          x: { min: -340, max: 340 },
          y: { min: -210, max: 210 },
          speedY: { min: -8, max: -2 },
          speedX: { min: -5, max: 7 },
          scale: { start: 0.48, end: 0 },
          alpha: { start: 0.82, end: 0 },
          tint: [0xfef08a, 0xfdba74, 0xffffff],
          blendMode: 'ADD',
          lifespan: 2100,
          frequency: 115,
          emitting: false,
        })
        .setDepth(95002);
    }

    // Khí quyển tinh vân huyền ảo đặc trưng của Đầm Tinh Vân Sao Băng ('starfall_abyss'):
    if ((this.m.info.id as string) === 'starfall_abyss') {
      const moteTex = this.textures.exists('star_mote') ? 'star_mote' : 'spark';
      this.starfallMotes = this.add
        .particles(0, 0, moteTex, {
          x: { min: -360, max: 360 },
          y: { min: -220, max: 220 },
          speedY: { min: -12, max: -3 },
          speedX: { min: -6, max: 6 },
          scale: { start: 0.56, end: 0 },
          alpha: { start: 0.88, end: 0 },
          tint: [0x38bdf8, 0xa78bfa, 0xf472b6, 0xffffff],
          blendMode: 'ADD',
          lifespan: 2600,
          frequency: 95,
          emitting: false,
        })
        .setDepth(95003);

      this.starfallWisps = this.add
        .particles(0, 0, 'firefly', {
          x: { min: -340, max: 340 },
          y: { min: -200, max: 200 },
          speed: { min: 4, max: 11 },
          scale: { start: 0.52, end: 1.15 },
          alpha: { start: 0.86, end: 0 },
          tint: [0x67e8f9, 0xc084fc, 0xf472b6, 0xfef08a],
          blendMode: 'ADD',
          lifespan: 3400,
          frequency: 130,
          emitting: false,
        })
        .setDepth(95002);
    }

    const X = { min: -60, max: 1180 };
    const Y = { min: -40, max: 720 };
    this.seasonFx.petal = this.add
      .particles(0, 0, 'petal', { x: X, y: { min: -30, max: 0 }, speedY: { min: 12, max: 24 }, speedX: { min: 8, max: 20 }, scale: { min: 0.42, max: 0.78 }, lifespan: 9800, frequency: 190, rotate: { min: 0, max: 360 }, alpha: { start: 0.72, end: 0.18 }, emitting: false })
      .setDepth(95003);
    this.seasonFx.sparkle = this.add
      .particles(0, 0, 'spark', { x: X, y: Y, lifespan: 1500, frequency: 145, scale: { start: 0.5, end: 0 }, blendMode: 'ADD', tint: 0xfde047, alpha: { start: 0.65, end: 0 }, emitting: false })
      .setDepth(95003);
    this.seasonFx.leaf = this.add
      .particles(0, 0, 'leaf', { x: X, y: { min: -30, max: 0 }, speedY: { min: 14, max: 26 }, speedX: { min: 6, max: 18 }, scale: { min: 0.45, max: 0.8 }, lifespan: 9200, frequency: 185, rotate: { min: 0, max: 360 }, alpha: { start: 0.78, end: 0.2 }, emitting: false })
      .setDepth(95003);
    this.seasonFx.snow = this.add
      .particles(0, 0, 'snowflake', { x: X, y: { min: -30, max: 0 }, speedY: { min: 14, max: 30 }, speedX: { min: -10, max: 6 }, scale: { min: 0.2, max: 0.44 }, lifespan: 7200, frequency: 125, alpha: { start: 0.52, end: 0.1 }, emitting: false })
      .setDepth(95003);

    // 🍃 Gió thổi xiên (khi Gió Mạnh / Giông Bão)
    const windTex = this.textures.exists('spark') ? 'spark' : 'leaf';
    this.weatherWindFx = this.add
      .particles(0, 0, windTex, {
        x: { min: -380, max: 120 },
        y: { min: -240, max: 240 },
        speedX: { min: 145, max: 245 },
        speedY: { min: 22, max: 64 },
        scaleX: { start: 2.2, end: 0.5 },
        scaleY: { start: 0.35, end: 0.15 },
        alpha: { start: 0.42, end: 0 },
        tint: [0xe0f2fe, 0xa7f3d0, 0xffffff],
        lifespan: 1250,
        frequency: 75,
        emitting: false,
      })
      .setDepth(95003);

    // 🌫️ Màn sương mù dịu (khi Sương Mù / Giông Bão)
    this.weatherFogRect = this.add
      .rectangle(0, 0, 2400, 1600, 0xcbd5e1, 0)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(95005);

    // ⛈️ Tia chớp dịu từ xa (khi Giông Bão)
    this.stormFlashRect = this.add
      .rectangle(0, 0, 2400, 1600, 0xe0f2fe, 0)
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(95006);
  }

  /** Dựng hiệu ứng môi trường địa danh tự động theo dữ liệu thực tế từ map.ts (núi lửa V10, rừng trúc V12, đầm suối nóng V17, vực băng V18!) */
  private createWorldLandmarksFx() {
    const mapId = this.currentMapId;
    const { w, h } = this.m.info;

    const sampleWaterAnchors = (
      tileType: number,
      bounds: { x0: number; y0: number; x1: number; y1: number },
      minDistPx: number,
      maxCount: number,
    ): [number, number][] => {
      const pts: [number, number][] = [];
      for (let ty = Math.max(1, bounds.y0); ty <= Math.min(h - 2, bounds.y1); ty += 2) {
        for (let tx = Math.max(1, bounds.x0); tx <= Math.min(w - 2, bounds.x1); tx += 2) {
          if (waterBaseTile(this.m.ground[ty]?.[tx]) !== tileType) continue;
          if (!isWaterTile(this.m.ground[ty]?.[tx])) continue;
          const px = tx * T + 8;
          const py = ty * T + 8;
          if (pts.every(([ax, ay]) => Math.hypot(ax - px, ay - py) >= minDistPx)) {
            pts.push([px, py]);
            if (pts.length >= maxCount) return pts;
          }
        }
      }
      return pts;
    };

    if (mapId === 'coral_island') {
      // Vùng 10 (Hố Sâu Núi Lửa Biển): miệng phun thủy nhiệt sôi bọt, hơi nước & tia lửa dung nham!
      const z10 = ZONE_BY_ID[10]?.bounds ?? { x0: 20, y0: 32, x1: 60, y1: 51 };
      const vents: [number, number][] = [];
      for (const gl of this.m.glows) {
        if (gl.color === 0xfb7185 && gl.y >= z10.y0 * T) {
          if (vents.every(([vx, vy]) => Math.hypot(vx - gl.x, vy - gl.y) > 48)) {
            vents.push([gl.x, gl.y]);
          }
        }
      }
      const mistAnchors = sampleWaterAnchors(TILE.WATER_MIST, z10, 58, 4);
      for (const pt of mistAnchors) {
        if (vents.every(([vx, vy]) => Math.hypot(vx - pt[0], vy - pt[1]) > 48)) {
          vents.push(pt);
        }
      }
      this.volcanicVents = vents.slice(0, 4);
      for (const [vx, vy] of this.volcanicVents) {
        // Bọt khí thủy nhiệt nổi lên từ đáy miệng núi lửa
        this.add
          .particles(vx, vy, 'bubble', {
            x: { min: -22, max: 22 },
            y: { min: -12, max: 12 },
            speedY: { min: -14, max: -5 },
            speedX: { min: -4, max: 4 },
            scale: { start: 0.35, end: 0.72 },
            alpha: { start: 0.75, end: 0 },
            tint: [0xfda4af, 0xfdba74, 0xfef08a],
            lifespan: 1650,
            frequency: 240,
          })
          .setDepth(-602);
        // Làn hơi nhiệt bốc lên mờ ảo trên mặt biển núi lửa
        this.add
          .particles(vx, vy - 4, 'puff', {
            x: { min: -20, max: 20 },
            y: { min: -6, max: 6 },
            speedY: { min: -14, max: -6 },
            speedX: { min: -5, max: 5 },
            scale: { start: 0.45, end: 1.4 },
            alpha: { start: 0.22, end: 0 },
            tint: [0xffe4e6, 0xfed7aa, 0xfecdd3],
            lifespan: 2100,
            frequency: 250,
          })
          .setDepth(vy + 8);
        // Tia lửa dung nham bay bổng từ khe nhiệt thủy
        this.add
          .particles(vx, vy - 2, 'ember', {
            x: { min: -18, max: 18 },
            y: { min: -8, max: 8 },
            speedY: { min: -20, max: -9 },
            speedX: { min: -6, max: 6 },
            scale: { start: 0.48, end: 0 },
            alpha: { start: 0.85, end: 0 },
            tint: [0xfb7185, 0xf97316, 0xfde047],
            blendMode: 'ADD',
            lifespan: 1950,
            frequency: 290,
          })
          .setDepth(vy + 12);
      }
    } else if (mapId === 'lantern_town') {
      // Vùng 12 (Rừng Trúc Sương Mù): làn sương ngọc bích bảng lảng trên vịnh trúc Tây Bắc
      const z12 = ZONE_BY_ID[12]?.bounds ?? { x0: 1, y0: 1, x1: 29, y1: 24 };
      const mistAnchors = sampleWaterAnchors(TILE.WATER_LOTUS, z12, 74, 4);
      for (const [mx, my] of mistAnchors) {
        this.add
          .particles(mx, my, 'puff', {
            x: { min: -28, max: 28 },
            y: { min: -14, max: 14 },
            speedY: { min: -5, max: -1 },
            speedX: { min: 3, max: 9 },
            scale: { start: 0.75, end: 2.0 },
            alpha: { start: 0.18, end: 0 },
            tint: [0xd1fae5, 0xecfdf5, 0xa7f3d0],
            lifespan: 3600,
            frequency: 420,
          })
          .setDepth(my + 10);
      }
      // Vùng 14 (Sông Ngân Hà Hoa Đăng): ánh đèn hoa đăng & ánh trăng trôi lấp lánh trên vịnh Đông
      const z14 = ZONE_BY_ID[14]?.bounds ?? { x0: 49, y0: 10, x1: 71, y1: 48 };
      const bayAnchors = sampleWaterAnchors(TILE.WATER_DEEP, z14, 96, 3);
      for (const [bx, by] of bayAnchors) {
        this.add
          .particles(bx, by, 'firefly', {
            x: { min: -46, max: 46 },
            y: { min: -36, max: 36 },
            speedY: { min: -10, max: -2 },
            speedX: { min: -6, max: 8 },
            scale: { start: 0.55, end: 1.1 },
            alpha: { start: 0.88, end: 0 },
            tint: [0xfde047, 0xfbbf24, 0xc7d2fe],
            blendMode: 'ADD',
            lifespan: 3400,
            frequency: 260,
          })
          .setDepth(95001);
      }
    } else if (mapId === 'aurora_fjord') {
      // Vùng 17 (Đảo Suối Nóng Onsen Tuyết): làn khói nước nóng & bọt khoáng ấm trên đầm ngọc bích
      const z17 = ZONE_BY_ID[17]?.bounds ?? { x0: 41, y0: 16, x1: 71, y1: 35 };
      const onsenWater = sampleWaterAnchors(TILE.WATER_CORAL, z17, 68, 5);
      for (const [ox, oy] of onsenWater) {
        this.add
          .particles(ox, oy, 'puff', {
            x: { min: -22, max: 22 },
            y: { min: -10, max: 10 },
            speedY: { min: -14, max: -5 },
            speedX: { min: -4, max: 5 },
            scale: { start: 0.45, end: 1.55 },
            alpha: { start: 0.24, end: 0 },
            tint: [0xffffff, 0xe0f2fe, 0x99f6e4],
            lifespan: 2400,
            frequency: 230,
          })
          .setDepth(oy + 10);
        this.add
          .particles(ox, oy, 'bubble', {
            x: { min: -18, max: 18 },
            y: { min: -8, max: 8 },
            speedY: { min: -10, max: -4 },
            speedX: { min: -3, max: 3 },
            scale: { start: 0.3, end: 0.62 },
            alpha: { start: 0.62, end: 0 },
            tint: [0x99f6e4, 0xe0f2fe, 0xffffff],
            lifespan: 1500,
            frequency: 360,
          })
          .setDepth(-602);
      }
      // Vùng 18 (Vực Thẳm Sông Băng Vĩnh Cửu): hố sâu pha lê tinh tú phản chiếu cực quang tím-ngọc
      const z18 = ZONE_BY_ID[18]?.bounds ?? { x0: 2, y0: 1, x1: 69, y1: 18 };
      const pools: [number, number][] = [];
      for (const gl of this.m.glows) {
        if (gl.y <= z18.y1 * T && (gl.color === 0xa78bfa || gl.color === 0x34d399)) {
          const gtx = Math.floor(gl.x / T);
          const gty = Math.floor(gl.y / T);
          if (this.isWater(gtx, gty) && pools.every(([px, py]) => Math.hypot(px - gl.x, py - gl.y) > 72)) {
            pools.push([gl.x, gl.y]);
          }
        }
      }
      const mistPools = sampleWaterAnchors(TILE.WATER_MIST, z18, 84, 3);
      for (const pt of mistPools) {
        if (pools.every(([px, py]) => Math.hypot(px - pt[0], py - pt[1]) > 72)) {
          pools.push(pt);
        }
      }
      this.abyssPools = pools.slice(0, 3);
      for (const [ax, ay] of this.abyssPools) {
        this.add
          .particles(ax, ay, 'spark', {
            x: { min: -38, max: 38 },
            y: { min: -24, max: 24 },
            speedY: { min: -14, max: -4 },
            speedX: { min: -5, max: 5 },
            scale: { start: 0.55, end: 0 },
            alpha: { start: 0.85, end: 0 },
            tint: [0x34d399, 0x38bdf8, 0xa78bfa, 0xffffff],
            blendMode: 'ADD',
            lifespan: 2400,
            frequency: 210,
          })
          .setDepth(ay + 12);
      }
    } else if (mapId === 'sunset_mirage') {
      // V20 Cổng Mặt Trời Chìm (52, 13): vầng hào quang thái dương & bụi vàng bay lên từ mặt biển gương!
      if (this.sunGatePoints.length === 0) {
        this.sunGatePoints.push([52 * T, 13 * T]);
      }
      const moteTex = this.textures.exists('star_mote') ? 'star_mote' : 'spark';
      for (const [gx, gy] of this.sunGatePoints) {
        this.add
          .particles(gx, gy - 6, moteTex, {
            x: { min: -38, max: 38 },
            y: { min: -24, max: 20 },
            speedY: { min: -15, max: -5 },
            speedX: { min: -5, max: 5 },
            scale: { start: 0.58, end: 0 },
            alpha: { start: 0.9, end: 0 },
            tint: [0xfef08a, 0xfdba74, 0xfb7185, 0xffffff],
            blendMode: 'ADD',
            lifespan: 2400,
            frequency: 165,
          })
          .setDepth(gy + 16);
      }
    } else if (mapId === 'starfall_abyss') {
      // V22 Hố Đen Pha Lê Sao Băng (36.0, 8.2): vòng xoáy tinh vân cyan-tím-hồng & bụi sao bốc lên!
      this.starfallCraterPoints.push([36 * T, 8.2 * T]);
      const moteTex = this.textures.exists('star_mote') ? 'star_mote' : 'spark';
      for (const [cx, cy] of this.starfallCraterPoints) {
        this.add
          .particles(cx, cy, moteTex, {
            x: { min: -52, max: 52 },
            y: { min: -28, max: 28 },
            speedY: { min: -18, max: -6 },
            speedX: { min: -7, max: 7 },
            scale: { start: 0.62, end: 0 },
            alpha: { start: 0.92, end: 0 },
            tint: [0x22d3ee, 0xa78bfa, 0xf472b6, 0xffffff],
            blendMode: 'ADD',
            lifespan: 2500,
            frequency: 135,
          })
          .setDepth(cy + 16);
      }
    }
  }

  /** 5 bóng mây siêu mềm xanh ngọc sẫm trôi lững lờ tạo nắng chuyển động kỳ ảo khắp mặt hồ */
  private createCloudShadows() {
    this.cloudShadows = [];
    const worldW = this.m.info.w * T;
    const worldH = this.m.info.h * T;
    const presets: [number, number, number, number, number, number][] = [
      [0.14, 0.24, 310, 155, 8.5, 1.4],
      [0.44, 0.46, 360, 175, 10.5, 1.8],
      [0.76, 0.28, 290, 145, 7.6, 1.2],
      [0.30, 0.74, 330, 165, 9.4, 1.6],
      [0.86, 0.68, 270, 138, 11.2, 2.0],
    ];
    for (const [fx, fy, w, h, vx, vy] of presets) {
      const img = this.add
        .image(worldW * fx, worldH * fy, 'cloud_shadow')
        .setDisplaySize(w, h)
        .setAlpha(0.06)
        .setDepth(90000);
      this.cloudShadows.push({ img, vx, vy, baseAlpha: 0.06 });
    }
  }

  private updateCloudShadows(delta: number) {
    const dt = Math.min(0.05, delta / 1000);
    const worldW = this.m.info.w * T;
    const worldH = this.m.info.h * T;
    const mult = this.nightNow ? 0.22 : this.rainNow ? 0.65 : 1;
    for (const c of this.cloudShadows) {
      c.img.x += c.vx * dt;
      c.img.y += c.vy * dt;
      if (c.img.x - c.img.displayWidth * 0.6 > worldW) c.img.x = -c.img.displayWidth * 0.55;
      if (c.img.y - c.img.displayHeight * 0.6 > worldH) c.img.y = -c.img.displayHeight * 0.55;
      c.img.setAlpha(c.baseAlpha * mult);
    }
  }

  /** Bướm sắc màu, chuồn chuồn ngọc, đom đóm hoa đăng & tinh linh cực quang + bụi tuyết (tự động thích ứng cả 4 bản đồ) */
  private createAmbientCritters() {
    this.ambientCrittersGfx = this.add.graphics().setDepth(85000);
    this.ambientCritters = [];

    const isAuroraFjord = (this.m.info.id as string) === 'aurora_fjord';
    const isStarfallAbyss = (this.m.info.id as string) === 'starfall_abyss';
    if (isAuroraFjord || isStarfallAbyss) {
      const wispHomes: [number, number][] = [];
      for (const st of this.m.structures) {
        wispHomes.push([(st.tx + st.tw * 0.5) * T, (st.ty + st.th + 1.0) * T]);
      }
      for (const wp of this.m.waypoints) {
        if (wispHomes.every(([hx, hy]) => Math.hypot(hx - wp.x * T, hy - wp.y * T) > 64)) {
          wispHomes.push([wp.x * T, wp.y * T - 8]);
        }
      }
      for (const pr of this.m.props) {
        if (
          (pr.tex === 'onsen_pavilion' ||
            pr.tex === 'viking_ship' ||
            pr.tex === 'aurora_lantern' ||
            pr.tex === 'ice_crystal' ||
            pr.tex === 'astral_spire' ||
            pr.tex === 'star_crystal') &&
          wispHomes.length < 18
        ) {
          if (wispHomes.every(([hx, hy]) => Math.hypot(hx - pr.x, hy - pr.y) > 54)) {
            wispHomes.push([pr.x, pr.y - 10]);
          }
        }
      }
      const auroraPalettes: [number, number][] = isStarfallAbyss
        ? [
            [0x38bdf8, 0xe0f2fe],
            [0xa78bfa, 0xf3e8ff],
            [0xf472b6, 0xfce7f3],
          ]
        : [
            [0x34d399, 0xa7f3d0],
            [0x38bdf8, 0xe0f2fe],
            [0xa78bfa, 0xede9fe],
          ];
      wispHomes.forEach(([hx, hy], idx) => {
        const [color, accent] = auroraPalettes[idx % auroraPalettes.length];
        this.ambientCritters.push({
          kind: 'aurora_wisp',
          homeX: hx,
          homeY: hy,
          x: hx + (Math.random() - 0.5) * 34,
          y: hy + (Math.random() - 0.5) * 24,
          vx: 0,
          vy: 0,
          color,
          accent,
          phase: Math.random() * Math.PI * 2,
          radius: 44 + Math.random() * 26,
          hoverUntil: 0,
          targetX: hx,
          targetY: hy,
        });
      });

      const snowHomes: [number, number][] = [];
      for (const pr of this.m.props) {
        if ((pr.tex === 'snow_pine' || pr.tex === 'ice_crystal' || pr.tex === 'aurora_lantern') && snowHomes.length < 14) {
          if (snowHomes.every(([hx, hy]) => Math.hypot(hx - pr.x, hy - pr.y) > 68)) {
            snowHomes.push([pr.x, pr.y - 8]);
          }
        }
      }
      if (snowHomes.length < 6) {
        for (const wp of this.m.waypoints) {
          snowHomes.push([wp.x * T + 24, wp.y * T - 12]);
        }
      }
      const snowPalettes: [number, number][] = [
        [0xe0f2fe, 0xffffff],
        [0xbae6fd, 0xf0f9ff],
        [0x67e8f9, 0xffffff],
      ];
      snowHomes.slice(0, 14).forEach(([hx, hy], idx) => {
        const [color, accent] = snowPalettes[idx % snowPalettes.length];
        this.ambientCritters.push({
          kind: 'snow_sparkle',
          homeX: hx,
          homeY: hy,
          x: hx + (Math.random() - 0.5) * 40,
          y: hy + (Math.random() - 0.5) * 30,
          vx: 0,
          vy: 0,
          color,
          accent,
          phase: Math.random() * Math.PI * 2,
          radius: 48 + Math.random() * 24,
          hoverUntil: 0,
          targetX: hx,
          targetY: hy,
        });
      });
      return;
    }

    const bPalettes: [number, number][] = [
      [0xf9a8d4, 0xfce7f3],
      [0xfde047, 0xfef9c3],
      [0x7dd3fc, 0xe0f2fe],
      [0xfdba74, 0xffedd5],
      [0xc4b5fd, 0xede9fe],
      [0x6ee7b7, 0xd1fae5],
    ];

    const butterflyHomes: [number, number][] = [];
    for (const st of this.m.structures) {
      butterflyHomes.push([(st.tx + st.tw * 0.5) * T, (st.ty + st.th + 1.2) * T]);
    }
    for (const pr of this.m.props) {
      if (
        (pr.tex === 'sakura' ||
          pr.tex === 'palm' ||
          pr.tex === 'tiki_totem' ||
          pr.tex === 'bamboo' ||
          pr.tex === 'pagoda_shrine' ||
          pr.tex === 'silk_lantern') &&
        butterflyHomes.length < 12
      ) {
        if (butterflyHomes.every(([hx, hy]) => Math.hypot(hx - pr.x, hy - pr.y) > 72)) {
          butterflyHomes.push([pr.x, pr.y - 10]);
        }
      }
    }
    const z3Wp = this.m.waypoints.find((w) => w.zoneId === 3 || w.zoneId === 9 || w.zoneId === 13);
    if (z3Wp) butterflyHomes.push([z3Wp.x * T, z3Wp.y * T]);

    butterflyHomes.slice(0, 11).forEach(([hx, hy], idx) => {
      const [color, accent] = bPalettes[idx % bPalettes.length];
      this.ambientCritters.push({
        kind: 'butterfly',
        homeX: hx,
        homeY: hy,
        x: hx + (Math.random() - 0.5) * 28,
        y: hy + (Math.random() - 0.5) * 20,
        vx: 0,
        vy: 0,
        color,
        accent,
        phase: Math.random() * Math.PI * 2,
        radius: 36 + Math.random() * 20,
        hoverUntil: 0,
        targetX: hx,
        targetY: hy,
      });
    });

    const isLanternTown = (this.m.info.id as string) === 'lantern_town';
    const dragonflyHomes: [number, number][] = [];
    const maxDragonflies = isLanternTown ? 9 : 7;
    for (const pr of this.m.props) {
      if (
        (pr.tex === 'lotus' ||
          pr.tex === 'lilypad' ||
          pr.tex === 'coral_reef' ||
          pr.tex === 'pearl_shrine' ||
          pr.tex === 'bamboo' ||
          pr.tex === 'pagoda_shrine' ||
          pr.tex === 'river_lantern') &&
        dragonflyHomes.length < maxDragonflies
      ) {
        if (dragonflyHomes.every(([hx, hy]) => Math.hypot(hx - pr.x, hy - pr.y) > 64)) {
          dragonflyHomes.push([pr.x, pr.y]);
        }
      }
    }
    if (dragonflyHomes.length === 0) {
      const z2Wp = this.m.waypoints.find((w) => w.zoneId === 2 || w.zoneId === 12);
      const baseX = (z2Wp?.x ?? 12) * T;
      const baseY = (z2Wp?.y ?? 18) * T;
      dragonflyHomes.push([baseX - 32, baseY - 24], [baseX + 36, baseY + 18], [baseX, baseY + 42]);
    }
    for (const [hx, hy] of dragonflyHomes) {
      this.ambientCritters.push({
        kind: 'dragonfly',
        homeX: hx,
        homeY: hy,
        x: hx + (Math.random() - 0.5) * 32,
        y: hy + (Math.random() - 0.5) * 24,
        vx: 0,
        vy: 0,
        color: isLanternTown ? 0x34d399 : 0x2dd4bf,
        accent: isLanternTown ? 0xfbbf24 : 0x38bdf8,
        phase: Math.random() * Math.PI * 2,
        radius: 46 + Math.random() * 22,
        hoverUntil: 0,
        targetX: hx,
        targetY: hy,
      });
    }

    // Đom đóm hoa đăng vàng ấm bay quanh Rừng Trúc, Đảo Hoa Sen, Cổ Tự Bờ Bắc & Đèn Hoa Đăng trên sông tại Cổ Trấn ('lantern_town')
    if (isLanternTown) {
      const fireflyHomes: [number, number][] = [];
      for (const st of this.m.structures) {
        if (st.tex === 'b_pagoda_shrine' || st.tex === 'b_lantern_shop') {
          fireflyHomes.push([(st.tx + st.tw * 0.5) * T, (st.ty + st.th) * T - 8]);
        }
      }
      for (const pr of this.m.props) {
        if (
          (pr.tex === 'bamboo' ||
            pr.tex === 'pagoda_shrine' ||
            pr.tex === 'pavilion' ||
            pr.tex === 'river_lantern') &&
          fireflyHomes.length < 16
        ) {
          if (fireflyHomes.every(([hx, hy]) => Math.hypot(hx - pr.x, hy - pr.y) > 52)) {
            fireflyHomes.push([pr.x, pr.y - 6]);
          }
        }
      }
      const fPalettes: [number, number][] = [
        [0xfde047, 0xfef9c3],
        [0xfbbf24, 0xfef08a],
        [0xfb923c, 0xffedd5],
      ];
      fireflyHomes.forEach(([hx, hy], idx) => {
        const [color, accent] = fPalettes[idx % fPalettes.length];
        this.ambientCritters.push({
          kind: 'firefly',
          homeX: hx,
          homeY: hy,
          x: hx + (Math.random() - 0.5) * 30,
          y: hy + (Math.random() - 0.5) * 22,
          vx: 0,
          vy: 0,
          color,
          accent,
          phase: Math.random() * Math.PI * 2,
          radius: 40 + Math.random() * 22,
          hoverUntil: 0,
          targetX: hx,
          targetY: hy,
        });
      });
    }
  }

  private updateAmbientCritters(time: number, delta: number) {
    const gfx = this.ambientCrittersGfx;
    gfx.clear();
    const isAuroraFjord = this.currentMapId === 'aurora_fjord';
    const isStarfallAbyss = this.currentMapId === 'starfall_abyss';
    if (this.rainNow && !isAuroraFjord && !isStarfallAbyss) return;
    const visAlpha = isStarfallAbyss ? 0.94 : this.nightNow ? 0.14 : 0.94;
    const wv = this.cameras.main.worldView;
    const dt = Math.min(0.05, delta / 1000);
    const tSec = time * 0.001;

    for (const c of this.ambientCritters) {
      if (c.kind === 'butterfly') {
        const dx = c.targetX - c.x;
        const dy = c.targetY - c.y;
        const d = Math.hypot(dx, dy);
        if (d < 6 || time > c.hoverUntil) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.random() * c.radius;
          c.targetX = c.homeX + Math.cos(a) * r;
          c.targetY = c.homeY + Math.sin(a) * r * 0.72;
          c.hoverUntil = time + 2000 + Math.random() * 2600;
        }
        const sp = 14;
        c.vx += ((dx / (d || 1)) * sp - c.vx) * Math.min(1, dt * 2.4);
        c.vy += ((dy / (d || 1)) * sp - c.vy) * Math.min(1, dt * 2.4);
        c.x += c.vx * dt;
        c.y += (c.vy + Math.sin(tSec * 4.5 + c.phase) * 5.5) * dt;

        if (c.x < wv.x - 16 || c.x > wv.right + 16 || c.y < wv.y - 16 || c.y > wv.bottom + 16) continue;
        const flap = 0.28 + 0.72 * Math.abs(Math.sin(tSec * 12.5 + c.phase));
        const wSpan = 3.2 * flap;
        // Bóng nhỏ nhẹ bên dưới bướm
        gfx.fillStyle(0x091a2a, visAlpha * 0.16);
        gfx.fillEllipse(c.x, c.y + 8, 3.2, 1.1);
        // Cánh trái & phải rập rờn
        gfx.fillStyle(c.color, visAlpha);
        gfx.fillEllipse(c.x - wSpan * 0.65, c.y - 0.6, wSpan, 2.3);
        gfx.fillEllipse(c.x + wSpan * 0.65, c.y - 0.6, wSpan, 2.3);
        gfx.fillStyle(c.accent, visAlpha * 0.85);
        gfx.fillEllipse(c.x - wSpan * 0.5, c.y + 1.0, wSpan * 0.72, 1.5);
        gfx.fillEllipse(c.x + wSpan * 0.5, c.y + 1.0, wSpan * 0.72, 1.5);
        gfx.fillStyle(0x4a2b20, visAlpha * 0.9);
        gfx.fillRect(c.x - 0.4, c.y - 1.4, 0.8, 2.8);
      } else if (c.kind === 'firefly') {
        // Đom đóm hoa đăng vàng hổ phách lững lờ phát sáng quanh Rừng Trúc, Đảo Hoa Sen, Cổ Tự & kênh đèn hoa đăng
        const dx = c.targetX - c.x;
        const dy = c.targetY - c.y;
        const d = Math.hypot(dx, dy);
        if (d < 6 || time > c.hoverUntil) {
          const a = Math.random() * Math.PI * 2;
          const r = 8 + Math.random() * c.radius;
          c.targetX = c.homeX + Math.cos(a) * r;
          c.targetY = c.homeY + Math.sin(a) * r * 0.78;
          c.hoverUntil = time + 2200 + Math.random() * 2600;
        }
        const sp = 11;
        c.vx += ((dx / (d || 1)) * sp - c.vx) * Math.min(1, dt * 1.9);
        c.vy += ((dy / (d || 1)) * sp - c.vy) * Math.min(1, dt * 1.9);
        c.x += c.vx * dt;
        c.y += (c.vy + Math.sin(tSec * 2.6 + c.phase) * 3.8) * dt;

        if (c.x < wv.x - 16 || c.x > wv.right + 16 || c.y < wv.y - 16 || c.y > wv.bottom + 16) continue;
        const pulse = 0.45 + 0.55 * Math.sin(tSec * 3.8 + c.phase);
        const fAlpha = (this.nightNow ? 0.96 : 0.58) * pulse;
        gfx.fillStyle(c.color, fAlpha * 0.28);
        gfx.fillCircle(c.x, c.y, 3.8 + pulse * 1.4);
        gfx.fillStyle(c.color, fAlpha * 0.75);
        gfx.fillCircle(c.x, c.y, 1.7);
        gfx.fillStyle(c.accent, fAlpha);
        gfx.fillCircle(c.x, c.y, 0.85);
      } else if (c.kind === 'aurora_wisp') {
        // Tinh linh ánh sáng Cực Quang xanh ngọc lục bảo, lam băng & tím oải hương trôi êm trên vịnh băng
        const dx = c.targetX - c.x;
        const dy = c.targetY - c.y;
        const d = Math.hypot(dx, dy);
        if (d < 7 || time > c.hoverUntil) {
          const a = Math.random() * Math.PI * 2;
          const r = 10 + Math.random() * c.radius;
          c.targetX = c.homeX + Math.cos(a) * r;
          c.targetY = c.homeY + Math.sin(a) * r * 0.75;
          c.hoverUntil = time + 2400 + Math.random() * 2800;
        }
        const sp = 12.5;
        c.vx += ((dx / (d || 1)) * sp - c.vx) * Math.min(1, dt * 1.7);
        c.vy += ((dy / (d || 1)) * sp - c.vy) * Math.min(1, dt * 1.7);
        c.x += c.vx * dt;
        c.y += (c.vy + Math.sin(tSec * 2.2 + c.phase) * 4.2) * dt;

        if (c.x < wv.x - 18 || c.x > wv.right + 18 || c.y < wv.y - 18 || c.y > wv.bottom + 18) continue;
        const pulse = 0.45 + 0.55 * Math.sin(tSec * 3.1 + c.phase);
        const wAlpha = (this.nightNow ? 0.96 : 0.66) * pulse;
        // Vệt đuôi sáng mờ kéo nhẹ phía sau tinh linh cực quang
        gfx.fillStyle(c.color, wAlpha * 0.22);
        gfx.fillCircle(c.x - c.vx * 0.14, c.y - c.vy * 0.14, 2.8);
        gfx.fillStyle(c.color, wAlpha * 0.28);
        gfx.fillCircle(c.x, c.y, 4.6 + pulse * 1.6);
        gfx.fillStyle(c.color, wAlpha * 0.78);
        gfx.fillCircle(c.x, c.y, 1.9);
        gfx.fillStyle(c.accent, wAlpha);
        gfx.fillCircle(c.x, c.y, 0.95);
      } else if (c.kind === 'snow_sparkle') {
        // Tinh thể tuyết băng lấp lánh trôi lững lờ trong không khí Bắc Cực
        const dx = c.targetX - c.x;
        const dy = c.targetY - c.y;
        const d = Math.hypot(dx, dy);
        if (d < 6 || time > c.hoverUntil) {
          const a = Math.random() * Math.PI * 2;
          const r = 8 + Math.random() * c.radius;
          c.targetX = c.homeX + Math.cos(a) * r;
          c.targetY = c.homeY + Math.sin(a) * r * 0.8;
          c.hoverUntil = time + 2600 + Math.random() * 2400;
        }
        const sp = 9;
        c.vx += ((dx / (d || 1)) * sp - c.vx) * Math.min(1, dt * 1.5);
        c.vy += ((dy / (d || 1)) * sp - c.vy) * Math.min(1, dt * 1.5);
        c.x += c.vx * dt;
        c.y += (c.vy + Math.cos(tSec * 2.0 + c.phase) * 3.2) * dt;

        if (c.x < wv.x - 16 || c.x > wv.right + 16 || c.y < wv.y - 16 || c.y > wv.bottom + 16) continue;
        const tw = 0.3 + 0.7 * Math.pow(0.5 + 0.5 * Math.sin(tSec * 4.2 + c.phase), 2);
        const sAlpha = (this.nightNow ? 0.82 : 0.74) * tw;
        const arm = 2.0 + tw * 1.6;
        gfx.fillStyle(c.color, sAlpha * 0.35);
        gfx.fillCircle(c.x, c.y, arm * 0.95);
        gfx.fillStyle(c.accent, sAlpha);
        gfx.fillRect(c.x - arm, c.y - 0.35, arm * 2, 0.7);
        gfx.fillRect(c.x - 0.35, c.y - arm, 0.7, arm * 2);
      } else {
        // Chuồn chuồn ngọc lướt nhanh rồi dừng lơ lửng trên mặt Đầm Sen
        if (time > c.hoverUntil) {
          const dx = c.targetX - c.x;
          const dy = c.targetY - c.y;
          const d = Math.hypot(dx, dy);
          if (d < 7) {
            c.hoverUntil = time + 850 + Math.random() * 1400;
            const a = Math.random() * Math.PI * 2;
            const r = 14 + Math.random() * c.radius;
            c.targetX = c.homeX + Math.cos(a) * r;
            c.targetY = c.homeY + Math.sin(a) * r * 0.8;
            c.vx *= 0.25;
            c.vy *= 0.25;
          } else {
            const sp = 42;
            c.vx += ((dx / (d || 1)) * sp - c.vx) * Math.min(1, dt * 6);
            c.vy += ((dy / (d || 1)) * sp - c.vy) * Math.min(1, dt * 6);
            c.x += c.vx * dt;
            c.y += c.vy * dt;
          }
        } else {
          c.y += Math.sin(tSec * 7 + c.phase) * 3.5 * dt;
        }

        if (c.x < wv.x - 16 || c.x > wv.right + 16 || c.y < wv.y - 16 || c.y > wv.bottom + 16) continue;
        const ang = Math.hypot(c.vx, c.vy) > 4 ? Math.atan2(c.vy, c.vx) : Math.sin(tSec + c.phase) * 0.4;
        const cos = Math.cos(ang);
        const sin = Math.sin(ang);
        const buzz = 0.5 + 0.5 * Math.sin(tSec * 36 + c.phase);
        const wingL = 3.2 + buzz * 1.4;
        // 4 cánh màng ánh ngọc rung nhanh
        gfx.lineStyle(1.1, 0xe0faff, visAlpha * (0.52 + buzz * 0.32));
        gfx.beginPath();
        gfx.moveTo(c.x - sin * wingL, c.y + cos * wingL);
        gfx.lineTo(c.x + sin * wingL, c.y - cos * wingL);
        gfx.moveTo(c.x - cos * 1.3 - sin * (wingL * 0.85), c.y - sin * 1.3 + cos * (wingL * 0.85));
        gfx.lineTo(c.x - cos * 1.3 + sin * (wingL * 0.85), c.y - sin * 1.3 - cos * (wingL * 0.85));
        gfx.strokePath();
        // Thân chuồn chuồn xanh ngọc óng ánh
        gfx.lineStyle(1.2, c.color, visAlpha);
        gfx.beginPath();
        gfx.moveTo(c.x + cos * 2.2, c.y + sin * 2.2);
        gfx.lineTo(c.x - cos * 4.5, c.y - sin * 4.5);
        gfx.strokePath();
        gfx.fillStyle(c.accent, visAlpha);
        gfx.fillCircle(c.x + cos * 2.2, c.y + sin * 2.2, 1.0);
      }
    }
  }

  private updateFrenzyState(now: number) {
    const ev = getActiveLakeEvent(now);
    const activeHere = ev.active && ev.mapId === this.currentMapId;
    if (!activeHere) {
      if (this.frenzyZoneId !== -1) {
        this.frenzyZoneId = -1;
        this.frenzyWaterSpots = [];
        this.frenzyZoneCenter = { x: -9999, y: -9999 };
        this.frenzyBadge?.setVisible(false);
      }
      return;
    }
    if (ev.zoneId === this.frenzyZoneId) return;

    this.frenzyZoneId = ev.zoneId;
    const zoneDef = ZONE_BY_ID[ev.zoneId];
    const bounds = zoneDef?.bounds ?? { x0: 4, y0: 4, x1: this.m.info.w - 4, y1: this.m.info.h - 4 };
    const wp = this.m.waypoints.find(
      (w) =>
        w.zoneId === ev.zoneId &&
        w.id !== 'wp_village' &&
        w.id !== 'wp_coral_harbor' &&
        w.id !== 'wp_lantern_harbor' &&
        w.id !== 'wp_aurora_harbor',
    );
    const cx = wp ? wp.x * T : ((bounds.x0 + bounds.x1) * 0.5) * T;
    const cy = wp ? wp.y * T : ((bounds.y0 + bounds.y1) * 0.5) * T;
    this.frenzyZoneCenter = { x: cx, y: cy };

    // Chọn tối đa 6 điểm nước mở gần tâm vùng đang có Cơn Sốt Đàn Cá Vàng để tạo vòng sáng sóng vàng!
    const candidates: { x: number; y: number; d: number }[] = [];
    for (let ty = Math.max(2, bounds.y0); ty <= Math.min(this.m.info.h - 3, bounds.y1); ty += 2) {
      for (let tx = Math.max(2, bounds.x0); tx <= Math.min(this.m.info.w - 3, bounds.x1); tx += 2) {
        if (!this.isOpenBoatWater(tx, ty)) continue;
        const px = tx * T + 8;
        const py = ty * T + 8;
        candidates.push({ x: px, y: py, d: Math.hypot(px - cx, py - cy) });
      }
    }
    candidates.sort((a, b) => a.d - b.d);
    const spots: [number, number][] = [];
    for (const c of candidates) {
      if (spots.every(([sx, sy]) => Math.hypot(sx - c.x, sy - c.y) >= 48)) {
        spots.push([c.x, c.y]);
        if (spots.length >= 6) break;
      }
    }
    this.frenzyWaterSpots = spots;

    const badgeText = '⚡ Sốt Cá Vàng · ×2 Hiếm';
    if (!this.frenzyBadge) {
      this.frenzyBadge = this.add
        .text(cx, cy - 30, badgeText, {
          fontFamily: TEXT_FONT,
          fontSize: '4.4px',
          fontStyle: 'bold',
          color: '#fef08a',
          backgroundColor: '#3b1d06d9',
          stroke: '#1c0f03',
          strokeThickness: 1.4,
          padding: { x: 3.4, y: 1.5 },
          resolution: 4,
        })
        .setOrigin(0.5, 1)
        .setAlpha(0)
        .setDepth(98850);
    } else {
      this.frenzyBadge.setText(badgeText).setPosition(cx, cy - 30).setVisible(!this.photoModeHideUi);
    }
  }

  /** Vẽ vòng ánh sáng nhiệt thủy V10 (Đảo San Hô), hố sâu tinh tú V18 (Vịnh Cực Quang) & vòng sóng vàng Cơn Sốt Đàn Cá Vàng! */
  private updateWorldPoolFx(time: number) {
    const gfx = this.worldPoolFxGfx;
    gfx.clear();
    const wv = this.cameras.main.worldView;
    const tSec = time * 0.001;

    // 1. Miệng phun thủy nhiệt núi lửa đỏ-cam sôi động trên Vùng 10 ('coral_island')
    for (let i = 0; i < this.volcanicVents.length; i++) {
      const [vx, vy] = this.volcanicVents[i];
      if (vx < wv.x - 80 || vx > wv.right + 80 || vy < wv.y - 80 || vy > wv.bottom + 80) continue;
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 2.4 + i * 1.7);
      const wave = (tSec * 0.55 + i * 0.33) % 1;
      gfx.fillStyle(0xfb7185, 0.14 + pulse * 0.1);
      gfx.fillEllipse(vx, vy, 38 + pulse * 10, 22 + pulse * 6);
      gfx.fillStyle(0xf97316, 0.16 + pulse * 0.1);
      gfx.fillEllipse(vx, vy, 20 + pulse * 6, 12 + pulse * 3);
      gfx.lineStyle(1.3 * (1 - wave * 0.4), 0xfdba74, (1 - wave) * 0.52);
      gfx.strokeEllipse(vx, vy, 12 + wave * 34, 7 + wave * 20);
    }

    // 2. Hố sâu pha lê tinh tú phản chiếu Cực Quang trên Vùng 18 ('aurora_fjord')
    for (let i = 0; i < this.abyssPools.length; i++) {
      const [ax, ay] = this.abyssPools[i];
      if (ax < wv.x - 90 || ax > wv.right + 90 || ay < wv.y - 90 || ay > wv.bottom + 90) continue;
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 1.9 + i * 2.1);
      const ring = (tSec * 0.38 + i * 0.45) % 1;
      gfx.fillStyle(0xa78bfa, 0.12 + pulse * 0.08);
      gfx.fillEllipse(ax, ay, 48 + pulse * 12, 26 + pulse * 6);
      gfx.fillStyle(0x34d399, 0.12 + pulse * 0.09);
      gfx.fillEllipse(ax, ay, 28 + pulse * 8, 15 + pulse * 4);
      gfx.lineStyle(1.2, i % 2 === 0 ? 0x67e8f9 : 0xc4b5fd, (1 - ring) * 0.46);
      gfx.strokeEllipse(ax, ay, 14 + ring * 44, 8 + ring * 24);
    }

    // 3. Hào quang Cổng Mặt Trời Chìm V20 ('sunset_mirage')
    for (let i = 0; i < this.sunGatePoints.length; i++) {
      const [gx, gy] = this.sunGatePoints[i];
      if (gx < wv.x - 130 || gx > wv.right + 130 || gy < wv.y - 130 || gy > wv.bottom + 130) continue;
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 2.1 + i);
      const ring = (tSec * 0.42 + i * 0.3) % 1;
      const ring2 = (ring + 0.5) % 1;
      gfx.fillStyle(0xfdba74, 0.14 + pulse * 0.1);
      gfx.fillEllipse(gx, gy + 6, 76 + pulse * 14, 38 + pulse * 7);
      gfx.fillStyle(0xfef08a, 0.16 + pulse * 0.08);
      gfx.fillEllipse(gx, gy + 6, 42 + pulse * 8, 21 + pulse * 4);
      gfx.lineStyle(1.6 * (1 - ring * 0.4), 0xfde047, (1 - ring) * 0.62);
      gfx.strokeEllipse(gx, gy + 6, 22 + ring * 78, 11 + ring * 39);
      gfx.lineStyle(1.2 * (1 - ring2 * 0.4), 0xfda4af, (1 - ring2) * 0.46);
      gfx.strokeEllipse(gx, gy + 6, 18 + ring2 * 70, 9 + ring2 * 35);
    }

    // 4. Vòng xoáy Hố Đen Pha Lê Sao Băng V22 ('starfall_abyss')
    for (let i = 0; i < this.starfallCraterPoints.length; i++) {
      const [cx, cy] = this.starfallCraterPoints[i];
      if (cx < wv.x - 150 || cx > wv.right + 150 || cy < wv.y - 150 || cy > wv.bottom + 150) continue;
      const pulse = 0.5 + 0.5 * Math.sin(tSec * 2.3 + i * 1.4);
      const r1 = (tSec * 0.46) % 1;
      const r2 = (r1 + 0.33) % 1;
      const r3 = (r1 + 0.66) % 1;
      gfx.fillStyle(0x7c3aed, 0.14 + pulse * 0.09);
      gfx.fillEllipse(cx, cy, 96 + pulse * 16, 48 + pulse * 8);
      gfx.fillStyle(0x22d3ee, 0.12 + pulse * 0.08);
      gfx.fillEllipse(cx, cy, 52 + pulse * 10, 26 + pulse * 5);
      gfx.lineStyle(1.7 * (1 - r1 * 0.35), 0x22d3ee, (1 - r1) * 0.62);
      gfx.strokeEllipse(cx, cy, 18 + r1 * 96, 9 + r1 * 48);
      gfx.lineStyle(1.5 * (1 - r2 * 0.35), 0xf472b6, (1 - r2) * 0.56);
      gfx.strokeEllipse(cx, cy, 16 + r2 * 92, 8 + r2 * 46);
      gfx.lineStyle(1.2 * (1 - r3 * 0.35), 0xc4b5fd, (1 - r3) * 0.48);
      gfx.strokeEllipse(cx, cy, 14 + r3 * 84, 7 + r3 * 42);
    }

    // 5. Vòng sóng vàng & tia sáng Cơn Sốt Đàn Cá Vàng tại vùng sự kiện đang kích hoạt!
    if (this.frenzyZoneId > 0) {
      for (let i = 0; i < this.frenzyWaterSpots.length; i++) {
        const [fx, fy] = this.frenzyWaterSpots[i];
        if (fx < wv.x - 48 || fx > wv.right + 48 || fy < wv.y - 48 || fy > wv.bottom + 48) continue;
        const p = (tSec * 0.72 + i * 0.21) % 1;
        const p2 = (p + 0.5) % 1;
        gfx.fillStyle(0xfbbf24, 0.14 + Math.sin(tSec * 3.4 + i) * 0.05);
        gfx.fillEllipse(fx, fy, 26, 13);
        gfx.lineStyle(1.4 * (1 - p * 0.4), 0xfde047, (1 - p) * 0.62);
        gfx.strokeEllipse(fx, fy, 10 + p * 32, 5 + p * 16);
        gfx.lineStyle(1.1 * (1 - p2 * 0.4), 0xfef9c3, (1 - p2) * 0.44);
        gfx.strokeEllipse(fx, fy, 8 + p2 * 28, 4 + p2 * 14);
      }
      if (this.frenzyBadge?.visible) {
        const bob = Math.sin(tSec * 3.2) * 2.2;
        this.frenzyBadge.setPosition(this.frenzyZoneCenter.x, this.frenzyZoneCenter.y - 30 + bob);
      }
    }
  }

  /** Khí quyển bầu trời đặc trưng từng thế giới: Cực Quang ('aurora_fjord'), Tia Nắng Hoàng Hôn chéo ('sunset_mirage') & Mưa Sao Băng + phản chiếu nước ('starfall_abyss') */
  private updateAuroraCurtains(time: number) {
    const gfx = this.auroraCurtainGfx;
    gfx.clear();
    const wv = this.cameras.main.worldView;
    const tSec = time * 0.001;

    // 1. Tia nắng chéo vàng-hồng lung linh xuyên màn sương trên Đảo Ảo Ảnh Hoàng Hôn ('sunset_mirage')
    if (this.currentMapId === 'sunset_mirage') {
      const shafts = [
        { xFrac: 0.18, w: 46, col: 0xfef08a, alpha: 0.068, phase: 0.3 },
        { xFrac: 0.44, w: 62, col: 0xfdba74, alpha: 0.075, phase: 1.7 },
        { xFrac: 0.72, w: 54, col: 0xfda4af, alpha: 0.062, phase: 3.1 },
        { xFrac: 0.92, w: 42, col: 0xfef08a, alpha: 0.058, phase: 4.5 },
      ];
      for (const sh of shafts) {
        const shimmer = 0.65 + 0.35 * Math.sin(tSec * 1.15 + sh.phase);
        const topX = wv.x + wv.width * sh.xFrac + Math.sin(tSec * 0.35 + sh.phase) * 14;
        const topY = wv.y - 24;
        const botY = wv.bottom + 24;
        const slant = wv.height * 0.56;
        gfx.fillStyle(sh.col, sh.alpha * shimmer);
        gfx.beginPath();
        gfx.moveTo(topX, topY);
        gfx.lineTo(topX + sh.w, topY);
        gfx.lineTo(topX + sh.w - slant, botY);
        gfx.lineTo(topX - slant, botY);
        gfx.closePath();
        gfx.fillPath();
      }
      return;
    }

    // 2. Sao băng lướt ngang bầu trời tinh vân & phản chiếu lấp lánh trên mặt nước ('starfall_abyss')
    if (this.currentMapId === 'starfall_abyss') {
      if (!this.paused && time >= this.nextShootingStarAt) {
        this.nextShootingStarAt = time + Phaser.Math.Between(1400, 3100);
        const cols = [0x67e8f9, 0xe879f9, 0xfef08a, 0xffffff];
        const sx = wv.x + wv.width * Phaser.Math.FloatBetween(0.22, 1.05);
        const sy = wv.y + wv.height * Phaser.Math.FloatBetween(0.02, 0.38);
        const speed = Phaser.Math.FloatBetween(210, 310);
        const angle = Phaser.Math.FloatBetween(2.38, 2.66); // xiên xuống bên trái mềm mại
        this.shootingStars.push({
          x: sx,
          y: sy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          born: time,
          dur: Phaser.Math.Between(560, 880),
          len: Phaser.Math.Between(34, 58),
          color: cols[Math.floor(Math.random() * cols.length)],
          reflectWater: true,
        });
        if (this.shootingStars.length > 6) this.shootingStars.shift();
      }

      for (let i = this.shootingStars.length - 1; i >= 0; i--) {
        const st = this.shootingStars[i];
        const age = time - st.born;
        if (age < 0 || age >= st.dur) {
          this.shootingStars.splice(i, 1);
          continue;
        }
        const k = age / st.dur;
        const fade = Math.sin(k * Math.PI);
        const curX = st.x + st.vx * (age * 0.001);
        const curY = st.y + st.vy * (age * 0.001);
        const sp = Math.hypot(st.vx, st.vy) || 1;
        const tailX = curX - (st.vx / sp) * st.len;
        const tailY = curY - (st.vy / sp) * st.len;

        // Vệt đuôi sao băng 2 lớp sáng mịn
        gfx.lineStyle(2.4, st.color, fade * 0.42);
        gfx.beginPath();
        gfx.moveTo(tailX, tailY);
        gfx.lineTo(curX, curY);
        gfx.strokePath();
        gfx.lineStyle(1.15, 0xffffff, fade * 0.92);
        gfx.beginPath();
        gfx.moveTo(curX - (st.vx / sp) * (st.len * 0.58), curY - (st.vy / sp) * (st.len * 0.58));
        gfx.lineTo(curX, curY);
        gfx.strokePath();
        // Đầu ngôi sao lóe sáng
        gfx.fillStyle(0xffffff, fade * 0.95);
        gfx.fillCircle(curX, curY, 2.0);
        gfx.fillStyle(st.color, fade * 0.55);
        gfx.fillCircle(curX, curY, 4.4);

        // Phản chiếu mờ lung linh trên mặt nước tinh vân nếu phía dưới là mặt nước
        const refY = curY + 54;
        if (st.reflectWater && this.isWater(Math.floor(curX / T), Math.floor(refY / T))) {
          const refTailY = tailY + 54;
          gfx.lineStyle(2.8, st.color, fade * 0.18);
          gfx.beginPath();
          gfx.moveTo(tailX + Math.sin(tSec * 8) * 2, refTailY);
          gfx.lineTo(curX, refY);
          gfx.strokePath();
        }
      }
      return;
    }

    if (this.currentMapId !== 'aurora_fjord') return;

    const pty = this.player.y / T;
    // Càng tiến lên Vực Sông Băng Cực Bắc (V18, y < 18) hoặc khi đêm xuống, dải Cực Quang càng rực rỡ!
    const northBoost = Phaser.Math.Clamp((26 - pty) / 18, 0, 1);
    const baseVis = (this.nightNow ? 1.0 : 0.44) * (1 + northBoost * 0.42);
    if (baseVis <= 0.05) return;

    const bands: { yFrac: number; amp: number; freq: number; speed: number; color: number; alpha: number; h: number }[] = [
      { yFrac: 0.12, amp: 16, freq: 0.011, speed: 0.42, color: 0x34d399, alpha: 0.075 * baseVis, h: 38 },
      { yFrac: 0.21, amp: 13, freq: 0.014, speed: -0.34, color: 0x38bdf8, alpha: 0.062 * baseVis, h: 32 },
      { yFrac: 0.08, amp: 19, freq: 0.009, speed: 0.28, color: 0xa78bfa, alpha: 0.058 * baseVis, h: 34 },
    ];

    const segs = 14;
    const padX = 24;
    const spanW = wv.width + padX * 2;
    const stepW = spanW / segs;

    for (let bi = 0; bi < bands.length; bi++) {
      const b = bands[bi];
      const baseY = wv.y + wv.height * b.yFrac;
      for (let i = 0; i < segs; i++) {
        const sx = wv.x - padX + i * stepW;
        const wave = Math.sin(sx * b.freq + tSec * b.speed + bi * 1.9);
        const wave2 = Math.cos(sx * b.freq * 0.65 - tSec * b.speed * 0.7 + bi);
        const sy = baseY + wave * b.amp + wave2 * (b.amp * 0.45);
        const shimmer = 0.52 + 0.48 * Math.sin(tSec * 1.4 + i * 0.75 + bi * 2.2);
        const colH = b.h * (0.78 + shimmer * 0.42);
        // Hai lớp dải lụa mềm + tia rèm đứng cực quang
        gfx.fillStyle(b.color, b.alpha * shimmer);
        gfx.fillEllipse(sx + stepW * 0.5, sy, stepW * 1.65, colH * 0.55);
        gfx.fillStyle(b.color, b.alpha * 0.55 * shimmer);
        gfx.fillRect(sx + stepW * 0.2, sy - colH * 0.5, stepW * 0.65, colH * 0.85);
      }
    }
  }

  /** Chỉ hiện mượt nhãn địa danh, bến phà, lửa trại, cơn sốt & tên NPC khi ngư thủ bước gần (~5.5 ô = 88px) */
  private updateProximityLabels() {
    const px = this.player.x;
    const py = this.player.y;
    const hidden = this.photoModeHideUi;
    const PROX = 88; // ~5.5 tiles
    const RAMP = 28;

    const fadeTo = (txt: Phaser.GameObjects.Text, targetA: number) => {
      const curA = txt.alpha;
      if (Math.abs(targetA - curA) > 0.01) {
        txt.setAlpha(curA + (targetA - curA) * 0.16);
      } else if (targetA === 0 && curA !== 0) {
        txt.setAlpha(0);
      }
    };

    for (const b of this.waystoneBadges) {
      const d = Math.hypot(b.x - px, b.y - py);
      const targetA = !hidden && d < PROX ? Phaser.Math.Clamp((PROX - d) / RAMP, 0, 0.9) : 0;
      fadeTo(b.text, targetA);
    }

    if (this.ferryBadge) {
      const d = Math.hypot(this.ferryBadge.x - px, this.ferryBadge.y - py);
      const targetA = !hidden && d < PROX ? Phaser.Math.Clamp((PROX - d) / RAMP, 0, 0.92) : 0;
      fadeTo(this.ferryBadge.text, targetA);
    }

    for (const cf of this.playerCampfires) {
      const d = Math.hypot(cf.x - px, cf.y - py);
      const targetA = !hidden && d < PROX ? Phaser.Math.Clamp((PROX - d) / RAMP, 0, 0.88) : 0;
      fadeTo(cf.label, targetA);
    }

    if (this.frenzyBadge && this.frenzyZoneId > 0) {
      const d = Math.hypot(this.frenzyZoneCenter.x - px, this.frenzyZoneCenter.y - py);
      const frenzyProx = 96; // 6 ô để đứng trên cầu gỗ sát vùng sốt cá vẫn thấy rõ
      const targetA = !hidden && d < frenzyProx ? Phaser.Math.Clamp((frenzyProx - d) / 30, 0, 0.9) : 0;
      fadeTo(this.frenzyBadge, targetA);
    }

    // Tên NPC chính & dân làng: ẩn mượt khi đứng xa để quảng trường & mặt hồ thoáng rộng chuẩn Ghibli
    const storyProx = 99; // ~6.2 tiles
    for (const a of this.storyNpcs) {
      const d = Math.hypot(a.sprite.x - px, a.sprite.y - py);
      const targetA = !hidden && d < storyProx ? Phaser.Math.Clamp((storyProx - d) / 28, 0, 0.86) : 0;
      fadeTo(a.nameLabel, targetA);
    }

    for (const f of this.folks) {
      const d = Math.hypot(f.sprite.x - px, f.sprite.y - py);
      const targetA = !hidden && d < PROX ? Phaser.Math.Clamp((PROX - d) / RAMP, 0, 0.78) : 0;
      fadeTo(f.nameTag, targetA);
    }
  }

  /** Điều tiết bong bóng thoại tự động của NPC: tối đa 1 bong bóng/màn hình, trong phạm vi ~7 ô (112px), kéo dài ~3.2s, giãn cách 14–22s */
  private governNpcBubbles(time: number) {
    if (this.activeNpcBubble && !this.activeNpcBubble.active) {
      this.activeNpcBubble = null;
    }

    const px = this.player.x;
    const py = this.player.y;
    const MAX_DIST = 112; // ~7 tiles

    const processActor = (actor: { sprite: Phaser.GameObjects.Sprite; bubble?: Phaser.GameObjects.Text }) => {
      const b = actor.bubble;
      if (!b || !b.active) return;

      // Bong bóng từ tương tác chủ động của người chơi luôn hiện ngay (chỉ ẩn khi bật Photo Mode ẩn UI)
      if (this.greetedBubbles.has(b)) {
        if (this.photoModeHideUi) {
          this.tweens.killTweensOf(b);
          b.destroy();
          actor.bubble = undefined;
        }
        return;
      }

      if (b === this.activeNpcBubble) {
        if (this.photoModeHideUi) {
          this.tweens.killTweensOf(b);
          b.destroy();
          actor.bubble = undefined;
          this.activeNpcBubble = null;
        }
        return;
      }

      // Bong bóng thoại tự động mới sinh trong khung hình này: kiểm tra phạm vi, giới hạn 1 bong bóng & giãn cách 14–22s
      const dist = Math.hypot(actor.sprite.x - px, actor.sprite.y - py);
      const blocked =
        this.photoModeHideUi ||
        dist > MAX_DIST ||
        (this.activeNpcBubble !== null && this.activeNpcBubble.active) ||
        time < this.nextNpcBubbleAllowedAt;

      if (blocked) {
        this.tweens.killTweensOf(b);
        b.destroy();
        actor.bubble = undefined;
        return;
      }

      this.activeNpcBubble = b;
      this.nextNpcBubbleAllowedAt = time + Phaser.Math.Between(14_000, 22_000);
      this.tweens.killTweensOf(b);
      b.setAlpha(0.9);
      this.tweens.add({
        targets: b,
        alpha: { from: 0.9, to: 0 },
        delay: 2450,
        duration: 750,
        ease: 'Sine.easeIn',
        onComplete: () => {
          if (this.activeNpcBubble === b) this.activeNpcBubble = null;
          if (b.active) b.destroy();
        },
      });
    };

    for (const a of this.storyNpcs) processActor(a);
    for (const f of this.folks) processActor(f);
  }

  /** Đưa cần thủ nhẹ nhàng về bến Vịnh Thanh Bình khi cổng thế giới khung giờ / Vé 15p hết hạn */
  private ferryOutOfExpiredTimedMap() {
    if (this.switchingMap) return;
    const mapLabel = MAP_DISPLAY_NAME[this.currentMapId] ?? 'Thế Giới Khung Giờ';
    this.switchingMap = true;
    if (this.inBoat) this.forceLeaveBoatSilent();
    this.clearWalkTarget();
    this.curVx = 0;
    this.curVy = 0;
    this.player?.setVelocity(0, 0);
    bus.emit('prompt', null);
    bus.emit('fishzone', false);
    sfx.waterPlop();
    useGame.getState().toast(`🌅 Cổng ${mapLabel} đã khép lại — tàu đưa bạn về bến Vịnh Thanh Bình an toàn!`);
    const lakeSpawn = loadMap('lake').info.spawn;
    this.cameras.main.fadeOut(260, 4, 18, 32);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.restart({ map: 'lake', spawn: lakeSpawn });
    });
  }

  private updateAtmosphere(time: number) {
    const now = Date.now();
    const mapId = this.currentMapId;
    const isCoral = mapId === 'coral_island';
    const isLanternTown = mapId === 'lantern_town';
    const isAuroraFjord = mapId === 'aurora_fjord';
    const isSunsetMirage = mapId === 'sunset_mirage';
    const isStarfallAbyss = mapId === 'starfall_abyss';

    // Giám sát thời lượng mở cổng / Vé 15p khi đang đứng trong bản đồ khung giờ (không bao giờ đuổi giữa lúc kéo cá!)
    if (isTimedMap(mapId) && !this.switchingMap && time > this.lastTimedCheckAt + 1000) {
      this.lastTimedCheckAt = time;
      const st = getTimedMapStatus(mapId, now, game().mapPasses);
      if (st.open) {
        if (st.remainingMs > 0 && st.remainingMs <= 60_000 && !this.timedWarned60s) {
          this.timedWarned60s = true;
          useGame
            .getState()
            .toast(`⏳ ${MAP_DISPLAY_NAME[mapId]} sắp khép cổng trong chưa đầy 1 phút! Mở Sự Kiện để gia hạn Vé 15p.`, 'err');
        } else if (st.remainingMs > 70_000) {
          this.timedWarned60s = false;
        }
      } else {
        if (this.fishGear) {
          this.timedExpiredPending = true;
        } else {
          this.ferryOutOfExpiredTimedMap();
          return;
        }
      }
    }

    if (time > this.timers.env) {
      this.timers.env = time + 500;
      const baseNight = isNight(now);
      const effW = getEffectiveWeather(this.currentMapId, now, baseNight);
      this.nightNow = effW.isNightNow;
      this.rainNow = effW.isRainNow;
      this.weatherNow = effW.id;
      // Mưa Rào & Giông Bão rơi hạt thật (trên aurora_fjord chuyển thành tuyết/bão tuyết!)
      this.rain.emitting = this.rainNow && !isAuroraFjord;
      if (this.weatherWindFx) {
        this.weatherWindFx.emitting = effW.isWindyNow;
      }
      if (this.weatherFogRect) {
        const fogTarget = effW.id === 'fog' ? (this.nightNow ? 0.16 : 0.14) : effW.id === 'storm' ? 0.07 : 0;
        this.weatherFogRect.setFillStyle(this.nightNow ? 0x6366f1 : 0xdbeafe, fogTarget);
      }
      // Thông báo nhẹ mỗi khi thời tiết tự nhiên chuyển đợt trên bản đồ đang đứng
      const announceKey = `${this.currentMapId}:${effW.id}`;
      if (this.lastAnnouncedWeatherKey && this.lastAnnouncedWeatherKey !== announceKey) {
        useGame
          .getState()
          .toast(
            `${effW.displayEmoji} Thời tiết chuyển sang ${effW.displayName}! (${effW.def.summary})`,
          );
      }
      this.lastAnnouncedWeatherKey = announceKey;
      this.updateFrenzyState(now);
    }

    const wv = this.cameras.main.worldView;
    const ptx = this.player.x / T;
    const pty = this.player.y / T;
    const zoneId = detectFishingZone(this.m.info.id, Math.floor(ptx), Math.floor(pty)).id;
    const inMistSwamp = !isCoral && !isLanternTown && !isAuroraFjord && !isSunsetMirage && !isStarfallAbyss && zoneId === 4;

    this.rain.setPosition(wv.x, wv.y);
    if (this.weatherWindFx && this.weatherWindFx.emitting) {
      this.weatherWindFx.setPosition(this.player.x, this.player.y);
    }
    if (this.weatherFogRect) {
      this.weatherFogRect.setPosition(this.scale.width * 0.5, this.scale.height * 0.5);
    }
    if (this.stormFlashRect) {
      this.stormFlashRect.setPosition(this.scale.width * 0.5, this.scale.height * 0.5);
      if (this.weatherNow === 'storm' && time > this.nextStormFlashAt) {
        this.nextStormFlashAt = time + 7500 + Math.random() * 6500;
        this.stormFlashRect.setAlpha(0.2);
        this.tweens.add({ targets: this.stormFlashRect, alpha: 0, duration: 260, ease: 'Quad.easeOut' });
      }
    }

    // Mưa tạo gợn nước nhỏ ngẫu nhiên trên hồ
    if (
      this.rainNow &&
      !isAuroraFjord &&
      !isSunsetMirage &&
      !isStarfallAbyss &&
      time > this.timers.ripple
    ) {
      this.timers.ripple = time + 140;
      const rx = Math.floor((wv.x + Math.random() * wv.width) / T);
      const ry = Math.floor((wv.y + Math.random() * wv.height) / T);
      if (this.isWater(rx, ry)) {
        const rp = this.add.image(rx * T + 8, ry * T + 8, 'ripple').setDepth(-680).setScale(0.25).setAlpha(0.45);
        this.tweens.add({ targets: rp, scale: 0.85, alpha: 0, duration: 480, onComplete: () => rp.destroy() });
      }
    }

    // Đom đóm bay lung linh ở Đầm Sương (V4), Sông Ngân Hà Hoa Đăng (V14) hoặc khi đêm xuống
    this.fireflies.emitting =
      !this.rainNow &&
      !isAuroraFjord &&
      !isStarfallAbyss &&
      (this.nightNow || inMistSwamp || isSunsetMirage || (isLanternTown && zoneId === 14));
    this.fireflies.setPosition(this.player.x, this.player.y);

    // Hạt đặc trưng từng thế giới (6 thế giới!)
    if (isSunsetMirage) {
      this.zonePetals.emitting = false;
      this.zoneSnow.emitting = false;
      if (this.sunsetPetals) {
        this.sunsetPetals.emitting = true;
        this.sunsetPetals.setPosition(this.player.x, this.player.y);
      }
      if (this.sunsetSparkles) {
        this.sunsetSparkles.emitting = true;
        this.sunsetSparkles.setPosition(this.player.x, this.player.y);
      }
    } else if (isStarfallAbyss) {
      this.zonePetals.emitting = false;
      this.zoneSnow.emitting = false;
      if (this.starfallMotes) {
        this.starfallMotes.emitting = true;
        this.starfallMotes.setPosition(this.player.x, this.player.y);
      }
      if (this.starfallWisps) {
        this.starfallWisps.emitting = true;
        this.starfallWisps.setPosition(this.player.x, this.player.y);
      }
    } else if (isCoral) {
      this.zonePetals.emitting = false;
      this.zoneSnow.emitting = false;
      if (this.coralSparkles) {
        this.coralSparkles.emitting = !this.rainNow && !this.nightNow;
        this.coralSparkles.setPosition(this.player.x, this.player.y);
      }
      if (this.coralHibiscus) {
        let nearResort: [number, number] | null = null;
        let bestD = Infinity;
        for (const pt of this.coralResortPoints) {
          const d = Math.hypot(pt[0] - this.player.x, pt[1] - this.player.y);
          if (d < bestD) {
            bestD = d;
            nearResort = pt;
          }
        }
        const showHibiscus = !this.rainNow && (bestD < 380 || zoneId === 7);
        this.coralHibiscus.emitting = showHibiscus;
        if (showHibiscus) {
          const hx = nearResort ? (nearResort[0] + this.player.x) * 0.5 : this.player.x;
          const hy = nearResort ? (nearResort[1] + this.player.y) * 0.5 : this.player.y;
          this.coralHibiscus.setPosition(hx, hy);
        }
      }
      if (this.coralEmbers) {
        this.coralEmbers.emitting = zoneId === 10 && !this.rainNow;
        this.coralEmbers.setPosition(this.player.x, this.player.y);
      }
      for (const em of this.shrineFireflies) {
        em.emitting = !this.rainNow;
      }
    } else if (isLanternTown) {
      this.zonePetals.emitting = false;
      this.zoneSnow.emitting = false;
      if (this.lanternSparks) {
        this.lanternSparks.emitting = !this.rainNow;
        this.lanternSparks.setPosition(this.player.x, this.player.y);
      }
      if (this.lanternPetals) {
        let nearLandmark: [number, number] | null = null;
        let bestD = Infinity;
        for (const pt of this.lanternTownPoints) {
          const d = Math.hypot(pt[0] - this.player.x, pt[1] - this.player.y);
          if (d < bestD) {
            bestD = d;
            nearLandmark = pt;
          }
        }
        const showPetals = !this.rainNow && (bestD < 400 || zoneId === 11 || zoneId === 13);
        this.lanternPetals.emitting = showPetals;
        if (showPetals) {
          const px = nearLandmark ? (nearLandmark[0] + this.player.x) * 0.5 : this.player.x;
          const py = nearLandmark ? (nearLandmark[1] + this.player.y) * 0.5 : this.player.y;
          this.lanternPetals.setPosition(px, py);
        }
      }
      if (this.bambooLeaves) {
        this.bambooLeaves.emitting = !this.rainNow && zoneId === 12;
        this.bambooLeaves.setPosition(this.player.x, this.player.y);
      }
      if (this.bambooMist) {
        this.bambooMist.emitting = zoneId === 12;
        this.bambooMist.setPosition(this.player.x, this.player.y);
      }
      if (this.lanternBayMotes) {
        this.lanternBayMotes.emitting = !this.rainNow && zoneId === 14;
        this.lanternBayMotes.setPosition(this.player.x, this.player.y);
      }
      for (const em of this.pagodaFireflies) {
        em.emitting = !this.rainNow;
      }
    } else if (isAuroraFjord) {
      this.zonePetals.emitting = false;
      this.zoneSnow.emitting = false;
      if (this.auroraSnow) {
        this.auroraSnow.emitting = !this.rainNow;
        this.auroraSnow.setPosition(this.player.x, this.player.y);
      }
      if (this.auroraBlizzard) {
        this.auroraBlizzard.emitting = this.rainNow;
        this.auroraBlizzard.setPosition(this.player.x, this.player.y);
      }
      if (this.auroraSparkles) {
        this.auroraSparkles.emitting = true;
        this.auroraSparkles.setPosition(this.player.x, this.player.y);
      }
      if (this.auroraRibbons) {
        this.auroraRibbons.emitting = !this.rainNow;
        this.auroraRibbons.setPosition(this.player.x, this.player.y);
      }
      for (const em of this.onsenAuroraMotes) {
        em.emitting = true;
      }
    } else {
      this.zonePetals.emitting = zoneId === 2 && !this.rainNow;
      this.zonePetals.setPosition(this.player.x, this.player.y);
      this.zoneSnow.emitting = zoneId === 6;
      this.zoneSnow.setPosition(this.player.x, this.player.y);
    }

    // Thời tiết theo 4 mùa (Quần Đảo San Hô & Cổ Trấn Hoa Đăng luôn ấm áp; Vịnh Cực Quang Bắc Cực luôn có tuyết & cực quang riêng!)
    const season = getCurrentSeason(now).id;
    const rawSeasonKey =
      season === 'spring'
        ? 'petal'
        : season === 'summer'
          ? this.rainNow
            ? null
            : 'sparkle'
          : season === 'autumn'
            ? 'leaf'
            : 'snow';
    const activeSeasonKey =
      isAuroraFjord || isSunsetMirage || isStarfallAbyss
        ? null
        : (isCoral || isLanternTown) && rawSeasonKey === 'snow'
          ? this.rainNow
            ? null
            : 'sparkle'
          : rawSeasonKey;
    for (const [k, em] of Object.entries(this.seasonFx)) {
      em.emitting = activeSeasonKey === k;
      em.setPosition(wv.x, wv.y);
    }

    // Nắng vàng hoàng hôn / bình minh ấm áp (Golden Hour) + sắc thái khí quyển nhẹ đặc trưng từng thế giới
    const h = gameHour(now);
    let warmAlpha = 0;
    let warmCol = 0xff8a3d;
    if (isSunsetMirage) {
      // Đảo Ảo Ảnh Hoàng Hôn luôn tắm trong ánh hoàng hôn vàng hồng dịu ngọt!
      warmAlpha = 0.145 + Math.sin(time * 0.0008) * 0.02;
      warmCol = 0xff7854;
    } else if (isStarfallAbyss) {
      warmAlpha = 0;
    } else if (h >= 16.5 && h < 19.2) {
      warmAlpha = Math.sin(((h - 16.5) / 2.7) * Math.PI) * (isCoral ? 0.22 : 0.18);
      warmCol = isCoral ? 0xff7043 : 0xff7b36;
    } else if (h >= 5 && h < 7.2) {
      warmAlpha = Math.sin(((h - 5) / 2.2) * Math.PI) * 0.13;
      warmCol = 0xffa675;
    } else if (isCoral && zoneId === 10 && !this.nightNow) {
      warmAlpha = 0.06;
      warmCol = 0xfb7185;
    } else if (isCoral && !this.nightNow) {
      warmAlpha = 0.035;
      warmCol = 0xffb347;
    } else if (isLanternTown && !this.nightNow) {
      warmAlpha = 0.045;
      warmCol = 0xf59e0b;
    }
    const M = 48;
    if (warmAlpha > 0.01 && (!this.rainNow || isSunsetMirage)) {
      this.tintRect
        .setVisible(true)
        .setPosition(wv.x - M, wv.y - M)
        .setSize(wv.width + M * 2, wv.height + M * 2)
        .setFillStyle(warmCol, warmAlpha);
    } else {
      this.tintRect.setVisible(false);
    }

    // Màn đêm trăng thanh & ánh sáng đèn lồng êm dịu (alpha <= 0.34, tách lớp mặt đất nên KHÔNG bao giờ làm chói mặt Chibi!)
    const globalDark = darkness(now);
    const dark = isSunsetMirage
      ? Math.min(0.16, globalDark * 0.25)
      : isStarfallAbyss
        ? Math.max(0.24, Math.min(0.36, globalDark * 0.55 + 0.18))
        : Math.min(0.56, globalDark * 0.9 + (this.rainNow ? 0.1 : 0));
    let used = 0;
    let usedGround = 0;
    if (dark >= 0.02 || inMistSwamp || isSunsetMirage || isStarfallAbyss || this.playerCampfires.length > 0) {
      const effDark = isSunsetMirage
        ? Math.max(0.06, dark)
        : isStarfallAbyss
          ? dark
          : Math.max(dark, inMistSwamp ? 0.14 : 0);
      const nightTint = isStarfallAbyss
        ? 0x120c38
        : isSunsetMirage
          ? 0x2e1222
          : inMistSwamp && dark < 0.25
            ? 0x1e1642
            : isAuroraFjord
              ? 0x071836
              : isLanternTown
                ? 0x16122c
                : 0x0c1638;
      if (effDark >= 0.02) {
        this.nightRect
          .setVisible(true)
          .setPosition(wv.x - M, wv.y - M)
          .setSize(wv.width + M * 2, wv.height + M * 2)
          .setFillStyle(nightTint, effDark);
      } else {
        this.nightRect.setVisible(false);
      }

      const strength = Math.min(
        1,
        Math.max(
          effDark * 1.4,
          isStarfallAbyss ? 0.85 : isSunsetMirage ? 0.65 : this.playerCampfires.length > 0 ? 0.48 : 0,
        ),
      );
      const light = (x: number, y: number, r: number, tint: number, a = 1, maxAlpha = 0.34) => {
        if (x + r < wv.x || x - r > wv.right || y + r < wv.y || y - r > wv.bottom) return;
        let img = this.lightPool[used];
        if (!img) {
          img = this.add.image(0, 0, 'light').setBlendMode(Phaser.BlendModes.ADD).setDepth(90001);
          this.lightPool.push(img);
        }
        used++;
        img.setVisible(true).setPosition(x, y).setScale(r / 32).setTint(tint).setAlpha(Math.min(maxAlpha, strength * a));
      };
      const groundLight = (x: number, y: number, r: number, tint: number, a = 0.24) => {
        if (x + r < wv.x || x - r > wv.right || y + r < wv.y || y - r > wv.bottom) return;
        let img = this.groundLightPool[usedGround];
        if (!img) {
          img = this.add.image(0, 0, 'light').setBlendMode(Phaser.BlendModes.ADD).setDepth(-530);
          this.groundLightPool.push(img);
        }
        usedGround++;
        img.setVisible(true).setPosition(x, y).setScale(r / 32).setTint(tint).setAlpha(Math.min(0.28, strength * a));
      };

      const playerHaloCol = isStarfallAbyss ? 0xd8e8ff : isSunsetMirage ? 0xffe8c2 : isAuroraFjord ? 0xdff8ff : 0xfff0c8;
      light(this.player.x, this.player.y - 6, this.stats.light + 6, playerHaloCol, 0.26, 0.26);
      if (globalDark > 0.08 || this.rainNow || isStarfallAbyss || isSunsetMirage) {
        // Vầng sáng dịu trên nền đất dưới chân cột đèn (nằm DƯỚI mặt Chibi!) + quầng thủy tinh gọn theo sắc đèn từng thế giới
        for (const spot of this.lampGroundSpots) groundLight(spot.x, spot.y, 36, spot.color, 0.24);
        for (const lp of this.lampLights) light(lp.x, lp.y, 22, lp.color, 0.32, 0.32);
        const cottageTint = isStarfallAbyss ? 0xc4b5fd : isSunsetMirage ? 0xfdba74 : isAuroraFjord ? 0x99f6e4 : 0xffcf75;
        for (const [cx, cy] of this.cottageLights) groundLight(cx, cy + 16, 48, cottageTint, 0.22);
      }
      for (const gl of this.glows) light(gl.x, gl.y, gl.radius ?? 28, gl.color, 0.32, 0.34);
      const flick = 1 + Math.sin(time / 90) * 0.06 + Math.sin(time / 41) * 0.04;
      for (const [x, y] of this.campfires) light(x, y, 52 * flick, 0xff9a40, 0.45, 0.48);
      for (const cf of this.playerCampfires) {
        light(cf.x, cf.y, 58 * flick, 0xff9a40, 0.48, 0.5);
        groundLight(cf.x, cf.y + 8, 56 * flick, 0xfdba74, 0.26);
      }
    } else {
      this.nightRect.setVisible(false);
    }
    for (let i = used; i < this.lightPool.length; i++) this.lightPool[i].setVisible(false);
    for (let i = usedGround; i < this.groundLightPool.length; i++) this.groundLightPool[i].setVisible(false);

    const winA = dark >= 0.04 ? Math.min(0.88, dark * 1.55) : 0;
    for (const r of this.nightWindows) r.setAlpha(winA);

    // Tia đèn pha vàng ấm xoay mượt từ vòm kính phát sáng của Hải Đăng (chỉ khi bản đồ có Hải Đăng!)
    this.lighthouseBeamGfx.clear();
    if (this.hasLighthouse && (dark >= 0.06 || warmAlpha > 0.04)) {
      const lx = this.lighthouseDome.x;
      const ly = this.lighthouseDome.y;
      if (lx > wv.x - 220 && lx < wv.right + 220 && ly > wv.y - 220 && ly < wv.bottom + 220) {
        const beamAngle = time * 0.00075;
        const beamLen = 155;
        const spread = 0.2;
        const alpha = Math.min(0.28, Math.max(dark, warmAlpha) * 0.48);
        this.lighthouseBeamGfx.fillStyle(0xfef08a, alpha);
        this.lighthouseBeamGfx.fillTriangle(
          lx,
          ly,
          lx + Math.cos(beamAngle - spread) * beamLen,
          ly + Math.sin(beamAngle - spread) * beamLen,
          lx + Math.cos(beamAngle + spread) * beamLen,
          ly + Math.sin(beamAngle + spread) * beamLen,
        );
        // Tia sáng đối xứng nhẹ + lõi đèn vòm kính phát sáng ấm áp
        this.lighthouseBeamGfx.fillStyle(0xfde68a, alpha * 0.45);
        this.lighthouseBeamGfx.fillTriangle(
          lx,
          ly,
          lx - Math.cos(beamAngle - spread * 0.7) * (beamLen * 0.55),
          ly - Math.sin(beamAngle - spread * 0.7) * (beamLen * 0.55),
          lx - Math.cos(beamAngle + spread * 0.7) * (beamLen * 0.55),
          ly - Math.sin(beamAngle + spread * 0.7) * (beamLen * 0.55),
        );
        this.lighthouseBeamGfx.fillStyle(0xfffbeb, Math.min(0.55, alpha * 2.1));
        this.lighthouseBeamGfx.fillCircle(lx, ly, 6.5);
      }
    }
  }

  // ---------------- Tiện ích di chuyển 4 hướng, click-to-walk, camera toàn màn hình tỷ lệ vàng & vòng lặp chính

  private computeMinMapZoom(): number {
    const { width, height } = this.scale;
    const mapW = (this.m?.info.w ?? 72) * T;
    const mapH = (this.m?.info.h ?? 52) * T;
    const shortSide = Math.min(width, height);
    const minBase = shortSide <= 520 ? 1.38 : this.MIN_ZOOM;
    return Math.max(minBase, width / mapW, height / mapH);
  }

  private computeAutoBaseZoom(): number {
    const { width, height } = this.scale;
    const minZ = this.computeMinMapZoom();
    // Desktop 1440×900 → baseZoom ≈ 2.44×; Mobile portrait/landscape → 1.48×–1.85× để tầm nhìn rộng thoáng dễ thao tác
    const shortSide = Math.min(width, height);
    const raw = shortSide <= 520
      ? Phaser.Math.Clamp(shortSide / 245, 1.48, 1.85)
      : Phaser.Math.Clamp(width / 590, 1.9, 2.65);
    return Phaser.Math.Clamp(raw, minZ, this.MAX_ZOOM);
  }

  private applyZoom() {
    const cam = this.cameras.main;
    if (!cam) return;
    cam.setViewport(0, 0, Math.max(1, this.scale.width), Math.max(1, this.scale.height));
    const minZ = this.computeMinMapZoom();
    const autoBase = this.computeAutoBaseZoom();
    this.baseZoom = Phaser.Math.Clamp(autoBase * this.userZoomMult, minZ, this.MAX_ZOOM);
    if (!this.fishGear && !this.photoModeActive) {
      cam.setZoom(this.baseZoom);
    } else if (cam.zoom < minZ) {
      cam.setZoom(minZ);
    }
    if (this.player?.active) cam.centerOn(this.player.x, this.player.y);
  }

  private onWheelZoom = (_pointer: Phaser.Input.Pointer, _objs: unknown[], _dx: number, dy: number) => {
    if (this.paused || this.fishGear || this.photoModeActive) return;
    const minZ = this.computeMinMapZoom();
    const step = dy > 0 ? -0.15 : 0.15;
    const nextZoom = Phaser.Math.Clamp(this.baseZoom + step, minZ, this.MAX_ZOOM);
    if (Math.abs(nextZoom - this.baseZoom) < 0.001) return;
    const autoBase = this.computeAutoBaseZoom();
    this.baseZoom = nextZoom;
    this.userZoomMult = nextZoom / Math.max(0.1, autoBase);
    const cam = this.cameras.main;
    this.tweens.killTweensOf(cam);
    this.tweens.add({ targets: cam, zoom: this.baseZoom, duration: 180, ease: 'Sine.easeOut' });
  };

  private destroyPropColliders() {
    if (this.playerPropCollider) {
      if (this.playerPropCollider.world) {
        this.playerPropCollider.destroy();
      }
      this.playerPropCollider = null;
    }
    if (this.propColliders) {
      // Trên sự kiện shutdown/restart đổi bản đồ, Phaser hủy StaticGroup trước cleanup() nên cần kiểm tra `.children` & `.scene`
      if (this.propColliders.children) {
        this.propColliders.clear(true, true);
        if (this.propColliders.scene) {
          this.propColliders.destroy();
        }
      }
      this.propColliders = null;
    }
  }

  private bindPlayerPropCollider() {
    if (this.playerPropCollider) {
      if (this.playerPropCollider.world) {
        this.playerPropCollider.destroy();
      }
      this.playerPropCollider = null;
    }
    if (!this.player?.body || !this.propColliders?.children) return;
    this.playerPropCollider = this.physics.add.collider(this.player, this.propColliders);
    this.playerPropCollider.active = !this.inBoat;
  }

  private rebuildPropColliders() {
    this.destroyPropColliders();
    if (!this.physics?.add) return;
    const group = this.physics.add.staticGroup();
    for (const r of this.landObstacleRects) {
      const rw = Math.max(2, r.x1 - r.x0);
      const rh = Math.max(2, r.y1 - r.y0);
      const zone = this.add.zone(r.x0 + rw * 0.5, r.y0 + rh * 0.5, rw, rh);
      group.add(zone);
      const body = zone.body as Phaser.Physics.Arcade.StaticBody | null;
      body?.setSize(rw, rh, true);
      body?.updateFromGameObject();
    }
    this.propColliders = group;
    this.bindPlayerPropCollider();
  }

  private rebuildLandNavAndColliders(repathIfBlocked = false) {
    if (!this.m) return;
    const W = this.m.info.w;
    const H = this.m.info.h;

    let skipDynamicOverlap: ObstacleRect | null = null;
    if (this.player?.body && !this.inBoat) {
      const b = this.player.body;
      skipDynamicOverlap = {
        x0: b.left - 1.5,
        y0: b.top - 1.5,
        x1: b.right + 1.5,
        y1: b.bottom + 1.5,
      };
      for (const cf of this.playerCampfires) {
        cf.colliderDeferred =
          skipDynamicOverlap.x1 > cf.x - 7 &&
          skipDynamicOverlap.x0 < cf.x + 7 &&
          skipDynamicOverlap.y1 > cf.y - 5 &&
          skipDynamicOverlap.y0 < cf.y + 5;
      }
    }

    this.landObstacleRects = collectMapLandObstacles(this.m, this.playerCampfires, skipDynamicOverlap);
    this.landObstacleIndex = new SpatialObstacleIndex(W * T, H * T, this.landObstacleRects);
    const landClear = createLandClearChecker(this.m, this.landObstacleIndex, LAND_NAV_PAD_X, LAND_NAV_PAD_Y);
    const landSegClear = createLandSegmentChecker(this.m, this.landObstacleIndex, LAND_NAV_PAD_X, LAND_NAV_PAD_Y);
    this.landNavGrid = buildFineNavGrid(W, H, landClear, 0.08, landSegClear);
    this.rebuildPropColliders();

    if (
      repathIfBlocked &&
      !this.inBoat &&
      this.walkPath.length > 0 &&
      this.walkPathIdx < this.walkPath.length &&
      this.walkGoalRaw &&
      this.landNavGrid
    ) {
      let prev = this.navCenter();
      let blockedAhead = false;
      for (let i = this.walkPathIdx; i < this.walkPath.length; i++) {
        const next = this.walkPath[i];
        if (!hasThickLineOfSight(this.landNavGrid, prev.x, prev.y, next.x, next.y, LAND_NAV_PAD_X, LAND_NAV_PAD_Y)) {
          blockedAhead = true;
          break;
        }
        prev = next;
      }
      if (blockedAhead) {
        const goal = this.walkGoalRaw;
        this.navigateToWorldPoint(goal.x, goal.y, {
          spawnRing: false,
          sprint: this.walkPathSprint,
          pendingInteract: this.pendingInteract,
          interactDist: this.pendingInteractDist,
          faceTarget: this.pendingFaceTarget,
          repath: true,
        });
      }
    }
  }

  private rebuildBoatNavAndObstacles() {
    if (!this.m) return;
    const W = this.m.info.w;
    const H = this.m.info.h;
    this.boatObstacleRects = collectMapBoatObstacles(this.m, this.boardedMooredIndex);
    this.boatObstacleIndex = new SpatialObstacleIndex(W * T, H * T, this.boatObstacleRects);
    const boatClear = createBoatClearChecker(this.m, this.waterSet, this.boatObstacleIndex, BOAT_NAV_PAD_X, BOAT_NAV_PAD_Y);
    const boatSegClear = createBoatSegmentChecker(this.m, this.waterSet, this.boatObstacleIndex, BOAT_NAV_PAD_X, BOAT_NAV_PAD_Y);
    this.boatHullClearFn = createBoatClearChecker(this.m, this.waterSet, this.boatObstacleIndex, BOAT_HULL_PAD_X, BOAT_HULL_PAD_Y);
    this.boatNavGrid = buildFineNavGrid(W, H, boatClear, 0.18, boatSegClear);
  }

  private rebuildNavGrids() {
    this.rebuildLandNavAndColliders(false);
    this.rebuildBoatNavAndObstacles();
  }

  private syncMinimapWalkPath() {
    if (this.walkPath.length === 0 || this.walkPathIdx >= this.walkPath.length) {
      worldInfo.walkPath = undefined;
      worldInfo.walkPathExact = true;
      return;
    }
    const pts: { x: number; y: number }[] = [];
    for (let i = this.walkPathIdx; i < this.walkPath.length; i++) {
      pts.push({ x: this.walkPath[i].x / T, y: this.walkPath[i].y / T });
    }
    worldInfo.walkPath = pts;
    worldInfo.walkPathExact = this.walkReachedExact;
  }

  private faceTowardsPoint(targetX: number, targetY: number) {
    const dx = targetX - this.player.x;
    const dy = targetY - this.footY();
    if (Math.hypot(dx, dy) < 1) return;
    if (dy < 0 && Math.abs(dy) >= Math.abs(dx) * 0.72) {
      this.facing = 'up';
      this.moveDir = 'up';
    } else if (dy > 0 && Math.abs(dy) >= Math.abs(dx) * 0.72) {
      this.facing = 'down';
      this.moveDir = 'down';
    } else if (dx < 0) {
      this.facing = 'left';
      this.moveDir = 'left';
      if (this.inBoat) this.boatFlipX = true;
    } else {
      this.facing = 'right';
      this.moveDir = 'right';
      if (this.inBoat) this.boatFlipX = false;
    }
    if (this.isChibiPlayer()) {
      this.player.setFlipX(this.facing === 'left');
    }
  }

  private clearWalkTarget() {
    this.walkTarget = null;
    this.walkPath = [];
    this.walkPathIdx = 0;
    this.walkGoalRaw = null;
    this.walkReachedExact = true;
    this.walkPathSprint = false;
    this.walkRepathCount = 0;
    this.pendingInteract = null;
    this.pendingInteractDist = 26;
    this.pendingFaceTarget = null;
    this.pointerHeld = false;
    this.walkPointerId = null;
    this.holdPointer = null;
    this.pointerDragged = false;
    this.walkBlockedMs = 0;
    worldInfo.walkPath = undefined;
    worldInfo.walkPathExact = true;
  }

  private finishWalkArrival() {
    const interact = this.pendingInteract;
    const interactDist = this.pendingInteractDist;
    const face = this.pendingFaceTarget;
    this.clearWalkTarget();
    this.curVx = 0;
    this.curVy = 0;
    if (this.player?.body) {
      this.player.setVelocity(0, 0);
    }
    if (face) {
      this.faceTowardsPoint(face.x, face.y);
      this.scanWater();
    }
    if (interact && !this.paused && !this.fishGear && !this.switchingMap && !this.photoModeActive) {
      const navPos = this.navCenter();
      const dist = Math.hypot(interact.x - navPos.x, interact.y - navPos.y);
      if (dist <= interactDist + 14) {
        interact.run();
      }
    }
  }

  /**
   * Dò xem người chơi có click trực tiếp vào NPC, Cửa tiệm, Thuyền neo, Bến phà hay Biển chỉ dẫn không
   * để tự động tìm đường ngắn nhất tới đúng cửa/mép bờ rồi tương tác luôn.
   */
  private findClickableInteractableAt(
    wx: number,
    wy: number,
  ): { targetX: number; targetY: number; rawX: number; rawY: number; it: Interactable; interactDist: number } | null {
    // 1. Bến Phà liên đảo
    if (this.ferryIt && !this.switchingMap) {
      const fx = this.ferryIt.x;
      const fy = this.ferryIt.y;
      if (Math.hypot(wx - fx, wy - (fy - 8)) <= 20) {
        return {
          targetX: fx,
          targetY: fy,
          rawX: fx,
          rawY: fy,
          it: this.ferryIt,
          interactDist: 30,
        };
      }
    }

    if (this.inBoat) return null;

    // 2. NPC cốt truyện chính (Ông Năm, Cô Linh, Trưởng Làng...)
    for (const actor of this.storyNpcs) {
      const s = actor.sprite;
      if (!s?.active) continue;
      if (Math.abs(wx - s.x) <= 14 && wy >= s.y - 30 && wy <= s.y + 6) {
        return {
          targetX: actor.it.x,
          targetY: actor.it.y,
          rawX: s.x,
          rawY: s.y - 8,
          it: actor.it,
          interactDist: Math.min(actor.it.r, 22),
        };
      }
    }

    // 3. Dân làng / cần thủ NPC tản bộ
    for (const f of this.folks) {
      const s = f.sprite;
      if (!s?.active) continue;
      if (Math.abs(wx - s.x) <= 13 && wy >= s.y - 28 && wy <= s.y + 6) {
        return {
          targetX: f.it.x,
          targetY: f.it.y,
          rawX: s.x,
          rawY: s.y - 8,
          it: f.it,
          interactDist: Math.min(f.it.r, 22),
        };
      }
    }

    // 4. Thuyền neo gần bờ → khớp đúng thân thuyền 40×20px để click mặt nước sát bên vẫn bám bờ khô thay vì vô tình lên thuyền!
    for (const b of this.m.lakeLife.moored) {
      const bx = b.x * T;
      const by = b.y * T;
      if (Math.abs(wx - bx) <= 20 && wy >= by - 14 && wy <= by + 6) {
        return {
          targetX: bx,
          targetY: by,
          rawX: bx,
          rawY: by,
          it: {
            x: bx,
            y: by,
            r: 34,
            label: () => '⛵ Lên thuyền chèo ra hồ',
            run: () => this.boardBoat(bx, by),
          },
          interactDist: 34,
        };
      }
    }

    // 5. Cửa tiệm / công trình → đi đường ngắn nhất tới đúng cửa `s.door` rồi mở bảng!
    for (const s of this.m.structures) {
      const x0 = s.tx * T - 2;
      const x1 = (s.tx + s.tw) * T + 2;
      const y0 = (s.ty - 1.2) * T;
      const y1 = (s.ty + s.th) * T + 2;
      if (wx >= x0 && wx <= x1 && wy >= y0 && wy <= y1) {
        const doorX = s.door[0] * T;
        const doorY = s.door[1] * T;
        return {
          targetX: doorX,
          targetY: doorY,
          rawX: doorX,
          rawY: doorY - 12,
          it: {
            x: doorX,
            y: doorY,
            r: 22,
            label: () => s.label,
            run: () => {
              sfx.open();
              bus.emit('panel', s.panel);
            },
          },
          interactDist: 20,
        };
      }
    }

    // 6. Biển chỉ dẫn
    for (const sg of this.m.signs) {
      const gx = sg.x * T;
      const gy = sg.y * T;
      if (Math.abs(wx - gx) <= 10 && wy >= gy - 18 && wy <= gy + 4) {
        return {
          targetX: gx,
          targetY: gy,
          rawX: gx,
          rawY: gy,
          it: {
            x: gx,
            y: gy,
            r: 18,
            label: () => '🪧 Đọc biển chỉ dẫn',
            run: () => {
              sfx.click();
              useGame.getState().toast(sg.text);
            },
          },
          interactDist: 18,
        };
      }
    }

    return null;
  }

  /**
   * Tính đường đi ngắn nhất (A* + làm mượt LOS) tới tọa độ thế giới (wx, wy)
   * cho cả chế độ đi bộ (tránh nhà/cây/nước) và chế độ chèo thuyền (tránh đảo/đá ngầm).
   */
  private navigateToWorldPoint(
    wx: number,
    wy: number,
    opts?: {
      spawnRing?: boolean;
      sprint?: boolean;
      pendingInteract?: Interactable | null;
      interactDist?: number;
      faceTarget?: Point2D | null;
      smooth?: boolean;
      repath?: boolean;
    },
  ) {
    if (!this.landNavGrid || !this.boatNavGrid) this.rebuildNavGrids();
    const maxW = (this.m.info.w - 1) * T;
    const maxH = (this.m.info.h - 1) * T;
    const tx = Phaser.Math.Clamp(wx, T, maxW);
    const ty = Phaser.Math.Clamp(wy, T, maxH);

    const grid = this.inBoat ? this.boatNavGrid! : this.landNavGrid!;
    const startPos = this.navCenter();
    const res = findShortestPath(grid, startPos.x, startPos.y, tx, ty, {
      padX: this.inBoat ? BOAT_NAV_PAD_X : LAND_NAV_PAD_X,
      padY: this.inBoat ? BOAT_NAV_PAD_Y : LAND_NAV_PAD_Y,
      snapRadius: this.inBoat ? 14 : 15,
      smooth: opts?.smooth !== false,
    });

    this.walkPath = res.points;
    this.walkPathIdx = 0;
    this.walkTarget = res.points.length > 0 ? res.destination : null;
    this.walkGoalRaw = { x: tx, y: ty };
    this.walkReachedExact = res.reachedExact;
    this.walkPathSprint = Boolean(opts?.sprint);
    this.pendingInteract = opts?.pendingInteract ?? null;
    this.pendingInteractDist = opts?.interactDist ?? 26;
    this.pendingFaceTarget = opts?.faceTarget ?? (!res.reachedExact ? { x: tx, y: ty } : null);
    this.walkBlockedMs = 0;
    if (!opts?.repath) {
      this.walkRepathCount = 0;
    }

    this.syncMinimapWalkPath();

    if (opts?.spawnRing) {
      const ringPt = res.points.length > 0 ? res.destination : { x: tx, y: ty };
      const ringColor = opts?.pendingInteract || opts?.sprint ? 0xfacc15 : undefined;
      this.walkMarkerRings.push({ x: ringPt.x, y: ringPt.y, born: this.time.now, color: ringColor });
      if (this.walkMarkerRings.length > 8) this.walkMarkerRings.shift();
      if (opts?.sprint && res.points.length > 0 && !this.inBoat) {
        this.puffs(this.player.x, this.player.y + 1, 3);
      }
    }

    if (res.points.length === 0) {
      this.finishWalkArrival();
    }
  }

  private setHoldSteeringFromPointer(pointer: Phaser.Input.Pointer, spawnRing: boolean) {
    const now = this.time.now;
    const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
    if (now - this.lastHoldPathAt < 120 && this.walkPath.length > 0) return;
    this.lastHoldPathAt = now;
    this.navigateToWorldPoint(wp.x, wp.y, {
      spawnRing,
      sprint: this.walkPathSprint,
      pendingInteract: null,
      faceTarget: null,
    });
  }

  private onWorldPointerDown = (pointer: Phaser.Input.Pointer, currentlyOver: Phaser.GameObjects.GameObject[] = []) => {
    if (this.paused || this.fishGear || this.photoModeActive) return;
    if (!pointer.wasTouch && pointer.button !== 0) return;
    if (currentlyOver.length > 0) return;
    if (Math.abs(controls.joyX) > 0.08 || Math.abs(controls.joyY) > 0.08) return;
    const domTarget = pointer.event?.target;
    if (domTarget && domTarget !== this.game.canvas) return;

    const cam = this.cameras.main;
    const wp = cam.getWorldPoint(pointer.x, pointer.y);

    // Kiểm tra bấm trực tiếp vào người chơi trực tuyến khác để mở Thẻ Hồ Sơ & Giao Lưu!
    if (this.remotePlayers.size > 0) {
      let hitPeer: RemotePlayerActor | null = null;
      let hitDist = Infinity;
      for (const actor of this.remotePlayers.values()) {
        const s = actor.sprite;
        if (!s?.active) continue;
        const dx = wp.x - s.x;
        const dy = wp.y - (s.y - 16);
        if (Math.abs(dx) <= 16 && Math.abs(dy) <= 22) {
          const d = Math.hypot(dx, dy);
          if (d < hitDist) {
            hitDist = d;
            hitPeer = actor;
          }
        }
      }
      if (hitPeer) {
        sfx.click();
        this.sparkles(hitPeer.sprite.x, hitPeer.sprite.y - 14, 5, 0x7dd3fc);
        bus.emit('inspect_player', hitPeer.userId);
        return;
      }
    }

    const now = this.time.now;
    const isDoubleClick =
      now - this.lastClickWalkAt <= 360 &&
      Math.hypot(wp.x - this.lastClickWalkPos.x, wp.y - this.lastClickWalkPos.y) <= 28;
    this.lastClickWalkAt = now;
    this.lastClickWalkPos = { x: wp.x, y: wp.y };

    // Kiểm tra bấm trực tiếp vào Cửa tiệm / NPC / Thuyền neo / Bến phà / Biển chỉ dẫn
    const hitInteract = this.findClickableInteractableAt(wp.x, wp.y);
    if (hitInteract) {
      const distNow = Math.hypot(hitInteract.it.x - this.player.x, hitInteract.it.y - this.footY());
      if (distNow <= hitInteract.interactDist) {
        this.clearWalkTarget();
        this.faceTowardsPoint(hitInteract.rawX, hitInteract.rawY);
        hitInteract.it.run();
        return;
      }
      this.pointerHeld = true;
      this.walkPointerId = pointer.id;
      this.holdPointer = pointer;
      this.pointerDownAt = now;
      this.pointerDownScreen = { x: pointer.x, y: pointer.y };
      this.pointerDragged = false;
      this.lastHoldRingAt = now;
      this.lastHoldPathAt = now;
      this.navigateToWorldPoint(hitInteract.targetX, hitInteract.targetY, {
        spawnRing: true,
        sprint: isDoubleClick,
        pendingInteract: hitInteract.it,
        interactDist: hitInteract.interactDist,
        faceTarget: { x: hitInteract.rawX, y: hitInteract.rawY },
      });
      return;
    }

    this.pointerHeld = true;
    this.walkPointerId = pointer.id;
    this.holdPointer = pointer;
    this.pointerDownAt = now;
    this.pointerDownScreen = { x: pointer.x, y: pointer.y };
    this.pointerDragged = false;
    this.lastHoldRingAt = now;
    this.lastHoldPathAt = now;
    this.navigateToWorldPoint(wp.x, wp.y, {
      spawnRing: true,
      sprint: isDoubleClick,
    });
  };

  private onWorldPointerMove = (pointer: Phaser.Input.Pointer) => {
    if (!this.pointerHeld && !pointer.wasTouch && !this.paused && !this.fishGear && !this.photoModeActive && this.game.canvas) {
      const wp = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      let overClickable = false;
      if (this.remotePlayers.size > 0) {
        for (const actor of this.remotePlayers.values()) {
          const s = actor.sprite;
          if (!s?.active) continue;
          if (Math.abs(wp.x - s.x) <= 16 && Math.abs(wp.y - (s.y - 16)) <= 22) {
            overClickable = true;
            break;
          }
        }
      }
      if (!overClickable && this.findClickableInteractableAt(wp.x, wp.y)) {
        overClickable = true;
      }
      this.game.canvas.style.cursor = overClickable ? 'pointer' : '';
    }
    if (!this.pointerHeld || this.walkPointerId !== pointer.id || !pointer.isDown || this.paused || this.fishGear || this.photoModeActive) return;
    if (Math.abs(controls.joyX) > 0.08 || Math.abs(controls.joyY) > 0.08) {
      this.clearWalkTarget();
      return;
    }
    this.holdPointer = pointer;
    if (
      !this.pointerDragged &&
      Math.hypot(pointer.x - this.pointerDownScreen.x, pointer.y - this.pointerDownScreen.y) >= 14
    ) {
      this.pointerDragged = true;
      this.pendingInteract = null;
    }
    if (this.pointerDragged) {
      const now = this.time.now;
      const emitRing = now - this.lastHoldRingAt > 280;
      if (emitRing) this.lastHoldRingAt = now;
      this.setHoldSteeringFromPointer(pointer, emitRing);
    }
  };

  private onWorldPointerUp = (pointer?: Phaser.Input.Pointer) => {
    const pid = pointer && typeof pointer.id === 'number' ? pointer.id : null;
    if (pid === null || this.walkPointerId === null || this.walkPointerId === pid) {
      const wasHoldSteering = this.pointerHeld && (this.pointerDragged || this.time.now - this.pointerDownAt >= 420);
      this.pointerHeld = false;
      this.walkPointerId = null;
      this.holdPointer = null;
      this.pointerDragged = false;
      // Nếu vừa nhấn giữ/kéo điều hướng liên tục → thả tay dừng ngay mượt mà;
      // nếu click/chạm thông thường → tiếp tục tự đi trọn tuyến A* ngắn nhất tới đích!
      if (wasHoldSteering) {
        this.clearWalkTarget();
      }
    }
  };

  /** Dải bọt nước hình chữ V trắng-ngọc lan tỏa mượt sau đuôi thuyền khi chèo trên cả 4 thế giới */
  private updateBoatWake(time: number) {
    if (!this.paused && !this.switchingMap && !this.fishGear && this.inBoat) {
      const spd = Math.hypot(this.curVx, this.curVy);
      if (spd > 18 && time >= this.lastWakeFoamAt + 75) {
        this.lastWakeFoamAt = time;
        const angle = Math.atan2(this.curVy, this.curVx);
        const isChibi = this.isChibiPlayer();
        const sternX = this.player.x - Math.cos(angle) * 13;
        const sternY = this.player.y + (isChibi ? 2.5 : 6.5) - Math.sin(angle) * 8;
        this.boatWakes.push({ x: sternX, y: sternY, angle, born: time });
        if (this.boatWakes.length > 28) this.boatWakes.shift();
      }
    }

    const gfx = this.boatWakeGfx;
    gfx.clear();
    if (this.boatWakes.length === 0) return;

    const LIFE = 650;
    const nightMult = this.nightNow ? 0.64 : 1;
    for (let i = this.boatWakes.length - 1; i >= 0; i--) {
      const w = this.boatWakes[i];
      const age = time - w.born;
      if (age >= LIFE || age < 0) {
        this.boatWakes.splice(i, 1);
        continue;
      }
      const k = age / LIFE;
      const ease = 1 - Math.pow(1 - k, 2);
      const alpha = Math.pow(1 - k, 1.35) * nightMult;

      const cos = Math.cos(w.angle);
      const sin = Math.sin(w.angle);
      const px = -sin;
      const py = cos;

      const spread = 2.6 + ease * 11.0;
      const backLen = 2.2 + ease * 5.2;
      const cx = w.x - cos * (backLen * 0.45);
      const cy = w.y - sin * (backLen * 0.45);
      const leftX = w.x - cos * backLen + px * spread;
      const leftY = w.y - sin * backLen + py * spread;
      const rightX = w.x - cos * backLen - px * spread;
      const rightY = w.y - sin * backLen - py * spread;

      // Vòng sóng bọt nước tròn dịu lan rộng tự nhiên ở mọi góc chèo (0°–360°) — ưu tiên sắc màu đặc trưng của Thuyền Custom!
      const equippedBoat = getEquippedBoat(game());
      const customBoatWake = equippedBoat.id !== 'boat_bamboo';
      const wakeRingCol = customBoatWake
        ? i % 2 === 0
          ? hexToInt(equippedBoat.wakeColor, 0x38bdf8)
          : hexToInt(equippedBoat.glowColor, 0x0ea5e9)
        : this.currentMapId === 'starfall_abyss'
          ? i % 2 === 0
            ? 0x38bdf8
            : 0xc084fc
          : this.currentMapId === 'sunset_mirage'
            ? i % 2 === 0
              ? 0xfdba74
              : 0xfda4af
            : this.currentMapId === 'aurora_fjord'
              ? i % 2 === 0
                ? 0x34d399
                : 0x38bdf8
              : this.currentMapId === 'lantern_town'
                ? 0xfde68a
                : this.currentMapId === 'coral_island'
                  ? 0x2dd4bf
                  : 0x67e8f9;
      const wakeTipCol = customBoatWake
        ? hexToInt(equippedBoat.accentColor, 0xfef08a)
        : this.currentMapId === 'starfall_abyss'
          ? 0xe9d5ff
          : this.currentMapId === 'sunset_mirage'
            ? 0xfef3c7
            : this.currentMapId === 'aurora_fjord'
              ? 0xa7f3d0
              : this.currentMapId === 'lantern_town'
                ? 0xfef3c7
                : 0xe0faff;
      const ringW = (5.5 + ease * 14.5) * 1.15;
      const ringH = (5.5 + ease * 14.5) * 0.56;
      gfx.lineStyle(1.4 * (1 - k * 0.45), wakeRingCol, alpha * 0.38);
      gfx.strokeEllipse(cx, cy, ringW, ringH);

      // Đôi vệt bọt trắng mềm tỏa hai mạn đuôi thuyền (không gấp khúc vuông)
      const tipR = 1.9 + ease * 2.5;
      gfx.fillStyle(wakeTipCol, alpha * 0.44);
      gfx.fillEllipse(leftX, leftY, tipR * 1.5, tipR * 0.78);
      gfx.fillEllipse(rightX, rightY, tipR * 1.5, tipR * 0.78);

      // Lõi bọt nước trắng mịn ngay giữa luồng lái
      const foamW = 4.4 + ease * 5.8;
      const foamH = 2.1 + ease * 2.6;
      gfx.fillStyle(0xffffff, alpha * 0.36);
      gfx.fillEllipse(cx, cy, foamW, foamH);
    }
  }

  private updateWalkMarker(time: number) {
    const g = this.walkMarkerGfx;
    g.clear();
    const isSpecialWalk = Boolean(this.pendingInteract || this.walkPathSprint);
    const ringCol = isSpecialWalk
      ? 0xfacc15
      : this.currentMapId === 'sunset_mirage'
        ? 0xfdba74
        : this.currentMapId === 'starfall_abyss'
          ? 0xa78bfa
          : this.currentMapId === 'lantern_town'
            ? 0xfde047
            : this.currentMapId === 'aurora_fjord'
              ? 0x34d399
              : 0x38bdf8;
    const coreCol = isSpecialWalk
      ? 0xfef9c3
      : this.currentMapId === 'sunset_mirage'
        ? 0xfef3c7
        : this.currentMapId === 'starfall_abyss'
          ? 0x67e8f9
          : 0xe0faff;

    // 1. Tuyến dẫn đường ngắn nhất (A*) phát sáng dịu theo từng bước chân / mũi thuyền
    if (this.walkPath.length > 0 && this.walkPathIdx < this.walkPath.length && !this.paused && !this.fishGear) {
      const startPt = this.navCenter();
      const pts: Point2D[] = [startPt];
      for (let i = this.walkPathIdx; i < this.walkPath.length; i++) {
        pts.push(this.walkPath[i]);
      }

      // Sợi chỉ dẫn mảnh mờ nối mượt các khúc cua quanh nhà, cầu & đảo
      let totalLen = 0;
      for (let i = 1; i < pts.length; i++) {
        totalLen += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      }

      if (totalLen > 12) {
        g.lineStyle(2.4, ringCol, 0.16);
        g.beginPath();
        g.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
        g.strokePath();

        g.lineStyle(1.0, coreCol, 0.34);
        g.beginPath();
        g.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
        g.strokePath();

        // Chuỗi hạt sáng trôi nhẹ về phía đích (animated breadcrumb trail)
        const spacing = 11.5;
        const flowOffset = (time * 0.022) % spacing;
        let walked = 0;
        let nextMark = Math.max(10, flowOffset);

        for (let i = 1; i < pts.length; i++) {
          const ax = pts[i - 1].x;
          const ay = pts[i - 1].y;
          const bx = pts[i].x;
          const by = pts[i].y;
          const segLen = Math.hypot(bx - ax, by - ay);
          if (segLen < 0.5) continue;

          while (nextMark <= walked + segLen && nextMark < totalLen - 7) {
            const t = (nextMark - walked) / segLen;
            const mx = ax + (bx - ax) * t;
            const my = ay + (by - ay) * t;
            const edgeFade = Phaser.Math.Clamp((nextMark - 8) / 14, 0, 1) * Phaser.Math.Clamp((totalLen - nextMark) / 14, 0.25, 1);
            const pulse = 0.72 + 0.28 * Math.sin(time * 0.008 - nextMark * 0.14);

            g.fillStyle(ringCol, 0.44 * edgeFade * pulse);
            g.fillEllipse(mx, my, 4.2, 2.4);
            g.fillStyle(coreCol, 0.88 * edgeFade * pulse);
            g.fillEllipse(mx, my, 2.2, 1.25);

            nextMark += spacing;
          }
          walked += segLen;
        }
      }

      // Nếu click vào ô bị chặn/mặt nước/đảo tách biệt → vẽ dấu nối mờ từ mép bờ gần nhất tới điểm click gốc
      const dest = pts[pts.length - 1];
      if (!this.walkReachedExact && this.walkGoalRaw && !this.pendingInteract) {
        const raw = this.walkGoalRaw;
        const gap = Math.hypot(raw.x - dest.x, raw.y - dest.y);
        if (gap > 12) {
          const steps = Math.min(10, Math.max(2, Math.floor(gap / 10)));
          for (let s = 1; s < steps; s++) {
            const k = s / steps;
            const dx = dest.x + (raw.x - dest.x) * k;
            const dy = dest.y + (raw.y - dest.y) * k;
            g.fillStyle(0xfbbf24, 0.32 * (1 - k * 0.45));
            g.fillCircle(dx, dy, 1.0);
          }
          g.lineStyle(0.95, 0xfbbf24, 0.42);
          g.strokeEllipse(raw.x, raw.y, 7.2, 3.8);
        }
      }
    }

    // 2. Vòng la bàn đa tầng xoay nhẹ & mờ dần khi đến đích click-to-walk
    if (this.walkTarget && !this.paused && !this.fishGear) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 0.0085);
      const { x, y } = this.walkTarget;
      const dist = Math.hypot(x - this.player.x, y - this.footY());
      const distFade = Phaser.Math.Clamp(dist / 26, 0.25, 1);
      const rx = 5.4 + pulse * 2.2;
      const ry = rx * 0.52;

      g.lineStyle(1.4, 0xffffff, 0.36 * distFade);
      g.strokeEllipse(x, y, (rx + 1.1) * 2, (ry + 0.6) * 2);
      g.lineStyle(1.15, ringCol, (0.62 + pulse * 0.28) * distFade);
      g.strokeEllipse(x, y, rx * 2, ry * 2);

      // 4 vạch la bàn nhỏ xoay đều quanh điểm đến
      const spin = time * 0.0022;
      g.lineStyle(1.0, coreCol, 0.78 * distFade);
      for (let i = 0; i < 4; i++) {
        const a = spin + (i * Math.PI) / 2;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        g.beginPath();
        g.moveTo(x + cos * (rx - 1.4), y + sin * (ry - 0.7));
        g.lineTo(x + cos * (rx + 2.2), y + sin * (ry + 1.15));
        g.strokePath();
      }

      g.fillStyle(coreCol, 0.88 * distFade);
      g.fillEllipse(x, y, 2.8, 1.5);
    }

    // 3. Vòng sóng lan tỏa 2 tầng sắc nét tại mỗi điểm click chuột
    const LIFE = 520;
    for (let i = this.walkMarkerRings.length - 1; i >= 0; i--) {
      const r = this.walkMarkerRings[i];
      const k = (time - r.born) / LIFE;
      if (k >= 1) {
        this.walkMarkerRings.splice(i, 1);
        continue;
      }
      const rCol = r.color ?? ringCol;
      const ease = 1 - Math.pow(1 - k, 2);
      const alpha = (1 - k) * 0.85;
      const rx = 3 + ease * 12;
      const ry = rx * 0.54;
      g.lineStyle(1.4 * (1 - k * 0.45), rCol, alpha);
      g.strokeEllipse(r.x, r.y, rx * 2, ry * 2);
      if (k > 0.12) {
        const k2 = (k - 0.12) / 0.88;
        const rx2 = 1.6 + (1 - Math.pow(1 - k2, 2)) * 7.6;
        g.lineStyle(0.95, coreCol, (1 - k2) * 0.68);
        g.strokeEllipse(r.x, r.y, rx2 * 2, rx2 * 1.08);
      }
    }
  }

  private isSolidAt(px: number, py: number) {
    const tx = Math.floor(px / T);
    const ty = Math.floor(py / T);
    if (this.solid[ty]?.[tx] ?? true) return true;
    return this.landObstacleIndex ? this.landObstacleIndex.containsPoint(px, py) : false;
  }

  /** Kiểm tra thân thuyền 4 góc + 4 trung điểm cạnh có thông thoáng trên mặt nước & tránh mọi thuyền neo khác không */
  private isBoatHullClearAt(px: number, py: number): boolean {
    if (this.boatHullClearFn) return this.boatHullClearFn(px, py);
    return this.isOpenBoatWater(Math.floor(px / T), Math.floor(py / T));
  }

  /** Kiểm tra ô trống cho NPC tản bộ */
  canWalkAt(px: number, py: number) {
    if (px < T * 1.3 || py < T * 1.3 || px > (this.m.info.w - 1.3) * T || py > (this.m.info.h - 1.3) * T) return false;
    return !this.isSolidAt(px, py) && !this.isSolidAt(px, py - 3);
  }

  private animDir() {
    return this.facing === 'left' || this.facing === 'right' ? 'side' : this.facing;
  }

  update(time: number, delta: number) {
    if (time > this.timers.sync) {
      this.timers.sync = time + 300;
      this.syncWorld();
    }

    if (!this.paused) this.scanWater();

    this.updateWaterCaustics(time);
    this.updateWorldPoolFx(time);
    this.updateFishShadows(time, delta);
    this.updateHotspots(time);
    this.updatePhase7WorldEvents(time);
    this.updateCrabBuoys(time);
    this.updateCampfires(time);
    this.updateBoatWake(time);
    this.updateAtmosphere(time);
    this.updateAuroraCurtains(time);
    this.updateCloudShadows(delta);
    this.updateAmbientCritters(time, delta);
    this.updateProximityLabels();
    this.updateWalkMarker(time);
    this.updateChunks();
    this.updateCosmetics(time, delta);
    this.updateFishing(time, delta);
    this.updateHeld(time);

    // Nhãn tên & danh hiệu gọn gàng ngay trên đỉnh mũ Chibi (hạ thấp vừa khít khi ngồi trong lòng thuyền!)
    const p = this.player;
    const isChibi = this.isChibiPlayer();
    const boatBobTag = this.inBoat ? Math.sin(time / 230) * 1.2 : 0;
    const top = isChibi ? (this.inBoat ? p.y - 30.5 + boatBobTag : p.y - 36) : p.y - 19;
    this.nameTag.setPosition(p.x, top);
    this.titleTag.setPosition(p.x, top - 7);
    if (this.heroEmoteBubble?.active) {
      this.heroEmoteBubble.setPosition(p.x, isChibi ? top - 13 : p.y - 30);
    }
    if (this.tagMythic && time - this.tagHueAt > 60) {
      this.tagHueAt = time;
      this.titleTag.setTint(this.computeTitleTagTint(this.tagStyle, time));
    }

    worldInfo.px = p.x / T;
    worldInfo.py = p.y / T;
    if (this.switchingMap) return;

    // Luôn cập nhật chuyển động, thuyền & dây câu của người chơi khác kể cả khi bạn đang câu cá hoặc mở tủ đồ!
    this.updateRemotePlayers(time, delta);

    // Đồng bộ vị trí/hướng/thuyền/câu cá lên phòng Realtime (~8.5Hz khi di chuyển hoặc kéo cá, nhịp 2.4s khi đứng yên/mở bảng)
    const movedForSync =
      Math.hypot(p.x - this.lastBroadcastPos.x, p.y - this.lastBroadcastPos.y) > 2.2 ||
      this.facing !== this.lastBroadcastPos.dir;
    const activeFishingSync = Boolean(this.fishGear) && time > this.lastRealtimeBroadcastAt + 280;
    if (
      (movedForSync && time > this.lastRealtimeBroadcastAt + 125) ||
      activeFishingSync ||
      time > this.lastRealtimeBroadcastAt + 2400
    ) {
      this.pushRealtimeStateNow(false, false);
    }

    if (this.paused) return;

    for (const a of this.storyNpcs) a.update(time, delta);
    for (const f of this.folks) f.update(time, delta);
    this.governNpcBubbles(time);

    const feet = isChibi ? p.y : p.y + 8;
    p.setDepth(feet);
    if (isChibi) {
      this.playerShadow.setPosition(p.x, p.y + 1).setDepth(feet - 1);
    } else {
      this.playerShadow.setPosition(p.x, feet - 1).setScale(1).setDepth(feet - 1);
    }

    if (this.photoModeActive) {
      this.updatePhotoModePose(time);
    } else {
      this.handleMovement(time, delta);
    }

    if (controls.interact) {
      controls.interact = false;
      this.target?.run();
    }
    if (controls.attack) {
      controls.attack = false;
      if (!this.fishGear) {
        if (this.castTarget) this.startCast();
        else this.target?.run();
      }
    }
    this.updatePrompt();

    if (time > this.timers.save) {
      this.timers.save = time + 2000;
      const s = game().player;
      if (s.map !== this.currentMapId || Math.abs(s.x - p.x) > 2 || Math.abs(s.y - p.y) > 2) {
        useGame.getState().setPlayer({ map: this.currentMapId, x: Math.round(p.x), y: Math.round(p.y) });
      }
    }
    this.updateZone();
  }

  private updateZone() {
    const p = this.player;
    const tx = p.x / T;
    const ty = this.footY() / T;
    const di = this.m.districts.findIndex((d) => tx >= d.x0 && tx <= d.x1 + 1 && ty >= d.y0 && ty <= d.y1 + 1);
    const key = `d${di}`;
    if (key === this.areaKey) return;
    this.areaKey = key;
    const zoneName = di >= 0 ? this.m.districts[di].name : this.m.info.name;
    bus.emit('zone', { name: zoneName, level: '' });
  }

  private updateHeroFishingPose(time: number, gear: ActiveFishGear) {
    const p = this.player;
    const isChibi = this.isChibiPlayer();
    if (!isChibi) return;
    const hasSheet = this.isChibiSheetPlayer();
    const baseChibiScale = hasSheet ? this.CHIBI_SCALE : this.STATIC_CHIBI_SCALE;
    const boatScale = this.inBoat ? baseChibiScale * this.BOAT_HERO_SCALE_MULT : baseChibiScale;
    const bob = this.inBoat ? Math.sin(time / 230) * 1.2 : 0;
    const rock = this.inBoat ? Math.sin(time / 340) * 1.65 : 0;
    let celebrateHop = 0;
    if (time < this.celebrateUntil) {
      const prog = Phaser.Math.Clamp((time - this.celebrateStart) / 960, 0, 1);
      celebrateHop = Math.abs(Math.sin(prog * Math.PI * 2)) * (1 - prog * 0.35) * (this.inBoat ? 0.055 : 0.09);
    }

    if (hasSheet) {
      if (gear.phase === 'reel') {
        this.playHeroChibiAnim('reel');
        p.anims.timeScale = 0.85 + gear.tension * 0.75;
      } else if (gear.phase === 'wait' || gear.phase === 'catch') {
        const upWait = gear.phase === 'wait' && this.facing === 'up';
        if (upWait) p.setFlipX(false);
        this.playHeroChibiAnim(this.inBoat ? (upWait ? 'boat_up' : 'boat') : upWait ? 'idle_up' : 'idle');
        p.anims.timeScale = 1;
      }
      const lean =
        gear.phase === 'windup'
          ? p.flipX
            ? 4.2
            : -4.2
          : gear.phase === 'whip'
            ? p.flipX
              ? -3.5
              : 3.5
            : gear.phase === 'reel'
              ? (p.flipX ? 3.2 : -3.2) + Math.sin(time * 0.026) * (0.9 + gear.tension * 1.8)
              : gear.phase === 'catch'
                ? Math.sin(time * 0.022) * 3.2
                : 0;
      const oy = (this.inBoat ? this.BOAT_HERO_ORIGIN_Y - bob / 33 : 0.945) + celebrateHop;
      p.setScale(boatScale).setAngle(lean + rock * 0.7).setOrigin(0.5, oy);
      if (!this.inBoat && this.playerShadow?.visible) {
        const shMult = Math.max(0.68, 1 - celebrateHop * 2.4);
        this.playerShadow.setDisplaySize(24.5 * shMult, 8 * shMult).setAlpha(0.76 * shMult);
      }
    }
    if (this.inBoat && this.boatSprite) {
      this.syncBoatAssembly(
        p.x,
        p.y,
        p.depth,
        this.boatFlipX,
        bob,
        rock,
        this.boatRowPhase,
        false,
        true,
        this.boatSprite,
        this.boatFrontSprite,
        this.boatOarSprite,
        this.boatShadow,
      );
    }
  }

  private handleMovement(time: number, delta: number) {
    const p = this.player;
    const isChibi = this.isChibiPlayer();
    const hasSheet = this.isChibiSheetPlayer();
    const baseChibiScale = hasSheet ? this.CHIBI_SCALE : this.STATIC_CHIBI_SCALE;
    const dt = Math.min(0.05, Math.max(0.001, delta / 1000));

    if (this.fishGear) {
      this.curVx = 0;
      this.curVy = 0;
      p.setVelocity(0, 0);
      this.updateHeroFishingPose(time, this.fishGear);
      return;
    }

    const k = this.keys;
    let mix = 0;
    let miy = 0;
    if (k.A.isDown || k.LEFT.isDown) mix -= 1;
    if (k.D.isDown || k.RIGHT.isDown) mix += 1;
    if (k.W.isDown || k.UP.isDown) miy -= 1;
    if (k.S.isDown || k.DOWN.isDown) miy += 1;
    mix += controls.joyX;
    miy += controls.joyY;
    const manualLen = Math.hypot(mix, miy);

    let ix = 0;
    let iy = 0;
    let inputMag = 0;
    let followingAutoPath = false;

    if (manualLen > 0.15) {
      // Nhấn bất kỳ phím WASD / mũi tên nào → hủy ngay tuyến tìm đường click-to-walk!
      if (this.walkTarget || this.walkPath.length > 0) this.clearWalkTarget();
      ix = mix / manualLen;
      iy = miy / manualLen;
      inputMag = Math.min(1, manualLen);
    } else {
      // Chỉ bật chế độ giữ-kéo liên tục khi người chơi kéo tay (>=14px) hoặc giữ lâu (>=420ms);
      // click nhanh giữ nguyên trọn tuyến đường ngắn nhất A*!
      if (this.pointerHeld && this.holdPointer) {
        if (!this.holdPointer.isDown) {
          this.onWorldPointerUp(this.holdPointer);
        } else if (this.pointerDragged || time - this.pointerDownAt >= 420) {
          const emitRing = time - this.lastHoldRingAt > 320;
          if (emitRing) this.lastHoldRingAt = time;
          this.setHoldSteeringFromPointer(this.holdPointer, emitRing);
        }
      }

      if (this.walkPath.length > 0 && this.walkPathIdx < this.walkPath.length) {
        const navPos = this.navCenter();
        const prevIdx = this.walkPathIdx;
        const activeGrid = this.inBoat ? this.boatNavGrid : this.landNavGrid;
        const activePadX = this.inBoat ? BOAT_NAV_PAD_X : LAND_NAV_PAD_X;
        const activePadY = this.inBoat ? BOAT_NAV_PAD_Y : LAND_NAV_PAD_Y;

        // Bám khít các điểm cua tối ưu của lưới 8px (chỉ nhảy tiếp khi thật gần hoặc có LOS thoáng tới điểm sau, không cắt góc!)
        while (this.walkPathIdx < this.walkPath.length - 1) {
          const wp = this.walkPath[this.walkPathIdx];
          const arriveR = this.inBoat ? 7.5 : 4.5;
          const dw = Math.hypot(wp.x - navPos.x, wp.y - navPos.y);
          if (dw <= arriveR) {
            this.walkPathIdx += 1;
            this.walkBlockedMs = 0;
            continue;
          }
          const nextWp = this.walkPath[this.walkPathIdx + 1];
          const segDx = nextWp.x - wp.x;
          const segDy = nextWp.y - wp.y;
          if (dw <= arriveR + 3 && segDx * segDx + segDy * segDy > 1) {
            const dot = (navPos.x - wp.x) * segDx + (navPos.y - wp.y) * segDy;
            if (
              dot > 0 &&
              (!activeGrid || hasThickLineOfSight(activeGrid, navPos.x, navPos.y, nextWp.x, nextWp.y, activePadX, activePadY))
            ) {
              this.walkPathIdx += 1;
              this.walkBlockedMs = 0;
              continue;
            }
          }
          break;
        }
        if (this.walkPathIdx !== prevIdx) {
          this.syncMinimapWalkPath();
        }

        const curWp = this.walkPath[this.walkPathIdx];
        const isLastWp = this.walkPathIdx === this.walkPath.length - 1;
        const dx = curWp.x - navPos.x;
        const dy = curWp.y - navPos.y;
        const d = Math.hypot(dx, dy);
        const stopR = this.pointerHeld ? 9 : this.inBoat ? 7.0 : 4.0;

        if (
          this.pendingInteract &&
          !this.pointerHeld &&
          Math.hypot(this.pendingInteract.x - navPos.x, this.pendingInteract.y - navPos.y) <= this.pendingInteractDist
        ) {
          this.finishWalkArrival();
        } else if (isLastWp && d <= stopR) {
          if (!this.pointerHeld) {
            this.finishWalkArrival();
          }
        } else {
          const moved = Math.hypot(p.x - this.walkLastPos.x, p.y - this.walkLastPos.y);
          if (!this.pointerHeld) {
            if (moved < 0.35) {
              this.walkBlockedMs += delta;
            } else {
              this.walkBlockedMs = 0;
            }
          } else {
            this.walkBlockedMs = 0;
          }

          if (!this.pointerHeld && this.walkBlockedMs > 260 && this.walkRepathCount < 2 && this.walkGoalRaw) {
            // Tự tính lại đường ngắn nhất nếu vô tình vướng góc (lần 2 tắt làm mượt để đi đúng từng nút 8px)
            this.walkRepathCount += 1;
            const retryGoal = this.walkGoalRaw;
            this.navigateToWorldPoint(retryGoal.x, retryGoal.y, {
              spawnRing: false,
              sprint: this.walkPathSprint,
              pendingInteract: this.pendingInteract,
              interactDist: this.pendingInteractDist,
              faceTarget: this.pendingFaceTarget,
              smooth: this.walkRepathCount === 1,
              repath: true,
            });
          } else if (!this.pointerHeld && this.walkBlockedMs > 460) {
            this.clearWalkTarget();
          } else if (d > 0.01) {
            ix = dx / d;
            iy = dy / d;
            inputMag = isLastWp && d < 16 ? Phaser.Math.Clamp(d / 16, 0.45, 1) : 1;
            followingAutoPath = !this.pointerHeld;
          }
        }
      }
    }
    this.walkLastPos.x = p.x;
    this.walkLastPos.y = p.y;

    const hasInput = inputMag > 0.05;

    // 1. Chèo thuyền êm ái qua cả 6 vùng nước (áp dụng nâng cấp Thân Thuyền + hệ số tốc độ 6 Mẫu Thuyền Custom!)
    if (this.inBoat) {
      const equippedBoat = getEquippedBoat(game());
      const boatHullMult = getBoatStats(game()).hullSpeedMult;
      const speed = 128 * this.stats.speed * boatHullMult * equippedBoat.speedMult;
      const targetVx = hasInput ? ix * speed * inputMag : 0;
      const targetVy = hasInput ? iy * speed * inputMag : 0;
      const boatRate = hasInput ? 10 : 7;
      const boatBlend = 1 - Math.exp(-boatRate * dt);
      this.curVx += (targetVx - this.curVx) * boatBlend;
      this.curVy += (targetVy - this.curVy) * boatBlend;
      if (!hasInput && Math.hypot(this.curVx, this.curVy) < 2.5) {
        this.curVx = 0;
        this.curVy = 0;
      }

      const fyPx = this.footY();
      const curTx = Math.floor(p.x / T);
      const curTy = Math.floor(fyPx / T);
      // Kiểm tra va chạm đồng bộ cả 4 góc + 4 trung điểm thân thuyền (pad 9.5×8.5px) với bờ nước, đá ngầm & thuyền neo khác
      const probeX = p.x + this.curVx * dt + Math.sign(this.curVx) * 0.8;
      const probeY = fyPx + this.curVy * dt + Math.sign(this.curVy) * 0.8;
      const curClear = this.isBoatHullClearAt(p.x, fyPx);

      const canX =
        Math.abs(this.curVx) < 1 ||
        this.isBoatHullClearAt(probeX, fyPx) ||
        (!curClear && this.isOpenBoatWater(Math.floor((p.x + Math.sign(this.curVx) * 10) / T), curTy));
      const canY =
        Math.abs(this.curVy) < 1 ||
        this.isBoatHullClearAt(p.x, probeY) ||
        (!curClear && this.isOpenBoatWater(curTx, Math.floor((fyPx + Math.sign(this.curVy) * 10) / T)));
      if (!canX) this.curVx = 0;
      if (!canY) this.curVy = 0;
      if (canX && canY && Math.abs(this.curVx) >= 1 && Math.abs(this.curVy) >= 1 && !this.isBoatHullClearAt(probeX, probeY)) {
        if (Math.abs(this.curVx) >= Math.abs(this.curVy)) this.curVy = 0;
        else this.curVx = 0;
      }
      p.setVelocity(this.curVx, this.curVy);

      const boatLookX = Phaser.Math.Clamp((this.curVx / Math.max(1, speed)) * 16, -18, 18);
      const boatLookY = Phaser.Math.Clamp((this.curVy / Math.max(1, speed)) * 12, -14, 14);
      const boatLookBlend = 1 - Math.exp(-3.0 * dt);
      this.camLookX += (boatLookX - this.camLookX) * boatLookBlend;
      this.camLookY += (boatLookY - this.camLookY) * boatLookBlend;
      this.cameras.main.setFollowOffset(-this.camLookX, -this.camLookY);

      const spd = Math.hypot(this.curVx, this.curVy);
      if (spd > 8) {
        if (this.curVy < -8 && Math.abs(this.curVy) >= Math.abs(this.curVx) * 0.72) {
          this.moveDir = 'up';
          this.facing = 'up';
        } else if (this.curVy > 8 && Math.abs(this.curVy) >= Math.abs(this.curVx) * 0.72) {
          this.moveDir = 'down';
          this.facing = 'down';
        } else if (this.curVx < -8) {
          this.moveDir = 'left';
          this.facing = 'left';
        } else if (this.curVx > 8) {
          this.moveDir = 'right';
          this.facing = 'right';
        }

        if (this.curVx < -6) this.boatFlipX = true;
        else if (this.curVx > 6) this.boatFlipX = false;

        if (time > this.lastBoatWake + 220) {
          this.lastBoatWake = time;
          const wakeX = p.x - (this.curVx / spd) * 11;
          const wakeY = p.y + (isChibi ? 3 : 7) - (this.curVy / spd) * 6;
          const wakeTint = hexToInt(equippedBoat.wakeColor, 0xbae6fd);
          const rp = this.add.image(wakeX, wakeY, 'ripple').setTint(wakeTint).setScale(0.45).setAlpha(0.46).setDepth(p.y - 3);
          this.tweens.add({ targets: rp, scale: 1.38, alpha: 0, duration: 640, onComplete: () => rp.destroy() });
        }

        // Vệt sóng phát sáng (`fx_wake_spark`) mang màu đặc trưng của Thuyền Custom (cực lung linh trên Cực Quang & Thiên Chu Phượng Hoàng!)
        const isMythicWake = equippedBoat.id === 'boat_phoenix' || equippedBoat.id === 'boat_aurora';
        const sparkCadence = isMythicWake ? 65 : equippedBoat.id === 'boat_bamboo' ? 165 : 105;
        if (spd > 18 && time > this.lastWakeSparkAt + sparkCadence) {
          this.lastWakeSparkAt = time;
          const spTex = this.textures.exists(PHASE8_FX_KEYS.wakeSpark) ? PHASE8_FX_KEYS.wakeSpark : 'spark';
          const count = isMythicWake ? 2 : 1;
          const wakeCol = hexToInt(equippedBoat.wakeColor, 0xbae6fd);
          const glowCol = hexToInt(equippedBoat.glowColor, 0x38bdf8);
          const accentCol = hexToInt(equippedBoat.accentColor, 0xfde047);
          for (let si = 0; si < count; si++) {
            const sideOff = (si === 0 ? 1 : -1) * Phaser.Math.FloatBetween(3, 8);
            const sx = p.x - (this.curVx / spd) * 14 + (-this.curVy / spd) * sideOff + Phaser.Math.FloatBetween(-2, 2);
            const sy = p.y + (isChibi ? 3 : 7) - (this.curVy / spd) * 8 + (this.curVx / spd) * sideOff * 0.55;
            const tint = si === 0 ? wakeCol : Math.random() < 0.5 ? accentCol : glowCol;
            const sp = this.add
              .image(sx, sy, spTex)
              .setBlendMode(Phaser.BlendModes.ADD)
              .setTint(tint)
              .setScale(isMythicWake ? Phaser.Math.FloatBetween(0.55, 0.85) : 0.48)
              .setAlpha(isMythicWake ? 0.94 : 0.76)
              .setDepth(p.y - 2.2);
            this.tweens.add({
              targets: sp,
              x: sx - (this.curVx / spd) * 6 + Phaser.Math.FloatBetween(-4, 4),
              y: sy - Phaser.Math.FloatBetween(3, 9),
              scale: 0.08,
              alpha: 0,
              duration: isMythicWake ? 680 : 500,
              ease: 'Sine.easeOut',
              onComplete: () => sp.destroy(),
            });
          }
        }

        // 🕸️ LƯỚI KÉO ĐUÔI THUYỀN THỤ ĐỘNG (Dredge Trawl Net — tự gom Vàng, Sò, ⚙️ Mảnh Trục Vớt & Chai Thư khi lái thuyền!)
        const trawlMs = getBoatStats(game()).trawlIntervalMs;
        if (trawlMs > 0 && spd > 15) {
          const nowWallTrawl = Date.now();
          if (this.lastTrawlAt === 0) {
            this.lastTrawlAt = nowWallTrawl - Math.floor(trawlMs * 0.45);
          } else if (nowWallTrawl - this.lastTrawlAt >= trawlMs) {
            this.lastTrawlAt = nowWallTrawl;
            const curZoneId = detectFishingZone(this.m.info.id, curTx, curTy).id;
            const scoop = useGame.getState().apply((st, nowT) => collectBoatTrawlScoop(st, curZoneId, nowT));
            if (scoop) {
              const netX = p.x - (this.curVx / spd) * 14;
              const netY = p.y + 4 - (this.curVy / spd) * 8;
              this.waterBurstRings(netX, netY, 2);
              this.sparkles(netX, netY - 2, 7, scoop.salvage > 0 ? 0xfbbf24 : 0x38bdf8);
              this.floatText(p.x, p.y - 24, scoop.text, scoop.bottle ? '#fde047' : '#7dd3fc', 8.5);
              if (scoop.bottle) {
                sfx.bottlePop();
                useGame.getState().toast(`🍾 Lưới Kéo Đuôi Thuyền vừa vớt được Chai Thư "${scoop.bottle.title}"!`, 'ok');
              } else {
                sfx.coin();
              }
            }
          }
        }
      }

      const bob = Math.sin(time / 230) * 1.2;
      const rock = Math.sin(time / 340) * 1.65;
      const isRowing = spd > 10;
      if (isRowing) {
        this.boatRowPhase += dt * (4.6 + Math.min(4.8, spd * 0.03));
      }
      if (isChibi) {
        const boatScale = baseChibiScale * this.BOAT_HERO_SCALE_MULT;
        const isUp = this.moveDir === 'up';
        p.setFlipX(isUp ? false : this.boatFlipX);
        if (hasSheet) {
          this.playHeroChibiAnim(isUp ? 'boat_up' : 'boat');
          p.anims.timeScale = 1;
          p.setScale(boatScale).setAngle(rock * 0.88).setOrigin(0.5, this.BOAT_HERO_ORIGIN_Y - bob / 33);
        } else {
          const br = Math.sin(time * 0.0038);
          p.setScale(boatScale * (1 - br * 0.014), boatScale * (1 + br * 0.02));
          p.setAngle(rock).setOrigin(0.5, this.BOAT_HERO_ORIGIN_Y - bob / 33);
        }
        if (this.boatSprite) {
          this.syncBoatAssembly(
            p.x,
            p.y,
            p.depth,
            this.boatFlipX,
            bob,
            rock,
            this.boatRowPhase,
            isRowing,
            true,
            this.boatSprite,
            this.boatFrontSprite,
            this.boatOarSprite,
            this.boatShadow,
          );
        }
      } else {
        if (this.boatSprite) {
          this.syncBoatAssembly(
            p.x,
            p.y,
            p.depth,
            this.boatFlipX,
            bob,
            rock,
            this.boatRowPhase,
            isRowing,
            false,
            this.boatSprite,
            this.boatFrontSprite,
            this.boatOarSprite,
            this.boatShadow,
          );
        }
        p.setFlipX(this.facing === 'left').setFrame(`${this.animDir()}_0`);
      }
      return;
    }

    // 2. Di chuyển trên bộ mượt mà: tăng tốc êm (14) + dừng gấp không trượt bờ (23) + Cozy Sprint (Shift / bấm đúp ×1.30) + trượt góc đa tia + camera look-ahead!
    if (!hasInput) {
      if (this.idleSinceMs === 0) this.idleSinceMs = time;
      if (time - this.idleSinceMs > 120) this.doubleTapSprinting = false;
    } else {
      this.idleSinceMs = 0;
    }
    const joySprint = Math.hypot(controls.joyX, controls.joyY) >= 0.88;
    const touchHoldSprint =
      this.pointerHeld &&
      this.walkTarget !== null &&
      Math.hypot(this.walkTarget.x - p.x, this.walkTarget.y - this.footY()) >= 64;
    const sprinting =
      hasInput &&
      (Boolean(k.SHIFT?.isDown) || this.doubleTapSprinting || joySprint || touchHoldSprint || this.walkPathSprint);
    const baseSpeed = PLAYER_SPEED * this.stats.speed;
    const targetSpeed = baseSpeed * (sprinting ? 1.3 : 1);
    const targetVx = hasInput ? ix * targetSpeed * inputMag : 0;
    const targetVy = hasInput ? iy * targetSpeed * inputMag : 0;

    // Lưu trạng thái vận tốc sau va chạm khung hình trước để hỗ trợ trượt góc đa tia
    const prevBodyVx = p.body.velocity.x;
    const prevBodyVy = p.body.velocity.y;
    const blocked = p.body.blocked;

    // Dừng chặt hơn lúc tăng tốc + phản hồi cua sắc nét khi đang tự bám tuyến A* (không trượt rộng ra góc ghế/mép sông!)
    const rate = hasInput ? (followingAutoPath ? 20 : 14) : 23;
    const blend = 1 - Math.exp(-rate * dt);
    this.curVx += (targetVx - this.curVx) * blend;
    this.curVy += (targetVy - this.curVy) * blend;
    if (!hasInput && Math.hypot(this.curVx, this.curVy) < 2.5) {
      this.curVx = 0;
      this.curVy = 0;
    }

    // Tự động trượt góc thông minh (Smart Multi-Probe Corner-Sliding): chỉ bật khi điều khiển tay WASD / giữ-kéo;
    // TẮT hoàn toàn khi tự bám tuyến A* để tránh đẩy lệch nhân vật khỏi hành lang tối ưu!
    let slideVx = 0;
    let slideVy = 0;
    const fy = this.footY();
    if (
      !followingAutoPath &&
      hasInput &&
      Math.abs(ix) > 0.45 &&
      Math.abs(iy) < 0.35 &&
      Math.abs(this.curVx) > 16 &&
      (Math.abs(prevBodyVx) < 5 || blocked.left || blocked.right)
    ) {
      const aheadX = p.x + Math.sign(ix) * 10;
      const upOpen =
        (!this.isSolidAt(aheadX, fy - 8) && !this.isSolidAt(p.x, fy - 8)) ||
        (!this.isSolidAt(aheadX, fy - 12) && !this.isSolidAt(p.x, fy - 10));
      const downOpen =
        (!this.isSolidAt(aheadX, fy + 8) && !this.isSolidAt(p.x, fy + 8)) ||
        (!this.isSolidAt(aheadX, fy + 12) && !this.isSolidAt(p.x, fy + 10));
      if (upOpen && !downOpen) slideVy = sprinting ? -64 : -52;
      else if (downOpen && !upOpen) slideVy = sprinting ? 64 : 52;
    } else if (
      !followingAutoPath &&
      hasInput &&
      Math.abs(iy) > 0.45 &&
      Math.abs(ix) < 0.35 &&
      Math.abs(this.curVy) > 16 &&
      (Math.abs(prevBodyVy) < 5 || blocked.up || blocked.down)
    ) {
      const aheadY = fy + Math.sign(iy) * 9;
      const leftOpen =
        (!this.isSolidAt(p.x - 8, aheadY) && !this.isSolidAt(p.x - 8, fy)) ||
        (!this.isSolidAt(p.x - 12, aheadY) && !this.isSolidAt(p.x - 10, fy));
      const rightOpen =
        (!this.isSolidAt(p.x + 8, aheadY) && !this.isSolidAt(p.x + 8, fy)) ||
        (!this.isSolidAt(p.x + 12, aheadY) && !this.isSolidAt(p.x + 10, fy));
      if (leftOpen && !rightOpen) slideVx = sprinting ? -64 : -52;
      else if (rightOpen && !leftOpen) slideVx = sprinting ? 64 : 52;
    }

    p.setVelocity(this.curVx + slideVx, this.curVy + slideVy);

    // Camera look-ahead nhẹ (~12–18px) dẫn hướng mượt theo vận tốc mà không rung lắc khi ngắm điểm câu
    const lookMax = sprinting ? 18 : 11;
    const targetLookX = Phaser.Math.Clamp((this.curVx / Math.max(1, baseSpeed)) * lookMax, -19, 19);
    const targetLookY = Phaser.Math.Clamp((this.curVy / Math.max(1, baseSpeed)) * (lookMax * 0.72), -14, 14);
    const lookBlend = 1 - Math.exp(-3.4 * dt);
    this.camLookX += (targetLookX - this.camLookX) * lookBlend;
    this.camLookY += (targetLookY - this.camLookY) * lookBlend;
    if (Math.abs(this.camLookX) < 0.15) this.camLookX = 0;
    if (Math.abs(this.camLookY) < 0.15) this.camLookY = 0;
    this.cameras.main.setFollowOffset(-this.camLookX, -this.camLookY);

    const vx = this.curVx;
    const vy = this.curVy;
    const spd = Math.hypot(vx, vy);

    if (spd > 8) {
      // Cập nhật hướng 4 chiều thật (lên hiển thị lưng walk_up, xuống/trái/phải hiển thị mặt trước)
      if (vy < -8 && Math.abs(vy) >= Math.abs(vx) * 0.72) {
        this.moveDir = 'up';
        this.facing = 'up';
      } else if (vy > 8 && Math.abs(vy) >= Math.abs(vx) * 0.72) {
        this.moveDir = 'down';
        this.facing = 'down';
      } else if (vx < -8) {
        this.moveDir = 'left';
        this.facing = 'left';
      } else if (vx > 8) {
        this.moveDir = 'right';
        this.facing = 'right';
      }

      const speedRatio = Phaser.Math.Clamp(spd / Math.max(1, baseSpeed), 0.25, 1.35);
      // Giữ góc nghiêng nhẹ tinh tế (chibiRig đã có sẵn nhịp nhún & đung đưa tự nhiên, tránh lắc kép!)
      const isSideWalk = this.moveDir === 'left' || this.moveDir === 'right';
      const targetTilt = isSideWalk
        ? Phaser.Math.Clamp((vx / Math.max(1, baseSpeed)) * (sprinting ? 2.1 : 1.0), -2.4, 2.4)
        : Phaser.Math.Clamp((vx / Math.max(1, baseSpeed)) * 0.95, -1.2, 1.2);
      this.moveTiltAngle += (targetTilt - this.moveTiltAngle) * (1 - Math.exp(-14 * dt));

      if (hasSheet) {
        if (this.moveDir === 'up') {
          p.setFlipX(false);
          this.playHeroChibiAnim('walk_up');
        } else if (this.moveDir === 'down') {
          p.setFlipX(false);
          this.playHeroChibiAnim('walk');
        } else {
          p.setFlipX(this.moveDir === 'left');
          this.playHeroChibiAnim('walk_side');
        }
        // Nhịp bước 9fps tự nhiên (scale ~1.28 khi chạy nhanh Shift và chậm dần êm ái khi giảm tốc!)
        p.anims.timeScale = (0.68 + Math.min(1, speedRatio) * 0.32) * (sprinting ? 1.28 : 1);
        const stridePulse = Math.abs(Math.sin(p.anims.getProgress() * Math.PI * 2));
        // Không thêm squash/hop lệch pha ở Phaser để bước chân bám đất chắc chắn, tự nhiên
        p.setScale(this.CHIBI_SCALE).setAngle(this.moveTiltAngle).setOrigin(0.5, 0.945);
        if (this.playerShadow?.visible) {
          const shW = 24.5 * (1 - stridePulse * 0.06 + (sprinting ? 0.04 : 0));
          const shH = 8 * (1 - stridePulse * 0.08);
          this.playerShadow.setDisplaySize(shW, shH).setAlpha(0.76 - stridePulse * 0.07);
        }
        const dustInterval = sprinting ? 145 : 240;
        if (time > this.lastStepDust + dustInterval) {
          this.lastStepDust = time;
          this.emitFootstepDust(p.x + (p.flipX ? 3 : -3), p.y - 0.5, vx, sprinting);
        }
      } else if (isChibi) {
        if (this.moveDir === 'up') p.setFlipX(false);
        else if (vx < -8) p.setFlipX(true);
        else if (vx > 8) p.setFlipX(false);
        const phase = time * (sprinting ? 0.0175 : 0.014);
        const hop = Math.abs(Math.sin(phase));
        const sx = this.STATIC_CHIBI_SCALE * (1 + (0.5 - hop) * 0.06);
        const sy = this.STATIC_CHIBI_SCALE * (1 + (hop - 0.5) * 0.08);
        const oy = 0.945 + hop * 0.055;
        p.setScale(sx, sy).setAngle(Math.sin(phase) * 5.2 + this.moveTiltAngle * 0.4).setOrigin(0.5, oy);
      } else {
        p.setFlipX(this.facing === 'left');
        p.anims.play(`hero_walk_${this.animDir()}`, true);
        p.anims.timeScale = (0.65 + Math.min(1, speedRatio) * 0.55) * (sprinting ? 1.25 : 1);
      }
    } else {
      this.moveTiltAngle += (0 - this.moveTiltAngle) * (1 - Math.exp(-16 * dt));
      if (Math.abs(this.moveTiltAngle) < 0.08) this.moveTiltAngle = 0;
      if (hasSheet) {
        if (this.moveDir === 'up') {
          p.setFlipX(false);
          this.playHeroChibiAnim('idle_up');
        } else {
          this.playHeroChibiAnim('idle');
        }
        p.anims.timeScale = 1;
        p.setScale(this.CHIBI_SCALE).setAngle(this.moveTiltAngle).setOrigin(0.5, 0.945);
        if (this.playerShadow?.visible) {
          this.playerShadow.setDisplaySize(24.5, 8).setAlpha(0.76);
        }
      } else if (isChibi) {
        const br = Math.sin(time * 0.0038);
        p.setScale(this.STATIC_CHIBI_SCALE * (1 - br * 0.016), this.STATIC_CHIBI_SCALE * (1 + br * 0.024));
        p.setAngle(this.moveTiltAngle).setOrigin(0.5, 0.945);
      } else {
        p.anims.stop();
        p.setFrame(`${this.animDir()}_0`);
      }
    }
  }

  private updatePrompt() {
    const fx = this.player.x;
    const fy = this.footY();
    let best: Interactable | null = null;
    let text: string | null = null;
    let bd = Infinity;

    // Trên thuyền: nếu đang quay mặt trực tiếp vào bờ/cầu gỗ → [E] lên bờ ngay (kể cả khi đang cầm cần!)
    if (this.inBoat && !this.fishGear) {
      const [vx, vy] = DIR_VEC[this.facing];
      const frontTx = Math.floor(fx / T) + vx;
      const frontTy = Math.floor(fy / T) + vy;
      if (
        frontTx >= 1 &&
        frontTy >= 1 &&
        frontTx < this.m.info.w - 1 &&
        frontTy < this.m.info.h - 1 &&
        !this.isWater(frontTx, frontTy) &&
        !this.solid[frontTy]?.[frontTx]
      ) {
        best = {
          x: fx,
          y: fy,
          r: 36,
          label: () => '⚓ Lên bờ (Xuống thuyền)',
          run: () => this.disembarkBoat(frontTx * T + 8, frontTy * T + 8),
        };
        text = '⚓ Lên bờ (Xuống thuyền)';
        bd = 0;
      }
    }

    // Kiểm tra phao Lồng Bắt Cua sẵn sàng thu hoạch gần người chơi (bấm [E] để thu hoạch ngay!)
    if (!this.fishGear && !this.photoModeActive && this.crabBuoys.size > 0) {
      for (const buoy of this.crabBuoys.values()) {
        if (!buoy.ready) continue;
        const d = Math.hypot(buoy.x - fx, buoy.y - fy);
        if (d < 3.4 * T && d < bd) {
          best = {
            x: buoy.x,
            y: buoy.y,
            r: 3.4 * T,
            label: () => '🦀 Thu hoạch Lồng Bắt Cua!',
            run: () => this.harvestCrabBuoyById(buoy.id),
          };
          text = '🦀 Thu hoạch Lồng Bắt Cua!';
          bd = d;
        }
      }
    }

    // Phase 7: Kiểm tra Rương Chìm / Chai Thư Trôi Dạt gần bờ (bấm [E], [F] hoặc click để nhặt ngay!)
    if (!this.fishGear && !this.photoModeActive && this.driftingSalvageNodes.length > 0) {
      for (const node of this.driftingSalvageNodes) {
        const d = Math.hypot(node.x - fx, node.y - fy);
        if (d < 3.8 * T && d < bd) {
          const lbl = node.kind === 'chest' ? '📦 Nhặt Rương' : '🍾 Nhặt Chai Thư';
          best = {
            x: node.x,
            y: node.y,
            r: 3.8 * T,
            label: () => lbl,
            run: () => this.collectDriftingSalvageNode(node),
          };
          text = lbl;
          bd = d;
        }
      }
    }

    for (const it of this.interactables) {
      const d = Math.hypot(it.x - fx, it.y - fy);
      if (d < it.r && d < bd) {
        const l = it.label();
        if (l) {
          best = it;
          text = l;
          bd = d;
        }
      }
    }

    // Nếu không có NPC/điểm câu ưu tiên sát bên, cho phép bấm [E] giao lưu với người chơi thật đứng cạnh!
    if (!best && !this.fishGear && !this.photoModeActive && this.remotePlayers.size > 0) {
      for (const actor of this.remotePlayers.values()) {
        if (!actor.sprite?.active) continue;
        const d = Math.hypot(actor.sprite.x - fx, actor.sprite.y - fy);
        if (d < 2.6 * T && d < bd) {
          const targetId = actor.userId;
          const targetName = actor.name;
          best = {
            x: actor.sprite.x,
            y: actor.sprite.y,
            r: 2.6 * T,
            label: () => `👋 Giao lưu · ${targetName}`,
            run: () => {
              sfx.open();
              bus.emit('inspect_player', targetId);
            },
          };
          text = `👋 Giao lưu · ${targetName}`;
          bd = d;
        }
      }
    }

    this.target = best;
    if (text !== this.promptLabel) {
      this.promptLabel = text;
      bus.emit('prompt', text);
    }
  }
}
