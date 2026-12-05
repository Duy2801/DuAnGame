import type { BuffId } from './config/buffs';
export type BuildingId = 'windmill' | 'well' | 'barn' | 'kitchen' | 'tavern';
export type Rarity = 'N' | 'R' | 'SR' | 'SSR';
export type HeroClass = 'warrior' | 'mage' | 'archer' | 'healer' | 'farmer';
export type ItemKind = 'crop' | 'seed' | 'food' | 'material' | 'fish' | 'animal' | 'potion' | 'bait' | 'ore';
export type QuestEvent = 'harvest' | 'plant' | 'sell' | 'cook' | 'mission' | 'recruit' | 'upgrade' | 'kill' | 'fish';
export type GearSlot = 'sword' | 'armor';
export type FishingMapId =
  | 'lake'
  | 'coral_island'
  | 'lantern_town'
  | 'aurora_fjord'
  | 'sunset_mirage'
  | 'starfall_abyss';

export type TimedMapId = 'sunset_mirage' | 'starfall_abyss';

export type FishMutationId = 'golden' | 'crystal' | 'solar' | 'nebula' | 'frost';

export type RodEnchantId =
  | 'swift'
  | 'resilient'
  | 'colossal'
  | 'lucky'
  | 'gilded'
  | 'focus'
  | 'blessed'
  | 'oceanic'
  | 'frenzied'
  | 'divine';

export type WeatherTotemId = 'totem_sun' | 'totem_rain' | 'totem_star' | 'totem_mutation';

export type AquariumHabitatId = 'lake_tank' | 'coral_tank' | 'lantern_tank' | 'aurora_tank' | 'cosmic_tank';

export type CosmeticSlot = 'wings' | 'hat' | 'pet' | 'top' | 'bottom' | 'shoes' | 'neck' | 'ear' | 'face' | 'back';

/** 🐉 Tiến độ Săn Thủy Quái Đại Dương xoay vòng 15 phút (Phase 7) */
export interface WorldSeaBossState {
  cycleId: string;
  bossId: string;
  hp: number;
  maxHp: number;
  myDamage: number;
  hits: number;
  claimedMilestones: number[];
  defeated: boolean;
  defeatClaimed: boolean;
}

/** ⚔️ Thông tin đối thủ cho trận Thách Đấu Cần Thủ 1v1 (Fishing Clash Duel) */
export interface DuelOpponentSpec {
  id: string;
  name: string;
  chibiId: PlayableChibiId;
  gender?: 'm' | 'f' | 'male' | 'female';
  level: number;
  rodId: string;
  cosmetics?: Partial<Record<CosmeticSlot, string | null>>;
  power: number;
  isNpc: boolean;
  stakeGold: number;
  title?: string;
  badge?: string;
  mapId?: FishingMapId;
  avatarHint?: string;
}

/** ⚔️ Thành tích Thách Đấu Cần Thủ 1v1 */
export interface DuelStatsState {
  wins: number;
  losses: number;
  streak: number;
  bestStreak: number;
  trophies: number;
  lastPlayedAt: number;
}

/** ✨ Buff Điểm Câu Hoàng Kim 3 phút từ Bản Đồ Kho Báu / Chai Thư Trôi Dạt */
export interface GoldenSpotBuffState {
  mapId: FishingMapId;
  zoneId: number;
  zoneName: string;
  until: number;
  source: string;
}

/** 🎫 Vé Sự Kiện Mùa 10 Mốc + Ví Xu Sự Kiện */
export interface EventPassState {
  seasonKey: string;
  points: number;
  tokens: number;
  claimedTiers: number[];
  shopBought: Record<string, number>;
}

/** ⛵ 6 Mẫu Thuyền Xưởng Đóng Thuyền (Phase 8) */
export type CustomBoatId =
  | 'boat_bamboo'
  | 'boat_coral'
  | 'boat_lantern'
  | 'boat_pirate'
  | 'boat_aurora'
  | 'boat_phoenix';

export interface BoatCollectionState {
  owned: CustomBoatId[];
  equipped: CustomBoatId;
}

/** 🎆 3 Loại Phúc Lành Phòng / Lễ Hội Bến Tàu (Phase 8) */
export type RoomBlessingKind = 'fireworks' | 'sky_lantern' | 'golden_feast';

export interface RoomBlessingState {
  kind: RoomBlessingKind;
  hostName: string;
  startedAt: number;
  until: number;
  mapId: FishingMapId;
}

/** 🐾 Tiến độ nâng cấp & tiến hóa Thú Cưng Đồng Hành Lv.1→10 (Phase 8) */
export interface PetProgressState {
  level: number;
  xp: number;
}

export interface CrabTrapSlot {
  id: string;
  mapId: FishingMapId;
  x: number;
  y: number;
  deployedAt: number;
  readyAt: number;
  tier: number;
}

export interface ActiveTotemState {
  id: WeatherTotemId;
  expiresAt: number;
}

export interface AquariumMuseumState {
  tanks: Record<string, CaughtFish[]>;
  lastCollectAt: number;
  claimedMilestones: string[];
}

export type TrophyMomentKind =
  | 'mythic'
  | 'legendary'
  | 'record'
  | 'mutation'
  | 'first_epic'
  | 'derby'
  | 'title'
  | 'snapshot';

export interface TrophyMomentLookSnapshot {
  gender: 'm' | 'f';
  hair?: number;
  hairStyle?: string;
  skin?: number;
  eyes?: number;
  eyeStyle?: string;
  cloth?: number;
  rodId?: string;
  cosmetics?: Partial<
    Record<'hat' | 'top' | 'bottom' | 'shoes' | 'neck' | 'ear' | 'face' | 'back' | 'wings' | 'pet', string | null>
  >;
}

export interface TrophyMoment {
  id: string;
  kind: TrophyMomentKind;
  createdAt: number;
  fishId?: string;
  fishName?: string;
  fishEmoji?: string;
  rarity?: CaughtFish['rarity'];
  mutation?: FishMutationId;
  cm?: number;
  kg?: number;
  priceGold?: number;
  zoneId: number;
  zoneName: string;
  mapId: FishingMapId;
  mapName: string;
  title: string;
  caption: string;
  note?: string;
  pinned?: boolean;
  chibiId: PlayableChibiId;
  lookSnapshot?: TrophyMomentLookSnapshot;
  /** Ảnh chụp trực tiếp từ Phaser Live Photo Mode (PNG/JPEG data URL) */
  photoDataUrl?: string;
  /** Bộ lọc màu áp dụng khi chụp Photo Mode */
  photoFilter?: string;
}

export interface FishingComboState {
  streak: number;
  best: number;
  lastAt: number;
}

export interface DerbyProgressState {
  hourKey: string;
  progress: number;
  claimed: number[];
}

export interface CaughtFish {
  uuid: string;
  id: string;
  name: string;
  emoji: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary' | 'mythic';
  zoneId: number;
  zoneName: string;
  season: 'spring' | 'summer' | 'autumn' | 'winter';
  cm: number;
  kg: number;
  tier: number; // 0..3 (Bé, Vừa, To, Khổng lồ)
  tierName: string;
  caughtAt: number;
  isSuperRare?: boolean;
  mutation?: FishMutationId;
  perfectHook?: boolean;
  priceGold: number;
  priceGems?: number;
  locked?: boolean;
  /** Số lần đã định giá (giới hạn 5 lần/con để cân bằng kinh tế) */
  appraisedCount?: number;
  /** Vương miện kích thước: king (top 8% lớn nhất) | mini (bottom 8% nhỏ nhất) */
  crown?: 'king' | 'mini';
}

export interface FishOrderSlot {
  id: string;
  npcName: string;
  npcEmoji: string;
  title: string;
  desc: string;
  /** Điều kiện chọn cá giao đơn */
  req: {
    count: number;
    minRarity?: CaughtFish['rarity'];
    zoneId?: number;
    mapId?: FishingMapId;
    minCm?: number;
    requireMutation?: boolean;
    speciesId?: string;
  };
  rewardGold: number;
  rewardShells: number;
  rewardGems: number;
  rewardXp: number;
  expiresAt: number;
}

export interface ActiveTreasureMapState {
  bottleId: string;
  mapId: FishingMapId;
  zoneId: number;
  zoneName: string;
  hint: string;
  createdAt: number;
}

export interface BoatUpgradeState {
  hull: number;
  lantern: number;
  sonar: number;
  fishWell: number;
  /** 🕸️ Lưới Kéo Đuôi Thuyền thụ động khi lái thuyền (0..3) */
  trawlNet?: number;
}

export type FishingDepthId = 'surface' | 'mid' | 'deep';

export type EquipSlot = 'weapon' | 'armor' | 'accessory';
export type MonsterAi = 'hop' | 'run' | 'fly' | 'slam' | 'dragon';
/** chiêu của boss, xoay vòng theo thứ tự; dưới 50% HP boss nổi giận ra chiêu nhanh hơn */
export type BossSkill = 'slam' | 'fire' | 'charge' | 'nova' | 'summon';

export interface EquipDef {
  id: string;
  name: string;
  emoji: string;
  slot: EquipSlot;
  rarity?: import('./config/shops').RodRarity;
  price: number;
  levelReq: number;
  desc: string;
  atk?: number;
  def?: number;
  hp?: number;
  /** % tốc chạy */
  speed?: number;
  crit?: number;
  /** HP hồi mỗi giây */
  regen?: number;
  /** bán kính ánh sáng thêm vào ban đêm */
  light?: number;
  /** trang bị độc quyền rơi từ boss (id boss) — không bán ở tiệm */
  boss?: string;
  /** vũ khí: thời gian hồi đòn (ms) và tầm chém (px) */
  cooldown?: number;
  range?: number;
  color?: number;
}

export interface AnimalState {
  uid: number;
  kind: string;
  fed: boolean;
  /** đã cho uống nước sạch */
  watered?: boolean;
  /** đã chích ngừa vắc-xin phòng dịch cho lứa này */
  vaccinated?: boolean;
  /** đã vệ sinh chuồng & tắm rửa */
  clean?: boolean;
  /** vật nuôi đang bị ốm cần tiêm thuốc thú y */
  sick?: boolean;
  readyAt: number;
}

// ---------- Dữ liệu tĩnh (config) ----------

export type FertilizerKind = 'basic' | 'super' | 'gold';

export interface CropDef {
  id: string;
  name: string;
  emoji: string;
  growSec: number;
  yield: number;
  sellPrice: number;
  /** null = hạt hiếm, không mua được, chỉ rơi ra từ nhiệm vụ Hội */
  seedCost: number | null;
  rankReq: number;
  /** phân loại: rau củ ('veg') hoặc hoa quả thật ('fruit') */
  category?: 'veg' | 'fruit';
  desc?: string;
}

export interface ItemDef {
  id: string;
  name: string;
  emoji: string;
  kind: ItemKind;
  sellPrice: number;
}

export interface RecipeDef {
  id: string;
  name: string;
  emoji: string;
  inputs: Record<string, number>;
  kitchenLevel: number;
  /** cộng thẳng vào tỉ lệ thành công khi mang theo đi nhiệm vụ */
  successBonus: number;
  /** giảm % thời gian nhiệm vụ */
  timeCut: number;
  sellPrice: number;
  /** ăn vào nhận hiệu ứng trong `min` phút */
  buff?: { id: BuffId; value: number; min: number };
}

export interface BuildingDef {
  id: BuildingId;
  name: string;
  emoji: string;
  maxLevel: number;
  /** giá để nâng từ cấp `level` lên `level + 1` */
  cost: (level: number) => number;
  effect: (level: number) => string;
}

export interface MissionDef {
  id: string;
  name: string;
  emoji: string;
  rankReq: number;
  durationSec: number;
  reqPower: number;
  gold: [number, number];
  xp: number;
  drops: { item: string; chance: number; qty: number }[];
  gems?: { chance: number; qty: number };
}

export interface DailyQuestDef {
  id: string;
  text: string;
  event: QuestEvent;
  target: number;
  points: number;
}

export interface MineCell {
  rock: import('./config/mine').RockId;
  hp: number;
  max: number;
  ladder: boolean;
  /** đã đập vỡ: phần thưởng nhận được (để hiện lại) */
  got?: string;
}

export interface Order {
  npc: string;
  line: string;
  items: Record<string, number>;
  gold: number;
  xp: number;
  gems: number;
}

export interface Reward {
  gold?: number;
  gems?: number;
  /** 🐚 Sò Biển dùng để đổi Cần Câu Vĩnh Viễn tuyển chọn */
  shells?: number;
  items?: Record<string, number>;
  /** Cần câu trao thưởng trực tiếp (nếu đã sở hữu sẽ quy đổi +120 Kim Cương) */
  rod?: string;
  /** Máy câu trao thưởng trực tiếp (nếu đã sở hữu sẽ quy đổi +80 Kim Cương) */
  reel?: string;
  /** Phao câu trao thưởng trực tiếp (nếu đã sở hữu sẽ quy đổi +60 Kim Cương) */
  bobber?: string;
  /** Trang phục / Cánh / Thú cưng trao thưởng trực tiếp (nếu đã sở hữu sẽ quy đổi +150 Kim Cương) */
  cosmetic?: string;
  /** danh sách id danh hiệu mở khóa (tự đeo danh hiệu đầu tiên) */
  titles?: string[];
  /** nâng cấp nhân vật lên tối thiểu cấp này */
  level?: number;
}

// ---------- Trạng thái người chơi ----------

export interface Plot {
  id: number;
  cropId: string | null;
  plantedAt: number;
  readyAt: number;
  /** đã tưới nước cho vụ này chưa */
  watered?: boolean;
  /** đã bón phân chưa (bắt buộc để cây kết trái) */
  fertilized?: boolean;
  fertilizer?: FertilizerKind;
  /** đã xới đất / làm cỏ / bắt sâu chưa */
  weeded?: boolean;
  /** có sâu rầy phá hoại cần bắt sâu hoặc xịt thuốc thảo mộc */
  pest?: boolean;
}

export interface Hero {
  id: number;
  name: string;
  cls: HeroClass;
  rarity: Rarity;
  level: number;
}

export interface ActiveMission {
  uid: number;
  missionId: string;
  heroIds: number[];
  startAt: number;
  endAt: number;
  chance: number;
  goldMult: number;
  dropMult: number;
}

export interface DailyQuestState {
  id: string;
  progress: number;
  claimed: boolean;
}

export interface MonsterDef {
  id: string;
  name: string;
  hp: number;
  atk: number;
  speed: number;
  aggro: number;
  radius: number;
  xp: number;
  gold: [number, number];
  drops: { item: string; chance: number; qty: number }[];
  gems?: number;
  respawnMs: number;
  boss?: boolean;
  ai: MonsterAi;
  /** texture dùng để vẽ, cho phép nhiều quái dùng chung hình khác màu/kích thước */
  tex: string;
  zone: number;
  tint?: number;
  scale?: number;
  /** dùng sprite người 4 hướng (goblin, xương, orc...) */
  char?: boolean;
  /** boss: chiêu thức, màu hào quang, màu đạn, quái được triệu hồi */
  skills?: BossSkill[];
  aura?: number;
  shot?: number;
  minion?: string;
}

export interface BountyState {
  zone: number;
  monster: string;
  n: number;
  progress: number;
  claimed: boolean;
}

export type PlayableChibiId =
  | 'f_lotus'
  | 'f_angler'
  | 'f_sailor'
  | 'f_rainy'
  | 'f_kimono'
  | 'f_cozy'
  | 'm_angler'
  | 'm_sailor'
  | 'm_rainy'
  | 'm_aloha'
  | 'm_captain'
  | 'm_casual';

export interface Profile {
  name: string;
  gender: 'm' | 'f';
  /** chỉ số trong bảng màu/kiểu ở art/avatar.ts */
  hair: number;
  hairStyle: string;
  skin: number;
  eyes: number;
  eyeStyle?: string;
  cloth: number;
  /** ID nhân vật Chibi cố định gắn khóa vĩnh viễn với tài khoản */
  chibiId?: PlayableChibiId;
  created: boolean;
}

/** Nhân vật người chơi điều khiển */
export interface PlayerState {
  level: number;
  xp: number;
  hp: number;
  /** bản đồ đang đứng (id trong world/map.ts); x/y là toạ độ trong bản đồ đó */
  map: string;
  /** cấp cường hóa ở Lò rèn */
  gear: Record<GearSlot, number>;
  equip: Record<EquipSlot, string | null>;
  owned: string[];
  x: number;
  y: number;
}

export interface GameState {
  version: number;
  player: PlayerState;
  gold: number;
  gems: number;
  /** 🐚 Sò Biển nhận từ Hộp Cần Câu (tối đa ×5/lượt) để đổi 16 mẫu Cần Vĩnh Viễn tuyển chọn */
  shells?: number;
  /** 🌟 Khí Vận Thần Ngư (0..100): tích lũy khi mở Hộp Cần Câu; đầy 100 chắc chắn bùng nổ Cần Vĩnh Viễn */
  rodBoxResonance?: number;
  inventory: Record<string, number>;
  plots: Plot[];
  buildings: Record<BuildingId, number>;
  heroes: Hero[];
  missions: ActiveMission[];
  guildXp: number;
  daily: { dayKey: string; quests: DailyQuestState[]; points: number; chests: number[] };
  /** index = ngày (0..6) đã điểm danh gần nhất trong chuỗi, -1 nếu chưa từng */
  login: { index: number; claimedDayKey: string };
  week: { key: string; gold: number; lastResult: { rank: number; gems: number } | null };
  stats: {
    harvested: number; goldEarned: number; missionsDone: number; kills: number; fish: number; kites: number;
    cooked: number; orders: number; onlineGifts: number; ores: number;
  };
  /** đếm theo tuần cho các bảng Nông dân / Thợ săn / Thả diều; last = hạng chốt tuần trước */
  /** số lần hạ từng boss (lần đầu chắc chắn rơi trang bị độc quyền) */
  bossKills: Record<string, number>;
  weekStats: { key: string; harvest: number; kills: number; kites: number; kiteBest: number; mineBest: number; last: Partial<Record<'farm' | 'hunt' | 'kite' | 'mine', number>> };
  /** kỷ lục độ cao thả diều (m) */
  kiteBest: number;
  houses: string[];
  /** căn nhà đang ở / trưng bày nội thất chính */
  activeHouse?: string | null;
  /** danh sách dụng cụ & nội thất đã mua trong nhà */
  furniture?: string[];
  /** rương chứa đồ cá nhân (cất giữ vật phẩm & trang bị chưa dùng tới) */
  chest?: { items: Record<string, number>; gear: string[] };
  animals: AnimalState[];
  story: { step: number; accepted: boolean; progress: number };
  /** thời điểm hết buff Gió lành (thả diều) */
  kiteBuffUntil: number;
  kiteBuffMult: number;
  cosmetics: {
    owned: string[];
    wings: string | null;
    hat: string | null;
    pet: string | null;
    /** đồ mặc ngoài + phụ kiện + ba-lô / giỏ cá */
    top: string | null;
    bottom: string | null;
    shoes: string | null;
    neck: string | null;
    ear: string | null;
    face: string | null;
    back?: string | null;
    presets?: { name: string; slots: Record<string, string | null> }[];
  };
  fishingGear: {
    rods: string[];
    rod: string;
    /** true = đang rút cần cầm trên tay; false/undefined = cất cần đi dạo tay không (chỉ cầm khi chọn!) */
    rodDrawn?: boolean;
    reels?: string[];
    reel?: string;
    bobbers?: string[];
    bobber?: string;
  };
  /** 🏆 Trạng thái Ghi Danh & Rương Mốc Đại Hội Đua Top Tuần */
  weeklyTournament?: {
    weekKey: string;
    registered: boolean;
    registeredAt?: number;
    claimedTiers: string[];
    dailyCheckInDay?: string;
    bonusPoints?: number;
  };
  /** kỷ lục câu cá + điểm đua top câu cá theo tuần + kho cá cá nhân */
  fishing: {
    best: Record<string, number>;
    biggest: { id: string; cm: number } | null;
    week: { key: string; points: number; lastResult: { rank: number; gems: number } | null };
    fishBag?: CaughtFish[];
  };
  /** 🏆 Album Khoảnh Khắc Vinh Danh & Lưu Niệm */
  memories?: TrophyMoment[];
  /** 🎟️ Vé mở cổng Bản Đồ Khung Giờ (mapId -> timestamp hết hạn ms) */
  mapPasses?: Record<string, number>;
  /** Ngày (YYYY-MM-DD) đã nhận 1 Vé Mở Cổng miễn phí trong ngày */
  dailyFreePassDay?: string;
  /** 🔥 Chuỗi câu cá liên tiếp (tăng may mắn/vàng/XP) */
  fishingCombo?: FishingComboState;
  /** 🏆 Tiến độ Giải Đấu Câu Cá Theo Giờ */
  derby?: DerbyProgressState;
  /** 🔮 Phù phép cần câu (rodId -> enchantId) */
  rodEnchants?: Record<string, RodEnchantId>;
  /** 🔮 Cổ Vật Phù Phép thường (khởi đầu có sẵn 2 cái) */
  enchantRelics?: number;
  /** 🌌 Cổ Vật Vũ Trụ (đảm bảo SR+ & tăng mạnh SSR/UR/MYTHIC) */
  cosmicRelics?: number;
  /** 🗿 Kho Vật Tổ Thời Tiết (totemId -> số lượng) */
  totems?: Partial<Record<WeatherTotemId, number>>;
  /** 🗿 Vật Tổ Thời Tiết đang kích hoạt (10 phút) */
  activeTotem?: ActiveTotemState | null;
  /** 🦀 Các lồng bắt cua đang thả trên mặt nước */
  crabTraps?: CrabTrapSlot[];
  /** 🦀 Cấp độ Lồng Bắt Cua hiện tại (1..3) */
  crabTrapTier?: number;
  /** 🏛️ Bảo Tàng Thủy Cung Sống 5 khu bể (tối đa 30 cá) */
  aquariumMuseum?: AquariumMuseumState;
  /** 🐉 Săn Thủy Quái Đại Dương xoay vòng (Phase 7) */
  seaBoss?: WorldSeaBossState;
  /** ⚔️ Thống kê Thách Đấu Cần Thủ 1v1 (Phase 7) */
  duelStats?: DuelStatsState;
  /** ✨ Buff Điểm Câu Hoàng Kim từ Kho Báu Trôi Dạt / Chai Thư (Phase 7) */
  goldenSpotBuff?: GoldenSpotBuffState | null;
  /** 🎫 Vé Sự Kiện Mùa 10 Mốc & Xu Sự Kiện (Phase 7) */
  eventPass?: EventPassState;
  /** ⛵ Bộ sưu tập 6 mẫu Thuyền & thuyền đang lái (Phase 8) */
  boats?: BoatCollectionState;
  /** 🐾 Cấp độ & XP tiến hóa của từng Thú Cưng (petId -> { level, xp }) (Phase 8) */
  petLevels?: Record<string, PetProgressState>;
  /** 🎆 Túi vật phẩm Lễ Hội / Phúc Lành Phòng (Pháo Hoa, Đèn Trời, Tiệc Thính) (Phase 8) */
  partyBlessings?: Partial<Record<RoomBlessingKind, number>>;
  /** 🎆 Phúc Lành Phòng đang hiệu lực (3 phút) (Phase 8) */
  activeRoomBlessing?: RoomBlessingState | null;
  /** 🔥 Danh sách công thức Lò Rèn Huyền Thoại đã chế tác (Phase 8) */
  forgedItems?: string[];
  /** 🤝 Tổng số Rương Tổ Đội đã mở (Phase 8) */
  partyChestsClaimed?: number;
  /** 🪱 Mồi câu đang ghim sẵn trên thanh nhanh & tự chọn khi thả câu */
  selectedBaitId?: string | null;
  /** 🍾 Danh sách ID Chai Thư Đại Dương đã sưu tập */
  discoveredBottles?: string[];
  /** 🗺️ Bản Đồ Kho Báu đang theo dấu từ Chai Thư */
  activeTreasureMap?: ActiveTreasureMapState | null;
  /** Số Kho Báu Đại Dương đã giải mã thành công */
  treasureMapsFound?: number;
  /** 🍣 Kho món ăn hải sản đã chế biến (recipeId -> số lượng) */
  cookedDishes?: Record<string, number>;
  /** 📋 4 Đơn hàng cá sống động từ dân làng ven hồ */
  fishOrders?: FishOrderSlot[];
  /** 🚤 Cấp độ nâng cấp thuyền (Thân / Đèn / Radar / Khoang Cá) */
  boatUpgrades?: BoatUpgradeState;
  /** ⭐ Các mốc Thông Thạo Thế Giới đã nhận (vd: "lake:40", "coral_island:100") */
  worldMasteryClaimed?: string[];
  /** 🫧 Số Xô Thính Dụ Cá (tạo Điểm Sủi Bọt ngay tại vị trí câu) */
  chumBuckets?: number;
  /** 📊 Thống kê câu cá mở rộng */
  fishingStats?: {
    perfectHooks?: number;
    treasureChests?: number;
    bottlesFound?: number;
    dishesCooked?: number;
    ordersDone?: number;
  };
  /** 👑 Kỷ lục vương miện theo loài (speciesId -> { king?: boolean; mini?: boolean }) */
  fishCrowns?: Record<string, { king?: boolean; mini?: boolean }>;
  /** ★ Số lần câu từng loài (speciesId -> count) để nâng Cấp Tinh Thông ★/★★/★★★ */
  fishCounts?: Record<string, number>;
  /** 🌊 Tầng nước thả câu đang chọn (Tầng Mặt / Tầng Giữa / Đáy Sâu) */
  selectedDepth?: FishingDepthId;
  /** ⚙️ Mảnh Trục Vớt Tàu Đắm dùng để rèn 6 Cần Câu Cổ Đại & nâng cấp thuyền */
  salvageParts?: number;
  /** 🐉 Vảy Thủy Quái thu được từ Đấu Trường Săn Thủy Quái */
  bossScales?: number;
  /** 🗿 Lệnh Triệu Hồi Thủy Quái để mở Đấu Trường Boss bất cứ lúc nào */
  bossTokens?: number;
  /** ⚒️ Các cây Cần Câu Cổ Đại đã rèn thành công */
  craftedRods?: string[];
  /** Số lần hoàn thành Trục Vớt Tàu Đắm & Hạ Thủy Quái */
  dredgeWins?: number;
  bossHuntWins?: number;
  kites: { owned: string[]; equipped: string | null };
  waypoints: string[];
  bounties: { dayKey: string; list: BountyState[] };
  /** nhân vật người chơi tạo lúc vào game */
  profile: Profile;
  /** thanh 10 ô: id vũ khí / cần câu, sel = ô đang cầm */
  hotbar: { slots: (string | null)[]; sel: number };
  titles: { owned: string[]; active: string | null };
  /** code quà tặng đã dùng */
  redeemed: string[];
  /** Bảng Đơn Hàng: order = null nghĩa là đang chờ đơn mới tới lúc readyAt */
  orders: { order: Order | null; readyAt: number }[];
  /** số bậc thành tựu đã nhận theo id */
  achievements: Record<string, number>;
  /** thời gian chơi trong ngày (ms) cho Quà online */
  online: { dayKey: string; ms: number; claimed: number[] };
  wheel: { dayKey: string; spins: number };
  /** Hang mỏ: thể lực (tính tới energyAt), tầng sâu nhất, cấp cuốc, lượt đang đào */
  mine: {
    energy: number;
    energyAt: number;
    deepest: number;
    pick: number;
    run: { floor: number; cells: MineCell[]; ladder: boolean } | null;
  };
  /** hiệu ứng món ăn đang có: hết hạn lúc until */
  buffs: Partial<Record<BuffId, { value: number; until: number }>>;
  /** hạn sử dụng của vật phẩm/trang bị/thời trang/cần câu/diều (id -> timestamp hết hạn ms; không có = Vĩnh viễn) */
  itemExpiry?: Record<string, number>;
  /** vùng quái xa nhất đã tới */
  maxZone: number;
  seq: number;
  lastTick: number;
}
